/** Dense patterned volumes: the silhouette and shade have mass before the fine marks
 * arrive. Core meshes, short surface strokes, and a loose fringe share one matte palette.
 * Everything is constructed once from named identities, with no world or schema mutation. */
import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Group, InstancedMesh, Mesh, MeshPhongNodeMaterial, NoColorSpace, Object3D, OctahedronGeometry,
  RepeatWrapping, Vector3,
} from 'three/webgpu'
import {
  normalLocal, normalView, positionLocal, positionViewDirection, sin, smoothstep, texture,
} from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rngFor } from '../engine/rng'
import { heightFor } from '../world/terrain'
import { anchoredMarkColor, bloomSeedFloor, colorOf, mutedBloomColor } from '../world/palette'
import { SoftMarkLightingModel } from '../render/marklight'
import { CANOPY_STREAMS, CANOPY_TREES, ORIGIN } from './config'

type Rng = () => number
type Node = any
type Lobe = { centre: Vector3; radius: Vector3; phase: number; hue: number; light: number; blossom?: boolean }
const TAU = Math.PI * 2

export function createPigment(): CanvasTexture {
  // A deterministic scalar mask, not an authored colour image: values modulate received
  // light. Repeating borders are drawn explicitly so the pattern has no tile edge.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#343434'; ctx.fillRect(0, 0, 512, 512)
  const r = rngFor(CANOPY_STREAMS.pigment)
  for (let i = 0; i < 3400; i++) {
    const x = r() * 512, y = r() * 512, width = 1.1 + r() * 1.4, length = 2.2 + r() * 2.6
    const angle = -0.5 + Math.sin(y * 0.018) * 0.5 + (r() - 0.5) * 0.75
    const grey = Math.round(110 + r() * 145)
    ctx.fillStyle = `rgb(${grey},${grey},${grey})`
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      ctx.beginPath(); ctx.ellipse(x + dx * 512, y + dy * 512, width, length, angle, 0, TAU); ctx.fill()
    }
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = NoColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 4
  return map
}

class PaintedLighting extends SoftMarkLightingModel {
  constructor(private readonly flecks: Node) { super() }
  override direct(input: Parameters<SoftMarkLightingModel['direct']>[0]): void {
    // Texture modulates the incoming direct term. Authoring still enters through the
    // palette's single clamp, and the shader retains the matte wrapped lighting model.
    super.direct({ ...input, lightColor: input.lightColor.mul(this.flecks.mul(0.75).add(0.45)) })
  }
}

function paintMaterial(map: CanvasTexture): MeshPhongNodeMaterial {
  const m = new MeshPhongNodeMaterial({ shininess: 0, specular: new Color(0), side: DoubleSide })
  const p = positionLocal.mul(0.38)
  // Object-local triplanar pigment stays on its own surface during the small tree sway.
  const w: Node = normalLocal.abs().pow(5)
  const total: Node = w.x.add(w.y).add(w.z).max(0.001)
  const mask: Node = texture(map, p.yz).r.mul(w.x).add(texture(map, p.xz).r.mul(w.y))
    .add(texture(map, p.xy).r.mul(w.z)).div(total)
  m.setupLightingModel = () => new PaintedLighting(mask)
  m.aoNode = mask.mul(0.12).add(0.88)
  // Broken, soft edges let the final layer dissolve into its fringe instead of tracing
  // a smooth closed ball. Coverage is spatially stable and shares the pigment pattern.
  m.opacityNode = smoothstep(0.02, 0.5, normalView.dot(positionViewDirection).abs())
    .add(mask.sub(0.5).mul(0.8)).clamp()
  m.alphaToCoverage = true
  return m
}

function sample(lobe: Lobe, direction: Vector3): Vector3 {
  // Three low-frequency swells deform the envelope; the small surface marks below carry
  // the high-frequency edge. There is no screen-space noise or frame-driven displacement.
  const d = direction
  const swell = 1 + 0.22 * Math.sin(d.x * 6 + lobe.phase) * Math.sin(d.z * 5 - d.y * 3)
    + 0.075 * Math.sin(d.y * 11 + d.x * 7 + lobe.phase)
  return d.clone().multiply(lobe.radius).multiplyScalar(swell).add(lobe.centre)
}

function volume(lobe: Lobe): BufferGeometry {
  const p: number[] = [], indices: number[] = [], colours: number[] = []
  const rows = 26, columns = 52
  for (let y = 0; y <= rows; y++) {
    const phi = y / rows * Math.PI
    for (let x = 0; x <= columns; x++) {
      const theta = x / columns * TAU
      const d = new Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
      const v = sample(lobe, d)
      p.push(v.x, v.y, v.z)
      // A broad, coherent pigment wash over each mass. Every vertex's colour is still
      // authored by anchoredMarkColor; no extra sRGB interpretation at the shader seam.
      const light = Math.max(0.15, Math.min(0.98, lobe.light + d.y * 0.075 + d.x * 0.055))
      const c = (lobe.blossom ? mutedBloomColor : anchoredMarkColor)(lobe.hue, 0.4, light)
      colours.push(...c.linear)
      if (y < rows && x < columns) {
        const a = y * (columns + 1) + x
        indices.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  g.setAttribute('color', new Float32BufferAttribute(colours, 3))
  g.setIndex(indices); g.computeVertexNormals()
  return g
}

function branch(points: Vector3[], radius: number, endRadius: number): BufferGeometry {
  const curve = new CatmullRomCurve3(points), steps = 24, sides = 9
  const frames = curve.computeFrenetFrames(steps, false), p: number[] = [], ix: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, centre = curve.getPoint(t), rad = radius * Math.pow(1 - t, 1.25) + endRadius * t
    for (let s = 0; s <= sides; s++) {
      const a = s / sides * TAU
      const v = centre.clone().addScaledVector(frames.normals[i], Math.cos(a) * rad)
        .addScaledVector(frames.binormals[i], Math.sin(a) * rad)
      p.push(v.x, v.y, v.z)
      if (s < sides && i < steps) {
        const k = i * (sides + 1) + s
        ix.push(k, k + sides + 1, k + 1, k + 1, k + sides + 1, k + sides + 2)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals()
  return g
}

function join(parts: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts)
  if (!g) throw new Error('Painted canopy geometry did not assemble')
  for (const part of parts) part.dispose()
  return g
}

export class PaintedCanopy {
  readonly group = new Group()
  readonly stats = { trees: CANOPY_TREES.length, lobes: 0, surfaceMarks: 0 }
  private readonly moving: { group: Group; phase: number }[] = []
  private readonly body = paintMaterial(createPigment())
  private readonly bark = new MeshPhongNodeMaterial({ color: colorOf('#454b43'), shininess: 0, specular: new Color(0) })
  private readonly dabGeometry = new OctahedronGeometry(1, 0)
  private readonly dabs = new MeshPhongNodeMaterial({ shininess: 0, specular: new Color(0) })

  constructor() {
    this.body.vertexColors = true
    this.bark.setupLightingModel = () => new SoftMarkLightingModel()
    this.bark.aoNode = sin(positionLocal.y.mul(0.7).add(sin(positionLocal.x.mul(36)))).mul(0.13).add(0.84)
    this.dabs.setupLightingModel = () => new SoftMarkLightingModel()
    // Smooth primitive normals retain each dab's lit and shaded side. The normal system
    // applies instance and object transforms, unlike subtracting a world-space centre
    // under a moving parent group.
    const dabPositions = this.dabGeometry.getAttribute('position')
    const dabNormals: number[] = [], n = new Vector3()
    for (let i = 0; i < dabPositions.count; i++) {
      n.fromBufferAttribute(dabPositions, i).normalize()
      dabNormals.push(n.x, n.y, n.z)
    }
    this.dabGeometry.setAttribute('normal', new Float32BufferAttribute(dabNormals, 3))
    this.dabs.opacityNode = smoothstep(0.03, 0.48, normalView.dot(positionViewDirection).abs())
    this.dabs.alphaToCoverage = true
    CANOPY_TREES.forEach((tree, id) => this.tree(tree, id))
  }

  private tree([x, z, h, width]: readonly [number, number, number, number], id: number): void {
    const r = rngFor(CANOPY_STREAMS.structure(id)), surface = rngFor(CANOPY_STREAMS.surface(id))
    const tree = new Group()
    tree.position.set(ORIGIN.x + x, heightFor(ORIGIN.x + x, ORIGIN.z + z), ORIGIN.z + z)
    const inward = -Math.sign(x), lean = inward * h * 0.13
    const leader = [new Vector3(), new Vector3(-lean * 0.19, h * 0.24, 0.2),
      new Vector3(lean * 0.23, h * 0.55, -0.4), new Vector3(lean, h * 0.87, 0.4)]
    const axis = new CatmullRomCurve3(leader)
    const wood: BufferGeometry[] = [branch(leader, h * 0.042, 0.055)]
    // Roots finish on the same height function as the ground; they remain part of the
    // deterministic skeleton rather than a separate ground displacement.
    for (let k = 0; k < 5; k++) {
      const a = k * TAU / 5 + 0.2, reach = 1.4 + r() * 0.7
      const dx = Math.cos(a) * reach, dz = Math.sin(a) * reach
      const gy = heightFor(tree.position.x + dx, tree.position.z + dz) - tree.position.y
      wood.push(branch([new Vector3(0, 0.7, 0), new Vector3(dx * 0.45, gy * 0.5 + 0.16, dz * 0.45),
        new Vector3(dx, gy + 0.025, dz)], h * 0.026, 0.025))
    }
    const lobes: Lobe[] = []
    // A high, connected roof and overlapping lowered curtains. Nearest trees reach over
    // the route; the opening beyond remains quiet. No regularly spaced 'leaf shelves'.
    lobes.push({ centre: new Vector3(lean, h * 0.9, 0), radius: new Vector3(width * 0.77, h * 0.19, width * 0.64),
      phase: r() * TAU, hue: 0.23, light: 0.85 })
    for (let b = 0; b < 7; b++) {
      const a = b * 2.39996 + r() * 0.65
      const start = axis.getPoint(0.44 + b / 7 * 0.38)
      const reach = width * (0.30 + r() * 0.43)
      const broad = b < 3
      const centre = new Vector3(lean + Math.cos(a) * reach, h * (0.72 + r() * 0.19), Math.sin(a) * reach)
      wood.push(branch([start, start.clone().lerp(centre, 0.5).add(new Vector3(inward * 0.8, -0.25, 0)),
        centre.clone().add(new Vector3(0, -0.4, 0)), centre], h * 0.018, 0.022))
      const radius = new Vector3(width * ((broad ? 0.33 : 0.16) + r() * 0.1),
        h * ((broad ? 0.12 : 0.2) + r() * 0.055), width * ((broad ? 0.30 : 0.16) + r() * 0.12))
      const hue = (0.10 + r() * 0.50) * bloomSeedFloor()
      lobes.push({ centre, radius, phase: r() * TAU, hue, light: 0.73 + r() * 0.22 })
      // Smaller lobes soften the transition to the fringe without weakening the large mass.
      if (b % 2 === 0) lobes.push({ centre: centre.clone().add(new Vector3(Math.cos(a) * radius.x * 0.5,
        -radius.y * 0.7, Math.sin(a) * radius.z * 0.4)), radius: radius.clone().multiplyScalar(0.61),
        phase: r() * TAU, hue, light: 0.69 + r() * 0.2 })
    }
    // One small rose-coloured tree beside the opening echoes the reference's blossom
    // accent. Its pigments still use the shared bloom clamp; it emits no light.
    if (id === 12) for (const lobe of lobes) {
      lobe.blossom = true
      lobe.hue = bloomSeedFloor() + (1 - bloomSeedFloor()) * 0.92
      lobe.light = 0.78
    }
    const trunk = new Mesh(join(wood), this.bark)
    trunk.name = 'painted:branches'; trunk.castShadow = trunk.receiveShadow = true
    const masses = new Mesh(join(lobes.map(volume)), this.body)
    masses.name = 'painted:canopy-mass'; masses.castShadow = masses.receiveShadow = true
    tree.add(trunk, masses)
    this.surfaceMarks(tree, lobes, surface, id)
    this.fringe(tree, lobes, rngFor(CANOPY_STREAMS.fringe(id)), id)
    this.stats.lobes += lobes.length
    this.moving.push({ group: tree, phase: r() * TAU }); this.group.add(tree)
  }

  private surfaceMarks(tree: Group, lobes: Lobe[], r: Rng, id: number): void {
    const perLobe = id < 3 ? 2300 : 800
    const mesh = new InstancedMesh(this.dabGeometry, this.dabs, lobes.length * perLobe)
    const o = new Object3D(), c = new Color(), normal = new Vector3()
    let i = 0
    for (const lobe of lobes) for (let k = 0; k < perLobe; k++) {
      const y = 2 * r() - 1, theta = r() * TAU, radial = Math.sqrt(1 - y * y)
      const d = new Vector3(Math.cos(theta) * radial, y, Math.sin(theta) * radial)
      normal.copy(d).divide(lobe.radius).normalize()
      const place = sample(lobe, d).addScaledVector(normal, 0.015 + r() * 0.11)
      const length = (id < 3 ? 0.08 : 0.1) + r() * 0.06
      o.position.copy(place)
      o.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), normal)
      o.rotateY(Math.sin(d.x * 3 + lobe.phase) * 0.65 + (r() - 0.5) * 0.6)
      // Flattened, overlapping touches of paint. They follow their own lobe's surface,
      // rather than independent rotations filling a cloud's empty interior.
      o.scale.set(length * 0.66, length * 0.35, length * (0.9 + r() * 0.6))
      o.updateMatrix(); mesh.setMatrixAt(i, o.matrix)
      const pigment = (lobe.blossom ? mutedBloomColor : anchoredMarkColor)(lobe.hue, 0.25 + r() * 0.45,
        Math.min(1, lobe.light + 0.17 + y * 0.12 + r() * 0.09))
      c.setRGB(...pigment.linear); mesh.setColorAt(i, c); i++
    }
    mesh.name = 'painted:surface-dabs'; mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true; mesh.receiveShadow = true
    mesh.computeBoundingSphere(); tree.add(mesh); this.stats.surfaceMarks += i
  }

  private fringe(tree: Group, lobes: Lobe[], r: Rng, id: number): void {
    const sprigs = id < 3 ? 120 : id === 12 ? 45 : 32
    const mesh = new InstancedMesh(this.dabGeometry, this.dabs, lobes.length * sprigs * 6)
    const o = new Object3D(), c = new Color()
    let i = 0
    for (const lobe of lobes) for (let s = 0; s < sprigs; s++) {
      const y = -0.08 - r() * 0.88, theta = r() * TAU, radius = Math.sqrt(1 - y * y)
      const d = new Vector3(Math.cos(theta) * radius, y, Math.sin(theta) * radius)
      const start = sample(lobe, d)
      const drop = (0.45 + r() * 1.25) * (id === 12 ? 0.28 : 1)
      const direction = theta + Math.sin(lobe.phase) * 0.45
      for (let k = 0; k < 6; k++) {
        const u = (k + 1) / 6, side = k % 2 ? 1 : -1
        o.position.copy(start).add(new Vector3(Math.cos(direction) * (u * 0.32 + side * 0.12),
          -drop * u, Math.sin(direction) * (u * 0.32 + side * 0.12)))
        o.rotation.set(0.85 + u * 0.3, direction + side * 0.5, side * 0.25)
        const length = (0.09 + r() * 0.085) * (1 - u * 0.35)
        o.scale.set(length * 0.54, length * 0.24, length * 1.6)
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix)
        const pigment = (lobe.blossom ? mutedBloomColor : anchoredMarkColor)(lobe.hue,
          0.35, Math.min(1, lobe.light + 0.1 + r() * 0.1))
        c.setRGB(...pigment.linear); mesh.setColorAt(i, c); i++
      }
    }
    mesh.name = 'painted:hanging-fringe'; mesh.receiveShadow = true
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true
    mesh.computeBoundingSphere(); tree.add(mesh); this.stats.surfaceMarks += i
  }

  update(t: number, breeze: boolean): void {
    for (const tree of this.moving) {
      tree.group.rotation.z = breeze ? Math.sin(t * 0.24 + tree.phase) * 0.0015 : 0
      tree.group.rotation.x = breeze ? Math.sin(t * 0.17 + tree.phase) * 0.0005 : 0
    }
  }
}
