/**
 * THE LONG DUSK — time as a pure function.
 *
 * Every time-varying value in this world is `f(t)` where `t` is virtual elapsed seconds.
 * Not `f(path)`, not `f(frames rendered)`, not an accumulator that drifts. Set `t` to
 * 400 and the world is *exactly* what it would have been had you stood here for 400
 * seconds — reached by arriving, by scrubbing, or by a harness pinning it.
 *
 * That is what keeps LAWS §2's path independence true now that the world moves. A
 * conventional day/night cycle integrates state per frame and is therefore a history;
 * this one has no state to integrate. `Timeline` holds a scalar and derives everything.
 *
 * ── The shape of the drift ───────────────────────────────────────────────────
 * Entry is ALWAYS t = 0: dusk, the Phase 1 world. Over T_SETTLE the world drifts
 * MONOTONICALLY to deep night — sky drains and cools, stars gain population and
 * brightness, haze deepens, and the poles intensify as their surround darkens. It never
 * brightens. Reload is dusk again; the drift is something you spend presence on, not a
 * loop you can wait out.
 *
 * ── The easing, and what the walk found wrong with it ────────────────────────
 * Phase 2 eased with a bare `smoothstep` over the whole thirteen minutes, on the argument
 * that the drift should be imperceptible per minute and unmistakable over ten. It
 * succeeded at the front and failed at it: `smoothstep` has ZERO derivative at 0, so the
 * first minute moved the phase 1.8% and the first four minutes moved it 20%. The walk
 * reported 0–40% as a near-dead zone and 40–100% as right, which is exactly the shape of
 * `3x²−2x³` seen from inside.
 *
 * Phase 2.5 does TWO things, and the A/B is which of them was needed.
 *
 *   1. RE-ANCHOR ENTRY. `t = 0` maps to the state the old curve reached at about 27%, and
 *      the remaining 73% is spent over the same thirteen minutes. Nothing about the
 *      endpoints changes — entry is still a graded dusk and `t = T_SETTLE` is still the
 *      same deep night — but every minute of the arc now moves.
 *   2. RE-PACE IT. Equal steps of `phase` do NOT produce equal steps of measured change:
 *      the sky drains toward black, so 0.05 of phase moves the histogram further at the
 *      dark end than at the bright one. The shipped curve integrates a MEASURED
 *      sensitivity model so that the per-minute change, not the per-minute phase, is flat.
 *
 * `tools/easing.mjs` captures a pose at every simulated minute and reports what actually
 * moved. Legacy spread 6.0× between its quietest and loudest minute; re-anchoring alone
 * brought that to 4.0× by moving the dead zone from the front to the back; re-pacing
 * brought it to 1.4×. DECISIONS Phase 2.5 §4 has the tables.
 */

import { Color } from 'three/webgpu'
import { uniform } from 'three/tsl'
import { NIGHT, colorOf } from './palette'
import { fromWorld, world } from './garden'
import { tendGlobal } from './tend'
import {
  DUSK_ENTRY_PHASE,
  DUSK_SENSITIVITY_A,
  DUSK_SENSITIVITY_B,
  MOTE_GAIN_NIGHT,
  SHADOW_INTENSITY,
  SHADOW_RADIUS,
  MOTE_REVEAL_DUSK,
  MOTE_REVEAL_NIGHT,
  T_SETTLE,
} from './config'
import { LOOKDEV } from '../lookdev'

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)

/** Monotone ease, C1 at both ends: 3x² − 2x³. Phase 2's whole curve. */
function smootherIn(x: number): number {
  const c = clamp01(x)
  return c * c * (3 - 2 * c)
}

/** The `u` at which `smootherIn` reaches `DUSK_ENTRY_PHASE` — i.e. where entry now sits
 *  on the old curve. Solved once by bisection rather than typed as a magic number, so
 *  moving the entry phase moves the anchor with it. */
const ENTRY_U = (() => {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (smootherIn(mid) < DUSK_ENTRY_PHASE) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
})()

/**
 * THE PERCEPTUALLY-EVEN CURVE, in closed form.
 *
 * Let `S(p) = A + B·p` be how much of the frame changes per unit of phase at phase `p`
 * (fitted from a measured sweep — see `DUSK_SENSITIVITY_A/B`). A curve whose per-minute
 * CHANGE is constant is one whose phase rate is inversely proportional to `S`:
 *
 *     dp/du ∝ 1/S(p)   ⟹   ∫ S(p) dp = C·u   ⟹   A·p + ½B·p² = A·p₀ + ½B·p₀² + C·u
 *
 * which is a quadratic in `p` with exactly one root in [p₀, 1]. `C` is fixed by requiring
 * `p(1) = 1`, so the curve still spans the authored dusk and the authored night and only
 * the pacing between them changes. Monotone by construction, since `S > 0` throughout.
 */
function perceptual(u: number): number {
  const a = DUSK_SENSITIVITY_A
  const b = DUSK_SENSITIVITY_B
  // Spans the WHOLE authored range, p₀ = 0. It does not also re-anchor, and that is the
  // result of the A/B rather than an oversight: re-anchoring buys movement in the first
  // minutes by SKIPPING the first quarter of the drift, and the entry state it skips to
  // is 6–10 points of mid-tone mass below the graded dusk. Re-pacing buys the same
  // movement by spending the whole range evenly, and costs nothing at either endpoint.
  const c = a + 0.5 * b
  return (-a + Math.sqrt(a * a + 2 * b * c * clamp01(u))) / b
}

/**
 * THE THREE CURVES. `u` is normalised elapsed time, 0 at entry and 1 at `T_SETTLE`; the
 * result is `phase`, 0 = the authored dusk palette and 1 = the authored night one. All
 * three end at exactly 1 and none of them ever decreases — the drift is monotone whichever
 * one is running, and reload is still dusk.
 *
 * · `legacy`     — Phase 2's. Kept so the A/B can be re-run, and so DECISIONS' claim about
 *                  the dead zone stays checkable rather than remembered.
 * · `reanchored` — the same shape, entered at `DUSK_ENTRY_PHASE`.
 * · `perceptual` — re-anchored AND paced by the measured sensitivity above, so the
 *                  per-MINUTE change is flat rather than the per-minute PHASE. SHIPPED;
 *                  DECISIONS Phase 2.5 §4 has the numbers that chose it.
 */
function ease(u: number): number {
  const c = clamp01(u)
  switch (LOOKDEV.ease) {
    case 'legacy':
      return smootherIn(c)
    case 'reanchored':
      return smootherIn(ENTRY_U + (1 - ENTRY_U) * c)
    default:
      return perceptual(c)
  }
}

/**
 * One authored dusk→night pair, resolved to linear `Color`s once at construction — and,
 * from Phase 4, TWO of them: the sky register the world is being tended from and the one it
 * is being tended to.
 *
 * The two lerps compose in the order they mean. First WHERE IN THE DUSK you are, which is
 * LAWS §8's arc and is not prose-addressable; then WHICH SKY, which is. A revision that
 * changes the register mid-dusk therefore keeps its place on the arc while the hue moves
 * under it, rather than jumping to the new register's dusk and starting again.
 *
 * Both lerps happen in LINEAR (LAWS §5) because `colorOf` did the one sRGB transfer at
 * authoring, and `mix = 0` is `x + (y − x)·0 === x` exactly — so a world that is not being
 * tended drifts through precisely the colours it drifted through before this lane.
 */
class Drift {
  private readonly a: Color
  private readonly b: Color
  private fa: Color
  private fb: Color
  readonly value = new Color()
  private readonly scratch = new Color()
  constructor(duskHex: string, nightHex: string) {
    this.a = colorOf(duskHex)
    this.b = colorOf(nightHex)
    this.fa = this.a
    this.fb = this.b
    this.value.copy(this.a)
  }
  /** Install the register being tended FROM. Called when a revision lands. */
  setFrom(duskHex: string, nightHex: string): void {
    this.fa = colorOf(duskHex)
    this.fb = colorOf(nightHex)
  }
  at(phase: number, mix: number): Color {
    this.value.copy(this.fa).lerp(this.fb, phase)
    if (mix <= 0) return this.value
    this.scratch.copy(this.a).lerp(this.b, phase)
    return this.value.lerp(this.scratch, mix)
  }
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

export class Timeline {
  /** Virtual elapsed seconds since entry. Never negative, never rewound by `advance`. */
  t = 0
  /** The eased drift, 0 (dusk) → 1 (deep night). THE single scalar everything reads. */
  phase = 0
  /**
   * When true, `advance` is a no-op: t is PINNED.
   *
   * The harness needs this and the reason is subtle. `step(n)` advances the clock by
   * exactly n/60 s, so "pin t = 0 then render 12 frames" would in fact render at
   * t = 0.2 — deterministic, but a lie about what the shot is. Freezing makes a pinned t
   * mean what it says, and it is what lets `verify.mjs` assert that the SAME shot at the
   * SAME t is bit-identical while a DIFFERENT t differs.
   */
  frozen = false

  // ── uniforms the shaders read ──
  readonly skyZenith = uniform(new Color())
  readonly skyUpper = uniform(new Color())
  readonly skyHorizon = uniform(new Color())
  readonly skyNadir = uniform(new Color())
  /** Multiplier on haze extinction: the air thickens as the light goes. */
  readonly hazeScale = uniform(1)
  /** Multiplier on every pole's gain: the poles do not brighten so much as SURVIVE. */
  readonly poleScale = uniform(1)
  /** Multiplier on the sky substance's gain. */
  readonly starGain = uniform(1)
  /** Reveal threshold for the sky substance: stars whose seeded reveal value is under
   *  this are visible. Population, not just brightness — the field GROWS. */
  readonly starReveal = uniform(0)
  /** Multiplier on the ground substance's gain (dust dims into the dark with everything
   *  else; the sky is what gains). */
  readonly dustGain = uniform(1)
  /** The motes' gain and population (Phase 2.5). Both rise: a mote is its own light, so
   *  it behaves like a star rather than like dust lit from outside. */
  readonly moteGain = uniform(1)
  readonly moteReveal = uniform(0)
  /**
   * The RAW virtual clock, as a uniform — the one place `t` itself crosses into a shader
   * rather than something derived from it. The motes' drift needs the argument of a sine,
   * not a 0→1 phase, because a phase that eases would make them speed up and slow down
   * with the dusk. This is still `f(t)` and nothing else; it is not a frame counter and
   * it is not a wall clock.
   */
  readonly tNode = uniform(0)

  /**
   * THE TWO ENDPOINTS, from the schema's `mood.sky` register (Phase 3A).
   *
   * What the schema selects is a PAIR — four dusk hues and four night hues, authored
   * together at matched luma. What it cannot select is a point on the arc between them:
   * `T_SETTLE`, the monotone drift, "entry is always t = 0" and the measured perceptual
   * pacing above are LAWS §8, and §8's pacing was chosen by `tools/easing.mjs` against a
   * fitted sensitivity model rather than by taste. A register is a change of hue; the arc
   * is the engine's.
   */
  private readonly dZenith: Drift
  private readonly dUpper: Drift
  private readonly dHorizon: Drift
  private readonly dNadir: Drift

  /**
   * PHASE 4 · THE HAZE, AS A DELTA — and this shape is a byte-identity finding, not a
   * preference.
   *
   * `atmosphere.ts` read `world().air.hazeDensity` at graph-build time and folded it into
   * the node graph as a CONSTANT, which was right when there was one world and is a stale
   * number the moment there are two. The obvious fix is to make it a uniform.
   *
   * It broke the authored world. The identity gate reported STRUCTURAL diffs on exactly the
   * poses that are mostly air — the horizon frames, the far-out frames, the deepest bowl —
   * because a TSL constant is emitted into the shader source as a literal and a uniform
   * arrives as a float32 upload, and the two are not the same number in the last bits. A
   * long haze integral multiplies that difference by hundreds of metres.
   *
   * So the constant STAYS a constant and the uniform carries only what has changed:
   *
   *     extinction = <the literal it always was> + delta,   delta = 0 when nothing is tended
   *
   * `x + 0 === x` exactly, so the shipped world's air is the air it has always been, to the
   * bit — and a revision still moves it.
   */
  readonly hazeDelta = uniform(0)
  private hazeConst = 1
  private hazeFrom = 1
  private hazeTo = 1

  /** Scalars sampled by the CPU side (lights, which are not shader uniforms). */
  keyIntensity = 0
  secondaryIntensity = 0
  fillIntensity = 0
  /** FORM II ADDENDUM · how much light the primary pole's shadow removes, and how wide the
   *  filter's kernel is. Plain numbers, read by `PoleLights.update`, derived from the same `p`
   *  everything else here is — see `SHADOW_INTENSITY` for the curve and the argument. */
  shadowIntensity = 0
  shadowRadius = 0

  constructor() {
    const sky = world().sky
    this.dZenith = new Drift(sky.dusk.zenith, sky.night.zenith)
    this.dUpper = new Drift(sky.dusk.upper, sky.night.upper)
    this.dHorizon = new Drift(sky.dusk.horizon, sky.night.horizon)
    this.dNadir = new Drift(sky.dusk.nadir, sky.night.nadir)
    this.hazeConst = this.hazeFrom = this.hazeTo = world().air.hazeDensity
    this.recompute()
  }

  /**
   * PHASE 4 · a revision landed. Re-read both halves of every pair.
   *
   * Called by `tend.ts` and nowhere else, and it changes no state that `t` does not already
   * govern: what it installs are the ENDPOINTS of a lerp whose parameter is a pure function
   * of `t`. The timeline still has exactly one piece of state and it is still `t`.
   */
  retune(): void {
    const from = fromWorld()
    const to = world()
    this.dZenith.setFrom(from.sky.dusk.zenith, from.sky.night.zenith)
    this.dUpper.setFrom(from.sky.dusk.upper, from.sky.night.upper)
    this.dHorizon.setFrom(from.sky.dusk.horizon, from.sky.night.horizon)
    this.dNadir.setFrom(from.sky.dusk.nadir, from.sky.night.nadir)
    this.hazeFrom = from.air.hazeDensity
    this.hazeTo = to.air.hazeDensity
    this.recompute()
  }

  /** Advance by dt seconds. The rAF driver and `step(n)` both come through here. */
  advance(dt: number): void {
    if (this.frozen) return
    this.t = Math.max(0, this.t + dt)
    this.recompute()
  }

  /** Jump to an absolute t and PIN it there. The harness pins time with this; so does a
   *  debug scrub. Call `thaw()` to hand time back to the driver. */
  setTime(t: number): void {
    this.t = Math.max(0, t)
    this.frozen = true
    this.recompute()
  }

  /** Hand time back to the driver, continuing from wherever it was pinned. */
  thaw(): void {
    this.frozen = false
  }

  private recompute(): void {
    const p = ease(this.t / T_SETTLE)
    this.phase = p
    this.tNode.value = this.t

    // WHICH SKY, on the global ramp. Zero unless a revision is in flight, and exactly zero
    // — so every sky this world has ever drifted through is the sky it drifts through now.
    const g = tendGlobal()
    this.skyZenith.value.copy(this.dZenith.at(p, g))
    this.skyUpper.value.copy(this.dUpper.at(p, g))
    this.skyHorizon.value.copy(this.dHorizon.at(p, g))
    this.skyNadir.value.copy(this.dNadir.at(p, g))
    this.hazeDelta.value = lerp(this.hazeFrom, this.hazeTo, g) - this.hazeConst

    this.hazeScale.value = lerp(1, NIGHT.hazeScale, p)
    // The poles gain a little in absolute terms and a great deal in relative terms,
    // because everything around them is draining. That relative gain is what LOOK.md §6
    // means by darkness that BUYS a pole.
    this.poleScale.value = lerp(1, NIGHT.poleScale, p)
    this.starGain.value = lerp(1, NIGHT.starGain, p)
    this.starReveal.value = lerp(NIGHT.starRevealDusk, 1, p)
    this.dustGain.value = lerp(1, NIGHT.dustGain, p)
    this.moteGain.value = lerp(1, MOTE_GAIN_NIGHT, p)
    this.moteReveal.value = lerp(MOTE_REVEAL_DUSK, MOTE_REVEAL_NIGHT, p)

    this.keyIntensity = lerp(NIGHT.keyDusk, NIGHT.keyNight, p)
    this.secondaryIntensity = lerp(NIGHT.secondaryDusk, NIGHT.secondaryNight, p)
    this.fillIntensity = lerp(NIGHT.fillDusk, NIGHT.fillNight, p)
    // The shadow DEEPENS and SHARPENS together, because the sky — the large soft source that
    // was filling the shadows in and blurring their edges — is what the long dusk takes away.
    this.shadowIntensity = lerp(SHADOW_INTENSITY[0], SHADOW_INTENSITY[1], p)
    this.shadowRadius = lerp(SHADOW_RADIUS[0], SHADOW_RADIUS[1], p)
  }
}
