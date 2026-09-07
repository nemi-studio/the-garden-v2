/** Matte petals lifting from the meadow. CPU positions are analytic in virtual time,
 * and are the same records the drawing machine reads. No accumulated particle physics. */
import type { PerspectiveCamera } from 'three/webgpu'
import { rngFor } from '../engine/rng'
import { paintedLeafGeometry } from '../render/paintedGarden'
import { MarkCloud } from './marks'
import { world, fromWorld, type ResolvedWorld } from './garden'
import { heightFor } from './terrain'
import { bloomSeedFloor, bloomSeedFloorFrom, mutedBloomColor, mutedBloomColorFrom } from './palette'

const TILE = 24, N = 5, PER_TILE = 24, STRIDE = 7
export const PAINTED_PETAL_CAPACITY = N * N * PER_TILE
const TAU = Math.PI * 2
const amount = (w: ResolvedWorld): number => Math.min(1, w.species.blooms) *
  ({ none: 0, rare: 0.22, occasional: 0.5, frequent: 0.8, abundant: 1 }[w.schema.palette.blooms])

export class PaintedPetals {
  readonly cloud = new MarkCloud({ name: 'flora:painted-petals', capacity: PAINTED_PETAL_CAPACITY,
    geometry: paintedLeafGeometry(), paintedKind: 'crown', fadeRadius: 46, fadeBand: 0.35, pair: true })
  private readonly anchors = new Float64Array(PAINTED_PETAL_CAPACITY * STRIDE)
  private cx = NaN
  private cz = NaN

  update(camera: PerspectiveCamera, t: number): void {
    const cx = Math.floor(camera.position.x / TILE), cz = Math.floor(camera.position.z / TILE)
    const w = world(), from = fromWorld()
    if (cx !== this.cx || cz !== this.cz) {
      this.cx = cx; this.cz = cz
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const tx = cx + dx, tz = cz + dz, slot = ((tx % N + N) % N) + ((tz % N + N) % N) * N
        const r = rngFor(`${w.seed}:painted:v2:petals:${tx}:${tz}`)
        for (let k = 0; k < PER_TILE; k++) {
          const o = (slot * PER_TILE + k) * STRIDE
          // x,z, phase, acceptance, size, lift, tint — fixed arity for every candidate.
          this.anchors.set([tx * TILE + r() * TILE, tz * TILE + r() * TILE, r() * TAU,
            r(), 0.055 + r() * 0.055, 0.25 + r() * 1.1, r()], o)
        }
      }
    }
    for (let i = 0; i < PAINTED_PETAL_CAPACITY; i++) {
      const o = i * STRIDE, a = this.anchors, phase = a[o + 2], accept = a[o + 3]
      const a0 = accept < amount(from) ? 1 : 0, a1 = accept < amount(w) ? 1 : 0
      if (!a0 && !a1) { this.cloud.hide(i); continue }
      const x = a[o] + Math.sin(t * 0.29 + phase) * 1.1
      const z = a[o + 1] + Math.cos(t * 0.23 + phase) * 0.8
      const hop = Math.sin(t * 0.52 + phase) ** 2
      const y = heightFor(x, z) + 0.08 + hop * a[o + 5], size = a[o + 4]
      const floor = bloomSeedFloor(), fFloor = bloomSeedFloorFrom(), tint = 0.65 + a[o + 6] * 0.35
      const c = mutedBloomColor(floor + (1 - floor) * tint, 0.28, 0.90)
      const cf = mutedBloomColorFrom(fFloor + (1 - fFloor) * tint, 0.28, 0.90)
      this.cloud.set(i, x, y, z, size * 0.6, size * 0.18, size, 0.4 + Math.sin(t * 1.2 + phase) * 0.7,
        phase + Math.sin(t * 0.37 + phase), Math.sin(t * 0.81 + phase) * 0.8, cf.linear, 0)
      this.cloud.setPair(i, a0, a1, accept, c.linear)
    }
    this.cloud.commit(this.cloud.capacity)
  }
}
