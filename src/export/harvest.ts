/**
 * HARVEST — the garden's real geometry, read off the meshes that are actually drawn.
 *
 * The plate is a line study of THIS garden, which means it has to be made of this garden's
 * own numbers. There are two ways to get them and only one of them is honest:
 *
 *   RE-DERIVE — call `treeArmature` again with a reconstructed stream and re-grow the trees
 *               beside the ones on screen. It would compile. It would also be a second
 *               implementation of the tiling, drifting from the first the moment anything in
 *               `flora.ts` moved, and a plate that drew a tree the frame does not contain.
 *   READ      — walk the instance matrices the renderer is holding. Whatever they say IS
 *               what is on screen, by construction, because they are the thing on screen.
 *
 * This file reads. It is the same distinction LAWS §7 keeps having to restate — a
 * measurement rather than a re-derivation — and it is why this module needs no world change
 * to exist: everything below is already public, already written every tick, and already the
 * source of truth for the frame.
 *
 * ── WHICH MESHES, AND WHY THOSE ──────────────────────────────────────────────
 * The shadow proxies (`flora.crownShadow`, `flora.limbShadow`) are the garden's silhouette,
 * already reduced to the primitives a drawing wants: a crown is its lobes, a limb is two
 * straight segments hinged at its own bow. They exist because the real clouds could not be
 * put in the shadow pass (see `LimbShadow`'s note) — and the shape of that fix left this
 * lane a ready-made wireframe of every tree in the world.
 *
 * The landmark is not in either proxy's tiled range: it casts from its own cloud
 * (`grand.trunk`) and carries its lobes as objects (`grand.lobes`). Both are read directly.
 *
 * The understory has no proxy, because a bush casts nothing. Its marks are read from the
 * render cloud itself (`flora.understory`), which is the same reading by a shorter route.
 *
 * ── EMPTY SLOTS ──────────────────────────────────────────────────────────────
 * Every cloud here is a fixed allocation with unwritten and retired slots in it. A retired
 * slot is written as a zero-scale matrix and an unwritten one is still the zero matrix an
 * `InstancedMesh` is born with, so both decompose to zero scale — one test covers both, and
 * it is the only filter this file needs.
 */

import { Matrix4, Quaternion, Vector3, type InstancedMesh } from 'three/webgpu'
import { LOBE_SLOTS_PER_TREE } from '../world/flora'
import { SHADOW_LOBE_INSET, TRUNK_BOW_S_OCTAVE } from '../world/config'
import { bellyShape, centrelineAt, radiusAt } from './bow.ts'
import type { Engine } from '../engine'
import { tendRampAt } from '../world/tend'

/**
 * A limb, as a drawing wants one: an axis, the radius at each end, AND ITS BOW.
 *
 * ── THE BOW IS WHY THE PLATE DREW A DIAGRAM ──────────────────────────────────
 * Not one limb in this world is straight. Every one of them is a bowed cylinder, and the bow
 * is applied in the VERTEX STAGE from a per-instance attribute (`marks.ts`, `aMarkSize.zw`) —
 * so the instance MATRIX, which is all this file used to read, describes the CHORD and not
 * the limb. A drawing made from the matrix alone is a drawing of the straight line between a
 * branch's two ends, which is exactly what the first plate put on the sheet.
 *
 * The chord is not an approximation of the limb; it is the one line the limb never occupies
 * except at its two endpoints. So the bow is read alongside the matrix and the plate sweeps
 * the real centreline — `chord(f) + bow · bellyAt(f)` — the same expression the vertex stage
 * evaluates and the same one `flora.ts` uses to find where a child branch leaves its parent.
 *
 * `bowX`/`bowZ` are a WORLD-SPACE horizontal offset at the peak of the curve, unrotated by
 * the instance — read the shader: the bow is added to `placed` after the instance transform,
 * never through it.
 */
export interface Tube {
  readonly ax: number
  readonly ay: number
  readonly az: number
  readonly bx: number
  readonly by: number
  readonly bz: number
  /** Radius at `a` (the root end) and at `b` (the tip end). */
  readonly r0: number
  readonly r1: number
  /** World-space (x, z) displacement at the peak of the bow. Zero for an unbowed limb. */
  readonly bowX: number
  readonly bowZ: number
}

/**
 * THE BOW'S SHAPE at fraction `a` of a limb's own axis.
 *
 * The arithmetic is in `bow.ts`, which imports nothing and is therefore the only part of this
 * chain `node --test` can reach — `tests/export.test.ts` pins the curve there. These two are
 * the bindings that give it this world's own second octave, which stays defined once in
 * `config.ts`.
 *
 * `f` runs 0 → 1 in the primitive's own axis coordinate, which is exactly the vertex stage's
 * `axis` term: `(position.y − bb.min.y) / span` over a cylinder spanning [−0.5, 0.5].
 */
export const bellyAt = (a: number): number => bellyShape(a, TRUNK_BOW_S_OCTAVE)

/** A point on a limb's REAL centreline, at fraction `f` from base to tip. */
export const limbAt = (t: Tube, f: number): [number, number, number] =>
  centrelineAt(t, f, TRUNK_BOW_S_OCTAVE)

/** The limb's radius at fraction `f`. The cylinder tapers linearly, `LIMB_TAPER` at the tip. */
export const limbRadiusAt = (t: Tube, f: number): number => radiusAt(t, f)

/** A crown lobe: a vertical spheroid. `r` is its horizontal semi-axis, `h` its vertical one. */
export interface Ball {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly r: number
  readonly h: number
}

/** One understory mark, as placed. */
export interface Dab {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly r: number
  readonly h: number
}

/** A bush or a flower patch, from the query surface the form review already reads. */
export interface Patch {
  readonly x: number
  readonly z: number
  readonly r: number
  readonly kind: 'bush' | 'flowers'
}

export interface Harvest {
  /** Every limb in the world — the tiled trees' and the landmark's, in one list. */
  readonly tubes: readonly Tube[]
  /** The landmark's own wood, for a portrait that does not collect bare neighbours. */
  readonly grandTubes: readonly Tube[]
  /** The TILED trees' crown lobes. Eleven per tree, the real ones. */
  readonly balls: readonly Ball[]
  /**
   * The landmark's crown as NINE BALLS, and it is deliberately kept apart from `balls`.
   *
   * `grand.lobes` is a QUERY surface — one ball per level-2 subtree, the thing `canopyOver`
   * asks "is there a canopy here". It is not what the landmark looks like: the landmark is
   * 121 tubes with a tuft on every terminal twig. Drawing the query surface is reporting the
   * intention rather than the object, which is the exact mistake LAWS §7 keeps naming, and
   * on a plate it is worse than wrong — nine filled balls the size of a crown erase the whole
   * armature standing behind them.
   *
   * So it is available and it is separate, and the plate spends it only at framings where
   * the landmark is one tree among many and a coarse mass is the right level of detail.
   */
  readonly grandLobes: readonly Ball[]
  /** The landmark's crown as it actually is: every tuft that was written. */
  readonly grandDabs: readonly Dab[]
  /**
   * THE TILED TREES' CROWNS AS THEIR MARKS — the same relation `grandDabs` has to
   * `grandLobes`, one scale down.
   *
   * A crown in this world is a stipple of small dabs inside a lobe envelope, and the lobe is
   * the SCAFFOLD it was placed in. Drawing the scaffold gives you an ellipse where a tree
   * was — which is the intention rather than the object, `LAWS §7`'s standing complaint, and
   * on a plate it is the difference between an etching and a diagram.
   *
   * Kept beside `balls` rather than replacing them because the whole-garden framing still
   * wants masses: thirty-four thousand dabs per tile at sixty metres is a grey rectangle, and
   * a draughtsman drawing a distant wood draws its shape.
   */
  readonly crownDabs: readonly Dab[]
  /** Every understory mark — bushes and blooms — as placed. */
  readonly dabs: readonly Dab[]
  readonly patches: readonly Patch[]
}

/** Anything smaller than this in any axis is a slot nobody wrote. */
const EMPTY = 1e-4

/** Both limb primitives in this world are `CylinderGeometry(0.55, 1, …)` — a unit-height
 *  tube tapering from full radius at its base to this fraction at its tip. Read from the two
 *  call sites in `flora.ts` rather than guessed; if either ever changes, so does the plate. */
const LIMB_TAPER = 0.55

const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()
const _axis = new Vector3()

/**
 * Walk one instanced mesh, decomposing every live slot.
 *
 * `mesh.count` is deliberately NOT trusted as the bound: the proxies set it to their whole
 * capacity on commit and rely on zero-scale slots to cost nothing, so counting to `count`
 * and counting to `capacity` are the same walk here — but a cloud that sizes its draw call
 * honestly (`MarkCloud` does) would hide its own tail from a walk that used capacity. The
 * larger of the two, filtered by scale, is right for both.
 */
function walk(
  mesh: InstancedMesh,
  visit: (p: Vector3, q: Quaternion, s: Vector3, slot: number) => void,
  until = Number.POSITIVE_INFINITY,
): void {
  const slots = Math.min(Math.max(mesh.count, mesh.instanceMatrix.count), until)
  const paired = mesh.geometry.getAttribute('aMarkColorB')
  const colours = mesh.geometry.getAttribute('aMarkColor')
  const embers = mesh.geometry.getAttribute('aMarkEmber')
  for (let i = 0; i < slots; i++) {
    mesh.getMatrixAt(i, _m)
    _m.decompose(_p, _q, _s)
    if (_s.x < EMPTY || _s.y < EMPTY || _s.z < EMPTY) continue
    if (paired && colours && embers) {
      const code = embers.getW(i), b = Math.floor(code / 2), a = code - b * 2
      const presence = a + (b - a) * tendRampAt(_p.x, _p.y, _p.z, colours.getW(i))
      _s.multiplyScalar(presence)
      if (_s.x < EMPTY || _s.y < EMPTY || _s.z < EMPTY) continue
    }
    visit(_p, _q, _s, i)
  }
}

/**
 * A limb's bow, off the instance attribute the vertex stage reads.
 *
 * `aMarkSize` is `vec4(radius, half-height, bow.x, bow.z)` — the same buffer `setBow` writes.
 * Read straight from the geometry rather than through a new accessor on `MarkCloud`, because
 * that is this file's whole discipline: whatever the renderer is holding IS what is on screen,
 * and a getter added for the exporter's benefit would be a second path to the same number.
 *
 * A cloud that does not bend has no such attribute and no bow. Zero is the honest answer.
 */
function bowOf(mesh: InstancedMesh, slot: number): [number, number] {
  const a = mesh.geometry.getAttribute('aMarkSize')
  if (!a || a.itemSize < 4 || slot >= a.count) return [0, 0]
  return [a.getZ(slot), a.getW(slot)]
}

/** A unit-Y tube's two ends, given its centre, orientation and scale. */
function tubeFrom(p: Vector3, q: Quaternion, s: Vector3, bowX = 0, bowZ = 0): Tube {
  _axis.set(0, s.y / 2, 0).applyQuaternion(q)
  // `a` is the base — the wide end of the taper — because that is the end a limb grows from
  // and the end a drawing starts at. It is also `axis = 0` in the vertex stage, which is what
  // makes `bellyAt` line up: the bow is zero at both ends and belled between them.
  return {
    ax: p.x - _axis.x,
    ay: p.y - _axis.y,
    az: p.z - _axis.z,
    bx: p.x + _axis.x,
    by: p.y + _axis.y,
    bz: p.z + _axis.z,
    r0: s.x,
    r1: s.x * LIMB_TAPER,
    bowX,
    bowZ,
  }
}

/**
 * Everything currently loaded, in world coordinates.
 *
 * "Currently loaded" is the honest bound and it is the same one `__garden.trees()` reports:
 * the flora tiles follow the witness, so a plate of the whole garden is a plate of the
 * garden that exists — there is no larger set to have asked for.
 */
export function harvest(engine: Engine): Harvest {
  const flora = engine.world.flora
  const tubes: Tube[] = []
  const grandTubes: Tube[] = []
  const balls: Ball[] = []
  const dabs: Dab[] = []

  // ── the tiled trees, through the two shadow proxies ──
  //
  // The crown proxy's slots stop short of its capacity: the last tree's worth of them hold
  // the LANDMARK's lobes (`CrownShadow.GRAND_BASE`), which are read below from the objects
  // themselves instead. Drawing both would put two concentric ellipses around every lobe of
  // the one tree the plate is most often about.
  //
  // And every lobe in the proxy is pulled in by `SHADOW_LOBE_INSET`, because a lobe's outer
  // fringe is air with a few dabs in it and a shadow should not carry the air. A DRAWING
  // should: the inset is divided back out, so what is on the sheet is the crown's own
  // envelope rather than the shape of its shade.
  //
  // ── THE LIMBS COME FROM THE RENDER CLOUD, NOT FROM THE SHADOW PROXY ────────
  //
  // `limbShadow` was the obvious source and it is the wrong one, for a reason that only shows
  // up on the sheet: the proxy reduces every bowed limb to TWO STRAIGHT SEGMENTS HINGED AT ITS
  // BOW. That is a fine silhouette for a shadow — it is within a pen-width of the curve at
  // shadow scale — and it is a drawing of a hinge. `flora.trunks` is the cloud that is actually
  // on screen, one instance per limb, and it carries the bow the vertex stage bends it by.
  //
  // Same reading, one mesh over: this is not a re-derivation, it is the measurement taken from
  // the object rather than from the object's stand-in.
  const grandBase = flora.crownShadow.mesh.instanceMatrix.count - LOBE_SLOTS_PER_TREE
  walk(flora.trunks.mesh, (p, q, s, i) => {
    const [bx, bz] = bowOf(flora.trunks.mesh, i)
    tubes.push(tubeFrom(p, q, s, bx, bz))
  })
  walk(
    flora.paintedMass?.mesh ?? flora.crownShadow.mesh,
    (p, _q, s) => {
      balls.push({
        x: p.x,
        y: p.y,
        z: p.z,
        r: (flora.paintedMass ? Math.max(s.x, s.z) : s.x) / (flora.paintedMass ? 0.95 : SHADOW_LOBE_INSET),
        h: s.y / (flora.paintedMass ? 0.95 : SHADOW_LOBE_INSET),
      })
    },
    grandBase,
  )

  // ── the landmark: its armature from its own cloud, its crown twice over ──
  walk(flora.grand.trunk.mesh, (p, q, s, i) => {
    const [bx, bz] = bowOf(flora.grand.trunk.mesh, i)
    const tube = tubeFrom(p, q, s, bx, bz)
    tubes.push(tube); grandTubes.push(tube)
  })
  const grandLobes: Ball[] = flora.grand.lobes.map((l) => ({
    x: l.x,
    y: l.y,
    z: l.z,
    r: l.r,
    h: l.h,
  }))
  if (flora.grand.paintedMass) {
    grandLobes.length = 0
    walk(flora.grand.paintedMass.mesh, (p, _q, s) => {
      grandLobes.push({ x: p.x, y: p.y, z: p.z, r: Math.max(s.x, s.z) / 0.95, h: s.y / 0.95 })
    })
  }
  const grandDabs: Dab[] = []
  walk(flora.grand.marks.mesh, (p, _q, s) => {
    grandDabs.push({ x: p.x, y: p.y, z: p.z, r: s.x, h: s.y })
  })

  // ── the understory, from the render cloud ──
  walk(flora.understory.mesh, (p, _q, s) => {
    dabs.push({ x: p.x, y: p.y, z: p.z, r: s.x, h: s.y })
  })
  if (engine.world.petals) walk(engine.world.petals.cloud.mesh, (p, _q, s) => {
    dabs.push({ x: p.x, y: p.y, z: p.z, r: Math.max(s.x, s.z), h: s.y })
  })

  // ── the tiled crowns, mark for mark ──
  const crownDabs: Dab[] = []
  walk(flora.crownMarks.mesh, (p, _q, s) => {
    crownDabs.push({ x: p.x, y: p.y, z: p.z, r: s.x, h: s.y })
  })

  return { tubes, grandTubes, balls, grandLobes, grandDabs, crownDabs, dabs, patches: flora.understorySpots() }
}
