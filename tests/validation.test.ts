/**
 * THE TRUST BOUNDARY, tested as a boundary.
 *
 * Three claims, in the order SCHEMA.md §4 makes them:
 *   1. it never throws, for anything;
 *   2. every valid schema round-trips through JSON unchanged;
 *   3. whatever comes out of it validates clean — which is the property that lets every
 *      line of code downstream assume its input is a `GardenSchema`.
 *
 * Run with `npm test` (node --test; the TypeScript is stripped natively).
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  formatIssues,
  parseSchema,
  serializeSchema,
  validateSchema,
  type Issue,
} from '../src/world/validation.ts'
import { AUTHORED_SCHEMA, POLE_COUNT, RANGES, type GardenSchema, type RangeKey } from '../src/world/schema.ts'
import { FIXTURES, FIXTURE_IDS } from '../src/world/fixtures.ts'
import { corrupt, NON_SCHEMAS, validSchema } from './gen.ts'

const VALID_N = 500
const CORRUPT_N = 2000

const errors = (issues: readonly Issue[]) => issues.filter((i) => i.severity === 'error')
const at = (issues: readonly Issue[], path: string) => issues.filter((i) => i.path === path)

// ── 1 · it never throws ───────────────────────────────────────────────────────

test('validateSchema never throws, for anything at all', () => {
  for (const x of NON_SCHEMAS) {
    const r = validateSchema(x)
    assert.equal(typeof r.schema, 'object')
    assert.equal(r.schema.schemaVersion, 1)
  }
})

test('a cyclic object is an input, not an exception', () => {
  const cyclic: Record<string, unknown> = { schemaVersion: 1, id: 'cyclic' }
  cyclic.self = cyclic
  const r = validateSchema(cyclic)
  assert.equal(r.schema.id, 'cyclic')
  // The cycle arrives as an unknown field; the Issue must still be serialisable, because a
  // diagnostic that can throw when you log it is not a diagnostic.
  assert.doesNotThrow(() => JSON.stringify(r.issues))
  assert.doesNotThrow(() => formatIssues(r.issues))
})

test('parseSchema turns a syntax error into an issue, not an exception', () => {
  const r = parseSchema('{"schemaVersion": 1, "id": "trunc')
  assert.equal(r.ok, false)
  assert.equal(r.issues.length, 1)
  assert.equal(r.issues[0].kind, 'rejected')
  // ...and still hands back a world.
  assert.equal(r.schema.id, AUTHORED_SCHEMA.id)
})

// ── 2 · round-trip ────────────────────────────────────────────────────────────

test(`every field round-trips: ${VALID_N} random valid schemas survive JSON unchanged`, () => {
  for (let i = 0; i < VALID_N; i++) {
    const s = validSchema(`round-trip:${i}`)
    const r = validateSchema(JSON.parse(JSON.stringify(s)))
    assert.equal(errors(r.issues).length, 0, `errors on valid schema ${i}: ${formatIssues(r.issues)}`)
    assert.equal(r.issues.length, 0, `issues on valid schema ${i}: ${formatIssues(r.issues)}`)
    assert.deepEqual(r.schema, s, `round-trip changed schema ${i}`)
    assert.equal(serializeSchema(r.schema), serializeSchema(s))
  }
})

test('serialisation is canonical: key order does not change the digest', () => {
  const s = validSchema('canonical')
  const shuffled = JSON.parse(
    JSON.stringify({
      poles: s.poles,
      mood: s.mood,
      palette: s.palette,
      grandTree: s.grandTree,
      groves: s.groves,
      species: s.species,
      ground: s.ground,
      title: s.title,
      id: s.id,
      schemaVersion: s.schemaVersion,
      ...(s.note !== undefined ? { note: s.note } : {}),
    }),
  )
  assert.equal(serializeSchema(validateSchema(shuffled).schema), serializeSchema(s))
})

// ── 3 · clamp, with a reason ──────────────────────────────────────────────────

const RANGE_KEYS = Object.keys(RANGES) as RangeKey[]

test('every numeric field clamps to its range and says what it used', () => {
  for (const key of RANGE_KEYS) {
    const [section, field] = key.split('.') as [keyof GardenSchema, string]
    const { lo, hi } = RANGES[key]
    for (const [given, expected] of [
      [lo - 1000, lo],
      [hi + 1000, hi],
    ] as const) {
      const input = JSON.parse(JSON.stringify(AUTHORED_SCHEMA))
      input[section][field] = given
      const r = validateSchema(input)
      const issue = at(r.issues, key)[0]
      assert.ok(issue, `no issue raised for ${key} = ${given}`)
      assert.equal(issue.kind, 'range')
      assert.equal(issue.got, given)
      assert.equal(issue.used, expected)
      assert.equal((r.schema[section] as Record<string, number>)[field], expected)
      // A clamp is a WARNING. A clamped schema is a working schema.
      assert.equal(r.ok, true)
    }
  }
})

test('a malformed field falls back to the authored default, not to zero', () => {
  const input = JSON.parse(JSON.stringify(AUTHORED_SCHEMA))
  input.species.trees = 'lots'
  const r = validateSchema(input)
  assert.equal(r.schema.species.trees, RANGES['species.trees'].authored)
  assert.equal(at(r.issues, 'species.trees')[0].kind, 'type')
})

test('degradation is deterministic: the same malformed input yields the same world', () => {
  // Built twice rather than cloned through JSON, because `JSON.stringify` turns NaN into
  // null and the two are different inputs — the diagnostics would differ for a real
  // reason and the test would be asserting something it does not mean.
  const junk = () => ({ schemaVersion: 1, id: 'junk', species: { grass: 'yes', trees: NaN }, poles: 'three' })
  const a = validateSchema(junk())
  const b = validateSchema(junk())
  assert.equal(serializeSchema(a.schema), serializeSchema(b.schema))
  assert.deepEqual(a.issues, b.issues)
})

test('an invented field is ignored AND reported', () => {
  const input = JSON.parse(JSON.stringify(AUTHORED_SCHEMA))
  input.weather = 'light rain'
  input.ground.fertility = 0.8
  const r = validateSchema(input)
  assert.equal(at(r.issues, 'weather')[0].kind, 'unknown')
  assert.equal(at(r.issues, 'ground.fertility')[0].kind, 'unknown')
  assert.ok(!('weather' in r.schema))
  assert.ok(!('fertility' in r.schema.ground))
})

// ── 4 · the three rejections ──────────────────────────────────────────────────

test('LOOK §3: an empty poles array is refused and clamped UP to one destination', () => {
  const input = { ...JSON.parse(JSON.stringify(AUTHORED_SCHEMA)), poles: [] }
  const r = validateSchema(input)
  assert.equal(r.ok, false)
  assert.equal(r.schema.poles.length, 1)
  assert.match(at(r.issues, 'poles')[0].message, /destination/)
})

test('LOOK §3: a fourth pole has no rank, so it is truncated', () => {
  const p = { bearing: 'n', temperature: 'warm-gold' }
  const input = { ...JSON.parse(JSON.stringify(AUTHORED_SCHEMA)), poles: [p, p, p, p, p] }
  const r = validateSchema(input)
  assert.equal(r.ok, false)
  assert.equal(r.schema.poles.length, POLE_COUNT.max)
})

test('an unknown schemaVersion is refused WHOLE, not merged field by field', () => {
  const r = validateSchema({ ...JSON.parse(JSON.stringify(AUTHORED_SCHEMA)), schemaVersion: 2, id: 'from-the-future' })
  assert.equal(r.ok, false)
  assert.equal(r.issues.length, 1)
  // Nothing from the future document survived — not even the parts that looked fine.
  assert.equal(r.schema.id, AUTHORED_SCHEMA.id)
})

// ── 5 · idempotence — THE property that makes it a boundary ───────────────────

test(`${CORRUPT_N} seeded corruptions: never throw, and always produce a schema that validates clean`, () => {
  const seen = new Set<string>()
  for (let i = 0; i < CORRUPT_N; i++) {
    const base = validSchema(`corrupt-base:${i}`)
    const { kind, value } = corrupt(`corrupt:${i}`, base)
    seen.add(kind)
    const first = validateSchema(value)
    const second = validateSchema(first.schema)
    assert.equal(
      second.issues.length,
      0,
      `corruption "${kind}" (#${i}) produced a schema that does not re-validate clean:\n${formatIssues(second.issues)}`,
    )
    assert.equal(second.ok, true)
    assert.deepEqual(second.schema, first.schema, `corruption "${kind}" (#${i}) is not a fixed point`)
  }
  // The vocabulary must actually have been exercised, or this test is 2,000 runs of one case.
  assert.ok(seen.size >= 10, `only ${seen.size} corruption kinds exercised`)
})

test('non-schemas are also fixed points', () => {
  for (const x of NON_SCHEMAS) {
    const first = validateSchema(x)
    const second = validateSchema(first.schema)
    assert.equal(second.issues.length, 0, `${String(x)} → ${formatIssues(second.issues)}`)
  }
})

// ── 6 · the id is a filename before it is anything else ───────────────────────

test('an id is normalised to a slug, deterministically and idempotently', () => {
  for (const [given, expected] of [
    ['A Sparse Meadow', 'a-sparse-meadow'],
    ['  spaces  ', 'spaces'],
    ['emoji🌿garden', 'emoji-garden'],
    ['../../etc/passwd', 'etc-passwd'],
    ['already-a-slug', 'already-a-slug'],
  ]) {
    const r = validateSchema({ ...JSON.parse(JSON.stringify(AUTHORED_SCHEMA)), id: given })
    assert.equal(r.schema.id, expected, `id "${given}"`)
    assert.equal(validateSchema(r.schema).issues.length, 0)
  }
})

test('an id that slugs to nothing falls back rather than becoming ""', () => {
  const r = validateSchema({ ...JSON.parse(JSON.stringify(AUTHORED_SCHEMA)), id: '🌿🌿🌿' })
  assert.equal(r.schema.id, AUTHORED_SCHEMA.id)
})

// ── 7 · the corpus ────────────────────────────────────────────────────────────

test('all six fixtures validate clean — a fixture that does not is a bug in the fixture', () => {
  assert.equal(FIXTURE_IDS.length, 6)
  for (const id of FIXTURE_IDS) {
    const r = validateSchema(FIXTURES[id].schema)
    assert.equal(r.issues.length, 0, `${id}: ${formatIssues(r.issues)}`)
    assert.equal(r.schema.id, id, `fixture key "${id}" does not match its schema id "${r.schema.id}"`)
  }
})

test('a partial description is validated against the fixture it names, not against the authored world', () => {
  // `?fixture=minimal&schema={...}` has to mean "minimal, but" — validating the fragment
  // against the authored default instead would snap every unstated field back to a garden
  // the caller did not ask for.
  const minimal = FIXTURES.minimal.schema
  const r = validateSchema({ schemaVersion: 1, id: 'minimal-but-flowered' }, minimal)
  assert.equal(r.schema.ground.cover, minimal.ground.cover)
  assert.equal(r.schema.poles.length, minimal.poles.length)
  assert.equal(r.schema.id, 'minimal-but-flowered')
})
