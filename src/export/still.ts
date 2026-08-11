/**
 * STILL — the current view, hi-res, on a photographic sheet.
 *
 * The simplest of the three prints and the one the other two are measured against: it adds
 * nothing to the frame and takes nothing away. What you were looking at, larger, with the
 * sentence that grew it at the top and the seed underneath.
 *
 * ── THE SURROUND IS DARK, AND THAT IS A DECISION ─────────────────────────────
 * See `inks.ts`. A white border around a night frame inverts the figure and the ground —
 * the eye takes the paper for the subject and the picture for a hole cut in it. The still
 * is the one print of the three that is a photograph rather than a drawing, and it is
 * mounted like one.
 */

import type { Engine } from '../engine'
import { grabFrame } from './frame.ts'
import { PHOTO } from './inks.ts'
import { drawFurniture, filenameFor, readyForPrint, sheetFor, type Provenance } from './sheet.ts'
import { toPng, type Print } from './print.ts'
import type { StillOptions } from './options.ts'

export async function still(
  engine: Engine,
  provenance: Provenance,
  options: StillOptions,
): Promise<Print> {
  await readyForPrint()
  const frame = await grabFrame(engine, options)
  const sheet = sheetFor(frame.width, frame.height, provenance, new Date())

  const out = document.createElement('canvas')
  out.width = sheet.width
  out.height = sheet.height
  const ctx = out.getContext('2d')
  if (!ctx) throw new Error('This browser would not give the export a 2D canvas.')

  drawFurniture(ctx, sheet, PHOTO)
  ctx.drawImage(frame.image, sheet.imageX, sheet.imageY, sheet.imageW, sheet.imageH)
  frame.image.close()

  return {
    blob: await toPng(out),
    filename: filenameFor(provenance, 'still', 'png'),
    // The scale that was actually rendered, so the panel can say so when the device
    // refused the one that was asked for.
    scale: frame.scale,
  }
}
