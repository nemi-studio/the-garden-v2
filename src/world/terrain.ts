/**
 * THE TERRAIN — one height function, one mesh built from it.
 *
 * `heightFor(x, z)` is the SINGLE SOURCE OF TRUTH (LAWS.md §4). The ground mesh, the
 * first-person camera, the ground dust, and anything that ever gets planted here read
 * this same function. It is a PURE FUNCTION OF POSITION — deterministic, seeded,
 * continuous, and total over the whole float range including negatives — so it has no
 * traversal order, no accumulation, and no "build the world first" step. That is what
 * makes a second consumer free to add.
 *
 * The mesh is a CAMERA-CENTRED POLAR GRID, not a clipmap of square LOD rings. Rings grow
 * geometrically, so every triangle subtends roughly the same angle from the eye —
 * automatic LOD with ONE continuous surface, hence no LOD seams to stitch and no cracks
 * to fix. Because it is centred on the camera and reaches GROUND_RADIUS (3200u) while
 * the haze closes at ~400u, the ground ALWAYS extends past visibility: NO RIM by
 * construction, from any pose (LOOK.md §4). The re-centre snap moves only the
 * tessellation — the surface itself is fixed in world space, so nothing swims.
 */

import { BufferAttribute, BufferGeometry, Mesh, MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, color, mix, normalWorld, positionWorld, smoothstep, float } from 'three/tsl'
import { valueNoise } from '../engine/noise'
import { PALETTE, colorOf } from './palette'
import { densityAt, densityFrom } from './field'
import { onWorld } from './garden'
import { tendRamp } from './tend'
import {
  GROUND_FAR_GROWTH,
  GROUND_INNER_R,
  GROUND_MID_GROWTH,
  GROUND_MID_R,
  GROUND_NEAR_R,
  GROUND_NEAR_STEP,
  GROUND_RADIUS,
  GROUND_SEGMENTS,
  GROUND_SNAP,
  TERRAIN_OCTAVES,
} from './config'

/** A TSL node — `@types/three`'s TSL surface is deliberately loose. */
type TslNode = any

// ── The height field ──────────────────────────────────────────────────────────

/**
 * Per-octave lattice seeds, hashed once per world from the octave suffix streams.
 *
 * Cached in a module local via `onWorld` rather than read from `world()` per octave. This
 * is the hottest function in the engine — four octaves × four lattice hashes, called once
 * per terrain vertex and once per planted mark, several hundred thousand times per
 * re-tile — and it is the one place where a property lookup for the sake of tidiness would
 * show up in the profile.
 *
 * The TERRAIN ITSELF is not in the schema (SCHEMA.md §3). The land is the seed's; the
 * garden growing on it is the schema's. What changes here between two fixtures on the same
 * seed is nothing at all.
 */
let OCTAVE_SEEDS: number[] = []
onWorld((w) => {
  OCTAVE_SEEDS = w.seeds.terrain.slice()
})

export type HeightSample = { h: number; gx: number; gz: number }

const _sample: HeightSample = { h: 0, gx: 0, gz: 0 }

/** Height AND surface gradient at (x,z). Writes into a shared scratch — copy if kept. */
export function heightAndGrad(x: number, z: number): HeightSample {
  let h = 0
  let gx = 0
  let gz = 0
  for (let i = 0; i < TERRAIN_OCTAVES.length; i++) {
    const { wavelength, amplitude } = TERRAIN_OCTAVES[i]
    const inv = 1 / wavelength
    const n = valueNoise(x * inv, z * inv, OCTAVE_SEEDS[i])
    h += amplitude * n.v
    gx += amplitude * inv * n.dx
    gz += amplitude * inv * n.dz
  }
  _sample.h = h
  _sample.gx = gx
  _sample.gz = gz
  return _sample
}

/**
 * THE height function. Deterministic, seeded, continuous, C1. Everything that needs to
 * know where the ground is calls this and only this.
 */
export function heightFor(x: number, z: number): number {
  return heightAndGrad(x, z).h
}

// ── The mesh ──────────────────────────────────────────────────────────────────

/** Ring radii: uniform near field, then two geometric zones. */
function buildRadii(): Float32Array {
  const radii: number[] = []
  for (let r = GROUND_INNER_R; r < GROUND_NEAR_R; r += GROUND_NEAR_STEP) radii.push(r)
  let r = GROUND_NEAR_R
  while (r < GROUND_MID_R) {
    radii.push(r)
    r *= GROUND_MID_GROWTH
  }
  while (r < GROUND_RADIUS) {
    radii.push(r)
    r *= GROUND_FAR_GROWTH
  }
  radii.push(GROUND_RADIUS)
  return Float32Array.from(radii)
}

export class TerrainField {
  readonly mesh: Mesh
  readonly material: MeshStandardNodeMaterial
  readonly vertexCount: number
  readonly triangleCount: number

  private readonly radii: Float32Array
  private readonly cosT: Float32Array
  private readonly sinT: Float32Array
  private readonly positions: Float32Array
  private readonly normals: Float32Array
  private readonly regions: Float32Array
  /** PHASE 4 · the same vertex's region weight in the world being tended TO. The ground
   *  carries the density field, so a cover revision repaints the land all the way to the
   *  horizon — and it has to do it on the same wave the marks arrive on, or the meadow
   *  changes colour before the grass in it changes. */
  private readonly regionsB: Float32Array
  private readonly posAttr: BufferAttribute
  private readonly normAttr: BufferAttribute
  private readonly regionAttr: BufferAttribute
  private readonly regionBAttr: BufferAttribute
  /** Lattice-snapped centre the mesh is currently built around. NaN = never built. */
  private centreX = Number.NaN
  private centreZ = Number.NaN
  /** Rebuild counter — surfaced in the debug API so the harness can see re-centres. */
  rebuilds = 0

  constructor() {
    this.radii = buildRadii()
    const S = GROUND_SEGMENTS
    this.cosT = new Float32Array(S)
    this.sinT = new Float32Array(S)
    for (let s = 0; s < S; s++) {
      const t = (s / S) * Math.PI * 2
      this.cosT[s] = Math.cos(t)
      this.sinT[s] = Math.sin(t)
    }

    // Vertex layout: one hub vertex, then rings × segments.
    const rings = this.radii.length
    this.vertexCount = 1 + rings * S
    this.positions = new Float32Array(this.vertexCount * 3)
    this.normals = new Float32Array(this.vertexCount * 3)
    this.regions = new Float32Array(this.vertexCount)
    this.regionsB = new Float32Array(this.vertexCount)

    const geometry = new BufferGeometry()
    this.posAttr = new BufferAttribute(this.positions, 3)
    this.normAttr = new BufferAttribute(this.normals, 3)
    this.regionAttr = new BufferAttribute(this.regions, 1)
    this.regionBAttr = new BufferAttribute(this.regionsB, 1)
    this.posAttr.setUsage(35048 /* DynamicDrawUsage */)
    this.normAttr.setUsage(35048)
    this.regionAttr.setUsage(35048)
    this.regionBAttr.setUsage(35048)
    geometry.setAttribute('position', this.posAttr)
    geometry.setAttribute('normal', this.normAttr)
    geometry.setAttribute('aRegion', this.regionAttr)
    geometry.setAttribute('aRegionB', this.regionBAttr)
    geometry.setIndex(buildIndex(rings, S))
    this.triangleCount = geometry.getIndex()!.count / 3

    this.material = new MeshStandardNodeMaterial()
    this.material.roughness = 0.97
    this.material.metalness = 0
    // Grey-box albedo with ONE piece of structure: slopes read cooler and a touch
    // darker than flats, so the light has something to act on and the hills have form
    // before any garden content exists.
    const flatness = smoothstep(0.72, 0.995, normalWorld.y)
    const slopeTint = mix(color(colorOf(PALETTE.fillGround)), color(colorOf(PALETTE.ground)), flatness)
    // A slow altitude wash — crests catch a little more of the sky's colour.
    const alt = smoothstep(float(-6), float(9), positionWorld.y).mul(0.16)
    const lit = mix(slopeTint, color(colorOf(PALETTE.fillSky)), alt)
    // THE REGION TINT (Phase 2). The ground itself carries the density field, so the
    // mark layer is texture on top of variation that continues to the horizon rather
    // than a carpet with an edge. When the marks fade out at ~25u, the meadow they were
    // standing in does not.
    // THE REGION, ON THE WAVE. `tendRamp` at this vertex's own world position, so the land
    // repaints outward from the witness at exactly the speed the marks arrive at. The order
    // term is 0 — a vertex has no place in a draw order, it is not a mark — so the terrain
    // rides the radial half of the ramp alone.
    const region: TslNode = mix(
      attribute('aRegion', 'float'),
      attribute('aRegionB', 'float'),
      tendRamp(positionWorld, float(0)),
    )
    const bare = mix(color(colorOf(PALETTE.groundBare)), lit, smoothstep(0.0, 0.45, region))
    this.material.colorNode = mix(bare, color(colorOf(PALETTE.groundMeadow)), smoothstep(0.4, 1.0, region))

    this.mesh = new Mesh(geometry, this.material)
    this.mesh.frustumCulled = false // camera-centred and unbounded; culling it is a bug
    this.mesh.name = 'terrain'
    this.mesh.receiveShadow = false
    this.mesh.castShadow = false
  }

  /** Re-centre on the camera if it has crossed the snap lattice. Cheap when unchanged. */
  update(camX: number, camZ: number): void {
    const cx = Math.round(camX / GROUND_SNAP) * GROUND_SNAP
    const cz = Math.round(camZ / GROUND_SNAP) * GROUND_SNAP
    if (cx === this.centreX && cz === this.centreZ) return
    this.centreX = cx
    this.centreZ = cz
    this.rebuild(cx, cz)
    this.rebuilds++
  }

  private rebuild(cx: number, cz: number): void {
    const { positions, normals, regions, radii, cosT, sinT } = this
    const S = GROUND_SEGMENTS

    // The hub, directly under the centre.
    {
      const s = heightAndGrad(cx, cz)
      positions[0] = cx
      positions[1] = s.h
      positions[2] = cz
      regions[0] = densityFrom(cx, cz)
      this.regionsB[0] = densityAt(cx, cz)
      writeNormal(normals, 0, s.gx, s.gz)
    }

    let v = 1
    for (let ri = 0; ri < radii.length; ri++) {
      const r = radii[ri]
      for (let si = 0; si < S; si++, v++) {
        const x = cx + r * cosT[si]
        const z = cz + r * sinT[si]
        const s = heightAndGrad(x, z)
        const o = v * 3
        positions[o] = x
        positions[o + 1] = s.h
        positions[o + 2] = z
        regions[v] = densityFrom(x, z)
        this.regionsB[v] = densityAt(x, z)
        writeNormal(normals, v, s.gx, s.gz)
      }
    }

    this.posAttr.needsUpdate = true
    this.normAttr.needsUpdate = true
    this.regionAttr.needsUpdate = true
    this.regionBAttr.needsUpdate = true
  }

  /** Rebuild in place — same centre, both region fields re-read. Called once when a
   *  revision lands, so the ground knows its second world before the wave reaches the
   *  nearest vertex. Cheap enough to be one frame's worth of a re-centre, which is a cost
   *  this engine has paid on every tile boundary since Phase 1. */
  rebuildInPlace(): void {
    if (Number.isNaN(this.centreX)) return
    this.rebuild(this.centreX, this.centreZ)
    this.rebuilds++
  }
}

/** n = normalize(-dh/dx, 1, -dh/dz) — the exact normal of the height field. */
function writeNormal(normals: Float32Array, v: number, gx: number, gz: number): void {
  const inv = 1 / Math.sqrt(gx * gx + 1 + gz * gz)
  const o = v * 3
  normals[o] = -gx * inv
  normals[o + 1] = inv
  normals[o + 2] = -gz * inv
}

/** Hub fan + one quad strip per ring gap. One continuous surface: no seams to stitch. */
function buildIndex(rings: number, S: number): BufferAttribute {
  const triCount = S + (rings - 1) * S * 2
  const idx = triCount * 3 > 65535 ? new Uint32Array(triCount * 3) : new Uint16Array(triCount * 3)
  let k = 0
  for (let s = 0; s < S; s++) {
    const a = 1 + s
    const b = 1 + ((s + 1) % S)
    idx[k++] = 0
    idx[k++] = b
    idx[k++] = a
  }
  for (let ri = 0; ri < rings - 1; ri++) {
    const inner = 1 + ri * S
    const outer = inner + S
    for (let s = 0; s < S; s++) {
      const s1 = (s + 1) % S
      const i0 = inner + s
      const i1 = inner + s1
      const o0 = outer + s
      const o1 = outer + s1
      idx[k++] = i0
      idx[k++] = o1
      idx[k++] = o0
      idx[k++] = i0
      idx[k++] = i1
      idx[k++] = o1
    }
  }
  return new BufferAttribute(idx, 1)
}
