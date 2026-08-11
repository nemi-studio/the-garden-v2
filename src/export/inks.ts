import type { FieldInk } from './options.ts'

/**
 * THE PRINT PALETTE — paper and ink, and why it is not `tokens.css`.
 *
 * `src/ui/tokens.css` describes an interface that glows: it is a screen palette, dark by
 * construction, and every value in it is chosen against the rendered frame behind it. A
 * print has no frame behind it. It has PAPER, which is the brightest thing in the picture,
 * and INK, which is the only thing that is not paper. Reusing the screen semantics here
 * would mean asking `--gd-surface` to mean two incompatible things, which is exactly the
 * failure the token file's two-layer split exists to prevent.
 *
 * So this is a second, much smaller palette, for the one medium that is not a screen. It
 * obeys the same rule the token file does: **every colour in the export path is named
 * here and nowhere else.** A hex anywhere under `src/export/` is a bug.
 *
 * ── THE PALETTE SWAP LANDS HERE ──────────────────────────────────────────────
 * These are placeholders in the true sense — they are what the prints look like until
 * Calvin supplies the hexes, and they are deliberately all in one table so that supplying
 * them is a diff in this file and nothing else moves. Nothing in `still.ts`, `field.ts` or
 * `plate.ts` names a colour.
 *
 * ── THREE MEDIA, AND THEY ARE NOT THE SAME MEDIUM ────────────────────────────
 *   STILL is a PHOTOGRAPH of a night garden. Its surround is dark, because a white border
 *         around a night frame reads as a mistake — the eye takes the paper for the
 *         subject and the picture for a hole in it.
 *   FIELD is INK ON PAPER. Cream stock, one ink, dots.
 *   PLATE is a PLOTTER SHEET. Near-white stock, one pen, lines.
 */

/** A print medium: what the sheet is, and what is put on it. */
export interface Stock {
  /** The sheet. */
  readonly paper: string
  /** The title line and the drawing. */
  readonly ink: string
  /** The colophon and any secondary rule — the same ink, quieter. */
  readonly quiet: string
}

/** STILL — a photograph. The surround is the void the world opens into (v1 `--scene-bg`). */
export const PHOTO: Stock = {
  paper: '#05080f',
  ink: '#dfe7ef',
  quiet: '#7f8b9b',
}

/** PLATE — a plotter sheet. One pen, near-white stock, and a hairline that is the pen
 *  lifted rather than a second colour. */
export const PLOTTER: Stock = {
  paper: '#f7f5ef',
  ink: '#1b2430',
  quiet: '#7c8794',
}

/** FIELD — the four inks the panel offers, on the one stock. Named after what they ARE, in
 *  the register the garden already speaks: a cobalt, a dusk, a night, and no colour at all.
 *  The NAMES live in `options.ts` with every other thing the panel can offer; only their
 *  values live here. */
export const FIELD_INKS: Readonly<Record<FieldInk, string>> = {
  cobalt: '#1f43c9',
  dusk: '#6b5a7e',
  night: '#16233f',
  mono: '#14161a',
}

/** The stock every field print is pulled on. Warmer than the plotter's, because a halftone
 *  wants a paper you can see between the dots. */
export const FIELD_PAPER = '#f2eee3'

/** The colophon's tier on a field print: the ink, thinned. Expressed as an alpha rather
 *  than a fifth colour, so it stays the same ink at any of the four. */
export const FIELD_QUIET_ALPHA = 0.55

/** The stock a field print of a given ink is pulled on. */
export const fieldStock = (ink: FieldInk): Stock => ({
  paper: FIELD_PAPER,
  ink: FIELD_INKS[ink],
  quiet: FIELD_INKS[ink],
})
