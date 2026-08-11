/**
 * THE MARK'S OWN LIGHTING MODEL — soft dabs, not lit crystals.
 *
 * The walk finding Phase 2.5 exists to answer: the marks read as *hard geometric solids*.
 * Three separable things were making them do that, and only one of them was the geometry.
 *
 *   1. FLAT FACETS. An `OctahedronGeometry(1, 0)` shades in eight discrete plateaus with
 *      hard creases between them. At a 0.5 m crown dab seen from 4 m that is not a leaf,
 *      it is a cut gem. Fixed in `marks.ts` by handing the material a SPHERICAL normal
 *      (`normalize(p − centre)`) instead of the face normal — the same eight triangles,
 *      shaded as the ball they are standing in for. It costs nothing and it is the single
 *      largest part of the change.
 *
 *   2. THE TERMINATOR. Lambert's `max(N·L, 0)` puts a hard curve across every mark where
 *      the light stops, and 109,000 hard curves read as 109,000 edges. This file's
 *      WRAPPED diffuse pushes the terminator past 90°: `(N·L + w)/(1 + w)`. A dab lit from
 *      one side still has a lit side and a shadow side — the two-tone-per-mark that makes
 *      a clump read as foliage (DECISIONS, Part B) is untouched — but the transition
 *      between them is a long ramp instead of a crease.
 *
 *   3. SPECULAR. `MeshStandardNodeMaterial` at roughness 0.9 still puts a broad GGX lobe
 *      on every facet, and a broad lobe on a flat facet is a FLASH: it is what made the
 *      crowns read as scattered glass chips in `grove-walk`. Pigment does not do that.
 *      There is no specular term below at all — the charter's substance is matte,
 *      authored pigment, and a mark is a touch of paint.
 *
 * ── Why a lighting model and not a hand-rolled `emissiveNode` fake ─────────────
 * Because the lights are real and they move. `PoleLights` drives two directionals whose
 * bearing is re-measured from the witness every tick and whose intensity is a function of
 * `t`, plus a hemisphere fill that carries most of the shadow-side value (LOOK.md §6 is a
 * lighting decision before it is a grade decision). Reimplementing that in a material
 * means reimplementing the long dusk in a second place, and the second place drifts.
 * Extending `PhongLightingModel` keeps ONE light rig and changes only the BRDF.
 *
 * `PhongLightingModel` rather than `PhysicalLightingModel` deliberately: its `indirect()`
 * is the plain `irradiance · Lambert` we want (the hemisphere fill lands intact), and its
 * `direct()` is the only thing being replaced. The physical model would drag a GGX
 * multiscatter term and an IBL path through the compiler for a material that wants
 * neither.
 */

import { PhongLightingModel } from 'three/webgpu'
import { diffuseColor, float, normalView } from 'three/tsl'
import { MARK_WRAP } from '../world/config'
import { PAINT, temper, vnoise } from '../paint'

type TSL = any

/** Lambert's normalisation. `BRDF_Lambert` is not on three's public export surface; this
 *  is that function, and it is one multiply. */
const lambert = (albedo: TSL): TSL => albedo.mul(1 / Math.PI)

/**
 * Wrapped Lambert, no specular. `w = 0` is exactly Lambert; `w = 1` lights the whole
 * sphere and the mark goes flat. The shipped value is in `config.ts`.
 *
 * Divided by `(1 + w)` rather than left unnormalised, so wrapping REDISTRIBUTES the
 * mark's light around the terminator instead of adding light to the frame. That is what
 * lets the softness pass leave the endpoint grades where they were: a softer mark is not
 * a brighter one.
 *
 * ── PAINT PROOFING · lever (a) `ramp` ────────────────────────────────────────
 *
 * `local` is the fragment's offset from its own mark's centre, handed in by `marks.ts`, and
 * it is `null` unless the `ramp` lever is on. When it is null this class is the class it has
 * always been: `direct()` takes the untouched branch, the same three nodes are emitted, and
 * the shader compiles to the same source (LAWS §16 — see `paint.ts` for the whole argument
 * about why the gate is a JavaScript branch and not a uniform at zero).
 */
export class SoftMarkLightingModel extends PhongLightingModel {
  /** The fragment's position in its own mark's frame. Only non-null when `ramp` is on. */
  private readonly local: TSL

  constructor(local: TSL = null) {
    super(false) // specular off — the flag exists, and this is exactly what it is for
    this.local = local
  }

  direct({ lightDirection, lightColor, reflectedLight }: any): void {
    const w = float(MARK_WRAP)
    const dotNL: TSL = (normalView as TSL).dot(lightDirection)
    const wrapped: TSL = dotNL.add(w).div(w.add(1.0)).clamp()

    if (PAINT.ramp.on && this.local) {
      const p = PAINT.ramp.v
      /**
       * THE AUTHORED LIGHT RESPONSE, in three moves.
       *
       * 1 · DITHER FIRST, QUANTISE SECOND. The noise is added to the light term BEFORE the
       *     floor, not blended into the result after it — which is the difference between a
       *     broken edge and a clean edge with grain sprinkled over it. Ordered noise moved
       *     across a threshold is how a step boundary becomes ragged, and raggedness at the
       *     boundary is the whole reason a quantised ramp reads as PAINT rather than as a
       *     posterise filter. Scaled by `1/steps` so `dither` is in units of ONE STEP and
       *     the same 0.55 means the same thing at two plateaus and at four.
       *
       * 2 · THE PLATEAUS ARE EVENLY SPACED AND THE ENDS ARE PINNED. `floor(w·n)` clamped to
       *     `n−1` and divided by `n−1` puts the darkest plateau at exactly 0 and the lit one
       *     at exactly 1, so turning the lever up REDISTRIBUTES the mark's response instead
       *     of dimming it. Without the pin, four steps and two steps differ in exposure as
       *     well as in structure, and a sheet comparing them compares the wrong thing.
       *
       * 3 · TEMPERATURE, NOT HUE. The step index drives `temper` — see `paint.ts` for why a
       *     YIQ hue rotation is the wrong parameterisation for "shadows cool, lit warm" on a
       *     light that is already at hue 34°.
       *
       * It acts on the DIRECT term only. The hemisphere fill (`indirect`, inherited
       * untouched) is what carries the shadow side of every mark in this world — LOOK §6 is
       * a lighting decision before it is a grade decision — and quantising that as well would
       * plateau the ambient bed, which is not a light response, it is the floor of the
       * histogram. So the darkest ramp step is dark-but-placed rather than black, and the
       * cool end of the temperature swing is doing what the fill already does, harder.
       */
      const noise: TSL = vnoise(this.local.mul(p.ditherFreq))
      const dithered: TSL = wrapped.add(noise.sub(0.5).mul(p.dither / p.steps))
      const idx: TSL = dithered.mul(p.steps).floor().clamp(0, p.steps - 1)
      const q: TSL = idx.div(p.steps - 1)
      const tinted: TSL = temper(lightColor, q.mul(2).sub(1).mul(p.temp))
      reflectedLight.directDiffuse.addAssign(q.mul(tinted).mul(lambert((diffuseColor as TSL).rgb)))
      return
    }

    reflectedLight.directDiffuse.addAssign(wrapped.mul(lightColor).mul(lambert((diffuseColor as TSL).rgb)))
  }
}
