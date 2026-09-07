/** Local art study only. No schema fields or production defaults are defined here.
 * New RNG identities are namespaced here; existing world streams are never consumed.
 * Object IDs own independent streams, so changing one plant cannot reroll another. */
export const STUDY_SEED = 'the-garden-v2'
export const ORIGIN = { x: -180, z: 130 }
export const STREAMS = {
  tree: (id: number) => `${STUDY_SEED}:passage:v1:tree:${id}`,
  grass: (id: number) => `${STUDY_SEED}:passage:v1:grass:${id}`,
  flower: (id: number) => `${STUDY_SEED}:passage:v1:flower:${id}`,
  flowerColour: (id: number) => `${STUDY_SEED}:passage:v1:flower-colour:${id}`,
} as const

/** The route is a composition in this study, not a new garden-schema placement field. */
export function pathX(z: number): number {
  return Math.sin(z * 0.065) * 2.8
}

export const TREE_PLACES: readonly (readonly [number, number, number])[] = [
  [-6.2, 2, 9.2], [7.5, -7, 11], [-7.4, -17, 12], [8.4, -25, 10.8],
  [-9, -35, 12.5], [9.2, -44, 13], [-10, -56, 11], [12, -64, 13.5],
  [-15, -9, 11], [19, -18, 12], [-19, -33, 14], [21, -45, 12],
  [-23, -58, 14], [25, -67, 13], [-17, -79, 12], [20, -89, 13],
  [-35, -100, 14], [40, -118, 16], [-18, -128, 14], [24, -146, 15],
]

export const FLOWER_PATCHES: readonly (readonly [number, number, number])[] = [
  [-2.4, 5, 1], [2.9, 1, 1.2], [-3.4, -4, 1.4], [3.2, -12, 1.3],
  [-5.0, -21, 1.5], [1.2, -28, 1.2], [-5, -38, 1.8], [4.0, -48, 1.8],
  [-5, -60, 1.8], [4, -70, 1.6], [-11, -10, 2], [13, -31, 2],
]
