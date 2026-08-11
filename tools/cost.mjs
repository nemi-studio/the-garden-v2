// cost.mjs — WHAT DOES ONE GARDEN COST?
//
// Usage (library):  import { costOf, formatUsage } from './cost.mjs'
//
// The entry experience has a person standing in front of it and somebody paying for it, so
// both numbers matter and both are per GARDEN rather than per session: the gardener is
// called **once per garden, ever** (GARDENER.md §0). A revisit costs nothing, a share costs
// nothing, and the number below is the whole lifetime cost of a world.
//
// ── The rates are a snapshot and are labelled as one ─────────────────────────
// Published rates, US$ per million tokens. They are not fetched — a tool that phoned a
// pricing endpoint to print a line in a log would be a second network dependency for a
// number that changes a few times a year. If a figure below is stale the arithmetic is
// still right and the label says which rates it used.

/** US$ per million tokens. `write5m` is the 5-minute-TTL cache write (1.25× input). */
export const RATES = {
  'claude-opus-5': { input: 5, output: 25, cacheRead: 0.5, cacheWrite5m: 6.25 },
  'claude-opus-4-8': { input: 5, output: 25, cacheRead: 0.5, cacheWrite5m: 6.25 },
  'claude-sonnet-5': { input: 3, output: 15, cacheRead: 0.3, cacheWrite5m: 3.75 },
  'claude-haiku-4-5': { input: 1, output: 5, cacheRead: 0.1, cacheWrite5m: 1.25 },
}

export const RATES_AS_OF = '2026-06'

/**
 * Cost of one call, in US dollars, from a Messages API `usage` object.
 *
 * Returns `null` for an unknown model rather than guessing — a made-up rate in a cost report
 * is worse than no cost report, because somebody will budget against it.
 */
export function costOf(usage, model) {
  const r = RATES[model]
  if (!r || !usage) return null
  const inTok = usage.input_tokens ?? 0
  const outTok = usage.output_tokens ?? 0
  const readTok = usage.cache_read_input_tokens ?? 0
  const writeTok = usage.cache_creation_input_tokens ?? 0
  return (
    (inTok * r.input + outTok * r.output + readTok * r.cacheRead + writeTok * r.cacheWrite5m) / 1e6
  )
}

/**
 * One line of usage. `input_tokens` is the UNCACHED remainder only — the prompt's real size
 * is the sum of all three input figures, which is the single most-misread thing about this
 * object and the reason the total is spelled out here.
 */
export function formatUsage(usage, model) {
  if (!usage) return 'no usage reported'
  const inTok = usage.input_tokens ?? 0
  const readTok = usage.cache_read_input_tokens ?? 0
  const writeTok = usage.cache_creation_input_tokens ?? 0
  const outTok = usage.output_tokens ?? 0
  const cost = costOf(usage, model)
  const prompt = inTok + readTok + writeTok
  return (
    `in ${prompt.toLocaleString()} (${inTok.toLocaleString()} fresh · ${readTok.toLocaleString()} cache-read · ${writeTok.toLocaleString()} cache-write)` +
    ` · out ${outTok.toLocaleString()}` +
    (cost === null ? ' · cost unknown (no rate for this model)' : ` · $${cost.toFixed(5)}`)
  )
}

/** Sum a list of usage objects into one, so a run can be totalled. */
export function sumUsage(list) {
  const t = {
    input_tokens: 0,
    output_tokens: 0,
    cache_read_input_tokens: 0,
    cache_creation_input_tokens: 0,
  }
  for (const u of list) {
    if (!u) continue
    for (const k of Object.keys(t)) t[k] += u[k] ?? 0
  }
  return t
}
