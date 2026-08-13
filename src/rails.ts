/**
 * src/rails.ts — THE ONE PLACE THE TWO ENDPOINTS' CEILINGS ARE COMPARED.
 *
 * `api/garden.ts` and `api/link.ts` each defend something different — a bill and a store —
 * and until 2026-08-13 their numbers had nothing to say to each other, because the acts had
 * nothing to do with each other: a mint happened when somebody pressed Copy link, and a
 * gardener call happened when somebody said a sentence.
 *
 * That stopped being true when the address bar started holding a short id at all times.
 * **Every tend now mints**, so the two rails are in series on the ordinary path and the
 * question "which one stops a person playing?" has an answer that has to be chosen rather
 * than discovered. Calvin chose it: **the gardener rail is always the binding one.** A
 * person who is still allowed to speak to their garden is a person whose address bar keeps
 * up with it.
 *
 * ── WHY A THIRD FILE AND NOT A MIRRORED CONSTANT ─────────────────────────────
 * A number restated in two places is two sources of truth for one fact (LAWS §4), and this
 * particular fact is a RELATIONSHIP — `mint > gardener`, at every horizon. A relationship
 * cannot be kept true by two files each holding half of it and a comment asking them to
 * agree. So the gardener's ceilings live here, the link's are derived from them by an
 * explicit multiple, and `tests/link.test.ts` asserts the ordering it is all for.
 *
 * The two endpoints stay uncoupled: neither imports the other, so the link function does not
 * carry the prompt and the gardener function does not carry the store dialect. What they
 * share is this file, which holds numbers and nothing else — no fetch, no env, no secret.
 *
 * ── AND IT LIVES UNDER `src/`, WHICH IS NOT A TIDINESS DECISION ──────────────
 * It was `api/rails.ts` for about an hour, and that hour was a production incident: both
 * server surfaces returned FUNCTION_INVOCATION_FAILED and every tend and every mint on
 * garden.nemi.studio failed.
 *
 *     Cannot find module '/var/task/api/rails.ts' imported from /var/task/api/garden.js
 *
 * EVERY file under `api/` is compiled as its own function entrypoint. A sibling import keeps
 * its `.ts` extension into the emitted `.js`, and there is no `.ts` file in the lambda to
 * resolve it to. Imports of `../src/**.ts` are traced and bundled, which is why `api/link.ts`
 * has always been able to import `../src/world/share.ts` and could never have imported a
 * neighbour.
 *
 * So the rule, and `tests/endpoint.test.ts` now asserts it rather than trusting it:
 *
 *     `api/` HOLDS ENTRYPOINTS. ANYTHING TWO OF THEM SHARE LIVES UNDER `src/`.
 */

/**
 * THE GARDENER'S CEILINGS. These are the product's real limit on how much a person can do,
 * because a tend is a model call and a model call is the expensive thing.
 *
 * `windowMs` is shared by both endpoints: rails that measured different windows could not be
 * ordered against each other at all.
 */
export const RAIL_WINDOW_MS = 60_000
export const GARDENER_RAIL = {
  /** Per caller, per window. */
  requests: 12,
  /** Per caller, per day. */
  dailyPerCaller: 60,
  /** Deployment-wide, per day. */
  daily: 600,
} as const

/**
 * HOW MUCH ROOM THE MINT RAIL KEEPS ABOVE THE GARDENER'S.
 *
 * One tend is one gardener call and one mint, so a 1× multiple would already make the two
 * rails fire together — and "together" is not "the gardener first". The margin has to cover
 * the mints that are NOT tends:
 *
 *   · **Share.** Still mints, still idempotent, and pressed by hand as many times as
 *     somebody likes. It is the only unbounded source.
 *   · **A refused sentence costs a gardener call and no mint**, which pushes the other way
 *     and is why the margin does not need to be large.
 *
 * Four is chosen against the first of those: it leaves a person three Shares for every
 * sentence they are allowed to say before the mint rail is even reachable, and a mint is a
 * store write with no model behind it, so the headroom costs a fraction of a cent rather
 * than a model call.
 */
export const MINT_HEADROOM = 4

export const MINT_RAIL = {
  requests: GARDENER_RAIL.requests * MINT_HEADROOM,
  dailyPerCaller: GARDENER_RAIL.dailyPerCaller * MINT_HEADROOM,
  daily: GARDENER_RAIL.daily * MINT_HEADROOM,
} as const
