/** The painted study's material vocabulary, used by production MarkClouds. Geometry,
 * presence and colour still come from the garden's seeded, paired CPU records. */
import {
  BufferGeometry, CanvasTexture, CircleGeometry, Float32BufferAttribute, FrontSide, NoColorSpace, RepeatWrapping, OctahedronGeometry,
} from 'three/webgpu'
import { cameraPosition, diffuseColor, float, mix, normalView, oneMinus, positionGeometry, positionWorld, positionViewDirection, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl'
import { rngFor } from '../engine/rng'
import { SoftMarkLightingModel } from './marklight'
import { paintedEnvelope } from '../world/paintedRecipe'
import type { Atmosphere } from '../world/atmosphere'
import { DRAWN_GARDEN } from './drawnGarden'
import { CANOPY_SWAY } from './skyTreeStudy'
import { WOODLAND } from '../world/woodland'
export { paintedEnvelope } from '../world/paintedRecipe'

type Node = any
export type PaintedKind = 'crown' | 'mass' | 'understory' | 'grass'
export const paintedTime = uniform(0)
export const paintedBreeze = uniform(1)
/** One smooth wind field for both the crown skin and its leaf marks. Evaluated at each
 * world-space vertex so texture and silhouette flex together, independent of LOD,
 * camera, tile order or frame history. The slow 20s motion stays below grass speed.
 * Wood remains rooted. The envelope includes the maximum excursion for CPU queries. */
export function canopyBreeze(p: Node, style: Node = float(0)): Node {
  let gain: Node = float(1), pace: Node = float(1)
  for (let i = 1; i < WOODLAND.length; i++) {
    gain = style.equal(i).select(float(WOODLAND[i].sway), gain)
    pace = style.equal(i).select(float(WOODLAND[i].pace), pace)
  }
  const phase = p.x.mul(0.055).add(p.z.mul(0.04))
  const sway: Node = paintedTime.mul(pace).mul(0.32).add(phase).sin().mul(CANOPY_SWAY).mul(gain).mul(paintedBreeze)
  const lift: Node = paintedTime.mul(pace).mul(0.43).add(phase).sin().mul(CANOPY_SWAY * 0.2).mul(gain).mul(paintedBreeze)
  return vec3(sway, lift, sway.mul(0.35))
}
let pigment: CanvasTexture | undefined

/** Calibrate green pigment after illumination, before the common display grade. The
 * albedo clamp alone cannot constrain a coloured light multiplied through that grade.
 * Replace the ordinary fog mix once, using the SAME optical depth and sky-ray colour;
 * a modest distance response lets the middle crowns join the air before the far fade.
 * No second fog pass, new colour source, screen filter, or history. */
export function paintedCanopyAir(material: any, atmosphere: Atmosphere): void {
  const distance: Node = positionWorld.sub(cameraPosition).length()
  const response: Node = smoothstep(12, 75, distance).mul(oneMinus(smoothstep(90, 180, distance))).mul(0.65).add(1)
  const air: Node = oneMinus(oneMinus(atmosphere.hazeFactor(positionWorld)).pow(response))
  const green: Node = smoothstep(0.0, 0.045, diffuseColor.g.sub(diffuseColor.r.max(diffuseColor.b)))
  material.setupFog = (_builder: unknown, output: Node) => {
    const luma: Node = output.rgb.dot(vec3(0.2126, 0.7152, 0.0722))
    const pigment: Node = mix(output.rgb, vec3(luma), green.mul(0.42))
    return vec4(mix(pigment, atmosphere.hazeColor(positionWorld), air), output.a)
  }
}

/** Scalar paint coverage, constructed once. No artwork or extra colour conversion. */
export function paintedPigment(): CanvasTexture {
  if (pigment) return pigment
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#343434'; ctx.fillRect(0, 0, 512, 512)
  const r = rngFor('garden:painted:v1:brush')
  for (let i = 0; i < 3400; i++) {
    const x = r() * 512, y = r() * 512, w = 1.1 + r() * 1.4, h = 2.2 + r() * 2.6
    const angle = -0.5 + Math.sin(y * 0.018) * 0.5 + (r() - 0.5) * 0.75
    const grey = Math.round(110 + r() * 145)
    ctx.fillStyle = `rgb(${grey},${grey},${grey})`
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      ctx.beginPath(); ctx.ellipse(x + dx * 512, y + dy * 512, w, h, angle, 0, Math.PI * 2); ctx.fill()
    }
  }
  pigment = new CanvasTexture(canvas)
  pigment.colorSpace = NoColorSpace
  pigment.wrapS = pigment.wrapT = RepeatWrapping
  pigment.anisotropy = 4
  return pigment
}

/** Shared CPU/GPU envelope: surface dabs and the volume use this same scalar. */
export function paintedLeafGeometry(): BufferGeometry {
  // The same seeded leaf centres, orientations and sizes become flat printed marks.
  // This is the render primitive only; no record, envelope or placement is changed.
  if (DRAWN_GARDEN) return new CircleGeometry(1, 12).rotateX(-Math.PI / 2)
  const g = new OctahedronGeometry(1, 0), p = g.getAttribute('position')
  const normals: number[] = []
  for (let i = 0; i < p.count; i++) normals.push(p.getX(i), p.getY(i), p.getZ(i))
  g.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  return g
}

/** A low-frequency crown envelope. Fine texture is paid for by the material/dab layer. */
export function paintedMassGeometry(): BufferGeometry {
  const p: number[] = [], indices: number[] = []
  const rows = 16, columns = 32
  for (let j = 0; j <= rows; j++) {
    const phi = j / rows * Math.PI
    for (let i = 0; i <= columns; i++) {
      const theta = i / columns * Math.PI * 2
      const x = Math.sin(phi) * Math.cos(theta), y = Math.cos(phi), z = Math.sin(phi) * Math.sin(theta)
      const rad = paintedEnvelope(x, y, z)
      p.push(x * rad, y * rad, z * rad)
      if (j < rows && i < columns) {
        const a = j * (columns + 1) + i
        indices.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

/** Sixteen triangles, an octagonal broad face, and a shallow dome after instancing. */
export function paintedDabGeometry(): BufferGeometry {
  const p = [0, 1, 0, 0, -1, 0], indices: number[] = []
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    p.push(Math.cos(a), 0, Math.sin(a))
    indices.push(0, (i + 1) % 8 + 2, i + 2, 1, i + 2, (i + 1) % 8 + 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new Float32BufferAttribute(p.slice(), 3)); g.setIndex(indices)
  return g
}

/** Five fine rooted strokes per canonical grass record, with the original unit-height
 * convention. A grass-density request changes presence, never this template or capacity. */
export function paintedGrassGeometry(): BufferGeometry {
  const p: number[] = [], indices: number[] = []
  for (let b = 0; b < 5; b++) {
    const a = b * 2.39996, c = Math.cos(a), s = Math.sin(a)
    const ox = c * 2.1, oz = s * 2.1, base = p.length / 3
    const h = 1 - b * 0.09
    for (const [x, y, z] of [[-0.43, 0, 0], [0.43, 0, 0], [-0.28, h * 0.56, 1.1],
      [0.28, h * 0.56, 1.1], [0, h, 3.2]]) {
      p.push(ox + x * c + z * s, y - 0.5, oz - x * s + z * c)
    }
    indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3, base + 2, base + 4, base + 3)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

class PaintedLighting extends SoftMarkLightingModel {
  constructor(private readonly mask: Node) { super() }
  override direct(input: Parameters<SoftMarkLightingModel['direct']>[0]): void {
    super.direct({ ...input, lightColor: input.lightColor.mul(this.mask.mul(0.55).add(0.58)) })
  }
}

/** Pigment stays on the geometry while the ordinary MarkCloud transformation grows,
 * fades or bends it. No screen-space filter and no independent scene/light graph. */
export function paintMarkMaterial(material: any, kind: PaintedKind): void {
  const p = positionGeometry.mul(kind === 'mass' ? 2.2 : 0.48)
  const mask: Node = texture(paintedPigment(), p.xy).r.mul(0.5)
    .add(texture(paintedPigment(), p.zy).r.mul(0.5))
  material.setupLightingModel = () => new PaintedLighting(mask)
  material.normalNode = null
  material.aoNode = mask.mul(kind === 'mass' ? 0.12 : 0.24).add(kind === 'mass' ? 0.88 : 0.76)
  if (kind === 'crown') {
    // The study's fine leaves carry smooth wrapped light; pigment lives in the mass
    // underneath. Back faces on these thin closed solids made every leaf a dark chevron.
    material.setupLightingModel = () => new SoftMarkLightingModel()
    material.aoNode = null
    material.side = FrontSide
    material.opacityNode = smoothstep(0.03, 0.48, normalView.dot(positionViewDirection).abs())
    material.alphaToCoverage = true
  }
  if (kind === 'mass') {
    // Use the real envelope's normals, including the normal matrix for each instance.
    material.normalNode = null
    material.opacityNode = smoothstep(0.02, 0.48, normalView.dot(positionViewDirection).abs())
      .add(mask.sub(0.5).mul(0.65)).clamp()
    material.alphaToCoverage = true
  }
}
