import type { Pose } from '../view/rig'
import { GUIDED_WALK_SPEED } from '../view/walk'
import { EYE_HEIGHT, EYE_SMOOTHING, SPRINT_SPEED, WALK_SPEED } from '../world/config'
import type { WalkSpeed } from './options'

export const FILM_FPS = 30
export const FILM_SPEED: Readonly<Record<WalkSpeed, number>> = {
  slow: GUIDED_WALK_SPEED, medium: WALK_SPEED, fast: SPRINT_SPEED,
}
export const filmTime = (start: number, frame: number): number => start + frame / FILM_FPS
/** A closed ambient breath for the portfolio loop, never faster than live time.
 * It moves forward then back, gently stopping at each turn. No cut or blended frames. */
export function loopTime(start: number, frame: number, frames: number): number {
  if (frame <= 0 || frame >= frames - 1) return start
  const duration = (frames - 1) / FILM_FPS
  return start + duration / (Math.PI * 2) * (1 - Math.cos(frame / (frames - 1) * Math.PI * 2))
}
/** Constant pace through most of the turn; ease the first/last tenth into a still seam. */
export function loopTurn(frame: number, frames: number): number {
  const u = Math.max(0, Math.min(1, frame / Math.max(1, frames - 1))), ramp = .1
  const enter = (v: number): number => { const s = v / ramp; return ramp * (s ** 3 - .5 * s ** 4) / (1 - ramp) }
  return u < ramp ? enter(u) : u > 1 - ramp ? 1 - enter(1 - u) : (u - ramp / 2) / (1 - ramp)
}
type Ground = (x: number, z: number) => number

/** Same 60Hz terrain-following eye relaxation as the walking rig, sampled at 30fps.
 * Precompute camera poses so keyboard/mouse input and capture delays cannot alter a shot.
 * Frame zero is the current view. Speed affects only distance, never the world's time. */
export function walkFrames(start: Pose, frames: number, speed: WalkSpeed, ground: Ground): Pose[] {
  const [x0, y0, z0] = start.position
  const dx = start.target[0] - x0, dz = start.target[2] - z0
  const length = Math.hypot(dx, dz)
  const fx = length > 1e-8 ? dx / length : 0, fz = length > 1e-8 ? dz / length : -1
  let y = y0
  const poses: Pose[] = []
  for (let i = 0; i < frames; i++) {
    const distance = FILM_SPEED[speed] * i / FILM_FPS
    const x = x0 + fx * distance, z = z0 + fz * distance
    poses.push({ position: [x, y, z], target: [start.target[0] + x - x0, start.target[1] + y - y0, start.target[2] + z - z0], fov: start.fov })
    for (let step = 1; step <= 2; step++) {
      const d = FILM_SPEED[speed] * (i * 2 + step) / 60
      const target = ground(x0 + fx * d, z0 + fz * d) + EYE_HEIGHT
      y += (target - y) * (1 - Math.exp(-EYE_SMOOTHING / 60))
    }
  }
  return poses
}

/** Survey the complete recorded circle once. One altitude clears its highest ground;
 * both camera altitude and target remain fixed throughout the orbit. */
export function orbitFrames(centre: {x:number;y:number;z:number}, radius: number, frames: number, ground: Ground, fov?: number, closed = false): Pose[] {
  const points = Array.from({length: frames}, (_, i) => {
    if (closed && i === frames - 1) return [centre.x, centre.z + radius] as const
    const a = (closed ? loopTurn(i, frames) : i / frames) * Math.PI * 2
    return [centre.x + Math.sin(a) * radius, centre.z + Math.cos(a) * radius] as const
  })
  const y = Math.max(...points.map(([x,z]) => ground(x,z))) + 6
  return points.map(([x,z]) => ({position:[x,y,z],target:[centre.x,centre.y,centre.z],fov}))
}
