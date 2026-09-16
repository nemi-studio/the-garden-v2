/**
 * THE COLOUR SYSTEM — one palette, authored in sRGB, converted ONCE to linear.
 *
 * THE COLOUR-SPACE LAW (ported verbatim from v1, see LAWS.md §5):
 *   Every colour is AUTHORED in sRGB and LIVES in linear. There is exactly one
 *   `srgbToLinear` per shader seam and exactly one sRGB encode at the end of the
 *   pipeline. A value that crosses the seam must be TRANSFERRED, never REINTERPRETED.
 *
 * Consequence for this file: nothing below hands a raw hex to a shader. Everything is
 * `linearOf(hex)` at module load, and shaders receive linear triples.
 *
 * SKY AND HAZE SHARE THIS SYSTEM (charter §3, NO RIM). The distance-haze colour that
 * eats the terrain is not a fog colour picked to "look close enough" to the sky — it is
 * literally `skyColor(dir)` evaluated in the fragment's own view direction. That is why
 * the horizon can be a gradient band and never a line: the two sides of it are the same
 * function. See world/atmosphere.ts.
 */

import { Color } from 'three/webgpu'
import { onFromWorld, onWorld } from './garden'
import type { WoodlandStyle } from './woodland'

/** sRGB (0..1) → linear-sRGB. Byte-identical to three's ColorManagement.SRGBToLinear. */
export function srgbToLinear(c: number): number {
  return c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4)
}

/** linear-sRGB → sRGB (0..1). The inverse; used by tests and by readback reasoning. */
export function linearToSrgb(c: number): number {
  return c < 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 0.41666) - 0.055
}

export type LinearRgb = [number, number, number]

/** Author in sRGB hex, live in linear. The ONE transfer point for authored colour. */
export function linearOf(hex: string): LinearRgb {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
  const n = parseInt(h, 16)
  return [
    srgbToLinear(((n >> 16) & 255) / 255),
    srgbToLinear(((n >> 8) & 255) / 255),
    srgbToLinear((n & 255) / 255),
  ]
}

/** A three Color already in linear working space (ColorManagement handles the transfer). */
export const colorOf = (hex: string): Color => new Color().setStyle(hex, 'srgb')

// ── THE PALETTE ───────────────────────────────────────────────────────────────
// A dusk-into-night garden. Deep, but NOT v1's near-black stage: LOOK.md §6 says the
// mass belongs in the mid-tones and the darkness must be earned by a pole, so the
// horizon band here is authored bright (luma ~140) and the zenith is only moderately
// deep (luma ~40). The frame's tonal home is the long gradient between them.

// PHASE 3A MOVED THE FOUR SKY HUES OUT. They are the `dusk-teal` stop of the schema's
// `mood.sky` register now (`SKY_COLOURS` in schema.ts), and `Timeline` reads them from the
// resolved world. They are not duplicated here: two files holding "the sky's colour" is
// two definitions of what the sky is, and they diverge the first time one is tuned. Same
// for the four night hues in `NIGHT` below.
export const PALETTE = {
  /** Terrain albedo, plain ground. A mossy green the light can act on. */
  ground: '#55654b',
  /** Terrain albedo where the density field says MEADOW — richer, greener. The region
   *  field tints the GROUND ITSELF, not only the marks, so the mark layer is texture on
   *  top of variation that continues to the horizon rather than a carpet with an edge. */
  groundMeadow: '#4a6042',
  /** Terrain albedo where the field says BARE — paler, drier, stonier. */
  groundBare: '#6a6a58',
  /** The key light, coming FROM the pole — warm, low, raking. */
  keyLight: '#ffcf94',
  /** Sky fill (hemisphere up) — the whole dome as a soft source. This is what keeps the
   *  shadow side off the floor of the histogram. */
  fillSky: '#4e6e8c',
  /** Sky fill (hemisphere down) — bounce off the ground volume. */
  fillGround: '#38402e',

  /** The ONE SUBSTANCE's mark colour. One value for stars and for ground dust. */
  substance: '#cfd8e6',
} as const

// ── THE NIGHT ENDPOINT (t = T_SETTLE) ─────────────────────────────────────────
// The other authored end of the long dusk. BOTH endpoints are graded states: dusk holds
// the Phase 1 targets; deep night is admitted under the ref-05 conditional — mid-tone
// mass may fall, but only if the bright pole WIDENS (BASELINE-V2.md).
//
// Note what does and does not change. The sky drains to a cold near-black and the horizon
// loses most of its light, but every pole's gain rises only ~1.55×. Almost all of the
// night's contrast is bought by the SURROUND going away, not by the pole shouting. That
// is the difference between a night and a night-time photograph of a lamp — and it is the
// whole content of LOOK.md §6's "deep is fine; flat-and-dark is not".

export const NIGHT = {
  /** Extinction multiplier: the air thickens as the ground cools. */
  hazeScale: 1.5,
  /** Gain multiplier on every pole. Modest on purpose — see above. */
  poleScale: 1.4,
  /** The sky substance gains real brightness... */
  starGain: 2.0,
  /** ...and real POPULATION. At dusk only marks whose seeded reveal value is under this
   *  are drawn; by deep night all of them are. The field GROWS, it does not merely
   *  brighten — which is what a sky actually does as the light goes. */
  starRevealDusk: 0.22,
  /** Ground dust dims with everything else down here. */
  dustGain: 0.55,

  keyDusk: 3.1,
  keyNight: 0.62,
  secondaryDusk: 0.85,
  secondaryNight: 0.3,
  fillDusk: 2.05,
  fillNight: 0.34,
} as const

// ── THE AUTHORED-COLOUR CLAMP (ported from v1) ────────────────────────────────
//
// v1's deepest colour law: a growing thing does not get to pick its own colour. It gets
// an ANCHOR from a weighted table, and the result is clamped into night-garden discipline
// — saturation capped so nothing goes neon, lightness floored so nothing goes to mud,
// blooms lifted in value so they read LUMINOUS rather than merely pale.
//
// The clamp is a CONTRACT, not a suggestion: it is applied at the ONE point where a seed
// becomes a colour, so there is no path by which an out-of-palette value reaches a buffer.

/**
 * ── PHASE 3A · THE ANCHOR TABLE IS SELECTED, THE CLAMP IS NOT ────────────────
 *
 * The schema chooses WHICH hues are in the table (`palette.register` supplies four
 * foliage, `palette.accent` three bloom) and HOW MUCH OF IT they own
 * (`palette.blooms` supplies the cumulative weights). It cannot touch a single floor or
 * ceiling below, because LAWS §9 makes the clamp a CONTRACT: a growing thing does not
 * pick its own colour, and neither does a paragraph of prose about it. `abundant` reaches
 * 40% blooms without one value escaping the clamp, because the clamp is applied
 * downstream of every one of them at the one point where a seed becomes a colour.
 *
 * The authored register + accent + frequency are the seven hues and the seven thresholds
 * that shipped, verbatim — see `schema.ts`.
 *
 * MEMBERSHIP IS BY INDEX, NOT BY HUE VALUE. Phase 2's `isBloomHue` searched a list of
 * degrees, which is correct exactly while no two registers share a number; the moment a
 * warm foliage register and a pale accent both wanted 108° it would have silently given a
 * leaf the bloom floors. The table is ordered — four foliage then three bloom — so the
 * split is an index and cannot be ambiguous.
 */
let ANCHOR_HUES: readonly number[] = []
let ANCHOR_WEIGHTS: readonly number[] = []
let BLOOM_FROM = 4

/**
 * PHASE 4 · the same table for the world being tended FROM.
 *
 * A palette revision is the one kind that moves every mark in the world and no mark's
 * position — so `flora.ts` asks this file for a mark's colour TWICE, once per garden, and
 * writes both into the instance buffer. Equal to the table above whenever nothing is being
 * tended, and never read then.
 */
let FROM_HUES: readonly number[] = []
let FROM_WEIGHTS: readonly number[] = []
let FROM_BLOOM = 4

onWorld((w) => {
  ANCHOR_HUES = w.palette.anchorHues
  ANCHOR_WEIGHTS = w.palette.anchorWeights
  BLOOM_FROM = w.palette.bloomFrom
})

onFromWorld((w) => {
  FROM_HUES = w.palette.anchorHues
  FROM_WEIGHTS = w.palette.anchorWeights
  FROM_BLOOM = w.palette.bloomFrom
})

/** The shipped anchor names, kept as documentation of the `deep-green` / `gold-rose`
 *  register. Nothing reads them; `schema.ts` holds the tables. */
export const ANCHORS = {
  deepGreen: 148,
  sage: 128,
  teal: 176,
  blueGreen: 196,
  /** Luminous pale green — lit foliage. */
  paleGreen: 108,
  /** Warm gold, deliberately near the pole halo's hue (~32°). */
  bloomGold: 42,
  /** Dusky rose. */
  bloomRose: 348,
} as const

/** Foliage discipline — matte, deep, off grey. */
export const SAT_FLOOR = 0.16
export const SAT_CEILING = 0.42
export const LIGHT_FLOOR = 0.17
export const LIGHT_CEILING = 0.46
/** Bloom discipline — lifted in value so a bloom reads MOONLIT, saturated so it reads as
 *  an accent, still capped so it never goes neon. */
export const BLOOM_SAT_FLOOR = 0.34
export const BLOOM_SAT_CEILING = 0.55
export const BLOOM_LIGHT_FLOOR = 0.40
export const BLOOM_LIGHT_CEILING = 0.62

const clampN = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))

/** Pick an anchor INDEX from a [0,1) seed via the weighted table. */
export function pickAnchorIndex(seed: number): number {
  const s = clampN(seed, 0, 0.999999)
  for (let i = 0; i < ANCHOR_WEIGHTS.length; i++) if (s < ANCHOR_WEIGHTS[i]) return i
  return ANCHOR_WEIGHTS.length - 1
}

/** Pick an anchor hue from a [0,1) seed via the weighted table. */
export function pickAnchor(seed: number): number {
  return ANCHOR_HUES[pickAnchorIndex(seed)]
}

/** True when this anchor gets the bloom floors — decided by POSITION in the table, so two
 *  registers that happen to share a degree cannot confuse the clamp. */
export function isBloomIndex(i: number): boolean {
  return i >= BLOOM_FROM
}

/** HSL (h 0..360, s/l 0..1) → sRGB 0..1 triple. */
function hslToSrgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const hp = (((h % 360) + 360) % 360) / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  let r = 0
  let g = 0
  let b = 0
  if (hp < 1) [r, g, b] = [c, x, 0]
  else if (hp < 2) [r, g, b] = [x, c, 0]
  else if (hp < 3) [r, g, b] = [0, c, x]
  else if (hp < 4) [r, g, b] = [0, x, c]
  else if (hp < 5) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  const m = l - c / 2
  return [r + m, g + m, b + m]
}

export interface MarkColor {
  /** Albedo, LINEAR. Goes straight into an instanced colour buffer. */
  linear: LinearRgb
  /** True if this mark drew a bloom anchor — callers gate the LIT slice on it. */
  bloom: boolean
  hue: number
}

/**
 * THE one point where a seed becomes a mark colour.
 *
 * Three independent [0,1) draws (hue / saturation / lightness), so the caller decides
 * which streams they come from and the clamp stays stream-agnostic. Floors are applied
 * BEFORE ceilings so a ceiling always wins on any conflict — the matte-pigment invariant.
 * The sRGB→linear transfer happens here and exactly once (LAWS §5).
 */
/**
 * The hue seed at which the BLOOM anchors begin.
 *
 * `markColorIn` picks an anchor by walking the cumulative weights, so "give me a bloom hue" is
 * a statement about a seed THRESHOLD, not about a hue. The flower builder used to approximate
 * it as the literal `0.845`, which is the boundary for one particular `palette.blooms` stop and
 * silently wrong for the others — a garden set to `abundant` would have grown foliage-coloured
 * petals. Derived from the live table instead, so a palette revision moves it.
 */
export function bloomSeedFloor(): number {
  return BLOOM_FROM > 0 ? ANCHOR_WEIGHTS[BLOOM_FROM - 1] : 0
}

export function bloomSeedFloorFrom(): number {
  return FROM_BLOOM > 0 ? FROM_WEIGHTS[FROM_BLOOM - 1] : 0
}

/**
 * A BLOOM HUE AT FOLIAGE SATURATION — v1's `mixHex(stemColor, accent, petalMix)`, in this
 * palette's own terms.
 *
 * v1's petal is never the pure accent: it is the STEM's colour pulled part-way toward it, which
 * is what makes a v1 corolla read dusty rather than like poster paint. v2 cannot mix two
 * anchored colours without leaving the authored-colour clamp (LAWS §9), so it does the same
 * thing the only way the clamp allows: the petal keeps the BLOOM's hue and borrows the
 * FOLIAGE band's saturation — 0.16–0.42 against the bloom band's 0.34–0.55 — while keeping the
 * bloom's lightness, so it stays a lit thing rather than a dark one.
 *
 * It matters more than the numbers suggest because the grade multiplies saturation by 1.5 and
 * a petal is a LARGE lit face where a bloom dab is two centimetres: the same clamp value that
 * reads as a dusky fleck on a dab reads as poster paint on a petal.
 *
 * `bloom` is still reported true — this IS a bloom mark for every purpose the rest of the
 * engine has (the ember share, the luma cap, the anchor accounting). Only its saturation band
 * comes from the other half of the table.
 */
export function mutedBloomColor(hueSeed: number, satSeed: number, lightSeed: number): MarkColor {
  return markColorIn(ANCHOR_HUES, ANCHOR_WEIGHTS, BLOOM_FROM, hueSeed, satSeed, lightSeed, true)
}

/** The same, in the world being tended FROM. */
export function mutedBloomColorFrom(hueSeed: number, satSeed: number, lightSeed: number): MarkColor {
  return markColorIn(FROM_HUES, FROM_WEIGHTS, FROM_BLOOM, hueSeed, satSeed, lightSeed, true)
}

export function anchoredMarkColor(hueSeed: number, satSeed: number, lightSeed: number): MarkColor {
  return markColorIn(ANCHOR_HUES, ANCHOR_WEIGHTS, BLOOM_FROM, hueSeed, satSeed, lightSeed)
}

/**
 * The same mark's colour in the world being tended FROM (Phase 4).
 *
 * Same seeds, same clamp, other anchor table — which is the whole content of a palette
 * revision: a mark keeps its hue draw and lands on a different anchor. Idle, this returns
 * exactly what `anchoredMarkColor` returns, so `mix(a, a, r) = a` and nothing moves.
 */
export function anchoredMarkColorFrom(hueSeed: number, satSeed: number, lightSeed: number): MarkColor {
  return markColorIn(FROM_HUES, FROM_WEIGHTS, FROM_BLOOM, hueSeed, satSeed, lightSeed)
}

/** Woodland pigment uses the existing foliage saturation/lightness clamp. Birch,
 * willow and oak choose within the live register; copper beech has a named copper/
 * plum anchor family whose warm/cool offset follows that register as it is tended.
 * Bark is a separate authored surface, like the original trunk, never an emissive leaf. */
export function woodlandMarkColor(style: WoodlandStyle, hueSeed: number, satSeed: number, lightSeed: number, from = false): MarkColor {
  const hues = from ? FROM_HUES : ANCHOR_HUES
  const weights = from ? FROM_WEIGHTS : ANCHOR_WEIGHTS, bloom = from ? FROM_BLOOM : BLOOM_FROM
  const floor = bloom > 0 ? weights[bloom - 1] : 0
  const anchor = style === 1 ? .46 + hueSeed * .12 : style === 2 ? .02 + hueSeed * .13 : .18 + hueSeed * .34
  const light = lightSeed * (style === 1 ? .95 : style === 2 ? .65 : style === 4 ? .76 : .81)
  const sat = satSeed * (style === 4 ? .46 : .27)
  if (style !== 4) return markColorIn(hues, weights, bloom, floor * anchor, sat, light)
  const registerShift = ((hues[0] - 148 + 540) % 360 - 180) * .18
  const hue = (hueSeed < .58 ? 12 : 338) + registerShift
  const s = clampN(SAT_FLOOR + (SAT_CEILING - SAT_FLOOR) * sat, SAT_FLOOR, SAT_CEILING)
  const l = clampN(LIGHT_FLOOR + (LIGHT_CEILING - LIGHT_FLOOR) * light, LIGHT_FLOOR, LIGHT_CEILING)
  const rgb = hslToSrgb(hue, s, l)
  return { linear: rgb.map(srgbToLinear) as LinearRgb, bloom: false, hue }
}

function markColorIn(
  hues: readonly number[],
  weights: readonly number[],
  bloomFrom: number,
  hueSeed: number,
  satSeed: number,
  lightSeed: number,
  mutedBloom = false,
): MarkColor {
  const s0 = clampN(hueSeed, 0, 0.999999)
  let idx = weights.length - 1
  for (let i = 0; i < weights.length; i++) {
    if (s0 < weights[i]) {
      idx = i
      break
    }
  }
  const hue = hues[idx]
  const bloom = idx >= bloomFrom
  // A little hue play around the anchor so a field of one anchor is not one flat colour —
  // never enough to walk to the next anchor. The mark language is a few colours seen many
  // times, not many colours seen once.
  const h = hue + (satSeed - 0.5) * 12

  // A muted bloom borrows the foliage band's saturation — see `mutedBloomColor`.
  const satLo = bloom && !mutedBloom ? BLOOM_SAT_FLOOR : SAT_FLOOR
  const satHi = bloom && !mutedBloom ? BLOOM_SAT_CEILING : SAT_CEILING
  const lightLo = bloom ? BLOOM_LIGHT_FLOOR : LIGHT_FLOOR
  const lightHi = bloom ? BLOOM_LIGHT_CEILING : LIGHT_CEILING

  const s = clampN(satLo + (satHi - satLo) * satSeed, satLo, satHi)
  const l = clampN(lightLo + (lightHi - lightLo) * lightSeed, lightLo, lightHi)

  const [r, g, b] = hslToSrgb(h, s, l)
  return { linear: [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)], bloom, hue }
}

export type PaletteKey = keyof typeof PALETTE
