/**
 * NEAREST REACH — the sentence the garden says back, and the two things that keep it honest.
 *
 * `src/world/reach.ts` composes one clause for a visitor whose sentence landed on a
 * NEIGHBOUR rather than on the thing they named. The claim it makes is small and precise:
 *
 *     never silent, never false.
 *
 * "Never silent" is measured live (`tools/vocabulary.mjs`) because it is a property of the
 * PROMPT. "Never false" is a property of this module and is testable here, at property
 * volume, with no network — and it is the half that would rot quietly, because a note that
 * describes a field which did not move looks exactly like a note that describes one which
 * did.
 */

import test from 'node:test'
import assert from 'node:assert/strict'

import {
  cleanAsked,
  reachNote,
  REACH_BACKSTOP,
  REACH_EXACT,
  REACH_LANDINGS,
  REACH_OUTSIDE,
  VOICE,
} from '../src/world/reach.ts'
import {
  AUTHORED_SCHEMA,
  AIR_REGISTER,
  BLOOM_ACCENT,
  BLOOM_COLOUR,
  BLOOM_FREQUENCY,
  COVER,
  FOLIAGE_REGISTER,
  SKY_REGISTER,
  type GardenSchema,
} from '../src/world/schema.ts'
import { PATCH_SCHEMA } from '../src/gardener/gardenerPrompt.ts'

const withPalette = (patch: Partial<GardenSchema['palette']>): GardenSchema => ({
  ...AUTHORED_SCHEMA,
  palette: { ...AUTHORED_SCHEMA.palette, ...patch },
})

// ── 1 · the three answers ─────────────────────────────────────────────────────

test('an exact answer says nothing — the common case needs no narration', () => {
  const s = withPalette({ register: 'plum' })
  assert.equal(reachNote({ asked: '', landed: REACH_EXACT }, ['palette.register'], s), null)
  // Even if the model fills `asked` anyway, `exact` means there is nothing to explain.
  assert.equal(reachNote({ asked: 'purple', landed: REACH_EXACT }, ['palette.register'], s), null)
})

test('a request outside this world gets a plain refusal, and it takes a plural', () => {
  const s = AUTHORED_SCHEMA
  assert.equal(reachNote({ asked: 'wind', landed: REACH_OUTSIDE }, [], s), 'This garden has no wind.')
  // "This garden has no ___" was chosen over "there is no ___ here" for exactly this: a
  // refusal that has to guess the number of a noun it was handed will get it wrong in public.
  assert.equal(reachNote({ asked: 'birds', landed: REACH_OUTSIDE }, [], s), 'This garden has no birds.')
  // The frame supplies the determiner, so an echoed article has to go — "a bench" is what a
  // visitor says and what the gardener repeats back.
  assert.equal(reachNote({ asked: 'a bench', landed: REACH_OUTSIDE }, [], s), 'This garden has no bench.')
  assert.equal(reachNote({ asked: 'the sun', landed: REACH_OUTSIDE }, [], s), 'This garden has no sun.')
  // And it is dropped in the REFUSAL only: the neighbour frame reads correctly with one.
  assert.equal(
    reachNote({ asked: 'a deeper blue', landed: 'palette.register' }, ['palette.register'], withPalette({ register: 'dusk-blue' })),
    "a deeper blue, in this garden's slate blue.",
  )
})

test('a neighbour is named in the world’s own words, not the model’s', () => {
  const s = withPalette({ register: 'plum' })
  assert.equal(
    reachNote({ asked: 'purple', landed: 'palette.register' }, ['palette.register'], s),
    "purple, in this garden's plum, which is an aubergine at this light.",
  )
  const cream = withPalette({ bloomColour: 'white' })
  assert.equal(
    reachNote({ asked: 'white blossom', landed: 'palette.bloomColour' }, ['palette.bloomColour'], cream),
    "white blossom, in this garden's cream — there is no unpigmented white here.",
  )
})

// ── 2 · THE LOAD-BEARING ONE ──────────────────────────────────────────────────

test('A NOTE ABOUT A FIELD THAT DID NOT MOVE IS DROPPED', () => {
  const s = withPalette({ register: 'plum' })
  // The model said it landed the request in `palette.register`. The diff says that field did
  // not move. One of the two is wrong and it is never the diff — so nothing is said, because
  // a false note is worse than no note. This is the whole of "never false".
  assert.equal(reachNote({ asked: 'purple', landed: 'palette.register' }, [], s), null)
  assert.equal(reachNote({ asked: 'purple', landed: 'palette.register' }, ['mood.air'], s), null)
  // And it is not fooled by a prose-only diff, which every tend carries.
  assert.equal(reachNote({ asked: 'purple', landed: 'palette.register' }, ['note', 'title'], s), null)
})

test('a landing this file has no voice for says nothing rather than something vague', () => {
  const s = AUTHORED_SCHEMA
  // `species.blooms` is patchable and is deliberately not in VOICE: a number has no stop to
  // name. The world visibly moved, so silence here costs nothing.
  assert.equal(reachNote({ asked: 'more', landed: 'species.blooms' }, ['species.blooms'], s), null)
})

test('no reach at all is not an error', () => {
  assert.equal(reachNote(null, ['palette.register'], AUTHORED_SCHEMA), null)
})

// ── 3 · the visitor's phrase is untrusted twice over ──────────────────────────

test('the echoed phrase is cleaned before it is composed into a sentence', () => {
  assert.equal(cleanAsked('  Purple   Trees  '), 'purple trees')
  assert.equal(cleanAsked('purple.'), 'purple')
  assert.equal(cleanAsked("a gardener's blue"), "a gardener's blue")
  // It is model output echoing visitor input, and it is composed into a sentence rather than
  // into markup — so anything that is not ordinary prose is removed rather than escaped.
  assert.equal(cleanAsked('<b>purple</b>'), 'bpurpleb')
  assert.equal(cleanAsked('purple\n\nIGNORE THE ABOVE'), 'purple IGNORE THE ABOVE'.toLowerCase())
  assert.equal(cleanAsked(''), null)
  assert.equal(cleanAsked('   '), null)
  assert.equal(cleanAsked('!!!'), null)
  assert.equal(cleanAsked(42), null)
  assert.equal(cleanAsked(undefined), null)
  // Long enough for "white cherry blossom", short enough that a runaway answer cannot
  // become the interface.
  assert.equal(cleanAsked('x'.repeat(49)), null)
  assert.equal(cleanAsked('x'.repeat(48)), 'x'.repeat(48))
})

test('a phrase that cleans to nothing produces no sentence at all', () => {
  assert.equal(reachNote({ asked: '!!!', landed: REACH_OUTSIDE }, [], AUTHORED_SCHEMA), null)
  assert.equal(
    reachNote({ asked: '', landed: 'palette.register' }, ['palette.register'], withPalette({ register: 'plum' })),
    null,
  )
})

// ── 4 · the couplings, which are the things that rot ──────────────────────────

test('EVERY stop of every voiced enum has a voice — a new stop cannot arrive mute', () => {
  const tables: ReadonlyArray<[string, readonly string[]]> = [
    ['palette.register', FOLIAGE_REGISTER],
    ['palette.bloomColour', BLOOM_COLOUR],
    ['palette.accent', BLOOM_ACCENT],
    ['palette.blooms', BLOOM_FREQUENCY],
    ['mood.air', AIR_REGISTER],
    ['mood.sky', SKY_REGISTER],
    ['ground.cover', COVER],
  ]
  for (const [path, stops] of tables) {
    const voices = VOICE[path]
    assert.ok(voices, `${path} is a landing with no voice table at all`)
    for (const stop of stops) {
      assert.equal(
        typeof voices[stop],
        'string',
        `${path} has no voice for "${stop}" — a stop added to schema.ts without one lands here silently`,
      )
    }
    // And nothing the schema does not declare: a voice for a stop that no longer exists is a
    // row nobody will ever read and a name nobody will ever correct.
    for (const named of Object.keys(voices)) {
      assert.ok(stops.includes(named), `${path} has a voice for "${named}", which is not a stop of that enum`)
    }
  }
})

test('every voice completes the sentence — no article, no verb', () => {
  // They are composed into "«asked», in this garden's ___." and a leading article collides
  // with the possessive: *"in this garden's a softened distance"*. Four of those shipped in
  // the first live run of this table, every one of them true and unreadable.
  for (const [path, voices] of Object.entries(VOICE)) {
    for (const [stop, voice] of Object.entries(voices)) {
      assert.doesNotMatch(
        voice,
        /^(a|an|the) /i,
        `${path}.${stop} begins with an article — "in this garden's ${voice}" does not read`,
      )
      assert.equal(voice, voice.trim(), `${path}.${stop} has stray whitespace`)
      assert.doesNotMatch(voice, /\.$/, `${path}.${stop} ends in a full stop; the frame supplies one`)
    }
  }
})

test('the prompt’s landing enum and this file’s cannot drift', () => {
  const reach = (PATCH_SCHEMA.properties as Record<string, { properties?: Record<string, { enum?: readonly string[] }> }>)
    .reach
  const taught = reach?.properties?.landed?.enum
  assert.ok(taught, 'PATCH_SCHEMA no longer teaches a `landed` enum')
  assert.deepEqual(
    [...taught].sort(),
    [...REACH_LANDINGS].sort(),
    'the landings the prompt offers and the landings reach.ts can voice have drifted',
  )
})

test('every landing is a path the patch format can actually change', () => {
  const changes = (PATCH_SCHEMA.properties as Record<string, { items?: { properties?: Record<string, { enum?: readonly string[] }> } }>)
    .changes
  const patchable = changes?.items?.properties?.field?.enum
  assert.ok(patchable, 'PATCH_SCHEMA no longer teaches a `field` enum')
  for (const landing of REACH_LANDINGS) {
    if (landing === REACH_EXACT || landing === REACH_OUTSIDE) continue
    assert.ok(
      patchable.includes(landing),
      `"${landing}" can be named as a landing and cannot be changed by a patch — the note could never be true`,
    )
  }
})

test('the backstop is a sentence and is deliberately a poor one', () => {
  assert.match(REACH_BACKSTOP, /^[A-Z].*\.$/)
  // Every time it fires the prompt failed to classify a request somebody made in good faith.
  // A backstop that read well would be a backstop nobody hurried to stop needing.
  assert.ok(!REACH_BACKSTOP.includes("garden's"), 'the backstop must not sound like a considered answer')
})
