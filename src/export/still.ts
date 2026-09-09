/** STILL — the captured view, resolved in the edition's paper and ink.
 * Capture, resolution, grain and optional appended label retain their existing path.
 * Colour conversion happens only on the returned raster; the live world is untouched. */

import { inkStill, stockFor, stockMetadata } from './stocks.ts'
import { withPngMetadata } from './pngMetadata.ts'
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
  const stock = stockFor(options.stock)
  const stamp = stampFor(frame.width, provenance, new Date(), options.timestamp)

  const out = document.createElement('canvas')
  out.width = frame.width
  out.height = frame.height + stamp.height
  const ctx = out.getContext('2d')
  if (!ctx) throw new Error('This browser would not give the export a 2D canvas.')

  ctx.drawImage(frame.image, 0, 0)
  frame.image.close()
  const pixels = ctx.getImageData(0, 0, frame.width, frame.height)
  inkStill(pixels.data, stock)
  ctx.putImageData(pixels, 0, 0)
  drawStamp(ctx, stamp, 0, frame.height, frame.width, stock)

  return {
    blob: await withPngMetadata(await toPng(out), stockMetadata(stock)),
    filename: filenameFor(provenance, `still-${stock.value}`, 'png'),
    // The scale that was actually rendered, so the panel can say so when the device
    // refused the one that was asked for.
    scale: frame.scale,
    stock: stock.value,
  }
}
