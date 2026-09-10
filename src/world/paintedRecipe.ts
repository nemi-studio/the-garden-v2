/** The study's tree grammar, expressed as CPU records for rendering, shade and drawing.
 * Capacities are engine constants. Each tree owns its stream; colour never moves wood. */
import { rngFor } from '../engine/rng'
import { HANG_DROP, HANG_REACH, CANOPY_SWAY } from '../render/skyTreeStudy'
import type { Armature, Limb, Lobe } from './flora'

export const PAINTED_LOBE_SLOTS = 12
export const PAINTED_LIMB_SLOTS = 13 // leader, seven boughs, five roots
const TAU = Math.PI * 2

export interface PaintedTreeSpec {
  x: number; z: number; height: number; width: number; seed: string; blossom?: boolean
  habit?: 'open' | 'pendant'
}

export function paintedTree(spec: PaintedTreeSpec, ground: (x: number, z: number) => number): Armature {
  const { x, z, height: h, width, blossom = false } = spec
  const r = rngFor(`${spec.seed}:painted:v2:structure`), gy = ground(x, z)
  const bearing = r() * TAU, leanX = Math.cos(bearing) * h * 0.13, leanZ = Math.sin(bearing) * h * 0.13
  const limbs: Limb[] = [], lobes: Lobe[] = []
  const limb = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, radius: number, bow: number): void => {
    const dx = bx - ax, dy = by - ay, dz = bz - az, length = Math.hypot(dx, dy, dz)
    const tilt = Math.acos(dy / length), angle = Math.atan2(dz, dx)
    limbs.push({ x: (ax + bx) / 2, y: (ay + by) / 2, z: (az + bz) / 2, radius, length,
      rotX: 0, rotY: Math.PI - angle, rotZ: tilt,
      bowX: Math.cos(bearing) * bow, bowZ: Math.sin(bearing) * bow,
      tipX: bx, tipY: by, tipZ: bz })
  }
  limb(x, gy, z, x + leanX, gy + h * 0.87, z + leanZ, h * 0.034, -h * 0.045)
  const lobe = (lx: number, ly: number, lz: number, rx: number, ry: number, rz: number, hue: number, light: number): void => {
    // Two entrance habits, without moving their anchors or consuming another draw.
    // The open tree separates its broad shelves; the pendant tree carries longer drops.
    if (spec.habit === 'open') {
      const shelf = rx > ry
      rx *= shelf ? 1.12 : 0.84; ry *= shelf ? 0.68 : 1; rz *= shelf ? 1.08 : 0.84
    }
    if (spec.habit === 'pendant') {
      const shelf = rx > ry
      rx *= shelf ? 0.94 : 0.82; ry *= shelf ? 0.88 : 1.10; rz *= 0.84
    }
    lobes.push({ x: x + lx, y: gy + ly, z: z + lz, r: rx, h: ry, d: rz,
      phase: r() * TAU, hue, light, blossom, w: rx * ry,
      ...(spec.habit ? { printScale: spec.habit === 'open' ? 0.72 : 1.06 } : {}) })
  }
  lobe(leanX, h * 0.90, leanZ, width * 0.77, h * 0.19, width * 0.64, 0.23, 0.85)
  for (let b = 0; b < 7; b++) {
    const a = b * 2.39996 + r() * 0.65, f = 0.44 + b / 7 * 0.38
    const reach = width * (0.30 + r() * 0.43), broad = b < 3
    const cx = leanX + Math.cos(a) * reach, cy = h * (0.72 + r() * 0.19), cz = leanZ + Math.sin(a) * reach
    const rootBow = -h * 0.045 * (Math.sin(f * Math.PI) + 0.6 * Math.sin(f * TAU))
    limb(x + leanX * f + Math.cos(bearing) * rootBow, gy + h * 0.87 * f,
      z + leanZ * f + Math.sin(bearing) * rootBow, x + cx, gy + cy, z + cz, h * 0.018, h * 0.012)
    const rx = width * ((broad ? 0.33 : 0.16) + r() * 0.10)
    const ry = h * ((broad ? 0.12 : 0.20) + r() * 0.055)
    const rz = width * ((broad ? 0.30 : 0.16) + r() * 0.12), hue = 0.10 + r() * 0.50
    lobe(cx, cy, cz, rx, ry, rz, hue, 0.73 + r() * 0.22)
    if (b % 2 === 0) lobe(cx + Math.cos(a) * rx * 0.5, cy - ry * 0.7,
      cz + Math.sin(a) * rz * 0.4, rx * 0.61, ry * 0.61, rz * 0.61, hue, 0.69 + r() * 0.2)
  }
  for (let k = 0; k < 5; k++) {
    const rootU = r(), a = k * TAU / 5 + bearing + (rootU - 0.5) * 0.7
    const reach = (1.25 + rootU * 0.8) * Math.min(1, h / 12)
    const dx = Math.cos(a) * reach, dz = Math.sin(a) * reach
    limb(x, gy + h * (0.012 + rootU * 0.01), z, x + dx, ground(x + dx, z + dz) + 0.025, z + dz, h * (0.009 + rootU * 0.006), 0.02)
  }
  // Include the deformed skin and the longest hanging sprays in the query envelope.
  const cx = x + leanX, cz = z + leanZ
  let lo = Infinity, hi = -Infinity, cr = 0
  for (const l of lobes) {
    lo = Math.min(lo, l.y - l.h * 1.30 - (blossom ? 0.5 : 1.7) * HANG_DROP - CANOPY_SWAY * 0.2)
    hi = Math.max(hi, l.y + l.h * 1.30 + CANOPY_SWAY * 0.2)
    cr = Math.max(cr, Math.hypot(l.x - cx, l.z - cz) + Math.max(l.r, l.d!) * 1.30 + 0.5 * HANG_REACH + CANOPY_SWAY * 1.1)
  }
  return { limbs, lobes, cx, cy: (lo + hi) / 2, cz, cr, ch: (hi - lo) / 2, branches: 7 }
}

/** Shared by the skin and its leaves. Per-lobe phase prevents repeated ball silhouettes. */
export function paintedEnvelope(x: number, y: number, z: number, phase = 0.7): number {
  return 1 + 0.22 * Math.sin(x * 6 + phase) * Math.sin(z * 5 - y * 3)
    + 0.075 * Math.sin(y * 11 + x * 7 + phase)
}
