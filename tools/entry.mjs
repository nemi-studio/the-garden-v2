// entry.mjs — capture THE FRAME A VISITOR ACTUALLY ARRIVES ON, and measure its framing.
//
// Usage:  node tools/entry.mjs --lane <name> [--seeds a,b,c] [--viewport 1728x994] [--dpr 2]
//
// ── WHY THIS IS NOT `capture.mjs --shot entry` ───────────────────────────────
// Every other capture tool in this directory APPLIES a pose from a manifest and then
// photographs it. That is exactly the wrong instrument for this question. The entry frame is
// the one frame in the project that nobody poses: `Rig`'s constructor chooses it from the
// world's spawn and the primary pole's bearing, and a tool that set a pose first would be
// photographing its own argument (LAWS §7 — an instrument that supplies the value it is
// measuring is measuring nothing).
//
// So this tool boots and shoots. `applyPose` is never called. What lands on disk is what the
// rig chose, which is what a visitor sees before they touch the mouse.
//
// ── IT MEASURES THE FRAMING, NOT ONLY THE PIXELS ─────────────────────────────
// The composition this lane is answering for is *the grand tree, with the destination behind
// it*. That is two angles — where each landmark falls in the frame — and a picture alone
// cannot be checked against a reference taken on ANOTHER SEED, because the country differs
// even when the camera does not. The two landmarks do not: `GRAND_TREE_XZ` is authored and
// `POLE_PLACEMENT` is a table, so both are seed-independent, and the angles between them and
// the camera are the part of the composition that a fresh seed cannot move.
//
// The projection is computed here from the pose the engine reports rather than read out of
// the page, so the numbers printed beside a frame are derived from the same pose that drew
// it.
//
// ── SEED SWEEP ───────────────────────────────────────────────────────────────
// `--seeds` takes a list, because "deterministic entry" is a claim about MANY visits and one
// capture cannot carry it. Every seed is booted in one browser session (CAPTURE DISCIPLINE
// §2) and the poses are compared: identical position and identical look direction across the
// list is the gate. Terrain still moves the eye's altitude — that is a fact about the country
// and is reported, not hidden.

import { resolve } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { destination, strictArgs, reportAndExit, LANES } from './evidence.mjs'
import { launch, openWorldPage, bootWorld, applyTime, warmup, capturePng, ensureServer, DEFAULTS } from './boot.mjs'

/** Where a world point lands in the frame, in fractions of the frame: `[0,1]` across and
 *  down, with `0.5, 0.5` dead centre. Pure trigonometry on the reported pose. */
export function project(pose, aspect, point) {
  const [px, py, pz] = pose.position
  const f = [pose.target[0] - px, pose.target[1] - py, pose.target[2] - pz]
  const fl = Math.hypot(f[0], f[1], f[2])
  const fwd = [f[0] / fl, f[1] / fl, f[2] / fl]
  // The rig never rolls, so the frame's basis is fixed by the forward vector and world up:
  // `right = fwd × up`, `up = right × fwd`.
  const right = [-fwd[2], 0, fwd[0]]
  const rl = Math.hypot(right[0], right[2])
  const r = [right[0] / rl, 0, right[2] / rl]
  const up = [
    r[1] * fwd[2] - r[2] * fwd[1],
    r[2] * fwd[0] - r[0] * fwd[2],
    r[0] * fwd[1] - r[1] * fwd[0],
  ]
  const d = [point[0] - px, point[1] - py, point[2] - pz]
  const z = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2]
  const x = d[0] * r[0] + d[1] * r[1] + d[2] * r[2]
  const y = d[0] * up[0] + d[1] * up[1] + d[2] * up[2]
  const tan = Math.tan(((pose.fov ?? 46) * Math.PI) / 360)
  return {
    u: 0.5 + x / z / (tan * aspect) / 2,
    v: 0.5 - y / z / tan / 2,
    distance: Math.hypot(d[0], d[1], d[2]),
    behind: z <= 0,
  }
}

const deg = (r) => (r * 180) / Math.PI

/** The two landmarks the entry composition is made of, in frame fractions. */
export function framing(pose, aspect, resolved, grand) {
  const base = [grand.base.x, grand.base.y, grand.base.z]
  // `crownTop` is the tree the recipe PRODUCED, measured off its dabs, rather than the height
  // it was asked for — so the framing is checked against the silhouette that was drawn.
  const tree = [base[0], base[1] + grand.crownTop, base[2]]
  const pole = resolved.poles[0].position
  return {
    treeTop: project(pose, aspect, tree),
    treeBase: project(pose, aspect, base),
    pole: project(pose, aspect, pole),
    /** Height of the tree in the frame, as a fraction of frame height. */
    treeHeight: project(pose, aspect, base).v - project(pose, aspect, tree).v,
    /** Degrees the destination sits left (negative) or right (positive) of the trunk. This is
     *  the ONE number the composition turns on and the one a fresh seed cannot move — both
     *  landmarks are at seed-independent x/z, so this is a fact about where the camera stands. */
    poleOffsetDeg: wrap(
      deg(Math.atan2(base[0] - pose.position[0], base[2] - pose.position[2])) -
        deg(Math.atan2(pole[0] - pose.position[0], pole[2] - pose.position[2])),
    ),
  }
}

/** Degrees, wrapped to (−180, 180]. */
const wrap = (d) => d - 360 * Math.round(d / 360)

/**
 * A CANDIDATE entry pose, expressed the way the rig expresses one: stand at `x, z` on the
 * ground, eyes at `EYE_HEIGHT`, looking along `yaw` with no pitch.
 *
 * This is the ITERATION door and it is deliberately not the verification door. Choosing a
 * framing means trying twenty of them, and re-editing `config.ts` twenty times would mean
 * twenty rebuilds to answer a question about trigonometry. What lands in `config.ts` is then
 * checked by running this tool with NO `--probe`, which photographs the rig's own choice —
 * so the number that was chosen here has to survive being read back out of the engine.
 */
async function probePose(page, [x, z, yawDeg]) {
  return page.evaluate(
    ({ x, z, yawDeg }) => {
      const eye = window.__garden.heightFor(x, z) + 1.62
      const yaw = (yawDeg * Math.PI) / 180
      // The rig's own basis: yaw 0 looks down −z, and it never pitches or rolls at entry.
      return window.__garden.setPose({
        position: [x, eye, z],
        target: [x - Math.sin(yaw) * 10, eye, z - Math.cos(yaw) * 10],
      })
    },
    { x, z, yawDeg },
  )
}

export async function captureEntry({ seeds, out, lane, dpr, viewport, t = 0, frames, probe = null, forceDest = false }) {
  const [w, h] = viewport
  const aspect = w / h
  const warmupFrames = frames ?? DEFAULTS.warmupFrames
  const rows = []

  await ensureServer()
  const browser = await launch()
  try {
    // ONE SESSION FOR THE WHOLE SWEEP (CAPTURE DISCIPLINE §2): open once, shoot every seed,
    // close once.
    for (const seed of seeds) {
      const outPath = destination({
        requested: seeds.length === 1 ? out : undefined,
        fallback: resolve(LANES, lane ?? 'scratch', `entry-${seed}.png`),
        tool: 'entry.mjs',
        forceDest,
      })
      const { page, ctx } = await openWorldPage(browser, { dpr, viewport: { width: w, height: h } })
      try {
        const info = await bootWorld(page, { dpr, seed })
        const resolved = await page.evaluate(() => window.__garden.resolved())
        const grand = await page.evaluate(() => window.__garden.grand())
        await applyTime(page, t)
        // NO applyPose unless a candidate was asked for. That absence is the whole point of
        // the tool: with no `--probe`, what is photographed is what the rig chose.
        if (probe) await probePose(page, probe)
        await warmup(page, warmupFrames)
        await mkdir(resolve(outPath, '..'), { recursive: true })
        const bytes = await capturePng(page, outPath)
        const after = await page.evaluate(() => window.__garden.info())
        rows.push({
          seed,
          out: outPath,
          bytes,
          spawn: resolved.spawn,
          pose: after.pose,
          grandTree: grand,
          frame: framing(after.pose, aspect, resolved, grand),
          marks: info.stats.groundMarks,
        })
      } finally {
        await ctx.close()
      }
    }
  } finally {
    await browser.close()
  }
  return { rows, aspect }
}

const n = (x, p = 2) => (typeof x === 'number' ? x.toFixed(p) : String(x))

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = strictArgs(process.argv.slice(2), {
    tool: 'entry',
    flags: ['seeds', 'out', 'lane', 'dpr', 'viewport', 't', 'frames', 'probe'],
    booleans: ['force-dest'],
  })
  try {
    const viewport = (args.viewport ?? '1728x994').split('x').map(Number)
    const seeds = (args.seeds ?? 'the-garden-v2').split(',').filter(Boolean)
    const r = await captureEntry({
      seeds,
      out: args.out,
      lane: args.lane,
      dpr: args.dpr != null ? Number(args.dpr) : DEFAULTS.dpr,
      viewport,
      t: args.t != null ? Number(args.t) : 0,
      frames: args.frames != null ? Number(args.frames) : undefined,
      probe: args.probe ? args.probe.split(',').map(Number) : null,
      forceDest: args['force-dest'],
    })
    args.done()
    for (const row of r.rows) {
      const f = row.frame
      console.log(
        `✓ ${row.seed}  ->  ${row.out}\n` +
          `  spawn ${row.spawn.map((v) => n(v, 1)).join(', ')} · eye y ${n(row.pose.position[1], 2)} · ` +
          `yaw ${n(deg(Math.atan2(-(row.pose.target[0] - row.pose.position[0]), -(row.pose.target[2] - row.pose.position[2]))), 2)}°\n` +
          `  grand tree  u ${n(f.treeBase.u, 3)}  base v ${n(f.treeBase.v, 3)}  top v ${n(f.treeTop.v, 3)}  ` +
          `height ${n(f.treeHeight * 100, 1)}% of frame  at ${n(f.treeBase.distance, 0)} u\n` +
          `  destination u ${n(f.pole.u, 3)}  v ${n(f.pole.v, 3)}  ${n(f.poleOffsetDeg, 2)}° from the trunk  ` +
          `at ${n(f.pole.distance, 0)} u`,
      )
    }
    if (r.rows.length > 1) {
      // WHAT IS BEING ASSERTED, AND WHAT IS DELIBERATELY NOT.
      //
      // The pose is where you stand and which way you look. The eye's ALTITUDE is neither —
      // it is `heightFor` at that place plus 1.62, and `heightFor` is the seed's. So the gate
      // compares x, z and the look direction, and reports the altitude spread beside it as
      // the terrain's contribution. Folding the altitude into the gate would make it fail for
      // a reason that has nothing to do with the camera, and no pose could ever pass it.
      const key = (row) =>
        [row.pose.position[0], row.pose.position[2]]
          .concat([0, 1, 2].map((i) => row.pose.target[i] - row.pose.position[i]))
          .map((v) => v.toFixed(6))
          .join(',')
      const first = key(r.rows[0])
      const same = r.rows.every((row) => key(row) === first)
      const eyes = r.rows.map((row) => row.pose.position[1])
      const bases = r.rows.map((row) => row.frame.treeBase.v)
      console.log(
        (same
          ? `\n✓ DETERMINISTIC — ${r.rows.length} seeds, one pose: same place, same direction.`
          : `\n✗ NOT DETERMINISTIC — the pose differs across ${r.rows.length} seeds.`) +
          `\n  the seed still owns the ground: eye altitude ${Math.min(...eyes).toFixed(2)}–${Math.max(...eyes).toFixed(2)}` +
          ` · the tree's foot lands at v ${Math.min(...bases).toFixed(3)}–${Math.max(...bases).toFixed(3)}`,
      )
      if (!same) process.exitCode = 1
    }
  } catch (e) {
    reportAndExit(e)
  }
}
