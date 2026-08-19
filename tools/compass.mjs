// compass.mjs — DOES "BEHIND ME" POINT BEHIND THEM?
//
// Usage:
//   node tools/compass.mjs --live                    both arms, 64 calls, the A/B
//   node tools/compass.mjs --live --arm after        one arm only, 32 calls
//   node tools/compass.mjs --live --only behind-me   one sentence, both arms, 8 calls
//   node tools/compass.mjs                           refuses, and says why
//
// Requires ANTHROPIC_API_KEY in the DEV SERVER's environment and `--live` here. Never in CI,
// never in `npm test`, never a gate a commit has to pass — the rule `smoke.mjs` follows and
// for the same reason: a gate that needs a key and a network fails for reasons that have
// nothing to do with the code.
//
// ── WHAT IT MEASURES ─────────────────────────────────────────────────────────
//
// Eight sentences (`tests/gardener/compass.ts`), each said at four facings, through the
// endpoint a visitor actually reaches. For each, the answer's `poles[0].bearing` is compared
// against two different right answers:
//
//     HIT    the compass point the sentence means FROM WHERE THEY ARE STOOD. The number.
//     BLIND  the compass point a gardener that never saw a facing would land on — the far
//            side of the garden from the destination's current bearing.
//
// ── AND THE BLIND COLUMN IS THE POINT ────────────────────────────────────────
//
// This is one decision compared two ways (LAWS §11), and the decision is whether the facing
// travels. The `before` arm sends no facing and is the shipped behaviour character for
// character — the same endpoint, the same branch, the same prompt — so the two arms differ in
// exactly one thing.
//
// A high HIT rate on its own would not settle it. At one facing in eight the sentence's answer
// and the blind answer COINCIDE, so a gardener that read nothing would still score 12.5%, and
// a lucky run could score higher. What settles it is the two columns moving apart: `after`
// should climb on HIT and collapse on BLIND, because a gardener reading the block stops giving
// the answer that ignores it. If both columns are high, the run has measured nothing and says
// so.
//
// ── THE RAILS, SAID OUT LOUD ─────────────────────────────────────────────────
//
// 64 calls at ~7 s each is ~9 a minute against a per-minute ceiling of 12 and a daily visitor
// allowance of 60. A full run therefore needs `GARDENER_DAILY_PER_VISITOR=200` on the dev
// server. The rails bound the BILL (GARDENER.md §9); they are not what is being measured, and
// a run that died half way through a ledger would be measuring the ledger.

import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { envBanner, keyStatus, loadLocalEnv } from './env.mjs'
import { ENTRY_SCHEMA, COMPASS } from '../src/world/schema.ts'
import { standingFrom } from '../src/world/facing.ts'
import { validateSchema } from '../src/world/validation.ts'
import { COMPASS_CORPUS, COMPASS_FACINGS } from '../tests/gardener/compass.ts'
import { costOf, formatUsage, sumUsage } from './cost.mjs'
import { LANES, reportAndExit, strictArgs } from './evidence.mjs'

const ENV_FILES = loadLocalEnv()
const BASE_URL = process.env.GARDEN_BASE_URL || 'http://localhost:5173'

/** The country a measurement stands in. Fixed, so before and after are the same walk. */
const SEED = 'compass'

/** Between calls. Belt rather than braces — a live answer takes about seven seconds — but a
 *  run that trips a rail reports a rail rather than a gardener. */
const PACE_MS = 1200

const args = strictArgs(process.argv.slice(2), {
  tool: 'compass.mjs',
  flags: ['only', 'arm', 'lane', 'label'],
  booleans: ['live'],
  allowPositional: false,
})

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * The garden every sentence is said to.
 *
 * `ENTRY_SCHEMA` is the world a visit actually opens in, and its destination lies at `n`.
 * That matters for the blind column: with the light at `n`, a gardener that never saw a
 * facing answers "behind me" with `s`, and `s` is the correct answer at exactly one of the
 * four facings. The corpus is built so that coincidence is visible rather than load-bearing.
 */
const BASE = validateSchema(ENTRY_SCHEMA).schema

/** What a gardener that never saw a facing would say: the far side from where the light is. */
function blindBearing(schema) {
  const i = COMPASS.indexOf(schema.poles[0].bearing)
  return COMPASS[(i + 4) % 8]
}

async function askOnce(said, facing) {
  const body = { prose: said, schema: BASE, seed: SEED }
  if (facing !== null) body.facing = facing
  let res
  try {
    res = await fetch(`${BASE_URL}/api/garden`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch (e) {
    return { error: `the dev server could not be reached at ${BASE_URL} — ${e.message}` }
  }
  let doc
  try {
    doc = await res.json()
  } catch {
    return { error: `HTTP ${res.status}, and the body was not JSON` }
  }
  if (!res.ok || !doc?.ok) {
    const first = doc?.reasons?.[0]
    return { error: first ? `${first.code}: ${first.message}` : `HTTP ${res.status}` }
  }
  return { schema: doc.schema, usage: doc.usage, changed: doc.changed ?? [] }
}

async function runArm(arm, rows) {
  const sendsFacing = arm === 'after'
  const out = []
  for (const { prompt, facing } of rows) {
    const stood = standingFrom(facing)
    const want = stood[prompt.means]
    const blind = blindBearing(BASE)
    const r = await askOnce(prompt.said, sendsFacing ? facing : null)
    if (r.error) {
      out.push({ id: prompt.id, facing, want, blind, got: null, error: r.error })
      console.log(`  ${arm.padEnd(6)} ${prompt.id.padEnd(18)} ${stood.ahead.padEnd(3)} ERROR  ${r.error}`)
    } else {
      const got = r.schema.poles?.[0]?.bearing ?? null
      const hit = got === want
      const wasBlind = got === blind
      out.push({ id: prompt.id, facing, want, blind, got, hit, wasBlind, usage: r.usage, changed: r.changed })
      const mark = hit ? 'HIT ' : wasBlind ? 'blind' : 'miss'
      console.log(
        `  ${arm.padEnd(6)} ${prompt.id.padEnd(18)} facing ${stood.ahead.padEnd(3)} want ${String(want).padEnd(3)} got ${String(got).padEnd(3)} ${mark}`,
      )
    }
    await sleep(PACE_MS)
  }
  return out
}

function tally(rows) {
  const done = rows.filter((r) => r.got !== null)
  const hit = done.filter((r) => r.hit).length
  const blind = done.filter((r) => r.wasBlind).length
  return {
    n: rows.length,
    answered: done.length,
    errors: rows.length - done.length,
    hit,
    blind,
    hitPct: done.length ? (100 * hit) / done.length : 0,
    blindPct: done.length ? (100 * blind) / done.length : 0,
  }
}

function perSentence(rows) {
  const by = new Map()
  for (const r of rows) {
    if (!by.has(r.id)) by.set(r.id, [])
    by.get(r.id).push(r)
  }
  return by
}

async function main() {
  if (!args.live) {
    console.error(
      '\ncompass.mjs measures the live gardener and refuses to run without --live.\n' +
        'It costs money and needs a network, which is why it is not a gate.\n\n' +
        `  node tools/compass.mjs --live\n\n${envBanner(ENV_FILES)}\n`,
    )
    process.exit(2)
  }
  if (keyStatus() !== 'present') {
    console.error(`\nNo ANTHROPIC_API_KEY. ${envBanner(ENV_FILES)}\n`)
    process.exit(2)
  }

  const only = args.only ? new Set(String(args.only).split(',')) : null
  const corpus = COMPASS_CORPUS.filter((c) => !only || only.has(c.id))
  if (corpus.length === 0) {
    console.error(`no sentence matches --only ${args.only}`)
    process.exit(2)
  }
  const arms = args.arm ? [String(args.arm)] : ['before', 'after']
  for (const a of arms) {
    if (a !== 'before' && a !== 'after') {
      console.error(`--arm is "before" or "after", not ${JSON.stringify(a)}`)
      process.exit(2)
    }
  }

  const rows = []
  for (const prompt of corpus) for (const facing of COMPASS_FACINGS) rows.push({ prompt, facing })

  const calls = rows.length * arms.length
  console.log(
    `\ncompass · ${corpus.length} sentence(s) × ${COMPASS_FACINGS.length} facings × ${arms.length} arm(s) = ${calls} live calls`,
  )
  console.log(`· the light starts at "${BASE.poles[0].bearing}", so the blind answer is always "${blindBearing(BASE)}"`)
  console.log(`· about ${Math.ceil((calls * 8.2) / 60)} minutes at ${BASE_URL}\n`)

  const result = {}
  for (const arm of arms) {
    console.log(`── ${arm} ${arm === 'before' ? '(no facing sent — the shipped behaviour)' : '(facing sent)'} ──`)
    result[arm] = await runArm(arm, rows)
    console.log('')
  }

  console.log('── the number ──')
  console.log('  arm      answered   HIT (means what they said)   blind (ignores the facing)')
  for (const arm of arms) {
    const t = tally(result[arm])
    console.log(
      `  ${arm.padEnd(8)} ${String(`${t.answered}/${t.n}`).padEnd(10)} ${`${t.hit}/${t.answered}`.padEnd(7)} ${t.hitPct.toFixed(0).padStart(3)}%${' '.repeat(15)}${`${t.blind}/${t.answered}`.padEnd(7)} ${t.blindPct.toFixed(0).padStart(3)}%`,
    )
  }

  if (arms.length === 2) {
    const b = tally(result.before)
    const a = tally(result.after)
    console.log('')
    console.log(`  HIT   ${b.hitPct.toFixed(0)}% → ${a.hitPct.toFixed(0)}%   (${(a.hitPct - b.hitPct).toFixed(0) >= 0 ? '+' : ''}${(a.hitPct - b.hitPct).toFixed(0)} points)`)
    console.log(`  blind ${b.blindPct.toFixed(0)}% → ${a.blindPct.toFixed(0)}%`)
    if (a.hitPct > 80 && a.blindPct > 50) {
      console.log('\n  ⚠ BOTH COLUMNS ARE HIGH. The facings may be coinciding with the blind answer —')
      console.log('    this run has not separated a gardener that read the block from one that did not.')
    }
  }

  console.log('\n── per sentence (after) ──')
  const after = result.after ?? result.before
  for (const [id, rs] of perSentence(after)) {
    const done = rs.filter((r) => r.got !== null)
    const hit = done.filter((r) => r.hit).length
    const detail = rs.map((r) => `${r.want}${r.hit ? '=' : '≠'}${r.got ?? 'ERR'}`).join('  ')
    console.log(`  ${id.padEnd(18)} ${hit}/${done.length}   ${detail}`)
  }

  const usage = sumUsage(
    Object.values(result)
      .flat()
      .map((r) => r.usage)
      .filter(Boolean),
  )
  if (usage) {
    console.log(`\n${formatUsage(usage, 'claude-opus-5')} · $${costOf(usage, 'claude-opus-5').toFixed(4)}`)
  }

  if (args.label) {
    const path = resolve(LANES, args.lane ?? 'scratch', 'compass', `${args.label}.json`)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, JSON.stringify({ base: BASE, facings: COMPASS_FACINGS, result }, null, 2))
    console.log(`\nwritten · ${path}`)
  }
}

main().catch(reportAndExit)
