// rimsweep.mjs — the NO RIM audit. Poses chosen to FIND a world edge, not to avoid one.
//
// Usage:  node tools/rimsweep.mjs [--out dir] [--dpr 1] [--t 780] [--fixture <id>]
//
// LOOK.md §4 says a visible world edge is a bug at charter level, and the definition of
// done asks for a manual sweep. The ten shots in shots.json are a LOOK set: they are
// framed. This is the opposite — an adversarial set, aimed at every way a finite world
// gives itself away:
//
//   · straight down from very high (the disc's shape, if it has one)
//   · from far outside the walkable corridor (is the ground still under you?)
//   · at the extreme altitude the debug orbit allows (edge furthest below the horizon)
//   · pitched a hair below the horizon at eye level (the vanishing line, magnified)
//   · looking along each cardinal direction from one spot (any anisotropy in the field?)
//   · a very long focal length on the horizon (a line 1px wide would show here)
//   · from below sea level in the deepest bowl (does the far ground clip through?)
//
// Phase 2 adds a second axis: the sweep runs at BOTH endpoints of the long dusk. Haze
// deepens by 1.5x from dusk to night and the sky drains toward black, so "the ground
// dissolves before it ends" is a claim that has to hold at both — a rim hidden by dusk
// haze could perfectly well reappear when the horizon band goes dark.
//
// Output is a labelled contact sheet you look at. There is no numeric gate for "is there
// an edge" — that is an eye's verdict, and the sheet is what the eye is given.

import { resolve, dirname } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { launch, openWorldPage, bootWorld, applyPose, applyTime, warmup, capturePng, ensureServer, DEFAULTS } from './boot.mjs'
import { sheet } from './sheet.mjs'
import { destination, strictArgs, reportAndExit, LANES } from './evidence.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))

/**
 * name → pose. `y` values marked EYE are resolved against heightFor in the page.
 *
 * EXPORTED because `tools/identity.mjs` renders this exact sweep to prove the authored
 * world is byte-identical to the evidence recorded before a lane (LAWS §13), and a second
 * copy of this table would be two sources of truth wearing one name. It was one, briefly,
 * and the twelve-frame diff it produced was 100% of eight frames — a transcription of the
 * poses from this file's own header comments rather than from this list.
 */
export const POSES = [
  { name: '01-plan-down-400', pos: [0, 400, 0.01], target: [0, 0, 0], fov: 60 },
  { name: '02-plan-down-1200', pos: [0, 1200, 0.01], target: [0, 0, 0], fov: 70 },
  { name: '03-orbit-max-alt', pos: [0, 900, 900], target: [0, 0, -200], fov: 50 },
  { name: '04-eye-just-below-horizon', pos: [0, null, 90], target: [0, -60, -900], fov: 30 },
  { name: '05-eye-exactly-horizon', pos: [0, null, 90], target: [0, null, -900], fov: 24 },
  { name: '06-long-lens-horizon', pos: [0, null, 90], target: [-45, null, -900], fov: 8 },
  { name: '07-far-out-north', pos: [0, null, -2400], target: [0, null, -3400], fov: 55 },
  { name: '08-far-out-east', pos: [2400, null, 0], target: [3400, null, 0], fov: 55 },
  { name: '09-cardinal-plusX', pos: [0, null, 90], target: [900, null, 90], fov: 55 },
  { name: '10-cardinal-minusZ', pos: [0, null, 90], target: [0, null, -810], fov: 55 },
  { name: '11-deepest-bowl', pos: [-144, null, -138], target: [-600, null, -600], fov: 60 },
  { name: '12-high-anti-pole', pos: [0, 300, 90], target: [200, 0, 1100], fov: 55 },
]

async function main() {
  const args = strictArgs(process.argv.slice(2), {
    tool: 'rimsweep',
    flags: ['t', 'label', 'fixture', 'out', 'lane', 'dpr', 'look'],
    booleans: ['force-dest'],
    allowPositional: false,
  })
  const t = args.t != null ? Number(args.t) : 0
  const label = args.label ?? (t === 0 ? 'dusk' : 'night')
  const fixture = args.fixture ?? DEFAULTS.fixture
  // THE DEFAULT IS A LANE DIRECTORY. `shots/rimsweep-<label>` is what LAWS §4's no-rim claim
  // rests on and is sealed (shots/EVIDENCE.json); an audit re-run goes to a lane and becomes
  // evidence only through `epoch.mjs --declare`.
  const dir = destination({
    requested: args.out,
    fallback: resolve(
      LANES,
      args.lane ?? 'scratch',
      fixture === DEFAULTS.fixture ? `rimsweep-${label}` : `${fixture}-rimsweep-${label}`,
    ),
    tool: 'rimsweep',
    forceDest: args['force-dest'],
  })
  await mkdir(dir, { recursive: true })
  const opts = { dpr: args.dpr != null ? Number(args.dpr) : DEFAULTS.dpr, fixture, look: args.look ?? '' }
  args.done()

  await ensureServer()
  const browser = await launch()
  const files = []
  try {
    const { page } = await openWorldPage(browser, opts)
    await bootWorld(page, opts)
    for (const p of POSES) {
      // Resolve null y's against the height field, in the page, so eye-level poses are
      // genuinely eye-level wherever they are.
      const pose = await page.evaluate((q) => {
        const h = window.__garden.heightFor
        const EYE = 1.62
        const pos = [q.pos[0], q.pos[1] == null ? h(q.pos[0], q.pos[2]) + EYE : q.pos[1], q.pos[2]]
        const target = [
          q.target[0],
          q.target[1] == null ? pos[1] : q.target[1],
          q.target[2],
        ]
        return { position: pos, target, fov: q.fov }
      }, p)
      await applyPose(page, pose)
      await applyTime(page, t)
      await warmup(page, DEFAULTS.warmupFrames)
      const out = resolve(dir, `${p.name}.png`)
      await capturePng(page, out)
      files.push(out)
      console.log(`✓ ${p.name.padEnd(28)} eye ${pose.position.map((v) => v.toFixed(1)).join(', ')}`)
    }
  } finally {
    await browser.close()
  }
  // The sheet belongs INSIDE the pinned capture destination, just like its source frames.
  // A sibling output escaped --out and is correctly refused by the evidence guard.
  const s = await sheet(files, { out: resolve(dir, `rimsweep-${label}-sheet.png`), cols: 3, cell: 560 })
  console.log(`\n${files.length} adversarial poses · ${fixture} · t=${t}s -> ${s.out}`)
  console.log('Look at the sheet. A world edge is a LINE where the ground stops; a correct')
  console.log('frame has a gradient band and nothing else.')
}

// Only when RUN, never when imported — `identity.mjs` imports POSES from here and a module
// that renders on load cannot be imported.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main().catch(reportAndExit)
}
