/** Engine-owned woodland traits. These are a tree's stable visual identity, never
 * schema fields or new placement draws. Zero retains the original/blossom recipe. */
import { rngFor } from '../engine/rng'

export type WoodlandStyle = 0 | 1 | 2 | 3 | 4
export const WOODLAND = [
  { name: 'Original', height: 1, width: 1, print: 1, leafWidth: 1, leafLength: 1, hang: 1, sway: 1, pace: 1 },
  { name: 'Silver birch', height: 1.08, width: .52, print: .72, leafWidth: .83, leafLength: .85, hang: .65, sway: 1.10, pace: 1.12 },
  { name: 'Weeping willow', height: .84, width: .90, print: .95, leafWidth: .45, leafLength: 1.70, hang: 2.05, sway: 1.35, pace: .73 },
  { name: 'English oak', height: .93, width: .94, print: 1.08, leafWidth: 1.08, leafLength: 1.12, hang: .50, sway: .58, pace: .82 },
  { name: 'Copper beech', height: 1.02, width: .70, print: .93, leafWidth: .92, leafLength: 1.06, hang: .80, sway: .82, pace: .92 },
] as const

/** Extra identity stream: changing a profile cannot shift any existing candidate,
 * acceptance, blossom, structure or colour draw. Birch/oak are the common additions. */
export function woodlandStyle(identity: string): WoodlandStyle {
  const u = rngFor(`${identity}:woodland:v1:kind`)()
  return u < .24 ? 0 : u < .50 ? 1 : u < .62 ? 2 : u < .88 ? 3 : 4
}
