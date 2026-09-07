// ab.mjs — THE LOOK-DEV A/B. Capture the same poses at the same `t` under N different
// look-dev configurations, then compose one sheet per pose with the variants side by side
// and a levels line under each.
//
// This is the tool the Phase 2.5 brief's "explore at least two, ship one, document the
// rest" is made of. It exists because look decisions taken one build at a time are taken
// against a memory of the previous build, and a memory of a picture is not evidence.
//
// Usage:
//   node tools/ab.mjs --name softness --poses grove-walk,kneel-marks,under-canopy \
//        --variants "facet:mark=facet&post=0,soft:mark=soft&post=1,hybrid:mark=hybrid&post=1"
//   node tools/ab.mjs --name easing --poses pole-wide --t 0,120,240,360,480,600,780 \
//        --variants "legacy:ease=legacy,reanchored:ease=reanchored"
//
// Each variant is `label:querystring`. The query string is passed through to
// `src/lookdev.ts`; an EMPTY one is the shipped world, which is why "shipped" is always an
// admissible variant and always means the same thing.
//
// Output: shots/ab/<name>/<variant>/<pose>@t<t>.png plus shots/ab/<name>-<pose>.png sheets.

import sharp from 'sharp'
import { resolve, dirname } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import {
  launch,
  openWorldPage,
  bootWorld,
  applyPose,
  applyTime,
  applyGrain,
  warmup,
  capturePng,
  loadShots,
  ensureServer,
  DEFAULTS,
} from './boot.mjs'
import { levels } from './levels.mjs'
import { guardWrite, destination, strictArgs, reportAndExit, LANES } from './evidence.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')

const BG = { r: 12, g: 14, b: 20 }
const LABEL_H = 46
const PAD = 10
const GUTTER = 8

const escapeXml = (s) =>
  String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c])

async function labelStrip(title, sub, width) {
  const svg = `<svg width="${width}" height="${LABEL_H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" fill="#0b0e14"/>
    <text x="10" y="19" font-family="ui-monospace,Menlo,monospace" font-size="15" fill="#9fd7c8">${escapeXml(title)}</text>
    <text x="10" y="38" font-family="ui-monospace,Menlo,monospace" font-size="12" fill="#6f8a92">${escapeXml(sub)}</text>
  </svg>`
  return sharp(Buffer.from(svg)).png().toBuffer()
}

/** One row of variants for one pose, with each cell's tone stats under it. */
async function abSheet(cells, { out, cell = 760 }) {
  const first = await sharp(cells[0].png).metadata()
  const aspect = first.height / first.width
  const imgH = Math.round(cell * aspect)
  const cellH = imgH + LABEL_H
  const cols = cells.length
  const sheetW = PAD * 2 + cols * cell + (cols - 1) * GUTTER
  const sheetH = PAD * 2 + cellH

  const composites = []
  for (let i = 0; i < cells.length; i++) {
    const x = PAD + i * (cell + GUTTER)
    composites.push({
      input: await sharp(cells[i].png).resize(cell, imgH, { fit: 'fill' }).png().toBuffer(),
      left: x,
      top: PAD,
    })
    composites.push({ input: await labelStrip(cells[i].title, cells[i].sub, cell), left: x, top: PAD + imgH })
  }
  await sharp({ create: { width: sheetW, height: sheetH, channels: 4, background: { ...BG, alpha: 1 } } })
    .composite(composites)
    .png()
    .toFile(guardWrite(out, { tool: 'ab' }))
  return { out: resolve(out), cols }
}

export async function ab({ name, poses, variants, times = [0], dpr, grain = null, cell = 760, out = null, lane = null, forceDest = false, fixture = DEFAULTS.fixture }) {
  const manifest = await loadShots(fixture)
  if (poses.length === 1 && poses[0] === 'all') poses = manifest.shots.map((s) => s.name)
  const d = manifest.meta?.defaults ?? {}
  const opts = { dpr: dpr != null ? Number(dpr) : (d.dpr ?? DEFAULTS.dpr), fixture }
  const dir = destination({
    requested: out,
    fallback: resolve(LANES, lane ?? 'scratch', 'ab', name),
    tool: 'ab',
    forceDest,
  })
  await mkdir(dir, { recursive: true })

  await ensureServer()
  const browser = await launch()
  const stats = []
  try {
    // One page per VARIANT (the look-dev knobs are read at module load, so a variant is a
    // boot), re-posed across every pose and time. That is exactly the path independence
    // `verify.mjs` already asserts, so it is free of caveats here.
    for (const v of variants) {
      // A VARIANT MAY NAME A PAINT LEVER, and `?paint=` is a different namespace from the
      // look-dev knobs: `boot.mjs` builds it separately and then ASSERTS the engine came back
      // with the string it asked for (LAWS §11 — a dropped override agrees with you). Passing
      // it inside `look` renders the painted build while the guard is checking an unpainted
      // one, and the guard says so, which is how this was found rather than shipped.
      const opt = { ...opts, look: v.look, paint: v.paint }
      const session = await openWorldPage(browser, opt)
      try {
        await bootWorld(session.page, opt)
        if (grain) await applyGrain(session.page, grain)
        for (const pose of poses) {
          const shot = manifest.shots.find((s) => s.name === pose)
          if (!shot) throw new Error(`unknown pose "${pose}"`)
          const frames = shot.warmupFrames ?? d.warmupFrames ?? DEFAULTS.warmupFrames
          for (const t of times) {
            const out = resolve(dir, v.label, `${pose}@t${t}.png`)
            await mkdir(dirname(out), { recursive: true })
            await applyPose(session.page, { ...shot.camera })
            await applyTime(session.page, t)
            await warmup(session.page, frames)
            await capturePng(session.page, out)
            const s = await levels(out)
            stats.push({
              variant: v.label,
              query: v.query,
              pose,
              t,
              png: out,
              p50: s.luma.p50,
              p99: s.luma.p99,
              midtone: +s.midtoneMassPct.toFixed(1),
              spread: s.brightPoleSpread,
              blk: +s.clippedBlackPct.toFixed(2),
              wht: +s.clippedWhitePct.toFixed(2),
              sat: +s.saturation.mean.toFixed(3),
            })
            console.log(
              `✓ ${v.label.padEnd(12)} ${pose.padEnd(16)} t=${String(t).padStart(3)}  ` +
                `p50 ${String(s.luma.p50).padStart(3)} · mid ${s.midtoneMassPct.toFixed(1).padStart(5)}% · ` +
                `spread ${String(s.brightPoleSpread).padStart(3)} · blk ${s.clippedBlackPct.toFixed(2)}%`,
            )
          }
        }
      } finally {
        await session.ctx.close()
      }
    }
  } finally {
    await browser.close()
  }

  // One sheet per (pose, t): the variants in a row, in the order they were given.
  const sheets = []
  for (const pose of poses) {
    for (const t of times) {
      const cells = variants.map((v) => {
        const s = stats.find((r) => r.variant === v.label && r.pose === pose && r.t === t)
        return {
          png: s.png,
          title: `${v.label}   ${pose}  t=${t}`,
          sub: `p50 ${s.p50} · p99 ${s.p99} · midtone ${s.midtone}% · spread ${s.spread} · blk ${s.blk}% · sat ${s.sat}`,
        }
      })
      const out = resolve(dir, `${name}-${pose}${times.length > 1 ? `-t${t}` : ''}.png`)
      await abSheet(cells, { out, cell })
      sheets.push(out)
      console.log(`  sheet -> ${out}`)
    }
  }
  await writeFile(guardWrite(resolve(dir, 'stats.json'), { tool: 'ab' }), JSON.stringify(stats, null, 2))
  return { dir, stats, sheets }
}

// CLI
async function main() {
  const args = strictArgs(process.argv.slice(2), {
    tool: 'ab',
    flags: ['name', 'poses', 't', 'variants', 'dpr', 'grain', 'cell', 'out', 'lane', 'fixture'],
    booleans: ['force-dest'],
    allowPositional: false,
  })
  if (!args.name || !args.variants) {
    console.error(
      'usage: node tools/ab.mjs --name <id> --poses a,b --variants "label:query,label:query" [--t 0,780] [--cell 760] [--grain still]',
    )
    process.exit(2)
  }
  const variants = args.variants.split(',').map((spec) => {
    const i = spec.indexOf(':')
    const label = i < 0 ? spec : spec.slice(0, i)
    const query = i < 0 ? '' : spec.slice(i + 1)
    // `paint=` in a variant's query is lifted OUT of the look string and handed to boot as
    // what it is. See the note at the call site.
    const parts = query.split('&').filter(Boolean)
    const paint = parts.filter((q) => q.startsWith('paint=')).map((q) => q.slice(6)).join(',')
    const look = parts.filter((q) => !q.startsWith('paint=')).join('&')
    return { label, query, look, paint: paint || null }
  })
  const options = {
    name: args.name,
    poses: (args.poses ?? 'grove-walk').split(','),
    times: (args.t ?? '0').split(',').map(Number),
    variants,
    dpr: args.dpr,
    grain: args.grain ?? null,
    cell: args.cell ? Number(args.cell) : 760,
    out: args.out,
    lane: args.lane,
    forceDest: args['force-dest'],
    fixture: args.fixture ?? DEFAULTS.fixture,
  }
  args.done()
  const r = await ab(options)
  console.log(`\n${r.stats.length} captures · ${r.sheets.length} sheets -> ${r.dir}`)
}

if (import.meta.url === `file://${process.argv[1]}`) await main().catch(reportAndExit)
