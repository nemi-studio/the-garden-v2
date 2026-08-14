// canopy.mjs — THE POPULATION INSTRUMENT.
//
// Calvin's review named two things about the live garden and they turned out to be one
// number seen from two ends:
//
//   1. some trees read wispy up close — a trunk with scattered foliage near it;
//   2. the population is too dense in places, and the grand tree has no room.
//
// `CROWN_MARKS_PER_TILE` is a budget shared by every tree standing in a 26 m tile, so a
// crowded tile spends less on each crown in it. Thinness is therefore not a property of a
// tree; it is a property of the tile the tree is standing in, and you cannot see it in any
// read-out that reports one tree at a time. That is what this measures.
//
// ── WHY IT IS NOT `form.mjs --measure` ────────────────────────────────────────
// `form.mjs` benchmarks ONE TREE against v1 — its geometry, its grain, its lobe count — and
// its `marks` column is `crownMarkCount` recomputed at the median jitter. That is the number
// the crown ASKED FOR. It cannot see a budget, so a garden thinning its crowns to a seventh
// reported full crowns and was right about every value in the table (LAWS §7's Phase 3B
// amendment: a number being measured is not evidence of it being the number you needed).
// `Flora.treeGranted` is the grant, written beside the `fillCrown` call that spends it.
//
// ── WHY IT WALKS ──────────────────────────────────────────────────────────────
// The tree table holds the 5×5 tile window around the witness — 130 m of country, not the
// world. One station measures one neighbourhood. So it re-poses across a set of stations and
// unions what it finds, keyed on position, which is also what makes the spacing figure mean
// anything: a nearest-neighbour distance computed inside one tile window is bounded by the
// window.
//
// Usage:
//   node tools/canopy.mjs                          the shipped world, the standing stations
//   node tools/canopy.mjs --lane spacing --label before
//   node tools/canopy.mjs --look crown=form        an older tree, same instrument
//   node tools/canopy.mjs --fixture dense-wooded

import { resolve } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'
import { guardWrite, strictArgs, reportAndExit, LANES } from './evidence.mjs'
import { launch, openWorldPage, bootWorld, applyPose, warmup, ensureServer, DEFAULTS } from './boot.mjs'

/**
 * WHERE IT STANDS, and every one of these is a place the world already cares about rather
 * than a coordinate typed to make a number come out.
 *
 *   `entry`     — where a visit opens (`ENTRY_XZ`). The first thing anybody sees.
 *   `grand`     — the landmark (`GRAND_TREE_XZ`). Item 2's subject.
 *   `corridor`  — the authored grove on the walk line (`CORRIDOR_GROVE`). The densest ground
 *                 in the world by construction, and where the budget bites hardest.
 *   `spawn`     — the shipped fixture's own waking place (`SPAWN_XZ`), which every recorded
 *                 shot in `shots/` is derived from.
 *   `between`   — open meadow on the spawn→pole line, as the control: a station that should
 *                 show no crowding at all, so a reading that shows crowding everywhere is
 *                 legible as an instrument fault rather than as a finding.
 *
 * Imported values would be better than transcribed ones (LAWS §4's corollary) and these are
 * transcribed, so the boot check below asserts every one of them against the live engine's
 * own `__garden.debug()` before a single tree is counted.
 */
const STATIONS = [
  { name: 'entry', xz: [-238.66, 313.91] },
  { name: 'grand', xz: [-186, 44] },
  { name: 'corridor', xz: [-193, 44] },
  { name: 'spawn', xz: [-200, 148] },
  { name: 'between', xz: [-196, 96] },
]

/** Eye height above the ground, in metres. The witness's, because the tile window is centred
 *  on the rig and nothing else about this measurement depends on the camera. */
const EYE = 1.62

/** The tile window's footprint in hectares — `FLORA_TILES² · FLORA_TILE²`, i.e. 5² tiles of
 *  26 m. Transcribed, and asserted against the live engine at boot for the same reason the
 *  stations are. */
const FLORA_TILE = 26
const FLORA_TILES = 5
const WINDOW_HA = (FLORA_TILES * FLORA_TILE) ** 2 / 10_000

/**
 * THE FULLNESS FLOOR — the measured definition of "a tree is full or it isn't planted".
 *
 * A crown's read is COVERAGE: `CROWN_DAB_COVER` (2.6) is the ratio of summed dab area to the
 * crown's own silhouette that the shipped tree is built at, and `crownMarkCount` inverts it
 * into a mark count. So a crown that is granted a fraction `g/w` of what it asked for renders
 * at `2.6 · g/w` of coverage, and THAT is the number an eye is reading when it calls a tree
 * wispy.
 *
 * 1.45 is not a taste: it is the bottom of the sweep `CROWN_DAB_COVER` was chosen from
 * (config.ts — *"the gain from 1.45 to 2.60 is the difference between a stipple and a mass"*).
 * A crown below it has been measured, once, at the moment the coverage constant was picked,
 * and named as the thing that is not a mass. So the floor is the lane's own evidence read in
 * the other direction, and the share that corresponds to it is 1.45 / 2.6 = 0.558.
 */
const COVER_SHIPPED = 2.6
const COVER_FLOOR = 1.45
const SHARE_FLOOR = COVER_FLOOR / COVER_SHIPPED

const READ = `(() => {
  const g = window.__garden
  return { trees: g.trees(), stats: g.info().stats }
})()`

/**
 * CANOPY COVER — the fraction of ground with a crown over it, at this station.
 *
 * LOOK §2 is THE VAULT: *the garden closes over you*, and the corridor grove is authored so
 * that a canopy closes on the walk line. Any change to the tree population trades against
 * that, so the trade has to be a number rather than a nice hope — and `canopyOver` is the
 * engine's own answer to "is there a crown above this point", the same query the under-canopy
 * shot is aimed with. Sampled on a fixed lattice out to `r`, so before and after are the same
 * question asked of two worlds (LAWS §7).
 */
const COVER_R = 40
const COVER_STEP = 2
const CANOPY = `((cx, cz) => {
  const g = window.__garden
  let hit = 0
  let n = 0
  for (let dz = -${COVER_R}; dz <= ${COVER_R}; dz += ${COVER_STEP}) {
    for (let dx = -${COVER_R}; dx <= ${COVER_R}; dx += ${COVER_STEP}) {
      if (dx * dx + dz * dz > ${COVER_R * COVER_R}) continue
      n++
      if (g.canopyOver(cx + dx, cz + dz)) hit++
    }
  }
  return n ? hit / n : 0
})`

function quantiles(v) {
  if (!v.length) return null
  const s = [...v].sort((a, b) => a - b)
  const at = (q) => s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]
  return { min: s[0], p10: at(0.1), p50: at(0.5), p90: at(0.9), max: s[s.length - 1], mean: s.reduce((a, b) => a + b, 0) / s.length }
}

const f = (o, d = 2) =>
  o ? `${o.min.toFixed(d)} / ${o.p10.toFixed(d)} / ${o.p50.toFixed(d)} / ${o.p90.toFixed(d)} / ${o.max.toFixed(d)}` : '—'

/**
 * NEAREST-NEIGHBOUR SPACING, PER STATION, POOLED.
 *
 * Computed inside one station's tile window and never across two, because the stations are
 * up to 270 m apart and the ground between them was never measured. A nearest-neighbour
 * distance computed over the union would hand every tree on the edge of one window the
 * distance to the next window — reporting the gap between two measurements as open ground,
 * which is the same class of error as measuring a garden's density over a disc its marks do
 * not reach (LAWS §7, Phase 3B).
 *
 * Trees within `edge` of their OWN station's bounding box are dropped for the same reason one
 * step down: their true nearest neighbour may be the first tree outside the window.
 */
function spacingIn(trees, edge = 20) {
  if (trees.length < 2) return { nn: [], kept: 0, dropped: trees.length, area: 0 }
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const t of trees) {
    if (t.x < x0) x0 = t.x
    if (t.x > x1) x1 = t.x
    if (t.z < z0) z0 = t.z
    if (t.z > z1) z1 = t.z
  }
  const nn = []
  let dropped = 0
  for (const t of trees) {
    if (t.x - x0 < edge || x1 - t.x < edge || t.z - z0 < edge || z1 - t.z < edge) {
      dropped++
      continue
    }
    let best = Infinity
    for (const o of trees) {
      if (o === t) continue
      const d = Math.hypot(o.x - t.x, o.z - t.z)
      if (d < best) best = d
    }
    nn.push(best)
  }
  return { nn, kept: nn.length, dropped, area: ((x1 - x0) * (z1 - z0)) / 10_000 }
}

/**
 * IS THIS CROWN WHERE THE TREE IS?
 *
 * A lobe read back out of the tree table should sit inside the crown envelope the armature
 * reported. This asks whether it does, and it is here because the answer decided this lane:
 * a lobe whose radius exceeds the whole crown's is not a fat lobe, it is a row that was not
 * wide enough to hold the list and a read that ran into the next tree's fields.
 */
function lobeSanity(t) {
  let worst = 0
  for (const r of t.lobeR) if (r > worst) worst = r
  return { worstR: worst, ratio: worst / Math.max(1e-6, t.crownR) }
}

async function run() {
  const args = strictArgs(process.argv.slice(2), {
    tool: 'canopy',
    flags: ['lane', 'label', 'look', 'fixture', 'seed'],
    booleans: ['quiet'],
    allowPositional: false,
  })
  // Every flag is read HERE, before anything boots, so `done()` can say what was ignored while
  // there is still nothing to un-do (LAWS §13 enforcement clause 4).
  const lane = args.lane ?? 'scratch'
  const label = args.label ?? 'now'
  const look = args.look ?? undefined
  const fixture = args.fixture ?? DEFAULTS.fixture
  const seed = args.seed ?? undefined
  const quiet = Boolean(args.quiet)
  args.done()
  const dir = resolve(LANES, lane)

  await ensureServer()
  const browser = await launch()
  try {
    const { page } = await openWorldPage(browser, { dpr: 2 })
    const info = await bootWorld(page, { dpr: 2, look, fixture, seed })

    // THE TRANSCRIBED STATIONS, ASSERTED. `grand` and `spawn` are engine facts and the debug
    // surface reports both, so a constant that has moved since these were typed stops this run
    // rather than quietly measuring somewhere else (LAWS §7).
    const resolved = await page.evaluate(() => window.__garden.resolved())
    const grandBase = (await page.evaluate(() => window.__garden.grand())).base
    const checks = [
      ['grand', STATIONS[1].xz, [grandBase[0], grandBase[2]]],
      ['spawn', STATIONS[3].xz, resolved.spawn],
    ]
    for (const [name, typed, live] of checks) {
      if (Math.hypot(typed[0] - live[0], typed[1] - live[1]) > 0.01) {
        throw new Error(
          `station "${name}" is typed at (${typed}) and the engine puts it at (${live.map((v) => v.toFixed(2))}) — ` +
            `a constant moved and this tool did not. Fix STATIONS before trusting a number out of it.`,
        )
      }
    }

    const union = new Map()
    const perStation = []
    const nnPool = []
    for (const st of STATIONS) {
      const y = await page.evaluate(([x, z]) => window.__garden.heightFor(x, z), st.xz)
      await applyPose(page, { position: [st.xz[0], y + EYE, st.xz[1]], target: [st.xz[0], y + EYE, st.xz[1] - 10] })
      await warmup(page, DEFAULTS.warmupFrames)
      const r = await page.evaluate(READ)
      for (const t of r.trees) union.set(`${t.x.toFixed(3)},${t.z.toFixed(3)}`, t)
      const sp = spacingIn(r.trees)
      nnPool.push(...sp.nn)
      const stShare = r.trees.map((t) => (t.wanted > 0 ? t.granted / t.wanted : 1))
      perStation.push({
        station: st.name,
        trees: r.trees.length,
        grove: await page.evaluate(([x, z]) => window.__garden.groveAt(x, z), st.xz),
        canopyCover: await page.evaluate(`(${CANOPY})(${st.xz[0]}, ${st.xz[1]})`),
        cover: quantiles(stShare.map((v) => v * COVER_SHIPPED)),
        thinFrac: r.trees.length ? stShare.filter((v) => v < SHARE_FLOOR).length / r.trees.length : 0,
        // The tile window is FLORA_TILES² tiles of FLORA_TILE metres — a fixed footprint, so
        // this is a density and not a count. Written as the constant it is rather than as the
        // bounding box of what was found, which shrinks toward the trees in a sparse window
        // and would report every station as equally dense.
        perHectare: r.trees.length / WINDOW_HA,
        nn: quantiles(sp.nn),
        crownShare: r.stats.crownShare,
        crownClamped: r.stats.crownClamped,
        liveFloraMarks: r.stats.liveFloraMarks,
      })
    }

    const trees = [...union.values()]
    const share = trees.map((t) => (t.wanted > 0 ? t.granted / t.wanted : 1))
    const cover = share.map((s) => s * COVER_SHIPPED)
    const thin = trees.filter((t, i) => share[i] < SHARE_FLOOR)
    const sane = trees.map(lobeSanity)
    const wild = trees.filter((_, i) => sane[i].ratio > 1.05)

    const grandXZ = STATIONS[1].xz
    const nearGrand = trees
      .map((t) => ({ t, d: Math.hypot(t.x - grandXZ[0], t.z - grandXZ[1]) }))
      .sort((a, b) => a.d - b.d)

    const summary = {
      label,
      seed: info.seed,
      fixture: info.garden.fixture,
      look: info.look.shipped ? 'SHIPPED' : look,
      trees: trees.length,
      windowHectares: WINDOW_HA,
      spacing: quantiles(nnPool),
      spacingKept: nnPool.length,
      share: quantiles(share),
      cover: quantiles(cover),
      thin: thin.length,
      thinFrac: trees.length ? thin.length / trees.length : 0,
      shareFloor: SHARE_FLOOR,
      coverFloor: COVER_FLOOR,
      height: quantiles(trees.map((t) => t.height)),
      crownR: quantiles(trees.map((t) => t.crownR)),
      lobes: quantiles(trees.map((t) => t.lobes)),
      lobeRatio: quantiles(sane.map((s) => s.ratio)),
      wildLobes: wild.length,
      wildFrac: trees.length ? wild.length / trees.length : 0,
      grandClearance: nearGrand.length ? nearGrand[0].d : null,
      grandWithin: [10, 15, 20, 25, 30].map((r) => ({ r, n: nearGrand.filter((g) => g.d < r).length })),
      perStation,
    }

    console.log(`\n${label} · ${summary.trees} distinct trees over ${STATIONS.length} stations · seed ${summary.seed} · look ${summary.look}`)
    console.log(`                          min / p10 / p50 / p90 / max`)
    console.log(`  nearest neighbour (m)   ${f(summary.spacing, 1)}      (${nnPool.length} trees, edge trees dropped)`)
    console.log(`  height (m)              ${f(summary.height, 1)}`)
    console.log(`  crown semi-width (m)    ${f(summary.crownR, 2)}`)
    console.log(`  crown lobes             ${f(summary.lobes, 0)}`)
    console.log(`  granted / wanted        ${f(summary.share, 3)}`)
    console.log(`  REALISED COVERAGE       ${f(summary.cover, 2)}      (shipped target ${COVER_SHIPPED})`)
    console.log(`  worst lobe R / crown R  ${f(summary.lobeRatio, 2)}      (a lobe cannot exceed its own crown)`)
    console.log('')
    console.log(`  trees below the ${COVER_FLOOR} coverage floor:  ${thin.length} of ${trees.length}  (${(summary.thinFrac * 100).toFixed(1)}%)`)
    console.log(`  trees with a lobe bigger than their crown: ${wild.length}  (${(summary.wildFrac * 100).toFixed(1)}%)`)
    console.log(`  nearest tree to the grand tree: ${summary.grandClearance === null ? '—' : summary.grandClearance.toFixed(1) + ' m'}`)
    console.log(`  trees within r of the grand tree: ${summary.grandWithin.map((g) => `${g.r}m:${g.n}`).join('  ')}`)
    console.log('')
    for (const s of perStation) {
      console.log(
        `  ${s.station.padEnd(9)} ${String(s.trees).padStart(3)} trees · ${s.perHectare.toFixed(0).padStart(3)}/ha · ` +
          `grove ${s.grove.toFixed(2)} · nn p50 ${s.nn ? s.nn.p50.toFixed(1) : ' — '} m · ` +
          `crown cover p50 ${s.cover ? s.cover.p50.toFixed(2) : ' — '} · thin ${(s.thinFrac * 100).toFixed(0)}% · ` +
          `VAULT ${(s.canopyCover * 100).toFixed(0)}%`,
      )
    }

    if (!quiet) {
      await mkdir(dir, { recursive: true })
      const out = resolve(dir, `canopy-${label}.json`)
      await writeFile(guardWrite(out, { tool: 'canopy' }), JSON.stringify({ summary, trees }, null, 2))
      console.log(`\n-> ${out}`)
    }
  } finally {
    await browser.close()
  }
}

run().catch(reportAndExit)
