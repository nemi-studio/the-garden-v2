/**
 * THE GARDENER — the prompt as an artifact, and the corpus as evidence.
 *
 * Four groups of claims:
 *
 *   1. THE PROMPT IS BOUND TO THE SCHEMA WITHOUT IMPORTING IT. Every stop the prompt names
 *      is a stop `schema.ts` declares, and every stop `schema.ts` declares is named by the
 *      prompt. This is the coupling `gardenerPrompt.ts` deliberately refuses to express as
 *      an import (see its header), checked here instead — which is also the only form of
 *      the coupling that can catch a stop the prompt FORGOT.
 *   2. THE PROMPT DOES NOT ASK FOR WHAT IT DOES NOT OWN. The seven fields SCHEMA.md §3 cut
 *      must not appear in the response schema.
 *   3. THE CORPUS COVERS THE CONTRACT. Every enum stop appears in at least one recorded
 *      answer; a stop that stops appearing fails a test naming it.
 *   4. EVERY RECORDED GARDEN SURVIVES THE WHOLE PIPELINE — validate → floor → encode →
 *      decode → validate — unchanged, and plants a garden.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  GARDENER_MODEL,
  GARDENER_PROMPT_VERSION,
  GARDENER_SYSTEM,
  PATCH_SCHEMA,
  PROMPT_STANDING,
  PROMPT_STOPS,
  RESPONSE_SCHEMA,
  tendTurn,
  userTurn,
} from '../src/gardener/gardenerPrompt.ts'
import { standingFrom } from '../src/world/facing.ts'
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
  AUTHORED_SCHEMA,
  type GardenSchema,
} from '../src/world/schema.ts'
import { formatIssues, serializeSchema, validateSchema } from '../src/world/validation.ts'
import { applyGardenFloor, expectedGroundMarks, FLOOR_LIVE_MARKS, FLOOR_TUFTS, groundMarksAt, isUsableWavelength } from '../src/world/floor.ts'
import { decodeGarden, encodeGarden } from '../src/world/share.ts'
import { CORPUS, CORPUS_IDS } from './gardener/corpus.ts'
import { RECORDINGS, TEND_RECORDINGS, answerOf, patchOf } from './gardener/mock.ts'
import { TENDS, type TendBase } from './gardener/tends.ts'
import { applyPatch, patchFromChanges } from '../src/world/patch.ts'

/**
 * EVERY GARDEN THE GARDENER HAS SAID, grown or tended, settled through the same boundary.
 *
 * Phase 3B's coverage claim read the generation corpus alone, which was the whole corpus.
 * Phase 4 has a second one, and a revision is an answer like any other — `light-behind` and
 * `one-light` are the only two things in either corpus that deliberately move a bearing, so
 * a coverage claim that could not see them would declare a gap the corpus does not have.
 */
function gardensSaid(): GardenSchema[] {
  const out: GardenSchema[] = []
  const byTend = new Map<string, GardenSchema>()
  for (const r of RECORDINGS.values()) {
    out.push(applyGardenFloor(validateSchema({ ...(answerOf(r) as object), schemaVersion: 1 }).schema).schema)
  }
  const from = (b: TendBase): GardenSchema | null => {
    if ('garden' in b) {
      const rec = RECORDINGS.get(b.garden)
      return rec ? applyGardenFloor(validateSchema({ ...(answerOf(rec) as object), schemaVersion: 1 }).schema).schema : null
    }
    return byTend.get(b.tend) ?? null
  }
  for (const t of TENDS) {
    const rec = TEND_RECORDINGS.get(t.id)
    const base = from(t.base)
    if (!rec || !base) continue
    const merged = applyPatch(base, patchFromChanges(patchOf(rec)))
    const settled = applyGardenFloor(validateSchema({ ...merged, schemaVersion: 1 }, base).schema).schema
    byTend.set(t.id, settled)
    out.push(settled)
  }
  return out
}

const SEED = 'the-garden-v2'

// ── 1 · the prompt is bound to the schema, in both directions ─────────────────

const BINDINGS: ReadonlyArray<[keyof typeof PROMPT_STOPS, readonly string[]]> = [
  ['cover', COVER],
  ['groveCharacter', GROVE_CHARACTER],
  ['stature', STATURE],
  ['foliageRegister', FOLIAGE_REGISTER],
  ['bloomAccent', BLOOM_ACCENT],
  // Added 2026-08-19. Its absence was noticed while wiring the facing and handed over rather
  // than fixed; it is fixed here because the colour lane is about to add a stop to this very
  // table, and an unbound table is exactly how a stop ships that no sentence can reach.
  ['bloomColour', BLOOM_COLOUR],
  ['bloomFrequency', BLOOM_FREQUENCY],
  ['airRegister', AIR_REGISTER],
  ['skyRegister', SKY_REGISTER],
  ['compass', COMPASS],
  ['poleTemperature', POLE_TEMPERATURE],
]

test('the prompt names every stop the schema declares, and no others', () => {
  for (const [key, stops] of BINDINGS) {
    const named = PROMPT_STOPS[key] as readonly string[]
    for (const s of stops) {
      assert.ok(named.includes(s), `schema.ts declares "${s}" for ${key} and the prompt does not name it`)
    }
    for (const s of named) {
      assert.ok(stops.includes(s), `the prompt names "${s}" for ${key} and schema.ts does not declare it`)
    }
    // Order too: the prompt presents these as a scale, and a reordered scale is a
    // differently-taught scale even when the set is the same.
    assert.deepEqual(named, stops, `${key} is named in a different order than it is declared`)
  }
})

test('every stop appears in the prompt TEXT, not only in the transcription table', () => {
  // PROMPT_STOPS exists so the test does not have to parse English. But a table that
  // agreed with the schema while the prose it sits beside did not would be the same
  // silent failure one level down.
  for (const [, stops] of BINDINGS) {
    for (const s of stops) {
      assert.ok(GARDENER_SYSTEM.includes(`"${s}"`), `the prompt text never mentions "${s}"`)
    }
  }
})

test('the response schema names every stop, and constrains every enum', () => {
  const p = RESPONSE_SCHEMA.properties
  const enums: Record<string, readonly string[]> = {
    'ground.cover': p.ground.properties.cover.enum,
    'groves.character': p.groves.properties.character.enum,
    'grandTree.stature': p.grandTree.properties.stature.enum,
    'palette.register': p.palette.properties.register.enum,
    'palette.accent': p.palette.properties.accent.enum,
    'palette.blooms': p.palette.properties.blooms.enum,
    'mood.air': p.mood.properties.air.enum,
    'mood.sky': p.mood.properties.sky.enum,
    'poles[].bearing': p.poles.items.properties.bearing.enum,
    'poles[].temperature': p.poles.items.properties.temperature.enum,
  }
  const expected: Record<string, readonly string[]> = {
    'ground.cover': COVER,
    'groves.character': GROVE_CHARACTER,
    'grandTree.stature': STATURE,
    'palette.register': FOLIAGE_REGISTER,
    'palette.accent': BLOOM_ACCENT,
    'palette.blooms': BLOOM_FREQUENCY,
    'mood.air': AIR_REGISTER,
    'mood.sky': SKY_REGISTER,
    'poles[].bearing': COMPASS,
    'poles[].temperature': POLE_TEMPERATURE,
  }
  for (const k of Object.keys(expected)) {
    assert.deepEqual(enums[k], expected[k], `${k} in the response schema does not match schema.ts`)
  }
})

test('the ranges the prompt states are the ranges the schema enforces', () => {
  // The prompt teaches "0.4 to 2.5" and "0 to 1.5" in prose. If RANGES ever moved, the
  // prompt would go on teaching the old numbers and the validator would go on clamping —
  // correct, and quietly worse.
  assert.equal(RANGES['ground.regionScale'].lo, 0.4)
  assert.equal(RANGES['ground.regionScale'].hi, 2.5)
  assert.equal(RANGES['groves.scale'].lo, 0.4)
  assert.equal(RANGES['groves.scale'].hi, 2.5)
  for (const k of ['species.grass', 'species.tufts', 'species.trees', 'species.blooms'] as const) {
    assert.equal(RANGES[k].lo, 0)
    assert.equal(RANGES[k].hi, 1.5)
  }
  assert.ok(GARDENER_SYSTEM.includes('0.4 to 2.5'))
  assert.ok(GARDENER_SYSTEM.includes('0 to 1.5'))
})

// ── 2 · the prompt does not ask for what it does not own ──────────────────────

test('SCHEMA.md §3: the seven cut fields are absent from the response schema', () => {
  const flat = JSON.stringify(RESPONSE_SCHEMA)
  for (const forbidden of [
    'PerTile',
    'brightness',
    'gain',
    'duskLength',
    'pacing',
    'entryPhase',
    'saturation',
    'lightness',
    'relief',
    'roughness',
    'octaves',
    'noRim',
    'position',
    'coordinate',
    'seed',
    'spawn',
    'schemaVersion',
  ]) {
    assert.ok(!flat.includes(forbidden), `the response schema mentions "${forbidden}"`)
  }
})

test('the prompt states what is NOT the gardener’s, in its own voice', () => {
  // Not a style check. A model told only what to fill invents the rest; a model told what
  // it does not own does not. If this section is ever deleted the corpus will still pass,
  // and the first live garden with a `fountain` field will be the notice.
  assert.ok(GARDENER_SYSTEM.includes('# WHAT IS NOT YOURS'))
  for (const claim of ['How bright a light is', 'Where anything stands', 'The time of day', 'Exact colours', 'The land itself', 'How many of anything', 'Weather']) {
    assert.ok(GARDENER_SYSTEM.includes(claim), `the prompt no longer says: ${claim}`)
  }
})

test('the prompt teaches the garden floor, and teaches it as planting rather than absence', () => {
  assert.ok(GARDENER_SYSTEM.includes('SPARSENESS MEANS SPARSE PLANTING, NEVER ABSENCE'))
  assert.ok(GARDENER_SYSTEM.includes('You still plant a garden'))
  // The prompt's own numeric advice must be ABOVE the floor, or the prompt is teaching the
  // model to produce gardens the floor will then have to move.
  assert.ok(GARDENER_SYSTEM.includes('never set "grass" below 0.2'.replace('never', 'never')) || GARDENER_SYSTEM.includes('below 0.2'))
  assert.ok(0.2 * groundMarksAt('sparse', 1) >= FLOOR_LIVE_MARKS, 'the prompt advises a grass value below the floor on sparse ground')
  assert.ok(GARDENER_SYSTEM.includes('at least 0.3'))
  assert.ok(0.3 >= FLOOR_TUFTS, 'the prompt advises a tuft value below the floor')
})

test('the user turn carries the description and nothing else', () => {
  const t = userTurn('a quiet place')
  assert.ok(t.includes('<description>\na quiet place\n</description>'))
  // The system prompt is the cached prefix; the user turn is the only thing that changes
  // per request. If the prompt text ever leaked into the user turn the cache would miss
  // every time and nobody would notice except the bill.
  assert.ok(t.length < 400)
})

test('THE FOUR DIRECTIONS THE PROMPT TEACHES ARE THE FOUR THE BLOCK CARRIES', () => {
  // The transcription binding, in both directions, exactly as `PROMPT_STOPS` is bound. The
  // prompt imports nothing, so `standingFrom`'s keys and the names taught in the system text
  // are two independent lists that have to agree — and the drift that matters is silent:
  // rename `left` and the prompt goes on teaching a line the block no longer carries, every
  // "on my left" is answered off a missing value, and nothing fails.
  const produced = Object.keys(standingFrom(0)).sort()
  assert.deepEqual([...PROMPT_STANDING].sort(), produced, 'PROMPT_STANDING and standingFrom disagree')
  for (const dir of PROMPT_STANDING) {
    assert.ok(GARDENER_SYSTEM.includes(dir), `the prompt text never mentions "${dir}"`)
  }
})

test('the prompt teaches the standing block as a lookup, and teaches its absence too', () => {
  assert.ok(GARDENER_SYSTEM.includes('<standing>'), 'the prompt never shows the block it will be sent')
  assert.ok(GARDENER_SYSTEM.includes('READ THE BEARING OFF IT'))
  // The half that keeps every client that sends no facing honest — which is every tool in
  // `tools/`, every recorded fixture, and every request this endpoint served before today.
  assert.ok(GARDENER_SYSTEM.includes('If there is no "standing" block'))
  // And the half that keeps LAWS §20 on the right side of the line: a bearing is sayable, a
  // place is not, and the prompt has to refuse the second in its own voice.
  assert.ok(GARDENER_SYSTEM.includes('NOTHING ABOUT WHERE THEY ARE STANDING'))
  assert.ok(GARDENER_SYSTEM.includes('more trees here'), 'the prompt does not name the sentence it must decline')
})

test('the tend turn carries the block only when there is a facing to carry', () => {
  const bare = tendTurn('{}', 'Put the light behind me.')
  assert.ok(!bare.includes('<standing>'), 'a tend with no facing invented one')
  assert.ok(bare.includes('<said>\nPut the light behind me.\n</said>'))

  const stood = tendTurn('{}', 'Put the light behind me.', standingFrom(0))
  assert.ok(stood.includes('<standing>\nahead   n\nbehind  s\nleft    w\nright   e\n</standing>'))
  // The sentence still arrives last. The model reads the garden, then where they are stood,
  // then what they said — and what they said is the thing it answers.
  assert.ok(stood.indexOf('<standing>') < stood.indexOf('<said>'))
})

test('the artifact is versioned, and the version is a string a fixture can carry', () => {
  assert.match(GARDENER_PROMPT_VERSION, /^\d+[a-z]?\.\d+$/)
  assert.equal(typeof GARDENER_MODEL, 'string')
  assert.ok(GARDENER_MODEL.length > 0)
})

/**
 * ── THE BUNDLE GATE'S CANARIES, AND WHY THEY NEED A TEST OF THEIR OWN ────────
 *
 * `tools/nokeys.mjs` fails the build if the gardener prompt reaches the client bundle.
 * This module lives under `src/`, so nothing structural keeps it out — it stays out only
 * because no client module imports it, and the gate is what turns that belief into a check.
 *
 * THE GATE GREPS FOR PROSE, NOT FOR NAMES, and it has to. `GARDENER_SYSTEM` and
 * `RESPONSE_SCHEMA` are identifiers, and the build minifies identifiers to single letters
 * before they reach `dist/` — measured by importing each export from a client file and
 * building: `GARDENER_SYSTEM` was caught on its first line, while `RESPONSE_SCHEMA` and
 * `PATCH_SCHEMA` both SHIPPED their field guide with the gate green. So one canary per half
 * of the module, each made of CONTENT, which minification cannot touch because it is data.
 *
 * WHICH MAKES THE GATE COUPLED TO THREE EXACT SENTENCES IN THIS FILE'S SUBJECT. Reword any
 * of them and the gate stops matching — and it does not fail when it stops matching, it
 * just goes quiet, which is the worst way for a gate to end. A green build would then mean
 * "nothing was checked" while reading as "nothing was found".
 *
 * So the coupling is asserted from both ends: the strings are still in the prompt, and the
 * gate still greps for exactly them. Reword the prompt and this fails loudly; weaken the
 * gate and this fails loudly. Neither can drift quietly past the other.
 */
const GATE_CANARIES: ReadonlyArray<{ readonly half: string; readonly text: string; readonly source: () => string }> = [
  { half: 'GARDENER_SYSTEM', text: 'You are the gardener', source: () => GARDENER_SYSTEM },
  {
    half: 'RESPONSE_SCHEMA',
    text: 'lowercase hyphenated slug naming this garden',
    source: () => JSON.stringify(RESPONSE_SCHEMA),
  },
  {
    half: 'PATCH_SCHEMA',
    text: 'One entry per field this sentence changes',
    source: () => JSON.stringify(PATCH_SCHEMA),
  },
]

test('the bundle gate’s canaries are still the words this prompt actually uses', () => {
  for (const c of GATE_CANARIES) {
    assert.ok(
      c.source().includes(c.text),
      `${c.half} no longer contains "${c.text}".\n` +
        '    tools/nokeys.mjs greps the built bundle for that exact string to prove the prompt\n' +
        '    did not reach the client. Reworded here, the gate matches nothing and passes every\n' +
        '    build in silence. Update BOTH — the pattern in tools/nokeys.mjs and this list.',
    )
  }
})

test('and tools/nokeys.mjs still greps for exactly those strings', async () => {
  // Read rather than imported: `nokeys.mjs` runs its `main()` at module scope, so importing
  // it would run the gate instead of inspecting it. The text is what needs checking anyway.
  const { readFile } = await import('node:fs/promises')
  const gate = await readFile(new URL('../tools/nokeys.mjs', import.meta.url), 'utf8')

  for (const c of GATE_CANARIES) {
    assert.ok(
      gate.includes(c.text),
      `tools/nokeys.mjs no longer greps for "${c.text}" (${c.half}).\n` +
        '    That half of the prompt can now reach the client bundle with the build green.',
    )
  }

  // And the pattern is actually wired into the gate rather than sitting in a comment.
  assert.match(gate, /name: 'gardener prompt in the client graph'/)
})

// ── 3 · the corpus covers the contract ────────────────────────────────────────

test('there is a recording for every corpus prompt, and nothing else', () => {
  assert.equal(CORPUS.length, 13)
  assert.deepEqual([...RECORDINGS.keys()], [...CORPUS_IDS])
  for (const r of RECORDINGS.values()) {
    const c = CORPUS.find((x) => x.id === r.id)!
    assert.equal(r.prompt, c.prose, `${r.id}: the recording's prompt is not the corpus prompt`)
    assert.equal(r.promptVersion, GARDENER_PROMPT_VERSION, `${r.id} was recorded against prompt ${r.promptVersion}, this build is ${GARDENER_PROMPT_VERSION}`)
    assert.ok(r.forWhat.length > 20, `${r.id} does not say what it is for`)
  }
})

test('THE CORPUS IS AUTHORED, NOT LIVE — and that bounds what it is evidence about', () => {
  // Stated as a test rather than left in a comment, because it is the single most
  // important caveat in this lane. An authored recording is evidence about the ENDPOINT,
  // the VALIDATOR, the FLOOR, the CODEC and every gate that reads a response — none of
  // which can tell where the response came from. It is NOT evidence about what the model
  // actually says.
  //
  // When `tools/record.mjs --live` runs with a key, every fixture flips to `"live"` and
  // this test becomes the one that says so. Until then it is a standing declaration.
  const sources = new Set([...RECORDINGS.values()].map((r) => r.source))
  for (const s of sources) assert.ok(s === 'authored' || s === 'live', `unknown source "${s}"`)
  if (sources.has('authored')) {
    assert.ok(
      [...RECORDINGS.values()].every((r) => r.recordedAt === null || r.source === 'live'),
      'an authored recording carries a recordedAt, which would read as a live capture',
    )
  }
})

/**
 * COVERAGE GAPS THE LIVE CORPUS HAS, DECLARED RATHER THAN TOLERATED.
 *
 * The twelve prompts were chosen so that, between them, they reach every stop of every
 * enum. That was a property of the AUTHORED recordings, which is to say a property of a set
 * of answers written to satisfy this test. Replacing them with what the model actually says
 * is what turned it into a real measurement — and the first real measurement found a hole.
 *
 * `blooms: frequent` — no live answer picks it. The five stops are a scale
 * (none/rare/occasional/frequent/abundant) and the model reaches for the middle for an
 * ordinary garden and the top for `flowering-hedge-maze`; nothing in the twelve prompts
 * describes a garden that is *notably* flowered without being *emphatically* so, which is
 * the sentence `frequent` is the answer to.
 *
 * This is a loss of TEST POWER, not a bug: nothing renders wrong, and `tests/share.test.ts`
 * still exercises the stop across the wire in both directions. What is lost is that no
 * end-to-end gate now boots a `frequent` garden. Closing it means adding a thirteenth
 * prompt, which is a decision about the standing regression surface (GARDENER.md §5.1) and
 * a model call, so it is declared here and reported rather than taken unilaterally.
 *
 * THE TEST STILL FAILS ON A NEW GAP. That is the whole point of declaring them: a hole that
 * is written down is a decision, and a hole that is merely tolerated is a hole nobody will
 * notice widening.
 */
const KNOWN_COVERAGE_GAPS: readonly string[] = []

test('every enum stop appears in at least one recorded answer, or is a declared gap', () => {
  const seen: Record<string, Set<string>> = {
    cover: new Set(),
    groveCharacter: new Set(),
    stature: new Set(),
    register: new Set(),
    accent: new Set(),
    bloomFrequency: new Set(),
    bloomColour: new Set(),
    air: new Set(),
    sky: new Set(),
    bearing: new Set(),
    temperature: new Set(),
  }
  const poleCounts = new Set<number>()
  const grand = new Set<boolean>()
  const corridor = new Set<boolean>()
  // EVERY GARDEN THE GARDENER MADE, grown or tended (Phase 4). A revision is an answer
  // like any other and reaches stops a first description did not: `light-behind` and
  // `one-light` are the only things in either corpus that move a bearing on purpose.
  for (const s of gardensSaid()) {
    seen.cover.add(s.ground.cover)
    seen.groveCharacter.add(s.groves.character)
    seen.stature.add(s.grandTree.stature)
    seen.register.add(s.palette.register)
    seen.accent.add(s.palette.accent)
    seen.bloomFrequency.add(s.palette.blooms)
    seen.bloomColour.add(s.palette.bloomColour)
    seen.air.add(s.mood.air)
    seen.sky.add(s.mood.sky)
    for (const p of s.poles) {
      seen.bearing.add(p.bearing)
      seen.temperature.add(p.temperature)
    }
    poleCounts.add(s.poles.length)
    grand.add(s.grandTree.present)
    corridor.add(s.groves.corridor)
  }
  const missing = (name: string, want: readonly string[], got: Set<string>) =>
    want.filter((w) => !got.has(w)).map((w) => `${name}:${w}`)
  const gaps = [
    ...missing('cover', COVER, seen.cover),
    ...missing('groveCharacter', GROVE_CHARACTER, seen.groveCharacter),
    ...missing('stature', STATURE, seen.stature),
    ...missing('register', FOLIAGE_REGISTER, seen.register),
    // ADDED WITH THE RANGE LANE. `BLOOM_COLOUR` was the one enum with no coverage row at
    // all, so a stop added to it was never required to be REACHED by a recording — the
    // 2026-08-18 `golden` finding's exact shape, one table over. (The facing lane closed
    // the other half of the same hole by adding it to BINDINGS, which requires it to be
    // NAMED by the prompt. Named and reached are different claims and this is the second.)
    ...missing('bloomColour', BLOOM_COLOUR, seen.bloomColour),
    ...missing('accent', BLOOM_ACCENT, seen.accent),
    ...missing('blooms', BLOOM_FREQUENCY, seen.bloomFrequency),
    ...missing('air', AIR_REGISTER, seen.air),
    ...missing('sky', SKY_REGISTER, seen.sky),
    ...missing('bearing', COMPASS, seen.bearing),
    ...missing('temperature', POLE_TEMPERATURE, seen.temperature),
  ]
  assert.deepEqual(
    gaps.sort(),
    [...KNOWN_COVERAGE_GAPS].sort(),
    `corpus coverage changed. Now unreached: ${gaps.join(', ') || '(none)'}. ` +
      `Declared: ${KNOWN_COVERAGE_GAPS.join(', ') || '(none)'}.`,
  )
  assert.deepEqual([...poleCounts].sort(), [1, 2, 3], 'the corpus does not exercise all three pole hierarchies')
  assert.deepEqual([...grand].sort(), [false, true], 'the corpus does not exercise the landmark both ways')
  assert.deepEqual([...corridor].sort(), [false, true], 'the corpus does not exercise the corridor both ways')
})

// ── 4 · every recorded garden survives the whole pipeline ─────────────────────

/** validate → floor → encode → decode → validate. What the endpoint does, and then what a
 *  link does, run back to back. */
function pipeline(raw: unknown): { schema: GardenSchema; floored: GardenSchema; back: GardenSchema } {
  const v = validateSchema({ ...(raw as object), schemaVersion: 1 })
  assert.equal(v.ok, true, `validation refused: ${formatIssues(v.issues)}`)
  const f = applyGardenFloor(v.schema)
  const d = decodeGarden(encodeGarden({ schema: f.schema, seed: SEED }))
  assert.ok(d.ok, `decode failed: ${d.ok ? '' : d.reason}`)
  const again = validateSchema(d.garden.schema)
  assert.equal(again.issues.length, 0, `a shared garden did not re-validate clean: ${formatIssues(again.issues)}`)
  return { schema: v.schema, floored: f.schema, back: d.garden.schema }
}

test('every recorded garden survives validate → floor → encode → decode → validate', () => {
  for (const r of RECORDINGS.values()) {
    const { floored, back } = pipeline(answerOf(r))
    assert.equal(serializeSchema(back), serializeSchema(floored), `${r.id} did not survive the wire`)
  }
})

test('every recorded garden is above the floor once floored', () => {
  for (const r of RECORDINGS.values()) {
    const { floored: s } = pipeline(answerOf(r))
    assert.ok(
      isUsableWavelength(s.ground.cover, s.ground.regionScale),
      `${r.id}: regionScale ${s.ground.regionScale} is unusable on ${s.ground.cover} ground`,
    )
    const marks = expectedGroundMarks(s)
    assert.ok(marks >= FLOOR_LIVE_MARKS - 1e-6, `${r.id}: ${Math.round(marks)} live marks < ${FLOOR_LIVE_MARKS}`)
    const treesPossible = (s.groves.character !== 'none' || s.groves.corridor) && s.species.trees > 0
    assert.ok(treesPossible || s.species.tufts >= FLOOR_TUFTS - 1e-9, `${r.id}: nothing stands`)
  }
})

test('THE EMPTINESS PROMPT STILL PLANTS A GARDEN', () => {
  // The lane's own instruction, as one test. The claim is NOT that the model behaved —
  // that is what `tools/smoke.mjs` is for. The claim is that whatever comes back, what
  // opens is a garden. So the assertion is on the OUTPUT of the pipeline.
  const r = RECORDINGS.get('bare-empty-silent')!
  const raw = validateSchema({ ...(answerOf(r) as object), schemaVersion: 1 }).schema
  const s = applyGardenFloor(raw).schema

  assert.ok(expectedGroundMarks(s) >= FLOOR_LIVE_MARKS, 'the emptiness prompt opened on unplanted ground')
  assert.ok(isUsableWavelength(s.ground.cover, s.ground.regionScale))
  assert.ok(s.groves.character !== 'none' || s.groves.corridor || s.species.trees > 0 || s.species.tufts >= FLOOR_TUFTS)
})

/**
 * ── PHASE 4 · THE VACUITY GUARD MOVED, AND WHY ───────────────────────────────
 *
 * Phase 3B asserted that the RECORDED answer to the emptiness prompt broke the floor
 * somewhere, on the grounds that a floor test whose input already clears the floor is a
 * test of nothing (LAWS §7's failure mode). It was the right guard and it has now fired for
 * the right reason: against prompt `4.1` the live answer to *"nothing grows here"* is
 * `bare`/1.1 with `grass: 0.4`, which is a legally sparse garden, and the floor has nothing
 * to do.
 *
 * That is the prompt getting better rather than the floor getting weaker — and the two do
 * need telling apart, so the guard is not deleted, it is MOVED off the corpus and onto an
 * answer written to be as empty as the response schema allows. The floor's teeth are now
 * proven by something no prompt improvement can quietly take away.
 */
test('and the floor still has teeth — proven on the emptiest answer the schema admits', () => {
  const emptiest = validateSchema({
    ...AUTHORED_SCHEMA,
    id: 'nothing-at-all',
    ground: { cover: 'bare', regionScale: 2.5 },
    species: { grass: 0, tufts: 0, trees: 0, blooms: 0 },
    groves: { character: 'none', scale: 1, corridor: false },
    grandTree: { present: false, stature: 'tall' },
  }).schema

  assert.ok(expectedGroundMarks(emptiest) < FLOOR_LIVE_MARKS, 'the emptiest legal schema is not empty')
  const result = applyGardenFloor(emptiest)
  assert.equal(result.clear, false, 'the floor did not fire on a world with nothing in it')
  const s = result.schema
  assert.ok(expectedGroundMarks(s) >= FLOOR_LIVE_MARKS)
  assert.ok(isUsableWavelength(s.ground.cover, s.ground.regionScale))
  assert.ok(s.species.tufts >= FLOOR_TUFTS, 'nothing stands')
  // And every one of the three rules said what it did.
  assert.deepEqual(
    result.issues.map((i) => i.path).sort(),
    ['ground.regionScale', 'species.grass', 'species.tufts'],
  )
})

test('the contradictory prompt yields a legal, planted garden rather than an error', () => {
  const r = RECORDINGS.get('dense-forest-no-trees')!
  const { floored: s } = pipeline(answerOf(r))
  // THE CLAIM IS THAT THE CONTRADICTION RESOLVED TO A GARDEN, not that it resolved the way
  // one particular answer resolved it. "A dense forest with no trees" has no right answer:
  // the authored recording kept `groves: dense` and set `trees: 0`; the live model chose
  // `groves: none` and expressed the density through `lush` ground and `tufts: 1.5`. Both
  // are defensible readings, and pinning either one would make this a test of the fixture.
  assert.equal(s.species.trees, 0, 'the answer resolved the contradiction by inventing trees')
  assert.ok(s.species.tufts >= FLOOR_TUFTS, 'nothing stands in a forest with no trees')
  assert.ok(isUsableWavelength(s.ground.cover, s.ground.regionScale))
  assert.ok(expectedGroundMarks(s) >= FLOOR_LIVE_MARKS, 'a forest with nothing growing in it')
})

test('every recorded garden has an id that is already a slug', () => {
  for (const r of RECORDINGS.values()) {
    const doc = answerOf(r) as { id: string }
    const v = validateSchema({ ...(doc as object), schemaVersion: 1 })
    assert.equal(v.schema.id, doc.id, `${r.id}: the id was normalised, so the model produced a non-slug`)
    /**
     * A RECORDING IS A RECORD OF WHAT THE MODEL SAID, and the schema it said it in has a date.
     *
     * These files hold a VERBATIM API response — the garden is a JSON string inside the model's
     * own reply — so a field added after the recording was made is absent from every one of
     * them, forever, and no edit here would be anything but falsifying a record. `palette.bloomColour`
     * is the first field to land after this corpus was captured and it will not be the last.
     *
     * So `missing` is excluded and NOTHING ELSE IS. That is the whole distinction the exclusion
     * rests on: a missing field is the validator saying *this recording predates that field*,
     * which is true and expected; every other issue — a malformed value, an out-of-range number,
     * an invented key — is the model getting something WRONG, which is what this test is for and
     * which no age can excuse.
     */
    const wrong = v.issues.filter((i) => i.kind !== 'missing')
    assert.equal(wrong.length, 0, `${r.id}: ${formatIssues(wrong)}`)
  }
})

test('every recorded garden carries the prose back as its note, so a world traces to its sentence', () => {
  for (const r of RECORDINGS.values()) {
    const doc = answerOf(r) as { note?: string }
    assert.equal(typeof doc.note, 'string')
    assert.equal(doc.note, r.prompt, `${r.id}: the note is not the description`)
  }
})

test('every recorded garden fits in a link', () => {
  for (const r of RECORDINGS.values()) {
    const { floored } = pipeline(answerOf(r))
    const url = `https://example.com/#g=${encodeGarden({ schema: floored, seed: SEED })}`
    assert.ok(url.length < 900, `${r.id} makes a ${url.length}-character link`)
  }
})
