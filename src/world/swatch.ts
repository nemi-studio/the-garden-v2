/**
 * THE SWATCH STAGE — a test card for paint, and NOT a garden.
 *
 * `?stage=swatch` boots a deliberately impoverished world whose only job is to put the four
 * things a paint lever can be judged on into four fixed frames: one mid-size tree, one patch
 * of grass at kneeling distance, one stretch of bare ground, and one band of sky with the
 * haze running out to the horizon.
 *
 * ── WHY IT IS A STAGE AND NOT A SEVENTH FIXTURE ──────────────────────────────
 *
 * The corpus is six canonical GARDENS (`fixtures.ts`) and it is a regression surface: every
 * gate runs over it, `sheet.mjs --corpus` renders it, and BASELINE-V2 makes claims about it.
 * A test card in that list would be a seventh thing every one of those gates had to have an
 * opinion about, in a lane whose whole premise is that the gates do not move.
 *
 * So the swatch is reached by its own door. `?stage=` is orthogonal to `?fixture=` in exactly
 * the way `?harness=` is orthogonal to both (see `main.ts`'s precedence block): it names a
 * WORLD, it is never the default, and no tool that predates this lane can reach it. The six
 * fixtures are still six.
 *
 * ── WHAT IT IS, AND WHAT IT DELIBERATELY IS NOT ──────────────────────────────
 *
 * It is not a new scene assembly. There is no swatch mark-builder, no fixed arrangement of
 * hand-placed geometry, and nothing here that the world could not have grown anyway — because
 * a paint lever judged on a rig the shipped renderer never draws is a lever judged on the rig.
 * What the stage does instead is REMOVE: no seeded groves, no landmark, no bushes, so what is
 * left near the waking place is a stand of trees on the corridor line, grass, and ground.
 *
 * The four poses are then DERIVED from that world rather than typed, by `tools/swatch.mjs`,
 * exactly the way `makeshots.mjs` derives the corpus manifests and for exactly the reason
 * LAWS §7 gives: a hand-typed crown-fill crop goes on rendering perfectly the day the crown
 * moves, and shows sky.
 *
 * ── EVERYTHING ELSE IS THE SHIPPED WORLD ─────────────────────────────────────
 *
 * The seed is `WORLD_SEED`, the palette register, accent and bloom frequency are the shipped
 * ones, the air is `settled` and the sky is `dusk-teal`. The poles are the shipped primary and
 * the shipped near rumour — so the KEY and the CROSS-LIGHT that every mark is caught between
 * are the same two lights, the same two colours and the same two bearings the product uses.
 * A pigment field auditioned under a different rig would be auditioned under the rig.
 */

import { WORLD_SEED } from './config'
import { worldFor, type ResolvedWorld } from './garden'
import type { GardenSchema } from './schema'

/** The stage's name, in the URL and in `__garden.info().garden.fixture`. */
export const SWATCH_ID = 'swatch'

/**
 * MID-DUSK, and it is a choice rather than a midpoint.
 *
 * The corpus is captured at the two AUTHORED ENDPOINTS of the long dusk (t = 0 and
 * t = T_SETTLE = 780) because those are the two states the charter's value targets are
 * stated at. A paint lever wants neither: at t = 0 the sky is bright enough to flatten a
 * ramp's shadow steps against it, and at T_SETTLE there is so little direct light left that
 * three quantisation steps and two are the same picture.
 *
 * t = 390 is where the key is still raking and the surround has already come down — the one
 * moment in the drift where a mark has a genuinely lit side AND a genuinely dark one, which
 * is the condition all five levers are about.
 */
export const SWATCH_T = 390

/**
 * The description the stage grows from.
 *
 * Read it as a list of removals from `AUTHORED_SCHEMA`:
 *
 *   · `groves.character: 'none'` — the seeded grove field is OFF, so the ONLY trees in this
 *     world are the authored corridor grove's. That is what makes "one mid-size tree" a thing
 *     a derived pose can find rather than a thing to hope for.
 *   · `species.trees: 0.4` — and inside that grove, a thin acceptance, so the stand is a few
 *     trees rather than a wood. The crown-fill crop wants a crown with sky behind it.
 *   · `species.tufts: 0` — no bushes. A bush is a clump of the same crown marks at knee
 *     height, and it is the one layer that would put crown pigment INTO the grass crop and
 *     make two of the four frames the same test.
 *   · `grandTree.present: false` — the landmark is 26 m of crown. The brief asks for a
 *     MID-SIZE tree, and a lever judged on a canopy filling the sky is a lever judged at one
 *     angular scale.
 *   · `species.blooms: 0.25` — kept, and kept low. Blooms are the only marks that carry the
 *     bloom floors (LAWS §9), so a swatch with none in it could not show what `pigment` does
 *     to the one class of mark whose value is already lifted.
 *
 * Everything else is the shipped stop verbatim.
 */
export const SWATCH_SCHEMA: GardenSchema = {
  schemaVersion: 1,
  id: SWATCH_ID,
  title: 'The swatch stage — one tree, one patch of grass, one stretch of ground, one sky.',
  note: 'NOT A GARDEN. A paint-proofing test card: the shipped palette, air, sky and light rig with everything removed that would put two things in one frame. See src/world/swatch.ts.',
  ground: { cover: 'meadow', regionScale: 1 },
  species: { grass: 1, tufts: 0, trees: 0.4, blooms: 0.25 },
  groves: { character: 'none', scale: 1, corridor: true },
  grandTree: { present: false, stature: 'towering' },
  palette: { register: 'deep-green', accent: 'gold-rose', blooms: 'occasional', bloomColour: 'mixed' },
  mood: { air: 'settled', sky: 'dusk-teal' },
  poles: [
    { bearing: 'n', temperature: 'warm-gold' },
    { bearing: 'e', temperature: 'cold-blue' },
  ],
}

/**
 * WHERE THE STAGE STANDS — written down, not probed.
 *
 * `probeSpawn` looks for the densest open point with the primary pole ahead of it, which is
 * the right question for a garden somebody is going to wake up in and the wrong one here: a
 * swatch wants to stand at a KNOWN offset from the corridor grove, close enough that a tree
 * is a subject and far enough that it is not the whole frame.
 *
 * `CORRIDOR_GROVE` is at (−193, 44) with radius 34. This is 62 u south of its centre on the
 * walk line — outside the grove, looking into it, with open meadow underfoot and the primary
 * pole beyond the trees to the north. All four poses are derived FROM here.
 */
export const SWATCH_SPAWN: readonly [number, number] = [-193, 106]

/** The stage, resolved. A `ResolvedWorld` like any other — nothing downstream of `setWorld`
 *  learns that this one is a test card. */
export function swatchWorld(): ResolvedWorld {
  return worldFor(SWATCH_SCHEMA, WORLD_SEED, { spawn: SWATCH_SPAWN })
}
