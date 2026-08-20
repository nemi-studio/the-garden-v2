/**
 * /api/garden — THE GARDENER'S SERVER SURFACE, AND THE ONLY ONE THAT HOLDS THE MODEL KEY.
 *
 * It was the only server surface in this project until `api/link.ts` joined it. That one
 * mints short links and holds a store token; this one holds `ANTHROPIC_API_KEY` and is the
 * only thing in the repository that may.
 *
 * Prose in, schema out. It holds the API key, calls the model, and runs the answer through
 * the trust boundary. It is called **once per garden, ever**: the answer is encoded into a
 * URL fragment and every revisit and every share renders from that, with no network at all
 * (GARDENER.md §0).
 *
 * ── WHAT IT IS, MECHANICALLY ─────────────────────────────────────────────────
 * A standard `Request → Response` function with **no vendor imports**. That is what lets
 * one implementation serve three call sites without an adapter to drift:
 *
 *   · Vercel Node/Fluid, in production  — `export default handler`
 *   · Vite dev middleware, locally      — `vite.config.ts` adapts node req/res to it
 *   · `node --test`, with a mock fetch  — `handleGardenRequest(req, { fetch })`
 *
 * The third one is why `deps` exists. The endpoint cannot tell a recorded response from a
 * live one, so the mock corpus exercises this file's request construction, its parsing, its
 * refusal path and its error paths — not a second implementation that resembles it.
 *
 * ── THE KEY ──────────────────────────────────────────────────────────────────
 * `ANTHROPIC_API_KEY`, from the environment, read at request time and never at module
 * scope. Nothing in `src/` imports this file, and `tools/nokeys.mjs` greps the built bundle
 * to prove it — because a secret that leaks does so through a file someone BELIEVED was
 * server-side, and the only instrument that catches a wrong belief is one that reads the
 * artifact that actually ships.
 *
 * ── DEGRADATION IS DETERMINISTIC ─────────────────────────────────────────────
 * Every failure path returns the same JSON shape — `{ ok: false, reasons: [...] }` — with a
 * stable machine-readable `code`. The same input always produces the same reasons. That is
 * SCHEMA.md §4's rule about the validator, extended to the thing that calls it: a bad
 * request should be REPRODUCIBLE rather than merely bad.
 *
 * Nothing here ever returns a stack trace, an upstream error body, or the key.
 */

import { GARDENER_RAIL, RAIL_WINDOW_MS } from '../src/rails.ts'
import { serializeSchema, validateSchema, type Issue } from '../src/world/validation.ts'
import { applyGardenFloor, type FloorIssue } from '../src/world/floor.ts'
import { encodeGarden } from '../src/world/share.ts'
import { applyPatch, diffFields, patchFromChanges, reachFromAnswer } from '../src/world/patch.ts'
import { reachNote, REACH_BACKSTOP } from '../src/world/reach.ts'
import type { GardenSchema } from '../src/world/schema.ts'
import { facingFrom, standingFrom, type Standing } from '../src/world/facing.ts'
import {
  GARDENER_MODEL,
  GARDENER_PROMPT_VERSION,
  GARDENER_SYSTEM,
  PATCH_SCHEMA,
  RESPONSE_SCHEMA,
  tendTurn,
  userTurn,
} from '../src/gardener/gardenerPrompt.ts'

/** Runs on Vercel's default runtime (Node, Fluid Compute) rather than Edge, and the reason
 *  is `UPSTREAM_TIMEOUT_MS` below. This function does not stream — it is one considered
 *  answer, returned whole — and Edge caps a non-streaming response at about 25 s while
 *  ignoring `maxDuration` altogether. Declaring `runtime: 'edge'` would therefore have cut
 *  the 60 s budget this file is written around to 25 s, with `vercel.json` still reading as
 *  though 60 were honoured. Nothing here imports a vendor API, so the choice is a deployment
 *  decision and not a code one; `vercel.json` carries the matching `maxDuration`. */

/** The world every prose garden grows on. Duplicated from `config.ts` rather than imported
 *  because that module reads a URL through `lookdev.ts` and this one runs on a server with
 *  no `location`. `tests/endpoint.test.ts` asserts the two agree. */
export const PROSE_SEED = 'the-garden-v2'

// ── the caps ──────────────────────────────────────────────────────────────────
//
// Every one of these is a number a bored person can reach and a determined one cannot.
// GARDENER.md §7 says so out loud rather than implying a security posture this does not
// have: real limits need shared state and shared state is a database, which this lane
// deliberately does not build.

/** Bytes of request body. A description is a sentence or two; this is two orders of
 *  magnitude more than that, and it is read BEFORE the body is parsed. */
const MAX_BODY_BYTES = 8 * 1024

/** Characters of prose. Matched to `SHARE_NOTE_MAX_BYTES` so the note the model copies
 *  back always fits in a link without the codec having to truncate it (GARDENER.md §1.2). */
export const MAX_PROSE_CHARS = 1000

/** Output tokens. Thinking and response text share this budget on Claude Opus 5, so it is
 *  sized for a ~400-token document plus room to think, and it is a HARD ceiling — a
 *  truncated answer is reported as a reason rather than parsed as far as it got. */
const MAX_TOKENS = 8192

/** Requests per IP per window. Best effort: an edge function is per-isolate, so this
 *  bounds a keyboard rather than an adversary.
 *
 *  THE NUMBER LIVES IN `src/rails.ts` because it is no longer only this endpoint's business:
 *  every tend now also mints a short link, so the two endpoints' ceilings are in series and
 *  this one is deliberately the tighter of the pair. See that file. */
const RATE_LIMIT = { requests: GARDENER_RAIL.requests, windowMs: RAIL_WINDOW_MS }

/**
 * ── THE RAILS (GARDENER.md §7) ───────────────────────────────────────────────
 *
 * Two ceilings above the per-minute one, and they answer two different questions.
 *
 *   PER VISITOR, PER DAY — how much ONE person may ask for. The minute limit stops a stuck
 *                          key; this stops an afternoon.
 *   THE BREAKER          — how much THIS DEPLOYMENT will spend in a day, over everyone.
 *                          It is the one that has a bill attached to it.
 *
 * Both are tunable from the environment, because the right number is a property of whose
 * card is on the account and not of this file.
 *
 * ── WHAT THEY ARE, HONESTLY ──────────────────────────────────────────────────
 * Isolate-local counters, exactly like the rate limiter above and with exactly the same
 * caveat, which is worth restating rather than implying a posture this does not have: an
 * edge deployment runs many isolates, each keeps its own ledger, and the effective ceiling
 * is therefore SOME MULTIPLE of the number below — bounded by concurrency, not by one. A
 * true breaker needs shared state, shared state is a database, and this project does not
 * have one (and a garden costs one call, ever, so it does not need one).
 *
 * What this DOES buy, and it is the thing that was actually at risk: a single runaway
 * client, a scraper, or a loop in somebody's script cannot spend an unbounded amount before
 * anyone notices, and when the ceiling is reached the answer is a sentence rather than a
 * failed charge. Both facts are stated in DECISIONS so nobody later reads this as a
 * guarantee it is not.
 */
const DEFAULT_DAILY_PER_CALLER = GARDENER_RAIL.dailyPerCaller
const DEFAULT_DAILY_CALLS = GARDENER_RAIL.daily
/** Output tokens across the day. Output is what costs; input is cached (see `requestBody`). */
const DEFAULT_DAILY_OUTPUT_TOKENS = 400_000

/** In-flight requests across this isolate. A ceiling on what one cold isolate can spend
 *  while the rate limiter is still learning about a caller. */
const MAX_CONCURRENT = 8

/** Upstream request timeout. Longer than a considered answer and shorter than a browser's
 *  patience; a timeout is a reason, not a hang. */
const UPSTREAM_TIMEOUT_MS = 60_000

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages'
const ANTHROPIC_VERSION = '2023-06-01'

/**
 * Server-side refusal fallback. Claude Opus 5's safety classifiers can decline a request
 * with a 200 and `stop_reason: "refusal"`; `fallbacks: "default"` re-runs it on Anthropic's
 * recommended substitute inside the same call, routed by refusal category.
 *
 * A description of a garden has close to no refusal surface, so this is belt-and-braces —
 * and it is BEHIND A DEGRADATION rather than simply switched on, because it is a beta
 * parameter this lane has no way to verify without a key: if the API rejects the beta with
 * a 400, `callModel` retries once without it. An untested flag on the critical path is a
 * flag that can only be found by a stranger; an untested flag with a fallback is a flag
 * that can only cost one round trip. Set `GARDENER_FALLBACKS=off` to skip it entirely.
 */
const FALLBACK_BETA = 'server-side-fallback-2026-07-01'

// ── the wire ──────────────────────────────────────────────────────────────────

export interface GardenReason {
  /** Stable and machine-readable. The entry page maps it to a sentence; the tests assert
   *  on it, so a message can be reworded without breaking a gate. */
  readonly code: string
  readonly message: string
}

export interface GardenOk {
  readonly ok: true
  /** The validated, floored schema. */
  readonly schema: unknown
  readonly seed: string
  /** The share payload, computed here so the client and the server cannot disagree about
   *  what this garden's link is. */
  readonly share: string
  /** Everything the boundary and the floor moved, in the order they moved it. Warnings, not
   *  errors — a clamped garden is a working garden, and the entry page says so quietly. */
  readonly notes: ReadonlyArray<{ path: string; message: string; got?: unknown; used?: unknown }>
  readonly promptVersion: string
  /** The model's own `usage` block, passed through verbatim. Additive and harmless — it
   *  carries token counts and nothing about the account or the key — and it is what makes
   *  the cost of a garden visible from the outside, which matters because the gardener is
   *  called once per garden and that figure is a world's whole lifetime cost. */
  readonly usage?: unknown
  /** Which model actually answered. On a server-side fallback this is NOT the model that
   *  was asked, and that is exactly when you want to know. */
  readonly model?: string
  /** TEND ONLY · the leaf paths at which the revision differs from the garden that was
   *  sent. Absent on a grow, where the answer is the whole garden. */
  readonly changed?: readonly string[]
  /**
   * TEND ONLY · one clause for the person who spoke, or absent.
   *
   * Present when the sentence landed on a NEIGHBOUR rather than on the thing it named
   * ("purple, in this garden's plum."), when it asked for something this world does not have
   * ("This garden has no wind."), or — as a backstop — when nothing moved at all and nothing
   * else explained why. Absent when the gardener simply did what was asked, which is the
   * common case and needs no narration.
   *
   * COMPOSED HERE, from a table in `src/world/reach.ts`, and never written by the model:
   * the gardener supplies the visitor's own word and the field it used, and the description
   * of what this world actually did comes from the repository. See that file's header.
   */
  readonly said?: string
}

export interface GardenFail {
  readonly ok: false
  readonly reasons: readonly GardenReason[]
}

export interface GardenerDeps {
  readonly fetch: typeof globalThis.fetch
  readonly apiKey: string | undefined
  readonly model: string
  readonly effort: string
  readonly fallbacks: boolean
  /** Injected so the rate limiter is testable without a clock. */
  readonly now: () => number
  /** The rails. Injected for the same reason `now` is: a ceiling with no test that reaches
   *  it is a ceiling nobody knows the shape of. */
  readonly dailyPerCaller: number
  readonly dailyCalls: number
  readonly dailyOutputTokens: number
}

/** A positive integer from the environment, or the default. A misspelt or negative value is
 *  the default rather than zero — a typo in a budget variable must not close the gardener. */
function budget(raw: string | undefined, fallback: number): number {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
}

function envDeps(): GardenerDeps {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
  return {
    fetch: globalThis.fetch,
    apiKey: env.ANTHROPIC_API_KEY,
    model: env.GARDENER_MODEL || GARDENER_MODEL,
    effort: env.GARDENER_EFFORT || 'medium',
    fallbacks: env.GARDENER_FALLBACKS !== 'off',
    now: () => Date.now(),
    dailyPerCaller: budget(env.GARDENER_DAILY_PER_VISITOR, DEFAULT_DAILY_PER_CALLER),
    dailyCalls: budget(env.GARDENER_DAILY_CALLS, DEFAULT_DAILY_CALLS),
    dailyOutputTokens: budget(env.GARDENER_DAILY_OUTPUT_TOKENS, DEFAULT_DAILY_OUTPUT_TOKENS),
  }
}

const json = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      // Nothing here is cacheable and nothing here should be stored: the request body is
      // someone's sentence.
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    },
  })

const fail = (status: number, ...reasons: GardenReason[]): Response =>
  json({ ok: false, reasons } satisfies GardenFail, status)

// ── the rate limiter ──────────────────────────────────────────────────────────
//
// A Map in an isolate. Honest about what it is (see the constants above). Swept on write
// rather than on a timer, because an edge isolate has no timer worth trusting and an
// unswept map is a leak.

const hits = new Map<string, number[]>()
let inFlight = 0

function overLimit(ip: string, now: number): boolean {
  const cutoff = now - RATE_LIMIT.windowMs
  const seen = (hits.get(ip) ?? []).filter((t) => t > cutoff)
  if (seen.length >= RATE_LIMIT.requests) {
    hits.set(ip, seen)
    return true
  }
  seen.push(now)
  hits.set(ip, seen)
  // Bound the map itself, or a spread of single-request callers is a slow leak.
  if (hits.size > 4096) {
    for (const [k, v] of hits) {
      if (v.length === 0 || v[v.length - 1] <= cutoff) hits.delete(k)
      if (hits.size <= 2048) break
    }
  }
  return false
}

// ── the day's ledger ──────────────────────────────────────────────────────────
//
// One counter for the deployment and one map for its visitors, both rolled over at UTC
// midnight. Swept on rollover rather than on a timer, for the same reason the map above is
// swept on write: an edge isolate has no timer worth trusting.

/** UTC day number. Never a locale date — a budget that reset at a different moment in every
 *  region would be a budget with as many midnights as it has isolates. */
const dayOf = (now: number): number => Math.floor(now / 86_400_000)

const spent = { day: -1, calls: 0, output: 0 }
/** Per caller: the day they were last seen, and how many gardens they asked for in it. */
const perCaller = new Map<string, { day: number; calls: number }>()

function rollover(now: number): void {
  const day = dayOf(now)
  if (spent.day === day) return
  spent.day = day
  spent.calls = 0
  spent.output = 0
  // The visitor map is dropped whole rather than aged entry by entry: at a rollover every
  // entry in it is stale by definition, so there is nothing to preserve and nothing to walk.
  perCaller.clear()
}

/**
 * WHY THE GARDENER IS RESTING, or null if it is not.
 *
 * Checked BEFORE the model is called and before the body is even read, so a declined request
 * costs this deployment a comparison. `daily-rest` is one visitor's own allowance and
 * `resting` is everybody's; the visitor is told the same sentence either way, because the
 * difference between "you have had a lot today" and "the garden has had a lot today" is not
 * a difference anyone standing in a garden should have to care about. The CODES differ so
 * that a log, and `tests/endpoint.test.ts`, can tell them apart.
 */
function restingReason(caller: string, deps: GardenerDeps, now: number): GardenReason | null {
  rollover(now)
  if (spent.calls >= deps.dailyCalls || spent.output >= deps.dailyOutputTokens) {
    return { code: 'resting', message: 'The gardener is resting.' }
  }
  const seen = perCaller.get(caller)
  if (seen && seen.day === dayOf(now) && seen.calls >= deps.dailyPerCaller) {
    return { code: 'daily-rest', message: 'The gardener is resting.' }
  }
  return null
}

/** Charge one call to the day, to the deployment and to the caller. Called at DISPATCH, not
 *  on success: an upstream that times out has still been paid for. */
function charge(caller: string, now: number): void {
  rollover(now)
  spent.calls++
  const seen = perCaller.get(caller)
  if (seen && seen.day === dayOf(now)) seen.calls++
  else perCaller.set(caller, { day: dayOf(now), calls: 1 })
  // Bound the map for the same reason `hits` is bounded — a day's worth of single-request
  // callers is a day's worth of entries.
  if (perCaller.size > 8192) {
    for (const [k, v] of perCaller) {
      if (v.day !== dayOf(now)) perCaller.delete(k)
      if (perCaller.size <= 4096) break
    }
  }
}

/** Charge what the answer actually cost. Read off the model's own `usage` block, so the
 *  breaker is measuring spend rather than estimating it. */
function chargeOutput(usage: unknown, now: number): void {
  rollover(now)
  const out = (usage as { output_tokens?: unknown })?.output_tokens
  if (typeof out === 'number' && Number.isFinite(out) && out > 0) spent.output += out
}

function callerOf(req: Request): string {
  const h = req.headers
  return (
    h.get('x-forwarded-for')?.split(',')[0].trim() ||
    h.get('x-real-ip') ||
    h.get('cf-connecting-ip') ||
    'unknown'
  )
}

// ── the model call ────────────────────────────────────────────────────────────

interface ModelAnswer {
  readonly text: string | null
  readonly reason: GardenReason | null
  /** HTTP status to hand back when `reason` is set. */
  readonly status: number
  readonly usage?: unknown
  readonly model?: string
  /** True when the request that succeeded was the one WITHOUT the fallbacks beta — i.e.
   *  the API refused the beta and the degradation fired. The single fact this lane could
   *  not establish without a key. */
  readonly betaRefused?: boolean
}

/**
 * WHAT IS BEING ASKED FOR.
 *
 * `grow` is Phase 3B's request, character for character. `tend` differs in exactly two
 * places — the user turn and the response format — and in NEITHER of the two places that
 * would cost money: the system prompt is byte-identical, so a tend reads the same cache
 * entry a grow wrote, and the answer is a patch rather than a document, so it is shorter.
 */
type Task =
  | { readonly kind: 'grow'; readonly prose: string }
  | {
      readonly kind: 'tend'
      readonly prose: string
      readonly current: GardenSchema
      /**
       * Which way the person speaking is facing, as four compass points — or `undefined`,
       * which is every client before today and every tool in `tools/`. It reaches the user
       * turn and nothing else: not the schema, not the floor, not the link, not the world
       * ([LAWS §20](LAWS.md)).
       */
      readonly standing?: Standing
    }

function requestBody(task: Task, deps: GardenerDeps, withFallbacks: boolean): unknown {
  const tending = task.kind === 'tend'
  return {
    model: deps.model,
    max_tokens: MAX_TOKENS,
    // An array with a cache breakpoint: the system prompt is frozen and large, the prose
    // is short and different every time, so the stable part is the whole prefix and the
    // volatile part is entirely after it (shared/prompt-caching's one invariant).
    system: [{ type: 'text', text: GARDENER_SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [
      {
        role: 'user',
        content: tending
          ? tendTurn(serializeSchema(task.current), task.prose, task.standing)
          : userTurn(task.prose),
      },
    ],
    output_config: {
      effort: deps.effort,
      format: { type: 'json_schema', schema: tending ? PATCH_SCHEMA : RESPONSE_SCHEMA },
    },
    ...(withFallbacks ? { fallbacks: 'default' } : {}),
  }
}

function headersFor(deps: GardenerDeps, withFallbacks: boolean): Record<string, string> {
  return {
    'content-type': 'application/json',
    'anthropic-version': ANTHROPIC_VERSION,
    'x-api-key': deps.apiKey as string,
    ...(withFallbacks ? { 'anthropic-beta': FALLBACK_BETA } : {}),
  }
}

/** The text of the first `text` block, or null. Written defensively on purpose: this is
 *  parsing a document from a network, and every `?.` here is a crash that does not happen
 *  in front of someone waiting for a garden. */
function textOf(body: unknown): string | null {
  const content = (body as { content?: unknown })?.content
  if (!Array.isArray(content)) return null
  for (const block of content) {
    if (block && typeof block === 'object' && (block as { type?: string }).type === 'text') {
      const t = (block as { text?: unknown }).text
      if (typeof t === 'string' && t.trim() !== '') return t
    }
  }
  return null
}

async function callModel(task: Task, deps: GardenerDeps): Promise<ModelAnswer> {
  let betaRefused = false
  const attempt = async (withFallbacks: boolean): Promise<Response> => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS)
    try {
      return await deps.fetch(ANTHROPIC_URL, {
        method: 'POST',
        headers: headersFor(deps, withFallbacks),
        body: JSON.stringify(requestBody(task, deps, withFallbacks)),
        signal: ctrl.signal,
      })
    } finally {
      clearTimeout(timer)
    }
  }

  let res: Response
  try {
    res = await attempt(deps.fallbacks)
  } catch (e) {
    const aborted = (e as Error)?.name === 'AbortError'
    return {
      text: null,
      status: aborted ? 504 : 502,
      reason: aborted
        ? { code: 'upstream-timeout', message: 'The gardener took too long to answer.' }
        : { code: 'upstream-unreachable', message: 'The gardener could not be reached.' },
    }
  }

  // THE ONE DEGRADATION. `fallbacks` is a beta parameter this lane cannot verify without a
  // key (see FALLBACK_BETA). If the API refuses the beta, drop it and try once more — a
  // request that works without a safety net beats a request that never happens.
  if (res.status === 400 && deps.fallbacks) {
    const body = await res.text().catch(() => '')
    if (/fallback|anthropic-beta|beta/i.test(body)) {
      betaRefused = true
      try {
        res = await attempt(false)
      } catch {
        return {
          text: null,
          status: 502,
          reason: { code: 'upstream-unreachable', message: 'The gardener could not be reached.' },
        }
      }
    } else {
      return {
        text: null,
        status: 502,
        // The upstream body is deliberately NOT forwarded: it is the one place an error
        // path could echo something about the key or the account back to a stranger.
        reason: { code: 'upstream-rejected', message: 'The gardener refused the request.' },
      }
    }
  }

  if (res.status === 429) {
    return { text: null, status: 429, reason: { code: 'upstream-busy', message: 'The gardener is busy. Try again in a moment.' } }
  }
  if (!res.ok) {
    return {
      text: null,
      status: res.status >= 500 ? 502 : 502,
      reason: { code: 'upstream-error', message: 'The gardener could not answer.' },
    }
  }

  let body: unknown
  try {
    body = await res.json()
  } catch {
    return { text: null, status: 502, reason: { code: 'upstream-unreadable', message: 'The gardener answered with something that was not a garden.' } }
  }

  // Check `stop_reason` BEFORE reading content. On a refusal the content array is empty
  // (pre-output) or partial (mid-stream), and indexing into it is how this file would
  // crash in front of someone rather than explain itself.
  const stop = (body as { stop_reason?: unknown })?.stop_reason
  if (stop === 'refusal') {
    return {
      text: null,
      status: 422,
      reason: {
        code: 'refused',
        message: 'The gardener would not describe that. Try describing a garden.',
      },
    }
  }
  if (stop === 'max_tokens') {
    return {
      text: null,
      status: 502,
      reason: { code: 'answer-truncated', message: 'The gardener ran out of room mid-answer.' },
    }
  }

  const text = textOf(body)
  if (text === null) {
    return { text: null, status: 502, reason: { code: 'empty-answer', message: 'The gardener answered with nothing.' } }
  }
  return {
    text,
    status: 200,
    reason: null,
    usage: (body as { usage?: unknown }).usage,
    model: (body as { model?: string }).model,
    betaRefused,
  }
}

// ── the handler ───────────────────────────────────────────────────────────────

/**
 * Pull the prose out of a request body, refusing anything that is not one string.
 *
 * Deliberately strict where the validator is deliberately forgiving, and the asymmetry is
 * the point: the validator's caller is a language model whose half-right answer still
 * describes a garden, and this function's caller is an HTTP client whose wrong-shaped body
 * describes nothing at all.
 */
function proseFrom(body: unknown): { prose: string } | { reason: GardenReason } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { reason: { code: 'bad-body', message: 'Expected a JSON object with a "prose" field.' } }
  }
  const raw = (body as { prose?: unknown }).prose
  if (typeof raw !== 'string') {
    return { reason: { code: 'bad-prose', message: 'Expected "prose" to be a string.' } }
  }
  // Strip control characters other than newline and tab. Not a security measure — the
  // prose is never interpreted as anything — but a garden's `note` is round-tripped into a
  // URL and rendered, and a stray NUL there is a puzzle nobody needs.
  const prose = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
  if (prose === '') {
    return { reason: { code: 'empty-prose', message: 'Say something about the garden.' } }
  }
  if (prose.length > MAX_PROSE_CHARS) {
    return {
      reason: {
        code: 'prose-too-long',
        message: `A description is a sentence or two — ${MAX_PROSE_CHARS} characters at most. That was ${prose.length}.`,
      },
    }
  }
  return { prose }
}

/**
 * Pull the CURRENT GARDEN out of a request body, if there is one there.
 *
 * `undefined` means "no garden was sent" — the Phase 3B request, which grows one. A
 * malformed `schema` is deliberately NOT an error: it goes through `validateSchema` like
 * everything else, and what comes out is a legal garden to tend. The asymmetry with
 * `proseFrom` is the same asymmetry as always — the prose is what a person typed and has to
 * be right; the schema arrived from a client that decoded it from a URL, and the boundary
 * exists precisely so that its being wrong is survivable.
 */
function currentFrom(body: unknown): GardenSchema | undefined {
  const raw = (body as { schema?: unknown })?.schema
  if (raw === undefined || raw === null) return undefined
  return validateSchema(raw).schema
}

/**
 * The seed this garden grows on.
 *
 * Phase 3B had exactly one, because prose carried no seed. Phase 4 gives every visit its
 * own country (TENDING.md §1.1), so a tend has to be told which one or the link it returns
 * would be for the right garden in the wrong place. Absent → `PROSE_SEED`, which is what
 * every tool and every Phase 3B client sends.
 *
 * Bounded by the codec's own `SEED_MAX`, and not otherwise inspected: a seed is a name.
 */
function seedFrom(body: unknown): string {
  const raw = (body as { seed?: unknown })?.seed
  return typeof raw === 'string' && raw.length > 0 && raw.length <= 64 ? raw : PROSE_SEED
}

/**
 * The endpoint, as a pure-ish function of a `Request`.
 *
 * `deps` is partial so a caller overrides only what it needs; everything else comes from
 * the environment. `tests/endpoint.test.ts` supplies `fetch` and `now`.
 */
export async function handleGardenRequest(req: Request, overrides: Partial<GardenerDeps> = {}): Promise<Response> {
  const deps: GardenerDeps = { ...envDeps(), ...overrides }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { allow: 'POST, OPTIONS' } })
  }
  if (req.method !== 'POST') {
    return fail(405, { code: 'method', message: 'POST a JSON body with a "prose" field.' })
  }

  // The length check comes BEFORE the read, so an oversize body is refused rather than
  // buffered. A body with no length header is still read, and still bounded — the read
  // below is capped by the same number.
  const declared = Number(req.headers.get('content-length') ?? '0')
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return fail(413, { code: 'body-too-large', message: 'That request is too large.' })
  }

  if (!deps.apiKey) {
    // Said plainly, because the person who sees this is running it locally without a key
    // and the useful information is which variable to set — never the value of anything.
    return fail(503, {
      code: 'no-key',
      message: 'This deployment has no gardener configured (ANTHROPIC_API_KEY is unset).',
    })
  }

  const now = deps.now()
  const caller = callerOf(req)
  if (overLimit(caller, now)) {
    return fail(429, { code: 'rate-limited', message: 'Too many gardens at once. Wait a minute.' })
  }
  // THE RAILS, before the body is read and long before the model is called: a declined
  // request must cost this deployment nothing but a comparison.
  const resting = restingReason(caller, deps, now)
  if (resting) return fail(503, resting)
  if (inFlight >= MAX_CONCURRENT) {
    return fail(503, { code: 'busy', message: 'Too many gardens growing at once. Try again in a moment.' })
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
    return fail(400, { code: 'bad-json', message: 'That request body was not JSON.' })
  }

  const got = proseFrom(parsed)
  if ('reason' in got) return fail(400, got.reason)

  // THE ONE BRANCH IN THIS FILE. A body carrying a garden is a TEND; a body without one is
  // Phase 3B's request and takes Phase 3B's path, character for character.
  const current = currentFrom(parsed)
  // WHICH WAY THEY ARE LOOKING, and only that. Absent on every request this endpoint has
  // ever served until today, and absent is not a default — see `facingFrom`. It is read
  // only on the tend branch because a grow has nobody standing anywhere.
  const facing = facingFrom(parsed)
  const task: Task = current
    ? {
        kind: 'tend',
        prose: got.prose,
        current,
        ...(facing !== undefined ? { standing: standingFrom(facing) } : {}),
      }
    : { kind: 'grow', prose: got.prose }
  const seed = seedFrom(parsed)

  let answer: ModelAnswer
  inFlight++
  // Charged HERE rather than after the answer lands: the call is about to be made, and a
  // request that times out has still been paid for. A breaker that only counted successes
  // would be a breaker an unhealthy upstream could walk straight through.
  charge(caller, now)
  try {
    answer = await callModel(task, deps)
  } finally {
    inFlight--
  }
  chargeOutput(answer.usage, now)
  if (answer.reason) return fail(answer.status, answer.reason)

  // ── the trust boundary, on the ordinary path and not as a fallback ──
  let doc: unknown
  try {
    doc = JSON.parse(answer.text as string)
  } catch {
    return fail(502, { code: 'answer-not-json', message: 'The gardener answered with something that was not a garden.' })
  }

  /**
   * THE MINIMAL-DIFF LAW, AS A LINE OF CODE.
   *
   * On a tend, what came back is a PATCH, and `applyPatch` writes only the fields it names
   * onto the garden that was sent. Everything else is the caller's own bytes, returned
   * unexamined — so "fields the utterance does not address come back bit-identical" is not
   * a behaviour of the model, it is a property of this expression (`src/world/patch.ts`).
   *
   * On a grow it is a whole document, exactly as before.
   *
   * `schemaVersion` is the engine's stamp in both cases — asking a gardener which build of
   * the renderer it is describing is not a question a gardener has.
   */
  const candidate =
    task.kind === 'tend'
      ? { ...applyPatch(task.current, patchFromChanges(doc)), schemaVersion: 1 }
      : doc && typeof doc === 'object' && !Array.isArray(doc)
        ? { ...(doc as object), schemaVersion: 1 }
        : doc

  // THE DEFAULTS ARE THE GARDEN YOU ARE STANDING IN. A malformed revision degrades toward
  // the world under your feet rather than toward the authored one — which is the same rule
  // the validator has always had ("degrade toward a world somebody described"), pointed at
  // the right world now that there is a better one than the shipped default.
  const validated = task.kind === 'tend' ? validateSchema(candidate, task.current) : validateSchema(candidate)
  if (!validated.ok) {
    // The three charter rejections. Every one of them still returns a world, so this is a
    // choice: the ENTRY PAGE refuses rather than booting a garden nobody described
    // (GARDENER.md §4). A validator that fell back to the authored world here would hand
    // someone the shipped garden and let them believe it was theirs.
    const errs = validated.issues.filter((i) => i.severity === 'error')
    return fail(422, ...errs.map((i) => ({ code: 'refused-schema', message: `${i.path || 'the description'}: ${i.message}` })))
  }

  const floored = applyGardenFloor(validated.schema)

  const notes = [
    ...validated.issues.map((i: Issue) => ({ path: i.path, message: i.message, got: i.got, used: i.used })),
    ...floored.issues.map((i: FloorIssue) => ({ path: i.path, message: i.message, got: i.got, used: i.used })),
  ]

  /**
   * ── WHAT THE GARDEN SAYS BACK, AND THE TWO THINGS THAT KEEP IT HONEST ──────
   *
   * Measured before this lane, over thirty ordinary visitor sentences: four in thirty moved
   * nothing and said nothing. A silent no-op is the one answer a garden may never give
   * somebody who spoke to it — they cannot tell it from a bug, from a slow frame, or from
   * being ignored, and the next thing they do is say it again and get nothing twice.
   *
   *   1. IT IS CHECKED AGAINST THE REAL DIFF. `reachNote` is handed `changed`, so a note
   *      naming a field that did not move is dropped rather than shown. The model chooses
   *      which row of the voice table to read; the diff decides whether the row is true.
   *   2. IT CANNOT INVENT A COLOUR. The descriptive half comes from `src/world/reach.ts`,
   *      next to the hues it describes. The model contributes the visitor's own word.
   *
   * And when the world did not move at all and nothing above produced a sentence, the
   * backstop fires — a deliberately poor sentence, counted by `tools/vocabulary.mjs`,
   * because a backstop that read well is a backstop nobody hurries to stop needing.
   */
  const changed = task.kind === 'tend' ? diffFields(task.current, floored.schema) : undefined
  let said: string | undefined
  if (task.kind === 'tend' && changed) {
    said = reachNote(reachFromAnswer(doc), changed, floored.schema) ?? undefined
    const moved = changed.some((p) => p !== 'id' && p !== 'title' && p !== 'note')
    if (!said && !moved) said = REACH_BACKSTOP
  }

  let share: string
  try {
    share = encodeGarden({ schema: floored.schema, seed })
  } catch {
    // Unreachable by construction — a validated, floored schema always encodes — so if it
    // ever fires it is a bug in the codec rather than in the answer, and it says so.
    return fail(500, { code: 'unshareable', message: 'That garden could not be made into a link.' })
  }

  return json(
    {
      ok: true,
      schema: floored.schema,
      seed,
      share,
      notes,
      promptVersion: GARDENER_PROMPT_VERSION,
      usage: answer.usage,
      model: answer.model,
      // WHAT ACTUALLY MOVED. Computed here rather than by the client, because the endpoint
      // is the only place that has both ends of the revision in its hands at once — and
      // because the engine reads it to decide which layers of the world a transition has to
      // rebuild at all (TENDING.md §4.7). On a grow it is absent: everything moved.
      //
      // Computed ONCE, above, because the reach note is checked against this same list and
      // two calls to `diffFields` would be two answers to what moved.
      ...(changed ? { changed } : {}),
      ...(said ? { said } : {}),
    } satisfies GardenOk,
    200,
  )
}

/** ── THE FOURTH CALL SITE ─────────────────────────────────────────────────────
 *
 *  `handleGardenRequest` speaks `Request → Response` and nothing else; that is what lets
 *  the dev middleware, `node --test` and production all run this one implementation. The
 *  default export is the only part that has to care who is calling.
 *
 *  Vercel's Node runtime hands a handler Node's `(req, res)`, not a `Request` — so the
 *  Web-standard signature that Edge would have satisfied natively fails there with
 *  `req.headers.get is not a function`. This adapts, in the same shape and for the same
 *  reason `vite.config.ts` does: read the body off the stream, copy the headers into a
 *  `Headers`, build the `Request` the handler already speaks, write the `Response` back.
 *
 *  It stays an ADAPTER, not a second implementation. Nothing below reimplements a decision
 *  the handler makes, there is still no vendor import in this file, and a `Request` handed
 *  in directly — which is what the tests and the dev server do — takes the first branch and
 *  never touches any of it. */
export default function handler(req: Request | NodeRequest, res?: NodeResponse): Promise<Response> | Promise<void> {
  if (typeof (req as Request).headers?.get === 'function') return handleGardenRequest(req as Request)
  return respondToNode(req as NodeRequest, res as NodeResponse)
}

/** The two Node shapes this file touches, described structurally rather than imported.
 *  `node:http` is a vendor-free import in the sense that matters — it is the platform, not a
 *  host — but naming the members used keeps this file loadable in a browser-ish test realm
 *  and keeps the dependency list honestly empty. */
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
  // Concatenated by hand rather than with `Buffer.concat`: this project has no
  // `@types/node`, and a dependency added to spell two lines differently is a dependency
  // the build has to carry forever.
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

  // The host is only ever used to make the URL parseable; every decision this endpoint
  // makes reads the path and the headers, never the authority.
  const method = req.method ?? 'GET'
  const request = new Request(`https://garden.invalid${req.url ?? '/'}`, {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : body,
  })

  const response = await handleGardenRequest(request)
  res.statusCode = response.status
  response.headers.forEach((v, k) => res.setHeader(k, v))
  res.end(new Uint8Array(await response.arrayBuffer()))
}

/** Reset every ceiling this isolate holds — the per-minute limiter AND the day's ledger.
 *  Test-only: `tests/endpoint.test.ts` asserts that each of them fires, and one that stayed
 *  tripped would make every later test a lie. */
export function __resetLimiter(): void {
  hits.clear()
  inFlight = 0
  spent.day = -1
  spent.calls = 0
  spent.output = 0
  perCaller.clear()
}
