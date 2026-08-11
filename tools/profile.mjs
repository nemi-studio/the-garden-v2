// profile.mjs — frame-time distribution at real device pixel ratio on a real GPU clock.
//
// Usage:  node tools/profile.mjs [--shot pole-wide] [--frames 600] [--dpr 2] [--static] [--json]
//                                 [--fixture <id>] [--t 780] [--look ...]
//   e.g.  node tools/profile.mjs --shot orbit-high --frames 900
//
// Reports the DISTRIBUTION (p50/p95/p99 + worst), not a mean, plus long-task attribution
// and JS-heap growth BOTH GROSS AND RETAINED — the second measured after a forced
// collection, which is the v1-lane debt this pass finally pays. A gross figure alone
// cannot tell a garbage rate from a leak, and Phase 2.6 reported "~10 MB across a run"
// with an instrument that could not distinguish the two.
//
// ── Why it WALKS by default ──────────────────────────────────────────────────
// A profiler that holds a frozen pose measures a lie about this engine. The two most
// expensive things it does — re-centring the 21.7k-vertex ground mesh and re-tiling the
// ground-dust field — are triggered by the WITNESS MOVING and never happen at all in a
// static frame. So the default run enters first person, walks forward at sprint speed
// for the whole measurement window, and eats every re-centre that implies. `--static`
// gives the frozen-pose number for comparison; the difference between them IS the
// re-centre cost, and BASELINE-V2.md reports both.
//
// Opts into the wall clock via `?realtime=1` — the one job the fixed-step pump can't do.

import { launch, openWorldPage, bootWorld, applyPose, applyTime, loadShots, ensureServer, DEFAULTS } from './boot.mjs'

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') args.json = true
    else if (a === '--static') args.static = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

/** In-page measurement: record `frames` rAF deltas + long-task entries, then reduce. */
function measureInPage(frames) {
  return new Promise((res) => {
    const deltas = new Float64Array(frames)
    const cpu = new Float64Array(frames)
    let i = 0
    let last = performance.now()
    const longtasks = []
    let obs = null
    try {
      obs = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          const attr = (e.attribution || []).map((a) => a.name || a.containerType || 'unknown')
          longtasks.push({ start: e.startTime, dur: e.duration, attr })
        }
      })
      obs.observe({ entryTypes: ['longtask'] })
    } catch {}
    /**
     * RETAINED HEAP, by forced collection — owed from the v1 lane and finally paid.
     *
     * `usedJSHeapSize` on its own is GROSS: it counts everything allocated since the last
     * collection, so a run that allocates 40 MB of short-lived scratch and frees all of it
     * reports the same growth as a run that leaks 40 MB. Phase 2.6 reported "heap grows
     * ~10 MB across a run" and named the flora tile build as the suspect, which is a
     * hypothesis the instrument could not actually distinguish from ordinary churn.
     *
     * Collecting first makes the two separable: GROSS is what the allocator saw, RETAINED
     * is what survived. A retained growth near zero with a large gross growth is a garbage
     * rate, which is a frame-time problem; a retained growth that tracks the gross one is a
     * leak, which is a different bug with a different fix.
     *
     * `window.gc` needs `--js-flags=--expose-gc`; without it this degrades to the gross
     * number and SAYS SO rather than quietly reporting the same figure twice.
     */
    const canGc = typeof window.gc === 'function'
    const collect = () => {
      if (!canGc) return
      // Twice: the first pass can resurrect through finalisation, and a second gives the
      // scavenger a chance to promote and then free.
      window.gc()
      window.gc()
    }
    const heapNow = () => (performance.memory ? performance.memory.usedJSHeapSize : null)
    collect()
    const retained0 = heapNow()
    const mem0 = heapNow()
    const rebuilds0 = window.__garden.info().stats.rebuilds
    const markRebuilds0 = window.__garden.info().stats.markRebuilds
    const tick = (now) => {
      cpu[i] = window.__garden.cpuMs()
      deltas[i++] = now - last
      last = now
      if (i < frames) {
        requestAnimationFrame(tick)
        return
      }
      if (obs) obs.disconnect()
      const mem1 = heapNow()
      collect()
      const retained1 = heapNow()
      const arr = Array.from(deltas.subarray(1)).sort((a, b) => a - b)
      const cpuArr = Array.from(cpu.subarray(1)).sort((a, b) => a - b)
      const n = arr.length
      const pct = (p) => arr[Math.min(n - 1, Math.floor(n * p))]
      const cpuPct = (p) => cpuArr[Math.min(cpuArr.length - 1, Math.floor(cpuArr.length * p))]
      const mean = arr.reduce((s, v) => s + v, 0) / n
      const over = (t) => arr.filter((v) => v > t).length
      res({
        frames: n,
        meanMs: mean,
        p50Ms: pct(0.5),
        p95Ms: pct(0.95),
        p99Ms: pct(0.99),
        worstMs: arr[n - 1],
        fpsFromP50: 1000 / pct(0.5),
        cpuP50Ms: cpuPct(0.5),
        cpuP95Ms: cpuPct(0.95),
        cpuP99Ms: cpuPct(0.99),
        cpuWorstMs: cpuArr[cpuArr.length - 1],
        framesOver16_7: over(16.7),
        framesOver33_3: over(33.3),
        terrainRebuilds: window.__garden.info().stats.rebuilds - rebuilds0,
        markRebuilds: window.__garden.info().stats.markRebuilds - markRebuilds0,
        longTasks: {
          count: longtasks.length,
          totalMs: longtasks.reduce((s, t) => s + t.dur, 0),
          maxMs: longtasks.reduce((m, t) => Math.max(m, t.dur), 0),
        },
        heapMB:
          mem1 != null
            ? {
                start: +(mem0 / 1048576).toFixed(1),
                end: +(mem1 / 1048576).toFixed(1),
                growth: +((mem1 - mem0) / 1048576).toFixed(1),
              }
            : null,
        retainedMB:
          canGc && retained1 != null
            ? {
                start: +(retained0 / 1048576).toFixed(1),
                end: +(retained1 / 1048576).toFixed(1),
                growth: +((retained1 - retained0) / 1048576).toFixed(1),
              }
            : null,
        gcAvailable: canGc,
      })
    }
    requestAnimationFrame(tick)
  })
}

export async function profile({
  shot = 'grove-walk',
  frames = 600,
  dpr,
  walk = true,
  t = null,
  look = null,
  fixture = DEFAULTS.fixture,
  tend = null,
  // PAINT PROOFING. `stage` names the swatch test card instead of a garden and carries its
  // own shot manifest; `paint` is the lever string. Both default to absent, so every
  // invocation of this tool that predates that lane profiles exactly what it profiled before
  // — which is the same reason `--look` defaults to the shipped build, one flag over.
  stage = null,
  paint = null,
} = {}) {
  const manifest = await loadShots(stage ?? fixture)
  const shotDef = manifest.shots.find((s) => s.name === shot)
  if (!shotDef) throw new Error(`unknown shot "${shot}"`)
  const d = manifest.meta?.defaults ?? {}
  // `--look` was documented in tools/README from Phase 2.5 ("any tool here accepts
  // --look") and was never wired up here, so every attempt to price a look-dev knob
  // silently profiled the shipped build instead and reported a plausible number. Phase 2.6
  // needed exactly that measurement — which of the four refinements the CPU cost came from
  // — and got three identical answers before noticing.
  const opts = { realtime: true, dpr: dpr != null ? Number(dpr) : (d.dpr ?? DEFAULTS.dpr), look, fixture, stage, paint }

  await ensureServer()
  // The two flags the retained-heap measurement needs. Only this tool takes them, so the
  // flag list that renders a gated frame is unchanged (see `launch`).
  const browser = await launch({
    // THE ONE TOOL THAT STAYS HEADED, and the reason is the measurement rather than habit.
    // The 2026-08-08 headless evidence is about PIXELS — 24 frames byte-identical at
    // tolerance 0 — and this tool does not measure pixels. It measures frame cost and
    // retained heap against a real compositor and a real present path, and nothing has
    // shown that those numbers survive the switch. Adopting headless here would be
    // extending a claim past what was tested (LAWS §7).
    headless: false,
    extraArgs: ['--js-flags=--expose-gc', '--enable-precise-memory-info'],
  })
  try {
    const { page } = await openWorldPage(browser, opts)
    const info = await bootWorld(page, opts)
    await applyPose(page, { ...shotDef.camera })
    // Time is NOT pinned by default here: the profiler measures the live world, and the
    // long dusk is part of what it costs. Pin it with --t to price a specific endpoint.
    if (t != null) await applyTime(page, Number(t))
    if (walk) {
      // Hand the pose back to the first-person controller and walk into the world.
      await page.evaluate(() => {
        window.__garden.setMode('fp')
        window.__garden.setInput({ forward: 1, sprint: true })
      })
    }
    await page.waitForTimeout(700) // let the real loop settle before measuring

    /**
     * ── PHASE 4 · MEASURING A WORLD THAT IS CHANGING ─────────────────────────
     *
     * The brief's perf gate is *p95 ≤ 16.7 ms DURING a worst-case transition in the densest
     * grove*, and it names the risk: two partial worlds alive at once.
     *
     * TENDING.md §4.2 predicted it is not a risk, because two gardens on one seed share
     * every mark position — so the union of two gardens fits inside one garden's buffers.
     * A prediction is not a measurement, and this is the measurement.
     *
     * The transition is started HERE, immediately before the window opens, and the window is
     * sized to outlast it: what is being priced is the whole of it — the burst of tile
     * rebuilds the wave schedules, the two extra instanced buffers uploaded every frame, and
     * the two `mix`es every mark now runs. The witness keeps walking throughout, because a
     * transition measured from a frozen pose would miss the re-centre it collides with.
     */
    if (tend) {
      await page.evaluate((schema) => {
        window.__garden.tend(schema)
      }, tend)
    }

    const result = await page.evaluate(measureInPage, Number(frames))
    const after = await page.evaluate(() => window.__garden.info())
    const tendState = tend ? await page.evaluate(() => window.__garden.tending()) : null
    return { shot, fixture: stage ?? fixture, walking: walk, tending: tendState, look: look ?? '(shipped)', paint: after.paint?.label || '(none)', shipped: after.look?.shipped !== false, dpr: info.dpr, size: info.size, stats: after.stats, t: after.t, ...result }
  } finally {
    await browser.close()
  }
}

function summarize(r) {
  const lt = r.longTasks
  return [
    `${r.shot} · ${r.fixture} · ${r.walking ? 'WALKING' : 'static pose'} · ${r.size.join('×')} @ dpr ${r.dpr} · t ${r.t.toFixed(0)}s${r.shipped ? '' : ` · look ${r.look} · paint ${r.paint}`}`,
    `${(r.stats.terrainTris + r.stats.markTris).toLocaleString()} tris · ${(r.stats.groundMarks + r.stats.floraMarks).toLocaleString()} marks · ${r.stats.drawCalls} draw calls`,
    r.tending
      ? `TENDING · character ${r.tending.shape.character} · window ${r.tending.shape.duration.toFixed(2)}s · reach ${Object.entries(r.tending.reach).filter(([, v]) => v).map(([k]) => k).join(',') || 'none'} · marks alive in EITHER garden ${r.stats.liveUnion?.toLocaleString() ?? '?'} · schedule behind ${r.tending.behind} frame(s)`
      : '',
    `frame p50/p95/p99 ${r.p50Ms.toFixed(1)}/${r.p95Ms.toFixed(1)}/${r.p99Ms.toFixed(1)}ms · worst ${r.worstMs.toFixed(1)}ms · ~${r.fpsFromP50.toFixed(0)}fps`,
    `cpu   p50/p95/p99 ${r.cpuP50Ms.toFixed(2)}/${r.cpuP95Ms.toFixed(2)}/${r.cpuP99Ms.toFixed(2)}ms · worst ${r.cpuWorstMs.toFixed(2)}ms  (frame deltas above are VSYNC-BOUND; this is the real headroom)`,
    `hitches >16.7ms:${r.framesOver16_7} >33.3ms:${r.framesOver33_3} · terrain re-centres ${r.terrainRebuilds} · mark re-tiles ${r.markRebuilds} · longtasks ${lt.count} (${lt.totalMs.toFixed(0)}ms, max ${lt.maxMs.toFixed(0)}ms)`,
    // GROSS is what the allocator saw; RETAINED is what survived a forced collection.
    // Reported side by side because the pair is what tells a garbage RATE (a frame-time
    // problem) apart from a LEAK (a different bug with a different fix). See measureInPage.
    r.heapMB
      ? `heap gross ${r.heapMB.start}->${r.heapMB.end}MB (${r.heapMB.growth >= 0 ? '+' : ''}${r.heapMB.growth})` +
        (r.retainedMB
          ? ` · RETAINED ${r.retainedMB.start}->${r.retainedMB.end}MB (${r.retainedMB.growth >= 0 ? '+' : ''}${r.retainedMB.growth}, after forced GC)`
          : ' · retained UNMEASURED (no window.gc — relaunch with --js-flags=--expose-gc)')
      : '',
  ]
    .filter(Boolean)
    .join('\n  ')
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2))
  /**
   * `--tend <id>` prices a REVISION FROM THE TEND CORPUS rather than a schema typed on the
   * command line, so what is measured is a transition somebody actually asked for.
   */
  let tendSchema = null
  if (args.tend) {
    const { resolve: rr } = await import('node:path')
    const ROOT = rr(new URL('..', import.meta.url).pathname)
    const { validateSchema } = await import(rr(ROOT, 'src/world/validation.ts'))
    const { applyGardenFloor } = await import(rr(ROOT, 'src/world/floor.ts'))
    const { applyPatch, patchFromChanges } = await import(rr(ROOT, 'src/world/patch.ts'))
    const { RECORDINGS, TEND_RECORDINGS, answerOf, patchOf } = await import(rr(ROOT, 'tests/gardener/mock.ts'))
    const { TENDS } = await import(rr(ROOT, 'tests/gardener/tends.ts'))
    const t = TENDS.find((x) => x.id === args.tend)
    if (!t) throw new Error(`unknown tend "${args.tend}"`)
    const settle = (raw, d) => applyGardenFloor(validateSchema({ ...raw, schemaVersion: 1 }, d).schema).schema
    /**
     * The base is the garden the sentence was actually said TO, from the generation corpus —
     * not the fixture being profiled. Applying a recorded patch to a different garden would
     * measure a revision nobody made, and the point of pricing a transition is to price one
     * somebody could cause.
     *
     * `--fixture` still chooses which world is BOOTED, so the transition runs in the densest
     * grove; the pair of schemas is what the corpus says it is.
     */
    const baseId = 'garden' in t.base ? t.base.garden : null
    if (!baseId) throw new Error(`--tend ${args.tend} is based on another tend; profile a first-order one`)
    const base = settle(answerOf(RECORDINGS.get(baseId)))
    tendSchema = settle(applyPatch(base, patchFromChanges(patchOf(TEND_RECORDINGS.get(args.tend)))), base)
  }
  const r = await profile({ shot: args.shot, frames: args.frames, dpr: args.dpr, walk: !args.static, t: args.t, look: args.look ?? null, fixture: args.fixture ?? DEFAULTS.fixture, tend: tendSchema, stage: args.stage ?? null, paint: args.paint ?? null })
  if (args.json) console.log(JSON.stringify(r, null, 2))
  else console.log(summarize(r))
}
