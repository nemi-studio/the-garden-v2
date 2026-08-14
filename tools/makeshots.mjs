// makeshots.mjs — regenerate tools/shots.json from the LIVE world.
//
// Usage:  node tools/makeshots.mjs [--fixture <id>] [--out <path>] [--corpus]
//
// Camera poses are DERIVED, not guessed. Every eye-level shot resolves its height
// against `heightFor`; the crest and valley shots find the actual extrema of the walkable
// corridor; the under-canopy shot asks `bestCanopySpot` where the canopy actually is.
//
// This exists because Phase 2 made the shot list falsifiable in a new way. A manifest of
// hand-typed coordinates silently stops testing what it claims the moment the seed, the
// spawn or the grove field moves — the under-canopy shot would still render, just with no
// canopy in it, and the contact sheet would look fine. Deriving the poses means the shot
// list breaks loudly instead of quietly.
//
// ── PHASE 3A · ONE MANIFEST PER FIXTURE ──────────────────────────────────────
// The same argument, one level up. A garden description moves the spawn, the poles and the
// canopy, so a corpus of six worlds sharing one hand-copied shot list would be six sheets
// of poses aimed at the authored world's furniture. Every fixture derives its own.
//
// The three things that are NOT re-derived per fixture are the ones that belong to the
// SEED rather than to the garden: the corridor search box, the corridor grove's centre, and
// the terrain under both. All six fixtures share `WORLD_SEED`, so the crest and the valley
// of the walk corridor are literally the same points of land in all six — which is the
// whole reason the corpus shares a seed (see `src/world/fixtures.ts`).

import { writeFile, mkdir } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, openWorldPage, bootWorld, applyPose, ensureServer, shotsPathFor, FIXTURES, DEFAULTS } from './boot.mjs'
import { reportAndExit } from './evidence.mjs'
import { join } from 'node:path'

const { T_SETTLE } = await import(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'world', 'config.ts')
)

const __dirname = dirname(fileURLToPath(import.meta.url))

const EYE = 1.62

/** A target `dist` units from `eye` toward `to`, raised by `lift`. */
function aim(eye, to, dist, lift) {
  const d = [to[0] - eye[0], to[2] - eye[2]]
  const len = Math.hypot(d[0], d[1]) || 1
  return [
    +(eye[0] + (d[0] / len) * dist).toFixed(2),
    +(eye[1] + lift).toFixed(2),
    +(eye[2] + (d[1] / len) * dist).toFixed(2),
  ]
}

async function makeshots(fixture, browser) {
  const opts = { fixture }
  let probe
  let resolved
  {
    const { ctx, page } = await openWorldPage(browser, opts)
    try {
    await bootWorld(page, opts)
    resolved = await page.evaluate(() => ({
      ...window.__garden.resolved(),
      schema: window.__garden.schema(),
    }))
    // Stand in the corridor grove first so its tiles are loaded before we ask about crowns.
    await applyPose(page, { position: [-193, 8, 44], target: [-193, 8, 20], fov: 60 })
    probe = await page.evaluate(
      ({ spawn }) => {
        const G = window.__garden
        const canopy = G.bestCanopySpot(-193, 44, 26)
        // THE CROWN THE VAULT SHOT IS ACTUALLY UNDER. Phase 2 aimed the up-shot along a
        // hand-picked bearing (-1, +26, -7) from wherever `bestCanopySpot` landed, which
        // was fine while the canopy was a uniform field of 3 m crowns — any bearing found
        // one. With a 13 m grand crown overhead it stopped being fine: the offset pointed
        // at the sky BESIDE the vault, and the shot went on rendering perfectly while
        // testing nothing. Asking `canopyOver` which crown is over this spot is the same
        // move `bestCanopySpot` already is (LAWS §7): derive the pose, do not type it.
        const over = G.canopyOver(canopy.x, canopy.z)
        // Crest and bowl of the corridor the witness actually walks.
        let crest = null
        let bowl = null
        for (let z = -60; z <= 200; z += 2) {
          for (let x = -300; x <= -80; x += 2) {
            const y = G.heightFor(x, z)
            if (!crest || y > crest.y) crest = { x, z, y: +y.toFixed(3) }
            if (!bowl || y < bowl.y) bowl = { x, z, y: +y.toFixed(3) }
          }
        }
        return {
          spawnY: +G.heightFor(spawn[0], spawn[1]).toFixed(3),
          spawnDensity: +G.densityAt(spawn[0], spawn[1]).toFixed(3),
          canopy: { x: canopy.x, z: canopy.z, cover: +canopy.cover.toFixed(2), y: +G.heightFor(canopy.x, canopy.z).toFixed(3) },
          over: over
            ? { x: +over.x.toFixed(2), y: +over.y.toFixed(2), z: +over.z.toFixed(2), r: +over.r.toFixed(2) }
            : null,
          crest,
          bowl,
          groveEntry: { x: -193, z: 70, y: +G.heightFor(-193, 70).toFixed(3) },
        }
      },
      { spawn: resolved.spawn },
    )
    } finally {
      await ctx.close()
    }
  }

  const SPAWN = resolved.spawn
  /**
   * The poles as this garden actually resolved them: the schema chose the count, the
   * bearing and the colour; the rank chose the rest. Reading them back rather than
   * re-deriving them is the same discipline as asking `canopyOver` where the canopy is.
   *
   * WHERE A RUMOUR IS MISSING, THE SHOT STILL HAS TO BE A TEST. A one-pole garden with
   * both "rumour" shots re-aimed at the primary would produce two more pole-facing frames
   * and quietly retire the anti-pole category — which is the exact failure Phase 2 fixed by
   * ADDING poles, met from the other direction. So a missing rank-1 aims at the cross-light
   * bearing and a missing rank-2 aims at the primary's antipode: bearings with nothing
   * luminous in them, which is what those frames are for.
   */
  const antipode = (p) => [-p[0], p[1], -p[2]]
  const POLES = {
    primary: resolved.poles[0].position,
    east: (resolved.poles[1] && resolved.poles[1].position) || resolved.crossLight.position,
    south: (resolved.poles[2] && resolved.poles[2].position) || antipode(resolved.poles[0].position),
  }
  const rumours = resolved.poles.length - 1

  const sEye = [SPAWN[0], +(probe.spawnY + EYE).toFixed(3), SPAWN[1]]
  const kneelEye = [SPAWN[0], +(probe.spawnY + 0.72).toFixed(3), SPAWN[1]]
  const crestEye = [probe.crest.x, +(probe.crest.y + EYE).toFixed(3), probe.crest.z]
  const bowlEye = [probe.bowl.x, +(probe.bowl.y + EYE).toFixed(3), probe.bowl.z]
  const canopyEye = [probe.canopy.x, +(probe.canopy.y + EYE).toFixed(3), probe.canopy.z]
  const groveEye = [probe.groveEntry.x, +(probe.groveEntry.y + EYE).toFixed(3), probe.groveEntry.z]

  const shots = [
    {
      name: 'pole-wide',
      group: 'the light poles',
      description:
        'The signature shot. Standing at spawn at eye height, facing the primary destination across the meadow. The frame LOOK.md §3\'s bright-pole spread target is measured against, at both ends of the long dusk.',
      camera: { position: sEye, target: aim(sEye, POLES.primary, 320, 22), fov: 46 },
    },
    {
      name: 'east-rumour-wide',
      group: 'the light poles',
      description:
        rumours >= 1
          ? 'The same stance turned toward the second pole. In Phase 1 this bearing was "anti-pole" and had nothing in it; Phase 2 Part D retired that category.'
          : 'This garden has only one pole, so this bearing is genuinely EMPTY — aimed along the cross-light with nothing luminous in it. The hardest frame in the set for mid-tone mass, and the honest one.',
      camera: { position: sEye, target: aim(sEye, POLES.east, 320, 20), fov: 46 },
    },
    {
      name: 'south-rumour-wide',
      group: 'the light poles',
      description:
        rumours >= 2
          ? 'Turned to the third pole behind the witness — the exact bearing Phase 1 measured at p50 47 with a bright-pole spread of 41. The hierarchy test: this must carry pull without competing with the primary.'
          : "Turned to the primary's ANTIPODE — the emptiest bearing this garden has. Nothing to catch the light; what holds the frame is the marks and the air.",
      camera: { position: sEye, target: aim(sEye, POLES.south, 320, 20), fov: 46 },
    },
    {
      name: 'kneel-marks',
      group: 'the mark read',
      description:
        'THE FIRST-PERSON MARK READ, at ~1 m, and THE LUMINOUS-MARKS PROOF. Kneeling in the meadow the witness wakes up in (region density 0.83), looking along the ground toward -X — the one bearing with NO pole in it (primary is -Z, east is +X, south is +Z). If this frame holds its mid-tone mass, the marks are carrying their own light; if it only held it while the primary pole was in shot, the test was never testing anything.',
      camera: { position: kneelEye, target: [kneelEye[0] - 3.8, +(probe.spawnY + 0.2).toFixed(3), kneelEye[2] + 0.6], fov: 42 },
    },
    {
      name: 'under-canopy',
      group: 'the vault',
      description:
        'THE VAULT TEST. Standing under the densest canopy in the corridor grove (found by bestCanopySpot, cover ' +
        probe.canopy.cover +
        '), looking up INTO the crown that is actually overhead (found by canopyOver' +
        (probe.over ? `, r ${probe.over.r} at y ${probe.over.y}` : '') +
        '). Canopy must close against sky.',
      camera: {
        position: canopyEye,
        target: probe.over
          ? [probe.over.x, +(probe.over.y + 5).toFixed(2), probe.over.z]
          : [canopyEye[0] - 1, +(canopyEye[1] + 26).toFixed(2), canopyEye[2] - 7],
        fov: 82,
      },
    },
    {
      name: 'grove-walk',
      group: 'the vault',
      description:
        'The walking line into the corridor grove, primary pole beyond the trunks. Also the profiler\'s route: this is the densest content the engine has to carry while moving.',
      camera: { position: groveEye, target: aim(groveEye, POLES.primary, 90, 4.5), fov: 60 },
    },
    {
      name: 'horizon-grazing',
      group: 'no rim',
      description:
        'Camera dropped near the ground and aimed flat along it, so the vanishing line runs across the middle of the frame at maximum magnification. The hardest test of the seam between ground haze and sky.',
      camera: {
        position: [sEye[0], +(probe.spawnY + 0.38).toFixed(3), sEye[2]],
        target: aim([sEye[0], probe.spawnY + 0.38, sEye[2]], POLES.primary, 400, 2.4),
        fov: 52,
      },
    },
    {
      name: 'crest',
      group: 'terrain',
      description:
        'From the high point of the walk corridor at eye height. Height-aware haze means a crest sees further than a valley — this and valley-floor are the pair that shows it.',
      camera: { position: crestEye, target: aim(crestEye, POLES.primary, 380, 14), fov: 44 },
    },
    {
      name: 'valley-floor',
      group: 'terrain',
      description:
        'From the lowest point of the corridor, hills closing on both sides. Denser air at low altitude: the far ground dissolves nearer than it does from the crest.',
      camera: { position: bowlEye, target: aim(bowlEye, POLES.primary, 380, 12), fov: 50 },
    },
    {
      name: 'sky-up',
      group: 'the sky',
      description:
        'Sky-dominant. Tilted up off the horizon into the gradient and the starfield, with only a sliver of ground. Reads the sky as a VOLUME — and, at t = T_SETTLE, reads the starfield\'s grown population.',
      camera: { position: sEye, target: [sEye[0] - 20, +(sEye[1] + 300).toFixed(2), sEye[2] - 60], fov: 60 },
    },
    {
      name: 'ground-detail',
      group: 'one substance',
      description:
        'Low over the ground looking down the slope, also aimed off every pole: ground marks, ground dust and the region field together. The same particulate implementation as the starfield, at the other end of the horizon. The second near-field frame the luminous-marks claim is measured on.',
      camera: {
        position: [sEye[0], +(probe.spawnY + 1.1).toFixed(3), sEye[2]],
        target: [sEye[0] - 14, +(probe.spawnY + 0.3).toFixed(3), sEye[2] + 5],
        fov: 40,
      },
    },
    {
      name: 'dusk-band',
      group: 'the sky',
      description:
        'Turned ~35° off the primary so the horizon band, not a pole, is the subject: the long gradient from ground haze up through the horizon into the deep sky.',
      camera: { position: [sEye[0], +(probe.spawnY + 2.2).toFixed(3), sEye[2]], target: [sEye[0] - 420, +(probe.spawnY + 30).toFixed(2), sEye[2] - 390], fov: 56 },
    },
    {
      name: 'star-field',
      group: 'one substance',
      description:
        'Up and away from every pole, into the deepest part of the sky, where the power-law brightness of the substance carries the frame alone. The clearest read of the dusk→night population growth.',
      camera: { position: sEye, target: [sEye[0] + 200, +(sEye[1] + 420).toFixed(2), sEye[2] + 460], fov: 58 },
    },
    {
      name: 'orbit-high',
      group: 'no rim',
      description:
        'The debug orbit register, high above the ground looking down and out. THE RIM TEST: from altitude the ground mesh\'s outer edge sits furthest below the vanishing line, so a world edge shows here first.',
      camera: { position: [sEye[0] + 40, 74, sEye[2] + 92], target: [sEye[0] - 60, 0, sEye[2] - 368], fov: 40 },
    },
  ]

  const manifest = {
    meta: {
      about:
        'Named-shot manifest for the v2 garden. ONE world — seed "the-garden-v2" — viewed from fourteen fixed camera poses at TWO pinned times: t = 0 (dusk, entry) and t = T_SETTLE (deep night). Nothing varies between shots but the camera and t, so any pixel delta between two runs of a shot at the same t is a render change and nothing else.',
      generated:
        'DERIVED FROM THE LIVE WORLD by tools/makeshots.mjs — heights resolved against heightFor, crest/valley found by search, the under-canopy pose found by bestCanopySpot. Re-run it after any change to the terrain, the spawn or the grove field.',
      fixture,
      /** The DESCRIPTION this world was grown from, and the numbers it resolved to. A
       *  manifest that could not say which garden it aims at is a manifest that will one
       *  day be pointed at a different one. */
      schema: resolved.schema,
      resolved: { spawn: resolved.spawn, poles: resolved.poles, species: resolved.species, field: resolved.field, grand: resolved.grand, air: resolved.air },
      world: `Spawn ${SPAWN[0]}, ${SPAWN[1]} (ground ${probe.spawnY}, region density ${probe.spawnDensity}). Corridor grove authored at -193, 44 on the spawn→primary walk line; densest canopy at ${probe.canopy.x}, ${probe.canopy.z} (cover ${probe.canopy.cover}). Corridor crest ${probe.crest.x}, ${probe.crest.z} (y ${probe.crest.y}); valley floor ${probe.bowl.x}, ${probe.bowl.z} (y ${probe.bowl.y}). Poles: ${resolved.poles.map((p) => `${p.name} [${p.position.join(',')}] ${p.haloHex}`).join(', ')}.`,
      defaults: { dpr: 2, fov: 46, warmupFrames: 12 },
      // THE NIGHT ENDPOINT, IMPORTED. It was `780` here, in `boot.mjs`'s fallback, in
      // `src/export/film.ts` and in `tools/film.mjs` — one fact in four files, and the canopy
      // lane moved it. A manifest that pinned a stale endpoint would keep measuring "night" at
      // a `t` past the end of the evening, correctly and forever.
      times: { dusk: 0, night: T_SETTLE },
      targets: {
        'dusk (t=0)': 'midtone >= 30% in wides, p50 >= 55, bright-spread >= 120 pole-facing, clip-blk <= 0.5%',
        'night (t=T_SETTLE)':
          'the ref-05 conditional — midtone MAY fall below 30%, but ONLY if bright-spread >= 160 in pole-facing wides, stars visibly strengthened, clip-blk still <= 0.5%',
        'near-field': 'kneel-marks and ground-detail must hold midtone >= 30% at t=0 WITHOUT the primary pole in frame — the luminous-marks proof',
      },
    },
    shots,
  }

  const out = resolve(
    process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : shotsPathFor(fixture),
  )
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, JSON.stringify(manifest, null, 2) + '\n')
  console.log(`✓ ${fixture.padEnd(14)} ${shots.length} shots -> ${out}`)
  console.log(`  spawn ${SPAWN[0]}, ${SPAWN[1]} · ground ${probe.spawnY} · density ${probe.spawnDensity}`)
  console.log(`  canopy ${probe.canopy.x}, ${probe.canopy.z} cover ${probe.canopy.cover}${probe.over ? '' : '  ⚠ NO CROWN OVERHEAD — the vault shot has nothing to test'}`)
  console.log(`  crest ${probe.crest.x}, ${probe.crest.z} y ${probe.crest.y} · valley ${probe.bowl.x}, ${probe.bowl.z} y ${probe.bowl.y}`)
}

async function main() {
  const argv = process.argv.slice(2)
  const wanted = argv.includes('--corpus')
    ? FIXTURES
    : [argv.includes('--fixture') ? argv[argv.indexOf('--fixture') + 1] : DEFAULTS.fixture]
  await ensureServer()
  const browser = await launch()
  try {
    for (const f of wanted) await makeshots(f, browser)
  } finally {
    await browser.close()
  }
}

await main().catch(reportAndExit)
