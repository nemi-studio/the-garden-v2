/**
 * FIELD — the current view as a dot-matrix print.
 *
 * One ink on cream stock, screened to a grid of dots. Not a filter over the frame: the frame
 * is measured, cell by cell, and re-drawn as ink coverage. What survives that is the thing a
 * halftone is good at — the shape of the light — and what does not survive it is everything
 * the still already says better.
 *
 * ── THE DOTS ARE THE LIGHT, NOT THE DARK ─────────────────────────────────────
 * The usual halftone puts ink where the image is dark. Here the polarity is inverted, and
 * the reason is what the picture is ABOUT: a pole, a horizon, and a sky that is brightest
 * where the light is. Ink-for-light draws the light — the pole comes off the press as the
 * one solid mass on the sheet, exactly as it is the one solid mass in the frame — and the
 * paper is left to do the work of the night, which is the job paper is best at.
 *
 * ── AREA, NOT RADIUS ─────────────────────────────────────────────────────────
 * `r ∝ √luminance`, so the *area* of the dot is linear in the light it stands for. Radius
 * proportional to luminance is the mistake every first halftone makes and it reads as a
 * print with no midtones: the mid-grey cell comes out at a quarter of the coverage it
 * should have.
 *
 * ── THE PRINT HAS ITS OWN SIZE ───────────────────────────────────────────────
 * The picture is laid out at a fixed width whatever the window was, so "fine" is the same
 * ruling on a laptop and on a large display. A pitch measured in screen pixels would mean a
 * different print on every machine, which is the one thing a named ruling must not do.
 *
 * ── IT LEAVES AS SVG (pre-launch review, 2026-08-13) ─────────────────────────
 * It was a PNG, which was a picture of a halftone rather than a halftone. The dots are the
 * only thing in this print and they are circles with known centres and known radii — there
 * was never anything here that needed rasterising, and Calvin needs to edit them. So the
 * frame is still measured to a raster (that is what a screen IS — a measurement of a
 * photograph), and what leaves is the geometry that measurement produced.
 *
 * The text left with the raster. The graphic and nothing else; details go under the picture
 * on the timestamp bar or not at all (`stamp.ts`).
 */

import type { Engine } from '../engine'
import { grabFrame } from './frame.ts'
import { stockFor, stockMetadata } from './stocks.ts'
import type { FieldOptions, Pitch } from './options.ts'
import { filenameFor, readyForPrint, type Provenance } from './sheet.ts'
import { stampFor, stampSvg } from './stamp.ts'
import { toSvg, type Print } from './print.ts'

/** The picture's width on the sheet, in print pixels. Every ruling below is against this. */
const PRINT_WIDTH = 2400

/**
 * Cell size, in print pixels. Three rulings and no fourth — a named ruling is a decision, and
 * a slider is the absence of one.
 *
 * ── SHIFTED FINER, 2026-08-13 ────────────────────────────────────────────────
 * They were `6 / 10 / 16`, and Calvin's reading of the three prints was that only the finest
 * held any detail: at 10 the grass is gone and at 16 the trees are. That is a fair
 * description of what a 2,400-wide print does at those rulings — a 16-unit cell is 150 dots
 * across the whole picture, which is a poster of a horizon rather than a print of a garden.
 *
 * So the whole range moved down one step, and the instruction fixes the middle exactly:
 * **the medium is today's finest.** The new fine is a genuinely fine screen — 600 dots
 * across, which is where the near grass starts to resolve as grass — and the new coarse is
 * the old medium, kept because a coarse ruling is a legitimate thing to want and it is now
 * the coarsest anybody would choose rather than the middle of the road.
 */
const PITCH: Readonly<Record<Pitch, number>> = {
  fine: 4,
  medium: 6,
  coarse: 10,
}

/**
 * How far a dot may exceed its cell at full coverage. Slightly over 1 so the brightest
 * regions close up into solid ink rather than stopping at a lattice of touching circles with
 * paper still showing through the diagonals — which is what an unclosed screen looks like,
 * and it reads as a printing fault rather than as a highlight.
 */
const FILL = 1.06

/**
 * ── THE SCREEN IS SET TO THE IMAGE, NOT TO A CONSTANT ────────────────────────
 *
 * The first version of this used a fixed response curve and it made an unreadable print: a
 * flat blue field at about 60% coverage everywhere, with the trees barely visible in it. The
 * diagnosis is worth keeping, because the instinct that produced it was exactly backwards.
 *
 * A night garden LOOKS dark and is not. Its sky at dusk sits around 40% luminance — a
 * midtone — and a curve chosen to "open up the darks" pushed that midtone to 45% ink before
 * the dot overlap was counted. The whole picture landed in the top half of the range and the
 * paper never got a word in.
 *
 * So the exponent is DERIVED from the frame in front of it: whatever this garden's median
 * cell turns out to be, it is printed at `TARGET_MID` coverage, and everything else falls
 * where it falls. That is what setting a screen IS — a platemaker measures the negative and
 * chooses the curve — and it means a deep-night garden and an ember one both come off the
 * press readable, which no single constant can do.
 *
 * The clamp is the honest part: below 1 the curve would lift a genuinely dark frame (right,
 * and rare), above 3.2 it would crush a washed-out one into three dots and a signature.
 */
const TARGET_MID = 0.14
const RESPONSE_RANGE: readonly [number, number] = [1, 3.2]

/** How far `scatter` may throw a dot off its cell, as a fraction of the pitch. */
const SCATTER = 0.42

/**
 * A deterministic value in [0, 1) from three integers.
 *
 * The print is not the world, so LAWS §1 does not reach it — but a print that came out
 * differently every time it was pulled from the same garden would be a print nobody could
 * ask for again, so `scatter` is seeded rather than random. Integer hash, no state, no
 * stream: a scatter print is a pure function of (cell, seed) exactly as the garden is a pure
 * function of its own.
 */
function hash01(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 2246822519) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** A seed string as one integer, so it can go into the hash above. */
function seedNumber(seed: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0
  }
  return h
}

/** Rec. 709 on the sRGB values as they will be seen. The frame is already display-referred
 *  (LAWS §5 did the one transfer at authoring), so nothing here is linearised. */
const luma = (d: Uint8ClampedArray, p: number): number =>
  (0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]) / 255

/**
 * The exponent that puts THIS frame's median cell at `TARGET_MID` coverage.
 *
 * A 256-bin histogram rather than a sort: the cell count runs to six figures at a fine
 * ruling, and the median only has to be right to a 256th of the range to choose a curve.
 */
function responseFor(data: Uint8ClampedArray): number {
  const bins = new Int32Array(256)
  let n = 0
  for (let p = 0; p < data.length; p += 4) {
    bins[Math.min(255, Math.round(luma(data, p) * 255))]++
    n++
  }
  let seen = 0
  let median = 0
  for (let i = 0; i < 256; i++) {
    seen += bins[i]
    if (seen * 2 >= n) {
      median = i / 255
      break
    }
  }
  // A frame with no midtone at all — all paper or all ink — has no curve to derive, and the
  // bottom of the range leaves it alone rather than dividing by a logarithm of one.
  if (!(median > 0.01) || median >= 0.99) return RESPONSE_RANGE[0]
  const g = Math.log(TARGET_MID) / Math.log(median)
  return Math.min(RESPONSE_RANGE[1], Math.max(RESPONSE_RANGE[0], g))
}

export async function field(
  engine: Engine,
  provenance: Provenance,
  options: FieldOptions,
): Promise<Print> {
  await readyForPrint()

  // Screened from a CLEAN frame. Grain is a per-pixel dither and a halftone of a dither is
  // noise at the ruling frequency — the two treatments are answers to the same question and
  // running both asks it twice.
  const frame = await grabFrame(engine, { scale: 1, grain: false })

  const printW = PRINT_WIDTH
  const printH = Math.round((PRINT_WIDTH * frame.height) / frame.width)
  const pitch = PITCH[options.pitch]

  // `weave` packs its rows closer, hexagonally, which is what makes the offset read as a
  // weave rather than as a grid someone nudged.
  const rowStep = options.texture === 'weave' ? pitch * 0.866 : pitch
  const cols = Math.ceil(printW / pitch) + 1
  const rows = Math.ceil(printH / rowStep) + 1

  // ONE box filter, done by the browser. Drawing the frame into a cols×rows canvas averages
  // each cell's whole footprint — which is what a screen measures — and it is both faster
  // and more correct than sampling one pixel per cell out of the full-size frame.
  const cells = document.createElement('canvas')
  cells.width = cols
  cells.height = rows
  const cellCtx = cells.getContext('2d', { willReadFrequently: true })
  if (!cellCtx) throw new Error('This browser would not give the export a 2D canvas.')
  cellCtx.imageSmoothingEnabled = true
  cellCtx.imageSmoothingQuality = 'high'
  cellCtx.drawImage(frame.image, 0, 0, cols, rows)
  // Thirty megabytes of decoded frame, released the moment the screen has been measured.
  frame.image.close()
  const data = cellCtx.getImageData(0, 0, cols, rows).data

  const stock = stockFor(options.stock)
  const stamp = stampFor(printW, provenance, new Date(), options.timestamp)

  const seed = seedNumber(provenance.seed)
  const maxR = (pitch * FILL) / 2
  const response = responseFor(data)

  /**
   * ── ONE `<circle>` PER DOT, AND WHY IT IS WORTH THE BYTES ────────────────
   *
   * The brief is that Calvin needs to edit this as vectors, and "as vectors" means the dots
   * are OBJECTS: selectable, movable, deletable, one at a time. Every cheaper encoding
   * available here gives that up —
   *
   *   · one `<path>` of arcs is a single object with a hundred thousand subpaths, which an
   *     editor will happily open and will not let you touch one dot of;
   *   · `<use>` against a unit circle halves the bytes and puts every dot behind a symbol
   *     reference, so editing one means breaking the link first;
   *   · a `<pattern>` is not a drawing of this garden at all.
   *
   * So it is circles, with the coordinates rounded to two decimals — at a 2,400-unit print
   * that is a hundredth of a print pixel, far below any plotter's or any eye's resolution,
   * and it is worth roughly a fifth of the file. The measured counts and sizes are in
   * DECISIONS; the short version is that the finest ruling is the only one that is genuinely
   * large, and it is large in the way a vector file is allowed to be.
   *
   * The dots are emitted in ROW ORDER inside one group, so a selection rectangle in an
   * editor picks up a contiguous band of the picture rather than a scatter — which is what
   * makes "edit it as vectors" mean something rather than merely be true.
   */
  const dots: string[] = []
  for (let row = 0; row < rows; row++) {
    const offset = options.texture === 'weave' && row % 2 === 1 ? pitch / 2 : 0
    for (let col = 0; col < cols; col++) {
      const t = Math.pow(luma(data, (row * cols + col) * 4), response)
      const r = maxR * Math.sqrt(t)
      if (r < 0.25) continue

      let cx = col * pitch + offset
      let cy = row * rowStep
      if (options.texture === 'scatter') {
        cx += (hash01(col, row, seed) - 0.5) * 2 * SCATTER * pitch
        cy += (hash01(row, col, seed ^ 0x9e3779b9) - 0.5) * 2 * SCATTER * pitch
      }
      // Clipped by the group below rather than skipped here: a dot whose centre is outside
      // the picture can still have ink inside it, and dropping it leaves a bald edge.
      dots.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"/>`)
    }
  }

  const height = printH + stamp.height
  const markup =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${printW}" height="${height}"` +
    ` viewBox="0 0 ${printW} ${height}">\n` +
    `  <metadata>${stockMetadata(stock)}</metadata>\n` +
    `  <defs><clipPath id="frame"><rect width="${printW}" height="${printH}"/></clipPath></defs>\n` +
    `  <rect width="${printW}" height="${printH}" fill="${stock.paper}"/>\n` +
    `  <g clip-path="url(#frame)" fill="${stock.ink}">\n    ${dots.join('\n    ')}\n  </g>\n` +
    `  ${stampSvg(stamp, 0, printH, printW, stock)}\n` +
    `</svg>\n`

  return {
    blob: toSvg(markup),
    filename: filenameFor(provenance, `field-${options.pitch}-${stock.value}`, 'svg'),
    scale: 1,
    stock: stock.value,
  }
}

/** Two decimals, trailing zeros dropped. A hundredth of a print pixel is below every device
 *  that will ever read this, and it is a fifth of the file. */
const n = (v: number): string => {
  const r = Math.round(v * 100) / 100
  return Number.isInteger(r) ? String(r) : String(r)
}
