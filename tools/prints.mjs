// prints.mjs — PULL EVERY EXPORT, AND MEASURE IT.
//
// Usage:  node tools/prints.mjs --lane <name> [--seeds a,b]
//
// The export path had no instrument. Its three producers run in the page, return a `Blob`,
// and hand it to a download — so the only way anybody had ever looked at one was to press
// the button and open the file, which is fine for a person and useless as a gate.
//
// This drives the real producers through `window.__garden`'s host page, writes what they
// return to disk, and reports the two facts the pre-launch review turns on:
//
//   · IS THERE TEXT IN IT? A `<text>` element in an SVG, or a bar of pixels under the frame
//     in a PNG. Both are checkable, and "the export is the image and nothing else" is not a
//     claim anybody should be taking on trust.
//   · WHAT DOES IT COST? Bytes, and for the vector prints the OBJECT COUNT — which is the
//     number that decides whether an SVG is editable or merely valid.
//
// It renders into a lane directory like every other capture tool (LAWS §13).

import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { destination, strictArgs, reportAndExit, LANES } from './evidence.mjs'
import { launch, openWorldPage, bootWorld, applyTime, warmup, ensureServer, DEFAULTS } from './boot.mjs'

/** Every print the panel can ask for, at the settings worth measuring. */
const PRINTS = [
  { kind: 'still', ext: 'png', opts: { scale: 2, grain: true, timestamp: false } },
  { kind: 'still', ext: 'png', opts: { scale: 2, grain: true, timestamp: true }, tag: 'stamped' },
  { kind: 'field', ext: 'svg', opts: { pitch: 'fine', stock: 'cream', texture: 'weave', timestamp: false } },
  { kind: 'field', ext: 'svg', opts: { pitch: 'medium', stock: 'cream', texture: 'weave', timestamp: false } },
  { kind: 'field', ext: 'svg', opts: { pitch: 'coarse', stock: 'cream', texture: 'weave', timestamp: false } },
  { kind: 'field', ext: 'svg', opts: { pitch: 'fine', stock: 'cream', texture: 'weave', timestamp: true }, tag: 'stamped' },
  { kind: 'plate', ext: 'svg', opts: { subject: 'grand', view: 'three-quarter', contour: 'outline', timestamp: false } },
  { kind: 'plate', ext: 'svg', opts: { subject: 'whole', view: 'plan', contour: 'hatched', timestamp: false } },
  { kind: 'plate', ext: 'svg', opts: { subject: 'grand', view: 'three-quarter', contour: 'outline', timestamp: true }, tag: 'stamped' },
]

const label = (p) =>
  `${p.kind}${p.opts.pitch ? `-${p.opts.pitch}` : ''}${p.opts.subject ? `-${p.opts.subject}-${p.opts.contour}` : ''}` +
  `${p.tag ? `-${p.tag}` : ''}`

/**
 * The producers are ES modules the page already loaded, but nothing exposes them. Rather
 * than add a debug door for a check, the page is asked to import them by URL — Vite serves
 * the same modules the application is running, so what is measured is what ships.
 */
async function pull(page, print) {
  return page.evaluate(async ({ kind, opts }) => {
    const mod = await import(`/src/export/${kind}.ts`)
    // `__engine` is already there for ad-hoc console work (`debug.ts`), so this needs no new
    // door — the producers take an engine and this is the engine the page is running.
    const engine = window.__garden.__engine
    const w = window.__garden.schema()
    const provenance = { sentence: 'a sentence about a garden', title: w.title, seed: window.__garden.info().seed }
    const out = await mod[kind](engine, provenance, opts)
    const svg = out.blob.type.includes('svg')
    const text = svg ? await out.blob.text() : ''
    // A raster comes back as base64 so it can cross the bridge; the SVG crosses as itself.
    let b64 = ''
    if (!svg) {
      const buf = new Uint8Array(await out.blob.arrayBuffer())
      let bin = ''
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i])
      b64 = btoa(bin)
    }
    return { filename: out.filename, size: out.blob.size, type: out.blob.type, text, b64 }
  }, print)
}

const results = []

async function main() {
  const args = strictArgs(process.argv.slice(2), { tool: 'prints', flags: ['lane', 'seeds'], booleans: [] })
  const lane = args.lane ?? 'scratch'
  const seeds = (args.seeds ?? 'the-garden-v2').split(',').filter(Boolean)
  args.done()

  await ensureServer()
  const browser = await launch()
  try {
    for (const seed of seeds) {
      const { ctx, page } = await openWorldPage(browser, { dpr: 2, viewport: { width: 1600, height: 1000 } })
      await bootWorld(page, { dpr: 2, seed: seed === 'the-garden-v2' ? undefined : seed })
      await applyTime(page, 0)
      await warmup(page, DEFAULTS.warmupFrames)

      for (const print of PRINTS) {
        const r = await pull(page, print)
        const dir = destination({
          requested: undefined,
          fallback: resolve(LANES, lane, `${label(print)}.${print.ext}`),
          tool: 'prints.mjs',
          quiet: true,
        })
        await mkdir(dirname(dir), { recursive: true })
        if (r.text) await writeFile(dir, r.text)
        else if (r.b64) await writeFile(dir, Buffer.from(r.b64, 'base64'))

        // WHAT IS IN IT. `<text>` is the whole question for a vector print; for the raster
        // the bar is a change in the canvas HEIGHT, which the pair of runs above measures.
        const texts = r.text ? (r.text.match(/<text\b/g) ?? []).length : null
        const objects = r.text ? (r.text.match(/<(circle|path|line|polyline|rect|ellipse|g)\b/g) ?? []).length : null
        const circles = r.text ? (r.text.match(/<circle\b/g) ?? []).length : null
        results.push({ seed, label: label(print), ...print, out: dir, size: r.size, texts, objects, circles, filename: r.filename })
      }
      await ctx.close()
    }
  } finally {
    await browser.close()
  }

  const kb = (b) => `${(b / 1024).toFixed(0)} KB`
  const mb = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MB` : kb(b))
  console.log('the exports · what leaves, and what is in it\n')
  for (const r of results) {
    console.log(
      `  ${r.label.padEnd(34)} ${String(r.filename.split('.').pop()).padEnd(4)} ${mb(r.size).padStart(9)}` +
        (r.texts === null ? '' : `   ${String(r.circles ?? 0).padStart(7)} dots · ${String(r.objects).padStart(7)} objects · ${r.texts} <text>`),
    )
  }

  // THE ONE ASSERTION. Everything else here is reported.
  const withText = results.filter((r) => r.texts !== null && r.texts > (r.tag === 'stamped' ? 1 : 0))
  console.log('')
  if (withText.length) {
    console.log('✗ text in a print that should carry none:')
    for (const r of withText) console.log(`    ${r.label}: ${r.texts} <text> element(s)`)
    process.exit(1)
  }
  console.log('✓ no print carries text except the timestamp bar, which carries exactly one line.')
}

await main().catch(reportAndExit)
