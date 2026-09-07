/** A second isolated art study. No production constants or saved description fields.
 * Every new random sequence is owned by this namespace; parent-object streams do not
 * depend on the number of surface marks drawn on another object. */
export const SEED = 'the-garden-v2'
export const ORIGIN = { x: -180, z: 130 }
export function pathX(z: number): number { return Math.sin(z * 0.065) * 2.8 }
export const CANOPY_STREAMS = {
  structure: (id: number) => `${SEED}:painted:v1:structure:${id}`,
  surface: (id: number) => `${SEED}:painted:v1:surface:${id}`,
  fringe: (id: number) => `${SEED}:painted:v1:fringe:${id}`,
  pigment: `${SEED}:painted:v1:pigment`,
}

/** x,z,height,crown width. A dominant vault, a quieter opening, then layered distant
 * crowns. These are engine-authored scene composition, never schema coordinates. */
export const CANOPY_TREES: readonly (readonly [number, number, number, number])[] = [
  [-11, -8, 16, 16], [14, -27, 18, 14], [-19, -48, 20, 15],
  [23, -49, 12, 9], [-26, -62, 17, 11], [35, -80, 12, 8],
  [-30, -88, 16, 10], [-42, -113, 15, 9], [36, -123, 17, 11],
  [-10, -148, 13, 9], [17, -172, 17, 12], [-50, -186, 19, 14],
  [-5.5, -24, 4.5, 3.8],
]
