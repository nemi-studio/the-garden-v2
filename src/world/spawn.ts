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
 * So the rule this file implemented was a split rather than a reversal:
 *
 *     A FIXTURE'S SPAWN IS WRITTEN DOWN. A FRESH COUNTRY'S SPAWN IS PROBED.
 *
 * ── AND THEN THE ENTRY FRAME BECAME A COMPOSITION ────────────────────────────
 * The ring walk is retired (DECISIONS, 2026-08-13). A visit now opens on an AUTHORED pose —
 * `ENTRY_XZ` / `ENTRY_FACING`, a framing of the grand tree with the destination off its
 * shoulder — and a pose that is a picture cannot be moved fifty-six metres to find grass
 * without ceasing to be that picture.
 *
 * The floor is not given up; it is asked from the other end. `plantsAGarden` runs the same
 * counting loop at the fixed waking place, and the boot path draws a seed until one says yes.
 * The witness no longer walks to the garden — the garden is drawn to fit where the witness
 * wakes. So the rule is now:
 *
 *     A FIXTURE'S SPAWN IS WRITTEN DOWN. A VISIT WAKES IN ONE COMPOSED PLACE.
 *
 * What stayed exactly as it was is everything below this paragraph: the counting loop, its
 * fixed arity, and its binding to the engine through `tools/seeds.mjs`.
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
 * The spawn is not in the schema and not in the share format (SCHEMA.md §6), and neither is
 * the facing. They do not need to be: a link carries `(schema, seed)` and the pose is now a
 * constant, so a link opens on the other machine in the same place, looking the same way.
 * Nothing about the codec changes and nothing about a Phase 3B link stops working.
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
  ENTRY_FACING,
  ENTRY_XZ,
  GMARK_PER_TILE,
  GMARK_TILE,
  GMARK_TILES,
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

/**
 * DOES THIS SEED PLANT A GARDEN WHERE THE WITNESS WILL BE STANDING?
 *
 * The acceptance test that replaced the ring walk, and it is the SAME question asked from the
 * other end. `probeSpawn` held the seed fixed and moved the witness until the ground was
 * good; this holds the WITNESS fixed and asks whether the ground is. Both use the counting
 * loop above, which is the part that was ever load-bearing.
 *
 * ── WHY THE END IT IS ASKED FROM CHANGED ─────────────────────────────────────
 * The entry frame is a composition (`ENTRY_XZ`), and a composition is a place you stand. A
 * probe that moves the witness up to fifty-six metres to find grass moves the camera, and a
 * camera that moves is a picture that is not the picture — the thing the entry pose exists to
 * promise. So the promise and the floor were in direct conflict, and only one of them is
 * about something a visitor can see from where they wake.
 *
 * The seed, though, is not a fact about anything until it is drawn. It is chosen in the boot
 * path (`freshSeed`, TENDING.md §1.1) precisely so that world code never reads a random
 * source, and choosing it *well* costs the same nothing that choosing it at all costs:
 * measured over 400 visits, a mean of 1.15 draws and 1.44 ms.
 *
 * ── WHAT IT IS NOT ───────────────────────────────────────────────────────────
 * It is not a guarantee about a SHARE LINK, and it was never going to be. A link carries a
 * seed that is already chosen, and a hand-typed `?seed=` was outside the floor before this
 * lane and is outside it now (BASELINE-V2 §7). What changed is that a link now also carries
 * the pose, so the person you hand it to stands where you stood — which is a stronger claim
 * about a link than re-probing ever made, and it is why the seeds a link can carry are seeds
 * a visit already accepted.
 */
export function plantsAGarden(
  schema: GardenSchema,
  seed: string,
  gate = FLOOR_LIVE_GROUND_MARKS,
): boolean {
  return liveGroundMarksAt(schema, seed, ENTRY_XZ[0], ENTRY_XZ[1], gate) >= gate
}

/**
 * How many seeds a visit looks at before it settles for the best it drew.
 *
 * A backstop, not a budget: measured over 400 visits the mean is 1.15 draws and the worst was
 * 4, at 1.26 ms a draw. Reaching eight means something changed about the world rather than
 * that this visit was unlucky (p ≈ 6e-8 at the measured rate).
 */
export const SEED_DRAWS = 8

/**
 * Draw a seed that plants a garden where the witness will be standing.
 *
 * `draw` is the caller's generator — `freshSeed()` in the boot path — so the randomness stays
 * exactly where TENDING.md §1.1 put it and this file stays pure and testable. It is the
 * counting loop that lives here, because deciding what counts as a planted garden is this
 * file's job and not the boot path's.
 *
 * It keeps the BEST of what it drew rather than the last. On the rare run that never clears
 * the gate, the last draw would be an arbitrary one of eight failures and the best is the
 * least bad — the difference costs nothing and is the difference between settling and giving
 * up.
 */
export function drawSeed(
  schema: GardenSchema,
  draw: () => string,
  tries = SEED_DRAWS,
  gate = FLOOR_LIVE_GROUND_MARKS,
): string {
  let best = ''
  let bestMarks = -1
  for (let i = 0; i < tries; i++) {
    const seed = draw()
    const marks = liveGroundMarksAt(schema, seed, ENTRY_XZ[0], ENTRY_XZ[1], gate)
    if (marks > bestMarks) {
      best = seed
      bestMarks = marks
    }
    if (marks >= gate) return seed
  }
  return best
}

/** Where the witness wakes, and which way they are facing. Neither is a garden fact and
 *  neither is in the schema or the share format (SCHEMA.md §6). */
export interface WakingPose {
  readonly spawn: readonly [number, number]
  /** Radians. Absent → the rig aims at the destination itself, which is what every fixture
   *  did before there was an entry composition to hold. */
  readonly facing?: number
}

/**
 * The pose for a world about to be built.
 *
 * A FIXTURE'S SPAWN IS WRITTEN DOWN — it is a recorded probe result on the shipped seed, and
 * every manifest, contact sheet and rim sweep in this project is derived from it. Re-deriving
 * it would move fourteen poses to answer a question nobody asked, so a recorded spawn on
 * `WORLD_SEED` is returned untouched and with no facing: the rig then aims at the destination
 * exactly as it always has, and nothing in `shots/` moves by a pixel.
 *
 * EVERYTHING ELSE IS A VISIT. A fresh seed and a share link both arrive with no recorded
 * spawn, and both get the authored entry pose — the same place, the same direction, the same
 * composition, every time. That is the whole of what "deterministic entry" means here, and
 * what makes it possible is that the two landmarks the frame is built on stand at
 * seed-independent coordinates.
 *
 * It does not take the schema, and that absence is the claim: nothing a gardener can say
 * moves where a visit opens or which way it looks. `spawnFor` took one because a probe had to
 * count the grass a description had asked for; a composition counts nothing.
 */
export function wakingPose(
  seed: string,
  recorded: readonly [number, number] | undefined,
): WakingPose {
  if (seed === WORLD_SEED && recorded) return { spawn: recorded }
  return { spawn: ENTRY_XZ, facing: ENTRY_FACING }
}
