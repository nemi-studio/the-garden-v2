// shotset.mjs — capture EVERY shot in the manifest in one browser launch.
//
// Usage:  node tools/shotset.mjs [--out <dir>] [--dpr 2] [--only a,b] [--reuse] [--look ...] [--fixture <id>]
//   e.g.  node tools/shotset.mjs --out shots/baseline
//
// By default each shot gets its OWN fresh context+page, so a shotset run is exactly ten
// capture.mjs runs sharing one browser — same bytes, less launch overhead.
//
// `--reuse` keeps ONE page and re-poses it between shots. That is much faster and is
// also a REAL TEST: because the engine's state is a pure function of the current pose
// (no trajectory, no accumulator, no temporal effect), re-posing one page must produce
// the same bytes as ten cold boots. `node tools/verify.mjs` asserts exactly that.

import { resolve, dirname } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { destination, strictArgs, reportAndExit, LANES } from './evidence.mjs'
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
  timesOf,
  ensureServer,
  DEFAULTS,
} from './boot.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))

/** Where a fixture's stills live. `authored` keeps the Phase 1 paths. */
export function shotDir(fixture, label) {
  const root = resolve(__dirname, '..', 'shots')
  return fixture === DEFAULTS.fixture ? resolve(root, label) : resolve(root, fixture, label)
}

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--reuse') args.reuse = true
    else if (a === '--both') args.both = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

export async function shotset({ outDir, dpr, only, reuse = false, t = 0, label = null, look = null, fixture = DEFAULTS.fixture } = {}) {
  const manifest = await loadShots(fixture)
  const d = manifest.meta?.defaults ?? {}
  const wanted = only ? new Set(only.split(',').map((s) => s.trim())) : null
  const shots = manifest.shots.filter((s) => !wanted || wanted.has(s.name))
  // The authored fixture keeps `shots/dusk` and `shots/night` so the deliverable paths
  // that every document already links to do not move. The rest nest under their own id.
  const dir = resolve(outDir ?? shotDir(fixture, label ?? 'baseline'))
  await mkdir(dir, { recursive: true })
  const opts = { dpr: dpr != null ? Number(dpr) : (d.dpr ?? DEFAULTS.dpr), look, fixture }

  await ensureServer()
  const browser = await launch()
  const results = []
  let shared = null
  try {
    if (reuse) {
      shared = await openWorldPage(browser, opts)
      await bootWorld(shared.page, opts)
    }
    for (const shot of shots) {
      const frames = shot.warmupFrames ?? d.warmupFrames ?? DEFAULTS.warmupFrames
      const outPath = resolve(dir, `${shot.name}.png`)
      const t0 = Date.now()
      const session = shared ?? (await openWorldPage(browser, opts))
      try {
        if (!shared) await bootWorld(session.page, opts)
        await applyPose(session.page, { ...shot.camera })
        await applyTime(session.page, t)
        await warmup(session.page, frames)
        const bytes = await capturePng(session.page, outPath)
        results.push({ name: shot.name, out: outPath, bytes })
        console.log(
          `✓ ${shot.name.padEnd(16)} ${(bytes / 1024).toFixed(0).padStart(5)} KB · ${((Date.now() - t0) / 1000).toFixed(1)}s`,
        )
      } catch (e) {
        console.error(`✗ ${shot.name}: ${e.message}`)
        results.push({ name: shot.name, error: e.message })
      } finally {
        if (!shared) await session.ctx.close()
      }
    }
  } finally {
    if (shared) await shared.ctx.close()
    await browser.close()
  }
  return { dir, results }
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  try {
  const args = strictArgs(process.argv.slice(2), {
    tool: 'shotset',
    flags: ['out', 'dpr', 'only', 't', 'label', 'look', 'fixture', 'lane'],
    booleans: ['both', 'reuse', 'force-dest'],
    allowPositional: false,
  })
  const started = Date.now()
  const fixture = args.fixture ?? DEFAULTS.fixture
  const manifest = await loadShots(fixture)
  // `--both` captures the whole set at BOTH authored endpoints of the long dusk. That is
  // the deliverable: the same fourteen poses at t = 0 and t = T_SETTLE, side by side.
  const passes = args.both
    ? timesOf(manifest)
    : [{ label: args.label ?? 'dusk', t: args.t != null ? Number(args.t) : 0 }]
  let allOk = true
  for (const pass of passes) {
    console.log(`\n── ${fixture} · ${pass.label}  (t = ${pass.t}s) ──`)
    const { dir, results } = await shotset({
      // `--out` IS HONOURED WITH `--both`, and the endpoint becomes a SUBDIRECTORY of it.
      //
      // It used to be dropped whenever there was more than one pass — `args.out && passes
      // .length === 1` — so `--both --out shots/lanes/<lane>/sweep` silently wrote the full
      // corpus sweep over `shots/dusk`, `shots/night` and every per-fixture set instead. That
      // is LAWS §13's evidence, and the form lane destroyed four fixtures' worth of it before
      // the first log line was read.
      //
      // The failure is LAWS §11's Phase 2.6 amendment exactly — *an override a tool silently
      // drops does not fail, it agrees with you* — with one extra turn of the screw: this one
      // did not merely measure the wrong thing, it OVERWROTE the thing it should have been
      // measured against. A lane directory is the one defence §13 has, and a flag that looks
      // like it aims a tool at one and does not is worse than no flag.
      outDir: destination({
        requested: args.out ? resolve(args.out, pass.label) : undefined,
        // THE DEFAULT IS A LANE DIRECTORY (LAWS §13 enforcement clause 2). It used to be
        // `shots/<fixture>/<label>` — the shipped, standing-evidence path — so the EASIEST
        // thing to type was the one that overwrote the record. `--lane` names the working
        // directory and `scratch` is what an unnamed run gets; the sealed paths are reachable
        // only through `epoch.mjs --declare`.
        fallback: resolve(LANES, args.lane ?? 'scratch', fixture, pass.label),
        tool: 'shotset',
        forceDest: args['force-dest'],
      }),
      label: pass.label,
      t: pass.t,
      dpr: args.dpr,
      only: args.only,
      reuse: args.reuse,
      look: args.look,
      fixture,
    })
    const ok = results.filter((r) => !r.error).length
    if (ok !== results.length) allOk = false
    console.log(`${ok}/${results.length} shots -> ${dir}`)
  }
  args.done()
  console.log(`\n(${((Date.now() - started) / 1000).toFixed(1)}s)`)
  process.exit(allOk ? 0 : 1)
  } catch (e) {
    reportAndExit(e)
  }
}
