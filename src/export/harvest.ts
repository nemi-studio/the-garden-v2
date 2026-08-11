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
import { SHADOW_LOBE_INSET } from '../world/config'
import type { Engine } from '../engine'

/** A limb, as a drawing wants one: an axis and the radius at each end. */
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
}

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
  visit: (p: Vector3, q: Quaternion, s: Vector3) => void,
  until = Number.POSITIVE_INFINITY,
): void {
  const slots = Math.min(Math.max(mesh.count, mesh.instanceMatrix.count), until)
  for (let i = 0; i < slots; i++) {
    mesh.getMatrixAt(i, _m)
    _m.decompose(_p, _q, _s)
    if (_s.x < EMPTY || _s.y < EMPTY || _s.z < EMPTY) continue
    visit(_p, _q, _s)
  }
}

/** A unit-Y tube's two ends, given its centre, orientation and scale. */
function tubeFrom(p: Vector3, q: Quaternion, s: Vector3): Tube {
  _axis.set(0, s.y / 2, 0).applyQuaternion(q)
  // `a` is the base — the wide end of the taper — because that is the end a limb grows from
  // and the end a drawing starts at.
  return {
    ax: p.x - _axis.x,
    ay: p.y - _axis.y,
    az: p.z - _axis.z,
    bx: p.x + _axis.x,
    by: p.y + _axis.y,
    bz: p.z + _axis.z,
    r0: s.x,
    r1: s.x * LIMB_TAPER,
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
  const grandBase = flora.crownShadow.mesh.instanceMatrix.count - LOBE_SLOTS_PER_TREE
  walk(flora.limbShadow.mesh, (p, q, s) => tubes.push(tubeFrom(p, q, s)))
  walk(
    flora.crownShadow.mesh,
    (p, _q, s) => {
      balls.push({
        x: p.x,
        y: p.y,
        z: p.z,
        r: s.x / SHADOW_LOBE_INSET,
        h: s.y / SHADOW_LOBE_INSET,
      })
    },
    grandBase,
  )

  // ── the landmark: its armature from its own cloud, its crown twice over ──
  walk(flora.grand.trunk.mesh, (p, q, s) => tubes.push(tubeFrom(p, q, s)))
  const grandLobes: Ball[] = flora.grand.lobes.map((l) => ({
    x: l.x,
    y: l.y,
    z: l.z,
    r: l.r,
    h: l.h,
  }))
  const grandDabs: Dab[] = []
  walk(flora.grand.marks.mesh, (p, _q, s) => {
    grandDabs.push({ x: p.x, y: p.y, z: p.z, r: s.x, h: s.y })
  })

  // ── the understory, from the render cloud ──
  walk(flora.understory.mesh, (p, _q, s) => {
    dabs.push({ x: p.x, y: p.y, z: p.z, r: s.x, h: s.y })
  })

  return { tubes, balls, grandLobes, grandDabs, dabs, patches: flora.understorySpots() }
}
