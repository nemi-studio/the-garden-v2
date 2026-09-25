/**
 * VALUE STRUCTURE — the one output transform.
 *
 * THE COLOUR-SPACE LAW (LAWS.md §5), the whole pipeline in one place:
 *
 *   1. Everything is AUTHORED in sRGB (world/palette.ts) and transferred to linear ONCE,
 *      at authoring time. Nothing downstream ever sees an sRGB byte.
 *   2. The scene renders into a LINEAR HDR buffer (`pass()` → HalfFloatType). Lighting,
 *      haze and additive marks all composite in linear, unbounded above.
 *   3. This file applies exactly ONE tone transform: exposure → contrast about a pivot →
 *      saturation → highlight roll-off → black lift.
 *   4. three applies exactly ONE sRGB encode at the very end, via
 *      `renderOutput(node, NoToneMapping, SRGBColorSpace)`. The renderer's own tone
 *      mapping is pinned to NoToneMapping precisely so it cannot become a second
 *      transform.
 *
 * If `srgbToLinear` ever appears inside a shader that is not a material's authored-colour
 * seam, the law is broken and the picture is wrong by a gamma.
 *
 * The numbers are PROVISIONAL — LOOK.md directional targets, not final taste:
 *   · mid-tone mass ≥ 30% of pixels in wide shots
 *   · p50 luma ≥ 55 (of 255)
 *   · blacks never clipped past 0.5%
 * The black lift makes the third guarantee STRUCTURAL rather than lucky: after the lift
 * no path through this function can reach 0. The charter's darkness is a PLACEMENT.
 */

import {
  NoToneMapping,
  RenderPipeline,
  SRGBColorSpace,
  type PerspectiveCamera,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu'
import { luminance, mix, pass, screenCoordinate, smoothstep, uniform, vec3, vec4 } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js'
import {
  BLACK_LIFT,
  CONTRAST,
  CONTRAST_PIVOT,
  DEFOCUS_FAR,
  DEFOCUS_FLOOR,
  DEFOCUS_MAX,
  DEFOCUS_NEAR,
  DEFOCUS_SIGMA,
  EXPOSURE,
  DITHER,
  LENS_BLOOM_RADIUS,
  LENS_BLOOM_STRENGTH,
  LENS_BLOOM_THRESHOLD,
  GRAIN_LIVE,
  GRAIN_STILL,
  SATURATION,
  TONE_START,
} from '../world/config'
import { LOOKDEV } from '../lookdev'
import { DRAWN_GARDEN } from './drawnGarden'

type TSL = any

/**
 * Highlight roll-off. Identity below the knee `s`; above it, a hyperbolic shoulder
 * `s + d·u/(u+d)` (d = 1−s, u = x−s) which is C1-continuous with the identity and
 * asymptotes to exactly 1.
 *
 * Chosen over a filmic S-curve deliberately: an S-curve pulls the mid-tones DOWN, and
 * the mid-tone mass this charter asks for is placed by the palette and the lighting.
 * The output transform's job is to keep it, not to re-decide it. Written branch-free
 * (`min` + `max`) so both halves are one expression on the GPU.
 */
function rollOff(x: TSL): TSL {
  const d = 1.0 - TONE_START
  const u = x.sub(TONE_START).max(0.0)
  return x.min(TONE_START).add(u.mul(d).div(u.add(d)))
}

/**
 * GRAIN — the two jobs, as named presets (LAWS §10). ONE implementation, two intensity
 * constants: LIVE is what the world wears while you are in it; STILL is heavier, for
 * capture and print, where a frame is looked at rather than moved through.
 */
export type GrainPreset = 'live' | 'still'

/** Amplitude, in linear units before the black lift. Driven by `setGrain`. */
export const grainAmount = uniform(GRAIN_LIVE * LOOKDEV.grain)
/** Discrete phase index, `floor(t · GRAIN_HZ)`. Driven by the timeline, never by a clock. */
export const grainPhase = uniform(0)
/**
 * GRAIN CELL SIZE, in device pixels — the renderer's pixel ratio, set by `Engine.resize`.
 *
 * Phase 2 seeded the grain off the raw device pixel, which meant that at DPR 2 the grain
 * had a period of half a CSS pixel and the display's own downsample averaged most of it
 * away before anyone saw it. Half the audit's finding is right here: the amplitude was set
 * by reading the shader, and the shader was describing a signal the viewer never received.
 *
 * Quantising the seed to a CSS pixel makes the grain a property of the PICTURE rather than
 * of the buffer, so `GRAIN_LIVE` means the same thing at DPR 1 and DPR 2 and the measured
 * σ in `tools/grain.mjs` is the number a person actually sees.
 */
export const grainPixel = uniform(1)

export function setGrain(preset: GrainPreset): void {
  grainAmount.value = (preset === 'still' ? GRAIN_STILL : GRAIN_LIVE) * LOOKDEV.grain
}

export function buildOutput(
  renderer: WebGPURenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  options: { grain?: boolean; dither?: boolean } = {},
): RenderPipeline {
  // The renderer must not tone map. There is one transform and it is right here.
  renderer.toneMapping = NoToneMapping
  renderer.outputColorSpace = SRGBColorSpace

  const scenePass: TSL = pass(scene, camera)
  let c: TSL = scenePass.rgb

  // 0 — THE POST STACK (Phase 2.5, the second half of the softness direction).
  //
  //     Everything here runs in LINEAR HDR, BEFORE the tone transform, which is the only
  //     place it can be correct: bloom is light spilling in the lens and defocus is light
  //     landing in the wrong place, and both of those happen to radiance, not to graded
  //     bytes. Doing either after the roll-off would be blurring a picture of light rather
  //     than blurring light.
  //
  //     It is also all a PURE FUNCTION OF THE FRAME — no accumulation, no reprojection, no
  //     history — so it costs nothing in LAWS §2 and the determinism gate covers it for
  //     free. That rules out TAA-class antialiasing on principle rather than on taste.
  if (LOOKDEV.post && !DRAWN_GARDEN) {
    // FAR-FIELD DEFOCUS. A soft copy of the frame, mixed in by distance. Not a bokeh DoF:
    // there is no aperture in this world and no focus plane to justify, and the reference
    // paintings do not defocus their distance so much as stop resolving it (ref 04's far
    // trunks). It also does the job MSAA cannot, which is to stop a field of 1–3 pixel
    // marks crawling at the horizon.
    const soft: TSL = gaussianBlur(scenePass, null, DEFOCUS_SIGMA)
    // `getViewZNode` is negative-forward view depth; distance is its magnitude.
    const dist: TSL = scenePass.getViewZNode().negate()
    const w: TSL = smoothstep(DEFOCUS_NEAR, DEFOCUS_FAR, dist)
      .mul(DEFOCUS_MAX - DEFOCUS_FLOOR)
      .add(DEFOCUS_FLOOR)
    c = mix(c, soft.rgb, w)

    // BLOOM — a WIDENING of light that is already in the frame, not a glow added to it.
    // Threshold sits above the sky and the lit marks and below the pole cores and the
    // luminous few, so what blooms is what the charter already calls a destination.
    // Fed the DEFOCUSED image on purpose: a bloom struck off the sharp frame re-sharpens
    // the very edges the defocus just softened.
    c = c.add(bloom(c, LENS_BLOOM_STRENGTH * LOOKDEV.bloom, LENS_BLOOM_RADIUS, LENS_BLOOM_THRESHOLD).rgb)
  }

  // 1 — exposure, in linear.
  c = c.mul(EXPOSURE)

  // 2 — contrast about a mid pivot, applied MULTIPLICATIVELY (log-space):
  //         y = p · (x/p)^k
  //     rather than the obvious y = (x−p)·k + p. The additive form has a zero crossing
  //     at x = p(k−1)/k — with k = 1.12 and p = 0.19 that is linear 0.020, i.e. every
  //     value below sRGB byte 40 gets crushed to black and its hue with it. A black lift
  //     applied afterwards would hide that in the clip statistic while the shadow
  //     separation was already gone. The multiplicative form cannot cross zero, so the
  //     charter's "placed, not crushed" survives contact with the contrast knob.
  c = c.max(1e-6).div(CONTRAST_PIVOT).pow(CONTRAST).mul(CONTRAST_PIVOT)

  // 3 — saturation about luminance. The refs sit at sat-mean 0.44–0.58: coloured, not
  //     neon (SIGNATURES §4).
  const l: TSL = luminance(c)
  c = mix(vec3(l), c, DRAWN_GARDEN ? 1.0 : SATURATION).max(0.0)

  // 4 — the single highlight roll-off. Nothing here touches the mid-tones.
  c = rollOff(c)

  // 5 — GRAIN. Deliberately placed BEFORE the black lift, not after: grain is signed,
  //     and grain applied last could push a shadow pixel to zero and quietly break the
  //     one guarantee LAWS §6 makes structural. With the lift downstream, no path
  //     through this function can still reach 0.
  //
  //     DETERMINISTIC FROM BIRTH. v1's film grain came from a library that clocked off
  //     accumulated frame deltas while its comment claimed to be static; pinning it cost
  //     that lane a virtual clock, an rAF hijack and a 90-frame pump. v2's advances in
  //     DISCRETE steps of the VIRTUAL clock — `floor(t · GRAIN_HZ)` — so a pinned t is a
  //     pinned grain field, and 12 steps and 60 steps at the same t are the same bytes.
  //
  //     Scaled by c^(1/3) rather than by c: grain that scales linearly with luminance
  //     disappears exactly where film grain is most visible (the mid-shadows).
  if (options.grain !== false) {
    const cell: TSL = screenCoordinate.div(grainPixel).floor()
    const grainSeed: TSL = cell.x.mul(311.7).add(cell.y.mul(1471.3)).add(DRAWN_GARDEN ? 0 : grainPhase.mul(97.13))
    const g: TSL = grainSeed.sin().mul(43758.5453).fract().sub(0.5)
    c = c.add(g.mul(c.max(1e-5).pow(1 / 3)).mul(grainAmount).mul(DRAWN_GARDEN ? 1.65 : 1)).max(0.0)
  }

  // 6 — the black lift.
  c = c.mul(1.0 - BLACK_LIFT).add(BLACK_LIFT)

  // 7 — dither. This world is almost entirely smooth gradients (a sky that is one long
  //     ramp, haze that dissolves a whole landscape into it), and 8-bit output BANDS on
  //     exactly that. Half an output LSB of noise breaks the contours for nearly free.
  //
  //     Two properties matter. It is applied in LINEAR but scaled by dLinear/dSrgb =
  //     (2.4/1.055)·c^(1.4/2.4), so half an LSB stays half an LSB across the whole
  //     range instead of vanishing in the shadows and shouting in the highlights. And
  //     it is a pure function of SCREEN POSITION — no clock, no frame counter — so it
  //     costs nothing in determinism: the same pixel gets the same nudge forever.
  if (options.dither !== false) {
    const seed: TSL = screenCoordinate.x.mul(1973.0).add(screenCoordinate.y.mul(9277.0))
    const n: TSL = seed.mul(12.9898).sin().mul(43758.5453).fract().sub(0.5)
    c = c.add(n.mul(c.max(1e-5).pow(1.4 / 2.4)).mul(DITHER)).max(0.0)
  }

  const pipeline = new RenderPipeline(renderer)
  pipeline.outputNode = vec4(c, 1.0)
  // three now performs the ONE sRGB encode — and, with NoToneMapping, nothing else.
  pipeline.outputColorTransform = true
  return pipeline
}
