/** One CPU planting rule for the renderer and the fresh-seed entry predicate.
 * Consumes no historical placement draws; identities keep their own kind stream. */
import { rngFor } from '../engine/rng'
import { GRAND_CLEARING_R, GRAND_TREE_XZ, TREE_CELL, TREE_CELLS } from './config'
import { STATURE_HEIGHT, STATURE_REF, type GardenSchema } from './schema'
import { WOODLAND, woodlandStyle, type WoodlandStyle } from './woodland'

export interface EntranceTree { x: number; z: number; height: number; width: number; blossom: boolean; habit?: 'open' | 'pendant'; style?: WoodlandStyle }

export function paintedEntrance(spawn: readonly number[], facing: number): EntranceTree[] {
  const c = Math.cos(facing), s = Math.sin(facing)
  // Frame the approach from its shoulders. Keep the blossom beside the destination's
  // sightline, and the taller crowns at a distance commensurate with their width.
  return [[-18, -32, 16, 5], [21, -32, 18, 5], [-32, -42, 20, 6], [-14, -30, 4.5, 3.8]]
    .map((v, id) => ({ x: spawn[0] + c * v[0] + s * v[1],
      z: spawn[1] - s * v[0] + c * v[1], height: v[2], width: v[3], blossom: id === 3,
      habit: id === 0 ? 'open' as const : id === 1 ? 'pendant' as const : undefined,
      style: ([1, 3, 4, 0] as const)[id] }))
}

export function paintedCandidate(seed: string, tx: number, tz: number, i: number,
  x: number, z: number, heightU: number, crownU: number, entrance: readonly EntranceTree[]) {
  const anchor = TREE_CELLS > 0 ? entrance.find(a => Math.floor(a.x / TREE_CELL) === Math.floor(x / TREE_CELL)
    && Math.floor(a.z / TREE_CELL) === Math.floor(z / TREE_CELL)) : undefined
  const kind = rngFor(`${seed}:painted:v2:kind:${tx}:${tz}:${i}`)
  // Retain the original short-circuit: anchored slots consume one kind draw, others two.
  const blossom = anchor?.blossom ?? kind() < 0.23, blossomU = kind()
  const height = anchor?.height ?? (blossom ? 4.5 + heightU * 1.8 : 11 + Math.pow(heightU, 0.7) * 10)
  const style = blossom ? 0 : anchor?.style ?? woodlandStyle(`${seed}:${tx}:${tz}:${i}`)
  const profile = WOODLAND[style]
  // The entrance widths already describe narrow framing trees. Preserve that scale;
  // field trees inherit the profile's broader/slimmer proportion at their same location.
  return { x: anchor?.x ?? x, z: anchor?.z ?? z, height: height * profile.height * (anchor && style === 3 ? .90 : 1),
    width: anchor ? anchor.width * (style === 3 ? .80 : 1) : height * (0.65 + crownU * 0.25) * profile.width,
    blossom, blossomU, anchor, habit: anchor?.habit, style }
}

export function paintedExists(schema: GardenSchema, tree: ReturnType<typeof paintedCandidate>,
  field: number, accept: number, entrance: readonly EntranceTree[]): boolean {
  if (schema.species.trees <= 0) return false
  const bloom = { none: 0, rare: 0.10, occasional: 0.28, frequent: 0.65, abundant: 1 }[schema.palette.blooms]
  if (tree.blossom && (bloom <= 0 || (!tree.anchor && tree.blossomU >= bloom))) return false
  if (tree.anchor) return schema.groves.corridor
  if (entrance.some(a => Math.hypot(tree.x - a.x, tree.z - a.z) < (a.blossom ? 4 : 10))) return false
  const clearing = schema.grandTree.present ? GRAND_CLEARING_R * STATURE_HEIGHT[schema.grandTree.stature] / STATURE_REF : 0
  return accept < field * field * schema.species.trees
    && Math.hypot(tree.x - GRAND_TREE_XZ[0], tree.z - GRAND_TREE_XZ[1]) >= clearing
}
