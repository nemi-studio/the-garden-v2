// entrycensus.mjs — DOES THE ENTRY COMPOSITION SURVIVE A FRESH COUNTRY?
//
// `entry.mjs` photographs ONE arrival and measures its framing. This asks the population
// question that `seeds.mjs` asks about the floor, one lane later and about the picture:
//
//     Over many fresh visits, how often is the frame a visitor arrives on the frame the
//     entry pose promises?
//
// Calvin's report is the reason it exists: *a fresh bare visit woke inside a dense grove —
// trees filling the whole frame, no hill, grand tree not visible.* The pose is a constant and
// the two landmarks it is built on are seed-independent (see `ENTRY_XZ`), so what the pose
// promises is an ANGLE. What no constant can hold still is the country between the eye and
// the landmark, and that is what a seed owns.
//
// ── WHAT IT MEASURES, AND WHY NOT IN PIXELS ──────────────────────────────────
// The obvious instrument is to render the frame twice — once with the landmark and once with
// `?grand=0` — and call the difference its visible footprint. It is the wrong one, and for a
// reason worth writing down: `?grand=0` also removes the grand tree's CLEARING, so the second
// frame grows ordinary trees the first one does not have and the diff is two changes wide.
//
// So visibility is measured off the world's own query surfaces instead — `__garden.trees()`
// for the crowns and `__garden.heightFor` for the ground, the same two the vault shot and the
// shot manifest are derived from. A ray is cast from the eye at each of a lattice of points
// across the landmark's crown, and a ray is blocked if it passes through an ordinary crown's
// envelope or under the terrain before it arrives. That is geometry ON MEASURED GEOMETRY, not
// a re-derivation of what the engine would have drawn.
//
// Usage:
//   node tools/entrycensus.mjs --n 48 --lane entry --label before
//   node tools/entrycensus.mjs --n 48 --shots 6      also writes the six worst frames

import { resolve } from 'node:path'
import { mkdir, readFile, writeFile, access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { guardWrite, strictArgs, reportAndExit, LANES } from './evidence.mjs'
import {
  launch,
  openWorldPage,
  bootWorld,
  applyTime,
  warmup,
  capturePng,
  ensureServer,
  DEFAULTS,
} from './boot.mjs'
import { project } from './entry.mjs'
import { BASE_URL } from './boot.mjs'

/**
 * A REAL VISIT, at the visitor's own URL.
 *
 * `bootWorld` always passes `?harness=1`, and in this engine that IS a world name: *"failing
 * both, the harness asks for the shipped one and everybody else gets the field"* (`main.ts`).
 * So every harness boot is the authored fixture on `WORLD_SEED` — which is exactly right for a
 * gate measuring a fixed world, and exactly wrong for measuring what a stranger arrives on.
 * The first live run of this census reported 0/30 breaks and **one distinct seed in thirty**,
 * which is the shape a measurement takes when it is not measuring what it says.
 *
 * So a live visit is navigated to bare, with no harness and no seed, and the build under test
 * draws its own. The engine is not paused here and its clock runs — which costs nothing,
 * because everything this census reads is geometry.
 */
async function visitLive(page) {
  await page.goto(`${BASE_URL}/?dpr=2`, { waitUntil: 'domcontentloaded', timeout: 45_000 })
  await page.waitForFunction(() => typeof window.__garden !== 'undefined', null, { timeout: 40_000 })
  await page.evaluate(() => window.__garden.ready)
  const info = await page.evaluate(() => window.__garden.info())
  if (!info.stats || info.stats.terrainTris < 1000) throw new Error('the world did not build')
  return info
}

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const { ENTRY_SCHEMA } = await import(join(ROOT, 'src', 'world', 'schema.ts'))
const { drawSeed } = await import(join(ROOT, 'src', 'world', 'spawn.ts'))

/**
 * THE PREDICATE'S THRESHOLDS, and they are the composition's own numbers rather than taste.
 *
 * `VISIBLE` — the fraction of the landmark's crown that has to reach the eye. The reference
 * frame puts the grand tree at 12.9% of frame height and the destination 5.80° off its
 * shoulder; a tree that is mostly behind another tree cannot carry either. Two thirds is the
 * point at which the silhouette still reads as one tree rather than as a gap in a hedge, and
 * it is deliberately not 1.0 — a branch across a corner of the crown is a picture, not a fault.
 *
 * `FOREGROUND` — how much of the frame's WIDTH a single ordinary crown may occupy. *Trees
 * filling the whole frame* is the complaint, and one crown wider than a third of the frame is
 * the thing that does it. Measured as an angular width against the 46° field of view.
 */
export const ENTRY_VISIBLE = 0.66
export const ENTRY_FOREGROUND = 0.33

const FOV = 46

/** Points sampled across the landmark's crown disc, per axis. 7×7 inside an ellipse is 37
 *  rays — enough that a third of a crown cannot hide between two of them. */
const RAYS = 7

/**
 * IS THE RAY FROM `eye` TO `p` BLOCKED?
 *
 * Two blockers, and both are things a seed moves. An ordinary crown is treated as the
 * ellipsoid the engine reports for it — centre `(cx, cy, cz)`, semi-width `crownR`, semi-height
 * `crownH` — squashed into a sphere test by scaling the ray's y. The terrain is sampled along
 * the ray; the ground blocks when it rises above the ray's own height at that distance.
 *
 * Only blockers NEARER than the target count, which is why the parametric distance is kept.
 */
function blocked(eye, p, trees, ground, near) {
  const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]
  const len = Math.hypot(d[0], d[1], d[2])
  const dir = [d[0] / len, d[1] / len, d[2] / len]

  for (const t of trees) {
    if (t.crownR <= 0) continue
    // Squash y by the crown's aspect so an ellipsoid test becomes a sphere test.
    const ky = t.crownR / Math.max(1e-4, t.crownH)
    const o = [eye[0] - t.cx, (eye[1] - t.cy) * ky, eye[2] - t.cz]
    const dy = dir[1] * ky
    const a = dir[0] * dir[0] + dy * dy + dir[2] * dir[2]
    const b = 2 * (o[0] * dir[0] + o[1] * dy + o[2] * dir[2])
    const c = o[0] * o[0] + o[1] * o[1] + o[2] * o[2] - t.crownR * t.crownR
    const disc = b * b - 4 * a * c
    if (disc <= 0) continue
    const root = Math.sqrt(disc)
    const t0 = (-b - root) / (2 * a)
    const t1 = (-b + root) / (2 * a)
    // `near` keeps a crown the eye is standing inside from blocking everything: a hit that
    // starts behind the eye and ends in front of it is the witness inside a crown, which is a
    // different fault and is reported separately.
    if (t1 > near && t0 < len) return 'crown'
  }

  for (const [s, h] of ground) {
    const y = eye[1] + dir[1] * s
    if (y < h(eye[0] + dir[0] * s, eye[2] + dir[2] * s)) return 'ground'
  }
  return null
}

/** Angular width of a crown from the eye, as a fraction of the frame's width. */
function angularWidth(eye, t, aspect) {
  const d = Math.hypot(t.cx - eye[0], t.cy - eye[1], t.cz - eye[2])
  if (d <= t.crownR) return Infinity
  const half = Math.atan2(t.crownR, d)
  const frameHalf = Math.atan(Math.tan((FOV * Math.PI) / 360) * aspect)
  return half / frameHalf
}

/** The census of one booted seed. Everything comes off the page's own query surfaces. */
const READ = `(() => {
  const g = window.__garden
  const info = g.info()
  const gr = g.grand()
  return { pose: info.pose, size: info.size, trees: g.trees(), grand: gr, resolved: g.resolved() }
})()`

export async function censusOne(page) {
  const r = await page.evaluate(READ)
  const aspect = r.size[0] / r.size[1]
  const eye = r.pose.position
  const g = r.grand
  // The landmark's crown, as the engine measured it off the dabs it placed.
  const centre = [g.base.x, g.base.y + g.height * 0.72, g.base.z]
  const halfW = g.crownW / 2
  const halfH = g.crownH / 2

  // A basis across the frame at the landmark, so the lattice spans what the eye sees rather
  // than what the world axes happen to be.
  const to = [centre[0] - eye[0], centre[1] - eye[1], centre[2] - eye[2]]
  const toLen = Math.hypot(to[0], to[1], to[2])
  const fwd = to.map((v) => v / toLen)
  const rl = Math.hypot(-fwd[2], fwd[0])
  const right = [-fwd[2] / rl, 0, fwd[0] / rl]

  // THE SAMPLE LATTICE, resolved in ONE round trip. Sampling the terrain is the expensive
  // part of this measurement, and a round trip per sample would be thousands of `evaluate`
  // calls per seed. The ladder is fixed rather than a fine march: the ground either clears
  // the sightline to a 26 m landmark 275 m away or it does not, and it does not change its
  // mind inside a 5 m window.
  const rays = []
  for (let iy = 0; iy < RAYS; iy++) {
    for (let ix = 0; ix < RAYS; ix++) {
      const u = (ix / (RAYS - 1)) * 2 - 1
      const v = (iy / (RAYS - 1)) * 2 - 1
      if (u * u + v * v > 1) continue // inside the crown's ellipse only
      rays.push([
        centre[0] + right[0] * u * halfW,
        centre[1] + v * halfH,
        centre[2] + right[2] * u * halfW,
      ])
    }
  }
  const STEPS = [0.06, 0.12, 0.2, 0.3, 0.42, 0.56, 0.7, 0.85]
  const probe = []
  for (const p of rays) {
    for (const s of STEPS) {
      probe.push([eye[0] + (p[0] - eye[0]) * s, eye[2] + (p[2] - eye[2]) * s])
    }
  }
  const groundH = await page.evaluate(
    (pts) => pts.map(([x, z]) => window.__garden.heightFor(x, z)),
    probe,
  )

  let visible = 0
  let byCrown = 0
  let byGround = 0
  for (let i = 0; i < rays.length; i++) {
    const p = rays[i]
    const ladder = STEPS.map((s, k) => {
      const h = groundH[i * STEPS.length + k]
      const y = eye[1] + (p[1] - eye[1]) * s
      return y < h
    })
    if (ladder.some(Boolean)) {
      byGround++
      continue
    }
    const hit = blocked(eye, p, r.trees, [], 0.5)
    if (hit === 'crown') byCrown++
    else visible++
  }

  const total = rays.length
  const widths = r.trees.map((t) => angularWidth(eye, t, aspect))
  // Only crowns actually IN the frame can fill it.
  const inFrame = r.trees.filter((t) => {
    const q = project(r.pose, aspect, [t.cx, t.cy, t.cz])
    return !q.behind && q.u > -0.2 && q.u < 1.2 && q.v > -0.2 && q.v < 1.2
  })
  const frontWidth = inFrame.length
    ? Math.max(...inFrame.map((t) => angularWidth(eye, t, aspect)))
    : 0
  const nearest = r.trees.length
    ? Math.min(...r.trees.map((t) => Math.hypot(t.x - eye[0], t.z - eye[2])))
    : Infinity

  return {
    seed: r.resolved.seed,
    eyeY: eye[1],
    trees: r.trees.length,
    inFrame: inFrame.length,
    visible: visible / total,
    blockedByCrown: byCrown / total,
    blockedByGround: byGround / total,
    frontWidth,
    nearest,
    widths: widths.length ? Math.max(...widths) : 0,
    ok: visible / total >= ENTRY_VISIBLE && frontWidth <= ENTRY_FOREGROUND,
  }
}

const pct = (v) => `${(v * 100).toFixed(0)}%`

async function run() {
  const args = strictArgs(process.argv.slice(2), {
    tool: 'entrycensus',
    flags: ['n', 'lane', 'label', 'shots', 'look', 'seeds'],
    booleans: ['live', 'gate'],
    allowPositional: false,
  })
  const seedFile = args.seeds, gate = Boolean(args.gate)
  const cohort = seedFile ? JSON.parse(await readFile(seedFile, 'utf8')).rows.map(r => r.seed) : null
  const n = args.n != null ? Number(args.n) : cohort?.length ?? 48
  const lane = args.lane ?? 'entry'
  const label = args.label ?? 'now'
  const shots = args.shots != null ? Number(args.shots) : 0
  const look = args.look ?? undefined
  const live = Boolean(args.live)
  args.done()
  if (!Number.isInteger(n) || n < 1 || (live && cohort)) throw new Error('Invalid census count or conflicting live/cohort inputs')
  const dir = resolve(LANES, lane)
  const output = resolve(dir, `census-${label}.json`)
  try { await access(output); throw new Error('Census output exists; use a new label.') } catch (e) { if (e.code !== 'ENOENT') throw e }

  // SEEDS A VISIT CAN ACTUALLY DRAW, exactly as `seeds.mjs` does it — through `drawSeed`, so
  // the population measured is the population that arrives. A raw seed sweep would measure
  // gardens the boot path already refuses.
  // LIVE MODE: let the DEPLOYED build draw its own seeds. Without this the census draws with
  // the local `drawSeed`, so the seeds have already passed the local predicate and the remote
  // build merely renders them — which measures that the predicate TRANSFERS, not that the
  // shipped build has one. `--live` boots with no `?seed=`, so the site's own boot path draws.
  const seeds = []
  let draws = 0
  const counted = () => {
    draws++
    // Deterministic, so a census is repeatable: the i-th visit of a run is always the same
    // country. `Math.random` here would make every run of this tool a different measurement.
    const k = seeds.length * 1000 + draws
    return `census-${k.toString(36)}`
  }
  if (cohort) {
    if (cohort.length < n) throw new Error('Cohort has fewer seeds than requested')
    seeds.push(...cohort.slice(0, n))
  } else if (!live) for (let i = 0; i < n; i++) seeds.push(drawSeed(ENTRY_SCHEMA, counted))
  else for (let i = 0; i < n; i++) seeds.push(null)

  console.log(
    live
      ? `census: ${n} fresh visits, each drawn BY THE BUILD UNDER TEST at ${process.env.GARDEN_BASE_URL ?? 'localhost'}`
      : `census: ${n} fresh visits · ${draws} seed draws · booting each, ~${(n * 1.6).toFixed(0)}s`,
  )

  await ensureServer()
  const browser = await launch()
  const rows = []
  try {
    const { page } = await openWorldPage(browser, { dpr: 2, viewport: { width: 1728, height: 994 } })
    await page.route('**/_vercel/insights/script.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
    for (const seed of seeds) {
      if (live) {
        await visitLive(page)
      } else {
        await bootWorld(page, { dpr: 2, seed, look })
        await applyTime(page, 0)
        await warmup(page, DEFAULTS.warmupFrames)
      }
      const info = await page.evaluate(() => window.__garden.info())
      if (info.stats.vision !== 'painted') throw new Error('Census did not boot the painted renderer')
      rows.push(await censusOne(page))
    }

    const broken = rows.filter((r) => !r.ok)
    const byVis = rows.filter((r) => r.visible < ENTRY_VISIBLE)
    const byFront = rows.filter((r) => r.frontWidth > ENTRY_FOREGROUND)
    const q = (f) => {
      const s = rows.map(f).sort((a, b) => a - b)
      return `${s[0].toFixed(2)} / ${s[Math.floor(s.length / 2)].toFixed(2)} / ${s[s.length - 1].toFixed(2)}`
    }

    console.log(`\n${label} · ${rows.length} fresh visits`)
    console.log(`  landmark visible (min/p50/max)   ${q((r) => r.visible)}`)
    console.log(`  widest crown in frame            ${q((r) => r.frontWidth)}   (limit ${ENTRY_FOREGROUND})`)
    console.log(`  trees in the tile window         ${q((r) => r.trees)}`)
    console.log(`  nearest tree to the eye (m)      ${q((r) => r.nearest)}`)
    console.log('')
    console.log(`  BREAKS THE SHOT:  ${broken.length}/${rows.length}  (${pct(broken.length / rows.length)})`)
    console.log(`    landmark under ${pct(ENTRY_VISIBLE)} visible:  ${byVis.length}  (${pct(byVis.length / rows.length)})`)
    console.log(`    a crown wider than ${pct(ENTRY_FOREGROUND)} of frame: ${byFront.length}  (${pct(byFront.length / rows.length)})`)
    const occl = rows.filter((r) => r.blockedByCrown > 0.05).length
    const terr = rows.filter((r) => r.blockedByGround > 0.05).length
    console.log(`    of which crowns block the landmark: ${occl} · the ground blocks it: ${terr}`)

    await mkdir(dir, { recursive: true })
    const out = resolve(dir, `census-${label}.json`)
    await writeFile(
      guardWrite(out, { tool: 'entrycensus' }),
      JSON.stringify({ label, n, draws, mode: cohort ? "fixed-cohort" : live ? "fresh-browser" : "repeatable-redraw", source: BASE_URL, distinctSeeds: new Set(rows.map(r => r.seed)).size, seedFile, ENTRY_VISIBLE, ENTRY_FOREGROUND, rows }, null, 2),
    )
    console.log(`\n-> ${out}`)

    if (shots > 0) {
      const worst = [...rows].sort((a, b) => a.visible - b.visible).slice(0, shots)
      const shotDir = resolve(dir, `worst-${label}`)
      await mkdir(shotDir, { recursive: true })
      for (const r of worst) {
        await bootWorld(page, { dpr: 2, seed: r.seed, look })
        await applyTime(page, 0)
        await warmup(page, DEFAULTS.warmupFrames)
        await capturePng(page, resolve(shotDir, `${r.seed}-vis${Math.round(r.visible * 100)}.png`))
      }
      console.log(`   ${worst.length} worst frames -> ${shotDir}`)
    }
    if (new Set(rows.map(r => r.seed)).size !== n) throw new Error('Census repeated a seed')
    if (gate && broken.length) throw new Error(`Entry acceptance failed: ${broken.length}/${n} breaks`)
  } finally {
    await browser.close()
  }
}

if (import.meta.url === `file://${process.argv[1]}`) run().catch(reportAndExit)
