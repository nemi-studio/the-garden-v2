/** Locked source shot: the opening frame of the saved editorial natural-walk master.
 * No URL/schema input can alter this edition. Replace only with an authored decision. */
export const AMBIENT_SHOT = {
  id: 'woodland-entry-ambient-v1',
  seed: 'the-garden-v2',
  spawn: [-200, 148] as [number, number],
  position: [-200, -0.4362434844738283, 148] as [number, number, number],
  target: [-199.29255710359132, -0.4362434844738283, 138.0250551606377] as [number, number, number],
  fov: 46,
  aspect: 16 / 9,
  time: 0,
} as const

export const AMBIENT_LIMITS = { fps: 30, minDpr: 2, shadowSize: 1024 } as const

/** Render a locked 16:9 picture and crop it with CSS, as the source video does. */
export function ambientSize(width: number, height: number, deviceRatio: number) {
  const w = Math.max(width, height * AMBIENT_SHOT.aspect, 1)
  const h = w / AMBIENT_SHOT.aspect
  // Preserve native device detail, with a Retina floor. No fixed backing-store cap.
  const ratio = Math.max(AMBIENT_LIMITS.minDpr, Number.isFinite(deviceRatio) ? deviceRatio : 1)
  return { width: Math.max(1, Math.floor(w * ratio)), height: Math.max(1, Math.floor(h * ratio)), dpr: ratio }
}
