/**
 * STILL — the current view, hi-res. The image, and nothing else.
 *
 * The simplest of the three prints and the one the other two are measured against: it adds
 * nothing to the frame and takes nothing away.
 *
 * ── THE SHEET IS GONE (pre-launch review, 2026-08-13) ────────────────────────
 * It used to leave on a dark mount with the sentence set large above it and a colophon
 * below. Calvin's call: **the export is the image, nothing else.** So the canvas is now the
 * frame's own size to the pixel — no margin, no mount, no type — and what a person gets out
 * of this is the picture they were looking at, at the size they asked for, ready to be put
 * anywhere a picture goes.
 *
 * The details that were in the furniture are not lost; they moved to `stamp.ts` and behind a
 * checkbox that is off by default. When it is on, the bar is APPENDED BENEATH the frame and
 * the frame's own pixels are byte-identical to the version without it.
 */

import type { Engine } from '../engine'
import { grabFrame } from './frame.ts'
import { drawStamp, stampFor } from './stamp.ts'
import { filenameFor, readyForPrint, type Provenance } from './sheet.ts'
import { toPng, type Print } from './print.ts'
import type { StillOptions } from './options.ts'

export async function still(
  engine: Engine,
  provenance: Provenance,
  options: StillOptions,
): Promise<Print> {
  // Still awaited, and only for the bar: `ctx.fillText` with an unloaded family falls back
  // silently and the print goes out in the wrong face with no error anywhere. It costs
  // nothing after the first call and is skipped for nobody, because a conditional await here
  // would be a second code path for one boolean.
  await readyForPrint()
  const frame = await grabFrame(engine, options)
  const stamp = stampFor(frame.width, provenance, new Date(), options.timestamp)

  const out = document.createElement('canvas')
  out.width = frame.width
  out.height = frame.height + stamp.height
  const ctx = out.getContext('2d')
  if (!ctx) throw new Error('This browser would not give the export a 2D canvas.')

  ctx.drawImage(frame.image, 0, 0)
  frame.image.close()
  drawStamp(ctx, stamp, 0, frame.height, frame.width)

  return {
    blob: await toPng(out),
    filename: filenameFor(provenance, 'still', 'png'),
    // The scale that was actually rendered, so the panel can say so when the device
    // refused the one that was asked for.
    scale: frame.scale,
  }
}
