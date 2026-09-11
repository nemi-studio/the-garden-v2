/** The approved 30 fps portfolio frame, fitted without cropping or stretching.
 * Swap the envelope for portrait views; narrow/square views stay within its cost. */
export const FILM_BITRATE = 90_000_000
export function filmPixelRatio(cssWidth: number, cssHeight: number, limit: number): number {
  if (![cssWidth, cssHeight, limit].every(v => Number.isFinite(v) && v > 0)) {
    throw new Error('The garden needs a visible frame before it can record.')
  }
  const long = Math.max(cssWidth, cssHeight), short = Math.min(cssWidth, cssHeight)
  return Math.min(3840 / long, 2400 / short, limit / long)
}
