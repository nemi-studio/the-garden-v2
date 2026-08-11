/**
 * ONE noise implementation. Smooth-interpolated value noise with an analytic gradient,
 * keyed off the integer lattice hash (LAWS.md §1).
 *
 * Extracted from terrain.ts in Phase 2, when the region field became a second consumer.
 * The extraction is the point: a world with two "value noise" functions in it has two
 * definitions of what its own shape is, and they diverge the first time someone tunes
 * one. Everything spatial in this world — terrain height, region density, grove
 * placement — comes through here.
 *
 * The GRADIENT is what makes it worth having analytically rather than by finite
 * difference: it gives the terrain exact surface normals for one evaluation instead of
 * four, and those normals are a pure function of position rather than of local mesh
 * spacing, so the shading does not shimmer when the ground mesh re-centres (LAWS §4).
 */

import { latticeHashSigned } from './rng.ts'

export interface NoiseSample {
  v: number
  dx: number
  dz: number
}

/** Scratch, module-scoped so the hot path allocates nothing. */
const _n: NoiseSample = { v: 0, dx: 0, dz: 0 }

/**
 * Value noise at (x, z) in LATTICE units (the caller divides by wavelength), with its
 * gradient in the same units. Writes into a shared scratch — copy if you keep it.
 */
export function valueNoise(x: number, z: number, seed: number): NoiseSample {
  const xi = Math.floor(x)
  const zi = Math.floor(z)
  const fx = x - xi
  const fz = z - zi
  const u = fx * fx * (3 - 2 * fx)
  const du = 6 * fx * (1 - fx)
  const w = fz * fz * (3 - 2 * fz)
  const dw = 6 * fz * (1 - fz)
  const a = latticeHashSigned(xi, zi, seed)
  const b = latticeHashSigned(xi + 1, zi, seed)
  const c = latticeHashSigned(xi, zi + 1, seed)
  const d = latticeHashSigned(xi + 1, zi + 1, seed)
  const k1 = b - a
  const k2 = c - a
  const k3 = a - b - c + d
  _n.v = a + k1 * u + k2 * w + k3 * u * w
  _n.dx = (k1 + k3 * w) * du
  _n.dz = (k2 + k3 * u) * dw
  return _n
}

/** Just the value, when the gradient is not wanted. Signed, roughly [-1, 1]. */
export function noiseValue(x: number, z: number, seed: number): number {
  return valueNoise(x, z, seed).v
}

/** Fractal sum of `octaves` octaves, each half the wavelength and `gain` the amplitude.
 *  Returns roughly [-1, 1]; normalised by the amplitude sum so `gain` does not change
 *  the range. */
export function fbm(
  x: number,
  z: number,
  seed: number,
  wavelength: number,
  octaves: number,
  gain = 0.5,
): number {
  let sum = 0
  let norm = 0
  let amp = 1
  let inv = 1 / wavelength
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * inv, z * inv, seed + i * 0x9e3779b1).v
    norm += amp
    amp *= gain
    inv *= 2
  }
  return sum / norm
}

/** GLSL smoothstep, on the CPU. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}
