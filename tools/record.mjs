// record.mjs — CAPTURE THE CORPUS FROM THE LIVE GARDENER.
//
// Usage:
//   node tools/record.mjs --live                  re-record all twelve
//   node tools/record.mjs --live --only <id,id>   re-record some
//   node tools/record.mjs                         refuses, and says why
//
// Requires ANTHROPIC_API_KEY in the environment AND the explicit `--live` flag. Both.
// Neither is inferred and neither has a default.
//
// ── The only tool in this repo that needs a key ──────────────────────────────
// It is a RECORDER, not a gate. `npm test` never invokes it, CI never invokes it, and no
// gate depends on it having been run — because a gate that needs a key and a network is a
// gate that fails for reasons that have nothing to do with the code, and a suite with one
// of those in it is a suite people learn to ignore.
//
// What it does is turn the corpus from `"authored"` into `"live"`. Until it has run, the
// twelve fixtures are hand-written to the shape a real call returns: evidence about the
// endpoint, the validator, the floor, the codec and every gate that reads a response —
// and NOT evidence about what the model says. `tests/gardener.test.ts` says so in a test
// name. This tool is what closes that gap, and the diff it produces is the record of what
// closing it changed.
//
// ── WHEN TO RUN IT ───────────────────────────────────────────────────────────
// Whenever `GARDENER_PROMPT_VERSION` changes. A fixture recorded against an older prompt
// announces itself (the tests compare versions and fail), because a recording is evidence
// about the prompt that produced it and about nothing else.
//
// ── WHAT IT WRITES, AND WHAT IT NEVER WRITES ─────────────────────────────────
// It writes the response body verbatim. It never writes the key, the request headers, or
// the account — `assertNoSecrets` below checks the bytes on the way to disk, because the
// difference between "we would not do that" and "it cannot happen" is one function call.

import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const RECORDED = join(ROOT, 'tests', 'gardener', 'recorded')

// `.env.local` before the key is read from the environment. Precedence is the ordinary
// one: an explicitly-exported variable wins over the file (see tools/env.mjs).
const { envBanner, keyStatus, loadLocalEnv } = await import(join(ROOT, 'tools', 'env.mjs'))
const ENV_FILES = loadLocalEnv()

const TENDED = join(ROOT, 'tests', 'gardener', 'tended')

const { CORPUS } = await import(join(ROOT, 'tests', 'gardener', 'corpus.ts'))
const { TENDS } = await import(join(ROOT, 'tests', 'gardener', 'tends.ts'))
const {
  GARDENER_MODEL,
  GARDENER_PROMPT_VERSION,
  GARDENER_SYSTEM,
  PATCH_SCHEMA,
  RESPONSE_SCHEMA,
  tendTurn,
  userTurn,
} = await import(join(ROOT, 'src', 'gardener', 'gardenerPrompt.ts'))
const { applyPatch, diffFields, patchFromChanges } = await import(join(ROOT, 'src', 'world', 'patch.ts'))
const { validateSchema, formatIssues, serializeSchema } = await import(join(ROOT, 'src', 'world', 'validation.ts'))
const { applyGardenFloor } = await import(join(ROOT, 'src', 'world', 'floor.ts'))
const { encodeGarden } = await import(join(ROOT, 'src', 'world', 'share.ts'))
const { costOf, formatUsage, RATES_AS_OF, sumUsage } = await import(join(ROOT, 'tools', 'cost.mjs'))

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--live') args.live = true
    else if (a === '--dry') args.dry = true
    else if (a === '--tends') args.tends = true
    else if (a === '--all') args.all = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

// Read once, held in a local, never logged and never written to a recording —
// `assertNoSecrets` checks the bytes on the way to disk rather than trusting this comment.
const KEY = process.env.ANTHROPIC_API_KEY
const MODEL = process.env.GARDENER_MODEL || GARDENER_MODEL
const EFFORT = process.env.GARDENER_EFFORT || 'medium'
const USE_FALLBACKS = process.env.GARDENER_FALLBACKS !== 'off'

/** Nothing secret goes to disk. Checked on the bytes, not on the intent. */
function assertNoSecrets(text, id) {
  if (KEY && text.includes(KEY)) throw new Error(`${id}: THE KEY IS IN THE RECORDING — refusing to write`)
  if (/\bsk-ant-[A-Za-z0-9_-]{8,}/.test(text)) throw new Error(`${id}: a key-shaped string is in the recording`)
}

/**
 * One call. `turn` is the user turn and `format` the response schema — the two things that
 * differ between growing a garden and tending one, and the ONLY two: the system block is
 * byte-identical either way, which is what makes a tend read the cache entry a grow wrote.
 */
async function ask(turn, format) {
  const headers = {
    'content-type': 'application/json',
    'anthropic-version': '2023-06-01',
    'x-api-key': KEY,
  }
  if (USE_FALLBACKS) headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'

  const body = {
    model: MODEL,
    max_tokens: 8192,
    system: [{ type: 'text', text: GARDENER_SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: turn }],
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema: format } },
    ...(USE_FALLBACKS ? { fallbacks: 'default' } : {}),
  }

  let res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })

  // The same degradation `api/garden.ts` carries, for the same reason: this lane could not
  // verify the `fallbacks` beta against a live API, so the recorder must survive its
  // absence too — and if it fires, it SAYS SO, because that is the answer to the one
  // question this lane could not answer.
  if (res.status === 400 && USE_FALLBACKS) {
    const text = await res.text()
    if (/fallback|anthropic-beta|beta/i.test(text)) {
      console.log('  ⚠ the API refused the `fallbacks` beta — retrying without it.')
      console.log('    (this is the answer to GARDENER.md §0.2\'s open question; record it there)')
      delete headers['anthropic-beta']
      delete body.fallbacks
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      })
    } else {
      throw new Error(`400 from the API: ${text.slice(0, 400)}`)
    }
  }

  if (!res.ok) throw new Error(`${res.status} from the API: ${(await res.text()).slice(0, 400)}`)
  return res.json()
}

/** Which fields the boundary and the floor had to move, and from what to what. THE thing
 *  to read after a recording run: a floor that fires on every garden is a prompt that is
 *  not teaching, and only the RAW answer can show that. */
function moved(raw, out) {
  const diffs = []
  const walk = (a, b, path) => {
    for (const k of Object.keys(b)) {
      const pa = path ? `${path}.${k}` : k
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) walk(a?.[k] ?? {}, b[k], pa)
      else if (JSON.stringify(a?.[k]) !== JSON.stringify(b[k])) diffs.push(`${pa} ${JSON.stringify(a?.[k])}→${JSON.stringify(b[k])}`)
    }
  }
  walk(raw, out, '')
  return diffs.filter((d) => !d.startsWith('schemaVersion'))
}

// ── the tend corpus ───────────────────────────────────────────────────────────

/** validate → floor, the endpoint's own boundary, applied here so a base garden is the
 *  garden someone would actually be standing in. */
function settle(raw, defaults) {
  const v = validateSchema({ ...raw, schemaVersion: 1 }, defaults)
  return applyGardenFloor(v.schema).schema
}

/** A recorded generation answer, as a settled garden. */
async function gardenFromRecording(id) {
  const doc = JSON.parse(await readFile(join(RECORDED, `${id}.json`), 'utf8'))
  const text = doc.response.content.find((b) => b.type === 'text')?.text
  return settle(JSON.parse(text))
}

/**
 * Record the tends. IN CORPUS ORDER, because a tend may be based on the RESULT of another
 * one — that is how the repeat case ("emptier still", twice) is expressed without a special
 * path, and it means the recorder has to carry the intermediate gardens forward.
 */
async function recordTends(args) {
  const only = args.only ? new Set(String(args.only).split(',').map((s) => s.trim())) : null
  const wanted = TENDS.filter((t) => !only || only.has(t.id))

  console.log(`\nrecording ${wanted.length} tend(s) · the same system prompt, a patch format, one sentence each\n`)

  const results = new Map()
  let failed = 0
  const usages = []
  const models = new Set()

  for (const t of TENDS) {
    // Resolve the base even for tends we are not re-recording, because a later one may be
    // based on this one's result.
    let from
    try {
      from = 'garden' in t.base ? await gardenFromRecording(t.base.garden) : results.get(t.base.tend)
    } catch (e) {
      console.log(`  ${t.id.padEnd(24)}✗ base unavailable: ${e.message}`)
      failed++
      continue
    }
    if (!from) {
      console.log(`  ${t.id.padEnd(24)}✗ base "${JSON.stringify(t.base)}" was not recorded`)
      failed++
      continue
    }

    if (!wanted.includes(t)) {
      // Replay the existing recording so the chain stays intact.
      try {
        const doc = JSON.parse(await readFile(join(TENDED, `${t.id}.json`), 'utf8'))
        const patch = patchFromChanges(JSON.parse(doc.response.content.find((b) => b.type === 'text')?.text))
        results.set(t.id, settle(applyPatch(from, patch), from))
      } catch {
        /* nothing recorded yet; later tends based on it will say so */
      }
      continue
    }

    process.stdout.write(`  ${t.id.padEnd(24)}`)
    let response
    try {
      response = await ask(tendTurn(serializeSchema(from), t.said), PATCH_SCHEMA)
    } catch (e) {
      console.log(`✗ ${e.message}`)
      failed++
      continue
    }
    if (response.stop_reason === 'refusal') {
      console.log(`✗ REFUSED (${response.stop_details?.category ?? 'no category'})`)
      failed++
      continue
    }
    const text = response.content?.find((b) => b.type === 'text')?.text
    if (typeof text !== 'string') {
      console.log('✗ no text block in the answer')
      failed++
      continue
    }

    let line = ''
    try {
      const patch = patchFromChanges(JSON.parse(text))
      const to = settle(applyPatch(from, patch), from)
      results.set(t.id, to)
      const moved = diffFields(from, to).filter((p) => p !== 'title' && p !== 'note')
      const allowed = new Set(t.mayChange)
      const stray = moved.filter((p) => !allowed.has(p))
      const missing = t.mustChange.filter((p) => !moved.includes(p))
      line =
        `ok · ${moved.length} field(s) moved` +
        (stray.length ? ` · \x1b[31mSTRAY: ${stray.join(', ')}\x1b[0m` : '') +
        (missing.length ? ` · \x1b[31mMISSING: ${missing.join(', ')}\x1b[0m` : '')
      console.log(line)
      console.log(`      "${t.said}"  →  ${moved.join(', ') || '(nothing)'}`)
      console.log(`      ${formatUsage(response.usage, response.model)}`)
      usages.push(response.usage)
      models.add(response.model)
    } catch (e) {
      console.log(`ANSWER IS NOT A PATCH: ${e.message}`)
      failed++
    }

    const doc = {
      id: t.id,
      forWhat: t.forWhat,
      said: t.said,
      base: serializeSchema(from),
      promptVersion: GARDENER_PROMPT_VERSION,
      model: MODEL,
      source: 'live',
      recordedAt: new Date().toISOString(),
      response,
    }
    const serialised = JSON.stringify(doc, null, 2) + '\n'
    assertNoSecrets(serialised, t.id)
    if (!args.dry) await writeFile(join(TENDED, `${t.id}.json`), serialised)
  }

  if (usages.length) {
    const total = sumUsage(usages)
    const model = [...models][0]
    const cost = costOf(total, model)
    console.log('\n  ── what the tends cost ──')
    console.log(`     ${formatUsage(total, model)}  (${usages.length} calls)`)
    if (cost !== null) console.log(`     $${(cost / usages.length).toFixed(5)} per tend`)
  }
  return failed
}

async function main() {
  const args = parseArgs(process.argv.slice(2))

  if (!args.live) {
    console.error('record.mjs refuses to run without --live.\n')
    console.error('  It is the only tool here that calls the model and spends money, so it')
    console.error('  will not do so because a script happened to invoke it. Run:\n')
    console.error('    ANTHROPIC_API_KEY=… node tools/record.mjs --live\n')
    process.exit(2)
  }
  if (!KEY) {
    console.error('record.mjs needs ANTHROPIC_API_KEY.\n')
    console.error(`  ${envBanner(ENV_FILES).trim()}`)
    console.error('  Put it in `.env.local` (git-ignored — see .env.example) or export it.')
    console.error('  It is read from the environment and never written anywhere — not to the')
    console.error('  recordings, not to a log, not to a config file.')
    process.exit(2)
  }

  // `--tends` records ONLY the tends, against whatever generation corpus is on disk. That
  // is the ordinary case after a prompt edit that only touched the tending rules, and it
  // costs twelve calls instead of twenty-six.
  if (args.tends && !args.all) {
    const failed = await recordTends(args)
    console.log(`\n${failed ? '✗' : '✓'} tends recorded${args.dry ? ' (dry run — nothing written)' : ''}.`)
    if (failed) process.exit(1)
    return
  }

  const only = args.only ? new Set(String(args.only).split(',').map((s) => s.trim())) : null
  const wanted = CORPUS.filter((c) => !only || only.has(c.id))
  if (wanted.length === 0) {
    console.error(`no corpus prompt matches --only ${args.only}`)
    process.exit(2)
  }

  console.log(`recording ${wanted.length} garden(s) · model ${MODEL} · prompt ${GARDENER_PROMPT_VERSION} · effort ${EFFORT}`)
  console.log(envBanner(ENV_FILES))
  console.log(`  fallbacks: ${USE_FALLBACKS ? 'requested' : 'off'}\n`)

  let failed = 0
  const usages = []
  const models = new Set()
  for (const c of wanted) {
    process.stdout.write(`  ${c.id.padEnd(24)}`)
    let response
    try {
      response = await ask(userTurn(c.prose), RESPONSE_SCHEMA)
    } catch (e) {
      console.log(`✗ ${e.message}`)
      failed++
      continue
    }

    if (response.stop_reason === 'refusal') {
      console.log(`✗ REFUSED (${response.stop_details?.category ?? 'no category'})`)
      failed++
      continue
    }

    const text = response.content?.find((b) => b.type === 'text')?.text
    if (typeof text !== 'string') {
      console.log('✗ no text block in the answer')
      failed++
      continue
    }

    // Run it through the boundary here too, so a recording that cannot become a garden is
    // caught at record time rather than at test time. The recording is still WRITTEN — a
    // bad answer is exactly the kind of thing the corpus should carry — but the operator
    // is told, and told which fields moved.
    let report = ''
    let detail = null
    try {
      const rawDoc = JSON.parse(text)
      const v = validateSchema({ ...rawDoc, schemaVersion: 1 })
      const f = applyGardenFloor(v.schema)
      const link = encodeGarden({ schema: f.schema, seed: 'the-garden-v2' })
      const changes = moved(rawDoc, f.schema)
      report =
        `ok · ${link.length}-char link · ${changes.length ? `${changes.length} moved` : 'nothing moved'}` +
        (v.ok ? '' : ' · REFUSED BY THE BOUNDARY')
      detail = { raw: rawDoc, changes, usage: response.usage, model: response.model }
    } catch (e) {
      report = `ANSWER IS NOT A GARDEN: ${e.message}`
    }

    const doc = {
      id: c.id,
      forWhat: c.forWhat,
      prompt: c.prose,
      promptVersion: GARDENER_PROMPT_VERSION,
      model: MODEL,
      source: 'live',
      recordedAt: new Date().toISOString(),
      response,
    }
    const serialised = JSON.stringify(doc, null, 2) + '\n'
    assertNoSecrets(serialised, c.id)
    if (!args.dry) await writeFile(join(RECORDED, `${c.id}.json`), serialised)
    console.log(report)
    if (detail) {
      usages.push(detail.usage)
      models.add(detail.model)
      const r = detail.raw
      console.log(
        `      raw: ${r.ground?.cover}/${r.ground?.regionScale} · grass ${r.species?.grass} tufts ${r.species?.tufts}` +
          ` trees ${r.species?.trees} blooms ${r.species?.blooms} · groves ${r.groves?.character}${r.groves?.corridor ? '+corridor' : ''}` +
          ` · ${r.palette?.register}/${r.palette?.accent}/${r.palette?.blooms} · ${r.mood?.air}/${r.mood?.sky} · ${r.poles?.length} pole(s)` +
          `${r.grandTree?.present ? ` · grand ${r.grandTree.stature}` : ''}`,
      )
      if (detail.changes.length) console.log(`      \x1b[33mFLOOR/BOUNDARY MOVED:\x1b[0m ${detail.changes.join('  ')}`)
      console.log(`      ${formatUsage(detail.usage, detail.model)}`)
    }
  }

  if (usages.length) {
    const total = sumUsage(usages)
    const model = [...models][0]
    const cost = costOf(total, model)
    console.log('\n  ── what this run cost ──')
    console.log(`     ${formatUsage(total, model)}  (${usages.length} calls)`)
    if (cost !== null) {
      console.log(`     $${(cost / usages.length).toFixed(5)} per garden · $${(cost / usages.length * 1000).toFixed(2)} per thousand`)
      console.log(`     published rates as of ${RATES_AS_OF}, model ${model}`)
    }
  }

  console.log(
    `\n${failed ? '✗' : '✓'} ${wanted.length - failed}/${wanted.length} recorded${args.dry ? ' (dry run — nothing written)' : ''}.`,
  )

  // `--all` records the tends too, in the same run, so the tend corpus is always based on
  // the generation corpus it was recorded beside. A tend recorded against a base that has
  // since moved is a recording of a conversation that never happened.
  if (args.all || args.tends) failed += await recordTends({ ...args, only: null })

  console.log('  Run `npm test` — the corpus tests will now be asserting on live answers.')
  console.log('  Then `node tools/floor.mjs` and `node tools/gardens.mjs`, which read them.')
  if (failed) process.exit(1)
}

await main()
