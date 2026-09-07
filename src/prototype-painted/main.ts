/** Isolated painted-garden study. Production main.ts never imports this graph.
 * Shared world description, ground, clock, atmosphere, light, grading and controls;
 * new vegetation/composition live only in this directory. No schema or codec changes. */
import { Color, PCFShadowMap, Scene, Vector3, WebGPURenderer } from 'three/webgpu'
import type { BufferGeometry, Material, Node, Texture } from 'three/webgpu'
import { color, fog, mix, positionWorld, sin, smoothstep, texture } from 'three/tsl'
import { checkWebGPU } from '../engine/gpu'
import { Clock } from '../engine/clock'
import { setWorld, worldFor } from '../world/garden'
import { AUTHORED_SCHEMA } from '../world/schema'
import { heightFor, TerrainField } from '../world/terrain'
import { Timeline } from '../world/time'
import { Atmosphere } from '../world/atmosphere'
import { Poles, PoleLights } from '../world/poles'
import { Sky } from '../world/sky'
import { createSkySubstance, GroundSubstance, MoteField } from '../world/substance'
import { anchoredMarkColor, bloomSeedFloor, colorOf, PALETTE } from '../world/palette'
import { tendAt } from '../world/tend'
import { GRAIN_HZ, T_SETTLE } from '../world/config'
import { buildOutput, grainPhase, grainPixel } from '../render/grade'
import { Rig, type Pose } from '../view/rig'
import '../ui/foundation'
import { button } from '../ui/components/button'
import { ORIGIN, pathX, SEED } from './config'
import { createPigment, PaintedCanopy } from './canopy'
import { PaintedMeadow } from './meadow'
import './study.css'

const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const loading = document.querySelector<HTMLElement>('#loading')!
const controls = document.querySelector<HTMLElement>('#controls')!
const hint = document.querySelector<HTMLElement>('#hint')!
const params = new URLSearchParams(location.search)
const harness = params.get('harness') === '1'
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const exploreHint = matchMedia('(pointer: coarse)').matches
  ? 'Drag to look around · or take a guided walk'
  : 'WASD to walk · click to look · Esc to release · or take a guided walk'
const requestedDpr = Number(params.get('dpr'))
const dpr = requestedDpr > 0 && Number.isFinite(requestedDpr)
  ? Math.min(requestedDpr, 2) : Math.min(devicePixelRatio || 1, 2)

/** This route positions a witness; heightFor remains the sole ground definition. */
function routePose(z: number): Pose {
  const x = ORIGIN.x + pathX(z), wz = ORIGIN.z + z
  const lookZ = z - 18, lookX = ORIGIN.x + pathX(lookZ)
  return { position: [x, heightFor(x, wz) + 1.62, wz],
    target: [lookX, heightFor(lookX, ORIGIN.z + lookZ) + 2.4, ORIGIN.z + lookZ], fov: 54 }
}

async function start(): Promise<void> {
  const gpu = await checkWebGPU()
  if (!gpu.ok) throw new Error(gpu.reason)
  setWorld(worldFor(AUTHORED_SCHEMA, SEED))
  const renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL: false })
  renderer.setPixelRatio(dpr)
  renderer.setSize(innerWidth, innerHeight, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  try { await renderer.init() }
  catch (error) { renderer.dispose(); throw error }

  const scene = new Scene()
  const timeline = new Timeline(), poles = new Poles(), lights = new PoleLights()
  // A more open sky/bounce fill lets the canopy retain pigment beneath its vault.
  // These are this study's light colours, with the shared timeline still owning intensity.
  lights.fill.color.copy(colorOf('#829aab'))
  lights.fill.groundColor.copy(colorOf('#6b8064'))
  const atmosphere = new Atmosphere(poles, timeline)
  const sky = new Sky(atmosphere), terrain = new TerrainField()
  const stars = createSkySubstance(atmosphere, timeline)
  const dust = new GroundSubstance(atmosphere, timeline), motes = new MoteField(atmosphere, timeline)
  const canopy = new PaintedCanopy(), meadow = new PaintedMeadow()
  const rig = new Rig(innerWidth / Math.max(1, innerHeight))
  const events = new AbortController()
  const { signal } = events
  let touchInput = false
  canvas.addEventListener('click', event => {
    // A synthetic touch click must not reach Rig's desktop pointer-lock request.
    if (touchInput || (event instanceof PointerEvent && event.pointerType === 'touch')) {
      event.preventDefault(); event.stopImmediatePropagation()
    }
  }, { capture: true, signal })
  rig.attach(canvas)
  rig.setPose(routePose(8))
  rig.setMode('fp')
  scene.fogNode = fog(atmosphere.hazeColor(positionWorld), atmosphere.hazeFactor(positionWorld))
  scene.add(terrain.mesh, sky.mesh, stars.sprite, dust.particulate.sprite, motes.particulate.sprite,
    lights.group, canopy.group, meadow.group)
  terrain.mesh.receiveShadow = true
  // A faint opening in the meadow, kept grassy. Only this material instance is tinted;
  // TerrainField and heightFor retain the same geometry and seeded land underneath it.
  const localZ = positionWorld.z.sub(ORIGIN.z)
  const path = sin(localZ.mul(0.065)).mul(2.8)
  const distance = positionWorld.x.sub(ORIGIN.x).sub(path).abs()
  const edge = smoothstep(0.9, 2.0, distance)
  const along = smoothstep(-115, -95, localZ).mul(smoothstep(30, 15, localZ))
  const base = terrain.material.colorNode as ReturnType<typeof color>
  const groundA = color(new Color().setRGB(...anchoredMarkColor(bloomSeedFloor() * 0.12, 0.33, 0.58).linear))
  const groundB = color(new Color().setRGB(...anchoredMarkColor(bloomSeedFloor() * 0.42, 0.26, 0.76).linear))
  const wash = sin(positionWorld.x.sub(ORIGIN.x).mul(0.18).add(sin(localZ.mul(0.085)).mul(1.8)))
    .mul(0.5).add(0.5)
  const field = mix(groundA, groundB, wash)
  // A low painted wash connects the blades without another terrain mesh. Beyond the
  // study it fades back to the shared ground rather than exposing a finite carpet edge.
  const across = smoothstep(60, 43, positionWorld.x.sub(ORIGIN.x).abs())
  const paintedGround = mix(base, field, across.mul(along).mul(0.7))
  terrain.material.colorNode = mix(paintedGround, color(colorOf(PALETTE.groundBare)),
    edge.oneMinus().mul(along).mul(0.22))
  terrain.material.aoNode = texture(createPigment(), positionWorld.xz.mul(0.32)).r.mul(0.3).add(0.7)

  const pipeline = buildOutput(renderer, scene, rig.camera)
  grainPixel.value = dpr
  let running = !harness, breeze = !reducedMotion.matches, tour = false, tourStart = 0
  let raf = 0, last = 0, dirty = false, disposed = false, ready = false
  const clock = new Clock()
  const dispose = (): void => {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(raf)
    events.abort()
    rig.detach()
    if (document.pointerLockElement === canvas) document.exitPointerLock?.()
    controls.replaceChildren()
    delete (window as unknown as { __painted?: unknown }).__painted
    pipeline.dispose()
    const geometries = new Set<BufferGeometry>(), materials = new Set<Material>(), textures = new Set<Texture>()
    scene.traverse(object => {
      const drawable = object as typeof object & { geometry?: BufferGeometry; material?: Material | Material[] }
      if (drawable.geometry) geometries.add(drawable.geometry)
      if (drawable.material) {
        for (const material of Array.isArray(drawable.material) ? drawable.material : [drawable.material]) materials.add(material)
      }
    })
    // Node materials can own maps solely through a TextureNode, without a material.map.
    // Follow the public node graph so the canopy's CanvasTexture is released too.
    const nodes: Node[] = [], visited = new Set<Node>()
    for (const material of materials) for (const value of Object.values(material)) {
      if (value?.isTexture) textures.add(value as Texture)
      if (value?.isNode) nodes.push(value as Node)
    }
    while (nodes.length) {
      const node = nodes.pop()!
      if (visited.has(node)) continue
      visited.add(node)
      const value = (node as Node & { value?: Texture }).value
      if (value?.isTexture) textures.add(value)
      for (const child of node.getChildren()) nodes.push(child)
    }
    for (const texture of textures) texture.dispose()
    for (const geometry of geometries) geometry.dispose()
    for (const material of materials) material.dispose()
    renderer.dispose()
  }
  addEventListener('pagehide', event => {
    if (!event.persisted) dispose()
    else { cancelAnimationFrame(raf); raf = 0 }
  }, { signal })
  addEventListener('pageshow', () => {
    // Back/forward cache retains this graph. Resume its driver without a hidden-time jump.
    last = 0; dirty = true
    if (ready && !disposed && !harness && raf === 0) raf = requestAnimationFrame(frame)
  }, { signal })
  if (import.meta.hot) import.meta.hot.dispose(dispose)

  function label(el: HTMLButtonElement, text: string): void {
    const span = el.querySelector('span')
    if (span) span.textContent = text
  }

  function stopTour(text = 'Take a walk'): void {
    tour = false
    label(walkButton, text)
    walkButton.setAttribute('aria-pressed', 'false')
    hint.textContent = exploreHint
  }

  function setRunning(on: boolean): void {
    running = on
    last = 0
    if (running) timeline.thaw()
    label(pauseButton, running ? 'Pause' : 'Resume')
    pauseButton.setAttribute('aria-pressed', String(!running))
  }

  function setBreeze(on: boolean): void {
    breeze = on
    label(breezeButton, breeze ? 'Breeze on' : 'Breeze off')
    breezeButton.setAttribute('aria-pressed', String(breeze))
  }

  function derive(): void {
    tendAt(timeline.t)
    if (tour) {
      const u = Math.min(1, Math.max(0, (timeline.t - tourStart) / 65))
      const eased = u * u * (3 - 2 * u)
      rig.setPose(routePose(8 - eased * 68))
      if (u === 1) { stopTour('Walk again'); rig.setMode('fp') }
    }
    canopy.update(timeline.t, breeze)
    meadow.update(timeline.t, breeze)
    terrain.update(rig.camera.position.x, rig.camera.position.z)
    sky.update(rig.camera)
    stars.sprite.position.copy(rig.camera.position)
    dust.update(rig.camera)
    motes.update(rig.camera)
    atmosphere.update(rig.camera)
    // The destination retains its bearing, rank and halo. Narrower study-only cores give
    // the painted forms more room in the composition; update() resets these before each
    // scale, so this remains a pure derivation rather than cumulative shrinkage.
    for (const pole of poles.poles) pole.coreAngle.value *= 0.58
    lights.update(rig.camera.position, timeline, rig.camera.quaternion)
    grainPhase.value = Math.floor(timeline.t * GRAIN_HZ)
  }

  function render(): void {
    derive()
    pipeline.render()
    dirty = false
  }

  function tick(dt: number): void {
    clock.advance(dt)
    timeline.advance(dt)
    if (!tour) rig.tick(dt)
    render()
  }

  const walkButton = button({ text: 'Take a walk', icon: 'play', onClick: () => {
    if (tour) {
      stopTour('Walk again'); rig.setMode('fp')
    } else {
      document.exitPointerLock?.()
      tour = true; tourStart = timeline.t; setRunning(true)
      label(walkButton, 'Stop here')
      hint.textContent = 'A gentle walk beneath the canopy, into the meadow. Stop anywhere to look around.'
    }
    walkButton.setAttribute('aria-pressed', String(tour))
    dirty = true
  } })
  walkButton.setAttribute('aria-pressed', 'false')
  const pauseButton = button({ text: running ? 'Pause' : 'Resume', onClick: () => {
    setRunning(!running)
  } })
  pauseButton.setAttribute('aria-pressed', String(!running))
  const breezeButton = button({ text: breeze ? 'Breeze on' : 'Breeze off', onClick: () => {
    setBreeze(!breeze)
    dirty = true
  } })
  breezeButton.setAttribute('aria-pressed', String(breeze))
  const resetButton = button({ text: 'Beginning', icon: 'rotate-ccw', onClick: () => {
    stopTour()
    timeline.setTime(0); timeline.thaw()
    rig.setPose(routePose(8)); rig.setMode('fp'); setRunning(true)
    dirty = true
  } })
  controls.append(walkButton, pauseButton, breezeButton, resetButton)
  controls.hidden = false
  hint.textContent = exploreHint
  reducedMotion.addEventListener('change', event => {
    // An explicit guided walk/breeze choice remains available with reduced motion.
    // A newly enabled OS preference stops ongoing optional movement immediately.
    if (!event.matches) return
    setBreeze(false)
    if (tour) { stopTour('Walk again'); rig.setMode('fp') }
    dirty = true
  }, { signal })

  let touch: { id: number; x: number; y: number } | null = null
  canvas.addEventListener('pointerdown', event => {
    touchInput = event.pointerType === 'touch'
    if (event.pointerType !== 'touch') return
    if (touch) return
    stopTour()
    rig.setMode('fp')
    touch = { id: event.pointerId, x: event.clientX, y: event.clientY }
    canvas.setPointerCapture(event.pointerId)
  }, { signal })
  canvas.addEventListener('pointermove', event => {
    if (!touch || event.pointerId !== touch.id) return
    const rotation = rig.camera.rotation.clone().reorder('YXZ')
    rotation.y -= (event.clientX - touch.x) * 0.003
    rotation.x = Math.max(-1.25, Math.min(1.25, rotation.x - (event.clientY - touch.y) * 0.003))
    const direction = new Vector3(0, 0, -1).applyEuler(rotation)
    const position = rig.camera.position.clone()
    rig.setPose({ position: position.toArray(), target: position.clone().add(direction).toArray() })
    rig.setMode('fp')
    touch.x = event.clientX; touch.y = event.clientY
    dirty = true
  }, { signal })
  const releaseTouch = (event: PointerEvent): void => {
    if (touch?.id === event.pointerId) touch = null
  }
  canvas.addEventListener('pointerup', releaseTouch, { signal })
  canvas.addEventListener('pointercancel', releaseTouch, { signal })
  canvas.addEventListener('lostpointercapture', releaseTouch, { signal })
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) { stopTour(); rig.setMode('fp') }
  }, { signal })
  document.addEventListener('visibilitychange', () => { last = 0 }, { signal })
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight, false)
    rig.resize(innerWidth / Math.max(1, innerHeight))
    dirty = true
  }, { signal })

  try {
    derive()
    await renderer.compileAsync(scene, rig.camera)
    if (disposed) return
    render()
  } catch (error) { dispose(); throw error }
  ready = true
  loading.hidden = true

  const api = {
    ready: true,
    pause: () => { setRunning(false) },
    resume: () => { setRunning(true) },
    // State setters never draw. A caller installs the complete state before step/capture,
    // avoiding Three post-node caches seeing the preceding pose/time within the same frame.
    setTime: (t: number) => { timeline.setTime(t); derive() },
    setPose: (pose: Pose) => { stopTour(); rig.setPose(pose); derive() },
    station: (name: 'entry' | 'canopy' | 'flowers' | 'meadow') => {
      stopTour()
      if (name === 'flowers') {
        const p = routePose(1), x = ORIGIN.x + 2.9, z = ORIGIN.z + 1
        p.target = [x, heightFor(x, z) + 0.85, z]
        rig.setPose(p)
      } else rig.setPose(routePose(name === 'entry' ? 8 : name === 'canopy' ? -21 : -48))
      derive()
    },
    step: (n = 1) => { for (let i = 0; i < n; i++) tick(Clock.FIXED_DT) },
    breeze: (on: boolean) => { setBreeze(on); derive() },
    info: () => ({ study: 'painted', seed: SEED, time: timeline.t, settledAt: T_SETTLE,
      pose: rig.getPose(), paused: !running, tour, breeze, dpr,
      plants: { canopy: canopy.stats, meadow: meadow.stats } }),
    capture: async () => {
      render()
      type Backend = { device?: { queue?: { onSubmittedWorkDone(): Promise<void> } } }
      await (renderer.backend as unknown as Backend).device?.queue?.onSubmittedWorkDone()
      return canvas.toDataURL('image/png')
    },
  }
  ;(window as unknown as { __painted?: typeof api }).__painted = api

  const previousPosition = new Vector3(), previousRotation = rig.camera.quaternion.clone()
  function frame(now: number): void {
    if (disposed) return
    raf = requestAnimationFrame(frame)
    const dt = last === 0 ? Clock.FIXED_DT : Math.min(Clock.MAX_DT, (now - last) / 1000)
    last = now
    if (running && !document.hidden) tick(dt)
    else if (!document.hidden) {
      // Pause freezes garden time; desktop exploration should stay as responsive as touch.
      previousPosition.copy(rig.camera.position)
      previousRotation.copy(rig.camera.quaternion)
      if (!tour) rig.tick(dt)
      if (dirty || !previousPosition.equals(rig.camera.position)
        || !previousRotation.equals(rig.camera.quaternion)) render()
    }
  }
  if (!harness) raf = requestAnimationFrame(frame)
}

void start().catch(error => {
  loading.hidden = false
  loading.textContent = `The garden could not open. ${error instanceof Error ? error.message : String(error)}`
  console.error(error)
})
