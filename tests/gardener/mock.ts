/**
 * THE MOCK GARDENER — a `fetch`, not a stub.
 *
 * The endpoint is given this instead of `globalThis.fetch` and cannot tell the difference:
 * it constructs the same request, receives the same response shape, and runs the same
 * parsing, refusal handling and boundary code it runs in production. So the corpus
 * exercises `api/garden.ts` rather than a second implementation that resembles it.
 *
 * That is the whole reason `handleGardenRequest` takes a `deps.fetch` at all. A mock at any
 * other seam — a fake `callModel`, a pre-parsed schema handed to the validator — would
 * leave the request construction, the `stop_reason` checks and the JSON parse untested,
 * which is exactly where a network-facing function goes wrong.
 *
 * `assertRequest` is the other half: every mock below CHECKS the request it was handed, so
 * a change to the model string, the beta header, the token cap or the response-format
 * block fails a test rather than passing one silently.
 */

import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { CORPUS, type Recording } from './corpus.ts'
import { TENDS, type TendRecording } from './tends.ts'
import { COMPASS } from '../../src/world/schema.ts'

const DIR = join(dirname(fileURLToPath(import.meta.url)), 'recorded')

/** Every recording on disk, keyed by id, in corpus order. */
export const RECORDINGS: ReadonlyMap<string, Recording> = (() => {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.json'))
  const byId = new Map<string, Recording>()
  for (const f of files) {
    const doc = JSON.parse(readFileSync(join(DIR, f), 'utf8')) as Recording
    byId.set(doc.id, doc)
  }
  // Ordered by the corpus rather than by the filesystem, so a test's output order is a
  // property of the corpus and not of whatever `readdir` felt like today.
  const ordered = new Map<string, Recording>()
  for (const c of CORPUS) {
    const r = byId.get(c.id)
    if (r) ordered.set(c.id, r)
  }
  for (const [k, v] of byId) if (!ordered.has(k)) ordered.set(k, v)
  return ordered
})()

/** The JSON document a recording's response carries, parsed. */
export function answerOf(r: Recording): unknown {
  const text = r.response.content.find((b) => b.type === 'text')?.text
  if (typeof text !== 'string') throw new Error(`recording ${r.id} has no text block`)
  return JSON.parse(text)
}

const ok = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })

/**
 * What every well-formed request to the model must look like. Asserted by the mocks rather
 * than by a separate test, so it is checked on every single corpus call.
 *
 * Throws rather than returning a boolean: a mock that quietly accepted a malformed request
 * would turn twelve passing tests into twelve tests of nothing.
 */
export function assertRequest(
  url: string,
  init: RequestInit | undefined,
): { prose: string; garden: string | null; standing: Record<string, string> | null; body: any } {
  if (url !== 'https://api.anthropic.com/v1/messages') throw new Error(`unexpected url ${url}`)
  if (!init || init.method !== 'POST') throw new Error('expected POST')
  const h = (init.headers ?? {}) as Record<string, string>
  if (!h['x-api-key']) throw new Error('no key on the request')
  if (h['anthropic-version'] !== '2023-06-01') throw new Error('missing anthropic-version')
  const body = JSON.parse(String(init.body))
  if (typeof body.model !== 'string' || body.model === '') throw new Error('no model')
  if (typeof body.max_tokens !== 'number' || body.max_tokens <= 0) throw new Error('no token cap')
  if (!Array.isArray(body.system) || body.system[0]?.type !== 'text') throw new Error('system prompt is not a text block')
  if (!body.system[0].cache_control) throw new Error('the frozen system prompt is not cached')
  if (body.output_config?.format?.type !== 'json_schema') throw new Error('no structured-output constraint')
  if (!body.output_config.format.schema) throw new Error('no response schema')
  const content = body.messages?.[0]?.content
  if (typeof content !== 'string') throw new Error('no user turn')

  // TWO DIALECTS, ONE SYSTEM PROMPT (Phase 4). A grow carries `<description>`; a tend
  // carries `<garden>` and `<said>`. The system block is asserted identical in both above,
  // BEFORE the branch, because that identity is what makes a tend read the cache entry a
  // grow wrote — GARDENER.md §6.2's $0.011 depends on it and nothing else checks it.
  const grow = /<description>\n([\s\S]*)\n<\/description>/.exec(content)
  if (grow) {
    // A GROW HAS NOBODY STANDING ANYWHERE, and Phase 3B's request is unchanged character for
    // character. A standing block on this branch would mean the endpoint had started sending
    // a facing to a call that has no visitor in it.
    if (/<standing>/.test(content)) throw new Error('a grow carries a standing block')
    return { prose: grow[1], garden: null, standing: null, body }
  }

  const said = /<said>\n([\s\S]*)\n<\/said>/.exec(content)
  const garden = /<garden>\n([\s\S]*)\n<\/garden>/.exec(content)
  if (!said || !garden) throw new Error('the user turn carries neither a description nor a garden and a sentence')

  // THE STANDING BLOCK IS OPTIONAL AND ITS SHAPE IS NOT. A tend from a client that sent no
  // facing carries none — that is every recorded fixture and every tool — and a tend that
  // carries one must carry all four directions, each a compass stop. A block the model
  // cannot read off is worse than no block: it answers anyway, from the sentence alone,
  // and nothing downstream can tell that it did.
  const standingRaw = /<standing>\n([\s\S]*?)\n<\/standing>/.exec(content)
  let standing: Record<string, string> | null = null
  if (standingRaw) {
    standing = {}
    for (const line of standingRaw[1].split('\n')) {
      const m = /^(\S+)\s+(\S+)$/.exec(line)
      if (!m) throw new Error(`unreadable line in the standing block: ${JSON.stringify(line)}`)
      standing[m[1]] = m[2]
    }
    for (const dir of ['ahead', 'behind', 'left', 'right']) {
      if (!standing[dir]) throw new Error(`the standing block names no "${dir}"`)
    }
    if (Object.keys(standing).length !== 4) throw new Error('the standing block names more than four directions')
    for (const [dir, c] of Object.entries(standing)) {
      if (!COMPASS.includes(c as never)) throw new Error(`standing.${dir} is "${c}", which is not a compass stop`)
    }
  }
  // A tend must be constrained by the PATCH format, or the minimal-diff law is a hope.
  // Detected structurally: the patch schema is the one whose answer is a list of changes.
  if (!body.output_config.format.schema.properties?.changes) {
    throw new Error('a tend was sent the whole-document response schema, not the patch schema')
  }
  return { prose: said[1], garden: garden[1], standing, body }
}

/**
 * The corpus gardener. Matches the prose in the request against the corpus and replays
 * that recording. An unrecognised prompt is an error rather than a default answer — a mock
 * that answered anything would let a test drift onto a prompt nobody recorded.
 */
export function mockGardener(): typeof globalThis.fetch {
  const byProse = new Map<string, Recording>()
  for (const r of RECORDINGS.values()) byProse.set(r.prompt.trim(), r)
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const { prose } = assertRequest(String(input), init)
    const rec = byProse.get(prose.trim())
    if (!rec) throw new Error(`no recording for prose: ${JSON.stringify(prose.slice(0, 60))}`)
    return ok(rec.response)
  }) as typeof globalThis.fetch
}

// ── the tending gardener ──────────────────────────────────────────────────────

const TEND_DIR = join(dirname(fileURLToPath(import.meta.url)), 'tended')

/** Every recorded TEND on disk, keyed by id, in corpus order. Empty until the corpus has
 *  been recorded — which is a legible state rather than a crash, because a lane that adds
 *  a corpus should be able to run its other tests before recording it. */
export const TEND_RECORDINGS: ReadonlyMap<string, TendRecording> = (() => {
  const byId = new Map<string, TendRecording>()
  let files: string[] = []
  try {
    files = readdirSync(TEND_DIR).filter((f) => f.endsWith('.json'))
  } catch {
    return byId
  }
  for (const f of files) {
    const doc = JSON.parse(readFileSync(join(TEND_DIR, f), 'utf8')) as TendRecording
    byId.set(doc.id, doc)
  }
  const ordered = new Map<string, TendRecording>()
  for (const t of TENDS) {
    const r = byId.get(t.id)
    if (r) ordered.set(t.id, r)
  }
  for (const [k, v] of byId) if (!ordered.has(k)) ordered.set(k, v)
  return ordered
})()

/** The patch a tend recording carries, parsed. */
export function patchOf(r: TendRecording): unknown {
  const text = r.response.content.find((b) => b.type === 'text')?.text
  if (typeof text !== 'string') throw new Error(`tend recording ${r.id} has no text block`)
  return JSON.parse(text)
}

/**
 * The tending gardener. Matches on the SENTENCE, replays that patch.
 *
 * Deliberately keyed on the sentence alone and not on `(garden, sentence)`: two entries in
 * the tend corpus never share a sentence, and keying on the garden as well would make the
 * mock silently un-matchable the moment a base garden was re-recorded — which is a mock
 * that fails for a reason that has nothing to do with what is under test.
 */
export function mockTender(): typeof globalThis.fetch {
  const bySaid = new Map<string, TendRecording>()
  for (const r of TEND_RECORDINGS.values()) bySaid.set(r.said.trim(), r)
  const byProse = new Map<string, Recording>()
  for (const r of RECORDINGS.values()) byProse.set(r.prompt.trim(), r)
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const { prose, garden } = assertRequest(String(input), init)
    if (garden === null) {
      const rec = byProse.get(prose.trim())
      if (!rec) throw new Error(`no recording for prose: ${JSON.stringify(prose.slice(0, 60))}`)
      return ok(rec.response)
    }
    const rec = bySaid.get(prose.trim())
    if (!rec) throw new Error(`no tend recording for: ${JSON.stringify(prose.slice(0, 60))}`)
    return ok(rec.response)
  }) as typeof globalThis.fetch
}

/**
 * Answers every tend with one literal list of changes, given as `[field, value]` pairs —
 * the wire form, so these tests exercise `patchFromChanges` too rather than reaching past
 * it. For the tests that are about the plumbing rather than about what a model chose.
 */
export function patchingGardener(changes: ReadonlyArray<readonly [string, string]>): typeof globalThis.fetch {
  const doc = { changes: changes.map(([field, value]) => ({ field, value })) }
  return (async (i: any, init: any) => {
    assertRequest(String(i), init)
    return ok({
      id: 'msg_x',
      type: 'message',
      role: 'assistant',
      content: [{ type: 'text', text: JSON.stringify(doc) }],
      stop_reason: 'end_turn',
    })
  }) as typeof globalThis.fetch
}

/** Always answers with one recording, whatever the prose. For the endpoint's own tests,
 *  where the prose is a fuzz string and the answer is not what is under test. */
export function fixedGardener(id: string): typeof globalThis.fetch {
  const rec = RECORDINGS.get(id)
  if (!rec) throw new Error(`no recording "${id}"`)
  return (async (input: string | URL | Request, init?: RequestInit) => {
    assertRequest(String(input), init)
    return ok(rec.response)
  }) as typeof globalThis.fetch
}

// ── the failure gardeners ─────────────────────────────────────────────────────
//
// One per way the upstream can go wrong. Every one of them is a path `api/garden.ts` has
// code for, and code with no test is a guess about what happens in front of someone who is
// waiting.

/** A model that returns text which is not JSON. */
export const notJsonGardener: typeof globalThis.fetch = (async (i: any, init: any) => {
  assertRequest(String(i), init)
  return ok({
    id: 'msg_x',
    type: 'message',
    role: 'assistant',
    content: [{ type: 'text', text: 'Here is your garden!\n\nIt is very nice.' }],
    stop_reason: 'end_turn',
  })
}) as typeof globalThis.fetch

/** A model that returns JSON that is not a garden. */
export const junkGardener: typeof globalThis.fetch = (async (i: any, init: any) => {
  assertRequest(String(i), init)
  return ok({
    id: 'msg_x',
    type: 'message',
    role: 'assistant',
    content: [{ type: 'text', text: '{"ground":"very green","weather":"light rain","poles":"three"}' }],
    stop_reason: 'end_turn',
  })
}) as typeof globalThis.fetch

/** A model that returns a garden with no destination — the one charter rejection prose can
 *  actually cause, since `poles: []` is a document the response schema admits. */
export const noDestinationGardener: typeof globalThis.fetch = (async (i: any, init: any) => {
  assertRequest(String(i), init)
  const doc = { ...(answerOf(RECORDINGS.get('the-path-home')!) as object), poles: [] }
  return ok({
    id: 'msg_x',
    type: 'message',
    role: 'assistant',
    content: [{ type: 'text', text: JSON.stringify(doc) }],
    stop_reason: 'end_turn',
  })
}) as typeof globalThis.fetch

/** A model whose safety classifiers declined. HTTP 200 with an empty content array. */
export const refusingGardener: typeof globalThis.fetch = (async (i: any, init: any) => {
  assertRequest(String(i), init)
  return ok({
    id: 'msg_x',
    type: 'message',
    role: 'assistant',
    content: [],
    stop_reason: 'refusal',
    stop_details: { type: 'refusal', category: 'cyber', explanation: null },
  })
}) as typeof globalThis.fetch

/** A model that ran out of room mid-answer. */
export const truncatedGardener: typeof globalThis.fetch = (async (i: any, init: any) => {
  assertRequest(String(i), init)
  return ok({
    id: 'msg_x',
    type: 'message',
    role: 'assistant',
    content: [{ type: 'text', text: '{"id":"half-a-gar' }],
    stop_reason: 'max_tokens',
  })
}) as typeof globalThis.fetch

/** A model that answered with nothing at all. */
export const emptyGardener: typeof globalThis.fetch = (async (i: any, init: any) => {
  assertRequest(String(i), init)
  return ok({ id: 'msg_x', type: 'message', role: 'assistant', content: [], stop_reason: 'end_turn' })
}) as typeof globalThis.fetch

export const rateLimitedGardener: typeof globalThis.fetch = (async () =>
  new Response('{"type":"error","error":{"type":"rate_limit_error","message":"..."}}', {
    status: 429,
  })) as typeof globalThis.fetch

export const erroringGardener: typeof globalThis.fetch = (async () =>
  new Response('{"type":"error","error":{"type":"api_error","message":"secret-looking internals"}}', {
    status: 500,
  })) as typeof globalThis.fetch

export const unreachableGardener: typeof globalThis.fetch = (async () => {
  throw new TypeError('fetch failed')
}) as typeof globalThis.fetch

export const timingOutGardener: typeof globalThis.fetch = (async () => {
  const e = new Error('aborted')
  e.name = 'AbortError'
  throw e
}) as typeof globalThis.fetch

/**
 * An API that refuses the `fallbacks` beta with a 400, then answers normally without it.
 * The one degradation `api/garden.ts` carries, and the reason it carries it: this lane
 * could not verify that beta against a live API, so the code path that survives its
 * absence is the code path that gets a test.
 */
export function betaRefusingGardener(id: string): { fetch: typeof globalThis.fetch; calls: () => number } {
  const rec = RECORDINGS.get(id)!
  let n = 0
  const fn = (async (i: any, init: any) => {
    const h = (init?.headers ?? {}) as Record<string, string>
    n++
    if (h['anthropic-beta']) {
      return new Response('{"type":"error","error":{"type":"invalid_request_error","message":"unexpected value for anthropic-beta: server-side-fallback-2026-07-01"}}', {
        status: 400,
      })
    }
    assertRequest(String(i), init)
    return ok(rec.response)
  }) as typeof globalThis.fetch
  return { fetch: fn, calls: () => n }
}

/** A 400 that has nothing to do with the beta. Must NOT trigger the retry. */
export function hardRejectingGardener(): { fetch: typeof globalThis.fetch; calls: () => number } {
  let n = 0
  const fn = (async () => {
    n++
    return new Response('{"type":"error","error":{"type":"invalid_request_error","message":"messages: roles must alternate"}}', {
      status: 400,
    })
  }) as typeof globalThis.fetch
  return { fetch: fn, calls: () => n }
}
