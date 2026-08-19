/**
 * WHICH WAY THE VISITOR IS LOOKING, IN THE ONLY VOCABULARY THE ANSWER CAN BE WRITTEN IN.
 *
 * `poles[].bearing` is eight compass points and it is the only spatial field the schema has
 * ([`SCHEMA.md` §2.7](SCHEMA.md)). So when somebody standing in a garden says *"put the light
 * behind me"*, the whole of what "behind me" can honestly mean is **a compass point**, and the
 * whole of what this file does is work out which one.
 *
 * ── WHY THIS EXISTS AT ALL, AND WHAT WAS WRONG BEFORE IT ─────────────────────
 *
 * *"Put the light behind me"* has been a rotating suggestion in the bar since Phase 4
 * ([`src/bar.ts`](src/bar.ts)) and `light-behind` has been in the tend corpus since Phase 4
 * ([`tests/gardener/tends.ts`](tests/gardener/tends.ts)), asserting `poles[0].bearing` moves.
 * It moved. It moved to a bearing the gardener had no way to compute, because nothing in the
 * request said which way anyone was facing — so a shipped suggestion was answered by a guess,
 * and a green gate said the bearing had CHANGED while saying nothing about what it changed to.
 *
 * That is [LAWS §11](LAWS.md)'s failure mode in its third form. Wired ≠ reachable by prose;
 * reachable ≠ in range; and now: **in range ≠ answerable.** The field was right, the stop was
 * in the table, and the question could not be answered from the information in the request.
 *
 * ── THE LAW THIS FILE IS ON THE PERMITTED SIDE OF ────────────────────────────
 *
 * [LAWS §20](LAWS.md): *a description may say where the LAND is disposed, never where a THING
 * stands* — and its corollary, which is the one that licenses this file:
 *
 *     Knowing where a visitor stands is not the same as writing it down.
 *
 * Nothing here reaches the schema, the codec, the link or the world. A facing is CONTEXT to
 * an endpoint, and the test of the difference is that the answer lands in a field that already
 * existed. `poles[0].bearing` existed. Nothing new can be said, only said correctly.
 *
 * ── WHY IT IS A FACING AND NOT A POSE ────────────────────────────────────────
 *
 * The rig has an (x, z) as well as a yaw and it would have cost one more number to send. It is
 * deliberately not sent, and the reason is the same law read forwards: there is no field in the
 * schema a POSITION could land in. Sending one would invite an answer this world cannot hold —
 * *"more trees here"* is a sentence about a place, and a place needs a field to land in, which
 * is the thing that was held rather than built. If that field is ever built, this is where the
 * second number arrives and not before.
 *
 * The side effect is worth naming because it is a real property and not a consolation: the
 * endpoint learns which way somebody was looking and never where they were standing.
 *
 * ── THIS FILE IMPORTS ONLY THE SCHEMA ────────────────────────────────────────
 * Same discipline as `schema.ts` and `share.ts`. It is read by the endpoint, which is why it
 * cannot reach `config.ts`, and it is pure arithmetic, which is why `node --test` can pin the
 * convention below against the real entry pose.
 */

import { COMPASS, type Compass } from './schema.ts'

/**
 * THE CONVENTION, DERIVED RATHER THAN ASSUMED — and `tests/facing.test.ts` pins it against
 * the shipped entry pose so it stays derived.
 *
 * [`rig.ts`](src/view/rig.ts) aims the camera with
 *
 *     yaw = Math.atan2(-(dest.x - x), -(dest.z - z))
 *
 * so for a forward vector `(dx, dz)`, `yaw = atan2(-dx, -dz)`, which inverts to
 * `dx = -sin(yaw)`, `dz = -cos(yaw)`.
 *
 * North is `-z` and east is `+x` — read off `POLE_PLACEMENT` in `schema.ts`, where `n` is
 * `[-120, 34, -980]`. A compass bearing measured clockwise from north is therefore
 *
 *     atan2(dx, -dz) = atan2(-sin(yaw), cos(yaw)) = -yaw
 *
 * One negation, and it is the only piece of engine convention in this file.
 */
const STEP = (Math.PI * 2) / 8

/** The compass point a rig yaw is looking at. Total: every finite number lands on a stop. */
export function compassOfYaw(yaw: number): Compass {
  const i = Math.round(-yaw / STEP)
  // Two moduli rather than one: `%` keeps the sign of the dividend in JS, and a visitor who
  // has spun anticlockwise has a large negative yaw.
  return COMPASS[((i % 8) + 8) % 8]
}

/**
 * The four directions a sentence can name, each already a compass point.
 *
 * A TABLE RATHER THAN A RULE, and that is the design. The gardener could be told "the opposite
 * of `nw` is `se`" and left to do the arithmetic, but eight-point compass arithmetic under a
 * negation is exactly the kind of step a model gets right most of the time — and *most of the
 * time* is what the bearing already was. Reading a value off a list is not a step.
 */
export interface Standing {
  /** The way they are facing. */
  readonly ahead: Compass
  readonly behind: Compass
  readonly left: Compass
  readonly right: Compass
}

/**
 * `COMPASS` runs clockwise from north, so a quarter turn to the right is +2 stops and a
 * quarter to the left is −2. Facing north, your right hand points east.
 */
export function standingFrom(yaw: number): Standing {
  const i = COMPASS.indexOf(compassOfYaw(yaw))
  const at = (turn: number): Compass => COMPASS[(i + turn) % 8]
  return { ahead: at(0), behind: at(4), left: at(6), right: at(2) }
}

/**
 * The yaw a rendered pose is looking down, from the `position` and `target` the debug API
 * already hands out (`__garden.getPose()`).
 *
 * ONE ANSWER TO "WHICH WAY IS THIS LOOKING", and that is why it is here rather than inlined
 * at its call site ([LAWS §4](LAWS.md) in spirit). It is the same expression `rig.ts` aims
 * the camera with, read backwards, and `tests/facing.test.ts` pins the two together.
 *
 * PITCH FALLS OUT AND DOES NOT HAVE TO BE HANDLED. Under the rig's `YXZ` order the world
 * direction is `(−sin y·cos p, sin p, −cos y·cos p)`, so `cos p` is a common factor of the
 * two components this reads and cancels inside the `atan2`. Someone looking at their feet is
 * still facing the way they are walking — which is the only reading a sentence could mean.
 *
 * `undefined` only when the horizontal component is degenerate, which the rig's own pitch
 * clamp (`±(π/2 − 0.02)`) makes unreachable by a person and a posed harness can still reach.
 * There is no north to fall back to, so it declines rather than inventing one.
 */
export function facingOfPose(
  position: readonly [number, number, number],
  target: readonly [number, number, number],
): number | undefined {
  const dx = target[0] - position[0]
  const dz = target[2] - position[2]
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return undefined
  if (dx === 0 && dz === 0) return undefined
  return Math.atan2(-dx, -dz)
}

/**
 * Pull a facing out of a request body. NEVER THROWS.
 *
 * `undefined` means "nobody said which way they were looking", which is every Phase 4 client,
 * every tool in `tools/`, and every request this endpoint has ever served until today. The
 * endpoint must answer all of them exactly as it did before — so this returns `undefined`
 * rather than a default, and there is no north to fall back to.
 *
 * The asymmetry with `proseFrom` is the one `currentFrom` and `seedFrom` already have: the
 * prose is what a person typed and has to be right; this arrived from a rig and its being
 * absent, or a string, or `NaN`, or `Infinity`, costs nothing but the sharper answer.
 */
export function facingFrom(body: unknown): number | undefined {
  const raw = (body as { facing?: unknown })?.facing
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined
}
