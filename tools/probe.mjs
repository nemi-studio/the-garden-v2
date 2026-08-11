// probe.mjs — where should the witness wake up in THIS garden?
//
// Usage:  node tools/probe.mjs [--fixture <id>] [--corpus] [--radius 60] [--step 2]
//                              [--centre -200,148]
//
// Prints a spawn to paste into `src/world/fixtures.ts`.
//
// ── IT SEARCHES A NEIGHBOURHOOD, NOT THE WORLD, AND THAT IS THE DESIGN ───────
// The first version swept ±320 u and found genuinely better ground — density 1.0, dead
// level — three hundred metres from where the witness stands today. It was the wrong
// answer, and the reason is the CORRIDOR.
//
// `CORRIDOR_GROVE` is authored at (-193, 44) to sit about 65 u along the walk line from
// the authored spawn to the primary pole: the charter's canopy test is that a canopy closes
// overhead somewhere on a NATURAL WALKING LINE, and that grove is where it does. A spawn
// 300 u away is a spawn with no grove on its walk line, so it silently retires the vault
// test — the `grove-walk` and `under-canopy` poses would still render, aimed at a stand of
// trees the witness has no reason to be walking toward. That is precisely the failure mode
// `makeshots.mjs` exists to prevent, arriving through the back door.
//
// So the search is a neighbourhood of the corridor's foot, and the six fixtures all wake at
// the same end of the same walk. Which is also what makes the six contact sheets a
// comparison: same country, same corridor, same crest — only the garden differs.
//
// ── Why this is a tool and not a boot-time search ────────────────────────────
// The spawn is a PROBE RESULT, not a garden fact, so it is not in the schema (SCHEMA.md
// §6) — a gardener describing a garden does not choose a coordinate. But it is also not
// something the engine should re-derive on every boot: it costs a grid search, and more
// importantly a spawn that moved whenever a field constant was nudged would move all
// fourteen poses of every manifest derived from it. So it is computed once, deliberately,
// and written down — which is exactly how Phase 2's `[-200, 148]` came to exist.
//
// ── What "good" means here, in the words Phase 2 used ────────────────────────
// "The densest open point with the primary pole ahead of it." Four terms, and each one is
// a thing the witness's first frame needs:
//
//   · DENSE   — `densityAt`, because Phase 1's authored spawn landed in a bare patch and
//               the witness woke in the least interesting square metre of the garden.
//   · OPEN    — penalised by `groveAt`, because waking INSIDE a grove trades the vault for
//               a wall of trunks two metres away, and the corridor grove is meant to be
//               something you walk INTO.
//   · AHEAD   — the primary pole must be in front, so the first thing seen is where to go.
//               The rig faces it automatically; this makes sure there is a view of it.
//   · LEVEL   — a gentle slope. Standing on a 24° face at eye height puts a third of the
//               frame in dirt.
//
// The score is a product rather than a sum, so a candidate that fails any one term fails
// outright — "dense but inside a grove" and "open but bare" are both wrong answers, and a
// weighted sum would happily average them into a plausible one.

import { launch, openWorldPage, bootWorld, ensureServer, FIXTURES, DEFAULTS } from './boot.mjs'

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--corpus') args.corpus = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

async function probe(fixture, browser, { radius, step, centre }) {
  const opts = { fixture }
  const { ctx, page } = await openWorldPage(browser, opts)
  try {
    await bootWorld(page, opts)
    return await page.evaluate(
      ({ radius, step, centre }) => {
        const G = window.__garden
        const R = G.resolved()
        const pole = R.poles[0].position
        let best = null
        for (let dz = -radius; dz <= radius; dz += step) {
          for (let dx = -radius; dx <= radius; dx += step) {
            const x = centre[0] + dx
            const z = centre[1] + dz
            const density = G.densityAt(x, z)
            const grove = G.groveAt(x, z)
            // Slope from a central difference on the ONE height function. Cheap, and it is
            // the same surface the camera walks on — there is only one terrain (LAWS §4).
            const h = G.heightFor(x, z)
            const gx = (G.heightFor(x + 1, z) - G.heightFor(x - 1, z)) / 2
            const gz = (G.heightFor(x, z + 1) - G.heightFor(x, z - 1)) / 2
            const slope = Math.hypot(gx, gz)
            // Is the destination ahead of a witness standing here, and is it far enough
            // that walking toward it is a walk rather than an arrival?
            const dist = Math.hypot(pole[0] - x, pole[2] - z)
            const open = 1 - Math.min(1, grove / 0.35)
            const level = 1 - Math.min(1, slope / 0.28)
            const far = Math.min(1, dist / 700)
            // Stay at the foot of the authored corridor: a spawn with no grove on its walk
            // line quietly retires the vault test. See the header.
            const near = 1 - Math.min(1, Math.hypot(dx, dz) / (radius * 1.6))
            const score = density * open * level * far * near
            if (!best || score > best.score) {
              best = {
                x,
                z,
                score: +score.toFixed(4),
                density: +density.toFixed(3),
                grove: +grove.toFixed(3),
                slope: +slope.toFixed(3),
                y: +h.toFixed(3),
                poleDist: Math.round(dist),
                fromCentre: Math.round(Math.hypot(dx, dz)),
              }
            }
          }
        }
        /**
         * A WORLD WHERE NOTHING GROWS HAS NO DENSEST POINT, and the score being a product
         * makes that arrive as a flat zero rather than as a wrong answer with a plausible
         * number on it. `minimal` found exactly this: `cover: 'bare'` puts `densityAt`
         * near zero across the whole neighbourhood, every candidate scores 0, and the
         * search "wins" with whichever corner it happened to visit first — 85 u off the
         * corridor, on the steepest ground in the box.
         *
         * So it degrades to the corridor's foot and SAYS SO. That is the right answer for
         * the right reason: when the criterion has nothing to distinguish, the tie-break is
         * the composition, and the composition is the walk line.
         */
        if (!best || best.score <= 0) {
          const h = G.heightFor(centre[0], centre[1])
          return {
            best: {
              x: centre[0],
              z: centre[1],
              score: 0,
              density: +G.densityAt(centre[0], centre[1]).toFixed(3),
              grove: +G.groveAt(centre[0], centre[1]).toFixed(3),
              slope: 0,
              y: +h.toFixed(3),
              poleDist: Math.round(Math.hypot(pole[0] - centre[0], pole[2] - centre[1])),
              fromCentre: 0,
              degenerate: true,
            },
            current: R.spawn,
          }
        }
        return { best, current: R.spawn }
      },
      { radius, step, centre },
    )
  } finally {
    await ctx.close()
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const radius = args.radius != null ? Number(args.radius) : 60
  const step = args.step != null ? Number(args.step) : 2
  // The foot of the authored walk corridor. Not a magic number — it is Phase 2's spawn,
  // and CORRIDOR_GROVE was placed 65 u along the line from here to the primary pole.
  const centre = (args.centre ?? '-200,148').split(',').map(Number)
  const wanted = args.corpus ? FIXTURES : [args.fixture ?? DEFAULTS.fixture]

  await ensureServer()
  const browser = await launch()
  try {
    for (const f of wanted) {
      const { best, current } = await probe(f, browser, { radius, step, centre })
      const moved = best.x !== current[0] || best.z !== current[1]
      console.log(
        `${f.padEnd(14)} spawn: [${best.x}, ${best.z}]` +
          `  density ${best.density} grove ${best.grove} slope ${best.slope} ground ${best.y} pole ${best.poleDist}u corridor ${best.fromCentre}u` +
          (best.degenerate ? '  ⚠ NOTHING GROWS HERE — degraded to the corridor foot' : '') +
          (moved ? `   (recorded: [${current[0]}, ${current[1]}])` : '   (matches what is recorded)'),
      )
    }
  } finally {
    await browser.close()
  }
  console.log('\nPaste into src/world/fixtures.ts. The spawn is a probe result, not a garden fact.')
}

await main()
