/**
 * VALIDATION — the trust boundary.
 *
 * Ported from v1 as PHILOSOPHY rather than as code. v1's version guarded a JSON blob from
 * a model; this one guards the same seam before the model exists, which is the only order
 * in which it can be built honestly: a trust boundary written after the thing it distrusts
 * is a boundary shaped by the mistakes that particular caller happened to make.
 *
 * Three rules, in the order they fire (SCHEMA.md §4):
 *
 *   1. PARSE — never throws. For any input at all: `null`, a number, a string, a cyclic
 *      object, a schema from a version that does not exist yet. The return is ALWAYS a
 *      usable `GardenSchema`.
 *
 *   2. CLAMP — a number outside its range is clamped and the issue records `got` and
 *      `used`. A missing or malformed field takes its AUTHORED default, so a garden
 *      description degrades toward the world we already shipped rather than toward an
 *      empty one. Degradation is DETERMINISTIC: the same malformed input always yields
 *      the same world, which is what makes a bad response reproducible instead of merely
 *      bad.
 *
 *   3. REJECT WITH A REASON — only where a charter law is at stake, and there are exactly
 *      three of those. See `ERRORS` below.
 *
 * ── THE PROPERTY THAT MAKES IT A BOUNDARY ────────────────────────────────────
 * `validate(validate(x).schema).issues` is EMPTY for every `x` whatsoever. Whatever comes
 * out of this file validates clean, so everything downstream may assume its input is a
 * `GardenSchema` because there is no other way in. `tests/validation.test.ts` proves it
 * over 2,000 seeded corruptions.
 *
 * Imports nothing but the schema. No three, no engine, no config — see schema.ts.
 */

import {
  AIR_REGISTER,
  AUTHORED_SCHEMA,
  BLOOM_ACCENT,
  BLOOM_COLOUR,
  BLOOM_FREQUENCY,
  COMPASS,
  COVER,
  FOLIAGE_REGISTER,
  GROVE_CHARACTER,
  POLE_COUNT,
  POLE_TEMPERATURE,
  RANGES,
  SKY_REGISTER,
  STATURE,
  cloneSchema,
  type AirRegister,
  type BloomAccent,
  type BloomColour,
  type BloomFrequency,
  type Compass,
  type Cover,
  type FoliageRegister,
  type GardenSchema,
  type GroveCharacter,
  type PoleTemperature,
  type RangeKey,
  type SchemaPole,
  type SkyRegister,
  type Stature,
} from './schema.ts'

// ── Issues ────────────────────────────────────────────────────────────────────

export type IssueKind =
  /** The field was absent. Took its authored default. */
  | 'missing'
  /** The field was present and the wrong type. Took its authored default. */
  | 'type'
  /** A string that is not one of the enum's stops. Took its authored default. */
  | 'enum'
  /** A finite number outside its range. Clamped. */
  | 'range'
  /** A key the schema does not have. Ignored — never merged, never carried. */
  | 'unknown'
  /** A charter law would have been broken. See `ERRORS`. */
  | 'rejected'

export type Severity = 'warn' | 'error'

export interface Issue {
  /** Dotted path into the schema. `''` is the document itself. */
  readonly path: string
  readonly kind: IssueKind
  readonly severity: Severity
  readonly message: string
  /** What arrived. Stringified if it is not a JSON primitive, so an Issue is always
   *  loggable and always serialisable — a diagnostic that can throw is not a diagnostic. */
  readonly got?: unknown
  /** What the engine will actually use. */
  readonly used?: unknown
}

export interface ValidationResult {
  /** True when no ERROR fired. A CLAMPED schema is a working schema, so warnings do not
   *  clear this flag — only the three charter rejections do. */
  readonly ok: boolean
  /** Always usable, whatever came in. */
  readonly schema: GardenSchema
  readonly issues: readonly Issue[]
}

/**
 * THE THREE REJECTIONS. Everything else in this file is a clamp; these are the places
 * where honouring the input would break a law, and the brief's instruction applies — if a
 * field cannot be honoured without violating a charter law, the field is wrong.
 *
 *   1. NOT A DESCRIPTION — the input is not an object, or is not JSON, or announces a
 *      `schemaVersion` this build does not know. Rejected WHOLE, falling back to the
 *      authored schema. A future field silently ignored is worse than a future schema
 *      loudly refused: the first renders a world nobody asked for and says nothing.
 *
 *   2. NO DESTINATION — `poles: []`. LOOK §3 owes every scene one luminous destination,
 *      so this is clamped UP to a single primary. A garden with no pole is not a garden
 *      this engine can draw; it is a dark room.
 *
 *   3. TOO MANY RANKS — `poles.length > 3`. Truncated. A fourth pole has no rank, and
 *      inventing one would invent a hierarchy the charter reserves.
 *
 * All three set `ok: false` and all three still return a world. "Refused" here means
 * "said so and fell back", never "threw".
 */
const ERRORS = {
  notADescription: 'Not a garden description object. Rejected whole; falling back to the authored schema.',
  version: 'Unknown schemaVersion. Rejected whole; falling back to the authored schema.',
  noPoles: 'LOOK §3: every scene owes one luminous destination. Clamped up to a single primary pole.',
  tooManyPoles: `LOOK §3: the hierarchy has ${POLE_COUNT.max} ranks. Extra poles truncated — a fourth has no rank.`,
} as const

// ── Primitives ────────────────────────────────────────────────────────────────

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Issues must be loggable and serialisable, so anything exotic becomes a tag. */
function safeGot(v: unknown): unknown {
  const t = typeof v
  if (v === null || t === 'string' || t === 'boolean') return v
  if (t === 'number') return Number.isFinite(v) ? v : String(v)
  if (t === 'undefined') return undefined
  if (Array.isArray(v)) return `[array of ${v.length}]`
  return `[${t}]`
}

class Collector {
  readonly issues: Issue[] = []
  add(path: string, kind: IssueKind, severity: Severity, message: string, got?: unknown, used?: unknown): void {
    this.issues.push({ path, kind, severity, message, got: safeGot(got), used })
  }
  /** Any key present in `input` that the schema does not have. Ignored, and SAID SO —
   *  a field the model invented is the loudest signal available that the contract and
   *  the prompt have drifted apart. */
  unknownKeys(path: string, input: Record<string, unknown>, known: readonly string[]): void {
    for (const k of Object.keys(input)) {
      if (!known.includes(k)) {
        this.add(path ? `${path}.${k}` : k, 'unknown', 'warn', 'Not a field of this schema. Ignored.', input[k])
      }
    }
  }
}

/** An enum stop, or the authored default with a reason. */
function pickEnum<T extends string>(
  c: Collector,
  path: string,
  raw: unknown,
  stops: readonly T[],
  fallback: T,
): T {
  if (raw === undefined) {
    c.add(path, 'missing', 'warn', 'Absent. Using the authored default.', raw, fallback)
    return fallback
  }
  if (typeof raw !== 'string') {
    c.add(path, 'type', 'warn', `Expected one of: ${stops.join(', ')}.`, raw, fallback)
    return fallback
  }
  if (!stops.includes(raw as T)) {
    c.add(path, 'enum', 'warn', `Not a stop of this enum. One of: ${stops.join(', ')}.`, raw, fallback)
    return fallback
  }
  return raw as T
}

/** A finite number inside its range, or clamped, or the authored default. */
function pickNumber(c: Collector, key: RangeKey, raw: unknown): number {
  const { lo, hi, authored } = RANGES[key]
  if (raw === undefined) {
    c.add(key, 'missing', 'warn', 'Absent. Using the authored default.', raw, authored)
    return authored
  }
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    c.add(key, 'type', 'warn', `Expected a finite number in [${lo}, ${hi}].`, raw, authored)
    return authored
  }
  if (raw < lo || raw > hi) {
    const used = raw < lo ? lo : hi
    c.add(key, 'range', 'warn', `Outside [${lo}, ${hi}]. Clamped.`, raw, used)
    return used
  }
  return raw
}

function pickBoolean(c: Collector, path: string, raw: unknown, fallback: boolean): boolean {
  if (raw === undefined) {
    c.add(path, 'missing', 'warn', 'Absent. Using the authored default.', raw, fallback)
    return fallback
  }
  if (typeof raw !== 'boolean') {
    c.add(path, 'type', 'warn', 'Expected a boolean.', raw, fallback)
    return fallback
  }
  return raw
}

/**
 * A slug. Sanitised rather than rejected, and DETERMINISTICALLY — the id names the
 * fixture, its shot manifest and its contact sheet, so it has to be a filename before it
 * is anything else, and "the world with the awkward name did not get a sheet" is a worse
 * failure than "the world got a tidier name".
 */
function pickId(c: Collector, raw: unknown, fallback: string): string {
  if (raw === undefined) {
    c.add('id', 'missing', 'warn', 'Absent. Using the authored default.', raw, fallback)
    return fallback
  }
  if (typeof raw !== 'string') {
    c.add('id', 'type', 'warn', 'Expected a slug string.', raw, fallback)
    return fallback
  }
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
  if (slug === '') {
    c.add('id', 'type', 'warn', 'Not usable as a slug. Using the authored default.', raw, fallback)
    return fallback
  }
  if (slug !== raw) {
    c.add('id', 'range', 'warn', 'Normalised to a slug — the id names a file.', raw, slug)
  }
  return slug
}

function pickText(c: Collector, path: string, raw: unknown, fallback: string, max: number): string {
  if (raw === undefined) {
    c.add(path, 'missing', 'warn', 'Absent. Using the authored default.', raw, fallback)
    return fallback
  }
  if (typeof raw !== 'string') {
    c.add(path, 'type', 'warn', 'Expected a string.', raw, fallback)
    return fallback
  }
  if (raw.length > max) {
    const used = raw.slice(0, max)
    c.add(path, 'range', 'warn', `Longer than ${max} characters. Truncated.`, `${raw.length} chars`, `${max} chars`)
    return used
  }
  return raw
}

const TITLE_MAX = 200
const NOTE_MAX = 2000

// ── Sections ──────────────────────────────────────────────────────────────────

/** A nested object, or an empty one so every leaf below reports `missing` individually.
 *  Reporting the LEAVES rather than the branch is the difference between "your ground is
 *  wrong" and "your ground has no cover and its regionScale is a string". */
function section(c: Collector, path: string, raw: unknown): Record<string, unknown> {
  if (raw === undefined) {
    c.add(path, 'missing', 'warn', 'Absent. Every field below takes its authored default.', raw)
    return {}
  }
  if (!isObject(raw)) {
    c.add(path, 'type', 'warn', 'Expected an object. Every field below takes its authored default.', raw)
    return {}
  }
  return raw
}

function poleAt(c: Collector, i: number, raw: unknown, fallback: SchemaPole): SchemaPole {
  const o = section(c, `poles.${i}`, raw)
  c.unknownKeys(`poles.${i}`, o, ['bearing', 'temperature'])
  return {
    bearing: pickEnum<Compass>(c, `poles.${i}.bearing`, o.bearing, COMPASS, fallback.bearing),
    temperature: pickEnum<PoleTemperature>(
      c,
      `poles.${i}.temperature`,
      o.temperature,
      POLE_TEMPERATURE,
      fallback.temperature,
    ),
  }
}

/**
 * THE POLES, and the one place where clamping is a charter argument rather than a range.
 *
 * `poles[i]` gets rank `i` and rank owns gain, radius, stretch and distance — so a missing
 * entry cannot be "some pole", it has to be the pole of THAT RANK. The authored schema is
 * the source of the per-rank fallback for exactly that reason.
 */
function poles(c: Collector, raw: unknown, defaults: GardenSchema): { poles: SchemaPole[]; error: boolean } {
  // THE DEFAULTS ARE THE CALLER'S, not the authored world's — the bug the corpus test
  // caught. `?fixture=minimal&schema={...}` has to mean "minimal, but", and a missing
  // `poles` array falling back to the AUTHORED three would hand a one-pole garden two
  // extra destinations nobody described. Every other field already honoured `defaults`;
  // this one reached past them, which is exactly the shape of mistake that only shows up
  // when a default is not also the default you are defaulting FROM.
  const fallbacks = defaults.poles.length ? defaults.poles : AUTHORED_SCHEMA.poles
  const rankFallback = (i: number): SchemaPole =>
    fallbacks[i] ?? AUTHORED_SCHEMA.poles[i] ?? AUTHORED_SCHEMA.poles[0]
  if (raw === undefined) {
    c.add('poles', 'missing', 'warn', 'Absent. Using the authored three.', raw, fallbacks.length)
    return { poles: fallbacks.map((p) => ({ ...p })), error: false }
  }
  if (!Array.isArray(raw)) {
    c.add('poles', 'type', 'warn', 'Expected an array of 1–3 poles, ordered by rank.', raw, fallbacks.length)
    return { poles: fallbacks.map((p) => ({ ...p })), error: false }
  }
  if (raw.length === 0) {
    c.add('poles', 'rejected', 'error', ERRORS.noPoles, 0, 1)
    return { poles: [{ ...fallbacks[0] }], error: true }
  }
  let error = false
  let list = raw
  if (raw.length > POLE_COUNT.max) {
    c.add('poles', 'rejected', 'error', ERRORS.tooManyPoles, raw.length, POLE_COUNT.max)
    list = raw.slice(0, POLE_COUNT.max)
    error = true
  }
  return { poles: list.map((p, i) => poleAt(c, i, p, rankFallback(i))), error }
}

// ── The boundary ──────────────────────────────────────────────────────────────

const TOP_KEYS = [
  'schemaVersion',
  'id',
  'title',
  'note',
  'ground',
  'species',
  'groves',
  'grandTree',
  'palette',
  'mood',
  'poles',
]

/**
 * Parse, clamp, reject. Never throws, for any input.
 *
 * `defaults` exists so a fixture can be validated against ITSELF as the fallback — which
 * is what makes "this fixture, with one field corrupted" a meaningful test rather than
 * "this fixture, with one field corrupted, plus every other field snapping back to the
 * authored world". Defaults to the authored schema, which is the shipped behaviour.
 */
export function validateSchema(input: unknown, defaults: GardenSchema = AUTHORED_SCHEMA): ValidationResult {
  const c = new Collector()
  const d = defaults

  if (!isObject(input)) {
    c.add('', 'rejected', 'error', ERRORS.notADescription, input, d.id)
    return { ok: false, schema: cloneSchema(d), issues: c.issues }
  }

  // ── the version gate, which is the one rejection that stops everything ──
  if (input.schemaVersion !== 1) {
    c.add('schemaVersion', 'rejected', 'error', ERRORS.version, input.schemaVersion, 1)
    return { ok: false, schema: cloneSchema(d), issues: c.issues }
  }

  c.unknownKeys('', input, TOP_KEYS)

  const ground = section(c, 'ground', input.ground)
  c.unknownKeys('ground', ground, ['cover', 'regionScale'])
  const species = section(c, 'species', input.species)
  c.unknownKeys('species', species, ['grass', 'tufts', 'trees', 'blooms'])
  const groves = section(c, 'groves', input.groves)
  c.unknownKeys('groves', groves, ['character', 'scale', 'corridor'])
  const grandTree = section(c, 'grandTree', input.grandTree)
  c.unknownKeys('grandTree', grandTree, ['present', 'stature'])
  const palette = section(c, 'palette', input.palette)
  c.unknownKeys('palette', palette, ['register', 'accent', 'blooms', 'bloomColour'])
  const mood = section(c, 'mood', input.mood)
  c.unknownKeys('mood', mood, ['air', 'sky'])

  const p = poles(c, input.poles, d)

  // `note` is the only optional field, so absence is not an issue — it is the normal case.
  let note: string | undefined
  if (input.note !== undefined) {
    note = pickText(c, 'note', input.note, d.note ?? '', NOTE_MAX)
    if (note === '') note = undefined
  }

  const schema: GardenSchema = {
    schemaVersion: 1,
    id: pickId(c, input.id, d.id),
    title: pickText(c, 'title', input.title, d.title, TITLE_MAX),
    ...(note !== undefined ? { note } : {}),
    ground: {
      cover: pickEnum<Cover>(c, 'ground.cover', ground.cover, COVER, d.ground.cover),
      regionScale: pickNumber(c, 'ground.regionScale', ground.regionScale),
    },
    species: {
      grass: pickNumber(c, 'species.grass', species.grass),
      tufts: pickNumber(c, 'species.tufts', species.tufts),
      trees: pickNumber(c, 'species.trees', species.trees),
      blooms: pickNumber(c, 'species.blooms', species.blooms),
    },
    groves: {
      character: pickEnum<GroveCharacter>(c, 'groves.character', groves.character, GROVE_CHARACTER, d.groves.character),
      scale: pickNumber(c, 'groves.scale', groves.scale),
      corridor: pickBoolean(c, 'groves.corridor', groves.corridor, d.groves.corridor),
    },
    grandTree: {
      present: pickBoolean(c, 'grandTree.present', grandTree.present, d.grandTree.present),
      stature: pickEnum<Stature>(c, 'grandTree.stature', grandTree.stature, STATURE, d.grandTree.stature),
    },
    palette: {
      register: pickEnum<FoliageRegister>(
        c,
        'palette.register',
        palette.register,
        FOLIAGE_REGISTER,
        d.palette.register,
      ),
      accent: pickEnum<BloomAccent>(c, 'palette.accent', palette.accent, BLOOM_ACCENT, d.palette.accent),
      blooms: pickEnum<BloomFrequency>(c, 'palette.blooms', palette.blooms, BLOOM_FREQUENCY, d.palette.blooms),
      bloomColour: pickEnum<BloomColour>(c, 'palette.bloomColour', palette.bloomColour, BLOOM_COLOUR, d.palette.bloomColour),
    },
    mood: {
      air: pickEnum<AirRegister>(c, 'mood.air', mood.air, AIR_REGISTER, d.mood.air),
      sky: pickEnum<SkyRegister>(c, 'mood.sky', mood.sky, SKY_REGISTER, d.mood.sky),
    },
    poles: p.poles,
  }

  return { ok: !p.error, schema, issues: c.issues }
}

/**
 * Canonical JSON: keys in schema order, not in insertion order. Two schemas that are
 * equal serialise identically, which is what makes the round-trip property testable and
 * what lets `__garden.info()` report a digest a human can compare by eye.
 */
export function serializeSchema(s: GardenSchema): string {
  const ordered: Record<string, unknown> = {
    schemaVersion: s.schemaVersion,
    id: s.id,
    title: s.title,
  }
  if (s.note !== undefined) ordered.note = s.note
  ordered.ground = { cover: s.ground.cover, regionScale: s.ground.regionScale }
  ordered.species = {
    grass: s.species.grass,
    tufts: s.species.tufts,
    trees: s.species.trees,
    blooms: s.species.blooms,
  }
  ordered.groves = { character: s.groves.character, scale: s.groves.scale, corridor: s.groves.corridor }
  ordered.grandTree = { present: s.grandTree.present, stature: s.grandTree.stature }
  ordered.palette = { register: s.palette.register, accent: s.palette.accent, blooms: s.palette.blooms, bloomColour: s.palette.bloomColour }
  ordered.mood = { air: s.mood.air, sky: s.mood.sky }
  ordered.poles = s.poles.map((p) => ({ bearing: p.bearing, temperature: p.temperature }))
  return JSON.stringify(ordered)
}

/** Parse a JSON string through the boundary. A syntax error is an ordinary issue, not an
 *  exception — the caller of this function is, eventually, a language model. */
export function parseSchema(json: string, defaults: GardenSchema = AUTHORED_SCHEMA): ValidationResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch (e) {
    return {
      ok: false,
      schema: cloneSchema(defaults),
      issues: [
        {
          path: '',
          kind: 'rejected',
          severity: 'error',
          message: `Not JSON: ${(e as Error).message}`,
          used: defaults.id,
        },
      ],
    }
  }
  return validateSchema(parsed, defaults)
}

/** One line per issue, for the console and for the harness log. */
export function formatIssues(issues: readonly Issue[]): string {
  return issues
    .map((i) => {
      const where = i.path === '' ? '(document)' : i.path
      const got = i.got === undefined ? '' : ` got=${JSON.stringify(i.got)}`
      const used = i.used === undefined ? '' : ` used=${JSON.stringify(i.used)}`
      return `  ${i.severity === 'error' ? '✗' : '·'} ${where} [${i.kind}] ${i.message}${got}${used}`
    })
    .join('\n')
}
