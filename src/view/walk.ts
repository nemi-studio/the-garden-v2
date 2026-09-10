import type { Pose } from './rig'

/** A quiet, closed walk from the current view. Camera state, never garden data.
 * Analytic in elapsed virtual seconds: frame rate and a pause cannot bend the route. */
export interface WalkStart { readonly pose: Pose; readonly t: number; readonly heldAt?: number }
const FORWARD_RADIUS = 24
const ANGULAR_SPEED = 0.018
/** The guided walk's unhurried forward pace, also offered by Film. */
export const GUIDED_WALK_SPEED = FORWARD_RADIUS * ANGULAR_SPEED

export function walkPose(start: WalkStart, t: number, ground: (x: number, z: number) => number, eye: number): Pose {
  const [x0, y0, z0] = start.pose.position
  const dx = start.pose.target[0] - x0, dz = start.pose.target[2] - z0
  const n = Math.hypot(dx, dz) || 1
  const fx = dx / n, fz = dz / n
  const age = Math.max(0, t - start.t)
  // Acceleration from rest; the first pose is exactly the view the visitor chose.
  const a = ANGULAR_SPEED * (age - 3 * (1 - Math.exp(-age / 3)))
  const forward = FORWARD_RADIUS * Math.sin(a), side = 10 * (1 - Math.cos(a))
  const x = x0 + fx * forward - fz * side
  const z = z0 + fz * forward + fx * side
  const settle = 1 - Math.exp(-age / 3)
  const y = ground(x, z) + eye + (y0 - ground(x0, z0) - eye) * (1 - settle)
  const vx = fx * FORWARD_RADIUS * Math.cos(a) - fz * 10 * Math.sin(a)
  const vz = fz * FORWARD_RADIUS * Math.cos(a) + fx * 10 * Math.sin(a)
  const v = Math.hypot(vx, vz)
  const initialPitch = (start.pose.target[1] - y0) / n
  return { position: [x, y, z], target: [x + vx / v * 10, y + initialPitch * 10 * (1 - settle), z + vz / v * 10], fov: start.pose.fov }
}
