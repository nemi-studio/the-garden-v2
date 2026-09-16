/**
 * THE MARK — the unit of the image (v1's deepest law, carried whole into v2).
 *
 * Not "objects with a material". A bush is not a bush-shaped mesh; it is forty marks
 * standing near each other. A tree crown is not a crown; it is ninety marks in the shape
 * of one. Everything that grows in this world is made of the same instanced primitive,
 * drawn in ONE call, differing only in where it stands, how big it is, what colour it
 * drew, and whether it is one of the lit few.
 *
 * ── Why solid geometry and not point sprites ─────────────────────────────────
 * v1's marks were authored for a distant, near-overhead camera, where a camera-facing
 * sprite is indistinguishable from a solid. v2's primary view is a witness at 1.6 m, and
 * at that distance an UNLIT sprite is a flat disc: it has no lit side and no shadow side,
 * so a clump of them reads as GRAVEL — exactly the failure the Phase 2 brief names. A
 * low-poly solid takes the raking key on one face and the cool secondary on another, and
 * that two-tone-per-mark is most of what makes a clump read as foliage.
 *
 * So: `OctahedronGeometry(1, 0)` — 8 faces, 6 vertices, no subdivision. It is the cheapest
 * primitive that still has normals worth lighting. It started as an icosahedron (20
 * faces); at the sizes these are seen — a 0.03 m blade at 2 m, a 0.3 m crown mark at 6 m —
 * the two are indistinguishable, and the octahedron buys 2.5× the mark budget for that
 * non-difference. 109,000 marks at 8 triangles is a scene; at 20 it is a decision about
 * whether to have a garden.
 *
 * ── Phase 2.5: the mark is a DAB, not a solid ────────────────────────────────
 * The walk finding was that the shipped mark read as a hard geometric solid — "too sims"
 * — against a charter whose register is pointillism: soft dabs, rounded silhouettes,
 * gentle edges. What survived the A/B is that the SOLID was never the problem. Three
 * separable render decisions were:
 *
 *   · the flat facet normal (eight shading plateaus with creases between them),
 *   · the Lambert terminator (a hard curve across every mark),
 *   · a broad specular lobe on a flat facet (a flash — glass, not pigment).
 *
 * The first is fixed here, by handing the material a SPHERICAL normal —
 * `normalize(p − centre)`, the same eight triangles shaded as the ball they stand in for.
 * The second and third are fixed in [`render/marklight.ts`](../render/marklight.ts).
 * The fourth thing, the polygon SILHOUETTE, is fixed by a per-mark alpha FEATHER: the dab
 * fades out as its surface turns away from the eye, so what meets the background is a
 * soft edge rather than a straight line between two vertices.
 *
 * The feather is a per-mark ATTRIBUTE rather than a material constant, because the
 * direction the A/B chose is the hybrid one: mass in the crown cores, softness at the rims
 * and on the grass tips — *edge softness where the eye reads edges*. The attribute widens
 * the falloff BAND; it never lowers the alpha (see the `opacityNode` below for why that
 * distinction is the difference between a soft dab and a translucent card).
 *
 * ── Why alpha-to-coverage and not transparency ───────────────────────────────
 * Feathered alpha on 109,000 instances is a sorting problem: `transparent = true` puts
 * them in the blend queue in instance order, which is not depth order, and a rim that
 * writes depth at 8% opacity punches a hole in whatever is behind it. Alpha-to-coverage
 * turns the same alpha into MSAA COVERAGE — order-independent, depth-correct, and free of
 * the overdraw the brief warned about, because every mark still renders opaque-queue with
 * depth write. The scene pass already carries 4× MSAA (`renderer.samples`), which is what
 * makes the four coverage levels resolve into a gradient rather than a dither — and it is
 * also the ceiling on the technique: four samples is why `MARK_FEATHER_MAX` stops at 0.78
 * rather than going all the way to a fully diffuse dab.
 *
 * ── The lit few (v1's ANCHORS law) ───────────────────────────────────────────
 * A seeded minority of marks carry a lit albedo plus a capped additive ember. v1's law,
 * quoted where it matters: *the glow must be made of DISCRETE LIT MARKS, not a gradient.*
 * A continuous emissive field weighted by radius washes a whole clump up as a soft haze
 * and reads as a lighting bug. A sparse gate reads as sparks in the foliage — as ink.
 * The ember is hard-capped per channel (`EMBER_LUMA_CAP`) so no tuning pass can turn a
 * spark into a lamp. Phase 2.5 adds a SECOND, higher cap for the luminous few named in
 * LAWS §9 — a handful of bloom patches and one or two crowns per grove — and it is a
 * separate constant precisely so raising it cannot raise the other one.
 */

import {
  type BufferGeometry,
  DoubleSide,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshPhongNodeMaterial,
  MeshStandardNodeMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three/webgpu'
import {
  attribute,
  cameraPosition,
  cameraViewMatrix,
  cameraWorldMatrix,
  float,
  Fn,
  luminance,
  mix,
  normalView,
  positionGeometry,
  positionLocal,
  positionViewDirection,
  positionWorld,
  smoothstep,
  uv,
  vec3,
  vec4,
} from 'three/tsl'
import type { LinearRgb } from './palette'
import {
  EMBER_LUMA_CAP,
  EMBER_SAT,
  GMARK_BOW_POW,
  GMARK_ROOT_SHADE,
  GMARK_SHADE_POW,
  GMARK_TIP_ALPHA,
  GMARK_TIP_POW,
  MARK_FEATHER_MAX,
  MARK_FEATHER_MIN,
  MARK_ROUGHNESS,
  MARK_SPRITE_FEATHER,
  TRUNK_BOW_S_OCTAVE,
} from './config'
import { LOOKDEV, type MarkStyle } from '../lookdev'
import { PAINT, PAINTING, flowDir, hash13, paintKeyDir, temper, vnoise } from '../paint'
import { SoftMarkLightingModel } from '../render/marklight'
import { tendRamp } from './tend'
import { paintMarkMaterial, paintedBreeze, paintedTime, canopyBreeze, type PaintedKind } from '../render/paintedGarden'
import { CANOPY_SWAY } from '../render/skyTreeStudy'

type TSL = any

/**
 * How many disjoint dirty ranges a cloud tracks before it starts coalescing (see `dirtyLo`).
 *
 * Eight, because the two things that dirty a cloud in one tick are a camera crossing (one ROW
 * or COLUMN of the tile grid — five tiles at `FLORA_TILES`, three at `NEAR_TILES`) and the tend
 * pump (`TEND_TILE_BUDGET` tiles). Eight covers both with room, and the modular slot addressing
 * means a row of tiles is usually a handful of runs rather than five: `(tx mod N)` puts
 * consecutive tiles in consecutive slots except where it wraps.
 */
const DIRTY_MAX = 8

/**
 * ── PAINT PROOFING · THE BRUSH DIRECTION, PER LAYER ──────────────────────────
 *
 * Two of the five levers need to know which way a stroke is laid down at a place: `stroke`
 * deforms the mark along it, and `pigment` stretches its noise field along it so the grain
 * runs WITH the brush. They read the SAME field with the same parameters, deliberately — two
 * flow fields that disagreed would put a mark's pigment across its own elongation, which is
 * the one thing no painter does.
 *
 * The two layers get different characters because two different things flow:
 *
 *   · CROWNS grow. A short wavelength (a few metres — smaller than one crown) so the
 *     direction varies WITHIN a crown, and a real upward lean, because a crown built of
 *     strokes that all ran horizontally would read as a hedge.
 *   · THE GROUND lies down. A long wavelength (26 u, the flora tile) so a whole patch of
 *     grass leans together the way grass on a slope does, and only a slight rise — enough
 *     that a blade leans rather than lying flat. Zero rise turns the ground layer into
 *     horizontal streaks, which is a legitimate painterly reading and is what `strong` is
 *     for; it is not what `subtle` should be.
 */
const FLOW = {
  flora: { wavelength: 3.5, rise: 0.55 },
  ground: { wavelength: 26, rise: 0.25 },
} as const

const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()
const _e = new Euler()

/** `sprite` replaces the octahedron with a camera-facing quad; everything else keeps it. */
const isSprite = (style: MarkStyle): boolean => style === 'sprite'
/** Which styles shade the mark as a ball rather than as eight flat plates. */
const isSoft = (style: MarkStyle): boolean => style !== 'facet'
/** Which styles honour the per-mark feather attribute. */
const usesFeather = (style: MarkStyle): boolean => style === 'hybrid' || style === 'sprite'

export interface MarkCloudOptions {
  name: string
  capacity: number
  /** The primitive. Defaults to the mark; the trunk cloud passes a cylinder, because a
   *  trunk is the one thing in this garden that is genuinely not a mark. */
  geometry?: BufferGeometry
  /** Optional painted vocabulary; all placement, upload and tending remain this cloud's. */
  paintedKind?: PaintedKind
  /** Tree identity shares the centre buffer's fourth component, avoiding a ninth
   * vertex buffer. XYZ stays the measured mark centre for rendering and export. */
  woodland?: boolean
  /**
   * Marks stop at a finite radius, and a finite field has an EDGE — which is a rim, just
   * a small one (LOOK.md §4). Marks shrink to nothing over the outer `fadeBand` fraction
   * of this radius instead of stopping.
   *
   * The fade is a VERTEX scale, not an alpha: it has to keep working for the trunk cloud,
   * which is genuinely opaque. It is also why the mark's world centre has to be its own
   * instanced attribute — the shader needs the instance's position before the instance
   * transform is applied to it.
   */
  fadeRadius: number
  fadeBand: number
  /**
   * ── THE FORM LANE · THE CROWN HANDOVER ───────────────────────────────────
   *
   * A second distance fade, on the OTHER side of a boundary, so two clouds can draw the same
   * object at two grains and pass it between them as the witness walks.
   *
   *   `inner` — 0 nearer than `radius`, 1 beyond it. The FAR crown, which must get out of the
   *             way of the fine one rather than sit inside it at ten marks per pixel.
   *   `outer` — 1 nearer than `radius`, 0 beyond it. The NEAR crown.
   *
   * ── WHY IT IS A SQUARE ROOT AND NOT A RAMP ───────────────────────────────
   * This multiplies the mark's SCALE, and a stipple's coverage goes as scale². A linear
   * cross-fade would therefore put the crown at half its mass in the middle of the band —
   * every tree visibly thinning as you walked into it and refilling as you walked out, which
   * is the most legible possible LOD tell. With `√t` on one side and `√(1−t)` on the other,
   * `C·(1−t) + C·t = C` and the coverage is constant across the whole handover.
   *
   * It is one `smoothstep` and one `sqrt` in the vertex stage, on clouds that already compute
   * the same distance for the field-edge fade.
   */
  handover?: { radius: number; band: number; side: 'inner' | 'outer' }
  /** Draw order relative to the rest of the scene. */
  renderOrder?: number
  /** Trunks opt out of the dab treatment: a trunk is a solid and should read as one. */
  solid?: boolean
  /**
   * PHASE 2.6 — this cloud carries a per-instance BOW: a horizontal displacement that
   * varies along the primitive's OWN axis, so the instance bends instead of standing
   * straight. Two shapes, because two different things bend:
   *
   *   `belly` — v1's trunk curve, `sin(π·a) + 0.6·sin(2π·a)`. Zero at both ends: the
   *             trunk bellies out and comes back, and its top does not move.
   *   `tip`   — a cantilever, `a^GMARK_BOW_POW`. Zero slope at the root, maximum at the
   *             tip: the shape a blade of grass takes, where only the root is pinned.
   *
   * Costs one `vec2` attribute and about six instructions in the vertex stage, and — the
   * reason it is done here rather than by segmenting the geometry — leaves the instance
   * count, the draw call and `crowns[]` exactly where they were.
   */
  bow?: 'belly' | 'tip'
  /**
   * PHASE 2.6 — the blade treatment for the ground layer: alpha falling toward the tip
   * (soft tips, firm roots) and a root→tip value ramp (a base in ground shadow). Both are
   * pure functions of the primitive's own axis, so they cost no attribute at all.
   */
  blade?: boolean
  /**
   * PHASE 4 — this cloud can be BETWEEN TWO GARDENS.
   *
   * Two more instanced attributes: `aMarkColorB` (what this mark's colour is in the world
   * being tended TO) and `aMarkGrow` — `(presenceA, presenceB, order)`, where the presences
   * are 0 or 1 and `order` is the mark's normalised index within its own tile, which IS the
   * seeded draw order (LAWS §3).
   *
   * The transition is then two `mix`es against one ramp (`tend.ts`):
   *
   *     presence = mix(a0, a1, r)      colour = mix(colourA, colourB, r)
   *
   * A mark alive in both worlds is `mix(1, 1, r) = 1` for every `r`, exactly, and an idle
   * world has `r = 0` everywhere — so a cloud that is not between two gardens renders what
   * it rendered before this lane existed, to the bit.
   */
  pair?: boolean
}

/**
 * One instanced mark cloud. Everything in it draws in a single call, whatever it is part
 * of — a blade of grass, a bush, a tree crown and a bloom are the same primitive with
 * different arguments.
 */
export class MarkCloud {
  readonly mesh: InstancedMesh
  readonly capacity: number
  /** Per-slot live flag and its running total — see `liveMarks`. */
  private readonly liveFlags: Uint8Array
  private live = 0
  readonly trianglesPerMark: number
  readonly style: MarkStyle

  /**
   * ── THE INSTANCE BUFFERS, AND WHY THEY ARE PACKED ────────────────────────────
   *
   * **WebGPU allows eight vertex buffers per pipeline.** Not eight attributes — eight
   * BUFFERS, and an instanced mesh spends four of them before this file writes a line:
   * `position`, `normal`, `uv` and the instance matrix. Phase 4 needed two more (a second
   * colour and the growth state) and the pipeline stopped compiling:
   *
   *     "Vertex buffer count (11) exceeds the maximum number of vertex buffers (8)."
   *
   * A hardware ceiling found by running the thing. So the per-mark data is PACKED into
   * four wide attributes instead of seven narrow ones, and `uv` is deleted from every
   * geometry that is not a billboard, because nothing here samples a texture:
   *
   *     aMarkColor  vec4  albedo.rgb          · order          (its place in the reveal)
   *     aMarkEmber  vec4  gain, cap           · feather, grow  (grow = a0 + 2·a1)
   *     aMarkCentre vec3  the mark's own world centre
   *     aMarkSize   vec4  radius, half-height · bow.x, bow.z
   *     aMarkColorB vec3  the albedo in the world being tended TO
   *
   * Which is FIVE buffers where Phase 2.6 spent six, so the pipeline is cheaper than it
   * was before the transition existed. The packing is arithmetic, not a compression: every
   * value is still a float in the slot it always was.
   */
  private readonly colors: Float32Array
  private readonly embers: Float32Array
  private readonly centres: Float32Array
  private readonly sizes: Float32Array
  /** The albedo in the world being tended TO. Only allocated for a cloud that can be
   *  between two gardens. */
  private readonly colorsB: Float32Array | null
  private readonly colorAttr: InstancedBufferAttribute
  private readonly emberAttr: InstancedBufferAttribute
  private readonly centreAttr: InstancedBufferAttribute
  private readonly centreStride: number
  private readonly sizeAttr: InstancedBufferAttribute
  private readonly colorBAttr: InstancedBufferAttribute | null
  /** True when this cloud bends, so `setBow` knows its two floats have a home. */
  private readonly bends: boolean
  /** True when this cloud can be between two gardens. */
  private readonly paired: boolean
  /** Live in the world being tended FROM, and in the world being tended TO. Two counters
   *  rather than one, because during a transition "how full is this garden" has two honest
   *  answers and the floor gate wants the second one (LAWS §12's corollary). */
  private liveB = 0
  /** Highest slot written since the last commit — lets `mesh.count` track real usage so
   *  empty capacity costs nothing at draw time. */
  private high = 0
  /**
   * ── FORM II · THE DIRTY SET ──────────────────────────────────────────────────
   *
   * Slot ranges written since the last commit, half-open and disjoint, newest-merged. See
   * `commit` for the whole argument; the short version is that this is what turns the world's
   * steady-state CPU from *linear in the mark COUNT* into *linear in what CHANGED*, and the
   * form lane named the absence of it as the wall its budget was against.
   *
   * Bounded at `DIRTY_MAX` ranges. Overflow COALESCES the two whose gap is smallest rather
   * than dropping one — an over-broad upload is slow and an omitted one is a stale GPU buffer,
   * which is the exact failure (LAWS §2) that put the unconditional upload here in the first
   * place. Every degradation in this class has to fall on the safe side by construction.
   */
  private readonly dirtyLo = new Int32Array(DIRTY_MAX)
  private readonly dirtyHi = new Int32Array(DIRTY_MAX)
  private dirtyN = 0

  constructor(opts: MarkCloudOptions) {
    this.capacity = opts.capacity
    this.liveFlags = new Uint8Array(opts.capacity)
    this.style = opts.solid ? 'facet' : LOOKDEV.mark
    const sprite = isSprite(this.style) && !opts.solid

    const geometry =
      opts.geometry ?? (sprite ? new PlaneGeometry(2, 2) : new OctahedronGeometry(1, 0))
    const idx = geometry.getIndex()
    this.trianglesPerMark = (idx ? idx.count : geometry.getAttribute('position').count) / 3

    this.bends = opts.bow != null && !sprite
    this.paired = opts.pair === true

    // A billboard reads its own quad coordinates; nothing else here samples anything, and a
    // `uv` nobody reads is one of the eight buffers spent on nothing.
    if (!sprite) geometry.deleteAttribute('uv')

    this.colors = new Float32Array(opts.capacity * 4)
    this.embers = new Float32Array(opts.capacity * 4)
    this.centreStride = opts.woodland ? 4 : 3
    this.centres = new Float32Array(opts.capacity * this.centreStride)
    this.sizes = new Float32Array(opts.capacity * 4)
    this.colorsB = this.paired ? new Float32Array(opts.capacity * 3) : null
    // `grow` starts at 0 — in NEITHER garden — because a slot that has never been written
    // is not a mark. `set` writes 3 (in both), which is what makes a cloud that is never
    // told about a second garden behave as though there is only one.
    this.colorAttr = new InstancedBufferAttribute(this.colors, 4)
    this.emberAttr = new InstancedBufferAttribute(this.embers, 4)
    this.centreAttr = new InstancedBufferAttribute(this.centres, this.centreStride)
    this.sizeAttr = new InstancedBufferAttribute(this.sizes, 4)
    this.colorBAttr = this.colorsB ? new InstancedBufferAttribute(this.colorsB, 3) : null
    geometry.setAttribute('aMarkColor', this.colorAttr)
    geometry.setAttribute('aMarkEmber', this.emberAttr)
    geometry.setAttribute('aMarkCentre', this.centreAttr)
    geometry.setAttribute('aMarkSize', this.sizeAttr)
    if (this.colorBAttr) geometry.setAttribute('aMarkColorB', this.colorBAttr)

    // THE PRIMITIVE'S OWN AXIS, normalised 0 (root) → 1 (tip). Measured from the geometry
    // rather than declared, because three primitives with three different conventions read
    // it: the octahedron spans y ∈ [−1, 1], both cylinders span [−0.5, 0.5]. A hard-coded
    // half-extent would be right for two of them and silently half-scale the third.
    const bends = (opts.bow != null || opts.blade === true) && !sprite
    let axis: TSL = null
    if (bends) {
      geometry.computeBoundingBox()
      const bb = geometry.boundingBox!
      const span = bb.max.y - bb.min.y || 1
      axis = positionGeometry.y.sub(bb.min.y).div(span).clamp()
    }


    // `facet` keeps Phase 2's material exactly — it is the A/B control, and a control
    // that has been "tidied" is not one. Everything else is the Phase 2.5 dab.
    const material: any = opts.solid || this.style === 'facet'
      ? new MeshStandardNodeMaterial()
      : new MeshPhongNodeMaterial()
    if (opts.solid || this.style === 'facet') {
      material.roughness = MARK_ROUGHNESS
      material.metalness = 0
    }
    // ONE light rig, a different BRDF, for everything that is not the `facet` control or a
    // trunk. See render/marklight.ts. The assignment is BELOW the attribute block rather
    // than here, because the `ramp` lever hands the lighting model the mark's own frame and
    // that frame is built out of `aMarkCentre`.

    // Read through `attribute()`, NOT `instancedBufferAttribute()`.
    //
    // Both compile to the same per-instance fetch, but they own their buffers
    // differently: `instancedBufferAttribute(attr)` builds a node that manages its own
    // GPU buffer, and it did not re-upload when a tile rebuild bumped `needsUpdate`. The
    // determinism gate found it — `under-canopy` was byte-identical from a cold boot and
    // differed by 1.38 M pixels when reached via another pose, with the CPU-side arrays
    // hashing IDENTICAL in both. Stale GPU data, invisible from JavaScript. Registering
    // the attributes on the geometry and reading them by name puts them on the renderer's
    // ordinary upload path, where a version bump means what it says.
    //
    // The albedo is ALREADY LINEAR — `anchoredMarkColor` did the one sRGB transfer at
    // authoring (LAWS §5). Nothing here converts anything.
    const colorPacked: TSL = attribute('aMarkColor', 'vec4')
    let albedo: TSL = colorPacked.xyz
    /** (gain, per-channel cap, feather, grow). The first two are LAWS §9's — two numbers
     *  rather than one so the luminous few can carry a genuinely emissive dab without the
     *  ordinary lit minority being able to. The last two are packing. */
    const emberPacked: TSL = attribute('aMarkEmber', 'vec4')
    const ember: TSL = emberPacked.xy
    const centrePacked: TSL = attribute('aMarkCentre', opts.woodland ? 'vec4' : 'vec3')
    const centre: TSL = centrePacked.xyz
    const woodland: TSL = opts.woodland ? centrePacked.w : float(0)
    const sizePacked: TSL = attribute('aMarkSize', 'vec4')
    const size: TSL = sizePacked.xy
    const feather: TSL = emberPacked.z

    /**
     * ── PAINT PROOFING · THE MARK'S OWN FRAME ────────────────────────────────
     *
     * `paintLocal` is the fragment's offset from its own mark's centre, DIVIDED BY the mark's
     * own extent — so it runs roughly −1 → +1 across every mark whatever that mark's size is,
     * and a pigment frequency of 8 means "eight cycles across a mark" on a 0.24 m crown dab
     * and on a 0.9 m bloom alike. Without the division a single frequency would be a fine
     * grain on the big marks and a flat colour on the small ones, and the sheet would be
     * showing a size distribution rather than a lever.
     *
     * `null` unless a lever that needs it is on, and every consumer tests it — which is what
     * keeps the OFF graph character-for-character the graph that compiled before this lane
     * (LAWS §16; the whole argument is in `paint.ts`).
     *
     * TRUNKS OPT OUT OF PAINT ENTIRELY, the same way they already opt out of the spherical
     * normal and the silhouette feather. A trunk is the one thing in this garden that is
     * genuinely not a mark, so a lever about how a mark is laid down has nothing to say about
     * one, and `stroke` in particular would shear a 9 m cylinder along a flow field and call
     * it paint.
     */
    const painted = PAINTING && !opts.solid
    /**
     * ── FORM II · A TRUNK IS NOT A MARK, AND IT IS NOT A CYLINDER EITHER ─────
     *
     * Trunks opt out of every MARK lever above, and the reason given is right: a lever about
     * how a dab is laid down has nothing to say about a 9 m bole, and `stroke` in particular
     * would shear one along a foliage flow field and call it paint.
     *
     * What that reasoning quietly bought was one object in the garden rendered as a lit tube
     * with no material on it at all — which the walk named as the strongest remaining CG tell.
     * `bark` is the trunk's own lever and it is gated on `solid` from the other side: it runs
     * ONLY where the mark levers do not.
     */
    const barked = PAINT.bark.on && opts.solid === true
    const paintLocal: TSL = painted
      ? positionWorld.sub(centre).div(vec3(size.x, size.y, size.x).max(float(1e-4)))
      : null
    const flow = opts.blade ? FLOW.ground : FLOW.flora
    /** The brush direction at this mark. Shared by `stroke` and `pigment` — see `FLOW`. */
    const paintAxis: TSL =
      painted && (PAINT.stroke.on || PAINT.pigment.on)
        ? flowDir(centre, flow.rise, flow.wavelength)
        : null

    if (!(opts.solid || this.style === 'facet')) {
      // `null` unless the `ramp` lever is on, and `SoftMarkLightingModel` takes the untouched
      // branch when it is null — the same three nodes, the same compiled shader.
      const rampLocal: TSL = PAINT.ramp.on && painted ? paintLocal : null
      material.setupLightingModel = () => new SoftMarkLightingModel(rampLocal)
    }

    /**
     * PHASE 4 · THE TRANSITION, in three lines of node graph.
     *
     * `r` is this mark's own ramp — its place in the growth wave, its place in the seeded
     * draw order, and how far through its own window it is. `presence` scales the mark to
     * nothing or up from nothing; `albedo` crossfades. See `tend.ts` for the whole argument.
     *
     * When this cloud carries no pair, `presence` is the literal float 1 and `albedo` is the
     * attribute it always was — the node graph is the Phase 2.6 graph, expression for
     * expression, and there is nothing to compile differently.
     */
    let presence: TSL = float(1)
    if (this.paired) {
      // `grow` is `a0 + 2·a1` — the mark's presence in each of the two gardens, in one
      // float, because a buffer is the scarce thing here and arithmetic is not.
      const code: TSL = emberPacked.w
      const a1: TSL = code.mul(0.5).floor()
      const a0: TSL = code.sub(a1.mul(2.0))
      const r: TSL = tendRamp(centre, colorPacked.w)
      presence = mix(a0, a1, r)
      albedo = mix(albedo, attribute('aMarkColorB', 'vec3'), r)
    }

    // ROOT→TIP VALUE (Phase 2.6 §4). A multiplier on the mark's own albedo, floor at the
    // root and 1 at the tip. It only ever darkens — see `GMARK_ROOT_SHADE` for why that is
    // a law and not a timidity: this is contact shadow, not a colour, and LAWS §9 leaves
    // exactly one authority over what a mark's colour may be.
    /**
     * ── PAINT PROOFING · lever (b) `pigment` ─────────────────────────────────
     *
     * The mark stops being one colour. Three things at once, in the mark's own frame:
     *
     * 1 · A VALUE AND TEMPERATURE FIELD. One noise sample drives value, a second at a
     *     different frequency drives temperature — two samples rather than one because a
     *     single field would make every dark part of a dab cool and every light part warm,
     *     which is a ramp (lever a) and not a pigment. Decorrelating them is what makes the
     *     result read as pigment ground unevenly rather than as shading.
     *
     * 2 · STREAKING. The sampling coordinate is COMPRESSED along the brush axis before the
     *     noise is taken, so the field varies slowly along the stroke and quickly across it.
     *     Compressing the input is the cheap way to stretch the output, and it costs one dot
     *     product and one multiply-add rather than a second noise evaluation.
     *
     * 3 · RIM RAGGEDNESS. A third sample, masked to the band where the mark turns away from
     *     the eye. It is a VALUE break-up and not an opacity one, deliberately — dissolving
     *     the rim is lever (c), and if this lever did it too the combination sheet could not
     *     tell which of the two was carrying the read.
     *
     * The whole thing is a MULTIPLIER on the authored albedo, never a replacement for it, so
     * LAWS §9 is untouched: `anchoredMarkColor` is still the one point where a seed becomes a
     * colour, and this can vary a mark around the colour it drew without being able to choose
     * one. What it CAN do — and what the sheet has to be read for — is push a clamped colour
     * out past the value floors and ceilings the clamp exists to hold. `strong` is expected to.
     */
    let markColor: TSL = albedo
    if (PAINT.pigment.on && paintLocal && paintAxis) {
      const p = PAINT.pigment.v
      const seed: TSL = hash13(centre)
      const along: TSL = paintLocal.dot(paintAxis)
      const streaked: TSL = paintLocal.sub(paintAxis.mul(along.mul(1 - 1 / p.streak)))
      const nValue: TSL = vnoise(streaked.mul(p.freq).add(seed.mul(97.0)))
      const nTemp: TSL = vnoise(streaked.mul(p.freq * 0.6).add(seed.mul(31.0).add(11.0)))
      markColor = markColor.mul(float(1.0).add(nValue.sub(0.5).mul(2 * p.value)))
      markColor = temper(markColor, nTemp.sub(0.5).mul(2 * p.temp))
      if (p.rim > 0) {
        // The mark's own outward direction against the view ray. World space rather than the
        // view-space `normalView` the feather uses, because this expression is built before
        // the material knows whether it has a normal node at all — and it is the same
        // quantity either way.
        const outward: TSL = positionWorld.sub(centre).normalize()
        const toEye: TSL = cameraPosition.sub(positionWorld).normalize()
        const atRim: TSL = smoothstep(0.6, 0.0, outward.dot(toEye).abs())
        const nRim: TSL = vnoise(streaked.mul(p.freq * 2.1).add(seed.mul(57.0).add(3.0)))
        markColor = markColor.mul(float(1.0).add(nRim.sub(0.5).mul(2 * p.rim).mul(atRim)))
      }
    }

    /**
     * ── FORM II · lever (f) `bark` ───────────────────────────────────────────
     *
     * Three things, in the limb's OWN frame, which for a trunk is the frame that matters: `y`
     * runs up the bole and `xz` runs around it. See `paint.ts` for the argument and for v1's
     * UV-space ancestor.
     *
     * 1 · THE GROOVE. One noise sample, taken with the ALONG-AXIS coordinate compressed by
     *     `streak` — so the field varies slowly up the trunk and quickly around it, which is
     *     what makes the result read as grain running the length rather than as mottling. The
     *     same compress-the-input trick `pigment` uses, on the one axis a trunk has.
     * 2 · THE STEPS. The groove is quantised into `steps` plateaus, so the trunk carries a few
     *     authored values instead of one continuous gradient. This is where the smooth-tube read
     *     actually dies: a cylinder's tell is not its outline, it is that its shading is a
     *     monotone sweep from lit to unlit with nothing in it.
     * 3 · THE EDGE. `rim` deepens the groove in the band where the surface turns away from the
     *     eye, so the silhouette is interrupted by the grain rather than being a clean curve.
     *     Value, not opacity — a trunk is opaque and should stay opaque; dissolving its outline
     *     is a different (and, on the one solid object in the frame, a worse) idea.
     *
     * DARKENS ONLY, exactly as v1's `BARK_GROOVE_DARKEN` does, and for LAWS §9's reason: the
     * clamp is the single authority on what colour a thing may be, and a lever that could
     * lighten a trunk past its authored value would be a second one.
     */
    let barkColor: TSL = markColor
    if (barked) {
      const p = PAINT.bark.v
      // The limb's own frame, normalised by its own extent — so one frequency means the same
      // number of grooves around a sapling's stem and a bole, which is what a grain is.
      const local: TSL = positionWorld
        .sub(centre)
        .div(vec3(size.x, size.y, size.x).max(float(1e-4)))
      const streaked: TSL = vec3(local.x, local.y.div(p.streak), local.z)
      const seed: TSL = hash13(centre)
      let groove: TSL = vnoise(streaked.mul(p.freq).add(seed.mul(41.0)))
      if (p.steps > 0) {
        // Quantised, and the dither is the groove field itself at a higher frequency — a hard
        // step boundary on a near-silhouette solid is a contour line, which is a worse tell
        // than the gradient it replaced.
        const d: TSL = vnoise(streaked.mul(p.freq * 2.7).add(seed.mul(19.0).add(7.0))).sub(0.5)
        groove = groove.add(d.mul(0.6 / p.steps)).mul(p.steps).floor().div(p.steps - 1).clamp()
      }
      if (p.rim > 0) {
        const outward: TSL = positionWorld.sub(centre).normalize()
        const toEye: TSL = cameraPosition.sub(positionWorld).normalize()
        const atRim: TSL = smoothstep(0.75, 0.05, outward.dot(toEye).abs())
        groove = groove.add(atRim.mul(p.rim)).clamp()
      }
      barkColor = barkColor.mul(float(1).sub(groove.mul(p.depth)))
    }

    /**
     * ── FORM II ADDENDUM · WHY THE CASTERS' COLOUR NODE IS A vec4 ────────────
     *
     * A `vec3` here makes a mesh cast NOTHING, silently, and it took a bisection to find.
     *
     * three's shadow pass derives its own material from this one, and when a material carries a
     * `colorNode` it folds that node's ALPHA into the shadow's alpha
     * (`Renderer._getShadowNodes`: `shadowAlpha = shadowAlpha.mul( material.colorNode.a )`).
     * On a `vec3` there is no `.a`, and what comes back is not an error — it is a value that
     * multiplies the shadow away. The trunks were `castShadow = true`, the shadow camera saw
     * them, the depth pass ran, and the ground was untouched: turning trunk casting OFF changed
     * the frame by **exactly zero pixels**, which is what said the shadow had never been there.
     *
     * So a caster states its opacity. `vec4(colour, 1)` is the same diffuse colour the main pass
     * had — `NodeMaterial` reads `.rgb` for albedo and `.a` for opacity, and this material was
     * always opaque — and it is now also an honest answer to the question the shadow pass asks.
     *
     * The crown proxies (`CrownShadow`) never hit this because they carry no `colorNode` at all,
     * which is why they were casting correctly while the trunks silently were not — and why the
     * first diff showed one long crown ellipse and no trunk at all.
     */
    const solidColor: TSL = opts.solid ? vec4(barkColor, 1) : barkColor
    material.colorNode =
      opts.blade && axis
        ? markColor.mul(mix(float(GMARK_ROOT_SHADE), float(1.0), axis.pow(GMARK_SHADE_POW)))
        : solidColor
    // The ember is the mark's own hue PULLED TOWARD ITS OWN LUMINANCE, not the raw hue:
    // a lit mark is a mark that is lit, not a hole in the picture punched in saturated
    // green. Capped per channel so no dial can promote a spark to a lamp.
    // `vec3(...)` around the luminance is load-bearing: mixing a float with a vec3 does
    // not broadcast the way it reads, and the ember stayed fully saturated — every lit
    // mark an LED green dot rather than a lit leaf.
    //
    // The cap travels WITH the mark rather than being a constant here, so LAWS §9's
    // luminous few can carry a genuinely emissive dab while the ordinary lit minority
    // still cannot. `EMBER_LUMA_CAP` remains the ceiling for everything that does not ask
    // for more, and it is the caller — `flora.ts` — that decides who asks.
    const emberTint: TSL = mix(vec3(luminance(albedo)), albedo, EMBER_SAT)
    material.emissiveNode = emberTint.mul(ember.x).min(ember.y)

    // The edge that is not an edge — marks shrink to nothing rather than stopping.
    //
    // `positionNode` ASSIGNS to positionLocal, and three applies it AFTER the instance
    // matrix (NodeMaterial.setupPosition). So it must be written as a transform OF the
    // already-instanced position, not of the unit primitive: the first attempt scaled
    // `positionGeometry` and silently discarded every instance transform in the world,
    // collapsing 28,000 marks into one speck at the origin. Scaling about the mark's own
    // centre is both correct and what "shrink" should mean — scaling `positionLocal`
    // directly would shrink the field toward the world origin instead.
    const dist: TSL = centre.sub(cameraPosition).xz.length()
    let fade: TSL = smoothstep(opts.fadeRadius, opts.fadeRadius * (1 - opts.fadeBand), dist)
    if (opts.handover) {
      const { radius: hr, band: hb, side } = opts.handover
      const t: TSL =
        side === 'inner'
          ? smoothstep(hr * (1 - hb), hr, dist) // 0 near, 1 far — the coarse crown steps back
          : smoothstep(hr, hr * (1 - hb), dist) // 1 near, 0 far — the fine crown takes over
      fade = fade.mul(t.sqrt())
    }

    /**
     * WHERE A MARK SHRINKS TOWARD when it is arriving or departing — and the ONE line in
     * this lane that broke byte-identity before it was written correctly.
     *
     * A blade that shrinks toward its centre sinks into the ground by half its height while
     * it goes, and reads as a bug. A blade that shrinks toward its ROOT withdraws into the
     * ground, which is what a plant that is not there yet looks like. So the obvious form is
     * a second scaling about the root:
     *
     *     placed = root + (placed − root) · presence            ← WRONG
     *
     * and at `presence = 1` that is `root + (p − root)`, which is NOT exactly `p`. Subtract
     * a large number and add it back and you have lost the low bits of a small one, so every
     * mark in the world moved by an ulp — and the identity gate reported 3,535 changed pixels
     * on the far-out poses, where the coordinates are biggest and the cancellation worst.
     * The authored world had moved, in a lane that had not touched it.
     *
     * The form that ships does the same thing in two exact pieces:
     *
     *     presence folds into the DISTANCE FADE, which already scales about the centre, so
     *     at `presence = 1` the expression is `fade · 1 === fade` — character for character
     *     the Phase 2.6 expression;
     *     the root offset becomes a SINK, `(1 − presence) · half-height`, which is exactly
     *     0 at `presence = 1`, and `x − 0 === x`.
     *
     * Same picture, and identity holds by construction rather than by luck.
     */
    const sink: TSL = size.y.mul(0.5).mul(presence.oneMinus())

    if (sprite) {
      // DIRECTION (a) — the literal painter's dab. The instance matrix is bypassed
      // entirely: a billboard has no orientation of its own, so the quad is spanned from
      // the camera's own basis at the mark's stored size. Size-attenuated by construction,
      // because the quad is world-sized.
      material.positionNode = Fn(() => {
        const right: TSL = (cameraWorldMatrix as TSL)[0].xyz
        const up: TSL = (cameraWorldMatrix as TSL)[1].xyz
        const off: TSL = right
          .mul(positionGeometry.x.mul(size.x))
          .add(up.mul(positionGeometry.y.mul(size.y)))
        return centre.add(off.mul(fade.mul(presence)))
      })()
      // A SPHERE IMPOSTOR, so the dab still has a lit side and a shadow side: the disc's
      // own coordinates are read as the front hemisphere of a ball facing the camera. The
      // normal is already in view space, which is what `normalNode` wants.
      const d: TSL = (uv() as TSL).sub(0.5).mul(2.0)
      const rr: TSL = d.dot(d).min(1.0)
      material.normalNode = vec3(d.x, d.y, rr.oneMinus().sqrt())
      material.opacityNode = smoothstep(1.0, 1.0 - MARK_SPRITE_FEATHER, rr.sqrt())
      material.alphaToCoverage = true
    } else {
      // THE BOW (Phase 2.6). A horizontal offset that varies along the primitive's own
      // axis, applied to the already-instanced, already-faded surface point. Multiplied by
      // `fade` with everything else, so a trunk shrinking out at the field's edge does not
      // leave its curvature behind.
      //
      // The normal is NOT re-derived. The bow is a shear, and a shear tilts the surface by
      // atan(d·bow/d·y) — at the shipped amplitudes, under 9° at the steepest point of a
      // trunk and confined to a near-silhouette dark solid. Rotating the normal correctly
      // means differentiating the bow shape per vertex for a shading difference that does
      // not survive the wrapped diffuse. It is a real approximation and it is written down
      // here rather than discovered later.
      // THE GROWTH, folded into the fade — see `sink` above for why this composition and
      // not the obvious one. `fade.mul(presence)` is `fade` exactly when nothing is being
      // tended, so this is the Phase 2.6 expression on every frame this project has gated.
      /**
       * ── PAINT PROOFING · lever (d) `stroke` ────────────────────────────────
       *
       * A dab becomes a STROKE: the mark's own offset from its centre is decomposed against
       * the brush axis, stretched along it, and squeezed across it.
       *
       * Two things make this a redistribution rather than a growth:
       *
       *   · the perpendicular component is divided by √(1 + e), so a mark elongated by 60%
       *     is 1.6× along the brush and 0.79× across it. The mark's silhouette AREA is
       *     therefore very close to what it was, which is what stops the `stroke` column of
       *     the sheet from also being a density column. It is not exactly conserved and is
       *     not meant to be — an ellipse is not a circle — but it is conserved to first
       *     order, and the alternative (elongate only) would make `strong` twice the mass.
       *   · the TAPER runs the perpendicular scale from (1 + t) at the stroke's root to
       *     (1 − t) at its tip, symmetric about the mark's centre, so the mark keeps its
       *     centre of mass and acquires a direction. A taper applied as a straight shrink
       *     toward one end would move every mark in the world half a radius along the flow
       *     field, and the picture would slide.
       *
       * Applied to the OFFSET, before the fade and the presence multiply, so the two
       * expressions that already scale about the mark's own centre go on doing exactly that
       * and the identity argument in the block below is untouched.
       */
      let offset: TSL = positionLocal.sub(centre)
      if (PAINT.stroke.on && painted && paintAxis) {
        const p = PAINT.stroke.v
        const along: TSL = offset.dot(paintAxis)
        const across: TSL = offset.sub(paintAxis.mul(along))
        const u: TSL = along.div(size.x.max(1e-4)).mul(0.5).add(0.5).clamp()
        const taper: TSL = mix(float(1 + p.taper), float(1 - p.taper), u)
        offset = paintAxis
          .mul(along.mul(1 + p.elong))
          .add(across.mul(taper.mul(1 / Math.sqrt(1 + p.elong))))
      }
      let placed: TSL = centre.add(offset.mul(fade.mul(presence)))
      if (this.paired && opts.blade) placed = placed.sub(vec3(0, sink, 0))
      if (this.bends && axis) {
        const bow: TSL = sizePacked.zw
        const shape: TSL =
          opts.bow === 'belly'
            ? axis
                .mul(Math.PI)
                .sin()
                .add(axis.mul(2 * Math.PI).sin().mul(TRUNK_BOW_S_OCTAVE))
            : axis.pow(GMARK_BOW_POW)
        placed = placed.add(vec3(bow.x, 0, bow.y).mul(shape).mul(fade))
      }
      if (opts.paintedKind === 'grass' && axis) {
        const breeze: TSL = paintedTime.mul(0.72).add(centre.x.mul(0.07)).add(centre.z.mul(0.045))
          .sin().mul(axis.pow(2)).mul(0.10)
          .mul(paintedBreeze).mul(fade).mul(presence)
        placed = placed.add(vec3(breeze, 0, breeze.mul(0.3)))
      }
      const sways = CANOPY_SWAY > 0 && (opts.paintedKind === 'crown' || opts.paintedKind === 'mass')
      if (sways) placed = placed.add(canopyBreeze(positionLocal, woodland).mul(presence))
      material.positionNode = placed
      /**
       * ── FORM II ADDENDUM · THE SHADOW SEES FROM THE LIGHT, NOT FROM THE EYE ──
       *
       * And that is why the trunks cast nothing until this line existed.
       *
       * `placed` scales every mark by `fade`, which is a function of `cameraPosition`. In the
       * MAIN pass that is the witness and the expression means "dissolve at the edge of the
       * field" (LOOK §4's no-rim clause). In the SHADOW pass three runs the very same
       * `positionNode` with `cameraPosition` bound to the SHADOW camera — which stands
       * `SHADOW_DIST` up-light, 96 m away — so every mark in the world sat outside its own
       * fade radius, scaled to nothing, and threw no shadow. Silently: `castShadow` was true,
       * the depth pass ran over 1,801 trunks, and turning it off changed the frame by exactly
       * zero pixels.
       *
       * `castShadowPositionNode` is three's own hook for this and it takes precedence over
       * `positionNode` in the shadow pass alone. What it drops is the DISTANCE FADE and nothing
       * else — presence and the bow both stay, because a mark that has not grown yet must not
       * cast and a bowed limb must throw a bowed shadow.
       *
       * The fade is a statement about the WITNESS's horizon and has no meaning from a light.
       */
      let shadowPlaced: TSL = centre.add(offset.mul(presence))
      if (this.paired && opts.blade) shadowPlaced = shadowPlaced.sub(vec3(0, sink, 0))
      if (this.bends && axis) {
        const bow: TSL = sizePacked.zw
        const shape: TSL =
          opts.bow === 'belly'
            ? axis
                .mul(Math.PI)
                .sin()
                .add(axis.mul(2 * Math.PI).sin().mul(TRUNK_BOW_S_OCTAVE))
            : axis.pow(GMARK_BOW_POW)
        shadowPlaced = shadowPlaced.add(vec3(bow.x, 0, bow.y).mul(shape))
      }
      if (sways) shadowPlaced = shadowPlaced.add(canopyBreeze(positionLocal, woodland).mul(presence))
      material.castShadowPositionNode = shadowPlaced
      if (isSoft(this.style)) {
        // THE SPHERICAL NORMAL. Eight flat plates, shaded as the ball they stand in for.
        // Costs one normalize and removes the single loudest "geometric solid" tell.
        // `positionWorld` is the mark's already-instanced, already-faded surface point, so
        // the offset from its own centre is the outward direction whatever the mark's
        // scale, squash or rotation is.
        //
        // `normalNode` is consumed where `normalView` is built, so it must be handed over
        // in VIEW space — hence the transform. Getting this wrong is silent: the world
        // still renders, lit from a bearing that swings with the camera.
        material.normalNode = positionWorld
          .sub(centre)
          .normalize()
          .transformDirection(cameraViewMatrix)
      }
      if (usesFeather(this.style)) {
        // THE SILHOUETTE FEATHER. `normalView · V` is the facing ratio: 1 head-on, 0 where
        // the ball turns away from the eye, i.e. exactly at the silhouette. Fading there
        // replaces the straight line between two vertices with a soft edge, and does it
        // in the one place the eye is actually reading a shape.
        //
        // The per-mark attribute widens the BAND; it does not lower the alpha. Mixing the
        // opacity toward 1 instead — the obvious way to write this — makes a half-feathered
        // mark a translucent card with a crisp outline, which is worse than not feathering
        // it at all.
        const facing: TSL = (normalView as TSL).dot(positionViewDirection).abs()
        let band: TSL = mix(MARK_FEATHER_MIN, MARK_FEATHER_MAX, feather)

        /**
         * ── PAINT PROOFING · lever (c) `edges` ───────────────────────────────
         *
         * LOST AND FOUND — the oldest edge idea in painting, and the one the shipped mark
         * does not have. Phase 2.5 gave every mark ONE feather band, chosen per mark by the
         * builder (mass in the crown cores, softness at the rims). That is a decision about
         * WHICH MARKS are soft. This is a decision about WHICH PART OF A MARK is, and it is
         * two multiplications on the band the feather already computes.
         *
         *   · PER SIDE. `hash13` of a point on the mark's own unit sphere — quantised to a
         *     coarse lattice so it is a handful of facets rather than a per-fragment fizz.
         *     One side of a dab is found, the other is lost, and the two do not swap when the
         *     camera moves, because the hash is keyed off the mark's own frame and not off
         *     the view.
         *   · LIGHT-AWARE. `paintKeyDir` is the key's bearing, re-measured from the witness
         *     every tick (see `paint.ts`). Where a mark faces the light its band is
         *     MULTIPLIED DOWN — crisper than shipped, an edge the eye can find — and where it
         *     faces away the band opens up and the silhouette goes. This is the half of the
         *     lever that cannot be faked by a per-mark attribute: it has to be re-evaluated
         *     as the light moves, which is exactly what makes it a light response.
         *
         * The band is clamped below 0.95. `smoothstep(0, band, facing)` with `facing` in
         * [0, 1] never reaches 1 once `band` exceeds 1, so a mark whose band ran past unity
         * would be a mark with no opaque interior at all — a translucent card, which is the
         * failure Phase 2.5 already identified and fixed by widening the band rather than
         * lowering the alpha. `strong` at 2.8× would reach it on the shadow side of every
         * mark in the world without the clamp.
         */
        if (PAINT.edges.on && painted) {
          const p = PAINT.edges.v
          const outward: TSL = positionWorld.sub(centre).normalize()
          const sideSeed: TSL = hash13(outward.mul(2.5).floor().add(centre.mul(7.0)))
          const lit: TSL = outward.dot(paintKeyDir).mul(0.5).add(0.5).clamp()
          band = band
            .mul(mix(float(1 - p.side), float(1 + p.side), sideSeed))
            .mul(mix(float(p.shadow), float(p.lit), lit))
            .min(0.95)
        }

        const silhouette: TSL = smoothstep(0.0, band, facing)
        // SOFT TIPS, FIRM ROOTS (Phase 2.6 §4). MULTIPLIED into the silhouette feather
        // rather than replacing it: the feather is about which way a surface faces, this is
        // about how far up the blade you are, and a blade needs both — a soft tip seen
        // head-on must still dissolve.
        material.opacityNode =
          opts.blade && axis
            ? silhouette.mul(mix(float(1.0), float(GMARK_TIP_ALPHA), axis.pow(GMARK_TIP_POW)))
            : silhouette
        material.alphaToCoverage = true
      }
    }

    if (opts.paintedKind) {
      material.side = DoubleSide
      paintMarkMaterial(material, opts.paintedKind)
    }
    material.userData.woodland = !!opts.woodland
    this.mesh = new InstancedMesh(geometry, material, opts.capacity)
    this.mesh.name = opts.name
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    this.mesh.renderOrder = opts.renderOrder ?? 0
  }

  /** Begin a rebuild pass. Slots are addressed absolutely, so this only resets usage. */
  beginFrame(): void {
    this.high = 0
  }

  /**
   * MARK THE WHOLE CLOUD DIRTY — the diagnostic behind `__garden.reupload()`, and the
   * mechanism a lane uses to answer "is the array wrong, or is the GPU's copy of it wrong?"
   * without editing this file to find out.
   */
  touchAll(): void {
    this.dirtyLo[0] = 0
    this.dirtyHi[0] = this.capacity
    this.dirtyN = 1
  }

  /**
   * THIS SLOT HAS BEEN WRITTEN. Called by every mutator, and it is the only bookkeeping the
   * partial upload needs.
   *
   * Extends an adjacent range where it can, opens a new one where it cannot, and coalesces the
   * closest pair when it runs out. Linear in `DIRTY_MAX`, which is 8 — cheaper than the branch
   * that would avoid it, and this runs once per mark written rather than once per mark.
   */
  private touch(slot: number): void {
    const lo = this.dirtyLo
    const hi = this.dirtyHi
    for (let i = 0; i < this.dirtyN; i++) {
      if (slot >= lo[i] && slot < hi[i]) return
      // The overwhelmingly common case: a tile writes its slots in ascending order, so this
      // extends the range it just opened, once per mark, with one comparison.
      if (slot === hi[i]) {
        hi[i] = slot + 1
        return
      }
      if (slot === lo[i] - 1) {
        lo[i] = slot
        return
      }
    }
    if (this.dirtyN < DIRTY_MAX) {
      lo[this.dirtyN] = slot
      hi[this.dirtyN] = slot + 1
      this.dirtyN++
      return
    }
    // FULL. Merge the two ranges separated by the smallest gap and reuse the freed entry. The
    // merged range covers slots nobody wrote, which costs bandwidth and cannot lose an upload.
    let bestA = 0
    let bestB = 1
    let bestGap = Infinity
    for (let a = 0; a < DIRTY_MAX; a++) {
      for (let b = a + 1; b < DIRTY_MAX; b++) {
        const gap = Math.max(lo[a], lo[b]) - Math.min(hi[a], hi[b])
        if (gap < bestGap) {
          bestGap = gap
          bestA = a
          bestB = b
        }
      }
    }
    lo[bestA] = Math.min(lo[bestA], lo[bestB])
    hi[bestA] = Math.max(hi[bestA], hi[bestB])
    lo[bestB] = slot
    hi[bestB] = slot + 1
  }

  /**
   * Write one mark. `rot` is an XYZ Euler in radians; marks are near-spherical so the
   * rotation exists to stop a field of identical solids from showing its lattice, not to
   * orient anything.
   *
   * `feather` is 0 for a mark that should read as MASS and 1 for one that should read as
   * a soft dab. It is the caller's decision because only the caller knows whether this
   * mark is a crown core or a crown rim (LOOK.md's stipple argument, DECISIONS Part B).
   *
   * `emberCap` is the per-channel ceiling on this mark's additive glow. It defaults to
   * `EMBER_LUMA_CAP` — the ordinary lit minority's hard limit — and is raised only for
   * the luminous few of LAWS §9, one caller at a time.
   */
  set(
    slot: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rotX: number,
    rotY: number,
    rotZ: number,
    albedo: LinearRgb,
    ember: number,
    feather = 0,
    emberCap = EMBER_LUMA_CAP,
  ): void {
    if (slot >= this.capacity) return
    this.touch(slot)
    if (!this.liveFlags[slot]) {
      this.liveFlags[slot] = 1
      this.live++
    }
    _p.set(x, y, z)
    _e.set(rotX, rotY, rotZ, 'XYZ')
    _q.setFromEuler(_e)
    _s.set(sx, sy, sz)
    _m.compose(_p, _q, _s)
    this.mesh.setMatrixAt(slot, _m)
    const c = slot * 4
    const o = slot * 3
    this.colors[c] = albedo[0]
    this.colors[c + 1] = albedo[1]
    this.colors[c + 2] = albedo[2]
    this.colors[c + 3] = 0
    const centreOffset = slot * this.centreStride
    this.centres[centreOffset] = x
    this.centres[centreOffset + 1] = y
    this.centres[centreOffset + 2] = z
    if (this.centreStride === 4) this.centres[centreOffset + 3] = 0
    this.sizes[c] = sx
    this.sizes[c + 1] = sy
    this.embers[c] = ember
    this.embers[c + 1] = emberCap
    this.embers[c + 2] = feather
    // A mark written without a second garden is a mark that is the same in both. Written
    // here rather than left to the caller so that `set` alone is always a coherent state:
    // a builder that forgets `setPair` gets a mark that does not transition, not a mark
    // that flickers.
    if (this.colorsB) {
      if (this.embers[c + 3] < 2) this.liveB++
      this.embers[c + 3] = 3
      this.colorsB[o] = albedo[0]
      this.colorsB[o + 1] = albedo[1]
      this.colorsB[o + 2] = albedo[2]
    }
    if (slot >= this.high) this.high = slot + 1
  }

  /**
   * The instance's BOW, as the world-space (x, z) offset at the peak of the curve. A
   * separate call rather than two more positional arguments on `set`, because exactly two
   * of the world's five clouds bend and the other three should not have to say so.
   */
  setBow(slot: number, bx: number, bz: number): void {
    if (!this.bends || slot >= this.capacity) return
    this.touch(slot)
    this.sizes[slot * 4 + 2] = bx
    this.sizes[slot * 4 + 3] = bz
  }

  setWoodland(slot: number, style: number): void {
    if (this.centreStride !== 4 || slot >= this.capacity) return
    this.touch(slot)
    this.centres[slot * 4 + 3] = style
  }

  /**
   * PHASE 4 · THIS MARK, IN BOTH GARDENS.
   *
   * `a0`/`a1` are whether it exists in the world being tended from and the world being
   * tended to; `order` is its normalised index within its own tile, which is the seeded
   * draw order and therefore the reveal sequence; `albedoB` is its colour in the second
   * world.
   *
   * A separate call from `set` for the same reason `setBow` is: `set` is the geometry, and
   * every existing caller of it means "this mark, in the one garden there is". Called after
   * `set`, always — `set` is what decides the slot is live.
   */
  setPair(slot: number, a0: number, a1: number, order: number, albedoB: LinearRgb): void {
    if (!this.colorsB || slot >= this.capacity) return
    this.touch(slot)
    const c = slot * 4
    const o = slot * 3
    // `liveB` is maintained here as well as in `set`/`hide`, because during a transition
    // "how many marks are alive" has two answers and the floor wants the one that will
    // still be true when the transition ends.
    const wasB = this.embers[c + 3] >= 2
    if (wasB !== a1 > 0) this.liveB += a1 > 0 ? 1 : -1
    this.embers[c + 3] = (a0 > 0 ? 1 : 0) + (a1 > 0 ? 2 : 0)
    this.colors[c + 3] = order
    this.colorsB[o] = albedoB[0]
    this.colorsB[o + 1] = albedoB[1]
    this.colorsB[o + 2] = albedoB[2]
  }

  /** Retire a slot. Zero scale is a degenerate triangle: rasterises nothing. */
  hide(slot: number): void {
    if (slot >= this.capacity) return
    // TOUCHED UNCONDITIONALLY, not only when the slot was live. A slot can be hidden twice —
    // a tile that retires its tail on every rebuild does exactly that — and the second hide is
    // a no-op on the CPU arrays but not necessarily on the GPU's, because the first one may
    // have been coalesced away or the buffer may never have had it. Cheap, and it removes the
    // one place where "this write does nothing" and "this write is already uploaded" could be
    // confused.
    this.touch(slot)
    if (this.liveFlags[slot]) {
      this.liveFlags[slot] = 0
      this.live--
    }
    _m.makeScale(0, 0, 0)
    this.mesh.setMatrixAt(slot, _m)
    const c = slot * 4
    this.embers[c] = 0
    // The sprite build reads its extent from the attribute rather than from the matrix,
    // so a hidden mark has to be zeroed here as well or it survives as a billboard.
    this.sizes[c] = 0
    this.sizes[c + 1] = 0
    // A degenerate instance still runs the vertex stage, and the bow ADDS to the position
    // after the scale has collapsed it — a stale bow on a hidden trunk is a sliver of
    // geometry at the world offset of whatever used to stand there.
    this.sizes[c + 2] = 0
    this.sizes[c + 3] = 0
    // A retired slot is in neither garden. Zeroed rather than left, or a slot that was
    // arriving before its tile rebuilt would go on arriving as a degenerate.
    if (this.colorsB) {
      if (this.embers[c + 3] >= 2) this.liveB--
      this.embers[c + 3] = 0
    }
  }

  /**
   * Push mark data to the GPU, and set the draw count to what is actually used.
   *
   * ── WHAT THIS USED TO DO, AND WHY IT STOPPED ─────────────────────────────────
   *
   * Until form II this re-uploaded every instance of every cloud EVERY TICK. That was not
   * laziness; it was the settlement of a real bug. Committing only on change left the GPU with
   * STALE instance data whenever a rebuild happened after the mesh had already been drawn:
   * `under-canopy` rendered its full canopy from a cold boot and rendered NOTHING but trunks
   * when reached via another pose, while the CPU-side arrays hashed identical in both.
   *
   * It was also the wall. Re-uploading everything made the world's steady-state CPU roughly
   * linear in its TOTAL MARK COUNT — ~12.8 µs per thousand — which put a ~600,000-mark ceiling
   * on the whole garden, and the form lane's report names that ceiling as this lane's debt
   * (BASELINE-V2 §5.2). Worse, it was linear in CAPACITY rather than in content: a near-crown
   * grid sized for six full trees per tile paid for six whether or not they existed, forever.
   *
   * ── WHAT IT DOES NOW, AND THE LINE THE GATE DREW ─────────────────────────────
   *
   * The five attributes this file owns upload ONLY on a tick that wrote a mark. The dirty set
   * (`touch`) is what tells such a tick from the other ninety-nine, and every mutator maintains
   * it. **The instance matrix still uploads unconditionally**, and that asymmetry is not a
   * hedge — it is where `verify.mjs` put the line, measured:
   *
   * | what was made conditional                    | authored fixture |
   * |----------------------------------------------|------------------|
   * | nothing (the shipped state before this lane) | 56/56            |
   * | the five own attributes                      | **56/56**        |
   * | the five own attributes + the instance matrix| **✗ 4/56**       |
   * | all six, uploaded as partial slot RANGES     | **✗ 4/56**       |
   *
   * Both failures are the same failure, and both are LAWS §14's STRUCTURAL signature by a wide
   * margin: `B/under-canopy` 973,394 px at maxΔ 227 and `B/orbit-high` 915 px at maxΔ 29, with
   * `C` reporting the identical counts. The diff is legible rather than statistical — every
   * COARSE crown and every TRUNK gone from the frame, with the fine near-field crown overhead
   * still there — which is the documented lost-upload mode exactly: a mark whose `aMarkCentre`
   * is stale computes a distance fade of ~0 and collapses to a point. `__garden.reupload()` on
   * the walked page then renders a frame identical to the cold one, so the CPU arrays were
   * right the whole time and only the GPU's copy was not.
   *
   * ── WHY THE INSTANCE MATRIX IS DIFFERENT, AND IT IS NOT THIS FILE'S DOING ────
   *
   * `aMarkColor` and its four siblings are geometry attributes read through `attribute()`, so
   * they sit on the renderer's ordinary upload path where a version bump means what it says.
   * `mesh.instanceMatrix` does not. Above the uniform-buffer limit — which every cloud here is,
   * by two orders of magnitude — three re-wraps the SAME array in an `InstancedInterleavedBuffer`
   * of its own and keeps the two in step from an `OnFrameUpdate` callback that copies the
   * version and the update ranges across (`three/src/nodes/accessors/Instance.js`). So the
   * matrix's upload is mediated by a second buffer object this file cannot reach, on a schedule
   * it does not control — which is the SAME shape as the bug Phase 2 hit, one level down and
   * inside the library rather than in our call to it.
   *
   * That is why the ranges failed too: they were being copied onto that second buffer.
   *
   * ── WHAT IT BOUGHT ───────────────────────────────────────────────────────────
   *
   * At an unchanged 525,808 marks, `grove-walk` CPU p50/p95 fell from **5.70/7.70 ms to
   * 0.95/1.30 ms** (two interleaved runs, LAWS §7). The mark count is no longer what the
   * steady-state frame is made of, which is the whole point: the ceiling that stopped the form
   * lane from closing the LOD seam is not there any more.
   *
   * **The rule this leaves behind.** An upload change in this engine is a §2 change before it
   * is a performance change, and it is settled by `verify.mjs` before it is settled by the
   * profiler. Three attempts, two rejections, and in both rejections the arrays were innocent.
   */
  commit(usedSlots: number): void {
    this.mesh.count = Math.min(this.capacity, usedSlots)
    this.lastUploadSlots = 0
    if (this.dirtyN > 0) {
      for (let i = 0; i < this.dirtyN; i++) this.lastUploadSlots += this.dirtyHi[i] - this.dirtyLo[i]
      this.dirtyN = 0
      this.colorAttr.needsUpdate = true
      this.emberAttr.needsUpdate = true
      this.centreAttr.needsUpdate = true
      this.sizeAttr.needsUpdate = true
      if (this.colorBAttr) this.colorBAttr.needsUpdate = true
    }
    // UNCONDITIONAL, and the table above is why. Making this line conditional is a two-word
    // edit that passes typecheck, passes a walk, looks correct in every frame a person would
    // think to check, and fails `verify.mjs` check B by a million pixels.
    this.mesh.instanceMatrix.needsUpdate = true
  }

  /**
   * SLOTS THE LAST `commit` UPLOADED — for `World.stats`, so the saving is a number rather than
   * a claim, and so a regression that quietly re-broadens the range is visible in the profiler
   * rather than only in the frame time.
   *
   * Recorded at commit rather than read from the dirty set, because the dirty set is empty
   * immediately afterwards and `stats()` runs at the END of a tick — a getter over the live set
   * would report zero forever and would look exactly like a perfect saving (LAWS §11).
   */
  get uploadedSlots(): number {
    return this.lastUploadSlots
  }

  private lastUploadSlots = 0

  get drawnMarks(): number {
    return this.mesh.count
  }

  /**
   * How many of the drawn slots are actually a MARK rather than a degenerate.
   *
   * `drawnMarks` is the draw count, which is the capacity — every slot is submitted every
   * frame and a retired one is a zero-scale instance that rasterises nothing. That is the
   * right design (see `commit`), and from Phase 3A it is also the thing that makes the
   * schema safe: an acceptance multiplier can empty a layer without allocating anything,
   * so `minimal` and `maximal` issue the SAME twelve draw calls over the SAME 388,000
   * instances (SCHEMA.md §0).
   *
   * Which means the draw count says nothing at all about how full a garden is, and this
   * counter is what does. It is maintained O(1) in `set`/`hide` rather than scanned,
   * because the alternative is walking 105,000 floats per tick to report a statistic.
   */
  get liveMarks(): number {

    // THE DESTINATION'S COUNT, not the union's. During a transition the union is briefly
    // larger — it holds what is leaving as well as what is arriving — and the question the
    // floor asks ("does this garden plant?") is a question about the garden that will be
    // standing when the transition ends. `liveMarksUnion` is the other answer, for the
    // perf side, where what matters is how many marks are on screen at once.
    return this.colorsB ? this.liveB : this.live
  }

  /** Marks alive in EITHER garden — what is actually being drawn mid-transition. Equal to
   *  `liveMarks` whenever nothing is being tended. */
  get liveMarksUnion(): number {
    return this.live
  }

  get drawnTriangles(): number {
    return this.mesh.count * this.trianglesPerMark
  }
}
