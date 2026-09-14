/**
 * THE LIGHT POLES (LOOK.md §3) — one luminous destination and two rumours.
 *
 * A pole is deliberately NOT an object. Its light is a term inside `Atmosphere.skyColor`,
 * which makes it simultaneously a sky feature AND a lit haze mass: because the ground's
 * dissolution target IS `skyColor`, adding a pole to the sky adds it to every hazed
 * fragment on the way to it. The far ground in front of a pole glows because the air in
 * front of it glows.
 *
 * What lives here is the poles' OTHER half — the directional lights that come FROM them.
 * That is what makes slopes and marks facing a pole read brighter than those facing away.
 * "Walking toward it must be legible" is a claim about the whole world reorienting, not
 * just about a bright patch getting bigger.
 */

import { Color, DirectionalLight, HemisphereLight, Object3D, Quaternion, Vector3, type PerspectiveCamera } from 'three/webgpu'
import {
  SHADOW_BIAS,
  SHADOW_AHEAD,
  SHADOW_DIST,
  SHADOW_EXTENT,
  SHADOW_FAR,
  SHADOW_MAP_SIZE,
  SHADOW_NEAR,
  SHADOW_NORMAL_BIAS,
} from './config'
import { LOOKDEV } from '../lookdev'
import { clamp, color, exp, float, fwidth, smoothstep, uniform } from 'three/tsl'
import { PALETTE, colorOf } from './palette'
import { world, fromWorld, type ResolvedPole } from './garden'
import { POLE_COLOURS, POLE_PLACEMENT } from './schema'
import { tendGlobal } from './tend'
import type { Timeline } from './time'
import { DRAWN_GARDEN } from '../render/drawnGarden'

/**
 * PHASE 3A: a pole's spec is now RESOLVED rather than authored — the schema supplies the
 * count, the bearing and the colour temperature; the RANK supplies everything below
 * (`garden.ts`). Nothing in this file changed but where the numbers come from, which is
 * the point: the hierarchy that makes one pole a destination is not addressable.
 */
type PoleSpec = ResolvedPole

type TSL = any

const _to = new Vector3()
const _right = new Vector3()
const _up = new Vector3()
const _fwd = new Vector3()
const _focus = new Vector3()

/**
 * A rank prose did not ask for, so that the graph can still be built with three.
 *
 * It carries the shipped placement and the shipped temperature and a gain of zero, so it
 * contributes exactly nothing — and when a revision brings a third light into a world that
 * had one, this is the slot it arrives in rather than a mesh that has to be created.
 */
const DARK_RANKS: readonly PoleSpec[] = [0, 1, 2].map((i) => ({
  name: ['primary', 'rumour-near', 'rumour-far'][i],
  position: POLE_PLACEMENT[i].n,
  coreHex: POLE_COLOURS['warm-gold'].core,
  haloHex: POLE_COLOURS['warm-gold'].halo,
  coreRadius: 46,
  coreGain: 4.4,
  haloGain: 0.72,
  washGain: 0.055,
  haloScale: 4.0,
  vertStretch: 1.9,
  haloStretch: 1.25,
  washScale: 2.4,
}))

/** One pole's per-frame uniforms and its glow expression. */
class Pole {
  readonly spec: PoleSpec
  readonly world: Vector3
  /** Direction from the eye. Updated per tick — this is what gives the pole PARALLAX,
   *  and parallax is what makes walking toward it legible. */
  readonly dir = uniform(new Vector3(0, 0, -1))
  /** Angular radius of the core, radians. Grows as you approach. */
  readonly coreAngle = uniform(0.05)
  readonly haloAngle = uniform(0.2)
  /** The pole's own screen-aligned basis, so the glow can have an ORIENTATION. */
  readonly right = uniform(new Vector3(1, 0, 0))
  readonly up = uniform(new Vector3(0, 1, 0))
  distance = 0

  /**
   * PHASE 4 · THIS RANK'S GAIN, 0 → 1.
   *
   * A pole is not an object, it is a term inside `skyColor` — which is also `hazeColor`, so
   * it is evaluated on everything the air touches. That makes the number of poles a property
   * of the SHADER, and a garden going from one light to three cannot recompile a shader
   * mid-walk. So the graph is always built with three ranks and a rank that does not exist
   * carries a gain of exactly 0, which contributes exactly 0 (`x·0 === 0`, `y + 0 === y`) —
   * a one-pole world renders bit-identically to what it rendered before this lane, and the
   * per-fragment ceiling is the three-pole authored world that has always been measured.
   */
  readonly gain = uniform(1)

  /** The colours this rank is being tended FROM and TO. Equal unless a revision is in
   *  flight, in which case `uCore`/`uHalo` are the lerp between them. */
  private fCore: Color
  private fHalo: Color
  private tCore: Color
  private tHalo: Color
  /** Where this rank stands in each of the two worlds, and whether it exists in each. */
  private readonly fromPos = new Vector3()
  private readonly toPos = new Vector3()
  private fromLive = true
  private toLive = true
  private readonly scratch = new Color()

  /** The colours the node graph carries as LITERALS — this rank's colour at construction. */
  private readonly kCore: Color
  private readonly kHalo: Color

  constructor(spec: PoleSpec, live: boolean) {
    this.spec = spec
    this.world = new Vector3(...spec.position)
    this.kCore = colorOf(spec.coreHex)
    this.kHalo = colorOf(spec.haloHex)
    this.fCore = colorOf(spec.coreHex)
    this.fHalo = colorOf(spec.haloHex)
    this.tCore = this.fCore
    this.tHalo = this.fHalo
    this.fromPos.copy(this.world)
    this.toPos.copy(this.world)
    this.fromLive = live
    this.toLive = live
    this.gain.value = live ? 1 : 0
  }

  /**
   * PHASE 4 · a revision landed. Install the other end of this rank.
   *
   * `to` is null when the revision takes this rank away — a light going out — and `from` was
   * null when it is arriving. The two are symmetric on purpose: a pole that appears and a
   * pole that disappears are one mechanism seen from two sides, which is what stops the
   * arrival from being an animation and the departure from being a deletion.
   */
  retune(from: PoleSpec | null, to: PoleSpec | null): void {
    // Read the two resolved gardens, never the last rendered frame. At the settle
    // sweep this is (B, B), even if no frame sampled the end of the transition yet.
    const a = from ?? to ?? this.spec
    const b = to ?? from ?? this.spec
    this.fromPos.set(...a.position)
    this.toPos.set(...b.position)
    this.fCore = colorOf(a.coreHex)
    this.fHalo = colorOf(a.haloHex)
    this.tCore = colorOf(b.coreHex)
    this.tHalo = colorOf(b.haloHex)
    this.fromLive = from !== null
    this.toLive = to !== null
  }

  /**
   * THE SCHEDULE, and the reason a bearing does not slide.
   *
   * A light that travels across the horizon is a morph, and worse, it is a thing lights do
   * not do. So when a rank's PLACE changes it dims to nothing over the first half of the
   * window, its position jumps at the crossover — AT GAIN EXACTLY ZERO, so the jump is
   * unobservable — and it kindles at the new bearing over the second half. A light goes out
   * in the north and comes up in the west.
   *
   * A rank's COLOUR is the opposite case and gets the opposite treatment: a lamp changing
   * temperature is continuous, so it lerps straight across.
   *
   * LOOK §3 is preserved at every instant of both: there is never a second destination.
   */
  tendTo(g: number): void {
    const moved = !this.fromPos.equals(this.toPos)
    if (moved || this.fromLive !== this.toLive) {
      if (moved && this.fromLive && this.toLive) {
        // out, jump, in
        const half = g < 0.5
        this.world.copy(half ? this.fromPos : this.toPos)
        this.gain.value = half ? 1 - g * 2 : (g - 0.5) * 2
      } else {
        // one of them does not exist: a single fade, over the whole window.
        this.world.copy(this.toLive ? this.toPos : this.fromPos)
        this.gain.value = this.toLive ? g : 1 - g
      }
    } else {
      this.world.copy(this.toPos)
      this.gain.value = this.toLive ? 1 : 0
    }
    // The DELTA, not the colour: what this rank's hue has moved by since the graph was
    // built. Exactly (0, 0, 0) while nothing is being tended.
    this.writeDelta(this.dCore.value, this.fCore, this.tCore, this.kCore, g)
    this.writeDelta(this.dHalo.value, this.fHalo, this.tHalo, this.kHalo, g)
  }

  private writeDelta(out: Color, from: Color, to: Color, base: Color, g: number): void {
    const c = g >= 1 ? this.scratch.copy(to) : this.scratch.copy(from).lerp(to, g)
    // Color.sub clamps at zero. A colour CHANGE must be signed: cooling a gold
    // light removes red as well as adding blue. One transfer, still in linear RGB.
    out.setRGB(c.r - base.r, c.g - base.g, c.b - base.b)
  }

  update(eye: Vector3): void {
    _to.copy(this.world).sub(eye)
    const d = Math.max(_to.length(), 1e-3)
    this.distance = d
    this.dir.value.copy(_to).multiplyScalar(1 / d)
    // Angular size of a sphere of radius R at distance d. As d falls the pole opens up.
    const core = Math.atan2(this.spec.coreRadius, d)
    this.coreAngle.value = core
    this.haloAngle.value = core * this.spec.haloScale
    _right.set(this.dir.value.z, 0, -this.dir.value.x)
    if (_right.lengthSq() < 1e-9) _right.set(1, 0, 0)
    _right.normalize()
    _up.copy(_right).cross(this.dir.value).normalize()
    this.right.value.copy(_right)
    this.up.value.copy(_up)
  }

  /**
   * This pole's contribution along `dir`. Additive into sky AND into haze.
   *
   * Three exponentials, no hard edge anywhere. The first Phase 1 attempt used a smoothstep
   * disc for the core and rendered a SUN — a hard-rimmed solar disc is a light SOURCE, not
   * a destination. A Gaussian has no rim to read as an object's edge, so what is left is a
   * place that happens to be very bright.
   *
   * ANISOTROPY is what finished the job. A circularly symmetric bright blob low on the
   * horizon reads as exactly one thing, and v2's thesis is REAL LIGHT, UNREAL GARDEN.
   * Stretching the glow vertically turns the same maths into a luminous COLUMN standing at
   * the end of the world: ref 02's doorway and ref 05's golden pole are both vertical, and
   * neither is a sun.
   *
   * `scale` is the timeline's `poleScale` — the poles' gain over the long dusk.
   */
  /** A small sky stain around the existing source. This never enters material light,
   * haze or bloom; temperature, bearing and presence still belong to the tended pole. */
  skyWash(dir: TSL, scale: TSL): TSL {
    const f = dir.dot(this.dir)
    const angle = clamp(f, -1, 1).acos()
    const radius = angle.div(this.haloAngle.mul(1.1))
    const falloff = exp(radius.mul(radius).mul(-2)).mul(smoothstep(0, 0.18, f))
    return (color(this.kHalo) as TSL).add(this.dHalo).mul(falloff).mul(0.0384).mul(scale).mul(this.gain)
  }

  glow(dir: TSL, scale: TSL): TSL {
    const s = this.spec
    const h = dir.dot(this.right)
    const v = dir.dot(this.up)
    const f = dir.dot(this.dir)
    // The antipodal gate. An offset-based measure is symmetric about the axis, so without
    // this every pole would have a perfect twin directly behind the witness.
    const ahead = smoothstep(0.0, 0.18, f)

    const eh = h.div(this.coreAngle)
    const ev = v.div(this.coreAngle.mul(s.vertStretch))
    const core = exp(eh.mul(eh).add(ev.mul(ev)).mul(-1.15)).mul(ahead)

    const hh = h.div(this.haloAngle)
    const hv = v.div(this.haloAngle.mul(s.haloStretch))
    const halo = exp(hh.mul(hh).add(hv.mul(hv)).sqrt().negate()).mul(ahead)

    // The wash stays isotropic and acos-based: it is this pole's light on the whole sky
    // that faces it, which has no shape of its own.
    const ang = clamp(f, -1.0, 1.0).acos()
    const wash = exp(ang.div(this.haloAngle.mul(s.washScale)).negate())

    // The colours are UNIFORMS rather than literals, because a temperature revision changes
    // them and a light changing colour is a light changing colour — the one pole revision
    // that is genuinely continuous.
    // THE AUTHORED COLOUR, PLUS WHAT A REVISION HAS MOVED — the same shape, and the same
    // reason, as the haze (`Timeline.hazeDelta`). A constant is a literal in the shader
    // source and a uniform is an upload; they differ in the last bits, and the poles are in
    // every hazed fragment in the world. The delta is exactly 0 when nothing is being
    // tended, and `x + 0 === x`.
    const coreC: TSL = (color(this.kCore) as TSL).add(this.dCore as TSL)
    const haloC: TSL = (color(this.kHalo) as TSL).add(this.dHalo as TSL)
    if (DRAWN_GARDEN) {
      // A cut paper shape, not a smooth oval or a shaded sphere. Texture lives in
      // the pole's own coordinates so it stays attached while the witness walks.
      const radius: TSL = eh.mul(eh).add(ev.mul(ev)).sqrt()
      const rim: TSL = eh.mul(13).add(ev.mul(3)).sin().mul(0.015)
        .add(ev.mul(19).sub(eh.mul(4)).sin().mul(0.010)).add(0.55)
      const printed: TSL = float(1).sub(smoothstep(rim, rim.add(fwidth(radius)), radius)).mul(ahead)
      const tooth: TSL = eh.mul(163).sin().mul(ev.mul(147).sin())
        .greaterThan(0.73).select(float(0.78), float(1))
      return haloC.mul(1.12).add(coreC.mul(0.055)).mul(tooth).mul(printed).mul(scale).mul(this.gain)
    }
    return coreC
      .mul(core.mul(s.coreGain))
      .add(haloC.mul(halo.mul(s.haloGain)))
      .add(haloC.mul(wash.mul(s.washGain)))
      .mul(scale)
      .mul(this.gain)
  }

  /** What this rank's colour has moved BY. Exactly zero unless a revision is in flight. */
  readonly dCore = uniform(new Color(0, 0, 0))
  readonly dHalo = uniform(new Color(0, 0, 0))

}

/** How many ranks the graph is built with, always. `garden.ts`'s `RANKS` is the authority
 *  on what each one is; this is the authority on how many terms the sky has. */
const RANK_SLOTS = 3

export class Poles {
  /**
   * ALWAYS THREE, and a rank prose did not ask for carries a gain of zero.
   *
   * A one-pole garden therefore evaluates three Gaussians per fragment instead of one, and
   * that is not a regression against anything measured: every performance number this
   * project has published is the three-pole authored world, which is the ceiling and is
   * unchanged. What it buys is a garden that can go from one light to three without
   * recompiling a shader in front of someone.
   */
  readonly poles: Pole[] = Array.from({ length: RANK_SLOTS }, (_, i) => {
    const spec = world().poles[i]
    return new Pole(spec ?? DARK_RANKS[i], spec !== undefined)
  })
  /** The destination, for the HUD and the debug API. */
  get primary(): Pole {
    return this.poles[0]
  }

  /** PHASE 4 · a revision landed. Every rank learns its other end; `tendTo` runs the
   *  schedule from `t`. */
  retune(): void {
    const from = fromWorld().poles
    const to = world().poles
    for (let i = 0; i < RANK_SLOTS; i++) this.poles[i].retune(from[i] ?? null, to[i] ?? null)
  }

  update(camera: PerspectiveCamera): void {
    const g = tendGlobal()
    for (const p of this.poles) {
      p.tendTo(g)
      p.update(camera.position)
    }
  }

  /** The sum of every pole's contribution along `dir`. */
  skyWash(dir: TSL, scale: TSL): TSL {
    let acc: TSL = this.poles[0].skyWash(dir, scale)
    for (let i = 1; i < this.poles.length; i++) acc = acc.add(this.poles[i].skyWash(dir, scale))
    return acc
  }

  glow(dir: TSL, scale: TSL): TSL {
    let acc: TSL = this.poles[0].glow(dir, scale)
    for (let i = 1; i < this.poles.length; i++) acc = acc.add(this.poles[i].glow(dir, scale))
    return acc
  }

  distances(): Record<string, number> {
    const out: Record<string, number> = {}
    for (const p of this.poles) out[p.spec.name] = p.distance
    return out
  }
}

/**
 * The lights the poles cast. Two directionals, because one is flat: a single raking key
 * models slopes beautifully and leaves every mark facing away from it a silhouette. The
 * secondary comes from a DIFFERENT bearing and a different colour temperature, so a mark
 * caught between them has a warm side and a cool side — which is most of what makes a
 * clump of icosahedra read as foliage rather than as gravel.
 *
 * PHASE 3A: with two or three poles the cross-light IS the second pole, exactly as before.
 * With ONE it still exists — 90° off the destination, in the engine's own cool temperature
 * — and it puts nothing in the sky. That is the engine owning a consequence: a description
 * asked for one luminous destination, not for flat marks. See `garden.ts` `crossLight`.
 *
 * Intensities are driven by the timeline: all three sources fall through the long dusk,
 * and they fall FASTER than the poles' own glow rises. That gap is the night.
 */
export class PoleLights {
  readonly group = new Object3D()
  readonly key: DirectionalLight
  readonly secondary: DirectionalLight
  readonly fill: HemisphereLight

  private keyFrom: Vector3
  private secondaryFrom: Vector3
  /** PHASE 4 · where the two keys come from in the world being tended to. */
  private readonly keyTo = new Vector3()
  /** Where the key's pole actually stands — the lerped world position. Held separately from
   *  `key.position`, which from the shadow work is a PROXY a fixed distance up-light (see
   *  `update`), because `retune` starts its next crossfade from wherever the last one got to
   *  and would otherwise capture the proxy as though it were a pole. */
  private readonly keyWorld = new Vector3()
  private readonly secondaryTo = new Vector3()
  private readonly secondaryFromColor: Color
  private readonly secondaryToColor: Color
  private readonly scratch = new Color()

  constructor() {
    this.group.name = 'pole-lights'
    const w = world()
    this.keyFrom = new Vector3(...w.poles[0].position)
    this.secondaryFrom = new Vector3(...w.crossLight.position)

    this.key = new DirectionalLight(colorOf(PALETTE.keyLight), 1)
    this.key.position.copy(this.keyFrom)
    /**
     * ── FORM II ADDENDUM · THE ONE LIGHT THAT CASTS ──────────────────────────
     *
     * The primary pole, and only it. See the SHADOWS block in `config.ts` for why one, and
     * why this one. Every number below is named there rather than typed here, because the one
     * thing this project has already been bitten by in shadow code is a setting that nobody
     * chose (v1 shipped `PCFSoft` because a library default put it there).
     *
     * `shadow.camera` is an orthographic box that TRAVELS WITH THE WITNESS — see `update`. It
     * is a pure function of (eye, pole bearing), so it has no more history than the camera it
     * follows, and a pinned pose pins the shadow map with everything else (LAWS §2).
     */
    this.key.castShadow = LOOKDEV.shadows
    this.key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE)
    this.key.shadow.bias = SHADOW_BIAS
    this.key.shadow.normalBias = SHADOW_NORMAL_BIAS
    // EVERY LAYER. The crown proxies live on `SHADOW_LAYER`, which the witness's camera never
    // enables — so they are invisible to the picture and visible to this. A camera that
    // defaulted to layer 0 here would silently drop every crown shadow in the world and leave
    // the trunks casting alone, which looks like a tuning problem and is a visibility one.
    this.key.shadow.camera.layers.enableAll()
    {
      const c = this.key.shadow.camera
      c.left = -SHADOW_EXTENT
      c.right = SHADOW_EXTENT
      c.top = SHADOW_EXTENT
      c.bottom = -SHADOW_EXTENT
      c.near = SHADOW_NEAR
      c.far = SHADOW_FAR
      c.updateProjectionMatrix()
    }
    this.group.add(this.key, this.key.target)

    this.keyWorld.copy(this.keyFrom)
    this.keyTo.copy(this.keyFrom)
    this.secondaryTo.copy(this.secondaryFrom)
    this.secondaryFromColor = colorOf(w.crossLight.hex)
    this.secondaryToColor = colorOf(w.crossLight.hex)

    this.secondary = new DirectionalLight(colorOf(w.crossLight.hex), 1)
    this.secondary.position.copy(this.secondaryFrom)
    this.secondary.castShadow = false
    this.group.add(this.secondary, this.secondary.target)

    // The whole dome as a soft source. This is what keeps the shadow side OFF the floor
    // of the histogram — LOOK.md §6's "placed, not crushed" is a lighting decision before
    // it is a grade decision.
    this.fill = new HemisphereLight(colorOf(PALETTE.fillSky), colorOf(PALETTE.fillGround), 1)
    this.group.add(this.fill)
  }

  /**
   * The keys are directional, so only their DIRECTION matters — but the direction has to
   * be measured from wherever the witness is, or a pole 1000u away lights the world from
   * a fixed compass bearing and never reorients as you cross the valley toward it.
   */
  /**
   * PHASE 4 · a revision landed.
   *
   * THE KEYS ARE TREATED DIFFERENTLY FROM THE POLES THEY COME FROM, and that is the
   * decision rather than an inconsistency. A pole in the sky is an OBJECT: a light that
   * slid across the horizon would be a light travelling, so it goes out and another kindles
   * (`Pole.tendTo`). A directional key is not an object, it is the direction shading comes
   * from — so it swings, and what the eye reads is the world TURNING.
   *
   * If both did the same thing the transition would be a blackout, and a blackout is not a
   * garden answering.
   */
  retune(): void {
    const w = world()
    const from = fromWorld()
    this.keyFrom.set(...from.poles[0].position)
    this.secondaryFrom.set(...from.crossLight.position)
    this.keyTo.set(...w.poles[0].position)
    this.secondaryTo.set(...w.crossLight.position)
    this.secondaryFromColor.copy(colorOf(from.crossLight.hex))
    this.secondaryToColor.copy(colorOf(w.crossLight.hex))
  }

  update(eye: Vector3, timeline: Timeline, camQuat: Quaternion): void {
    const g = tendGlobal()
    this.keyWorld.copy(this.keyFrom).lerp(this.keyTo, g)
    /**
     * THE LIGHT STANDS NEAR AND POINTS FROM FAR.
     *
     * A directional light contributes only its DIRECTION to shading, so moving it along its own
     * ray changes nothing about the picture — `normalize(eye − p)` is identical for every `p`
     * on that ray. What it does change is its SHADOW camera, which sits at the light and needs
     * a depth range that reaches whatever it must see. At the pole's real distance (up to a
     * kilometre) a 76 m box would occupy a thousandth of the depth buffer.
     *
     * So the light stands `SHADOW_DIST` up-light of the witness and the direction is preserved
     * exactly. `keyWorld` remains the pole.
     */
    _to.copy(this.keyWorld).sub(eye)
    const d = _to.length()
    if (d > 1e-6) _to.multiplyScalar(1 / d)
    else _to.set(0, 1, 0)
    // THE BOX IS CENTRED AHEAD OF THE WITNESS, not on them — see `SHADOW_AHEAD`. `_fwd` is the
    // view bearing flattened to the ground, so the box does not tip when the witness looks up.
    _fwd.set(0, 0, -1).applyQuaternion(camQuat).setY(0)
    if (_fwd.lengthSq() < 1e-9) _fwd.set(0, 0, -1)
    _fwd.normalize()
    _focus.copy(eye).addScaledVector(_fwd, SHADOW_AHEAD)
    this.key.position.copy(_focus).addScaledVector(_to, SHADOW_DIST)
    this.key.target.position.copy(_focus)
    this.key.target.updateMatrixWorld()
    /**
     * BOTH ENDS OF THE LIGHT'S TRANSFORM, BY HAND — and a ruled-out suspect, written down
     * because ruling one out is worth as much to the next session as finding one.
     *
     * `DirectionalLightShadow.updateMatrices` builds the shadow camera from the LIGHT'S
     * `matrixWorld` and the TARGET'S. The target has been updated here from the beginning and
     * the light never was, which made it the obvious candidate for the shadow-pass determinism
     * failure this lane is leaving open (BASELINE-V2 §7). **It is not the cause**: adding this
     * line changed `dense-wooded` by exactly zero pixels, 170,084 before and after.
     *
     * It stays because updating one end of a transform by hand and leaving the other to a sweep
     * that runs later is not a thing to rely on, whether or not it is today's bug.
     */
    this.key.updateMatrixWorld()
    this.key.intensity = timeline.keyIntensity
    // THE ARC (SHADOW_INTENSITY / SHADOW_RADIUS). Two plain numbers off the timeline's own `p`,
    // so a pinned `t` pins the shadow exactly as it pins everything else.
    this.key.shadow.intensity =
      LOOKDEV.shadowIntensity === null ? timeline.shadowIntensity : LOOKDEV.shadowIntensity
    this.key.shadow.radius = LOOKDEV.shadowRadius === null ? timeline.shadowRadius : LOOKDEV.shadowRadius

    this.secondary.position.copy(this.secondaryFrom).lerp(this.secondaryTo, g)
    this.secondary.color.copy(this.secondaryFromColor).lerp(this.scratch.copy(this.secondaryToColor), g)
    this.secondary.target.position.copy(eye)
    this.secondary.target.updateMatrixWorld()
    this.secondary.intensity = timeline.secondaryIntensity

    this.fill.intensity = timeline.fillIntensity
  }
}
