/**
 * LOOK-DEV OVERRIDES — the A/B switch, and the only thing in this engine that reads a URL.
 *
 * Phase 2.5 is a look-dev lane: the brief asks for candidate directions explored side by
 * side, judged on contact sheets, one shipped and the rest written down. That needs two
 * builds of the same world differing in exactly one decision, captured through the same
 * harness, at the same seed, at the same `t`.
 *
 * So the knobs below are read ONCE at module load from the query string, and every one of
 * them DEFAULTS TO THE SHIPPED VALUE. `?harness=1&dpr=2` — the string every gate uses —
 * therefore boots the shipped world, and `verify.mjs`, `rimsweep.mjs` and `profile.mjs`
 * measure what actually ships rather than what a flag left on by accident produced.
 *
 * This does NOT weaken LAWS §1. The seed is still the world: none of these values feeds a
 * seeded stream, and none of them can change what a mark IS — only how the renderer draws
 * one. They are the same class of input as `?dpr=`, which the harness has always passed.
 *
 * Nothing here is a quality tier. There is one shipped configuration; these exist so the
 * decision that produced it is reproducible.
 */

import { PAINTING } from './paint.ts'

const params: URLSearchParams =
  typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams()

/**
 * The four softness directions the brief names, plus the pre-Phase-2.5 control.
 *
 *   `facet`  — the Phase 2 mark: flat-shaded octahedral solid, full specular. The control.
 *   `soft`   — direction (b): keep the solid, soften the RENDERING. Spherical (bent)
 *              normals kill the faceting, wrapped diffuse kills the terminator, specular
 *              is gone, and the post stack rounds the silhouette.
 *   `sprite` — direction (a): the literal painter's dab. Camera-facing feathered-alpha
 *              radial marks, size-attenuated, no form shading.
 *   `hybrid` — direction (c): `soft` solids for crown cores and mark bodies, feathered
 *              rims where the eye actually reads an edge.
 */
export type MarkStyle = 'facet' | 'soft' | 'sprite' | 'hybrid'

const MARK_STYLE_SHIPPED: MarkStyle = 'hybrid'

function pickMark(): MarkStyle {
  const v = params.get('mark')
  return v === 'facet' || v === 'soft' || v === 'sprite' || v === 'hybrid' ? v : MARK_STYLE_SHIPPED
}

/** The dusk-easing curve. `perceptual` is shipped; see DECISIONS Phase 2.5 §4. */
export type EaseCurve = 'legacy' | 'reanchored' | 'perceptual'

const EASE_SHIPPED: EaseCurve = 'perceptual'

function pickEase(): EaseCurve {
  const v = params.get('ease')
  return v === 'legacy' || v === 'reanchored' || v === 'perceptual' ? v : EASE_SHIPPED
}

/**
 * PHASE 2.6 · the crown dab law — SIZE and COUNT together, because they are one decision.
 *
 *   `phase2`  — 90–160 dabs at core radius 0.52. The original.
 *   `phase25` — 150–260 at 0.30. The softness lane's rebalance.
 *   `phase26` — core 0.24 / rim 0.06, and the count DERIVED from a coverage target rather
 *               than drawn: finer stipple at the same crown mass. See config.ts.
 *   `form`    — THE FORM LANE. Three decisions at once, and they are one decision: a seeded
 *               BRANCH ARMATURE, the crown mass distributed over the branch ENDPOINTS as
 *               lobes rather than filling one ellipsoid, and the dab shrunk to v1's measured
 *               grain with the count raised to match (near field) and LOWERED beyond it.
 *
 * Four values rather than three because BASELINE-V2 still carries the Phase 2, Phase 2.5 and
 * Phase 2.6 appendices as the current record of those states, and LAWS §11's corollary is
 * that a rejected direction stays runnable for as long as the document that rejects it
 * stands. `crown=phase26` is THE BEFORE PICTURE this lane's review is judged against, and it
 * has to keep booting the tree the verdict was formed on — which is why one knob carries all
 * three decisions rather than three knobs carrying one each. "v2's old tree" must be one
 * string a person can paste into an address bar.
 */
export type CrownDabs = 'phase2' | 'phase25' | 'phase26' | 'form' | 'form2'

const CROWN_SHIPPED: CrownDabs = 'form2'

const CROWNS: readonly CrownDabs[] = ['phase2', 'phase25', 'phase26', 'form', 'form2']

function pickCrown(): CrownDabs {
  const v = params.get('crown') as CrownDabs | null
  return v && CROWNS.includes(v) ? v : CROWN_SHIPPED
}

/** True when the tree carries the form lane's architecture — branches, lobed crown, fine dabs,
 *  and the near-crown field. Read in half a dozen places, so it is named once.
 *
 *  Safe to call from `config.ts`'s module body: `lookdev.ts` imports nothing from `config.ts`,
 *  so `LOOKDEV` is fully initialised before any constant that reads this is evaluated. */
export function hasArmature(): boolean {
  return LOOKDEV.crown === 'form' || LOOKDEV.crown === 'form2'
}

/**
 * True when the tree carries FORM II's grammar: one pinned crown grain at every distance, and
 * the proportional rework — shorter default, wider variance, broader and deeper crowns, spread
 * and lean as dials.
 *
 * A SECOND predicate rather than a fourth value on `hasArmature`, because the two questions are
 * genuinely different and a lane that conflated them would lose the before picture: `crown=form`
 * has to keep booting the tree form II's review is judged against, armature and all.
 */
export function hasFormII(): boolean {
  return LOOKDEV.crown === 'form2'
}

/**
 * Does this build draw its crowns TWICE, at two grains, and cross-fade between them?
 *
 * The form lane's answer was yes and form II's is no — see `NEAR_CROWN_R` in `config.ts`. It is
 * a predicate rather than a bare `!hasFormII()` because the near field is a whole subsystem and
 * `crown=form` still has to boot it: the seam this lane closed has to stay lookable-at for as
 * long as the document that closes it is the current record (LAWS §11's corollary).
 */
export function hasNearField(): boolean {
  return hasArmature() && !hasFormII()
}

/**
 * PHASE 2.6 · the tree size distribution.
 *
 *   `uniform` — Phase 2.5's mapping: height a flat lerp over [6.5, 11.5], crown radius and
 *               height drawn INDEPENDENTLY of it. The control, and the thing the walk
 *               called too uniform.
 *   `graded`  — a skewed height distribution over a wider range, with crown and trunk
 *               dimensions scaled BY that height. Same draws, different mapping.
 */
export type TreeSizes = 'uniform' | 'graded'

const TREES_SHIPPED: TreeSizes = 'graded'

function pickTrees(): TreeSizes {
  const v = params.get('trees')
  return v === 'uniform' || v === 'graded' ? v : TREES_SHIPPED
}

/**
 * PHASE 2.6 · the ground-mark direction — "fragments of glass, not grass".
 *
 *   `phase25` — the shipped-until-now blade: a vertically squashed octahedron, straight,
 *               flat in value from root to tip. The control.
 *   `fine`    — the brief's direction on the SAME primitive: thinner and finer at higher
 *               density, a seeded curve, alpha falling toward the tip, and a root→tip
 *               value ramp.
 *   `blade`   — the alternative direction: everything `fine` does, on a primitive that is
 *               actually blade-shaped — a three-sided spike, widest at the ROOT, tapering
 *               to a point, rooted in the ground rather than centred above it.
 */
export type GrassStyle = 'phase25' | 'fine' | 'blade'

const GRASS_SHIPPED: GrassStyle = 'blade'

function pickGrass(): GrassStyle {
  const v = params.get('grass')
  return v === 'phase25' || v === 'fine' || v === 'blade' ? v : GRASS_SHIPPED
}

/**
 * PHASE 4 · THE TRANSITION'S CHARACTER — how a revised world arrives around you.
 *
 *   `wave`   — a growth wave radiating from the witness, ground-up. What changes first is
 *              what is nearest, so the change is something you are in the middle of.
 *   `breath` — uniform global emergence, ordered only by the seeded draw order. The whole
 *              garden exhales at once and the species arrive in sequence.
 *
 * Both are the SAME expression with the radial term switched off, so the A/B is a genuine
 * one-decision comparison (LAWS §11) rather than two implementations being compared.
 */
export type TendCharacter = 'wave' | 'breath'

const TEND_SHIPPED: TendCharacter = 'wave'

function pickTend(): TendCharacter {
  const v = params.get('tend')
  return v === 'wave' || v === 'breath' ? v : TEND_SHIPPED
}

/**
 * ── FORM II ADDENDUM · THE SHADOW FILTER ─────────────────────────────────────
 *
 * `basic` (one tap, hard), `pcf` (a 3×3-ish kernel scaled by `shadow.radius`), `pcfsoft`
 * (a wider, weighted kernel).
 *
 * It is a NAMED KNOB with a shipped value rather than a line in `engine.ts`, and that is v1's
 * lesson rather than a convenience. v1 shipped `PCFSoft` because a library default put it there;
 * nobody chose it, nobody measured it, and it was found by reading the source. three's WebGPU
 * renderer has exactly the same trap waiting — `renderer.shadowMap.type` is `PCFShadowMap` unless
 * you say otherwise — so this project says otherwise, in one place, with the alternatives
 * runnable beside it. See DECISIONS.
 */
export type ShadowFilter = 'basic' | 'pcf' | 'pcfsoft'

const SHADOW_FILTER_SHIPPED: ShadowFilter = 'pcf'

/**
 * FORM II · the landmark's crown, in three states rather than two.
 *
 *   `armature` — v1's measured recipe: 121 tubes to depth 4, a tuft on every terminal twig,
 *                clothing on every limb above the crown zone. What ships.
 *   `shell`    — the seven-lobe fibonacci crown it carried until form II. The control.
 *   `off`      — no landmark at all (`?grand=0`), which is Phase 2.6's own A/B and stays
 *                exactly the string it was.
 */
export type GrandCrown = 'armature' | 'shell' | 'off'
const GRAND_SHIPPED: GrandCrown = 'armature'

function pickGrand(): GrandCrown {
  const v = params.get('grand')
  return v === '0' ? 'off' : v === 'shell' ? 'shell' : GRAND_SHIPPED
}

/**
 * ── THE POPULATION · HOW MANY TREES, AND HOW FAR APART ───────────────────────
 *
 * `scatter` — eighteen candidates thrown uniformly into every 26 m tile, each accepted on
 *             `grove²`. What the world grew until the canopy lane. There is no separation
 *             rule in it at all, so two trees may stand 0.17 m apart, and a tile deep in a
 *             grove accepts all eighteen — 260 trees per hectare, whose crowns then share
 *             one tile's mark budget nine ways and render at a fifth of their coverage.
 * `stand`    — one candidate per cell of a jittered lattice, and an acceptance CEILING. What
 *             ships. The cell is what makes a minimum separation a guarantee rather than an
 *             average, and it works across a tile boundary because the lattice is in world
 *             space: two candidates in different tiles are two candidates in adjacent cells.
 *
 * It is a knob rather than an edit for LAWS §11's corollary and §17's sake together: this
 * lane changes every tree position in the world, so the epoch it declares has to be judgeable
 * against a build that still grows the old garden. `?pop=scatter` is that build.
 */
export type Population = 'scatter' | 'stand'
const POPULATION_SHIPPED: Population = 'stand'

function pickPop(): Population {
  const v = params.get('pop')
  return v === 'scatter' || v === 'stand' ? v : POPULATION_SHIPPED
}

/** True when the tree population is planted on the canopy lane's lattice with its acceptance
 *  ceiling. Read from `config.ts`'s module body, so it may not touch `config.ts` itself. */
export function hasStand(): boolean {
  return LOOKDEV.pop === 'stand'
}

function pickShadowFilter(): ShadowFilter {
  const v = params.get('shadowfilter')
  return v === 'basic' || v === 'pcf' || v === 'pcfsoft' ? v : SHADOW_FILTER_SHIPPED
}

export const LOOKDEV = {
  /** Which mark direction to build. */
  mark: pickMark(),
  /** The post stack (defocus + bloom widening). `?post=0` prices it out. */
  post: params.get('post') !== '0',
  /** The dusk-easing curve. */
  ease: pickEase(),
  /** Near-field cosmic: motes, glowing flora, canopy dust. `?cosmic=0` prices it out. */
  cosmic: params.get('cosmic') !== '0',
  /**
   * The crown dab law: `phase2` (90–160 at 0.52), `phase25` (150–260 at 0.30) or
   * `phase26` (derived count at 0.24/0.06). Geometry rather than rendering, and therefore
   * the one decision the mark-style switch could not reach — without it, "before" is not
   * reproducible from this build and the before/after sheets would be a comparison against
   * a memory.
   */
  crown: pickCrown(),
  /** Painterly-depth audition: group existing satellite lobes around the armature.
   * No new slots or draws; the ordinary crown's CPU geometry changes, not the landmark. */
  crownGrouping: params.get('crownGrouping') === 'branch' ? 'branch' : 'off',
  /** Painterly-depth audition: retain a little near softness, with the same distant blur. */
  depthSeparation: params.get('depthSeparation') === 'near' ? 'near' : 'off',
  /** The tree size distribution (Phase 2.6 §3). `?trees=uniform` is the control. */
  trees: pickTrees(),
  /** The tree POPULATION — how many and how far apart (canopy lane). `?pop=scatter` is the
   *  control, and it is the build this lane's epoch is judged against. */
  pop: pickPop(),
  /**
   * The ground-mark direction (Phase 2.6 §4). `?grass=phase25` is the control the A/B was
   * judged against; `?grass=fine` is the direction that lost.
   */
  grass: pickGrass(),
  /**
   * THE GRAND TREE (Phase 2.6 §3) — the one authored landmark in the flora layer.
   *
   * `?grand=0` removes it, which is how the "does the corridor grove need it" question is
   * asked rather than argued. **`?grand=shell` is form II's control**: the SEVEN-LOBE crown on
   * a fibonacci shell this landmark carried until the armature replaced it. Kept runnable for
   * LAWS §11's reason — the document that supersedes a direction is the current record, so the
   * direction has to stay re-renderable while it is.
   */
  grand: pickGrand(),
  /**
   * THE TRUNK BOW (Phase 2.6 §1) — v1's belly-bow, ported as character. `?trunk=straight`
   * restores Phase 2's dead-straight cylinders, which is the whole content of that A/B.
   */
  trunk: params.get('trunk') === 'straight' ? 'straight' : 'bowed',
  /** Multiplier on the lens bloom's strength, for pricing it against highlight clip. */
  bloom: Number(params.get('bloom') ?? 1),
  /**
   * Multiplier on whichever grain preset is active. `?grain=0` renders the same frame with
   * no grain at all, which is the only way to MEASURE grain: `tools/grain.mjs` differences
   * the two and reports σ in output bytes at viewing scale. Phase 2 set the amplitude by
   * reading the shader; this is what it takes to set it by looking.
   */
  grain: Number(params.get('grain') ?? 1),
  /** The transition's character (Phase 4). `?tend=breath` is the A/B's other direction. */
  tend: pickTend(),
  /**
   * CAST SHADOWS from the primary pole (form II addendum). `?shadows=0` is the A/B's other
   * side and the way the shadow pass is priced — the ONLY honest way, because a shadow map is
   * a whole extra render of the scene and no amount of reading the code tells you what it
   * costs on this GPU at this map size.
   */
  shadows: params.get('shadows') !== '0',
  /** Which filter the shadow lookup uses. Nothing about shadows arrives by default. */
  shadowFilter: pickShadowFilter(),
  /**
   * OVERRIDE the shadow's strength with a constant, ignoring the arc — `?shadow=0.85`.
   *
   * `null` (absent) is the shipped world and runs `SHADOW_INTENSITY`'s curve. It exists because
   * shadow strength is judged by WALKING, not by a contact sheet: the number that grounds a tree
   * is the one you find by standing under it and turning round, and a knob that needs a rebuild
   * between each guess is a knob nobody turns more than twice.
   */
  shadowIntensity: params.has('shadow') ? Number(params.get('shadow')) : null,
  /**
   * OVERRIDE the shadow filter's kernel width in texels — `?shadowradius=1.6`.
   *
   * The other half of the same argument `shadowIntensity` makes, and it is here because the
   * pair is what the sizing is: a shadow is grounded by its DEPTH and its EDGE together, and a
   * sweep that can only turn one of them answers half the question. `null` runs
   * `SHADOW_RADIUS`'s curve, which is the shipped world.
   */
  shadowRadius: params.has('shadowradius') ? Number(params.get('shadowradius')) : null,
  /**
   * OVERRIDE the crown's coverage target — `?cover=2.0`.
   *
   * `CROWN_DAB_COVER` is the one number that decides whether a crown reads as a MASS or as a
   * stipple with sky through it: the count is derived from it, so it is the crown's density and
   * nothing else. And it is the same argument `?shadow=` makes — mass is judged by standing
   * under a tree and looking up, a rebuild between guesses is a knob nobody turns more than
   * twice, and the walk is where this one gets decided. `null` is the shipped world.
   */
  cover: params.has('cover') ? Number(params.get('cover')) : null,
} as const

/**
 * True when the world is running exactly as shipped — reported by `__garden.info()`.
 *
 * PAINT PROOFING added a second switchboard (`paint.ts`) and this function is the one place
 * that has to know about both. A paint-proofing build is not the shipped look, and a tool that
 * reported "shipped" while five levers were on would be the exact failure LAWS §11's
 * corollary is about — a measurement of a flag, filed as a measurement of the product.
 */
export function isShippedLook(): boolean {
  return (
    !PAINTING &&
    LOOKDEV.mark === MARK_STYLE_SHIPPED &&
    LOOKDEV.post &&
    LOOKDEV.ease === EASE_SHIPPED &&
    LOOKDEV.cosmic &&
    LOOKDEV.grain === 1 &&
    LOOKDEV.bloom === 1 &&
    LOOKDEV.crown === CROWN_SHIPPED &&
    LOOKDEV.crownGrouping === 'off' &&
    LOOKDEV.depthSeparation === 'off' &&
    LOOKDEV.trees === TREES_SHIPPED &&
    LOOKDEV.pop === POPULATION_SHIPPED &&
    LOOKDEV.grass === GRASS_SHIPPED &&
    LOOKDEV.grand === GRAND_SHIPPED &&
    LOOKDEV.trunk === 'bowed' &&
    LOOKDEV.tend === TEND_SHIPPED &&
    LOOKDEV.shadows &&
    LOOKDEV.shadowFilter === SHADOW_FILTER_SHIPPED &&
    LOOKDEV.shadowIntensity === null &&
    LOOKDEV.shadowRadius === null &&
    LOOKDEV.cover === null
  )
}

/**
 * THE LANE'S TWO WALK URLS, so the review's "go and stand in it" is one paste rather than a
 * reconstruction. Printed by `tools/form.mjs --urls`; `''` is the shipped world.
 */
export const FORM_LANE_LOOKS: Record<'new' | 'old', string> = {
  new: '',
  old: 'crown=phase26',
}
