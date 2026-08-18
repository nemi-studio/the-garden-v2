/**
 * THE BOW, AS ARITHMETIC — the shape every limb in this world is bent by.
 *
 * ── THIS FILE IMPORTS NOTHING ────────────────────────────────────────────────
 * Same discipline as `schema.ts`, `validation.ts`, `share.ts` and `floor.ts`, and for the same
 * reason: `node --test` can exercise it without a browser, a GPU or a bundler. `harvest.ts`
 * cannot be tested that way — it reads instanced meshes through `three/webgpu` — and `plate.ts`
 * cannot either, so the geometry that decides what shape a branch is would have had no test at
 * all if it had stayed in either of them.
 *
 * ── THE EXPRESSION LIVES IN THREE PLACES AND THAT IS DELIBERATE ──────────────
 * `marks.ts` evaluates it per vertex on the GPU, as a TSL graph. `flora.ts` evaluates it on the
 * CPU so a child branch can leave its parent ON the bowed centreline rather than beside it.
 * This file evaluates it so a DRAWING can follow the same curve. There is no shared home the
 * first two could both import — one of them is a shader graph — so the honest arrangement is
 * three copies with the number passed in rather than repeated, and a test that pins the shape.
 *
 * What is NOT duplicated is `TRUNK_BOW_S_OCTAVE`. It is a parameter here and its one definition
 * stays in `config.ts`, so the second octave can be tuned in one place and this file follows.
 */

/**
 * The bow's profile at fraction `a` of a limb's own axis, `a ∈ [0, 1]`.
 *
 * A belly: zero at both ends, so a limb still starts where it starts and ends where it ends —
 * which is what lets `flora.ts` hang a crown lobe on a bowed limb's tip without re-deriving
 * anything. The second octave is what stops it being a plain arc; at the shipped 0.6 it pushes
 * the belly toward the root and gives the far half a slight counter-curve, which is the whole
 * difference between a bent tube and a branch.
 */
export const bellyShape = (a: number, sOctave: number): number =>
  Math.sin(a * Math.PI) + sOctave * Math.sin(2 * a * Math.PI)

/** A straight limb, as the numbers a drawing needs. */
export interface Chord {
  readonly ax: number
  readonly ay: number
  readonly az: number
  readonly bx: number
  readonly by: number
  readonly bz: number
  readonly r0: number
  readonly r1: number
  readonly bowX: number
  readonly bowZ: number
}

/**
 * A point on the REAL centreline at fraction `f` from base to tip.
 *
 * The bow is a WORLD-SPACE horizontal displacement, added after the instance transform and
 * never through it — read the vertex stage: `placed.add(vec3(bow.x, 0, bow.y).mul(shape))`.
 * So `y` is untouched by the bow, which is also why a bowed trunk never moves its own top.
 */
export function centrelineAt(c: Chord, f: number, sOctave: number): [number, number, number] {
  const s = bellyShape(f, sOctave)
  return [
    c.ax + (c.bx - c.ax) * f + c.bowX * s,
    c.ay + (c.by - c.ay) * f,
    c.az + (c.bz - c.az) * f + c.bowZ * s,
  ]
}

/** The limb's radius at fraction `f`. The cylinder tapers linearly from base to tip. */
export const radiusAt = (c: Chord, f: number): number => c.r0 + (c.r1 - c.r0) * f
