/** Standard shots sample one virtual second per video second. Orbit — 360 explicitly
 * closes both the camera path and ambient breath for a portfolio loop.
 * Camera paths are prepared independently of ambient time. MediaRecorder is paced at
 * 30fps; a slow device can lengthen a shot, but it never catches up by accelerating it.
 * Every success, cancellation and recorder failure restores the visitor's state. */
import type { Engine } from '../engine'
import { heightFor } from '../world/terrain'
import { filenameFor, type Provenance } from './sheet.ts'
import type { FilmOptions, Radius, Shot } from './options.ts'
import { ORBIT_360_SECONDS } from './options.ts'
import type { Print } from './print.ts'
import { FILM_FPS, FILM_SPEED, filmTime, loopTime, orbitFrames, walkFrames } from './filmPath.ts'
import { maxDimension } from './frame.ts'
import { FILM_BITRATE, filmPixelRatio } from './filmQuality.ts'

const RADIUS: Readonly<Record<Radius, number>> = { close: 0.9, medium: 1.5, wide: 2.6 }
const CODECS = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
export interface FilmResult extends Print {
  readonly seconds: number
  readonly frames: number
  readonly late: number
  readonly width: number
  readonly height: number
}
const wait = (ms: number): Promise<void> => new Promise(r => setTimeout(r, Math.max(0, ms)))
/** PassNode needs a browser-frame boundary after resize. Visibility/abort also
 * release the wait, so a hidden or cancelled export can still restore promptly. */
const frameBoundary = (signal?: AbortSignal): Promise<void> => {
  if (document.hidden || signal?.aborted) return Promise.resolve()
  return new Promise(resolve => {
    const done = (): void => {
      cancelAnimationFrame(id)
      document.removeEventListener('visibilitychange', done)
      signal?.removeEventListener('abort', done)
      resolve()
    }
    const id = requestAnimationFrame(done)
    document.addEventListener('visibilitychange', done, { once: true })
    signal?.addEventListener('abort', done, { once: true })
  })
}

function centreFor(engine: Engine, shot: Shot): { x: number; z: number; y: number; size: number } {
  const pose = engine.rig.getPose()
  if (shot === 'grand' || shot === 'orbit-360') {
    const g = engine.world.flora.grand
    if (g.lobes.length > 0) return { x: g.base.x, z: g.base.z, y: g.base.y + g.stats.crownTop * 0.45, size: g.stats.crownTop }
  }
  return { x: pose.position[0], z: pose.position[2], y: pose.position[1], size: 26 }
}

export async function film(
  engine: Engine,
  provenance: Provenance,
  options: FilmOptions,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<FilmResult> {
  signal?.throwIfAborted()
  const closed = options.shot === 'orbit-360'
  const seconds = closed ? ORBIT_360_SECONDS : options.seconds
  const speed = options.speed ?? 'slow'
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 30 ||
    !['walk', 'orbit', 'grand', 'orbit-360'].includes(options.shot) || !(options.radius in RADIUS) || !(speed in FILM_SPEED)) {
    throw new Error('Choose a supported recording length, shot and speed.')
  }
  const mime = CODECS.find(c => MediaRecorder.isTypeSupported(c))
  if (!mime) throw new Error('This browser cannot record video from a canvas.')
  const frames = Math.max(1, Math.round(seconds * FILM_FPS))
  const centre = centreFor(engine, options.shot)
  const radius = Math.max(12, centre.size * RADIUS[options.radius])
  const wasPose = engine.rig.getPose(), wasMode = engine.rig.mode
  const wasPaused = engine.paused, wasWalk = engine.walk
  const wasT = engine.world.timeline.t, wasFrozen = engine.world.timeline.frozen
  const wasInput = { ...engine.rig.input }, wasClock = { ...engine.clock }
  const wasRevisionTime = engine.world.captureRevisionTime
  const wasRatio = engine.renderer.getPixelRatio()
  const ratio = filmPixelRatio(engine.canvas.clientWidth, engine.canvas.clientHeight, maxDimension(engine))
  const poses = options.shot === 'walk'
    ? walkFrames(wasPose, frames, speed, heightFor)
    : orbitFrames(centre, radius, frames, heightFor, wasPose.fov, closed)
  let stream: MediaStream | undefined, recorder: MediaRecorder | undefined
  let recorderError: Error | undefined, resolveFinished = (): void => {}
  const finished = new Promise<void>(resolve => { resolveFinished = resolve })
  const chunks: Blob[] = []
  let late = 0
  let width = 0, height = 0
  const checkRecording = (): void => {
    signal?.throwIfAborted()
    if (document.hidden) throw new Error('Recording stopped because this tab was hidden. Keep it visible while recording.')
    if (width && (engine.canvas.width !== width || engine.canvas.height !== height)) {
      throw new Error('Recording stopped because the window was resized. Please record again.')
    }
    if (recorderError) throw recorderError
  }
  try {
    engine.paused = true
    engine.walk = null
    engine.world.captureRevisionTime = wasT
    checkRecording()
    if (ratio !== wasRatio) {
      engine.renderer.setPixelRatio(ratio)
      engine.resize()
    }
    width = engine.canvas.width; height = engine.canvas.height
    await frameBoundary(signal)
    checkRecording()
    engine.rig.setPose(poses[0])
    engine.world.timeline.setTime(wasT)
    engine.world.resettle(engine.rig.camera)
    engine.step(2)
    await engine.settle()
    checkRecording()
    stream = engine.canvas.captureStream(0)
    const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined
    if (!track || typeof track.requestFrame !== 'function') throw new Error('This browser cannot capture individual video frames.')
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: FILM_BITRATE })
    recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data) }
    recorder.onstop = resolveFinished
    recorder.onerror = () => { recorderError = new Error('The browser stopped recording. Please try again.'); resolveFinished() }
    track.onended = () => { recorderError = new Error('The video capture was interrupted.') }
    recorder.start()
    let due = performance.now()
    for (let i = 0; i < frames; i++) {
      checkRecording()
      if (recorder.state !== 'recording') throw new Error('The recorder stopped before the shot finished.')
      engine.rig.setPose(poses[i])
      engine.world.timeline.setTime(closed ? loopTime(wasT, i, frames) : filmTime(wasT, i))
      engine.step(2)
      await engine.settle()
      checkRecording()
      track.requestFrame()
      due += 1000 / FILM_FPS
      const now = performance.now()
      if (now > due) { late++; due = now }
      else await wait(due - now)
      onProgress?.(i + 1, frames)
    }
    checkRecording()
    recorder.stop()
    await finished
    if (recorderError) throw recorderError
  } finally {
    try {
      if (recorder && recorder.state !== 'inactive') { recorder.stop(); await finished }
    } finally {
      for (const track of stream?.getTracks() ?? []) { track.onended = null; track.stop() }
      try {
        Object.assign(engine.rig.input, wasInput)
        engine.world.timeline.setTime(wasT)
        engine.rig.setPose(wasPose)
        if (wasMode !== 'posed') engine.rig.setMode(wasMode)
        engine.renderer.setPixelRatio(wasRatio)
        engine.resize()
        engine.world.resettle(engine.rig.camera)
        engine.walk = wasWalk
        await frameBoundary()
        engine.render()
        await engine.settle()
      } finally {
        engine.world.captureRevisionTime = wasRevisionTime
        if (!wasFrozen) engine.world.timeline.thaw()
        Object.assign(engine.clock, wasClock)
        engine.walk = wasWalk
        engine.paused = wasPaused
      }
    }
  }
  const blob = new Blob(chunks, { type: mime })
  if (blob.size === 0) throw new Error('The recorder produced nothing. This browser may not allow canvas capture.')
  return { blob, filename: filenameFor(provenance, `film-${options.shot}${options.shot === 'walk' ? `-${speed}` : ''}`, 'webm'), scale: ratio / wasRatio, seconds, frames, late, width, height }
}
