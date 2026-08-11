// easing.mjs — JUDGE THE DUSK CURVE BY WHAT IT MOVES, not by what it plots.
//
// The Phase 2.5 walk finding: 0–40% of the drift is a near-dead zone, 40–100% is right.
// The obvious fix is to re-anchor entry; the alternative is to re-shape the curve so that
// equal minutes produce equal PERCEPTUAL change. Both are `src/world/time.ts`'s named
// curves, and the argument between them is not settleable by looking at `3x²−2x³`,
// because what a viewer notices is a change in the PICTURE and the picture is a nonlinear
// function of the phase (a sky draining toward black moves the histogram much further per
// unit phase at the dark end).
//
// So: capture one pose at every simulated minute, run `levels.mjs` on each, and report the
// per-minute delta of the tone statistics. The target the brief sets is a shape, not a
// number — NO minute's change is ~zero, and no minute's change dominates — so the summary
// line reports the min, the max and their ratio, which is exactly that shape as a scalar.
//
// Usage:
//   node tools/easing.mjs [--shot pole-wide] [--curves legacy,reanchored,perceptual]
//                         [--minutes 13] [--dpr 2]

import { resolve, dirname } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import {
  launch,
  openWorldPage,
  bootWorld,
  applyPose,
  applyTime,
  warmup,
  capturePng,
  loadShots,
  ensureServer,
  DEFAULTS,
} from './boot.mjs'
import { levels } from './levels.mjs'
import { destination, strictArgs, reportAndExit, LANES } from './evidence.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

/**
 * THE PER-MINUTE DELTA, as one number.
 *
 * Not p50 alone: a curve can hold the median still while the whole upper half of the
 * histogram moves, and the eye reads that as change. This is the mean absolute difference
 * between two 256-bin luma histograms, as a percentage of the frame — i.e. "what fraction
 * of the picture changed tone at all since last minute". It is bounded, it is symmetric,
 * and it does not care which direction the light went.
 */
function histogramDistance(a, b) {
  const na = a.pixels
  const nb = b.pixels
  let d = 0
  for (let i = 0; i < 256; i++) d += Math.abs(a.histogram[i] / na - b.histogram[i] / nb)
  return (100 * d) / 2 // total variation distance, 0–100%
}

export async function easingSweep({ shot = 'pole-wide', curves, minutes = 13, dpr } = {}) {
  const manifest = await loadShots()
  const d = manifest.meta?.defaults ?? {}
  const s = manifest.shots.find((x) => x.name === shot)
  if (!s) throw new Error(`unknown shot "${shot}"`)
  const frames = s.warmupFrames ?? d.warmupFrames ?? DEFAULTS.warmupFrames
  const opts = { dpr: dpr != null ? Number(dpr) : (d.dpr ?? DEFAULTS.dpr) }
  const settle = manifest.meta?.times?.night ?? 780
  const dir = destination({
    requested: args.out,
    fallback: resolve(LANES, args.lane ?? 'scratch', 'easing'),
    tool: 'easing',
    forceDest: args['force-dest'],
  })
  await mkdir(dir, { recursive: true })
  // Minute boundaries, plus the endpoint. `T_SETTLE` is 780 s = exactly 13 minutes, so
  // these land on it; the max() keeps that true if the settle time ever moves.
  const stamps = Array.from({ length: minutes + 1 }, (_, i) => Math.min(settle, (i * settle) / minutes))

  await ensureServer()
  const browser = await launch()
  const out = {}
  try {
    for (const curve of curves) {
      const look = `ease=${curve}`
      const session = await openWorldPage(browser, { ...opts, look })
      const rows = []
      try {
        await bootWorld(session.page, { ...opts, look })
        await applyPose(session.page, { ...s.camera })
        for (const t of stamps) {
          const png = resolve(dir, `${curve}-${shot}-t${Math.round(t)}.png`)
          await applyTime(session.page, t)
          await warmup(session.page, frames)
          await capturePng(session.page, png)
          const info = await session.page.evaluate(() => window.__garden.time())
          const st = await levels(png)
          rows.push({ t, phase: info.phase, png, stats: st })
        }
      } finally {
        await session.ctx.close()
      }
      // Per-minute deltas.
      const deltas = []
      for (let i = 1; i < rows.length; i++) {
        deltas.push({
          minute: i,
          dHist: histogramDistance(rows[i].stats, rows[i - 1].stats),
          dP50: rows[i].stats.luma.p50 - rows[i - 1].stats.luma.p50,
          dMid: +(rows[i].stats.midtoneMassPct - rows[i - 1].stats.midtoneMassPct).toFixed(2),
          dPhase: +(rows[i].phase - rows[i - 1].phase).toFixed(4),
        })
      }
      const mags = deltas.map((x) => x.dHist)
      const min = Math.min(...mags)
      const max = Math.max(...mags)
      out[curve] = { rows, deltas, min, max, ratio: max / Math.max(min, 1e-6) }

      console.log(`\n── ${curve} ──  (${shot})`)
      console.log('  min │ phase  Δphase │ p50 Δp50 │ mid%  Δmid │ Δframe%')
      for (const x of deltas) {
        const r = rows[x.minute]
        console.log(
          `  ${String(x.minute).padStart(3)} │ ${r.phase.toFixed(3)}  ${x.dPhase.toFixed(3)} │ ` +
            `${String(r.stats.luma.p50).padStart(3)} ${String(x.dP50).padStart(4)} │ ` +
            `${r.stats.midtoneMassPct.toFixed(1).padStart(5)} ${String(x.dMid).padStart(6)} │ ` +
            `${x.dHist.toFixed(2).padStart(6)}`,
        )
      }
      console.log(
        `  → per-minute frame change: min ${min.toFixed(2)}% · max ${max.toFixed(2)}% · ` +
          `max/min ${(max / Math.max(min, 1e-6)).toFixed(1)}×`,
      )
    }
  } finally {
    await browser.close()
  }
  await writeFile(
    resolve(dir, `${shot}-summary.json`),
    JSON.stringify(
      Object.fromEntries(
        Object.entries(out).map(([k, v]) => [k, { deltas: v.deltas, min: v.min, max: v.max, ratio: v.ratio }]),
      ),
      null,
      2,
    ),
  )
  return out
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2))
  const r = await easingSweep({
    shot: args.shot ?? 'pole-wide',
    curves: (args.curves ?? 'legacy,reanchored,perceptual').split(','),
    minutes: args.minutes ? Number(args.minutes) : 13,
    dpr: args.dpr,
  })
  const best = Object.entries(r).sort((a, b) => a[1].ratio - b[1].ratio)[0]
  console.log(`\nFlattest per-minute change: ${best[0]} (max/min ${best[1].ratio.toFixed(1)}×)`)
}
