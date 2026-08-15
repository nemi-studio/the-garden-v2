/**
 * /api/link — THE SHORT-LINK SERVER SURFACE.
 *
 * Two verbs on one function, because they are two halves of one fact:
 *
 *   · POST /api/link       { payload } → { id }        MINT. A write path, railed like one.
 *   · GET  /api/link?id=…             → { payload }   RESOLVE, for the client to hydrate.
 *
 * `/g/<id>` is not handled here at all: `vercel.json` rewrites it to `/index.html`, the
 * application boots, and it asks this endpoint for the payload. That is what keeps the
 * short link in the address bar — see `resolve()` below.
 *
 * ── WHAT A SHORT LINK IS HERE, AND WHAT IT IS NOT ────────────────────────────
 * It is a POINTER, never a replacement. `#g=<base64url>` remains the canonical form of a
 * garden and remains sufficient on its own forever: it needs no server, no store and no
 * network, and a long link that was copied in 2026 will still build its world when every
 * row in this store is gone.
 *
 * What this endpoint hands back is that canonical payload, verbatim, for the client to feed
 * to the SAME decoder a fragment visit uses. It is not a second source of truth about what
 * a garden is — it does not decode, render, or describe one. It looks a string up.
 *
 * The value is stored VERBATIM. Not re-encoded, not normalised, not parsed and re-emitted
 * — the exact string that was minted is the exact string that comes back, because the
 * round trip is the whole contract and any transformation in here is a way to break it.
 *
 * ── THE PRIVACY COST, STATED PLAINLY ─────────────────────────────────────────
 * GARDENER.md §1 chose a fragment over a query precisely because a fragment is not sent to
 * a server, and a garden that never reaches a server cannot be logged by one. A short link
 * cannot honour that: minting one sends the garden here and writes it down. There is no
 * clever construction that avoids it — a server that can resolve an id must have been told
 * what the id means.
 *
 * So the cost is bounded rather than hidden, and 2026-08-13 moved the bound: minting happens
 * on every CHANGE to a garden rather than on an explicit Copy link, because the address bar
 * is short at all times now. The line that remains, and it is the one that matters:
 *
 *     A GARDEN YOU CHANGE IS A GARDEN THAT HAS BEEN WRITTEN DOWN.
 *     A GARDEN YOU ONLY LOOK AT IS NOT.
 *
 * A fresh visit sends nothing — the bar stays bare until the first sentence — and opening a
 * long link sends nothing either. What is written is still the payload and nothing beside it:
 * no caller, no time, no sentence, no referrer. GARDENER.md §1.0 carries the amended claim in
 * full, because a document that still promised the old one would be the actual problem.
 *
 * ── NO RUNTIME DEPENDENCY ────────────────────────────────────────────────────
 * `@upstash/redis` is not installed and will not be. GARDENER.md §0.2 holds runtime deps to
 * `three` alone, which is why `api/garden.ts` speaks to the Messages API with `fetch` and a
 * JSON body rather than through an SDK. The same rule, met the same way: Upstash's REST API
 * takes a command array as JSON over HTTPS, so this file needs `fetch` and nothing else.
 */

import { MINT_RAIL, RAIL_WINDOW_MS } from '../src/rails.ts'
import { decodeGarden, encodeGarden, SHORT_ID_CHARS, shortIdFor } from '../src/world/share.ts'

/** Runs on Vercel's default runtime (Node, Fluid Compute), as `api/garden.ts` does and for
 *  a related reason: the store call is a network round trip and this file would rather have
 *  a real budget than Edge's non-streaming ceiling. `vercel.json` carries `maxDuration`. */

// ── the rails ─────────────────────────────────────────────────────────────────
//
// The same family as the gardener's, deliberately, and with the same honest caveat: these
// are ISOLATE-LOCAL counters, so the effective ceiling is some multiple of the numbers
// below, bounded by concurrency rather than equal to one. See `api/garden.ts` — the
// reasoning there is the reasoning here and is not repeated.
//
// The numbers differ because the acts differ. A mint costs a Redis write and no model
// call, so it is far cheaper than a garden and can be far more permissive; what it is
// defending is not a bill but a store, against somebody looping the button.
//
// ── AND SINCE 2026-08-13 THEY ARE ORDERED, NOT MERELY DIFFERENT ───────────────
// A mint is no longer an occasional act. Every change to a garden mints one, so a person
// playing normally is making one of each per sentence and the two rails are in series. The
// numbers therefore come from `src/rails.ts`, which derives these from the gardener's by an
// explicit multiple — so a person who is still allowed to speak to their garden always has
// an address bar that can keep up with it, and neither file can be retuned into a state
// where this one bites first.

// The per-minute rail covers BOTH VERBS as of 2026-08-15 — see `resolve`. The daily ledgers
// below stay mint-only: a read costs a Redis command and nothing that accumulates, and
// charging reads against the day's mints would let a scan close minting for everybody.
const RATE_LIMIT = { requests: MINT_RAIL.requests, windowMs: RAIL_WINDOW_MS }
const DEFAULT_DAILY_PER_CALLER = MINT_RAIL.dailyPerCaller
const DEFAULT_DAILY_MINTS = MINT_RAIL.daily

/**
 * A minted payload is a share fragment, and `tools/sharesize.mjs` puts the authored garden
 * with its note at 284 characters.
 *
 * IT WAS 4096, AND THAT WAS ROOM FOR SOMETHING OTHER THAN A GARDEN. The comment said four
 * kilobytes was "room for every garden the codec can make and a refusal for anything that is
 * not one", and the first half was true by a factor of two. The measured worst case — every
 * cap at its maximum at once: id 48, title 200, a note at the share cap, a 64-character seed,
 * four poles — is **1775 characters**. Everything above that was room for whatever a caller
 * cared to put there, and `canonical()` below is what makes it unreachable rather than merely
 * unusual.
 *
 * 2048 is that worst case plus about 15%. It is belt-and-braces to the strictness gate, not
 * the gate itself: this bounds what is READ, `canonical()` bounds what is STORED.
 */
const MAX_PAYLOAD_CHARS = 2048
const MAX_BODY_BYTES = 8 * 1024

/** Longer than a Redis round trip has any business being, and short enough that a wedged
 *  store degrades to the long URL while somebody is still looking at the button. */
const STORE_TIMEOUT_MS = 2_000

/** The key space. One prefix, so the store can be read by eye and swept by pattern. */
const KEY_PREFIX = 'g:'

// ── the id ────────────────────────────────────────────────────────────────────
//
// IT LIVES IN `src/world/share.ts` NOW, and the move is the point rather than tidying. The
// id is a pure function of the payload, and once the address bar started holding a short id
// at all times the CLIENT needed to know that function too: it writes `/g/<id>` the moment
// a garden changes, before the store has heard of it, and it can only do that if it can
// compute the same id this file will. Two implementations of one hash would be two answers
// to "what is this garden called" (LAWS §4), so there is one, in the file that already owns
// what a payload is.
//
// `ID_CHARS_MAX` and `ID_RE` stay here: they are about what this ENDPOINT will accept and
// how far it will lengthen on a collision, which is the store's business and not the codec's.

const ID_CHARS_MAX = 26
const ID_RE = /^[0-9abcdefghjkmnpqrstvwxyz]{10,26}$/

// ── the store ─────────────────────────────────────────────────────────────────

export interface Store {
  readonly url: string
  readonly token: string
}

export interface LinkDeps {
  readonly fetch: typeof fetch
  readonly now: () => number
  readonly store: Store | null
  readonly dailyPerCaller: number
  readonly dailyMints: number
}

/**
 * The credentials, by whichever name they arrived under.
 *
 * Vercel's Upstash integration has shipped these as `KV_REST_API_*` (the names it inherited
 * from the retired `@vercel/kv`) and as `UPSTASH_REDIS_REST_*`. Both are read rather than
 * one being asserted, because the alternative is a deployment that provisions correctly and
 * still cannot find its own store — and because a store that is absent is a case this file
 * already has to handle well.
 */
function storeFrom(env: Record<string, string | undefined>): Store | null {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN
  return url && token ? { url, token } : null
}

function budget(raw: string | undefined, fallback: number): number {
  const n = Number(raw)
  // A misspelt or negative budget is the DEFAULT and never zero — a typo in a rail must not
  // close the door. Same rule as the gardener's, same reason.
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
}

export function depsFromEnv(env: Record<string, string | undefined>): LinkDeps {
  return {
    fetch: globalThis.fetch,
    now: () => Date.now(),
    store: storeFrom(env),
    dailyPerCaller: budget(env.LINKS_DAILY_PER_VISITOR, DEFAULT_DAILY_PER_CALLER),
    dailyMints: budget(env.LINKS_DAILY_MINTS, DEFAULT_DAILY_MINTS),
  }
}

/** One Redis command, as a JSON array over HTTPS. Throws on anything that is not a clean
 *  answer, because every caller of this wants the same thing from a broken store: to stop
 *  asking and let the long URL through. */
async function redis(deps: LinkDeps, command: readonly string[]): Promise<unknown> {
  const store = deps.store
  if (!store) throw new Error('no store configured')
  const r = await deps.fetch(store.url, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${store.token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
  })
  if (!r.ok) throw new Error(`store answered ${r.status}`)
  const body = (await r.json()) as { result?: unknown; error?: string }
  if (body.error) throw new Error(`store: ${body.error}`)
  return body.result ?? null
}

// ── the rate limiter and the day's ledger ─────────────────────────────────────
//
// Lifted in shape from `api/garden.ts` rather than imported from it. The two endpoints are
// separate functions in separate isolates with separate counters, so sharing the module
// would share a name and nothing else — and would pull the gardener's module state, its
// prompt and its upstream client into a function that mints strings.

const hits = new Map<string, number[]>()
const perCaller = new Map<string, { day: number; mints: number }>()
const spent = { day: -1, mints: 0 }

const dayOf = (now: number): number => Math.floor(now / 86_400_000)

function overLimit(caller: string, now: number): boolean {
  const cutoff = now - RATE_LIMIT.windowMs
  const seen = (hits.get(caller) ?? []).filter((t) => t > cutoff)
  if (seen.length >= RATE_LIMIT.requests) {
    hits.set(caller, seen)
    return true
  }
  seen.push(now)
  hits.set(caller, seen)
  if (hits.size > 4096) {
    for (const [k, v] of hits) {
      if (v.length === 0 || v[v.length - 1] <= cutoff) hits.delete(k)
      if (hits.size <= 2048) break
    }
  }
  return false
}

function rollover(now: number): void {
  const d = dayOf(now)
  if (spent.day === d) return
  spent.day = d
  spent.mints = 0
  perCaller.clear()
}

/** Why the mint is closed, or null. Checked before the body is read and before the store is
 *  touched, so a declined mint costs a comparison. */
function restingReason(caller: string, deps: LinkDeps, now: number): LinkReason | null {
  rollover(now)
  if (spent.mints >= deps.dailyMints) {
    return { code: 'resting', message: 'Too many links made today.' }
  }
  const seen = perCaller.get(caller)
  if (seen && seen.day === dayOf(now) && seen.mints >= deps.dailyPerCaller) {
    return { code: 'daily-rest', message: 'Too many links made today.' }
  }
  return null
}

function charge(caller: string, now: number): void {
  rollover(now)
  spent.mints++
  const d = dayOf(now)
  const seen = perCaller.get(caller)
  if (seen && seen.day === d) seen.mints++
  else perCaller.set(caller, { day: d, mints: 1 })
  if (perCaller.size > 8192) perCaller.clear()
}

function callerOf(req: Request): string {
  const h = req.headers
  return h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || h.get('cf-connecting-ip') || 'unknown'
}

// ── the wire ──────────────────────────────────────────────────────────────────

export interface LinkReason {
  readonly code: string
  readonly message: string
}

const json = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    },
  })

const fail = (status: number, ...reasons: LinkReason[]): Response => json({ ok: false, reasons }, status)

// ── what the store will hold ──────────────────────────────────────────────────

/**
 * TRUE IF THIS PAYLOAD IS A GARDEN AND NOTHING BESIDE A GARDEN.
 *
 * `decodeGarden(payload).ok` used to be the whole gate, and the comment at its call site
 * claimed it meant "the store cannot be used as free storage for arbitrary bytes by anyone
 * who finds the endpoint". It did not. `decodeGarden` stops reading the moment it has the
 * seed and never looks at what follows, so a real 284-character garden with three and a half
 * thousand characters of anything appended to it decoded `ok` and was stored verbatim — and
 * because the id is a hash of the whole payload, every distinct padding minted a DISTINCT
 * key. Measured before this was written: a garden padded to 4096 characters decoded ok, and
 * two paddings of the same garden produced two ids.
 *
 * ── THE FIX IS STRICTNESS, NOT A SMALLER NUMBER ──────────────────────────────
 * Re-encode what was decoded and require the bytes back. A payload that survives that is one
 * the encoder itself could have written; anything else — trailing bytes, a non-canonical
 * length prefix, a two-byte prefix for a short string, invalid UTF-8 that decodes to U+FFFD,
 * a base64url final character with dirty unused bits, a `hasNote` bit set over an empty note
 * — differs somewhere and is refused whole. Size was never the property worth checking. This
 * is, and it is why NO TTL WAS ADDED (Calvin, 2026-08-15): a short link somebody wrote down
 * must still open in a year, and with this gate the store holds only real gardens, so there
 * is nothing accumulating that a sweep would need to remove.
 *
 * ── WHY THIS CANNOT REFUSE A GENUINE LINK ────────────────────────────────────
 * It rests on `encodeGarden(decodeGarden(p)) === p` for every `p` the encoder can produce,
 * which is a property of the codec and was verified rather than assumed before this shipped:
 * 6,000 valid gardens harvested by bit-flipping real payloads (walking the enum stops, the
 * quantised scalars, every pole count and both string-length prefixes), plus the shipped
 * garden, every fixture, and the worst case at every cap. All byte-identical. It holds by
 * construction too — the quantiser is integer arithmetic in both directions, the length
 * prefix has one legal spelling per length, and the writer is deterministic — but a property
 * this gate REFUSES on is one that has to be measured. `tests/link.test.ts` keeps it measured.
 *
 * Cheap enough to sit in front of the store: one decode and one encode of at most 2 KB, and
 * it runs before any network call rather than after.
 */
function canonical(payload: string): boolean {
  const decoded = decodeGarden(payload)
  if (!decoded.ok) return false
  try {
    return encodeGarden(decoded.garden) === payload
  } catch {
    // Unreachable — a garden that decoded always encodes — so a throw here is a bug in the
    // codec rather than a fact about the payload, and the safe answer to a bug is no.
    return false
  }
}

// ── minting ───────────────────────────────────────────────────────────────────

async function mint(req: Request, deps: LinkDeps): Promise<Response> {
  const now = deps.now()
  const caller = callerOf(req)

  if (overLimit(caller, now)) {
    return fail(429, { code: 'rate-limited', message: 'Too many links at once. Wait a minute.' })
  }
  const resting = restingReason(caller, deps, now)
  if (resting) return fail(503, resting)

  const declared = Number(req.headers.get('content-length') ?? '')
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return fail(413, { code: 'body-too-large', message: 'That request is too large.' })
  }

  let raw: string
  try {
    raw = await req.text()
  } catch {
    return fail(400, { code: 'unreadable-body', message: 'That request body could not be read.' })
  }
  if (raw.length > MAX_BODY_BYTES) {
    return fail(413, { code: 'body-too-large', message: 'That request is too large.' })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return fail(400, { code: 'bad-body', message: 'Expected a JSON object with a "payload" field.' })
  }
  const payload = (parsed as { payload?: unknown })?.payload
  if (typeof payload !== 'string') {
    return fail(400, { code: 'bad-payload', message: 'Expected "payload" to be a string.' })
  }
  if (payload.length === 0 || payload.length > MAX_PAYLOAD_CHARS) {
    return fail(400, { code: 'bad-payload', message: 'That is not a garden link.' })
  }

  // IT HAS TO BE A GARDEN, AND IT HAS TO BE ONLY A GARDEN.
  if (!canonical(payload)) {
    return fail(400, { code: 'not-a-garden', message: 'That is not a garden link.' })
  }

  if (!deps.store) {
    return fail(503, { code: 'no-store', message: 'Short links are not available on this deployment.' })
  }

  try {
    for (let chars = SHORT_ID_CHARS; chars <= ID_CHARS_MAX; chars += 2) {
      const id = await shortIdFor(payload, chars)
      const key = KEY_PREFIX + id

      // NX: write only if absent. The write is the collision check — nothing here trusts
      // the birthday estimate, and two callers minting the same garden at the same instant
      // both end up pointing at one row rather than racing to overwrite it.
      const set = await redis(deps, ['SET', key, payload, 'NX'])
      if (set === 'OK') {
        charge(caller, now)
        return json({ ok: true, id }, 200)
      }

      // Taken. If it holds this very payload the mint is already done and this is the
      // second press of the button — the idempotent case, and the common one.
      const held = await redis(deps, ['GET', key])
      if (held === payload) return json({ ok: true, id }, 200)

      // A real collision: same prefix, different garden. Lengthen and try again. Still a
      // pure function of the payload, so the longer id is as reproducible as the short one.
    }
    return fail(500, { code: 'no-id', message: 'A link could not be made for that garden.' })
  } catch {
    // A store that is down, slow, or refusing. The client's answer to this is the long URL,
    // which is why it is a plain reason and not an alarm.
    return fail(503, { code: 'store-unreachable', message: 'Short links are unavailable just now.' })
  }
}

// ── resolving ─────────────────────────────────────────────────────────────────

/**
 * THE PAYLOAD, HANDED BACK — and deliberately NOT a redirect.
 *
 * `/g/<id>` is served the application itself (`vercel.json` rewrites it to `/index.html`),
 * and the client asks this for the payload and hydrates the world in place. The address bar
 * keeps saying `/g/<id>`, which is the whole point of a short link: one that turns into a
 * 300-character URL the moment it is opened was only ever short in transit.
 *
 * BYTE-IDENTITY IS UNCHANGED AND IS STILL THE GATE. What is returned here is the stored
 * string verbatim, and the client feeds it to `gardenFromHash('#g=' + payload)` — the same
 * function, with the same input, that a fragment visit uses. There is no second decode path
 * to drift from the first, which is why this can be asserted rather than hoped for.
 *
 * Cacheable, unlike anything the gardener returns. The mapping is immutable — the id is a
 * hash of the payload, so a given id can never mean a second thing — and the contents are a
 * garden somebody deliberately published. `no-store` here would be a habit rather than a
 * reason.
 *
 * ── AND IT IS RAILED, WHICH IT WAS NOT UNTIL 2026-08-15 ──────────────────────
 * `overLimit` lived only in `mint`, so this path went straight to Redis with nothing in
 * front of it. The `max-age=300` above does not help against the case that matters: every
 * RANDOM well-formed id is a fresh cache miss, so a scanner spending well-formed nonsense
 * spent one Redis command per request, without limit, against a store whose free plan has
 * 500,000 commands a MONTH. The failure was already graceful and unbilled — a wedged store
 * degrades to the long URL, and the plan cannot auto-upgrade — but the cost landed on the
 * wrong people: every short link anybody had written down would stop opening until the month
 * turned over.
 *
 * So a read now passes the same rail a mint does. Literally the same one — the same `hits`
 * map and the same `RATE_LIMIT` — because a caller is a caller whichever verb they use, and
 * two windows would be two answers to "how fast is this person going" (LAWS §4).
 *
 * IT IS CHECKED BEFORE `ID_RE`, on purpose. The regex is the cheaper comparison, but putting
 * it first would mean a scan of MALFORMED ids never touched the rail at all — and "the rail
 * only counts the requests that were nearly right" is not a rail. Nothing above this line
 * costs anything but a map lookup, and nothing below it is reached without passing.
 */
async function resolve(id: string, req: Request, deps: LinkDeps): Promise<Response> {
  if (overLimit(callerOf(req), deps.now())) {
    return fail(429, { code: 'rate-limited', message: 'Too many links at once. Wait a minute.' })
  }
  if (!ID_RE.test(id)) return notFound()
  if (!deps.store) return notFound()

  let held: unknown
  try {
    held = await redis(deps, ['GET', KEY_PREFIX + id])
  } catch {
    // TRANSIENT, and told apart from `not-found` on purpose: the client says something
    // different for each, because "this link is wrong" and "the shed is locked right now"
    // ask different things of the person reading them.
    return json({ ok: false, reasons: [{ code: 'store-unreachable', message: 'That link could not be opened just now.' }] }, 503)
  }
  if (typeof held !== 'string' || held.length === 0) return notFound()

  return new Response(JSON.stringify({ ok: true, payload: held }), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    },
  })
}

function notFound(): Response {
  return json({ ok: false, reasons: [{ code: 'not-found', message: 'No garden lives at that link.' }] }, 404)
}

// ── the handler ───────────────────────────────────────────────────────────────

export async function handleLinkRequest(req: Request, overrides: Partial<LinkDeps> = {}): Promise<Response> {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
  const deps: LinkDeps = { ...depsFromEnv(env), ...overrides }

  if (req.method === 'POST') return mint(req, deps)
  if (req.method === 'GET') {
    const id = new URL(req.url).searchParams.get('id')
    if (id === null) return fail(400, { code: 'no-id', message: 'That link is missing its id.' })
    return resolve(id, req, deps)
  }
  return fail(405, { code: 'bad-method', message: 'Use POST to make a link and GET to follow one.' })
}

/** The Node door. Identical in shape to `api/garden.ts`'s and duplicated rather than shared:
 *  twenty lines of platform glue is a smaller cost than a private module between two
 *  independent server surfaces, and importing the gardener would pull its prompt, its
 *  upstream client and its module state into a function that mints strings. */
export default function handler(req: Request | NodeRequest, res?: NodeResponse): Promise<Response> | Promise<void> {
  if (typeof (req as Request).headers?.get === 'function') return handleLinkRequest(req as Request)
  return respondToNode(req as NodeRequest, res as NodeResponse)
}

interface NodeRequest extends AsyncIterable<Uint8Array> {
  readonly method?: string
  readonly url?: string
  readonly headers: Record<string, string | string[] | undefined>
}
interface NodeResponse {
  statusCode: number
  setHeader(name: string, value: string): void
  end(chunk?: string | Uint8Array): void
}

async function respondToNode(req: NodeRequest, res: NodeResponse): Promise<void> {
  const chunks: Uint8Array[] = []
  let total = 0
  for await (const c of req) {
    chunks.push(c)
    total += c.byteLength
  }
  const body = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    body.set(c, at)
    at += c.byteLength
  }

  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === 'string') headers.set(k, v)
    else if (Array.isArray(v)) headers.set(k, v.join(', '))
  }

  const method = req.method ?? 'GET'
  const request = new Request(`https://garden.invalid${req.url ?? '/'}`, {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : body,
  })

  const response = await handleLinkRequest(request)
  res.statusCode = response.status
  response.headers.forEach((v, k) => res.setHeader(k, v))
  res.end(new Uint8Array(await response.arrayBuffer()))
}

/** Reset every ceiling this isolate holds. Test-only, exactly as the gardener's is: a rail
 *  left tripped would make every later assertion a lie. */
export function __resetLimits(): void {
  hits.clear()
  perCaller.clear()
  spent.day = -1
  spent.mints = 0
}
