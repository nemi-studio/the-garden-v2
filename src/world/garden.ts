/**
 * worldFor(schema, seed) — THE RESOLUTION.
 *
 * One function turns a garden DESCRIPTION into the numbers the engine builds from, and
 * every system downstream reads the result rather than a constant. `config.ts` keeps the
 * authored values; this file is what a schema does to them.
 *
 * ── THE TWO RULES THAT MAKE THE AUTHORED FIXTURE BYTE-IDENTICAL ──────────────
 * (SCHEMA.md §5, and they are the reason there is no floating-point argument to make)
 *
 *   1. Every continuous field is a MULTIPLIER or a BIAS whose authored value is exactly
 *      1 or exactly 0. `x * 1 === x` and `x + 0 === x` are exact in IEEE-754 for every
 *      finite x, so resolving the authored schema is an IDENTITY rather than a round trip
 *      through a lerp that happens to land on the right number.
 *   2. Every discrete field is an ENUM whose authored stop IS the shipped literal. The
 *      anchor weights for `occasional` are the array from palette.ts; the placement for
 *      `{rank 0, n}` is `[-120, 34, -980]`.
 *
 * Every allometric exponent below is written `Math.pow(h / H_AUTHORED, k)` for the same
 * reason: `Math.pow(1, k) === 1` exactly, so the authored stature scales nothing.
 *
 * ── THE SEED IS SEPARATE (LAWS §1) ───────────────────────────────────────────
 * `worldFor` takes it as its own argument because the seed is the WORLD and the schema is
 * the GARDEN that grows on it. Every stream suffix and every lattice seed in the engine is
 * derived here, once, so that "what does this seed key?" is one file lookup exactly as
 * `STREAM` already made "is this suffix taken?" one file lookup.
 *
 * ── SUBSCRIPTION, NOT A HOT LOOKUP ───────────────────────────────────────────
 * `heightFor` is the most-called function in this engine — four octaves × four lattice
 * hashes, per terrain vertex and per planted mark. It must not pay a getter per octave to
 * find its seeds. So systems with a hot path call `onWorld()` once and cache what they
 * need in a module local; everything else reads `world()` at build time, where a property
 * access is free.
 */

import {
  DENSITY_WAVELENGTH,
  GRAND_CLEARING_R,
  GRAND_CROWN_LOBE_H,
  GRAND_CROWN_LOBE_R,
  GRAND_CROWN_SHELL,
  GRAND_DAB_SCALE,
  GRAND_TREE_HEIGHT,
  GRAND_TREE_TRUNK_R,
  GROVE_T0,
  GROVE_T1,
  GROVE_WAVELENGTH,
  HAZE_DENSITY,
  SPAWN_XZ,
  TERRAIN_OCTAVES,
  WORLD_SEED,
  streamsFor,
  type Streams,
} from './config'
import { hashId } from '../engine/rng'
import { initTend } from './tend'
import {
  AIR_SCALE,
  AUTHORED_SCHEMA,
  BLOOM_COLOUR_HUES,
  BLOOM_HUES,
  BLOOM_WEIGHTS,
  COVER_BIAS,
  FOLIAGE_HUES,
  GROVE_BIAS,
  POLE_COLOURS,
  POLE_PLACEMENT,
  SKY_COLOURS,
  STATURE_HEIGHT,
  STATURE_REF,
  COMPASS,
  type Compass,
  type GardenSchema,
} from './schema'

// ── The resolved world ────────────────────────────────────────────────────────

/** One pole, fully resolved: the schema's bearing and colour, the rank's everything else. */
export interface ResolvedPole {
  readonly name: string
  readonly position: readonly [number, number, number]
  readonly coreHex: string
  readonly haloHex: string
  readonly coreRadius: number
  readonly coreGain: number
  readonly haloGain: number
  readonly washGain: number
  readonly haloScale: number
  readonly vertStretch: number
  readonly haloStretch: number
  readonly washScale: number
}

export interface ResolvedWorld {
  readonly schema: GardenSchema
  readonly seed: string
  /** Every stream suffix, keyed off this world's seed. */
  readonly stream: Streams
  /** Lattice seeds, derived once so the hot paths never hash a string. */
  readonly seeds: {
    readonly terrain: readonly number[]
    readonly density: number
    readonly bloom: number
    readonly grove: number
  }
  /** The region and grove fields. */
  readonly field: {
    /** Added to BOTH edges of the density smoothstep. 0 is the shipped field. */
    readonly densityBias: number
    readonly densityWavelength: number
    readonly bloomWavelength: number
    /** Added to both edges of the grove smoothstep. `null` means the seeded grove field is
     *  OFF — `none` is a statement about the world, not a threshold. */
    readonly groveBias: number | null
    readonly groveT0: number
    readonly groveT1: number
    readonly groveWavelength: number
    readonly corridor: boolean
  }
  /** Multipliers on ACCEPTANCE tests. Never on a count — SCHEMA.md §0. */
  readonly species: {
    readonly grass: number
    readonly tufts: number
    readonly trees: number
    readonly blooms: number
  }
  readonly grand: {
    readonly present: boolean
    readonly height: number
    readonly trunkR: number
    /** Multiplies the crown shell and every lobe radius/height. */
    readonly lobeScale: number
    /** Multiplies the crown dab size — angular frequency is the invariant. */
    readonly dabScale: number
    readonly clearingR: number
  }
  readonly palette: {
    /** Seven hues: four foliage then three bloom. */
    readonly anchorHues: readonly number[]
    /** Seven cumulative thresholds on a [0,1) seed. */
    readonly anchorWeights: readonly number[]
    /** Index at which the bloom hues begin — 4. Membership is by INDEX, not by hue value,
     *  so two registers that happen to share a degree cannot confuse the clamp. */
    readonly bloomFrom: number
  }
  readonly sky: (typeof SKY_COLOURS)[keyof typeof SKY_COLOURS]
  readonly air: { readonly hazeDensity: number }
  readonly poles: readonly ResolvedPole[]
  /**
   * The CROSS-LIGHT. Two directional keys exist because one is flat: a mark caught between
   * a warm and a cool bearing has a lit side and a shadow side, and that is most of what
   * makes a clump of solids read as foliage.
   *
   * With two or three poles this is simply the second pole. With ONE it still exists, at a
   * bearing 90° from the destination and in the engine's own cool temperature, and it puts
   * NOTHING in the sky. That is the engine owning a consequence: prose asked for one
   * luminous destination, not for flat marks.
   */
  readonly crossLight: { readonly position: readonly [number, number, number]; readonly hex: string }
  /** Where the witness wakes. NOT a garden fact and not in the schema — a probe result
   *  (SCHEMA.md §6), supplied by the fixture or by the entry pose (`spawn.ts`). */
  readonly spawn: readonly [number, number]
  /**
   * Which way they are facing when they wake, in radians, or `undefined` for "aim at the
   * destination" — which is what every fixture does and what the rig did before there was an
   * entry composition to hold.
   *
   * It is beside `spawn` and it has `spawn`'s exact status: not a garden fact, not in the
   * schema, not in the share format. A direction is not something prose can ask for, and a
   * seed cannot move it.
   */
  readonly facing?: number
}

/**
 * THE RANKS — engine-owned, and the reason `poles` is an ordered array.
 *
 * LOOK §3 is one luminous destination per scene. Three equal lights are three suns and no
 * destination, which is worse than one, so gain / radius / stretch / distance are assigned
 * strictly by INDEX and are not addressable from prose. What prose owns is how many there
 * are, which way they lie, and what colour they are.
 *
 * These are Phase 2's `POLES` with the position and the two hexes lifted out.
 */
const RANKS = [
  {
    name: 'primary',
    coreRadius: 46,
    coreGain: 4.4,
    haloGain: 0.72,
    washGain: 0.055,
    haloScale: 4.0,
    vertStretch: 1.9,
    haloStretch: 1.25,
    washScale: 2.4,
  },
  {
    name: 'rumour-near',
    coreRadius: 30,
    coreGain: 1.45,
    haloGain: 0.34,
    washGain: 0.03,
    haloScale: 3.4,
    vertStretch: 1.7,
    haloStretch: 1.2,
    washScale: 2.2,
  },
  {
    name: 'rumour-far',
    coreRadius: 34,
    coreGain: 1.0,
    haloGain: 0.26,
    washGain: 0.026,
    haloScale: 3.6,
    vertStretch: 1.75,
    haloStretch: 1.2,
    washScale: 2.2,
  },
] as const

/** The engine's own cross-light temperature, for the one-pole case. */
const CROSS_LIGHT_HEX = POLE_COLOURS['cold-blue'].halo

/** 90° clockwise on the eight-point compass. */
function quarterTurn(c: Compass): Compass {
  return COMPASS[(COMPASS.indexOf(c) + 2) % COMPASS.length]
}

export interface WorldOptions {
  /** The witness's waking place. Absent → the shipped world's. See `spawn.ts`. */
  readonly spawn?: readonly [number, number]
  /** Which way they face there, in radians. Absent → the rig aims at the destination. */
  readonly facing?: number
}

/**
 * Resolve a validated schema against a seed.
 *
 * PRECONDITION: `schema` came out of `validateSchema`. Nothing here re-checks a range,
 * because the trust boundary is a boundary — if this file also clamped, there would be two
 * places that decide what a legal garden is, and they would disagree the first time one of
 * them was tuned.
 */
export function worldFor(
  schema: GardenSchema,
  seed: string = WORLD_SEED,
  opts: WorldOptions = {},
): ResolvedWorld {
  const stream = streamsFor(seed)

  // ── the poles, by rank ──
  const poles: ResolvedPole[] = schema.poles.slice(0, RANKS.length).map((p, i) => {
    const rank = RANKS[i]
    const colours = POLE_COLOURS[p.temperature]
    return {
      name: rank.name,
      position: POLE_PLACEMENT[i][p.bearing],
      coreHex: colours.core,
      haloHex: colours.halo,
      coreRadius: rank.coreRadius,
      coreGain: rank.coreGain,
      haloGain: rank.haloGain,
      washGain: rank.washGain,
      haloScale: rank.haloScale,
      vertStretch: rank.vertStretch,
      haloStretch: rank.haloStretch,
      washScale: rank.washScale,
    }
  })

  const crossLight =
    poles.length > 1
      ? { position: poles[1].position, hex: poles[1].haloHex }
      : { position: POLE_PLACEMENT[1][quarterTurn(schema.poles[0].bearing)], hex: CROSS_LIGHT_HEX }

  // ── the landmark, scaled allometrically off its stature ──
  const grandHeight = STATURE_HEIGHT[schema.grandTree.stature]
  // Exactly 1 for the authored stature, so every `pow` below is `pow(1, k) === 1`.
  const grandScale = grandHeight / STATURE_REF

  // ── the anchor table ──
  const foliage = FOLIAGE_HUES[schema.palette.register]
  // WHAT COLOUR THE FLOWERS ARE. `mixed` is the accent's own triple, so the authored schema
  // resolves to the identical array and stays byte-identical (SCHEMA.md §5).
  const blooms =
    schema.palette.bloomColour === 'mixed'
      ? BLOOM_HUES[schema.palette.accent]
      : BLOOM_COLOUR_HUES[schema.palette.bloomColour]

  const densityWavelength = DENSITY_WAVELENGTH * schema.ground.regionScale

  return {
    schema,
    seed,
    stream,
    seeds: {
      terrain: TERRAIN_OCTAVES.map((_, i) => hashId(stream.terrainOctave(i)) | 0),
      density: hashId(stream.regionDensity) | 0,
      bloom: hashId(stream.regionBloom) | 0,
      grove: hashId(stream.groveField) | 0,
    },
    field: {
      densityBias: COVER_BIAS[schema.ground.cover],
      densityWavelength,
      // The bloom bias field has always run at 0.62 of the density field's wavelength; the
      // schema scales the pair together, so "how far you walk between changes" stays one
      // fact about the land rather than two that can disagree.
      bloomWavelength: densityWavelength * 0.62,
      groveBias: schema.groves.character === 'none' ? null : GROVE_BIAS[schema.groves.character],
      groveT0: GROVE_T0,
      groveT1: GROVE_T1,
      groveWavelength: GROVE_WAVELENGTH * schema.groves.scale,
      corridor: schema.groves.corridor,
    },
    species: { ...schema.species },
    grand: {
      present: schema.grandTree.present,
      height: grandHeight,
      // The same allometry the ordinary trees use: proportionally thicker in the trunk,
      // proportionally slimmer in the crown.
      trunkR: GRAND_TREE_TRUNK_R * Math.pow(grandScale, 1.15),
      lobeScale: Math.pow(grandScale, 0.6),
      /**
       * THE GRAIN PIN, on the landmark (form II).
       *
       * This read `GRAND_DAB_SCALE · grandScale^0.4` — `TREE_SCALE_DAB`'s exponent, on the
       * argument that a bigger tree is a tree seen from further away, so what stays constant
       * is the stipple's ANGULAR frequency rather than its world size. That argument is what
       * form II's first item deleted everywhere else in the world, and it was still here on
       * the one tree big enough for it to show: an `immense` landmark carried a dab 15%
       * coarser than the six-metre canopy beside it, in the same frame.
       *
       * v1's law is the other one, and v1's own grand tree is the measurement of it —
       * 0.0276 against its canopy's 0.0302, on a tree twice the height: *density grows, mark
       * size never does* (V1-FORM §4.3). Stature now buys marks and never millimetres.
       */
      dabScale: GRAND_DAB_SCALE,
      // A bigger landmark needs proportionally more room around it to read as one.
      clearingR: GRAND_CLEARING_R * grandScale,
    },
    palette: {
      anchorHues: [...foliage, ...blooms],
      anchorWeights: BLOOM_WEIGHTS[schema.palette.blooms],
      bloomFrom: foliage.length,
    },
    sky: SKY_COLOURS[schema.mood.sky],
    air: { hazeDensity: HAZE_DENSITY * AIR_SCALE[schema.mood.air] },
    poles,
    crossLight,
    // A PROBE RESULT, not a garden fact (SCHEMA.md §6). Fixtures carry theirs; a schema
    // that arrives without one wakes where the shipped world wakes, which is a defensible
    // place to stand in any world grown on this seed.
    spawn: opts.spawn ?? SPAWN_XZ,
    ...(opts.facing !== undefined ? { facing: opts.facing } : {}),
  }
}

/** The grand tree's lobe dimensions, scaled. Exported so `flora.ts` and any future query
 *  surface read ONE derivation of the crown's size rather than two. */
export function grandLobes(w: ResolvedWorld): {
  shell: number
  lobeR: [number, number]
  lobeH: [number, number]
} {
  const s = w.grand.lobeScale
  return {
    shell: GRAND_CROWN_SHELL * s,
    lobeR: [GRAND_CROWN_LOBE_R[0] * s, GRAND_CROWN_LOBE_R[1] * s],
    lobeH: [GRAND_CROWN_LOBE_H[0] * s, GRAND_CROWN_LOBE_H[1] * s],
  }
}

/**
 * The authored stature MUST equal the shipped grand-tree height, or `grandScale` is not 1
 * for the authored schema and §5's identity is a lie. Asserted in `tests/authored.test.ts`
 * rather than thrown here — a module-level throw in the world would white-screen the app
 * to report a build-time invariant, which is the wrong instrument in the wrong place.
 */
export const AUTHORED_GRAND_HEIGHT = GRAND_TREE_HEIGHT

// ── The active world ──────────────────────────────────────────────────────────

let active: ResolvedWorld = worldFor(AUTHORED_SCHEMA, WORLD_SEED)
let previous: ResolvedWorld = active
const listeners: Array<(w: ResolvedWorld) => void> = []
const fromListeners: Array<(w: ResolvedWorld) => void> = []

/**
 * The world every system builds from — and, from Phase 4, the world being tended TO.
 *
 * Everything a settled query wants is this one: it is what the share link encodes, what the
 * debug API reports, and what the world will be when the current transition ends. When
 * nothing is being tended it is the only world there is, which is every case that existed
 * before this lane.
 *
 * Cheap; safe to call per build, not per vertex.
 */
export function world(): ResolvedWorld {
  return active
}

/**
 * The world being tended FROM. Equal to `world()` unless a transition is running.
 *
 * Only the four things that have to draw BOTH gardens read this — the mark builders, the
 * terrain's region tint, the palette and the field. Everything else would be asking "what
 * did this garden used to be", which is a question about history and not one this engine
 * answers.
 */
export function fromWorld(): ResolvedWorld {
  return previous
}

/**
 * Install a resolved world. MUST be called before `new Engine()` — capacities, seeds and
 * the palette are all read at construction, and this engine has no rebuild-the-world path
 * by design.
 *
 * Note what has NOT changed in Phase 4: this is still the only way a world is installed
 * before the engine exists, and the engine is still built exactly once on top of it. What
 * Phase 4 adds is `setTendWorlds`, which installs a SECOND world alongside this one — never
 * instead of it.
 */
export function setWorld(w: ResolvedWorld): void {
  active = w
  previous = w
  // The transition state is INSTALLED HERE rather than by every caller, because a boot path
  // that forgot it would be a world with a stale `tStart` — and there are five boot paths.
  initTend(w)
  for (const fn of listeners) fn(w)
  for (const fn of fromListeners) fn(w)
}

/**
 * PHASE 4 · install the pair. `a` is the world being left and `b` the world arriving; every
 * system that draws both re-caches from here, and `tend.ts` owns when.
 *
 * This is not a swap. `a` is the world that was already installed, so nothing is replaced —
 * a second one is added, and the ramp between them is a pure function of `t` (`tend.ts`).
 */
export function setTendWorlds(a: ResolvedWorld, b: ResolvedWorld): void {
  previous = a
  active = b
  for (const fn of listeners) fn(b)
  for (const fn of fromListeners) fn(a)
}

/**
 * Subscribe, and fire immediately with the current world. For the hot paths only —
 * `heightFor` cannot afford a lookup per octave, so it caches its seeds here instead.
 */
export function onWorld(fn: (w: ResolvedWorld) => void): void {
  listeners.push(fn)
  fn(active)
}

/** Subscribe to the world being tended FROM. Same contract, other half of the pair. */
export function onFromWorld(fn: (w: ResolvedWorld) => void): void {
  fromListeners.push(fn)
  fn(previous)
}
