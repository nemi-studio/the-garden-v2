import { screenDPR } from 'three/tsl'
import type { UniformNode } from 'three/webgpu'

let prepared = false

/** Ambient-only workaround for Three r185's lazy ScreenNode setup. A new DPR
 * uniform starts at 1; another point material may already have consumed the
 * node's once-per-render update before this material is compiled. The first
 * (and only reduced-motion) frame then receives 1 at native DPR 2/3.
 *
 * Seed each new uniform from its actual renderer instead. All subsequent
 * ScreenNode updates remain intact; no extra warm-up render, size multiplier,
 * material replacement or change to the interactive entry is involved. */
export function preparePixelRatio(): void {
  if (prepared) return
  prepared = true
  const setup = screenDPR.setup
  screenDPR.setup = function (builder) {
    const output = setup.call(this, builder) as UniformNode<"float", number>
    output.value = builder.renderer.getPixelRatio()
    return output
  }
}
