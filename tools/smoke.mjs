// smoke.mjs — DOES THE LIVE GARDENER ACTUALLY WORK?
//
// Usage:
//   node tools/smoke.mjs --live                       three prompts through the real endpoint
//   node tools/smoke.mjs --live --prose "a garden"    one of your own
//   node tools/smoke.mjs --live --all                 all twelve
//   node tools/smoke.mjs                              refuses, and says why
//
// Requires ANTHROPIC_API_KEY in the environment AND `--live`. Both. Never in CI, never in
// `npm test`, never a gate.
//
// ── What this is FOR, precisely ──────────────────────────────────────────────
// It is the one instrument that can answer the questions the mock corpus structurally
// cannot, and there are exactly three of them:
//
//   1. DOES THE REQUEST SHAPE WORK? The model string, the beta header, `output_config`
//      with both a format and an effort, the cache breakpoint on the system prompt. Every
//      one of those is asserted by the mock — against a mock that was written from the
//      same understanding. Only a real 200 settles it.
//   2. DOES THE PROMPT TEACH? Whether "a bare, empty place" really produces a sparse
//      garden rather than an empty one; whether "abandoned" really reads as lush and
//      overgrown. The floor holds either way (that is `tests/floor.test.ts`), but a prompt
//      the floor has to rescue on every garden is a prompt that is not working.
//   3. WHAT DOES IT COST, AND HOW LONG DOES SOMEONE WAIT? Printed per prompt, because the
//      entry experience has a person standing in front of it.
//
// ── It goes through the ENDPOINT, not around it ──────────────────────────────
// `tools/record.mjs` calls the model directly, because it is capturing raw responses. This
// calls `/api/garden` on a running dev server, because what it is smoke-testing is the
// whole seam: the handler, the caps, the boundary, the floor and the codec, in the order
// and with the arguments the browser will use.

import { envBanner, keyStatus, loadLocalEnv } from './env.mjs'
import { encodeGarden } from '../src/world/share.ts'
import { validateSchema } from '../src/world/validation.ts'
import { CORPUS } from '../tests/gardener/corpus.ts'
import { expectedGroundMarks, FLOOR_LIVE_MARKS } from '../src/world/floor.ts'
import { costOf, formatUsage, RATES_AS_OF, sumUsage } from './cost.mjs'

// `.env.local` before anything reads the environment. The key is never read here — this
// tool talks to the ENDPOINT, which holds it — but `GARDEN_BASE_URL` and the gardener
// settings live in the same file, and the banner reports whether a key is present at all so
// a `no-key` reason is legible rather than mysterious.
const ENV_FILES = loadLocalEnv()

const BASE_URL = process.env.GARDEN_BASE_URL || 'http://localhost:5173'

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--live') args.live = true
    else if (a === '--all') args.all = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

/** The three that between them exercise the whole prompt: the ordinary case, the
 *  adversarial case, and the inexpressible case. */
const DEFAULT_THREE = ['the-path-home', 'bare-empty-silent', 'snow-in-winter']

async function one(prose, label) {
  const t0 = Date.now()
  let res
  try {
    res = await fetch(`${BASE_URL}/api/garden`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prose }),
    })
  } catch (e) {
    console.log(`  ✗ ${label.padEnd(24)} could not reach ${BASE_URL} — is \`npm run dev\` running? (${e.message})`)
    return { ok: false }
  }
  const ms = Date.now() - t0
  const body = await res.json().catch(() => null)

  if (!res.ok || !body?.ok) {
    const reasons = (body?.reasons ?? []).map((r) => r.code).join(', ') || `HTTP ${res.status}`
    console.log(`  ✗ ${label.padEnd(24)} ${String(ms).padStart(6)} ms   ${reasons}`)
    return { ok: false }
  }

  const s = body.schema
  const v = validateSchema(s)
  const link = encodeGarden({ schema: v.schema, seed: body.seed })
  const marks = Math.round(expectedGroundMarks(v.schema))
  const moved = [...new Set((body.notes ?? []).map((n) => n.path))]

  console.log(`  ✓ ${label.padEnd(24)} ${String(ms).padStart(6)} ms   ${link.length}-char link`)
  console.log(`      "${s.title}"`)
  console.log(
    `      ${s.ground.cover}/${s.ground.regionScale} · grass ${s.species.grass} tufts ${s.species.tufts} trees ${s.species.trees} blooms ${s.species.blooms}`,
  )
  console.log(
    `      groves ${s.groves.character}${s.groves.corridor ? '+corridor' : ''} · ${s.palette.register}/${s.palette.accent}/${s.palette.blooms} · ${s.mood.air}/${s.mood.sky} · ${s.poles.length} pole(s)`,
  )
  console.log(
    `      plants ~${marks.toLocaleString()} ground marks (floor ${FLOOR_LIVE_MARKS.toLocaleString()})` +
      (moved.length ? `   ← the boundary or the floor moved: ${moved.join(', ')}` : '   ← nothing had to be moved'),
  )
  console.log(`      ${formatUsage(body.usage, body.model)}`)
  console.log(`      ${BASE_URL}/#g=${link}\n`)
  return { ok: true, usage: body.usage, model: body.model, ms }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.live) {
    console.error('smoke.mjs refuses to run without --live.\n')
    console.error('  It calls the real model through the real endpoint and spends money. It is')
    console.error('  deliberately not part of `npm test` and never runs in CI: a gate that needs')
    console.error('  a key and a network is a gate that fails for reasons that have nothing to')
    console.error('  do with the code.\n')
    console.error(`    ANTHROPIC_API_KEY=… npm run dev            # in one terminal`)
    console.error(`    node tools/smoke.mjs --live                # in another\n`)
    process.exit(2)
  }

  const prompts = args.prose
    ? [{ id: 'yours', prose: String(args.prose) }]
    : args.all
      ? CORPUS
      : CORPUS.filter((c) => DEFAULT_THREE.includes(c.id))

  console.log(`live smoke · ${prompts.length} prompt(s) through ${BASE_URL}/api/garden`)
  console.log(envBanner(ENV_FILES))
  if (keyStatus() === 'absent') {
    console.log('\n  No key in this process. That is fine — the KEY LIVES IN THE ENDPOINT, and this')
    console.log('  tool only calls it. But if the dev server was started without one, every prompt')
    console.log('  below will come back `no-key`.')
  }
  console.log('')
  console.log('  This is the only thing in the repo that can tell you whether the PROMPT works.')
  console.log('  Everything else tells you the machinery around it does.\n')

  let ok = 0
  const usages = []
  const times = []
  let model
  for (const p of prompts) {
    const r = await one(p.prose, p.id)
    if (r.ok) {
      ok++
      usages.push(r.usage)
      times.push(r.ms)
      model = r.model ?? model
    }
  }

  if (usages.length) {
    const total = sumUsage(usages)
    const cost = costOf(total, model)
    const per = cost === null ? null : cost / usages.length
    times.sort((a, b) => a - b)
    console.log('  ── per garden, and a garden is called for ONCE, ever ──')
    console.log(`     latency   median ${times[Math.floor(times.length / 2)]} ms · slowest ${times[times.length - 1]} ms`)
    console.log(`     tokens    ${formatUsage(total, model)}  (all ${usages.length} calls)`)
    if (per !== null) {
      console.log(`     cost      $${per.toFixed(5)} per garden · $${(per * 1000).toFixed(2)} per thousand`)
      console.log(`               published rates as of ${RATES_AS_OF}, model ${model}`)
    }
    console.log('')
  }

  console.log(`${ok === prompts.length ? '✓' : '✗'} ${ok}/${prompts.length} gardens grew.\n`)
  if (ok === prompts.length) {
    console.log('  Read the answers above, not just the ticks. The question this tool exists for')
    console.log('  is whether the descriptions produced gardens that MATCH them — and only a')
    console.log('  person can answer that. If "a bare, empty place" needed the floor to rescue')
    console.log('  it, the prompt is not teaching; edit it, bump GARDENER_PROMPT_VERSION, and')
    console.log('  re-record with `node tools/record.mjs --live`.')
  }
  if (ok !== prompts.length) process.exit(1)
}

await main()
