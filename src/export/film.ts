/**
 * FILM — a shot of this garden, recorded off the same clock the gates run on.
 *
 * The fourth print, and the only one that is not a single moment. Three shots
 * (`options.ts`), one file out: a WebM, written by `MediaRecorder` from the canvas the
 * visitor is already looking at.
 *
 * ── THE FRAMES ARE DETERMINISTIC; ONLY THEIR ARRIVAL IS NOT ──────────────────
 * The driver is detached and every frame is an exact number of 1/60 s ticks, exactly as
 * `tools/film.mjs` and every gate in this project do it — so the CONTENT of frame 400 is a
 * pure function of the shot, the seed and the tick count, and asking for the same film twice
 * gives the same film (LAWS §2).
 *
 * What is not deterministic is WALL-CLOCK ARRIVAL, and it cannot be: `MediaRecorder` stamps
 * each frame as it is handed over, so a recorder fed six hundred frames as fast as they
 * render would write a film that plays at whatever rate this machine managed. The loop below
 * therefore PACES itself to the frame rate it is writing — render, hand over, wait out the
 * rest of the frame's 33 ms — which is why a twenty-second film takes about twenty seconds
 * and plays back at the speed it was composed at.
 *
 * That pacing is affordable because rendering is not the expensive part: a frame costs single
 * -digit milliseconds (BASELINE-V2 §1), and the 113 ms/frame that `tools/film.mjs` measures is
 * almost all PNG encoding, which is a thing this path does not do. If a machine cannot keep
 * up, the film still contains every frame in order — it is longer and slower, and
 * `droppedFrames` says so rather than the file quietly lying about its duration.
 *
 * ── WHY THIS IS NOT THE MASTER PATH ──────────────────────────────────────────
 * `MediaRecorder` writes VP9, which is lossy, and it writes what the canvas is — so a film is
 * the window's size and not a chosen resolution. That is the right trade for a button inside
 * the product: one file, no encode step, no six hundred items in a download shelf.
 * `tools/film.mjs` remains the lossless-master path and writes PNG frames at any size, and
 * DECISIONS carries the numbers for both.
 *
 * ── IT PUTS THE WITNESS BACK ─────────────────────────────────────────────────
 * A film moves the camera. The `finally` restores the pose, the rig's mode, its synthetic
 * input and the timeline, because someone who pulled a film was watching their garden and
 * should be watching it afterwards from where they left off.
 */

import type { Engine } from '../engine'
import { heightFor } from '../world/terrain'
import { T_SETTLE } from '../world/config'
import { filenameFor, type Provenance } from './sheet.ts'
import type { FilmOptions, Radius, Shot } from './options.ts'
import type { Print } from './print.ts'
import { tending } from '../world/tend'

/** The engine ticks at 1/60 s, so a frame rate has to divide 60 or the film's clock and the
 *  world's drift apart over six hundred frames. */
const FPS = 30
const TICKS_PER_FRAME = 60 / FPS

/** Where the long dusk sits for an orbit. Pinned, because the camera can return exactly and
 *  the dusk cannot: a loop with `t` running has a seam in the sky however perfect the path
 *  is. A walk is a journey rather than a loop, so it runs the whole thing. */
const ORBIT_T = 90
/**
 * IMPORTED, NOT TRANSCRIBED — and it was transcribed, as `[0, 780]`, in the shipped export.
 *
 * A walk films the whole evening, so its endpoint IS `T_SETTLE`. Written as a literal, the
 * two were one fact in two files, and the moment the long dusk moved this preset would have
 * gone on filming past the end of it — quietly, in the one artefact a visitor takes away.
 * That is `FLORA_PER_TILE`'s lesson (a stride and a capacity are the same fact twice) in the
 * export lane, and it was live when the canopy lane found it.
 */
const WALK_T: readonly [number, number] = [0, T_SETTLE]

/** The three named radii, as multiples of the subject's own size — so "Close" means the same
 *  thing about a grand tree and about a place you are standing, which a number cannot. */
const RADIUS: Readonly<Record<Radius, number>> = { close: 0.9, medium: 1.5, wide: 2.6 }

/** The eye's height above the ground it is orbiting over. High enough to clear the grass and
 *  low enough that the shot is not a drone. */
const ORBIT_EYE = 6

/** VP9 first; the fallbacks are what Safari and older Chromium will actually give. A browser
 *  with none of them cannot record, and says so rather than writing an empty file. */
const CODECS = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']

export interface FilmResult extends Print {
  readonly seconds: number
  readonly frames: number
  /** Frames whose own render overran the 33 ms budget. 0 on a machine that kept up. */
  readonly late: number
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, Math.max(0, ms)))

/** Where a shot is centred, asked of the world rather than typed. */
function centreFor(engine: Engine, shot: Shot): { x: number; z: number; y: number; size: number } {
  const pose = engine.rig.getPose()
  if (shot === 'grand') {
    const g = engine.world.flora.grand
    // The landmark is ASKED FOR. A coordinate here would stop framing the tree the moment a
    // seed moved the ground under it — the same rule the plate's subjects follow.
    if (g.lobes.length > 0) {
      return { x: g.base.x, z: g.base.z, y: g.base.y + g.stats.crownTop * 0.45, size: g.stats.crownTop }
    }
  }
  // `orbit` — and `grand` in a garden that has no landmark, which is a real garden and gets
  // an orbit of where you are standing rather than an error.
  return { x: pose.position[0], z: pose.position[2], y: pose.position[1], size: 26 }
}

export async function film(
  engine: Engine,
  provenance: Provenance,
  options: FilmOptions,
  onProgress?: (done: number, total: number) => void,
): Promise<FilmResult> {
  const mime = CODECS.find((c) => MediaRecorder.isTypeSupported(c))
  if (!mime) throw new Error('This browser cannot record video from a canvas.')

  const frames = Math.round(options.seconds * FPS)
  const centre = centreFor(engine, options.shot)
  const radius = Math.max(12, centre.size * RADIUS[options.radius])

  // Everything the film is about to move, remembered before it moves any of it.
  const wasPaused = engine.paused
  const wasPose = engine.rig.getPose()
  const wasMode = engine.rig.mode
  const wasT = engine.world.timeline.t
  const wasFrozen = engine.world.timeline.frozen
  const wasInput = { ...engine.rig.input }
  const wasWalk = engine.walk
  const holdTransition = tending()

  const stream = engine.canvas.captureStream(0)
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack
  const chunks: Blob[] = []
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000 })
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }
  const finished = new Promise<void>((res) => {
    recorder.onstop = () => res()
  })

  let late = 0
  try {
    engine.paused = true
    engine.walk = null
    if (options.shot === 'walk') {
      // IT RIDES THE TERRAIN BECAUSE IT IS THE RIG. Not a scripted path with a height lookup
      // — that is a glide, and it is smooth in exactly the way walking is not. Handing the
      // rig back to first person and holding `forward` down renders the engine's own
      // terrain-following, with its own eye smoothing, which is what a visitor feels going
      // over a rise.
      engine.rig.setMode('fp')
      engine.rig.input.forward = 1
      engine.rig.input.strafe = 0
      engine.rig.input.sprint = false
    }

    recorder.start()
    let due = performance.now()

    for (let i = 0; i < frames; i++) {
      if (options.shot !== 'walk') {
        // THE SEAM IS WHERE THE LAST FRAME IS NOT THE FIRST. `u` runs 0 … (frames−1)/frames,
        // so the final frame sits one step SHORT of the full turn and playback puts frame 0
        // exactly where frame N would have been. `i/(frames−1)` would render the start twice
        // and stutter on every repeat.
        const a = (i / frames) * Math.PI * 2
        const x = centre.x + Math.sin(a) * radius
        const z = centre.z + Math.cos(a) * radius
        engine.rig.setPose({
          position: [x, heightFor(x, z) + ORBIT_EYE, z],
          target: [centre.x, centre.y, centre.z],
        })
        // NO `resettle` HERE: a resettle is for a JUMP, and an orbit step is not one.
        // `engine.step()` runs `world.tick(dt, camera)`, which re-centres every
        // camera-following field on the way past, so calling it as well asks for the same
        // work twice. It is redundant rather than expensive — measured, the frame's cost is
        // 6.95 ms of step and 11.13 ms of GPU fence either way — and it stays in the
        // `finally`, where the camera really does jump back.
      }

      const t = holdTransition ? wasT :
        options.shot === 'walk'
          ? WALK_T[0] + ((WALK_T[1] - WALK_T[0]) * i) / Math.max(1, frames - 1)
          : ORBIT_T
      engine.world.timeline.setTime(t)
      engine.step(TICKS_PER_FRAME)
      await engine.settle()
      track.requestFrame()

      /**
       * PACE TO THE FRAME RATE, or the recorder writes a film that plays at whatever this
       * machine managed. Falling behind is recorded rather than corrected: a late frame makes
       * a slightly longer film, and the alternative — dropping content to keep the clock —
       * would make the film a DIFFERENT film on a slower machine.
       *
       * The schedule does not accumulate debt. A cumulative deadline (`began + i/FPS`) counts
       * every frame after the first slow one as late even when each is fast, which reported
       * 47 late frames out of 300 for a recording that hiccuped once. Re-basing on the
       * overrun counts the frames that were actually late, and stops the film sprinting to
       * catch up after a stall.
       */
      due += 1000 / FPS
      const now = performance.now()
      if (now > due) {
        late++
        due = now
      } else {
        await wait(due - now)
      }
      onProgress?.(i + 1, frames)
    }

    recorder.stop()
    await finished
  } finally {
    try {
      engine.rig.input.forward = wasInput.forward
      engine.rig.input.strafe = wasInput.strafe
      engine.rig.input.sprint = wasInput.sprint
      engine.world.timeline.setTime(wasT)
      if (!wasFrozen) engine.world.timeline.thaw()
      engine.rig.setPose(wasPose)
      if (wasMode !== 'posed') engine.rig.setMode(wasMode)
      engine.world.resettle(engine.rig.camera)
      engine.walk = wasWalk
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      engine.render()
      await engine.settle()
    } finally {
      engine.walk = wasWalk
      engine.paused = wasPaused
      for (const tr of stream.getTracks()) tr.stop()
    }
  }

  const blob = new Blob(chunks, { type: mime })
  if (blob.size === 0) throw new Error('The recorder produced nothing. This browser may not allow canvas capture.')
  return {
    blob,
    filename: filenameFor(provenance, `film-${options.shot}`, 'webm'),
    scale: 1,
    seconds: options.seconds,
    frames,
    late,
  }
}
