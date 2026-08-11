/**
 * PAINT PROOFING — five painterly levers, auditioned, none of them shipped.
 *
 * This file is a LOOK-DEV SWITCHBOARD in the same class as `lookdev.ts`, and it obeys the
 * same law from the other end. `lookdev.ts` exists so that a decision ALREADY TAKEN stays
 * reproducible; this exists so that five decisions NOT YET TAKEN can be looked at before
 * one of them is. Every lever below therefore defaults to OFF, and OFF is not "a lever at
 * zero" — it is **no node emitted at all**.
 *
 * ── THE SAFETY CLAIM, AND WHY IT IS A CONSTRUCTION RATHER THAN A HOPE ────────
 *
 * LAWS §16 says identity is a property of the COMPILED SHADER rather than of the arithmetic
 * in it. A lever gated by a uniform multiplied by zero would still change the shader source,
 * and a changed shader is a changed picture — so this lane would owe an epoch for five
 * levers nobody has agreed to yet.
 *
 * So every consumer of this file gates in JAVASCRIPT, at graph-build time:
 *
 *     if (PAINT.pigment.on) material.colorNode = <the painted expression>
 *     else                  material.colorNode = albedo            // untouched, as before
 *
 * With no `?paint=` in the URL every branch is not taken, no node is constructed, and the
 * shader that compiles is character for character the shader that compiled before this file
 * existed. That is what `node tools/identity.mjs` is asserting, and it is the whole of this
 * lane's safety claim: **nothing ships, and the gates measure the same product they did.**
 *
 * ── PAINT IS SUBSTANCE, NEVER SCREEN-SPACE POST ──────────────────────────────
 *
 * Every lever here is MARK-LOCAL and SEEDED. Nothing reads a screen coordinate, a frame
 * counter, a clock or a random. The noise below is hashed from a mark's own world centre and
 * from positions in the mark's own frame, so a dab carries its pigment with it when the
 * camera moves — which is the difference between paint and a filter, and it is the reason
 * `verify.mjs` can still be run against a painted build and mean something.
 *
 * The one uniform in this file (`paintKeyDir`) is the direction of the key light, which is
 * a property of the world and already re-measured per tick by `PoleLights`. It is read only
 * by the `edges` lever and only when that lever is on.
 *
 * ── THE GRAMMAR ──────────────────────────────────────────────────────────────
 *
 *     ?paint=ramp:mid
 *     ?paint=ramp:mid,pigment:subtle
 *     ?paint=ramp,edges:strong             a bare lever name means `mid`
 *
 * Five levers, three stops each (`subtle` / `mid` / `strong`), plus the default `off`.
 * Anything unrecognised is OFF and says so in the console, because a flag string with a
 * typo in it that silently rendered the shipped look would be the same class of failure as
 * `profile.mjs` silently dropping `--look` for a whole phase (LAWS §11).
 */

import { uniform, vec3, float, mix, luminance } from 'three/tsl'
import { Vector3 } from 'three/webgpu'

// ── the switchboard ───────────────────────────────────────────────────────────

export type Stop = 'off' | 'subtle' | 'mid' | 'strong'
export const STOPS: readonly Stop[] = ['off', 'subtle', 'mid', 'strong']
/** The three stops a sheet has a column for. `off` is the reference column. */
export const LIVE_STOPS: readonly Stop[] = ['subtle', 'mid', 'strong']

export type Lever = 'ramp' | 'pigment' | 'edges' | 'stroke' | 'air' | 'bark'
/** Declaration order — also the order a canonical label lists them in. */
export const LEVERS: readonly Lever[] = ['ramp', 'pigment', 'edges', 'stroke', 'air', 'bark']

/** One lever's setting: which stop, and whether it is doing anything at all. */
export interface LeverState<T> {
  readonly stop: Stop
  readonly on: boolean
  /** The stop's authored numbers. Present (and meaningless) at `off` so consumers can read
   *  it without a null check inside a branch that has already tested `on`. */
  readonly v: T
}

const params: URLSearchParams =
  typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams()

function parsePaint(raw: string | null): Record<Lever, Stop> {
  const out: Record<Lever, Stop> = { ramp: 'off', pigment: 'off', edges: 'off', stroke: 'off', air: 'off', bark: 'off' }
  if (!raw) return out
  for (const token of raw.split(',')) {
    const t = token.trim()
    if (!t) continue
    const [nameRaw, stopRaw] = t.split(':')
    const name = nameRaw.trim() as Lever
    // A bare lever name is `mid` — the middle stop is the one a first look wants, and a
    // sheet cell is always labelled with its CANONICAL form, so the shorthand cannot leak
    // into a filename or into a claim.
    const stop = (stopRaw ?? 'mid').trim() as Stop
    if (!LEVERS.includes(name)) {
      warn(`unknown paint lever "${name}" — one of: ${LEVERS.join(', ')}`)
      continue
    }
    if (!STOPS.includes(stop)) {
      warn(`unknown stop "${stop}" for paint lever "${name}" — one of: ${STOPS.join(', ')}`)
      continue
    }
    out[name] = stop
  }
  return out
}

function warn(msg: string): void {
  if (typeof console !== 'undefined') console.warn(`[paint] ${msg}. That lever is OFF.`)
}

const chosen = parsePaint(params.get('paint'))

// ── the authored stop tables ──────────────────────────────────────────────────
//
// Three stops per lever, and the shape of the triple is deliberate: `subtle` should be
// arguable at 1:1 and invisible in a thumbnail, `mid` should be legible in a thumbnail, and
// `strong` should be past what anyone would ship. A lever whose `strong` is still tasteful
// has not been auditioned — the sheet has to show where the idea BREAKS or the judgement is
// being made inside a range somebody already pre-approved.

/** (a) `ramp` — authored light response. Quantised value steps with a temperature per step. */
export interface RampV {
  /** How many value plateaus the direct term is quantised into. */
  readonly steps: number
  /** Amplitude of the seeded noise added BEFORE quantisation — this is what turns a hard
   *  step boundary into a broken, grainy one. In units of one step. */
  readonly dither: number
  /** Spatial frequency of that noise, in the mark's own frame. */
  readonly ditherFreq: number
  /** Temperature swing across the ramp: the darkest step by −k, the lit step by +k. */
  readonly temp: number
}

const RAMP: Record<Stop, RampV> = {
  off: { steps: 0, dither: 0, ditherFreq: 0, temp: 0 },
  subtle: { steps: 4, dither: 0.35, ditherFreq: 9, temp: 0.1 },
  mid: { steps: 3, dither: 0.55, ditherFreq: 7, temp: 0.2 },
  strong: { steps: 2, dither: 0.8, ditherFreq: 5, temp: 0.34 },
}

/** (b) `pigment` — the in-mark pigment field. */
export interface PigmentV {
  /** Value micro-variance, as a fraction of the mark's own albedo. */
  readonly value: number
  /** Temperature micro-variance on the same axis the ramp uses. */
  readonly temp: number
  /** Spatial frequency of the pigment field in the mark's own frame. */
  readonly freq: number
  /** How much the field is stretched ALONG the stroke axis. 1 is isotropic (no streaking). */
  readonly streak: number
  /** Extra value break-up in the band where the mark turns away from the eye. */
  readonly rim: number
}

const PIGMENT: Record<Stop, PigmentV> = {
  off: { value: 0, temp: 0, freq: 0, streak: 1, rim: 0 },
  subtle: { value: 0.11, temp: 0.06, freq: 5.5, streak: 3, rim: 0.1 },
  mid: { value: 0.2, temp: 0.12, freq: 8, streak: 5, rim: 0.2 },
  strong: { value: 0.34, temp: 0.2, freq: 11, streak: 7, rim: 0.34 },
}

/** (c) `edges` — lost and found. */
export interface EdgesV {
  /** Per-mark, per-SIDE variation of the feather band, ±this fraction. */
  readonly side: number
  /** Band multiplier where the mark faces the key. <1 = crisper than shipped. */
  readonly lit: number
  /** Band multiplier where the mark faces away from it. >1 = dissolved. */
  readonly shadow: number
}

const EDGES: Record<Stop, EdgesV> = {
  off: { side: 0, lit: 1, shadow: 1 },
  subtle: { side: 0.25, lit: 0.85, shadow: 1.35 },
  mid: { side: 0.45, lit: 0.72, shadow: 1.9 },
  strong: { side: 0.7, lit: 0.58, shadow: 2.8 },
}

/** (d) `stroke` — directional marks. */
export interface StrokeV {
  /** Elongation along the flow axis. The perpendicular axes contract by 1/√(1+e), so a
   *  stroke is a redistribution of the mark's mass rather than more of it. */
  readonly elong: number
  /** Taper: the perpendicular scale runs from (1+t) at the stroke's root to (1−t) at its
   *  tip, which is what makes a mark read as having been LAID DOWN in a direction. */
  readonly taper: number
  /** How much the crown flow field leans upward (growth direction) before it is normalised. */
  readonly rise: number
}

const STROKE: Record<Stop, StrokeV> = {
  off: { elong: 0, taper: 0, rise: 0 },
  subtle: { elong: 0.3, taper: 0.18, rise: 0.55 },
  mid: { elong: 0.6, taper: 0.32, rise: 0.55 },
  strong: { elong: 1.05, taper: 0.5, rise: 0.55 },
}

/** (e) `air` — painted sky and quantised haze. */
export interface AirV {
  /** Low-frequency value variance authored into the sky function itself. */
  readonly skyAmp: number
  /** Its angular frequency. Low on purpose: this is a painted ground, not a cloud layer. */
  readonly skyFreq: number
  /** How many planes the haze mix is quantised into. 0 leaves it continuous. */
  readonly planes: number
  /** Dither on the plane boundary, in units of one plane. */
  readonly planeDither: number
}

const AIR: Record<Stop, AirV> = {
  off: { skyAmp: 0, skyFreq: 0, planes: 0, planeDither: 0 },
  subtle: { skyAmp: 0.045, skyFreq: 2.2, planes: 12, planeDither: 0.45 },
  mid: { skyAmp: 0.085, skyFreq: 3.0, planes: 7, planeDither: 0.6 },
  strong: { skyAmp: 0.15, skyFreq: 4.2, planes: 4, planeDither: 0.85 },
}

/**
 * ── FORM II · (f) `bark` — THE TRUNK STOPS BEING A TUBE ──────────────────────
 *
 * The walk's verdict on what survives: *the trunk is a smooth-gradient tube, the strongest
 * remaining CG tell.* It is, and it is the one surface in this garden with no mark language on
 * it at all — a trunk opts out of the spherical normal, out of the silhouette feather, and (until
 * now) out of paint, on the reasoning that *a trunk is genuinely not a mark*. That reasoning is
 * right about the MARK levers and it quietly became an argument for leaving one object in the
 * world rendered as a lit cylinder.
 *
 * So this is the trunk's own lever, and it is one lever rather than three because the three
 * things the brief names are three views of one material:
 *
 *   · **STREAKING ALONG THE LENGTH.** Bark grain runs UP a trunk. The noise is sampled in the
 *     limb's own frame with the along-axis coordinate compressed, so the field varies slowly up
 *     the trunk and quickly around it — which is a groove. v1 did the same thing from the other
 *     end, in UV space: 12 narrow strips around the circumference with a low-frequency meander
 *     along their length and a sparse dropout (`lib/stippleShader.ts`, `barkStriations`). v2 has
 *     no UVs on this geometry — they are deleted to stay inside the eight-buffer limit — so the
 *     frame is the limb's own object space and the strips are noise rather than a lattice.
 *   · **A STEPPED LIGHT RESPONSE.** The groove depth is quantised, so the trunk reads as a few
 *     authored planes of value rather than as one continuous gradient. This is `ramp`'s idea
 *     applied where it is cheap and safe — to the ALBEDO — rather than to the lighting model,
 *     which a solid does not have.
 *   · **SILHOUETTE EDGE NOISE.** The near-silhouette band is where a cylinder announces itself,
 *     and it is where the groove is deepest and its quantisation coarsest: the outline stops
 *     being a smooth curve of constant value and starts being interrupted.
 *
 * The whole thing is a MULTIPLIER on the authored bark albedo and it only ever DARKENS — v1's
 * `BARK_GROOVE_DARKEN` is 0.5 and the same discipline applies here for the same reason. LAWS §9
 * leaves exactly one authority over what colour a thing may be, and a lever that could lighten
 * a trunk past its clamp would be a second one.
 */
export interface BarkV {
  /** Grooves around the trunk's circumference, roughly. */
  readonly freq: number
  /** How much the sampling frame is compressed ALONG the limb — the streak. 1 is isotropic. */
  readonly streak: number
  /** How dark a full groove goes, as a fraction. v1 cuts to 0.5 at its strongest. */
  readonly depth: number
  /** Value plateaus the groove is quantised into. 0 leaves it continuous. */
  readonly steps: number
  /** Extra groove depth in the band where the trunk turns away from the eye. */
  readonly rim: number
}

const BARK: Record<Stop, BarkV> = {
  off: { freq: 0, streak: 1, depth: 0, steps: 0, rim: 0 },
  subtle: { freq: 7, streak: 9, depth: 0.16, steps: 5, rim: 0.12 },
  mid: { freq: 10, streak: 14, depth: 0.3, steps: 3, rim: 0.26 },
  /**
   * ── FORM II CLOSE-OUT · `strong` IS RE-SIZED, AND HERE IS WHAT BOUNDS IT ────
   *
   * Measured against `off` at the two poses the lever was auditioned on, the old `strong`
   * moved **0.36% of the frame at maxΔ 10** — too faint to form a verdict on, which is the
   * one failure mode an audition cannot have. It was not the depth that was small: 0.52 cuts
   * a full groove to 48%, and v1's own strongest cuts to 50%.
   *
   * What bounds it is the TRUNK'S OWN VALUE. At `grove-walk` and `under-canopy` the boles are
   * backlit silhouettes sitting at the bottom of the histogram, and half of a near-black is a
   * few output bytes however the lever is set. A lever that only darkens (v1's rule, and
   * LAWS §9's) has nothing to work with on a surface that is already dark.
   *
   * So `strong` is taken close to the limit — a groove that cuts to 22%, a rim that nearly
   * doubles it in the turning band, two plateaus rather than three — and the number it buys is
   * recorded in BASELINE-V2 §8.5 rather than promised here. It is the top of a ladder to walk,
   * not a proposal: `mid` remains what the sheet was made from and nothing ships either way.
   */
  strong: { freq: 16, streak: 24, depth: 0.78, steps: 2, rim: 0.62 },
}

const state = <T>(stop: Stop, table: Record<Stop, T>): LeverState<T> => ({
  stop,
  on: stop !== 'off',
  v: table[stop],
})

export const PAINT = {
  ramp: state(chosen.ramp, RAMP),
  pigment: state(chosen.pigment, PIGMENT),
  edges: state(chosen.edges, EDGES),
  stroke: state(chosen.stroke, STROKE),
  air: state(chosen.air, AIR),
  bark: state(chosen.bark, BARK),
} as const

/** True when at least one lever is doing something — the one test a caller outside this
 *  file should use before paying for anything. */
export const PAINTING: boolean = LEVERS.some((l) => PAINT[l].on)

/**
 * The CANONICAL flag string for whatever is running, in declaration order — `''` when
 * nothing is.
 *
 * This is the string every sheet cell is labelled with and the string `tools/swatch.mjs`
 * asserts the engine came back with, so a cell on a contact sheet is always reproducible in
 * the live world by pasting one URL. A label derived from what the TOOL asked for rather
 * than from what the ENGINE did would be a label that survives the flag being dropped.
 */
export function paintLabel(): string {
  return LEVERS.filter((l) => PAINT[l].on)
    .map((l) => `${l}:${PAINT[l].stop}`)
    .join(',')
}

// ── the node helpers ──────────────────────────────────────────────────────────
//
// Everything below is only ever REACHED from inside a branch that has already tested a
// lever's `on`. Nothing here is evaluated at module load.

type TSL = any

/**
 * THE KEY LIGHT'S DIRECTION, world space, pointing FROM the world TOWARD the pole.
 *
 * The `edges` lever is light-aware — a lit edge is crisp and a shadow edge dissolves — and
 * that needs the key's bearing in a fragment shader that has no lights in scope, because
 * opacity is resolved before the lighting model runs.
 *
 * It is a uniform rather than a constant because the key is re-measured from the witness
 * every tick (`PoleLights.update`): a pole 1000 u away that lit the world from a fixed
 * compass bearing would stop reorienting as you crossed the valley toward it, and the whole
 * point of "walking toward it must be legible" is that it does. Written once per tick by
 * `World.tick`, and ONLY when a lever that reads it is on.
 */
export const paintKeyDir = uniform(new Vector3(0, 0, -1))

/**
 * A sin-free hash, vec3 → [0,1). Dave Hoskins' `hash13`.
 *
 * NOT `fract(sin(dot(p, k)) * 43758.5453)`, which is the one everybody reaches for: at the
 * coordinate magnitudes this world actually uses — a mark centre is hundreds of units from
 * the origin — the argument to `sin` is large enough that the low bits of the result are
 * decided by the precision of the transcendental, and that is a per-driver decision. This
 * form is three multiplies and a dot product, all of them exactly representable operations
 * on values already reduced into [0,1) by the first `fract`.
 *
 * It still is not portable across GPUs in the last bit and it does not have to be: paint is
 * look-dev only, the determinism claim it owes is "the same machine renders the same swatch
 * twice", and `tools/swatch.mjs --verify` is what asserts it.
 */
export function hash13(p: TSL): TSL {
  let q: TSL = p.mul(vec3(0.1031, 0.103, 0.0973)).fract()
  q = q.add(q.dot(q.yzx.add(33.33)))
  return q.x.add(q.y).mul(q.z).fract()
}

/** The same hash, three independent channels — for a direction rather than a scalar. */
export function hash33(p: TSL): TSL {
  let q: TSL = p.mul(vec3(0.1031, 0.103, 0.0973)).fract()
  q = q.add(q.dot(q.yxz.add(33.33)))
  return q.xxy.add(q.yxx).mul(q.zyx).fract()
}

/**
 * Value noise in three dimensions from `hash13`, trilinearly interpolated with a smoothstep
 * fade. One octave: every lever that uses it wants a FIELD with a scale, not a fractal, and
 * an octave nobody can see is an octave in the frame budget for nothing.
 */
export function vnoise(p: TSL): TSL {
  const i: TSL = p.floor()
  const f: TSL = p.fract()
  const u: TSL = f.mul(f).mul(f.mul(-2.0).add(3.0))
  const c = (dx: number, dy: number, dz: number): TSL => hash13(i.add(vec3(dx, dy, dz)))
  const x00: TSL = mix(c(0, 0, 0), c(1, 0, 0), u.x)
  const x10: TSL = mix(c(0, 1, 0), c(1, 1, 0), u.x)
  const x01: TSL = mix(c(0, 0, 1), c(1, 0, 1), u.x)
  const x11: TSL = mix(c(0, 1, 1), c(1, 1, 1), u.x)
  return mix(mix(x00, x10, u.y), mix(x01, x11, u.y), u.z)
}

/**
 * THE WARM/COOL AXIS — and why it is not a hue rotation.
 *
 * The brief for `ramp` and `pigment` asks for "hue rotation per step, shadows cool, lit
 * warm". Implemented literally — a YIQ rotation about the luma axis — it does the wrong
 * thing on this world's lights: the key is `#ffcf94`, hue ≈ 34°, and rotating a 34° hue
 * NEGATIVELY to make it "warmer" walks it through red into magenta long before anything
 * reads as warmer, while rotating it positively to make it "cooler" walks it through yellow
 * into green. A hue angle is the wrong parameterisation for the axis the words name.
 *
 * What a painter means by warm and cool is the blue↔yellow axis, so that is what this is: a
 * gain on R against B with a small correction on G, DIVIDED BY the luma it would otherwise
 * have gained. The division is the load-bearing part — it makes the tint a rotation of
 * colour at constant value, so a ramp's steps differ in temperature and NOT in exposure, and
 * a sheet comparing three ramp stops is comparing the idea rather than three brightnesses.
 *
 * `k` ∈ [−1, +1]: −1 fully cool, 0 untouched, +1 fully warm.
 */
export function temper(c: TSL, k: TSL): TSL {
  const tinted: TSL = c.mul(vec3(1.0, 1.0, 1.0).add(vec3(0.55, 0.06, -0.55).mul(k)))
  const l0: TSL = luminance(c).max(1e-5)
  const l1: TSL = luminance(tinted).max(1e-5)
  return tinted.mul(l0.div(l1))
}

/**
 * THE FLOW FIELD — which way a stroke is laid down at a given place.
 *
 * A pure function of the mark's own world centre, so every mark in a crown agrees with its
 * neighbours about the direction of the brush and the field is the same field on the next
 * run. Two characters, because two different things flow:
 *
 *   · `rise > 0` — GROWTH DIRECTION, for the crowns. A seeded horizontal bearing that varies
 *     slowly across a crown, leant upward, so a crown reads as having been built out of
 *     strokes that grew rather than out of dabs that landed.
 *   · `rise = 0` — LAND FLOW, for the ground layer. The same bearing field with no vertical
 *     component, sampled at a longer wavelength, so a patch of grass lies down together the
 *     way grass on a slope does.
 */
export function flowDir(centre: TSL, rise: number, wavelength: number): TSL {
  const a: TSL = vnoise(centre.div(wavelength)).mul(Math.PI * 2)
  return vec3(a.cos(), float(rise), a.sin()).normalize()
}
