// capture.mjs — screenshot ONE named shot, reproducibly. The reference capture tool.
//
// Usage:  node tools/capture.mjs <shotName> [--out <file.png>] [--dpr 2] [--frames 12] [--fixture <id>]
//   e.g.  node tools/capture.mjs pole-wide --out shots/baseline/pole-wide.png
//
// Each run: fresh headless-GPU Chromium + fresh isolated context/page → the world booted
// PAUSED with no rAF driver attached (`?harness=1`) → exact camera pose → exact fixed
// number of 1/60 s ticks → the canvas read after GPU completion.
//
// Output is intended to be BIT-IDENTICAL across runs on one machine. Verify with
// imagediff.mjs. If it is not, that is an engine bug (something in the world is reading
// a clock, a random, or an uninitialised buffer) — not a harness bug. See LAWS.md §2.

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

export async function captureShot(shotName, { out, dpr, frames, t = 0, look = null, fixture = DEFAULTS.fixture, lane = null, forceDest = false } = {}) {
  const manifest = await loadShots(fixture)
  const shot = manifest.shots.find((s) => s.name === shotName)
  if (!shot) {
    throw new Error(`unknown shot "${shotName}". Known: ${manifest.shots.map((s) => s.name).join(', ')}`)
  }

  const d = manifest.meta?.defaults ?? {}
  const opts = { dpr: dpr != null ? Number(dpr) : (d.dpr ?? DEFAULTS.dpr), look, fixture }
  const warmupFrames = frames != null ? Number(frames) : (shot.warmupFrames ?? d.warmupFrames ?? DEFAULTS.warmupFrames)
  // THE DEFAULT IS A LANE DIRECTORY (LAWS §13 enforcement clause 2), and the destination is
  // resolved and PINNED before a browser opens — so a tool cannot resolve one path and write
  // to another, which is the exact shape of the bug that cost this project 168 frames.
  const outPath = destination({
    requested: out,
    fallback: resolve(LANES, lane ?? 'scratch', `${shotName}.png`),
    tool: 'capture.mjs',
    forceDest,
  })

  await ensureServer()
  const browser = await launch()
  try {
    const { page } = await openWorldPage(browser, opts)
    const info = await bootWorld(page, opts)
    await applyPose(page, { ...shot.camera })
    await applyTime(page, t)
    await warmup(page, warmupFrames)
    await mkdir(dirname(outPath), { recursive: true })
    const bytes = await capturePng(page, outPath)
    const after = await page.evaluate(() => window.__garden.info())
    return { shot: shotName, out: outPath, bytes, info: after, frames: warmupFrames, t }
  } finally {
    await browser.close()
  }
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = strictArgs(process.argv.slice(2), {
    tool: 'capture',
    flags: ['out', 'dpr', 'frames', 't', 'look', 'fixture', 'lane'],
    booleans: ['force-dest'],
  })
  const shotName = args._[0]
  if (!shotName) {
    console.error('usage: node tools/capture.mjs <shotName> [--out file.png] [--dpr 2] [--frames 12] [--fixture authored]')
    process.exit(2)
  }
  const t0 = Date.now()
  const r = await captureShot(shotName, {
    out: args.out,
    dpr: args.dpr,
    frames: args.frames,
    t: args.t != null ? Number(args.t) : 0,
    look: args.look,
    fixture: args.fixture ?? DEFAULTS.fixture,
    lane: args.lane,
    forceDest: args['force-dest'],
  })
  args.done()
  const s = r.info.stats
  console.log(
    `✓ ${r.shot}  ->  ${r.out}\n` +
      `  ${r.info.garden.fixture} · ${(r.bytes / 1024).toFixed(0)} KB · ${r.info.size.join('×')} @ dpr ${r.info.dpr} · ` +
      `${(s.terrainTris + s.markTris).toLocaleString()} tris · ${(s.groundMarks + s.floraMarks).toLocaleString()} marks · ` +
      `${r.frames} frames · t ${r.t}s (phase ${(r.info.phase * 100).toFixed(0)}%) · ${(Date.now() - t0) / 1000}s`,
  )
}
