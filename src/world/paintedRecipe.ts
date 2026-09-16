/** The study's tree grammar, expressed as CPU records for rendering, shade and drawing.
 * Capacities are engine constants. Each tree owns its stream; colour never moves wood. */
import { rngFor } from '../engine/rng'
import { HANG_DROP, HANG_REACH, CANOPY_SWAY } from '../render/skyTreeStudy'
import type { Armature, Limb, Lobe } from './flora'
import { WOODLAND, type WoodlandStyle } from './woodland'

export const PAINTED_LOBE_SLOTS = 12
export const PAINTED_LIMB_SLOTS = 13 // leader, seven boughs, five roots
const TAU = Math.PI * 2

export interface PaintedTreeSpec {
  x: number; z: number; height: number; width: number; seed: string; blossom?: boolean
  habit?: 'open' | 'pendant'
  style?: WoodlandStyle
}

export function paintedTree(spec: PaintedTreeSpec, ground: (x: number, z: number) => number): Armature {
  if (spec.style && !spec.blossom) return woodlandTree(spec, ground)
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

/** Four woodland architectures in the existing 13 limbs / 12 lobes. Every profile
 * consumes the same private stream; branch tips and leaf masses are one CPU recipe. */
function woodlandTree(spec: PaintedTreeSpec, ground: (x: number, z: number) => number): Armature {
  const { x, z, height: h, width: w } = spec, style = spec.style!, profile = WOODLAND[style]
  const r = rngFor(`${spec.seed}:woodland:v1:structure`), gy = ground(x, z)
  const bearing = r() * TAU, lean = h * (.035 + r() * .055)
  const dx = Math.cos(bearing) * lean, dz = Math.sin(bearing) * lean
  const trunkFraction = style === 2 ? .65 : style === 3 ? .68 : .90
  const radius = h * (style === 1 ? .021 : style === 3 ? .047 : .033)
  const bow = -h * (style === 1 ? .023 : style === 3 ? .055 : .033)
  const limbs: Limb[] = [], lobes: Lobe[] = []
  const limb = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, radius: number, bend: number) => {
    const xx = bx - ax, yy = by - ay, zz = bz - az, length = Math.hypot(xx, yy, zz)
    limbs.push({ x: (ax + bx) / 2, y: (ay + by) / 2, z: (az + bz) / 2, radius, length,
      rotX: 0, rotY: Math.PI - Math.atan2(zz, xx), rotZ: Math.acos(yy / length),
      bowX: Math.cos(bearing) * bend, bowZ: Math.sin(bearing) * bend, tipX: bx, tipY: by, tipZ: bz })
  }
  const lobe = (xx: number, yy: number, zz: number, rx: number, ry: number, rz: number, hue: number) => {
    lobes.push({ x: x + xx, y: gy + yy, z: z + zz, r: rx, h: ry, d: rz, w: rx * ry,
      phase: r() * TAU, hue, light: .78 + hue * .12, style, printScale: profile.print })
  }
  limb(x, gy, z, x + dx, gy + h * trunkFraction, z + dz, radius, bow)
  lobe(dx, h * (style === 2 ? .82 : .92), dz,
    w * (style === 1 ? .30 : style === 2 ? .52 : style === 3 ? .44 : .36),
    h * (style === 1 ? .15 : style === 2 ? .105 : style === 3 ? .12 : .17), w * .30, .23)
  for (let b = 0; b < 7; b++) {
    const a = bearing + b * 2.39996 + r() * .50, reachU = r(), heightU = r(), sizeU = r(), hue = r()
    const level = b / 6, f = .40 + level * .48
    const reach = w * (style === 1 ? (.38 + reachU * .22) * (1 - level * .48)
      : style === 4 ? (.44 + reachU * .22) * (1 - level * .40) : style === 3 ? .54 + reachU * .32 : .38 + reachU * .30)
    const tipY = h * (style === 1 ? .55 + level * .35 + heightU * .035
      : style === 4 ? .58 + level * .31 + heightU * .035 : style === 3 ? .58 + heightU * .23 : .68 + heightU * .18)
    const xx = dx * f + Math.cos(a) * reach, zz = dz * f + Math.sin(a) * reach
    const bend = bow * (Math.sin(f * Math.PI) + .6 * Math.sin(f * TAU))
    limb(x + dx * f + Math.cos(bearing) * bend, gy + h * trunkFraction * f,
      z + dz * f + Math.sin(bearing) * bend, x + xx, gy + tipY, z + zz,
      radius * (style === 3 ? .52 : .34), h * (style === 3 ? .035 : .012))
    const rx = w * (style === 1 ? .17 + sizeU * .07 : style === 2 ? .15 + sizeU * .08
      : style === 3 ? .28 + sizeU * .12 : .26 + sizeU * .08)
    const ry = h * (style === 1 ? .13 + sizeU * .045 : style === 2 ? .20 + sizeU * .06
      : style === 3 ? .075 + sizeU * .045 : .14 + sizeU * .035)
    const cy = tipY - (style === 2 ? ry * .65 : 0)
    lobe(xx, cy, zz, rx, ry, rx * .78, hue)
    if (b % 2 === 0) lobe(xx + Math.cos(a) * rx * .68, cy - ry * (style === 2 ? 1.15 : .55),
      zz + Math.sin(a) * rx * .55, rx * .48, ry * (style === 2 ? .85 : .67), rx * .41, hue)
  }
  for (let k = 0; k < 5; k++) {
    const u = r(), a = bearing + k * TAU / 5 + (u - .5) * .7
    const reach = (1.25 + u * .8) * Math.min(1, h / 12) * (style === 1 ? .60 : 1)
    const xx = x + Math.cos(a) * reach, zz = z + Math.sin(a) * reach
    limb(x, gy + h * (.012 + u * .01), z, xx, ground(xx, zz) + .025, zz,
      radius * (.24 + u * .15), .02)
  }
  const cx = x + dx, cz = z + dz
  let lo = Infinity, hi = -Infinity, cr = 0
  for (const l of lobes) {
    lo = Math.min(lo, l.y - l.h * 1.30 - 1.7 * HANG_DROP * profile.hang - CANOPY_SWAY * profile.sway * .2)
    hi = Math.max(hi, l.y + l.h * 1.30 + CANOPY_SWAY * profile.sway * .2)
    cr = Math.max(cr, Math.hypot(l.x - cx, l.z - cz) + Math.max(l.r, l.d!) * 1.30
      + .5 * HANG_REACH + CANOPY_SWAY * profile.sway * 1.1)
  }
  return { limbs, lobes, cx, cy: (lo + hi) / 2, cz, cr, ch: (hi - lo) / 2, branches: 7 }
}

/** Shared by the skin and its leaves. Per-lobe phase prevents repeated ball silhouettes. */
export function paintedEnvelope(x: number, y: number, z: number, phase = 0.7): number {
  return 1 + 0.22 * Math.sin(x * 6 + phase) * Math.sin(z * 5 - y * 3)
    + 0.075 * Math.sin(y * 11 + x * 7 + phase)
}
