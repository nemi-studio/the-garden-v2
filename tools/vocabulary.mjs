// vocabulary.mjs — DOES A REASONABLE SENTENCE ALWAYS DO SOMETHING?
//
// Usage:
//   node tools/vocabulary.mjs --live --label before        thirty sentences, live, recorded
//   node tools/vocabulary.mjs --live --only purple-trees   one of them
//   node tools/vocabulary.mjs --live --kind colour         one category
//   node tools/vocabulary.mjs --compare before after       two recorded runs, side by side
//   node tools/vocabulary.mjs                              refuses, and says why
//
// Requires ANTHROPIC_API_KEY in the DEV SERVER's environment and `--live` here. Never in
// CI, never in `npm test`, never a gate that a commit has to pass — the same rule
// `smoke.mjs` follows and for the same reason.
//
// ── WHAT THIS MEASURES, AND WHY IT IS NOT `reach.mjs` ────────────────────────
//
// `tools/reach.mjs` sets a field and asks whether the picture moved. It has been green on
// `palette.register` since Phase 3A and a visitor asking for gold got green, which is the
// finding the last lane recorded as: **wired ≠ reachable by prose, and reachable ≠ in
// range.** It answers a question about WIRING, in the schema's own vocabulary.
//
// This tool asks the question in the VISITOR's vocabulary, and it is the only one that can:
//
//     Someone typed a sentence into the bar. Did anything happen?
//
// Thirty sentences (`tests/gardener/vocabulary.ts`), each said to the garden a visitor
// actually stands in, through the endpoint they actually reach. Three outcomes:
//
//     MOVED    an engine-visible field is different. The sentence was answered.
//     SAID     nothing moved, and the garden said why. A refusal is an answer.
//     NOTHING  nothing moved and nothing was said.
//
// **The NOTHING rate is the number.** A silent no-op is the one outcome a garden may never
// give a person who spoke to it: they cannot tell it from a bug, from a slow frame, or from
// being ignored, and the next thing they do is say it again and get nothing twice.
//
// ── ENGINE-VISIBLE, NOT `changed` ────────────────────────────────────────────
//
// `id`, `title` and `note` are stripped before anything is counted. The gardener is TOLD to
// write the sentence into the note on every tend, so a patch that moves nothing else still
// comes back with a non-empty `changed` — and counting that as a change would make this
// tool report 0% on the exact failure it was built to find. What is left is
// `revisionReach(...).none === false`, which is the engine's own reading of the same diff.
//
// ── THE RAILS ARE RAISED FOR A RUN, AND THAT IS SAID OUT LOUD ────────────────
//
// Thirty calls in six minutes is five a minute — under the per-minute ceiling, and over the
// sixty-a-day visitor allowance once a before and an after are both run. Start the dev
// server with `GARDENER_DAILY_PER_VISITOR=500` for a measurement session. The rails bound
// the BILL (GARDENER.md §9); they are not part of what is being measured, and a run that
// died half way through a ledger would be measuring the ledger.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { envBanner, keyStatus, loadLocalEnv } from './env.mjs'
import { BLOOM_COLOUR_HUES, BLOOM_HUES, ENTRY_SCHEMA, FOLIAGE_HUES } from '../src/world/schema.ts'
import { revisionReach } from '../src/world/patch.ts'
import { validateSchema } from '../src/world/validation.ts'
import { VOCABULARY, VOCABULARY_CONTROLS } from '../tests/gardener/vocabulary.ts'
import { costOf, formatUsage, sumUsage } from './cost.mjs'
import { LANES, reportAndExit, strictArgs } from './evidence.mjs'

const ENV_FILES = loadLocalEnv()
const BASE_URL = process.env.GARDEN_BASE_URL || 'http://localhost:5173'

/** The country a measurement stands in. Fixed, so a before and an after are the same walk —
 *  a fresh seed per run would put every sentence in a different world and the two columns
 *  would not be comparable. */
const SEED = 'vocabulary'

/**
 * Between the START of one call and the start of the next.
 *
 * The endpoint's per-IP ceiling is twelve a minute (GARDENER.md §9). Paced from the END of
 * the previous call at 1.2 s it tripped that rail twice in the first thirty-sentence run —
 * a fast answer is three seconds, and a run of fast answers is fourteen a minute. Paced
 * from the START it cannot: six seconds apart is ten a minute whatever the answers cost.
 *
 * The rail is not what is being measured, and a run that reports one is measuring the
 * ledger. It is also not raised here: raising it is the operator's decision, made when the
 * dev server is started, and this tool stays inside whatever it was given.
 */
const PACE_MS = 6000
/** One retry, after a full window, and only for the rail. Anything else is a real answer. */
const RAIL_WAIT_MS = 62_000

const args = strictArgs(process.argv.slice(2), {
  tool: 'vocabulary.mjs',
  flags: ['label', 'only', 'kind', 'lane', 'compare'],
  booleans: ['live'],
  allowPositional: true,
})

const laneDir = (lane) => resolve(LANES, lane ?? 'scratch', 'vocabulary')
const reportPath = (label, lane) => resolve(laneDir(lane), `${label}.json`)

/** Read a dotted path out of a schema, so the report says what the field BECAME and not
 *  only that it moved. `purple → teal-cool` and `purple → plum` are both "MOVED". */
function valueAt(schema, path) {
  if (path === 'poles.count') return schema.poles.length
  const m = /^poles\[(\d+)]\.(\w+)$/.exec(path)
  if (m) return schema.poles[Number(m[1])]?.[m[2]]
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), schema)
}

/**
 * HOW FAR THE PAINT ACTUALLY MOVED, in degrees of hue.
 *
 * The reason this exists is the first probe of this tool: *"Purple trees."* on prompt 4.2
 * reported MOVED — `palette.register` and `palette.accent` both changed — and the garden
 * went from one green to another green. The field moved and the picture did not answer the
 * sentence, which is Calvin's report exactly, and a tool that stopped at "a field moved"
 * would have called that a pass.
 *
 * So the colour rows carry a SECOND number, and it is measured off the anchor table the
 * engine actually builds (`garden.ts`) rather than off the name of a stop: the mean
 * absolute circular distance between the seven anchor hues before and after. Green to green
 * is ~20°. Green to plum is ~150°. Nothing here predicts which stop is right — it reports
 * how much paint changed, and a person reads whether that is the paint they asked for.
 */
function anchorHues(s) {
  const foliage = FOLIAGE_HUES[s.palette.register]
  const blooms = s.palette.bloomColour === 'mixed' ? BLOOM_HUES[s.palette.accent] : BLOOM_COLOUR_HUES[s.palette.bloomColour]
  return [...foliage, ...blooms]
}

function hueShift(a, b) {
  const x = anchorHues(a)
  const y = anchorHues(b)
  // The two tables are the same length by construction — four foliage then three bloom —
  // so anchor k before and anchor k after are the same draw of the same seed.
  let sum = 0
  const n = Math.min(x.length, y.length)
  for (let i = 0; i < n; i++) {
    const m = (((x[i] - y[i]) % 360) + 360) % 360
    sum += 180 - Math.abs(m - 180)
  }
  return Math.round(sum / n)
}

function classify(body, res) {
  if (!res.ok || !body?.ok) {
    const first = body?.reasons?.[0]
    return { outcome: 'ERROR', detail: first ? `${first.code}: ${first.message}` : `HTTP ${res.status}` }
  }
  const before = ENTRY_SCHEMA
  const after = validateSchema(body.schema, before).schema
  const reach = revisionReach(before, after)
  const moved = (body.changed ?? []).filter((p) => p !== 'id' && p !== 'title' && p !== 'note')

  // TWO READINGS OF "IT MOVED", AND THEY HAVE TO AGREE.
  //
  // `changed` is the endpoint's diff and `revisionReach` is the engine's reading of the same
  // pair. They cannot disagree unless one of them is wrong, and a tool that trusted either
  // one alone would be reporting a defect in the other as a result about the gardener.
  if (moved.length > 0 !== !reach.none) {
    return { outcome: 'ERROR', detail: `changed=[${moved}] disagrees with revisionReach(none=${reach.none})` }
  }

  const to = Object.fromEntries(moved.map((p) => [p, valueAt(after, p)]))
  const hue = hueShift(before, after)

  if (moved.length > 0) return { outcome: 'MOVED', moved, to, hue, said: body.said ?? null }
  if (typeof body.said === 'string' && body.said.trim() !== '') return { outcome: 'SAID', moved, to, hue, said: body.said }
  return { outcome: 'NOTHING', moved, to, hue, said: null }
}

const sleep = (ms) => new Promise((f) => setTimeout(f, ms))

async function one(entry) {
  const t0 = Date.now()
  let res
  try {
    res = await fetch(`${BASE_URL}/api/garden`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prose: entry.said, schema: ENTRY_SCHEMA, seed: SEED }),
    })
  } catch (e) {
    return { id: entry.id, outcome: 'ERROR', detail: `could not reach ${BASE_URL} — is \`npm run dev\` running? (${e.message})` }
  }
  const ms = Date.now() - t0
  const body = await res.json().catch(() => null)
  const verdict = classify(body, res)
  return {
    id: entry.id,
    kind: entry.kind,
    said: entry.said,
    owed: entry.owed,
    ms,
    ...verdict,
    usage: body?.usage ?? null,
    model: body?.model ?? null,
    promptVersion: body?.promptVersion ?? null,
  }
}

const MARK = { MOVED: '✓', SAID: '·', NOTHING: '✗', ERROR: '!' }

function line(r) {
  const what =
    r.outcome === 'MOVED'
      ? Object.entries(r.to)
          .map(([p, v]) => `${p.replace(/^(palette|species|ground|groves|grandTree|mood)\./, '')}=${v}`)
          .join(' ')
      : r.outcome === 'SAID'
        ? `"${r.said}"`
        : r.outcome === 'NOTHING'
          ? 'nothing moved and nothing was said'
          : r.detail
  // The hue column is only meaningful for a sentence about colour, and printing it beside a
  // sentence about the air would invite reading it as a verdict on one.
  const hue = r.kind === 'colour' && r.hue !== undefined ? `${String(r.hue).padStart(3)}° ` : '     '
  return `  ${MARK[r.outcome]} ${r.id.padEnd(18)} ${r.outcome.padEnd(8)} ${hue}${what}`
}

function summarise(rows) {
  const n = rows.length
  const by = (o) => rows.filter((r) => r.outcome === o).length
  return { n, moved: by('MOVED'), said: by('SAID'), nothing: by('NOTHING'), error: by('ERROR') }
}

async function compare(a, b, lane) {
  const load = async (label) => JSON.parse(await readFile(reportPath(label, lane), 'utf8'))
  const [x, y] = await Promise.all([load(a), load(b)])
  const index = new Map(y.rows.map((r) => [r.id, r]))
  console.log(`\nvocabulary · ${a} → ${b}\n`)
  console.log(`  ${'sentence'.padEnd(18)} ${a.padEnd(9)} ${b.padEnd(9)} what moved after`)
  console.log(`  ${'─'.repeat(18)} ${'─'.repeat(9)} ${'─'.repeat(9)} ${'─'.repeat(40)}`)
  for (const r of x.rows) {
    const s = index.get(r.id)
    const after = s?.outcome === 'MOVED' ? s.moved.join(', ') : s?.outcome === 'SAID' ? `"${s.said}"` : ''
    const arrow = r.outcome === s?.outcome ? ' ' : '→'
    console.log(`  ${r.id.padEnd(18)} ${r.outcome.padEnd(9)}${arrow}${(s?.outcome ?? '—').padEnd(9)} ${after}`)
  }
  const sx = summarise(x.rows)
  const sy = summarise(y.rows)
  console.log(`\n  do-nothing rate   ${a}: ${sx.nothing}/${sx.n} (${((100 * sx.nothing) / sx.n).toFixed(0)}%)`)
  console.log(`                    ${b}: ${sy.nothing}/${sy.n} (${((100 * sy.nothing) / sy.n).toFixed(0)}%)`)
  console.log('')
}

async function main() {
  if (args.compare) {
    const [b] = args._
    if (!b) {
      console.error('vocabulary.mjs --compare <before> <after> — two labels, both already recorded.\n')
      process.exit(2)
    }
    await compare(args.compare, b, args.lane)
    args.done()
    return
  }

  if (!args.live) {
    console.error('vocabulary.mjs refuses to run without --live.\n')
    console.error('  It says thirty sentences to the real gardener through the real endpoint and')
    console.error('  spends money. It is deliberately not part of `npm test`: a gate that needs a')
    console.error('  key and a network is a gate that fails for reasons that have nothing to do')
    console.error('  with the code.\n')
    console.error('    GARDENER_DAILY_PER_VISITOR=500 npm run dev      # in one terminal')
    console.error('    node tools/vocabulary.mjs --live --label before # in another\n')
    process.exit(2)
  }

  const label = args.label ?? 'run'
  const only = args.only ? new Set(String(args.only).split(',')) : null
  const prompts = VOCABULARY.filter((v) => (only ? only.has(v.id) : true)).filter((v) =>
    args.kind ? v.kind === args.kind : true,
  )

  console.log(`\nvocabulary · ${prompts.length} sentence(s) said to the entry garden through ${BASE_URL}/api/garden`)
  console.log(envBanner(ENV_FILES))
  if (keyStatus() === 'absent') {
    console.log('\n  No key in THIS process, which is fine — the key lives in the endpoint. If the')
    console.log('  dev server was started without one, every sentence below returns `no-key`.')
  }
  console.log(`\n  about ${Math.ceil((prompts.length * 8) / 60)} minute(s). The number to read is the NOTHING count.\n`)

  const rows = []
  for (const p of prompts) {
    const started = Date.now()
    let r = await one(p)
    // TRANSIENT, AND THEREFORE RETRIED ONCE. A rail needs its window waited out; an upstream
    // timeout needs nothing but asking again. Neither is a fact about the gardener's
    // vocabulary, and a run that reported one as a NOTHING would be reporting the network as
    // a silent no-op — the exact confusion this tool exists to remove.
    if (r.outcome === 'ERROR' && /rate-limited/.test(r.detail ?? '')) {
      console.log(`  … ${p.id.padEnd(18)} rate-limited — waiting out the window and asking once more`)
      await sleep(RAIL_WAIT_MS)
      r = await one(p)
    } else if (r.outcome === 'ERROR' && /timeout|unreachable|busy/.test(r.detail ?? '')) {
      console.log(`  … ${p.id.padEnd(18)} ${r.detail} — asking once more`)
      await sleep(PACE_MS)
      r = await one(p)
    }
    rows.push(r)
    console.log(line(r))
    if (p !== prompts[prompts.length - 1]) await sleep(Math.max(0, PACE_MS - (Date.now() - started)))
  }

  const s = summarise(rows)
  const usages = rows.map((r) => r.usage).filter(Boolean)
  const model = rows.find((r) => r.model)?.model
  const promptVersion = rows.find((r) => r.promptVersion)?.promptVersion ?? null

  console.log('')
  console.log(`  ── ${s.n} sentences, prompt ${promptVersion ?? '?'} ──`)
  console.log(`     MOVED    ${String(s.moved).padStart(2)}   the world is different`)
  console.log(`     SAID     ${String(s.said).padStart(2)}   nothing moved and the garden said why`)
  console.log(`     NOTHING  ${String(s.nothing).padStart(2)}   nothing moved and nothing was said   ← the number`)
  if (s.error) console.log(`     ERROR    ${String(s.error).padStart(2)}`)
  console.log('')
  console.log(`     do-nothing rate  ${s.nothing}/${s.n} = ${((100 * s.nothing) / s.n).toFixed(0)}%`)

  const brokenControls = rows.filter((r) => VOCABULARY_CONTROLS.includes(r.id) && r.outcome !== 'MOVED')
  if (brokenControls.length) {
    console.log(`\n  ✗ ${brokenControls.length} CONTROL(S) STOPPED WORKING: ${brokenControls.map((r) => r.id).join(', ')}`)
    console.log('    These already worked. A widening that costs one of them traded a reading for a reading.')
  }

  /**
   * ── THE COLUMN THE FIRST RUN OF THIS TOOL ADDED ──────────────────────────
   *
   * A field moving is not paint moving, and the before-run said so in one table. The three
   * sentences Calvin reports as WORKING landed at 67°, 73° and 79° of anchor-hue change;
   * the four he reports as DOING NOTHING landed at 17°, 25°, 27° and 28°, having moved
   * `palette.register` every time. Both reports were correct. The schema was answering and
   * the picture was not.
   *
   * So the colour rows are printed together, sorted, and the split is left visible rather
   * than turned into a threshold this tool would then be fitting itself to. What a given
   * number is worth in PIXELS is `tools/registerstrip.mjs`, which renders it.
   */
  const colour = rows.filter((r) => r.kind === 'colour').sort((a, b) => (a.hue ?? 0) - (b.hue ?? 0))
  if (colour.length > 1) {
    console.log('\n  ── how far the paint actually moved, in degrees of anchor hue ──')
    for (const r of colour) {
      const landed = Object.entries(r.to ?? {})
        .filter(([p]) => p.startsWith('palette.'))
        .map(([p, v]) => `${p.slice(8)}=${v}`)
        .join(' ')
      console.log(`     ${String(r.hue).padStart(3)}°  ${r.id.padEnd(18)} ${landed || '—'}`)
    }
  }

  const owedAMove = rows.filter((r) => r.owed === 'move' && r.outcome !== 'MOVED')
  if (owedAMove.length) {
    console.log(`\n  · ${owedAMove.length} sentence(s) this world owes a CHANGE did not get one:`)
    for (const r of owedAMove) console.log(`      ${r.id.padEnd(18)} ${r.outcome}`)
  }

  if (usages.length) {
    const total = sumUsage(usages)
    const cost = costOf(total, model)
    console.log(`\n     ${formatUsage(total, model)}`)
    if (cost !== null) console.log(`     $${cost.toFixed(4)} for the run`)
  }

  const out = reportPath(label, args.lane)
  await mkdir(dirname(out), { recursive: true })
  await writeFile(
    out,
    // Recorded rather than only printed, because the whole point is a BEFORE and an AFTER,
    // and a before you have to remember is a before you will misremember in the report.
    `${JSON.stringify({ label, baseUrl: BASE_URL, seed: SEED, promptVersion, model, summary: s, rows }, null, 2)}\n`,
  )
  console.log(`\n  recorded → ${out}\n`)

  args.done()
  if (s.error) process.exit(1)
}

try {
  await main()
} catch (e) {
  reportAndExit(e)
}
