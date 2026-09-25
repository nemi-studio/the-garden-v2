import { PCFShadowMap, PerspectiveCamera, WebGPURenderer } from 'three/webgpu'
import { World } from '../world/world'
import { setWorld, worldFor } from '../world/garden'
import { AUTHORED_SCHEMA } from '../world/schema'
import { wakingPose } from '../world/spawn'
import { CAMERA_FAR, CAMERA_NEAR } from '../world/config'
import { buildOutput, grainPixel } from '../render/grade'
import { AMBIENT_LIMITS, AMBIENT_SHOT, ambientSize } from './shot'
import { AmbientLoop } from './loop'
import { compactLockedMesh } from './compact'
import { preparePixelRatio } from './preparePixelRatio'

export async function mountAmbient(canvas: HTMLCanvasElement): Promise<void> {
  const started = performance.now()
  const renderer = new WebGPURenderer({ canvas, antialias: true, alpha: true, forceWebGL: true,
    powerPreference: 'low-power' })
  let loop: AmbientLoop | undefined
  const failed = () => { canvas.removeAttribute('data-ready'); loop?.stop() }
  try {
    await renderer.init()
    const initialized = performance.now()
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
    setWorld(worldFor(AUTHORED_SCHEMA, AMBIENT_SHOT.seed, wakingPose(AMBIENT_SHOT.seed, AMBIENT_SHOT.spawn)))
    const world = new World()
    const camera = new PerspectiveCamera(AMBIENT_SHOT.fov, AMBIENT_SHOT.aspect, CAMERA_NEAR, CAMERA_FAR)
    camera.position.set(...AMBIENT_SHOT.position)
    camera.lookAt(...AMBIENT_SHOT.target)
    camera.updateMatrixWorld()
    world.tick(AMBIENT_SHOT.time, camera)
    const generated = performance.now()
    const clouds = [world.groundMarks.cloud, world.flora.crownMarks, world.flora.understory,
      world.flora.near.marks, world.flora.trunks, world.flora.grand.marks,
      world.flora.grand.trunk, world.flora.paintedMass, world.flora.grand.paintedMass].filter(c => c !== null)
    const reductions = []
    for (const cloud of clouds) {
      const mesh = compactLockedMesh(cloud.mesh, cloud.mesh.castShadow ? undefined : camera)
      reductions.push({ name: mesh.name, ...mesh.userData.ambient })
      world.scene.remove(cloud.mesh)
      world.scene.add(mesh)
    }
    // Keep crown/limb shadows from outside the camera too: they can fall into the shot.
    for (const source of [world.flora.crownShadow.mesh, world.flora.limbShadow.mesh]) {
      const mesh = compactLockedMesh(source)
      reductions.push({ name: source.name || 'shadow', ...mesh.userData.ambient })
      world.scene.remove(source); world.scene.add(mesh)
    }
    world.lights.key.shadow.mapSize.set(AMBIENT_LIMITS.shadowSize, AMBIENT_LIMITS.shadowSize)
    // This shot cannot change its camera, planting or light bearing. The existing shadow
    // proxies are static; the moving leaf tips did not cast individual shadows before.
    world.lights.key.shadow.autoUpdate = false
    world.lights.key.shadow.needsUpdate = true
    const pipeline = buildOutput(renderer, world.scene, camera, { grain: true, dither: true })
    const sizes = () => ambientSize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1)
    const resize = () => {
      const size = sizes()
      renderer.setPixelRatio(size.dpr)
      renderer.setSize(size.width / size.dpr, size.height / size.dpr, false)
      // The full Garden keys its output grain to CSS pixels, not backing pixels.
      grainPixel.value = renderer.getPixelRatio()
    }
    resize()
    preparePixelRatio()
    renderer.info.autoReset = false
    const gl = (renderer.backend as unknown as { gl: WebGL2RenderingContext }).gl
    const measure = new URLSearchParams(location.search).get('measure') === '1'
    const gpuName = gl.getExtension('WEBGL_debug_renderer_info')
    const report = { shot: AMBIENT_SHOT.id, seed: AMBIENT_SHOT.seed, schema: AUTHORED_SCHEMA,
      pose: { position: camera.position.toArray(), target: [...AMBIENT_SHOT.target], fov: camera.fov },
      output: { grain: true, dither: true, dust: true }, backend: 'WebGL2', firstFrameMs: 0, setupMs: 0,
      gpu: gpuName ? gl.getParameter(gpuName.UNMASKED_RENDERER_WEBGL) as string : gl.getParameter(gl.RENDERER) as string,
      stages: { rendererMs: initialized - started, worldMs: generated - initialized, compactMs: performance.now() - generated },
      measure: measure ? 'CPU + GPU completion (gl.finish), excluding first 30 frames' : 'CPU submission, excluding first 30 frames',
      frames: 0, measuredFrames: 0, meanFrameMs: 0, drawCalls: 0, triangles: 0, reductions, size: sizes(), failed: false }
    // Read-only metrics are available on real phones, without importing the debug/UI bundle.
    Object.defineProperty(window, '__ambient', { value: { info: () => ({ ...report, time: world.timeline.t, grainPixel: grainPixel.value,
      rendererDpr: renderer.getPixelRatio(), backing: [canvas.width, canvas.height] }) } })
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let intersecting = false, hostActive = true, disposed = false, frameTotal = 0
    const sync = () => loop?.set(!disposed && intersecting && hostActive && !document.hidden, motion.matches)
    loop = new AmbientLoop(dt => {
      try {
        const begin = performance.now()
        world.tick(dt, camera)
        renderer.info.reset()
        pipeline.render()
        if (measure || report.frames === 0) gl.finish()
        if (report.frames === 0 && (gl.isContextLost() || gl.getError() !== gl.NO_ERROR)) {
          throw new Error('The first ambient frame did not complete')
        }
        report.frames++
        if (report.frames > 30) {
          frameTotal += performance.now() - begin
          report.measuredFrames++
          report.meanFrameMs = frameTotal / report.measuredFrames
        }
        report.drawCalls = renderer.info.render.drawCalls
        report.triangles = renderer.info.render.triangles
        if (!report.firstFrameMs) {
          // Complete the first GPU submission before revealing an opaque frame over the poster.
          report.firstFrameMs = performance.now()
          report.setupMs = report.firstFrameMs - started
          canvas.setAttribute('data-ready', '')
        }
      } catch { report.failed = true; disposed = true; failed() }
    })
    const observer = new IntersectionObserver(entries => {
      intersecting = entries.some(e => e.isIntersecting && e.intersectionRatio > 0); sync()
    })
    observer.observe(canvas)
    const onResize = () => { resize(); report.size = sizes(); loop!.invalidate() }
    const sizeObserver = new ResizeObserver(onResize)
    sizeObserver.observe(canvas)
    const onHost = (event: MessageEvent) => {
      if (event.source !== parent || event.origin !== new URL(document.referrer || location.href).origin) return
      if (event.data?.type === 'garden-ambient:visibility' && typeof event.data.visible === 'boolean') {
        hostActive = event.data.visible; sync()
      }
    }
    const lost = () => { report.failed = true; disposed = true; failed() }
    canvas.addEventListener('webglcontextlost', lost)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('message', onHost)
    if (parent !== window) parent.postMessage({ type: 'garden-ambient:request-visibility' },
      new URL(document.referrer || location.href).origin)
    motion.addEventListener('change', sync)
    window.addEventListener('pagehide', event => {
      loop!.stop()
      if (event.persisted) return
      disposed = true; observer.disconnect(); sizeObserver.disconnect()
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('message', onHost)
      motion.removeEventListener('change', sync)
      pipeline.dispose(); renderer.dispose()
    })
    window.addEventListener('pageshow', sync)
  } catch {
    failed()
    renderer.dispose()
  }
}
