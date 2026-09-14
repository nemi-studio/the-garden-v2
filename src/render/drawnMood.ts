/** Prose-addressable mood in the drawn vocabulary. These resolve existing registers;
 * they do not add schema controls or change pigment, geometry, light placement or time. */
import { Color } from 'three/webgpu'
import { SKY_COLOURS, type AirRegister, type SkyRegister } from '../world/schema'
import { colorOf } from '../world/palette'

/** Maximum distant ink lifted into the sky wash. Settled is the approved v3 exposure;
 * asking for mist adds a legible pale wash without returning to opaque volumetric fog. */
export const DRAWN_AIR_COVERAGE: Readonly<Record<AirRegister, number>> = {
  clear: 0.015,
  settled: 0.045,
  hazy: 0.24,
  misted: 0.42,
}

function chroma(register: SkyRegister): Color {
  const sky = SKY_COLOURS[register].night
  const c = colorOf(sky.upper).lerp(colorOf(sky.horizon), 0.2)
  const luma = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722
  return c.multiplyScalar(1 / luma)
}
const reference = chroma('dusk-teal')

/** Tint the paper portion of the sky as well as its very dark pigment. The old cream
 * addition drowned the night registers' small hue differences. A zero-luminance offset
 * exposes their existing warm/cool direction; the approved entry remains exactly zero.
 * Color.sub clamps negatives, so signed offsets are calculated component by component. */
export function drawnSkyOffset(register: SkyRegister): Color {
  if (register === 'dusk-teal') return new Color(0, 0, 0)
  const c = chroma(register)
  return new Color((c.r - reference.r) * 0.018, (c.g - reference.g) * 0.018, (c.b - reference.b) * 0.018)
}
