// film.mjs — RENDER A SHOT, FRAME BY FRAME, OFF A CLOCK NOBODY IS RACING.
//
// Usage:
//   node tools/film.mjs --preset orbit --centre -186,44 --radius 40 --lane film
//   node tools/film.mjs --preset grand --seconds 20 --lane film
//   node tools/film.mjs --preset walk  --start -238.66,313.91 --facing -16.53 --lane film
//   node tools/film.mjs --preset grand --height 2160 --seconds 4 --lane film-4k   # the experiment
//
// ── IT IS NOT A SCREEN RECORDING, AND THAT IS THE WHOLE DESIGN ───────────────
// `?harness=1` boots the engine PAUSED with the rAF driver detached, so nothing renders
// until `step()` says so. Every frame here is an exact number of 1/60 s ticks and the
// capture is taken after GPU completion — so the film's frame rate is decided by how many
// steps are between captures and NEVER by how fast this machine is. A slow machine makes the
// same film, slowly. That is the same protocol every gate in this project runs on (LAWS §2),
// pointed at a camera path instead of a pose.
//
// ── THE THREE PRESETS ────────────────────────────────────────────────────────
//
//   ORBIT   a full circle at constant radius about a centre, ending one step BEFORE it
//           returns — so the loop closes with no duplicated frame.
//   GRAND   the same orbit, centred on the landmark and aimed at its crown. It is a preset
//           rather than a flag because "the grand tree" is a place this world can be asked
//           for, and typing its coordinates would stop being right the moment a seed changed.
//   WALK    the dolly, from ANY start and facing. It rides the real terrain, because it is
//           the real first-person rig being walked — see `walk()`.
//
// ── FRAMES OUT, ENCODE SEPARATE ──────────────────────────────────────────────
// `ffmpeg` is not a dependency of this project and is not on this machine. So this writes
// numbered frames and PRINTS the command that turns them into a film. A tool that shelled
// out to something that may not exist would fail at the end of a four-minute render.

import { mkdir, writeFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { destination, strictArgs, reportAndExit, LANES } from './evidence.mjs'
import { launch, openWorldPage, bootWorld, ensureServer } from './boot.mjs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

// THE LONG DUSK'S ENDPOINT, IMPORTED. It was `780` here and `780` again in
// `src/export/film.ts`, so the walk preset's clock and the world's drift were one fact in
// three files. See the note on `WALK_T` there.
const { T_SETTLE } = await import(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'world', 'config.ts')
)

const PRESETS = ['orbit', 'grand', 'walk']

/** 1080p by default. `--height 2160` is the 4K experiment; the aspect is fixed at 16:9. */
const SIZES = { 1080: [1920, 1080], 2160: [3840, 2160] }

/**
 * ── WHY ORBIT DEFAULTS TO A PINNED `t`, AND WHAT THAT COSTS ──────────────────
 *
 * The brief asks for two things that pull against each other: a 360° orbit that "ends where
 * it began so it loops seamlessly", and `t` running across the capture.
 *
 * The camera can return exactly. The LIGHT cannot — `t` is the long dusk and it only goes one
 * way, so a loop whose first frame is dusk and whose last is nearly night has a seam in the
 * sky however perfect the camera path is. The seam is not subtle: the sky's whole gradient
 * has moved.
 *
 * So an orbit pins `t` unless told otherwise, and a walk runs it. That is the honest reading
 * of "as scoped": the preset whose whole point is the loop keeps the loop, and the preset
 * that is a journey gets the journey's light. `--t0`/`--t1` overrides either, and passing a
 * range to an orbit prints what it costs rather than refusing.
 */
const DEFAULT_T = { orbit: [90, 90], grand: [90, 90], walk: [0, T_SETTLE] }

const num = (v, fallback) => (v === undefined ? fallback : Number(v))
const pair = (v, fallback) => (v === undefined ? fallback : v.split(',').map(Number))

async function main() {
  const args = strictArgs(process.argv.slice(2), {
    tool: 'film',
    flags: ['preset', 'centre', 'radius', 'start', 'facing', 'seconds', 'fps', 'height', 't0', 't1', 'lane', 'eye', 'seed'],
    booleans: ['keep'],
  })
  const preset = args.preset ?? 'orbit'
  if (!PRESETS.includes(preset)) throw new Error(`unknown preset "${preset}". One of: ${PRESETS.join(', ')}`)

  const seconds = num(args.seconds, 20)
  const fps = num(args.fps, 30)
  const height = num(args.height, 1080)
  if (!SIZES[height]) throw new Error(`unknown height ${height}. One of: ${Object.keys(SIZES).join(', ')}`)
  const [w, h] = SIZES[height]
  const frames = Math.round(seconds * fps)
  // Ticks between captures. 60/30 = 2, and it must be a whole number or the film's clock and
  // the engine's would drift apart over six hundred frames.
  const stepsPerFrame = Math.round(60 / fps)
  if (Math.abs(60 / fps - stepsPerFrame) > 1e-9) {
    throw new Error(`fps ${fps} does not divide 60 — the engine ticks at 1/60 s and a fractional step would drift.`)
  }

  const [t0, t1] = [num(args.t0, DEFAULT_T[preset][0]), num(args.t1, DEFAULT_T[preset][1])]
  const lane = args.lane ?? 'scratch'
  const dir = destination({
    requested: undefined,
    fallback: resolve(LANES, lane, `${preset}-${height}p`),
    tool: 'film.mjs',
  })
  await mkdir(dir, { recursive: true })

  console.log(
    `\n  ${preset} · ${w}×${h} · ${seconds}s at ${fps} fps = ${frames} frames · ` +
      `${stepsPerFrame} tick(s) each · t ${t0}→${t1}\n`,
  )
  if (preset !== 'walk' && t0 !== t1) {
    console.log('  ⚠ an orbit with t running does not loop — the camera returns and the light does not.\n')
  }

  await ensureServer()
  const browser = await launch()
  const started = Date.now()
  let bytes = 0
  try {
    const { ctx, page } = await openWorldPage(browser, { dpr: 1, viewport: { width: w, height: h } })
    await bootWorld(page, { dpr: 1, seed: args.seed })

    // ── the path, decided once, in the page ──
    const plan = await page.evaluate(
      ({ preset, centre, radius, start, facing, eye }) => {
        const G = window.__garden
        const R = G.resolved()
        if (preset === 'grand') {
          const g = G.grand()
          // The landmark is ASKED FOR, never typed. A coordinate here would stop framing the
          // tree the moment a seed moved the ground under it.
          return {
            kind: 'orbit',
            cx: g.base.x,
            cz: g.base.z,
            // Aimed at the crown's middle rather than the trunk's foot: an orbit level with
            // the roots is an orbit of a stem with a canopy off the top of the frame.
            ty: g.base.y + g.crownTop * 0.45,
            radius: radius ?? Math.max(18, g.crownTop * 1.5),
            eye: eye ?? 6,
          }
        }
        if (preset === 'orbit') {
          const c = centre ?? R.spawn
          return { kind: 'orbit', cx: c[0], cz: c[1], ty: G.heightFor(c[0], c[1]) + 2, radius: radius ?? 40, eye: eye ?? 4 }
        }
        // Start and facing both default to THIS WORLD'S entry pose, so `--preset walk` with
        // no arguments is the journey a visitor actually begins on. Either can be overridden;
        // neither has to be.
        const s = start ?? R.spawn
        const yaw = facing !== null ? facing : ((R.facing ?? 0) * 180) / Math.PI
        return { kind: 'walk', x: s[0], z: s[1], yaw }
      },
      {
        preset,
        centre: pair(args.centre, null),
        radius: args.radius === undefined ? null : Number(args.radius),
        start: pair(args.start, null),
        facing: args.facing === undefined ? null : Number(args.facing),
        eye: args.eye === undefined ? null : Number(args.eye),
      },
    )

    if (plan.kind === 'walk') {
      // ── IT RIDES THE TERRAIN BECAUSE IT IS THE RIG ────────────────────────
      //
      // Not a scripted path with `heightFor` sampled along it — that is a glide with a height
      // lookup, and it is smooth in exactly the way walking is not. This places the witness,
      // hands the rig back to first person, and holds `forward` down. What renders is the
      // engine's own terrain-following with its own eye smoothing (EYE_SMOOTHING, integrated
      // against the dt it is handed), which is the thing a visitor feels going over a rise.
      await page.evaluate(({ x, z, yaw }) => {
        const G = window.__garden
        const r = (yaw * Math.PI) / 180
        const eye = G.heightFor(x, z) + 1.62
        G.setPose({ position: [x, eye, z], target: [x - Math.sin(r) * 10, eye, z - Math.cos(r) * 10] })
        G.setMode('fp')
        G.setInput({ forward: 1, strafe: 0, sprint: false })
      }, plan)
    }

    const pad = String(frames).length
    for (let i = 0; i < frames; i++) {
      const u = frames === 1 ? 0 : i / frames // NOT i/(frames-1): see the loop note below.
      const t = t0 + (t1 - t0) * (frames === 1 ? 0 : i / Math.max(1, frames - 1))

      const png = await page.evaluate(
        async ({ plan, u, t, steps }) => {
          const G = window.__garden
          if (plan.kind === 'orbit') {
            // ── THE SEAM IS WHERE THE LAST FRAME IS NOT THE FIRST ────────────
            // `u` runs 0 … (frames−1)/frames, so the final frame sits one step SHORT of the
            // full turn. Playing it back seamlessly then puts frame 0 exactly where frame N
            // would have been. Using i/(frames−1) instead would render the start twice and
            // the loop would stutter on every repeat.
            const a = u * Math.PI * 2
            const x = plan.cx + Math.sin(a) * plan.radius
            const z = plan.cz + Math.cos(a) * plan.radius
            const y = G.heightFor(x, z) + plan.eye
            G.setPose({ position: [x, y, z], target: [plan.cx, plan.ty, plan.cz] })
          }
          G.setTime(t)
          G.step(steps)
          return G.capture()
        },
        { plan, u, t, steps: stepsPerFrame },
      )

      const buf = Buffer.from(png.slice(png.indexOf(',') + 1), 'base64')
      bytes += buf.length
      await writeFile(resolve(dir, `frame-${String(i).padStart(pad, '0')}.png`), buf)
      if (i % Math.max(1, Math.round(frames / 10)) === 0 || i === frames - 1) {
        const per = (Date.now() - started) / (i + 1)
        process.stdout.write(
          `\r  ${String(i + 1).padStart(pad)}/${frames}  ${per.toFixed(0)} ms/frame  ` +
            `${(bytes / 1024 / 1024).toFixed(0)} MB  eta ${(((frames - i - 1) * per) / 1000).toFixed(0)}s   `,
        )
      }
    }
    process.stdout.write('\n')
    await ctx.close()
  } finally {
    await browser.close()
  }

  const ms = Date.now() - started
  console.log(
    `\n  ${frames} frames · ${(ms / 1000).toFixed(1)}s · ${(ms / frames).toFixed(0)} ms/frame · ` +
      `${(bytes / 1024 / 1024).toFixed(0)} MB on disk (${(bytes / frames / 1024 / 1024).toFixed(2)} MB each)\n`,
  )
  console.log('  the frames are intermediate. To make the film:\n')
  console.log(
    `      ffmpeg -framerate ${fps} -i ${dir}/frame-%0${String(frames).length}d.png \\\n` +
      `        -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart ${dir}.mp4\n`,
  )
  if (!args.keep) console.log('  (--keep was not passed; nothing is deleted by this tool — frames are yours to encode and remove.)\n')
  args.done()
}

await main().catch(reportAndExit)
