/**
 * THE GPU GATE. v2 is WebGPU-only by charter: TSL node materials, one compute-class
 * renderer, no quality tiers. WebGL2 fallback is EXPLICITLY OUT OF SCOPE — so the
 * honest behaviour when WebGPU is unavailable is a plain message, not a silently
 * degraded world. (v1's pattern: probe the capability up front, report it in words,
 * never let the user look at a broken picture and guess.)
 */

export type GpuCheck = { ok: true } | { ok: false; reason: string }

export async function checkWebGPU(): Promise<GpuCheck> {
  const nav = navigator as Navigator & { gpu?: { requestAdapter(o?: unknown): Promise<unknown> } }
  if (!nav.gpu) {
    return {
      ok: false,
      reason:
        'This world needs WebGPU, and this browser does not have it.\n\n' +
        'Chrome 113+, Edge 113+ or Safari 26+ on a recent machine will run it.\n' +
        'There is no WebGL fallback — by design.',
    }
  }
  try {
    const adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' })
    if (!adapter) {
      return {
        ok: false,
        reason:
          'WebGPU is present but no GPU adapter would open.\n\n' +
          'Usually this means hardware acceleration is switched off, or the GPU is\n' +
          'blocklisted for this browser build.',
      }
    }
    return { ok: true }
  } catch (e) {
    return { ok: false, reason: `WebGPU adapter request failed:\n\n${(e as Error).message}` }
  }
}

/** Paint the gate message over the page and stop. */
export function showGate(message: string): void {
  const gate = document.getElementById('gate')
  const msg = document.getElementById('gate-msg')
  if (msg) msg.textContent = message
  gate?.classList.add('on')
  document.getElementById('hud')?.classList.add('hidden')
}
