// registerstrip.mjs — EVERY REGISTER, SIDE BY SIDE, AND WHAT EACH ONE COSTS THE CHARTER.
//
// Usage:
//   node tools/registerstrip.mjs --lane range              both strips and both tables
//   node tools/registerstrip.mjs --lane range --only foliage
//   node tools/registerstrip.mjs --lane range --shots pole-wide
//
// ── TWO JOBS, AND THEY ARE NOT THE SAME JOB ──────────────────────────────────
//
// 1. THE EYE-GATE. A contact strip of the whole `palette.register` table in one image, and
//    the same for `palette.bloomColour`. A colour is approved by looking at it. Nothing in
//    this file decides whether a register is the colour somebody meant — it puts the stops
//    where a person can see them together, which is the only way that question has ever
//    been answered here.
//
// 2. THE CHARTER TABLE, and this one IS a gate. LOOK §6 places the mass in the mid-tones and
//    says the darkness must be EARNED by a pole; BASELINE-V2 states the dusk targets as
//    **mid-tone mass ≥ 30% in wides** and **p50 ≥ 55**, with `grove-walk` historically the
//    tightest shot in the set at about 32%. A register is a change of HUE, and hue is not
//    supposed to be a change of exposure — but only green and gold put their energy in G,
//    which carries 0.7152 of luminance, so a register off the greens is darker at the same
//    clamp and there is no authoring that fixes it (LAWS §9 forbids giving a register its
//    own lightness band).
//
//    So the question a new stop has to answer is not "is it pretty". It is:
//
//        DOES A GARDEN IN THIS REGISTER STILL PLACE ITS MASS WHERE THE CHARTER PUTS IT?
//
//    This prints that, per stop, against the published numbers. A stop that fails is not
//    thereby refused — `golden` is allowed to be dark ochre rather than poster gold — but it
//    is refused the right to fail SILENTLY, which is the whole of §13's discipline applied
//    to a colour instead of to a frame.
//
// ── WHY THE BLOOM STRIP FORCES `abundant` ────────────────────────────────────
//
// `bloomColour` at the shipped `occasional` moves about 16% of the anchor table and roughly
// 6% of a crown's dabs. A strip of it at the authored frequency is six frames of the same
// green, and it would read as "this field does nothing" — which is exactly the false
// negative this lane exists to stop making. The bloom strip therefore sets `blooms:
// abundant` in every cell, so what is being compared is the COLOUR and not the amount, and
// it says so in its own caption.

import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  applyPose,
  applyTime,
  bootWorld,
  capturePng,
  ensureServer,
  launch,
  loadShots,
  openWorldPage,
  timesOf,
  warmup,
  DEFAULTS,
} from './boot.mjs'
import { imagediff } from './imagediff.mjs'
import { levels } from './levels.mjs'
import { sheet } from './sheet.mjs'
import { LANES, reportAndExit, strictArgs } from './evidence.mjs'
import { AUTHORED_SCHEMA, BLOOM_COLOUR, FOLIAGE_REGISTER } from '../src/world/schema.ts'

const args = strictArgs(process.argv.slice(2), {
  tool: 'registerstrip.mjs',
  flags: ['lane', 'only', 'shots', 'dpr'],
  booleans: [],
  allowPositional: false,
})

const DIR = resolve(LANES, args.lane ?? 'scratch', 'registerstrip')
const DPR = Number(args.dpr ?? DEFAULTS.dpr)

/**
 * BASELINE-V2's published dusk targets, transcribed rather than imported — they live in a
 * document, not in a constant, and a tool that quietly relaxed one would be the failure
 * `LAWS §13` is about. If these ever move, they move in the document first.
 */
const CHARTER = { midtonePct: 30, p50: 55 }

/**
 * Two poses, and each is doing a different one of the two jobs above.
 *
 * `pole-wide` is the signature wide — the frame LOOK §3's spread target is measured against,
 * and the one whose tonal structure the grade was tuned on. `grove-walk` is the tightest
 * mid-tone reading in the whole shot set (31.8% at the last full record), so it is where a
 * darker register runs out of room first. A stop that clears `grove-walk` clears the set.
 */
const POSES = ['pole-wide', 'grove-walk']

function schemaFor(kind, stop) {
  const palette =
    kind === 'foliage'
      ? { ...AUTHORED_SCHEMA.palette, register: stop }
      : // The amount is held at one end so the COLOUR is what differs — see the header.
        { ...AUTHORED_SCHEMA.palette, bloomColour: stop, blooms: 'abundant' }
  return { ...AUTHORED_SCHEMA, palette }
}

async function main() {
  await ensureServer()
  await mkdir(DIR, { recursive: true })

  const [{ t: DUSK }] = timesOf(await loadShots())
  const manifest = await loadShots()
  const wantPoses = args.shots ? String(args.shots).split(',') : POSES
  const poses = manifest.shots.filter((s) => wantPoses.includes(s.name))
  if (poses.length !== wantPoses.length) {
    throw new Error(`registerstrip.mjs: unknown pose in --shots. Have: ${manifest.shots.map((s) => s.name).join(', ')}`)
  }

  const kinds =
    args.only === 'foliage'
      ? [['foliage', FOLIAGE_REGISTER]]
      : args.only === 'bloom'
        ? [['bloom', BLOOM_COLOUR]]
        : [
            ['foliage', FOLIAGE_REGISTER],
            ['bloom', BLOOM_COLOUR],
          ]

  const frames = kinds.reduce((n, [, stops]) => n + stops.length * poses.length, 0)
  console.log(`\nregisterstrip · ${frames} frames, ${poses.length} pose(s) — about ${Math.ceil(frames * 0.6)} s.`)
  console.log('  A full colour sweep: a lane-end act, and the GPU should be uncontended.\n')

  const browser = await launch()
  try {
    const { page } = await openWorldPage(browser, { dpr: DPR })

    for (const [kind, stops] of kinds) {
      const rows = []
      const sheets = {}
      for (const pose of poses) sheets[pose.name] = []

      for (const stop of stops) {
        await bootWorld(page, { fixture: 'authored', dpr: DPR, schema: schemaFor(kind, stop) })
        await warmup(page)
        const row = { stop, poses: {} }
        for (const pose of poses) {
          const path = resolve(DIR, `${kind}__${pose.name}__${stop}.png`)
          await applyTime(page, DUSK)
          await applyPose(page, pose.camera)
          // `capture()` reads the frame the last `step()` drew — pose without stepping and
          // every cell of this strip is the previous cell.
          await warmup(page)
          await capturePng(page, path, { tool: 'registerstrip.mjs' })
          sheets[pose.name].push(path)
          row.poses[pose.name] = { path, stats: await levels(path) }
        }
        rows.push(row)
      }

      // ── the difference from the shipped stop, in pixels ──
      // The FIRST stop of each table is the authored one (`deep-green`, `mixed`), so every
      // other cell is measured against the garden that ships rather than against its
      // neighbour — which is the comparison a person asking "what does this change" means.
      const base = rows[0]
      for (const row of rows) {
        row.moved = {}
        for (const pose of poses) {
          row.moved[pose.name] = await imagediff(base.poses[pose.name].path, row.poses[pose.name].path)
        }
      }

      for (const pose of poses) {
        const out = resolve(DIR, `${kind}-strip__${pose.name}.png`)
        await sheet(sheets[pose.name], { out, cols: Math.min(4, stops.length), cell: 560 })
        console.log(`  strip → ${out}`)
      }

      // ── the table ──
      console.log(`\n  ── ${kind === 'foliage' ? 'palette.register' : 'palette.bloomColour (at blooms: abundant)'} ──`)
      console.log(
        `     ${'stop'.padEnd(12)} ${poses.map((p) => `${p.name}: moved  by   mid%   p50`).join('  ')}`,
      )
      let short = 0
      for (const row of rows) {
        const cells = poses.map((p) => {
          const s = row.poses[p.name].stats
          const d = row.moved[p.name]
          const pct = `${d.changedPct.toFixed(1)}%`
          // ── COVERAGE AND MAGNITUDE ARE DIFFERENT QUESTIONS ─────────────────
          //
          // `changed` counts every pixel that moved by one unit or more, so it reports how
          // much of the frame the register touches — and every register touches roughly the
          // same foliage. The first run of this table put `blue-green` at 16.1% against
          // `golden`'s 21.7% and made two stops a visitor calls "nothing" and "works" look
          // like neighbours.
          //
          // `by` is the mean delta over the pixels that moved: how FAR the paint went. That
          // is the pixel-space reading of the degrees-of-hue number in
          // `tools/vocabulary.mjs`, and it is the column to read when asking whether a stop
          // is a colour somebody would notice being given.
          const by = d.meanDeltaOfChanged.toFixed(1)
          const fails = s.midtoneMassPct < CHARTER.midtonePct || s.luma.p50 < CHARTER.p50
          if (fails) short++
          return `${pct.padStart(6)} ${by.padStart(5)}  ${s.midtoneMassPct.toFixed(1).padStart(5)}${fails ? '✗' : ' '} ${String(s.luma.p50).padStart(4)}`
        })
        console.log(`     ${row.stop.padEnd(12)} ${cells.join('  ')}`)
      }
      console.log(
        `\n     targets: mid-tone ≥ ${CHARTER.midtonePct}% and p50 ≥ ${CHARTER.p50} at dusk (BASELINE-V2). ` +
          (short ? `${short} cell(s) short — marked ✗.` : 'every stop clears them.'),
      )
      console.log(
        `     "moved" is against ${rows[0].stop}, the stop the authored world ships — not against the neighbour.\n`,
      )
    }
  } finally {
    await browser.close()
  }
  console.log(`  frames → ${DIR}\n`)
  args.done()
}

try {
  await main()
} catch (e) {
  reportAndExit(e)
}
