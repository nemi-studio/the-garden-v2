/**
 * The constructor arguments of the world. Every number the skeleton's look depends on
 * lives here or in palette.ts — the two files a taste pass edits.
 */

import { LOOKDEV, hasArmature, hasFormII, hasNearField, hasStand } from '../lookdev.ts'
import { PAINTED_GARDEN } from '../vision'
import { PAINTED_LIMB_SLOTS, PAINTED_LOBE_SLOTS } from './paintedRecipe'

/**
 * THE DEFAULT SEED. Everything seeded in this world descends from ONE string (LAWS.md §1)
 * — and from Phase 3A that string is an ARGUMENT rather than a constant, because
 * `worldFor(schema, seed)` splits the two facts that were previously one: the seed is the
 * WORLD, and the schema is the GARDEN that grows on it.
 *
 * This value is what the corpus and the shipped build use, so nothing about the shipped
 * world changed when the seed became nameable.
 */
export const WORLD_SEED = 'the-garden-v2'

/**
 * Stream suffixes. THE SUFFIX-STREAM LAW (LAWS.md §3): a new draw NEVER goes into an
 * existing stream — it opens a new one. Every suffix in the world is declared here so
 * that "is this suffix already taken?" is one file lookup, not a grep.
 *
 * PHASE 3A made this a FUNCTION OF THE SEED. The suffixes are unchanged, character for
 * character, so `streamsFor(WORLD_SEED)` yields exactly the strings Phase 2.6 hashed —
 * which is the first of the several places the authored fixture's byte-identity is won.
 * Systems reach it as `world().stream`.
 */
export function streamsFor(seed: string) {
  return {
    terrainOctave: (i: number) => `${seed}:terrain:octave:${i}`,
    starPosition: `${seed}:substance:sky:position`,
    starBrightness: `${seed}:substance:sky:brightness`,
    starSize: `${seed}:substance:sky:size`,
    dustTile: (tx: number, tz: number) => `${seed}:substance:ground:tile:${tx}:${tz}`,
    dustTileBrightness: (tx: number, tz: number) => `${seed}:substance:ground:tile:${tx}:${tz}:brightness`,
    /** Per-star reveal value — which marks are already out at dusk (Phase 2). A NEW
     *  stream, not an extra draw in `starBrightness`: appending there would have shifted
     *  every size draw and re-rolled the whole sky (LAWS §3). */
    starReveal: `${seed}:substance:sky:reveal`,

    // ── Phase 2: the garden ──
    regionDensity: `${seed}:field:density`,
    regionBloom: `${seed}:field:bloom`,
    groveField: `${seed}:field:grove`,
    groundMarkTile: (tx: number, tz: number) => `${seed}:marks:ground:${tx}:${tz}`,
    groundMarkColor: (tx: number, tz: number) => `${seed}:marks:ground:${tx}:${tz}:colour`,
    floraTile: (tx: number, tz: number) => `${seed}:flora:${tx}:${tz}`,
    floraColor: (tx: number, tz: number) => `${seed}:flora:${tx}:${tz}:colour`,

    // ── Phase 2.5: the look pass ──
    /** Which trees, tufts and bloom patches in a tile are LUMINOUS (LAWS §9's few). A NEW
     *  stream: the existence and shape draws live in `floraTile`, and appending there would
     *  have shifted every crown mark in the world. */
    floraLumen: (tx: number, tz: number) => `${seed}:flora:${tx}:${tz}:lumen`,
    /** Dust inside the crown volumes — ONE SUBSTANCE extended into the vault. Also new, for
     *  the same reason: it is drawn per tree, inside the flora tile build, and it must not
     *  be able to move a single leaf. */
    canopyDust: (tx: number, tz: number) => `${seed}:substance:canopy:${tx}:${tz}`,
    /** The drifting motes: anchor positions and their per-mote drift phases. */
    moteTile: (tx: number, tz: number) => `${seed}:substance:motes:${tx}:${tz}`,
    moteDrift: (tx: number, tz: number) => `${seed}:substance:motes:${tx}:${tz}:drift`,

    // ── Phase 2.6: the refinement pass ──
    /** THE TRUNK BOW — amplitude and azimuth of v1's belly-bow, per tree. A NEW stream for
     *  the same reason `floraLumen` was: the tree's existence, height and crown draws all
     *  live in `floraTile`, and appending a curvature draw there would have shifted every
     *  crown mark in the world to bend a trunk. */
    trunkBow: (tx: number, tz: number) => `${seed}:flora:${tx}:${tz}:bow`,
    /** THE GRAND TREE. One object at one authored position, so its stream is keyed off
     *  nothing — there is exactly one of it in the world (LOOK: the poles are the other
     *  things this is true of). */
    grandTree: `${seed}:flora:grand`,
    grandColor: `${seed}:flora:grand:colour`,
    grandDust: `${seed}:substance:grand`,

    // ── The form lane: the tree's architecture ──
    /** THE BRANCH ARMATURE, per tile, fixed arity per tree slot. A NEW stream for exactly
     *  the reason `trunkBow` was one phase earlier: where a tree's limbs go must not be able
     *  to move a leaf, a tuft or a bloom, and `floraTile` decides all three. */
    treeArm: (tx: number, tz: number) => `${seed}:flora:${tx}:${tz}:arm`,
    /**
     * THE COARSE CROWN'S DABS, per TREE — moved out of `floraTile` for the same reason the
     * near crown never went in.
     *
     * Phase 2.6 drew them from the shared tile stream at fixed arity over
     * `TREE_CROWN_MARKS[1]` slots, existing or not: 18 × 560 × 9 draws per tile, most of them
     * discarded, and a crown count that could never change without re-rolling every bush and
     * flower behind it. Keyed per tree, the arity obligation is discharged by the KEY — a
     * stream with one customer has nothing downstream to shift — so a tree that does not
     * exist draws nothing at all.
     */
    treeCrown: (tx: number, tz: number, i: number) => `${seed}:flora:${tx}:${tz}:crown:${i}`,
    treeCrownColor: (tx: number, tz: number, i: number) => `${seed}:flora:${tx}:${tz}:crown:${i}:colour`,
    /**
     * THE NEAR CROWN — one stream PER TREE, not per tile, and that is a design decision
     * rather than a naming one.
     *
     * The near field re-renders a tree that the flora tile has already placed, at a different
     * grain. Keyed per tree, its draws cannot depend on how many dabs any other tree took, so
     * the two fields can disagree about count while agreeing about everything else — and a
     * tree that does not exist draws NOTHING, which is what removes the fixed-arity crown
     * loop's cost from the near field entirely (LAWS §12's arity rule is about a stream's
     * OWN draw order; a stream with one customer has nothing downstream to shift).
     */
    nearCrown: (tx: number, tz: number, i: number) => `${seed}:flora:${tx}:${tz}:near:${i}`,
    nearCrownColor: (tx: number, tz: number, i: number) => `${seed}:flora:${tx}:${tz}:near:${i}:colour`,
  } as const
}

export type Streams = ReturnType<typeof streamsFor>

// ── World extent ──────────────────────────────────────────────────────────────

/** How far the ground mesh reaches. Far past visibility — haze closes long before this. */
export const GROUND_RADIUS = 3200
/** The sky shell's radius, in the SKY's own local frame (it rides the camera). */
export const SKY_RADIUS = 1
/** Camera clip planes. Far only has to clear GROUND_RADIUS; the sky rides the camera. */
export const CAMERA_NEAR = 0.2
export const CAMERA_FAR = 5200

// ── The witness ───────────────────────────────────────────────────────────────

export const EYE_HEIGHT = 1.62
export const WALK_SPEED = 3.4 // m/s — a garden pace
export const SPRINT_SPEED = 6.1 // Shift: gentle, not a sprint-sprint
export const EYE_SMOOTHING = 12 // exponential rate, 1/s — terrain-following softness
export const MOUSE_SENSITIVITY = 0.0022 // radians per px
export const DEFAULT_FOV = 46
/**
 * Where the witness wakes up. Chosen by PROBING the world rather than by taste: the
 * densest open point (region density 0.83, grove weight 0.15) with the primary pole
 * ahead of it. Phase 1's spawn was authored before there was anything to grow, and it
 * landed in what turned out to be a bare patch — the witness would have woken up in the
 * least interesting square metre of the garden.
 *
 * PHASE 3A: this is now the DEFAULT rather than the spawn. It is a probe result, not a
 * garden fact, so it is not in the schema (SCHEMA.md §6) — each fixture records its own,
 * found by `tools/probe.mjs`, and a schema that arrives without one wakes here.
 *
 * PHASE 4 / ENTRY: it is now the FIXTURES' default and nothing else. A garden with no
 * recorded spawn — which is every fresh visit and every share link — wakes at `ENTRY_XZ`
 * below. Every fixture and every frame in `shots/` is on `WORLD_SEED` with a recorded spawn,
 * so this constant still means exactly what it meant and no sealed evidence moves.
 */
export const SPAWN_XZ: [number, number] = [-200, 148]

/**
 * ── THE ENTRY POSE · WHERE A VISIT OPENS, AND WHICH WAY IT LOOKS ─────────────
 *
 * Two numbers and one picture. The picture is the composition the entry frame is FOR: the
 * grand tree small on the skyline with the destination just off its shoulder, the sort of
 * frame you would stop and take. It was chosen from a reference frame rather than derived
 * from taste, and these are that reference's measurements:
 *
 *   | measured off the reference frame        | value  | what it fixes            |
 *   |-----------------------------------------|--------|--------------------------|
 *   | the grand tree's height, of frame height| 12.9 % | the RANGE — 275 u        |
 *   | the trunk, across the frame             | 0.435  | the YAW                  |
 *   | the destination, across the frame       | 0.365  | the BEARING to stand on  |
 *
 * The last two are one constraint between them: the destination sits 5.80° to the LEFT of
 * the trunk, and since the tree is at 275 u and the pole at ~1300 u, exactly one bearing
 * around the tree opens that angle. So the position is solved, not chosen — `tools/entry.mjs`
 * re-measures all three off a rendered frame and is how this table is checked.
 *
 * ── WHY IT IS AUTHORED RATHER THAN PROBED ────────────────────────────────────
 * The composition is made of two landmarks whose x/z NO SEED CAN MOVE: `GRAND_TREE_XZ` is
 * authored and `POLE_PLACEMENT` is a table. That is the whole reason a fixed pose can carry
 * a promise about the picture — the angles between the camera and the two things the frame
 * is about are the same on every country. What a seed still owns is the ground: the terrain
 * under the eye, and therefore where the horizon and the tree's foot fall. That is a fact
 * about the world and it is not something a camera can hold still.
 *
 * The floor that `probeSpawn` used to walk toward is kept, from the other end — see
 * `plantsAGarden` in `spawn.ts`. The witness no longer walks to find grass; the seed is
 * drawn until the grass is here.
 */
export const ENTRY_XZ: readonly [number, number] = [-238.66, 313.91]
/** Radians, in the rig's own convention (`yaw = atan2(-dx, -dz)`, 0 looks down −z). −16.53°.
 *  NOT re-derived from the pole at boot: aiming at the destination would centre it, and the
 *  reference frame does not centre it — it puts it off the tree's shoulder. */
export const ENTRY_FACING = -0.288498

// ── The light poles ───────────────────────────────────────────────────────────

/**
 * ONE destination and up to two rumours (LOOK.md §3, Phase 2).
 *
 * Phase 1 shipped one, and the measurement said exactly what that costs: four of ten
 * shots missed `p50 ≥ 55`, and all four were poses aimed away from the single pole. In a
 * world with one luminous destination, "anti-pole" is a whole category of frame with
 * nothing in it. Three poles at different bearings retire that category — every wide shot
 * now carries SOME pull.
 *
 * HIERARCHY MUST STAY LEGIBLE. Three equal lights would be three suns and no destination,
 * which is worse than one. So the primary keeps its core gain and radius; the lesser two
 * are dimmer, smaller, further, and — the load-bearing part — a DIFFERENT COLOUR
 * TEMPERATURE.
 *
 * ── PHASE 3A MOVED THIS, AND SPLIT IT IN TWO ─────────────────────────────────
 * The array of three literals is gone. What a gardener knows — how many poles there are,
 * which way they lie, what colour they are — is now three fields of the schema. What the
 * charter reserves — gain, core radius, the two stretches, the wash, the distance — is
 * `RANKS` in `garden.ts`, assigned strictly by array INDEX so that no description can make
 * two poles equally bright. `PoleSpec` is `ResolvedPole` there.
 *
 * The authored bearings resolve to the three positions this file used to hold, verbatim.
 */

// ── The long dusk ─────────────────────────────────────────────────────────────

/**
 * Virtual seconds from entry (t = 0, dusk) to the deep-night endpoint. **Eight minutes.**
 *
 * ── IT WAS THIRTEEN, AND MOST VISITORS NEVER SAW THE END OF IT ───────────────
 *
 * A typical visit is five to ten minutes. Measured against the shipped easing — which is
 * perceptual, so elapsed time and traversed evening are NOT the same number and this had to
 * be sampled rather than divided:
 *
 *   | at     | phase | of the whole evening |
 *   |--------|-------|----------------------|
 *   | 5 min  | 0.454 | **45%**              |
 *   | 8 min  | 0.676 | 68%                  |
 *   | 10 min | 0.812 | **81%**              |
 *   | 13 min | 1.000 | 100%                 |
 *
 * A five-minute visitor left in the middle of the evening. At 480 the same visitor sees 69%
 * and anybody past eight minutes sees all of it — the endpoint now sits INSIDE the visit
 * rather than past the end of it.
 *
 * 420 s was the alternative and buys eight more points at the short end for a 14% faster
 * drift; 600 s barely moves the short end, which is the end that was broken.
 *
 * ── THE EASING SURVIVES UNCHANGED, AND THAT IS NOT LUCK ──────────────────────
 *
 * `DUSK_SENSITIVITY_A/B` fit the sensitivity model in units of **phase**, not seconds, and
 * `time.ts` integrates `1/S` over normalised `u`. So the curve's SHAPE is untouched and the
 * fit does not need re-running: what changes is the wall-clock rate, uniformly, by 1.63×.
 * Had the model been fitted in seconds this would have been a re-measurement rather than a
 * constant.
 *
 * What it DOES move is every frame in `shots/` pinned at the night endpoint, which is why
 * this is epoch work (LAWS §17) and why the endpoint is imported rather than transcribed
 * everywhere it is read — see `WALK_T` in `src/export/film.ts`, which had it as a literal.
 */
export const T_SETTLE = 480 // Historical dusk duration; retained for existing export paths.

/** Drawn night: one small, monotone sky drift. No virtual-time offset at entry. */
export const NIGHT_DRIFT_SECONDS = 3600
export const NIGHT_SKY_END_GAIN = 0.84

// ── Atmosphere ────────────────────────────────────────────────────────────────

/** Extinction per world unit at y = 0. Tuned so haze is half-way home at ~120u. The
 *  schema's `mood.air` multiplies it (×0.7 clear → ×1.9 misted) and reaches nothing else:
 *  dissolution is available to prose as a DENSITY, never as a distance, because the
 *  distances are what make no-rim structural (LOOK §4). Read `world().air.hazeDensity`. */
export const HAZE_DENSITY = 0.00578
/**
 * Scale height of the haze, world units: the altitude over which density falls by 1/e.
 * This is what makes the dissolution HEIGHT-AWARE rather than a flat distance fog — a
 * crest sees ~24% further than the valley floor below it, and the orbit rig sees further
 * than both.
 *
 * 64 is a garden-scale reading of an atmosphere (Earth's is ~8.5 km): small enough that
 * 14u of terrain relief produces a legible difference, large enough that the world does
 * not become airless the moment the camera leaves the ground.
 */
export const HAZE_SCALE_HEIGHT = 64

// ── Terrain ───────────────────────────────────────────────────────────────────

/**
 * The height field. Four octaves of gradient-continuous value noise; amplitudes chosen
 * for the refs' register — rolling, walkable, no cliffs. Worst-case combined gradient is
 * ~0.44 (≈24°), so the witness never meets a wall.
 */
export const TERRAIN_OCTAVES: ReadonlyArray<{ wavelength: number; amplitude: number }> = [
  { wavelength: 168, amplitude: 9.2 },
  { wavelength: 71, amplitude: 3.6 },
  { wavelength: 27, amplitude: 1.15 },
  { wavelength: 9.5, amplitude: 0.34 },
]

/** Angular segments of the camera-centred polar ground mesh. */
export const GROUND_SEGMENTS = 160
/** Near field: uniform ring spacing out to GROUND_NEAR_R. */
export const GROUND_NEAR_R = 14
export const GROUND_NEAR_STEP = 0.45
export const GROUND_INNER_R = 0.6
/** Mid field: geometric growth (constant angular footprint) out to GROUND_MID_R. */
export const GROUND_MID_R = 420
export const GROUND_MID_GROWTH = 1.0393
/** Far field: coarse geometric growth to GROUND_RADIUS. Entirely inside the haze. */
export const GROUND_FAR_GROWTH = 1.14
/** The ground mesh re-centres on this lattice. The SURFACE is unchanged by a re-centre
 *  (heights are a pure function of x,z) — only the tessellation slides. */
export const GROUND_SNAP = 4

// ── The one substance ─────────────────────────────────────────────────────────

export const STAR_COUNT = 26000
/**
 * Radius of the shell the sky substance sits on. It rides the camera, so this is an
 * ANGULAR placement — but the number still matters, because it is what puts the marks
 * BEHIND the terrain in the depth buffer.
 *
 * It was 1 (i.e. inside everything) for the first pass, and the result was seductive:
 * stars drew straight over the hills, and the horizon looked seamless in the way ref 05
 * is seamless. It was a compositing accident. A seam hidden by painting over it is still
 * a seam, and the moment a tree exists it becomes stars shining through a trunk. So the
 * shell goes out past the ground mesh (3200) and inside the far plane (5200), the depth
 * test does its job, and the substance has to cross the horizon HONESTLY — sky marks
 * above, ground marks below, meeting inside the haze band.
 */
export const STAR_SHELL_RADIUS = 4000
/** Lowest COSINE of polar angle the sky substance is placed at — i.e. y/radius, so it
 *  stays meaningful whatever the shell radius is. Negative: the field is placed below
 *  the horizon as well as above it. Terrain occludes most of that, but the marks exist,
 *  so any pose that sees past the ground (a crest looking down a slope, the orbit rig)
 *  finds the field continuing rather than stopping at y = 0. */
export const STAR_MIN_COS = -0.24
export const STAR_SIZE_PX: [number, number] = [1.0, 3.4]
/** Power-law brightness (ported from v1): m = LO + (HI−LO)·u^P. P=3 skews hard toward
 *  LO, so ~72% of marks are dust and only the top few percent are anchors. */
export const STAR_BRIGHT: { lo: number; hi: number; power: number } = { lo: 0.26, hi: 3.2, power: 2.6 }
export const STAR_GAIN = 1.5

export const DUST_TILE = 62
/** Tiles per side of the camera-following dust field (odd, so the camera has a centre). */
export const DUST_TILES = 7
export const DUST_PER_TILE = 420
export const DUST_SIZE: [number, number] = [0.06, 0.19]
export const DUST_BRIGHT: { lo: number; hi: number; power: number } = { lo: 0.25, hi: 2.1, power: 3 }
export const DUST_GAIN = 1.75
/** The dust field is finite, so it needs an edge that is not an EDGE. Marks fade to
 *  nothing over the outer FADE_BAND fraction of the field's half-extent, well inside
 *  where the tiles actually stop. Without it the tiling boundary is a visible ring —
 *  a rim, of exactly the kind the charter forbids, just a smaller one. */
export const DUST_FADE_BAND = 0.34
/** How far a speck floats above the ground it belongs to. */
export const DUST_LIFT: [number, number] = [0.01, 0.5]

// ── Grade (provisional — LOOK.md directional targets, not final taste) ────────

export const EXPOSURE = 1.0
/** Black lift, in linear. Guarantees the toe never reaches 0 → blacks are PLACED, not
 *  crushed (LOOK.md §6 / SIGNATURES §3: neither corpus clips). */
export const BLACK_LIFT = 0.0055
export const CONTRAST = 1.12
export const CONTRAST_PIVOT = 0.19
export const SATURATION = 1.5
/** Highlight roll-off knee. Above it the shoulder asymptotes to 1. */
export const TONE_START = 0.72
/** Dither amplitude, in OUTPUT LSBs. 1.0 = ±half a step of 8-bit sRGB. */
export const DITHER = 2.4 / 1.055 / 255

// ── Phase 2 · the region field ────────────────────────────────────────────────

/** Long wavelength: the land should have REGIONS you walk between, not a per-metre
 *  stipple. A witness crossing 80u passes through about one change of character. */
export const DENSITY_WAVELENGTH = 190

// ── Phase 2 · groves ──────────────────────────────────────────────────────────

export const GROVE_WAVELENGTH = 240
/** The threshold that turns coarse noise into BLOBS. A hard band means groves have
 *  edges you walk through, rather than trees thinning out everywhere at once. */
export const GROVE_T0 = 0.0
export const GROVE_T1 = 0.34
/** THE CORRIDOR GROVE — authored, not hoped for. Sits ~65u along the spawn→primary-pole
 *  line, so walking straight at the destination takes the witness under a canopy —
 *  ~105 u from spawn, a walk of about half a minute. See field.ts for why this one is
 *  placed by hand rather than hoped for. */
export const CORRIDOR_GROVE: [number, number] = [-193, 44]
export const CORRIDOR_GROVE_R = 34

// ── Phase 2 · marks ───────────────────────────────────────────────────────────

export const MARK_ROUGHNESS = 0.9
/** HARD per-channel cap on a mark's additive ember, LINEAR. v1's discipline: no tuning
 *  pass can promote a spark into a lamp. The roll-off knee is at 0.72, so a capped ember
 *  on a lit albedo still lands inside the shoulder rather than clipping. */
export const EMBER_LUMA_CAP = 0.38
/** Ember strength for the lit few, as a multiplier on the mark's OWN albedo. A lit mark
 *  is a mark that is lit — not a white hole in the picture. */
export const EMBER_GAIN_FOLIAGE = 0.5
export const EMBER_GAIN_BLOOM = 0.85
/**
 * How much of the mark's own CHROMA the ember carries, 0 (white) → 1 (full hue).
 *
 * At 1.0 a lit mark emits its raw anchor hue and reads as an LED: a pure saturated green
 * or magenta dot with no relationship to the light in the scene. Pulling it toward its
 * own luminance makes it read as a mark that is LIT rather than a mark that is a colour.
 * This is the difference v1's ember law is pointing at when it says discrete lit marks,
 * not glow-bombs.
 */
export const EMBER_SAT = 0.34
/** v1's ANCHORS law: the LIT slice is a seeded MINORITY. A field where everything glows
 *  is a fog, and reads as a lighting bug rather than as ink. */
export const ANCHOR_SHARE_FOLIAGE = 0.018
export const ANCHOR_SHARE_BLOOM = 0.12
/** The ground layer's own share. It carries ~16,000 marks — an order of magnitude more
 *  than everything else — so the same gate that reads as "sparks in the foliage" up a
 *  tree reads as fairy lights in the grass. */
export const ANCHOR_SHARE_GROUND = 0.005
/** Ground marks are compressed into the FOLIAGE end of the anchor table: a lawn is not
 *  16% flowers. 0.88 stops just inside the pale-green band, so a rare lit blade is
 *  possible and a rose one is not. */
export const GMARK_HUE_COMPRESS = 0.88
/** Crowns get their own, gentler compression: ~7% blooms rather than the table's 16%.
 *  A tree with one mark in six a flower is a bouquet, not a tree. */
export const CROWN_HUE_COMPRESS = 0.9

/**
 * ── FORM II CLOSE-OUT · THE RADIUS A TILE GRID CAN ACTUALLY PROMISE ──────────
 *
 * Every tiled field in this world is an `n × n` grid of `tile`-metre cells that re-centres
 * on the camera's own cell, and every one of them took its fade radius to be **half the
 * grid's extent**, `n · tile / 2`. That number describes the BOX. It is not the radius the
 * grid holds.
 *
 * Walk the arithmetic at the instant the camera crosses a cell boundary. The grid re-centres,
 * a whole new outer column is built, and the nearest point of that column is `((n−1)/2) · tile`
 * away — because the camera is standing on the near edge of its own cell, not in the middle
 * of it. For the flora field that is **52 m**, and the fade ran to **65 m**. So a tree could
 * arrive 55 m away at 52% of its mark scale, in one frame, in front of you.
 *
 * That is not a deduction. `__garden.trees()` at 4 cm either side of `z = 78` reports a 4.7 m
 * tree ARRIVING at 55.0 m, and at `z = 0` four trees LEAVING at 56–60 m. The walk's
 * "no pop-in anywhere" was the complaint; this was the mechanism.
 *
 * So the fade radius is DERIVED from the grid rather than typed beside it, and the derivation
 * is the guarantee: a field promises exactly as far as it can hold at every camera position,
 * and a mark that arrives arrives at scale zero. It costs the outer half-cell of every field —
 * the flora treeline ends at 52 m rather than 65 — and that is the honest price of the promise.
 * Buying the 13 m back costs a bigger grid (see `FLORA_TILES`), which is a cost decision and
 * not a correctness one.
 */
export const tileFieldRadius = (tiles: number, tile: number): number => ((tiles - 1) / 2) * tile

// ── Phase 2 · the ground-mark field (near, dense, small) ──────────────────────

export const GMARK_TILE = 8
export const GMARK_TILES = 5
export const GMARK_FADE_BAND = 0.45

/**
 * ── PHASE 2.6 §4 · "FRAGMENTS OF GLASS, NOT GRASS" ───────────────────────────
 *
 * The walk's verdict on the ground layer. The sprite rejection stands — these are still
 * oriented solids standing on `heightFor` — but four things were making a meadow read as
 * a scatter of shards, and the three directions below differ in how many of them they fix:
 *
 *   1. THE SHAPE. A vertically squashed octahedron is widest at its MIDDLE and points at
 *      both ends. That is a crystal. A blade of grass is widest where it leaves the
 *      ground and tapers to a point, and the difference is most of the read.
 *   2. THE STRAIGHTNESS. Every blade a rigid spear.
 *   3. THE HARD TIP. The tip is exactly as opaque as the root, so it ends in an edge.
 *   4. THE FLAT VALUE. A blade is one colour from root to tip, so it never touches the
 *      ground it grows out of — it hovers.
 *
 * `fine` (the brief's direction) fixes 2, 3, 4 and attacks 1 by getting THINNER at higher
 * density. `blade` fixes 1 outright with a primitive that is blade-shaped, and does
 * everything `fine` does on top. `phase25` is what shipped and fixes none of them; it is
 * the control the A/B is measured against.
 */
export const GMARK_PER_TILE =
  LOOKDEV.grass === 'phase25' ? 1100 : LOOKDEV.grass === 'fine' ? 1900 : 4200
/** Mark radius range, world units. Thinner in both new directions: half the width at
 *  roughly the same height is the whole of "finer". */
export const GMARK_SIZE: [number, number] =
  LOOKDEV.grass === 'phase25' ? [0.02, 0.045] : LOOKDEV.grass === 'fine' ? [0.011, 0.026] : [0.01, 0.024]
/** Vertical squash: ground marks are flattened blades, not pebbles. Raised in step with
 *  the thinning so the meadow keeps its HEIGHT while losing its width. */
export const GMARK_SQUASH: [number, number] =
  LOOKDEV.grass === 'phase25' ? [3.0, 6.5] : LOOKDEV.grass === 'fine' ? [5.5, 11.0] : [6.0, 12.0]

/**
 * THE BLADE PRIMITIVE (`grass=blade`). A three-sided spike: `CylinderGeometry(0, 1, …, 3)`
 * — radius at the ROOT, a point at the tip, three triangles. Cheaper than the octahedron's
 * eight, which is what pays for the density, and it is the only one of the three
 * directions whose SILHOUETTE is a blade rather than a crystal.
 *
 * Three sides rather than a flat quad on purpose: a flat blade is the most faithful shape
 * and it disappears edge-on, which in a field of 55,000 turns a fraction of the meadow off
 * at every camera bearing. A triangular prism always presents a face.
 */
export const GMARK_BLADE_ROOT = 1.15
/** A blade is ROOTED, not centred: the base sinks this far below `heightFor` so no blade
 *  can hover over a slope it is standing on. */
export const GMARK_BLADE_SINK = 0.012
/** Total blade height as a multiple of `r · squash`, matching the octahedron convention's
 *  visible extent (its centre sits at 0.55 h, so 1.55 h stands above the ground). */
export const GMARK_BLADE_H = 1.55

/**
 * THE BLADE CURVE. Peak lateral displacement at the tip, as a fraction of blade height.
 * A cantilever shape (`frac^GMARK_BOW_POW`), NOT the trunk's belly-bow: a trunk is pinned
 * at both ends and bellies in the middle, a blade is pinned only at the root and the tip
 * is the part that moves. Amplitude and azimuth are re-read from the marks' EXISTING tilt
 * and rotation draws rather than opened as a new stream — a blade that curves the way it
 * leans is one gesture, not two, and the suffix-stream law is about what a stream's draw
 * ORDER means, not about what a mapping does with a value already drawn.
 */
export const GMARK_BOW_FRAC = 0.34
export const GMARK_BOW_POW = 1.85
/**
 * SOFT TIPS, FIRM ROOTS. Alpha along the blade — 1 at the root, `GMARK_TIP_ALPHA` at the
 * tip. This is alpha-to-coverage as shipped (LAWS' reason for it is unchanged), so a tip
 * at 0.18 is a tip that resolves through fewer MSAA samples and dissolves, rather than a
 * translucent blade with a crisp outline. It multiplies the silhouette feather; it does
 * not replace it.
 */
export const GMARK_TIP_ALPHA = 0.34
export const GMARK_TIP_POW = 2.4
/**
 * ROOT→TIP VALUE. A multiplier on the blade's own albedo, `GMARK_ROOT_SHADE` at the root
 * rising to 1 at the tip.
 *
 * It only ever DARKENS, and that is deliberate rather than timid: LAWS §9 makes
 * `anchoredMarkColor` the one point where a seed becomes a colour, and a ramp that
 * multiplied albedo ABOVE 1 would be a second, later authority quietly lifting marks past
 * the lightness ceiling the clamp exists to impose. Written as darkening it is not a
 * colour decision at all — it is contact shadow, the ground occluding the base of the
 * thing standing in it, and "lighter tip catching sky" is what the top of the ramp already
 * is once the bottom is in shadow.
 */
export const GMARK_ROOT_SHADE = 0.7
export const GMARK_SHADE_POW = 0.8

// ── Phase 2 · the flora field (far, sparse, large) ────────────────────────────

export const FLORA_TILE = 26
export const FLORA_TILES = 5
export const FLORA_FADE_BAND = 0.3
/**
 * ── THE BUSH (form lane, ledger item 2) ──────────────────────────────────────
 *
 * The measurement (V1-FORM §3) is the whole brief: v1's bush and v2's tuft carry almost the
 * same GRAIN — 19.6 marks across against 20.8 — and v1's carries **58× the COVER**. v1's is a
 * dense little mound 0.9 u wide made of ~650 marks; v2's is 26 flecks scattered over 2.0 m,
 * which reads as litter hovering above the grass rather than as a shrub.
 *
 * So two corrections, and the first is the one that costs nothing: the tuft was too WIDE. It
 * comes in to a bush's actual size, which raises the realised coverage before a single mark
 * is added. Then the count goes up to carry a silhouette.
 *
 * ── AND THE SILHOUETTE IS LOBED ──────────────────────────────────────────────
 * A squashed hemisphere of dabs is the same failure as the tree's one-ellipsoid crown at a
 * tenth the scale. A bush gets 2–5 sub-lobes at varied radii, offsets and heights, plus a
 * whole-bush LEAN — so no two read as the same object, which is the "seeded within-species
 * variety so no two individuals read as clones" half of the ledger item.
 */
export const TUFT_MAX_PER_TILE = 7
export const TUFT_RADIUS: [number, number] = hasArmature() ? [0.26, 0.62] : [0.5, 1.5]
export const TUFT_HEIGHT: [number, number] = hasArmature() ? [0.24, 0.58] : [0.45, 1.15]
export const TUFT_MARKS: [number, number] = hasArmature() ? [110, 300] : [18, 34]
export const TUFT_MARK_SIZE: [number, number] = hasArmature() ? [0.02, 0.05] : [0.03, 0.085]
/** Sub-lobes per bush, and how far their centres sit from its axis (fraction of radius). */
export const BUSH_LOBES: [number, number] = [2, 5]
export const BUSH_LOBE_SPREAD: [number, number] = [0.2, 0.62]
export const BUSH_LOBE_R_FRAC: [number, number] = [0.42, 0.78]
/** Whole-bush lean, radians — the gesture that keeps a row of them from reading as a row. */
export const BUSH_LEAN = 0.26
/**
 * A BUSH IS FOLIAGE. Its marks drew from the FULL anchor table, which is ~16% bloom accents —
 * fine at 26 marks and litter at 300, where a dozen saturated gold and rose cards sit in a
 * green mound at two metres. Compressed into the foliage end exactly as the crown's dabs and
 * the ground marks already are (`CROWN_HUE_COMPRESS`, `GMARK_HUE_COMPRESS`); a few accents
 * survive, which is the point — a bush with none reads as plastic.
 *
 * This is LAWS §9's lesson met a third time from a third direction: a SHARE is a proportion
 * and what the eye reads is a COUNT, so a population that grows by an order of magnitude
 * needs its own constant.
 */
export const BUSH_HUE_COMPRESS = 0.84

/**
 * ── THE FLOWER (form lane, ledger item 2) ────────────────────────────────────
 *
 * v1's flower is a real assembly: a swept stem tube, a petal-structured head on one of six
 * species presets, a centre boss, and a filament spray where the species asks for one.
 * v2's "bloom patch" is 10–22 dabs scattered on a disc at ground level — no stem, no head, no
 * petal. At walking distance it is the least-resolved thing in the garden (V1-FORM §3).
 *
 * The replacement is a PATCH OF FLOWERS rather than a patch of dabs, and each flower is the
 * smallest grammar that still reads as one:
 *
 *     stem  — 2–3 marks up a seeded lean, thin and vertical
 *     head  — PETALS on the golden angle, tilted out from the axis, plus a centre boss
 *
 * The petal count is drawn PER FLOWER, so a patch is not one flower stamped nine times — and
 * the golden angle is v1's, for the reason v1 gives: a spiral phyllotaxis never lines up with
 * itself, so a five-petal head and an eight-petal head are recognisably different objects
 * rather than the same object at two densities.
 */
/**
 * ── THE CANOPY LANE · THE FLOWERS WERE BUILT AND NEVER PLANTED ───────────────
 *
 * The form lane built a real flower — a stem, 4–8 petals on the golden angle, a centre — and
 * the world grew almost none of it. Measured over a 1.69 ha window at three stations: **0, 5
 * and 11 patches**, i.e. 0–6.5 patches per hectare at 3–7 flowers each. Under 45 flowers per
 * hectare, each 13–34 cm tall, on ground carrying tens of thousands of grass marks. That is
 * not a sparse population, it is an invisible one, and "v2 grows only tree formations" was a
 * fair reading of the picture even though every line of the flower was there.
 *
 * Five candidates per 676 m² tile, through a gate that is the PRODUCT of two mostly-low
 * fields (see `BLOOM_FROM_COVER`), came to about 0.7 patches per tile in expectation.
 *
 * ── AND THE COUNT IS THE SMALL HALF OF THE FIX ──────────────────────────────
 *
 * Fourteen was the first answer and it was the wrong dial turned too far. What had actually
 * been starving the flowers was the GATE (see `BLOOM_FROM_COVER`), and once that was opened
 * the count multiplied an already-corrected number: measured, fourteen grew **25–112 patches
 * per hectare**, which is a carpet rather than a meadow.
 *
 * Four, measured: **8 /ha at the entry, 21 /ha at the median station, 32 /ha in the corridor
 * grove** — against 0–6.5 /ha before this lane. The spread matters more than the median and
 * is why this is not three: at three the entry pose drops to about 6 /ha, which is back
 * inside the range that was invisible, at the one station a visit actually opens on.
 *
 * It COSTS NOTHING, and less than nothing. The understory is its own cloud with its own wall
 * (`FLORA_PER_TILE`) and nothing to do with the crown budget's; at four the wall moves
 * 63,000 → **60,900 slots**, i.e. *below* where it stood before this lane, because a bloom
 * patch's worst case is dearer than the five slots it replaces are cheap.
 *
 * The bloom loop is the LAST species in the tile's stream, so moving this extends or trims
 * the tail and moves no tree and no bush (LAWS §3).
 */
export const BLOOM_MAX_PER_TILE = 4
/**
 * How much a region's plain COVER counts toward growing flowers, against its own taste for
 * them.
 *
 * The gate was `densityAt × bloomBiasAt` — a product, so a flowery region also had to be a
 * lush one, and since the two fields are both mostly low (`densityAt` measures p50 **0.29**
 * over the world) and correlate spatially, whole regions carried none at all.
 *
 * It is now `max(densityAt × BLOOM_FROM_COVER, bloomBiasAt)`, which lets a BARE region be a
 * flowering one. That is what `bloomBiasAt`'s own comment says it is for — *"the richest
 * meadow is not automatically the most flowered one, and the decoupling is what stops 'lush'
 * and 'luminous' from being the same axis"* — and the product quietly re-coupled them.
 *
 * 0.35 keeps cover as a floor under the flowers rather than a second opinion about them: rich
 * ground still flowers a little everywhere, and where the bloom field is high it decides alone.
 */
export const BLOOM_FROM_COVER = 0.35
/**
 * A PATCH'S FOOTPRINT, and it has to clear the blooms standing in it.
 *
 * It was [0.45, 1.35] when a flower was a 5 cm smudge. A v1-scale bloom is about 0.6 m across,
 * so three to six of them inside a 0.45 m patch is one starburst rather than a group of
 * flowers — which is what the first v1-scale render showed. Scaled so the smallest patch still
 * holds its flowers apart.
 */
export const BLOOM_RADIUS: [number, number] = hasArmature() ? [1.3, 3.0] : [0.6, 1.7]
/** Flowers per patch, and the marks each one costs. `BLOOM_MARKS` stays the name the stream
 *  and the capacity are written in terms of: it is the patch's whole budget. */
/**
 * ── THE FLOWER, MINED FROM v1 ────────────────────────────────────────────────
 *
 * Calvin's verdict on the first v2 flower was *"not even remotely close"*, against v1 running
 * beside it. So this is v1's `buildFlower` measured the way `v1form.mjs --grand` measured the
 * landmark — `lib/assemblies.ts`, `FLOWER` and `FLOWER_SPECIES` — rather than re-invented.
 *
 * **Every part of the v2 flower was an order of magnitude too small, and one part was missing.**
 *
 *   | part            | v1                       | v2 before        | ratio |
 *   |-----------------|--------------------------|------------------|-------|
 *   | stem height     | 0.8–1.4 m (species→1.6)  | 0.13–0.34 m      | ~4×   |
 *   | head radius     | 0.10–0.15 m (species→0.26)| 0.025–0.055 m   | ~4×   |
 *   | petal length    | 0.36–0.51 m              | 0.010–0.034 m    | >10×  |
 *   | petal count     | 10–18 (species 4–24)     | 4–8              | ~2×   |
 *   | the HEAD itself | a squashed sphere        | **absent**       | —     |
 *
 * A v1 flower is 0.8–1.4 m tall with a bloom 20–30 cm across, standing in grass that reaches
 * 0.45 m — it is an object at eye height. v2's was 0.13–0.34 m with a 5 cm head, under the
 * grass. No density and no stem height could have fixed that, which is why the dial pass failed.
 *
 * ── AND FOUR THINGS ABOUT ITS SHAPE, NOT ITS SIZE ────────────────────────────
 *
 *   1. **THE STEM IS A CURVE.** v1 sweeps a tube along a Catmull-Rom through four control
 *      points carrying a single-arch bow (`amp · sin(πf)`) toward a seeded azimuth, then leans
 *      the whole path. v2 put three marks on a straight line. The bend is most of the character.
 *   2. **THE HEAD SITS ON THE CURVED TIP**, offset up the tip TANGENT by its own Y-half, so the
 *      stem enters the bloom. v1 calls this crown-follows-tip and it is why the bloom never
 *      detaches from a bent stem.
 *   3. **PETALS HINGE BY THEIR INNER END**, on a ring FLOATED past the head's surface
 *      (`petalFloat`) at the head's upper shoulder (`PETAL_SHOULDER` — 0.15 of the head's
 *      Y-radius above centre), pitched UP so the corolla opens as a cup. v2 placed petal
 *      CENTRES on a ring, which is why they read as loose cards rather than as a bloom.
 *   4. **THE JITTER IS PER PETAL** — ±20% length, ±5° pitch, ±8° spacing — so one bloom is
 *      ragged rather than a stamped rosette.
 *
 * What is NOT ported is v1's mesh vocabulary: v1 sweeps tubes and instances leaf planes, and
 * this world has one mark. A petal here is a mark scaled long-thin-wide, which is the same
 * spatulate silhouette by other means (LOOK §5 — one substance).
 */
export const FLOWERS_PER_PATCH: [number, number] = [3, 6]

/**
 * THE SPECIES SET. v1 has six; four of them are one grammar at different dials and are folded
 * into the bands below. The two that are NOT reachable by dials are the ones v1 built specially
 * and the ones Calvin named:
 *
 *   · **THISTLE** (v1's `dome`) — an orb-dome head: a micro-cloud of stippled orbs over a
 *     squashed shell instead of a single head, with a short wide cup of petals under it.
 *   · **LANTERN** — v1's invented form. An orb-dome head plus a sparse spray of orb-tipped
 *     filaments arcing out and up, and petals floated far out. *Orbs on floating strings.*
 *
 * `SPECIES_WEIGHTS` is cumulative on one draw. The plain bloom is the plurality and the lantern
 * is the rarest, exactly as v1 weights them — it is an apparition, not a species you meet.
 */
export const FLOWER_SPECIES = ['bloom', 'cone', 'bell', 'thistle', 'star', 'lantern'] as const
export type FlowerSpecies = (typeof FLOWER_SPECIES)[number]
export const FLOWER_SPECIES_WEIGHTS: readonly number[] = [0.42, 0.6, 0.74, 0.87, 0.96, 1.0]

/** Petal count per species — v1's `petalCount` bands. */
export const FLOWER_PETALS_BY_SPECIES: Readonly<Record<FlowerSpecies, [number, number]>> = {
  bloom: [10, 18],
  cone: [12, 18],
  bell: [5, 7],
  thistle: [14, 20],
  star: [5, 8],
  lantern: [4, 6],
}
/** Head radius per species, metres — v1's `headRadius`. */
export const FLOWER_HEAD_R_BY_SPECIES: Readonly<Record<FlowerSpecies, [number, number]>> = {
  bloom: [0.1, 0.15],
  cone: [0.12, 0.17],
  bell: [0.08, 0.12],
  thistle: [0.18, 0.26],
  star: [0.08, 0.11],
  lantern: [0.13, 0.18],
}
/** Stem height per species, metres — v1's `stemHeight`. */
export const FLOWER_STEM_H_BY_SPECIES: Readonly<Record<FlowerSpecies, [number, number]>> = {
  bloom: [0.8, 1.4],
  cone: [0.9, 1.5],
  bell: [0.8, 1.3],
  thistle: [0.7, 1.2],
  star: [0.9, 1.5],
  lantern: [1.0, 1.6],
}
/** Base petal pitch in DEGREES, tip up. Negative droops (v1's coneflower). v1's `pitchDeg`. */
export const FLOWER_PITCH_BY_SPECIES: Readonly<Record<FlowerSpecies, number>> = {
  bloom: 30,
  cone: -18,
  bell: 65,
  thistle: 18,
  star: 35,
  lantern: 40,
}
/** Petal length and width multipliers — v1's `lengthScale` / `widthScale`. */
export const FLOWER_PETAL_SHAPE: Readonly<Record<FlowerSpecies, [number, number]>> = {
  bloom: [1.15, 0.9],
  cone: [1.6, 0.7],
  bell: [1.2, 0.7],
  thistle: [0.7, 0.9],
  star: [1.7, 0.5],
  lantern: [1.1, 0.6],
}
/** Head Y-squash — v1's `headSquash`. */
export const FLOWER_HEAD_SQUASH: Readonly<Record<FlowerSpecies, number>> = {
  bloom: 0.85,
  cone: 0.85,
  bell: 0.85,
  thistle: 0.7,
  star: 0.85,
  lantern: 0.6,
}
/** The air gap between the head's surface and a petal's inner anchor, metres — v1's
 *  `petalFloat`. The lantern floats far, for the constellation read. */
export const FLOWER_PETAL_FLOAT: Readonly<Record<FlowerSpecies, number>> = {
  bloom: 0.06,
  cone: 0.06,
  bell: 0.06,
  thistle: 0.06,
  star: 0.06,
  lantern: 0.15,
}
/** Which species wear an ORB-DOME head instead of one squashed head, and how many orbs. */
export const FLOWER_ORB_DOME: Readonly<Record<FlowerSpecies, number>> = {
  bloom: 0,
  cone: 0,
  bell: 0,
  thistle: 9,
  star: 0,
  lantern: 7,
}
/** v1's `ORBDOME_SQUASH` / `ORBDOME_ORB_FRAC`: the dome's Y-squash and each orb's radius as a
 *  fraction of the head radius. */
export const FLOWER_ORB_SQUASH = 0.55
export const FLOWER_ORB_FRAC = 0.32
/** Orb-tipped filaments — the lantern only. v1's `filaments` / `FILAMENT_RISE` /
 *  `FILAMENT_TIP_FRAC`: how many, how far they rise as a multiple of the head radius, and the
 *  tip orb's radius as a fraction of it. */
export const FLOWER_FILAMENTS: Readonly<Record<FlowerSpecies, number>> = {
  bloom: 0,
  cone: 0,
  bell: 0,
  thistle: 0,
  star: 0,
  lantern: 4,
}
export const FLOWER_FILAMENT_RISE: [number, number] = [2.2, 3.4]
export const FLOWER_FILAMENT_TIP_FRAC = 0.28

/**
 * ── THE SPECIMEN SCALE, AND IT IS WHY THE FIRST REBUILD GREW A TREE ─────────
 *
 * v1 lays a flower out in BASE coordinates and instances it through
 * `KIND_SCALE[kind] × specimenScale(id, kind)` — **0.5 for a flower** (`seed`), times a
 * per-specimen 0.9–1.15. So none of the numbers above are world metres, and porting them as
 * metres put a single bloom shoulder to shoulder with the trees behind it.
 *
 * The per-specimen band is NOT ported: this world already draws every dimension of every
 * flower from its own bands, so a second outer variance would be the same variety twice.
 * What is ported is the 0.5, applied once, to every LINEAR dimension a v1 base number gives.
 */
export const FLOWER_SCALE = 0.5

/**
 * Petal LENGTH — ABSOLUTE, in v1 base units, before `lengthScale`, `FLOWER_SCALE` and the
 * per-petal jitter.
 *
 * The second thing the first rebuild got wrong. v1's petal is a leaf plane of half-extent
 * `LEAF_HALF[0] = 0.3` scaled by `petalScale` 0.6–0.85 — and that is **independent of the head
 * radius**. Making it a multiple of the head, as the first pass did, gave the thistle (head
 * 0.26) a petal nearly a metre long while v1's thistle wears the same 0.3 m petal every other
 * species does, on a bigger head.
 *
 * The band below is `0.3 × [0.6, 0.85] × 2` — half-extent to full length — so a daisy petal is
 * 0.36–0.51 in base units and 0.18–0.26 m in the world. Against a head radius of 0.05–0.075 m
 * that is v1's own note: *the corolla IS the flower*.
 */
export const FLOWER_PETAL_LEN: [number, number] = [0.36, 0.51]
/**
 * The petal's CROSS-SECTION, from v1's leaf plane `LEAF_HALF = [0.3, 0.05, 0.2]` — 0.6 long by
 * 0.1 thick by 0.4 wide. Both are ratios to the petal's own LENGTH, so a species' `lengthScale`
 * and `widthScale` compose onto them exactly as they do in v1.
 *
 * The first rebuild had the petal twice as thick and nearly twice as wide as this, which is
 * why a corolla of fourteen of them fused into one slab instead of reading as layered petals.
 */
export const FLOWER_PETAL_THICK = 0.05 / 0.3
export const FLOWER_PETAL_WIDTH = 0.2 / 0.3
/** Per-PETAL jitter — v1's `petalScaleJitter` / `petalDroopJitterDeg` / `petalSpacingJitterDeg`.
 *  This is what makes one bloom ragged instead of a stamped rosette. */
export const FLOWER_PETAL_JITTER = 0.2
export const FLOWER_PITCH_JITTER_DEG = 5
export const FLOWER_SPACING_JITTER_DEG = 8
/** Attach height as a fraction of the head's Y-radius, above its centre — v1's `PETAL_SHOULDER`.
 *  Petals hinge on the head's upper shoulder, not on its equator. */
export const FLOWER_PETAL_SHOULDER = 0.15

/**
 * ── ONE HUE PER BLOOM, AND WHY v1'S PETALS LOOK MUTED ───────────────────────
 *
 * Calvin's verdict on the first colour pass: *"the within-bloom mix is what still reads as
 * origami."* v2 drew a hue seed PER PETAL, and `anchoredMarkColor` picks an anchor from that
 * seed — so one bloom could hold a gold petal, a rose petal and a pale-green one. A flower is
 * one colour; a MEADOW is many.
 *
 * v1 is unambiguous about this in its own code. `petalColor` is computed once per flower and
 * handed to the whole corolla as a single `colorOf('petal')`, and in a patch the variety comes
 * from `patchFlowerColor(base, f.valueJit, f.hueJit)` — **jitter per FLOWER, never per petal.**
 *
 * ── AND THE PETAL IS NOT THE ACCENT ─────────────────────────────────────────
 *
 * The second half, and the reason v1's blooms read dusty where v2's read like poster paint:
 * v1's petal is `mixHex(stemColor, accent, petalMix)` with `petalMix` drawn 0.3–0.7. **A petal
 * is the STEM's colour pulled part-way toward the bloom accent** — never the pure accent. So a
 * v1 corolla always carries some of its own foliage in it, which is exactly what "pale, muted,
 * dusty" is made of.
 *
 * v2 cannot mix two anchored colours without leaving the authored-colour clamp (LAWS §9), so
 * the same end is reached inside the clamp: the bloom keeps its anchor and its saturation seed
 * is pulled DOWN and its lightness seed UP, which is where a dusty tint lives in this palette's
 * own space. The hue is untouched, so nothing here can invent a colour the register does not
 * already contain.
 */
export const FLOWER_PETAL_MIX: [number, number] = [0.3, 0.7]
/** How far a petal's saturation seed is pulled toward the pale end, and its lightness toward
 *  the light end, at full `FLOWER_PETAL_MIX`. */
export const FLOWER_PETAL_MUTE = 0.55
export const FLOWER_PETAL_LIFT = 0.45
/** How much a single petal may differ from its bloom's own value — v1's per-flower `valueJit`
 *  applied one level down, small on purpose. Variety lives BETWEEN blooms. */
export const FLOWER_PETAL_VALUE_JITTER = 0.12

/** The stem's single-arch bow, as a fraction of stem height — v1's `STEM_CURVE_AMP`. */
export const FLOWER_STEM_BOW: [number, number] = [0.05, 0.15]
/** Per-axis lean cap, radians — v1's `leanMaxDeg` 5.6°. */
export const FLOWER_LEAN_MAX = (5.6 * Math.PI) / 180
/** How far a stem's lightness seed is lifted toward the light end. A stem has to be legible
 *  against grass of its own register or the bloom above it looks unsupported — which is what
 *  the last round's sheet showed. Value only; the hue and the clamp are untouched. */
export const FLOWER_STEM_LIFT = 0.55
/** Stem radius, metres — v1's `stemRadius`: a drawn line, not a stalk. */
export const FLOWER_STEM_R: [number, number] = [0.024, 0.032]

/** Marks per flower: the stem's arc, the head (or its dome of orbs), every petal slot, and the
 *  lantern's filaments with their tip orbs. FIXED ARITY is over the SLOTS — the maxima — never
 *  over what a particular species turns out to use. */
export const FLOWER_STEM_MARKS = 6
export const FLOWER_HEAD_MARKS = 9
/**
 * ── A PETAL IS TWO MARKS, BECAUSE ONE DIAMOND CANNOT BE A SPATULA ───────────
 *
 * v1's petal is a leaf PLANE — 0.6 by 0.4 with a saddle wave — narrow where it hinges and
 * broad and rounded at the tip. v2 has one primitive, `OctahedronGeometry(1, 0)`, which is
 * pointed at BOTH ends: a dart. Feathering does not help, because `BLOOM_FEATHER` is already
 * 1.0 and the rim is as soft as this mark language makes rims; the sharpness is the silhouette
 * itself.
 *
 * So a petal is drawn as two overlapping marks along its own axis — a narrow one at the hinge
 * and a broader one out toward the tip. The overlap reads as a blade that WIDENS as it goes
 * and ends round, which is the spatulate shape, and it costs the one thing this world has
 * plenty of: marks. It is the same move the stem already makes (an arc drawn by overlapping
 * marks because there are no tubes here) and the same move the flower's head makes for a
 * thistle (a dome of orbs because there is no shell).
 */
export const FLOWER_PETAL_MARKS = 2
/** Where each of a petal's marks sits along its length, and how wide each is as a fraction of
 *  the petal's own width — narrow at the hinge, broad at the tip. */
export const FLOWER_PETAL_AT: readonly number[] = [0.3, 0.72]
export const FLOWER_PETAL_SPREAD: readonly number[] = [0.62, 1.0]
export const FLOWER_PETAL_SLOTS = 20
export const FLOWER_FILAMENT_SLOTS = 4
export const FLOWER_FILAMENT_MARKS = 3
export const FLOWER_MARKS_MAX =
  FLOWER_STEM_MARKS +
  FLOWER_HEAD_MARKS +
  FLOWER_PETAL_SLOTS * FLOWER_PETAL_MARKS +
  FLOWER_FILAMENT_SLOTS * FLOWER_FILAMENT_MARKS

/** A patch's whole mark budget — the name the stream and the capacity are written in terms of. */
export const BLOOM_MARKS: [number, number] = hasArmature()
  ? [FLOWERS_PER_PATCH[0] * 6, FLOWERS_PER_PATCH[1] * FLOWER_MARKS_MAX]
  : [10, 22]
/** Mark size for the pre-armature bloom patch, which is still a disc of dabs. */
export const BLOOM_MARK_SIZE: [number, number] = hasArmature() ? [0.02, 0.05] : [0.028, 0.066]

/**
 * ── THE CANOPY LANE · THE LANTERN ────────────────────────────────────────────
 *
 * v1 has six flower species — daisy, coneflower, bell, dome, star, lantern (V1-FORM §Flower).
 * v2 has ONE grammar with per-flower draws, and the form lane's argument for that still holds:
 * the petal count and the tilt already span the daisy / coneflower / bell / dome range, and
 * six presets would be a taxonomy where variety was wanted.
 *
 * Two of v1's six are outside that span, and only one of them earns its way back. The STAR
 * needs a filament spray, which is botany. The LANTERN is a light in the near field, which is
 * [LOOK §3](../../LOOK.md), and this world already has somewhere to put it: about one bloom
 * patch in seven glows as a whole patch (`LUMEN_BLOOM_SHARE`), and 12% of a patch's dabs read
 * as glitter while a patch where every dab is lit reads as a light in the garden.
 *
 * So a LUMINOUS PATCH IS A LANTERN PATCH. Its flowers keep the same stem, the same petal
 * count and the same mark budget, and turn their petals DOWN and IN instead of out — a closed
 * hanging head with the lit centre inside it, rather than an open face that happens to be
 * bright. **The glow becomes a shape rather than a brightness**, which is the whole of what
 * the sixth species was for.
 *
 * It costs NO new stream and NO new draw: whether a patch is luminous is already decided, one
 * draw per patch, on `floraLumen`. Fixed arity is untouched (LAWS §12).
 *
 * `FLARE` is how far the petals sit off the axis as a multiple of their reach — under 1, so
 * the head closes rather than opens. `DROP` is how far below the stem's tip they hang.
 */
export const LANTERN_FLARE = 0.62
export const LANTERN_DROP = 0.78
/** The lit centre sits INSIDE the hanging head rather than above it, so what a witness sees is
 *  a glow coming through the petals. A fraction of the head radius, below the tip. */
export const LANTERN_CORE_DROP = 0.34

/**
 * ── THE CANOPY LANE · A TREE IS FULL OR IT ISN'T PLANTED ─────────────────────
 *
 * Calvin's rule, and the whole of this block is arithmetic on it.
 *
 * A crown's read is COVERAGE, and `CROWN_DAB_COVER` (2.6) is the ratio of summed dab area to
 * crown silhouette the shipped tree is built at. But the marks come out of
 * `CROWN_MARKS_PER_TILE` — 34,000 per 26 m tile, SHARED — so what a crown actually renders at
 * is `2.6 × granted / wanted`, and `wanted` at the median crown is 8,411. Divide:
 *
 *     34,000 / 8,411 = 4.04 median crowns per tile, at full coverage.
 *
 * That is the population the shipped budget can pay for, and it is not a taste. Measured
 * before this lane, on the shipped seed at five stations, the world was growing **18 of 18
 * candidates in the median occupied tile** — 260 trees per hectare at the entry pose — for a
 * tile total want of 42,736 at the median and 171,746 at p90 against that 34,000. So every
 * crown in a grove rendered at a share of 0.19: **realised coverage 0.50 against a target of
 * 2.6, and 97.1% of the garden below the 1.45 that the coverage sweep itself named as the
 * line between a stipple and a mass.**
 *
 * The brief's own tiebreak said which way to resolve it — *fewer or more-spread trees before
 * thinner crowns* — and `CROWN_MARKS_PER_TILE`'s note said taking it means moving the
 * POPULATION. This is that move.
 *
 * ── AND SPACING IS A FLOOR, NOT AN AVERAGE ───────────────────────────────────
 *
 * The old placement threw candidates uniformly into the tile with no separation rule at all,
 * so the measured nearest-neighbour distance ran 0.17 m at the minimum and 1.0 m at p10 —
 * against crowns 8 m across. Trees were standing inside each other.
 *
 * A dart-throwing rejection against the tile's own accepted trees does not fix it: at these
 * densities 57% of a tile's area is within a separation of an edge, and a tile cannot see its
 * neighbour's trees without becoming a second reader of its stream (LAWS §4's corollary). So
 * the separation is built into the PLACEMENT instead. One candidate per cell of a lattice
 * that is defined in WORLD space and divides the tile exactly, jittered inside its cell:
 * two candidates in adjacent cells are at least `cell × (1 − jitter)` apart whether or not
 * they belong to the same tile, and nothing has to be looked up to know it.
 *
 * The two draws per candidate are the same two draws — `place()` twice, for x and z. Only
 * what they MEAN changed, so the arity is untouched (LAWS §12).
 */
export const TREE_CELLS = hasStand() ? 4 : 0
/** Candidate slots per tile. One per cell on the lattice; eighteen thrown loose in `scatter`. */
export const TREE_MAX_PER_TILE = hasStand() ? TREE_CELLS * TREE_CELLS : 18
/** The lattice pitch, in metres — `FLORA_TILE / TREE_CELLS`, so the cells tile the world and
 *  not just the tile. At three cells this is 8.67 m. */
export const TREE_CELL = hasStand() ? FLORA_TILE / TREE_CELLS : FLORA_TILE
/**
 * How much of its cell a candidate may wander, as a fraction of the pitch.
 *
 * It buys the guarantee and it spends the regularity, and both ends matter. At 0 every tree
 * stands on a lattice point and the grove is an orchard; at 1 the guarantee is zero and this
 * is the old scatter with extra steps. 0.62 leaves a minimum separation of
 * `8.67 × 0.38 = 3.29 m` — about a crown radius, so two trees may touch and may not stand in
 * each other — while letting a candidate move 5.4 m, which is more than half the pitch and is
 * what keeps a stand from reading as rows.
 */
export const TREE_CELL_JITTER = 0.55

/**
 * ── THE FORM LANE · §1 · THE BRANCH ARMATURE ─────────────────────────────────
 *
 * v1's shipped tree has no branches (V1-FORM §4): `buildCanopy` sweeps ONE tube and puts the
 * crown on a shell around its top. It still reads as a tree, and it earns that on crown
 * clumping and grain alone. So the armature is not this lane catching up to v1 — it is the
 * one axis on which v2 can go PAST it, and the maths is v1's own `spikeSkeleton.ts`, which
 * never shipped.
 *
 * What is ported is the CHARACTER, not the code, for the same reason the trunk bow was
 * (Phase 2.6 §1): v1 swept a tapered tube along a Catmull-Rom centreline, which is right for
 * one mesh per tree and wrong for 450 trunks sharing an instanced draw. Here a branch is one
 * more instance of the same bowed cylinder the trunk already is — so the armature costs
 * instances and no new primitive, no new draw call, and no new material.
 *
 * ── WHO GETS BRANCHES ────────────────────────────────────────────────────────
 * Graded, and the grading is the point. A grove where every tree forks is as uniform as a
 * grove where none does; the brief asks for small trees to stay single-stem and medium ones
 * to take one or two, so the fork count is a THRESHOLD ON HEIGHT rather than a free draw. A
 * seeded jitter on the threshold keeps two trees of the same height from always agreeing.
 */
export const BRANCH_MAX_PER_TREE = hasFormII() ? 3 : 2
/** Below this height a tree is a sapling and stays a single stem. Above `BRANCH_TWO_H` it
 *  may take a second fork. Both sit inside `TREE_HEIGHT`'s [5.5, 13.0]. */
export const BRANCH_ONE_H = hasFormII() ? 4.6 : 7.0
export const BRANCH_TWO_H = hasFormII() ? 6.4 : 9.4
/** FORM II · above this a tree takes its THIRD limb. v1's grand tree splits three ways at
 *  every node (V1-FORM §4.3) and it is what makes a broad crown legible as one object rather
 *  than as a hedge on a pole; two limbs plus a leader can only ever make a Y. */
export const BRANCH_THREE_H = 8.6
/** ± jitter on both thresholds, as a fraction, so the grading is a tendency and not a rule. */
export const BRANCH_H_JITTER = 0.14
/** Where a branch leaves the trunk, as a fraction of trunk height. Never below the halfway
 *  point: a fork at the ankle is a second trunk, not a limb. */
export const BRANCH_ATTACH: [number, number] = [0.62, 0.86]
/** Cone half-angle from the parent axis, degrees. v1's spike dials use 33 ± 12; this is the
 *  same band, opened a little at the top because these limbs carry a crown lobe and want to
 *  put it clear of the leader's. */
export const BRANCH_LEAN_DEG: [number, number] = [26, 54]
/**
 * How far out a branch REACHES, as a fraction of the crown's own radius — and it is stated
 * that way rather than as a length because the branch's job is to carry a lobe to a place in
 * the crown. Length is then solved from the reach and the lean, so a shallow limb is a long
 * one and a steep limb is short, which is what stops the armature from looking like a
 * diagram of itself.
 */
export const BRANCH_REACH_FRAC: [number, number] = hasFormII() ? [0.5, 0.88] : [0.45, 0.85]
/** Radius at the branch base, as a fraction of the trunk's — v1's `taper` 0.55, opened
 *  slightly because a limb that carries a lobe should not read as a twig. */
export const BRANCH_TAPER = 0.62
/** Belly-bow amplitude on a branch, as a fraction of its own length. Larger than the trunk's
 *  band ([0.03, 0.085]): a limb bends more than a bole does, and it is the bend that stops
 *  the armature reading as scaffolding. */
export const BRANCH_BOW_FRAC: [number, number] = [0.07, 0.17]
/**
 * Trunk slots per flora tile — the LEADER plus its branches, so an armature costs instances
 * in a cloud that already exists rather than a second cloud, a second material or a second
 * draw call. `crowns[]` and the canopy dust stay indexed by TREE slot (`TREE_MAX_PER_TILE`),
 * never by trunk slot: a limb is not a tree and must not be able to answer "is there a canopy
 * over me".
 */
export const TREE_LIMB_SLOTS = PAINTED_GARDEN ? PAINTED_LIMB_SLOTS : hasArmature() ? 1 + BRANCH_MAX_PER_TREE : 1
export const TRUNKS_PER_TILE = TREE_MAX_PER_TILE * TREE_LIMB_SLOTS

/**
 * ── THE FORM LANE · §2 · THE CROWN IS LOBES, AND THEY SIT ON THE BRANCHES ────
 *
 * The lollipop's real cause is not the missing branches — it is that the crown is ONE
 * ellipsoid. v1's is 8–14 blobs at ±45% radius jitter on a spread shell, which is why its
 * silhouette is ragged and countable and v2's is a smooth parasol (V1-FORM §2).
 *
 * v2's version puts the lobes where the tree's own architecture already says foliage is: one
 * at every branch TIP, one on the leader. That is strictly better than a shell, because a
 * shell is a decoration applied to a trunk and this is a consequence of the tree — the
 * silhouette and the armature cannot disagree, and a limb can never end in open air (v1's
 * TERMINATION LAW, arrived at from the other side).
 *
 * A single-stem tree still gets more than one lobe: `CROWN_LOBES_MIN` satellites ring the
 * leader so a sapling is a small cluster rather than a small ball.
 */
export const CROWN_LOBES_MIN = 5
/**
 * ── FORM II · FOLIAGE ON THE LIMB, NOT ONLY AT ITS END ───────────────────────
 *
 * Lobes per branch carried at MID-LIMB, in addition to the one on its tip.
 *
 * This is the v1 grand-tree recipe's first clause, and it is what the form lane's tip-only crown
 * was missing (V1-FORM §4.3). v1 does not put foliage at twig ends and stop: it scatters marks at
 * **every path point above 0.62 of the skeleton's height**, so the limbs are CLOTHED and the
 * crown's mass sits along them rather than in a ring of balls at their extremities.
 *
 * It is also the fix for the one target the form lane missed and could not move by tuning. Crown
 * ASPECT stayed at 0.58–0.61 against v1's 0.74 through three different envelope bands, because
 * the realised crown's vertical extent was set by where the branch TIPS reached — and a tip's
 * height is `reach / tan(lean)`, which is a function of the crown's WIDTH. Widening and
 * deepening the nominal envelope moved both extents together and the ratio not at all. A lobe
 * halfway down a limb is the only thing in this grammar that adds depth without adding width.
 */
export const CROWN_LIMB_LOBES = hasFormII() ? 1 : 0
/**
 * ── FORM II · THE CROWN ZONE FLOOR — v1's `GRANDTREE_CROWN_ZONE_FRAC` ────────
 *
 * No lobe's underside may fall below this fraction of the tree's own height.
 *
 * v1 has exactly this constant at 0.62, and the form lane had no equivalent because it did not
 * need one: a narrow crown on a straight axis cannot reach the ground. Broadening the envelope,
 * pushing the lobes out on a spread dial and hanging a second lobe halfway down every limb all
 * push foliage DOWNWARD, and the walking frame showed the result immediately — a five-metre
 * tree with satellite lobes at knee height, and the witness standing inside a crown at 2 m,
 * where a 0.1 m dab subtends two hundred pixels and reads as a flat green plate.
 *
 * That is the Phase 2.5 "geometric solid" failure returning by a completely different route:
 * not a dab that is too big, but a dab that is too CLOSE. The fix is v1's — the crown is a thing
 * that happens in the top of a tree — and it is a clamp rather than a re-tuning of the four
 * dials that each contribute a little of the droop, because those four dials are doing their
 * jobs and this is one property of the result.
 */
export const CROWN_FLOOR_FRAC = 0.56
/** Where a mid-limb lobe sits along its branch, as a fraction of the branch's length. */
export const CROWN_LIMB_LOBE_AT = 0.52
/** Its radius, as a fraction of what a tip lobe on the same tree gets. Smaller: the limb
 *  thickens toward the crown, and a mid-limb clump the size of the tip clump reads as two
 *  trees end to end. */
export const CROWN_LIMB_LOBE_R = 0.66
/**
 * ── THE TREE TABLE'S LAYOUT ──────────────────────────────────────────────────
 *
 * Lobe SLOTS a tree draws for, existing or not — the satellites, one per branch tip, and
 * `CROWN_LIMB_LOBES` more per branch carried at mid-limb (form II) — and the width of the
 * `Flora.treeTable` row that has to hold them.
 *
 * **They live together, in one expression, because they are one fact.** They were two, in two
 * files, and they disagreed: `TREE_ROW` read `12 + 1 + 4 · (CROWN_LOBES_MIN +
 * BRANCH_MAX_PER_TREE)`, which equalled the lobe count exactly until form II multiplied the
 * branch term by `(1 + CROWN_LIMB_LOBES)` here and not there. The row then held eight lobes
 * while a three-branch tree grew eleven, and the three that did not fit were written over the
 * next tree's leading fields and read back out of them as ellipsoids with a radius of the
 * neighbour's HEIGHT — which took most of the crown's dabs and dropped them a world away.
 * 24.0% of the garden, and the tallest 30% of it. See `flora.ts`'s note on `TREE_ROW` and
 * `tests/canopy.test.ts`, which is the gate that would have caught it.
 *
 * It is here rather than in `flora.ts` for the reason that matters more than tidiness: this
 * file is importable by `node --test` and `flora.ts` is not (it reaches `three`). A constant
 * whose failure mode is silent has to live where a test can read it.
 */
export const LOBE_SLOTS_PER_TREE = PAINTED_GARDEN ? PAINTED_LOBE_SLOTS : CROWN_LOBES_MIN + BRANCH_MAX_PER_TREE * (1 + CROWN_LIMB_LOBES)
/** Scalar columns before the lobe block — see the `T_*` indices in `flora.ts`, which are the
 *  names for them and are asserted against this in `tests/canopy.test.ts`. */
export const TREE_TABLE_HEAD = 13
/** One row of `Flora.treeTable`: scalars, then the renderer's fixed lobe record width. */
export const TREE_LOBE_STRIDE = PAINTED_GARDEN ? 10 : 4
export const TREE_ROW = TREE_TABLE_HEAD + TREE_LOBE_STRIDE * LOBE_SLOTS_PER_TREE

/** Satellite lobe centres sit this fraction of the crown radius off the leader's axis. */
export const CROWN_SATELLITE_SPREAD: [number, number] = hasFormII() ? [0.5, 1.05] : [0.35, 0.9]
/** Lobe radius as a fraction of the whole crown's, before the ±jitter. Below 1 by
 *  construction: several lobes overlapping into one cloud, never one lobe tiling a shell. */
export const CROWN_LOBE_R_FRAC = hasFormII() ? 0.58 : 0.46
/** Per-lobe radius jitter, ±fraction. v1's `blobRadiusJitter` is 0.45 and the reason it is
 *  that large is the reason it is that large here: big mother-clumps with small satellites
 *  read as foliage, and eleven equal balls read as a raspberry. */
export const CROWN_LOBE_JITTER = 0.42
/** A lobe's height as a fraction of its radius — flatter than a sphere, because foliage
 *  hangs. Applied per lobe, so the CROWN's aspect comes from where the lobes stand rather
 *  than from squashing one ellipsoid. */
export const CROWN_LOBE_SQUASH: [number, number] = [0.62, 0.88]

/**
 * ── PHASE 2.6 §3 · SIZE HIERARCHY ────────────────────────────────────────────
 *
 * The walk: sizes are too uniform. They were, and the cause was not the range — it was
 * that height, crown radius and crown height were THREE INDEPENDENT UNIFORM DRAWS. A flat
 * distribution has no tail, so nothing towered; and independence meant a short tree could
 * carry a wide crown and a tall one a narrow one, which reads as noise rather than as
 * scale. A grove of that is a grove of one tree drawn many times with jitter.
 *
 * `graded` fixes both without touching a single draw ORDER (LAWS §3 is about where a value
 * comes from; this changes only what the mapping does with it):
 *
 *   · HEIGHT is skewed — `lo + (hi−lo)·u^SKEW` over a wider range. Most trees stay modest,
 *     a few genuinely tower, and the median actually FALLS. That is what makes a grove
 *     have an understory and an emergent instead of a ceiling.
 *   · CROWN and TRUNK are then scaled BY that height, with allometric exponents rather
 *     than linearly: a tall tree is proportionally slimmer in the crown (`0.6`) and
 *     proportionally thicker in the trunk (`1.15`), which is the shape real trees take and
 *     the shape refs 03 and 04 draw.
 */
/**
 * ── FORM II · SHORTER BY DEFAULT, AND FAR WIDER IN VARIANCE ──────────────────
 *
 * The walk on the form lane: *trees read as long thin stems with small caps.* The measurement
 * agreed — the median tree stood 8.55 m and carried a 5.6 m crown, which is **0.65 crown-widths
 * per tree-height**, against **1.14 for v1's canopy and 1.13 for v1's grand tree** (V1-FORM §4.3).
 * Both v1 trees are as wide as they are tall. v2's was two thirds of that, and the pole showed.
 *
 * Two moves, and they are one move: bring the median DOWN and open the range UP. A garden of
 * one height is a garden with no scale in it whichever height you pick, and the form lane's
 * 2.4× spread was not enough tail to read as a hierarchy once the crowns broadened.
 *
 *   form lane   [5.5, 13.0]  skew 1.7  → median 7.81, spread 2.4×
 *   FORM II     [3.6, 15.5]  skew 1.9  → median 6.79, spread 4.3×
 *
 * The short end is the important one and it is the one that is easy to leave alone: 3.6 m is a
 * tree you look level at, and a grove needs those or the tall ones have nothing to be tall
 * against. The long end is the emergent, and there are now genuinely few of them — at skew 1.9
 * one tree in eight passes 10 m and one in forty passes 13.
 */
export const TREE_HEIGHT: [number, number] = hasFormII()
  ? [3.6, 13.5]
  : LOOKDEV.trees === 'graded'
    ? [5.5, 13.0]
    : [6.5, 11.5]
/** > 1 skews toward the short end, so the tall trees are the FEW. 1.7 puts the median at
 *  ~7.8 m in a range that reaches 13 — a 2.4× spread with a tail, against Phase 2.5's
 *  1.8× with none. Exactly 1 in `uniform`, which is what makes that mode Phase 2.5. */
export const TREE_HEIGHT_SKEW = hasFormII() ? 1.9 : LOOKDEV.trees === 'graded' ? 1.7 : 1
/**
 * The height every other dimension is scaled relative to — and it is the MEDIAN of the
 * shipped distribution, not the midpoint of its range. `5.5 + 7.5·0.5^1.7 = 7.81`.
 *
 * The distinction is worth a paragraph because the first value here was the range midpoint
 * (9.0, Phase 2.5's), and with a skewed distribution the median sits well below the
 * midpoint — so "scale 1" described a tree that barely existed and every ordinary tree
 * carried a crown scaled DOWN from it. Anchoring on the median makes a typical tree
 * dimensionally the tree that used to ship, and makes the hierarchy a spread ABOUT the old
 * garden rather than a shrink below it.
 *
 * It is a correctness fix, not a grade fix, and the measurement says so: moving it changed
 * `grove-walk`'s p50 by less than one byte. What DOES move that number is the crown
 * refinement, and BASELINE-V2 attributes it there rather than here.
 */
/** FORM II: `3.6 + 11.9·0.5^1.9 = 6.79`. Re-derived rather than carried, for the reason the
 *  paragraph above this constant already gives — anchoring the allometry anywhere but the
 *  MEDIAN of the live distribution makes "scale 1" a tree that barely exists. */
export const TREE_HEIGHT_REF = hasFormII() ? 6.25 : 7.8
/** Allometric exponents on `height / TREE_HEIGHT_REF`. Zero in `uniform`. */
export const TREE_SCALE_CROWN_R = LOOKDEV.trees === 'graded' ? 0.6 : 0
export const TREE_SCALE_CROWN_H = LOOKDEV.trees === 'graded' ? 0.5 : 0
export const TREE_SCALE_TRUNK_R = LOOKDEV.trees === 'graded' ? 1.15 : 0
/**
 * THE DAB SCALES WITH THE TREE, and this is the load-bearing half of the hierarchy.
 *
 * A bigger tree is a tree you see from further away. If its dabs stayed the size of a
 * small tree's, a 13 m crown would need four times the marks to hold the same coverage and
 * would still read as a DIFFERENT, finer material than the tree beside it. Scaling the dab
 * with the tree keeps the stipple's ANGULAR frequency constant — the thing the eye
 * actually reads.
 *
 * THE EXPONENT IS BELOW THE INVARIANT, AND THAT IS THE MEASURED PART. `0.55` is the value
 * at which crown area and dab area scale together exactly, so the mark count per tree comes
 * out constant — free hierarchy at a fixed budget, and it was the first thing tried. It is
 * also wrong, for a reason that only shows up in a frame: "bigger trees are further away"
 * is true of a POPULATION and false of the tree you are standing next to, and in
 * `grove-walk` the tallest tree in the frame is also the nearest. At 0.55 its dabs came out
 * LARGER than Phase 2.5's, in the middle of a pass whose whole complaint was dab size.
 * 0.4 keeps the hierarchy legible and costs a mark count that now grows as `scale^0.3` —
 * which the clamp on the derived count absorbs.
 */
/** FORM II · **ZERO.** The grain pin (see `CROWN_CORE_SIZE`) is v1's law and this exponent is
 *  the second place the form lane broke it: at 0.4 a 15 m crown's dabs came out 1.4× a 5 m
 *  crown's, so the hierarchy was legible partly as a MATERIAL difference rather than only as a
 *  size one. A big tree is now a tree with more marks in it, which is what it should be. */
export const TREE_SCALE_DAB = hasFormII() ? 0 : LOOKDEV.trees === 'graded' ? 0.4 : 0
export const TREE_TRUNK_R: [number, number] = [0.09, 0.19]
/** Crown dimensions BEFORE the height scaling. Narrower ranges than Phase 2.5's, because
 *  the hierarchy now comes from the height distribution rather than from these — leaving
 *  them wide would just re-add the uncorrelated noise the grade is replacing. */
/**
 * FORM LANE: NARROWER AND TALLER, and both halves of that are the same correction.
 *
 * The measured crown was 5.0 m wide and 2.6 m tall — semi-axis aspect 0.52, against v1's
 * measured 0.74 (V1-FORM §2). At that aspect an ellipsoid full of dabs is a parasol, and no
 * amount of stipple fixes a parasol. But simply squashing it the other way would give a
 * balloon on a stick, which is the other failure.
 *
 * So the nominal envelope narrows and rises, and the ASPECT ITSELF is then produced by where
 * the lobes stand rather than by these two numbers: a leader lobe high on the axis and branch
 * lobes carried out and down by the armature give a realised crown around 0.55 that is
 * RAGGED at that aspect instead of smooth. `crowns[]` reports the realised envelope, not this
 * one, so the canopy queries and the shot list see the tree that is actually drawn.
 */
/**
 * ── FORM II · BROADER AND DEEPER, AGAINST A MEASURED TARGET ──────────────────
 *
 * The form lane narrowed and raised these to fight the parasol, and it worked on the ASPECT
 * (0.52 → 0.61) while leaving the composition where it was: the realised median crown came out
 * 5.6 m wide on an 8.55 m tree. v1's two trees both stand at crown-width ≈ 1.13× tree-height
 * (V1-FORM §4.3). That ratio is the target, and it is a ratio rather than a size so it survives
 * the height distribution moving underneath it.
 *
 * At FORM II's median height of 6.79 m the target crown is therefore ~7.3 m across — a realised
 * semi-width of 3.65. The realised envelope runs about 1.3× the nominal (the lobes stand OUT
 * from the axis; `crowns[]` reports what they occupy, not this), so the nominal band is set to
 * land there and the measurement in BASELINE-V2 is what says whether it did.
 *
 * DEEPER as well as broader, and that is the half the form lane left open: its crown aspect
 * came out 0.61 against a 0.70 target and v1's 0.74. A crown that is broad and shallow is a
 * parasol at a different size. The nominal H band rises with the R band so the aspect is
 * carried by the ENVELOPE, and the lobes then rag it up.
 */
export const TREE_CROWN_R: [number, number] = hasFormII()
  ? [1.9, 2.9]
  : hasArmature()
    ? [1.75, 2.6]
    : LOOKDEV.trees === 'graded'
      ? [2.0, 3.0]
      : [1.9, 3.3]
export const TREE_CROWN_H: [number, number] = hasFormII()
  ? [2.55, 3.65]
  : hasArmature()
    ? [1.5, 2.1]
    : LOOKDEV.trees === 'graded'
      ? [1.05, 1.55]
      : [0.95, 1.7]

/**
 * ── FORM II · SPREAD, AS A FIRST-CLASS DIAL ──────────────────────────────────
 *
 * How far the crown's mass stands OUT from the trunk's axis, as a multiplier on everything
 * horizontal in the armature: the satellite ring and the branch reach both ride it.
 *
 * It was implicit before — two independent bands (`CROWN_SATELLITE_SPREAD`, `BRANCH_REACH_FRAC`)
 * that happened to add up to a spread — and implicit is why the form lane could rework the crown
 * twice without ever moving it. A tree's SPREAD is one property of one tree; it should be one
 * number, and the two bands should be its distribution rather than its definition.
 *
 * Above 1 by construction: form II widens the nominal envelope AND pushes the lobes further out
 * inside it, because a wide crown made of lobes clustered on the axis is a wide crown with a
 * bald ring around its edge.
 */
export const CROWN_SPREAD = hasFormII() ? 1.1 : 1

/**
 * ── FORM II · LEAN, AS A FIRST-CLASS DIAL ────────────────────────────────────
 *
 * Maximum whole-tree lean, as a horizontal offset per unit of trunk height — so 0.16 is a tree
 * whose top stands 16% of its height off the plumb line, and the draw is uniform below it.
 *
 * It was `place() * 0.09`, typed inline in `flora.ts` beside the draw that fed it. That is how a
 * dial stops being a dial: nobody who was not editing that loop could see it existed, and the
 * form lane's report does not mention lean once. Named here, it can be reasoned about beside the
 * bow it composes with — the bow is a bend that returns to plumb, and this is the one that does
 * not.
 *
 * Nearly doubled, and gained by height for the reason the bow is: a sapling stands up, and the
 * thing that reads as age in v1's grand tree is a bole that leaves the vertical and stays gone.
 */
export const TREE_LEAN = hasFormII() ? 0.16 : 0.09
/** Multiplier on the lean at the short and tall ends of the height distribution. */
export const TREE_LEAN_HEIGHT_GAIN: [number, number] = hasFormII() ? [0.55, 1.5] : [1, 1]

/**
 * Crown mark radius at the crown's CORE and at its RIM.
 *
 * A stipple made of discrete solids cannot be both a mass and fine-grained at 4 m: fill
 * a 59 m3 crown to 40% with 0.1 m marks and you need 5,600 of them per tree. The
 * references resolve this the way painters do — the interior is a mass and only the
 * SILHOUETTE is made of marks — so mark size falls with radial position. Big dabs in the
 * core overlap into a body you cannot see into; small ones at the rim are the stipple you
 * actually read. Uniform-in-volume placement already puts ~70% of marks in the outer
 * third, so most of what is drawn is rim.
 *
 * PHASE 2.5 REBALANCED THE PAIR: 1.6× the dabs at 0.58× the core radius, on the finding
 * that at 90–160 dabs a 1 m flat-shaded plate seen against sky at 6 m is the single most
 * "geometric solid" thing in the frame.
 *
 * PHASE 2.6 SHRANK IT AGAIN, and asymmetrically. The walk confirmed the canopy SHAPE and
 * rejected the dab SIZE: depth needs finer stipple. Within the radial-falloff law that
 * means the rim shrinks most (0.09 → 0.06, ×0.67) and the core least (0.30 → 0.24, ×0.80)
 * — the rim is where fineness is read and the core is where the mass lives, and mass must
 * survive. Mean dab area falls to 56%, so holding the same crown coverage costs 1.78× the
 * marks. That is the Phase 2 finding restated: FINENESS COSTS COUNT. BASELINE-V2 prices it.
 */
/**
 * ── FORM II · THE GRAIN PIN ──────────────────────────────────────────────────
 *
 * **The far crown's dab is now the near crown's dab.** One mark size for foliage, everywhere in
 * the world, at every distance, on every size of tree.
 *
 * This is the whole of form II's first item, and it is v1's law rather than an invention. v1's
 * grand tree is twice the height of its canopy and carries 1.5× the marks over three times the
 * area, and every one of those marks is drawn from the SAME two constants a neighbouring
 * canopy's crown mark is drawn from — `CANOPY_UNIT_BASE × BUSH.unitScale`. v1's own comment
 * states it outright: *density grows, mark size never does* (V1-FORM §4.3, measured: 0.0276
 * against the canopy's 0.0302).
 *
 * The form lane did the opposite twice over. The far tier carried a 0.1167 m mean dab and the
 * near tier 0.0507 — **2.3×** — so one tree was made of 25 touches at range and 57 touches up
 * close, and the walk found the switch. And `TREE_SCALE_DAB` scaled the dab with the tree on top
 * of that, so a 13 m crown was coarser again than the 6 m one beside it.
 *
 * Both are gone. What is left varying with distance is COUNT, and a crown that gains density as
 * you walk into it is not a thing the eye can catch — a crown that changes GRAIN is the most
 * legible LOD tell there is.
 *
 * **What it costs, stated plainly:** a far crown at the fine grain needs 4.6× the marks to hold
 * the same coverage, and that bill is the reason this could not be paid before `MarkCloud.commit`
 * stopped re-uploading the world every frame. See `marks.ts`.
 */
export const CROWN_CORE_SIZE = 0.104
export const CROWN_RIM_SIZE = 0.024

export const TREE_CROWN_CORE_SIZE = hasFormII()
  ? CROWN_CORE_SIZE
  : LOOKDEV.crown === 'phase2'
    ? 0.52
    : LOOKDEV.crown === 'phase25'
      ? 0.3
      : 0.24
export const TREE_CROWN_RIM_SIZE = hasFormII()
  ? CROWN_RIM_SIZE
  : LOOKDEV.crown === 'phase2'
    ? 0.115
    : LOOKDEV.crown === 'phase25'
      ? 0.09
      : 0.055

/**
 * ── THE FORM LANE · §3 · THE NEAR CROWN, AND WHY IT IS A SECOND FIELD ────────
 *
 * The measurement the whole budget rests on (V1-FORM §5): `MarkCloud.commit` re-uploads every
 * instance every tick — deliberately, because committing only on change is what the
 * determinism gate caught losing uploads — so the world's frame cost is roughly linear in its
 * TOTAL MARK COUNT at about 12.8 µs per thousand. 388,000 marks costs 2.6 ms of an 8.33 ms
 * frame; a spike at 1,036,000 costs 10.9 ms and misses.
 *
 * v1's near-field grain is 69 marks across a crown, which at v2's crown wants ~2,800 dabs per
 * tree. Giving that to all 450 tree slots in the 130 m field is 1.3 M marks and is simply not
 * affordable. But it is also not WANTED: a tree 40 m away is 200 px tall, and 2,800 dabs
 * there is ten marks per pixel. The current build spends its 261,000 flora marks uniformly,
 * which is why the tree you are standing next to gets 477 of them.
 *
 * So the crown is drawn TWICE, by two fields with two grains, and each fades where the other
 * takes over:
 *
 *   · the FAR crown keeps today's dab (0.24 / 0.055) and roughly today's count. Its marks
 *     shrink to nothing INSIDE `NEAR_CROWN_R`.
 *   · the NEAR crown is a 3×3 grid of half-size flora tiles reaching ±19.5 m, at v1's grain.
 *     Its marks shrink to nothing OUTSIDE the same radius.
 *
 * ── WHY THE CROSS-FADE HOLDS COVERAGE ────────────────────────────────────────
 * Both fades are on the mark's SCALE, and coverage goes as scale². So a linear cross-fade
 * would dip to half coverage in the middle of the band and the crown would visibly thin as
 * you walked into it. The two fades are therefore `√t` and `√(1−t)`, and
 * `C·(1−t) + C·t = C` — the crown holds its mass across the whole handover, exactly.
 *
 * ── THE BOUNDARY IS NOT ARBITRARY ────────────────────────────────────────────
 * At 19.5 m a FAR dab of 0.111 m mean radius subtends 14.3 px at DPR 2 — which is v1's
 * measured near-field mark size (14.5 px). The handover happens exactly where the coarse
 * field's grain has become the reference's grain, so what is being cross-faded is two
 * renderings that already agree about how fine the tree looks.
 */
export const NEAR_CROWN_CORE_SIZE = CROWN_CORE_SIZE
export const NEAR_CROWN_RIM_SIZE = CROWN_RIM_SIZE
/** Where the handover happens, and how wide the band is as a fraction of it. */
/** The form lane's handover radius. Unreachable in form II — `hasNearField()` is false, no
 *  cloud carries a `handover`, and nothing reads this — and kept because `crown=form` does. */
export const NEAR_CROWN_R = 19.5
/**
 * FORM II · **0.55, nearly double.** With the grain pinned the handover no longer has anything
 * abrupt to hide, so the band stops being a place where two renderings are swapped and becomes
 * the distance over which one crown thickens: full far coverage at 19.5 m, full near coverage
 * at 8.8 m, and a monotone ramp between. A wide band was unaffordable when it meant a wide zone
 * of visibly mixed grain; it is the obvious answer when it does not.
 */
export const NEAR_CROWN_BAND = hasFormII() ? 0.55 : 0.3
/** The near grid: half a flora tile, three across. `NEAR_TILE × NEAR_TILES / 2` must exceed
 *  `NEAR_CROWN_R` or the field would end inside its own fade band — which is a rim. */
export const NEAR_TILE = FLORA_TILE / 2
export const NEAR_TILES = 3
/** Tree slots per near tile. A near tile is one quadrant of a flora tile, so it holds about
 *  `TREE_MAX_PER_TILE / 4` candidates; six is that with room, and the overflow clamp is the
 *  legible failure LAWS §12 asks for rather than a silent truncation. */
export const NEAR_TREES_PER_TILE = 6

/**
 * THE COUNT IS DERIVED, NOT DRAWN (`crown=phase26`).
 *
 * Phase 2 and Phase 2.5 both drew the crown's mark count from a flat range, independently
 * of how big the crown was. That is exactly the same mistake the size hierarchy above is
 * fixing one level up: it makes coverage — the only thing a stipple's read depends on —
 * a random variable. At the Phase 2.5 ranges the same 205-dab average had to cover crowns
 * varying 5× in silhouette area, so some crowns were solids and some were mist.
 *
 * So the count is now solved for: `n = COVER · (crownR · crownH) / meanDabR²`, i.e. the
 * number of dabs whose projected areas sum to `COVER` times the crown's own silhouette.
 * 1.5 is not a target picked in the abstract — it is what Phase 2.5's shipped crown
 * MEASURED at, and the walk confirmed that crown. The refinement is fineness at constant
 * mass, so the constant is the mass.
 *
 * `crownNU`, which used to be the count draw, becomes its jitter — same stream, same
 * arity, and no crown in the world is quite the density of its neighbour.
 */
/**
 * FORM LANE: 2.0 → 1.60, and it is a MEASUREMENT of v1 rather than a saving.
 *
 * v1's crowns carry `n·r²/(R·H)` = 1.60 (V1-FORM §2) and v2's carry 2.00 — so v2's crown was
 * never too THIN, it was too COARSE, and holding 2.0 while tripling the fineness would cost
 * 9× the marks to buy a denser mass rather than a finer one. The brief's instruction is to
 * hold the READ and not the ratio; the read is v1's, so the ratio becomes v1's too.
 */
/**
 * ── FORM II CLOSE-OUT · 1.45 → 2.60, AND WHY IT IS NOT v1'S 1.60 ─────────────
 *
 * The walk's word was **solid mass, not sparse stipple**, and the form lane's answer to
 * "how dense is a crown" was v1's measured ratio, carried across unchanged. Carried across it
 * is wrong, and the reason is in the two crowns' shapes rather than in either number.
 *
 * COVER is `n·r²/(R·H)` over the crown's BOUNDING ellipse. v1's canopy fills that ellipse —
 * 8–14 blobs on a shell 0.75 of the crown radius, one object. v2's crown after form II is
 * 5–11 lobes distributed over BRANCH ENDPOINTS across an envelope 1.76× wider, with real sky
 * between the lobes by design. The same ratio over the bigger, gappier envelope is a thinner
 * read, and the frame said so: at 1.45 the mid-distance crowns were countable specks with the
 * dusk showing through, which is the "confetti rather than foliage" sentence V1-FORM wrote
 * about the tree this lane replaced.
 *
 * Swept live at `grove-walk` — 1.45 · 2.00 · 2.60 · 3.40 — the gain from 1.45 to 2.60 is the
 * difference between a stipple and a mass, and the gain from 2.60 to 3.40 is nearly invisible
 * for another 30% of the marks. So 2.60, and the brief's own tiebreak is why it is not higher:
 * *fewer or more-spread trees before thinner crowns* means density is the thing that gets
 * bought first, and it also means there is no reason to buy past the point it stops showing.
 *
 * `?cover=` is the knob this was turned with and it stays turnable — LAWS §11's corollary
 * applied to a number rather than a direction.
 */
export const CROWN_COVER_SHIPPED = 2.6
export const CROWN_DAB_COVER =
  LOOKDEV.cover ?? (hasArmature() ? (hasFormII() ? CROWN_COVER_SHIPPED : 1.6) : 2.0)
/**
 * ── THE CANOPY LANE · WHAT "FULL" MEANS, AS A NUMBER ─────────────────────────
 *
 * *A TREE IS FULL OR IT ISN'T PLANTED.* This is the left-hand side of that.
 *
 * A crown does not render at `CROWN_DAB_COVER`; it renders at `CROWN_DAB_COVER × granted /
 * wanted`, because the marks come out of a budget its tile shares. So "full" has to be stated
 * in REALISED coverage or it is not stated at all — and this is the value below which a crown
 * stops being a mass and becomes a scatter of dabs near a trunk.
 *
 * **It is not a taste, and it is not new evidence.** It is the bottom of the sweep this file
 * already ran to pick `CROWN_COVER_SHIPPED`, read in the other direction: *"swept live at
 * grove-walk — 1.45 · 2.00 · 2.60 · 3.40 — the gain from 1.45 to 2.60 is the difference between
 * a stipple and a mass"*. 1.45 was looked at, once, by a person, and named as the thing that is
 * not a mass. That makes it the only number in this file that has already been judged as a
 * floor rather than argued into one, which is what LAWS §7 asks of a threshold.
 *
 * `plantWhatFits` in `flora.ts` is where it binds, and `tools/canopy.mjs` is what measures
 * against it. Before this lane, 97.1% of the garden was below it.
 */
export const CROWN_COVER_FLOOR = 1.45
/**
 * ── FORM II · AND THEN THERE WAS ONE FIELD ───────────────────────────────────
 *
 * There is no far-tier coverage constant, because there is no far tier.
 *
 * The form lane drew every crown TWICE — a coarse field out to 65 m and a fine 3×3 grid out to
 * 19.5 m — and cross-faded between them. That existed for exactly one reason: v1's near grain was
 * unaffordable across 450 tree slots, so fineness had to be bought back in a small radius. The
 * walk found the switch anyway, which is what form II was opened on.
 *
 * Pinning the grain (`CROWN_CORE_SIZE`) removed the reason. Once both fields draw the same dab,
 * the only thing left for a handover to cross-fade is COVERAGE — and a crown whose coverage
 * changes at a distance is a crown with a findable band in it, just a subtler one than the grain
 * step it replaced. So the second field is gone: **one cloud, one grain, one coverage, at every
 * distance.** There is nothing to catch because there is nothing to hand over.
 *
 * What paid for it is `MarkCloud.commit` (see `marks.ts`): the near grid's capacity used to be
 * 288,000 slots of per-frame upload, and the coarse field's crowns are now 16× the marks they
 * were. Neither would have fit under the old wall. `crown=form` still boots the two-field build,
 * because the seam has to stay lookable-at.
 */
export const CROWN_DAB_JITTER = 0.12
/**
 * The clamp on the derived count.
 *
 * ── FORM II CLOSE-OUT · 9,000 → 26,000, AND IT WAS THE CEILING DOING THE THINNING ──
 *
 * This was a look/robustness clamp that had quietly become the thing deciding how dense a
 * crown is. At the median crown `crownMarkCount` asks for 10,400 dabs and at the largest it
 * asks for 34,100; the cap was 9,000. So EVERY crown above the median got exactly 9,000 —
 * a 13 m emergent and a 7 m tree carried identical mark counts over envelopes 3× apart in
 * area, which inverts the size hierarchy Phase 2.6 built: **the biggest trees were the
 * sparsest objects in the world.**
 *
 * It also made the coverage dial stop working, which is how it was found. Sweeping
 * `?cover=` 2.0 · 2.6 · 3.4 produced two nearly identical frames at the top, because both
 * were clamped to the same 9,000 — a knob that has stopped moving the picture looks exactly
 * like a knob that has run out of effect (LAWS §11's amendment, from the inside).
 *
 * Raising it costs NOTHING in capacity: the crown's dabs come from a per-tree stream and the
 * fill loop draws exactly `n` times, so this bounds a look and not an allocation. The
 * allocation is `CROWN_MARKS_PER_TILE`, which is a different constant and a real wall — see
 * the note there. Live crown marks in the field went 154,149 → 323,952 for no change in
 * capacity, no change in draw calls and no change in frame cost.
 */
export const TREE_CROWN_MARKS: [number, number] = hasFormII()
  ? [700, 26000]
  : hasArmature()
    ? [150, 380]
    : LOOKDEV.crown === 'phase2'
      ? [90, 160]
      : LOOKDEV.crown === 'phase25'
        ? [150, 260]
        : [240, 560]

/** The NEAR crown's clamp — the same quantity one field over, and the number this lane's
 *  fineness claim actually rests on. 3,000 at the median crown is 53 marks across, against
 *  v1's measured 69 and today's 21. */
export const NEAR_CROWN_MARKS: [number, number] = hasFormII() ? [1600, 13500] : [800, 3050]

/**
 * Mark slots per flora tile IN THE UNDERSTORY CLOUD — bushes and flowers only.
 *
 * The trees moved out when the crown got its own cloud (see `Flora`), and this constant did
 * not move with them at first: `markBase = slot × FLORA_PER_TILE` went on striding by the old
 * trees-included figure while the understory cloud was allocated at the new one, so every tile
 * past the seventh addressed past the end of the buffer. `MarkCloud.set` returns quietly on an
 * out-of-range slot, so the failure was SILENT — eighteen of twenty-five tiles simply had no
 * bushes and no flowers, and the frame looked like a thin garden rather than like a bug.
 *
 * Written down because the shape of it will recur: a stride and a capacity are the same fact
 * twice, and the moment they are two constants they can disagree. They are one expression now.
 */
export const FLORA_PER_TILE =
  TUFT_MAX_PER_TILE * TUFT_MARKS[1] + BLOOM_MAX_PER_TILE * BLOOM_MARKS[1]

/**
 * ── FORM II · THE CROWN BUDGET IS PER TILE, NOT PER TREE SLOT ────────────────
 *
 * Both crown clouds used to be sized as `slots × the biggest crown any one tree may have`. That
 * is the worst case squared: every tile paid for eighteen simultaneous emergents, and eighteen
 * simultaneous emergents cannot happen — the height distribution is skewed 1.9 precisely so that
 * the biggest crowns are the rare tail. At form II's counts that sizing would allocate
 * 25 × 18 × 4,200 = **1.9 million** slots for a field that grows about thirty trees.
 *
 * So the capacity is a stated BUDGET per tile, and the per-tree count is clamped into what is
 * left. Three things make that safe rather than a silent truncation:
 *
 *   · **Nothing is allocated by a description** ([LAWS §12](../../LAWS.md)) — these are engine
 *     constants, unreachable from a schema, a URL or a model, exactly as before.
 *   · **No tree can be left with no crown.** `fillCrown`'s callers reserve `CROWN_MARKS_FLOOR`
 *     for every tree still to come in the tile, so a tile that runs tight THINS its crowns
 *     instead of dropping one. The form lane shipped the other behaviour and named it as an
 *     undefended risk (BASELINE-V2 §5.4): a tree whose coarse crown had faded out and whose fine
 *     crown overflowed was an invisible tree.
 *   · **It is reported.** `World.stats` carries `crownClamped`, so a garden that is pressing on
 *     the budget says so in the profiler rather than in the picture.
 *
 * Sized from the MEDIAN crown rather than the maximum, times the number of trees a tile can
 * plausibly carry at once. The authored world grows ~1.1 trees per 26 m tile; `maximal` is the
 * fixture that presses on this and it is in the corpus sweep.
 */
/**
 * ── FORM II CLOSE-OUT · THIS NUMBER IS THE WALL, MEASURED ────────────────────
 *
 * It is a per-tile SLOT RANGE, so `25 × this` is the crown cloud's capacity — and capacity,
 * not live marks, is what the frame pays for. `MarkCloud.commit` was made conditional in five
 * of its six attributes, but the instance MATRIX still uploads unconditionally every tick
 * because three re-wraps it in a buffer this engine cannot reach (see §1 of BASELINE-V2 and
 * `MarkCloud.commit`). So the steady-state CPU is linear in what is ALLOCATED.
 *
 * Measured on the way out of this lane, `grove-walk`, 600 walking frames, interleaved:
 *
 * | per tile | total capacity | CPU p50 / p95 | hitches > 16.7 ms |
 * |---|---|---|---|
 * | **34,000 (shipped)** | **1,066,000** | **1.60 / 1.90 ms** | **0** |
 * | 44,000 | 1,316,000 | 5.00 / 9.10 ms | 9 |
 * | 60,000 | 1,716,000 | 12.10 / 14.20 ms | 92 |
 *
 * That is not a slope, it is a shelf with a cliff at the end of it, and the cliff is between
 * 1.07 M and 1.32 M. Raising this constant is therefore not a matter of "spending headroom" —
 * there is none above 1.07 M — and the next lane that wants more crown marks has to buy them
 * by making the ALLOCATION smaller somewhere else, or by giving the crowns a shared pool
 * instead of a per-tile stride.
 *
 * WHAT IT COSTS TODAY, stated because it is the lane's open item: a tile whose trees ask for
 * more than this has every one of its crowns scaled by the same factor, and the worst factor
 * in the authored world is **0.148** — one crowded tile deep in the corridor grove renders its
 * crowns at a seventh of their coverage. `World.stats.crownShare` is that number and
 * `crownClamped` is how often. The brief's own tiebreak names the exit (*fewer or more-spread
 * trees before thinner crowns*), and taking it means moving the tree POPULATION, which is a
 * walk decision rather than a close-out one.
 */
export const CROWN_MARKS_PER_TILE = hasFormII() ? 34000 : TREE_MAX_PER_TILE * TREE_CROWN_MARKS[1]
/** The fewest marks a crown may be thinned to before the budget is allowed to bite. Below this
 *  a crown stops being a stipple and becomes confetti, so a tile that cannot afford this for
 *  every tree it holds is a tile that reports a clamp. */
export const CROWN_MARKS_FLOOR = 260

/** Mark slots per NEAR tile — the same budget one field over, and the same argument. A near
 *  tile is one quadrant of a flora tile, so it carries a quarter of the trees at ~3.7× the
 *  marks each. */
export const NEAR_PER_TILE = hasNearField()
  ? Math.ceil((NEAR_TREES_PER_TILE * NEAR_CROWN_MARKS[1]) / 24) * 24
  : // One slot per tile rather than none: a `MarkCloud` is a real `InstancedMesh` with real
    // buffers, and an engine that allocated differently depending on a look-dev flag would be an
    // engine whose two builds are not the same engine. It commits zero instances and costs a
    // draw of nothing.
    24

export const TRUNK_HEX = '#3b3a31'
/** Warm mineral bark; keep the shaded bole above a cutout black under the painted rig. */
export const PAINTED_TRUNK_HEX = '#696354'

/**
 * ── PHASE 2.6 §1 · THE TRUNK BOW ─────────────────────────────────────────────
 *
 * v1's trunks curved and v2's do not, and the walk named it: curvature is part of the
 * Garden's handwriting. What is ported is the CHARACTER, not the code — v1 swept a tapered
 * tube along a seven-point Catmull-Rom centreline, which is the right answer when a tree
 * is one mesh and the wrong one when 450 trunks share a single instanced draw.
 *
 * The character is one expression, and it is v1's, verbatim:
 *
 *     bow(frac) = amp · ( sin(π·frac) + S_OCTAVE · sin(2π·frac) )
 *
 * The first term is the BELLY: a single arch, maximum near mid-trunk. The second is the
 * REVERSE CURVE, and it is what makes the shape read as drawn rather than as bent — it
 * pushes the belly down toward the root and turns the last fifth of the trunk back the
 * other way, so a trunk has a direction of travel and then a change of mind. Both terms
 * are ZERO AT BOTH ENDS, which is the load-bearing property: the sweep bends the trunk and
 * never moves its top. The crown therefore needs no re-derivation, `crowns[]` stays true,
 * and the bow is a pure displacement of trunk geometry.
 *
 * v1 applied this to a swept tube; v2 applies it in the vertex stage of the ONE instanced
 * trunk draw (see marks.ts). One instance per tree either way.
 */
export const TRUNK_BOW_S_OCTAVE = 0.6
/** Bow amplitude as a fraction of trunk height. Peak lateral displacement is ~1.378× this
 *  (the maximum of the two-term expression), so the shipped range puts a trunk's belly
 *  4–12% of its height off the vertical — v1's canopy trunks measured 8–14%, and v2's are
 *  three times taller, where the same angle is a much larger sweep. */
export const TRUNK_BOW_FRAC: [number, number] = [0.03, 0.085]
/** MORE PRONOUNCED IN TALLER TREES (the brief). Multiplier on the amplitude at the short
 *  and tall ends of the height distribution — a sapling stands up, an emergent leans out
 *  and comes back. */
export const TRUNK_BOW_HEIGHT_GAIN: [number, number] = [0.55, 1.35]

/**
 * ── PHASE 2.6 §3 · THE GRAND TREE ────────────────────────────────────────────
 *
 * v1's taste anchor returns: ONE tree, markedly larger than anything else in the world,
 * standing on the spawn→primary-pole sightline where the corridor grove already is. It is
 * the third kind of landmark this world has — the poles are a destination you walk toward
 * and never reach, the grove is a place you walk into, and this is a thing you walk UNDER.
 *
 * It is not a tile species. There is exactly one, at one authored position, so it is built
 * once at construction from its own stream and drawn always — the same status the poles
 * have, and for the same reason: a landmark that is a random draw is not a landmark.
 *
 * It is also the first true VAULT moment. At 26 m with a 13 m crown spread, standing under
 * it puts ~74° of foliage in an 82° up-shot; the ordinary crowns fill the rest. Phase 2's
 * `under-canopy` pose asked the vault question of a 3 m crown at 7 m, which the canopy
 * could only answer by closing over several trees at once.
 */
export const GRAND_TREE_XZ: [number, number] = [-186, 44]
export const GRAND_TREE_HEIGHT = 26
export const GRAND_TREE_TRUNK_R = 0.92
/**
 * Ordinary trees are suppressed inside this radius of the grand trunk. Not for realism — a
 * landmark needs the room around it that makes it read as one, and grove density will
 * otherwise stand a 6 m tree in the middle of the shot.
 *
 * ── THE CANOPY LANE · 5 m WAS INSIDE THE CROWN ───────────────────────────────
 *
 * `__garden.grand()` measures this landmark's crown off the dabs it actually placed:
 * **31.3 m wide by 33.7 m deep**, i.e. a radius of about 16 m. The clearing was 5 m. So the
 * "clearing" ended 11 m short of the foliage it was supposed to clear, and the measurement
 * agreed: the nearest ordinary tree stood **5.2 m** from the trunk, with **5 inside 10 m and
 * 12 inside 15 m** — a dozen six-metre trees standing under the crown of the thing they are
 * supposed to make look enormous.
 *
 * 19 m is the measured crown radius plus a 3 m margin, so the clearing ends where the vault
 * ends. It is scaled by `grandScale` in `garden.ts`, which is the existing rule and the right
 * one: a bigger landmark carries a bigger crown and needs the room to match.
 *
 * What it costs is trees, and the cost is bounded: at the shipped population a 19 m disc holds
 * about 3.4 candidates. What it buys is the one composition in this world that a visit opens
 * on.
 */
export const GRAND_CLEARING_R = 19.0
/**
 * ── FORM II · THE CROWN IS THE ARMATURE ──────────────────────────────────────
 *
 * Until form II this crown was SEVEN LOBES ON A FIBONACCI SHELL — v1's canopy crown at
 * scale, with the branch structure that makes a grand tree a grand tree missing entirely.
 * The reason it was that was an instrument error rather than a decision: the benchmark
 * measured v1's `?stress=` garden, which has never contained a grand tree, so V1-FORM
 * reported *"v1 has no branches either"* about a tree it could not see (V1-FORM §4.2).
 *
 * `v1form.mjs --grand` planted one and measured it, and the recipe below is that
 * measurement (V1-FORM §4.3) — every number here came out of v1's live scene graph, not out
 * of either codebase's constants. It is v1's, at v2's scale, and the four clauses that
 * matter are:
 *
 *   1. **THE CROWN IS THE ARMATURE, NOT A SHELL AROUND IT.** There is no crown ellipsoid
 *      anywhere in this recipe. Foliage is placed in exactly two ways — a TUFT on every one
 *      of the 81 terminal twig tips, and a light CLOTHING of clumps on every limb above the
 *      crown zone floor. The silhouette is therefore a CONSEQUENCE of where the limbs went,
 *      which is why the tree can be as wide as it is tall and still read as one object.
 *   2. **THE GRAIN IS PINNED TO THE SMALL TREE.** v1's own comment: *density grows, mark
 *      size never does.* Its grand tree's mark measures 0.0276 against its canopy's 0.0302
 *      — the same band. v2 obeys this by reading `TREE_CROWN_CORE_SIZE` / `_RIM_SIZE`
 *      unscaled; see `GRAND_DAB_SCALE`.
 *   3. **IT IS AS WIDE AS IT IS TALL.** v1: crown span 1.13× tree height, and its canopy's
 *      is 1.14×. Nothing below sets that ratio — it FALLS OUT of the lean, the decay and the
 *      depth, which is the difference between a recipe and a target.
 *   4. **THE LIMBS ARE VISIBLE THROUGH THE FOLIAGE.** v1's crown COVER is 0.49 against its
 *      canopy's 1.60 — a third the density over three times the area. What fills the gap is
 *      the structure you can see through it.
 *
 * The old shell is kept runnable as `?grand=shell` (LAWS §11's corollary — a superseded
 * direction stays re-renderable for as long as the document that supersedes it is the
 * record), and `?grand=0` still removes the landmark entirely.
 */
export const GRAND_DEPTH = 4
export const GRAND_SPLITS = 3
/** `(3⁵−1)/2` = 121 tubes, in ONE draw. Derived, never typed: it is what depth and splits
 *  come to, and a hand-written 121 is a number that stops being true the moment either
 *  moves. */
export const GRAND_LIMBS = (Math.pow(GRAND_SPLITS, GRAND_DEPTH + 1) - 1) / (GRAND_SPLITS - 1)
/**
 * The leader's length as a fraction of the tree's full height — v1's 3.51 on a 9.1 m tree.
 *
 * This is the load-bearing scale constant and it is the one that makes the HEIGHT emerge
 * rather than be set: with the lean and the decay below, the four branch levels add 1.59
 * leader-lengths of vertical reach on top of the leader itself, and 3.51 × (9.1/3.51) is
 * 9.1 by construction. Change the lean and the tree gets shorter; that is correct, because
 * a tree whose height is imposed after the fact is a tree whose proportions are a coincidence.
 */
export const GRAND_TRUNK_FRAC = 3.51 / 9.1
/** Length and radius decay per level, uniform — v1 measured 0.78 and 0.55. The taper is
 *  also the CYLINDER's own taper (`trunkGeometry` runs 1 → 0.55 along its axis), so a child
 *  starting at its parent's tip starts at exactly the radius the parent ended at, and the
 *  join is continuous without a line of code to make it so. */
export const GRAND_LEVEL_DECAY = 0.78
export const GRAND_LEVEL_TAPER = 0.55
/** Branch lean off the PARENT'S axis, degrees — v1's 33° ± 12°. Off the parent's axis and
 *  never off vertical: that is what makes the structure recursive rather than radial. */
export const GRAND_LEAN_DEG: [number, number] = [21, 45]
/** Azimuth about the parent's axis: `az₀ + k·2π/splits ± this`, radians. v1's 0.75 is wide
 *  enough that no two siblings ever sit on a plane and narrow enough that they never cross. */
export const GRAND_AZ_JITTER = 0.75
/** The belly-bow's amplitude as a fraction of the tube's OWN length — v1 measures a mean of
 *  0.21, and this is that mean with the band a per-limb draw spends itself on, so no two of
 *  the 121 tubes bend by the same amount. Same two-term expression the trunks use (see
 *  `TRUNK_BOW_S_OCTAVE`); the grand tree's limbs are the second cloud in the world that bends. */
export const GRAND_CURVE_AMP: [number, number] = [0.14, 0.28]
/**
 * GRAVITY DROOP, as a fraction of the limb's own length dropped at its tip (v1: `0.04·L·frac²`).
 *
 * v1 applies it per path point along a swept tube; v2's limbs are instanced cylinders bent in
 * the vertex stage by one expression that has no gravity term, so the droop is applied to the
 * TIP and the tube is pointed at the drooped tip. That reproduces the endpoint exactly and
 * approximates the curve — and since the belly bow is already displacing the middle of the
 * tube on a random azimuth, what is lost is a bias in the bow's direction rather than the
 * droop itself. It compounds down the levels the way v1's does, because each child leaves
 * from its parent's drooped tip along its parent's drooped axis.
 */
export const GRAND_DROOP = 0.04
/**
 * v1's `GRANDTREE_CROWN_ZONE_FRAC`, as v1 uses it: limb CLOTHING is placed only above this
 * fraction of the tree's height. (`CROWN_FLOOR_FRAC` is the same constant doing the ordinary
 * trees' job one level down — this is the original.)
 *
 * The terminal TUFTS are not floored, and that is deliberate: a twig tip at 12 m on a 26 m
 * tree is the underside of the vault, which is the one view this landmark exists to answer.
 */
export const GRAND_CROWN_ZONE_FRAC = 0.62
/** Tuft and clothing-clump radii, as fractions of tree height — v1's 0.35 and 0.26 on a
 *  9.1 m tree, which at v2's 26 m come to 1.00 m and 0.74 m. */
export const GRAND_TUFT_R_FRAC = 0.35 / 9.1
export const GRAND_LIMB_CLUMP_R_FRAC = 0.26 / 9.1
/**
 * HOW DENSE A TUFT AND A CLUMP ARE, as areal coverage `n·r²/R²` inside their own ball.
 *
 * v1 measures **0.34** in a tuft (55 marks of r 0.0276 in a ball of R 0.35) and **0.06** in a
 * clothing clump. Both are raised here, and the raise is the one number in this recipe that
 * is a STEER rather than a measurement: the walk asked for solid mass toward v1's canopy
 * register rather than a sparse stipple, and 0.34 is the density of a tree read at a diorama's
 * remove rather than one you stand under.
 *
 * They are raised as far as mass and no further. The crown's coverage over its own envelope
 * still lands near v1's 0.49 rather than near the canopy's 1.60, because the marks are in the
 * tufts and the sky between the tufts is the structure — closing THAT gap would be the balloon
 * clause 4 above exists to refuse.
 */
export const GRAND_TUFT_COVER = 0.85
export const GRAND_LIMB_COVER = 0.16
/** Clothing stations per limb, sampled along its length. Only those above the crown zone
 *  floor are used, so the count a given limb gets is a consequence of where it went. */
export const GRAND_LIMB_STATIONS = 5
/**
 * THE QUERY SURFACE, and the shadow, as `GRAND_SPLITS²` LOBES.
 *
 * `canopyOver` and `bestCanopySpot` want ellipsoids and the armature has none, so the crown
 * reports the bounding ball of each LEVEL-2 SUBTREE — nine of them, each holding nine tufts.
 * They are derived from where the tufts actually landed, which is the same discipline the
 * ordinary crowns' realised envelope is held to (LAWS §7): a query surface describing the
 * shape the crown was would aim the vault shot at a tree that is no longer there. The crown's
 * shadow proxy is these same nine, for the same reason `CrownShadow` reads the tiled crowns'
 * own lobes.
 */
export const GRAND_QUERY_LOBES = GRAND_SPLITS * GRAND_SPLITS
/** THE GRAIN PIN, on the landmark. 1.0 and no stature exponent: v1's law is that a tree twice
 *  the height gets more marks and never bigger ones (V1-FORM §4.3), and until form II this
 *  read `GRAND_DAB_SCALE · grandScale^0.4` — the same mistake `TREE_SCALE_DAB` made, on the one
 *  tree in the world big enough for it to show. */
export const GRAND_DAB_SCALE = 1.0
/** Capacity. The recipe asks for about 42,000 at the coverages above; the headroom is what an
 *  `immense` stature costs, and `World.stats.grandClamped` reports the day it is not enough. */
export const GRAND_CROWN_MARKS = 48000
/** The shell crown `?grand=shell` still boots — v1's canopy crown at scale, which is what
 *  this landmark was before the armature. Kept runnable, not shipped (LAWS §11). */
export const GRAND_CROWN_LOBES = 7
export const GRAND_CROWN_SHELL = 6.4
export const GRAND_CROWN_LOBE_R: [number, number] = [4.2, 6.6]
export const GRAND_CROWN_LOBE_H: [number, number] = [2.6, 3.9]
/** Where the shell crown sits on the trunk, as a fraction of full height. */
export const GRAND_CROWN_Y = 0.78
/**
 * THE GRAND CROWN'S LUMINOUS FEW — its OWN share, and the reason it needs one is the
 * reason LAWS §9 already gives for the ground layer.
 *
 * The grand tree is one of the luminous few by construction; it is the landmark, and a
 * landmark that is dark at night is a hole. But `LUMEN_CROWN_MARK_SHARE` (0.4) was set for
 * a crown of ~300 dabs, where it lights about 120 of them. Applied unchanged to a crown of
 * 12,000 it lights 4,800, which is not a tree with sparks in it — it is a lamp with leaves
 * painted on. §9's wording is exact and it is what this constant obeys: *the glow must be
 * made of DISCRETE LIT MARKS.* 0.012 lights ~145 of them, which is the same ABSOLUTE
 * presence a luminous ordinary crown has, in a crown forty times the size.
 *
 * This is the same failure the ground layer already taught once — a share is not portable
 * between layers of different population — and it is the second time it has had to be
 * learned, which is why it is now written at both sites.
 */
export const GRAND_LUMEN_MARK_SHARE = 0.012
/** ONE SUBSTANCE inside the grand vault. Same job as `CANOPY_DUST_PER_TREE`, sized for a
 *  crown two orders of magnitude larger in volume. */
export const GRAND_DUST = 320


// ── Phase 2 · grain ───────────────────────────────────────────────────────────

/** Grain phase advances in DISCRETE steps of the virtual clock, so a pinned t is a
 *  pinned grain field. 24 Hz: film cadence, and slow enough to read as grain rather
 *  than as noise. */
export const GRAIN_HZ = 24
/**
 * The two jobs, as named presets — one implementation, two constants (LAWS §10).
 *
 * PHASE 2.5 RAISED BOTH, AND MEASURED THEM. The audit is in DECISIONS; the short version
 * is that Phase 2's mechanism shipped and was correct from birth, but its AMPLITUDE was
 * set by reading the shader rather than by looking at a frame. `tools/grain.mjs` renders
 * the same pose with and without the grain term and reports the per-pixel σ of the
 * difference in output bytes, at capture resolution and at VIEWING scale:
 *
 *   | preset | Phase 2 (measured) | Phase 2.5 (measured) |
 *   |--------|--------------------|----------------------|
 *   | LIVE   | σ 0.91 bytes       | σ 2.2 bytes          |
 *   | STILL  | σ 1.88 bytes       | σ 4.8 bytes          |
 *
 * 0.91 bytes is BELOW ONE STEP of the 8-bit output it is dithered into: Phase 2 shipped a
 * grain that was, at the resolution it ships at, arithmetically incapable of being seen.
 * Two things caused it and the table above needs both fixes to move — the amplitude here,
 * and the CSS-pixel cell in `render/grade.ts` (a per-device-pixel grain at DPR 2 loses
 * half its σ in the display's own downsample before anyone looks at it).
 *
 * These are the numbers the constants are now set BY. Change one, re-run `grain.mjs`.
 */
export const GRAIN_LIVE = 0.04
export const GRAIN_STILL = 0.09

// ══ PHASE 2.5 · THE LOOK PASS ═════════════════════════════════════════════════
//
// Softness, near-field cosmic, grain and the dusk easing. The four workstreams the walk
// asked for. What is NOT renegotiated here: grove scale and spacing, the green register,
// overall dusk brightness and contrast, ground-grass presence.

// ── Phase 2.5 · softness ──────────────────────────────────────────────────────

/**
 * WRAPPED DIFFUSE, 0 (Lambert) → 1 (fully wrapped, and the mark goes flat).
 *
 * The terminator is the hard curve Lambert draws across every mark where `N·L` reaches 0,
 * and 109,000 of them read as 109,000 creases. 0.55 pushes the transition about 33° past
 * the geometric terminator: a dab still has a lit side and a shadow side — the two-tone
 * that makes a clump read as foliage — but the boundary is a long ramp.
 *
 * Normalised by `(1 + w)` in the shader, so wrapping REDISTRIBUTES the mark's light rather
 * than adding any. That is what lets softness leave the endpoint grades where they were.
 */
export const MARK_WRAP = 0.55

/**
 * THE SILHOUETTE FEATHER, in facing-ratio (`N·V`) units — the width of the band over
 * which a dab's alpha ramps in from its own silhouette. The per-mark `feather` attribute
 * interpolates between these two, and it interpolates the WIDTH of the falloff, never its
 * depth: a half-feathered mark is a mark with a narrow soft edge, NOT a mark that is 50%
 * transparent everywhere. The first attempt got that wrong and the result was worse than
 * the hard version — every core dab a translucent card with a crisp outline.
 *
 * `MIN` is the narrowest band that still hides the straight line between two vertices —
 * roughly the outer 3% of a dab's radius. `MAX` reaches about 40% of the radius, which is
 * the point at which a dab stops having an edge at all and becomes a touch of pigment.
 * Wider than that and the 4× MSAA the coverage resolves through starts to show as dither
 * rather than as a gradient, which is the real ceiling on this technique.
 */
export const MARK_FEATHER_MIN = 0.16
export const MARK_FEATHER_MAX = 0.78
/** The same idea for the sprite direction, in radius units on the impostor disc. */
export const MARK_SPRITE_FEATHER = 0.55

/**
 * WHICH MARKS ARE FEATHERED HOW (the hybrid direction the A/B shipped).
 *
 * A crown's interior is meant to be a MASS: dabs there overlap into a body you cannot see
 * into. A crown's RIM is the stipple you actually read, and a grass tip is a silhouette
 * against the sky. So the feather is a per-mark attribute, ramped by the crown dab's own
 * radial position — the same number that already sets its size (DECISIONS, Part B: "the
 * interior is a mass and only the SILHOUETTE is made of marks").
 *
 * The core does NOT get feather 0. A core dab that happens to be seen against sky rather
 * than against its neighbours is the most conspicuous mark in the frame, and at feather 0
 * it is a hard-edged card — which is precisely the "too sims" read this pass exists to
 * remove. It gets the narrow band; the rim gets the wide one.
 */
export const CROWN_FEATHER_CORE = 0.45
export const CROWN_FEATHER_RIM = 1.0
/** Ground blades, tuft marks and bloom dabs are all silhouette, all the time. */
export const GMARK_FEATHER = 0.85
export const TUFT_FEATHER = 1.0
export const BLOOM_FEATHER = 1.0

// ── Phase 2.5 · the post stack ────────────────────────────────────────────────
//
// The second half of the softness direction: what the RENDERER can do about an edge that
// the material cannot. All of it is a pure function of the frame, so none of it costs a
// determinism check — but it is priced in the profile, because it runs every frame at
// 2560×1600 whether the grove is dense or not.

/**
 * LENS BLOOM — named `LENS_` and not `BLOOM_` because in this world a *bloom* is a flower
 * (`BLOOM_RADIUS` is a bloom patch's footprint in metres) and the collision is exactly the
 * kind that survives a rename and lands in the wrong constant a year later.
 *
 * Threshold is LINEAR — above the sky and the lit marks, below the pole cores and the
 * luminous few. This is a WIDENING of light that is already there, not a glow added to it.
 */
export const LENS_BLOOM_THRESHOLD = 0.55
/**
 * Priced against highlight clip rather than picked. At 0.42 the deep-night `crest` frame
 * clipped 0.32% of its pixels white — an order of magnitude over Phase 2's 0.03%, and over
 * the reference corpus, which clips essentially nothing at the top. 0.30 costs nothing
 * measurable (bright-pole spread 187 either way, mid-tone 48.2 → 47.6) and brings the clip
 * back to 0.25%. Only BLACKS are gated, but a highlight statistic moving 10× is the kind of
 * thing that is a decision the first time and an accident every time after.
 */
export const LENS_BLOOM_STRENGTH = 0.3
/** Mip spread. Wide and weak reads as a lens; narrow and strong reads as an effect. */
export const LENS_BLOOM_RADIUS = 0.85

/**
 * FAR-FIELD DEFOCUS. Not a bokeh depth of field — a distance-weighted softening, which is
 * what the reference paintings actually do: the far trunks in ref 04 are not out of focus,
 * they are *less resolved*. It also does the one job a garden of 1–3 pixel marks needs
 * most, which is to stop the far field crawling with aliasing that MSAA cannot reach.
 *
 * Weight ramps from 0 at `NEAR` to `MAX` at `FAR`, in world units along the view ray.
 */
export const DEFOCUS_NEAR = 26
export const DEFOCUS_FAR = 190
export const DEFOCUS_MAX = 0.72
/** Gaussian sigma of the soft copy, in pixels at the render resolution. */
export const DEFOCUS_SIGMA = 2.6
/** A floor under the whole frame: a hair of softening everywhere, so the near field is
 *  not razor-crisp against a defocused distance. Zero would put a focus plane in a world
 *  that has no camera in it. */
export const DEFOCUS_FLOOR = LOOKDEV.depthSeparation === 'near' ? 0.04 : 0.16

// ── Phase 2.5 · near-field cosmic ─────────────────────────────────────────────

/**
 * DRIFTING MOTES — the cosmic register brought under the canopy (brief §2a).
 *
 * A third instantiation of the ONE SUBSTANCE, and the first one that MOVES. Every mote's
 * position is a closed-form function of `(seed, t)` — a slow Lissajous drift about a
 * seeded anchor — so it is exactly as much a pure function of virtual time as the sky's
 * colour is (LAWS §8). There is no integration, no velocity, no state: `setTime(400)` puts
 * every mote where it would have been at 400 s whether you waited or scrubbed.
 */
export const MOTE_TILE = 34
/** Odd, so the witness has a centre tile. 5 × 34 = 170 u of field. */
export const MOTE_TILES = 5
export const MOTE_PER_TILE = 130
/** How many are actually OUT: the reveal threshold sweeps this range across the drift, so
 *  a few motes greet you at dusk and the air is full of them by deep night. The arc
 *  rewards staying — same device as the star population, one field lower. */
export const MOTE_REVEAL_DUSK = 0.16
export const MOTE_REVEAL_NIGHT = 1.0
export const MOTE_SIZE: [number, number] = [0.035, 0.16]
export const MOTE_BRIGHT: { lo: number; hi: number; power: number } = { lo: 0.4, hi: 3.4, power: 2.2 }
export const MOTE_GAIN = 2.3
/** Motes brighten as the surround drains, like everything else that is its own light. */
export const MOTE_GAIN_NIGHT = 1.9
/** Height band above the ground a mote drifts in: ankle to just over head height, so they
 *  are among the grass at one end and under the canopy at the other. */
export const MOTE_LIFT: [number, number] = [0.12, 2.6]
/** Drift radii (horizontal, vertical) in world units, and the two periods in seconds.
 *  Slow: a mote should cross its own diameter in a few seconds, never streak. */
export const MOTE_DRIFT_R: [number, number] = [1.5, 0.55]
export const MOTE_PERIOD: [number, number] = [19, 31]
export const MOTE_FADE_BAND = 0.36

/**
 * CANOPY DUST — the star-speck particulate extended into crown volumes (brief §2c), so
 * ONE SUBSTANCE includes the vault instead of stopping at the ground and resuming at the
 * sky. Placed by `flora.ts` as it builds a tile, from its own suffix stream.
 */
export const CANOPY_DUST_PER_TREE = 14
export const CANOPY_DUST_SIZE: [number, number] = [0.02, 0.075]
export const CANOPY_DUST_BRIGHT: { lo: number; hi: number; power: number } = {
  lo: 0.22,
  hi: 1.7,
  power: 2.8,
}
export const CANOPY_DUST_GAIN = 1.5
/** How far past the crown's own radius the dust may sit — a crown should shed a little. */
export const CANOPY_DUST_SPREAD = 1.35

/**
 * THE LUMINOUS FEW (brief §2b, LAWS §9).
 *
 * "Lit albedo first, but true emissives are now admissible for the FEW — hierarchy, not
 * glow-bombs." So: a small seeded share of bloom PATCHES glow as whole patches, and a
 * seeded one-or-two crowns per grove are lit crowns. Both are gated per OBJECT, not per
 * mark — a patch where one dab in eight glows is a sparkle; a patch where all of them do
 * is a light in the garden, and a light is what the near field was missing.
 */
export const LUMEN_BLOOM_SHARE = 0.14
export const LUMEN_CROWN_SHARE = 0.055
/** Ember gain inside a luminous object. Higher than the ordinary lit few, and CAPPED
 *  separately so raising it cannot raise theirs. */
export const LUMEN_EMBER_GAIN = 1.35
/** The second, higher per-channel ceiling. The roll-off knee is 0.72, so a luminous dab
 *  on a lit albedo still lands inside the shoulder rather than clipping. */
export const EMBER_LUMA_CAP_LUMINOUS = 0.66
/** Even inside a luminous crown, not every dab is a lamp — the crown is lit, and the
 *  brightest marks in it are the ones the eye reads. */
export const LUMEN_CROWN_MARK_SHARE = 0.4

// ── Phase 2.5 · the dusk easing ───────────────────────────────────────────────

/**
 * WHERE THE `reanchored` CURVE STARTS — the A/B's LOSER, kept runnable (LAWS §11).
 *
 * The walk finding: 0–40% of the drift is a near-dead zone and 40–100% is right, which is
 * exactly the shape of `smootherIn` seen from inside — it has zero derivative at 0, so the
 * first minutes of a thirteen-minute arc move almost nothing. The obvious fix, and the one
 * the brief proposed, is to enter the curve at the state it used to reach around 27% and
 * spend the remaining 73% over the same thirteen minutes.
 *
 * It works, and it costs too much. Entering at 27% means entering at a state 5.8 points of
 * mid-tone mass below the graded dusk on `east-rumour-wide` and 9.9 below on `kneel-marks`,
 * which takes the first under the 30% wide-shot target. It was the only change in the whole
 * lane that broke a gate. `time.ts`'s `perceptual` buys the same movement by spending the
 * whole authored range evenly instead of skipping its first quarter, and costs nothing at
 * either endpoint. DECISIONS Phase 2.5 §4 has both tables.
 *
 * Nothing shipped reads this. `?ease=reanchored` does.
 */
export const DUSK_ENTRY_PHASE = 0.27
/**
 * THE PERCEPTUAL CURVE'S SENSITIVITY MODEL — `S(phase) ≈ A + B·phase`.
 *
 * Equal steps of `phase` do NOT produce equal steps of measured picture change: the sky
 * drains toward black across the drift, so the same 0.05 of phase moves the histogram
 * further at the dark end than at the bright one. `S` is HOW MUCH the frame changes per
 * unit of phase, and these two numbers are a straight-line fit to it, measured — not
 * guessed — from `tools/easing.mjs`'s sweep of the LEGACY curve over `pole-wide`:
 *
 *   phase 0.04 → S 35.1 · 0.28 → 37.7 · 0.50 → 42.5 · 0.72 → 49.7 · 0.90 → 57.6
 *
 * `time.ts` integrates `1/S` to get the curve whose per-minute change is FLAT. Writing it
 * this way rather than as a hand-tuned exponent means the model is falsifiable: re-run the
 * sweep, re-fit, and if the fit has moved the curve should move with it.
 *
 * (The first attempt was a hand-picked ease-out exponent. It made the front better and the
 * last three minutes worse than the dead zone it was fixing — 7.8× spread against the
 * legacy curve's 6.0×. Recorded in DECISIONS, because a guess that measured worse than the
 * thing it was replacing is the most useful kind of A/B result.)
 */
export const DUSK_SENSITIVITY_A = 34.0
export const DUSK_SENSITIVITY_B = 26.2

// ── Phase 4 · the transition ──────────────────────────────────────────────────
//
// `world = f(t, schemaA, schemaB, tStart)`. Every constant below is a duration in SECONDS
// of virtual time — the same `t` the long dusk is a function of (LAWS §8) — so pinning `t`
// pins the transition, and there is no second clock anywhere in this.
//
// THE NUMBER TO DEFEND IS THE TOTAL, and TENDING.md §4.5 defends it: 0.3 s is a UI
// animation and says "a value changed"; 30 s is weather and says "time passed", which the
// long dusk already owns and takes 780 s to say. A few seconds is the length of an ANSWER —
// slow enough to be the world moving rather than the screen updating, fast enough to be
// unmistakably a reply to the sentence just typed.

/**
 * THE HELD BEAT before anything moves — and it is not a pause, it is a BUDGET.
 *
 * A tile has to be rebuilt to learn its second world, and the measured worst frame in this
 * project is 41.6 ms for a rebuild of ONE ROW (BASELINE-V2 §4). The lead-in is the head
 * start the scheduler spends getting ahead of the wave; `breath` needs more of it because
 * every mark in the world is due to move at once and there is no radial ordering to hide
 * behind.
 */
export const TEND_LEAD = { wave: 0.45, breath: 1.2 } as const

/** How long ONE mark takes to arrive or to settle, once its turn comes. */
export const TEND_WINDOW = 0.7

/**
 * How far apart the first and last mark of a tile begin, in seeded DRAW ORDER.
 *
 * This is the choreography the suffix streams have been describing for two phases without
 * anything reading it (LAWS §3): a flora tile draws eighteen trees, then seven tufts, then
 * five bloom patches, in that order, so a spread across the draw order reveals the species
 * in the sequence the stream invented them.
 */
export const TEND_ORDER_SPREAD = { wave: 0.5, breath: 0.9 } as const

/** How fast the growth wave travels outward from the witness, world units per second. The
 *  20 u ground-mark field is crossed in ~0.9 s and the 65 u flora field in ~3 s. */
export const TEND_WAVE_SPEED = 22

/** How far out the wave is still expected to reach. Past this every mark is due at the same
 *  time — the fields have all ended by 65 u and the grand tree is a single object. */
export const TEND_WAVE_REACH = 70

/**
 * THE SETTLE SWEEP — how long, after a transition ends, the engine has to restore its idle
 * invariant (*every tile holds `(X, X)` where `X` is the current world*).
 *
 * It is invisible by construction: at the end of a transition a tile holding `(A, B)` and a
 * tile holding `(B, B)` render the same picture, because the ramp is 1 for both. So the
 * sweep can be as slow as it likes, and being slow is the whole point — it is what stops
 * the next revision from having to pay for this one.
 */
export const TEND_SETTLE_SWEEP = 3.0

/** How far ahead of the wave a tile must be rebuilt. Slack, not a target: the scheduler
 *  counts every frame it fails to keep and `__garden.tend()` reports the count, because a
 *  schedule that silently fell behind is a pop nobody can reproduce. */
export const TEND_PRE_ROLL = 0.5

/** Tiles per frame the rebuild scheduler may spend. A ground tile is ~4,200 marks and a
 *  flora tile is ~10,400, so this is the one knob between "always ahead of the wave" and
 *  "inside the frame budget" — and BASELINE-V2 is where it is priced. */
export const TEND_TILE_BUDGET = 2

// ── the considering state (TENDING.md §3) ─────────────────────────────────────

/** How long the motes take to gather toward the witness once a sentence has been said. */
export const TEND_GATHER_IN = 2.5
/** The asymptote the gather approaches and never reaches. A progress indication that can
 *  complete before the work does is a lie; this one cannot complete. */
export const TEND_GATHER_MAX = 0.5
/** How long the motes take to settle back when the gardener could not answer. */
export const TEND_GATHER_OUT = 1.5
/** How far toward the witness a mote may be pulled at full gather, as a fraction of its
 *  distance. Small on purpose: this is the air leaning in, not a vortex. */
export const TEND_GATHER_PULL = 0.28


// ── FORM II ADDENDUM · CAST SHADOWS ───────────────────────────────────────────
//
// The walk: *trees cast no shadows and it reads as floating.* They did not — `key.castShadow`
// has said `false` with a `grey-box` comment beside it since Phase 2 — and the complaint is
// exactly right: a mark standing on a ground that shows no sign of it is a mark hovering over
// a photograph of a ground.
//
// ── ONE LIGHT, AND WHICH ONE ─────────────────────────────────────────────────
//
// The primary pole, and nothing else. This world carries three sources — a key from the
// destination, a cross-light 90° off it, and a hemisphere fill — and only the first of them is
// a PLACE. LOOK.md §3 says there is one luminous destination per scene; a second set of cast
// shadows from the cross-light would put a second sun in a garden whose whole composition is
// built on there being one, and the fill is a dome, which by definition casts nothing.
//
// It is also the cheap answer, and the two agree for once: one shadow map, one extra depth
// pass, priced below.
//
// ── WHAT CASTS, AND THE ONE THING THAT DOES NOT CAST ITSELF ──────────────────
//
// Trunks and branches cast TRUE GEOMETRY — they are already an instanced cylinder with a bow in
// its vertex stage, and the shadow pass runs the same `positionNode`, so a bowed limb throws a
// bowed shadow without a line of new code.
//
// Crowns cast a PROXY, and the proxy is not an approximation of the crown — it IS the crown's
// own structure. A crown is `n` lobes of dabs; the shadow is `n` ellipsoids at those lobes'
// centres and radii, read from the same tree table the dabs are placed from. Six thousand dabs
// and eleven ellipsoids have the same silhouette at the resolution a shadow map has, and the
// difference between them is 6,000 instances per tree in an extra full-scene pass. Blob shadows
// are what canopies cast anyway; here the blobs are the actual blobs.
//
// GRASS DOES NOT CAST. 105,000 blades into a shadow map, to darken the ground under a blade by
// the width of a blade, at a map resolution where a blade is a third of a texel.

/** Shadow map edge, in texels. 2048 over the 108 m box below is 5.3 cm per texel — a trunk is
 *  18–38 cm across, so a trunk's shadow is 3–7 texels wide at the root, which is what the
 *  filter is then softening and why `SHADOW_RADIUS` cannot be large. 4096 quadruples the
 *  memory for a difference the grade cannot show. */
export const SHADOW_MAP_SIZE = 2048
/**
 * Half-width of the orthographic shadow box around the witness, in metres.
 *
 * Short of the flora field's 65: shadows are a GROUNDING cue and grounding is read where the
 * eye is. Past ~40 m a tree's shadow is a smear under a tree that is already being taken by the
 * haze, and every metre of extent is texels taken from the trunk in front of you.
 *
 * It is 54 rather than the 38 this comment first argued for because a low pole throws shadows
 * far longer than the tree is tall: at 38 the corridor's own trunks cast off the far edge of
 * the box and their shadows ended in a straight line across the grass. The cost is in the
 * texel size above, and `SHADOW_RADIUS` is sized against that rather than against a wish.
 */
export const SHADOW_EXTENT = 54
/**
 * How far up-light the shadow camera stands, in metres — and the reason it is not the pole's
 * own distance.
 *
 * A `DirectionalLight`'s shading depends on its DIRECTION only, so the light may stand anywhere
 * along the ray to the pole. Its SHADOW camera is an orthographic camera at the light's
 * position, and a camera 1,000 m away needs a 1,000 m depth range to see a 38 m box: the depth
 * buffer's precision would go almost entirely into empty air. Standing the light 96 m up-light
 * of the witness leaves the direction bit-identical and the depth range tight.
 */
export const SHADOW_DIST = 96
/**
 * How far AHEAD of the witness the shadow box is centred, in metres.
 *
 * Centring it on the witness was the obvious choice and it wastes half the map: the box is a
 * disc around a person who is looking one way, so half its texels are spent on the ground
 * behind their head. Worse, a pole low on the horizon throws shadows that are far longer than
 * any affordable box — the first build put a 76 m box on the eye and exactly ONE tree's shadow
 * landed inside it, with the rest falling past the far plane.
 *
 * Pushing the centre forward along the view puts the texels where the eye is, which is also
 * where a grounding cue has to land. It stays a pure function of (eye, bearing), so the shadow
 * map is pinned by a pinned pose exactly as everything else is.
 */
export const SHADOW_AHEAD = 22
export const SHADOW_NEAR = 1
/** Enough to reach past the far side of the box and under the deepest valley. */
export const SHADOW_FAR = SHADOW_DIST + SHADOW_EXTENT * 2 + 40
/**
 * Depth bias, and normal bias in metres.
 *
 * The normal bias is doing the work: a raking light on a stipple of near-spherical marks is the
 * worst case for shadow acne, because half of every mark faces the light at a grazing angle.
 * Pushing the sample along the surface normal is the fix that does not detach the shadow from
 * its caster the way a large constant bias does — and a detached shadow is worse than no shadow,
 * because a floating tree with a shadow beside it reads as a mistake rather than as an absence.
 */
export const SHADOW_BIAS = -0.0009
export const SHADOW_NORMAL_BIAS = 0.06

/**
 * ── THE ARC · SHADOWS ARE f(t), LIKE EVERYTHING ELSE ─────────────────────────
 *
 * `LightShadow.intensity` is how much of the light a shadow removes (0 = no shadow, 1 = the
 * light's full contribution). `LightShadow.radius` is the filter's kernel width in texels.
 * Both are plain numbers set from `Timeline`, so both are pure functions of `t` and neither
 * has an accumulator anywhere near it (LAWS §8).
 *
 * THE CURVE, and the argument for it. Over the long dusk the key falls 3.1 → 0.62 and the
 * hemisphere fill falls 2.05 → 0.34, so the key's SHARE of the light rises (1.5× → 1.8×) even
 * as its absolute value collapses. That is the physical story of the arc: the sky stops being a
 * source and the pole becomes the only one there is. Two consequences, and they pull in
 * opposite directions on purpose:
 *
 *   · INTENSITY RISES. A shadow is the absence of a light, and it can only be as deep as the
 *     fill is dim. At dusk a broad sky fills the shadow back in; at night nothing does.
 *   · SOFTNESS FALLS. A large area source makes a soft edge and a small one makes a hard edge;
 *     the sky is the large source and it is what is leaving. So the garden's shadows begin as
 *     pools under the trees and END as legible shapes on the ground — which is the same
 *     sentence LOOK.md §6 makes about value, in a second register.
 *
 * The pair is what stops the arc reading as a dimmer switch. A shadow that only deepened would
 * be the picture getting darker; a shadow that deepens AND sharpens is the light changing kind.
 *
 * ── THE SIZING, MEASURED (form II close-out) ─────────────────────────────────
 *
 * The walk's complaint was that trees were not GROUNDED, and the first sizing — 0.88 → 0.96 at
 * radius 3.4 → 2.0 — did not answer it. The instrument is `imagediff` against `?shadows=0` at
 * `grove-walk`, which reports how much of the frame the shadow reaches and how deeply, and it
 * is a better question than a tone histogram: shadows on and off differ by 0.1 in midtone mass
 * and by 9 output bytes on an eighth of the frame, and only the second of those is the picture.
 *
 * | intensity · radius | px reached | maxΔ | meanΔ on the pixels it reached |
 * |---|---|---|---|
 * | 0.88 · 3.4 (first sizing) | 12.7% | 53 | **9.1** |
 * | 1.00 · 3.4 | 12.8% | 64 | 10.5 |
 * | 0.88 · 1.8 | 11.3% | 54 | 11.7 |
 * | **1.00 · 1.8 (shipped)** | 11.4% | 65 | **13.6** |
 *
 * The radius row is the one that decided it, and it decided it by REMOVING pixels: a tighter
 * kernel reaches 1.4% less of the frame and darkens what it does reach by 28% more. A wide
 * kernel was spending the shadow's whole budget on a penumbra — a wash over an eighth of the
 * picture that no single part of was dark enough to read as contact. What grounds a trunk is a
 * legible shape at its foot, and that is a question about EDGE at least as much as about depth.
 *
 * So intensity goes to the ceiling and the arc's rise happens in the last 4% of it, and the
 * radius pair moves down bodily while keeping its direction. `?shadow=` and `?shadowradius=`
 * are how this was turned; the numbers above are what came back.
 */
export const SHADOW_INTENSITY: [number, number] = [0.96, 1.0]
export const SHADOW_RADIUS: [number, number] = [1.8, 1.1]

/**
 * The layer the crown shadow proxy lives on.
 *
 * Layer 1, and the witness's camera never enables it — so the proxies are invisible to the
 * picture and visible to the shadow camera, which has every layer on. That is the whole
 * mechanism: three has no "shadow-only object" flag, and the alternatives (a material that
 * writes no colour, a mesh toggled around the shadow pass) both cost a draw call in the main
 * pass or a mutation per frame. A layer costs a bitmask test that the renderer already does.
 */
export const SHADOW_LAYER = 1
/**
 * Radial inset on a proxy ellipsoid, as a fraction of the lobe's own radius.
 *
 * A lobe is where dabs are SCATTERED, and a scatter is not a solid: the outer tenth of a lobe
 * holds a handful of dabs with sky between them, and a solid ellipsoid out to the full radius
 * casts that airy fringe as opaque. Pulling the proxy in is the difference between a crown
 * shadow with a soft ragged edge and one with a hard elliptical rim, and a hard elliptical rim
 * on the ground is the single most effective way to tell a viewer they are looking at a proxy.
 */
export const SHADOW_LOBE_INSET = 0.84
