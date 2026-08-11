/**
 * THE GARDEN FLOOR — the second stage of the trust boundary, and the only one that is
 * about gardens rather than about schemas.
 *
 * Phase 3A's own fixture review found it: `minimal` is a legal schema that renders an
 * UNPLANTED WORLD. Bare ground, no groves, no corridor, no landmark, and — measured at the
 * witness's waking place — **zero live marks of anything at all** (`tools/floor.mjs`).
 * That is fine as a fixture: it is the degenerate case the engine's structural guarantees
 * are tested against, and it must stay exactly as it is. It is not fine as somewhere prose
 * can send someone.
 *
 * ── TWO STAGES, COMPOSED, NOT ONE STAGE MERGED ───────────────────────────────
 *
 *     untrusted JSON ─► validateSchema   ─► a legal schema
 *                       (3A, FROZEN)
 *                    ─► applyGardenFloor ─► a legal schema that is also a garden
 *                       (3B, prose only)
 *
 * Folding this into `validateSchema` would clamp the `minimal` fixture — destroying the
 * degenerate test, moving fourteen poses and changing a published baseline — in order to
 * say something that is only true of PROSE. So the corpus does not pass through here and
 * the endpoint and the entry path do, which is what makes *"prose cannot reach an
 * unplanted world"* exactly true while `minimal` goes on being the test it was built to be.
 *
 * Both stages are idempotent and they compose: floored output re-validates clean and
 * re-floors to itself, so SCHEMA.md §4's *whatever comes out validates clean* survives.
 *
 * ── THE TABLE IS THE MEASUREMENT, NOT A MODEL OF IT ──────────────────────────
 *
 * `GROUND_MARKS` below is not a density, a threshold or a proxy. It is **how many marks are
 * actually alive** under the witness, counted by `tools/floor.mjs --measure` through
 * `liveGroundMarks` — the statistic LAWS §12 put on the debug API precisely because a draw
 * count reports 388,000 for the emptiest world and the fullest alike.
 *
 * It is a direct measurement because two attempts to model it both failed, and the failures
 * are the reason this file reads the way it does:
 *
 *   1. **One number per cover** (`densityAt` at `regionScale` 1). `tools/gardens.mjs` found
 *      two gardens that cleared it by a wide margin and planted almost nothing —
 *      `regionScale` moves the spawn relative to the regions, and it moves it by far more
 *      than the cover bias does.
 *   2. **A two-dimensional `densityAt` grid**, sampled over a 60 u disc. Better, and still
 *      wrong: the ground-mark field only reaches ~30 m, so a 60 u mean is dominated by a
 *      ring the marks never occupy. At `regionScale` 0.5 on lush ground it read 0.0913 —
 *      a planted garden — for a world with **thirty live marks in it**.
 *
 * Both mistakes are the same mistake: measuring something *near* the quantity of interest
 * because it was easier to measure than the quantity itself. LAWS §11's amendment says a
 * value being right is not evidence of it being wired to anything; this is the other half —
 * **a number being measured is not evidence of it being the number you needed.**
 *
 * ── THIS FILE IMPORTS ONLY THE SCHEMA ────────────────────────────────────────
 * Same discipline as `schema.ts`, `validation.ts` and `share.ts`. No three, no engine, no
 * `config.ts`. `node --test` exercises the floor at property-test volume; `tools/floor.mjs`
 * exercises it in live marks. The second exists because the first cannot fail for a floor
 * wired to nothing.
 */

import { RANGES, type Cover, type GardenSchema } from './schema.ts'

/**
 * MEASURED · the `regionScale` values the table is sampled at.
 *
 * Fine (0.05) through the volatile range and coarse in the flat tail, and that spacing is
 * itself a measurement result. The first grid was 0.2 wide and it lied: between 0.4 and 0.6
 * on lush ground the count falls from 9,814 to **22** and comes back. Nothing about this
 * curve may be interpolated.
 */
export const RS_GRID = [
  0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.25,
  1.3, 1.35, 1.4, 1.6, 1.8, 2, 2.5,
] as const

/**
 * MEASURED · live ground marks at the authored spawn, at dusk, at `species.grass = 1`,
 * per (cover, regionScale). `node tools/floor.mjs --measure`.
 *
 * Out of a field of 105,000 slots. The authored world sits at 84,531 — the `meadow`/1
 * cell, exactly, which is the cheapest available check that this table is a table of the
 * right thing.
 *
 * ── READ THE SHAPE, NOT ONLY THE VALUES ──────────────────────────────────────
 * The count is **not monotone in `regionScale`**. It peaks near 0.95 and collapses in BOTH
 * directions, and the collapse at the SHORT end is total: at 0.5, three of the four covers
 * plant literally nothing. `regionScale` multiplies the region field's wavelength, so
 * stretching or shrinking it slides the rich region the spawn was probed for out from under
 * the witness — and at a short wavelength the near field is a single lobe, which is either
 * on or off. "The land changes every thirty metres" and "there is nothing here" are the
 * same sentence at the wrong wavelength.
 *
 * ── SCALING IN `grass` IS LINEAR, AND CONSERVATIVELY SO ──────────────────────
 * A mark is kept when `accept < densityAt(x, z) × grass`, so the expected count scales
 * linearly in `grass` until the product saturates at 1. Saturation only bites near the top
 * of the field — tens of thousands of marks — which is an order of magnitude above the
 * floor, so linear is an over-estimate exactly where it does not matter and exact where it
 * does.
 *
 * ── WHAT THIS TABLE IS CONDITIONAL ON, SAID PLAINLY ──────────────────────────
 * The seed, and the spawn. Both are fixed for every garden this floor is applied to: prose
 * gardens carry no seed (they grow on `WORLD_SEED`) and no spawn (the spawn is a probe
 * result, not a garden fact — SCHEMA.md §6 — and `worldFor` gives an unprobed world the
 * authored one). A `?seed=` garden is outside this guarantee and is not something prose can
 * ask for.
 */
export const GROUND_MARKS: Readonly<Record<Cover, readonly number[]>> = {
  bare: [
    0, 0, 0, 0, 0, 21, 2149, 10501, 23592, 35782, 42576, 43224, 39261, 32603, 24823, 17580, 11471,
    6796, 3674, 1710, 599, 0, 0, 0, 0,
  ],
  sparse: [
    0, 0, 0, 0, 9, 1495, 10341, 27710, 46485, 60358, 67411, 68319, 64501, 57697, 49125, 40213,
    31808, 24403, 18365, 13523, 9764, 2487, 699, 252, 140,
  ],
  meadow: [
    84, 6, 0, 0, 715, 7806, 25464, 48148, 67746, 80599, 86622, 87515, 84531, 78738, 71094, 62488,
    53852, 45797, 38532, 32248, 26986, 14924, 10178, 8012, 7421,
  ],
  lush: [
    9814, 3925, 22, 528, 9007, 29457, 54972, 77425, 92098, 99321, 101999, 102569, 101736, 99562,
    95708, 90204, 83893, 77066, 70384, 64326, 58898, 44325, 37392, 33931, 32933,
  ],
}

/**
 * MEASURED · the floor, in live ground marks under the witness.
 *
 * 6,000 of the field's 105,000 slots — about 6%. Chosen from the sweep as the thinnest
 * planting that is unmistakably *planted*: below it the eye reads scattered blades on dirt,
 * and at it the eye reads thin grass. For scale, `sparse-meadow` carries 11,678 at its own
 * waking place and the authored world carries 84,531; `minimal` carries **zero**.
 *
 * It is stated in marks and not in a density because marks are what "a garden always has
 * vegetation present at some minimum" actually means, and because it is the same number
 * `tools/floor.mjs` can check from the other side.
 */
export const FLOOR_LIVE_MARKS = 6000

/**
 * MEASURED · what it takes for something to stand when no tree can.
 *
 * With the grove field off, no corridor and no trees, `species.tufts` alone puts 243 flora
 * marks in the world at 0.15 and 416 at 0.25. 0.25 is taken: 400-odd bushes across the near
 * field is a garden with shrubs in it, and 70-odd (`minimal`'s 0.05) is a garden with a
 * rumour of one.
 */
export const FLOOR_TUFTS = 0.25

/**
 * The thresholds `tools/floor.mjs` GATES on, as opposed to the ones the floor aims at.
 *
 * Deliberately looser than `FLOOR_LIVE_MARKS`, and that gap is the design: this gate exists
 * to catch a floor that is *wired to nothing*, not to re-litigate the constants above from
 * the other side. Gating at exactly `FLOOR_LIVE_MARKS` would make the table its own test —
 * two sources of truth for one number, failing together and passing together.
 */
export const FLOOR_LIVE_GROUND_MARKS = 4000
export const FLOOR_LIVE_STANDING = 150

const GRASS_CEILING = RANGES['species.grass'].hi

/**
 * The marks a garden would plant at `grass = 1`, read CONSERVATIVELY.
 *
 * On a measured wavelength it is that measurement. Between two, it is the **smaller** of
 * them — never an interpolation. The curve is a sampling of a noise field through a
 * threshold; a mean between two samples is a guess about a value that can be lower than
 * both, and this curve goes from 9,814 to 22 in one step. Taking the minimum costs a little
 * expressiveness between grid points and cannot be wrong in the direction that matters.
 */
export function groundMarksAt(cover: Cover, regionScale: number): number {
  const row = GROUND_MARKS[cover]
  if (regionScale <= RS_GRID[0]) return row[0]
  if (regionScale >= RS_GRID[RS_GRID.length - 1]) return row[row.length - 1]
  for (let i = 0; i < RS_GRID.length; i++) {
    if (regionScale === RS_GRID[i]) return row[i]
    if (regionScale < RS_GRID[i]) return Math.min(row[i - 1], row[i])
  }
  return row[row.length - 1]
}

/** A wavelength is USABLE for a cover when the acceptance ceiling can reach the floor from
 *  it. Below that, no amount of grass is enough and the wavelength itself is the problem. */
export function isUsableWavelength(cover: Cover, regionScale: number): boolean {
  return groundMarksAt(cover, regionScale) * GRASS_CEILING >= FLOOR_LIVE_MARKS
}

/**
 * The nearest measured wavelength that IS usable for this cover.
 *
 * Nearest by distance, and ties broken toward 1 — because 1 is where the spawn was probed
 * and therefore where the field is richest, so a tie broken toward it is a tie broken
 * toward the garden that needs the least other help.
 *
 * Deliberately NOT "clamp into a contiguous band". A band would have to walk through the
 * dead zone between 0.45 and 0.55, which on lush ground would have excluded `regionScale`
 * 0.4 — a wavelength that plants 9,814 marks. The floor should take the least it can, and
 * excluding a demonstrably planted garden to make the rule tidier is not the least.
 */
function nearestUsable(cover: Cover, regionScale: number): number {
  const row = GROUND_MARKS[cover]
  let best = -1
  let bestKey = [Infinity, Infinity]
  for (let i = 0; i < RS_GRID.length; i++) {
    if (row[i] * GRASS_CEILING < FLOOR_LIVE_MARKS) continue
    const key = [Math.abs(RS_GRID[i] - regionScale), Math.abs(RS_GRID[i] - 1)]
    if (key[0] < bestKey[0] || (key[0] === bestKey[0] && key[1] < bestKey[1])) {
      best = i
      bestKey = key
    }
  }
  // Unreachable: every cover has usable wavelengths (asserted in `tests/floor.test.ts`).
  // Returning the peak rather than throwing, because a floor that can throw is a floor that
  // can take down the endpoint.
  return best < 0 ? 1 : RS_GRID[best]
}

// ── Issues ────────────────────────────────────────────────────────────────────
//
// The same shape `validation.ts` uses, deliberately. A floor clamp and a range clamp are
// the same kind of event to everything downstream — the entry page renders both with one
// code path, and a caller that wants to know whether the floor moved anything reads the
// `path` rather than a second issue type.

export interface FloorIssue {
  readonly path: string
  readonly kind: 'floor'
  readonly severity: 'warn'
  readonly message: string
  readonly got: unknown
  readonly used: unknown
}

export interface FloorResult {
  readonly schema: GardenSchema
  readonly issues: readonly FloorIssue[]
  /** True when nothing moved — the description was already a garden. */
  readonly clear: boolean
}

/**
 * Round UP to hundredths, and the direction is load-bearing.
 *
 * Everything this file raises a value to is then encoded into a link, and the link
 * quantises to hundredths (`share.ts`) — so a floor value must land ON that grid rather
 * than near it. Rounding to NEAREST looked right and failed immediately, by four
 * ten-thousandths: a garden the floor had declared floored and that was not.
 *
 * The failure mode is the interesting part. It was not a wrong number — it was a *rounding
 * direction* on a quantity whose whole job is to be an inequality. A floor that rounds
 * toward the floor is not a floor.
 */
const ceil100 = (v: number) => Math.ceil(v * 100 - 1e-9) / 100

/**
 * Raise a description to the garden floor. Never rejects anything; always returns a usable
 * schema; only ever moves a value toward a planted garden.
 *
 * PRECONDITION: `schema` came out of `validateSchema`. The floor moves values within ranges
 * the validator has already established, so nothing here re-checks one.
 *
 * Three rules, and THE ORDER IS THE ARGUMENT: the wavelength decides how many marks there
 * are to scale, so it is settled before the grass that scales them.
 */
export function applyGardenFloor(schema: GardenSchema): FloorResult {
  const issues: FloorIssue[] = []
  const add = (path: string, message: string, got: unknown, used: unknown): void => {
    issues.push({ path, kind: 'floor', severity: 'warn', message, got, used })
  }

  const cover = schema.ground.cover
  let regionScale = schema.ground.regionScale
  let grass = schema.species.grass
  let tufts = schema.species.tufts

  // ── RULE 1 · the land must change at a wavelength that leaves something to see ──
  //
  // Two-sided, and the SHORT end is the one that surprises. At `regionScale` 0.5 the near
  // field is one lobe of the region noise, and on three of the four covers that lobe is
  // empty — nothing grows within sight of the witness at any amount of grass.
  if (!isUsableWavelength(cover, regionScale)) {
    const to = nearestUsable(cover, regionScale)
    add(
      'ground.regionScale',
      to < regionScale
        ? `The garden floor: at this wavelength the land changes once in a walk, so the region the witness wakes in is the whole garden — and on ${cover} ground that region can be empty. Shortened.`
        : `The garden floor: at this wavelength the land changes faster than ${cover} ground can carry, and the witness wakes between the growing places. Lengthened.`,
      regionScale,
      to,
    )
    regionScale = to
  }

  // ── RULE 2 · the ground is never bare of grass ──
  //
  // With the wavelength settled there is a known number of marks to scale, so the grass
  // needed is arithmetic rather than a search. Raised only, and by exactly the amount the
  // floor asks for — the floor takes the least it can.
  const atOne = groundMarksAt(cover, regionScale)
  if (atOne * grass < FLOOR_LIVE_MARKS) {
    // Reachable by construction: rule 1 leaves `regionScale` on a wavelength where the
    // acceptance ceiling clears the floor. `tests/floor.test.ts` asserts that, so the `min`
    // is a guard rather than a branch with behaviour behind it.
    const wanted = Math.min(GRASS_CEILING, ceil100(FLOOR_LIVE_MARKS / atOne))
    add(
      'species.grass',
      'The garden floor: a garden always has something growing in it. Raised — sparseness is sparse planting, never absence.',
      grass,
      wanted,
    )
    grass = wanted
  }

  // ── RULE 3 · something stands ──
  //
  // A garden with nothing above ankle height is a lawn. TREES ARE NEVER FORCED: "no trees
  // at all" stays a garden anyone can ask for, and `minimal`'s own note asks for exactly
  // that. What is forced is that *something* does — so the rule fires only when nothing
  // can, and it raises the bushes rather than planting a wood.
  const treesPossible =
    (schema.groves.character !== 'none' || schema.groves.corridor) && schema.species.trees > 0
  if (!treesPossible && tufts < FLOOR_TUFTS) {
    add(
      'species.tufts',
      'The garden floor: no tree can grow here, so something else must stand. Bushes raised.',
      tufts,
      FLOOR_TUFTS,
    )
    tufts = FLOOR_TUFTS
  }

  const out: GardenSchema =
    issues.length === 0
      ? schema
      : {
          ...schema,
          ground: { cover, regionScale },
          species: { ...schema.species, grass, tufts },
        }

  return { schema: out, issues, clear: issues.length === 0 }
}

/** Live ground marks this garden is expected to plant. Exported so the tests and
 *  `tools/floor.mjs` can state the floor's claim in the same words. */
export function expectedGroundMarks(schema: GardenSchema): number {
  return groundMarksAt(schema.ground.cover, schema.ground.regionScale) * schema.species.grass
}

/** One line per floor issue, in `formatIssues`'s shape so a caller can print both lists
 *  through one path. */
export function formatFloorIssues(issues: readonly FloorIssue[]): string {
  return issues
    .map((i) => `  ~ ${i.path} [floor] ${i.message} got=${JSON.stringify(i.got)} used=${JSON.stringify(i.used)}`)
    .join('\n')
}
