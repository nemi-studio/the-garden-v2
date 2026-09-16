/**
 * THE GARDEN ARRIVES — ground marks, three species, and groves.
 *
 * Everything here is built into camera-following TILES keyed by INTEGER TILE COORDINATE.
 * A tile's content is a pure function of that coordinate, so it is the same garden whether
 * you walk onto it from the north or the south, whether it is the first tile built or the
 * thousandth. That is what keeps LAWS §2's path independence true with content in the
 * world — there is nothing to remember, so there is nothing to get wrong.
 *
 * ── THE FIXED-ARITY RULE (a corollary of the suffix-stream law) ──────────────
 * Every per-item loop below draws the SAME NUMBER of values from its stream on every
 * iteration, whether or not the item ends up existing. The tempting version — draw a
 * position, test it against the density field, and only draw the rest if it passes — is
 * deterministic but brittle: the stream offset of item k+1 then depends on the density
 * field, so nudging a density constant silently re-rolls every mark in the world. Fixed
 * arity costs a few wasted `rng()` calls (about 5 ns each) and buys a garden whose
 * marks stay put while you tune where they grow.
 *
 * ── THREE SPECIES, NOT TWELVE ────────────────────────────────────────────────
 * A bush-scale tuft, a slender tree with a stipple crown, and a low bloom patch. v1's
 * full vocabulary is not ported; three species done at first-person quality beat twelve
 * at diorama quality, and the FP mark read is this lane's actual look question.
 */

import {
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertNodeMaterial,
  Quaternion,
  Vector3,
  type PerspectiveCamera,
} from 'three/webgpu'
import { MarkCloud } from './marks'
import { Particulate, powerLawBrightness } from './substance'
import type { Atmosphere } from './atmosphere'
import type { Timeline } from './time'
import { anchoredMarkColor, anchoredMarkColorFrom, bloomSeedFloor, bloomSeedFloorFrom, mutedBloomColor, mutedBloomColorFrom, linearOf, type LinearRgb } from './palette'
import { rngFor } from '../engine/rng'
import { heightFor } from './terrain'
import { bloomBiasAt, bloomBiasFrom, densityAt, densityFrom, groveAt, groveFrom } from './field'
import { fromWorld, grandLobes, world, type ResolvedWorld } from './garden'
import { arrivalAt, tend, tending, tendTau } from './tend'
import { LOOKDEV, hasArmature, hasFormII, hasNearField } from '../lookdev'
import { PAINTED_GARDEN } from '../vision'
import { paintedDabGeometry, paintedEnvelope, paintedGrassGeometry, paintedMassGeometry, paintedLeafGeometry } from '../render/paintedGarden'
import { paintedTree, PAINTED_LOBE_SLOTS } from './paintedRecipe'
import { HANG_DROP, HANG_REACH } from '../render/skyTreeStudy'
import { paintedEntrance, paintedCandidate, paintedExists } from './paintedPlanting'
import { WOODLAND, type WoodlandStyle } from './woodland'
import { woodlandMarkColor } from './palette'
import {
  CROWN_COVER_FLOOR,
  CROWN_DAB_COVER,
  CROWN_DAB_JITTER,
  TEND_PRE_ROLL,
  TEND_TILE_BUDGET,
  GMARK_BLADE_H,
  GMARK_BLADE_ROOT,
  GMARK_BLADE_SINK,
  GMARK_BOW_FRAC,
  GRAND_AZ_JITTER,
  GRAND_CROWN_LOBES,
  GRAND_CROWN_MARKS,
  GRAND_CROWN_Y,
  GRAND_CROWN_ZONE_FRAC,
  GRAND_CURVE_AMP,
  GRAND_DEPTH,
  GRAND_DROOP,
  GRAND_DUST,
  GRAND_LEAN_DEG,
  GRAND_LEVEL_DECAY,
  GRAND_LEVEL_TAPER,
  GRAND_LIMBS,
  GRAND_LIMB_CLUMP_R_FRAC,
  GRAND_LIMB_COVER,
  GRAND_LIMB_STATIONS,
  GRAND_QUERY_LOBES,
  GRAND_SPLITS,
  GRAND_TRUNK_FRAC,
  GRAND_TUFT_COVER,
  GRAND_TUFT_R_FRAC,
  GRAND_LUMEN_MARK_SHARE,
  GRAND_TREE_XZ,
  TREE_HEIGHT_REF,
  TREE_HEIGHT_SKEW,
  TREE_SCALE_CROWN_H,
  TREE_SCALE_CROWN_R,
  TREE_SCALE_DAB,
  TREE_LEAN,
  TREE_LEAN_HEIGHT_GAIN,
  TREE_SCALE_TRUNK_R,
  TRUNK_BOW_FRAC,
  TRUNK_BOW_HEIGHT_GAIN,
  TRUNK_BOW_S_OCTAVE,
  BRANCH_ATTACH,
  BRANCH_BOW_FRAC,
  BRANCH_H_JITTER,
  BRANCH_LEAN_DEG,
  BRANCH_MAX_PER_TREE,
  BRANCH_ONE_H,
  BRANCH_REACH_FRAC,
  BRANCH_TAPER,
  BRANCH_THREE_H,
  BRANCH_TWO_H,
  BUSH_HUE_COMPRESS,
  BUSH_LEAN,
  BUSH_LOBES,
  BUSH_LOBE_R_FRAC,
  BUSH_LOBE_SPREAD,
  CROWN_LOBES_MIN,
  CROWN_LOBE_JITTER,
  CROWN_LOBE_R_FRAC,
  CROWN_LOBE_SQUASH,
  CROWN_FLOOR_FRAC,
  SHADOW_LAYER,
  SHADOW_LOBE_INSET,
  CROWN_LIMB_LOBES,
  CROWN_LIMB_LOBE_AT,
  CROWN_LIMB_LOBE_R,
  CROWN_MARKS_FLOOR,
  CROWN_MARKS_PER_TILE,
  LOBE_SLOTS_PER_TREE,
  TREE_ROW,
  TREE_LOBE_STRIDE,
  TREE_LIMB_SLOTS,
  TREE_TABLE_HEAD,
  CROWN_SATELLITE_SPREAD,
  CROWN_SPREAD,
  FLOWERS_PER_PATCH,
  FLOWER_FILAMENTS,
  FLOWER_FILAMENT_MARKS,
  FLOWER_FILAMENT_RISE,
  FLOWER_FILAMENT_SLOTS,
  FLOWER_FILAMENT_TIP_FRAC,
  FLOWER_HEAD_MARKS,
  FLOWER_HEAD_R_BY_SPECIES,
  FLOWER_HEAD_SQUASH,
  FLOWER_LEAN_MAX,
  FLOWER_ORB_DOME,
  FLOWER_ORB_FRAC,
  FLOWER_ORB_SQUASH,
  FLOWER_PETALS_BY_SPECIES,
  FLOWER_PETAL_FLOAT,
  FLOWER_PETAL_JITTER,
  FLOWER_PETAL_LEN,
  FLOWER_PETAL_LIFT,
  FLOWER_PETAL_MIX,
  FLOWER_PETAL_MUTE,
  FLOWER_PETAL_VALUE_JITTER,
  FLOWER_PETAL_SHAPE,
  FLOWER_PETAL_SHOULDER,
  FLOWER_PETAL_AT,
  FLOWER_PETAL_MARKS,
  FLOWER_PETAL_SLOTS,
  FLOWER_PETAL_SPREAD,
  FLOWER_PETAL_THICK,
  FLOWER_PETAL_WIDTH,
  FLOWER_PITCH_BY_SPECIES,
  FLOWER_PITCH_JITTER_DEG,
  FLOWER_SPACING_JITTER_DEG,
  FLOWER_SCALE,
  FLOWER_SPECIES,
  FLOWER_SPECIES_WEIGHTS,
  FLOWER_STEM_BOW,
  FLOWER_STEM_H_BY_SPECIES,
  FLOWER_STEM_MARKS,
  FLOWER_STEM_LIFT,
  FLOWER_STEM_R,
  NEAR_CROWN_BAND,
  NEAR_CROWN_CORE_SIZE,
  NEAR_CROWN_MARKS,
  NEAR_CROWN_R,
  NEAR_CROWN_RIM_SIZE,
  NEAR_PER_TILE,
  NEAR_TILE,
  NEAR_TILES,
  NEAR_TREES_PER_TILE,
  tileFieldRadius,
} from './config'
import {
  ANCHOR_SHARE_BLOOM,
  ANCHOR_SHARE_FOLIAGE,
  ANCHOR_SHARE_GROUND,
  BLOOM_MARKS,
  BLOOM_MARK_SIZE,
  BLOOM_FEATHER,
  BLOOM_FROM_COVER,
  BLOOM_MAX_PER_TILE,
  BLOOM_RADIUS,
  CANOPY_DUST_BRIGHT,
  CANOPY_DUST_GAIN,
  CANOPY_DUST_PER_TREE,
  CANOPY_DUST_SIZE,
  CANOPY_DUST_SPREAD,
  CROWN_FEATHER_CORE,
  CROWN_FEATHER_RIM,
  EMBER_GAIN_BLOOM,
  EMBER_GAIN_FOLIAGE,
  EMBER_LUMA_CAP,
  EMBER_LUMA_CAP_LUMINOUS,
  LUMEN_BLOOM_SHARE,
  LUMEN_CROWN_MARK_SHARE,
  LUMEN_CROWN_SHARE,
  LUMEN_EMBER_GAIN,
  FLORA_FADE_BAND,
  FLORA_PER_TILE,
  FLORA_TILE,
  FLORA_TILES,
  GMARK_FADE_BAND,
  GMARK_FEATHER,
  GMARK_HUE_COMPRESS,
  GMARK_PER_TILE,
  GMARK_SIZE,
  GMARK_SQUASH,
  GMARK_TILE,
  GMARK_TILES,
  CROWN_HUE_COMPRESS,
  TREE_CROWN_CORE_SIZE,
  TREE_CROWN_H,
  TREE_CROWN_MARKS,
  TREE_CROWN_RIM_SIZE,
  TREE_CROWN_R,
  TREE_HEIGHT,
  TREE_CELL,
  TREE_CELLS,
  TREE_CELL_JITTER,
  TREE_MAX_PER_TILE,
  TREE_TRUNK_R,
  TRUNKS_PER_TILE,
  TRUNK_HEX,
  PAINTED_TRUNK_HEX,
  TUFT_FEATHER,
  TUFT_HEIGHT,
  TUFT_MARKS,
  TUFT_MARK_SIZE,
  TUFT_MAX_PER_TILE,
  TUFT_RADIUS,
} from './config'

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)
const TRUNK_ALBEDO: LinearRgb = linearOf(PAINTED_GARDEN ? PAINTED_TRUNK_HEX : TRUNK_HEX)
const WOODLAND_BARK: readonly LinearRgb[] = [TRUNK_ALBEDO, linearOf('#b8bcb1'), linearOf('#625f51'), linearOf('#695646'), linearOf('#737975')]

/**
 * The trunk primitive. Five radial segments, open-ended: a trunk seen at 1.6 m needs a
 * silhouette and nothing else. Unit height, scaled by the instance matrix.
 *
 * PHASE 2.6 ADDED THE HEIGHT SEGMENTS, and the reason is the whole lesson of the trunk
 * bow. Phase 2's cylinder had ONE, so its only vertices were the two end rings — which is
 * exactly where a belly-bow is zero by construction. The bow computed correctly, uploaded
 * correctly, and displaced nothing, because there was nothing between the ends to
 * displace. A VERTEX-STAGE BEND NEEDS VERTICES TO BEND.
 *
 * FOURTEEN rings, not seven, and the difference is only visible at 1:1: at seven the bend
 * is a legible polyline, with a kink at every ring on the trunks carrying the top of the
 * amplitude range. Fourteen reads as a curve. It costs 130 triangles on a mesh drawn 451
 * times — 59,000 in a scene of 3.3 million, which is the cheapest decision in this pass.
 */
const TRUNK_SEGMENTS = 14
const trunkGeometry = (): CylinderGeometry => {
  const g = new CylinderGeometry(0.55, 1, 1, PAINTED_GARDEN ? 9 : 5, TRUNK_SEGMENTS, true)
  if (PAINTED_GARDEN) {
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i))
      const ring = 1 + 0.045 * Math.sin(y * 19 + a * 2) + 0.025 * Math.sin(y * 37 - a * 3)
      p.setXYZ(i, p.getX(i) * ring, y, p.getZ(i) * ring)
    }
    g.computeVertexNormals()
  }
  return g
}

/**
 * MEAN DAB RADIUS for a crown whose core/rim sizes are these. Uniform-in-volume placement
 * makes the radial coordinate satisfy `rad³ ~ U`, so `E[rad^1.5] = E[√U] = 2/3` — the
 * expected value of the exact exponent the size ramp uses. It is derived rather than
 * measured so that moving `TREE_CROWN_CORE_SIZE` moves the derived crown count with it,
 * which is the whole point of deriving the count at all.
 */
const meanDabRadius = (core: number, rim: number): number => core + (rim - core) * (2 / 3)

/**
 * THE DERIVED CROWN COUNT (Phase 2.6 §2). The number of dabs whose projected areas sum to
 * `CROWN_DAB_COVER` times the crown's own silhouette ellipse, jittered by the draw that
 * used to BE the count.
 */
function crownMarkCount(
  crownR: number,
  crownH: number,
  meanDab: number,
  jitterU: number,
  band: [number, number] = TREE_CROWN_MARKS,
  cover: number = CROWN_DAB_COVER,
): number {
  const n = (cover * (crownR * crownH)) / (meanDab * meanDab)
  const jitter = 1 - CROWN_DAB_JITTER + 2 * CROWN_DAB_JITTER * jitterU
  return clamp(Math.round(n * jitter), band[0], band[1])
}

/**
 * ── AND THE FLOOR WAS NOT ENOUGH · THE TILE THINS AS ONE ─────────────────────
 *
 * `grantCrown` is FIRST-COME, and the comment above it promises something first-come cannot
 * deliver: *"the crowns in an unusually crowded tile all get lighter together."* They do not.
 * Walk the arithmetic on a 24,000-slot tile whose trees each want 9,000 — tree 0 takes 9,000,
 * tree 1 takes 9,000, tree 2 gets what is left over the reservation, and **every tree after
 * that gets exactly `CROWN_MARKS_FLOOR`**. 260 dabs on a crown 8 m across is not a thinner
 * crown; it is a bare armature with a few specks on it, and the walking frame showed three of
 * them standing beside two full ones.
 *
 * So the floor stopped the bald tree and produced the wisp instead — the same object one step
 * along, and still an object that reads as broken rather than as distant.
 *
 * The fix is to decide the SHARE before spending any of it: total what the tile's trees want,
 * and if that exceeds the budget, scale every one of them by the same factor. A crowded tile
 * then differs from a sparse one in COVERAGE — uniformly, across every crown in it — which is
 * a difference the eye reads as density rather than as damage, and which is what LAWS §12's
 * legible-failure clause is asking for.
 *
 * It costs a pass over the tile's tree slots that writes nothing, which is why `buildTile` now
 * computes every crown's want before it fills any of them.
 */
function shareCrown(wants: Float64Array, count: number, budget: number): number {
  let total = 0
  for (let i = 0; i < count; i++) total += wants[i]
  return total <= budget || total <= 0 ? 1 : budget / total
}

/**
 * ── THE CANOPY LANE · A TREE IS FULL OR IT ISN'T PLANTED ─────────────────────
 *
 * Calvin's rule, and `shareCrown` above is what it replaces.
 *
 * Sharing was already the second answer. The first was first-come, which gave the last trees
 * in a crowded tile a floor's worth of specks; sharing made them thin TOGETHER, which reads as
 * density rather than damage and was the right fix for the failure in front of it. What it
 * cannot do is stop. There is no share so small that sharing refuses it, so a tile that wanted
 * five times its budget rendered five times its budget's worth of trees at a fifth of their
 * coverage — **measured at 0.50 realised coverage against a target of 2.6, over 97.1% of the
 * garden.** Every one of those trees was a tree the tile could not afford, and the picture said
 * so in the only way it could: threadbare.
 *
 * So the tile plants what it can PAY for. `floor` is the smallest share a crown may render at
 * and still read as a mass — 1.45 / 2.60, the bottom of the sweep `CROWN_DAB_COVER` was chosen
 * from — and the rule is that no planted tree is ever below it. Candidates are dropped until
 * the rest clear it, and then the survivors share what is left exactly as before, so a crowded
 * tile still differs from an empty one in coverage; it just differs between 1.45 and 2.60
 * instead of between 0.38 and 2.60.
 *
 * ── WHICH ONE GOES · THE MOST MARGINAL ──────────────────────────────────────
 * `margin` is the candidate's own ACCEPTANCE draw — the number that was compared against the
 * grove's weight to decide it was there at all. A tree deep in a grove cleared its threshold
 * with room to spare; one on the grove's edge only just did. So the tile gives up its most
 * marginal candidates first, which is the same rule that put them there, applied harder.
 *
 * Three orders were rejected, and each for a reason worth keeping:
 *
 *   · **Slot order.** A slot IS a lattice cell now, so dropping by slot drops the same corner
 *     of every tile in the world and prints a 26 m grid across the garden.
 *   · **Cheapest first.** Measured: it took the realised median height from 6.0 m to 8.8 m,
 *     because the cheapest crown is the smallest tree. It plants the most trees per mark and it
 *     does it by deleting the understory wherever the ground is crowded — which quietly
 *     replaces the height distribution Phase 2.6 §3 designed with a different one.
 *   · **A fresh seeded draw.** Correct, and it costs a new suffix stream (LAWS §3) to decide
 *     something the stream already decided. `accept` is drawn, uniform, independent of size,
 *     and independent of which cell the candidate stands in.
 *
 * Mutates `wants` — a dropped candidate is written to 0, which is how `buildTile` knows to
 * retract it. Returns the share the survivors are filled at.
 */
function plantWhatFits(
  wants: Float64Array,
  margin: Float64Array,
  count: number,
  budget: number,
  floor: number,
): number {
  let total = 0
  let living = 0
  for (let i = 0; i < count; i++) {
    if (wants[i] <= 0) continue
    total += wants[i]
    living++
  }
  if (living === 0) return 1
  // `living > 1` is not a special case for its own sake: one candidate can always be paid, because
  // `TREE_CROWN_MARKS[1]` clamps a single crown below the tile budget. It is there so that no
  // arithmetic anywhere in here can empty a tile that has a tree in it.
  while (living > 1 && total * floor > budget) {
    let worst = -1
    for (let i = 0; i < count; i++) {
      if (wants[i] <= 0) continue
      if (worst < 0 || margin[i] > margin[worst]) worst = i
    }
    total -= wants[worst]
    wants[worst] = 0
    living--
  }
  return total <= budget ? 1 : budget / total
}

/** The count a tree actually gets: its share, floored where the tile can afford a floor for
 *  everyone, and never more than it asked for. */
function shareOf(want: number, scale: number, living: number, budget: number): number {
  if (want <= 0) return 0
  const scaled = Math.round(want * scale)
  const floorAffordable = living * CROWN_MARKS_FLOOR <= budget
  return Math.min(want, floorAffordable ? Math.max(CROWN_MARKS_FLOOR, scaled) : scaled)
}

// ── THE FORM LANE · THE BRANCH ARMATURE ───────────────────────────────────────

/**
 * One limb: a bowed cylinder from a point on its parent's centreline to a tip that a crown
 * lobe sits on. The trunk is limb 0 of every tree and is built by the same code, so "does the
 * leader taper and bow like a branch" is not a question this file can answer two ways.
 */
export interface Limb {
  /** Instance placement — the cylinder is unit-height along +Y and centred on its own body. */
  x: number
  y: number
  z: number
  radius: number
  length: number
  /** Euler XYZ, as `MarkCloud.set` takes them. See `limbEuler`. */
  rotX: number
  rotY: number
  rotZ: number
  bowX: number
  bowZ: number
  /** Where this limb ends — the point its lobe sits on (v1's TERMINATION LAW). */
  tipX: number
  tipY: number
  tipZ: number
}

/** A crown lobe: an ellipsoid of dabs. `w` is its silhouette area, which is what the mark
 *  budget is divided by — a stipple's read is coverage, so the lobe showing the most sky
 *  behind it gets the most dabs (the same rule the grand tree has used since Phase 2.6). */
export interface Lobe {
  style?: WoodlandStyle
  /** Entrance leaf coverage; retains every slot and draw, changes the printed footprint. */
  printScale?: number
  x: number
  y: number
  z: number
  r: number
  h: number
  w: number
  /** Painted lobes retain each dimension and orientation all the way to the near field. */
  d?: number
  phase?: number
  hue?: number
  light?: number
  blossom?: boolean
}

export interface Armature {
  limbs: Limb[]
  lobes: Lobe[]
  /** The REALISED crown envelope — centre and semi-axes of what the lobes actually occupy.
   *  This, and never the nominal `crownR`/`crownH`, is what goes into `crowns[]` and what the
   *  mark budget is computed from: a query surface that described the ellipsoid the crown
   *  used to be would aim the vault shot at a tree that is no longer there (LAWS §7). */
  cx: number
  cy: number
  cz: number
  cr: number
  ch: number
  branches: number
}

/**
 * The euler triple that points a unit-Y primitive along (sinφ·cosψ, cosφ, sinφ·sinψ).
 *
 * `MarkCloud.set` composes with order XYZ, i.e. `M = Rx·Ry·Rz`. Applying that to +Y with
 * `rx = 0` gives `(−sin rz·cos ry, cos rz, sin rz·sin ry)`, so `rz` IS the tilt from vertical
 * and `ry = π − ψ` supplies the azimuth. Derived rather than fitted, because a rotation that
 * is nearly right reads as a tree whose limbs all lean the same way.
 */
function limbEuler(tiltFromUp: number, azimuth: number): [number, number, number] {
  return [0, Math.PI - azimuth, tiltFromUp]
}

/** The trunk bow's shape at fraction `a` of the primitive's own axis — the SAME expression
 *  the vertex stage applies (`marks.ts`, `belly`). Duplicated here on purpose and only here:
 *  a branch has to leave the trunk AT the trunk, and a base computed against a straight line
 *  would float off a bowed bole by up to its own amplitude. */
const bellyAt = (a: number): number => Math.sin(a * Math.PI) + TRUNK_BOW_S_OCTAVE * Math.sin(2 * a * Math.PI)

/** Draws the `treeArm` stream makes per TREE SLOT, existing or not. FIXED ARITY (LAWS §12):
 *  1 fork + 6 per branch slot + 5 per lobe slot. */
/** Re-exported so `harvest.ts` and the crown-shadow arithmetic keep one import site. The
 *  definition is in `config.ts`, beside the row width it has to agree with. */
export { LOBE_SLOTS_PER_TREE }

export const ARM_DRAWS_PER_TREE = 1 + 6 * BRANCH_MAX_PER_TREE + 5 * (CROWN_LOBES_MIN + BRANCH_MAX_PER_TREE * (1 + CROWN_LIMB_LOBES))

/** Trunk-cloud slots a tree occupies: the leader plus its branch capacity. A slot a sapling
 *  does not use is hidden, never reassigned — slot identity has to survive a tree changing
 *  shape across a revision or the transition would swap two limbs mid-flight. */
export const LIMBS_PER_TREE = TREE_LIMB_SLOTS

/** v1's constant, and it is here for v1's reason: a spiral phyllotaxis never lines up with
 *  itself, so a five-petal head and an eight-petal head are recognisably different objects
 *  rather than the same object at two densities. */
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

const paintNormal = new Vector3(), paintPosition = new Vector3(), paintUp = new Vector3(0, 1, 0)
const paintRotation = new Quaternion(), paintTwist = new Quaternion(), paintEuler = new Euler()

function paintedColour(lobe: Lobe, sat: number, light: number, from = false) {
  if (lobe.style && !lobe.blossom) return woodlandMarkColor(lobe.style, lobe.hue ?? .23, sat, light, from)
  const floor = from ? bloomSeedFloorFrom() : bloomSeedFloor()
  const hue = lobe.blossom ? floor + (1 - floor) * 0.92 : floor * (lobe.hue ?? 0.23)
  const colour = lobe.blossom ? (from ? mutedBloomColorFrom : mutedBloomColor)
    : (from ? anchoredMarkColorFrom : anchoredMarkColor)
  return colour(hue, lobe.blossom ? sat : sat * 0.30, lobe.blossom ? light : light * 0.91)
}

/** The study's surface leaves and six-leaf hanging sprays, in the existing dab budget.
 * The sprig stream is keyed per lobe/group; coarse and near fields share that identity. */
function paintedTouch(l: Lobe, k: number, u: number, v: number, w: number, sizeU: number, rot: number) {
  const profile = WOODLAND[l.style ?? 0]
  const fringe = k % 20 >= 14, phase = l.phase ?? 0, d = l.d ?? l.r
  let y = 2 * v - 1, theta = u * Math.PI * 2, drop = 0, side = 0, f = 0
  if (fringe) {
    const r = rngFor(`${world().seed}:painted:v2:fringe:${l.x}:${l.y}:${l.z}:${Math.floor(k / 20)}`)
    y = -0.08 - r() * 0.88; theta = r() * Math.PI * 2
    drop = (0.45 + r() * 1.25) * (l.blossom ? 0.28 : profile.hang) * HANG_DROP
    f = (k % 20 - 13) / 6; side = k % 2 ? 1 : -1
  }
  const radial = Math.sqrt(1 - y * y), dx = Math.cos(theta) * radial, dz = Math.sin(theta) * radial
  const envelope = paintedEnvelope(dx, y, dz)
  paintPosition.set(dx * l.r * envelope, y * l.h * envelope, dz * d * envelope)
  paintNormal.set(dx / l.r, y / l.h, dz / d).normalize()
  if (fringe) {
    const direction = theta + Math.sin(phase) * 0.45
    paintPosition.x += Math.cos(direction) * (f * 0.32 + side * 0.12) * HANG_REACH
    paintPosition.y -= drop * f
    paintPosition.z += Math.sin(direction) * (f * 0.32 + side * 0.12) * HANG_REACH
    paintRotation.setFromEuler(paintEuler.set(0.85 + f * 0.3, direction + side * 0.5, side * 0.25))
  } else {
    paintPosition.addScaledVector(paintNormal, 0.015 + w * 0.11)
    paintRotation.setFromUnitVectors(paintUp, paintNormal)
    paintRotation.multiply(paintTwist.setFromAxisAngle(paintUp, Math.sin(dx * 3 + phase) * 0.65 + (rot - 0.5) * 0.6))
  }
  paintPosition.applyAxisAngle(paintUp, phase)
  paintPosition.x += l.x; paintPosition.y += l.y; paintPosition.z += l.z
  paintRotation.premultiply(paintTwist.setFromAxisAngle(paintUp, phase))
  paintEuler.setFromQuaternion(paintRotation, 'XYZ')
  const length = (0.10 + sizeU * 0.075) * (fringe ? 1 - f * 0.35 : 1) * (l.printScale ?? 1)
  return { x: paintPosition.x, y: paintPosition.y, z: paintPosition.z,
    rx: paintEuler.x, ry: paintEuler.y, rz: paintEuler.z,
    sx: length * (fringe ? 0.54 : 0.66) * profile.leafWidth, sy: length * (fringe ? 0.24 : 0.35), sz: length * (fringe ? 1.6 : 1.3) * profile.leafLength,
    light: Math.min(1, (l.light ?? 0.8) + 0.17 + y * 0.12) }
}

/**
 * FILL A SET OF LOBES WITH `n` DABS, weighted by silhouette area.
 *
 * One function for both crown fields, because "the coarse crown and the fine crown are the
 * same tree at two grains" has to be true in the code and not just in the comment: if the far
 * field and the near field placed their dabs by two different rules, the handover would be a
 * cross-fade between two different trees and the seam would be visible exactly where the
 * cross-fade is supposed to hide it.
 *
 * Returns the next free slot. Draw order per dab is LAW: `u, v, w, size, rotation` from
 * `dab`, `hue, sat, light, anchor` from `dabCol`.
 */
function fillCrown(
  cloud: MarkCloud,
  from: number,
  end: number,
  lobes: Lobe[],
  n: number,
  coreSize: number,
  rimSize: number,
  dab: () => number,
  dabCol: () => number,
  lumenShare: number,
  diffColour: boolean,
  pairInfo: { a0: number; a1: number; order: number } | null,
): number {
  let slot = from
  let weight = 0
  for (const l of lobes) weight += l.w
  if (weight <= 0) return slot
  let written = 0
  for (let li = 0; li < lobes.length; li++) {
    const lobe = lobes[li]
    // The last lobe takes the remainder, so rounding never loses or gains a dab.
    const share =
      li === lobes.length - 1 ? n - written : Math.min(n - written, Math.round((n * lobe.w) / weight))
    for (let k = 0; k < share; k++) {
      const u = dab()
      const v = dab()
      const ww = dab()
      const sU = dab()
      const rotU = dab()
      const hueU = dabCol()
      const satU = dabCol()
      const lightU = dabCol()
      const anchorU = dabCol()
      if (slot >= end) continue
      if (PAINTED_GARDEN) {
        const p = paintedTouch(lobe, k, u, v, ww, sU, rotU), s = slot++
        const cc = paintedColour(lobe, 0.25 + satU * 0.45, Math.min(1, p.light + lightU * 0.09))
        const cf = diffColour ? paintedColour(lobe, 0.25 + satU * 0.45, Math.min(1, p.light + lightU * 0.09), true) : cc
        cloud.set(s, p.x, p.y, p.z, p.sx, p.sy, p.sz, p.rx, p.ry, p.rz, cf.linear, 0)
        if (pairInfo) cloud.setPair(s, pairInfo.a0, pairInfo.a1, pairInfo.order, cc.linear)
        cloud.setWoodland(s, lobe.style ?? 0)
        written++
        continue
      }
      // Uniform-ish inside an ellipsoid: cube-rooted radius keeps a lobe a MASS rather than
      // a shell, which is what makes a stipple read as foliage.
      let rad = Math.cbrt(ww)
      const theta = u * Math.PI * 2
      const phi = Math.acos(2 * v - 1)
      const sp = Math.sin(phi)
      if (PAINTED_GARDEN) rad = paintedEnvelope(sp * Math.cos(theta), Math.cos(phi), sp * Math.sin(theta))
        * (0.97 + ww * 0.09)
      const size = PAINTED_GARDEN ? (0.06 + sU * 0.045) : lerp(coreSize, rimSize, Math.pow(rad, 1.5)) * (0.7 + 0.6 * sU)
      const hue = PAINTED_GARDEN ? 0.12 + hueU * 0.42 : hueU * CROWN_HUE_COMPRESS
      const light = PAINTED_GARDEN ? 0.82 + lightU * 0.18 : lightU
      const cc = anchoredMarkColor(hue, satU, light)
      const cFrom = diffColour ? anchoredMarkColorFrom(hue, satU, light) : cc
      const lit = anchorU < (cc.bloom ? ANCHOR_SHARE_BLOOM : ANCHOR_SHARE_FOLIAGE)
      // Inside a luminous crown the share is much larger and the cap is the higher one.
      // Still not every dab: v1's law is that the glow must be made of DISCRETE LIT MARKS.
      const lumenMark = anchorU < lumenShare
      const ember = lumenMark
        ? LUMEN_EMBER_GAIN
        : lit
          ? cc.bloom
            ? EMBER_GAIN_BLOOM
            : EMBER_GAIN_FOLIAGE
          : 0
      const s = slot++
      written++
      cloud.set(
        s,
        lobe.x + lobe.r * rad * sp * Math.cos(theta),
        lobe.y + lobe.h * rad * Math.cos(phi),
        lobe.z + lobe.r * rad * sp * Math.sin(theta),
        size,
        size * (PAINTED_GARDEN ? 0.32 : 0.82),
        size,
        PAINTED_GARDEN ? phi : rotU * 3,
        PAINTED_GARDEN ? theta : rotU * 6,
        PAINTED_GARDEN ? (rotU - 0.5) * 0.6 : rotU * 2,
        cFrom.linear,
        ember,
        // THE HYBRID, in one line: the same radial position that already decides how big
        // this dab is decides whether it is mass or silhouette.
        lerp(CROWN_FEATHER_CORE, CROWN_FEATHER_RIM, Math.pow(rad, 1.5)),
        lumenMark ? EMBER_LUMA_CAP_LUMINOUS : EMBER_LUMA_CAP,
      )
      if (pairInfo) cloud.setPair(s, pairInfo.a0, pairInfo.a1, pairInfo.order, cc.linear)
    }
    if (written >= n) break
  }
  return slot
}

function massCloud(name: string, capacity: number, fadeRadius: number, fadeBand: number): MarkCloud {
  const cloud = new MarkCloud({ name, capacity, fadeRadius, fadeBand,
    geometry: paintedMassGeometry(), paintedKind: 'mass', woodland: true, pair: true })
  for (let i = 0; i < capacity; i++) cloud.hide(i)
  return cloud
}

/** Read the same measured lobe in both crown fields. Original rows keep their old layout. */
function treeLobe(table: Float32Array, row: number, k: number, printScale = 1, style: WoodlandStyle = 0): Lobe {
  const o = row + TREE_TABLE_HEAD + k * TREE_LOBE_STRIDE, r = table[o + 3]
  const h = PAINTED_GARDEN ? table[o + 4] : r * (table[row + T_CH] / Math.max(1e-4, table[row + T_CROWN_R]))
  return { x: table[o], y: table[o + 1], z: table[o + 2], r, h, w: r * h,
    ...(PAINTED_GARDEN ? { d: table[o + 5], phase: table[o + 6], hue: table[o + 7], light: table[o + 8], blossom: !!table[o + 9], printScale, style } : {}) }
}

/** Body colours have their own stream; no draw is inserted into historical recipes. */
function writeMasses(cloud: MarkCloud, base: number, capacity: number, lobes: readonly Lobe[],
  key: string, a0: number, a1: number, order: number, diffColour: boolean): void {
  const r = rngFor(key)
  for (let i = 0; i < capacity; i++) {
    const lobe = lobes[i], slot = base + i
    if (!lobe) { cloud.hide(slot); continue }
    r() // Retain the first integration's mass-colour stream arity.
    const sat = 0.24 + r() * 0.3, light = 0.77 + r() * 0.14
    const c = paintedColour(lobe, sat, lobe.blossom ? 0.78 : lobe.light ?? light)
    const from = diffColour ? paintedColour(lobe, sat, lobe.blossom ? 0.78 : lobe.light ?? light, true) : c
    cloud.set(slot, lobe.x, lobe.y, lobe.z, lobe.r * 0.95, lobe.h * 0.95, (lobe.d ?? lobe.r) * 0.95,
      0, lobe.phase ?? 0, 0, from.linear, 0, 0.8)
    cloud.setPair(slot, a0, a1, order, c.linear)
    cloud.setWoodland(slot, lobe.style ?? 0)
  }
}

export interface TreeSpec {
  x: number
  z: number
  gy: number
  height: number
  paintedIdentity?: string
  paintedHabit?: 'open' | 'pendant'
  paintedStyle?: WoodlandStyle
  blossom?: boolean
  trunkH: number
  trunkR: number
  crownR: number
  crownH: number
  leanX: number
  leanZ: number
  /** The trunk's own bow, already resolved — the armature needs it to find its own base. */
  trunkBowX: number
  trunkBowZ: number
}

/**
 * THE TREE'S ARCHITECTURE, from one stream, at fixed arity.
 *
 * Reads `arm` exactly `ARM_DRAWS_PER_TREE` times whatever it decides, so a tree that turns
 * out to be a sapling does not shift the tree after it. Returns the trunk as limb 0 followed
 * by its branches, and the lobes those limbs carry.
 *
 * ── WHO FORKS ────────────────────────────────────────────────────────────────
 * A threshold on HEIGHT with a seeded jitter, not a free draw. A grove where every tree forks
 * is exactly as uniform as one where none does, and the brief asks for the small ones to stay
 * single-stem — so the architecture has to be a consequence of the size hierarchy Phase 2.6
 * already built, rather than a second independent lottery laid over it.
 */
export function treeArmature(arm: () => number, t: TreeSpec): Armature {
  if (PAINTED_GARDEN) {
    // Discharge the historical tile stream before using the painted tree's own identity.
    for (let k = 0; k < ARM_DRAWS_PER_TREE; k++) arm()
    return paintedTree({ x: t.x, z: t.z, height: t.height, width: t.crownR,
      seed: t.paintedIdentity ?? `${world().seed}:${t.x}:${t.z}`, blossom: t.blossom, habit: t.paintedHabit, style: t.paintedStyle }, heightFor)
  }
  const forkU = arm()
  const jitter = 1 + (forkU - 0.5) * 2 * BRANCH_H_JITTER
  // FORM II adds a third rung. Same shape of rule — a threshold on HEIGHT with a seeded jitter,
  // never a free draw — because the architecture has to be a consequence of the size hierarchy
  // rather than a second lottery laid over it.
  const branches =
    t.height < BRANCH_ONE_H * jitter
      ? 0
      : t.height < BRANCH_TWO_H * jitter
        ? 1
        : t.height < BRANCH_THREE_H * jitter
          ? Math.min(2, BRANCH_MAX_PER_TREE)
          : BRANCH_MAX_PER_TREE

  // ── limb 0 · the leader ──
  const topX = t.x + t.leanX * t.trunkH
  const topY = t.gy + t.trunkH
  const topZ = t.z + t.leanZ * t.trunkH
  const limbs: Limb[] = [
    {
      x: t.x + (t.leanX * t.trunkH) / 2,
      y: t.gy + t.trunkH / 2,
      z: t.z + (t.leanZ * t.trunkH) / 2,
      radius: t.trunkR,
      length: t.trunkH,
      rotX: t.leanZ,
      rotY: 0,
      rotZ: -t.leanX,
      bowX: t.trunkBowX,
      bowZ: t.trunkBowZ,
      tipX: topX,
      tipY: topY,
      tipZ: topZ,
    },
  ]

  // ── the branches ──
  // The azimuths are spread by an even share of the circle plus a jitter, so two limbs never
  // leave on the same bearing — which is the one arrangement that reads as a Y rather than as
  // a tree.
  const stems: Array<{ bx: number; by: number; bz: number; tx: number; ty: number; tz: number; bowX: number; bowZ: number }> = []
  for (let k = 0; k < BRANCH_MAX_PER_TREE; k++) {
    const attachU = arm()
    const leanU = arm()
    const reachU = arm()
    const azU = arm()
    const bowU = arm()
    const bowAzU = arm()
    if (k >= branches) continue

    const f = lerp(BRANCH_ATTACH[0], BRANCH_ATTACH[1], attachU)
    // ON the bowed centreline, not on the straight line through its ends.
    const bowS = bellyAt(f)
    const bx = t.x + t.leanX * t.trunkH * f + t.trunkBowX * bowS
    const by = t.gy + t.trunkH * f
    const bz = t.z + t.leanZ * t.trunkH * f + t.trunkBowZ * bowS

    const tilt = (lerp(BRANCH_LEAN_DEG[0], BRANCH_LEAN_DEG[1], leanU) * Math.PI) / 180
    const az = (k / Math.max(1, branches)) * Math.PI * 2 + (azU - 0.5) * 1.9
    // LENGTH IS SOLVED FROM THE REACH, not drawn: the limb's job is to carry a lobe to a
    // place in the crown, so a shallow limb comes out long and a steep one short.
    const reach = lerp(BRANCH_REACH_FRAC[0], BRANCH_REACH_FRAC[1], reachU) * t.crownR * CROWN_SPREAD
    const length = reach / Math.max(0.2, Math.sin(tilt))
    const dx = Math.sin(tilt) * Math.cos(az)
    const dy = Math.cos(tilt)
    const dz = Math.sin(tilt) * Math.sin(az)
    const tipX = bx + dx * length
    const tipY = by + dy * length
    const tipZ = bz + dz * length
    const [rotX, rotY, rotZ] = limbEuler(tilt, az)
    const amp = lerp(BRANCH_BOW_FRAC[0], BRANCH_BOW_FRAC[1], bowU) * length
    const bowAz = bowAzU * Math.PI * 2
    limbs.push({
      x: (bx + tipX) / 2,
      y: (by + tipY) / 2,
      z: (bz + tipZ) / 2,
      radius: t.trunkR * BRANCH_TAPER,
      length,
      rotX,
      rotY,
      rotZ,
      bowX: Math.cos(bowAz) * amp,
      bowZ: Math.sin(bowAz) * amp,
      tipX,
      tipY,
      tipZ,
    })
    stems.push({ bx, by, bz, tx: tipX, ty: tipY, tz: tipZ, bowX: Math.cos(bowAz) * amp, bowZ: Math.sin(bowAz) * amp })
  }

  // ── the lobes ──
  // Slot 0 is the leader's; slots 1..branches sit on the branch tips; the rest are satellites
  // ringing the axis. Fixed arity over `CROWN_LOBES_MIN + BRANCH_MAX_PER_TREE` slots, and the
  // ones a sapling does not use are drawn for and discarded.
  const lobes: Lobe[] = []
  const limbLobes = branches * CROWN_LIMB_LOBES
  const nLobes = CROWN_LOBES_MIN + branches + limbLobes
  for (let i = 0; i < LOBE_SLOTS_PER_TREE; i++) {
    const jU = arm()
    const sqU = arm()
    const spU = arm()
    const azU = arm()
    const yU = arm()
    if (i >= nLobes) continue

    // A MID-LIMB lobe is smaller than the tip lobe it shares a branch with — see
    // `CROWN_LIMB_LOBE_R`. Decided before the radius is drawn so the jitter still applies to it.
    const onLimb = i > branches && i <= branches + limbLobes
    const r =
      t.crownR *
      CROWN_LOBE_R_FRAC *
      lerp(1 - CROWN_LOBE_JITTER, 1 + CROWN_LOBE_JITTER, jU) *
      (onLimb ? CROWN_LIMB_LOBE_R : 1)
    const h = r * lerp(CROWN_LOBE_SQUASH[0], CROWN_LOBE_SQUASH[1], sqU)
    let lx: number
    let ly: number
    let lz: number
    if (i === 0) {
      // THE LEADER'S LOBE, seated so the trunk enters the cloud rather than wearing it as a
      // hat — v1's CROWN_SEAT_DEPTH, and one of the three things V1-FORM finds v1's tree
      // reading as a tree on.
      lx = topX
      ly = topY + 0.3 * r
      lz = topZ
    } else if (i <= branches) {
      const stem = stems[i - 1]
      lx = stem.tx
      ly = stem.ty
      lz = stem.tz
    } else if (onLimb) {
      // ON the limb, at `CROWN_LIMB_LOBE_AT` of its length — and ON ITS BOWED CENTRELINE, not
      // on the straight line through its ends, for the same reason a branch leaves the trunk at
      // the trunk: a clump computed against the chord floats off a curved limb by up to the
      // limb's own bow amplitude.
      const stem = stems[(i - branches - 1) % Math.max(1, branches)]
      const f = CROWN_LIMB_LOBE_AT
      const bowS = bellyAt(f)
      lx = stem.bx + (stem.tx - stem.bx) * f + stem.bowX * bowS
      ly = stem.by + (stem.ty - stem.by) * f
      lz = stem.bz + (stem.tz - stem.bz) * f + stem.bowZ * bowS
    } else {
      const spread = lerp(CROWN_SATELLITE_SPREAD[0], CROWN_SATELLITE_SPREAD[1], spU) * t.crownR * CROWN_SPREAD
      const az = azU * Math.PI * 2
      lx = topX + Math.cos(az) * spread
      ly = topY + (yU - 0.5) * 1.4 * t.crownH
      lz = topZ + Math.sin(az) * spread
      if (LOOKDEV.crownGrouping === 'branch' && hasFormII()) {
        // Group the EXISTING satellites around the leader and branch tips instead of
        // scattering each on an independent bearing. This leaves quieter sectors between
        // branch groups without thinning their dabs. All five draws above are still consumed
        // in their original order; no new random property, slot, or GPU deformation.
        // The realised envelope below remains authoritative for budgeting and queries,
        // and these same lobe centres reach the crown shadow and CPU export harvest.
        const group = (i - branches - limbLobes - 1) % (branches + 1)
        const stem = group > 0 ? stems[group - 1] : null
        const bearing = stem
          ? Math.atan2(stem.tz - topZ, stem.tx - topX)
          : forkU * Math.PI * 2
        const groupAz = bearing + (azU - 0.5) * 0.9
        const offset = lerp(0.25, 0.5, spU) * t.crownR
        lx = (stem ? stem.tx : topX) + Math.cos(groupAz) * offset
        ly = (stem ? stem.ty : topY) + (yU - 0.5) * 0.65 * t.crownH
        lz = (stem ? stem.tz : topZ) + Math.sin(groupAz) * offset
      }
    }
    // THE CROWN ZONE FLOOR (form II, v1's `GRANDTREE_CROWN_ZONE_FRAC`). A lobe that would hang
    // below it is LIFTED, not dropped: the crown keeps its mass and its spread and stops being
    // something the witness can walk into. Applied here, once, after every branch of the
    // placement above, so no future lobe kind can forget it.
    const floorY = t.gy + t.height * CROWN_FLOOR_FRAC
    if (CROWN_FLOOR_FRAC > 0 && ly - h < floorY) ly = floorY + h
    lobes.push({ x: lx, y: ly, z: lz, r, h, w: r * h })
  }

  if (PAINTED_GARDEN) {
    // The same branch tips carry broad shoulders and lowered curtains. Derive once,
    // before the measured envelope, tile table, shade and drawing harvest read them.
    for (let i = 0; i < lobes.length; i++) {
      const l = lobes[i]
      l.r *= i === 0 ? 1.18 : 1.08
      l.h *= i === 0 ? 0.85 : 1.35
      if (i > 0) l.y -= l.h * 0.15
      l.w = l.r * l.h
    }
  }
  // ── the realised envelope ──
  let minY = Infinity
  let maxY = -Infinity
  let reach = 0
  for (const l of lobes) {
    if (l.y - l.h < minY) minY = l.y - l.h
    if (l.y + l.h > maxY) maxY = l.y + l.h
    const d = Math.hypot(l.x - topX, l.z - topZ) + l.r
    if (d > reach) reach = d
  }
  return {
    limbs,
    lobes,
    cx: topX,
    cy: (minY + maxY) / 2,
    cz: topZ,
    cr: reach,
    ch: (maxY - minY) / 2,
    branches,
  }
}

// ── FORM II · THE LANDMARK'S ARMATURE ─────────────────────────────────────────

/** One tube of the grand tree's skeleton, plus the two things a `Limb` does not carry and a
 *  recursion needs: which level it is on, and the axis its children leave along. */
interface GrandLimb extends Limb {
  level: number
  /** Unit direction base→tip, AFTER the droop — so a child leaves along the axis its parent
   *  actually ended on, which is how v1's droop compounds down the levels. */
  dx: number
  dy: number
  dz: number
  baseX: number
  baseY: number
  baseZ: number
  /** Index of this limb's LEVEL-2 ancestor, or −1 above it. The nine query lobes are the
   *  nine level-2 subtrees, and this is how a tuft knows which one it belongs to. */
  root2: number
}

interface GrandSkeleton {
  limbs: GrandLimb[]
  /** One per terminal twig tip — 81 of them. */
  tufts: Lobe[]
  /** The clothing on the limbs above the crown zone floor. */
  clumps: Lobe[]
  /** The nine level-2 subtree balls: the query surface AND the shadow proxy. */
  query: Lobe[]
  /** The realised crown: centre, horizontal reach and vertical semi-axis of what the tufts
   *  and clumps actually occupy. Measured, never nominal (LAWS §7). */
  cx: number
  cy: number
  cz: number
  cr: number
  ch: number
}

/**
 * V1'S GRAND TREE, MEASURED AND REBUILT AT v2'S SCALE — V1-FORM §4.3.
 *
 * 121 tubes to depth 4, three ways at every fork, foliage on the ARMATURE rather than on a
 * shell around it. Everything here is v1's number; the constants carry the citations.
 *
 * ── THE DRAW ORDER IS LAW ────────────────────────────────────────────────────
 * Breadth-first over the limbs, and per limb, always, in this order:
 *
 *     bow amplitude · bow azimuth · child azimuth origin
 *     then, for each of the three child slots: lean · azimuth jitter
 *
 * That is 3 draws for a terminal limb and 9 for an internal one, and the structure is fixed
 * by `GRAND_DEPTH` and `GRAND_SPLITS` rather than by anything drawn — so the arity is a
 * constant of the recipe, not a consequence of it (LAWS §12). A tree that grew a different
 * number of limbs from its own stream would shift every dab after it.
 *
 * ── WHY THE HEIGHT IS NOT AN INPUT TO THE SHAPE ──────────────────────────────
 * Only the LEADER's length is set from the stature (`GRAND_TRUNK_FRAC`); every other length is
 * a decay of its parent's and every direction is a lean off its parent's axis. So the tree's
 * total height, its 1.13× crown-width ratio, and the top-56% crown zone all FALL OUT of the
 * recipe. If the lean widened and the tree came out shorter, that would be the recipe telling
 * the truth rather than a bug to correct with a scale factor.
 */
function grandArmature(s: () => number, gx: number, gy: number, gz: number, height: number, trunkR: number): GrandSkeleton {
  const limbs: GrandLimb[] = []
  const leaderLen = height * GRAND_TRUNK_FRAC

  const push = (
    level: number,
    baseX: number,
    baseY: number,
    baseZ: number,
    dx: number,
    dy: number,
    dz: number,
    length: number,
    radius: number,
    root2: number,
  ): void => {
    const tipX = baseX + dx * length
    const tipY = baseY + dy * length
    const tipZ = baseZ + dz * length
    const tilt = Math.acos(clamp(dy, -1, 1))
    const [rotX, rotY, rotZ] = limbEuler(tilt, Math.atan2(dz, dx))
    limbs.push({
      x: (baseX + tipX) / 2,
      y: (baseY + tipY) / 2,
      z: (baseZ + tipZ) / 2,
      radius,
      length,
      rotX,
      rotY,
      rotZ,
      bowX: 0,
      bowZ: 0,
      tipX,
      tipY,
      tipZ,
      level,
      dx,
      dy,
      dz,
      baseX,
      baseY,
      baseZ,
      root2,
    })
  }

  // The leader. Its length is the only one the stature sets and its direction is up — the one
  // limb in the tree that is not a lean off something else.
  push(0, gx, gy, gz, 0, 1, 0, leaderLen, trunkR, -1)

  for (let i = 0; i < limbs.length; i++) {
    const p = limbs[i]
    const bowU = s()
    const bowAzU = s()
    const az0U = s()

    // THE BOW, perpendicular to the limb's own bearing rather than on a free azimuth.
    //
    // The vertex stage bends an instance by a world-space (x, z) offset — see `belly` in
    // marks.ts — so on a limb that is itself nearly horizontal a freely-drawn azimuth is
    // partly ALONG the axis, and an along-axis displacement is a wobble in length rather
    // than a bend. Half the tubes here are more horizontal than vertical, which the ordinary
    // trees' two branches never are. The sign is what the draw is spent on; the leader, which
    // has no bearing, takes the free azimuth it always did.
    const amp = lerp(GRAND_CURVE_AMP[0], GRAND_CURVE_AMP[1], bowU) * p.length
    const horiz = Math.hypot(p.dx, p.dz)
    const bowAz =
      horiz < 1e-4 ? bowAzU * Math.PI * 2 : Math.atan2(p.dz, p.dx) + (bowAzU < 0.5 ? Math.PI / 2 : -Math.PI / 2)
    p.bowX = Math.cos(bowAz) * amp
    p.bowZ = Math.sin(bowAz) * amp

    // Fixed arity: the child draws happen whether or not this level forks.
    const az0 = az0U * Math.PI * 2
    for (let k = 0; k < GRAND_SPLITS; k++) {
      const leanU = s()
      const azJU = s()
      if (p.level >= GRAND_DEPTH) continue

      const tilt = (lerp(GRAND_LEAN_DEG[0], GRAND_LEAN_DEG[1], leanU) * Math.PI) / 180
      const az = az0 + (k * Math.PI * 2) / GRAND_SPLITS + (azJU - 0.5) * 2 * GRAND_AZ_JITTER

      // An orthonormal frame ON THE PARENT'S AXIS. The lean is off the parent, never off
      // vertical — that is the difference between a recursive armature and a radial one, and
      // it is what makes level 4 fan out sideways while level 1 still climbs.
      const rx = Math.abs(p.dy) > 0.99 ? 1 : 0
      const ry = Math.abs(p.dy) > 0.99 ? 0 : 1
      let ux = p.dy * 0 - p.dz * ry
      let uy = p.dz * rx - p.dx * 0
      let uz = p.dx * ry - p.dy * rx
      const ul = Math.hypot(ux, uy, uz) || 1
      ux /= ul
      uy /= ul
      uz /= ul
      const vx = p.dy * uz - p.dz * uy
      const vy = p.dz * ux - p.dx * uz
      const vz = p.dx * uy - p.dy * ux

      const ct = Math.cos(tilt)
      const st = Math.sin(tilt)
      const ca = Math.cos(az)
      const sa = Math.sin(az)
      const cdx = p.dx * ct + (ux * ca + vx * sa) * st
      const cdy = p.dy * ct + (uy * ca + vy * sa) * st
      const cdz = p.dz * ct + (uz * ca + vz * sa) * st

      // THE DROOP, applied to the tip and then read back as the tube's direction — see
      // `GRAND_DROOP` for why the endpoint rather than the curve.
      const len = p.length * GRAND_LEVEL_DECAY
      const tx = p.tipX + cdx * len
      const ty = p.tipY + cdy * len - GRAND_DROOP * len
      const tz = p.tipZ + cdz * len
      const ex = tx - p.tipX
      const ey = ty - p.tipY
      const ez = tz - p.tipZ
      const el = Math.hypot(ex, ey, ez) || 1
      const level = p.level + 1
      push(
        level,
        p.tipX,
        p.tipY,
        p.tipZ,
        ex / el,
        ey / el,
        ez / el,
        el,
        p.radius * GRAND_LEVEL_TAPER,
        level === 2 ? limbs.length : p.root2,
      )
    }
  }

  // ── the foliage, in v1's two kinds and no third ──
  const tuftR = height * GRAND_TUFT_R_FRAC
  const clumpR = height * GRAND_LIMB_CLUMP_R_FRAC
  const zoneY = gy + height * GRAND_CROWN_ZONE_FRAC
  const tufts: Lobe[] = []
  const clumps: Lobe[] = []
  const owner: number[] = []
  for (const l of limbs) {
    if (l.level === GRAND_DEPTH) {
      tufts.push({ x: l.tipX, y: l.tipY, z: l.tipZ, r: tuftR, h: tuftR, w: tuftR * tuftR })
      owner.push(l.root2)
    }
    // THE CLOTHING. v1 puts 4–7 marks on every path point above the crown zone; v2 samples
    // the same limb at `GRAND_LIMB_STATIONS` stations and keeps the ones that clear it, ON
    // the bowed centreline — a clump computed against the chord floats off a curved limb by
    // up to the limb's own bow amplitude, which is the same trap the ordinary trees' mid-limb
    // lobes are held out of.
    for (let k = 0; k < GRAND_LIMB_STATIONS; k++) {
      const f = (k + 0.5) / GRAND_LIMB_STATIONS
      const bs = bellyAt(f)
      const y = l.baseY + (l.tipY - l.baseY) * f
      if (y < zoneY) continue
      clumps.push({
        x: l.baseX + (l.tipX - l.baseX) * f + l.bowX * bs,
        y,
        z: l.baseZ + (l.tipZ - l.baseZ) * f + l.bowZ * bs,
        r: clumpR,
        h: clumpR,
        w: clumpR * clumpR,
      })
    }
  }

  // ── the nine query lobes: one bounding ball per level-2 subtree ──
  const query: Lobe[] = []
  for (let q = 0; q < GRAND_QUERY_LOBES; q++) {
    const idx = 1 + GRAND_SPLITS + q
    let n = 0
    let sx = 0
    let sy = 0
    let sz = 0
    for (let t = 0; t < tufts.length; t++) {
      if (owner[t] !== idx) continue
      sx += tufts[t].x
      sy += tufts[t].y
      sz += tufts[t].z
      n++
    }
    if (!n) {
      query.push({ x: gx, y: gy, z: gz, r: 0, h: 0, w: 0 })
      continue
    }
    const cx = sx / n
    const cy = sy / n
    const cz = sz / n
    let rad = 0
    for (let t = 0; t < tufts.length; t++) {
      if (owner[t] !== idx) continue
      const d = Math.hypot(tufts[t].x - cx, tufts[t].y - cy, tufts[t].z - cz) + tuftR
      if (d > rad) rad = d
    }
    query.push({ x: cx, y: cy, z: cz, r: rad, h: rad, w: rad * rad })
  }

  // ── the realised envelope ──
  let minY = Infinity
  let maxY = -Infinity
  let reach = 0
  for (const l of [...tufts, ...clumps]) {
    if (l.y - l.h < minY) minY = l.y - l.h
    if (l.y + l.h > maxY) maxY = l.y + l.h
    const d = Math.hypot(l.x - gx, l.z - gz) + l.r
    if (d > reach) reach = d
  }
  return {
    limbs,
    tufts,
    clumps,
    query,
    cx: gx,
    cy: (minY + maxY) / 2,
    cz: gz,
    cr: reach,
    ch: (maxY - minY) / 2,
  }
}

/** Is there a landmark in this world at all? The schema says whether; `?grand=0` remains
 *  as the Phase 2.6 A/B's control (LAWS §11), so it can still turn one off in a world that
 *  asked for one. */
/**
 * HOW MUCH A PIECE OF GROUND WANTS FLOWERS, from what grows there and what it has a taste for.
 *
 * One function rather than the expression twice, because it is applied to BOTH worlds during a
 * transition and two copies of a threshold are two thresholds that can be tuned apart — the
 * same argument the tree gate makes one species up. See `BLOOM_FROM_COVER`.
 */
function bloomWeight(cover: number, taste: number): number {
  const fromCover = cover * BLOOM_FROM_COVER
  return fromCover > taste ? fromCover : taste
}

function grandPresent(w: ResolvedWorld = world()): boolean {
  return w.grand.present && LOOKDEV.grand !== 'off'
}

/** Inside the grand tree's clearing — the room a landmark needs to read as one. Gates
 *  EXISTENCE only, never a draw, so the fixed-arity rule is untouched. The radius scales
 *  with the landmark's stature: a bigger thing needs proportionally more room to read as
 *  one. */
function inGrandClearing(x: number, z: number, w: ResolvedWorld): boolean {
  if (!grandPresent(w)) return false
  const r = w.grand.clearingR
  const dx = x - GRAND_TREE_XZ[0]
  const dz = z - GRAND_TREE_XZ[1]
  return dx * dx + dz * dz < r * r
}

/**
 * Camera-following tiles with MODULAR slot addressing: tile (tx, tz) always lands in slot
 * `(tx mod N) + (tz mod N)·N`, so crossing one boundary invalidates one row or column
 * rather than the whole field. Shared by both mark fields; the same trick pays for the
 * ground dust in Phase 1.
 */
class TileGrid {
  private readonly slotTx: Int32Array
  private readonly slotTz: Int32Array
  /** PHASE 4 · slots that must be rebuilt because a revision landed. */
  private readonly dirty: Uint8Array
  private pending = 0
  private valid = false
  private cx = Number.NaN
  private cz = Number.NaN
  rebuilds = 0
  lastTilesBuilt = 0
  /** Frames on which the scheduler could not keep ahead of the wave. Counted rather than
   *  hoped about: a tile that learns its second world late is a POP, and a pop nobody can
   *  reproduce is worse than a number nobody reads. */
  behind = 0

  constructor(
    readonly n: number,
    readonly size: number,
  ) {
    this.slotTx = new Int32Array(n * n)
    this.slotTz = new Int32Array(n * n)
    this.dirty = new Uint8Array(n * n)
  }

  /**
   * A REVISION LANDED. Every loaded tile now has a second world to learn.
   *
   * It does NOT rebuild them. A full rebuild is an order of magnitude past the frame budget
   * — the measured worst frame in this project is 41.6 ms for ONE ROW — and it is also
   * unnecessary, which is the interesting half:
   *
   *     A tile's contents are a pure function of (tile, τ). A tile that has not been rebuilt
   *     holds the world being tended FROM in both slots, which is exactly what the ramp
   *     would render for it anyway — AS LONG AS THE WAVE HAS NOT REACHED IT.
   *
   * So WHEN a tile is rebuilt cannot be observed, and the rebuild becomes a scheduling
   * problem with a proof obligation instead of a cost. `pump` is the schedule; `behind` is
   * the obligation, counted.
   */
  markAllDirty(): void {
    if (!this.valid) return
    this.dirty.fill(1)
    this.pending = this.n * this.n
  }

  get dirtyTiles(): number {
    return this.pending
  }

  /**
   * Rebuild up to `budget` dirty tiles, NEAREST TO THE WAVE FIRST.
   *
   * `tau` is the transition's own clock, so "due" means "the wave is within `preRoll` of
   * this tile". A tile whose wave has already arrived and which is still dirty is a frame
   * the schedule lost, and it says so.
   */
  /** The next pump spends whatever it takes. See `World.resettle`. */
  settleNext = false

  pump(tau: number, preRoll: number, budgetIn: number, build: (slot: number, tx: number, tz: number) => void): void {
    const budget = this.settleNext ? this.dirty.length : budgetIn
    this.settleNext = false
    if (this.pending === 0) return
    const due: Array<[number, number]> = []
    for (let slot = 0; slot < this.dirty.length; slot++) {
      if (!this.dirty[slot]) continue
      const cx = (this.slotTx[slot] + 0.5) * this.size
      const cz = (this.slotTz[slot] + 0.5) * this.size
      due.push([slot, arrivalAt(cx, cz)])
    }
    due.sort((a, b) => a[1] - b[1])
    let spent = 0
    for (const [slot, arrival] of due) {
      if (spent >= budget) {
        // Anything still dirty whose wave has arrived is a tile the schedule did not reach
        // in time. One count per frame, not per tile — what matters is how often.
        if (arrival <= tau) this.behind++
        break
      }
      // `tau` past the window means the settle sweep: everything is due, because the world
      // is already showing B and the rebuild only changes how it says so.
      if (arrival > tau + preRoll) break
      this.dirty[slot] = 0
      this.pending--
      build(slot, this.slotTx[slot], this.slotTz[slot])
      spent++
    }
    if (spent > 0) this.rebuilds++
  }

  /** Which tile a slot currently holds, or null before the first update. Read by the near
   *  crown field, which has to ask "has the coarse tile under this slot moved" every tick. */
  tileOf(slot: number): [number, number] | null {
    return this.valid ? [this.slotTx[slot], this.slotTz[slot]] : null
  }

  /** Returns true if any tile was rebuilt. */
  update(camX: number, camZ: number, build: (slot: number, tx: number, tz: number) => void): boolean {
    const tx = Math.floor(camX / this.size)
    const tz = Math.floor(camZ / this.size)
    if (tx === this.cx && tz === this.cz) return false
    this.cx = tx
    this.cz = tz
    const N = this.n
    const half = (N - 1) / 2
    let built = 0
    for (let dz = -half; dz <= half; dz++) {
      for (let dx = -half; dx <= half; dx++) {
        const ttx = tx + dx
        const ttz = tz + dz
        const slot = (((ttx % N) + N) % N) + (((ttz % N) + N) % N) * N
        if (this.valid && this.slotTx[slot] === ttx && this.slotTz[slot] === ttz) continue
        this.slotTx[slot] = ttx
        this.slotTz[slot] = ttz
        build(slot, ttx, ttz)
        built++
      }
    }
    this.valid = true
    this.lastTilesBuilt = built
    if (built > 0) this.rebuilds++
    return built > 0
  }
}

// ── Layer 1 · the ground marks ────────────────────────────────────────────────

/**
 * The dense near field: small, vertically squashed marks standing on `heightFor`, gated
 * per mark by the region density field. Gating PER MARK rather than per tile is what
 * keeps a meadow's edge a soft, wandering boundary instead of a 12 m grid of tiles that
 * are each uniformly lush or uniformly bare.
 */
export class GroundMarkField {
  readonly cloud: MarkCloud
  private readonly grid = new TileGrid(GMARK_TILES, GMARK_TILE)

  constructor() {
    const blade = LOOKDEV.grass === 'blade'
    this.cloud = new MarkCloud({
      name: 'marks:ground',
      capacity: GMARK_TILES * GMARK_TILES * GMARK_PER_TILE,
      fadeRadius: tileFieldRadius(GMARK_TILES, GMARK_TILE),
      fadeBand: GMARK_FADE_BAND,
      // THE BLADE PRIMITIVE (Phase 2.6 §4). A three-sided spike, widest at the root and
      // tapering to a point — the only one of the two silhouettes that is a blade rather
      // than a crystal.
      //
      // TWO height segments, not one, for the reason `trunkGeometry` learned the hard way:
      // a blade with vertices only at its root and its tip cannot curve, it can only lean.
      // Two segments give the root, one knee and the tip — a three-point polyline, which
      // at the width a blade is actually drawn (2–4 px) is a curve.
      geometry: PAINTED_GARDEN ? paintedGrassGeometry() : blade ? new CylinderGeometry(0, 1, 1, 3, 2, true) : undefined,
      paintedKind: PAINTED_GARDEN ? 'grass' : undefined,
      // Both new directions bend, dissolve at the tip, and sit in their own ground shadow.
      // `phase25` — the control — does none of it.
      bow: LOOKDEV.grass === 'phase25' ? undefined : 'tip',
      blade: LOOKDEV.grass !== 'phase25',
      // PHASE 4 · this field can be between two gardens.
      pair: true,
    })
  }

  /** A revision landed: every loaded tile has a second world to learn. See
   *  `TileGrid.markAllDirty` for why this does not rebuild anything. */
  retune(): void {
    this.grid.markAllDirty()
  }

  /** The next pump is unbounded — a pinned `t` is not real time. */
  settleSchedule(): void {
    this.grid.settleNext = true
  }

  /** Tiles still owing a rebuild. The settle sweep ends when this reaches zero. */
  get dirtyTiles(): number {
    return this.grid.dirtyTiles
  }

  get behind(): number {
    return this.grid.behind
  }

  get rebuilds(): number {
    return this.grid.rebuilds
  }

  update(camera: PerspectiveCamera): void {
    this.grid.update(camera.position.x, camera.position.z, (slot, tx, tz) => this.buildTile(slot, tx, tz))
    // Ahead of the wave, a bounded number of tiles per frame.
    this.grid.pump(tendTau.value, TEND_PRE_ROLL, TEND_TILE_BUDGET, (slot, tx, tz) => this.buildTile(slot, tx, tz))
    // Committed EVERY tick, not only on a rebuild — see MarkCloud.commit for why.
    this.cloud.commit(this.cloud.capacity)
  }

  private buildTile(slot: number, tx: number, tz: number): void {
    // CANONICAL DRAW ORDER — LAW, fixed arity (see the file header):
    //   place : x, z, accept, size, squash, rotY, tilt   (7 per mark, always)
    //   col   : hue, sat, light, anchor                  (4 per mark, always)
    const w = world()
    const wFrom = fromWorld()
    const place = rngFor(w.stream.groundMarkTile(tx, tz))
    const col = rngFor(w.stream.groundMarkColor(tx, tz))
    // THE ACCEPTANCE, NOT THE COUNT (SCHEMA.md §0). `species.grass` scales the test this
    // mark has to pass, and never `GMARK_PER_TILE` — that number is the stream's ARITY and
    // this cloud's capacity, and moving it would re-roll every blade in the world and
    // reallocate a 105,000-instance buffer to say "a bit less grass".
    const grass = w.species.grass
    const grassFrom = wFrom.species.grass
    /**
     * PHASE 4 · IS THIS TILE BETWEEN TWO GARDENS, and in which way.
     *
     * Asked once per tile rather than per mark, and asked of the REVISION rather than of
     * the clock: a sentence that moved only the sky leaves both flags false and this loop is
     * the Phase 2.6 loop, arithmetic for arithmetic. That is the minimal-diff law reaching
     * into the frame budget (TENDING.md §4.7) — and it is why "mistier" costs nothing.
     */
    const pair = tending()
    const diffGround = pair && tend().reach.ground
    const diffColour = pair && tend().reach.colour
    const ox = tx * GMARK_TILE
    const oz = tz * GMARK_TILE
    const base = slot * GMARK_PER_TILE

    for (let k = 0; k < GMARK_PER_TILE; k++) {
      const x = ox + place() * GMARK_TILE
      const z = oz + place() * GMARK_TILE
      const accept = place()
      const sizeU = place()
      const squashU = place()
      const rotY = place() * Math.PI * 2
      const tilt = (place() - 0.5) * 0.5
      const hueU = col()
      const satU = col()
      const lightU = col()
      const anchorU = col()

      const slotIndex = base + k
      // THE UNION. A blade gets a slot if it stands in EITHER garden, and `aMarkGrow`
      // carries which. When the two gardens are one garden this is the Phase 2.6 test,
      // character for character, and the slot is written or hidden exactly as before.
      const existsB = !(accept > densityAt(x, z) * grass)
      const existsA = diffGround ? !(accept > densityFrom(x, z) * grassFrom) : existsB
      if (!existsA && !existsB) {
        this.cloud.hide(slotIndex)
        continue
      }

      const r = lerp(GMARK_SIZE[0], GMARK_SIZE[1], sizeU * sizeU)
      const squash = lerp(GMARK_SQUASH[0], GMARK_SQUASH[1], squashU)
      const c = anchoredMarkColor(hueU * GMARK_HUE_COMPRESS, satU, lightU)
      const cFrom = diffColour ? anchoredMarkColorFrom(hueU * GMARK_HUE_COMPRESS, satU, lightU) : c
      const lit = anchorU < ANCHOR_SHARE_GROUND
      const ember = lit ? EMBER_GAIN_FOLIAGE : 0
      const h = r * squash
      const gy = heightFor(x, z)
      /** Height standing ABOVE the ground, however the primitive is anchored — what the
       *  blade curve has to be a fraction OF. */
      const standing = h * GMARK_BLADE_H

      if (LOOKDEV.grass === 'blade') {
        // ROOTED, not centred. The octahedron convention below hangs a mark's centre at
        // 0.55 h and buries the lower point; a blade's root is its widest part and belongs
        // AT the ground, or it hovers on every slope in the world.
        const root = r * GMARK_BLADE_ROOT
        this.cloud.set(
          slotIndex,
          x,
          gy + standing * 0.5 - GMARK_BLADE_SINK,
          z,
          root,
          standing,
          root,
          tilt,
          rotY,
          tilt * 0.7,
          cFrom.linear,
          ember,
          GMARK_FEATHER,
        )
      } else {
        this.cloud.set(
          slotIndex,
          x,
          gy + h * 0.55,
          z,
          r,
          h,
          r,
          tilt,
          rotY,
          tilt * 0.7,
          cFrom.linear,
          ember,
          // A blade is all silhouette: it is a few pixels wide and every one of them is an
          // edge against the ground or against the sky.
          GMARK_FEATHER,
        )
      }

      // THE CURVE, from draws this loop already made. `tilt` is a signed value over
      // ±0.25 — it is the whole-blade lean — and `rotY` is the azimuth it leans along.
      // Reading the curve off the SAME two values makes a blade bend the way it leans,
      // which is one gesture rather than two arguing; and it adds no draw to a stream that
      // decides where 55,000 marks stand.
      if (LOOKDEV.grass !== 'phase25') {
        const mag = GMARK_BOW_FRAC * standing * (tilt / 0.25)
        this.cloud.setBow(slotIndex, Math.cos(rotY) * mag, Math.sin(rotY) * mag)
      }

      // THIS BLADE, IN BOTH GARDENS. `k / GMARK_PER_TILE` is its place in the tile's own
      // draw order, which is the reveal sequence the stream has been describing since
      // Phase 2 without anything reading it (LAWS §3).
      if (pair) {
        this.cloud.setPair(slotIndex, existsA ? 1 : 0, existsB ? 1 : 0, k / GMARK_PER_TILE, c.linear)
      }
    }
  }
}

/**
 * ── FORM II ADDENDUM · THE CROWN'S SHADOW ────────────────────────────────────
 *
 * One ellipsoid per crown LOBE, drawn only into the shadow map.
 *
 * ── WHY A PROXY AT ALL ───────────────────────────────────────────────────────
 * A shadow map is a second render of the scene. The crown cloud submits 600,000 instances, and
 * doing that twice a frame to work out where a tree's shade falls is not a trade anybody would
 * take — especially since a 2048² map over a 76 m box resolves 3.7 cm, and a crown dab is 10 cm.
 * Five thousand dabs and one ellipsoid are the SAME SHAPE at that resolution.
 *
 * ── WHY THIS PROXY IS NOT AN APPROXIMATION ───────────────────────────────────
 * The lobes are not a simplified stand-in for the crown; they are what the crown IS. `fillCrown`
 * scatters dabs inside exactly these ellipsoids, at exactly these centres and radii, read from
 * exactly this table. So the proxy cannot drift from the thing it shadows the way a hand-authored
 *低-poly stand-in would — there is no second description to fall out of step, which is LAWS §4's
 * corollary applied to a shadow.
 *
 * It also means the shadow is silhouette-faithful for free: a three-limbed tree throws a
 * three-lobed shadow with sky between the lobes, because that is where its foliage is.
 *
 * ── HOW IT IS INVISIBLE ──────────────────────────────────────────────────────
 * `SHADOW_LAYER`, which the witness's camera never enables and the shadow camera enables along
 * with everything else. three has no shadow-only flag; a layer is the mechanism it does have,
 * and it costs a bitmask test the renderer already performs.
 */
class CrownShadow {
  readonly mesh: InstancedMesh
  private readonly capacity: number
  private high = 0
  private readonly m = new Matrix4()
  private readonly p = new Vector3()
  private readonly q = new Quaternion()
  private readonly s = new Vector3()

  /** Where the LANDMARK's own lobes live: one tree's worth of slots on the end of the tiled
   *  ones. The grand crown is nine balls (`GRAND_QUERY_LOBES`) against a tree slot's eleven,
   *  so it fits in a tree's allowance and `write` needs no second shape to handle it. */
  static readonly GRAND_BASE = FLORA_TILES * FLORA_TILES * TREE_MAX_PER_TILE * LOBE_SLOTS_PER_TREE

  constructor() {
    // ...plus the landmark's. Until form II the grand tree threw a bole's shadow and no
    // crown's — the one tree in the world whose shade is a shape rather than a stripe.
    this.capacity = CrownShadow.GRAND_BASE + LOBE_SLOTS_PER_TREE
    // Detail 1 — 80 triangles. A shadow silhouette needs to be round and needs nothing else:
    // there is no shading on this mesh, no normal is ever read from it, and the only thing the
    // pass records is depth.
    const material = new MeshLambertNodeMaterial()
    this.mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), material, this.capacity)
    this.mesh.name = 'flora:crown-shadow'
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    this.mesh.receiveShadow = false
    this.mesh.count = 0
    // INVISIBLE TO THE WITNESS, VISIBLE TO THE LIGHT.
    this.mesh.layers.set(SHADOW_LAYER)
  }

  /** Write the lobes of one tree into its own slot range. `n` may be fewer than the slots. */
  write(base: number, lobes: Lobe[]): void {
    for (let k = 0; k < LOBE_SLOTS_PER_TREE; k++) {
      const slot = base + k
      if (slot >= this.capacity) return
      const l = k < lobes.length ? lobes[k] : null
      if (!l) {
        this.m.makeScale(0, 0, 0)
      } else {
        this.p.set(l.x, l.y, l.z)
        this.q.setFromAxisAngle(paintUp, l.phase ?? 0)
        // Pulled in, because a lobe's outer fringe is air with a few dabs in it — see
        // `SHADOW_LOBE_INSET`.
        this.s.set(l.r * SHADOW_LOBE_INSET, l.h * SHADOW_LOBE_INSET, (l.d ?? l.r) * SHADOW_LOBE_INSET)
        this.m.compose(this.p, this.q, this.s)
      }
      this.mesh.setMatrixAt(slot, this.m)
      if (slot >= this.high) this.high = slot + 1
    }
  }

  /** Retire a tree's slots — a tile that lost a tree must lose its shade with it. */
  clear(base: number): void {
    this.write(base, [])
  }

  commit(): void {
    this.mesh.count = this.capacity
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/**
 * ── FORM II CLOSE-OUT · THE LIMBS CAST THROUGH A PROXY TOO, AND WHY ──────────
 *
 * `CrownShadow` above exists because putting the real crowns in the shadow pass was not
 * AFFORDABLE. This exists because putting the real trunk cloud in it was not RELIABLE, and the
 * two sentences are closer than they look — both end in "so the shadow is cast by a plain
 * instanced mesh that this engine owns end to end".
 *
 * ── WHAT WENT WRONG ──────────────────────────────────────────────────────────
 * `verify.mjs` on `dense-wooded` reported 170,084 px at maxΔ 225 on `under-canopy` — the same
 * shot rendered after a walk differed from the same shot rendered cold, and the difference was
 * one trunk lit in one frame and shadowed in the other. It reproduced exactly, every run, on
 * three of the six fixtures. `flora.trunks.castShadow = false` was the one change that made it
 * 56/56, and that is what named the caster.
 *
 * ── WHAT IT IS NOT (each of these was run, and each came back 170,084) ───────
 * Not the shadow's inputs: `__garden.shadow()` reports the light's world matrix, the shadow
 * camera's world and projection matrices, the shadow matrix, intensity, radius and both biases
 * BYTE-IDENTICAL between the cold page and the walked one. Not the filter — `basic` and
 * `pcfsoft` fail identically. Not the bow — `trunk=straight` fails identically. Not the crown
 * proxies, whose `castShadow` can be turned off without moving a pixel of it. Not the map going
 * unrefreshed (`shadow.needsUpdate` every tick), not a missing matrix update on the light, not
 * an unflushed GPU queue (`onSubmittedWorkDone` after every step), not the conditional attribute
 * uploads (made unconditional: no change), and not the count of TICKS — twelve ticks in one
 * `step(12)` and twelve separate `step(1)` calls give the same wrong frame.
 *
 * ── WHAT IS LEFT, AND WHY THIS IS THE SHAPE OF THE FIX ───────────────────────
 * Same expression, same attributes, same camera, re-rendered every frame — and a different depth
 * map, in one pass only, accumulating with the number of poses visited. The one mechanism in
 * this engine already known to fit that description is in [BASELINE-V2 §1](../../BASELINE-V2.md):
 * above the uniform-buffer limit three re-wraps `mesh.instanceMatrix` in an
 * `InstancedInterleavedBuffer` of its own and keeps the two in step from an `OnFrameUpdate`
 * callback — a second copy of the matrix, on a schedule this engine does not control. §1 met it
 * as an upload that did not land; this is the same object met from the other side.
 *
 * So the limbs cast the way the crowns do: **an ordinary `InstancedMesh` with a plain material
 * and no node graph at all**, whose instance matrices this file writes and nothing re-wraps. It
 * is the one shadow-casting path in this world with no history of going stale.
 *
 * ── WHAT IT COSTS, STATED ────────────────────────────────────────────────────
 * Two segments per limb rather than one, because the proxy is straight tubes and a bowed trunk
 * sweeps up to 16% of its own height sideways — a single straight tube would throw a shadow off
 * by a metre at mid-height on a ten-metre trunk. Two segments hinged at the bow's own peak carry
 * the belly; the reverse curve in the last fifth is below a texel and is not carried. 3,600
 * instances of a five-sided tube, in the shadow pass only.
 *
 * The LANDMARK still casts directly from its own cloud: it is 242 slots that are written once
 * and never rebuilt, it is nowhere near the limit this note is about, and turning the tiled
 * cloud off alone returns 56/56 — so its bow is exact.
 */
class LimbShadow {
  readonly mesh: InstancedMesh
  private readonly capacity: number
  private readonly m = new Matrix4()
  private readonly p = new Vector3()
  private readonly q = new Quaternion()
  private readonly e = new Euler()
  private readonly s = new Vector3()

  /** Proxy instances per limb — see the note above. */
  static readonly SEGMENTS = 2

  constructor() {
    this.capacity = FLORA_TILES * FLORA_TILES * TRUNKS_PER_TILE * LimbShadow.SEGMENTS
    const material = new MeshLambertNodeMaterial()
    this.mesh = new InstancedMesh(new CylinderGeometry(0.55, 1, 1, 5, 1, true), material, this.capacity)
    this.mesh.name = 'flora:limb-shadow'
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    this.mesh.receiveShadow = false
    this.mesh.count = 0
    this.mesh.layers.set(SHADOW_LAYER)
  }

  /** Write one limb's segments. `base` is the limb's own trunk-cloud slot. */
  write(base: number, limb: Limb | null): void {
    const o = base * LimbShadow.SEGMENTS
    if (o + LimbShadow.SEGMENTS > this.capacity) return
    if (!limb) {
      this.m.makeScale(0, 0, 0)
      for (let k = 0; k < LimbShadow.SEGMENTS; k++) this.mesh.setMatrixAt(o + k, this.m)
      return
    }
    // The bow's peak, on the limb's own centreline — `bellyAt(0.5)` is where the belly is, and
    // the same expression the vertex stage bends by, so the hinge is ON the curve rather than
    // near it.
    const bx = limb.x + limb.bowX * bellyAt(0.5)
    const by = limb.y
    const bz = limb.z + limb.bowZ * bellyAt(0.5)
    const rootX = limb.x * 2 - limb.tipX
    const rootY = limb.y * 2 - limb.tipY
    const rootZ = limb.z * 2 - limb.tipZ
    const seg = (ax: number, ay: number, az: number, cx: number, cy: number, cz: number, r0: number, r1: number): void => {
      const dx = cx - ax
      const dy = cy - ay
      const dz = cz - az
      const len = Math.hypot(dx, dy, dz) || 1e-4
      const [rx, ry, rz] = limbEuler(Math.acos(clamp(dy / len, -1, 1)), Math.atan2(dz, dx))
      this.p.set((ax + cx) / 2, (ay + cy) / 2, (az + cz) / 2)
      this.e.set(rx, ry, rz, 'XYZ')
      this.q.setFromEuler(this.e)
      // The tube tapers 1 → 0.55 along its own axis, so a half-limb takes the radius band its
      // half occupies rather than the whole limb's — otherwise the join steps.
      this.s.set(r0, len, r0)
      void r1
      this.m.compose(this.p, this.q, this.s)
    }
    const taper = 0.55
    const mid = (1 + taper) / 2
    seg(rootX, rootY, rootZ, bx, by, bz, limb.radius, limb.radius * mid)
    this.mesh.setMatrixAt(o, this.m)
    seg(bx, by, bz, limb.tipX, limb.tipY, limb.tipZ, limb.radius * mid, limb.radius * taper)
    this.mesh.setMatrixAt(o + 1, this.m)
  }

  clear(base: number): void {
    this.write(base, null)
  }

  commit(): void {
    this.mesh.count = this.capacity
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

// ── Layer 2 · the landmark ────────────────────────────────────────────────────

/** Trunk-cloud slots the landmark occupies per half of the pair: the whole armature, or the
 *  single bole the shell crown stands on. A slot the shell build does not use is hidden and
 *  never reassigned, exactly as a sapling's branch slots are. */
const GRAND_LIMB_SLOTS = LOOKDEV.grand === 'shell' ? 1 : GRAND_LIMBS
/** Fixed budget for either the shell's seven lobes or the armature's nine branch families. */
const GRAND_MASS_SLOTS = PAINTED_GARDEN ? PAINTED_LOBE_SLOTS : Math.max(GRAND_CROWN_LOBES, GRAND_QUERY_LOBES)

/**
 * THE GRAND TREE (Phase 2.6 §3) — v1's taste anchor, returned.
 *
 * One tree, markedly larger than anything else, at ONE authored position on the
 * spawn→primary-pole sightline. Not a species, not a tile, not a draw: there is exactly
 * one of it in the world and it is built once, at construction, from its own stream. That
 * is the same status the poles have and it is held for the same reason — a landmark that
 * is a random draw is not a landmark, it is a large tree that happened.
 *
 * Three things follow from being singular rather than tiled, and all three are why this is
 * its own class rather than a special case inside `Flora.buildTile`:
 *
 *   · IT NEVER REBUILDS. A tiled field has to be a pure function of tile coordinate to
 *     keep LAWS §2's path independence; a fixed object is path-independent trivially.
 *   · IT IS NEVER RETIRED. The flora tiles reach 65 u; this is meant to be seen from
 *     across the garden, so its fade radius is the haze's business rather than the
 *     field's.
 *   · IT CAN AFFORD ITS OWN BUDGET. 2,400 dabs in one crown would be 9% of a flora tile's
 *     capacity replicated across all 25 slots if it lived in the tile field, and 24 of
 *     those copies would be empty.
 *
 * THE CROWN IS THE ARMATURE (form II) — 121 tubes to depth 4, a tuft on every one of the 81
 * terminal twigs, and a light clothing of clumps on every limb above the crown zone. It was
 * seven lobes on a fibonacci shell until this lane, which is v1's CANOPY crown at scale and
 * was the wrong v1 tree: the benchmark could not see v1's grand tree because v1's synthetic
 * garden never plants one (V1-FORM §4.2). `grandArmature` is the recipe, measured; `?grand=shell`
 * still boots the shell, because the record that supersedes it is the current one (LAWS §11).
 */
export class GrandTree {
  readonly marks: MarkCloud
  readonly paintedMass: MarkCloud | null
  readonly trunk: MarkCloud
  readonly dust: Particulate
  /** Lobe centres and radii, (x, y, z, r) per lobe — the same query format the tiled
   *  crowns use, so `canopyOver` and `bestCanopySpot` see the vault without knowing what
   *  it is. Nine for the armature (one per level-2 subtree), seven for the shell; the tail
   *  is left at radius 0 and both queries skip a crown of radius 0. */
  readonly crowns = new Float32Array(GRAND_MASS_SLOTS * 4)
  /** The same lobes as objects — what the crown's SHADOW proxy is written from. `Flora` owns
   *  the proxy mesh, and this is the one place that knows where a landmark's mass is. */
  lobes: Lobe[] = []
  /** How many marks the recipe asked for and the capacity refused. Reported by `World.stats`
   *  for `CROWN_MARKS_PER_TILE`'s reason: a budget with no meter on it is a budget nobody
   *  finds out they exceeded. */
  clamped = 0
  base: { x: number; y: number; z: number; height: number } = { x: 0, y: 0, z: 0, height: 0 }
  /**
   * WHAT THE LANDMARK IS MADE OF, MEASURED OFF THE MARKS THAT WERE WRITTEN.
   *
   * The instrument, not the intention (LAWS §7). Every extent here is the bounding box of the
   * dabs this build actually placed, and `markR` is their mean radius — so a recipe that
   * computed one crown and drew another would show up here rather than in a comment. Read by
   * `__garden.grand()`, which is how V1-FORM §4.3's table is answered in v2's column.
   */
  stats = {
    limbs: 0,
    tufts: 0,
    clumps: 0,
    marks: 0,
    markR: 0,
    height: 0,
    crownW: 0,
    crownH: 0,
    crownD: 0,
    across: 0,
    cover: 0,
    widthPerHeight: 0,
    /** Lowest and highest dab, in metres ABOVE THE GROUND the landmark stands on. `crownBase`
     *  is the one that says whether this is still a thing you walk under, and `crownTop` is
     *  the tree's realised height — which the recipe produces rather than takes. */
    crownBase: 0,
    crownTop: 0,
    clamped: 0,
  }

  constructor(atmosphere: Atmosphere, timeline: Timeline) {
    const w = world()
    // Far past anything the flora tiles reach. The grand tree is meant to be visible from
    // the far side of the corridor, so what removes it from a frame is the haze integral,
    // not a field boundary — and at 0.00578/u the air has taken 98% of it by 675 u anyway.
    const fadeRadius = 900
    const fadeBand = 0.25

    /**
     * ── PHASE 4 · TWO TREES IN ONE CLOUD ─────────────────────────────────────
     *
     * The grand tree is the ONE thing in this world whose marks genuinely move when the
     * schema changes: stature scales the lobes, so dab k of the old tree and dab k of the
     * new one are in different places. Everything else in the garden shares its positions
     * between two worlds (`tend.ts`), and this does not.
     *
     * So it gets DOUBLE CAPACITY and the arriving tree is written into the second half
     * while the departing one settles in the first. One cloud, one draw call, no mesh added
     * to a live scene — and the capacity is fixed at build time, so LAWS §12 holds: no
     * description can allocate anything.
     *
     * The idle cost is unchanged, because `commit` draws only what is used.
     */
    this.marks = new MarkCloud({
      name: 'flora:grand',
      geometry: PAINTED_GARDEN ? paintedLeafGeometry() : undefined,
      paintedKind: PAINTED_GARDEN ? 'crown' : undefined,
      woodland: PAINTED_GARDEN,
      capacity: GRAND_CROWN_MARKS * 2,
      fadeRadius,
      fadeBand,
      pair: true,
    })
    this.paintedMass = PAINTED_GARDEN
      ? massCloud('flora:grand-painted-mass', GRAND_MASS_SLOTS * 2, fadeRadius, fadeBand) : null
    // ONE DRAW FOR 121 TUBES. v1 merges its grand tree's skeleton into a single geometry;
    // v2 was already instancing its trunks, so the armature costs the same one draw call the
    // bole cost — 242 instances of a 130-triangle cylinder, both halves of the pair included.
    this.trunk = new MarkCloud({
      name: 'flora:grand-trunk',
      capacity: GRAND_LIMB_SLOTS * 2,
      fadeRadius,
      fadeBand,
      geometry: trunkGeometry(),
      solid: true,
      bow: LOOKDEV.trunk === 'bowed' ? 'belly' : undefined,
      pair: true,
    })
    this.dust = new Particulate({
      name: 'substance:grand',
      count: GRAND_DUST,
      gain: CANOPY_DUST_GAIN,
      gainNode: timeline.dustGain,
      sizeAttenuation: true,
      hazed: true,
      atmosphere,
    })
    if (grandPresent(w)) {
      this.build(w, 1, 1, 0)
      this.marks.commit(GRAND_CROWN_MARKS)
      this.trunk.commit(GRAND_LIMB_SLOTS)
    } else {
      this.clear()
    }
    this.dust.commit()
  }

  /** No landmark in this world: nothing drawn, nothing standing, no crown for the canopy
   *  queries to find. */
  private clear(): void {
    if (this.paintedMass) {
      for (let i = 0; i < this.paintedMass.capacity; i++) this.paintedMass.hide(i)
      this.paintedMass.commit(0)
    }
    for (let i = 0; i < GRAND_CROWN_MARKS * 2; i++) this.marks.hide(i)
    for (let i = 0; i < GRAND_LIMB_SLOTS * 2; i++) this.trunk.hide(i)
    this.lobes = []
    this.crowns.fill(0)
    this.dust.brightness.fill(0)
    this.marks.commit(0)
    this.trunk.commit(0)
    this.visible = false
  }

  /** Whether anything of this landmark is on screen. Read by `World.stats` so the draw
   *  count says what is actually drawn. */
  visible = true

  /**
   * A REVISION MOVED THE LANDMARK. The old tree settles; the new one grows.
   *
   * Not a morph and not a rebuild: two trees, alive at once, on the same ramp everything
   * else is on. A stature change is therefore a tree leaving and a tree arriving, which is
   * the only honest reading — a tree does not become taller in four seconds, and a garden
   * that pretended otherwise would be the one place in this world where something behaved
   * like software.
   */
  retune(): void {
    const w = world()
    const wFrom = fromWorld()
    const had = grandPresent(wFrom)
    const has = grandPresent(w)
    if (!had && !has) {
      if (PAINTED_GARDEN) this.clear()
      return
    }
    this.visible = true

    // ── ARRIVING into a world that had no landmark ──
    // The geometry does not exist yet, so it is built into half 0 with `(0, 1)`: absent from
    // the world we came from, present in the one we are going to. It grows dab by dab in the
    // order its own stream drew them — seven lobes filling from the axis outward, which is
    // how a canopy read from underneath actually closes over you.
    if (!had) {
      this.build(w, 0, 1, 0)
      this.marks.commit(GRAND_CROWN_MARKS)
      this.trunk.commit(GRAND_LIMB_SLOTS)
      this.dust.commit()
      return
    }

    const stays = has && !this.moved(w, wFrom)

    /**
     * ── STAYING IS NOT THE SAME AS BEING UNCHANGED, AND THIS METHOD USED TO THINK IT WAS ──
     *
     * A tree that has not MOVED still has to be rewritten, for two different revisions, and
     * the old code re-paired half 0 from `this.colours` — the colours cached when the tree
     * was BUILT — and never called `build` again. So:
     *
     *   · A PALETTE REVISION never reached the landmark. Both halves of every dab's pair got
     *     the same stale colour, the anchor table was never re-read, and the great tree kept
     *     the palette it was born with for the rest of the session while the meadow around it
     *     turned. That is the one a person notices: "purple trees" repaints the garden and
     *     leaves the landmark green.
     *   · A STATURE REVISION arrived and then went away again. The new tree is built into
     *     half 1 while the old settles in half 0 — correct — but at the settle `from` and
     *     `to` are the same world, so `moved()` is false, `stays` is true, and this branch
     *     re-paired HALF 0 and committed half 0 alone. Half 0 is the tree that left.
     *
     * Both are one mistake: half 0 was treated as a cache of a world that had moved on.
     * Measured at 11.10% and 30.88% of the landmark's own frame still short of a cold boot
     * after the transition settled, against a meadow control that arrives at exactly 0.00%
     * (`tools/landmark.mjs`).
     *
     * So a tree that stays is REBUILT IN PLACE, into half 0, present in both worlds. The
     * positions come off the same seeded stream and are therefore identical — this is not a
     * second tree, it is the same tree told what colour it is now — and the two colours ride
     * the ramp exactly as `fillCrown`'s crowns have always done. At the settle `from` and
     * `to` are one world, so the pair is one colour and half 0 becomes simply true.
     */
    if (stays) {
      if (this.paintedMass) for (let i = GRAND_MASS_SLOTS; i < this.paintedMass.capacity; i++) this.paintedMass.hide(i)
      this.build(w, 1, 1, 0, tend().reach.colour)
      this.marks.commit(GRAND_CROWN_MARKS)
      this.trunk.commit(GRAND_LIMB_SLOTS)
      this.dust.commit()
      return
    }

    // ── LEAVING, or CHANGING STATURE ──
    // The tree already in half 0 is the one being left. It keeps its geometry and its own
    // colours — `markColor` is half 0's cache and a departing tree is not repainted on its
    // way out — and takes `(1, 0)` so it settles.
    for (let i = 0; i < GRAND_CROWN_MARKS; i++) {
      this.marks.setPair(i, 1, 0, i / GRAND_CROWN_MARKS, this.markColor(i))
    }
    for (let k = 0; k < GRAND_LIMB_SLOTS; k++) {
      this.trunk.setPair(k, 1, 0, k / GRAND_LIMB_SLOTS, TRUNK_ALBEDO)
    }
    if (this.paintedMass) {
      const colours = this.paintedMass.mesh.geometry.getAttribute('aMarkColor')
      for (let i = 0; i < GRAND_MASS_SLOTS; i++) this.paintedMass.setPair(i, 1, 0, 0.5,
        [colours.getX(i), colours.getY(i), colours.getZ(i)])
      this.paintedMass.commit(this.paintedMass.capacity)
    }

    if (has) {
      // Two trees at once: the old one settles in half 0, the new one grows in half 1.
      this.build(w, 0, 1, 1)
      this.marks.commit(GRAND_CROWN_MARKS * 2)
      this.trunk.commit(GRAND_LIMB_SLOTS * 2)
    } else {
      this.marks.commit(GRAND_CROWN_MARKS)
      this.trunk.commit(GRAND_LIMB_SLOTS)
    }
    this.dust.commit()
  }

  /** Did the landmark's GEOMETRY move? Only stature does that; presence is handled by the
   *  pair alone, on the tree that is already there. */
  private moved(a: ResolvedWorld, b: ResolvedWorld): boolean {
    return a.grand.height !== b.grand.height
  }

  /** The colour half 0's mark k already carries, so `setPair` can leave it alone. */
  private markColor(i: number): LinearRgb {
    return this.colours[i] ?? TRUNK_ALBEDO
  }

  private readonly colours: LinearRgb[] = []

  private buildPainted(w: ResolvedWorld, a0: number, a1: number, half: number, diffColour: boolean): void {
    const [x, z] = GRAND_TREE_XZ, height = w.grand.height, y = heightFor(x, z)
    const A = paintedTree({ x, z, height, width: height * 0.82, seed: `${w.seed}:grand` }, heightFor)
    this.base = { x, y, z, height }; this.lobes = A.lobes; this.crowns.fill(0)
    A.lobes.forEach((l, i) => {
      this.crowns.set([l.x, l.y, l.z, Math.max(l.r, l.d ?? l.r) * 1.3], i * 4)
    })
    for (let k = 0; k < GRAND_LIMB_SLOTS; k++) {
      const slot = half * GRAND_LIMB_SLOTS + k, l = A.limbs[k]
      if (!l) { this.trunk.hide(slot); continue }
      this.trunk.set(slot, l.x, l.y, l.z, l.radius, l.length, l.radius, l.rotX, l.rotY, l.rotZ, TRUNK_ALBEDO, 0)
      this.trunk.setBow(slot, l.bowX, l.bowZ)
      this.trunk.setPair(slot, a0, a1, k / GRAND_LIMB_SLOTS, TRUNK_ALBEDO)
    }
    const offset = half * GRAND_CROWN_MARKS
    fillCrown(this.marks, offset, offset + GRAND_CROWN_MARKS, A.lobes, GRAND_CROWN_MARKS,
      0.1, 0.17, rngFor(`${w.seed}:painted:v2:grand:surface`), rngFor(`${w.seed}:painted:v2:grand:colour`),
      0, diffColour, { a0, a1, order: 0.5 })
    const centres = this.marks.mesh.geometry.getAttribute('aMarkCentre')
    const sizes = this.marks.mesh.geometry.getAttribute('aMarkSize')
    const colours = this.marks.mesh.geometry.getAttribute('aMarkColorB')
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity, size = 0
    for (let k = 0; k < GRAND_CROWN_MARKS; k++) {
      const i = offset + k, r = sizes.getX(i), px = centres.getX(i), py = centres.getY(i), pz = centres.getZ(i)
      minX = Math.min(minX, px - r); maxX = Math.max(maxX, px + r)
      minY = Math.min(minY, py - r); maxY = Math.max(maxY, py + r)
      minZ = Math.min(minZ, pz - r); maxZ = Math.max(maxZ, pz + r); size += r
      if (half === 0) this.colours[k] = [colours.getX(i), colours.getY(i), colours.getZ(i)]
    }
    const markR = size / GRAND_CROWN_MARKS, crownW = maxX - minX, crownH = maxY - minY
    this.stats = { limbs: A.limbs.length, tufts: A.lobes.length, clumps: 0, marks: GRAND_CROWN_MARKS,
      markR, height, crownW, crownH, crownD: maxZ - minZ, across: crownW / (markR * 2),
      cover: GRAND_CROWN_MARKS * markR * markR / (crownW * crownH / 4), widthPerHeight: crownW / (maxY - y),
      crownBase: minY - y, crownTop: maxY - y, clamped: 0 }
    this.clamped = 0
    writeMasses(this.paintedMass!, half * GRAND_MASS_SLOTS, GRAND_MASS_SLOTS, A.lobes,
      `${w.seed}:painted:v2:grand:mass`, a0, a1, 0.5, diffColour)
    this.paintedMass!.commit(this.paintedMass!.capacity)
    // Ambient movement is supplied by the common mote/petal fields, without a glowing shell.
    this.dust.sizes.fill(0); this.dust.brightness.fill(0)
  }

  /**
   * Build one tree into `half` (0 or 1) of the clouds, with the pair state every one of its
   * marks carries.
   *
   * PHASE 3A: the stature comes from the schema; everything else about the landmark is
   * scaled off it by the same allometry the ordinary trees use, and its POSITION is not
   * in the schema at all — it is a landmark because of where it stands relative to the
   * walk line and the destination, and a coordinate in a description is a landmark that
   * happened (SCHEMA.md §2.4).
   */
  private build(w: ResolvedWorld, a0: number, a1: number, half: number, diffColour = false): void {
    if (PAINTED_GARDEN) { this.buildPainted(w, a0, a1, half, diffColour); return }
    const markOffset = half * GRAND_CROWN_MARKS
    const height = w.grand.height
    const [gx, gz] = GRAND_TREE_XZ
    const gy = heightFor(gx, gz)
    this.base = { x: gx, y: gy, z: gz, height }

    // CANONICAL DRAW ORDER for `grandTree` — one object, so this is documentation rather
    // than a constraint, but the discipline is the same discipline:
    //   1 lumen · 2 bow amplitude · 3 bow azimuth  (the last two now used by the SHELL only)
    //   then the armature, breadth-first, per limb: bow amp · bow az · child az origin,
    //     then per child slot: lean · azimuth jitter          (`grandArmature`)
    //   then per crown mark: u, v, w, size, rotation
    const s = rngFor(w.stream.grandTree)
    const col = rngFor(w.stream.grandColor)
    const dust = rngFor(w.stream.grandDust)

    // The lumen draw stays where it was in the stream even though the grand tree is now
    // ALWAYS one of the luminous few — removing it would shift the bow and every dab after
    // it, and a stream's draw order is law whether or not today's code reads the value.
    s()
    const bowU = s()
    const bowAzU = s()

    const trunkR = w.grand.trunkR
    const coreSize = TREE_CROWN_CORE_SIZE * w.grand.dabScale
    const rimSize = TREE_CROWN_RIM_SIZE * w.grand.dabScale
    const limbOffset = half * GRAND_LIMB_SLOTS

    /**
     * THE FOLIAGE, AS BALLS AND THE COUNT EACH ONE GETS.
     *
     * Both crowns end here — the armature's tufts and clothing, or the shell's seven lobes —
     * and one dab loop below fills whatever this produced. That is deliberate: `?grand=shell`
     * has to differ from the shipped landmark in WHERE the foliage is and in nothing else, or
     * the A/B is comparing two renderings as well as two structures (LAWS §11).
     */
    const lobes: Lobe[] = []
    const counts: number[] = []
    this.crowns.fill(0)

    if (LOOKDEV.grand === 'shell') {
      // ── THE SHELL (Phase 2.6 → form II) · the control ──
      const lobeDims = grandLobes(w)
      const trunkH = height * 0.8
      this.trunk.set(limbOffset, gx, gy + trunkH / 2, gz, trunkR, trunkH, trunkR, 0, 0, 0, TRUNK_ALBEDO, 0)
      this.trunk.setPair(limbOffset, a0, a1, 0, TRUNK_ALBEDO)
      if (LOOKDEV.trunk === 'bowed') {
        const amp =
          lerp(TRUNK_BOW_FRAC[0], TRUNK_BOW_FRAC[1], 0.5 + 0.5 * bowU) * trunkH * TRUNK_BOW_HEIGHT_GAIN[1]
        const az = bowAzU * Math.PI * 2
        this.trunk.setBow(limbOffset, Math.cos(az) * amp, Math.sin(az) * amp)
      }
      const cy = gy + height * GRAND_CROWN_Y
      let weight = 0
      for (let i = 0; i < GRAND_CROWN_LOBES; i++) {
        const r = lerp(lobeDims.lobeR[0], lobeDims.lobeR[1], s())
        const h = lerp(lobeDims.lobeH[0], lobeDims.lobeH[1], s())
        const azJ = s()
        const yJ = s()
        // Lobe 0 sits on the axis and is the crown's body; the rest ring it. A ring alone
        // is a wreath — you can see the sky through the middle of it from directly below,
        // which is the one view this tree exists to answer.
        const ring = i === 0 ? 0 : lobeDims.shell
        const az = ((i - 1) / (GRAND_CROWN_LOBES - 1)) * Math.PI * 2 + (azJ - 0.5) * 0.7
        const lobe = {
          x: gx + Math.cos(az) * ring,
          y: cy + (i === 0 ? 0.9 : (yJ - 0.5) * 2.4) * w.grand.lobeScale,
          z: gz + Math.sin(az) * ring,
          r,
          h,
          // Silhouette area, which is what the mark budget is divided by: a stipple's read
          // is coverage, so the lobe that shows the most sky behind it gets the most dabs.
          w: r * h,
        }
        lobes.push(lobe)
        weight += lobe.w
      }
      let spent = 0
      for (let i = 0; i < lobes.length; i++) {
        const n =
          i === lobes.length - 1
            ? GRAND_CROWN_MARKS - spent
            : Math.min(GRAND_CROWN_MARKS - spent, Math.round((GRAND_CROWN_MARKS * lobes[i].w) / weight))
        counts.push(n)
        spent += n
      }
      this.clamped = 0
    } else {
      // ── THE ARMATURE (form II) · v1's recipe, measured ──
      const A = grandArmature(s, gx, gy, gz, height, trunkR)
      for (let k = 0; k < GRAND_LIMB_SLOTS; k++) {
        const limb = A.limbs[k]
        const slot = limbOffset + k
        if (!limb) {
          this.trunk.hide(slot)
          continue
        }
        this.trunk.set(
          slot,
          limb.x,
          limb.y,
          limb.z,
          limb.radius,
          limb.length,
          limb.radius,
          limb.rotX,
          limb.rotY,
          limb.rotZ,
          TRUNK_ALBEDO,
          0,
        )
        this.trunk.setPair(slot, a0, a1, k / GRAND_LIMB_SLOTS, TRUNK_ALBEDO)
        if (LOOKDEV.trunk === 'bowed') this.trunk.setBow(slot, limb.bowX, limb.bowZ)
      }

      /**
       * THE COUNT IS DERIVED FROM THE COVERAGE, per ball, exactly as the ordinary crowns'
       * count is derived from theirs (`crownMarkCount`). A tuft and a clump are the same
       * shape at two densities, so there is one expression and two constants (LAWS §10).
       *
       * And the same share rule the tiles use: if the recipe asks for more than the capacity,
       * every ball is scaled by the SAME factor, so an `immense` landmark thins uniformly
       * rather than filling its tufts in draw order and leaving the last of them bare.
       */
      const meanDab = meanDabRadius(coreSize, rimSize)
      const perTuft = Math.round((GRAND_TUFT_COVER * A.tufts[0].w) / (meanDab * meanDab))
      const perClump = A.clumps.length
        ? Math.round((GRAND_LIMB_COVER * A.clumps[0].w) / (meanDab * meanDab))
        : 0
      const want = perTuft * A.tufts.length + perClump * A.clumps.length
      const scale = want > GRAND_CROWN_MARKS ? GRAND_CROWN_MARKS / want : 1
      this.clamped = want > GRAND_CROWN_MARKS ? want - GRAND_CROWN_MARKS : 0
      for (const t of A.tufts) {
        lobes.push(t)
        counts.push(Math.round(perTuft * scale))
      }
      for (const c of A.clumps) {
        lobes.push(c)
        counts.push(Math.round(perClump * scale))
      }

      // The QUERY surface and the shadow are the nine level-2 subtree balls, never the tufts:
      // a tuft is a metre across on a thirty-metre crown, so `canopyOver` would answer "no
      // canopy" from under the densest part of the vault.
      this.lobes = A.query
      for (let i = 0; i < A.query.length && i * 4 + 3 < this.crowns.length; i++) {
        this.crowns[i * 4] = A.query[i].x
        this.crowns[i * 4 + 1] = A.query[i].y
        this.crowns[i * 4 + 2] = A.query[i].z
        this.crowns[i * 4 + 3] = A.query[i].r
      }
    }

    if (LOOKDEV.grand === 'shell') {
      this.lobes = lobes
      for (let i = 0; i < lobes.length && i * 4 + 3 < this.crowns.length; i++) {
        this.crowns[i * 4] = lobes[i].x
        this.crowns[i * 4 + 1] = lobes[i].y
        this.crowns[i * 4 + 2] = lobes[i].z
        this.crowns[i * 4 + 3] = lobes[i].r
      }
    }

    if (this.paintedMass) {
      if (LOOKDEV.grand !== 'shell') {
        // Nine branch families become nine overlapping painted masses. These are the
        // armature's measured subtree bounds, rather than a new tree beside the old one.
        lobes.splice(0, lobes.length, ...this.lobes.filter(l => l.r > 0).map(l => ({
          ...l, r: l.r * 0.88, h: l.h * 0.68, y: l.y - l.h * 0.08,
          w: l.r * l.h * 0.88 * 0.68,
        })))
        this.lobes = lobes
        const area = lobes.reduce((sum, l) => sum + l.w, 0)
        let spent = 0
        counts.length = 0
        lobes.forEach((l, i) => {
          const count = i === lobes.length - 1 ? GRAND_CROWN_MARKS - spent : Math.floor(GRAND_CROWN_MARKS * l.w / area)
          counts.push(count); spent += count
          this.crowns[i * 4] = l.x; this.crowns[i * 4 + 1] = l.y
          this.crowns[i * 4 + 2] = l.z; this.crowns[i * 4 + 3] = l.r
        })
        this.clamped = 0
      }
      writeMasses(this.paintedMass, half * GRAND_MASS_SLOTS, GRAND_MASS_SLOTS, lobes,
        `${w.seed}:painted:v1:grand-mass`, a0, a1, 0.5, diffColour)
      this.paintedMass.commit(this.paintedMass.capacity)
    }

    // ── the dabs ──
    let m = 0
    let sizeSum = 0
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (let i = 0; i < lobes.length; i++) {
      const lobe = lobes[i]
      const n = Math.min(GRAND_CROWN_MARKS - m, counts[i])
      for (let k = 0; k < n; k++) {
        const u = s()
        const v = s()
        const w = s()
        const sU = s()
        const rotU = s()
        const hueU = col()
        const satU = col()
        const lightU = col()
        const anchorU = col()

        let rad = Math.cbrt(w)
        const theta = u * Math.PI * 2
        const phi = Math.acos(2 * v - 1)
        const sp = Math.sin(phi)
        if (PAINTED_GARDEN) rad = paintedEnvelope(sp * Math.cos(theta), Math.cos(phi), sp * Math.sin(theta))
          * (0.97 + w * 0.09)
        const size = PAINTED_GARDEN ? (0.07 + sU * 0.06) : lerp(coreSize, rimSize, Math.pow(rad, 1.5)) * (0.7 + 0.6 * sU)
        const hue = PAINTED_GARDEN ? 0.12 + hueU * 0.42 : hueU * CROWN_HUE_COMPRESS
        const light = PAINTED_GARDEN ? 0.82 + lightU * 0.18 : lightU
        const c = anchoredMarkColor(hue, satU, light)
        // The same dab's colour in the world being tended FROM — `fillCrown`'s pair, which
        // this builder was the one crown in the file not to have. Equal to `c` whenever the
        // palette has not moved, so `mix(a, a, r) = a` and nothing shifts.
        const cFrom = diffColour ? anchoredMarkColorFrom(hue, satU, light) : c
        const lit = anchorU < (c.bloom ? ANCHOR_SHARE_BLOOM : ANCHOR_SHARE_FOLIAGE)
        const lumenMark = anchorU < GRAND_LUMEN_MARK_SHARE
        const ember = lumenMark
          ? LUMEN_EMBER_GAIN
          : lit
            ? c.bloom
              ? EMBER_GAIN_BLOOM
              : EMBER_GAIN_FOLIAGE
            : 0
        const slot = markOffset + m
        // A crown that arrives dab by dab, in the order its own stream drew them — the
        // armature's tufts filling twig by twig, outward from the bole, which is how a
        // canopy read from underneath actually closes over you.
        //
        // CACHED FOR HALF 0 ONLY, because that is the only thing it is ever read as. A
        // stature revision builds the ARRIVING tree into half 1, and letting it overwrite
        // the cache would leave `markColor` describing a tree that is not in the slots it
        // names — harmless today, since nothing reads it in that window, and exactly the
        // kind of "harmless" that becomes a bug the next time this method grows a branch.
        if (half === 0) this.colours[m] = c.linear
        m++
        const px = lobe.x + lobe.r * rad * sp * Math.cos(theta)
        const py = lobe.y + lobe.h * rad * Math.cos(phi)
        const pz = lobe.z + lobe.r * rad * sp * Math.sin(theta)
        sizeSum += size
        if (px < minX) minX = px
        if (px > maxX) maxX = px
        if (py < minY) minY = py
        if (py > maxY) maxY = py
        if (pz < minZ) minZ = pz
        if (pz > maxZ) maxZ = pz
        this.marks.set(
          slot,
          px,
          py,
          pz,
          size,
          size * (PAINTED_GARDEN ? 0.32 : 0.82),
          size,
          PAINTED_GARDEN ? phi : rotU * 3,
          PAINTED_GARDEN ? theta : rotU * 6,
          PAINTED_GARDEN ? (rotU - 0.5) * 0.6 : rotU * 2,
          // A is the world being tended FROM, B is the one being tended TO — the order
          // `set`/`setPair` have carried everywhere else in this file since Phase 4.
          cFrom.linear,
          ember,
          lerp(CROWN_FEATHER_CORE, CROWN_FEATHER_RIM, Math.pow(rad, 1.5)),
          lumenMark ? EMBER_LUMA_CAP_LUMINOUS : EMBER_LUMA_CAP,
        )
        this.marks.setPair(slot, a0, a1, (slot - markOffset) / GRAND_CROWN_MARKS, c.linear)
      }
    }
    const written = m
    for (; m < GRAND_CROWN_MARKS; m++) this.marks.hide(markOffset + m)

    // ── the measurement ──
    const markR = written ? sizeSum / written : 0
    const crownW = written ? maxX - minX : 0
    const crownH = written ? maxY - minY : 0
    const crownD = written ? maxZ - minZ : 0
    this.stats = {
      limbs: LOOKDEV.grand === 'shell' ? 1 : GRAND_LIMBS,
      tufts: LOOKDEV.grand === 'shell' ? 0 : Math.pow(GRAND_SPLITS, GRAND_DEPTH),
      clumps: LOOKDEV.grand === 'shell' ? 0 : lobes.length - Math.pow(GRAND_SPLITS, GRAND_DEPTH),
      marks: written,
      markR,
      height,
      crownW,
      crownH,
      crownD,
      // V1-FORM's two dimensionless numbers, computed exactly as V1-FORM computes them:
      // `marks across` is the crown's own width over one mark's DIAMETER, and COVER is
      // `n·r²/(R·H)` on the crown's semi-axes.
      across: markR > 0 ? crownW / (markR * 2) : 0,
      cover: crownW > 0 && crownH > 0 ? (written * markR * markR) / ((crownW / 2) * (crownH / 2)) : 0,
      // AGAINST THE REALISED HEIGHT, not the nominal one. V1-FORM's 1.13 is v1's crown span
      // over the height v1's tree actually reached, and `GRAND_TREE_HEIGHT` is a dial the
      // LEADER's length is set from — the recipe then adds its own reach on top, so the two
      // numbers are 26 and 29.7 and comparing to the wrong one would flatter this by 14%.
      widthPerHeight: written && maxY > gy ? crownW / (maxY - gy) : 0,
      crownBase: written ? minY - gy : 0,
      crownTop: written ? maxY - gy : 0,
      clamped: this.clamped,
    }

    // ── ONE SUBSTANCE inside the grand vault ──
    // Without this the biggest crown in the world would be the only one with no lit air in
    // it, and the up-shot the tree exists for is exactly the frame that would show it.
    for (let k = 0; k < GRAND_DUST; k++) {
      // FIXED ARITY EVEN WHEN THERE IS NOTHING TO PLACE IN: all six draws happen, and a
      // world with no foliage balls simply writes no mote — the same rule every tile slot
      // in this file obeys (LAWS §12).
      const pick = dust()
      const u = dust()
      const v = dust()
      const w = dust()
      const sU = dust()
      const bU = dust()
      if (!lobes.length) continue
      const lobe = lobes[Math.min(lobes.length - 1, Math.floor(pick * lobes.length))]
      const rad = Math.cbrt(w) * CANOPY_DUST_SPREAD
      const theta = u * Math.PI * 2
      const phi = Math.acos(2 * v - 1)
      const sp = Math.sin(phi)
      this.dust.positions[k * 3] = lobe.x + lobe.r * rad * sp * Math.cos(theta)
      this.dust.positions[k * 3 + 1] = lobe.y + lobe.h * rad * Math.cos(phi)
      this.dust.positions[k * 3 + 2] = lobe.z + lobe.r * rad * sp * Math.sin(theta)
      this.dust.brightness[k] = powerLawBrightness(bU, CANOPY_DUST_BRIGHT)
      this.dust.sizes[k] = CANOPY_DUST_SIZE[0] + (CANOPY_DUST_SIZE[1] - CANOPY_DUST_SIZE[0]) * sU ** 2
    }
  }

  /**
   * There is deliberately NO per-tick update, and the reason is worth stating because the
   * opposite rule governs everything beside it.
   *
   * `MarkCloud.commit` re-uploads unconditionally every tick, and that is not laziness —
   * it is what the determinism gate forced after a tile REBUILD landed on the GPU only
   * sometimes, silently, in a way JavaScript could not see. The precondition of that bug is
   * a cloud whose contents change after it has already been drawn. The grand tree has no
   * such precondition: it is written once, in this constructor, before its meshes are ever
   * added to the scene, on the same build-once path `Particulate` and the sky substance
   * have used since Phase 1 without ever losing an upload.
   *
   * It was committing every tick, and it MEASURED: 2.7 ms of the frame's 3.8 ms of CPU, to
   * re-send 22,000 marks that cannot have changed — more than the other 366,000 marks in
   * the world cost put together. Check B of the determinism gate is what makes removing it
   * safe to claim rather than merely plausible: it renders this shot after visiting
   * thirteen others, and a first upload that failed to land would show as a missing tree.
   */
}

// ── Layer 2b · the near crowns ────────────────────────────────────────────────

/**
 * THE FINE CROWN, for the trees you are standing among.
 *
 * ── WHY THIS EXISTS ──────────────────────────────────────────────────────────
 * v1's near-field grain is 69 marks across a crown; v2's was 21 (V1-FORM §2). Closing that
 * costs ~2,800 dabs per tree, and the 130 m flora field has 450 tree slots — 1.3 M marks,
 * against a measured ceiling of about 600,000 (V1-FORM §5). It is also not what you would
 * want if it were free: a tree 40 m away is 200 px tall, and 2,800 dabs there is ten marks
 * per pixel. The old build spent 261,000 marks uniformly, which is exactly why the tree you
 * were standing next to got 477 of them.
 *
 * So the fineness is a SECOND FIELD over a much smaller radius, and the coarse field steps
 * back inside it (`MarkCloud.handover`). Both fields render the same trees, from the same
 * tree table, through the same `fillCrown` — the handover cross-fades two grains of one
 * object rather than two objects.
 *
 * ── WHY IT IS A GRID AND NOT A LIST OF NEAR TREES ────────────────────────────
 * A "nearest N trees" pool would be an ALLOCATOR: which tree got which slot would depend on
 * the order they were encountered, which is a history, which is precisely what LAWS §2
 * forbids and §12 refuses to let a description buy. A grid addressed by position has no such
 * freedom — near tile (nx, nz) holds the trees standing in near tile (nx, nz), always.
 *
 * ── HOW IT KNOWS WHAT A TREE IS ──────────────────────────────────────────────
 * `NEAR_TILE` is exactly half `FLORA_TILE`, so every near tile is one quadrant of exactly one
 * flora tile, and that flora tile is always loaded (the near field reaches 19.5 m and the
 * coarse one 65 m). The near build reads the coarse build's TREE TABLE rather than replaying
 * its stream — a second reader of a draw order is a second source of truth for it, and this
 * project has already paid for that once (LAWS §13's corollary).
 */
export class NearCrowns {
  readonly marks: MarkCloud
  private readonly grid = new TileGrid(NEAR_TILES, NEAR_TILE)
  /** The coarse tile generation each near slot was built against. A coarse rebuild — a
   *  camera crossing, or a revision landing through the tend pump — bumps that counter, and
   *  a near tile built against a stale table would draw a tree that has moved. Counted rather
   *  than signalled, so no caller has to remember to tell us. */
  private readonly builtAgainst = new Int32Array(NEAR_TILES * NEAR_TILES).fill(-1)
  /** Pass 1's answers. Static and reused: `buildTile` is on the allocation-free path the whole
   *  tile system is built on, and it is never re-entered. */
  private static readonly wantScratch = new Float64Array(TREE_MAX_PER_TILE)

  constructor() {
    this.marks = new MarkCloud({
      name: 'flora:near',
      capacity: NEAR_TILES * NEAR_TILES * NEAR_PER_TILE,
      geometry: PAINTED_GARDEN ? paintedLeafGeometry() : undefined,
      paintedKind: PAINTED_GARDEN ? 'crown' : undefined,
      woodland: PAINTED_GARDEN,
      // The field edge is never reached: the handover has taken every mark to zero at 19.5 m
      // and the grid's own corners reach 27.6 m. So the fade radius is set past everything
      // and the handover is the only thing that ever shrinks a near dab.
      fadeRadius: 900,
      fadeBand: 0.25,
      handover: hasNearField() ? { radius: NEAR_CROWN_R, band: NEAR_CROWN_BAND, side: 'outer' } : undefined,
      pair: true,
    })
  }

  get rebuilds(): number {
    return this.grid.rebuilds
  }

  update(camera: PerspectiveCamera, flora: Flora): void {
    if (!hasNearField()) return
    this.grid.update(camera.position.x, camera.position.z, (slot, nx, nz) => this.buildTile(slot, nx, nz, flora))
    // A coarse tile that rebuilt under us. Checked every tick rather than pushed, because the
    // coarse field has three separate reasons to rebuild (a crossing, the tend pump, a
    // settle) and a push would be three places that have to remember.
    for (let slot = 0; slot < NEAR_TILES * NEAR_TILES; slot++) {
      const t = this.grid.tileOf(slot)
      if (!t) continue
      const parent = floraSlotFor(t[0] >> 1, t[1] >> 1)
      if (this.builtAgainst[slot] !== flora.tileGeneration[parent]) this.buildTile(slot, t[0], t[1], flora)
    }
    this.marks.commit(this.marks.capacity)
  }

  private buildTile(slot: number, nx: number, nz: number, flora: Flora): void {
    const w = world()
    const pair = tending()
    const diffColour = pair && tend().reach.colour
    // `>> 1` and not `/ 2`: tile coordinates go negative, and floor-division is what maps a
    // near tile to the flora tile that contains it. `-1 >> 1` is `-1`, which is the flora
    // tile spanning [-26, 0) — the one a near tile at [-13, 0) sits in.
    const ftx = nx >> 1
    const ftz = nz >> 1
    const parent = floraSlotFor(ftx, ftz)
    const base = slot * NEAR_PER_TILE
    const end = base + NEAR_PER_TILE
    let m = base
    const x0 = nx * NEAR_TILE
    const z0 = nz * NEAR_TILE

    /**
     * PASS 1 · WHAT EVERY TREE IN THIS NEAR TILE WANTS, before a single mark is written.
     *
     * Writes nothing and draws nothing — every quantity it needs is already in the tree table
     * the coarse field wrote this tick. See `shareCrown` for why the total has to be known
     * before any of it is spent.
     */
    const wants = NearCrowns.wantScratch
    wants.fill(0)
    let nearLiving = 0
    let scan = 0
    for (let i = 0; i < TREE_MAX_PER_TILE && scan < NEAR_TREES_PER_TILE; i++) {
      const row = flora.rowAt(parent, i)
      if (!flora.treeTable[row + T_EXISTS]) continue
      const tx = flora.treeTable[row + T_X]
      const tz = flora.treeTable[row + T_Z]
      if (tx < x0 || tx >= x0 + NEAR_TILE || tz < z0 || tz >= z0 + NEAR_TILE) continue
      scan++
      const dabScale = flora.treeTable[row + T_DAB]
      wants[i] = crownMarkCount(
        flora.treeTable[row + T_CROWN_R],
        flora.treeTable[row + T_CH],
        meanDabRadius(NEAR_CROWN_CORE_SIZE * dabScale, NEAR_CROWN_RIM_SIZE * dabScale),
        0.5,
        NEAR_CROWN_MARKS,
      )
      nearLiving++
    }
    const nearScale = shareCrown(wants, TREE_MAX_PER_TILE, NEAR_PER_TILE)

    // PASS 2 · fill, at the share pass 1 decided.
    let taken = 0
    for (let i = 0; i < TREE_MAX_PER_TILE && taken < NEAR_TREES_PER_TILE; i++) {
      const row = flora.rowAt(parent, i)
      if (!flora.treeTable[row + T_EXISTS]) continue
      const tx = flora.treeTable[row + T_X]
      const tz = flora.treeTable[row + T_Z]
      if (tx < x0 || tx >= x0 + NEAR_TILE || tz < z0 || tz >= z0 + NEAR_TILE) continue
      taken++

      const nLobes = flora.treeTable[row + T_NLOBES]
      const lobes: Lobe[] = []
      for (let k = 0; k < nLobes; k++) lobes.push(treeLobe(flora.treeTable, row, k, flora.paintedPrintScale[row / TREE_ROW], flora.woodlandStyles[row / TREE_ROW] as WoodlandStyle))
      if (!lobes.length) continue

      const dabScale = flora.treeTable[row + T_DAB]
      const coreSize = NEAR_CROWN_CORE_SIZE * dabScale
      const rimSize = NEAR_CROWN_RIM_SIZE * dabScale
      const want = wants[i]
      const n = shareOf(want, nearScale, nearLiving, NEAR_PER_TILE)
      if (n < want) flora.crownClamped++
      const dab = rngFor(w.stream.nearCrown(ftx, ftz, i))
      const dabCol = rngFor(w.stream.nearCrownColor(ftx, ftz, i))
      const presence = flora.paintedPresence
      const pi = (parent * TREE_MAX_PER_TILE + i) * 3
      m = fillCrown(
        this.marks,
        m,
        end,
        lobes,
        n,
        coreSize,
        rimSize,
        dab,
        dabCol,
        flora.treeTable[row + T_LUMEN] ? LUMEN_CROWN_MARK_SHARE : 0,
        diffColour,
        // Both painted grains belong to the same tree and follow its one growth ramp.
        // Retain the original mode's existing transition behaviour.
        pair ? presence ? { a0: presence[pi], a1: presence[pi + 1], order: presence[pi + 2] }
          : { a0: 1, a1: 1, order: 0 } : null,
      )
    }
    for (; m < end; m++) this.marks.hide(m)
    this.builtAgainst[slot] = flora.tileGeneration[parent]
  }
}

/** Modular slot of a flora tile — the SAME arithmetic `TileGrid` uses, exported from one
 *  place so the near field cannot disagree with the grid about where a tile lives. */
function floraSlotFor(tx: number, tz: number): number {
  const N = FLORA_TILES
  return (((tx % N) + N) % N) + (((tz % N) + N) % N) * N
}

// ── Layer 3 · the species ─────────────────────────────────────────────────────

/**
 * Tufts, trees and bloom patches, in coarser tiles that reach much further than the
 * ground marks. Trees are gated on the GROVE field, everything else on the density field
 * — so trees arrive in clumps you walk into and out of, while grass and blooms wander.
 */
/**
 * ── THE TREE TABLE (form lane) ───────────────────────────────────────────────
 *
 * What `Flora.buildTile` decided about each tree, kept so that a SECOND field can re-render
 * the same tree at a different grain without re-deriving it.
 *
 * The alternative was for the near field to replay `floraTile`'s draws, and it is worth
 * writing down why that was rejected: a second reader of a stream is a second copy of that
 * stream's draw order, which is LAWS §4's corollary one directory over — and §13 has already
 * caught this project shipping exactly that mistake once (`identity.mjs` transcribing rim-sweep
 * poses instead of importing them, and reporting a 100% diff on a world that had not moved).
 * The table is the tree, written once, read twice.
 *
 * A flat `Float32Array` rather than objects because it is written on every tile rebuild and
 * this is the allocation-free path the whole tile system is built on.
 */
const T_EXISTS = 0
const T_X = 1
const T_Z = 2
const T_HEIGHT = 3
const T_CROWN_R = 4
const T_CROWN_H = 5
const T_DAB = 6
const T_LUMEN = 7
const T_CX = 8
const T_CY = 9
const T_CZ = 10
const T_CH = 11
const T_NLOBES = 12
const T_LOBE0 = TREE_TABLE_HEAD

/**
 * ── THE ROW IS AS WIDE AS THE LOBE LIST, AND IT WAS NOT ──────────────────────
 *
 * This read `12 + 1 + 4 · (CROWN_LOBES_MIN + BRANCH_MAX_PER_TREE)` — which was the lobe count
 * exactly, until FORM II gave every branch a second lobe at mid-limb. `LOBE_SLOTS_PER_TREE`
 * gained the `· (1 + CROWN_LIMB_LOBES)` factor and this expression did not, so from that day
 * the row held eight lobes and a three-branch tree grew eleven.
 *
 * The three that did not fit were WRITTEN over the next tree's leading fields and READ BACK
 * out of them one pass later, so lobe 8 of a tall tree was an ellipsoid at `(exists, x, z)`
 * with a radius of the next tree's HEIGHT — up to 13.5 m where a real lobe is about 1.5 m.
 * `fillCrown` divides a crown's dabs by lobe silhouette area, so those three phantoms took
 * about 96% of the marks and dropped them a world away from the tree that paid for them.
 * **That is a bare trunk with some foliage scattered near it, and it happened to the tallest
 * 30% of the garden** — the trees with three branches, which are the ones an emergent crown
 * was supposed to be.
 *
 * Measured before the fix, over five stations on the shipped seed: 24.0% of trees carried a
 * lobe wider than their own crown, the worst by a factor of 3.7 million, and the population
 * included trees reporting a NEGATIVE crown radius — a spilled world coordinate read back as
 * a semi-width.
 *
 * ── WHY IT IS ONE EXPRESSION NOW ─────────────────────────────────────────────
 * `FLORA_PER_TILE` carries the same lesson in its own comment, from the lane that shipped a
 * stride and a capacity as two constants and silently lost the bushes in eighteen tiles of
 * twenty-five: *a stride and a capacity are the same fact twice, and the moment they are two
 * constants they can disagree.* This is that fact a third time. The row is now derived from
 * the list it has to hold, and `tests/flora.test.ts` asserts the two agree — because the
 * failure mode is silent, and a silent overflow that costs a tree its crown is exactly the
 * thing no gate in this project was watching.
 */
export { TREE_ROW }

/** Columns of `Flora.crownScratch` — PASS 1's answers about a candidate, read by PASS 2. */
const CROWN_SCRATCH = 7

export class Flora {
  readonly paintedPresence = PAINTED_GARDEN
    ? new Float32Array(FLORA_TILES * FLORA_TILES * TREE_MAX_PER_TILE * 3) : null
  readonly paintedMass: MarkCloud | null
  /**
   * TWO CLOUDS WHERE THERE WAS ONE, and the split is a consequence of the crown handover
   * rather than a tidy-up.
   *
   * `crownMarks` fades OUT within `NEAR_CROWN_R` so the fine field can take the tree over.
   * `understory` must not — a bush at four metres is the thing you are looking at. One cloud
   * cannot have two fade rules, and packing a per-mark flag into a spare size channel would
   * put a rendering decision inside the transition's pair machinery, which is where this
   * project has historically paid for cleverness.
   *
   * The cost is one draw call. The saving is that each cloud's fade is a sentence.
   */
  readonly crownMarks: MarkCloud
  readonly understory: MarkCloud
  readonly trunks: MarkCloud
  /** The fine near-field crowns. Owned here because it reads the tree table this class
   *  writes, and because `update` has to run the two grids in order. */
  readonly near: NearCrowns
  /** PASS 1's answers, stride 7: want, presenceA, presenceB, order, coreSize, rimSize, margin.
   *  Static and reused — `buildTile` is on the allocation-free path and is never re-entered. */
  private static readonly crownScratch = new Float64Array(TREE_MAX_PER_TILE * CROWN_SCRATCH)
  /** Stride-1 views of the `want` and `margin` columns, for `plantWhatFits`. Filled from
   *  `crownScratch` rather than kept in step by hand, because two arrays that must agree are
   *  two sources of truth. `wantView` is MUTATED — it is how the drop decision comes back. */
  private static readonly wantView = new Float64Array(TREE_MAX_PER_TILE)
  private static readonly marginView = new Float64Array(TREE_MAX_PER_TILE)

  /** Per tree slot, what `buildTile` decided — see `TREE_ROW`. */
  /** One footprint per tree beside the existing presence data. Keeps the historical
   * tree-table layout intact; both near and far leaf writers consume this value. */
  readonly woodlandStyles = new Uint8Array(FLORA_TILES * FLORA_TILES * TREE_MAX_PER_TILE)
  readonly paintedPrintScale = new Float32Array(FLORA_TILES * FLORA_TILES * TREE_MAX_PER_TILE).fill(1)
  readonly treeTable = new Float32Array(FLORA_TILES * FLORA_TILES * TREE_MAX_PER_TILE * TREE_ROW)
  /** Bumped whenever a tile slot is rebuilt, so the near field can tell that the tree table
   *  under it has moved without being told by whoever moved it. */
  readonly tileGeneration = new Int32Array(FLORA_TILES * FLORA_TILES)
  /**
   * WHERE THE UNDERSTORY IS — bush and flower-patch centres, per tile slot.
   *
   * A query surface and not a render one, exactly like `crowns[]`, and it exists for exactly
   * `crowns[]`'s reason: the form lane has to show what a bush and a flower now look like, and
   * a review pose typed at a coordinate stops framing a flower the moment the stream re-rolls
   * (LAWS §7). Stride 4: x, z, radius, kind (1 bush, 2 flower patch).
   */
  readonly understoryTable = new Float32Array(
    FLORA_TILES * FLORA_TILES * (TUFT_MAX_PER_TILE + BLOOM_MAX_PER_TILE) * 4,
  )
  /**
   * CANOPY DUST (Phase 2.5, brief §2c) — the star-speck particulate extended into the
   * crown volumes, so ONE SUBSTANCE includes the vault. It lives here rather than in
   * `substance.ts` for the same reason `canopyOver` does: this is the only thing in the
   * world that knows where a crown is, and a second place that thought it knew would be a
   * second source of truth for tree positions.
   */
  readonly canopyDust: Particulate
  /** The one authored landmark in this layer (Phase 2.6 §3). Owned here rather than by
   *  `World` because this is the class that answers "where is the canopy" — and a second
   *  place that thought it knew would be a second source of truth for exactly the query
   *  the vault shot is derived from. */
  /**
   * PHASE 4 · THE LANDMARK ALWAYS EXISTS AS A CLOUD, even in a world that has none.
   *
   * It used to be `grandPresent() ? new GrandTree(...) : null`, which is right for a world
   * that cannot change and wrong the moment one can: *"there should be one enormous old
   * tree"* is a revision that ADDS AN OBJECT, and an object cannot arrive into a mesh that
   * was never added to the scene. The corpus caught it — `great-tree` transitioned three
   * identical frames — and it is the one case in this lane where the pair mechanism was not
   * enough on its own.
   *
   * A world with no landmark commits ZERO instances and marks the meshes invisible, so it
   * costs no draw and no triangle. What it costs is the allocation, which is fixed at
   * construction and therefore still obeys LAWS §12: no description can allocate anything.
   */
  readonly grand: GrandTree
  /** FORM II ADDENDUM · the crown's shade, as the lobes it is already made of. Owned here
   *  because this is the class that decides where a lobe is, and a second place that thought
   *  it knew would be a second source of truth for the crown's own silhouette. */
  readonly crownShadow = new CrownShadow()
  /** FORM II CLOSE-OUT · the limbs' shade, through a proxy this file owns end to end. See
   *  `LimbShadow` for the failure that put it there. */
  readonly limbShadow = new LimbShadow()
  private readonly grid = new TileGrid(FLORA_TILES, FLORA_TILE)
  /** Filled per tile build; used to size the draw call honestly. */
  private markHigh = 0
  /**
   * FORM II · how many crowns the per-tile budget has thinned since boot.
   *
   * Reported by `World.stats` rather than inferred, because `CROWN_MARKS_PER_TILE` is a stated
   * budget and a budget with no meter on it is a budget nobody finds out they exceeded. Non-zero
   * is not a failure — it is a crowded tile spending less per crown, which is the graceful case
   * this counter exists to distinguish from the ungraceful one.
   */
  crownClamped = 0
  /**
   * THE SMALLEST SHARE ANY TILE HAS APPLIED — 1 means no tile has ever exceeded its budget.
   *
   * `crownClamped` counts HOW OFTEN and this says HOW MUCH, and only the second one is a
   * picture. A count of 159 is compatible with every crown losing 2% and with three crowns
   * losing 70%, and those are a budget working and a budget failing (LAWS §7).
   */
  crownShare = 1
  /**
   * HOW MANY CANDIDATES THE CROWN BUDGET REFUSED TO PLANT — the canopy lane's meter.
   *
   * The sibling of `crownClamped`, and the two now say different things. `crownClamped` counts
   * crowns that got less than they asked for, which under the floor rule means a crown between
   * 1.45 and 2.60 coverage — a working budget. This counts trees that were not planted at all,
   * which is the budget saying the ground is at capacity. A garden where this is large and
   * `crownShare` is near 1 is a garden growing exactly as many full trees as it can afford,
   * which is the state this lane is aiming at.
   */
  unaffordable = 0
  /**
   * WHAT EACH CROWN ACTUALLY GOT, one slot per tree slot.
   *
   * A SEPARATE ARRAY rather than a column in `treeTable`, and that is the point of it: the tree
   * table's stride is what the render path reads through, and an instrument that widened the
   * stride to measure a build would be measuring a different build (LAWS §7). This is written
   * in PASS 2 beside the `fillCrown` call that spends the marks, so it is the grant and not a
   * re-derivation of the want.
   *
   * It exists because `treeStats().marks` was the WANT — `crownMarkCount` recomputed at the
   * median jitter — and the want is exactly the number that cannot see a tile running out of
   * budget. A garden whose crowns are being thinned to a seventh reported full crowns.
   */
  readonly treeGranted = new Float32Array(FLORA_TILES * FLORA_TILES * TREE_MAX_PER_TILE)
  /** What each crown ASKED FOR, same indexing. The pair is the measurement: a share is a
   *  ratio and a ratio needs both of its terms recorded at the same moment. */
  readonly treeWanted = new Float32Array(FLORA_TILES * FLORA_TILES * TREE_MAX_PER_TILE)
  /**
   * Crown centres and radii, one slot per tree slot. Not used for rendering — this is a
   * QUERY surface. "Is there a canopy overhead here?" is a question the charter's Phase 2
   * test asks directly, and a shot list that answers it by guessing coordinates is a shot
   * list that silently stops testing the thing the moment the seed changes.
   */
  private readonly crowns = new Float32Array(FLORA_TILES * FLORA_TILES * TREE_MAX_PER_TILE * 4)

  constructor(atmosphere: Atmosphere, timeline: Timeline) {
    const fadeRadius = tileFieldRadius(FLORA_TILES, FLORA_TILE)
    this.crownMarks = new MarkCloud({
      name: 'flora:crowns',
      geometry: PAINTED_GARDEN ? paintedLeafGeometry() : undefined,
      paintedKind: PAINTED_GARDEN ? 'crown' : undefined,
      woodland: PAINTED_GARDEN,
      capacity: FLORA_TILES * FLORA_TILES * CROWN_MARKS_PER_TILE,
      fadeRadius,
      fadeBand: FLORA_FADE_BAND,
      // The coarse crown stepped back where the fine one arrived. FORM II has no fine one, so
      // there is no handover on any cloud in the world — the seam is closed by the band not
      // existing rather than by the band being well tuned. Absent without the armature too, so
      // `crown=phase26` still compiles the graph it compiled before the form lane (LAWS §16).
      handover: hasNearField() ? { radius: NEAR_CROWN_R, band: NEAR_CROWN_BAND, side: 'inner' } : undefined,
      pair: true,
    })
    this.understory = new MarkCloud({
      name: 'flora:understory',
      geometry: PAINTED_GARDEN ? paintedDabGeometry() : undefined,
      paintedKind: PAINTED_GARDEN ? 'understory' : undefined,
      // ONE EXPRESSION for the stride and the capacity — see `FLORA_PER_TILE`.
      capacity: FLORA_TILES * FLORA_TILES * FLORA_PER_TILE,
      fadeRadius,
      fadeBand: FLORA_FADE_BAND,
      pair: true,
    })
    this.paintedMass = PAINTED_GARDEN
      ? massCloud('flora:painted-mass', CrownShadow.GRAND_BASE, fadeRadius, FLORA_FADE_BAND) : null
    this.near = new NearCrowns()
    this.trunks = new MarkCloud({
      name: 'flora:trunks',
      capacity: FLORA_TILES * FLORA_TILES * TRUNKS_PER_TILE,
      fadeRadius,
      fadeBand: FLORA_FADE_BAND,
      geometry: trunkGeometry(),
      woodland: PAINTED_GARDEN,
      // A trunk is the one thing in this garden that is genuinely not a mark, so it opts
      // out of the dab treatment: no spherical normal (it is a cylinder and should shade
      // like one), no feather, no billboard. Softening a trunk would only blur the
      // silhouette that makes refs 03 and 04 read as a forest.
      solid: true,
      // ...but it does BEND. v1's belly-bow, ported as character (Phase 2.6 §1).
      bow: LOOKDEV.trunk === 'bowed' ? 'belly' : undefined,
      pair: true,
    })
    this.canopyDust = new Particulate({
      name: 'substance:canopy',
      // Indexed by TREE slot, never by trunk slot: a branch is not a tree and must not carry
      // its own volume of lit air.
      count: FLORA_TILES * FLORA_TILES * TREE_MAX_PER_TILE * CANOPY_DUST_PER_TREE,
      gain: CANOPY_DUST_GAIN,
      // Canopy dust dims with the ground dust, not with the stars: it is lit air inside a
      // crown, and when the light goes there is less of it to be lit by.
      gainNode: timeline.dustGain,
      sizeAttenuation: true,
      hazed: true,
      fadeRadius,
      fadeBand: FLORA_FADE_BAND,
      atmosphere,
    })
    this.grand = new GrandTree(atmosphere, timeline)
    // The landmark's shade, once — it is built at construction and never rebuilds, so this is
    // the only place a tiled crown's per-rebuild `write` has no counterpart.
    this.crownShadow.write(CrownShadow.GRAND_BASE, this.grand.lobes)
  }

  get rebuilds(): number {
    return this.grid.rebuilds
  }

  /** A revision landed. The tiles learn their second world on the wave's schedule; the
   *  landmark, which is one object and not a field, learns it now (`GrandTree.retune`). */
  retune(): void {
    this.grid.markAllDirty()
    this.grand.retune()
    // A landmark that changed stature changed its silhouette, and a shadow one revision
    // behind the thing casting it is worse than no shadow — see `SHADOW_NORMAL_BIAS`.
    this.crownShadow.write(CrownShadow.GRAND_BASE, this.grand.lobes)
  }

  /** The next pump is unbounded — a pinned `t` is not real time. */
  settleSchedule(): void {
    this.grid.settleNext = true
  }

  /** Tiles still owing a rebuild. The settle sweep ends when this reaches zero. */
  get dirtyTiles(): number {
    return this.grid.dirtyTiles
  }

  get behind(): number {
    return this.grid.behind
  }

  update(camera: PerspectiveCamera): void {
    let rebuilt = this.grid.update(camera.position.x, camera.position.z, (slot, tx, tz) =>
      this.buildTile(slot, tx, tz),
    )
    const before = this.grid.dirtyTiles
    this.grid.pump(tendTau.value, TEND_PRE_ROLL, TEND_TILE_BUDGET, (slot, tx, tz) => this.buildTile(slot, tx, tz))
    if (this.grid.dirtyTiles !== before) rebuilt = true
    // THE NEAR FIELD RUNS AFTER, ALWAYS. It reads the tree table this tick's coarse tiles
    // just wrote, so the order is a correctness constraint and not a preference: a near tile
    // built against last tick's table would render a tree that has moved.
    this.near.update(camera, this)
    // Committed EVERY tick, not only on a rebuild — see MarkCloud.commit for why.
    this.crownMarks.commit(this.crownMarks.capacity)
    this.paintedMass?.commit(this.paintedMass.capacity)
    this.understory.commit(this.understory.capacity)
    this.trunks.commit(this.trunks.capacity)
    this.crownShadow.commit()
    this.limbShadow.commit()
    // The canopy dust is a `Particulate`, which is on the same upload path the ground dust
    // has used since Phase 1 without ever losing an upload, so it commits on change.
    if (rebuilt) this.canopyDust.commit()
  }

  /** Bush and flower-patch centres currently loaded, for the review's derived poses. */
  understorySpots(): Array<{ x: number; z: number; r: number; kind: 'bush' | 'flowers' }> {
    const out: Array<{ x: number; z: number; r: number; kind: 'bush' | 'flowers' }> = []
    for (let i = 0; i < this.understoryTable.length; i += 4) {
      const kind = this.understoryTable[i + 3]
      if (!kind) continue
      out.push({
        x: this.understoryTable[i],
        z: this.understoryTable[i + 1],
        r: this.understoryTable[i + 2],
        kind: kind === 1 ? 'bush' : 'flowers',
      })
    }
    return out
  }

  /** The tree table row for a tile slot's tree `i`. */
  rowAt(slot: number, i: number): number {
    return (slot * TREE_MAX_PER_TILE + i) * TREE_ROW
  }

  /**
   * PER-TREE GEOMETRY, for the benchmark (`tools/form.mjs --measure`, `__garden.trees()`).
   *
   * Read out of the same table the near field renders from, so what this reports is what the
   * frame is made of rather than what `config.ts` intends — which is the whole difference
   * between a measurement and a re-derivation (LAWS §7).
   */
  treeStats(): Array<{
    x: number
    z: number
    height: number
    /** The REALISED crown envelope's centre — what the lobes actually occupy, and the same
     *  three numbers `canopyOver` answers from. Reported because an occlusion test needs to
     *  know where the foliage IS, and a crown does not sit over its own trunk: `TREE_LEAN`
     *  and the branch spread move it, by up to a crown radius on a leaning emergent. */
    cx: number
    cy: number
    cz: number
    crownR: number
    crownH: number
    branches: number
    lobes: number
    marks: number
    markR: number
    nearMarks: number
    nearMarkR: number
    /** What this crown ASKED the tile for, and what it GOT. See `Flora.treeGranted`. */
    wanted: number
    granted: number
    /** The lobes AS THE FILL PASS READ THEM BACK OUT OF THE TABLE — radius and centre, not
     *  the armature's own list. The two are the same list only if the row is wide enough to
     *  hold it, which is the thing this read-out exists to be able to say. */
    lobeR: number[]
    lobeY: number[]
    lobeH: number[]
    lobeD: number[]
    printScale: number
    style: string
    blossom: boolean
  }> {
    const out = []
    for (let slot = 0; slot < FLORA_TILES * FLORA_TILES; slot++) {
      for (let i = 0; i < TREE_MAX_PER_TILE; i++) {
        const r = this.rowAt(slot, i)
        if (!this.treeTable[r + T_EXISTS]) continue
        const dab = this.treeTable[r + T_DAB]
        const cr = this.treeTable[r + T_CROWN_R]
        const ch = this.treeTable[r + T_CH]
        const far = meanDabRadius(TREE_CROWN_CORE_SIZE * dab, TREE_CROWN_RIM_SIZE * dab)
        const nearR = meanDabRadius(NEAR_CROWN_CORE_SIZE * dab, NEAR_CROWN_RIM_SIZE * dab)
        const nLobes = this.treeTable[r + T_NLOBES]
        const lobeR: number[] = []
        const lobeY: number[] = []
        const lobeH: number[] = [], lobeD: number[] = []
        for (let k = 0; k < nLobes; k++) {
          const l = treeLobe(this.treeTable, r, k, this.paintedPrintScale[r / TREE_ROW], this.woodlandStyles[r / TREE_ROW] as WoodlandStyle)
          lobeR.push(l.r); lobeY.push(l.y); lobeH.push(l.h); lobeD.push(l.d ?? l.r)
        }
        const meter = slot * TREE_MAX_PER_TILE + i
        out.push({
          x: this.treeTable[r + T_X],
          z: this.treeTable[r + T_Z],
          height: this.treeTable[r + T_HEIGHT],
          cx: this.treeTable[r + T_CX],
          cy: this.treeTable[r + T_CY],
          cz: this.treeTable[r + T_CZ],
          crownR: cr,
          crownH: ch,
          // Lobes above the satellite floor are a TIP lobe plus `CROWN_LIMB_LOBES` mid-limb
          // ones per branch, so the branch count is that quotient — not the difference, which
          // is what it was before form II added a second lobe per limb.
          branches: PAINTED_GARDEN ? 7 : (this.treeTable[r + T_NLOBES] - CROWN_LOBES_MIN) / (1 + CROWN_LIMB_LOBES),
          lobes: this.treeTable[r + T_NLOBES],
          marks: crownMarkCount(cr, ch, far, 0.5),
          markR: far,
          nearMarks: hasNearField() ? crownMarkCount(cr, ch, nearR, 0.5, NEAR_CROWN_MARKS) : 0,
          nearMarkR: hasNearField() ? nearR : 0,
          wanted: this.treeWanted[meter],
          granted: this.treeGranted[meter],
          lobeR,
          lobeY,
          lobeH, lobeD,
          printScale: this.paintedPrintScale[r / TREE_ROW],
          style: WOODLAND[this.woodlandStyles[r / TREE_ROW]].name,
          blossom: Boolean(treeLobe(this.treeTable, r, 0).blossom),
        })
      }
    }
    return out
  }

  /**
   * THERE IS NO TREE IN THIS SLOT — every surface that could say otherwise, told.
   *
   * One method rather than the eight lines twice, because there are now TWO ways for a slot to
   * be empty and they have to leave the world in the same state. A candidate the grove field
   * refused never had anything written for it; a candidate the tile's crown budget could not
   * pay for (`plantWhatFits`) had its trunk, its shade, its query entry and its canopy dust
   * written in PASS 1 and has to have them taken back. A retraction that missed one of them
   * would leave a bare trunk standing under no crown, or a shadow with nothing casting it —
   * which is the picture this lane exists to remove, arrived at from the other side.
   *
   * It does NOT touch a stream. Draws are owed by the SLOT and are made whether or not anything
   * is planted in it (LAWS §12), so this is called after they have been made.
   */
  private unplant(slot: number, i: number): void {
    const tree = slot * TREE_MAX_PER_TILE + i
    this.treeTable[this.rowAt(slot, i) + T_EXISTS] = 0
    this.crownShadow.clear(tree * LOBE_SLOTS_PER_TREE)
    if (this.paintedMass) {
      for (let k = 0; k < LOBE_SLOTS_PER_TREE; k++) this.paintedMass.hide(tree * LOBE_SLOTS_PER_TREE + k)
    }
    const treeSlot = slot * TRUNKS_PER_TILE + i * LIMBS_PER_TREE
    for (let k = 0; k < LIMBS_PER_TREE; k++) {
      this.trunks.hide(treeSlot + k)
      this.limbShadow.clear(treeSlot + k)
    }
    this.crowns[tree * 4 + 3] = 0
    const dustBase = tree * CANOPY_DUST_PER_TREE
    for (let k = 0; k < CANOPY_DUST_PER_TREE; k++) {
      this.canopyDust.brightness[dustBase + k] = 0
      this.canopyDust.sizes[dustBase + k] = 0
    }
  }

  private buildTile(slot: number, tx: number, tz: number): void {
    const w = world()
    /**
     * THE SPECIES MIX, and the reason it is four multipliers rather than four counts.
     *
     * These three species share ONE stream — `place` draws 18 trees, then 7 tufts, then 5
     * bloom patches, in that order, forever. If `species.trees` changed how many trees
     * were DRAWN, every tuft and every bloom in the world would shift by the difference:
     * a schema field for one species silently re-rolling two others, which is exactly what
     * LAWS §3 exists to forbid. Because each multiplier scales only the ACCEPTANCE TEST —
     * applied after the draw that placed the thing — turning the trees down leaves every
     * bloom exactly where it was. SCHEMA.md §0.
     */
    const mTrees = w.species.trees
    const mTufts = w.species.tufts
    const mBlooms = w.species.blooms
    /**
     * PHASE 4 · THE SAME TILE IN THE WORLD BEING TENDED FROM.
     *
     * A tile is packed BY THE UNION during a transition: a tree, tuft or bloom patch gets
     * its slots if it stands in EITHER garden, and `aMarkGrow` carries which. That is what
     * keeps slot identity stable across the window — a mark that arrives cannot displace one
     * that is leaving — and when the two gardens are the same garden the union packing IS
     * the Phase 2.6 packing, mark for mark, which is what keeps the authored fixture
     * byte-identical (TENDING.md §4.2).
     */
    const wFrom = fromWorld()
    const pair = tending()
    const diffFlora = pair && tend().reach.flora
    const diffColour = pair && tend().reach.colour
    const fTrees = wFrom.species.trees
    const fTufts = wFrom.species.tufts
    const fBlooms = wFrom.species.blooms
    const place = rngFor(w.stream.floraTile(tx, tz))
    const col = rngFor(w.stream.floraColor(tx, tz))
    // TWO NEW STREAMS (LAWS §3). Neither draw may go into `place` or `col`: those decide
    // where every tree, tuft and dab in the world is, and inserting a value into either
    // would re-roll the whole garden to add a glow to eight of its flowers.
    //
    // CANONICAL DRAW ORDER for `lumen` — LAW, fixed arity:
    //   1 per tree (× TREE_MAX_PER_TILE), then 1 per tuft, then 1 per bloom patch.
    // CANONICAL DRAW ORDER for `cdust` — LAW, fixed arity:
    //   u, v, w, size, brightness  (× CANOPY_DUST_PER_TREE × TREE_MAX_PER_TILE)
    const lumen = rngFor(w.stream.floraLumen(tx, tz))
    const cdust = rngFor(w.stream.canopyDust(tx, tz))
    // A THIRD NEW STREAM (Phase 2.6, LAWS §3). Same argument as `floraLumen`'s, one phase
    // later: the trunk's curvature must not be able to move a leaf.
    //
    // CANONICAL DRAW ORDER for `bow` — LAW, fixed arity:
    //   amplitude, azimuth  (× TREE_MAX_PER_TILE)
    const bow = rngFor(w.stream.trunkBow(tx, tz))
    /**
     * A FOURTH NEW STREAM (form lane, LAWS §3) — the tree's ARCHITECTURE.
     *
     * Same argument as `trunkBow`'s, one lane later and one level up: where a tree's limbs go
     * must not be able to move a leaf, a bush or a flower, and `place` decides all three.
     *
     * CANONICAL DRAW ORDER for `arm` — LAW, fixed arity, `ARM_DRAWS_PER_TREE` per tree slot:
     *   1 fork
     *   then per branch slot (× BRANCH_MAX_PER_TREE): attach, lean, reach, azimuth, bow, bowAz
     *   then per lobe slot (× CROWN_LOBES_MIN + BRANCH_MAX_PER_TREE): jitter, squash, spread,
     *        azimuth, height
     */
    const arm = rngFor(w.stream.treeArm(tx, tz))
    const armature = hasArmature()
    const ox = tx * FLORA_TILE
    const oz = tz * FLORA_TILE
    const markBase = slot * FLORA_PER_TILE
    const trunkBase = slot * TRUNKS_PER_TILE
    const crownBase = slot * CROWN_MARKS_PER_TILE
    let m = markBase
    const markEnd = markBase + FLORA_PER_TILE
    let c = crownBase
    const crownEnd = crownBase + CROWN_MARKS_PER_TILE

    // ── trees (grove-gated) ──
    Flora.crownScratch.fill(0)
    let living = 0
    const entrance = PAINTED_GARDEN ? paintedEntrance(w.spawn, w.facing ?? 0) : []
    for (let i = 0; i < TREE_MAX_PER_TILE; i++) {
      // ── WHERE THE CANDIDATE STANDS ──
      // Two draws, exactly as before. In `scatter` they are the tile; in `stand` they are the
      // wander inside this candidate's own lattice cell, which is what makes a minimum
      // separation a fact about the placement rather than a hope about the noise. The lattice
      // is world-space and divides the tile exactly, so a cell does not care which tile built
      // it — see `TREE_CELLS` in config.ts.
      const ux = place()
      const uz = place()
      let x: number
      let z: number
      if (TREE_CELLS > 0) {
        const cxi = i % TREE_CELLS
        const czi = (i / TREE_CELLS) | 0
        x = ox + (cxi + 0.5 + (ux - 0.5) * TREE_CELL_JITTER) * TREE_CELL
        z = oz + (czi + 0.5 + (uz - 0.5) * TREE_CELL_JITTER) * TREE_CELL
      } else {
        x = ox + ux * FLORA_TILE
        z = oz + uz * FLORA_TILE
      }
      const accept = place()
      const heightU = place()
      const trunkU = place()
      const crownRU = place()
      const crownHU = place()
      const crownNU = place()
      const leanA = place() * Math.PI * 2
      const leanU = place()
      const lumenU = lumen()
      const bowU = bow()
      const bowAzU = bow()
      const painted = PAINTED_GARDEN ? paintedCandidate(w.seed, tx, tz, i, x, z, heightU, crownRU, entrance) : null
      if (painted) { x = painted.x; z = painted.z }
      const blossom = painted?.blossom ?? false

      // Squared: grove edges thin out, centres pack. The second clause is the grand tree's
      // clearing — see GRAND_CLEARING_R. It gates EXISTENCE only, so arity is untouched.
      //
      // THERE IS NO DENSITY CEILING HERE, and there was one for about an hour. A cap on the
      // grove's weight took the thin fraction from 97.1% to 21.9% and then stopped: the tail
      // is emergents, and a tile holding one is over budget however few trees it holds. What
      // decides the population is `plantWhatFits` in PASS 2 — the tile's own crown budget,
      // which is the thing that was limiting the picture all along. See its note.
      const grove = groveAt(x, z)
      const existsB = painted ? paintedExists(w.schema, painted, grove, accept, entrance)
        : accept < grove * grove * mTrees && !inGrandClearing(x, z, w)
      const existsA = painted && pair ? paintedExists(wFrom.schema, painted, groveFrom(x, z), accept, entrance) : diffFlora
        ? accept < groveFrom(x, z) ** 2 * fTrees && !inGrandClearing(x, z, wFrom)
        : existsB
      const exists = existsA || existsB
      // Where this tree sits in the tile's own reveal sequence. By SPECIES SLOT rather than
      // by mark index, so a sparse tile reveals in the same order a dense one does: trees,
      // then bushes, then flowers, which is the order the stream draws them in.
      const order = (i / TREE_MAX_PER_TILE) * 0.6
      const treeSlot = trunkBase + i * LIMBS_PER_TREE
      const dustBase = (slot * TREE_MAX_PER_TILE + i) * CANOPY_DUST_PER_TREE
      const row = this.rowAt(slot, i)

      /**
       * THE CROWN'S OWN STREAM, per TREE (form lane).
       *
       * Phase 2.6 drew the crown's dabs out of `place`, at fixed arity over
       * `TREE_CROWN_MARKS[1]` slots whether the tree existed or not — 18 × 560 × 9 draws per
       * tile, most of them thrown away. Keyed per tree instead, the arity obligation is
       * discharged by the KEY rather than by the loop: nothing downstream of this tree reads
       * this stream, so a tree that does not exist draws NOTHING and a tree that takes 3,000
       * dabs in the near field and 500 here cannot shift anything by disagreeing with itself.
       *
       * That is what makes the near field affordable, and it is also what lets the coarse
       * tile build get cheaper in a lane that triples the mark count.
       *
       * CANONICAL DRAW ORDER for `dab` / `dabCol` — LAW, per crown mark:
       *   dab:    u, v, w, size, rotation        dabCol: hue, sat, light, anchor
       */
      if (!exists) {
        for (let k = 0; k < CANOPY_DUST_PER_TREE; k++) {
          cdust()
          cdust()
          cdust()
          cdust()
          cdust()
        }
        // The armature stream is keyed per TILE, so its arity is still owed even by a tree
        // that is not there.
        for (let k = 0; k < ARM_DRAWS_PER_TREE; k++) arm()
        this.unplant(slot, i)
        continue
      }

      /**
       * A LUMINOUS CROWN (LAWS §9's few, raised at near range by the Phase 2.5 brief).
       * About one tree in eighteen — which, at the grove densities this world carries,
       * is one or two per grove. Not "trees glow": one tree in this grove is lit, and the
       * rest of the grove is what makes that legible.
       */
      const lumenCrown = lumenU < LUMEN_CROWN_SHARE

      const gy = heightFor(x, z)
      // ── THE SIZE HIERARCHY (Phase 2.6 §3) ──
      // A SKEWED height, then every other dimension scaled BY it. In `trees=uniform` the
      // skew is 1 and all four exponents are 0, so this is Phase 2.5 exactly.
      const height = painted ? painted.height
        : lerp(TREE_HEIGHT[0], TREE_HEIGHT[1], Math.pow(heightU, TREE_HEIGHT_SKEW))
      const scale = height / TREE_HEIGHT_REF
      const trunkR = lerp(TREE_TRUNK_R[0], TREE_TRUNK_R[1], trunkU) * Math.pow(scale, TREE_SCALE_TRUNK_R)
      const crownR = painted ? painted.width
        : lerp(TREE_CROWN_R[0], TREE_CROWN_R[1], crownRU) * Math.pow(scale, TREE_SCALE_CROWN_R)
      const crownH = lerp(TREE_CROWN_H[0], TREE_CROWN_H[1], crownHU) * Math.pow(scale, TREE_SCALE_CROWN_H)
      // The dab scales with the tree, so the stipple's ANGULAR frequency is what stays
      // constant across the hierarchy rather than its world size. See TREE_SCALE_DAB.
      const dabScale = Math.pow(scale, TREE_SCALE_DAB)
      const coreSize = TREE_CROWN_CORE_SIZE * dabScale
      const rimSize = TREE_CROWN_RIM_SIZE * dabScale
      // FORM II · LEAN IS A DIAL (`TREE_LEAN`), gained by where this tree sits in the height
      // DISTRIBUTION rather than by its raw draw — the same distinction the bow already makes,
      // and for the same reason: the distribution is skewed, so only the first number means
      // "tall". A sapling stands up; an emergent leaves the plumb line and stays gone.
      const tallLean = (height - TREE_HEIGHT[0]) / (TREE_HEIGHT[1] - TREE_HEIGHT[0])
      const leanM =
        leanU * TREE_LEAN * lerp(TREE_LEAN_HEIGHT_GAIN[0], TREE_LEAN_HEIGHT_GAIN[1], tallLean)
      const lean = new Vector3(Math.cos(leanA) * leanM, 0, Math.sin(leanA) * leanM)

      // The trunk stops INSIDE the crown. Running it to full height leaves a bare pole
      // poking out of the foliage, which is the single most reliable way to make a
      // stipple crown read as a lollipop.
      const trunkH = height * 0.8
      // ── THE BOW (Phase 2.6 §1) ──
      // Amplitude as a fraction of trunk height, gained by where this tree sits in the
      // height DISTRIBUTION rather than by its raw `heightU` draw — the distribution is
      // skewed, so the two are not the same number and only the first one means "tall".
      let trunkBowX = 0
      let trunkBowZ = 0
      if (LOOKDEV.trunk === 'bowed') {
        const tall = (height - TREE_HEIGHT[0]) / (TREE_HEIGHT[1] - TREE_HEIGHT[0])
        const amp =
          lerp(TRUNK_BOW_FRAC[0], TRUNK_BOW_FRAC[1], bowU) *
          trunkH *
          lerp(TRUNK_BOW_HEIGHT_GAIN[0], TRUNK_BOW_HEIGHT_GAIN[1], tall)
        const az = bowAzU * Math.PI * 2
        trunkBowX = Math.cos(az) * amp
        trunkBowZ = Math.sin(az) * amp
      }

      // ── THE ARMATURE (form lane §1) ──
      // The trunk is limb 0 of the same list its branches are in, so "does the leader taper
      // and bow like a branch" is not a question this file can answer two ways.
      const A = treeArmature(arm, {
        paintedIdentity: `${w.seed}:${tx}:${tz}:${i}`,
        paintedHabit: painted?.anchor?.habit,
        paintedStyle: painted?.style,
        blossom,
        x,
        z,
        gy,
        height,
        trunkH,
        trunkR,
        crownR,
        crownH,
        leanX: lean.x,
        leanZ: lean.z,
        trunkBowX,
        trunkBowZ,
      })

      for (let k = 0; k < LIMBS_PER_TREE; k++) {
        const limb = A.limbs[k]
        const s = treeSlot + k
        this.limbShadow.write(s, limb ?? null)
        if (!limb) {
          this.trunks.hide(s)
          continue
        }
        this.trunks.set(
          s,
          limb.x,
          limb.y,
          limb.z,
          limb.radius,
          limb.length,
          limb.radius,
          limb.rotX,
          limb.rotY,
          limb.rotZ,
          WOODLAND_BARK[painted?.style ?? 0],
          0,
        )
        if (pair) this.trunks.setPair(s, existsA ? 1 : 0, existsB ? 1 : 0, order, WOODLAND_BARK[painted?.style ?? 0])
        this.trunks.setWoodland(s, painted?.style ?? 0)
        if (LOOKDEV.trunk === 'bowed') this.trunks.setBow(s, limb.bowX, limb.bowZ)
      }

      // THE QUERY SURFACE reports the REALISED envelope — what the lobes occupy — and never
      // the nominal ellipsoid. `bestCanopySpot` derives the vault shot from this, so a crown
      // record that described the shape the crown used to be would aim that shot at a tree
      // that is no longer there (LAWS §7).
      const qi = (slot * TREE_MAX_PER_TILE + i) * 4
      this.crowns[qi] = A.cx
      this.crowns[qi + 1] = A.cy
      this.crowns[qi + 2] = A.cz
      this.crowns[qi + 3] = A.cr

      // ── THE TREE TABLE ── what the near field re-renders from.
      this.treeTable[row + T_EXISTS] = 1
      this.woodlandStyles[row / TREE_ROW] = painted?.style ?? 0
      this.paintedPrintScale[row / TREE_ROW] = A.lobes[0]?.printScale ?? 1
      this.paintedPresence?.set([existsA ? 1 : 0, existsB ? 1 : 0, order], (slot * TREE_MAX_PER_TILE + i) * 3)
      this.treeTable[row + T_X] = x
      this.treeTable[row + T_Z] = z
      this.treeTable[row + T_HEIGHT] = height
      this.treeTable[row + T_CROWN_R] = A.cr
      this.treeTable[row + T_CROWN_H] = crownH
      this.treeTable[row + T_DAB] = dabScale
      this.treeTable[row + T_LUMEN] = lumenCrown ? 1 : 0
      this.treeTable[row + T_CX] = A.cx
      this.treeTable[row + T_CY] = A.cy
      this.treeTable[row + T_CZ] = A.cz
      this.treeTable[row + T_CH] = A.ch
      this.treeTable[row + T_NLOBES] = A.lobes.length
      // THE SHADE, from the same lobes, in the same pass. Written here rather than from a
      // second walk over the tree table so the proxy cannot be one rebuild behind the crown.
      this.crownShadow.write((slot * TREE_MAX_PER_TILE + i) * LOBE_SLOTS_PER_TREE, A.lobes)
      for (let k = 0; k < A.lobes.length; k++) {
        const l = A.lobes[k]
        this.treeTable[row + T_LOBE0 + k * TREE_LOBE_STRIDE] = l.x
        this.treeTable[row + T_LOBE0 + k * TREE_LOBE_STRIDE + 1] = l.y
        this.treeTable[row + T_LOBE0 + k * TREE_LOBE_STRIDE + 2] = l.z
        this.treeTable[row + T_LOBE0 + k * TREE_LOBE_STRIDE + 3] = l.r
        if (PAINTED_GARDEN) {
          const o = row + T_LOBE0 + k * TREE_LOBE_STRIDE
          this.treeTable[o + 4] = l.h; this.treeTable[o + 5] = l.d ?? l.r
          this.treeTable[o + 6] = l.phase ?? 0; this.treeTable[o + 7] = l.hue ?? 0.23
          this.treeTable[o + 8] = l.light ?? 0.8; this.treeTable[o + 9] = l.blossom ? 1 : 0
        }
      }

      // ── the coarse crown ── (wanted here, filled in PASS 2 below)
      const wantCrown = PAINTED_GARDEN ? Math.round(blossom ? 11000 : 7200 + height * 260) : armature
        ? crownMarkCount(
            A.cr,
            A.ch,
            meanDabRadius(coreSize, rimSize),
            crownNU,
          )
        : LOOKDEV.crown === 'phase26'
          ? crownMarkCount(crownR, crownH, meanDabRadius(coreSize, rimSize), crownNU)
          : Math.round(lerp(TREE_CROWN_MARKS[0], TREE_CROWN_MARKS[1], crownNU))
      // PASS 1 records what this crown WANTS. Nothing is filled yet — the tile's budget is
      // shared, and a share cannot be decided one tree at a time (see `shareCrown`).
      const sc = i * CROWN_SCRATCH
      Flora.crownScratch[sc] = wantCrown
      Flora.crownScratch[sc + 1] = existsA ? 1 : 0
      Flora.crownScratch[sc + 2] = existsB ? 1 : 0
      Flora.crownScratch[sc + 3] = order
      Flora.crownScratch[sc + 4] = coreSize
      Flora.crownScratch[sc + 5] = rimSize
      Flora.crownScratch[sc + 6] = painted?.anchor ? -1 : accept
      living++

      // ── canopy dust: ONE SUBSTANCE inside the vault (brief §2c) ──
      // Placed in the crown's own envelope and allowed a little past it, because a crown
      // should shed. Uniform-in-volume like the dabs, so the dust is where the foliage is
      // rather than a halo drawn around it.
      for (let k = 0; k < CANOPY_DUST_PER_TREE; k++) {
        const u = cdust()
        const v = cdust()
        const ww = cdust()
        const sU = cdust()
        const bU = cdust()
        const dRad = Math.cbrt(ww) * CANOPY_DUST_SPREAD
        const dTheta = u * Math.PI * 2
        const dPhi = Math.acos(2 * v - 1)
        const dSp = Math.sin(dPhi)
        const di = dustBase + k
        this.canopyDust.positions[di * 3] = A.cx + A.cr * dRad * dSp * Math.cos(dTheta)
        this.canopyDust.positions[di * 3 + 1] = A.cy + A.ch * dRad * Math.cos(dPhi)
        this.canopyDust.positions[di * 3 + 2] = A.cz + A.cr * dRad * dSp * Math.sin(dTheta)
        this.canopyDust.brightness[di] = powerLawBrightness(bU, CANOPY_DUST_BRIGHT)
        this.canopyDust.sizes[di] =
          CANOPY_DUST_SIZE[0] + (CANOPY_DUST_SIZE[1] - CANOPY_DUST_SIZE[0]) * sU ** 2
      }
    }
    /**
     * PASS 2 · PLANT WHAT FITS, AND FILL IT.
     *
     * `plantWhatFits` drops candidates until the survivors all clear the coverage floor, then
     * returns the share they are filled at — one factor for the whole tile, so a crowded tile's
     * crowns thin TOGETHER between 1.45 and 2.60 rather than the first two taking everything.
     * A candidate it dropped is retracted here, not left standing: PASS 1 already wrote its
     * trunk and its shade. Runs in slot order, so the crown range is packed in exactly the
     * order it was before.
     */
    for (let i = 0; i < TREE_MAX_PER_TILE; i++) {
      Flora.wantView[i] = Flora.crownScratch[i * CROWN_SCRATCH]
      Flora.marginView[i] = Flora.crownScratch[i * CROWN_SCRATCH + 6]
    }
    const scale = plantWhatFits(
      Flora.wantView,
      Flora.marginView,
      TREE_MAX_PER_TILE,
      CROWN_MARKS_PER_TILE,
      CROWN_COVER_FLOOR / CROWN_DAB_COVER,
    )
    if (scale < this.crownShare) this.crownShare = scale
    for (let i = 0; i < TREE_MAX_PER_TILE; i++) {
      const sc = i * CROWN_SCRATCH
      const wantCrown = Flora.crownScratch[sc]
      // The meter is written for EVERY slot, including the empty ones — a stale grant left
      // behind by the tree that used to stand in this slot would read as a full crown in a
      // tile that has since emptied.
      const meter = slot * TREE_MAX_PER_TILE + i
      this.treeWanted[meter] = wantCrown
      this.treeGranted[meter] = 0
      if (wantCrown <= 0) continue
      // DROPPED FOR BUDGET. PASS 1 planted it; the tile turned out not to be able to pay for
      // it at a coverage that reads as a mass, so it is taken back out — trunk, shade, query
      // entry and canopy dust — and counted.
      if (Flora.wantView[i] <= 0) {
        this.unplant(slot, i)
        this.treeWanted[meter] = 0
        this.unaffordable++
        living--
        continue
      }
      const row = this.rowAt(slot, i)
      const nLobes = this.treeTable[row + T_NLOBES]
      const lobes: Lobe[] = []
      for (let k = 0; k < nLobes; k++) lobes.push(treeLobe(this.treeTable, row, k, this.paintedPrintScale[row / TREE_ROW], this.woodlandStyles[row / TREE_ROW] as WoodlandStyle))
      if (!lobes.length) continue
      const nCrown = shareOf(wantCrown, scale, living, CROWN_MARKS_PER_TILE)
      if (this.paintedMass) writeMasses(this.paintedMass, meter * LOBE_SLOTS_PER_TREE,
        LOBE_SLOTS_PER_TREE, lobes, `${w.seed}:painted:v1:mass:${tx}:${tz}:${i}`,
        Flora.crownScratch[sc + 1], Flora.crownScratch[sc + 2], Flora.crownScratch[sc + 3], diffColour)
      this.treeGranted[meter] = nCrown
      if (nCrown < wantCrown) this.crownClamped++
      const dab = rngFor(w.stream.treeCrown(tx, tz, i))
      const dabCol = rngFor(w.stream.treeCrownColor(tx, tz, i))
      c = fillCrown(
        this.crownMarks,
        c,
        crownEnd,
        lobes,
        nCrown,
        Flora.crownScratch[sc + 4],
        Flora.crownScratch[sc + 5],
        dab,
        dabCol,
        this.treeTable[row + T_LUMEN] ? LUMEN_CROWN_MARK_SHARE : 0,
        diffColour,
        pair
          ? {
              a0: Flora.crownScratch[sc + 1],
              a1: Flora.crownScratch[sc + 2],
              order: Flora.crownScratch[sc + 3],
            }
          : null,
      )
    }

    // Retire the tail of this tile's crown range.
    for (; c < crownEnd; c++) this.crownMarks.hide(c)
    this.tileGeneration[slot]++

    const uBase = slot * (TUFT_MAX_PER_TILE + BLOOM_MAX_PER_TILE) * 4
    for (let k = 0; k < (TUFT_MAX_PER_TILE + BLOOM_MAX_PER_TILE) * 4; k++) this.understoryTable[uBase + k] = 0

    // ── bushes (density-gated) ──
    //
    // FORM LANE, ledger item 2. The measurement said v1's bush and v2's tuft carry the same
    // GRAIN and that v1's carries 58× the COVER (V1-FORM §3) — so this is not a re-styling,
    // it is a mound where there was a scatter. Three changes, and only the third costs marks:
    //
    //   · the footprint comes IN to a bush's actual size (TUFT_RADIUS), which raises the
    //     realised coverage before a single mark is added;
    //   · the silhouette becomes LOBED — 2–5 sub-lobes at varied radii, offsets and heights,
    //     plus a whole-bush lean, so no two read as the same object;
    //   · the count goes up to carry that silhouette.
    for (let i = 0; i < TUFT_MAX_PER_TILE; i++) {
      const x = ox + place() * FLORA_TILE
      const z = oz + place() * FLORA_TILE
      const accept = place()
      const radU = place()
      const hU = place()
      const nU = place()
      const lobeU = place()
      const leanAU = place()
      const leanMU = place()
      // Drawn but unused: a bush is a bush, and a glowing bush is a different world. The
      // draw stays so the `lumen` stream's arity is fixed per SPECIES SLOT rather than per
      // species that happens to use it today — adding luminous bushes later must not
      // re-roll which flowers glow.
      lumen()
      const existsB = accept < densityAt(x, z) * (0.85 * mTufts)
      const existsA = diffFlora ? accept < densityFrom(x, z) * (0.85 * fTufts) : existsB
      const exists = existsA || existsB
      const order = 0.6 + (i / TUFT_MAX_PER_TILE) * 0.25
      const radius = lerp(TUFT_RADIUS[0], TUFT_RADIUS[1], radU)
      const height = lerp(TUFT_HEIGHT[0], TUFT_HEIGHT[1], hU)
      const n = Math.round(lerp(TUFT_MARKS[0], TUFT_MARKS[1], nU))
      const gy = heightFor(x, z)
      // THE LOBES. Drawn from the SAME two values that already decided this bush's size and
      // density rather than from new draws — a bush's shape and its mass are one decision,
      // and reading them off one pair of values is what keeps a fat bush a dense one.
      const nLobes =
        armature ? BUSH_LOBES[0] + Math.floor(lobeU * (BUSH_LOBES[1] - BUSH_LOBES[0] + 1)) : 1
      if (exists) {
        const u = uBase + i * 4
        this.understoryTable[u] = x
        this.understoryTable[u + 1] = z
        this.understoryTable[u + 2] = radius
        this.understoryTable[u + 3] = 1
      }
      const leanA = leanAU * Math.PI * 2
      const leanM = armature ? leanMU * BUSH_LEAN : 0
      for (let k = 0; k < TUFT_MARKS[1]; k++) {
        const u = place()
        const v = place()
        const ww = place()
        const sU = place()
        const rotU = place()
        const hueU = col()
        const satU = col()
        const lightU = col()
        const anchorU = col()
        if (!exists || k >= n || m >= markEnd) continue

        let mx: number
        let my: number
        let mz: number
        if (armature) {
          // Which lobe this mark belongs to comes off its own `u` draw, so the lobes fill in
          // the seeded order the transition reveals them in.
          const li = Math.min(nLobes - 1, Math.floor(u * nLobes))
          const lAz = (li / nLobes) * Math.PI * 2 + li * 1.13
          const lSpread = lerp(BUSH_LOBE_SPREAD[0], BUSH_LOBE_SPREAD[1], ((li * 0.618) % 1)) * radius
          const lR = lerp(BUSH_LOBE_R_FRAC[0], BUSH_LOBE_R_FRAC[1], ((li * 0.382 + 0.21) % 1)) * radius
          const lH = height * (0.55 + 0.45 * ((li * 0.7 + 0.3) % 1))
          // Uniform-in-volume inside the lobe, then squashed: a bush is a mound and the
          // lower half is in the ground.
          const rad = Math.cbrt(ww)
          const theta = v * Math.PI * 2
          const phi = Math.acos(2 * ((u * nLobes) % 1) - 1)
          const sp = Math.sin(phi)
          const cx0 = x + Math.cos(lAz) * lSpread
          const cz0 = z + Math.sin(lAz) * lSpread
          mx = cx0 + lR * rad * sp * Math.cos(theta)
          mz = cz0 + lR * rad * sp * Math.sin(theta)
          const lift = lH * (0.35 + 0.5 * rad * Math.cos(phi))
          // THE LEAN, applied as a shear that grows with height — the whole bush tips, which
          // is the gesture that stops a row of them reading as a row.
          mx += Math.cos(leanA) * leanM * lift
          mz += Math.sin(leanA) * leanM * lift
          my = heightFor(mx, mz) + Math.max(0.01, lift)
        } else {
          const rad = Math.sqrt(u)
          const theta = v * Math.PI * 2
          mx = x + radius * rad * Math.cos(theta)
          mz = z + radius * rad * Math.sin(theta)
          my = heightFor(mx, mz) + height * (0.15 + 0.85 * ww * (1 - rad * 0.6))
        }
        const size = lerp(TUFT_MARK_SIZE[0], TUFT_MARK_SIZE[1], sU * sU)
        const bHue = armature ? hueU * BUSH_HUE_COMPRESS : hueU
        const cc = anchoredMarkColor(bHue, satU, lightU)
        const cFrom = diffColour ? anchoredMarkColorFrom(bHue, satU, lightU) : cc
        const lit = anchorU < (cc.bloom ? ANCHOR_SHARE_BLOOM : ANCHOR_SHARE_FOLIAGE)
        const ember = lit ? (cc.bloom ? EMBER_GAIN_BLOOM : EMBER_GAIN_FOLIAGE) : 0
        const tuftSlot = m++
        this.understory.set(
          tuftSlot,
          mx,
          my,
          mz,
          size,
          size * 1.35,
          size,
          rotU * 2,
          rotU * 5,
          rotU,
          cFrom.linear,
          ember,
          TUFT_FEATHER,
        )
        if (pair) this.understory.setPair(tuftSlot, existsA ? 1 : 0, existsB ? 1 : 0, order, cc.linear)
      }
      void gy
    }

    // ── flowers (density × bloom-bias gated) ──
    //
    // FORM LANE, ledger item 2. A patch of FLOWERS rather than a patch of dabs. Each flower
    // is the smallest grammar that still reads as one — a stem up a seeded lean, petals on
    // the golden angle tilted out from the axis, and a centre — and the petal COUNT and TILT
    // are drawn per flower, so a bell, a cone and an open head are one grammar rather than
    // three species (v1 has six presets; v2 gets variety instead of a taxonomy).
    for (let i = 0; i < BLOOM_MAX_PER_TILE; i++) {
      const x = ox + place() * FLORA_TILE
      const z = oz + place() * FLORA_TILE
      const accept = place()
      const radU = place()
      const nU = place()
      /**
       * A LUMINOUS BLOOM PATCH (brief §2b). About one patch in seven glows as a WHOLE
       * PATCH rather than as a sparkle inside one. That distinction is the entire content
       * of the decision: `ANCHOR_SHARE_BLOOM` already lights 12% of the dabs in every
       * patch, and 12% of a patch reads as glitter. A patch where every dab is lit reads
       * as a light in the garden — which is the thing the near field did not have.
       */
      const lumenPatch = lumen() < LUMEN_BLOOM_SHARE
      // MAX, not the product it was — see `BLOOM_FROM_COVER`. A bare region is allowed to be
      // a flowering one.
      const existsB = accept < bloomWeight(densityAt(x, z), bloomBiasAt(x, z)) * mBlooms
      const existsA = diffFlora
        ? accept < bloomWeight(densityFrom(x, z), bloomBiasFrom(x, z)) * fBlooms
        : existsB
      const exists = existsA || existsB
      const order = 0.85 + (i / BLOOM_MAX_PER_TILE) * 0.15
      const radius = lerp(BLOOM_RADIUS[0], BLOOM_RADIUS[1], radU)
      const nFlowers = armature
        ? FLOWERS_PER_PATCH[0] + Math.floor(nU * (FLOWERS_PER_PATCH[1] - FLOWERS_PER_PATCH[0] + 1))
        : 0
      const n = Math.round(lerp(BLOOM_MARKS[0], BLOOM_MARKS[1], nU))
      if (exists) {
        const u = uBase + (TUFT_MAX_PER_TILE + i) * 4
        this.understoryTable[u] = x
        this.understoryTable[u + 1] = z
        this.understoryTable[u + 2] = radius
        this.understoryTable[u + 3] = 2
      }

      if (!armature) {
        for (let k = 0; k < BLOOM_MARKS[1]; k++) {
          const u = place()
          const v = place()
          const liftU = place()
          const sU = place()
          const rotU = place()
          const hueU = col()
          const satU = col()
          const lightU = col()
          const anchorU = col()
          if (!exists || k >= n || m >= markEnd) continue
          const rad = Math.sqrt(u)
          const theta = v * Math.PI * 2
          const mx = x + radius * rad * Math.cos(theta)
          const mz = z + radius * rad * Math.sin(theta)
          const size = lerp(BLOOM_MARK_SIZE[0], BLOOM_MARK_SIZE[1], sU)
          const my = heightFor(mx, mz) + size + liftU * 0.22
          const cc = anchoredMarkColor(0.845 + hueU * 0.155, satU, lightU)
          const cFrom = diffColour ? anchoredMarkColorFrom(0.845 + hueU * 0.155, satU, lightU) : cc
          const lit = anchorU < ANCHOR_SHARE_BLOOM
          const ember = lumenPatch ? LUMEN_EMBER_GAIN : lit ? EMBER_GAIN_BLOOM : 0
          const bloomSlot = m++
          this.understory.set(
            bloomSlot, mx, my, mz, size, size, size, rotU * 4, rotU * 7, rotU * 2,
            cFrom.linear, ember, BLOOM_FEATHER, lumenPatch ? EMBER_LUMA_CAP_LUMINOUS : EMBER_LUMA_CAP,
          )
          if (pair) this.understory.setPair(bloomSlot, existsA ? 1 : 0, existsB ? 1 : 0, order, cc.linear)
        }
        continue
      }

      // FIXED ARITY over the patch's whole budget: `FLOWERS_PER_PATCH[1]` flowers, each of
      // `FLOWER_MARKS_MAX` marks, drawn for whether or not this patch has that many.
      /**
       * ── ONE FLOWER, TO v1'S RECIPE ─────────────────────────────────────────
       *
       * Mined from v1's `buildFlower` rather than re-invented — see the note on
       * `FLOWERS_PER_PATCH` in config.ts for the measured table and for what the first attempt
       * got wrong (every part an order of magnitude small, and no head at all).
       *
       * FIXED ARITY (LAWS §12): every draw below is made for every flower slot in the patch,
       * whatever species it turns out to be and whether or not it exists.
       *   place: species, u, v, stemH, headR, petals, bow, bowAz, leanX, leanZ
       *   then per petal slot: length jitter, pitch jitter, spacing jitter
       */
      for (let f = 0; f < FLOWERS_PER_PATCH[1]; f++) {
        const speciesU = place()
        const fu = place()
        const fv = place()
        const stemU = place()
        const headU = place()
        const petalU = place()
        const bowU = place()
        const bowAzU = place()
        const leanXU = place()
        const leanZU = place()

        // ── THE BLOOM'S ONE COLOUR ──
        // Three draws, PER FLOWER, on the colour stream. Every petal and the head read these
        // and only these, so a bloom is one colour and the meadow is many. See
        // `FLOWER_PETAL_MIX` for why the saturation comes down and the lightness goes up.
        const bloomHueU = col()
        const bloomSatU = col()
        const bloomLightU = col()
        const bloomMix = lerp(FLOWER_PETAL_MIX[0], FLOWER_PETAL_MIX[1], bloomSatU)
        // Into the bloom tail of the anchor table, so a flower is a flower and not lit foliage.
        const bloomFloor = bloomSeedFloor()
        const petalHue = bloomFloor + bloomHueU * (1 - bloomFloor)
        const petalSat = bloomSatU * (1 - FLOWER_PETAL_MUTE * bloomMix)
        const petalLight = bloomLightU + (1 - bloomLightU) * FLOWER_PETAL_LIFT * bloomMix

        let si = 0
        while (si < FLOWER_SPECIES_WEIGHTS.length - 1 && speciesU >= FLOWER_SPECIES_WEIGHTS[si]) si++
        const species = FLOWER_SPECIES[si]
        const alive = exists && f < nFlowers

        const rad = Math.sqrt(fu)
        const theta = fv * Math.PI * 2
        const fx = x + radius * rad * Math.cos(theta)
        const fz = z + radius * rad * Math.sin(theta)
        const fgy = heightFor(fx, fz)

        const sh = FLOWER_STEM_H_BY_SPECIES[species]
        const stemH = lerp(sh[0], sh[1], stemU) * FLOWER_SCALE
        const hr = FLOWER_HEAD_R_BY_SPECIES[species]
        const headR = lerp(hr[0], hr[1], headU) * FLOWER_SCALE
        const pc = FLOWER_PETALS_BY_SPECIES[species]
        const petals = pc[0] + Math.floor(petalU * (pc[1] - pc[0] + 1))
        const squash = FLOWER_HEAD_SQUASH[species]
        const headYhalf = headR * squash
        const [lenScale, widScale] = FLOWER_PETAL_SHAPE[species]
        const pitch0 = (FLOWER_PITCH_BY_SPECIES[species] * Math.PI) / 180

        // ── THE STEM IS A CURVE (v1 §1) ──
        // A single-arch bow toward a seeded azimuth, plus a whole-path lean. Sampled rather
        // than swept: this world has marks, not tubes, so the arc is drawn by overlapping
        // marks along it — which is the same trick the form lane's stem already used, at a
        // length where it now shows.
        const bowAz = bowAzU * Math.PI * 2
        const bowAmp = lerp(FLOWER_STEM_BOW[0], FLOWER_STEM_BOW[1], bowU) * stemH
        const leanX = (leanXU - 0.5) * 2 * FLOWER_LEAN_MAX
        const leanZ = (leanZU - 0.5) * 2 * FLOWER_LEAN_MAX
        const at = (t: number): [number, number, number] => {
          const bow = bowAmp * Math.sin(t * Math.PI)
          const px = bow * Math.cos(bowAz) + leanX * t * stemH
          const py = t * stemH
          const pz = bow * Math.sin(bowAz) + leanZ * t * stemH
          return [fx + px, fgy + py, fz + pz]
        }
        const tip = at(1)
        const near = at(1 - 1 / (FLOWER_STEM_MARKS * 2))
        const tdx = tip[0] - near[0]
        const tdy = tip[1] - near[1]
        const tdz = tip[2] - near[2]
        const tl = Math.max(1e-5, Math.hypot(tdx, tdy, tdz))
        // ── THE HEAD SITS ON THE CURVED TIP (v1 §2) ──
        // Offset up the tip TANGENT by its own Y-half, so the stem enters the bloom and a bent
        // stem cannot detach it.
        const hx = tip[0] + (tdx / tl) * headYhalf
        const hy = tip[1] + (tdy / tl) * headYhalf
        const hz = tip[2] + (tdz / tl) * headYhalf
        const stemR = lerp(FLOWER_STEM_R[0], FLOWER_STEM_R[1], headU) * FLOWER_SCALE

        // ── the stem's marks ──
        for (let k = 0; k < FLOWER_STEM_MARKS; k++) {
          const hueU = col()
          const satU = col()
          const lightU = col()
          col()
          if (!alive || m >= markEnd) continue
          const t = (k + 0.5) / FLOWER_STEM_MARKS
          const [mx, my, mz] = at(t)
          // A stem is FOLIAGE. Biasing it into the bloom tail would give every flower in the
          // garden a pink stalk.
          //
          // LIFTED IN VALUE, because the last round's stems were drawn and could not be SEEN:
          // a foliage-dark line 2.4 cm across, against grass of the same register, left every
          // bloom looking unsupported. The lift is on the lightness seed only — the hue and the
          // clamp are untouched, so this cannot invent a colour the register does not hold.
          const sLight = lightU * (1 - FLOWER_STEM_LIFT) + FLOWER_STEM_LIFT
          const cc = anchoredMarkColor(0.22 + hueU * 0.3, satU, sLight)
          const cFrom = diffColour ? anchoredMarkColorFrom(0.22 + hueU * 0.3, satU, sLight) : cc
          const sl = m++
          this.understory.set(
            sl, mx, my, mz,
            stemR, (stemH / FLOWER_STEM_MARKS) * 0.62, stemR,
            0, bowAz, 0,
            cFrom.linear, 0, BLOOM_FEATHER,
          )
          if (pair) this.understory.setPair(sl, existsA ? 1 : 0, existsB ? 1 : 0, order, cc.linear)
        }

        // ── the head ── one squashed mark, or an orb dome (v1's thistle / lantern)
        const orbs = FLOWER_ORB_DOME[species]
        for (let k = 0; k < FLOWER_HEAD_MARKS; k++) {
          const hueU = col()
          const satU = col()
          const lightU = col()
          const anchorU = col()
          if (!alive || m >= markEnd) continue
          if (orbs === 0 && k > 0) continue
          if (orbs > 0 && k >= orbs) continue
          let mx = hx
          let my = hy
          let mz = hz
          let r = headR
          let ry = headYhalf
          if (orbs > 0) {
            // A small fibonacci shell of stippled orbs over a squashed dome — v1's orbDome.
            const t = (k + 0.5) / orbs
            const phi = Math.acos(1 - 2 * t)
            const az = k * GOLDEN_ANGLE
            const sp = Math.sin(phi)
            mx += headR * sp * Math.cos(az)
            my += headR * FLOWER_ORB_SQUASH * Math.cos(phi)
            mz += headR * sp * Math.sin(az)
            r = headR * FLOWER_ORB_FRAC
            ry = r
          }
          // The bloom's own colour, with only a whisper of value play between orbs.
          const hl = clamp(petalLight + (lightU - 0.5) * FLOWER_PETAL_VALUE_JITTER, 0, 0.999)
          const cc = mutedBloomColor(petalHue, petalSat, hl)
          const cFrom = diffColour ? mutedBloomColorFrom(petalHue, petalSat, hl) : cc
          const lit = anchorU < ANCHOR_SHARE_BLOOM
          const ember = lumenPatch ? LUMEN_EMBER_GAIN : lit ? EMBER_GAIN_BLOOM : 0
          void hueU
          void satU
          const sl = m++
          this.understory.set(
            sl, mx, my, mz, r, ry, r, 0, k * GOLDEN_ANGLE, 0,
            cFrom.linear, ember, BLOOM_FEATHER,
            lumenPatch ? EMBER_LUMA_CAP_LUMINOUS : EMBER_LUMA_CAP,
          )
          if (pair) this.understory.setPair(sl, existsA ? 1 : 0, existsB ? 1 : 0, order, cc.linear)
        }

        // ── THE PETALS HINGE BY THEIR INNER END (v1 §3) ──
        // On a ring FLOATED past the head's surface, at the head's upper SHOULDER, pitched up
        // so the corolla opens as a cup. The mark's centre is then half a petal further out
        // along its own axis — which is what makes a ring of petals a bloom rather than a
        // scatter of cards on a circle.
        const ringR = headR + FLOWER_PETAL_FLOAT[species] * FLOWER_SCALE
        for (let k = 0; k < FLOWER_PETAL_SLOTS; k++) {
          const jLen = place()
          const jPitch = place()
          const jSpace = place()

          // ABSOLUTE, not a multiple of the head — see `FLOWER_PETAL_LEN`.
          const len =
            lerp(FLOWER_PETAL_LEN[0], FLOWER_PETAL_LEN[1], jLen) *
            lenScale *
            FLOWER_SCALE *
            (1 - FLOWER_PETAL_JITTER + 2 * FLOWER_PETAL_JITTER * jLen)
          const pitch = pitch0 + ((jPitch - 0.5) * 2 * FLOWER_PITCH_JITTER_DEG * Math.PI) / 180
          const psi =
            (k / petals) * Math.PI * 2 +
            ((jSpace - 0.5) * 2 * FLOWER_SPACING_JITTER_DEG * Math.PI) / 180
          const cpsi = Math.cos(psi)
          const spsi = Math.sin(psi)
          const cp = Math.cos(pitch)
          const sp = Math.sin(pitch)
          // Inner anchor on the floated ring at the head's shoulder.
          const ax = hx + ringR * cpsi
          const ay = hy + headYhalf * FLOWER_PETAL_SHOULDER
          const az = hz + ringR * spsi
          const wide = (len / 2) * FLOWER_PETAL_WIDTH * (widScale / lenScale)

          // TWO MARKS ALONG THE AXIS — narrow at the hinge, broad at the tip. See
          // `FLOWER_PETAL_MARKS`: one diamond cannot be a spatula.
          for (let q = 0; q < FLOWER_PETAL_MARKS; q++) {
            const hueU = col()
            const satU = col()
            const lightU = col()
            const anchorU = col()
            if (!alive || k >= petals || m >= markEnd) continue

            const t = FLOWER_PETAL_AT[q]
            const along = len * t
            const mx = ax + along * cpsi * cp
            const my = ay + along * sp
            const mz = az + along * spsi * cp
            // Each mark spans its share of the petal's length, so the two overlap rather than
            // butt — a gap between them would read as two petals, which is the failure the
            // stem's own mark spacing already taught this file.
            const half = (len / FLOWER_PETAL_MARKS) * 0.78
            const w = wide * FLOWER_PETAL_SPREAD[q]

            // ONE HUE PER BLOOM. The petal reuses its flower's anchor and its muted saturation
            // exactly, and varies ONLY in value — v1's per-flower `valueJit`, one level down and
            // deliberately small. `hueU` and `satU` are still DRAWN, because arity is owed by the
            // slot (LAWS §12); they are simply not what decides a petal's colour any more.
            const pl = clamp(petalLight + (lightU - 0.5) * FLOWER_PETAL_VALUE_JITTER, 0, 0.999)
            const cc = mutedBloomColor(petalHue, petalSat, pl)
            const cFrom = diffColour ? mutedBloomColorFrom(petalHue, petalSat, pl) : cc
            const lit = anchorU < ANCHOR_SHARE_BLOOM
            const ember = lumenPatch ? LUMEN_EMBER_GAIN : lit ? EMBER_GAIN_BLOOM : 0
            void hueU
            void satU
            const sl = m++
            this.understory.set(
              sl, mx, my, mz,
              half, half * FLOWER_PETAL_THICK, w,
              0, -psi, pitch,
              cFrom.linear, ember, BLOOM_FEATHER,
              lumenPatch ? EMBER_LUMA_CAP_LUMINOUS : EMBER_LUMA_CAP,
            )
            if (pair) this.understory.setPair(sl, existsA ? 1 : 0, existsB ? 1 : 0, order, cc.linear)
          }
        }

        // ── THE LANTERN'S FILAMENTS ── orb-tipped strings arcing out and up from the dome.
        const filaments = FLOWER_FILAMENTS[species]
        for (let k = 0; k < FLOWER_FILAMENT_SLOTS; k++) {
          const jAz = place()
          const jRise = place()
          for (let q = 0; q < FLOWER_FILAMENT_MARKS; q++) {
            const hueU = col()
            const satU = col()
            const lightU = col()
            col()
            if (!alive || k >= filaments || m >= markEnd) continue
            const az = (k / Math.max(1, filaments)) * Math.PI * 2 + (jAz - 0.5) * 0.8
            const rise = headR * lerp(FLOWER_FILAMENT_RISE[0], FLOWER_FILAMENT_RISE[1], jRise)
            // Two string marks then the tip orb, so the orb reads as floating off the end.
            const isTip = q === FLOWER_FILAMENT_MARKS - 1
            const t = isTip ? 1.08 : (q + 0.6) / FLOWER_FILAMENT_MARKS
            const out = headR * (0.5 + 1.1 * t)
            const mx = hx + Math.cos(az) * out
            const my = hy + headR * FLOWER_ORB_SQUASH * 0.5 + rise * t
            const mz = hz + Math.sin(az) * out
            const r = isTip ? headR * FLOWER_FILAMENT_TIP_FRAC : headR * 0.05
            const cc = anchoredMarkColor(0.845 + hueU * 0.155, satU, lightU)
            const cFrom = diffColour ? anchoredMarkColorFrom(0.845 + hueU * 0.155, satU, lightU) : cc
            const sl = m++
            this.understory.set(
              sl, mx, my, mz, r, isTip ? r : rise * 0.4, r, 0, az, 0,
              cFrom.linear, isTip ? LUMEN_EMBER_GAIN : 0, BLOOM_FEATHER,
              EMBER_LUMA_CAP_LUMINOUS,
            )
            if (pair) this.understory.setPair(sl, existsA ? 1 : 0, existsB ? 1 : 0, order, cc.linear)
          }
        }
      }
    }

    // Retire the tail of this tile's understory range.
    for (; m < markEnd; m++) this.understory.hide(m)
    if (m > this.markHigh) this.markHigh = m
  }

  /**
   * The nearest crown whose horizontal footprint contains (x, z) — i.e. the canopy you
   * are standing under, if any. Returns null in the open.
   */
  canopyOver(x: number, z: number): { x: number; y: number; z: number; r: number } | null {
    let best: { x: number; y: number; z: number; r: number } | null = null
    let bestD = Infinity
    for (const crowns of this.crownSets()) {
      for (let i = 0; i < crowns.length; i += 4) {
        const r = crowns[i + 3]
        if (r <= 0) continue
        const dx = crowns[i] - x
        const dz = crowns[i + 2] - z
        const d = Math.sqrt(dx * dx + dz * dz)
        if (d > r) continue
        if (d < bestD) {
          bestD = d
          best = { x: crowns[i], y: crowns[i + 1], z: crowns[i + 2], r }
        }
      }
    }
    return best
  }

  /** Densest canopy within `radius` of (x, z): the point with the most crown area over
   *  it. Used to aim the under-canopy shot at a real canopy rather than at a guess. */
  bestCanopySpot(x: number, z: number, radius: number): { x: number; z: number; cover: number } {
    const sets = this.crownSets()
    let best = { x, z, cover: -1 }
    for (let dz = -radius; dz <= radius; dz += 1.5) {
      for (let dx = -radius; dx <= radius; dx += 1.5) {
        const px = x + dx
        const pz = z + dz
        let cover = 0
        for (const crowns of sets) {
          for (let i = 0; i < crowns.length; i += 4) {
            const r = crowns[i + 3]
            if (r <= 0) continue
            const ex = crowns[i] - px
            const ez = crowns[i + 2] - pz
            const d = Math.sqrt(ex * ex + ez * ez)
            if (d < r) cover += 1 - d / r
          }
        }
        if (cover > best.cover) best = { x: px, z: pz, cover }
      }
    }
    return best
  }

  /** Every crown in the world the query surface knows about — the tiled ones and, if it
   *  exists, the grand tree's lobes. The vault shot is DERIVED from this (LAWS §7), so a
   *  landmark the query could not see would be a landmark the shot list quietly stopped
   *  aiming at. */
  private crownSets(): Float32Array[] {
    // The landmark's lobes are zeroed when there is no landmark, and both queries skip a
    // crown of radius 0 — so this needs no flag and cannot go stale.
    return [this.crowns, this.grand.crowns]
  }
}
