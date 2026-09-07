/**
 * SHORT LINKS — the mint, the resolve, and the promise that sharing never breaks.
 *
 * The gate this file exists for is BYTE-IDENTITY: a payload that goes into the store comes
 * back out of `/g/<id>` unchanged, character for character, and decodes to the same world.
 * Everything else here defends that one claim from a different side.
 *
 * Four standing claims run through all of it:
 *
 *   1. IT NEVER THROWS. Every input — hostile, malformed, oversize, absent — returns a
 *      `Response`. A store that is down is an ANSWER, not an exception.
 *   2. MINTING IS IDEMPOTENT. The id is a pure function of the payload, so the same garden
 *      yields the same link forever and writes one row, not two.
 *   3. THE LONG LINK ALWAYS WINS. Every failure mode is one the client can answer by
 *      copying the canonical URL, so each is asserted to be a clean, reasoned refusal
 *      rather than a hang or a throw.
 *   4. THE STORE HOLDS GARDENS ONLY. A payload that is not a link is refused before it is
 *      written, so the endpoint cannot be used as free storage.
 *
 * The mock is a `fetch` speaking Upstash's REST dialect over a Map, so these exercise the
 * real command construction and the real parsing rather than a stub that resembles them.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { __resetLimits, handleLinkRequest, type LinkDeps } from '../api/link.ts'
import { GARDENER_RAIL, MINT_RAIL } from '../src/rails.ts'
import { decodeGarden, encodeGarden, shortIdFor } from '../src/world/share.ts'
import { validateSchema } from '../src/world/validation.ts'
import { addressFor, addressReady, gardenFromHash, isShortLinkPath, writeAddress } from '../src/entry.ts'
import { redact } from '../src/analytics.ts'

const FIXED_NOW = 1_700_000_000_000
const STORE = { url: 'https://store.invalid', token: 'tok-not-a-real-token' }

/** A real payload, made the way the client makes one. */
function payloadFor(seed = 'the-garden-v2'): string {
  return encodeGarden({ schema: validateSchema({}).schema, seed })
}

/** An Upstash-shaped `fetch` over a Map. Understands the two commands this endpoint sends,
 *  and refuses anything else loudly — a third command appearing here should break a test,
 *  not be silently absorbed. */
function mockStore(initial: Record<string, string> = {}) {
  const rows = new Map<string, string>(Object.entries(initial))
  const calls: string[][] = []
  const fetchImpl = (async (_url: string, init: RequestInit) => {
    const cmd = JSON.parse(String(init.body)) as string[]
    calls.push(cmd)
    const [verb, key, value, mode] = cmd
    if (verb === 'SET') {
      if (mode === 'NX' && rows.has(key)) return jsonResponse({ result: null })
      rows.set(key, value)
      return jsonResponse({ result: 'OK' })
    }
    if (verb === 'GET') return jsonResponse({ result: rows.get(key) ?? null })
    throw new Error(`the mock store was sent an unexpected command: ${verb}`)
  }) as unknown as typeof fetch
  return { fetch: fetchImpl, rows, calls }
}

const jsonResponse = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })

function deps(over: Partial<LinkDeps> = {}): Partial<LinkDeps> {
  return { now: () => FIXED_NOW, store: STORE, ...over }
}

const mintReq = (body: unknown, ip = '203.0.113.7'): Request =>
  new Request('https://garden.invalid/api/link', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

const getReq = (id: string, ip?: string): Request =>
  new Request(`https://garden.invalid/api/link?id=${encodeURIComponent(id)}`, {
    headers: ip ? { 'x-forwarded-for': ip } : {},
  })

// ── the id ──────────────────────────────────────────────────────────────────

test('the id is a pure function of the payload', async () => {
  const p = payloadFor()
  assert.equal(await shortIdFor(p), await shortIdFor(p))
  assert.notEqual(await shortIdFor(p), await shortIdFor(payloadFor('other-seed')))
})

test('the id uses only unambiguous characters, and lengthens deterministically', async () => {
  const p = payloadFor()
  const short = await shortIdFor(p)
  assert.match(short, /^[0-9abcdefghjkmnpqrstvwxyz]{10}$/)
  assert.equal(short.length, 10)
  // No i, l, o or u — a short link gets read aloud.
  assert.ok(!/[ilou]/.test(short))
  const longer = await shortIdFor(p, 12)
  assert.equal(longer.length, 12)
  assert.ok(longer.startsWith(short), 'lengthening extends the same id rather than making a new one')
})

// ── minting ─────────────────────────────────────────────────────────────────

test('a garden mints an id, and the store holds the payload VERBATIM', async () => {
  __resetLimits()
  const store = mockStore()
  const p = payloadFor()
  const res = await handleLinkRequest(mintReq({ payload: p }), deps({ fetch: store.fetch }))
  assert.equal(res.status, 200)
  const body = (await res.json()) as { ok: boolean; id: string }
  assert.equal(body.ok, true)
  assert.equal(body.id, await shortIdFor(p))
  assert.equal(store.rows.get(`g:${body.id}`), p, 'stored byte-for-byte, not re-encoded')
})

test('minting is idempotent — twice pressed, one row, one id', async () => {
  __resetLimits()
  const store = mockStore()
  const p = payloadFor()
  const a = (await (await handleLinkRequest(mintReq({ payload: p }), deps({ fetch: store.fetch }))).json()) as {
    id: string
  }
  const b = (await (await handleLinkRequest(mintReq({ payload: p }), deps({ fetch: store.fetch }))).json()) as {
    id: string
  }
  assert.equal(a.id, b.id)
  assert.equal(store.rows.size, 1)
})

test('a collision lengthens the id rather than overwriting a stranger’s garden', async () => {
  __resetLimits()
  const p = payloadFor()
  const taken = await shortIdFor(p)
  // Somebody else's garden already sits at the derived id.
  const store = mockStore({ [`g:${taken}`]: payloadFor('a-different-garden-entirely') })
  const res = await handleLinkRequest(mintReq({ payload: p }), deps({ fetch: store.fetch }))
  assert.equal(res.status, 200)
  const body = (await res.json()) as { id: string }
  assert.equal(body.id, await shortIdFor(p, 12), 'lengthened by exactly one step')
  assert.equal(store.rows.get(`g:${body.id}`), p)
  assert.notEqual(store.rows.get(`g:${taken}`), p, 'the occupant was left alone')
})

// ── resolving, and the byte-identity gate ───────────────────────────────────

test('THE ROUND TRIP: the resolved payload is the minted payload, byte for byte', async () => {
  __resetLimits()
  const store = mockStore()
  const p = payloadFor()
  const { id } = (await (await handleLinkRequest(mintReq({ payload: p }), deps({ fetch: store.fetch }))).json()) as {
    id: string
  }

  const res = await handleLinkRequest(getReq(id), deps({ fetch: store.fetch }))
  assert.equal(res.status, 200)
  const body = (await res.json()) as { ok: boolean; payload: string }
  assert.equal(body.ok, true)
  assert.equal(body.payload, p, 'the resolved payload is the payload that was minted')

  // And it is still a garden, and still the SAME garden.
  const back = decodeGarden(body.payload)
  assert.equal(back.ok, true)
  assert.deepEqual(back.garden?.schema, validateSchema({}).schema)
  assert.equal(back.garden?.seed, 'the-garden-v2')
})

test('THE GATE: a world opened by short link equals the same garden opened by its fragment', async () => {
  __resetLimits()
  const store = mockStore()
  const p = payloadFor('a-particular-country')
  const { id } = (await (await handleLinkRequest(mintReq({ payload: p }), deps({ fetch: store.fetch }))).json()) as {
    id: string
  }
  const resolved = ((await (await handleLinkRequest(getReq(id), deps({ fetch: store.fetch }))).json()) as {
    payload: string
  }).payload

  // The two entry paths, run against each other. `gardenFromHash` is what `src/main.ts`
  // calls on BOTH — via `location.hash` for a fragment visit and via `#g=<resolved>` for a
  // short-link visit — so this compares the two arrivals rather than two decoders.
  const viaFragment = gardenFromHash(`#g=${p}`)
  const viaShortLink = gardenFromHash(`#g=${resolved}`)
  assert.ok(viaFragment && 'result' in viaFragment)
  assert.ok(viaShortLink && 'result' in viaShortLink)
  assert.deepEqual(viaShortLink.result.garden, viaFragment.result.garden)
  assert.deepEqual(viaShortLink.result.notes, viaFragment.result.notes)
})

test('a resolve never redirects — the short link stays in the address bar', async () => {
  __resetLimits()
  const store = mockStore()
  const p = payloadFor()
  const { id } = (await (await handleLinkRequest(mintReq({ payload: p }), deps({ fetch: store.fetch }))).json()) as {
    id: string
  }
  const res = await handleLinkRequest(getReq(id), deps({ fetch: store.fetch }))
  assert.ok(res.status < 300 || res.status >= 400, 'a 3xx would hand the address bar away')
  assert.equal(res.headers.get('location'), null)
})

test('an unknown or malformed id is a 404, never a redirect somewhere else', async () => {
  __resetLimits()
  const store = mockStore()
  for (const id of ['0000000000', 'not-an-id', '', 'g'.repeat(40), '../../etc/passwd', 'iiiiiiiiii']) {
    const res = await handleLinkRequest(getReq(id), deps({ fetch: store.fetch }))
    assert.equal(res.status, 404, `id ${JSON.stringify(id)}`)
    assert.equal(res.headers.get('location'), null)
    const body = (await res.json()) as { reasons: { code: string }[] }
    assert.equal(body.reasons[0].code, 'not-found')
  }
})

test('a lookup against a broken store is told apart from a link that does not exist', async () => {
  __resetLimits()
  const broken = (async () => {
    throw new Error('ECONNREFUSED')
  }) as unknown as typeof fetch
  const res = await handleLinkRequest(getReq('abcdefghjk'), deps({ fetch: broken }))
  assert.equal(res.status, 503, 'a locked shed is not a missing garden')
  const body = (await res.json()) as { reasons: { code: string }[] }
  assert.equal(body.reasons[0].code, 'store-unreachable')
})

// ── the store holds gardens only ────────────────────────────────────────────

test('a payload that is not a garden is refused before anything is written', async () => {
  __resetLimits()
  const store = mockStore()
  for (const payload of ['hello', 'A'.repeat(300), '../../secret', '{}', 'ZZZZ']) {
    const res = await handleLinkRequest(mintReq({ payload }), deps({ fetch: store.fetch }))
    assert.equal(res.status, 400, `payload ${JSON.stringify(payload.slice(0, 12))}`)
    const body = (await res.json()) as { reasons: { code: string }[] }
    assert.equal(body.reasons[0].code, 'not-a-garden')
  }
  assert.equal(store.rows.size, 0, 'nothing reached the store')
  assert.equal(store.calls.length, 0, 'the store was not even called')
})

/**
 * THE PADDING VECTOR, CLOSED BY STRICTNESS (audit, 2026-08-15).
 *
 * `decodeGarden(payload).ok` was the whole gate, and it stops reading once it has the seed.
 * So a real garden with anything appended decoded `ok` and was stored verbatim — and since
 * the id is a hash of the WHOLE payload, each distinct padding minted a distinct key.
 * Measured at the time: a 284-character garden padded to 4096 decoded ok, and two paddings
 * of one garden produced two ids.
 *
 * The gate is now `encodeGarden(decodeGarden(p)) === p`. This asserts the vector is shut
 * from both ends: the padded payload is refused before the store is touched, and the same
 * garden unpadded still mints.
 */
test('a garden with anything appended to it is refused, and the same garden clean still mints', async () => {
  __resetLimits()
  const store = mockStore()
  const clean = payloadFor()

  for (const pad of ['A', 'AAAA', 'A'.repeat(600), 'A'.repeat(2048 - clean.length)]) {
    const padded = clean + pad
    // The old gate's exact reading, asserted so this test fails loudly if the codec ever
    // starts rejecting trailing bytes on its own and this test stops testing anything.
    assert.ok(decodeGarden(padded).ok, 'the codec alone still accepts the padding — the gate is what refuses it')

    const res = await handleLinkRequest(mintReq({ payload: padded }), deps({ fetch: store.fetch }))
    assert.equal(res.status, 400, `padded by ${pad.length}`)
    const body = (await res.json()) as { reasons: { code: string }[] }
    assert.equal(body.reasons[0].code, 'not-a-garden')
  }
  assert.equal(store.calls.length, 0, 'no padded payload reached the store')

  const ok = await handleLinkRequest(mintReq({ payload: clean }), deps({ fetch: store.fetch }))
  assert.equal(ok.status, 200, 'the same garden, unpadded, still mints')
  assert.equal(store.rows.size, 1)
  assert.equal([...store.rows.values()][0], clean, 'and what is stored is the payload verbatim')
})

/**
 * Two paddings of one garden used to be two rows. This is the consequence the vector was
 * actually worth something for — free storage keyed by whatever the caller chose to append.
 */
test('padding cannot be used to mint a second row for one garden', async () => {
  __resetLimits()
  const store = mockStore()
  const clean = payloadFor()
  for (const p of [clean + 'AAAA', clean + 'BBBB']) {
    const res = await handleLinkRequest(mintReq({ payload: p }), deps({ fetch: store.fetch }))
    assert.equal(res.status, 400)
  }
  assert.equal(store.rows.size, 0, 'neither padding wrote a row')
})

/**
 * THE PROPERTY `canonical()` REFUSES ON, KEPT MEASURED.
 *
 * The strictness gate is only safe if `encodeGarden(decodeGarden(p)) === p` holds for every
 * payload the encoder can produce — otherwise it refuses genuine links. That holds by
 * construction (integer quantiser both ways, one legal spelling per string length, a
 * deterministic writer), but a gate that REFUSES on a property needs the property measured
 * rather than argued.
 *
 * Gardens are harvested by bit-flipping real payloads, which walks the enum stops, the
 * quantised scalars, every pole count and both string-length prefixes — a random buffer is
 * almost never a legal garden, so flipping bits in one that is gets the coverage instead.
 */
test('the codec round trip is byte-stable, which is what lets the mint gate be strict', () => {
  const seeds = [
    payloadFor(),
    encodeGarden({ schema: { ...validateSchema({}).schema, title: '' }, seed: 'x' }),
    encodeGarden({ schema: { ...validateSchema({}).schema, note: 'n'.repeat(300) }, seed: 'a-longer-seed-name' }),
  ]
  let state = 20260815
  const rnd = (): number => ((state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)

  let harvested = 0
  for (let i = 0; i < 60_000 && harvested < 2000; i++) {
    const bytes = Buffer.from(seeds[i % seeds.length], 'base64url')
    const flips = 1 + Math.floor(rnd() * 3)
    for (let f = 0; f < flips; f++) {
      const bit = 8 + Math.floor(rnd() * 88)
      bytes[bit >> 3] ^= 1 << (bit & 7)
    }
    const r = decodeGarden(bytes.toString('base64url'))
    if (!r.ok) continue
    harvested++
    const p0 = encodeGarden(r.garden)
    const back = decodeGarden(p0)
    assert.ok(back.ok, 'a garden the encoder wrote must decode')
    assert.equal(encodeGarden(back.garden), p0, 'encode(decode(p)) must be p, or the mint gate refuses real links')
  }
  assert.ok(harvested >= 2000, `only ${harvested} gardens harvested — the fuzz stopped covering anything`)
})

/**
 * The cap came down from 4096 to 2048 in the same pass, as belt-and-braces to the gate
 * above. 2048 has to stay clear of the codec's own worst case — every cap at its maximum at
 * once — or a legitimate, maximal garden would be refused for being long.
 */
test('the payload cap clears the codec’s worst case, and refuses what is past it', async () => {
  __resetLimits()
  const store = mockStore()
  const worst = encodeGarden({
    schema: validateSchema({
      id: 'i'.repeat(48),
      title: 't'.repeat(200),
      note: '🌿'.repeat(500),
      poles: [
        { bearing: 'north', temperature: 'cool' },
        { bearing: 'south', temperature: 'warm' },
        { bearing: 'east', temperature: 'cool' },
        { bearing: 'west', temperature: 'warm' },
      ],
    }).schema,
    seed: 's'.repeat(64),
  })
  assert.ok(worst.length < 2048, `the worst case (${worst.length}) must fit under the cap with room`)

  const res = await handleLinkRequest(mintReq({ payload: worst }), deps({ fetch: store.fetch }))
  assert.equal(res.status, 200, 'a maximal garden still mints')

  const past = await handleLinkRequest(mintReq({ payload: 'A'.repeat(2049) }), deps({ fetch: store.fetch }))
  assert.equal(past.status, 400)
  assert.equal(((await past.json()) as { reasons: { code: string }[] }).reasons[0].code, 'bad-payload')
})

test('malformed requests degrade deterministically, with reasons', async () => {
  __resetLimits()
  const store = mockStore()
  const cases: [unknown, string][] = [
    ['not json at all', 'bad-body'],
    [{ nope: 1 }, 'bad-payload'],
    [{ payload: 12 }, 'bad-payload'],
    [{ payload: '' }, 'bad-payload'],
    [{ payload: 'x'.repeat(5000) }, 'bad-payload'],
  ]
  for (const [body, code] of cases) {
    const first = await handleLinkRequest(mintReq(body), deps({ fetch: store.fetch }))
    const second = await handleLinkRequest(mintReq(body), deps({ fetch: store.fetch }))
    assert.equal(first.status, second.status)
    const a = (await first.json()) as { reasons: { code: string }[] }
    assert.equal(a.reasons[0].code, code)
  }
})

test('a method that is neither POST nor GET is refused', async () => {
  __resetLimits()
  const res = await handleLinkRequest(
    new Request('https://garden.invalid/api/link', { method: 'DELETE' }),
    deps({ fetch: mockStore().fetch }),
  )
  assert.equal(res.status, 405)
})

// ── sharing never breaks ────────────────────────────────────────────────────

test('a store that is DOWN is an answer, not an exception', async () => {
  __resetLimits()
  const broken = (async () => {
    throw new Error('ECONNREFUSED')
  }) as unknown as typeof fetch
  const res = await handleLinkRequest(mintReq({ payload: payloadFor() }), deps({ fetch: broken }))
  assert.equal(res.status, 503)
  const body = (await res.json()) as { reasons: { code: string }[] }
  assert.equal(body.reasons[0].code, 'store-unreachable')
})

test('a store that 500s, or answers with an error, is the same clean refusal', async () => {
  __resetLimits()
  const five = (async () => new Response('nope', { status: 500 })) as unknown as typeof fetch
  const errored = (async () =>
    jsonResponse({ error: 'WRONGTYPE something' })) as unknown as typeof fetch
  for (const f of [five, errored]) {
    const res = await handleLinkRequest(mintReq({ payload: payloadFor() }), deps({ fetch: f }))
    assert.equal(res.status, 503)
    const body = (await res.json()) as { reasons: { code: string }[] }
    assert.equal(body.reasons[0].code, 'store-unreachable')
  }
})

test('a deployment with no store configured says so, and does not pretend', async () => {
  __resetLimits()
  const res = await handleLinkRequest(mintReq({ payload: payloadFor() }), deps({ store: null }))
  assert.equal(res.status, 503)
  const body = (await res.json()) as { reasons: { code: string }[] }
  assert.equal(body.reasons[0].code, 'no-store')

  // And resolving without a store is a 404 rather than a crash.
  const got = await handleLinkRequest(getReq('abcdefghjk'), deps({ store: null }))
  assert.equal(got.status, 404)
})

test('nothing in a refusal leaks the store token or a stack trace', async () => {
  __resetLimits()
  const broken = (async () => {
    throw new Error(`connect failed to ${STORE.url} with ${STORE.token}`)
  }) as unknown as typeof fetch
  const res = await handleLinkRequest(mintReq({ payload: payloadFor() }), deps({ fetch: broken }))
  const text = await res.text()
  assert.ok(!text.includes(STORE.token), 'the token is in the response')
  assert.ok(!text.includes('at '), 'a stack trace is in the response')
})

// ── the rails ───────────────────────────────────────────────────────────────

test('the per-minute limiter fires, and costs the store nothing', async () => {
  __resetLimits()
  const store = mockStore()
  const p = payloadFor()
  const over = 5
  const tries = MINT_RAIL.requests + over
  let limited = 0
  for (let i = 0; i < tries; i++) {
    // A different garden each time, so idempotence is not what is being measured.
    const res = await handleLinkRequest(
      mintReq({ payload: encodeGarden({ schema: validateSchema({}).schema, seed: `seed-${i}` }) }),
      deps({ fetch: store.fetch }),
    )
    if (res.status === 429) limited++
  }
  assert.ok(limited > 0, 'the limiter never fired')
  assert.equal(limited, over, 'exactly the requests past the window were refused')
  void p
})

/**
 * THE READ PATH IS RAILED TOO (audit, 2026-08-15) — and this is the test for the actual hole.
 *
 * `overLimit` lived only in `mint`, so a GET went straight to Redis with nothing in front of
 * it. `max-age=300` is no defence: every RANDOM well-formed id is a fresh cache miss, so a
 * scan cost one Redis command per request without limit, against a free plan measured in
 * commands per MONTH. The store degrading is graceful and unbilled — but every short link
 * anybody had written down would stop opening until the month turned over.
 *
 * What is asserted is not just the 429. It is that the refused requests COST THE STORE
 * NOTHING: the rail is only worth anything if it sits in front of the network call.
 */
test('an id scan hits the rail, not the store', async () => {
  __resetLimits()
  const store = mockStore()
  const over = 5
  let limited = 0
  for (let i = 0; i < MINT_RAIL.requests + over; i++) {
    // Well formed, and different every time, so nothing here could be served from a cache.
    const res = await handleLinkRequest(
      getReq(`abcdefgh${String(i).padStart(2, '0')}`, '198.51.100.4'),
      deps({ fetch: store.fetch }),
    )
    if (res.status === 429) limited++
  }
  assert.equal(limited, over, 'exactly the requests past the window were refused')
  assert.equal(store.calls.length, MINT_RAIL.requests, 'not one railed lookup reached the store')
})

/**
 * Checked BEFORE `ID_RE`, deliberately. The regex is cheaper, but ordering it first would
 * mean a scan of MALFORMED ids never touched the rail at all — and a rail that only counts
 * the requests that were nearly right is not a rail.
 */
test('a scan of malformed ids is railed too, not waved through as 404s', async () => {
  __resetLimits()
  const store = mockStore()
  let limited = 0
  for (let i = 0; i < MINT_RAIL.requests + 3; i++) {
    const res = await handleLinkRequest(getReq(`!!not-an-id!!${i}`, '198.51.100.9'), deps({ fetch: store.fetch }))
    if (res.status === 429) limited++
  }
  assert.equal(limited, 3, 'malformed ids count against the window like any other request')
  assert.equal(store.calls.length, 0, 'and none of them was ever going to touch the store anyway')
})

/** One caller is one caller whichever verb they use — the same map, the same window. */
test('reads and mints share one window, so a scan cannot hide behind a verb', async () => {
  __resetLimits()
  const store = mockStore()
  const ip = '198.51.100.22'
  for (let i = 0; i < MINT_RAIL.requests; i++) {
    await handleLinkRequest(getReq(`abcdefgh${String(i).padStart(2, '0')}`, ip), deps({ fetch: store.fetch }))
  }
  const res = await handleLinkRequest(mintReq({ payload: payloadFor() }, ip), deps({ fetch: store.fetch }))
  assert.equal(res.status, 429, 'a caller who spent the window reading cannot then mint')
})

/** And the rail must not have broken the ordinary visit: one mint, one resolve, unaffected. */
test('an ordinary visit is nowhere near the rail — mint then resolve still works', async () => {
  __resetLimits()
  const store = mockStore()
  const p = payloadFor()
  const minted = (await (await handleLinkRequest(mintReq({ payload: p }), deps({ fetch: store.fetch }))).json()) as {
    ok: boolean
    id: string
  }
  assert.equal(minted.ok, true)
  const res = await handleLinkRequest(getReq(minted.id), deps({ fetch: store.fetch }))
  assert.equal(res.status, 200)
  assert.equal(((await res.json()) as { payload: string }).payload, p, 'byte for byte')
})

/**
 * THE GARDENER RAIL IS ALWAYS THE BINDING ONE (Calvin, 2026-08-13).
 *
 * Every change to a garden now mints, so the two endpoints' ceilings sit in series on the
 * ordinary path and one of them decides when a person stops being able to play. It must be
 * the gardener's: a model call is the expensive act and a store write is not, and a visitor
 * who is still allowed to speak should always have an address bar that can keep up.
 *
 * This is the assertion, rather than a comment asking two files to agree, because the
 * failure it guards against is silent and looks like nothing: retune one rail, and the
 * address bar quietly stops going short partway through a session that is otherwise fine.
 */
test('every mint ceiling sits strictly above the gardener ceiling it is in series with', () => {
  assert.ok(
    MINT_RAIL.requests > GARDENER_RAIL.requests,
    `per-minute: mint ${MINT_RAIL.requests} must exceed gardener ${GARDENER_RAIL.requests}`,
  )
  assert.ok(
    MINT_RAIL.dailyPerCaller > GARDENER_RAIL.dailyPerCaller,
    `per caller per day: mint ${MINT_RAIL.dailyPerCaller} must exceed gardener ${GARDENER_RAIL.dailyPerCaller}`,
  )
  assert.ok(
    MINT_RAIL.daily > GARDENER_RAIL.daily,
    `deployment per day: mint ${MINT_RAIL.daily} must exceed gardener ${GARDENER_RAIL.daily}`,
  )
})

/**
 * AND IT HOLDS FOR THE SHAPE PLAY ACTUALLY HAS, not only as an inequality.
 *
 * A visitor spends their whole gardener allowance on tends. Every accepted tend is one mint,
 * so the mint rail must still have room afterwards — and the room left over is what Copy link
 * spends. Asserted as the real sequence rather than as arithmetic, because "12 < 48" is a
 * fact about two numbers and this is a fact about a person using the thing.
 */
test('a gardener call\'s worth of tends never reaches the mint cap', async () => {
  __resetLimits()
  const store = mockStore()
  let limited = 0
  for (let i = 0; i < GARDENER_RAIL.requests; i++) {
    const res = await handleLinkRequest(
      mintReq({ payload: encodeGarden({ schema: validateSchema({}).schema, seed: `tend-${i}` }) }),
      deps({ fetch: store.fetch }),
    )
    if (res.status !== 200) limited++
  }
  assert.equal(limited, 0, 'a mint was refused inside the gardener\'s own per-minute allowance')
  // And what is left over is the headroom Copy link presses come out of.
  assert.ok(
    MINT_RAIL.requests - GARDENER_RAIL.requests >= GARDENER_RAIL.requests,
    'no room left for a Copy link beside every sentence',
  )
})

test('the daily per-visitor rail fires, and a different visitor is unaffected', async () => {
  __resetLimits()
  const store = mockStore()
  const res = await handleLinkRequest(
    mintReq({ payload: payloadFor() }),
    deps({ fetch: store.fetch, dailyPerCaller: 0 + 1, dailyMints: 1_000 }),
  )
  assert.equal(res.status, 200)
  const again = await handleLinkRequest(
    mintReq({ payload: payloadFor('second') }),
    deps({ fetch: store.fetch, dailyPerCaller: 1, dailyMints: 1_000 }),
  )
  assert.equal(again.status, 503)
  assert.equal(((await again.json()) as { reasons: { code: string }[] }).reasons[0].code, 'daily-rest')

  const stranger = await handleLinkRequest(
    mintReq({ payload: payloadFor('third') }, '198.51.100.4'),
    deps({ fetch: store.fetch, dailyPerCaller: 1, dailyMints: 1_000 }),
  )
  assert.equal(stranger.status, 200, 'one visitor’s allowance is not everybody’s')
})

test('the deployment-wide daily rail fires for everyone', async () => {
  __resetLimits()
  const store = mockStore()
  const first = await handleLinkRequest(
    mintReq({ payload: payloadFor() }),
    deps({ fetch: store.fetch, dailyMints: 1 }),
  )
  assert.equal(first.status, 200)
  const stranger = await handleLinkRequest(
    mintReq({ payload: payloadFor('elsewhere') }, '198.51.100.9'),
    deps({ fetch: store.fetch, dailyMints: 1 }),
  )
  assert.equal(stranger.status, 503)
  assert.equal(((await stranger.json()) as { reasons: { code: string }[] }).reasons[0].code, 'resting')
})

test('a refused mint is never charged to the day', async () => {
  __resetLimits()
  const store = mockStore()
  for (let i = 0; i < 5; i++) {
    await handleLinkRequest(mintReq({ payload: 'not-a-garden' }), deps({ fetch: store.fetch }))
  }
  // The rail is 1, and five refusals must not have used it up.
  const res = await handleLinkRequest(mintReq({ payload: payloadFor() }), deps({ fetch: store.fetch, dailyMints: 1 }))
  assert.equal(res.status, 200)
})

// ── the address bar, once the garden stops being the one the id names ───────

test('a short-link path is recognised, and an ordinary one is not', () => {
  for (const p of ['/g/abcdefghjk', '/g/abcdefghjk/', '/g/0123456789abcdef']) {
    assert.equal(isShortLinkPath(p), true, p)
  }
  for (const p of ['/', '/g', '/g/', '/garden', '/g/a/b', '/api/link']) {
    assert.equal(isShortLinkPath(p), false, p)
  }
})

// ── it never throws ─────────────────────────────────────────────────────────

test('hostile input never throws — every case returns a Response', async () => {
  __resetLimits()
  const store = mockStore()
  const hostile = [
    '',
    '[]',
    'null',
    '{"payload":null}',
    '{"payload":{"toString":1}}',
    `{"payload":"${'\\u0000'.repeat(10)}"}`,
    '{"payload":"' + '  ' + '"}',
  ]
  for (const body of hostile) {
    const res = await handleLinkRequest(mintReq(body), deps({ fetch: store.fetch }))
    assert.ok(res instanceof Response, `threw or returned nothing for ${JSON.stringify(body.slice(0, 20))}`)
    assert.ok(res.status >= 400 && res.status < 600)
  }
})

// ── the address bar ─────────────────────────────────────────────────────────
//
// Since 2026-08-13 the bar holds `/g/<id>` at all times (Calvin's call). The three things
// worth asserting are the three that are easy to get subtly wrong and impossible to notice:
// the SHORT WRITE LANDS WITHOUT A SERVER, a FAILED MINT falls back rather than leaving a
// dead id in the bar, and a LATE MINT for a garden nobody is standing in stays quiet.
//
// `writeAddress` takes its network and its bar as arguments precisely so this can be driven
// without a DOM — the alternative is a browser test for control flow that has nothing to do
// with a browser.

/** Every address the bar was given, in order. */
function barSpy() {
  const written: string[] = []
  return { write: (url: string) => void written.push(url), written, last: () => written[written.length - 1] }
}

const AT_ROOT = { pathname: '/', search: '' }

test('a tended link drops obsolete preview flags and the previous world name', () => {
  const from = { pathname: '/', search: '?fixture=authored&seed=old&schema=old&vision=painted' }
  assert.equal(addressFor('saved', null, from), '/#g=saved')
  assert.equal(addressFor('saved', 'new-garden', from), '/g/new-garden')
})

test('a change writes /g/<id> without waiting for the mint', async () => {
  const bar = barSpy()
  const garden = { schema: validateSchema({}).schema, seed: 'a-fresh-country' }
  const payload = encodeGarden(garden)
  let minted = false
  writeAddress(garden, async () => {
    minted = true
    return shortIdFor(payload)
  }, bar.write, AT_ROOT)

  // The FIRST thing written is the short address, and it was composed from a hash rather
  // than from an answer — the mint has not even been called when it lands.
  await addressReady()
  assert.equal(bar.written[0], `/g/${await shortIdFor(payload)}`)
  assert.ok(minted, 'the mint still happened, in the background')
  assert.equal(bar.written.length, 1, 'a mint that agreed with us rewrote nothing')
})

test('a mint that never lands falls back to the fragment, silently', async () => {
  const bar = barSpy()
  const garden = { schema: validateSchema({}).schema, seed: 'no-store-today' }
  const payload = encodeGarden(garden)
  writeAddress(garden, async () => null, bar.write, AT_ROOT)
  await addressReady()

  assert.equal(bar.written[0], `/g/${await shortIdFor(payload)}`, 'short first, always')
  assert.equal(bar.last(), `/#g=${payload}`, 'and the fragment when the store could not be told')
  // The canonical form still decodes to the garden it names — the fallback is a real address,
  // not a placeholder.
  const back = decodeGarden(payload)
  assert.equal(back.ok, true)
  assert.equal(back.garden?.seed, 'no-store-today')
})

test('a mint that throws is the same answer as one that fails', async () => {
  const bar = barSpy()
  const garden = { schema: validateSchema({}).schema, seed: 'the-network-is-on-fire' }
  writeAddress(garden, async () => {
    throw new Error('offline')
  }, bar.write, AT_ROOT)
  await addressReady()
  assert.equal(bar.last(), `/#g=${encodeGarden(garden)}`)
})

test('the endpoint lengthening an id outranks ours', async () => {
  const bar = barSpy()
  const garden = { schema: validateSchema({}).schema, seed: 'a-collision' }
  const payload = encodeGarden(garden)
  const longer = await shortIdFor(payload, 12)
  writeAddress(garden, async () => longer, bar.write, AT_ROOT)
  await addressReady()
  assert.equal(bar.last(), `/g/${longer}`, 'the id that is actually in the store wins')
})

test('a late mint for a garden nobody is standing in is discarded', async () => {
  const bar = barSpy()
  const first = { schema: validateSchema({}).schema, seed: 'the-old-world' }
  const second = { schema: validateSchema({}).schema, seed: 'the-one-you-are-in' }

  // The first garden's mint is still in the air when the second arrives.
  let releaseFirst: (id: string | null) => void = () => {}
  const slow = new Promise<string | null>((res) => {
    releaseFirst = res
  })
  writeAddress(first, () => slow, bar.write, AT_ROOT)
  const firstSettled = addressReady()
  writeAddress(second, async () => shortIdFor(encodeGarden(second)), bar.write, AT_ROOT)
  await addressReady()

  const secondId = await shortIdFor(encodeGarden(second))
  assert.equal(bar.last(), `/g/${secondId}`)

  // Now the first garden's mint comes back — with a FAILURE, which would otherwise rewrite
  // the bar to the first garden's fragment.
  releaseFirst(null)
  await firstSettled
  assert.equal(bar.last(), `/g/${secondId}`, 'the bar still names the garden you are in')
  assert.ok(
    !bar.written.some((u) => u.includes(encodeGarden(first))),
    'the old garden was never written as a fragment',
  )
})

test('a short-link path is replaced, never appended to', () => {
  const payload = payloadFor()
  // From `/g/<old>`, a new garden takes the path rather than hanging a fragment off it.
  assert.equal(addressFor(payload, 'newid00000', { pathname: '/g/oldid00000', search: '' }), '/g/newid00000')
  // And the fragment fallback from a short-link path lands on `/`, not on `/g/<old>#g=…`.
  assert.equal(addressFor(payload, null, { pathname: '/g/oldid00000', search: '' }), `/#g=${payload}`)
  // A query string survives both — the harness and `?dev=1` live there.
  assert.equal(addressFor(payload, 'newid00000', { pathname: '/', search: '?dev=1' }), '/g/newid00000?dev=1')
})

// ── analytics · the page view carries no garden ───────────────────────────────

/**
 * `/g/<id>` NAMES ONE SPECIFIC GARDEN, and GARDENER.md §1.0 promises the store keeps no
 * record of which ids were opened and when — "no caller, no timestamp, no sentence, no
 * referrer". A page view carrying the real path would be that record, kept somewhere else
 * and called a different word, which is why `redact` is a pure function with a test rather
 * than a regular expression inlined into a callback nobody reads.
 */
test('a short-link page view is redacted to /g/[id], and ordinary paths are left alone', () => {
  assert.equal(redact('/g/m3y3npn0gk'), '/g/[id]')
  assert.equal(redact('/g/m3y3npn0gk/'), '/g/[id]')
  assert.equal(redact('/g/' + 'a'.repeat(26)), '/g/[id]')
  // Not a short link, and not this function's business to invent a shape for.
  assert.equal(redact('/'), '/')
  assert.equal(redact('/about'), '/about')
  assert.equal(redact('/g/a/b'), '/g/a/b')
  assert.equal(redact('/gardens/x'), '/gardens/x')
})

/** Every id the mint can produce must be redacted by the pattern — a real id that slipped
 *  through would be the exact leak this exists to stop. */
test('every id shape the endpoint can mint is redacted', async () => {
  for (const chars of [10, 12, 14, 26]) {
    const id = await shortIdFor(payloadFor(`seed-${chars}`), chars)
    assert.equal(redact(`/g/${id}`), '/g/[id]', `a ${chars}-character id was not redacted`)
  }
})
