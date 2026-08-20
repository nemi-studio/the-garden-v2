/**
 * THE GARDEN SCHEMA — the contract a future LLM fills from prose.
 *
 * The design argument is in SCHEMA.md and is not repeated here; what this file holds is
 * the type, the ranges, and the AUTHORED TABLES each enum stop resolves to. Read that
 * file first — in particular §0, which is the rule everything below obeys:
 *
 *     THE ARITY IS ENGINE-OWNED. THE ACCEPTANCE IS PROSE-ADDRESSABLE.
 *
 * and §5, which is why the authored schema resolves to the shipped world exactly:
 *
 *     every continuous field is a MULTIPLIER or a BIAS whose authored value is exactly
 *     1 or 0, and every discrete field is an ENUM whose authored stop is the shipped
 *     literal. `x * 1 === x` and `x + 0 === x` are exact; nothing here interpolates
 *     toward the world we already have.
 *
 * ── THIS FILE IMPORTS NOTHING ────────────────────────────────────────────────
 * Not three, not the engine, not `config.ts`. It is plain data and plain types, so
 * `node --test` can exercise the schema and its validator without a browser, a GPU or a
 * bundler — which is what makes the trust boundary testable at property-test volume
 * rather than at screenshot volume.
 */

// ── The enums ─────────────────────────────────────────────────────────────────

/** How much of the land is disposed to grow. Shifts the density field's threshold band. */
export type Cover = 'bare' | 'sparse' | 'meadow' | 'lush'
export const COVER: readonly Cover[] = ['bare', 'sparse', 'meadow', 'lush']

/** Where the trees clump. `none` suppresses the seeded grove field outright. */
export type GroveCharacter = 'none' | 'rare' | 'scattered' | 'wooded' | 'dense'
export const GROVE_CHARACTER: readonly GroveCharacter[] = ['none', 'rare', 'scattered', 'wooded', 'dense']

/** How big the one landmark is. Position is engine-owned — see SCHEMA.md §2.4. */
export type Stature = 'tall' | 'towering' | 'immense'
export const STATURE: readonly Stature[] = ['tall', 'towering', 'immense']

/**
 * ── WHICH FOUR FOLIAGE HUES ARE IN THE ANCHOR TABLE ──────────────────────────
 *
 * The field a description reaches when it says what colour the growing things are, and the
 * gardener has always found it: asked live for *"make the trees golden"*, *"the leaves should
 * be copper and rust coloured"* and *"I want it to be autumn"*, it answered `palette.register`
 * every time. What it could not do was land anywhere warm, because until `golden` the four
 * stops spanned 112°–212° — four greens — and its warmest reading, `sage-warm`, moves the
 * dominant anchor twenty degrees toward yellow-green and stops.
 *
 * That is a third failure mode worth naming beside LAWS §11's. A field can be WIRED and
 * INERT; it can be wired, live and unreachable by prose; or it can be all three of those and
 * still not answer, because the question is outside the table's range. Only asking it in a
 * visitor's own words finds the last one — `tools/reach.mjs` reported this field reaching the
 * world for the whole of Phase 3A onward, correctly, and a green garden went on being green.
 */
/**
 * ── AND THEN THE SAME FAILURE AGAIN, THREE STOPS FURTHER OUT ─────────────────
 *
 * `golden` closed the warm end and the field went on being short everywhere else. Thirty
 * ordinary visitor sentences, live, against production (`tools/vocabulary.mjs`; the table is
 * BASELINE-V2 §23) found the shape of it, and it is not the shape the word "silent" suggests:
 *
 *     "Blue trees."                 → palette.register: blue-green   ·  17° of anchor hue
 *     "White blossom."              → palette.bloomColour: white     ·  25°
 *     "Lavender flowers."           → palette.bloomColour: dusty-pink·  27°
 *     "Purple trees."               → palette.register: blue-green   ·  28°
 *     "Silver leaves."              → palette.register: blue-green   ·  38°
 *     "Golden trees."               → palette.register: golden       ·  67°
 *     "Everything copper and rust." → palette.register: golden       ·  73°
 *     "Make the leaves red."        → palette.register: golden       ·  79°
 *
 * The gardener answered the right field every time, on the first try, unprompted. The three
 * sentences a visitor reports as WORKING are the three that moved 67–79° of paint; the ones
 * reported as DOING NOTHING moved 17–38°, having moved `palette.register` just the same.
 * **Both reports were true.** The schema was answering and the picture was not, because
 * between 212° and 26° — two thirds of the colour wheel — this table held nothing, and the
 * nearest stop to purple was a blue-green.
 *
 * So it is not a fourth failure mode. It is `golden`'s, with the boundary drawn where the
 * evidence puts it: **a missing stop does not read as silence. It reads as a wrong answer
 * quietly given**, and only a measurement in degrees of paint tells the two apart. That is
 * why `tools/vocabulary.mjs` reports a hue column beside its do-nothing count, and why
 * `tools/registerstrip.mjs` reports mean pixel delta beside its coverage.
 *
 * ── EIGHT STOPS, AND THE WIRE DOES NOT MOVE ──────────────────────────────────
 * `golden` cost this field its third bit in `share.ts`, which bought room for eight and used
 * five. These three fill it exactly: APPENDED, so no saved index moves, and `SHARE_VERSION`
 * stays 1 because the layout is unchanged rather than merely compatible. There is no ninth
 * stop without a fourth bit, and that is the right place for the next lane to have to stop.
 *
 * ── WHAT IS NOT HERE ─────────────────────────────────────────────────────────
 * A `blossom` register was scoped and deliberately not built. A foliage register colours the
 * GROUND as well as the crowns (`GMARK_HUE_COMPRESS`), so a pale register is a pale FIELD —
 * straw under straw — which is not what anybody who says "white blossom" is picturing. A tree
 * in blossom is a crown carrying pale BLOOM-anchored dabs, which `bloomColour` and `blooms`
 * already express together and which the prompt now teaches. See `BLOOM_FREQUENCY`.
 */
export type FoliageRegister =
  | 'deep-green'
  | 'sage-warm'
  | 'teal-cool'
  | 'blue-green'
  | 'golden'
  | 'copper'
  | 'plum'
  | 'dusk-blue'
export const FOLIAGE_REGISTER: readonly FoliageRegister[] = [
  'deep-green',
  'sage-warm',
  'teal-cool',
  'blue-green',
  'golden',
  'copper',
  'plum',
  'dusk-blue',
]

/** Which three bloom hues are in the anchor table. */
export type BloomAccent = 'gold-rose' | 'gold' | 'rose' | 'pale'
export const BLOOM_ACCENT: readonly BloomAccent[] = ['gold-rose', 'gold', 'rose', 'pale']

/**
 * ── WHAT COLOUR THE FLOWERS ARE ──────────────────────────────────────────────
 *
 * `palette.accent` already chooses a bloom hue SET, and the gardener can already reach it. It
 * cannot answer *"white flowers"* or *"dusty pink flowers"*, and the reason is structural
 * rather than a missing stop: an accent is a TRIPLE. `rose` is `[108, 348, 322]` — pale green
 * and two roses — so asking for pink gets pink AND pale green, and there is no white in the
 * table at all.
 *
 * This field says what colour the flowers ARE. Every stop but `mixed` is three CLOSE hues
 * rather than one, because that is this world's own rule stated one level down: the mark
 * language is a few colours seen many times, and a bloom that is exactly one number is a
 * bloom that reads as printed. Variety still lives between blooms — it is just variety within
 * a family now.
 *
 * `mixed` IS `BLOOM_HUES[accent]`, the array `garden.ts` already builds, so the authored
 * schema resolves to the identical anchor table and stays byte-identical (SCHEMA.md §5).
 *
 * `white` is the honest name for what this palette can reach at the pale end: near-neutral
 * hues carried at foliage saturation, which render as cream rather than as paper. There is no
 * true white in a clamp whose whole purpose is that nothing in this garden is unpigmented.
 *
 * `plum` is the same gap the register above had, one table down and found the same way:
 * *"Lavender flowers."* answered `dusty-pink` and moved 27° of paint, because between `sage`
 * at 108° and `dusty-pink` at 348° there was nothing at all, and violet is the commonest
 * flower colour in any garden anybody has stood in.
 */
export type BloomColour = 'mixed' | 'white' | 'dusty-pink' | 'gold' | 'sage' | 'plum'
export const BLOOM_COLOUR: readonly BloomColour[] = ['mixed', 'white', 'dusty-pink', 'gold', 'sage', 'plum']

/** The three bloom anchors each stop resolves to. `mixed` is a sentinel — `garden.ts` uses the
 *  accent's own triple for it, which is what keeps the authored world identical. */
export const BLOOM_COLOUR_HUES: Readonly<Record<Exclude<BloomColour, 'mixed'>, readonly [number, number, number]>> = {
  /** Near-neutral, off the yellow-green end — cream at this clamp's saturation. */
  white: [96, 88, 104],
  /** v1's `bloomRose` 350 and its neighbours. */
  'dusty-pink': [348, 340, 356],
  /** v1's `bloomGold` 45 and its neighbours. */
  gold: [42, 36, 48],
  /** v1's `paleGreen` 120 pulled to this world's own pale-green anchor and its neighbours. */
  sage: [108, 116, 100],
  /**
   * Lavender, and the violets either side of it — `#ab4aba` at the middle of the band.
   *
   * The BLOOM clamp lifts value where the foliage clamp does not (light 0.40–0.62 against
   * 0.17–0.46, saturation 0.34–0.55 against 0.16–0.42), so a violet reads as a LIT thing
   * here where the same hue in `FOLIAGE_HUES` is an aubergine. That difference is the whole
   * reason `plum` is worth having in both tables rather than in one: a garden of plum
   * FOLIAGE is a dark garden, and plum FLOWERS in it are the light.
   */
  plum: [292, 306, 278],
}

/** How much of the anchor table the bloom hues own. */
export type BloomFrequency = 'none' | 'rare' | 'occasional' | 'frequent' | 'abundant'
export const BLOOM_FREQUENCY: readonly BloomFrequency[] = ['none', 'rare', 'occasional', 'frequent', 'abundant']

/** Haze DENSITY, never a distance. The only dissolution control prose gets. */
export type AirRegister = 'clear' | 'settled' | 'hazy' | 'misted'
export const AIR_REGISTER: readonly AirRegister[] = ['clear', 'settled', 'hazy', 'misted']

/** An authored pair of sky colour sets — four dusk hues and four night hues. NOT a point
 *  on the arc: the arc is LAWS §8 and is not prose-addressable. */
export type SkyRegister = 'dusk-teal' | 'moonlit-blue' | 'ember'
export const SKY_REGISTER: readonly SkyRegister[] = ['dusk-teal', 'moonlit-blue', 'ember']

/** Eight points. A pole's DIRECTION is a garden fact; its distance, height and gain are
 *  the engine's hierarchy. */
export type Compass = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw'
export const COMPASS: readonly Compass[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']

/** A pole's colour temperature — an authored (core, halo) pair. */
export type PoleTemperature = 'warm-gold' | 'cold-blue' | 'dusky-rose' | 'moon-white' | 'pale-green'
export const POLE_TEMPERATURE: readonly PoleTemperature[] = [
  'warm-gold',
  'cold-blue',
  'dusky-rose',
  'moon-white',
  'pale-green',
]

// ── The schema ────────────────────────────────────────────────────────────────

export interface SchemaPole {
  readonly bearing: Compass
  readonly temperature: PoleTemperature
}

export interface GardenSchema {
  readonly schemaVersion: 1
  /** Slug. Names the fixture, its shot manifest and its contact sheet. */
  readonly id: string
  /** One line of human prose. */
  readonly title: string
  /** The description this was written from, if there was one. Round-trips; unused by the
   *  engine. When the LLM arrives this is where its input goes, so a world can always be
   *  traced back to the sentence that asked for it. */
  readonly note?: string

  readonly ground: {
    readonly cover: Cover
    /** Multiplier on the region wavelength — how far you walk between changes. */
    readonly regionScale: number
  }

  /**
   * The mix. Every one of these is a multiplier on an ACCEPTANCE TEST and none of them is
   * a count (SCHEMA.md §0). Turning the trees down cannot move a bloom, because the draw
   * that placed the bloom has already happened either way.
   */
  readonly species: {
    readonly grass: number
    readonly tufts: number
    readonly trees: number
    readonly blooms: number
  }

  readonly groves: {
    readonly character: GroveCharacter
    /** Multiplier on the grove wavelength — how big a grove is. */
    readonly scale: number
    /** The authored grove on the spawn→primary walk line. Separate from `character`
     *  because "wooded" has not said "and one of them is on the path". */
    readonly corridor: boolean
  }

  readonly grandTree: {
    readonly present: boolean
    readonly stature: Stature
  }

  readonly palette: {
    readonly register: FoliageRegister
    readonly accent: BloomAccent
    readonly blooms: BloomFrequency
    /** What colour the flowers are. `mixed` is the accent's own triple — see `BLOOM_COLOUR`. */
    readonly bloomColour: BloomColour
  }

  readonly mood: {
    readonly air: AirRegister
    readonly sky: SkyRegister
  }

  /** ORDERED BY RANK. `poles[0]` is the destination and gets the primary's gain; the rest
   *  are rumours. 1–3 — LOOK §3 owes every scene exactly one destination. */
  readonly poles: readonly SchemaPole[]
}

// ── Ranges for the continuous fields ──────────────────────────────────────────
//
// Each is [lo, hi, authored]. The authored value is exactly 1 in every case, and that is
// not a coincidence — see SCHEMA.md §5. If one of these ever needs an authored value that
// is not an exact identity, the field is the wrong shape.

export interface Range {
  readonly lo: number
  readonly hi: number
  readonly authored: number
}

export const RANGES = {
  'ground.regionScale': { lo: 0.4, hi: 2.5, authored: 1 },
  'groves.scale': { lo: 0.4, hi: 2.5, authored: 1 },
  'species.grass': { lo: 0, hi: 1.5, authored: 1 },
  'species.tufts': { lo: 0, hi: 1.5, authored: 1 },
  'species.trees': { lo: 0, hi: 1.5, authored: 1 },
  'species.blooms': { lo: 0, hi: 1.5, authored: 1 },
} as const satisfies Record<string, Range>

export type RangeKey = keyof typeof RANGES

/** Poles: 1–3. Zero is a charter violation (LOOK §3), four has no rank. */
export const POLE_COUNT = { min: 1, max: 3 } as const

// ── AUTHORED TABLE · the density field's threshold bias ───────────────────────
//
// `densityAt` is `smoothstep(-0.45 + b, 0.5 + b, n)`. Raising the band means less of the
// land passes. `meadow` is 0 — an exact identity with the shipped field.

export const COVER_BIAS: Readonly<Record<Cover, number>> = {
  bare: 0.3,
  sparse: 0.14,
  meadow: 0,
  lush: -0.2,
}

// ── AUTHORED TABLE · the grove field's threshold bias ─────────────────────────
//
// `groveAt` is `smoothstep(GROVE_T0 + b, GROVE_T1 + b, n)`. `none` is not a bias: it is a
// statement that the seeded field is off, and only an authored corridor grove can survive
// it.

export const GROVE_BIAS: Readonly<Record<Exclude<GroveCharacter, 'none'>, number>> = {
  rare: 0.22,
  scattered: 0,
  wooded: -0.16,
  dense: -0.3,
}

// ── AUTHORED TABLE · the landmark's height ────────────────────────────────────

export const STATURE_HEIGHT: Readonly<Record<Stature, number>> = {
  tall: 18,
  towering: 26,
  immense: 34,
}

/** The height every grand-tree dimension is allometrically scaled against. It is the
 *  AUTHORED stature, so `towering` scales by `pow(1, k) === 1` — exact. */
export const STATURE_REF = STATURE_HEIGHT.towering

// ── AUTHORED TABLE · the anchor hues ──────────────────────────────────────────
//
// Four foliage hues and three bloom hues, in degrees. `deep-green` + `gold-rose` is
// exactly `ANCHORS` from palette.ts, which is what makes the authored fixture's every
// mark the colour it already is.

export const FOLIAGE_HUES: Readonly<Record<FoliageRegister, readonly [number, number, number, number]>> = {
  /** deepGreen, sage, teal, blueGreen — the shipped set. */
  'deep-green': [148, 128, 176, 196],
  /** Pulled toward the yellow-greens: a drier, warmer garden. Still inside the clamp,
   *  which is what stops "warm" from meaning "olive mud". */
  'sage-warm': [128, 112, 148, 168],
  /** Pushed toward the blue-greens: cold foliage under a moonlit sky. */
  'teal-cool': [168, 148, 190, 204],
  /** The coldest register the clamp admits before foliage stops reading as foliage. */
  'blue-green': [186, 168, 200, 212],
  /**
   * THE WARM END, and the only stop in this table that is not a green.
   *
   * Gold, amber, a yellow-ochre that has not quite turned, and a russet — a family in the
   * same sense `BLOOM_COLOUR`'s stops are, because a canopy that is exactly one number reads
   * as printed. The spread is what makes it *turning* rather than *painted*.
   *
   * `golden` IS DARK OCHRE AND BRONZE, NOT POSTER GOLD, and that is the honest name for what
   * this palette reaches at the warm end. The foliage clamp is unchanged and not negotiable
   * (LAWS §9): sat 0.16–0.42, light 0.17–0.46, so the brightest leaf here is `#a79644` and
   * the darkest is `#323024`. Same caveat `white` carries one table down — there is no
   * unpigmented colour in this garden and there is no bright one either.
   *
   * IT COLOURS THE GROUND TOO. `GMARK_HUE_COMPRESS` puts ground marks in the foliage end of
   * the table, so a `golden` garden's grass is straw. That is correct for the prose this stop
   * exists to answer — nobody who asked for autumn wanted green grass under gold trees — and
   * it is a limit worth stating: the register is the WORLD's foliage register, not a
   * per-species field, exactly as `sage-warm` always was.
   *
   * THE WARM ANCHORS OVERLAP THE BLOOM ACCENT AND THAT IS SAFE. `gold`'s bloom triple is
   * [108, 42, 28] and these four sit at 50/38/62/26, which is the collision the anchor table
   * was made index-split to survive: membership is by POSITION, so a leaf at 38° gets the
   * foliage floors and a petal at 42° gets the bloom floors, and the two separate by VALUE
   * rather than by hue — which is how paleGreen 108 has always separated from the foliage.
   */
  golden: [50, 38, 62, 26],

  // ── THE THREE THAT FILL THE FIELD ────────────────────────────────────────────
  //
  // Every one of them is a FAMILY of four for the reason `golden` is: a canopy that is
  // exactly one number reads as printed, and the spread is what makes it a garden rather
  // than a paint chip. Each overlaps its neighbour at one anchor, so the table is a
  // continuum a sentence can step along rather than a set of islands — "warmer" out of
  // `golden` has somewhere to go now, and so does "colder" out of `blue-green`.
  //
  // THE WARM ANCHORS OVERLAP THE BLOOM ACCENT AND THAT IS STILL SAFE. Membership is by
  // POSITION in the anchor table, never by hue value, so a leaf at 12° takes the foliage
  // floors and a petal at 28° takes the bloom floors and the two separate by VALUE — the
  // same way `paleGreen` 108 has always separated from the foliage.

  /**
   * PAST GOLD, AND IT EARNS ITS SLOT ON THE SECOND SENTENCE RATHER THAN THE FIRST.
   *
   * `golden` already answers "copper and rust" at 73° of paint, so this is not here because
   * the warm end was unreachable. It is here because a visitor who says "gold" and then
   * *"no — more copper"* got NOTHING the second time, and being asked twice and having
   * nothing to move is the exact failure TENDING.md §6 is about.
   *
   * Burnt sienna, rust, an amber-brown and an oxblood. Darkest `#3e1c19`, brightest
   * `#a77944`, and the dominant anchor is `#684939` — a wood that has gone over rather than
   * a leaf that is turning. It colours the ground with the crowns exactly as `golden` does.
   */
  copper: [20, 12, 32, 4],

  /**
   * THIS WORLD'S PURPLE, WHICH IS NOT POSTER PURPLE AND COULD NOT BE.
   *
   * The stop the whole lane was opened by: *"Purple trees."* had nowhere to land and got a
   * blue-green 28° away. Dusk-violet, wine, blue-violet and a deep rose — darkest `#33193e`,
   * brightest `#886388`, dominant `#683968`.
   *
   * IT IS A DARKER GARDEN AND THAT IS PHYSICS, NOT AUTHORING. Only green carries luminance
   * in quantity (0.7152 of it), so plum foliage sits about 24% below `deep-green` in mean
   * mark albedo and no choice of hue recovers it — the brightest purple at this clamp is
   * still a purple. Giving the register its own lightness band is what LAWS §9 exists to
   * forbid, so the honest move is to state it and MEASURE THE FRAME rather than the mark:
   * `tools/registerstrip.mjs` reports mid-tone mass and p50 against LOOK §6's dusk targets,
   * and the frame's mass turns out to be carried by the sky, the haze and the light — none
   * of which a foliage register touches. The numbers are in BASELINE-V2 §23.
   */
  plum: [300, 318, 282, 336],

  /**
   * THE COLD END, PAST THE CYANS.
   *
   * `blue-green`'s dominant is 186° — a cyan-teal — and *"Blue trees."* landed on it 17° from
   * where it started, the smallest move in the whole measurement. A true dusk blue is 220°
   * and up. Sharing 212° with `blue-green` is deliberate: it makes this a NEIGHBOUR of the
   * coldest green rather than a jump, so "colder" steps into it and "warmer" steps back out.
   *
   * Darkest `#191a3e`, brightest `#637488`, dominant `#394568` — slate and indigo, and the
   * same luminance caveat `plum` carries.
   */
  'dusk-blue': [224, 212, 238, 250],
}

export const BLOOM_HUES: Readonly<Record<BloomAccent, readonly [number, number, number]>> = {
  /** paleGreen, bloomGold, bloomRose — the shipped set. `bloomGold` sits near the pole
   *  halo's own hue so the two read as one light. */
  'gold-rose': [108, 42, 348],
  gold: [108, 42, 28],
  rose: [108, 348, 322],
  /** No warm accent at all: lit foliage and moonlit whites. */
  pale: [108, 96, 84],
}

/**
 * AUTHORED TABLE · the anchor table's cumulative thresholds.
 *
 * Seven entries: four foliage hues then three bloom hues. `pickAnchor` returns the first
 * hue whose threshold exceeds a [0,1) seed, so the DIFFERENCES are the weights.
 *
 * `occasional` is the shipped array verbatim — ~84% foliage, ~16% bloom. `none` saturates
 * at 1.0 by the fourth foliage anchor, which makes the bloom hues UNREACHABLE rather than
 * merely rare: a garden with no flowers is a garden whose bloom patches are green.
 */
export const BLOOM_WEIGHTS: Readonly<Record<BloomFrequency, readonly number[]>> = {
  none: [0.34, 0.62, 0.82, 1, 1, 1, 1],
  rare: [0.32, 0.59, 0.78, 0.93, 0.96, 0.99, 1],
  occasional: [0.3, 0.55, 0.72, 0.84, 0.9, 0.965, 1],
  frequent: [0.26, 0.48, 0.63, 0.74, 0.83, 0.93, 1],
  abundant: [0.2, 0.38, 0.51, 0.6, 0.73, 0.89, 1],
}

// ── AUTHORED TABLE · haze density multiplier ──────────────────────────────────

export const AIR_SCALE: Readonly<Record<AirRegister, number>> = {
  clear: 0.7,
  settled: 1,
  hazy: 1.4,
  misted: 1.9,
}

// ── AUTHORED TABLE · the sky registers ────────────────────────────────────────
//
// Each is a full pair: the four dusk hues (PALETTE) and the four night hues (NIGHT).
// `dusk-teal` is the shipped set exactly. The other two are authored at MATCHED LUMA —
// a register is a change of hue, not of exposure, because the value structure is what the
// grade was tuned against and LOOK §6 is a placement rather than a preference.

export interface SkyColours {
  readonly zenith: string
  readonly upper: string
  readonly horizon: string
  readonly nadir: string
}

export const SKY_COLOURS: Readonly<Record<SkyRegister, { readonly dusk: SkyColours; readonly night: SkyColours }>> = {
  'dusk-teal': {
    dusk: { zenith: '#0b1730', upper: '#1d3348', horizon: '#41626f', nadir: '#2b3a43' },
    night: { zenith: '#04070f', upper: '#080f1c', horizon: '#16232c', nadir: '#0c1116' },
  },
  'moonlit-blue': {
    dusk: { zenith: '#0a1433', upper: '#1a2f4e', horizon: '#3a5f7c', nadir: '#26363f' },
    night: { zenith: '#030610', upper: '#070e1e', horizon: '#131f2f', nadir: '#0a1017' },
  },
  ember: {
    dusk: { zenith: '#130f2b', upper: '#2b3044', horizon: '#6a5f5a', nadir: '#3a3739' },
    night: { zenith: '#080610', upper: '#12101d', horizon: '#241d1c', nadir: '#100e11' },
  },
}

// ── AUTHORED TABLE · pole colour temperatures ─────────────────────────────────

export const POLE_COLOURS: Readonly<Record<PoleTemperature, { readonly core: string; readonly halo: string }>> = {
  'warm-gold': { core: '#fff2d8', halo: '#e79a4e' },
  'cold-blue': { core: '#dff0ff', halo: '#7fb6d8' },
  'dusky-rose': { core: '#ffe2e6', halo: '#c8748a' },
  'moon-white': { core: '#f2f7ff', halo: '#9fb4c8' },
  'pale-green': { core: '#eaffe9', halo: '#7fc08c' },
}

/**
 * AUTHORED TABLE · pole placement, rank × compass → world position.
 *
 * A table rather than `radius · (sin θ, cos θ)`, and for the reason `POLES` was a literal
 * in Phase 2: where the destination stands is a COMPOSITION decision — y/distance ≈ 1.8°
 * above the eye at spawn, so it reads as a place at the end of the world rather than as a
 * sun — and a trig identity would have re-derived that into something merely correct.
 *
 * Rank 0 `n`, rank 1 `e` and rank 2 `s` are the three shipped positions VERBATIM. The
 * remaining twenty-one sit on each rank's own circle at its own height, so a garden whose
 * destination lies west is the same garden seen from another quarter rather than a
 * different world.
 *
 * Note that the shipped three are only approximately their compass points (the primary is
 * 7° west of north). That is deliberate: eight points is the resolution prose HAS, and the
 * exact placement inside a quadrant is the engine's.
 */
export const POLE_PLACEMENT: ReadonlyArray<Readonly<Record<Compass, readonly [number, number, number]>>> = [
  // ── rank 0 · THE DESTINATION. Radius ~990, y 34.
  {
    n: [-120, 34, -980],
    ne: [700, 34, -700],
    e: [980, 34, -120],
    se: [700, 34, 700],
    s: [120, 34, 980],
    sw: [-700, 34, 700],
    w: [-980, 34, 120],
    nw: [-700, 34, -700],
  },
  // ── rank 1 · the nearer rumour. Radius ~855, y 26.
  {
    n: [-240, 26, -820],
    ne: [605, 26, -605],
    e: [820, 26, -240],
    se: [605, 26, 605],
    s: [240, 26, 820],
    sw: [-605, 26, 605],
    w: [-820, 26, 240],
    nw: [-605, 26, -605],
  },
  // ── rank 2 · the furthest rumour. Radius ~1445, y 40.
  {
    n: [260, 40, -1420],
    ne: [1020, 40, -1020],
    e: [1420, 40, 260],
    se: [1020, 40, 1020],
    s: [-260, 40, 1420],
    sw: [-1020, 40, 1020],
    w: [-1420, 40, -260],
    nw: [-1020, 40, -1020],
  },
]

// ── THE AUTHORED SCHEMA ───────────────────────────────────────────────────────

/**
 * The Phase 2.6 world, described.
 *
 * This is also the DEFAULT: every field the validator has to fall back on falls back to
 * this one, so a malformed description degrades toward the world we already shipped
 * rather than toward an empty one.
 */
export const AUTHORED_SCHEMA: GardenSchema = {
  schemaVersion: 1,
  id: 'authored',
  title: 'The garden as shipped — a dusk meadow with a corridor grove and one grand tree.',
  note: 'The Phase 2.6 world, expressed as a schema. Byte-identical by construction; see SCHEMA.md §5.',
  ground: { cover: 'meadow', regionScale: 1 },
  species: { grass: 1, tufts: 1, trees: 1, blooms: 1 },
  groves: { character: 'scattered', scale: 1, corridor: true },
  grandTree: { present: true, stature: 'towering' },
  palette: { register: 'deep-green', accent: 'gold-rose', blooms: 'occasional', bloomColour: 'mixed' },
  mood: { air: 'settled', sky: 'dusk-teal' },
  poles: [
    { bearing: 'n', temperature: 'warm-gold' },
    { bearing: 'e', temperature: 'cold-blue' },
    { bearing: 's', temperature: 'dusky-rose' },
  ],
}

/**
 * THE FIRST GARDEN OF A VISIT (Phase 4).
 *
 * The authored world, on whatever seed the visit drew, with its own name and no note. It is
 * `AUTHORED_SCHEMA` in every field the engine reads — the three that differ are prose, and
 * prose reaches nothing — so a fresh visit opens on the world that ships, standing on a
 * piece of country nobody has walked.
 *
 * It is a SEPARATE constant rather than a reuse, because `id: "authored"` names the fixture
 * that every byte-identity claim in this project is about, and a visit that called itself
 * that would put a stranger's garden in the same namespace as the evidence.
 */
export const ENTRY_SCHEMA: GardenSchema = {
  ...AUTHORED_SCHEMA,
  id: 'the-garden',
  title: 'A dusk meadow, a stand of trees on the path, and one great tree.',
  note: '',
}

/** Structural clone. The schema is `readonly` at the type level and frozen nowhere, so
 *  the validator hands out copies rather than references into the authored default. */
export function cloneSchema(s: GardenSchema): GardenSchema {
  return {
    schemaVersion: s.schemaVersion,
    id: s.id,
    title: s.title,
    ...(s.note !== undefined ? { note: s.note } : {}),
    ground: { ...s.ground },
    species: { ...s.species },
    groves: { ...s.groves },
    grandTree: { ...s.grandTree },
    palette: { ...s.palette },
    mood: { ...s.mood },
    poles: s.poles.map((p) => ({ ...p })),
  }
}
