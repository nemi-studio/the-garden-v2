/**
 * THE CORPUS — six canonical gardens, and the dev switcher that boots one.
 *
 * Fixtures stand in for the gardener. There is no LLM in this lane by design (SCHEMA.md
 * §8), so what a description would produce is written down instead — six schemas that
 * between them exercise every enum stop, both ends of every range, and the two shapes of
 * world the charter's value targets were never measured against (nearly empty, and as full
 * as the arity allows).
 *
 * They are the standing regression surface. `tools/verify.mjs`, `tools/rimsweep.mjs`,
 * `tools/shotset.mjs` and `tools/sheet.mjs` all take `--fixture`, and the six-sheet set is
 * the deliverable.
 *
 * ── ONE SEED, SIX GARDENS ────────────────────────────────────────────────────
 * Every fixture runs on `WORLD_SEED`. That is not laziness — it is what makes a contact
 * sheet comparison mean something. The land under all six is the same country, the same
 * crest, the same valley; every difference between two sheets is a difference the SCHEMA
 * asked for. `?seed=` exists for the other experiment and is not part of the corpus.
 *
 * ── THE SPAWN IS A PROBE RESULT, NOT A GARDEN FACT ───────────────────────────
 * Each fixture records where the witness wakes. It is not in the schema (SCHEMA.md §6):
 * a gardener describing a garden does not choose a coordinate, and Phase 2 chose this
 * one by PROBING — the densest open point with the primary pole ahead of it. Re-derive
 * with `node tools/probe.mjs --fixture <id>` and paste the answer here.
 *
 * `authored` keeps `[-200, 148]`, which is what Phase 2's probe returned and what
 * `tools/shots.json` was generated from. Moving it would move all fourteen poses of the
 * one fixture whose whole job is to be byte-identical to what already shipped.
 */

import { WORLD_SEED } from './config'
import { wakingPose } from './spawn'
import { worldFor, type ResolvedWorld } from './garden'
import { AUTHORED_SCHEMA, type GardenSchema } from './schema'
import { formatIssues, parseSchema, validateSchema, type Issue } from './validation'

export interface Fixture {
  readonly schema: GardenSchema
  /** Where the witness wakes. A probe result — see the header. */
  readonly spawn: readonly [number, number]
}

/**
 * `sparse-meadow` — the low-content end.
 *
 * Thin cover under a cold sky, a quarter of the trees, no landmark, and only two poles.
 * It is EXPECTED to miss the dusk `p50 ≥ 55` and mid-tone targets, and that is the corpus
 * doing its job rather than the lane failing: those targets were measured against a world
 * with content in it, and a garden the gardener asked to be nearly bare has less to catch
 * the light. What it must not miss is determinism, no-rim, and blacks placed rather than
 * crushed — because those are laws and not grades.
 *
 * The corridor grove stays. A sparse meadow with one stand of trees on the walk line is a
 * sparser garden than the authored one; a sparse meadow with no canopy anywhere is a
 * different test, and `minimal` is already that test.
 */
const SPARSE_MEADOW: GardenSchema = {
  schemaVersion: 1,
  id: 'sparse-meadow',
  title: 'A thin moonlit meadow — cold light, few trees, no landmark.',
  note: 'Sparse grass over open ground, a scatter of low bushes, one stand of trees on the path. Cold moonlight, clear air, a pale destination to the north and a cold rumour west.',
  ground: { cover: 'sparse', regionScale: 1.6 },
  species: { grass: 0.55, tufts: 0.5, trees: 0.25, blooms: 0.4 },
  groves: { character: 'rare', scale: 1.2, corridor: true },
  grandTree: { present: false, stature: 'tall' },
  palette: { register: 'teal-cool', accent: 'pale', blooms: 'rare', bloomColour: 'mixed' },
  mood: { air: 'clear', sky: 'moonlit-blue' },
  poles: [
    { bearing: 'n', temperature: 'moon-white' },
    { bearing: 'w', temperature: 'cold-blue' },
  ],
}

/**
 * `dense-wooded` — the occlusion end.
 *
 * Groves at their densest, trees at their acceptance ceiling, and an immense landmark. It
 * is the fixture that pressures `p50` hardest, because foliage occludes sky and sky is
 * where the p50 lives (BASELINE-V2 has been saying so since Phase 2.6).
 */
const DENSE_WOODED: GardenSchema = {
  schemaVersion: 1,
  id: 'dense-wooded',
  title: 'Deep wood — canopy closing overhead, one immense tree on the path.',
  note: 'Rich ground under a heavy canopy. Groves everywhere and close together, few flowers, hazy air, one enormous tree where the path runs through.',
  ground: { cover: 'lush', regionScale: 0.8 },
  species: { grass: 1.2, tufts: 1.2, trees: 1.5, blooms: 0.7 },
  groves: { character: 'dense', scale: 1.4, corridor: true },
  grandTree: { present: true, stature: 'immense' },
  palette: { register: 'deep-green', accent: 'gold-rose', blooms: 'rare', bloomColour: 'mixed' },
  mood: { air: 'hazy', sky: 'dusk-teal' },
  poles: [
    { bearing: 'n', temperature: 'warm-gold' },
    { bearing: 'e', temperature: 'cold-blue' },
    { bearing: 's', temperature: 'dusky-rose' },
  ],
}

/**
 * `bloom-heavy` — the colour-clamp stress case.
 *
 * `blooms: 'abundant'` gives the bloom hues 40% of the anchor table, against the authored
 * 16%, and every mark still goes through `anchoredMarkColor`. If the clamp were a
 * suggestion rather than a contract this is the fixture where the garden would go neon.
 */
const BLOOM_HEAVY: GardenSchema = {
  schemaVersion: 1,
  id: 'bloom-heavy',
  title: 'A flowering garden at dusk — warm foliage, gold and rose everywhere.',
  note: 'Flowers through all of it: gold and dusky rose in the grass, in the bushes, in the crowns. Warm sage-green leaves, a warm sky, one destination north and a rose rumour to the south-east.',
  ground: { cover: 'lush', regionScale: 1.1 },
  species: { grass: 1.0, tufts: 0.9, trees: 0.8, blooms: 1.5 },
  groves: { character: 'scattered', scale: 1.0, corridor: true },
  grandTree: { present: true, stature: 'towering' },
  palette: { register: 'sage-warm', accent: 'gold-rose', blooms: 'abundant', bloomColour: 'mixed' },
  mood: { air: 'settled', sky: 'ember' },
  poles: [
    { bearing: 'n', temperature: 'warm-gold' },
    { bearing: 'se', temperature: 'dusky-rose' },
  ],
}

/**
 * `minimal` — the degenerate world that must still be a world.
 *
 * Bare ground, no groves, no corridor, no landmark, no flowers, ONE pole. It is the test
 * that the engine's guarantees are structural rather than emergent: the distance must
 * still dissolve with almost nothing in front of it, the blacks must still be placed, and
 * there must still be somewhere to walk toward. It is also the fixture that proves the
 * cross-light: with one pole there is no second luminous body, and the marks must still
 * have a lit side and a shadow side.
 *
 * Expected to miss the dusk value targets by a wide margin. Annotated in BASELINE-V2.
 */
const MINIMAL: GardenSchema = {
  schemaVersion: 1,
  id: 'minimal',
  title: 'Almost nothing — bare ground, one light at the end of it.',
  note: 'Nearly empty. Bare stony ground with the barest fuzz of grass, no trees at all, no flowers. Cold clear air and a single warm light far to the north.',
  ground: { cover: 'bare', regionScale: 2.5 },
  species: { grass: 0.15, tufts: 0.05, trees: 0, blooms: 0.05 },
  groves: { character: 'none', scale: 1.0, corridor: false },
  grandTree: { present: false, stature: 'tall' },
  palette: { register: 'blue-green', accent: 'pale', blooms: 'none', bloomColour: 'mixed' },
  mood: { air: 'clear', sky: 'moonlit-blue' },
  poles: [{ bearing: 'n', temperature: 'warm-gold' }],
}

/**
 * `maximal` — the budget and no-rim stress case.
 *
 * Every acceptance multiplier at its ceiling, groves at their densest and largest, an
 * immense landmark, three poles, misted air. This is the fixture the p95 ceiling and the
 * no-rim sweep are run on, because it is the most content the arity can express and the
 * thickest air the schema can ask for.
 *
 * Note what it is NOT: it is not more marks than the authored world. Every mark slot is
 * the same slot; `maximal` simply hides fewer of them. That is SCHEMA.md §0 in one
 * sentence, and it is why no description can allocate a buffer.
 */
const MAXIMAL: GardenSchema = {
  schemaVersion: 1,
  id: 'maximal',
  title: 'Everything at once — full meadow, deep wood, flowers, three lights, thick air.',
  note: 'As full as it goes. Deep grass, bushes everywhere, dense woods, flowers through all of it, one enormous tree, thick misted air and three lights at three different bearings.',
  ground: { cover: 'lush', regionScale: 0.7 },
  species: { grass: 1.5, tufts: 1.5, trees: 1.5, blooms: 1.5 },
  groves: { character: 'dense', scale: 2.0, corridor: true },
  grandTree: { present: true, stature: 'immense' },
  palette: { register: 'deep-green', accent: 'gold-rose', blooms: 'abundant', bloomColour: 'mixed' },
  mood: { air: 'misted', sky: 'dusk-teal' },
  poles: [
    { bearing: 'n', temperature: 'warm-gold' },
    { bearing: 'e', temperature: 'cold-blue' },
    { bearing: 's', temperature: 'dusky-rose' },
  ],
}

/**
 * The corpus, in the order the sheets are read: the world we have, then out from it in
 * both directions.
 *
 * SPAWNS are probe results from `tools/probe.mjs` (see the header). `authored` keeps the
 * Phase 2 value verbatim.
 */
export const FIXTURES: Readonly<Record<string, Fixture>> = {
  // The Phase 2 value, verbatim. `tools/probe.mjs` independently proposes [-210, 144] —
  // eleven metres away, same meadow — which is the closest thing to a confirmation that a
  // re-derivation can give: the probe and the authored choice agree about where to stand.
  // It is NOT taken, because moving it would move all fourteen poses of the one fixture
  // whose entire job is to be byte-identical to what already shipped.
  authored: { schema: AUTHORED_SCHEMA, spawn: [-200, 148] },
  'sparse-meadow': { schema: SPARSE_MEADOW, spawn: [-222, 196] },
  'dense-wooded': { schema: DENSE_WOODED, spawn: [-184, 112] },
  'bloom-heavy': { schema: BLOOM_HEAVY, spawn: [-210, 144] },
  // Degenerate by construction: `cover: 'bare'` puts `densityAt` at zero across the whole
  // neighbourhood, so there IS no densest point and the probe falls back to the corridor's
  // foot rather than to whichever candidate it happened to visit first. See probe.mjs.
  minimal: { schema: MINIMAL, spawn: [-200, 148] },
  maximal: { schema: MAXIMAL, spawn: [-176, 130] },
}

export const FIXTURE_IDS: readonly string[] = Object.keys(FIXTURES)

export const DEFAULT_FIXTURE = 'authored'

// ── The dev switcher ──────────────────────────────────────────────────────────

export interface Selection {
  readonly world: ResolvedWorld
  readonly fixture: string
  readonly issues: readonly Issue[]
  /** False when a description was refused and the fallback is what booted. */
  readonly ok: boolean
}

/**
 * Choose a world from the query string. The ONLY thing besides `lookdev.ts` and `?dpr=` /
 * `?harness=` that reads a URL.
 *
 *   ?fixture=<id>       one of the six. Defaults to `authored`, so every existing
 *                       invocation of every tool boots exactly what it booted before.
 *   ?seed=<string>      the WORLD rather than the garden (LAWS §1). Not part of the
 *                       corpus — the six fixtures share one seed on purpose.
 *   ?schema=<json>      an arbitrary description, url-encoded. This is the seam the LLM
 *                       will fill, exercised by hand. It goes through `parseSchema`, so a
 *                       truncated paste degrades to the authored world WITH A REASON
 *                       rather than throwing on boot.
 *
 * EVERY ONE OF THESE DEFAULTS TO THE SHIPPED WORLD, which is LAWS §11 extended to the
 * schema: `?harness=1&dpr=2` still boots the world that ships, so every gate still
 * measures the product rather than whatever was left in a URL.
 */
export function selectWorld(search: string): Selection {
  const params = new URLSearchParams(search)
  const raw = params.get('schema')
  const seed = params.get('seed') || WORLD_SEED
  const wanted = params.get('fixture') || DEFAULT_FIXTURE
  const base = FIXTURES[wanted] ?? FIXTURES[DEFAULT_FIXTURE]
  const issues: Issue[] = []
  if (!FIXTURES[wanted]) {
    issues.push({
      path: 'fixture',
      kind: 'enum',
      severity: 'warn',
      message: `Unknown fixture. One of: ${FIXTURE_IDS.join(', ')}.`,
      got: wanted,
      used: DEFAULT_FIXTURE,
    })
  }

  // A hand-supplied description is validated against the SELECTED FIXTURE as its default,
  // so `?fixture=minimal&schema={...one field...}` means "minimal, but". Validating it
  // against the authored world instead would make every unstated field snap back to a
  // garden the caller did not ask for.
  const result = raw ? parseSchema(decodeURIComponent(raw), base.schema) : validateSchema(base.schema, base.schema)
  issues.push(...result.issues)

  return {
    /**
     * A FIXTURE'S SPAWN IS WRITTEN DOWN; A VISIT WAKES IN ONE COMPOSED PLACE (`spawn.ts`).
     *
     * `raw` is what decides which of those this is, and the distinction is the one the URL
     * already draws: `?fixture=` NAMES one of six recorded worlds, and `?schema=` HANDS OVER
     * a description — the same thing a sentence or a share link hands over, typed by a person
     * instead. A description has no recorded spawn to be entitled to; borrowing the base
     * fixture's was only ever a convenience, and it is the reason `tools/gardens.mjs` could
     * compare a garden against its own link while the two woke facing different ways.
     *
     * So a named fixture on the shipped seed returns `base.spawn` with no facing — every
     * manifest, contact sheet and rim sweep derived from it is untouched to the pixel — and
     * everything else is a visit and gets the entry pose.
     */
    world: worldFor(result.schema, seed, wakingPose(seed, raw ? undefined : base.spawn)),
    fixture: raw ? result.schema.id : (FIXTURES[wanted] ? wanted : DEFAULT_FIXTURE),
    issues,
    ok: result.ok,
  }
}

/** One line per issue, for the boot console. Re-exported so `main.ts` needs one import. */
export { formatIssues }
