/**
 * SEEDED GENERATORS for the property tests.
 *
 * LAWS §1 applies to the tests too: no `Math.random`, no `Date.now`. Every schema and
 * every corruption below descends from one string, so a failure is a failure you can
 * re-run — which is the whole point of having the law in the first place. A property test
 * that cannot reproduce its own counter-example is a flaky test with good manners.
 */

import { rngFor } from '../src/engine/rng.ts'
import {
  AIR_REGISTER,
  BLOOM_ACCENT,
  BLOOM_COLOUR,
  BLOOM_FREQUENCY,
  COMPASS,
  COVER,
  FOLIAGE_REGISTER,
  GROVE_CHARACTER,
  POLE_TEMPERATURE,
  RANGES,
  SKY_REGISTER,
  STATURE,
  type GardenSchema,
  type RangeKey,
} from '../src/world/schema.ts'

export type Rng = () => number

export const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[Math.floor(rng() * xs.length) % xs.length]

/** A number strictly inside a field's range, so a valid schema round-trips unclamped. */
export const inRange = (rng: Rng, key: RangeKey): number => {
  const { lo, hi } = RANGES[key]
  // Quantised, so the value survives JSON without a representation argument.
  return Math.round((lo + (hi - lo) * rng()) * 1000) / 1000
}

/** A pseudo-random VALID schema. Every field is legal; nothing here should ever clamp. */
export function validSchema(seed: string): GardenSchema {
  const r = rngFor(seed)
  const poleCount = 1 + Math.floor(r() * 3)
  return {
    schemaVersion: 1,
    id: `gen-${Math.floor(r() * 1e6)}`,
    title: `generated ${seed}`,
    ...(r() < 0.5 ? { note: `note for ${seed}` } : {}),
    ground: { cover: pick(r, COVER), regionScale: inRange(r, 'ground.regionScale') },
    species: {
      grass: inRange(r, 'species.grass'),
      tufts: inRange(r, 'species.tufts'),
      trees: inRange(r, 'species.trees'),
      blooms: inRange(r, 'species.blooms'),
    },
    groves: {
      character: pick(r, GROVE_CHARACTER),
      scale: inRange(r, 'groves.scale'),
      corridor: r() < 0.5,
    },
    grandTree: { present: r() < 0.5, stature: pick(r, STATURE) },
    palette: {
      register: pick(r, FOLIAGE_REGISTER),
      accent: pick(r, BLOOM_ACCENT),
      blooms: pick(r, BLOOM_FREQUENCY),
      bloomColour: pick(r, BLOOM_COLOUR),
    },
    mood: { air: pick(r, AIR_REGISTER), sky: pick(r, SKY_REGISTER) },
    poles: Array.from({ length: poleCount }, () => ({
      bearing: pick(r, COMPASS),
      temperature: pick(r, POLE_TEMPERATURE),
    })),
  }
}

/**
 * The corruption vocabulary — everything a language model plausibly does to a JSON
 * contract, plus the things a truncated stream does to it.
 *
 * Deliberately NOT "random bytes". A fuzzer that mostly produces garbage mostly tests the
 * `isObject` branch; these are the shapes that reach the interesting code — a plausible
 * enum that is not a stop, a number one step outside a range, an invented field, a right
 * value at the wrong depth.
 */
const CORRUPTIONS = [
  'drop-field',
  'wrong-type',
  'out-of-range',
  'bad-enum',
  'extra-field',
  'null-section',
  'empty-poles',
  'too-many-poles',
  'stringify-number',
  'nan',
  'nest-wrongly',
  'wrong-version',
  'array-for-object',
] as const

const PATHS = [
  ['ground', 'cover'],
  ['ground', 'regionScale'],
  ['species', 'grass'],
  ['species', 'tufts'],
  ['species', 'trees'],
  ['species', 'blooms'],
  ['groves', 'character'],
  ['groves', 'scale'],
  ['groves', 'corridor'],
  ['grandTree', 'present'],
  ['grandTree', 'stature'],
  ['palette', 'register'],
  ['palette', 'accent'],
  ['palette', 'blooms'],
  ['mood', 'air'],
  ['mood', 'sky'],
]

/** One seeded corruption of a valid schema, as a plain JSON-ish value. */
export function corrupt(seed: string, base: GardenSchema): { kind: string; value: unknown } {
  const r = rngFor(seed)
  const v = JSON.parse(JSON.stringify(base)) as Record<string, any>
  const kind = pick(r, CORRUPTIONS)
  const [section, field] = pick(r, PATHS)

  switch (kind) {
    case 'drop-field':
      delete v[section][field]
      break
    case 'wrong-type':
      v[section][field] = { unexpected: true }
      break
    case 'out-of-range':
      v[section][field] = r() < 0.5 ? -1e6 : 1e6
      break
    case 'bad-enum':
      // A PLAUSIBLE wrong answer, which is the interesting kind: a model asked for a cover
      // will say "verdant" long before it says "%%%".
      v[section][field] = pick(r, ['verdant', 'thick', 'sparse-ish', 'MEADOW', 'none ', ''])
      break
    case 'extra-field':
      v[section][`invented_${Math.floor(r() * 1000)}`] = 'a field the model made up'
      break
    case 'null-section':
      v[section] = null
      break
    case 'empty-poles':
      v.poles = []
      break
    case 'too-many-poles':
      v.poles = Array.from({ length: 4 + Math.floor(r() * 4) }, () => ({
        bearing: pick(r, COMPASS),
        temperature: pick(r, POLE_TEMPERATURE),
      }))
      break
    case 'stringify-number':
      v[section][field] = String(v[section][field])
      break
    case 'nan':
      v[section][field] = pick(r, [NaN, Infinity, -Infinity])
      break
    case 'nest-wrongly':
      v[section][field] = { value: v[section][field] }
      break
    case 'wrong-version':
      v.schemaVersion = pick(r, [0, 2, 99, '1', null])
      break
    case 'array-for-object':
      v[section] = [v[section]]
      break
  }
  return { kind, value: v }
}

/** Inputs that are not schemas at all. The `parse` half of the boundary. */
export const NON_SCHEMAS: readonly unknown[] = [
  null,
  undefined,
  0,
  1,
  -1,
  NaN,
  '',
  'a garden',
  '{}',
  true,
  false,
  [],
  [1, 2, 3],
  {},
  { schemaVersion: 1 },
  { schemaVersion: '1' },
  new Date(0),
  Symbol,
  () => {},
]
