/**
 * THE TRANSITION — `world = f(t, schemaA, schemaB, tStart)`.
 *
 * When a garden is revised the world CHANGES AROUND YOU: no flicker, no rebuild, no cut.
 * This file is the whole mechanism, and its first job is to be a pure function.
 *
 * ── WHY THIS DOES NOT BREAK LAWS §2 ──────────────────────────────────────────
 * §2 forbids a world with a HISTORY, and `debug.ts` says in as many words that there is no
 * `setSchema` because "capacities, seeds, the anchor table and the sky endpoints are all
 * read at construction". Every clause of that is still true. What this adds is not a way to
 * REPLACE a world; it is a second world ALONGSIDE the first, with a start time, and a set
 * of pure functions of all three:
 *
 *     τ = t − tStart
 *
 * where `t` is the same virtual clock the long dusk is a function of (LAWS §8). So
 * `__garden.setTime(tStart + 2.1)` pins the world in the middle of a transition, and pins
 * it identically on every machine forever. Scrub `t` backwards and the garden UN-GROWS,
 * because the transition is a function of `t` and of nothing else. There is no tween
 * object, no animation driver, and no accumulator — which is to say there is nothing that
 * COULD have a history.
 *
 * The engine is still constructed exactly once, on a world that already exists.
 *
 * ── THE FINDING THAT MADE IT AFFORDABLE ──────────────────────────────────────
 * LAWS §1 split the seed from the schema: *the seed is the WORLD, the schema is the GARDEN
 * that grows on it.* So `heightFor` is seed-only, every mark's (x, z) comes from a seeded
 * stream, and every per-mark size and rotation comes from an engine constant.
 *
 *     NOTHING A DESCRIPTION CAN SAY MOVES A MARK.
 *
 * It can only decide whether the mark EXISTS and what COLOUR it is. Which means slot k of a
 * mark cloud is THE SAME MARK in both worlds, the union of two gardens fits inside one
 * garden's buffers, and a transition cannot cost more instances than the densest garden it
 * is between. The one exception is the grand tree, whose stature genuinely moves its lobes,
 * and it is handled by building a second one (`flora.ts`).
 *
 * ── THE RAMP, AND WHERE THE CHOREOGRAPHY COMES FROM ──────────────────────────
 *
 *     r(mark) = smoothstep(delay, delay + WINDOW, τ)
 *     delay   = LEAD + ORDER_SPREAD·order + |centre − origin| / WAVE_SPEED
 *
 *     presence = mix(a0, a1, r)      colour = mix(colourA, colourB, r)
 *
 * `order` is the mark's index within its own tile, which IS the seeded draw order — a flora
 * tile draws eighteen trees, then seven tufts, then five bloom patches, so a spread across
 * the draw order reveals the species in the sequence the stream invented them (LAWS §3).
 * A mark alive in both worlds is `mix(1, 1, r) = 1` for every `r`, EXACTLY, so it cannot
 * flicker by a bit.
 *
 * ── IDLE IS EXACTLY THE WORLD IT ALWAYS WAS ──────────────────────────────────
 * With nothing being tended, `τ` is a large negative number, so `r = 0` everywhere:
 * presence is `a0` (1) and colour is `colourA`. `x + (y − x)·0 === x` is exact in IEEE-754,
 * so every gate that has ever run renders what it rendered before, to the bit.
 */

import { smoothstep, uniform } from 'three/tsl'
import { Vector3 } from 'three/webgpu'
import {
  TEND_GATHER_IN,
  TEND_GATHER_MAX,
  TEND_GATHER_OUT,
  TEND_LEAD,
  TEND_ORDER_SPREAD,
  TEND_SETTLE_SWEEP,
  TEND_WAVE_REACH,
  TEND_WAVE_SPEED,
  TEND_WINDOW,
} from './config'
import { LOOKDEV } from '../lookdev'
import { revisionReach, type RevisionReach } from './patch'
import type { ResolvedWorld } from './garden'

type TSL = any

/** Far enough in the past that `smoothstep(delay, …, τ)` is 0 for every mark in the world,
 *  and far enough that no accumulation of `dt` can drift into range. */
const IDLE_TAU = -1e6

const LEAD = TEND_LEAD[LOOKDEV.tend]
const SPREAD = TEND_ORDER_SPREAD[LOOKDEV.tend]
/** `breath` is the same expression with the radial term switched off — one decision, two
 *  directions (LAWS §11). */
const RADIAL = LOOKDEV.tend === 'wave' ? 1 / TEND_WAVE_SPEED : 0

/** The longest a mark's delay may be. Anything further out than the wave's reach is due
 *  here rather than later, so nothing in the world is scheduled past the window. */
const MAX_DELAY = LEAD + SPREAD + RADIAL * TEND_WAVE_REACH

/** The longest a mark's delay can be, and therefore how long a whole transition takes. */
export const TEND_DURATION = MAX_DELAY + TEND_WINDOW

// ── the uniforms ──────────────────────────────────────────────────────────────

/** τ, in seconds. `IDLE_TAU` when nothing is being tended. */
export const tendTau = uniform(IDLE_TAU)
/** Where the wave started — the witness's place at `tStart`. Not the camera's CURRENT
 *  place: a wave that followed you would be a wave you could outrun, and the thing it is
 *  radiating from is the moment you spoke, not where you have walked to since. */
export const tendOrigin = uniform(new Vector3(0, 0, 0))
/**
 * THE CONSIDERING STATE (TENDING.md §3), as one number.
 *
 * 0 → the air is ordinary. 1 → the motes have gathered as far as they ever gather. It rises
 * while the gardener is thinking and it approaches an asymptote it never reaches, because a
 * progress indication that can complete before the work does is a lie.
 *
 * Exactly 0 when nothing has been asked, so it multiplies out of every gate.
 */
export const tendGather = uniform(0)

// ── the ramp, as a TSL expression ─────────────────────────────────────────────

/**
 * A mark's own ramp, 0 → 1. `centre` is its world centre (every cloud already carries one
 * for the distance fade) and `order` its normalised index within its tile.
 *
 * ONE implementation, shared by the mark clouds, the terrain and the particulate layers —
 * LAWS §4's corollary, one directory over: two copies of a curve are two sources of truth
 * and they will disagree at the fourth decimal place on the day it matters.
 */
export function tendRamp(centre: TSL, order: TSL): TSL {
  const dist = centre.sub(tendOrigin).length()
  // CLAMPED, and the clamp is not tidiness — it is the difference between a wave and a
  // thing that never arrives. `TEND_WAVE_REACH` sizes the window, and the grand tree stands
  // 105 u from the waking place: unclamped, its delay is 5.2 s against a 4.83 s window, so
  // *"there should be one enormous old tree"* scheduled a tree for after the transition had
  // ended and it never grew. The corpus caught it, in the one revision that adds an object.
  //
  // So the wave CATCHES UP at the far edge. Everything is due before the window closes,
  // which is what makes "the transition is over" mean the same thing everywhere in the world.
  const delay = dist.mul(RADIAL).add(order.mul(SPREAD)).add(LEAD).min(MAX_DELAY)
  return smoothstep(0, 1, tendTau.sub(delay).div(TEND_WINDOW).clamp())
}

/** CPU evaluation for the drawing machine, reading the very same uniforms/constants.
 * Harvesting an arriving/departing mark must reflect the held moment, not its full size. */
export function tendRampAt(x: number, y: number, z: number, order: number): number {
  const o = tendOrigin.value
  const delay = Math.min(Math.hypot(x - o.x, y - o.y, z - o.z) * RADIAL + order * SPREAD + LEAD, MAX_DELAY)
  const u = Math.max(0, Math.min(1, (tendTau.value - delay) / TEND_WINDOW))
  return u * u * (3 - 2 * u)
}

/**
 * The GLOBAL ramp — for the continuous fields that have no position: the sky's four hues,
 * the haze density, the poles' colour and gain.
 *
 * Deliberately not the wave: the sky is not somewhere, so a radial term applied to it would
 * be a number with no meaning. It spends the whole window, so the air finishes changing as
 * the last mark finishes arriving.
 */
export function tendGlobalNode(): TSL {
  return tendTau.sub(LEAD).div(TEND_DURATION - LEAD).clamp()
}

// ── the CPU side ──────────────────────────────────────────────────────────────

/** The same global ramp, for the values that are not shader uniforms: the directional
 *  lights, the sky drift endpoints, the pole gains. Read from `tendTau` rather than from a
 *  second copy of `t`, so there is one number and one place it is set. */
export function tendGlobal(): number {
  const u = (tendTau.value - LEAD) / (TEND_DURATION - LEAD)
  return u < 0 ? 0 : u > 1 ? 1 : u
}

export type TendPhase = 'idle' | 'considering' | 'transitioning' | 'settled'

export interface TendState {
  /** The world the transition is coming FROM. Equal to `to` when idle. */
  from: ResolvedWorld
  /** The world it is going TO — and the world a share link encodes, always. */
  to: ResolvedWorld
  /** The virtual time the revision landed. */
  tStart: number
  /** Which systems this revision can possibly reach. Everything else is skipped, which is
   *  what makes "mistier" cost nothing at all (TENDING.md §4.7). */
  reach: RevisionReach
  phase: TendPhase
  /** Virtual time the sentence was said, for the considering gather. */
  tAsked: number
  /** Virtual time the gardener failed, for the settle-back. `null` unless it did. */
  tFailed: number | null
  /**
   * How far the gather had got when the considering state ended, and the time it ended.
   *
   * Stored rather than decayed from wherever the uniform happened to be, because a value
   * that continues from its own last value is an ACCUMULATOR, and an accumulator is a
   * history. With these two numbers the release is `f(t)` like everything else, so a
   * harness can pin `t` in the middle of it.
   */
  gatherLevel: number
  gatherEnded: number
  /** Frames the rebuild scheduler failed to stay ahead of the wave. A pop nobody can
   *  reproduce is worse than a number nobody reads, so it is counted. */
  behind: number
}

let state: TendState | null = null

/** Install the idle state. Called once, after `setWorld`, before the engine exists. */
export function initTend(w: ResolvedWorld): void {
  state = {
    from: w,
    to: w,
    tStart: -1e9,
    reach: { ground: false, flora: false, grand: false, colour: false, air: false, none: true },
    phase: 'idle',
    tAsked: -1e9,
    tFailed: null,
    gatherLevel: 0,
    gatherEnded: -1e9,
    behind: 0,
  }
  tendTau.value = IDLE_TAU
  tendGather.value = 0
}

export function tend(): TendState {
  if (!state) throw new Error('tend state read before initTend')
  return state
}

/** True while two worlds are alive at once — the only time anything here costs anything. */
export function tending(): boolean {
  return state !== null && state.phase !== 'idle' && state.from !== state.to
}

/** The world being tended TO. What `world()` reports, what the share link encodes, and what
 *  every settled query answers with. */
export function targetWorld(): ResolvedWorld {
  return tend().to
}

/**
 * SOMEONE SAID SOMETHING. The world holds its breath.
 *
 * Takes the virtual time rather than reading one, for the same reason everything else here
 * does: a function that reads a clock is a function with a history.
 */
export function beginConsidering(t: number): void {
  const s = tend()
  s.phase = 'considering'
  s.tAsked = t
  s.tFailed = null
}

/** How far the gather has got at `t`, while the gardener is thinking. An asymptote:
 *  `1 − e^(−u)` never reaches 1, whatever `u` is, which is the honest shape for a wait
 *  whose length is not known. */
function gatherWhileConsidering(s: TendState, t: number): number {
  return TEND_GATHER_MAX * (1 - Math.exp(-Math.max(0, t - s.tAsked) / TEND_GATHER_IN))
}

/** The gardener could not answer. The air settles back and the world was never touched. */
export function abandonConsidering(t: number): void {
  const s = tend()
  if (s.phase !== 'considering') return
  s.gatherLevel = gatherWhileConsidering(s, t)
  s.gatherEnded = t
  s.phase = 'idle'
  s.tFailed = t
}

/**
 * THE ANSWER LANDED. Begin the transition.
 *
 * `origin` is where the witness is standing at this instant — captured once, because the
 * wave radiates from the moment you spoke and not from wherever you have walked to since.
 */
export function beginTend(to: ResolvedWorld, t: number, origin: readonly [number, number, number]): void {
  const s = tend()
  if (s.phase === 'considering') {
    s.gatherLevel = gatherWhileConsidering(s, t)
    s.gatherEnded = t
  }
  s.from = s.to
  s.to = to
  s.tStart = t
  s.reach = revisionReach(s.from.schema, to.schema)
  s.phase = 'transitioning'
  s.behind = 0
  s.tFailed = null
  tendOrigin.value.set(origin[0], origin[1], origin[2])
}

/**
 * Advance the transition to a virtual time. Called once per tick, from `World.tick`, and
 * the ONLY place `tendTau` is written.
 *
 * Note what this does not do: it does not integrate, it does not compare against the last
 * call, and it does not care in what order the times arrive. `t` in, `τ` out.
 */
export function tendAt(t: number): void {
  const s = tend()

  // ── the breath (TENDING.md §3) ──
  // The inhale while the gardener thinks, and the exhale when it answers — or, if it could
  // not, the same air settling back on a world that was never touched. Both halves are
  // `f(t)` from two stored numbers, so the whole gesture is capturable at a pinned `t`.
  if (s.phase === 'considering') {
    tendGather.value = gatherWhileConsidering(s, t)
  } else if (s.gatherLevel > 0) {
    const u = Math.max(0, t - s.gatherEnded) / TEND_GATHER_OUT
    tendGather.value = u >= 1 ? 0 : s.gatherLevel * (1 - u)
    if (u >= 1) {
      s.gatherLevel = 0
      s.tFailed = null
    }
  } else {
    tendGather.value = 0
  }

  if (s.phase === 'idle' || s.phase === 'considering') {
    // Nothing has been revised, so nothing is between two worlds. The air may be gathering
    // but the garden is exactly the garden it was.
    tendTau.value = IDLE_TAU
    return
  }

  const tau = t - s.tStart
  tendTau.value = tau
  if (s.phase === 'transitioning' && tau >= TEND_DURATION) s.phase = 'settled'
}

/**
 * THE SETTLE SWEEP, and the bug that proves it has to exist.
 *
 * When the window closes, every tile still holds `(A, B)` and the ramp is 1, so the world
 * renders B. Drop `τ` back to idle at that moment and the ramp is 0 again — and `mix(a0, a1,
 * 0)` is `a0`, which is the world you just LEFT. The transition would silently revert.
 *
 * So going idle is not a thing time does; it is a thing the world does when it is ready.
 * `World.tick` installs `(B, B)` everywhere and rebuilds the tiles at the ordinary bounded
 * rate, and only when every tile is single-world again does this flip. The sweep is
 * invisible by construction — a tile holding `(A, B)` at `τ ≥ duration` and a tile holding
 * `(B, B)` render the same picture — which is exactly what buys the time to do it slowly.
 */
export function finishSettling(): void {
  const s = tend()
  if (s.phase !== 'settled') return
  s.phase = 'idle'
  s.from = s.to
  tendTau.value = IDLE_TAU
}

/**
 * The mark's own scheduled moment, on the CPU — used by the rebuild scheduler to decide
 * which tile is due next, and by the gates to assert the schedule stayed ahead.
 *
 * The SAME formula the shader runs, minus the per-mark order term, which is what makes it
 * an upper bound on when a tile may first be touched rather than a second opinion about it.
 */
export function arrivalAt(x: number, z: number): number {
  const dx = x - tendOrigin.value.x
  const dz = z - tendOrigin.value.z
  return LEAD + RADIAL * Math.sqrt(dx * dx + dz * dz)
}

/** The transition's shape, for the debug API and the tools. */
export const TEND_SHAPE = {
  character: LOOKDEV.tend,
  lead: LEAD,
  window: TEND_WINDOW,
  spread: SPREAD,
  waveSpeed: RADIAL === 0 ? 0 : TEND_WAVE_SPEED,
  duration: TEND_DURATION,
  settle: TEND_SETTLE_SWEEP,
} as const
