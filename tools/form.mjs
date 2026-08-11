// form.mjs — THE FORM LANE'S INSTRUMENT.
//
// The lane's question is "which tree is the most beautiful", and the only way to ask it is
// to put three trees in the same picture: v1's, v2's old one, v2's new one, at the same two
// ranges. That needs one thing this harness did not have — a pose DERIVED from a tree rather
// than typed at one.
//
// ── WHY THE POSE IS SOLVED AND NOT WRITTEN ────────────────────────────────────
// LAWS §7: a hand-typed coordinate stops testing what it claims the moment the seed or the
// species moves. This lane MOVES THE SPECIES — crowns change radius, trees gain branches —
// so a pose typed against today's grove would frame empty air by the end of the lane, and
// the sheet would look fine. So `--poses` asks the live world where a crown actually is
// (`bestCanopySpot` → `canopyOver`, the same two queries the vault shot is derived from) and
// then SOLVES the camera distance for a target apparent crown width in pixels.
//
// That target is the matched framing, and it comes from v1: v1's walking read puts a 4.0 u
// crown 7.12 u from the eye at fov 46, which is 998 px of a 1600 px frame. Match the PIXELS
// and the two pictures are comparable even though the two worlds are not to the same scale —
// which is the whole difficulty of benchmarking one engine against another.
//
// ── WHAT IS NOT MATCHED, DELIBERATELY ─────────────────────────────────────────
// The STANCE. v1 is a diorama on an orbit camera and v2 is a witness at 1.62 m, and asking
// v2 to stand where v1's camera stood would compare v2 against a view its charter explicitly
// does not carry (LOOK.md — "the fixed overhead camera as the primary view" is on the NOT
// carried over list). Each engine is framed from its own stance, at the same apparent size.
// The sheet says so under every cell.
//
// Usage:
//   node tools/form.mjs --poses                 derive + write shots/lanes/form/poses.json
//   node tools/form.mjs --shots --look crown=phase26 --label old
//   node tools/form.mjs --measure               live crown geometry, per tree
//   node tools/form.mjs --sheet                 the three-way review sheet

import { resolve, dirname } from 'node:path'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { guardWrite } from './evidence.mjs'
import {
  launch,
  openWorldPage,
  bootWorld,
  applyPose,
  applyTime,
  warmup,
  capturePng,
  ensureServer,
  DEFAULTS,
} from './boot.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))

/**
 * WHICH LANE'S DIRECTORY THIS RUN WRITES INTO — `--lane <name>`, defaulting to the lane that
 * built this tool.
 *
 * Added in form II, one command too late. Without it every `form.mjs` invocation wrote into
 * `shots/lanes/form/`, so form II's first pose derivation overwrote the FORM lane's
 * `poses.json` — LAWS §13 rule 2 broken by a tool that had no way to obey it. The file was
 * derived rather than captured and `crown=form` still boots the world it was derived from, so
 * it was restorable; that is luck, not a defence, and the flag is the defence.
 */
function laneArg() {
  const i = process.argv.indexOf('--lane')
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')
    ? process.argv[i + 1]
    : 'form'
}
export const LANE_DIR = resolve(__dirname, '..', 'shots', 'lanes', laneArg())
const POSES_PATH = resolve(LANE_DIR, 'poses.json')

/** Frame height in device pixels at the harness's DPR — the unit the match is made in. */
const FRAME_H = 1600
const FOV = 46
/** px per world unit at 1 u, i.e. `FRAME_H / (2 tan(fov/2))`. Divide by distance for px/u. */
const FOCAL_PX = FRAME_H / (2 * Math.tan((FOV * Math.PI) / 360))

/**
 * THE TWO MATCHED FRAMINGS, as apparent crown widths in device pixels.
 *
 * Both are measurements OF V1 (see `tools/v1form.mjs`), not preferences: `walking` is v1's
 * 4.0 u crown at 7.12 u, and `wide` is the same crown at the range where a stand of them
 * reads as a treeline rather than as a tree.
 */
export const FRAMINGS = [
  { name: 'walking', crownPx: 998, about: "v1's walking read: a 4.0 u crown at 7.12 u, fov 46." },
  { name: 'wide', crownPx: 290, about: 'The same crown at treeline range — silhouette, not stipple.' },
]

/** The species shot: a bush and a flower patch at kneeling height, close enough that a petal
 *  is a petal. Not a matched framing — v1's flower and v2's are not the same object and this
 *  is the ledger item's own evidence, not the tree review's. */
export const UNDERSTORY_EYE = 0.5
/** Stand OUTSIDE the patch, not in it. `BLOOM_RADIUS` reaches 1.35 m, so a fixed 1.15 m
 *  put the lens inside the flowers and the first frame was one petal filling a third of it. */
export const UNDERSTORY_CLEAR = 1.35

/** Distance at which a crown of world width `w` subtends `px` device pixels. */
export const distanceFor = (w, px) => (FOCAL_PX * w) / px

/**
 * Ask the LIVE world for the crown this lane frames.
 *
 * Anchored on the grove-walk pose because that is the shot the verdict was formed on, and
 * `bestCanopySpot` is asked over a wide disc so the answer is the grove's densest canopy
 * rather than whatever happens to stand at the anchor.
 */
const FIND_CROWN = `(() => {
  const g = window.__garden
  const trees = g.trees ? g.trees() : []
  if (!trees.length) return { crown: null }
  // THE SUBJECT IS CHOSEN BY CLEARANCE, NOT BY DENSITY.
  //
  // The first version of this asked \`bestCanopySpot\` for the grove's densest canopy, which is
  // exactly the wrong question for a portrait: the densest point is the middle of a thicket,
  // so the camera backed off seventeen metres and ended up standing under a different tree.
  // A tree the review can be judged on is a TALL tree with ROOM around it — so the score is
  // height times the distance to its nearest neighbour, and both come from the tree table.
  let best = null
  for (const t of trees) {
    let near = Infinity
    for (const o of trees) {
      if (o === t) continue
      const d = Math.hypot(o.x - t.x, o.z - t.z)
      if (d < near) near = d
    }
    const score = t.height * Math.min(near, 22)
    if (!best || score > best.score) best = { t, near, score }
  }
  const t = best.t
  const gy = g.heightFor(t.x, t.z)
  // THE BEARING IS SOLVED TOO: sixteen candidates, and the one with the least other-tree
  // silhouette inside the shot wins. A portrait shot through a neighbour's crown is a
  // portrait of the neighbour.
  let bestAz = 0
  let bestCost = Infinity
  for (let i = 0; i < 16; i++) {
    const az = (i / 16) * Math.PI * 2
    let cost = 0
    for (const o of trees) {
      if (o === t) continue
      const dx = o.x - t.x
      const dz = o.z - t.z
      const d = Math.hypot(dx, dz)
      if (d < 0.01 || d > 60) continue
      // How closely this neighbour lies along the viewing bearing, weighted by how near it is.
      const along = (dx * Math.cos(az) + dz * Math.sin(az)) / d
      if (along <= 0) continue
      cost += Math.pow(along, 8) * (60 / d)
    }
    if (cost < bestCost) { bestCost = cost; bestAz = az }
  }
  return {
    crown: { x: t.x, y: gy + t.height * 0.82, z: t.z, r: t.crownR },
    tree: t,
    clearance: best.near,
    bearing: bestAz,
    ground: gy,
    spot: { x: t.x, z: t.z },
  }
})()`

/**
 * Solve both poses against one crown.
 *
 * The eye stands at EYE_HEIGHT over the terrain — v2's stance, not v1's — and looks at the
 * crown's centre, backed off along the bearing that puts the primary pole OUT of frame. A
 * tree read against the world's one bright destination is a tree read against a flare, and
 * this sheet is about a silhouette.
 */
function solvePoses(found, eyeHeightAt) {
  const { crown } = found
  const w = crown.r * 2
  // Bearing: from the crown toward the witness's spawn side, so the frame looks back across
  // the corridor rather than into the pole.
  const bearing = found.bearing
  return FRAMINGS.map((f) => {
    const d = distanceFor(w, f.crownPx)
    const px = crown.x + Math.cos(bearing) * d
    const pz = crown.z + Math.sin(bearing) * d
    const ey = eyeHeightAt(px, pz)
    // AIM AT THE TREE, NOT AT THE CROWN. Aiming at the crown's centre from eye height tilts
    // the camera up by 23° at walking range, which pushes the ground out of the bottom of the
    // frame and the crown out of the top — a picture of foliage rather than of a tree. The
    // target is the trunk at the height that puts the whole thing in frame, so the same pose
    // shows the armature, the crown and the ground the tree stands on.
    const ty = found.ground + (crown.y - found.ground) * 0.62
    return {
      name: `form-${f.name}`,
      framing: f.name,
      about: f.about,
      crown: { ...crown, width: w },
      distance: d,
      camera: { position: [px, ey, pz], target: [crown.x, ty, crown.z], fov: FOV },
    }
  })
}

async function derivePoses(page) {
  // Stand in the grove first: the flora field is camera-following, so a crown query made
  // from spawn asks about tiles that are not loaded and truthfully answers "nothing there".
  await applyPose(page, { position: [-193, 1.495, 70], target: [-186.76, 6, -19.78], fov: 60 })
  await warmup(page, DEFAULTS.warmupFrames)
  const found = await page.evaluate(FIND_CROWN)
  if (!found.crown) throw new Error('no tree in the loaded field — the grove moved')
  const eyeAt = async (x, z) =>
    (await page.evaluate(([a, b]) => window.__garden.heightFor(a, b), [x, z])) + 1.62
  const poses = []
  for (const p of solvePoses(found, () => 0)) {
    p.camera.position[1] = await eyeAt(p.camera.position[0], p.camera.position[2])
    poses.push(p)
  }

  // THE SPECIES POSE. Derived the same way and for the same reason: a flower patch is where
  // the density field put it, and this lane moves what a patch IS.
  const spots = await page.evaluate(`window.__garden.understory ? window.__garden.understory() : []`)
  const flowers = spots.filter((s) => s.kind === 'flowers')
  const bushes = spots.filter((s) => s.kind === 'bush')
  if (flowers.length) {
    // The flower patch with a bush nearest it, so one frame carries both species.
    let best = null
    for (const f of flowers) {
      let near = Infinity
      let nb = null
      for (const b of bushes) {
        const d = Math.hypot(b.x - f.x, b.z - f.z)
        if (d < near) { near = d; nb = b }
      }
      if (!best || near < best.near) best = { f, near, b: nb }
    }
    const f = best.f
    // Look from the flower toward the bush, so both are in frame front-to-back.
    const az = best.b ? Math.atan2(f.z - best.b.z, f.x - best.b.x) : 0.9
    const d = f.r + UNDERSTORY_CLEAR
    const px = f.x + Math.cos(az) * d
    const pz = f.z + Math.sin(az) * d
    const gy = await page.evaluate(([a, b]) => window.__garden.heightFor(a, b), [px, pz])
    const fgy = await page.evaluate(([a, b]) => window.__garden.heightFor(a, b), [f.x, f.z])
    poses.push({
      name: 'form-understory',
      framing: 'understory',
      about: `A flower patch (r ${f.r.toFixed(2)}) with the nearest bush ${best.near.toFixed(1)} m behind it, at kneeling height.`,
      distance: f.r + UNDERSTORY_CLEAR,
      camera: {
        position: [px, gy + UNDERSTORY_EYE, pz],
        target: [f.x, fgy + 0.26, f.z],
        fov: FOV,
      },
    })
  }
  return { found, poses }
}

/**
 * PER-TREE CROWN GEOMETRY, from the live world.
 *
 * The v1 side of this benchmark is measured by walking v1's scene graph; v2's marks all live
 * in ONE instanced cloud per layer, so the same walk cannot separate one crown from the next.
 * `__garden.trees()` is the engine's own answer — the tree table the near-crown field is
 * built from, which is the same data the frame is made of rather than a re-derivation of it.
 */
const MEASURE = `(() => {
  const g = window.__garden
  if (!g.trees) return null
  const rows = g.trees()
  return rows
})()`

async function measure(page) {
  const rows = await page.evaluate(MEASURE)
  if (!rows) return null
  const near = rows.filter((r) => r.marks > 0).sort((a, b) => b.height - a.height)
  return near
}

function summarise(rows) {
  if (!rows || !rows.length) return null
  const stat = (f) => {
    const v = rows.map(f).sort((a, b) => a - b)
    return { min: v[0], p50: v[Math.floor(v.length / 2)], max: v[v.length - 1] }
  }
  return {
    trees: rows.length,
    height: stat((r) => r.height),
    crownR: stat((r) => r.crownR),
    crownH: stat((r) => r.crownH),
    aspect: stat((r) => r.crownH / Math.max(1e-4, r.crownR)),
    branches: stat((r) => r.branches),
    lobes: stat((r) => r.lobes),
    marks: stat((r) => r.marks),
    markR: stat((r) => r.markR),
    farAcross: stat((r) => r.crownR / Math.max(1e-6, r.markR)),
    nearMarks: stat((r) => r.nearMarks),
    nearAcross: stat((r) => (r.nearMarkR > 0 ? r.crownR / r.nearMarkR : 0)),
    totalFar: rows.reduce((a, r) => a + r.marks, 0),
  }
}

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : fallback
}
const has = (name) => process.argv.includes(`--${name}`)

/**
 * THE REVIEW SHEET — the only thing that closes this lane.
 *
 * One picture, three trees, two ranges: v1's, v2's before, v2's after. Every cell carries the
 * framing it was solved for and the flag string that boots it, because a sheet whose cells
 * cannot be turned back into a live world is a sheet nobody can check (LAWS §11's corollary).
 */
async function buildSheet() {
  const sharp = (await import('sharp')).default
  const CELL_W = 840
  const GAP = 10
  const HEAD = 74
  const CAP = 62
  const LANE = laneArg()
  const V1 = resolve(__dirname, '..', 'shots', 'lanes', 'form', 'v1')
  const V1G = resolve(__dirname, '..', 'shots', 'lanes', 'form2', 'v1-grand')
  /**
   * FORM II's REVIEW is a FOUR-column comparison, and the fourth column is the point.
   *
   * The form lane's sheet put v1's canopy beside v2's before and after. That comparison was
   * measured against the wrong v1 tree: v1's grand tree branches to depth 4, is as wide as it is
   * tall, and is the best-composed object in either codebase — and the benchmark could not see
   * it because v1's synthetic garden does not plant one (V1-FORM §4.2). So it is here, in the
   * column form II is actually aiming at.
   */
  const ROWS =
    LANE === 'form2'
      ? [
          {
            title: 'WALKING — the same derived pose, three builds, and the tree v2 is aiming at',
            cells: [
              { file: `${V1}/v1-walking.png`, abs: true, label: 'v1 · the CANOPY', sub: '5,600 marks · 69 across · no branches · crown 1.14× its height' },
              { file: `${V1G}/v1-grand-walking.png`, abs: true, label: 'v1 · the GRAND TREE', sub: '8,503 marks · 187 across · 120 limbs · crown 1.13× its height' },
              { file: 'before/form-walking.png', label: 'v2 BEFORE · ?crown=form', sub: '3,050 near / 380 far · TWO grains, 2.3× apart · crown 0.65× its height' },
              { file: 'after/form-walking.png', label: 'v2 AFTER · shipped', sub: '5,469 marks · 80 across · ONE grain · crown 1.12× its height' },
            ],
          },
          {
            title: 'WIDE — the far read, where the form lane\'s coarse tier used to take over',
            cells: [
              { file: `${V1}/v1-wide.png`, abs: true, label: 'v1 · the canopy', sub: 'diorama stance, fov 46' },
              { file: `${V1G}/v1-grand-wide.png`, abs: true, label: 'v1 · the grand tree', sub: 'diorama stance, fov 46' },
              { file: 'before/form-wide.png', label: 'v2 BEFORE · ?crown=form', sub: '25 marks across beyond 19.5 m' },
              { file: 'after/form-wide.png', label: 'v2 AFTER · shipped', sub: '80 marks across at EVERY distance' },
            ],
          },
        ]
      : [
    {
      title: 'WALKING DISTANCE — v1\'s near read, matched at 998 px of crown',
      cells: [
        { file: 'v1/v1-walking.png', label: 'v1 · the reference', sub: '~5,600 marks/crown · 69 across · no branches' },
        { file: 'v2-old/form-walking.png', label: 'v2 BEFORE · ?crown=phase26', sub: '477 marks/crown · 21 across · no branches' },
        { file: 'v2-new/form-walking.png', label: 'v2 AFTER · shipped', sub: '3,050 near marks/crown · 57 across · 0–2 branches' },
      ],
    },
    {
      title: 'WIDE — the same crown at treeline range, 290 px',
      cells: [
        { file: 'v1/v1-wide.png', label: 'v1 · the reference', sub: 'diorama stance, fov 46' },
        { file: 'v2-old/form-wide.png', label: 'v2 BEFORE · ?crown=phase26', sub: 'witness at eye height, fov 46' },
        { file: 'v2-new/form-wide.png', label: 'v2 AFTER · shipped', sub: 'witness at eye height, fov 46' },
      ],
    },
  ]

  const svgText = (w, h, lines) => {
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const body = lines
      .map(
        (l, i) =>
          `<text x="14" y="${l.y}" font-family="ui-monospace,Menlo,monospace" font-size="${l.size}" fill="${l.fill}">${esc(l.text)}</text>`,
      )
      .join('')
    return Buffer.from(`<svg width="${w}" height="${h}"><rect width="100%" height="100%" fill="#0b0d11"/>${body}</svg>`)
  }

  /**
   * THE ROW THAT DECIDES. Grain is a decision about PIXELS, and at 840 px a cell the whole
   * question this lane is about — 21 marks across a crown against 57 — is invisible. Same
   * argument `epoch.mjs --judge` makes about its own bottom row, and the same answer: a 1:1
   * window into the crown, from each of the three builds, at native capture resolution.
   */
  const CROP = { w: 700, h: 440 }
  const CROPS =
    LANE === 'form2'
      ? [
          { file: `${V1}/v1-walking.png`, abs: true, left: 980, top: 470, label: 'v1 canopy · 1:1' },
          { file: `${V1G}/v1-grand-walking.png`, abs: true, left: 900, top: 380, label: 'v1 GRAND · 1:1' },
          { file: 'before/form-walking.png', left: 1300, top: 300, label: 'v2 BEFORE · 1:1' },
          { file: 'after/form-walking.png', left: 1300, top: 300, label: 'v2 AFTER · 1:1' },
        ]
      : [
          { file: 'v1/v1-walking.png', left: 980, top: 470, label: 'v1 · 1:1' },
          { file: 'v2-old/form-walking.png', left: 1420, top: 150, label: 'v2 BEFORE · 1:1' },
          { file: 'v2-new/form-walking.png', left: 1420, top: 150, label: 'v2 AFTER · 1:1' },
        ]
  ROWS.push({
    title: 'THE SAME CROWNS AT 1:1 — the row that decides, because grain is a fact about pixels',
    cells: CROPS.map((c) => ({ ...c, crop: CROP, sub: 'native capture resolution, no resample' })),
  })

  const rowImgs = []
  for (const row of ROWS) {
    const cells = []
    for (const c of row.cells) {
      const src = c.abs ? c.file : resolve(LANE_DIR, c.file)
      const buf = c.crop
        ? await sharp(src)
            .extract({ left: c.left, top: c.top, width: c.crop.w, height: c.crop.h })
            .toBuffer()
        : await sharp(src).resize({ width: CELL_W }).toBuffer()
      const meta = await sharp(buf).metadata()
      const cap = svgText(CELL_W, CAP, [
        { y: 24, size: 17, fill: '#e8eef7', text: c.label },
        { y: 46, size: 14, fill: '#8fa3bd', text: c.sub },
      ])
      const cell = await sharp({
        create: { width: CELL_W, height: meta.height + CAP, channels: 3, background: '#0b0d11' },
      })
        .composite([
          { input: buf, top: 0, left: Math.max(0, Math.round((CELL_W - meta.width) / 2)) },
          { input: cap, top: meta.height, left: 0 },
        ])
        .png()
        .toBuffer()
      cells.push({ buf: cell, h: meta.height + CAP })
    }
    const h = Math.max(...cells.map((c) => c.h))
    const w = CELL_W * cells.length + GAP * (cells.length - 1)
    const head = svgText(w, HEAD, [{ y: 42, size: 26, fill: '#f2f6fb', text: row.title }])
    const rowImg = await sharp({ create: { width: w, height: h + HEAD, channels: 3, background: '#0b0d11' } })
      .composite([
        { input: head, top: 0, left: 0 },
        ...cells.map((c, i) => ({ input: c.buf, top: HEAD, left: i * (CELL_W + GAP) })),
      ])
      .png()
      .toBuffer()
    rowImgs.push({ buf: rowImg, w, h: h + HEAD })
  }

  const W = Math.max(...rowImgs.map((r) => r.w))
  const FOOT = 96
  const H = rowImgs.reduce((a, r) => a + r.h + GAP, 0) + FOOT
  const foot = svgText(W, FOOT, [
    { y: 28, size: 17, fill: '#e8eef7', text: 'WALK IT — the same two builds, live:' },
    { y: 52, size: 15, fill: '#9ec5ff', text: 'AFTER   http://localhost:5173/' },
    { y: 74, size: 15, fill: '#9ec5ff', text: LANE === 'form2' ? 'BEFORE  http://localhost:5173/?crown=form' : 'BEFORE  http://localhost:5173/?crown=phase26' },
  ])
  const out = resolve(LANE_DIR, 'REVIEW.png')
  await sharp({ create: { width: W, height: H, channels: 3, background: '#0b0d11' } })
    .composite([
      ...rowImgs.map((r, i) => ({
        input: r.buf,
        top: rowImgs.slice(0, i).reduce((a, x) => a + x.h + GAP, 0),
        left: 0,
      })),
      { input: foot, top: H - FOOT, left: 0 },
    ])
    .png()
    .toFile(guardWrite(out, { tool: 'form' }))
  console.log(`review sheet -> ${out}  (${W}×${H})`)
}

async function run() {
  if (has('sheet')) {
    await buildSheet()
    return
  }
  await ensureServer()
  const look = arg('look')
  const label = arg('label', look ? look.replace(/[=,]/g, '-') : 'new')
  const t = Number(arg('t', '0'))
  const browser = await launch()
  try {
    const { page } = await openWorldPage(browser, { dpr: 2 })
    const info = await bootWorld(page, { dpr: 2, look: look ?? undefined })
    await mkdir(LANE_DIR, { recursive: true })

    let poses
    if (has('poses') || has('shots')) {
      // The poses are derived ONCE, from the SHIPPED build, and reused for every cell —
      // otherwise "the same composition three ways" would be three compositions.
      if (has('poses')) {
        const d = await derivePoses(page)
        poses = d.poses
        await writeFile(guardWrite(POSES_PATH, { tool: 'form' }), JSON.stringify({ found: d.found, focalPx: FOCAL_PX, poses }, null, 2))
            console.log(
          `subject: ${d.found.tree.height.toFixed(1)} m tree, crown r=${d.found.crown.r.toFixed(2)}, ` +
            `${d.found.tree.branches} branch(es), ${d.found.clearance.toFixed(1)} m to its nearest neighbour, ` +
            `bearing ${((d.found.bearing * 180) / Math.PI).toFixed(0)}°`,
        )
        for (const p of poses) console.log(`  ${p.name}  d=${p.distance.toFixed(1)} u  eye=${p.camera.position[1].toFixed(2)}`)
        console.log(`poses -> ${POSES_PATH}`)
      } else {
        poses = JSON.parse(await readFile(POSES_PATH, 'utf8')).poses
      }
    }

    if (has('shots')) {
      const dir = resolve(LANE_DIR, label)
      await mkdir(dir, { recursive: true })
      for (const p of poses) {
        await applyPose(page, p.camera)
        await applyTime(page, t)
        await warmup(page, DEFAULTS.warmupFrames)
        const out = resolve(dir, `${p.name}.png`)
        const bytes = await capturePng(page, out)
        console.log(`✓ ${label}/${p.name} -> ${out}  (${(bytes / 1024) | 0} KB)`)
      }
      const stats = await page.evaluate(() => window.__garden.info().stats)
      const marks = stats.groundMarks + stats.floraMarks + stats.trunks
      console.log(
        `  ${label}: ${stats.markTris.toLocaleString()} mark tris · ${marks.toLocaleString()} marks ` +
          `(ground ${stats.groundMarks.toLocaleString()} · flora ${stats.floraMarks.toLocaleString()} · trunks ${stats.trunks.toLocaleString()}) ` +
          `· ${stats.drawCalls} draws · live ${stats.liveFloraMarks.toLocaleString()} · look ${info.look.shipped ? 'SHIPPED' : look}`,
      )
    }

    if (has('measure')) {
      // Measured from the walking pose so the tree table holds the trees the review frames.
      const p = poses ?? JSON.parse(await readFile(POSES_PATH, 'utf8')).poses
      await applyPose(page, p[0].camera)
      await warmup(page, DEFAULTS.warmupFrames)
      const rows = await measure(page)
      if (!rows) {
        console.log('__garden.trees() is not installed in this build — nothing to measure.')
      } else {
        const s = summarise(rows)
        const f = (o, d = 2) => `${o.min.toFixed(d)} / ${o.p50.toFixed(d)} / ${o.max.toFixed(d)}`
        console.log(`\n${s.trees} trees loaded · ${s.totalFar.toLocaleString()} coarse crown marks across the field`)
        console.log(`                       min / p50 / max`)
        console.log(`  height               ${f(s.height)}`)
        console.log(`  crown semi-width     ${f(s.crownR)}`)
        console.log(`  crown semi-height    ${f(s.crownH)}`)
        console.log(`  crown ASPECT h/w     ${f(s.aspect)}          (v1 measured 0.74 · v2 before 0.52)`)
        console.log(`  branch tubes         ${f(s.branches, 0)}`)
        console.log(`  crown lobes          ${f(s.lobes, 0)}          (v1 measured 8-14 + tip)`)
        console.log(`  FAR  marks/crown     ${f(s.marks, 0)}`)
        console.log(`  FAR  marks across    ${f(s.farAcross, 1)}`)
        console.log(`  NEAR marks/crown     ${f(s.nearMarks, 0)}       (v1 measured 4402 / 5600 / 6002)`)
        console.log(`  NEAR MARKS ACROSS    ${f(s.nearAcross, 1)}      (v1 measured 58 / 69 / 82 · v2 before 21)`)
        await writeFile(guardWrite(resolve(LANE_DIR, `measure-${label}.json`), { tool: 'form' }), JSON.stringify({ summary: s, rows }, null, 2))
      }
    }
  } finally {
    await browser.close()
  }
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
