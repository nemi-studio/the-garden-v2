/** v3 pixel vocabulary. The world records, geometry, placement, alpha/discard contract
 * and temporal driver stay owned by their existing systems. Colours enter linear once;
 * the ordinary output transform still performs the sole display encode. */
import { attribute, color, diffuseColor, float, fwidth, luminance, mix, normalView, positionGeometry,
  positionViewDirection, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl'
import { colorOf } from '../world/palette'
import { PLOTTER } from '../export/inks'
import type { Timeline } from '../world/time'
import { DoubleSide } from 'three/webgpu'
import { vnoise } from '../paint'

type Node = any
export const DRAWN_GARDEN = true
export const DRAWN_PAPER = colorOf(PLOTTER.paper)
const INK = colorOf(PLOTTER.ink)
type Kind = 'leaf' | 'mass' | 'wood' | 'ground' | 'grass' | 'flower'

/** Each existing material retains its growth/fade/discard and vertex expression.
 * Ground alone reads the existing lights/shadow maps, then resolves their value to ink
 * areas. Foliage has one flat value per seeded mark, with no surface lighting gradient. */
export function drawMaterial(material: any, kind: Kind, timeline: Timeline): void {
  const originalKey = material.customProgramCacheKey.bind(material)
  material.customProgramCacheKey = () => `${originalKey()}:drawn-v3:${kind}:${!!material.userData.woodland}`
  const light = material.setupLighting.bind(material)
  const paper: Node = color(DRAWN_PAPER), ink: Node = color(INK)
  const day: Node = luminance(timeline.skyHorizon).mul(8).clamp(0.48, 1)
  const facing: Node = normalView.dot(positionViewDirection).abs()
  const edge: Node = float(1).sub(smoothstep(0.15, float(0.15).add(fwidth(facing).mul(1.25)), facing))
  material.aoNode = null
  const p = positionGeometry
  const treeCentre: Node = material.userData.woodland ? attribute('aMarkCentre', 'vec4') : null
  const style: Node = treeCentre ? treeCentre.w : float(0)
  const birchMask: Node = float(1).sub(style.sub(1).abs().min(1))
  const willowMask: Node = float(1).sub(style.sub(2).abs().min(1))
  const oakMask: Node = float(1).sub(style.sub(3).abs().min(1))
  // A printed stipple inside the existing crown envelope. Every cell is keyed to the
  // immutable mark centre and local surface coordinates; neither camera nor time seeds it.
  const centre: Node = kind === 'mass' ? (treeCentre ? treeCentre.xyz : attribute('aMarkCentre', 'vec3')) : vec3(0)
  const dots = (plane: Node): Node => {
    const frequency: Node = vec2(57, 51).add(vec2(12, 9).mul(birchMask)).sub(vec2(9, 9).mul(oakMask))
    const uv: Node = plane.mul(frequency)
    const cell: Node = uv.floor()
    const hash: Node = cell.dot(vec2(127.1, 311.7)).add(centre.dot(vec3(7.1, 13.7, 19.3))).sin().mul(43758.5453).fract()
    const at: Node = uv.fract().sub(vec2(0.5)).sub(vec2(hash.sub(0.5).mul(0.55), hash.mul(7).fract().sub(0.5).mul(0.50)))
    const footprint: Node = vec2(.16, .24).sub(vec2(.035, .025).mul(birchMask))
      .add(vec2(-.07, .055).mul(willowMask)).add(vec2(.025, .01).mul(oakMask))
    const dot: Node = at.div(footprint).length()
    return float(1).sub(smoothstep(0.85, float(0.85).add(fwidth(dot)), dot))
  }
  // Blend three local projections so the stipple never stretches into stripes at a lobe's side.
  const axes: Node = p.abs().pow(6)
  const weights: Node = axes.div(axes.x.add(axes.y).add(axes.z).max(0.0001))
  const stipple: Node = dots(p.yz).mul(weights.x).add(dots(p.xz).mul(weights.y)).add(dots(p.xy).mul(weights.z))
  material.setupLighting = (builder: unknown) => {
    const pigment: Node = diffuseColor.rgb
    if (kind === 'wood') {
      // Long cuts in the existing primitive's own frame; no world-space crawl or noise clock.
      const cut: Node = p.x.mul(93).add(p.z.mul(77)).add(p.y.mul(5).sin().mul(2.8)).sin()
        .mul(p.y.mul(49).add(p.x.mul(7)).sin()).greaterThan(0.64).select(float(1), float(0))
      const body: Node = mix(ink.mul(1.2), pigment.mul(0.7), float(0.5))
      const original: Node = mix(body, ink, edge.max(cut.mul(0.55)))
      if (!treeCentre) return original.mul(day)
      // Birch is pale bark with broken horizontal lenticels; beech is smoother slate.
      // Both keep the same fine ink contour, local coordinates and paper tooth.
      const dash: Node = p.y.mul(180).add(p.x.mul(3).sin().mul(.35)).sin().greaterThan(.93)
        .and(p.x.mul(6).add(p.z.mul(8)).add(treeCentre.x.mul(.7)).sin().greaterThan(.1)).select(float(1), float(0))
      const birch: Node = mix(pigment, ink, edge.mul(.8).max(dash.mul(.82)))
      const beech: Node = mix(pigment.mul(.76), ink, edge.mul(.72).max(cut.mul(.12)))
      const isBirch: Node = float(1).sub(style.sub(1).abs().min(1))
      const isBeech: Node = float(1).sub(style.sub(4).abs().min(1))
      return mix(mix(original, birch, isBirch), beech, isBeech).mul(day)
    }
    if (kind === 'ground' || kind === 'grass') {
      const lit: Node = light(builder)
      const ratio: Node = luminance(lit).div(luminance(pigment).max(0.001))
      // Broad broken washes follow the ground in world coordinates. They are pigment
      // boundaries, not an extra terrain field, light source or screen-space overlay.
      const brush: Node = vnoise(positionWorld.mul(vec3(0.085, 0.07, 0.22)))
        .greaterThan(0.53).select(float(2.8), float(0.8))
      const value: Node = kind === 'ground' ? brush.max(ratio.greaterThan(0.7).select(float(2.8), float(0.8)))
        : ratio.greaterThan(0.7).select(float(2.8), float(0.8))
      return pigment.mul(value).mul(vec3(1.10, 1, 0.76))
        .add(paper.mul(kind === 'ground' ? 0.034 : 0.026)).mul(day)
    }
    if (kind === 'mass') {
      const fill: Node = pigment.mul(0.78).mul(vec3(0.88, 1, 0.82))
      const printed: Node = pigment.mul(1.75).mul(vec3(1.18, 1, 0.68)).add(paper.mul(0.018))
      return mix(fill, printed, stipple.mul(0.65)).mul(day)
    }
    const gain = kind === 'leaf' ? 2.15 : 1.85
    const fill: Node = pigment.mul(gain).mul(vec3(1.18, 1, 0.70)).add(paper.mul(0.016))
    const radius: Node = p.xz.length()
    const leafEdge: Node = smoothstep(float(1).sub(fwidth(radius).mul(1.25)), 1, radius)
    const vein: Node = float(1).sub(smoothstep(0.012, 0.04, p.x.add(p.z.mul(3).sin().mul(0.02)).abs()))
      .mul(float(1).sub(smoothstep(0.45, 0.86, p.z.abs()))).mul(0.20)
    return mix(fill, pigment.mul(0.38), kind === 'leaf' ? leafEdge.mul(0.65).max(vein) : edge.mul(0.35)).mul(day)
  }
  if (kind === 'mass' || kind === 'leaf') {
    // Paper fills close their own contours. The seeded disappearance remains in the
    // MarkCloud position/discard path; this only removes the former soft silhouette.
    material.opacityNode = null
    material.alphaToCoverage = false
    if (kind === 'leaf') material.side = DoubleSide
  }
}
