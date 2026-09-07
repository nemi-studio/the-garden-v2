/** A finite, independently seeded art study. The grass keeps Passage's rooted bend;
 * the other plants are clusters of painted strokes rather than smooth leaf surfaces.
 * Every instance and buffer is constructed once. No production stream or slot is used. */
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedInterleavedBuffer,
  InstancedMesh, InterleavedBufferAttribute, MeshPhongNodeMaterial, Object3D, Vector3,
} from 'three/webgpu'
import { attribute, float, mix, positionLocal, sin, uniform, vec3 } from 'three/tsl'
import { rngFor } from '../engine/rng'
import { SoftMarkLightingModel } from '../render/marklight'
import { anchoredMarkColor, bloomSeedFloor, mutedBloomColor } from '../world/palette'
import { heightFor } from '../world/terrain'
import { ORIGIN, SEED } from './config'

/** These identities belong only to the painted study. Construction draws are isolated
 * per object, and colour is separate from shape so a colour audition cannot move roots. */
export const MEADOW_STREAMS = {
  grass: (id: number) => `${SEED}:painted:v1:meadow:grass:${id}`,
  nearGrass: (id: number) => `${SEED}:painted:v1:meadow:near-grass:${id}`,
  ground: (id: number) => `${SEED}:painted:v1:meadow:ground:${id}`,
  patch: (id: number) => `${SEED}:painted:v1:meadow:patch:${id}`,
  patchColour: (id: number) => `${SEED}:painted:v1:meadow:patch-colour:${id}`,
  flower: (patch: number, id: number) => `${SEED}:painted:v1:meadow:flower:${patch}:${id}`,
  fern: (id: number) => `${SEED}:painted:v1:meadow:fern:${id}`,
} as const

type Rng = () => number
type Stroke = {
  x: number; y: number; z: number
  rx: number; ry: number; rz: number
  sx: number; sy: number; sz: number
  colour: Color
  root: number
  shade: number
}

const TAU = Math.PI * 2
const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v))
const pathX = (z: number): number => Math.sin(z * 0.065) * 2.8
const ease = (v: number): number => { const q = clamp(v); return q * q * (3 - 2 * q) }

/** The boundary is acceptance, never a transparent rectangle or a moving LOD. */
function acceptance(x: number, z: number): number {
  return ease((60 - Math.abs(x)) / 16) * ease((z + 150) / 26) * ease((25 - z) / 12)
}

/** Slowly curving bands carry a whole patch's colour and direction. Tiny independent
 * variation then sits on those bands, instead of every blade choosing its own register. */
function swath(x: number, z: number): number {
  return clamp(0.5 + Math.sin(x * 0.18 + Math.sin(z * 0.085) * 1.8) * 0.26
    + Math.sin(z * 0.11 - x * 0.075) * 0.19)
}

function green(x: number, z: number, variation = 0): Color {
  const band = swath(x, z)
  const hue = bloomSeedFloor() * (0.06 + band * 0.80)
  const c = anchoredMarkColor(hue, 0.18 + band * 0.25, clamp(0.50 + band * 0.29 + variation))
  return new Color().setRGB(...c.linear)
}

function matte(): MeshPhongNodeMaterial {
  const m = new MeshPhongNodeMaterial({ shininess: 0, specular: new Color(0), side: DoubleSide })
  m.setupLightingModel = () => new SoftMarkLightingModel()
  return m
}

/** Three tiny tapered triangles with a gently curved spine. Width is deliberately finer
 * than Passage's leaf planes; this is a short painted stroke even close to the camera. */
function bladeGeometry(): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute([
    -0.023, 0, 0, 0.023, 0, 0,
    -0.015, 0.56, 0.06, 0.015, 0.56, 0.06,
    0, 1, 0.25,
  ], 3))
  g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3])
  g.computeVertexNormals()
  return g
}

/** Sixteen triangles describe an octagonal, softly domed touch of paint. The previous
 * octahedron's four-point outline made every flower a pyramid. This outline is round in
 * the broad face, and flattened instances keep the dome shallow at walking height. */
function dabGeometry(): BufferGeometry {
  const g = new BufferGeometry(), p = [0, 1, 0, 0, -1, 0], ix: number[] = []
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8
    p.push(Math.cos(a), 0, Math.sin(a))
    const here = i + 2, next = (i + 1) % 8 + 2
    ix.push(0, next, here, 1, here, next)
  }
  const normals = p.slice()
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  g.setIndex(ix)
  return g
}

function stroke(x: number, y: number, z: number, sx: number, sy: number, sz: number,
  colour: Color, ry = 0, rz = 0, rx = 0, root = y, shade = 1): Stroke {
  return { x, y, z, sx, sy, sz, colour, rx, ry, rz, root, shade }
}

function populate(name: string, geometry: BufferGeometry, material: MeshPhongNodeMaterial,
  items: Stroke[], withBend = false): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, items.length)
  mesh.name = name
  const o = new Object3D(), bend = new Vector3()
  // One interleaved stream keeps the five semantic attributes inside one vertex-buffer
  // binding, including on adapters that expose only WebGPU's minimum binding count.
  const motion = withBend ? new Float32Array(items.length * 9) : null
  for (let i = 0; i < items.length; i++) {
    const v = items[i]
    o.position.set(v.x, v.y, v.z)
    o.rotation.set(v.rx, v.ry, v.rz)
    o.scale.set(v.sx, v.sy, v.sz)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    mesh.setColorAt(i, v.colour)
    if (motion) {
      // PositionNode precedes instancing. Inverse rotation/scale carries the world's
      // shared bend into each stroke's frame, so a flower's painted dots stay together.
      bend.set(0.022, 0, 0.007)
      bend.applyQuaternion(o.quaternion.clone().invert())
      bend.set(bend.x / v.sx, bend.y / v.sy, bend.z / v.sz)
      const offset = i * 9
      bend.toArray(motion, offset)
      const e = o.matrix.elements
      motion[offset + 3] = e[1]
      motion[offset + 4] = e[5]
      motion[offset + 5] = e[9]
      motion[offset + 6] = v.y - v.root
      motion[offset + 7] = v.shade
      motion[offset + 8] = (v.x - ORIGIN.x) * 0.19 + (v.z - ORIGIN.z) * 0.11
    }
  }
  if (motion) {
    const data = new InstancedInterleavedBuffer(motion, 9)
    geometry.setAttribute('aPaintBend', new InterleavedBufferAttribute(data, 3, 0))
    geometry.setAttribute('aPaintVertical', new InterleavedBufferAttribute(data, 3, 3))
    geometry.setAttribute('aPaintHeight', new InterleavedBufferAttribute(data, 1, 6))
    geometry.setAttribute('aPaintShade', new InterleavedBufferAttribute(data, 1, 7))
    geometry.setAttribute('aPaintPhase', new InterleavedBufferAttribute(data, 1, 8))
  }
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  // The deforming positions cannot escape this tiny conservative expansion.
  if (mesh.boundingSphere) mesh.boundingSphere.radius += 0.4
  return mesh
}

export class PaintedMeadow {
  readonly group = new Group()
  readonly stats = { blades: 0, flowers: 0, marks: 0 }
  private readonly wind = uniform(0)
  private readonly breeze = uniform(1)

  constructor() {
    this.group.name = 'painted:meadow'
    this.grass()
    this.groundStrokes()
    this.understory()
  }

  private grass(): void {
    const items: Stroke[] = []
    for (let id = 0; id < 51000; id++) {
      const r = rngFor(MEADOW_STREAMS.grass(id))
      const z = 25 - r() * 175
      // Most detail follows the walk, with the rest spread through the broad meadow.
      const x = id % 4 === 0 ? (r() - 0.5) * 120 : pathX(z) + (r() - 0.5) * 38
      const keep = r(), path = Math.abs(x - pathX(z))
      const route = 0.045 + 0.955 * ease((path - 0.70) / 0.95)
      if (keep > acceptance(x, z) * route) continue
      const band = swath(x, z)
      const wx = ORIGIN.x + x, wz = ORIGIN.z + z
      const height = (0.13 + r() * 0.22 + band * 0.10) * (path < 1.25 ? 0.52 : 1)
      const direction = Math.sin(z * 0.07) * 0.45 + band * 1.4 + r() * 0.8
      const colour = green(x, z, (r() - 0.5) * 0.10)
      for (let b = 0; b < 3; b++) {
        const ox = Math.cos(b * 2.4 + direction) * 0.08, oz = Math.sin(b * 2.4 + direction) * 0.08
        items.push(stroke(wx + ox, heightFor(wx + ox, wz + oz), wz + oz,
          0.62 + height * 0.42, height * (1 - b * 0.11), height,
          colour, direction + b * 2.08, (b - 1) * 0.13))
      }
    }
    // An independent detail population fills the walk's banks. It appends to the same
    // instance buffer and material: the original 51k candidate streams remain untouched,
    // and denser foreground coverage does not add another draw or a camera-driven LOD.
    // 110k fixed candidates yield about 80k clumps after path and boundary acceptance.
    for (let id = 0; id < 110000; id++) {
      const r = rngFor(MEADOW_STREAMS.nearGrass(id))
      // Canonical order: z, x offset, acceptance, height, direction, pigment.
      const z = 20 - r() * 110, offset = (r() - 0.5) * 22
      const x = pathX(z) + offset, keep = r(), path = Math.abs(offset)
      const route = 0.025 + 0.975 * ease((path - 0.72) / 0.95)
      // Fade the added density before its fixed rectangle ends. The broad original
      // grass population continues underneath and beyond it, so there is no hard seam.
      const boundary = ease((11 - path) / 2.1) * ease((z + 90) / 10) * ease((20 - z) / 7)
      if (keep > acceptance(x, z) * route * boundary) continue
      const band = swath(x, z), wx = ORIGIN.x + x, wz = ORIGIN.z + z
      const height = (0.19 + r() * 0.17 + band * 0.04) * (path < 1.25 ? 0.58 : 1)
      const direction = Math.sin(z * 0.07) * 0.45 + band * 1.4 + r() * 0.8
      const colour = green(x, z, (r() - 0.5) * 0.10)
      for (let b = 0; b < 3; b++) {
        const angle = b * 2.4 + direction
        const ox = Math.cos(angle) * 0.085, oz = Math.sin(angle) * 0.085
        items.push(stroke(wx + ox, heightFor(wx + ox, wz + oz), wz + oz,
          0.57 + height * 0.30, height * (1 - b * 0.09), height,
          colour, direction + b * 2.08, (b - 1) * 0.13))
      }
    }
    const material = matte()
    // Retained from Passage: sin(t*.72) * height² * .07. y=0 never moves. No accumulated
    // physics, clock access or re-seeding. A disabled breeze is exactly the rest geometry.
    const bend = sin(this.wind.mul(0.72)).mul(positionLocal.y.pow(2)).mul(0.07).mul(this.breeze)
    material.positionNode = positionLocal.add(vec3(bend, 0, bend.mul(0.3)))
    const pigment = sin(positionLocal.y.mul(28).add(positionLocal.x.mul(91))).mul(0.10).add(0.90)
    material.aoNode = mix(float(0.50), float(1), positionLocal.y.clamp()).mul(pigment)
    this.group.add(populate('painted:meadow-grass', bladeGeometry(), material, items))
    this.stats.blades = items.length
  }

  private groundStrokes(): void {
    const items: Stroke[] = []
    for (let id = 0; id < 15500; id++) {
      const r = rngFor(MEADOW_STREAMS.ground(id))
      const z = 25 - r() * 175
      const x = id % 4 ? pathX(z) + (r() - 0.5) * 40 : (r() - 0.5) * 120
      const path = Math.abs(x - pathX(z))
      if (r() > acceptance(x, z) * (0.08 + 0.92 * ease((path - 0.7) / 1.4))) continue
      const wx = ORIGIN.x + x, wz = ORIGIN.z + z
      const band = swath(x, z), size = (0.11 + r() * 0.13) * 0.70
      items.push(stroke(wx, heightFor(wx, wz) + 0.012, wz, size * 0.87, (0.009 + r() * 0.01) * 0.70,
        size * (1.4 + band * 0.6), green(x, z, -0.05 + r() * 0.15), band * 2 + Math.sin(z * 0.08)))
    }
    const material = matte()
    material.aoNode = float(0.76)
    this.group.add(populate('painted:meadow-ground-strokes', dabGeometry(), material, items))
    this.stats.marks += items.length
  }

  private understory(): void {
    const items: Stroke[] = []
    for (let patch = 0; patch < 96; patch++) {
      const r = rngFor(MEADOW_STREAMS.patch(patch))
      const pz = 11 - r() * 141
      const px = patch < 72 ? pathX(pz) + (patch % 2 ? 1 : -1) * (2.0 + r() * 5.8) : (r() - 0.5) * 96
      const radius = 1.4 + r() * (patch < 72 ? 1.5 : 3.0)
      const colourRng = rngFor(MEADOW_STREAMS.patchColour(patch))
      const hue = bloomSeedFloor() + colourRng() * (1 - bloomSeedFloor())
      for (let id = 0; id < 31; id++) {
        this.flower(items, patch, id, px, pz, radius, hue)
      }
    }
    for (let id = 0; id < 130; id++) this.fern(items, id)
    const material = matte()
    const wave = sin(this.wind.mul(0.65).add(attribute<'float'>('aPaintPhase', 'float'))).mul(this.breeze)
    const h = positionLocal.dot(attribute<'vec3'>('aPaintVertical', 'vec3'))
      .add(attribute<'float'>('aPaintHeight', 'float')).max(0)
    material.positionNode = positionLocal.add(attribute<'vec3'>('aPaintBend', 'vec3').mul(wave.mul(h.pow(2))))
    // Broad self-occlusion is authored per plant part; the lights and received canopy
    // shadows still determine radiance. A little mark-local variation stays on the dab.
    const pigment = sin(positionLocal.x.mul(15).add(positionLocal.y.mul(11)).add(positionLocal.z.mul(13)))
      .mul(0.12).add(0.88)
    material.aoNode = attribute<'float'>('aPaintShade', 'float').mul(pigment)
    const mesh = populate('painted:meadow-flower-and-fern-strokes', dabGeometry(), material, items, true)
    this.group.add(mesh)
    this.stats.marks += items.length
  }

  private flower(items: Stroke[], patch: number, id: number, px: number, pz: number,
    radius: number, hue: number): void {
    const r = rngFor(MEADOW_STREAMS.flower(patch, id))
    const az = r() * TAU, rad = Math.sqrt(r()) * radius
    const x = px + Math.cos(az) * rad, z = pz + Math.sin(az) * rad * 0.68
    if (r() > acceptance(x, z) || Math.abs(x - pathX(z)) < 1.35) return
    const wx = ORIGIN.x + x, wz = ORIGIN.z + z, root = heightFor(wx, wz)
    const h = (patch % 4 === 0 ? 0.31 : 0.19) + r() * 0.21
    const headX = wx + (r() - 0.5) * 0.14, headZ = wz + (r() - 0.5) * 0.14
    const colour = mutedBloomColor(hue, 0.20 + r() * 0.20, 0.72 + r() * 0.24)
    const c = new Color().setRGB(...colour.linear)
    const centreC = new Color().setRGB(...mutedBloomColor(hue, 0.15, 0.55).linear)
    const stemC = green(x, z, -0.10)
    const angle = Math.atan2(headX - wx, headZ - wz)
    items.push(stroke((wx + headX) / 2, root + h * 0.49, (wz + headZ) / 2,
      0.0045, h * 0.52, 0.0045, stemC, angle, 0, Math.hypot(headX - wx, headZ - wz) / h, root, 0.71))
    const headSize = 0.066 + r() * 0.042
    // A compact head built out of short overlapping daubs, with a darker recessed
    // centre. Alternating rings have their own rhythm instead of realistic smooth petals.
    const count = 6
    for (let k = 0; k < count; k++) {
      const a = k * 2.399963 + id * 0.31
      const t = Math.sqrt((k + 0.5) / count)
      const spread = headSize * t
      const size = headSize * (0.43 + r() * 0.16)
      const y = root + h + (1 - t * t) * headSize * 0.18
      items.push(stroke(headX + Math.sin(a) * spread, y, headZ + Math.cos(a) * spread,
        size * 0.9, size * 0.16, size * 1.24,
        k < 1 ? centreC : c, a, (r() - 0.5) * 0.24, (r() - 0.5) * 0.28, root, k < 1 ? 0.78 : 0.98))
    }
    for (let k = 0; k < 1; k++) {
      const a = id * 1.7 + k * 2.8, t = 0.30 + k * 0.18, length = 0.055 + h * 0.06
      items.push(stroke(wx + Math.sin(a) * length * 0.7, root + h * t, wz + Math.cos(a) * length * 0.7,
        0.026, 0.006, length, stemC, a, 0, -0.26, root, 0.76))
    }
    this.stats.flowers++
  }

  private fern(items: Stroke[], id: number): void {
    const r: Rng = rngFor(MEADOW_STREAMS.fern(id))
    const z = 10 - r() * 119, x = pathX(z) + (id % 2 ? 1 : -1) * (2.5 + r() * 16)
    if (r() > acceptance(x, z)) return
    const wx = ORIGIN.x + x, wz = ORIGIN.z + z, root = heightFor(wx, wz)
    const length = 0.36 + r() * 0.40, base = r() * TAU
    const colour = green(x, z, 0.12), shade = green(x, z, -0.05)
    for (let frond = 0; frond < 5; frond++) {
      const az = base + frond * TAU / 5
      for (let k = 0; k < 5; k++) {
        const t = (k + 0.5) / 5, spread = length * t
        const cy = root + Math.sin(t * Math.PI * 0.77) * length * 0.40
        const cx = wx + Math.sin(az) * spread, cz = wz + Math.cos(az) * spread
        for (const side of [-1, 1]) {
          const leaflet = length * (0.22 - t * 0.115)
          const a = az + side * (0.85 + t * 0.20)
          items.push(stroke(cx + Math.sin(a) * leaflet * 0.50, cy,
            cz + Math.cos(a) * leaflet * 0.50, leaflet * 0.40, leaflet * 0.065, leaflet,
            k < 2 ? shade : colour, a, 0, (t - 0.4) * 0.32,
            root, 0.65 + t * 0.27))
        }
      }
    }
  }

  update(t: number, breeze: boolean): void {
    this.wind.value = t
    this.breeze.value = breeze ? 1 : 0
  }
}
