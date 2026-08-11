// swatch.mjs — THE PAINT-PROOFING HARNESS. Look-dev only; nothing here can ship anything.
//
// Usage:
//   node tools/swatch.mjs --makeshots                 derive the four poses from the live stage
//   node tools/swatch.mjs --paint ramp:mid            capture all four poses at one setting
//   node tools/swatch.mjs --paint ramp:mid --shots crown-fill,sky-band      ← SCOPED
//   node tools/swatch.mjs --lever ramp                one lever's sheet: 4 poses × OFF+3 stops
//   node tools/swatch.mjs --combos                    the combination sheet
//   node tools/swatch.mjs --all                       every lever sheet, then the combos
//   node tools/swatch.mjs --verify [--paint <spec>]   swatch determinism at one setting
//   node tools/swatch.mjs --urls                      every live-walk URL, nothing rendered
//
// ── WHAT THIS TOOL IS FOR ────────────────────────────────────────────────────
//
// Five painterly levers are being AUDITIONED, not adopted. Every one of them lives behind
// `?paint=` and defaults to off, so the product, the six-fixture corpus, every gate and the
// current identity evidence are exactly what they were (see `src/paint.ts`). What this file
// does is put each lever's three stops beside the OFF reference on one sheet, on a stage
// built to isolate what the lever acts on, so the decision is made by looking rather than by
// reading a diff of shader source.
//
// ── EVERY CELL IS A URL ──────────────────────────────────────────────────────
//
// A capture is named `<pose>__<canonical flag string>.png`, and the canonical flag string
// comes from the ENGINE (`__garden.info().paint.label`), verified by the boot guard. So the
// caption under a cell is the thing you paste into the address bar to go and stand in it —
// stills first, feet second. `--urls` prints the whole list without rendering anything.
//
// ── SCOPING IS THE DEFAULT, NOT AN OPTION ────────────────────────────────────
//
// `--shots a,b,c` takes a subset, and the two crop poses are the only ones a shader edit
// usually needs. A full four-pose sweep across all sixteen cells of a lever sheet is a
// lane-end act; mid-lane, capture what the change can reach. (This tool's own scoping flag
// is why that rule is affordable here at all.)

import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import {
  BASE_URL,
  DEFAULTS,
  applyPose,
  applyTime,
  bootWorld,
  canonicalPaint,
  capturePng,
  ensureServer,
  launch,
  loadShots,
  openWorldPage,
  paintSlug,
  shotsPathFor,
  warmup,
  PAINT_LEVERS,
  PAINT_STOPS,
} from './boot.mjs'
import { imagediff } from './imagediff.mjs'
import { sheet } from './sheet.mjs'
import { guardWrite, reportAndExit } from './evidence.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
/** Everything this lane writes lives under one directory, and none of it is evidence any
 *  gate reads. Nothing here overwrites anything recorded (LAWS §13). */
/**
 * WHERE THE PAINT PROOFS GO.
 *
 * `shots/swatch` is sealed (shots/EVIDENCE.json): it holds the sheets that are the reason
 * none of the five levers shipped, and DECISIONS.md cites them. A re-run therefore renders
 * into a LANE — `--lane <name>`, `scratch` by default — and the sealed set stays exactly as
 * it was recorded (LAWS §13 enforcement clause 2).
 */
export const SWATCH_EVIDENCE = resolve(ROOT, 'shots', 'swatch')
export const swatchDir = (lane) => resolve(ROOT, 'shots', 'lanes', lane ?? 'scratch', 'swatch')
export let SWATCH_DIR = swatchDir(null)
export function setSwatchLane(lane) {
  SWATCH_DIR = swatchDir(lane)
  return SWATCH_DIR
}

export const STAGE = 'swatch'
/** Mid-dusk. Mirrored from `src/world/swatch.ts` — the manifest carries it too, and the
 *  manifest is what a run actually reads. */
export const SWATCH_T = 390

/**
 * THE 1:1 CROP WINDOW. 800 × 500 at native device pixels, centred in the 2560 × 1600 frame.
 *
 * `tools/crop.mjs`'s header is the argument and it is worth restating here: softness is a
 * decision about PIXELS, and a 2560-wide frame shrunk into a 640-wide contact-sheet cell has
 * already thrown away the edges the decision is about. Two of the four poses are therefore
 * 1:1 CROPS — the sheet's cell width is set to 800 so those cells pass through sharp's
 * resize at their own size and the pixels on the sheet are the pixels the GPU wrote.
 *
 * 800 × 500 is 0.625, which is exactly 2560 × 1600's aspect, so the wide poses letterbox
 * into the same cell without distortion and one sheet can carry both kinds of row.
 */
const CROP = { width: 800, height: 500 }
const CELL = 800

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--makeshots' || a === '--combos' || a === '--all' || a === '--verify' || a === '--urls' || a === '--keep')
      args[a.slice(2)] = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

// ── the four poses, DERIVED ───────────────────────────────────────────────────

/**
 * Regenerate `tools/shots/swatch.json` from the LIVE stage.
 *
 * The same discipline `makeshots.mjs` applies to the corpus, and for the same reason
 * (LAWS §7): a hand-typed crown-fill crop goes on rendering perfectly the day the crown
 * moves, and shows sky. Every one of the four poses below is resolved against something the
 * running world was asked about —
 *
 *   · `bestCanopySpot` / `canopyOver` find the actual crown and its actual radius, and the
 *     crown-fill camera is placed at a multiple of THAT radius, so the crop frames a crown
 *     rather than a coordinate that used to have one in it.
 *   · `densityAt` is searched for the emptiest point in a ring around the waking place, and
 *     that is where the bare-ground stretch is looked at — a bare-ground pose aimed at a spot
 *     that has since grown grass is a pose testing the wrong thing quietly.
 *   · every eye height is `heightFor` plus an offset, never a typed y.
 */
async function makeshots(browser) {
  const opts = { stage: STAGE }
  const { ctx, page } = await openWorldPage(browser, opts)
  let probe
  let resolved
  try {
    await bootWorld(page, opts)
    resolved = await page.evaluate(() => ({ ...window.__garden.resolved(), schema: window.__garden.schema() }))
    // Stand in the corridor grove first, or its tiles are not loaded and `bestCanopySpot`
    // is asked about crowns that have not been built. Same pre-pose `makeshots.mjs` does.
    await applyPose(page, { position: [-193, 8, 60], target: [-193, 8, 30], fov: 60 })
    probe = await page.evaluate(
      ({ spawn }) => {
        const G = window.__garden
        const groundY = (x, z) => +G.heightFor(x, z).toFixed(3)
        // THE CROWN. `bestCanopySpot` finds where the canopy is thickest; `canopyOver` says
        // which crown is actually up there and how big it is.
        const spot = G.bestCanopySpot(-193, 44, 30)
        const over = G.canopyOver(spot.x, spot.z)
        // THE BARE STRETCH. The emptiest point of the density field in a ring around the
        // waking place — far enough to be a different region, near enough to still be lit by
        // the same two poles.
        let bare = null
        for (let a = 0; a < 360; a += 6) {
          for (let r = 26; r <= 90; r += 4) {
            const x = spawn[0] + Math.cos((a * Math.PI) / 180) * r
            const z = spawn[1] + Math.sin((a * Math.PI) / 180) * r
            const d = G.densityAt(x, z)
            if (!bare || d < bare.d) bare = { x: +x.toFixed(2), z: +z.toFixed(2), d: +d.toFixed(3) }
          }
        }
        return {
          spawnY: groundY(spawn[0], spawn[1]),
          spawnDensity: +G.densityAt(spawn[0], spawn[1]).toFixed(3),
          crown: over
            ? { x: +over.x.toFixed(2), y: +over.y.toFixed(2), z: +over.z.toFixed(2), r: +over.r.toFixed(2) }
            : null,
          spot: { x: spot.x, z: spot.z, cover: +spot.cover.toFixed(2) },
          bare: { ...bare, y: groundY(bare.x, bare.z) },
        }
      },
      { spawn: resolved.spawn },
    )
  } finally {
    await ctx.close()
  }

  if (!probe.crown) {
    throw new Error(
      'the swatch stage grew NO CROWN in the corridor grove — the crown-fill crop would frame empty sky.\n' +
        '  That is the derived-pose discipline doing its job (LAWS §7). Raise `species.trees` in\n' +
        '  src/world/swatch.ts and re-run, rather than typing a coordinate.',
    )
  }

  const SPAWN = resolved.spawn
  const EYE = 1.62
  const sEye = [SPAWN[0], +(probe.spawnY + EYE).toFixed(3), SPAWN[1]]
  const primary = resolved.poles[0].position

  /**
   * THE CROWN-FILL CAMERA — and both of its numbers are SOLVED FOR rather than chosen.
   *
   * ── THE DISTANCE IS SOLVED AGAINST THE CROP, NOT AGAINST THE FRAME ─────────
   *
   * The first version stood back a flat 2.1 × r and put the camera INSIDE the crown: with
   * r = 3.15 that is 6.6 u, and the 1:1 window came back as a black tangle with the pole
   * blown out behind it. The mistake is worth keeping because it is this project's own
   * derived-pose lesson pointed at a new target — the pose was derived from the crown's
   * radius and was still a typed constant, because 2.1 was typed.
   *
   * What the frame has to satisfy is a statement about the CROP. The window is `crop.height`
   * of a `frameHeight` frame at `fov`, so its own vertical angle is `fov · crop/frame`, and
   * the distance follows from how much of that angle the crown should span:
   *
   *     d = r / tan( fill · cropFov / 2 )
   *
   * `fill` is 2.2 — the crown OVERFILLS the window by better than two to one, deliberately.
   * The second attempt solved for `fill = 0.76`, put the whole crown neatly inside the window
   * at 58 u, and produced a crop in which each dab was fourteen pixels across: a picture of a
   * tree, and useless for judging four levers that are all about what happens INSIDE a mark
   * and at its edge. At 2.2 the same solve lands at 20 u and a crown dab is ~84 px, which is
   * an interior a pigment field can be seen in.
   *
   * The window is then aimed ABOVE the crown's centre, and by a fraction of THE WINDOW'S OWN
   * half-height rather than of the crown's radius. That distinction cost one capture: a lift
   * of 0.75 r put the crown out of the bottom of the frame, because `canopyOver` reports a
   * crown's HORIZONTAL radius and these crowns are flattened domes whose vertical half-extent
   * is roughly half of it. Expressed against the window instead, the aim says what it means —
   * *put the crown's centre 0.6 of a half-window below the axis* — and it holds for a crown of
   * any proportion, which a fraction of `r` could not.
   *
   * That is the whole compromise in one number: mass in most of the window for `pigment` and
   * `ramp`, and a real edge against sky in the rest of it for `edges` and `stroke`.
   *
   * Re-derive the crown and both numbers move with it. Change the crop and they move again.
   *
   * ── THE BEARING IS SOLVED AGAINST THE KEY ──────────────────────────────────
   *
   * The first version also approached from due south, which put the primary pole directly
   * behind the crown and handed the crop a blown highlight instead of a subject. Standing
   * PERPENDICULAR to the pole's bearing instead makes the crown side-lit: one flank takes the
   * key, the other falls to the cross-light and the hemisphere fill, and the terminator runs
   * down the middle of the window.
   *
   * That is not a composition preference, it is what three of the five levers need in order
   * to be judgeable at all. `ramp` quantises a light response and needs a response to
   * quantise; `edges` is explicitly light-aware and needs a lit side AND a shadow side in one
   * frame; `pigment`'s temperature variance is invisible on a silhouette. A back-lit crown
   * would have shown all three of them doing nothing and the sheet would have been read as an
   * answer.
   */
  const c = probe.crown
  const CROWN_FOV = 26
  const CROWN_FILL = 2.2
  const cropFov = (CROWN_FOV * CROP.height) / 1600
  const crownDist = c.r / Math.tan((CROWN_FILL * cropFov * Math.PI) / 360)
  // Perpendicular to the crown→pole bearing, on the +x side, so the key rakes in from frame
  // right and the camera is out in the open rather than in among the neighbouring trunks.
  const toPole = [primary[0] - c.x, primary[2] - c.z]
  const pLen = Math.hypot(toPole[0], toPole[1]) || 1
  const perp = [-toPole[1] / pLen, toPole[0] / pLen]
  /** Half the 1:1 window's world-space height at the solved distance. The aim is expressed
   *  in these units — see the block above for what that fixed. */
  const crownHalfWin = crownDist * Math.tan((cropFov * Math.PI) / 360)
  const crownAimY = +(c.y + crownHalfWin * 0.6).toFixed(2)
  const crownEye = [
    +(c.x + perp[0] * crownDist).toFixed(2),
    +(c.y + c.r * 0.1).toFixed(2),
    +(c.z + perp[1] * crownDist).toFixed(2),
  ]

  const kneelEye = [SPAWN[0], +(probe.spawnY + 0.55).toFixed(3), SPAWN[1]]
  const bareEye = [probe.bare.x, +(probe.bare.y + 1.15).toFixed(3), probe.bare.z]

  const shots = [
    {
      name: 'crown-fill',
      group: 'the mark, up close',
      crop: true,
      description:
        `1:1 CROP. The crown found by canopyOver at (${c.x}, ${c.z}), radius ${c.r}, viewed from ` +
        `${crownDist.toFixed(1)} u PERPENDICULAR to the primary pole's bearing so the crown is side-lit — the ` +
        `distance solved so it spans ${CROWN_FILL}× the 1:1 window's ${cropFov.toFixed(1)}° vertical angle, and ` +
        'the window aimed 0.6 half-windows above the crown centre so its upper silhouette runs through the top third. ' +
        'This is the frame `ramp`, `pigment`, `stroke` and `edges` are decided on: the dabs are ' +
        'large enough to have an interior, the silhouette meets sky rather than more dabs, and the terminator ' +
        'between the lit flank and the shadow flank runs down the middle of the window.',
      camera: { position: crownEye, target: [c.x, crownAimY, c.z], fov: CROWN_FOV },
    },
    {
      name: 'kneel-grass',
      group: 'the mark, up close',
      crop: true,
      description:
        `1:1 CROP. Kneeling at the waking place (region density ${probe.spawnDensity}), looking along the ground ` +
        'toward -X — the one bearing with neither pole in it, so what holds the frame is the marks and their own ' +
        'light. The ground layer is the other half of every mark lever: blades are thin, near, and numerous, and a ' +
        'pigment field that reads beautifully on a 0.24 m crown dab can be sub-pixel fizz here.',
      camera: { position: kneelEye, target: [+(kneelEye[0] - 3.6).toFixed(2), +(probe.spawnY + 0.12).toFixed(3), +(kneelEye[2] + 0.5).toFixed(2)], fov: 38 },
    },
    {
      name: 'swatch-wide',
      group: 'the stage',
      description:
        'THE WHOLE TEST CARD in one frame: the stand of trees on the corridor line, the meadow underfoot, the ' +
        `bare stretch at (${probe.bare.x}, ${probe.bare.z}) where the density field falls to ${probe.bare.d}, and the ` +
        'sky above all three. The frame that says whether a lever survives being seen at the distance the world is ' +
        'actually walked at — which is the question a 1:1 crop cannot ask.',
      camera: { position: sEye, target: aim(sEye, primary, 300, 16), fov: 55 },
    },
    {
      name: 'sky-band',
      group: 'the air',
      description:
        'Turned ~35° off the primary and lifted, so the subject is the long gradient from ground haze up through ' +
        'the horizon band into the deep sky, with no pole to carry the frame. THE `air` LEVER IS DECIDED HERE, and ' +
        'so is the charter\'s §4: a painted sky or a quantised haze that put a line at the horizon would show in ' +
        'this frame before any other.',
      camera: {
        position: [sEye[0], +(probe.spawnY + 2.2).toFixed(3), sEye[2]],
        target: [+(sEye[0] - 420).toFixed(2), +(probe.spawnY + 34).toFixed(2), +(sEye[2] - 390).toFixed(2)],
        fov: 56,
      },
    },
  ]

  const manifest = {
    meta: {
      about:
        'THE SWATCH STAGE — a paint-proofing test card, NOT a garden and NOT a member of the six-fixture corpus. ' +
        'Four fixed poses at one pinned t (mid-dusk), on the stage described by src/world/swatch.ts. Two of the four ' +
        'are 1:1 crops. Nothing in this manifest is read by any gate.',
      generated:
        'DERIVED FROM THE LIVE STAGE by tools/swatch.mjs --makeshots — the crown found by canopyOver, the bare ' +
        'stretch found by searching densityAt, every eye height resolved against heightFor. Re-run it after any ' +
        'change to the stage schema, the terrain or the grove field.',
      fixture: STAGE,
      stage: STAGE,
      schema: resolved.schema,
      resolved: { spawn: resolved.spawn, poles: resolved.poles, species: resolved.species, field: resolved.field, air: resolved.air },
      world:
        `Spawn ${SPAWN[0]}, ${SPAWN[1]} (ground ${probe.spawnY}, density ${probe.spawnDensity}). Crown at ` +
        `${c.x}, ${c.z} y ${c.y} r ${c.r} (canopy cover ${probe.spot.cover}). Bare stretch ${probe.bare.x}, ` +
        `${probe.bare.z} density ${probe.bare.d}. Poles: ${resolved.poles.map((p) => `${p.name} [${p.position.join(',')}] ${p.haloHex}`).join(', ')}.`,
      defaults: { dpr: 2, fov: 46, warmupFrames: 12 },
      /** ONE time, not two. See `SWATCH_T` in src/world/swatch.ts for why mid-dusk rather
       *  than either authored endpoint. */
      times: { swatch: SWATCH_T },
      crop: CROP,
    },
    shots,
  }

  const out = shotsPathFor(STAGE)
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, JSON.stringify(manifest, null, 2) + '\n')
  console.log(`✓ swatch stage · ${shots.length} poses -> ${out}`)
  console.log(`  spawn ${SPAWN[0]}, ${SPAWN[1]} · ground ${probe.spawnY} · density ${probe.spawnDensity}`)
  console.log(`  crown ${c.x}, ${c.z} · y ${c.y} · r ${c.r} · canopy cover ${probe.spot.cover}`)
  console.log(`  bare  ${probe.bare.x}, ${probe.bare.z} · density ${probe.bare.d}`)
  return manifest
}

/** A target `dist` units from `eye` toward `to`, raised by `lift`. Same helper
 *  `makeshots.mjs` uses; copied rather than exported because that file is a script. */
function aim(eye, to, dist, lift) {
  const d = [to[0] - eye[0], to[2] - eye[2]]
  const len = Math.hypot(d[0], d[1]) || 1
  return [
    +(eye[0] + (d[0] / len) * dist).toFixed(2),
    +(eye[1] + lift).toFixed(2),
    +(eye[2] + (d[1] / len) * dist).toFixed(2),
  ]
}

// ── capture ───────────────────────────────────────────────────────────────────

/** The live-walk URL for one paint setting. THE thing a sheet cell is a picture of. */
export function walkUrl(spec) {
  const label = canonicalPaint(spec)
  return `${BASE_URL}/?stage=${STAGE}${label ? `&paint=${encodeURIComponent(label)}` : ''}`
}

/**
 * Capture the stage at ONE paint setting.
 *
 * One browser context per setting, not per pose: the engine reads `?paint=` once at module
 * load, so a setting is a page load, and re-posing within it is the same path-independence
 * `verify.mjs` check B already asserts about this engine.
 */
export async function captureSetting(browser, spec, { shots = null, dir = SWATCH_DIR } = {}) {
  const label = canonicalPaint(spec)
  const slug = paintSlug(spec)
  const manifest = await loadShots(STAGE)
  const wanted = shots ? new Set(shots.split(',').map((s) => s.trim())) : null
  const poses = manifest.shots.filter((s) => !wanted || wanted.has(s.name))
  if (!poses.length) throw new Error(`no swatch poses matched --shots ${shots}`)
  const t = manifest.meta?.times?.swatch ?? SWATCH_T
  const crop = manifest.meta?.crop ?? CROP
  const opts = { stage: STAGE, paint: label || null, dpr: manifest.meta?.defaults?.dpr ?? DEFAULTS.dpr }

  await mkdir(dir, { recursive: true })
  const { ctx, page } = await openWorldPage(browser, opts)
  const out = []
  try {
    await bootWorld(page, opts)
    for (const p of poses) {
      const full = join(dir, `${p.name}__${slug}.png`)
      await applyPose(page, { ...p.camera })
      await applyTime(page, t)
      await warmup(page, p.warmupFrames ?? manifest.meta?.defaults?.warmupFrames ?? DEFAULTS.warmupFrames)
      await capturePng(page, full)
      // THE CELL IS THE CROP WHERE THERE IS ONE. The full frame is kept beside it and is what
      // `--verify` diffs, because a determinism claim about a centre crop is a claim about a
      // centre crop.
      let cell = full
      if (p.crop) {
        cell = join(dir, `${p.name}__${slug}.1to1.png`)
        const meta = await sharp(full).metadata()
        await sharp(full)
          .extract({
            left: Math.max(0, Math.round((meta.width - crop.width) / 2)),
            top: Math.max(0, Math.round((meta.height - crop.height) / 2)),
            width: crop.width,
            height: crop.height,
          })
          .toFile(guardWrite(cell, { tool: 'swatch' }))
      }
      out.push({ pose: p.name, label, slug, full, cell, crop: !!p.crop })
    }
  } finally {
    await ctx.close()
  }
  console.log(`  ✓ ${(label || 'off').padEnd(46)} ${out.length} pose(s)`)
  return out
}

// ── the sheets ────────────────────────────────────────────────────────────────

/**
 * ONE LEVER'S SHEET: four poses down, OFF then the three stops across.
 *
 * The OFF column is not a courtesy, it is the control. LAWS §11's whole argument for the
 * look-dev switchboard is that a rejected direction has to stay runnable beside the thing
 * that beat it — and a lever sheet without the shipped look in the same lighting, at the same
 * `t`, from the same pose, is four pictures of a lever and no comparison.
 *
 * `--cell 800` is why the two crop rows are genuinely 1:1 (see `CROP`).
 */
export async function leverSheet(browser, lever, { shots = null } = {}) {
  if (!PAINT_LEVERS.includes(lever)) throw new Error(`unknown lever "${lever}" — one of: ${PAINT_LEVERS.join(', ')}`)
  const settings = ['', ...PAINT_STOPS.map((s) => `${lever}:${s}`)]
  console.log(`\n── lever "${lever}" · ${settings.length} settings ──`)
  const byPose = new Map()
  for (const spec of settings) {
    for (const r of await captureSetting(browser, spec, { shots })) {
      if (!byPose.has(r.pose)) byPose.set(r.pose, [])
      byPose.get(r.pose).push(r.cell)
    }
  }
  const paths = [...byPose.values()].flat()
  const out = join(SWATCH_DIR, `sheet-${lever}.png`)
  const s = await sheet(paths, { out, cols: settings.length, cell: CELL })
  console.log(`  ${s.cols}×${s.rows} · ${s.sheetW}×${s.sheetH} -> ${out}`)
  return { lever, settings, ...s }
}

/**
 * THE COMBINATIONS, and why these six.
 *
 * A lever sheet answers "what does this one do". It cannot answer the only question that
 * matters for shipping, which is whether two of them are the same idea arriving twice. These
 * are the six pairings where that is genuinely in doubt:
 *
 *   1 `ramp:mid,pigment:mid`      — the headline pairing. A quantised response plus an
 *                                    uneven pigment is the classic painted surface; the risk
 *                                    is that the pigment's value noise simply re-smooths the
 *                                    steps the ramp just cut, and the two cancel.
 *   2 `ramp:mid,edges:mid`        — hard value structure inside, soft boundary outside. If
 *                                    painterliness only needs one of the two, this is where
 *                                    it shows.
 *   3 `pigment:mid,stroke:mid`    — they share a flow field by construction (`FLOW` in
 *                                    marks.ts). This is the cell that says whether sharing it
 *                                    reads as one gesture or as a double exposure.
 *   4 `edges:mid,stroke:mid`      — both change the SILHOUETTE, from opposite ends. Two
 *                                    silhouette levers at once is the most likely way to
 *                                    lose the mark language altogether.
 *   5 `air:mid` + all four marks  — the air lever against a fully painted foreground: does a
 *                                    painted sky need painted marks, or does it fight them?
 *   6 all five at `subtle`        — the honest shipping candidate. If the answer to this lane
 *                                    is "a little of everything", this is the cell it is.
 */
export const COMBOS = [
  'ramp:mid,pigment:mid',
  'ramp:mid,edges:mid',
  'pigment:mid,stroke:mid',
  'edges:mid,stroke:mid',
  'ramp:mid,pigment:mid,edges:mid,stroke:mid,air:mid',
  'ramp:subtle,pigment:subtle,edges:subtle,stroke:subtle,air:subtle',
]

export async function comboSheet(browser, { shots = null } = {}) {
  const settings = ['', ...COMBOS]
  console.log(`\n── combinations · ${settings.length} settings ──`)
  const rows = []
  for (const spec of settings) rows.push((await captureSetting(browser, spec, { shots })).map((r) => r.cell))
  const cols = rows[0].length
  const out = join(SWATCH_DIR, 'sheet-combinations.png')
  const s = await sheet(rows.flat(), { out, cols, cell: CELL })
  console.log(`  ${s.cols}×${s.rows} · ${s.sheetW}×${s.sheetH} -> ${out}`)
  return { settings, ...s }
}

// ── the determinism gate ──────────────────────────────────────────────────────

/**
 * SWATCH DETERMINISM — the same setting, captured twice, in two separate browser contexts.
 *
 * This is `verify.mjs` check A narrowed to this lane's question. It is a NARROWER claim than
 * the determinism triple gate and it is deliberately not folded into it: `verify.mjs` runs
 * over the six canonical gardens with every flag off, and it must go on measuring exactly
 * that. What this asserts is the thing the paint levers could plausibly break — that the
 * noise fields are seeded from the world and not from a clock, a frame counter or a random —
 * and it asserts it at tolerance 0 on the FULL frame rather than on the crop.
 *
 * Two contexts rather than two poses in one, because a per-process seed is exactly the class
 * of bug a hash function invites and re-posing one page could not see it.
 */
export async function verify(browser, specs, { shots = null } = {}) {
  const dir = join(SWATCH_DIR, '.verify')
  await rm(dir, { recursive: true, force: true })
  const failures = []
  let compared = 0
  console.log(`\nswatch determinism · ${specs.length} setting(s) × 2 cold boots, tolerance 0\n`)
  for (const spec of specs) {
    const label = canonicalPaint(spec) || '(off)'
    const a = await captureSetting(browser, spec, { shots, dir: join(dir, 'a') })
    const b = await captureSetting(browser, spec, { shots, dir: join(dir, 'b') })
    for (let i = 0; i < a.length; i++) {
      const r = await imagediff(a[i].full, b[i].full, { tolerance: 0 })
      const ok = r.identical && !r.sizeMismatch
      compared++
      console.log(
        `    ${ok ? '✓' : '✗'} ${a[i].pose.padEnd(13)} ${label.padEnd(46)} ` +
          `${ok ? 'bit-identical' : `${r.changed.toLocaleString()} px differ (maxΔ ${r.maxDelta})`}`,
      )
      if (!ok) failures.push(`${a[i].pose} @ ${label}`)
    }
  }
  await rm(dir, { recursive: true, force: true })
  return { compared, failures }
}

// ── CLI ───────────────────────────────────────────────────────────────────────

async function main() {
  const args = parseArgs(process.argv.slice(2))
  // Sealed evidence is never the default destination (LAWS §13 enforcement clause 2).
  setSwatchLane(args.lane)

  if (args.urls) {
    const all = ['', ...PAINT_LEVERS.flatMap((l) => PAINT_STOPS.map((s) => `${l}:${s}`)), ...COMBOS]
    console.log('# Every swatch setting, as a URL. Paste one and WALK it.\n')
    for (const spec of all) console.log(`${(canonicalPaint(spec) || 'off').padEnd(52)} ${walkUrl(spec)}`)
    console.log(`\n(the same stage without the harness: ${walkUrl('')})`)
    return 0
  }

  await ensureServer()
  const browser = await launch()
  let code = 0
  const started = Date.now()
  try {
    if (args.makeshots) {
      await makeshots(browser)
      return 0
    }

    // Every path below reads the manifest, so a missing one is a clear instruction rather
    // than an ENOENT from three frames deep.
    await loadShots(STAGE).catch(() => {
      throw new Error('no swatch manifest yet — derive it first:  node tools/swatch.mjs --makeshots')
    })

    if (args.verify) {
      const specs = args.paint ? [args.paint] : ['', COMBOS[4]]
      const r = await verify(browser, specs, { shots: args.shots ?? null })
      if (r.failures.length) {
        console.log(`\n✗ ${r.failures.length}/${r.compared} swatch captures are NOT bit-identical: ${r.failures.join(', ')}`)
        console.log('  A paint lever is reading something that is not the world — a clock, a frame')
        console.log('  counter, a random, or a screen coordinate. See src/paint.ts.')
        code = 1
      } else {
        console.log(`\n✓ ${r.compared}/${r.compared} bit-identical across two cold boots at tolerance 0.`)
      }
      return code
    }

    const made = []
    if (args.all) {
      for (const l of PAINT_LEVERS) made.push(await leverSheet(browser, l, { shots: args.shots ?? null }))
      made.push(await comboSheet(browser, { shots: args.shots ?? null }))
    } else if (args.lever) {
      made.push(await leverSheet(browser, args.lever, { shots: args.shots ?? null }))
    } else if (args.combos) {
      made.push(await comboSheet(browser, { shots: args.shots ?? null }))
    } else {
      // A single setting, scoped or not. The mid-lane shape of this tool.
      console.log(`\n── ${canonicalPaint(args.paint) || 'off'} ──`)
      await captureSetting(browser, args.paint ?? '', { shots: args.shots ?? null })
    }
    if (made.length) {
      if (!args.keep) await tidy()
      await writeIndex()
    }
  } finally {
    await browser.close()
    console.log(`\n(${((Date.now() - started) / 1000).toFixed(1)}s)`)
  }
  return code
}

/**
 * THE PER-SETTING CAPTURES ARE INTERMEDIATES, AND THEY GO.
 *
 * A full sheet set is 27 settings × 4 poses ≈ 440 MB of PNG, and `identity.mjs` already
 * settled what to do about that in one line: *identical frames are not evidence of anything
 * once they have been compared.* Here it is one step further — a cell is not evidence once it
 * is ON THE SHEET, because the sheet is the artifact the decision is made from and the cell
 * is one `node tools/swatch.mjs --paint <label> --shots <pose>` away, in under a second.
 *
 * What is kept is the six sheets, the index, and the OFF reference captures at full
 * resolution — because the reference is the one thing that is looked at on its own, and
 * because a sheet with no un-composited frame beside it cannot answer "was the cell resized".
 * `--keep` keeps everything, for a session where the sheets are being iterated on.
 */
async function tidy() {
  const files = await readdir(SWATCH_DIR).catch(() => [])
  let freed = 0
  for (const f of files) {
    if (!f.endsWith('.png') || f.startsWith('sheet-')) continue
    if (f.includes('__off.')) continue
    freed++
    await rm(join(SWATCH_DIR, f), { force: true })
  }
  if (freed) console.log(`\n  (${freed} per-setting captures removed — the sheet is the artifact; --keep keeps them)`)
}

/**
 * An index beside the sheets: every cell on every sheet, with the URL that reproduces it.
 *
 * Written rather than printed because a sheet outlives the terminal it was made in, and a
 * contact sheet whose captions cannot be turned back into a running world is a picture of a
 * decision rather than a way to make one.
 */
async function writeIndex() {
  const files = (await readdir(SWATCH_DIR).catch(() => [])).filter((f) => f.startsWith('sheet-')).sort()
  const lines = [
    '# THE SWATCH SHEETS — paint proofing, look-dev only',
    '',
    'Nothing on any of these sheets is shipped. Every lever defaults to OFF and OFF emits no',
    'shader node at all, so the product, the corpus, every gate and the recorded identity',
    'evidence are exactly what they were. See `src/paint.ts` and `DECISIONS.md`.',
    '',
    `Stage: \`?stage=${STAGE}\` (src/world/swatch.ts) · t = ${SWATCH_T}s, mid-dusk · dpr 2 ·`,
    'four derived poses, two of them 1:1 crops at 800×500 native pixels.',
    '',
    '## Sheets',
    '',
    ...files.map((f) => `- \`${f}\``),
    '',
    '## Every cell, as a URL',
    '',
    'Stills first, feet second: paste any of these and walk the variant.',
    '',
    '| setting | URL |',
    '| --- | --- |',
    `| off (the shipped look) | ${walkUrl('')} |`,
    ...PAINT_LEVERS.flatMap((l) =>
      PAINT_STOPS.map((s) => `| \`${l}:${s}\` | ${walkUrl(`${l}:${s}`)} |`),
    ),
    ...COMBOS.map((c) => `| \`${c}\` | ${walkUrl(c)} |`),
    '',
  ]
  const out = join(SWATCH_DIR, 'README.md')
  await writeFile(out, lines.join('\n'))
  console.log(`\n✓ index -> ${out}`)
}

process.exit(await main().catch(reportAndExit))
