/**
 * WHERE THE WITNESS WAKES, on a country nobody has walked.
 *
 * Phase 3A named this file and did not write it:
 *
 * > `probeSpawn` is still unbuilt; `tools/probe.mjs` remains the way a fixture gets one.
 *
 * That was right for six fixtures whose spawns are written down and whose fourteen-pose
 * manifests are derived from them. `tools/probe.mjs` says why in its own header: *a spawn
 * that moved whenever a field constant was nudged would move all fourteen poses of every
 * manifest derived from it.*
 *
 * Phase 4 introduced the case that argument does not cover. Every visit now gets a **fresh
 * seed** (TENDING.md §1.1), so every visit is a different piece of country — and a fresh
 * country has no manifest to move, no recorded evidence to invalidate, and no written-down
 * spawn to use. Measured over 24 fresh seeds before this file existed: nobody arrived at an
 * unplanted world, and **3 of 24 woke on ground carrying under 4,000 live ground marks**,
 * which is thin grass underfoot in a garden that is otherwise full.
 *
 * So the rule this file implements is a split rather than a reversal:
 *
 *     A FIXTURE'S SPAWN IS WRITTEN DOWN. A FRESH COUNTRY'S SPAWN IS PROBED.
 *
 * ── IT COUNTS MARKS, BECAUSE THAT IS THE ONLY NUMBER THAT MEANT ANYTHING ─────
 * The floor's history is three attempts and two failures ([GARDENER §3.2](../../GARDENER.md)),
 * and both failures were the same failure: measuring something NEAR the quantity of interest
 * because it was easier to reach. `densityAt` at the spawn cleared by a wide margin on
 * gardens that planted almost nothing; a 60 u mean read 0.09 for a world with thirty marks
 * in it.
 *
 * So this does not sample a field. It runs the ground-mark field's own loop, over the same
 * twenty-five tiles the engine will load, drawing from the same stream in the same order,
 * and applies the same acceptance test — and it COUNTS. What it predicts is the number
 * `liveGroundMarks` will report, and `tools/seeds.mjs` asserts the two agree on every seed
 * it probes, which is the same discipline `tools/floor.mjs` applies to the floor's table:
 * *being right about a value is not evidence of being wired to anything* ([LAWS §11](../../LAWS.md)).
 *
 * ── IT IS PURE IN `(schema, seed)`, WHICH IS WHY IT COSTS THE LINK NOTHING ────
 * The spawn is not in the schema and not in the share format (SCHEMA.md §6). It does not
 * need to be: a link carries `(schema, seed)`, this function is a pure function of exactly
 * those two, so a link re-probes on the other machine and gets the same answer. Nothing
 * about the codec changes and nothing about a Phase 3B link stops working.
 *
 * ── IT IMPORTS NO THREE ──────────────────────────────────────────────────────
 * Same discipline as `floor.ts` and `patch.ts`: `node --test` can exercise it without a
 * browser, and it runs before `setWorld` — because where the witness wakes is an ARGUMENT to
 * `worldFor`, not a consequence of it.
 */

import { hashId, rngFor } from '../engine/rng.ts'
import { fbm, smoothstep } from '../engine/noise.ts'
import {
  DENSITY_WAVELENGTH,
  GMARK_PER_TILE,
  GMARK_TILE,
  GMARK_TILES,
  SPAWN_XZ,
  WORLD_SEED,
  streamsFor,
} from './config.ts'
import { COVER_BIAS, type GardenSchema } from './schema.ts'
import { FLOOR_LIVE_GROUND_MARKS } from './floor.ts'

/**
 * THE REGION FIELD'S FORMULA, and it lives HERE rather than in `field.ts` for a reason that
 * is about module graphs rather than about gardens.
 *
 * `field.ts` caches the INSTALLED world's parameters in module locals, because `densityAt`
 * runs once per terrain vertex and once per ground mark and cannot afford a lookup. This
 * function has to answer for a world that is not installed yet — the spawn is an ARGUMENT to
 * `worldFor`, not a consequence of it — so it takes its parameters flat.
 *
 * It is written down once, here, and `field.ts` imports it. The other direction does not
 * work: `field.ts` reaches `garden.ts` and therefore `three`, and this module has to stay
 * loadable by `node --test` and by the tools without a browser. One expression, and the file
 * that can be read by everything owns it.
 *
 * Biased slightly toward growth: bare ground should be a place you find, not the default
 * state of the world. `ground.cover` moves the whole band.
 */
export function densityWith(
  seed: number,
  wavelength: number,
  lo: number,
  hi: number,
  x: number,
  z: number,
): number {
  return smoothstep(lo, hi, fbm(x, z, seed, wavelength, 2, 0.45))
}

/**
 * THE RING WALK — the candidate spawns, in the order they are tried.
 *
 * A neighbourhood, not the world, and for `probe.mjs`'s reason rather than a new one: the
 * corridor grove is authored on the walk line from the authored spawn to the destination, so
 * a spawn three hundred metres away is a spawn with no grove on its walk line and silently
 * retires the charter's canopy test. Fifty-six metres is far enough to leave a bare lobe of
 * the region field and near enough that the corridor is still ahead of you.
 *
 * Eight bearings per ring, at a half-step offset on alternate rings so the pattern does not
 * lie along eight rays. Deterministic, closed-form, and the same on every machine — there is
 * no seeded randomness in the SEARCH, because the thing being searched is already seeded and
 * a random walk over it would only make the answer harder to reason about.
 */
export const PROBE_RINGS = [0, 8, 16, 24, 32, 40, 48, 56] as const
const PER_RING = 8

/** How many candidates the probe will spend before it settles for the best it has seen. */
export const PROBE_BUDGET = 24

export function probeCandidates(): Array<readonly [number, number]> {
  const out: Array<readonly [number, number]> = []
  for (let r = 0; r < PROBE_RINGS.length && out.length < PROBE_BUDGET; r++) {
    const radius = PROBE_RINGS[r]
    if (radius === 0) {
      out.push(SPAWN_XZ)
      continue
    }
    const offset = r % 2 === 0 ? 0 : Math.PI / PER_RING
    for (let i = 0; i < PER_RING && out.length < PROBE_BUDGET; i++) {
      const a = (i / PER_RING) * Math.PI * 2 + offset
      out.push([SPAWN_XZ[0] + Math.cos(a) * radius, SPAWN_XZ[1] + Math.sin(a) * radius])
    }
  }
  return out
}

/**
 * How many ground marks are alive with the witness standing at `(cx, cz)`.
 *
 * THE SAME LOOP `GroundMarkField.buildTile` RUNS, and it has to stay that way — the same
 * twenty-five tiles, the same stream, the same draw order, the same acceptance test. It is a
 * second READER of one law rather than a second law: `flora.ts` decides what a mark is, and
 * this counts how many of them there would be. `tools/seeds.mjs` binds the two by asserting
 * that this prediction equals the engine's `liveGroundMarks` on every seed it probes, which
 * is what stops the copy from drifting into a second source of truth ([LAWS §4](../../LAWS.md)'s
 * corollary).
 *
 * `stopAt` is an early exit and not an approximation: the question is *does this ground clear
 * the gate*, and once it has, counting the rest of the field costs 90,000 iterations to
 * refine a number nobody reads.
 */
export function liveGroundMarksAt(
  schema: GardenSchema,
  seed: string,
  cx: number,
  cz: number,
  stopAt = Infinity,
): number {
  const stream = streamsFor(seed)
  const densitySeed = hashId(stream.regionDensity) | 0
  const wavelength = DENSITY_WAVELENGTH * schema.ground.regionScale
  const bias = COVER_BIAS[schema.ground.cover]
  const lo = -0.45 + bias
  const hi = 0.5 + bias
  const grass = schema.species.grass

  const tx0 = Math.floor(cx / GMARK_TILE)
  const tz0 = Math.floor(cz / GMARK_TILE)
  const half = (GMARK_TILES - 1) / 2

  let live = 0
  for (let dz = -half; dz <= half; dz++) {
    for (let dx = -half; dx <= half; dx++) {
      const tx = tx0 + dx
      const tz = tz0 + dz
      const place = rngFor(stream.groundMarkTile(tx, tz))
      const ox = tx * GMARK_TILE
      const oz = tz * GMARK_TILE
      for (let k = 0; k < GMARK_PER_TILE; k++) {
        const x = ox + place() * GMARK_TILE
        const z = oz + place() * GMARK_TILE
        const accept = place()
        // FIXED ARITY, even here. The four draws below are the size, the squash, the
        // rotation and the tilt, and skipping them because this function does not place
        // anything would put every later mark on a different value — the exact failure
        // LAWS §3 exists to forbid, reached from the one place that only counts.
        place()
        place()
        place()
        place()
        if (!(accept > densityWith(densitySeed, wavelength, lo, hi, x, z) * grass)) live++
      }
      if (live >= stopAt) return live
    }
  }
  return live
}

export interface ProbeResult {
  readonly spawn: readonly [number, number]
  /** Live ground marks there. */
  readonly marks: number
  /** How many candidates were tried. 1 means the authored place was already good. */
  readonly tried: number
  /** True when the walk ran out of budget and settled for the best it had seen — i.e. NO
   *  candidate in the neighbourhood cleared the gate. False on every ordinary success. */
  readonly exhausted: boolean
}

/**
 * Walk to the nearest ground that clears the gate. Pure in `(schema, seed)`.
 *
 * The FIRST candidate is the authored waking place, so a country that is already good is one
 * probe and stops — which is the common case, measured at 21 of 24 seeds before this existed.
 * Ties are broken by distance because the rings are walked outward, so the answer is always
 * *the nearest place that works* rather than *the best place within fifty metres*: the
 * corridor is ahead of you either way, and a spawn that wandered to the richest patch would
 * be a spawn that stopped meaning "here".
 */
export function probeSpawn(schema: GardenSchema, seed: string, gate = FLOOR_LIVE_GROUND_MARKS): ProbeResult {
  const candidates = probeCandidates()
  let best: ProbeResult = { spawn: SPAWN_XZ, marks: -1, tried: 0, exhausted: true }
  for (let i = 0; i < candidates.length; i++) {
    const [x, z] = candidates[i]
    const marks = liveGroundMarksAt(schema, seed, x, z, gate)
    if (marks > best.marks) best = { spawn: candidates[i], marks, tried: i + 1, exhausted: true }
    if (marks >= gate) return { spawn: candidates[i], marks, tried: i + 1, exhausted: false }
  }
  // Nothing in the neighbourhood clears it. The best seen is still a real answer and it is
  // better than the authored place by construction — and `exhausted: true` says so out loud,
  // because a probe that quietly returned its best would be a probe nobody could tell had
  // failed.
  return best
}

/**
 * The spawn for a world about to be built.
 *
 * A FIXTURE'S SPAWN IS WRITTEN DOWN — it is a recorded probe result on the shipped seed, and
 * every manifest, contact sheet and rim sweep in this project is derived from it. Re-probing
 * it would move fourteen poses to answer a question nobody asked.
 *
 * A garden on ANY OTHER SEED has no written-down spawn that means anything, because a spawn
 * is a fact about a country and the country has changed. So it is probed.
 */
export function spawnFor(
  schema: GardenSchema,
  seed: string,
  recorded: readonly [number, number] | undefined,
): readonly [number, number] {
  if (seed === WORLD_SEED && recorded) return recorded
  return probeSpawn(schema, seed).spawn
}
