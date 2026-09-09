// verify.mjs — THE DETERMINISM GATE. Proves every shot is bit-identical, three ways.
//
// Usage:  node tools/verify.mjs [--only name1,name2] [--dpr 2] [--keep] [--fixture <id>]
//
// Phase 3A: the suite runs PER FIXTURE. Determinism is a law rather than a grade, so it
// is the one gate every one of the six canonical gardens has to pass identically — a
// world description cannot buy its way out of byte-identity.
//
// Exit 0 → every shot passed every check. Exit 1 → at least one byte moved.
//
// Three independent claims, because "deterministic" quietly means three different
// things and only one of them is usually tested:
//
//   A. COLD-BOOT REPRODUCIBILITY — the same shot captured in two separate browser
//      processes must be byte-identical. Rules out anything that varies per process:
//      a clock read at construction, a Math.random, an unseeded hash, GPU state left
//      over from the previous page.
//
//   B. PATH INDEPENDENCE — a shot captured after visiting the other nine shots first
//      must equal the same shot captured cold. This is the strong claim, and the one
//      v1's harness could not make: it says the engine has NO HISTORY. No accumulator,
//      no temporal effect, no converging trajectory, no "settle for 90 frames and hope".
//      If the world's state is truly a pure function of the current pose, visiting it
//      by a different route cannot change a pixel.
//
//   C. STEP-COUNT INDEPENDENCE at a PINNED t — the same pose stepped 12 times must equal
//      the same pose stepped 60 times. In Phase 1 this was trivially true because nothing
//      was temporal. In Phase 2 the world moves, so it is a real claim about the freeze:
//      pinning t must actually stop the clock, and the grain must be a function of t
//      rather than of frames rendered.
//
//   D. TIME IS A PURE FUNCTION, AND IT IS NOT CONSTANT — two claims at once, and the
//      pair is the point:
//        · the same shot at the same t is byte-identical (t determines the world), and
//        · the same shot at t = 0 and t = T_SETTLE DIFFERS (t does something).
//      A world that passed the first alone would satisfy every determinism check by
//      simply ignoring time. Phase 2's whole thesis is that state = f(t) rather than
//      f(path), and that is only interesting if f is not a constant.

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
import { imagediff } from './imagediff.mjs'
import { reportAndExit } from './evidence.mjs'

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--keep') args.keep = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

/** Capture one shot in a FRESH context, from a cold boot, at a pinned t. */
async function coldCapture(browser, shot, opts, frames, out, t) {
  const { ctx, page } = await openWorldPage(browser, opts)
  try {
    await bootWorld(page, opts)
    await applyPose(page, { ...shot.camera })
    await applyTime(page, t)
    await warmup(page, frames)
    await capturePng(page, out)
  } finally {
    await ctx.close()
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const fixture = args.fixture ?? DEFAULTS.fixture
  const manifest = await loadShots(fixture)
  const d = manifest.meta?.defaults ?? {}
  const wanted = args.only ? new Set(args.only.split(',').map((s) => s.trim())) : null
  const shots = manifest.shots.filter((s) => !wanted || wanted.has(s.name))
  /**
   * THE DETERMINISM GATE TAKES `--look` — added at form II's close-out, and it is the flag that
   * named the shadow-pass failure.
   *
   * `tools/README` has claimed since Phase 2.5 that every tool accepts `--look`, and this one
   * silently ignored it: `--look crown=form` and no flag at all returned the same 170,084 px,
   * which is LAWS §11's amendment exactly — an override a tool drops does not fail, it AGREES
   * with you. Here it agreed about the wrong build for as long as it took to notice the pixel
   * count had not moved.
   *
   * It defaults to the shipped world, so `node tools/verify.mjs` is character-for-character the
   * run it has always been, and a non-shipped look is PRINTED so no gate result can be filed
   * against a configuration nobody reads back.
   */
  const opts = { dpr: args.dpr != null ? Number(args.dpr) : (d.dpr ?? DEFAULTS.dpr), fixture, look: args.look ?? '' }
  if (opts.look) console.log(`  look: ${opts.look}   ← NOT the shipped build`)
  const frames = d.warmupFrames ?? DEFAULTS.warmupFrames
  const [DUSK, NIGHT] = timesOf(manifest)
  // Explicit supplemental endpoint; historical manifests are never rewritten.
  if (args['night-time'] != null) {
    const t = Number(args['night-time'])
    if (!Number.isFinite(t) || t <= DUSK.t) throw new Error('Invalid --night-time')
    NIGHT.t = t
    console.log(`  explicit night endpoint: ${t}s (historical manifest preserved)`)
  }
  const dir = await mkdtemp(join(tmpdir(), 'garden-verify-'))

  await ensureServer()
  const browser = await launch()
  const failures = []

  try {
    // ── A · cold-boot reproducibility ────────────────────────────────────────
    console.log(`fixture: ${fixture}\n`)
    console.log(`A · cold-boot reproducibility  (${shots.length} shots × 2 times, two separate browser contexts each)`)
    for (const shot of shots) {
      const a = join(dir, `${shot.name}.A.png`)
      const b = join(dir, `${shot.name}.B.png`)
      await coldCapture(browser, shot, opts, frames, a, DUSK.t)
      await coldCapture(browser, shot, opts, frames, b, DUSK.t)
      const r = await imagediff(a, b, { tolerance: 0 })
      const ok = r.identical && !r.sizeMismatch
      console.log(
        `  ${ok ? '✓' : '✗'} ${shot.name.padEnd(16)} ${ok ? 'identical' : `${r.changed.toLocaleString()} px differ (maxΔ ${r.maxDelta})`}`,
      )
      if (!ok) failures.push(`A/${shot.name}`)
    }

    // ── B · path independence ────────────────────────────────────────────────
    // One page, posed through every shot in order, capturing each. Each result is
    // compared against its cold-boot capture from part A.
    console.log(`\nB · path independence  (one page walked through all ${shots.length} poses in sequence)`)
    {
      const { ctx, page } = await openWorldPage(browser, opts)
      try {
        await bootWorld(page, opts)
        for (const shot of shots) {
          const p = join(dir, `${shot.name}.path.png`)
          await applyPose(page, { ...shot.camera })
          await applyTime(page, DUSK.t)
          await warmup(page, frames)
          await capturePng(page, p)
          const r = await imagediff(join(dir, `${shot.name}.A.png`), p, { tolerance: 0 })
          const ok = r.identical && !r.sizeMismatch
          console.log(
            `  ${ok ? '✓' : '✗'} ${shot.name.padEnd(16)} ${ok ? 'identical to cold boot' : `${r.changed.toLocaleString()} px differ (maxΔ ${r.maxDelta})`}`,
          )
          if (!ok) failures.push(`B/${shot.name}`)
        }
      } finally {
        await ctx.close()
      }
    }

    // ── C · step-count independence ──────────────────────────────────────────
    console.log(`\nC · step-count independence at pinned t  (${frames} steps vs 60 steps)`)
    {
      const { ctx, page } = await openWorldPage(browser, opts)
      try {
        await bootWorld(page, opts)
        for (const shot of shots) {
          const p = join(dir, `${shot.name}.long.png`)
          await applyPose(page, { ...shot.camera })
          await applyTime(page, DUSK.t)
          await warmup(page, 60)
          await capturePng(page, p)
          const r = await imagediff(join(dir, `${shot.name}.A.png`), p, { tolerance: 0 })
          const ok = r.identical && !r.sizeMismatch
          console.log(
            `  ${ok ? '✓' : '✗'} ${shot.name.padEnd(16)} ${ok ? 'identical at 60 steps' : `${r.changed.toLocaleString()} px differ (maxΔ ${r.maxDelta})`}`,
          )
          if (!ok) failures.push(`C/${shot.name}`)
        }
      } finally {
        await ctx.close()
      }
    }
    // ── D · time is a pure function, and it is not constant ──────────────────
    console.log(`\nD · time  (t = ${NIGHT.t}s reproducible, and ≠ t = ${DUSK.t}s)`)
    for (const shot of shots) {
      const n1 = join(dir, `${shot.name}.N1.png`)
      const n2 = join(dir, `${shot.name}.N2.png`)
      await coldCapture(browser, shot, opts, frames, n1, NIGHT.t)
      await coldCapture(browser, shot, opts, frames, n2, NIGHT.t)
      const same = await imagediff(n1, n2, { tolerance: 0 })
      const moved = await imagediff(join(dir, `${shot.name}.A.png`), n1, { tolerance: 0 })
      const ok = same.identical && !same.sizeMismatch && !moved.identical
      const why = !same.identical
        ? `NOT reproducible at t=${NIGHT.t} (${same.changed.toLocaleString()} px differ)`
        : moved.identical
          ? `IDENTICAL to dusk — t does nothing here`
          : `reproducible · ${moved.changedPct.toFixed(1)}% of pixels moved vs dusk`
      console.log(`  ${ok ? '✓' : '✗'} ${shot.name.padEnd(18)} ${why}`)
      if (!ok) failures.push(`D/${shot.name}`)
    }
  } finally {
    await browser.close()
    if (!args.keep) await rm(dir, { recursive: true, force: true })
    else console.log(`\n(captures kept in ${dir})`)
  }

  const total = shots.length * 4
  if (failures.length) {
    console.log(`\n✗ ${failures.length}/${total} checks FAILED: ${failures.join(', ')}`)
    console.log('  This is an ENGINE bug, not a harness bug — something in the world is reading')
    console.log('  a clock, a random, or state it did not initialise. See LAWS.md §2.')
    process.exit(1)
  }
  console.log(
    `\n✓ ${total}/${total} checks passed — every shot is bit-identical across process, path and\n` +
      `  step count at a pinned t, reproducible at BOTH endpoints of the long dusk, and\n` +
      `  visibly different between them.`,
  )
}

await main().catch(reportAndExit)
