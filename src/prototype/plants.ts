/** A bounded collection of authored forms. It never participates in Flora's tile allocator.
 * Geometry is constructed once; motion is derived from absolute virtual time. All growing
 * colours pass through the existing palette clamp, including the petals. */
import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Group, InstancedMesh, Mesh, MeshPhongNodeMaterial, Object3D, Vector3,
} from 'three/webgpu'
import { attribute, diffuseColor, float, mix, normalView, positionLocal, sin, uniform, vec3 } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rngFor } from '../engine/rng'
import { heightFor } from '../world/terrain'
import { anchoredMarkColor, bloomSeedFloor, colorOf, mutedBloomColor } from '../world/palette'
import { SoftMarkLightingModel } from '../render/marklight'
import { FLOWER_PATCHES, ORIGIN, pathX, STREAMS, TREE_PLACES } from './config'

type Rng = () => number
type Instance = { p: Vector3; rotation: Vector3; scale: Vector3; colour: Color; root: number }
const TAU = Math.PI * 2

function foliage(r: Rng, light = 0.6): Color {
  const c = anchoredMarkColor(r() * bloomSeedFloor() * 0.98, 0.15 + r() * 0.35, light)
  return new Color().setRGB(...c.linear)
}

/** A cupped lanceolate surface, with a ridge and a broad shoulder. UV-free; no texture
 * requests, cutout sorting or billboard turn are needed to describe its silhouette. */
function leafGeometry(petal = false): BufferGeometry {
  const p: number[] = [], indices: number[] = []
  const segments = 10
  for (let j = 0; j <= segments; j++) {
    const t = j / segments
    const width = Math.pow(Math.sin(Math.PI * t), petal ? 0.65 : 0.8) * (petal ? 0.34 : 0.26)
    for (let i = 0; i < 3; i++) {
      const s = i - 1
      p.push(width * s, Math.sin(Math.PI * t) * (petal ? 0.13 : 0.09) * (1 - s * s * 0.65), t)
    }
  }
  for (let j = 0; j < segments; j++) for (let i = 0; i < 2; i++) {
    const a = j * 3 + i
    indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function bladeGeometry(): BufferGeometry {
  const p = [-0.045, 0, 0, 0.045, 0, 0, -0.031, 0.45, 0.04, 0.031, 0.45, 0.04,
    -0.013, 0.8, 0.15, 0.013, 0.8, 0.15, 0, 1, 0.29]
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5])
  g.computeVertexNormals()
  return g
}

function tube(points: Vector3[], radius: number, tip: number, segments = 14, sides = 7): BufferGeometry {
  const curve = new CatmullRomCurve3(points)
  const frames = curve.computeFrenetFrames(segments, false)
  const p: number[] = [], ix: number[] = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, centre = curve.getPoint(t)
    const r = radius * Math.pow(1 - t, 1.1) + tip * t
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * TAU
      const v = centre.clone().addScaledVector(frames.normals[i], Math.cos(a) * r)
        .addScaledVector(frames.binormals[i], Math.sin(a) * r)
      p.push(v.x, v.y, v.z)
      if (i < segments && k < sides) {
        const n = i * (sides + 1) + k
        ix.push(n, n + sides + 1, n + 1, n + 1, n + sides + 1, n + sides + 2)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}

/** A small transmitted direct-light term for thin pigment. The existing light rig and
 * shadow visibility still supply the radiance; no albedo lift or emissive foliage. */
class LeafLighting extends SoftMarkLightingModel {
  override direct(input: Parameters<SoftMarkLightingModel['direct']>[0]): void {
    super.direct(input)
    const through = normalView.dot(input.lightDirection).negate().max(0).pow(2).mul(0.16 / Math.PI)
    input.reflectedLight.directDiffuse.addAssign(through.mul(input.lightColor).mul(diffuseColor.rgb))
  }
}

function matte(translucent = false): MeshPhongNodeMaterial {
  const m = new MeshPhongNodeMaterial({ shininess: 0, specular: new Color(0), side: DoubleSide })
  m.setupLightingModel = () => translucent ? new LeafLighting() : new SoftMarkLightingModel()
  return m
}

function instances(name: string, geometry: BufferGeometry, material: MeshPhongNodeMaterial, items: Instance[]): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, items.length)
  mesh.name = name
  const object = new Object3D()
  for (let i = 0; i < items.length; i++) {
    const v = items[i]
    object.position.copy(v.p)
    object.rotation.set(v.rotation.x, v.rotation.y, v.rotation.z)
    object.scale.copy(v.scale)
    object.updateMatrix()
    mesh.setMatrixAt(i, object.matrix)
    mesh.setColorAt(i, v.colour)
  }
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  return mesh
}

function merged(name: string, parts: BufferGeometry[], material: MeshPhongNodeMaterial): Mesh {
  const geometry = mergeGeometries(parts)
  if (!geometry) throw new Error(`Could not assemble ${name}`)
  for (const part of parts) part.dispose()
  const mesh = new Mesh(geometry, material)
  mesh.name = name
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export class PassagePlants {
  readonly group = new Group()
  readonly wind = uniform(0)
  readonly stats = { trees: TREE_PLACES.length, leaves: 0, blades: 0, flowers: 0 }
  private readonly moving: { group: Group; phase: number; amplitude: number }[] = []
  private readonly leaf = leafGeometry()
  private readonly petal = leafGeometry(true)
  private readonly leafMaterial = matte(true)
  private readonly bark = matte()

  constructor() {
    this.group.name = 'passage:plants'
    this.bark.color.copy(colorOf('#665e51'))
    // Bark's ambient response varies along the vertical grain. This changes received
    // light, not authored colour, and stays attached to the object as it sways.
    const streak = sin(positionLocal.x.mul(31).add(sin(positionLocal.y.mul(1.7))))
    this.bark.aoNode = mix(float(0.62), float(1), streak.mul(0.5).add(0.5))
    TREE_PLACES.forEach((place, id) => this.tree(place, id))
    this.grass()
    this.flowers()
    this.ferns()
  }

  private tree([x, z, h]: readonly [number, number, number], id: number): void {
    const r = rngFor(STREAMS.tree(id))
    const g = new Group()
    g.position.set(ORIGIN.x + x, heightFor(ORIGIN.x + x, ORIGIN.z + z), ORIGIN.z + z)
    const inward = -Math.sign(x)
    const lean = inward * (0.9 + r() * 1.1)
    const branches: BufferGeometry[] = []
    const trunk = [new Vector3(), new Vector3(-lean * 0.22, h * 0.25, 0.2),
      new Vector3(lean * 0.28, h * 0.55, -0.2), new Vector3(lean, h * 0.84, 0.1),
      new Vector3(lean * 1.2, h, -0.5)]
    branches.push(tube(trunk, h * 0.047, 0.035, 22, 9))
    const leader = new CatmullRomCurve3(trunk)
    // Buttresses seat the trunk in the terrain; no floating spherical trunk cap.
    for (let k = 0; k < 5; k++) {
      const a = k * TAU / 5 + r() * 0.3
      const dx = Math.cos(a) * 1.3, dz = Math.sin(a) * 1.3
      const gy = heightFor(g.position.x + dx, g.position.z + dz) - g.position.y
      branches.push(tube([new Vector3(0, 0.65, 0), new Vector3(dx * 0.45, 0.17 + gy * 0.45, dz * 0.45),
        new Vector3(dx, gy + 0.02, dz)], h * 0.026, 0.018, 8, 6))
    }
    const leaves: Instance[] = []
    for (let b = 0; b < 9; b++) {
      const a = b * 2.399963 + r() * 0.5
      const startY = h * (0.46 + (b / 9) * 0.36)
      const reach = h * (0.32 + r() * 0.17) * (1 - b * 0.026)
      const start = leader.getPoint(0.42 + (b / 9) * 0.4)
      const end = new Vector3(lean + Math.cos(a) * reach, startY + h * (0.16 + r() * 0.07), Math.sin(a) * reach)
      branches.push(tube([start, start.clone().lerp(end, 0.4).add(new Vector3(0, -0.23, 0)),
        end.clone().add(new Vector3(-0.2, -0.15, 0.1)), end], h * (0.017 - b * 0.0008), 0.02))
      for (let fork = 0; fork < 3; fork++) {
        const fa = a + (fork - 1) * 0.65
        const base = start.clone().lerp(end, 0.63)
        const centre = end.clone().add(new Vector3(Math.cos(fa) * (fork === 1 ? 0.45 : 1.05),
          fork === 1 ? 0.7 : -0.15, Math.sin(fa) * 1.05))
        branches.push(tube([base, base.clone().lerp(centre, 0.65), centre], 0.065, 0.009, 8, 5))
        const radius = 0.9 + r() * 0.55
        // Each lobe has its own coherent hue/light register. Small variations stay inside
        // the clamp; foliage is grouped colour rather than independently coloured confetti.
        const hue = r() * bloomSeedFloor() * 0.92
        const light = 0.5 + r() * 0.4
        for (let k = 0; k < 140; k++) {
          const az = r() * TAU, radial = Math.sqrt(r()) * radius
          const p = centre.clone().add(new Vector3(Math.cos(az) * radial,
            (r() - 0.4) * radius * 0.9, Math.sin(az) * radial))
          const c = anchoredMarkColor(hue, 0.18 + r() * 0.27, Math.min(1, light + r() * 0.1))
          const size = 0.23 + r() * 0.25
          leaves.push({ p, rotation: new Vector3((r() - 0.5) * 1.9, az + r(), (r() - 0.5) * 1.0),
            scale: new Vector3(size * (1.25 + r() * 0.3), size, size), colour: new Color().setRGB(...c.linear), root: 0 })
        }
      }
    }
    g.add(merged('passage:branches', branches, this.bark))
    const crown = instances('passage:foliage', this.leaf, this.leafMaterial, leaves)
    crown.castShadow = true
    g.add(crown)
    this.group.add(g)
    this.stats.leaves += leaves.length
    this.moving.push({ group: g, phase: r() * TAU, amplitude: id < 8 ? 0.004 : 0.0015 })
  }

  private grass(): void {
    const items: Instance[] = []
    for (let id = 0; id < 24500; id++) {
      const r = rngFor(STREAMS.grass(id))
      const x = (r() - 0.5) * 46, z = 18 - r() * 140
      const nearPath = Math.abs(x - pathX(z)), keep = r()
      const scale = 0.19 + r() * 0.53, angle = r() * TAU
      const c = foliage(r, 0.38 + r() * 0.48)
      if (nearPath < 1.25 + Math.sin(z * 0.7) * 0.15 && keep > 0.025) continue
      const wx = ORIGIN.x + x, wz = ORIGIN.z + z
      for (let blade = 0; blade < 3; blade++) {
        items.push({ p: new Vector3(wx, heightFor(wx, wz), wz),
          rotation: new Vector3(0, angle + blade * 2.1, (blade - 1) * 0.16),
          scale: new Vector3(0.65 + scale, scale * (1 - blade * 0.13), scale), colour: c, root: 0 })
      }
    }
    const material = matte()
    // Local bending leaves every root exactly on heightFor. Phase is per local blade here;
    // the tree and flower motions below move connected assemblies rather than loose parts.
    const bend = sin(this.wind.mul(0.72)).mul(positionLocal.y.pow(2)).mul(0.07)
    material.positionNode = positionLocal.add(vec3(bend, 0, bend.mul(0.3)))
    material.aoNode = mix(float(0.48), float(1), positionLocal.y.clamp())
    const mesh = instances('passage:grass', bladeGeometry(), material, items)
    this.stats.blades = items.length
    this.group.add(mesh)
  }

  private flowers(): void {
    const petals: Instance[] = [], leaves: Instance[] = []
    const stems: BufferGeometry[] = [], centres: BufferGeometry[] = []
    for (let patch = 0; patch < FLOWER_PATCHES.length; patch++) {
      const [px, pz, radius] = FLOWER_PATCHES[patch]
      for (let i = 0; i < 21; i++) {
        const id = patch * 21 + i, r = rngFor(STREAMS.flower(id)), colourRng = rngFor(STREAMS.flowerColour(patch))
        const az = r() * TAU, rad = Math.sqrt(r()) * radius
        const x = ORIGIN.x + px + Math.cos(az) * rad, z = ORIGIN.z + pz + Math.sin(az) * rad
        const rootY = heightFor(x, z), h = 0.62 + r() * 0.72
        const lean = new Vector3((r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.3)
        const root = new Vector3(x, rootY, z), head = root.clone().add(new Vector3(lean.x, h, lean.z))
        const stem = tube([root, root.clone().add(new Vector3(-lean.x * 0.2, h * 0.43, -lean.z * 0.2)), head], 0.014, 0.007, 9, 5)
        stem.setAttribute('aRootY', new Float32BufferAttribute(new Float32Array(stem.getAttribute('position').count).fill(rootY), 1))
        stems.push(stem)
        const hue = bloomSeedFloor() + colourRng() * (1 - bloomSeedFloor())
        const petalColour = mutedBloomColor(hue, 0.22, 0.82 + r() * 0.15)
        const c = new Color().setRGB(...petalColour.linear)
        const petalCount = patch % 3 === 0 ? 7 : 6
        const size = 0.19 + r() * 0.13
        for (let p = 0; p < petalCount; p++) {
          const a = p * TAU / petalCount + id * 0.9
          petals.push({ p: head.clone().add(new Vector3(Math.sin(a) * 0.015, -0.003, Math.cos(a) * 0.015)),
            rotation: new Vector3((patch % 3 === 0 ? -0.24 : 0.12) + Math.sin(a + id) * 0.15, a, 0),
            scale: new Vector3(size, size, size), colour: c, root: rootY })
        }
        // A small contiguous cup anchors the petals. It shares the same wind deformation.
        const core = tube([head.clone().add(new Vector3(0, -0.025, 0)), head.clone().add(new Vector3(0, 0.035, 0))], 0.052, 0.035, 3, 9)
        core.setAttribute('aRootY', new Float32BufferAttribute(new Float32Array(core.getAttribute('position').count).fill(rootY), 1))
        centres.push(core)
        for (let l = 0; l < 3; l++) {
          const t = 0.25 + l * 0.17
          leaves.push({ p: root.clone().lerp(head, t), rotation: new Vector3(-0.38, id + l * 2.4, 0),
            scale: new Vector3(0.36, 0.4, 0.4), colour: foliage(r, 0.64), root: rootY })
        }
        this.stats.flowers++
      }
    }
    // Bake flower instances into a single mesh with a root-height attribute so petals,
    // leaves and stems share exactly the same continuous world-space wind function.
    const bake = (source: BufferGeometry, items: Instance[]): BufferGeometry[] => {
      const o = new Object3D()
      return items.map(item => {
        o.position.copy(item.p); o.rotation.set(item.rotation.x, item.rotation.y, item.rotation.z)
        o.scale.copy(item.scale); o.updateMatrix()
        const g = source.clone().applyMatrix4(o.matrix)
        const n = g.getAttribute('position').count, colours = new Float32Array(n * 3)
        for (let i = 0; i < n; i++) item.colour.toArray(colours, i * 3)
        g.setAttribute('color', new Float32BufferAttribute(colours, 3))
        g.setAttribute('aRootY', new Float32BufferAttribute(new Float32Array(n).fill(item.root), 1))
        return g
      })
    }
    const movingMaterial = (vertexColors: boolean, colour?: Color): MeshPhongNodeMaterial => {
      const m = matte(true)
      m.vertexColors = vertexColors
      if (colour) m.color.copy(colour)
      const h = positionLocal.y.sub(attribute('aRootY', 'float')).max(0)
      const phase = positionLocal.x.mul(0.22).add(positionLocal.z.mul(0.13))
      const bend = sin(this.wind.mul(0.65).add(phase)).mul(h.pow(2)).mul(0.022)
      m.positionNode = positionLocal.add(vec3(bend, 0, bend.mul(0.4)))
      return m
    }
    this.group.add(merged('passage:petals', bake(this.petal, petals), movingMaterial(true)))
    this.group.add(merged('passage:flower-leaves', bake(this.leaf, leaves), movingMaterial(true)))
    this.group.add(merged('passage:stems', stems, movingMaterial(false, foliage(rngFor(STREAMS.flowerColour(100)), 0.65))))
    const core = mutedBloomColor(bloomSeedFloor() + (1 - bloomSeedFloor()) * 0.35, 0.2, 0.7)
    this.group.add(merged('passage:flower-centres', centres, movingMaterial(false, new Color().setRGB(...core.linear))))
  }

  private ferns(): void {
    const items: Instance[] = []
    for (let i = 0; i < 260; i++) {
      const r = rngFor(STREAMS.grass(30000 + i))
      const z = 8 - r() * 92, x = pathX(z) + (r() > 0.5 ? 1 : -1) * (2.5 + r() * 9)
      const root = new Vector3(ORIGIN.x + x, heightFor(ORIGIN.x + x, ORIGIN.z + z), ORIGIN.z + z)
      const colour = foliage(r, 0.65 + r() * 0.25)
      for (let frond = 0; frond < 5; frond++) {
        const a = frond * TAU / 5 + i
        for (let l = 0; l < 7; l++) {
          const t = (l + 1) / 8, spread = 0.65 * t
          for (const side of [-1, 1]) {
            const p = root.clone().add(new Vector3(Math.sin(a) * spread, Math.sin(t * Math.PI * 0.8) * 0.7, Math.cos(a) * spread))
            const size = 0.35 * (1 - t * 0.65)
            items.push({ p, rotation: new Vector3(-0.12, a + side * 0.9, 0),
              scale: new Vector3(size * 0.7, size, size), colour, root: 0 })
          }
        }
      }
    }
    this.group.add(instances('passage:ferns', this.leaf, this.leafMaterial, items))
  }

  update(t: number, breeze: boolean): void {
    this.wind.value = breeze ? t : 0
    for (const tree of this.moving) {
      tree.group.rotation.z = breeze ? Math.sin(t * 0.28 + tree.phase) * tree.amplitude : 0
      tree.group.rotation.x = breeze ? Math.sin(t * 0.19 + tree.phase) * tree.amplitude * 0.35 : 0
    }
  }
}
