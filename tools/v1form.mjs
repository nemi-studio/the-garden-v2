// v1form.mjs — THE BENCHMARK TOOL (form lane).
//
// v1 is the reference this lane is measured against, and it lives in another repo that this
// one does not get to modify. So the benchmark drives v1's OWN harness (`../the-garden/tools/
// boot.mjs`) from here: same boot guard, same virtual clock, same warm-up, same framebuffer
// read — nothing about v1 changes, and the numbers come out of the LIVE v1 scene rather than
// out of a reading of its constants.
//
// Two jobs, because the brief asks for both:
//
//   --measure   walk the live r3f scene graph and report, per canopy crown: how many marks
//               it is made of, their world radii, the crown's own extent, and the derived
//               grain ratios. This is the "marks per crown / mark size distribution" half.
//   --shots     capture v1 at poses matched to v2's framings (walking distance and wide),
//               plus the on-screen px scale factor for each, so "mark size in px" is a
//               measurement rather than an estimate.
//   --grand     THE GRAND TREE (form II). See the block below.
//
// ── WHY --grand EXISTS, AND WHAT IT CORRECTS ──────────────────────────────────
//
// V1-FORM §4 said v1's tree has no branches, that the recursive armature is wired only to a
// `grandtree` its own comments call a PROBE, and that it "does not appear in the shipped
// garden". The first clause is true of the CANOPY and the rest is wrong — and the mechanism
// of the error is this file.
//
// `--measure` walks the live v1 scene, which is v1's `?stress=` synthetic garden, and
// `buildStressGarden` plants exactly three kinds: canopy, bush, patch (plus hedges to reach
// the instance target). THERE IS NO GRANDTREE IN IT. So the instrument that was supposed to
// report what v1's trees are made of could not see the one v1 tree that branches, and the
// conclusion it licensed was a statement about the sampling frame wearing the clothes of a
// statement about v1.
//
// That is LAWS §7's *a number being measured is not evidence of it being the number you
// needed*, met a third time — and this time from the widest end: the quantity was not merely
// near the one of interest, it was drawn from a population the object of interest was not in.
//
// So `--grand` plants one, through v1's real hydrate path (`/api/elements`), and measures it
// out of the live scene exactly as `--measure` measures the canopies. It also reports the
// SKELETON out of `spikeTubes` itself — v1's own pure builder, imported and run, not read —
// because a recursive armature's recipe is a set of counts and ratios that a scene walk
// flattens away.
//
// Usage:
//   node tools/v1form.mjs --measure [--json]
//   node tools/v1form.mjs --shots [--out shots/lanes/form/v1]
//   node tools/v1form.mjs --grand [--out shots/lanes/form2/v1-grand]
//   node tools/v1form.mjs --all

import { resolve, dirname } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { destination, guardWrite, reportAndExit } from './evidence.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const V1 = '/Users/calvinhayes/the-garden'

const boot = await import(`${V1}/tools/boot.mjs`)
const { launch, openGardenPage, bootGarden, applyPose, warmup, captureCanvasPng, ensureServer } = boot

/**
 * THE MATCHED FRAMINGS.
 *
 * v1 is a diorama on an orbit camera and v2 is a witness at 1.62 m, so "the same composition"
 * cannot mean "the same numbers" — the two worlds are not to the same scale. What it CAN mean,
 * and what the review needs, is the same PICTURE: a tree at the same apparent size, in the same
 * place in the frame, at the same two ranges.
 *
 * So both framings are specified by what the eye gets, and each engine's pose is solved to
 * deliver it:
 *
 *   walking — one tree, crown filling ~55% of frame height, seen from a little below its
 *             crown line. The near read: what the stipple actually looks like on foot.
 *   wide    — a stand of trees against the horizon, nearest crown ~18% of frame height.
 *             The far read: what the silhouette does when the marks stop resolving.
 *
 * v1's tree at world (7.6, 0) is ~4.0 units tall with a ~3.9-unit crown (canopyDims), so a
 * 46° vertical fov wants the eye ~7.5 units out for the walking read. Held at v2's fov (46)
 * on purpose: fov is angular and world-invariant, so matching it is what makes the two
 * pictures comparable at all.
 */
export const V1_POSES = [
  {
    name: 'v1-walking',
    about: 'One canopy at walking range — crown ~55% of frame height, eye below the crown line.',
    camera: { position: [12.4, 2.6, 5.2], target: [7.6, 3.4, 0], fov: 46 },
  },
  {
    name: 'v1-wide',
    about: 'A stand against the horizon — nearest crown ~18% of frame height.',
    camera: { position: [34, 6.5, 30], target: [4, 3.0, -2], fov: 46 },
  },
]

/**
 * THE GRAND TREE'S FRAMINGS. It stands at the world origin (see `GRAND_ELEMENT`), is ~9 units
 * tall against the canopy's 4, and spreads ~10 units — so neither v1 pose above frames it. Two
 * reads, the same pair the canopy gets: the near one where the grain is legible, and a wide one
 * where only the armature is.
 */
export const V1_GRAND_POSES = [
  {
    name: 'v1-grand-walking',
    about: 'The landmark at walking range — the crown filling the frame, eye under the limb line.',
    camera: { position: [14.5, 3.0, 9.0], target: [0, 5.4, 0], fov: 46 },
  },
  {
    name: 'v1-grand-wide',
    about: 'The landmark whole — trunk to top tip, the armature as silhouette.',
    camera: { position: [26, 8.5, 20], target: [0, 5.0, 0], fov: 46 },
  },
]

/**
 * ONE GRAND TREE, planted through v1's real hydrate path.
 *
 * No `settled`, so `decideHydration` computes the rest transform through
 * `computeRestTransform` — the same route a real persisted element with `resolved: null` takes.
 * Planting it any other way would be measuring a tree this harness placed rather than a tree
 * v1 places.
 *
 * At the origin because `buildStressGarden`'s golden-angle scatter puts its innermost synthetic
 * canopy at r ≈ 7.5, which clears v1's own `PLACEMENT_MIN_DIST_GRANDTREE` of 6.0 — so the
 * landmark stands in a real clearing in a real garden rather than in an empty world.
 */
const GRAND_ELEMENT = {
  id: 'form2-grand',
  kind: 'grandtree',
  transform: { position: [0, 0, 0], scale: 1 },
  physics: { mass: 1, restitution: 0.2, friction: 0.6 },
  appearance: { geometry: 'sphere', material: 'soft', color: '#5a7a4a' },
}

/**
 * THE SKELETON, OUT OF v1'S OWN BUILDER.
 *
 * `spikeTubes` and `assemblyFor` are pure — no three, no react — so they RUN here rather than
 * being read. That is the same standard the scene walk holds itself to (LAWS §7: what the frame
 * is made of, not what the code intends); it is simply the case that for a recursive armature
 * the interesting quantities — tubes per level, taper per level, the length decay — are the
 * things a scene walk flattens into one merged mesh and loses.
 *
 * The only bridge is v1's `@/` path alias, which its bundler supplies and Node does not.
 */
async function v1Builders() {
  const { registerHooks } = await import('node:module')
  const { pathToFileURL } = await import('node:url')
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith('@/')) {
        const p = `${V1}/${specifier.slice(2)}`
        for (const ext of ['.ts', '.tsx', '', '/index.ts']) {
          try {
            return nextResolve(pathToFileURL(p + ext).href, context)
          } catch {
            /* try the next extension */
          }
        }
      }
      return nextResolve(specifier, context)
    },
  })
  const skeleton = await import(`${V1}/lib/spikeSkeleton.ts`)
  const assemblies = await import(`${V1}/lib/assemblies.ts`)
  return { skeleton, assemblies }
}

/**
 * DON'T STEAL THE MACHINE (CLAUDE.md §2), from v2's side of the fence.
 *
 * v1's `boot.mjs` owns its Chromium flag list and this repository does not get to modify it, so
 * the window cannot be BORN off-screen. It can be MOVED there before anything renders, over CDP,
 * which is entirely v2's code acting on v2's own browser handle. Best-effort: a capture that
 * still works but is rude is better than a capture that fails, and the only thing riding on this
 * is politeness — the framebuffer read is `canvas.toDataURL` off a preserved drawing buffer and
 * does not depend on where the window is.
 */
async function offScreen(page) {
  try {
    const cdp = await page.context().newCDPSession(page)
    const { windowId } = await cdp.send('Browser.getWindowForTarget')
    await cdp.send('Browser.setWindowBounds', {
      windowId,
      bounds: { left: -4000, top: 0, width: 1280, height: 900, windowState: 'normal' },
    })
  } catch {
    console.warn('· could not move the capture window off-screen (continuing)')
  }
}

/** The armature's recipe, per level: how many tubes, how long, how thick. */
function skeletonReport({ skeleton, assemblies }, ids) {
  const { spikeTubes, GRAND_TREE_1_DIALS, tubesPerTree } = skeleton
  const trees = ids.map((id) => {
    const tubes = spikeTubes(`${id}:grandtree`, GRAND_TREE_1_DIALS)
    const levels = []
    for (const t of tubes) {
      const L = (levels[t.level] ??= { level: t.level, tubes: 0, rBase: 0, length: 0 })
      L.tubes++
      L.rBase += t.rBase
      let len = 0
      for (let k = 1; k < t.path.length; k++) {
        const a = t.path[k - 1]
        const b = t.path[k]
        len += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      }
      L.length += len
    }
    for (const L of levels) {
      L.rBase /= L.tubes
      L.length /= L.tubes
    }
    const asm = assemblies.assemblyFor({ ...GRAND_ELEMENT, id })
    const head = asm.primitives.find((p) => p.role === 'head')
    const stem = asm.primitives.find((p) => p.role === 'stem')
    const scales = head.specimens.map((m) => m.scale).sort((a, b) => a - b)
    let minY = Infinity
    let maxY = -Infinity
    let reach = 0
    for (const m of head.specimens) {
      if (m.position[1] < minY) minY = m.position[1]
      if (m.position[1] > maxY) maxY = m.position[1]
      const d = Math.hypot(m.position[0], m.position[2])
      if (d > reach) reach = d
    }
    return {
      id,
      height: asm.height,
      tubes: tubes.length,
      mergedTubes: stem.tubes.length,
      levels,
      crownMarks: head.specimens.length,
      // A specimen's `scale` is OF the cloud's unit sphere, whose radius is 0.5 — the same
      // conversion the scene walk does with `boundingSphere.radius`, so the two columns are
      // the same quantity and can be checked against each other.
      markRadius: {
        min: scales[0] * 0.5,
        p50: scales[(scales.length - 1) >> 1] * 0.5,
        max: scales[scales.length - 1] * 0.5,
      },
      crownSpan: { w: reach * 2, h: maxY - minY },
    }
  })
  return { dials: GRAND_TREE_1_DIALS, tubesPerTree: tubesPerTree(GRAND_TREE_1_DIALS), trees }
}

/**
 * Walk the live scene and report every instanced cloud that is a tree crown.
 *
 * Evaluated IN THE PAGE because that is the only place the answer is not a re-derivation:
 * reading `assemblies.ts` would give the numbers the code intends, and this gives the numbers
 * the frame is actually made of. The two agreeing is worth something; only the second one is
 * evidence (LAWS §7).
 */
const MEASURE = `(() => {
  const st = window.__gardenState()
  const scene = st.scene
  const THREE_M4 = new (Object.getPrototypeOf(st.camera.matrixWorld).constructor)()
  const out = []
  const seen = []
  scene.traverse((o) => {
    if (!o.isInstancedMesh) return
    // The element this cloud belongs to: walk up for a group that carries an element id.
    let el = null, node = o
    while (node && !el) { if (node.userData && node.userData.elementId) el = node.userData; node = node.parent }
    const n = o.count
    // Per-instance world radius: decompose the instance matrix, take the mean axis scale,
    // multiply by the geometry's own bounding-sphere radius (the unit the scale is OF).
    o.geometry.computeBoundingSphere()
    const unit = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius : 1
    // The cloud sits under an outer group carrying KIND_SCALE x specimenScale, so the world
    // size of a mark is the instance scale TIMES that group scale. updateWorldMatrix has run.
    const gw = new (o.matrixWorld.constructor)()
    gw.copy(o.matrixWorld)
    const gs = { x: 0, y: 0, z: 0 }
    { const e = gw.elements
      gs.x = Math.hypot(e[0], e[1], e[2]); gs.y = Math.hypot(e[4], e[5], e[6]); gs.z = Math.hypot(e[8], e[9], e[10]) }
    const groupScale = (gs.x + gs.y + gs.z) / 3
    const radii = []
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity
    const step = 1
    for (let i = 0; i < n; i += step) {
      o.getMatrixAt(i, THREE_M4)
      const e = THREE_M4.elements
      const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10])
      const s = (sx + sy + sz) / 3
      if (s <= 1e-6) continue
      radii.push(s * unit * groupScale)
      const px = e[12], py = e[13], pz = e[14]
      if (px < minX) minX = px; if (px > maxX) maxX = px
      if (py < minY) minY = py; if (py > maxY) maxY = py
      if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz
    }
    if (!radii.length) return
    radii.sort((a, b) => a - b)
    const q = (p) => radii[Math.min(radii.length - 1, Math.max(0, Math.round(p * (radii.length - 1))))]
    const mean = radii.reduce((a, b) => a + b, 0) / radii.length
    out.push({
      name: o.name || '(unnamed)',
      elementKind: el ? el.kind : null,
      elementId: el ? el.elementId : null,
      // WHERE THIS CLOUD STANDS. v1 sets no \`userData.elementId\` anywhere — the walk-up above
      // has always come back null — so the only handle on "which element is this" is the world
      // position of the group the cloud hangs under. The grand-tree mode identifies its subject
      // by planting it at the origin and reading this.
      world: [gw.elements[12], gw.elements[13], gw.elements[14]],
      instances: n,
      live: radii.length,
      groupScale,
      unitRadius: unit,
      markRadius: { min: radii[0], p50: q(0.5), mean, max: radii[radii.length - 1] },
      // Extent of the instance CENTRES, in the cloud's local frame, scaled to world.
      extentLocal: { x: (maxX - minX), y: (maxY - minY), z: (maxZ - minZ) },
      extentWorld: { x: (maxX - minX) * groupScale, y: (maxY - minY) * groupScale, z: (maxZ - minZ) * groupScale },
    })
    seen.push(o.name)
  })
  return { clouds: out, camera: { fov: st.camera.fov, position: st.camera.position.toArray() } }
})()`

async function measure(page) {
  return page.evaluate(MEASURE)
}

/** Pixels per world unit at a given distance, for a given vertical fov and framebuffer height.
 *  The bridge between "world units" and "on-screen px", which is the only unit the eye has. */
export function pxPerUnit(fovDeg, heightPx, distance) {
  return heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360)) / distance
}

/**
 * THE GRAND-TREE RUN. Plants one through v1's hydrate path, waits for its clouds to appear,
 * measures them out of the live scene, and shoots the two framings.
 *
 * `page.route` rather than `ctx.route`: v1's `openGardenPage` already mocks `/api/elements`
 * with an EMPTY element set, and a page route takes precedence over a context route — so this
 * overrides v1's mock without touching v1's harness.
 */
async function runGrand(browser, outDir) {
  const opts = { dpr: 2, stress: 60000, groundCover: 'moss' }
  const { page } = await openGardenPage(browser, opts)
  await offScreen(page)
  await page.route('**/api/elements**', (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            elements: [GRAND_ELEMENT],
            groundCover: opts.groundCover,
            cap: 500,
            full: false,
            gardenId: null,
          }),
        })
      : route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }),
  )
  await bootGarden(page, opts)
  // The synthetics are stable before the hydrate fetch resolves, so the boot guard can pass
  // with no landmark in the scene. Wait for the thing being measured to BE there — a run that
  // reported the canopies because the grand tree had not arrived yet is exactly the failure
  // this mode exists to correct.
  //
  // Identified BY POSITION, because v1 carries no element id on any object3D: the landmark is
  // the only thing standing at the origin, and `buildStressGarden`'s innermost synthetic is
  // 7.5 u out. Also gated on the mark count, so a half-built cloud does not satisfy it.
  await page.waitForFunction(
    () => {
      const st = window.__gardenState?.()
      if (!st) return false
      let found = false
      st.scene.traverse((o) => {
        if (!o.isInstancedMesh || o.count < 3000) return
        const e = o.matrixWorld.elements
        if (Math.hypot(e[12], e[14]) < 2) found = true
      })
      return found
    },
    { timeout: 45_000 },
  )

  const poses = []
  for (const p of V1_GRAND_POSES) {
    await applyPose(page, { ...p.camera })
    await warmup(page, 90)
    const out = resolve(outDir, `${p.name}.png`)
    const bytes = await captureCanvasPng(page, guardWrite(out, { tool: 'v1form' }))
    const size = await page.evaluate(() => {
      const c = document.querySelector('canvas')
      return { w: c.width, h: c.height }
    })
    poses.push({ ...p, out, bytes, framebuffer: size })
    console.log(`✓ ${p.name} -> ${out}  (${(bytes / 1024) | 0} KB · ${size.w}×${size.h})`)
  }
  await applyPose(page, { ...V1_GRAND_POSES[0].camera })
  await warmup(page, 90)
  const clouds = await measure(page)
  return { poses, clouds }
}

async function run() {
  const argv = process.argv.slice(2)
  const want = (f) => argv.includes(f)
  const grandOnly = want('--grand')
  const doAll = want('--all') || (!want('--measure') && !want('--shots') && !grandOnly)
  const outDir = resolve(
    argv[argv.indexOf('--out') + 1] && argv.includes('--out')
      ? argv[argv.indexOf('--out') + 1]
      : grandOnly
        ? resolve(__dirname, '..', 'shots', 'lanes', 'form2', 'v1-grand')
        : resolve(__dirname, '..', 'shots', 'lanes', 'form', 'v1'),
  )

  // THE SKELETON FIRST, and deliberately before the browser: it needs no GPU, and a recipe that
  // could only be reported when a dev server happened to be up is a recipe nobody re-checks.
  if (grandOnly || want('--all')) {
    const skel = skeletonReport(await v1Builders(), ['form2-grand', 'grand-b', 'grand-c'])
    const t = skel.trees[0]
    console.log(
      `\nv1 GRAND TREE — the recipe, out of v1's own builder\n` +
        `  dials: ${JSON.stringify(skel.dials)}\n` +
        `  tubes: ${t.tubes} (closed form ${skel.tubesPerTree}), merged into ONE draw\n` +
        skel.trees[0].levels
          .map(
            (L) =>
              `    level ${L.level}: ${String(L.tubes).padStart(3)} tubes · rBase ${L.rBase.toFixed(4)} · length ${L.length.toFixed(3)}`,
          )
          .join('\n') +
        `\n  crown marks: ${skel.trees.map((x) => x.crownMarks).join(' / ')} over three seeds\n` +
        `  mark radius (world): ${t.markRadius.min.toFixed(4)} / ${t.markRadius.p50.toFixed(4)} / ${t.markRadius.max.toFixed(4)}\n` +
        `  crown span w×h: ${t.crownSpan.w.toFixed(2)} × ${t.crownSpan.h.toFixed(2)} · height ${t.height.toFixed(2)}\n` +
        `  MARKS ACROSS: ${(t.crownSpan.w / (2 * t.markRadius.p50)).toFixed(0)}\n` +
        `  COVER n·r²/(R·H): ${((t.crownMarks * t.markRadius.p50 ** 2) / ((t.crownSpan.w / 2) * (t.crownSpan.h / 2))).toFixed(2)}`,
    )
    if (grandOnly) {
      // Resolve, announce and PIN before a frame renders (LAWS §13, enforcement clause 2/3).
      destination({ requested: outDir, fallback: outDir, tool: 'v1form' })
      await ensureServer()
      const browser = await launch()
      let live
      try {
        await mkdir(outDir, { recursive: true })
        live = await runGrand(browser, outDir)
      } finally {
        await browser.close()
      }
      const mine = live.clouds.clouds
        .filter((c) => Math.hypot(c.world[0], c.world[2]) < 2)
        .sort((a, b) => b.live - a.live)
      console.log(`\nLIVE SCENE — clouds standing at the origin (the landmark):`)
      for (const c of mine) {
        const w = Math.max(c.extentWorld.x, c.extentWorld.z)
        console.log(
          `  ${String(c.live).padStart(6)} marks · r ${c.markRadius.min.toFixed(4)}/${c.markRadius.p50.toFixed(4)}/${c.markRadius.max.toFixed(4)} · ` +
            `extent ${c.extentWorld.x.toFixed(2)}×${c.extentWorld.y.toFixed(2)}×${c.extentWorld.z.toFixed(2)} · ` +
            `marks across ≈ ${(w / (2 * c.markRadius.p50)).toFixed(0)}`,
        )
      }
      const j = resolve(outDir, 'v1-grand.json')
      await writeFile(
        guardWrite(j, { tool: 'v1form' }),
        JSON.stringify({ skeleton: skel, live }, null, 2),
      )
      console.log(`\nreport -> ${j}`)
      return
    }
  }

  await ensureServer()
  const browser = await launch()
  const report = { poses: [], clouds: null }
  try {
    const opts = { dpr: 2, stress: 60000, groundCover: 'moss' }
    const { page } = await openGardenPage(browser, opts)
    const info = await bootGarden(page, opts)
    await mkdir(outDir, { recursive: true })

    for (const p of V1_POSES) {
      if (!(doAll || want('--shots'))) break
      await applyPose(page, { ...p.camera })
      await warmup(page, 90)
      const out = resolve(outDir, `${p.name}.png`)
      const bytes = await captureCanvasPng(page, out)
      const size = await page.evaluate(() => {
        const c = document.querySelector('canvas')
        return { w: c.width, h: c.height }
      })
      report.poses.push({ ...p, out, bytes, framebuffer: size })
      console.log(`✓ ${p.name} -> ${out}  (${(bytes / 1024) | 0} KB · ${size.w}×${size.h})`)
    }

    if (doAll || want('--measure')) {
      // Measured from the walking pose, so "on-screen px" below is the walking read.
      await applyPose(page, { ...V1_POSES[0].camera })
      await warmup(page, 90)
      report.clouds = await measure(page)
      report.instances = info.instances
    }
  } finally {
    await browser.close()
  }

  if (report.clouds) {
    const crowns = report.clouds.clouds
      .filter((c) => c.live > 200)
      .sort((a, b) => b.live - a.live)
    console.log(`\n${crowns.length} instanced clouds with >200 live marks:`)
    for (const c of crowns.slice(0, 14)) {
      const w = Math.max(c.extentWorld.x, c.extentWorld.z)
      console.log(
        `  ${String(c.live).padStart(6)} marks · r ${c.markRadius.min.toFixed(4)}/${c.markRadius.p50.toFixed(4)}/${c.markRadius.max.toFixed(4)} · ` +
          `extent ${c.extentWorld.x.toFixed(2)}×${c.extentWorld.y.toFixed(2)}×${c.extentWorld.z.toFixed(2)} · ` +
          `marks across ≈ ${(w / (2 * c.markRadius.p50)).toFixed(0)} · ${c.elementKind ?? '?'} ${c.name}`,
      )
    }
  }

  if (want('--json') || doAll) {
    const j = resolve(outDir, 'v1-form.json')
    await mkdir(dirname(j), { recursive: true })
    await writeFile(guardWrite(j, { tool: 'v1form' }), JSON.stringify(report, null, 2))
    console.log(`\nreport -> ${j}`)
  }
}

run().catch((e) => {
  reportAndExit(e)
  console.error(e)
  process.exit(1)
})
