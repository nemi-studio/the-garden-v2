/**
 * THE ATMOSPHERE — sky and haze are one function.
 *
 * This file is the charter's NO RIM clause (LOOK.md §4) expressed as code. The colour
 * that the distance dissolves INTO is not a fog colour chosen to sit "close enough" to
 * the sky: `hazeColor(p)` is literally `skyColor(dir)` evaluated along the ray to the
 * fragment. Both sides of the horizon are therefore the same continuous function of
 * direction, so the horizon can only ever be a GRADIENT BAND — there is no expression
 * anywhere in the pipeline capable of drawing a line there.
 *
 * The poles participate in the same function, which is why they light the haze in front
 * of them for free: adding a glow term to `skyColor` adds it to the fog target too.
 *
 * Dissolution is HEIGHT-AWARE: extinction falls off exponentially with altitude, so a
 * crest sees further than a valley floor and the orbit camera sees further than both.
 */

import { type PerspectiveCamera } from 'three/webgpu'
import { cameraPosition, color, exp, float, luminance, mix, oneMinus, smoothstep, vec3 } from 'three/tsl'
import { DRAWN_GARDEN, DRAWN_PAPER } from '../render/drawnGarden'
import { DRAWN_AIR_COVERAGE } from '../render/drawnMood'
import { SKY_TREE_STUDY } from '../render/skyTreeStudy'
import { HAZE_SCALE_HEIGHT } from './config'
import { PAINT, vnoise } from '../paint'
import { world } from './garden'
import type { Poles } from './poles'
import type { Timeline } from './time'

/** A TSL node. `@types/three`'s TSL surface is deliberately loose; the looseness is
 *  aliased here so it is visible and contained rather than sprinkled through the file. */
type TSL = any

export class Atmosphere {
  constructor(
    readonly poles: Poles,
    readonly timeline: Timeline,
  ) {}

  update(camera: PerspectiveCamera): void {
    this.poles.update(camera)
  }

  /**
   * THE sky function. `dir` must be a normalised world-space direction.
   * Continuous through y = 0 by construction: the band below the horizon is a further
   * mix of the SAME gradient, not a separate "ground colour".
   *
   * TIME (Phase 2): every colour below is a UNIFORM driven by `Timeline`, not a constant.
   * The sky drains from dusk to deep night as a pure function of t (world/time.ts). The
   * expression never changed; only what feeds it.
   */
  skyColor(dir: TSL, includePole = true): TSL {
    const t = this.timeline
    if (DRAWN_GARDEN) {
      const substrate: TSL = luminance(t.skyHorizon).mul(10).clamp(0.22, 1)
      const wash: TSL = mix(t.skyUpper, t.skyHorizon, 0.20).mul(1.7).add(color(DRAWN_PAPER).mul(0.18).mul(substrate)).add(t.skyWashDelta)
      // Drawn haze calls with includePole=false: the proposed sky wash cannot relight
      // the paper ground or foliage, even where those materials dissolve at distance.
      if (!includePole) return wash
      const sky: TSL = wash.add(this.poles.glow(dir, t.poleScale))
      return SKY_TREE_STUDY.sky ? sky.add(this.poles.skyWash(dir, t.poleScale)) : sky
    }
    const y = dir.y
    const toUpper = smoothstep(0.0, 0.34, y)
    const toZenith = smoothstep(0.26, 0.92, y)
    const toNadir = oneMinus(smoothstep(-0.3, 0.0, y))

    let base = mix(t.skyHorizon, t.skyUpper, toUpper)
    base = mix(base, t.skyZenith, toZenith)
    base = mix(base, t.skyNadir, toNadir)

    /**
     * ── PAINT PROOFING · lever (e) `air`, first half — THE PAINTED SKY ───────
     *
     * A low-frequency value variance authored INTO the sky function, upstream of the poles.
     *
     * Upstream is the whole design. `skyColor` is also `hazeColor` (this file's opening
     * paragraph), so a variance added here lands in the sky AND in the haze that every
     * distant fragment dissolves into — by the same expression, along the same ray. There is
     * still no expression in this pipeline capable of drawing a line at the horizon, which is
     * the charter's §4, and a painted ground that stopped at the skyline would have put one
     * there in the one lane that was only supposed to be looking.
     *
     * The POLES are added AFTER it and are deliberately not modulated. A pole is a light, and
     * a light with a painterly mottle on it is a light with a fault in it.
     *
     * It is a function of DIRECTION only, so it rides the camera exactly as the sky shell
     * does and cannot swim as the witness walks. That is also why the frequency is low: at
     * `skyFreq` 3 the whole visible dome carries about three cycles, which is a hand-laid
     * ground rather than a cloud layer, and a cloud layer is not what this lever is auditioning.
     */
    let painted = base
    if (PAINT.air.on) {
      const p = PAINT.air.v
      const n: TSL = vnoise(dir.mul(p.skyFreq))
      painted = painted.mul(float(1.0).add(n.sub(0.5).mul(2 * p.skyAmp)))
    }

    // EVERY pole, summed. Phase 1 had one; the measurement said what that costs — four of
    // ten shots missed p50 >= 55 and all four were aimed away from it.
    return painted.add(this.poles.glow(dir, t.poleScale))
  }

  /**
   * Optical depth from the eye to a world position through an EXPONENTIAL atmosphere,
   * integrated exactly along the ray:
   *
   *     τ = D₀ · ∫₀ᵈ exp(−y(s)/H) ds ,  y linear from y₀ to y₁
   *       = D₀ · d · exp(−y₀/H) · (1 − e^(−a)) / a ,   a = (y₁ − y₀)/H
   *
   * The first version of this used the density at the ray's AVERAGE height, which is
   * fine for the near-horizontal rays that dominate a first-person frame and completely
   * wrong for anything steep. The rim sweep found it: looking straight down from 1200u,
   * the average height is 600u, exp(−600/H) is effectively zero, and the whole
   * atmosphere vanished — the ground went near-black with no air in front of it, even
   * though the ray in fact passes through every metre of the dense air near the ground
   * on its way there. The exact integral gives ~30% dissolution for that same ray.
   *
   * This is what the thesis means by REAL LIGHT: the behaviour is right because the
   * integral is right, not because a fudge factor was fitted to the shots that happened
   * to be in the shot list.
   *
   * `(1 − e^(−a))/a → 1` as a → 0, so a near-horizontal ray degrades gracefully to
   * `D₀ · d · exp(−y₀/H)`; the guard just keeps the division away from zero.
   */
  private opticalDepth(worldPos: TSL): TSL {
    const delta = worldPos.sub(cameraPosition)
    const d = delta.length()
    const H = float(HAZE_SCALE_HEIGHT)
    const a = worldPos.y.sub(cameraPosition.y).div(H)
    const aSafe = a.abs().lessThan(1e-4).select(float(1e-4), a)
    const shape = oneMinus(exp(aSafe.negate())).div(aSafe)
    // `hazeScale` thickens the air through the long dusk; the base extinction is the
    // schema's (`mood.air`, ×0.7 clear → ×1.9 misted). It is read from the resolved world
    // rather than from `config.ts` — which this file did NOT do when the schema first
    // landed, so `mood.air` resolved correctly, reported correctly, and reached nothing.
    // See DECISIONS Phase 3A and `tools/reach.mjs`, which exists because of it.
    // THE LITERAL, PLUS WHAT A REVISION HAS MOVED. `float(...)` emits a constant into the
    // shader source; a uniform arrives as an upload, and the two differ in the last bits —
    // which a haze integral over hundreds of metres turns into visible pixels. See
    // `Timeline.hazeDelta`: the constant stays, the delta is exactly 0 when nothing is being
    // tended, and `x + 0 === x`.
    return float(world().air.hazeDensity)
      .add(this.timeline.hazeDelta as TSL)
      .mul(this.timeline.hazeScale)
      .mul(d)
      .mul(exp(cameraPosition.y.div(H).negate()))
      .mul(shape)
  }

  /** 0 = untouched, 1 = fully dissolved. The fog mix factor. */
  hazeFactor(worldPos: TSL): TSL {
    const continuous: TSL = oneMinus(exp(this.opticalDepth(worldPos).negate()))
    if (DRAWN_GARDEN) return continuous.mul(
      float(DRAWN_AIR_COVERAGE[world().schema.mood.air]).add(this.timeline.drawnAirDelta),
    )
    if (!PAINT.air.on || PAINT.air.v.planes <= 0) return continuous

    /**
     * ── PAINT PROOFING · lever (e) `air`, second half — HAZE AS PLANES ──────
     *
     * The exact integral in `opticalDepth` stays exactly what it is. What is quantised is the
     * MIX it produces — how much of a fragment has been given to the air — so the depth
     * ordering, the height-awareness and the graceful degradation of the near-horizontal ray
     * are all untouched, and what changes is only how many distinct amounts of air the eye
     * is allowed to read. Scene painters have done this forever: three planes of distance,
     * not a continuum.
     *
     * `round` rather than `floor`, because round pins BOTH ends — a fragment at zero optical
     * depth gets exactly no air and one at full extinction gets exactly all of it. A floor
     * would have made the nearest plane a band of slightly-hazed foreground and the furthest
     * one unreachable, which is a lever that darkens the frame while claiming to quantise it.
     *
     * The dither is `vnoise` in WORLD space, not white noise and not a screen-space pattern.
     * White noise would have made the boundary fizz; a screen-space dither would have made
     * the planes swim as the witness walked, and paint is substance (`paint.ts`). At the
     * frequency below the boundary breaks up in ~3 m lobes, which is a torn edge between two
     * washes rather than a stipple.
     *
     * `transmittance` — the substance's attenuation — is deliberately NOT quantised. It is
     * ADDITIVE light surviving a trip through the air, and stepping it would band the stars
     * and the ground dust into rings while the ground behind them stayed smooth, which is not
     * a painted plane, it is two systems disagreeing about where the plane is.
     */
    const p = PAINT.air.v
    const d: TSL = vnoise(worldPos.mul(0.35)).sub(0.5).mul(p.planeDither)
    return continuous.mul(p.planes).add(d).add(0.5).floor().div(p.planes).clamp()
  }

  /** exp(−τ): how much of a mark's own light survives the trip. Used by the substance,
   *  which is ADDITIVE and so must be attenuated rather than mixed toward the haze —
   *  the haze it would mix toward is already in the pixel underneath it. */
  transmittance(worldPos: TSL): TSL {
    return exp(this.opticalDepth(worldPos).negate())
  }

  /** The haze colour at a world position: the sky, looked at along that very ray. */
  hazeColor(worldPos: TSL): TSL {
    // A printed light is occluded by the drawn ground. It must not be stamped a
    // second time onto foreground paper through the old luminous haze target.
    return this.skyColor(vec3(worldPos.sub(cameraPosition)).normalize(), !DRAWN_GARDEN)
  }
}
