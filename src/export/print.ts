import type { StillStockId } from './stocks.ts'

/**
 * WHAT A PRINT IS, AND HOW IT LEAVES.
 *
 * Every export in this lane returns the same small object — bytes, a name, and how big it
 * turned out — so the panel has one thing to hand to one function, and the difference
 * between a raster and a vector is a MIME type rather than a second code path.
 *
 * ── THE DOWNLOAD IS AN ANCHOR AND A REVOKED URL ──────────────────────────────
 * `showSaveFilePicker` is better and is not everywhere; the anchor is everywhere. The
 * object URL is revoked on the next turn of the event loop rather than immediately, because
 * revoking it in the same task as the click races the browser's own read of it in Safari —
 * the download silently produces a zero-byte file and nothing anywhere reports an error.
 */

/** Bytes, a name, and the scale that was actually achieved (1 for anything not scaled). */
export interface Print {
  readonly blob: Blob
  readonly filename: string
  readonly scale: number
  /** The named edition, present on Still / Plate / Field, absent on Film. */
  readonly stock?: StillStockId
  /** What a PLATE drew, when it was one. Absent on the raster prints, which have no elements
   *  to count and no grain to declare. See `plate.ts`'s `BUDGET.dabs`. */
  readonly plate?: {
    readonly elements: number
    readonly dabs: number
    readonly dabsInFocus: number
    readonly grain: number
    readonly limbs: number
    readonly bytes: number
  }
}

/** A canvas as PNG bytes. `toBlob` rather than `toDataURL`: a 6,000-pixel still is 40 MB of
 *  base64 as a string and 30 MB as bytes, and only one of those has to be held twice. */
export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('This browser would not encode the print.'))
    }, 'image/png')
  })
}

/** An SVG document as bytes. */
export function toSvg(markup: string): Blob {
  return new Blob([markup], { type: 'image/svg+xml;charset=utf-8' })
}

/** Hand it to the browser. */
export function download(print: Print): void {
  const url = URL.createObjectURL(print.blob)
  const a = document.createElement('a')
  a.href = url
  a.download = print.filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
