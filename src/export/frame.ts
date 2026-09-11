/**
 * THE FRAME GRAB — one honest picture of what is on screen, at a chosen multiple of it.
 *
 * Both raster prints start here. A still IS this; a field print is this, screened. So the
 * one delicate thing in the export path — taking the world off its own driver, growing it,
 * photographing it and putting it back exactly as it was — happens once, in this file, and
 * neither print gets to have an opinion about it.
 *
 * ── WHY THE DRIVER IS STOPPED AND NOT MERELY IGNORED ─────────────────────────
 * `engine.paused = true` does not stop the rAF loop; it stops the loop from TICKING AND
 * RENDERING (see `Engine.start`). That is the distinction this needs. A frame rendered by
 * the driver between the resize and the read would be a frame at the new pixel ratio drawn
 * from a world that had moved, and the read would get whichever of the two landed last.
 * Paused, the only thing that renders is the line below that says `render()`.
 *
 * It is never left paused. Every path out of `withFrame` — including a throw — restores the
 * pixel ratio, the grain preset and the driver, because a failed export that leaves someone
 * standing in a frozen garden at 4× is a worse outcome than no export.
 *
 * ── THE MULTIPLIER IS BOUNDED BY THE DEVICE, NOT BY TASTE ────────────────────
 * A 4× still of a wide window is a 20,000-pixel texture and WebGPU's default ceiling is
 * 8,192. Past it the renderer does not degrade — it fails, mid-export, with a validation
 * error nobody asked for. So the ceiling is READ OFF THE DEVICE and the requested scale is
 * clamped to it, and the caller is told what it actually got so the interface can say so
 * rather than quietly hand back a smaller print than the one that was chosen.
 *
 * ── A WEBGPU CANVAS CANNOT BE `drawImage`d, AND IT FAILS SILENTLY ────────────
 *
 * The first version of this read the frame with `ctx.drawImage(engine.canvas, …)`, which is
 * the obvious thing, compiles, throws nothing, and produces A BLACK RECTANGLE. Measured, on
 * this machine, on the shipped renderer — the mean channel value over the whole frame:
 *
 *     ctx.drawImage(canvas)          →  0        (nothing)
 *     createImageBitmap(canvas)      →  0        (nothing)
 *     canvas.toDataURL()             →  46.78    the frame
 *     canvas.toBlob() → ImageBitmap  →  46.78    the frame
 *
 * The two that work are the SERIALISATION hook; the two that fail are the image-source
 * hook, and Chromium does not implement the second one for a WebGPU canvas. It is worth
 * having the numbers rather than the rule, because the failure has no error attached to it:
 * a print made this way is a correctly laid out sheet with a correctly set title and a hole
 * where the garden was, and nothing anywhere says so.
 *
 * `__garden.capture()` has always used `toDataURL`, which is why every tool in `tools/` has
 * been fine and why this was a new discovery rather than a known one. This uses `toBlob`,
 * which is the same hook without spending 33% on base64 — a 4× still is 30 MB of bytes and
 * 40 MB of string.
 */

import type { Engine } from '../engine'
import { setGrain } from '../render/grade'

/** WebGPU's guaranteed floor for `maxTextureDimension2D`, used when the device will not say. */
const SAFE_MAX_DIMENSION = 8192

export interface FrameOptions {
  /** 1 – 4. Clamped to whatever the device can actually allocate. */
  readonly scale: number
  /** STILL grain — heavier, authored for print (`render/grade.ts`). */
  readonly grain: boolean
}

export interface Frame {
  /** The pixels, decoded and detached from the engine. Safe to keep, safe to `drawImage`. */
  readonly image: ImageBitmap
  readonly width: number
  readonly height: number
  /** What the scale ended up being, after the device's ceiling. Equal to the request unless
   *  it had to be clamped — which the interface reports rather than hides. */
  readonly scale: number
}

/** The largest texture this adapter will allocate, or the standard floor if it will not say. */
export function maxDimension(engine: Engine): number {
  const device = (engine.renderer as unknown as {
    backend?: { device?: { limits?: { maxTextureDimension2D?: number } } }
  }).backend?.device
  const limit = device?.limits?.maxTextureDimension2D
  return typeof limit === 'number' && limit > 0 ? limit : SAFE_MAX_DIMENSION
}

/**
 * Render one frame of the current world at `scale` × the on-screen resolution and copy it
 * into a canvas of its own.
 *
 * The world is not advanced: this photographs the pose and the moment that are already
 * there, which is what "the current view" means on the panel. Nothing about the garden
 * changes, so the same button pressed twice at the same moment gives the same print.
 */
export async function grabFrame(engine: Engine, options: FrameOptions): Promise<Frame> {
  const base = engine.renderer.getPixelRatio()
  const cssW = engine.canvas.clientWidth
  const cssH = engine.canvas.clientHeight
  const ceiling = maxDimension(engine)
  const ratio = Math.min(
    base * Math.max(1, options.scale),
    ceiling / Math.max(1, cssW),
    ceiling / Math.max(1, cssH),
  )
  const wasPaused = engine.paused

  try {
    engine.paused = true
    if (ratio !== base) {
      engine.renderer.setPixelRatio(ratio)
      engine.resize()
    }
    if (options.grain) setGrain('still')

    // PassNode caches per browser frame. A print requested in the driver's current
    // frame must wait for its own frame, or it can read the previous-sized pass.
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
    engine.render()
    await engine.settle()

    // Read BEFORE the `finally` below puts the renderer back: the restore resizes the
    // drawing buffer, and a frame read after that is a frame of the size that was restored.
    const blob = await new Promise<Blob | null>((resolve) =>
      engine.canvas.toBlob(resolve, 'image/png'),
    )
    if (!blob) throw new Error('This browser would not read the frame off the canvas.')
    const image = await createImageBitmap(blob)

    return { image, width: image.width, height: image.height, scale: ratio / base }
  } finally {
    try {
      // In this order: the grain before the resize, because both are read by the next render
      // and only the resize needs the renderer to be at its own size when it happens.
      if (options.grain) setGrain('live')
      if (ratio !== base) {
        engine.renderer.setPixelRatio(base)
        engine.resize()
      }
      // Restore a visible frame even when the driver was already paused.
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      engine.render()
      await engine.settle()
    } finally {
      engine.paused = wasPaused
    }
  }
}
