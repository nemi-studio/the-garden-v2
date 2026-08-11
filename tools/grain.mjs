// grain.mjs — MEASURE THE GRAIN. The Phase 2.5 audit tool for LAWS §10.
//
// Phase 2 shipped a deterministic grain and set its amplitude by reading the shader. This
// renders the same pose twice — once as shipped, once with `?grain=0` — and reports the
// per-pixel standard deviation of the difference in OUTPUT BYTES, both at capture
// resolution and at VIEWING scale (the capture downsampled by the pixel ratio, which is
// what a person actually looks at).
//
// The viewing-scale number is the one that matters and the one Phase 2 never had. Grain
// authored per device pixel at DPR 2 loses most of its amplitude in the display's own
// downsample, so a shader that says 0.028 and a viewer who sees 0.7 of an sRGB byte are
// both telling the truth about different things.
//
// Usage:
//   node tools/grain.mjs [--shot kneel-marks] [--t 0] [--presets live,still] [--dpr 2]

import sharp from 'sharp'
import { resolve, dirname } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { destination, strictArgs, reportAndExit, LANES } from './evidence.mjs'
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

/** Per-pixel luma σ of (a − b), in 0-255 output units, plus the largest excursion. */
async function sigma(aPath, bPath, downscale = 1) {
  const load = async (p) => {
    let img = sharp(resolve(p))
    if (downscale > 1) {
      const m = await img.metadata()
      img = sharp(resolve(p)).resize(Math.round(m.width / downscale), Math.round(m.height / downscale))
    }
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true })
    return { data, info }
  }
  const a = await load(aPath)
  const b = await load(bPath)
  const n = a.info.width * a.info.height
  const ch = a.info.channels
  let sum = 0
  let sum2 = 0
  let peak = 0
  for (let i = 0; i < n; i++) {
    const o = i * ch
    const la = 0.2126 * a.data[o] + 0.7152 * a.data[o + 1] + 0.0722 * a.data[o + 2]
    const lb = 0.2126 * b.data[o] + 0.7152 * b.data[o + 1] + 0.0722 * b.data[o + 2]
    const d = la - lb
    sum += d
    sum2 += d * d
    if (Math.abs(d) > peak) peak = Math.abs(d)
  }
  const mean = sum / n
  return { sigma: Math.sqrt(sum2 / n - mean * mean), mean, peak, width: a.info.width }
}

export async function grainAudit({ shot = 'kneel-marks', t = 0, presets = ['live', 'still'], dpr } = {}) {
  const manifest = await loadShots()
  const d = manifest.meta?.defaults ?? {}
  const s = manifest.shots.find((x) => x.name === shot)
  if (!s) throw new Error(`unknown shot "${shot}"`)
  const frames = s.warmupFrames ?? d.warmupFrames ?? DEFAULTS.warmupFrames
  const ratio = dpr != null ? Number(dpr) : (d.dpr ?? DEFAULTS.dpr)
  const dir = destination({
    requested: args.out,
    fallback: resolve(LANES, args.lane ?? 'scratch', 'grain'),
    tool: 'grain',
    forceDest: args['force-dest'],
  })
  await mkdir(dir, { recursive: true })

  await ensureServer()
  const browser = await launch()
  const out = []
  try {
    // The ungrained reference first — same pose, same t, same everything but the one term.
    const refPath = resolve(dir, `${shot}-none.png`)
    {
      const session = await openWorldPage(browser, { dpr: ratio, look: 'grain=0' })
      await bootWorld(session.page, { dpr: ratio, look: 'grain=0' })
      await applyPose(session.page, { ...s.camera })
      await applyTime(session.page, t)
      await warmup(session.page, frames)
      await capturePng(session.page, refPath)
      await session.ctx.close()
    }
    for (const preset of presets) {
      const path = resolve(dir, `${shot}-${preset}.png`)
      const session = await openWorldPage(browser, { dpr: ratio })
      await bootWorld(session.page, { dpr: ratio })
      await applyGrain(session.page, preset)
      await applyPose(session.page, { ...s.camera })
      await applyTime(session.page, t)
      await warmup(session.page, frames)
      await capturePng(session.page, path)
      await session.ctx.close()
      const capture = await sigma(path, refPath, 1)
      const viewing = await sigma(path, refPath, ratio)
      out.push({ preset, path, capture, viewing })
      console.log(
        `${preset.padEnd(6)} σ ${capture.sigma.toFixed(2)} bytes @ capture (${capture.width}px) · ` +
          `σ ${viewing.sigma.toFixed(2)} bytes @ viewing (${viewing.width}px) · peak ${viewing.peak.toFixed(0)}`,
      )
    }
  } finally {
    await browser.close()
  }
  return out
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2))
  console.log(`grain audit · shot ${args.shot ?? 'kneel-marks'} · t ${args.t ?? 0}\n`)
  await grainAudit({
    shot: args.shot,
    t: args.t != null ? Number(args.t) : 0,
    presets: (args.presets ?? 'live,still').split(','),
    dpr: args.dpr,
  })
}
