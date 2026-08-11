/**
 * THE REGION FIELD — where the land is meadow, where it is sparse, where it is bare.
 *
 * A sibling of `heightFor` (LAWS §4) and held to the same standard: a PURE FUNCTION OF
 * POSITION, seeded, continuous, total. Nothing accumulates; nothing is "built". The
 * ground mesh's tint, the ground-mark scatter, the tuft and bloom densities and the grove
 * placement all read these functions, so the land's regions agree with each other by
 * construction rather than by three systems being tuned to look similar.
 *
 * It also solves a smaller problem exactly. A finite mark field has an outer edge, and
 * an edge is a rim (LOOK.md §4). But because `densityAt` ALSO tints the terrain, the
 * marks are texture on top of variation that continues all the way to the horizon — so
 * when the marks fade out at ~30 m the region they described does not.
 */

import { fbm, smoothstep } from '../engine/noise'
import { densityWith } from './spawn'
import { CORRIDOR_GROVE, CORRIDOR_GROVE_R } from './config'
import { onFromWorld, onWorld } from './garden'

/**
 * ── PHASE 3A · THE FIELD IS WHERE THE SCHEMA LANDS FIRST ─────────────────────
 *
 * `ground.cover` and `groves.character` do not add or remove anything: they shift the
 * THRESHOLD BAND of the two smoothsteps below, and every consumer — the terrain's own
 * tint, the ground marks, the tufts, the trees, the blooms — reads the result. One dial
 * reaching five systems, which is what this file has been for since Phase 2.
 *
 * The values are cached in module locals via `onWorld` rather than looked up per call,
 * because `densityAt` runs once per terrain vertex (21,700 of them per re-centre) and once
 * per ground mark (105,000 per re-tile). The authored schema's bias is exactly 0 and its
 * scale exactly 1, so the shipped field is unchanged to the bit.
 */
/**
 * PHASE 4 · TWO FIELDS, NOT ONE.
 *
 * A transition draws two gardens at once, so the acceptance tests need both answers: a mark
 * exists in the world being tended FROM, or in the world being tended TO, or in both, and
 * that triple is what `flora.ts` writes into `aMarkGrow`.
 *
 * Held as two flat sets of module locals rather than as an array of objects, because
 * `densityAt` runs once per terrain vertex (21,700 per re-centre) and once per ground mark
 * (105,000 per re-tile) and a property chase per call is exactly the cost this file has
 * always been written to avoid. When nothing is being tended the two sets are equal, and
 * the second one is never read.
 */
let densitySeed = 0
let bloomSeed = 0
let groveSeed = 0
let densityWavelength = 1
let bloomWavelength = 1
let densityLo = 0
let densityHi = 1
let groveLo = 0
let groveHi = 1
let groveWavelength = 1
/** null → the seeded grove field is OFF. `none` is a statement about the world. */
let groveOn = true
let corridorOn = true

// The same, for the world being tended FROM.
let fDensityWavelength = 1
let fBloomWavelength = 1
let fDensityLo = 0
let fDensityHi = 1
let fGroveLo = 0
let fGroveHi = 1
let fGroveWavelength = 1
let fGroveOn = true
let fCorridorOn = true

onWorld((w) => {
  densitySeed = w.seeds.density
  bloomSeed = w.seeds.bloom
  groveSeed = w.seeds.grove
  densityWavelength = w.field.densityWavelength
  bloomWavelength = w.field.bloomWavelength
  densityLo = -0.45 + w.field.densityBias
  densityHi = 0.5 + w.field.densityBias
  groveOn = w.field.groveBias !== null
  const gb = w.field.groveBias ?? 0
  groveLo = w.field.groveT0 + gb
  groveHi = w.field.groveT1 + gb
  groveWavelength = w.field.groveWavelength
  corridorOn = w.field.corridor
})

onFromWorld((w) => {
  // The SEEDS are not re-read here, and that is the finding rather than an omission: they
  // are keyed off the seed, and tending changes the garden and never the country (LAWS §1).
  // Both fields are therefore the same noise looked at through two thresholds.
  fDensityWavelength = w.field.densityWavelength
  fBloomWavelength = w.field.bloomWavelength
  fDensityLo = -0.45 + w.field.densityBias
  fDensityHi = 0.5 + w.field.densityBias
  fGroveOn = w.field.groveBias !== null
  const gb = w.field.groveBias ?? 0
  fGroveLo = w.field.groveT0 + gb
  fGroveHi = w.field.groveT1 + gb
  fGroveWavelength = w.field.groveWavelength
  fCorridorOn = w.field.corridor
})

/**
 * How much wants to grow at (x, z), 0 (bare) → 1 (meadow).
 *
 * Two octaves at a long wavelength: the land should have REGIONS you walk between, not a
 * per-metre stipple. A witness crossing 80 m should pass through about one change of
 * character.
 */
export function densityAt(x: number, z: number): number {
  return densityWith(densitySeed, densityWavelength, densityLo, densityHi, x, z)
}

/**
 * The local taste for blooms, 0 → 1. A SEPARATE field from density on purpose: the
 * richest meadow is not automatically the most flowered one, and the decoupling is what
 * stops "lush" and "luminous" from being the same axis.
 *
 * It is deliberately NOT shifted by `ground.cover`: a bare garden that happens to flower
 * is a real garden, and folding the two would make "sparse" and "unflowered" one word.
 */
export function bloomBiasAt(x: number, z: number): number {
  return smoothstep(-0.35, 0.55, fbm(x, z, bloomSeed, bloomWavelength, 2, 0.5))
}

/**
 * Grove weight at (x, z), 0 (open) → 1 (deep in a grove). Coarse noise through a hard
 * threshold, so groves are BLOBS with open ground between them rather than a uniform
 * thinning of trees — you should be able to walk into one and out the other side.
 *
 * THE CORRIDOR GROVE is authored, not hoped for. The charter's Phase 2 test is that a
 * canopy closes overhead somewhere on a natural walking line between spawn and the
 * primary pole; leaving that to a seeded field means re-rolling the seed until it
 * happens, which is a worse kind of authoring pretending to be emergence. So one grove
 * centre is placed on the walk line by hand and blended in with `max`. Everything about
 * it below the centre — its trees, their species draws, their marks — is as seeded as
 * every other grove's.
 *
 * PHASE 3A: it is also why `groves.corridor` is a SEPARATE schema field from
 * `groves.character`. A description that says "wooded" has not said "and one of them is on
 * the path", and `character: 'none'` with `corridor: true` is a perfectly coherent garden
 * — one stand of trees on the walk line and open ground everywhere else.
 */
export function groveAt(x: number, z: number): number {
  let field = 0
  if (groveOn) {
    const n = fbm(x, z, groveSeed, groveWavelength, 2, 0.4)
    field = smoothstep(groveLo, groveHi, n)
  }
  if (!corridorOn) return field

  const dx = x - CORRIDOR_GROVE[0]
  const dz = z - CORRIDOR_GROVE[1]
  const d = Math.sqrt(dx * dx + dz * dz)
  const corridor = smoothstep(CORRIDOR_GROVE_R, CORRIDOR_GROVE_R * 0.3, d)

  return Math.max(field, corridor)
}

// ── the world being tended FROM ───────────────────────────────────────────────
//
// Same three functions, other half of the pair. Written out rather than parameterised: a
// branch on `which` inside `densityAt` would be a branch taken 105,000 times per re-tile in
// a world that is not transitioning 99.9% of the time, and these are four lines each.

export function densityFrom(x: number, z: number): number {
  return smoothstep(fDensityLo, fDensityHi, fbm(x, z, densitySeed, fDensityWavelength, 2, 0.45))
}

export function bloomBiasFrom(x: number, z: number): number {
  return smoothstep(-0.35, 0.55, fbm(x, z, bloomSeed, fBloomWavelength, 2, 0.5))
}

export function groveFrom(x: number, z: number): number {
  let field = 0
  if (fGroveOn) field = smoothstep(fGroveLo, fGroveHi, fbm(x, z, groveSeed, fGroveWavelength, 2, 0.4))
  if (!fCorridorOn) return field
  const dx = x - CORRIDOR_GROVE[0]
  const dz = z - CORRIDOR_GROVE[1]
  const corridor = smoothstep(CORRIDOR_GROVE_R, CORRIDOR_GROVE_R * 0.3, Math.sqrt(dx * dx + dz * dz))
  return Math.max(field, corridor)
}
