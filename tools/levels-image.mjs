// levels-image.mjs — batch tone-statistics over many images, as a markdown table + aggregate.
//
// Shares the core in levels.mjs (which already decodes any format sharp supports: png/jpg/webp/avif).
// Built for the v2 look-charter corpus: measure the reference images and the v1 baseline captures
// with one yardstick, then read the histogram gap between them.
//
// Usage:  node tools/levels-image.mjs <img-or-dir> [<img-or-dir> ...] [--json] [--label NAME] [--no-agg]
//   e.g.  node tools/levels-image.mjs refs/v2 --label "v2 refs"
//         node tools/levels-image.mjs shots/baseline --label "v1 baseline"
//         node tools/levels-image.mjs refs/v2/ref-01.jpg refs/v2/ref-02.jpg --json
//
// Prints a GitHub-flavoured markdown table (one row per image) followed by an aggregate row
// (mean across the set) and a per-metric min/median/max spread — the "what the set agrees on" read.

import { resolve, basename } from 'node:path'
import { readdir, stat } from 'node:fs/promises'
import { levels } from './levels.mjs'

const IMG_RE = /\.(png|jpe?g|webp|avif|gif|tiff?|bmp)$/i

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') args.json = true
    else if (a === '--no-agg') args.noAgg = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

/** Expand a mix of files and directories into a sorted list of image paths. */
async function expand(inputs) {
  const out = []
  for (const p of inputs) {
    const abs = resolve(p)
    let s
    try { s = await stat(abs) } catch { continue }
    if (s.isDirectory()) {
      const files = (await readdir(abs)).filter((f) => IMG_RE.test(f)).sort()
      for (const f of files) out.push(resolve(abs, f))
    } else if (IMG_RE.test(abs)) {
      out.push(abs)
    }
  }
  return out
}

/** Flatten a stats object into the row scalars the table/aggregate use. */
function row(s) {
  return {
    name: basename(s.file),
    dims: `${s.width}×${s.height}`,
    p1: s.luma.p1,
    p50: s.luma.p50,
    p99: s.luma.p99,
    midtone: s.midtoneMassPct,
    brightSpread: s.brightPoleSpread,
    blk: s.clippedBlackPct,
    wht: s.clippedWhitePct,
    up: s.regionMedianLuma.upperThird,
    mid: s.regionMedianLuma.middle,
    low: s.regionMedianLuma.lowerThird,
    satMean: s.saturation.mean,
    satP95: s.saturation.p95,
  }
}

const MET = [
  ['p1', 'p1', 0], ['p50', 'p50', 0], ['p99', 'p99', 0],
  ['midtone', 'midtone%', 1], ['brightSpread', 'bright-spread', 0],
  ['blk', 'clip-blk%', 2], ['wht', 'clip-wht%', 2],
  ['up', 'reg-up', 0], ['mid', 'reg-mid', 0], ['low', 'reg-low', 0],
  ['satMean', 'sat-mean', 3], ['satP95', 'sat-p95', 3],
]

const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 }
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length

function markdownTable(rows, label, showAgg) {
  const head = `| image | dims | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | region up/mid/low | sat mean/p95 |`
  const sep = `|---|---|---|---|---|---|---|---|`
  const body = rows.map((r) =>
    `| ${r.name} | ${r.dims} | ${r.p1}/${r.p50}/${r.p99} | ${r.midtone.toFixed(1)} | ${r.brightSpread} | ${r.blk.toFixed(2)}/${r.wht.toFixed(2)} | ${r.up}/${r.mid}/${r.low} | ${r.satMean.toFixed(3)}/${r.satP95.toFixed(3)} |`
  )
  const lines = [label ? `**${label}** — ${rows.length} image(s)\n` : '', head, sep, ...body]
  if (showAgg && rows.length > 1) {
    const m = (k) => mean(rows.map((r) => r[k]))
    lines.push(`| **mean** | — | ${m('p1').toFixed(0)}/${m('p50').toFixed(0)}/${m('p99').toFixed(0)} | ${m('midtone').toFixed(1)} | ${m('brightSpread').toFixed(0)} | ${m('blk').toFixed(2)}/${m('wht').toFixed(2)} | ${m('up').toFixed(0)}/${m('mid').toFixed(0)}/${m('low').toFixed(0)} | ${m('satMean').toFixed(3)}/${m('satP95').toFixed(3)} |`)
  }
  return lines.filter(Boolean).join('\n')
}

/** Per-metric min / median / max — the "what the set agrees on (and where it doesn't)" read. */
function spreadSummary(rows) {
  const out = []
  for (const [key, label, dp] of MET) {
    const vals = rows.map((r) => r[key])
    out.push(`- ${label}: min ${min(vals).toFixed(dp)} · median ${median(vals).toFixed(dp)} · max ${max(vals).toFixed(dp)}`)
  }
  return out.join('\n')
}
const min = (a) => Math.min(...a)
const max = (a) => Math.max(...a)

export async function levelsBatch(inputs) {
  const paths = await expand(inputs)
  const stats = []
  for (const p of paths) stats.push(await levels(p))
  return { stats, rows: stats.map(row) }
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2))
  if (!args._.length) { console.error('usage: node tools/levels-image.mjs <img-or-dir> [...] [--json] [--label NAME] [--no-agg]'); process.exit(2) }
  const { stats, rows } = await levelsBatch(args._)
  if (!rows.length) { console.error('no images found'); process.exit(2) }
  if (args.json) { console.log(JSON.stringify(stats, null, 2)); process.exit(0) }
  console.log(markdownTable(rows, args.label, !args.noAgg))
  if (rows.length > 1) {
    console.log(`\n_Spread across the ${rows.length}-image set:_\n`)
    console.log(spreadSummary(rows))
  }
}
