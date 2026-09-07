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
import { fbm, smoothstep, valueNoise } from '../engine/noise.ts'
import {
  CORRIDOR_GROVE,
  CORRIDOR_GROVE_R,
  DENSITY_WAVELENGTH,
  ENTRY_FACING,
  ENTRY_XZ,
  EYE_HEIGHT,
  FLORA_TILE,
  GMARK_PER_TILE,
  GMARK_TILE,
  GMARK_TILES,
  GRAND_CLEARING_R,
  GRAND_TREE_XZ,
  GROVE_T0,
  GROVE_T1,
  GROVE_WAVELENGTH,
  TERRAIN_OCTAVES,
  TREE_CELL,
  TREE_CELLS,
  TREE_CELL_JITTER,
  TREE_CROWN_R,
  TREE_HEIGHT,
  TREE_HEIGHT_REF,
  TREE_HEIGHT_SKEW,
  TREE_MAX_PER_TILE,
  TREE_SCALE_CROWN_R,
  WORLD_SEED,
  streamsFor,
} from './config.ts'
import {
  COVER_BIAS,
  GROVE_BIAS,
  STATURE_HEIGHT,
  STATURE_REF,
  type GardenSchema,
  type GroveCharacter,
} from './schema.ts'
import { FLOOR_LIVE_GROUND_MARKS } from './floor.ts'
import { PAINTED_GARDEN } from '../vision.ts'
import { paintedEntrance, paintedCandidate, paintedExists } from './paintedPlanting.ts'
import { paintedTree } from './paintedRecipe.ts'

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

/**
 * ── THE COMPOSITION'S FOUR NUMBERS ───────────────────────────────────────────
 *
 * Every one of them is a bound rather than a taste, and every one is checked from the other
 * end by `tools/entrycensus.mjs`, which measures the composition off the ENGINE's crowns and
 * reports how often the shot still breaks. A number here that is too loose shows up there as
 * a break rate that did not go to zero; too tight shows up as a redraw cost.
 *
 * `ENTRY_CORRIDOR_R` — how far off the sightline a trunk must stand. The landmark subtends
 *   about 6.5° at 275 m; a crown that reaches within this of the line covers enough of it to
 *   take the silhouette below the two thirds the census calls visible.
 * `ENTRY_CORRIDOR_D` — how far along the sightline the corridor is enforced. Past 140 m an
 *   ordinary crown is angularly smaller than the landmark and can no longer hide it.
 * `ENTRY_NEAR_R` — the foreground. A crown inside this of the eye fills more than the third
 *   of the frame's width the census allows, whatever bearing it stands on.
 * `ENTRY_CROWN_BOUND` — the factor from a candidate's NOMINAL crown radius to a bound on its
 *   realised envelope, which `treeArmature` decides and this file deliberately does not
 *   replicate. Over 1, and conservatively so: the cost of being wrong high is a redraw.
 */
export const ENTRY_CORRIDOR_R = 11
export const ENTRY_CORRIDOR_D = 140
export const ENTRY_NEAR_R = 22
export const ENTRY_CROWN_BOUND = 1.6

/** Where the terrain is sampled along the sightline, as fractions of the range to the
 *  landmark, and how far under the ray the ground has to stay. The clearance is not zero
 *  because a ray that grazes the ground is a landmark standing in a haze of hillside. */
const ENTRY_GROUND_LADDER = [0.06, 0.12, 0.2, 0.3, 0.42, 0.56, 0.7, 0.85, 0.94]
const ENTRY_GROUND_CLEARANCE = 1.5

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
 * THE GROVE FIELD'S FORMULA, flat — `densityWith`'s sibling, here for `densityWith`'s reason.
 *
 * `field.ts` caches the installed world's grove parameters in module locals because `groveAt`
 * runs once per tree candidate. This has to answer for a world that is not installed yet, so
 * it takes them flat, and `field.ts` imports it rather than keeping a second copy.
 *
 * The corridor grove is folded in with `max` exactly as it is there: it is authored, it does
 * not move with the seed, and a predicate that could not see it would be blind to the one
 * stand of trees this world guarantees.
 */
export function groveWith(
  seed: number,
  wavelength: number,
  lo: number,
  hi: number,
  on: boolean,
  corridor: boolean,
  x: number,
  z: number,
): number {
  const field = on ? smoothstep(lo, hi, fbm(x, z, seed, wavelength, 2, 0.4)) : 0
  if (!corridor) return field
  const d = Math.hypot(x - CORRIDOR_GROVE[0], z - CORRIDOR_GROVE[1])
  return Math.max(field, smoothstep(CORRIDOR_GROVE_R, CORRIDOR_GROVE_R * 0.3, d))
}

/**
 * THE HEIGHT FUNCTION'S OCTAVE SUM, flat. `terrain.ts` imports it (LAWS §4 — there is ONE
 * height function, and this is where the arithmetic of it lives so that a module which cannot
 * reach `three` can still ask where the ground is).
 */
export function heightWith(seeds: readonly number[], x: number, z: number): number {
  let h = 0
  for (let i = 0; i < TERRAIN_OCTAVES.length; i++) {
    const { wavelength, amplitude } = TERRAIN_OCTAVES[i]
    h += amplitude * valueNoise(x / wavelength, z / wavelength, seeds[i]).v
  }
  return h
}

/**
 * ── THE ENTRY COMPOSITION, AS A PREDICATE ON THE SEED ────────────────────────
 *
 * `plantsAGarden` asks whether there is GRASS where the witness wakes. This asks whether
 * there is a PICTURE, and it exists because the answer turned out to be no about two visits
 * in five.
 *
 * The entry pose is a constant and the two landmarks it is composed from are seed-independent
 * (see `ENTRY_XZ`), so the ANGLES the composition is made of survive any country. What does
 * not survive is everything between the eye and the landmark, and that is all the seed's:
 * measured over 48 fresh visits, **40% of them broke the shot** — 38% with the grand tree less
 * than two thirds visible and 23% with a single ordinary crown filling more than a third of
 * the frame's width. A third of those were trees and a fifth were the ground itself rising
 * across the sightline.
 *
 * Thinning the population did not fix it and could not: measured again on the canopy lane's
 * garden the rate was **42%**, because a shot is broken by ONE tree in the wrong place and
 * fewer trees are not fewer wrong places. So the composition is met the way the floor is met —
 * by drawing a seed that has one.
 *
 * ── IT IS A SECOND READER OF THE PLACEMENT, AND THAT IS DELIBERATE ───────────
 *
 * Same shape as `liveGroundMarksAt` above, and the same discipline: it runs the tree
 * candidate loop that `Flora.buildTile` runs, over the same stream, in the same draw order,
 * with the same fixed arity, and applies the same acceptance test. It is a second READER of
 * one law rather than a second law, and `tools/entrycensus.mjs` binds the two by measuring
 * the composition off the ENGINE's own crowns and reporting the rate this predicate was
 * supposed to have removed. A copy that drifts shows up there as a break rate that stops
 * going down.
 *
 * ── THE PAINTED POPULATION ─────────────────────────────────────────────────
 *
 * Painted placement and existence are shared with Flora through paintedPlanting. Its
 * pure paintedTree recipe provides the real envelope, including lean and hanging sprays.
 * The historical branch below keeps its conservative bound for the original renderer.
 *
 * The original ARMATURE. A crown's realised envelope comes out of `treeArmature`, which is 150 lines
 * of branch solving, and a copy of it here would be the drift this project has already paid
 * for twice. So a candidate is treated as an occluder of radius `crownR × ENTRY_CROWN_BOUND`
 * centred on its trunk — a BOUND rather than a measurement, chosen so the predicate errs
 * toward refusing a seed it could have kept. Refusing one costs a redraw; keeping one costs
 * the frame a visitor arrives on.
 *
 * It also does not replicate `plantWhatFits`. A candidate the tile's crown budget will refuse
 * to plant is counted here as a tree, which is the same conservative direction.
 */
function entryOccluded(schema: GardenSchema, seed: string): boolean {
  const stream = streamsFor(seed)
  const terrain = TERRAIN_OCTAVES.map((_, i) => hashId(stream.terrainOctave(i)) | 0)
  const groveSeed = hashId(stream.groveField) | 0
  const groveOn = schema.groves.character !== 'none'
  const gb = groveOn ? GROVE_BIAS[schema.groves.character as Exclude<GroveCharacter, 'none'>] : 0
  const groveWavelength = GROVE_WAVELENGTH * schema.groves.scale
  const corridor = schema.groves.corridor
  const grove = (x: number, z: number): number =>
    groveWith(groveSeed, groveWavelength, GROVE_T0 + gb, GROVE_T1 + gb, groveOn, corridor, x, z)

  const [ex, ez] = ENTRY_XZ
  const eyeY = heightWith(terrain, ex, ez) + EYE_HEIGHT

  // THE TARGET. The landmark's crown centre, at the fraction of its own height the crown sits
  // at — the same 0.72 `tools/entrycensus.mjs` aims its ray lattice from, so the predicate and
  // the measurement are pointed at the same object.
  const [gx, gz] = GRAND_TREE_XZ
  const grandY = heightWith(terrain, gx, gz) + STATURE_HEIGHT[schema.grandTree.stature] * 0.72
  const dx = gx - ex
  const dz = gz - ez
  const range = Math.hypot(dx, dz)
  const ux = dx / range
  const uz = dz / range

  // ── THE GROUND ──
  // A ladder rather than a march: the ground either clears a sightline to a 26 m landmark
  // 275 m away or it does not, and it does not change its mind inside a 5 m window.
  for (const s of ENTRY_GROUND_LADDER) {
    const px = ex + dx * s
    const pz = ez + dz * s
    const rayY = eyeY + (grandY - eyeY) * s
    if (heightWith(terrain, px, pz) > rayY - ENTRY_GROUND_CLEARANCE) return true
  }

  // ── THE TREES ──
  // Only the tiles the corridor touches, and only out to `ENTRY_CORRIDOR_D`: past that a crown
  // is smaller than the landmark it would have to hide.
  const halfTiles = Math.ceil((ENTRY_CORRIDOR_R + ENTRY_NEAR_R) / FLORA_TILE) + 1
  const tx0 = Math.floor(ex / FLORA_TILE)
  const tz0 = Math.floor(ez / FLORA_TILE)
  const spanT = Math.ceil(ENTRY_CORRIDOR_D / FLORA_TILE)
  const seen = new Set<number>()
  for (let step = 0; step <= spanT; step++) {
    const cx = ex + ux * step * FLORA_TILE
    const cz = ez + uz * step * FLORA_TILE
    const btx = Math.floor(cx / FLORA_TILE)
    const btz = Math.floor(cz / FLORA_TILE)
    for (let dtz = -halfTiles; dtz <= halfTiles; dtz++) {
      for (let dtx = -halfTiles; dtx <= halfTiles; dtx++) {
        const tx = btx + dtx
        const tz = btz + dtz
        // Tiles overlap between steps; a tile walked twice would be a tile whose stream is
        // drawn twice, which costs time and answers the same question.
        const key = (tx - tx0 + 512) * 1024 + (tz - tz0 + 512)
        if (seen.has(key)) continue
        seen.add(key)
        if (treeBreaksEntry(schema, seed, stream, grove, terrain, tx, tz, ex, ez, eyeY, ux, uz)) return true
      }
    }
  }
  return false
}

/**
 * One tile's candidates, against the composition. FIXED ARITY — ten draws per candidate slot,
 * in `Flora.buildTile`'s order, whatever this function decides about any of them.
 */
function treeBreaksEntry(
  schema: GardenSchema,
  seed: string,
  stream: ReturnType<typeof streamsFor>,
  grove: (x: number, z: number) => number,
  terrain: readonly number[],
  tx: number,
  tz: number,
  ex: number,
  ez: number,
  eyeY: number,
  ux: number,
  uz: number,
): boolean {
  const place = rngFor(stream.floraTile(tx, tz))
  const ox = tx * FLORA_TILE
  const oz = tz * FLORA_TILE
  const mTrees = schema.species.trees
  const clearing = schema.grandTree.present
    ? GRAND_CLEARING_R * (STATURE_HEIGHT[schema.grandTree.stature] / STATURE_REF)
    : 0
  const entrance = PAINTED_GARDEN ? paintedEntrance(ENTRY_XZ, ENTRY_FACING) : []
  let breaks = false
  for (let i = 0; i < TREE_MAX_PER_TILE; i++) {
    const jx = place()
    const jz = place()
    const accept = place()
    const heightU = place()
    place() // trunk radius
    const crownRU = place()
    place() // crown height
    place() // crown mark jitter
    place() // lean azimuth
    place() // lean amount
    if (breaks) continue

    let x: number
    let z: number
    if (TREE_CELLS > 0) {
      x = ox + ((i % TREE_CELLS) + 0.5 + (jx - 0.5) * TREE_CELL_JITTER) * TREE_CELL
      z = oz + (((i / TREE_CELLS) | 0) + 0.5 + (jz - 0.5) * TREE_CELL_JITTER) * TREE_CELL
    } else {
      x = ox + jx * FLORA_TILE
      z = oz + jz * FLORA_TILE
    }
    const painted = PAINTED_GARDEN ? paintedCandidate(seed, tx, tz, i, x, z, heightU, crownRU, entrance) : null
    if (painted) { x = painted.x; z = painted.z }
    const g = grove(x, z)
    if (painted ? !paintedExists(schema, painted, g, accept, entrance) : !(accept < g * g * mTrees)) continue
    if (!painted && clearing > 0 && Math.hypot(x - GRAND_TREE_XZ[0], z - GRAND_TREE_XZ[1]) < clearing) continue

    const height = lerp(TREE_HEIGHT[0], TREE_HEIGHT[1], Math.pow(heightU, TREE_HEIGHT_SKEW))
    const measured = painted ? paintedTree({ ...painted, seed: `${seed}:${tx}:${tz}:${i}` },
      (px, pz) => heightWith(terrain, px, pz)) : null
    const crownR = measured?.cr ?? lerp(TREE_CROWN_R[0], TREE_CROWN_R[1], crownRU) *
      Math.pow(height / TREE_HEIGHT_REF, TREE_SCALE_CROWN_R) * ENTRY_CROWN_BOUND
    if (measured) { x = measured.cx; z = measured.cz }

    // Where it stands relative to the eye, resolved along and across the sightline.
    const rx = x - ex
    const rz = z - ez
    const along = rx * ux + rz * uz
    const across = Math.abs(rx * uz - rz * ux)

    // 1 · IN THE CORRIDOR — it stands between the witness and the landmark.
    if (along > 0 && along < ENTRY_CORRIDOR_D && across < (measured ? 1 + 14 * along / 275 : ENTRY_CORRIDOR_R) + crownR) breaks = true

    // 2 · IN THE FOREGROUND — near enough that its crown alone fills the frame. Any bearing,
    // because a crown beside the eye is as much in the frame as one in front of it, and the
    // pose does not look where this function is standing.
    if (measured) {
      const forward = -Math.sin(ENTRY_FACING) * rx - Math.cos(ENTRY_FACING) * rz
      const side = Math.cos(ENTRY_FACING) * rx - Math.sin(ENTRY_FACING) * rz
      const distance = Math.hypot(rx, rz, measured.cy - eyeY)
      const halfFrame = Math.atan(Math.tan(46 * Math.PI / 360) * (1440 / 900))
      if (forward > 0 && Math.abs(side / forward) < Math.tan(halfFrame) * 1.4
        && Math.atan2(crownR, distance) / halfFrame > 0.30) breaks = true
    } else if (Math.hypot(rx, rz) < ENTRY_NEAR_R + crownR) breaks = true
    void eyeY
    void terrain
  }
  return breaks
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
 * DOES THIS SEED OPEN ON THE PICTURE THE ENTRY POSE PROMISES?
 *
 * The composition's half of the same question `plantsAGarden` asks about the floor, and the
 * two are deliberately separate predicates rather than one: they fail for different reasons,
 * they are wanted by different callers, and `tools/entrycensus.mjs` and `tools/seeds.mjs`
 * report them apart. `drawSeed` wants both.
 *
 * Only a world with a landmark has a composition to protect. `grandTree.present: false` is a
 * coherent garden — `minimal` is one — and asking it to frame a tree it does not have would
 * refuse every seed on earth and spend the whole draw budget doing it.
 */
export function composesTheEntry(schema: GardenSchema, seed: string): boolean {
  if (!schema.grandTree.present) return true
  return !entryOccluded(schema, seed)
}

/**
 * How many seeds a visit looks at before it settles for the best it drew.
 *
 * A backstop, not a budget — and the distinction is what let this number move from 8 to 24
 * without costing a visit anything. `drawSeed` returns on the FIRST seed that answers both
 * questions, so this bounds the unlucky tail and never the common case: measured over 400
 * visits, the mean is **2.98 draws and 1.75 ms**, and raising the cap does not move either.
 *
 * Eight was right when the only question was the floor, which 87% of seeds answered. The
 * composition predicate answers on **37.9%** of them, so eight draws left a 2.2% tail that
 * fell through to *the best of eight* — and the census found exactly that: 2 of 48 visits
 * still opening on a broken shot, both of them fall-throughs rather than predicate misses.
 * At 24 the tail is p ≈ 0.621²⁴ ≈ 9e-6, which is a visit in a hundred thousand.
 *
 * The predicate is deliberately stricter than the picture needs — it refuses about 62% of
 * seeds where the engine's own crowns break only 42% of frames — because everything it
 * bounds, it bounds conservatively (see `ENTRY_CROWN_BOUND`). That gap is paid in draws at
 * 0.04 ms each, which is the cheap end to pay it at.
 */
export const SEED_DRAWS = 24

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
  let bestComposes = false
  for (let i = 0; i < tries; i++) {
    const seed = draw()
    // THE COMPOSITION IS ASKED FIRST, and it is the cheaper question — a corridor of tiles
    // against a grove field, against twenty-five tiles of ground-mark loop. A seed that opens
    // on a wall of trees is refused before anything counts its grass.
    const composes = composesTheEntry(schema, seed)
    const marks = composes ? liveGroundMarksAt(schema, seed, ENTRY_XZ[0], ENTRY_XZ[1], gate) : 0
    if (composes && marks >= gate) return seed
    // KEEP THE BEST, and rank the composition ABOVE the floor when the draws run out.
    //
    // The two failures are not equally bad and the ordering says which. A thin floor is a
    // garden that is sparse underfoot — a visitor sees a real picture of a sparser world. A
    // broken composition is the frame the visit OPENS on being a wall of trees, which is the
    // one thing this pose exists to promise and the one thing a visitor cannot walk around
    // before they have seen it.
    if ((composes && !bestComposes) || (composes === bestComposes && marks > bestMarks)) {
      best = seed
      bestMarks = marks
      bestComposes = composes
    }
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
