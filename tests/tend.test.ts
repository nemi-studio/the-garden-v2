/**
 * TENDING — the minimal-diff law, the patch, and the twelve sentences.
 *
 * Three layers, and they are three different claims:
 *
 *   1. `applyPatch` / `diffFields` — the law as a CONSTRUCTION. Property tests over seeded
 *      corruptions: whatever a patch is, the fields it does not name come back bit-identical.
 *      No model, no network, no corpus. If this layer holds, the law cannot be broken by an
 *      answer; it can only be broken by an answer that names the wrong fields.
 *   2. THE ENDPOINT — that the construction is actually on the path a request takes, with
 *      the patch format constrained, the current garden as the validator's defaults, the
 *      floor applied to the revision, and the seed carried through.
 *   3. THE CORPUS — twelve recorded sentences with expected-changed-field assertions. This
 *      is the layer that tests the gardener's JUDGEMENT, and it is the only one that needs
 *      a recording to exist.
 *
 * Layer 3 is skipped with a loud message when the corpus has not been recorded, because a
 * suite that fails for the absence of a recording teaches people to ignore it — and layers
 * 1 and 2 are exactly the layers that do not need one.
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { applyPatch, diffFields, patchFromChanges, revisionReach, PATCHABLE } from '../src/world/patch.ts'
import { applyGardenFloor } from '../src/world/floor.ts'
import { validateSchema, serializeSchema } from '../src/world/validation.ts'
import { AUTHORED_SCHEMA, RANGES, type GardenSchema } from '../src/world/schema.ts'
import { PATCH_SCHEMA, PROMPT_BANDS, PROMPT_GRASS } from '../src/gardener/gardenerPrompt.ts'
import { FLOOR_LIVE_MARKS, GROUND_MARKS, RS_GRID, groundMarksAt, isUsableWavelength } from '../src/world/floor.ts'
import { handleGardenRequest, PROSE_SEED, __resetLimiter } from '../api/garden.ts'
import { RECORDINGS, TEND_RECORDINGS, answerOf, assertRequest, mockTender, patchOf, patchingGardener } from './gardener/mock.ts'
import { TENDS, type TendBase } from './gardener/tends.ts'
import { decodeGarden } from '../src/world/share.ts'

const SEED = 'a-fresh-country'

// ── 1 · the law as a construction ─────────────────────────────────────────────

/** A deterministic small-int stream. Same generator the validation fuzz uses. */
function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

const base = (): GardenSchema =>
  validateSchema({
    ...AUTHORED_SCHEMA,
    id: 'a-garden',
    ground: { cover: 'sparse', regionScale: 1.1 },
    species: { grass: 0.7, tufts: 0.5, trees: 0.9, blooms: 0.3 },
  }).schema

test('a patch that names nothing changes nothing — bit-identical, every field', () => {
  const b = base()
  for (const patch of [{}, null, undefined, [], 'nonsense', 42, { unknown: 1 }, { ground: { cover: 'lush' } }]) {
    const out = applyPatch(b, patch)
    assert.deepEqual(diffFields(b, out), [], `a patch of ${JSON.stringify(patch)} moved something`)
    assert.equal(serializeSchema(out), serializeSchema(b))
  }
})

test('a patch names one field and exactly one field moves', () => {
  const b = base()
  const out = applyPatch(b, { 'species.blooms': 1.2 })
  assert.deepEqual(diffFields(b, out), ['species.blooms'])
  // The trees, by name, because that is the sentence the law is written in.
  assert.equal(out.species.trees, b.species.trees)
  assert.equal(out.groves.character, b.groves.character)
  assert.equal(out.ground.regionScale, b.ground.regionScale)
})

test('every field the patch FORMAT can name is a field applyPatch reads, and vice versa', () => {
  const named = PATCH_SCHEMA.properties.changes.items.properties.field.enum
  assert.deepEqual([...named].sort(), [...PATCHABLE].sort())
})

test('THE PATCH FORMAT HAS NO OPTIONAL FIELDS AT ALL, and that is why it compiles', () => {
  // Two live 400s are behind this assertion and neither was findable by reading:
  //   · 25 optional keys → "too many optional parameters (limit: 24)"
  //   · 19 optional keys → "Schema is too complex" / "Grammar compilation timed out"
  // An object with N optional keys is a grammar over every ordered subset of N keys.
  // OPTIONALITY is the expense, not size — so the shape that ships has none.
  const walk = (node: any, path: string): void => {
    if (!node || typeof node !== 'object') return
    if (node.type === 'object' && node.properties) {
      const keys = Object.keys(node.properties)
      const required = node.required ?? []
      const optional = keys.filter((k) => !required.includes(k))
      assert.deepEqual(optional, [], `${path || 'the patch'} has optional keys: ${optional.join(', ')}`)
      for (const k of keys) walk(node.properties[k], `${path}.${k}`)
    }
    if (node.type === 'array') walk(node.items, `${path}[]`)
  }
  walk(PATCH_SCHEMA, '')
})

test('the wire form coerces by path, and passes through what it cannot read', () => {
  assert.deepEqual(patchFromChanges({ changes: [{ field: 'species.blooms', value: '1.1' }] }), {
    'species.blooms': 1.1,
  })
  assert.deepEqual(patchFromChanges({ changes: [{ field: 'groves.corridor', value: 'false' }] }), {
    'groves.corridor': false,
  })
  assert.deepEqual(patchFromChanges({ changes: [{ field: 'poles', value: 'n:warm-gold, e:cold-blue' }] }), {
    poles: [
      { bearing: 'n', temperature: 'warm-gold' },
      { bearing: 'e', temperature: 'cold-blue' },
    ],
  })
  // An unreadable number is handed on as text rather than dropped, so the boundary sees it,
  // falls back to the value the garden already had, and SAYS SO.
  assert.deepEqual(patchFromChanges({ changes: [{ field: 'species.grass', value: 'lots' }] }), {
    'species.grass': 'lots',
  })
  // A field that is not the gardener's is not a field.
  assert.deepEqual(patchFromChanges({ changes: [{ field: 'id', value: 'x' }] }), {})
  for (const junk of [null, 42, 'x', {}, { changes: 'no' }, { changes: [null, 7] }]) {
    assert.deepEqual(patchFromChanges(junk), {})
  }
})

test('`id` is not patchable — a garden keeps its name while it is tended', () => {
  const b = base()
  const out = applyPatch(b, { id: 'somewhere-else', title: 'a new line', note: 'said' })
  assert.equal(out.id, b.id)
  assert.deepEqual(diffFields(b, out), ['title', 'note'])
})

test('2000 seeded patch corruptions: never throw, and never move an unnamed field', () => {
  const b = base()
  const r = rng(0x7e4d)
  const values = [0, 1, -1, 1e9, NaN, Infinity, '', 'lush', 'nonsense', true, false, null, {}, [], [{ bearing: 'n' }]]
  const keys = [
    ...PATCHABLE,
    'id',
    'schemaVersion',
    'made-up',
    'ground',
    'species.invented',
    '__proto__',
    'constructor',
  ]

  for (let i = 0; i < 2000; i++) {
    const k = keys[Math.floor(r() * keys.length)]
    const v = values[Math.floor(r() * values.length)]
    const patch: Record<string, unknown> = { [k]: v }

    const out = applyPatch(b, patch)
    const moved = diffFields(b, out)
    // Everything that moved must be the path this patch named, and it must be patchable.
    for (const path of moved) {
      assert.ok(PATCHABLE.includes(path) || path.startsWith('poles'), `patch ${JSON.stringify(patch)} moved the unpatchable ${path}`)
      assert.ok(
        path === k || (k === 'poles' && path.startsWith('poles')),
        `patch ${JSON.stringify(patch)} named ${k} and moved ${path}`,
      )
    }
    // And whatever came out still validates against itself, cleanly.
    const again = validateSchema(out, b)
    assert.equal(validateSchema(again.schema, b).issues.length, 0)
  }
})

test('the validator falls back to the GARDEN YOU ARE IN, not to the authored world', () => {
  const b = base()
  // A patch that sets a nonsense cover. The fallback must be `sparse` — this garden's —
  // and not `meadow`, the authored default. A revision that degraded toward the shipped
  // world would silently re-describe a garden nobody re-described.
  const merged = applyPatch(b, { 'ground.cover': 'chartreuse' })
  const v = validateSchema(merged, b)
  assert.equal(v.schema.ground.cover, 'sparse')
  assert.notEqual(v.schema.ground.cover, AUTHORED_SCHEMA.ground.cover)
  assert.ok(v.issues.some((i) => i.path === 'ground.cover'))
})

test('revisionReach tells the engine which layers a revision can possibly reach', () => {
  const b = base()
  const air = applyPatch(b, { 'mood.air': 'misted' })
  assert.deepEqual(revisionReach(b, air), { ground: false, flora: false, grand: false, colour: false, air: true, none: false })

  const colour = applyPatch(b, { 'palette.register': 'teal-cool' })
  assert.equal(revisionReach(b, colour).colour, true)
  assert.equal(revisionReach(b, colour).ground, false)

  const blooms = applyPatch(b, { 'species.blooms': 1.2 })
  assert.equal(revisionReach(b, blooms).flora, true)
  assert.equal(revisionReach(b, blooms).ground, false)

  const cover = applyPatch(b, { 'ground.cover': 'lush' })
  assert.equal(revisionReach(b, cover).ground, true)
  assert.equal(revisionReach(b, cover).flora, true, 'the density field reaches the flora layer too')

  assert.equal(revisionReach(b, applyPatch(b, { title: 'x' })).none, true)
})

// ── 2 · the endpoint ──────────────────────────────────────────────────────────

const post = (body: unknown): Request =>
  new Request('https://x/api/garden', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 200)}` },
    body: JSON.stringify(body),
  })

const deps = (fetch: typeof globalThis.fetch) => ({ fetch, apiKey: 'k', now: () => 1_000_000 })

test('a body with a schema is a TEND: the patch format is required and the diff is reported', async () => {
  __resetLimiter()
  const b = base()
  const res = await handleGardenRequest(
    post({ prose: 'More flowers.', schema: b, seed: SEED }),
    deps(patchingGardener([['species.blooms', '1.1'], ['note', 'More flowers.']])),
  )
  const body = (await res.json()) as any
  assert.equal(res.status, 200)
  assert.equal(body.ok, true)
  assert.deepEqual(body.changed, ['note', 'species.blooms'])
  assert.equal(body.schema.species.trees, b.species.trees)
  assert.equal(body.seed, SEED, 'a tend must grow on the country it was said in')
  // And the link it returns is the link for that garden on that seed.
  const back = decodeGarden(body.share)
  assert.ok(back.ok)
  assert.equal(back.garden.seed, SEED)
  assert.equal(back.garden.schema.species.blooms, body.schema.species.blooms)
})

/**
 * A gardener that answers with a fixed patch AND hands back the request it was given, so a
 * test can read what actually went on the wire rather than what was meant to.
 */
function spyingGardener(changes: ReadonlyArray<readonly [string, string]>) {
  const seen: Array<ReturnType<typeof assertRequest>> = []
  const fetch = (async (i: any, init: any) => {
    seen.push(assertRequest(String(i), init))
    return new Response(
      JSON.stringify({
        id: 'msg_x',
        type: 'message',
        role: 'assistant',
        content: [{ type: 'text', text: JSON.stringify({ changes: changes.map(([field, value]) => ({ field, value })) }) }],
        stop_reason: 'end_turn',
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
  }) as typeof globalThis.fetch
  return { fetch, seen }
}

const PATCH: ReadonlyArray<readonly [string, string]> = [['note', 'Put the light behind me.']]

test('A FACING REACHES THE USER TURN, as the four compass points a sentence can name', async () => {
  __resetLimiter()
  const spy = spyingGardener(PATCH)
  // Due north — the shipped entry facing rounds here, so this is the direction a visit
  // opens looking down.
  await handleGardenRequest(
    post({ prose: 'Put the light behind me.', schema: base(), seed: SEED, facing: 0 }),
    deps(spy.fetch),
  )
  assert.equal(spy.seen.length, 1)
  assert.deepEqual(spy.seen[0].standing, { ahead: 'n', behind: 's', left: 'w', right: 'e' })
})

test('no facing means no block — every client before today, and every tool in tools/', async () => {
  __resetLimiter()
  const spy = spyingGardener(PATCH)
  await handleGardenRequest(post({ prose: 'Put the light behind me.', schema: base(), seed: SEED }), deps(spy.fetch))
  assert.equal(spy.seen[0].standing, null, 'a request that named no facing was sent one anyway')
})

test('a facing that is not a number is not a facing, and is never a default north', async () => {
  __resetLimiter()
  // The untrusted-input rule, at the endpoint rather than at the unit: this arrives from a
  // rig over a network and `facingFrom` is the only thing between it and the prompt.
  for (const facing of ['nw', null, {}, [0], 'NaN']) {
    const spy = spyingGardener(PATCH)
    await handleGardenRequest(
      post({ prose: 'Put the light behind me.', schema: base(), seed: SEED, facing }),
      deps(spy.fetch),
    )
    assert.equal(spy.seen[0].standing, null, `facing ${JSON.stringify(facing)} produced a block`)
  }
})

test('LAWS §20: A FACING REACHES THE PROMPT AND NOTHING ELSE — not the schema, not the link', async () => {
  __resetLimiter()
  // The load-bearing test of the whole change. Two identical tends, one of them carrying a
  // facing, answered with the identical patch: every byte the endpoint RETURNS must match.
  // If a facing ever reached the schema, the floor or the codec, the share strings diverge
  // here — and a garden would have started recording where somebody was standing, which is
  // the line §20 draws and the thing B was held to avoid.
  const withFacing = spyingGardener(PATCH)
  const a = await handleGardenRequest(
    post({ prose: 'Put the light behind me.', schema: base(), seed: SEED, facing: 2.5 }),
    deps(withFacing.fetch),
  )
  __resetLimiter()
  const without = spyingGardener(PATCH)
  const b = await handleGardenRequest(
    post({ prose: 'Put the light behind me.', schema: base(), seed: SEED }),
    deps(without.fetch),
  )
  const [ja, jb] = [(await a.json()) as any, (await b.json()) as any]

  assert.notEqual(withFacing.seen[0].standing, null, 'the facing never reached the prompt at all')
  assert.equal(without.seen[0].standing, null)
  assert.equal(ja.share, jb.share, 'the facing changed the share link')
  assert.deepEqual(ja.schema, jb.schema, 'the facing changed the garden')
  assert.equal(ja.seed, jb.seed)
  assert.deepEqual(ja.changed, jb.changed)
})

test('a GROW carries no standing block, whatever the body says', async () => {
  __resetLimiter()
  const rec = RECORDINGS.get('the-path-home')
  if (!rec) return
  // A grow has nobody standing in anything. `assertRequest` throws on a standing block in a
  // grow, so this passing IS the assertion.
  const res = await handleGardenRequest(post({ prose: rec.prompt, facing: 1.2 }), deps(mockTender()))
  assert.equal(((await res.json()) as any).ok, true)
})

test('a body with no schema is a GROW, and Phase 3B\'s response is unchanged', async () => {
  __resetLimiter()
  const rec = RECORDINGS.get('the-path-home')
  if (!rec) return
  const res = await handleGardenRequest(post({ prose: rec.prompt }), deps(mockTender()))
  const body = (await res.json()) as any
  assert.equal(body.ok, true)
  assert.equal(body.seed, PROSE_SEED)
  assert.equal(body.changed, undefined, 'a grow has no diff — everything moved')
})

test('the floor is applied to a REVISION exactly as it is to a garden', async () => {
  __resetLimiter()
  // A garden that is fine, tended into a state that is not: all the grass taken away.
  const b = base()
  const res = await handleGardenRequest(
    post({ prose: 'No grass at all.', schema: b, seed: SEED }),
    deps(patchingGardener([['species.grass', '0']])),
  )
  const body = (await res.json()) as any
  assert.equal(body.ok, true)
  assert.ok(body.schema.species.grass > 0, 'the floor did not hold on a revision')
  assert.ok(
    body.notes.some((n: any) => n.path === 'species.grass'),
    'the floor moved something and did not say so',
  )
})

test('a revision that would empty the world is floored, and the floor is idempotent under tending', async () => {
  __resetLimiter()
  const b = base()
  let current = b
  for (let i = 0; i < 3; i++) {
    const res = await handleGardenRequest(
      post({ prose: 'Emptier.', schema: current, seed: SEED }),
      deps(patchingGardener([['ground.cover', 'bare'], ['ground.regionScale', '2.5'], ['species.grass', '0.05']])),
    )
    const body = (await res.json()) as any
    assert.equal(body.ok, true)
    current = body.schema
    assert.ok(isUsableWavelength(current.ground.cover, current.ground.regionScale))
    assert.ok(applyGardenFloor(current).clear, 'a floored revision must re-floor to itself')
  }
})

test('a malformed patch cannot damage the garden it was said to', async () => {
  __resetLimiter()
  const b = base()
  for (const junk of [
    [['ground.cover', 'purple'], ['ground.regionScale', 'wide']],
    [['poles', 'three']],
    [['species.grass', 'lots']],
    [],
  ]) {
    const res = await handleGardenRequest(post({ prose: 'x', schema: b, seed: SEED }), deps(patchingGardener(junk)))
    const body = (await res.json()) as any
    assert.equal(body.ok, true, `a junk patch refused the garden: ${JSON.stringify(junk)}`)
    // Whatever it did, it produced a legal garden that still validates clean.
    assert.equal(validateSchema(body.schema).issues.length, 0)
    assert.ok(body.schema.poles.length >= 1)
  }
})

// ── 3 · the corpus ────────────────────────────────────────────────────────────

/** Resolve a tend's starting garden — a recorded generation, or the result of another tend
 *  (which is how the REPEAT case is expressed without a special path). */
function gardenFor(b: TendBase, depth = 0): GardenSchema | null {
  assert.ok(depth < 8, 'a tend base cycle')
  if ('garden' in b) {
    const rec = RECORDINGS.get(b.garden)
    if (!rec) return null
    const v = validateSchema({ ...(answerOf(rec) as object), schemaVersion: 1 })
    return applyGardenFloor(v.schema).schema
  }
  const t = TENDS.find((x) => x.id === b.tend)
  assert.ok(t, `no tend named ${b.tend}`)
  const from = gardenFor(t.base, depth + 1)
  const rec = TEND_RECORDINGS.get(t.id)
  if (!from || !rec) return null
  const merged = applyPatch(from, patchFromChanges(patchOf(rec)))
  const v = validateSchema({ ...merged, schemaVersion: 1 }, from)
  return applyGardenFloor(v.schema).schema
}

const RECORDED = TEND_RECORDINGS.size > 0

test('the tend corpus is recorded — and says whether it is live or authored', { skip: !RECORDED && 'no tend corpus recorded yet (node tools/record.mjs --live --tends)' }, () => {
  for (const t of TENDS) {
    const rec = TEND_RECORDINGS.get(t.id)
    assert.ok(rec, `no recording for tend "${t.id}"`)
    assert.equal(rec.said.trim(), t.said.trim())
    assert.ok(rec.source === 'live' || rec.source === 'authored')
  }
})

test('THE MINIMAL-DIFF LAW, over the corpus: only the fields the sentence is about', { skip: !RECORDED && 'no tend corpus recorded yet' }, async () => {
  for (const t of TENDS) {
    const from = gardenFor(t.base)
    const rec = TEND_RECORDINGS.get(t.id)
    if (!from || !rec) continue

    __resetLimiter()
    const res = await handleGardenRequest(post({ prose: t.said, schema: from, seed: SEED }), deps(mockTender()))
    const body = (await res.json()) as any
    assert.equal(body.ok, true, `"${t.said}" was refused`)

    // The two prose lines are outside the law: the gardener is TOLD to keep the note as
    // the sentence that last shaped the garden.
    const moved: string[] = body.changed.filter((p: string) => p !== 'title' && p !== 'note')
    const allowed = new Set(t.mayChange)
    const stray = moved.filter((p) => !allowed.has(p))
    assert.deepEqual(
      stray,
      [],
      `"${t.said}" moved ${stray.join(', ')} — not something that sentence is about.\n` +
        `  what it is for: ${t.forWhat}\n  it moved: ${moved.join(', ') || '(nothing)'}`,
    )
    for (const must of t.mustChange) {
      assert.ok(moved.includes(must), `"${t.said}" did not move ${must} — it moved ${moved.join(', ') || '(nothing)'}`)
    }
  }
})

test('every revision in the corpus is a legal, planted, shareable garden', { skip: !RECORDED && 'no tend corpus recorded yet' }, async () => {
  for (const t of TENDS) {
    const from = gardenFor(t.base)
    const rec = TEND_RECORDINGS.get(t.id)
    if (!from || !rec) continue
    __resetLimiter()
    const res = await handleGardenRequest(post({ prose: t.said, schema: from, seed: SEED }), deps(mockTender()))
    const body = (await res.json()) as any
    const s: GardenSchema = body.schema
    assert.equal(validateSchema(s).issues.length, 0, `${t.id} did not validate clean`)
    assert.ok(applyGardenFloor(s).clear, `${t.id} came back below the garden floor`)
    const back = decodeGarden(body.share)
    assert.ok(back.ok, `${t.id} could not be shared`)
    assert.equal(serializeSchema(back.garden.schema), serializeSchema(s), `${t.id}'s link is not its garden`)
  }
})

test('SAID TWICE, THE GARDEN MOVES TWICE — and never re-proposes a refused wavelength', { skip: !RECORDED && 'no tend corpus recorded yet' }, () => {
  const first = TENDS.find((t) => t.id === 'emptier')!
  const second = TENDS.find((t) => t.id === 'emptier-again')!
  const a = gardenFor(first.base)
  const b = gardenFor({ tend: 'emptier' })
  const c = gardenFor({ tend: 'emptier-again' })
  if (!a || !b || !c) return

  assert.notDeepEqual(diffFields(a, b), [], '"emptier still" did nothing the first time')
  const movedAgain = diffFields(b, c).filter((p) => p !== 'title' && p !== 'note')
  assert.notDeepEqual(movedAgain, [], '"emptier still" did nothing the second time — the gardener is stuck')

  // And neither answer walked back into the dead zone. The RAW patch is what is checked:
  // a value the floor rescued would pass a check on the floored schema and be exactly the
  // failure this test exists for.
  for (const id of ['emptier', 'emptier-again']) {
    const t = TENDS.find((x) => x.id === id)!
    const from = gardenFor(t.base)!
    const raw = applyPatch(from, patchFromChanges(patchOf(TEND_RECORDINGS.get(id)!)))
    const rs = validateSchema({ ...raw, schemaVersion: 1 }, from).schema
    assert.ok(
      isUsableWavelength(rs.ground.cover, rs.ground.regionScale),
      `"${t.said}" proposed ${rs.ground.cover}/${rs.ground.regionScale}, which plants nothing — ` +
        'the prompt taught the nominal world again',
    )
  }
})

// ── the prompt's transcription of the measured world ──────────────────────────

test("the prompt's regionScale bands are the world's — every edge plants, every outside does not", () => {
  for (const [cover, [lo, hi]] of Object.entries(PROMPT_BANDS)) {
    assert.ok(GROUND_MARKS[cover as keyof typeof GROUND_MARKS], `the prompt names a cover that does not exist: ${cover}`)
    assert.ok(
      isUsableWavelength(cover as any, lo),
      `the prompt teaches ${cover} from ${lo}, and ${lo} plants nothing`,
    )
    assert.ok(
      isUsableWavelength(cover as any, hi),
      `the prompt teaches ${cover} up to ${hi}, and ${hi} plants nothing`,
    )
    // And the band is TIGHT: the measured grid point just outside each edge must fail, or
    // the prompt is teaching a range narrower than the world and costing gardens for
    // nothing.
    const below = [...RS_GRID].reverse().find((v) => v < lo)
    const above = RS_GRID.find((v) => v > hi)
    if (below !== undefined) {
      assert.equal(isUsableWavelength(cover as any, below), false, `${cover} at ${below} plants, so the band starts too high`)
    }
    if (above !== undefined) {
      assert.equal(isUsableWavelength(cover as any, above), false, `${cover} at ${above} plants, so the band ends too low`)
    }
  }
  assert.equal(Object.keys(PROMPT_BANDS).length, Object.keys(GROUND_MARKS).length, 'a cover has no band')
  // The ranges the schema admits are wider than the bands, and that is the point: the
  // validator still accepts them, the prompt just stops proposing them.
  assert.ok(RANGES['ground.regionScale'].lo < Math.min(...Object.values(PROMPT_BANDS).map((b) => b[0])))
})

test("the prompt's grass rule clears the floor at EVERY measured wavelength in EVERY band", () => {
  // The second half of the joint floor property, and the half the first live run of v2
  // proved was missing: bands taught, wavelengths legal, and two gardens still rescued
  // because the grass asked for was less than that wavelength could carry.
  //
  // This walks the whole measured grid rather than the band edges. "Nearly enough" is what
  // a rule reasoned toward looks like, and the measurement is right here.
  const [innerLo, innerHi] = PROMPT_GRASS.inner
  let checked = 0
  for (const [cover, [lo, hi]] of Object.entries(PROMPT_BANDS)) {
    for (const rs of RS_GRID) {
      if (rs < lo || rs > hi) continue
      const inner = rs >= innerLo && rs <= innerHi
      const taught = inner ? PROMPT_GRASS.grassInner : PROMPT_GRASS.grassOuter
      const marks = groundMarksAt(cover as any, rs) * taught
      assert.ok(
        marks >= FLOOR_LIVE_MARKS,
        `${cover} at regionScale ${rs}: the prompt teaches grass >= ${taught}, which plants ` +
          `${Math.round(marks)} against a floor of ${FLOOR_LIVE_MARKS}. The rule is not enough there.`,
      )
      checked++
    }
  }
  assert.ok(checked > 50, `only ${checked} wavelengths checked — the grid or the bands moved`)
})
