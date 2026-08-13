/**
 * THE TIMESTAMP BAR — the only text an export is now allowed to carry, and only when asked.
 *
 * Pre-launch review, 2026-08-13: **the export is the image, nothing else.** Every print used
 * to leave on a SHEET — a sentence set large at the top, a colophon in small mono at the
 * bottom, margins of paper around the picture (`sheet.ts`). It was a good document and it is
 * the wrong object: what somebody wants out of this is the picture, and a picture with a
 * caption baked into it cannot be put anywhere a picture goes.
 *
 * So the furniture is gone and this is what replaced it — off by default, and when it is on:
 *
 *     A BLACK BAR APPENDED BENEATH THE FRAME. NEVER OVER IT.
 *
 * That "never over it" is the whole difference from an overlay. An overlay costs you pixels
 * of the picture and cannot be removed afterwards; a bar below costs you nothing you wanted
 * and can be cropped off in one gesture. The image inside the export is byte-identical
 * whether the bar is there or not, which is what makes the checkbox a free choice rather
 * than two different pictures.
 *
 * ── ONE BAR, THREE MEDIA ─────────────────────────────────────────────────────
 * The still is a canvas, the plate is SVG, the field is now SVG too. They share this file
 * rather than each drawing their own, so the bar is one design and not three that resemble
 * each other. What differs between them is only how a rectangle and a line of text are
 * spelled.
 *
 * It is BLACK on every stock, including the plotter's near-white and the field's cream. A
 * bar that took the paper's colour would be part of the picture; this one is deliberately
 * not — it is a label attached to the bottom, and it should look attached.
 */

import { colophonOf, PRINT_FACE, titleOf, type Provenance } from './sheet.ts'

/** JetBrains Mono, as the review asked for. Same face the interface's instrument register
 *  uses (`fonts.css`), so a bar and a HUD line are recognisably the same voice. */
export const STAMP_FACE = PRINT_FACE

export const STAMP_INK = '#e8ecf1'
export const STAMP_PAPER = '#000000'

/**
 * The bar's proportions, against the picture's WIDTH — the same rule the sheet used, and for
 * the same reason: a still at 4× and a field at 2,400 units have no size in common, and a bar
 * measured in points would be a hairline on one and a banner on the other.
 *
 * "Small" is the brief. 1.05 % of the width sets a 2,000-pixel print's line at 21 px, which
 * is a caption rather than a title, and the bar is a little over twice that so the type has
 * air above and below it.
 */
const S = {
  size: 0.0105,
  height: 0.026,
  padX: 0.014,
  /** Never smaller than this in device pixels, or a 1× still on a small window sets type
   *  nobody can read and the bar stops being worth its rows. */
  minSize: 9,
} as const

export interface Stamp {
  /** How much taller the export is because of it. Zero when it is off. */
  readonly height: number
  readonly text: string
  readonly size: number
  readonly padX: number
}

/**
 * The line itself: the garden's name, its seed, the date the print was pulled, and where to
 * find it. Exactly the details the old colophon carried — this is a change of PLACE and of
 * default, not a change of what is worth recording.
 *
 * The sentence that grew the garden leads it when there was one, because a person reading
 * this back wants to know what they asked for before they want to know the seed.
 */
export function stampText(p: Provenance, now: Date): string {
  const said = titleOf(p)
  const rest = colophonOf(p, now)
  return said && !rest.startsWith(said) ? `${said}  ·  ${rest}` : rest
}

/**
 * The advance width of one character, in ems. JetBrains Mono is 600/1000.
 *
 * ── AND THIS IS THE SECOND REASON THE BAR IS MONOSPACE ───────────────────────
 * The first is that it is the instrument voice. The second is that it makes the line's width
 * ARITHMETIC: a proportional face would have to be measured, canvas can measure and SVG
 * cannot, and the bar would then fit on the still and overflow on the field — which is
 * exactly what the first version did, running the line off the right edge of a 2,400-unit
 * print. One face, one constant, one answer on both media.
 */
const ADVANCE = 0.6

/** The bar's geometry for a picture this wide, or a zero-height one when it is switched off. */
export function stampFor(imageW: number, p: Provenance, now: Date, on: boolean): Stamp {
  if (!on) return { height: 0, text: '', size: 0, padX: 0 }
  const size = Math.max(S.minSize, Math.round(imageW * S.size))
  const padX = Math.round(imageW * S.padX)
  // The bar has one line and keeps its proportions whatever it is told; a line too long for
  // it is ellipsized rather than shrunk to fit, or a garden with a long name would print its
  // details at a different size from one with a short name.
  const room = Math.max(0, Math.floor((imageW - padX * 2) / (size * ADVANCE)))
  const full = stampText(p, now)
  return {
    height: Math.max(Math.round(size * 2.4), Math.round(imageW * S.height)),
    text: full.length <= room ? full : `${full.slice(0, Math.max(0, room - 1))}…`,
    size,
    padX,
  }
}

/** Paint it under a picture already drawn at `(0, imageH)` on a canvas `imageW` wide. */
export function drawStamp(
  ctx: CanvasRenderingContext2D,
  stamp: Stamp,
  x: number,
  y: number,
  width: number,
): void {
  if (stamp.height === 0) return
  ctx.fillStyle = STAMP_PAPER
  ctx.fillRect(x, y, width, stamp.height)
  ctx.fillStyle = STAMP_INK
  ctx.textBaseline = 'middle'
  ctx.font = `400 ${stamp.size}px ${STAMP_FACE}`
  ctx.fillText(stamp.text, x + stamp.padX, y + stamp.height / 2)
  ctx.textBaseline = 'alphabetic'
}

/** The same bar as SVG, for the two prints that leave as vectors. */
export function stampSvg(stamp: Stamp, x: number, y: number, width: number): string {
  if (stamp.height === 0) return ''
  return (
    `<g>` +
    `<rect x="${x}" y="${y}" width="${width}" height="${stamp.height}" fill="${STAMP_PAPER}"/>` +
    `<text x="${x + stamp.padX}" y="${y + stamp.height / 2}" dominant-baseline="middle"` +
    ` font-family="${STAMP_FACE}" font-size="${stamp.size}" fill="${STAMP_INK}">${escapeText(stamp.text)}</text>` +
    `</g>`
  )
}

const escapeText = (s: string): string =>
  s.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c] as string)
