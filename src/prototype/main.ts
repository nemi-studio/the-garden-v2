/** Isolated visual study. Production main.ts never imports this graph.
 * Shared: heightFor, schema resolution, RNG, atmosphere, poles, timeline, grade, rig and UI.
 * Experimental: fixed scene composition and plant representations. No schema/codec changes. */
import { PCFShadowMap, Scene, Vector3, WebGPURenderer } from 'three/webgpu'
import { color, fog, mix, positionWorld, sin, smoothstep } from 'three/tsl'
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
import { colorOf, PALETTE } from '../world/palette'
import { tendAt } from '../world/tend'
import { GRAIN_HZ, T_SETTLE } from '../world/config'
import { buildOutput, grainPhase, grainPixel } from '../render/grade'
import { Rig, type Pose } from '../view/rig'
import '../ui/foundation'
import { button } from '../ui/components/button'
import { ORIGIN, pathX, STUDY_SEED } from './config'
import { PassagePlants } from './plants'
import './passage.css'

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

/** A camera route, never a second ground surface. Every eye and target samples heightFor. */
function routePose(z: number): Pose {
  const x = ORIGIN.x + pathX(z), wz = ORIGIN.z + z
  const lookZ = z - 18, lookX = ORIGIN.x + pathX(lookZ)
  return { position: [x, heightFor(x, wz) + 1.62, wz],
    target: [lookX, heightFor(lookX, ORIGIN.z + lookZ) + 2.4, ORIGIN.z + lookZ], fov: 54 }
}

async function start() {
  const gpu = await checkWebGPU()
  if (!gpu.ok) throw new Error(gpu.reason)
  // A fixed named study uses the existing authored description. It does not accept prose,
  // rewrite saved gardens or participate in live tending.
  setWorld(worldFor(AUTHORED_SCHEMA, STUDY_SEED))
  const renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL: false })
  renderer.setPixelRatio(dpr)
  renderer.setSize(innerWidth, innerHeight, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  await renderer.init()

  const scene = new Scene()
  const timeline = new Timeline(), poles = new Poles(), lights = new PoleLights()
  const atmosphere = new Atmosphere(poles, timeline)
  const sky = new Sky(atmosphere), terrain = new TerrainField()
  const stars = createSkySubstance(atmosphere, timeline)
  const dust = new GroundSubstance(atmosphere, timeline), motes = new MoteField(atmosphere, timeline)
  const plants = new PassagePlants()
  const rig = new Rig(innerWidth / innerHeight)
  canvas.addEventListener('click', event => {
    // Touch exploration uses dragging, not the rig's desktop-only pointer-lock request.
    if (event instanceof PointerEvent && event.pointerType === 'touch') {
      event.preventDefault(); event.stopImmediatePropagation()
    }
  }, { capture: true })
  rig.attach(canvas)
  rig.setPose(routePose(8))
  rig.setMode('fp')
  scene.fogNode = fog(atmosphere.hazeColor(positionWorld), atmosphere.hazeFactor(positionWorld))
  scene.add(terrain.mesh, sky.mesh, stars.sprite, dust.particulate.sprite, motes.particulate.sprite,
    lights.group, plants.group)
  terrain.mesh.receiveShadow = true
  // A softly edged trodden passage. This edits the study's terrain material instance only;
  // geometry and all ground heights still come from TerrainField/heightFor.
  const localZ = positionWorld.z.sub(ORIGIN.z)
  const path = sin(localZ.mul(0.065)).mul(2.8)
  const distance = positionWorld.x.sub(ORIGIN.x).sub(path).abs()
  const edge = smoothstep(0.9, 2.0, distance)
  const along = smoothstep(-170, -145, localZ).mul(smoothstep(30, 15, localZ))
  const base = terrain.material.colorNode as ReturnType<typeof color>
  terrain.material.colorNode = mix(base, color(colorOf(PALETTE.groundBare)), edge.oneMinus().mul(along).mul(0.75))

  const pipeline = buildOutput(renderer, scene, rig.camera)
  grainPixel.value = dpr
  let running = !harness, breeze = !reducedMotion.matches, tour = false, tourStart = 0
  let raf = 0, last = 0
  const clock = new Clock()

  function derive(): void {
    tendAt(timeline.t)
    if (tour) {
      const u = Math.min(1, Math.max(0, (timeline.t - tourStart) / 65))
      const eased = u * u * (3 - 2 * u)
      rig.setPose(routePose(8 - eased * 77))
      if (u === 1) { tour = false; label(walkButton, 'Walk again'); walkButton.setAttribute('aria-pressed', 'false') }
    }
    plants.update(timeline.t, breeze)
    terrain.update(rig.camera.position.x, rig.camera.position.z)
    sky.update(rig.camera)
    stars.sprite.position.copy(rig.camera.position)
    dust.update(rig.camera)
    motes.update(rig.camera)
    atmosphere.update(rig.camera)
    lights.update(rig.camera.position, timeline, rig.camera.quaternion)
    grainPhase.value = Math.floor(timeline.t * GRAIN_HZ)
  }

  function render(): void {
    derive()
    pipeline.render()
  }

  function tick(dt: number): void {
    clock.advance(dt)
    timeline.advance(dt)
    if (!tour) rig.tick(dt)
    render()
  }

  function label(el: HTMLButtonElement, text: string): void {
    const span = el.querySelector('span')
    if (span) span.textContent = text
  }

  const walkButton = button({ text: 'Take a walk', icon: 'play', onClick: () => {
    if (tour) {
      tour = false; label(walkButton, 'Walk again'); rig.setMode('fp'); hint.textContent = exploreHint
    } else {
      document.exitPointerLock?.()
      tour = true; tourStart = timeline.t; timeline.thaw(); running = true
      label(walkButton, 'Stop here'); label(pauseButton, 'Pause'); pauseButton.setAttribute('aria-pressed', 'false')
      hint.textContent = 'A gentle walk through the garden. Stop anywhere to look around.'
    }
    walkButton.setAttribute('aria-pressed', String(tour))
  } })
  walkButton.setAttribute('aria-pressed', 'false')
  const pauseButton = button({ text: 'Pause', onClick: () => {
    running = !running
    if (running) timeline.thaw()
    label(pauseButton, running ? 'Pause' : 'Resume')
    pauseButton.setAttribute('aria-pressed', String(!running))
  } })
  pauseButton.setAttribute('aria-pressed', 'false')
  const resetButton = button({ text: 'Beginning', icon: 'rotate-ccw', onClick: () => {
    tour = false; timeline.setTime(0); timeline.thaw()
    rig.setPose(routePose(8)); rig.setMode('fp'); running = true
    label(walkButton, 'Take a walk'); walkButton.setAttribute('aria-pressed', 'false')
    hint.textContent = exploreHint
    label(pauseButton, 'Pause'); pauseButton.setAttribute('aria-pressed', 'false'); render()
  } })
  const breezeButton = button({ text: breeze ? 'Breeze on' : 'Breeze off', onClick: () => {
    breeze = !breeze; label(breezeButton, breeze ? 'Breeze on' : 'Breeze off')
    breezeButton.setAttribute('aria-pressed', String(breeze)); render()
  } })
  breezeButton.setAttribute('aria-pressed', String(breeze))
  controls.append(walkButton, pauseButton, breezeButton, resetButton)
  controls.hidden = false
  hint.textContent = exploreHint

  // Drag-to-look on touch. The same scene and guided route require no keyboard.
  let touch: { id: number; x: number; y: number } | null = null
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return
    tour = false; walkButton.setAttribute('aria-pressed', 'false'); label(walkButton, 'Take a walk')
    touch = { id: event.pointerId, x: event.clientX, y: event.clientY }
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', event => {
    if (!touch || event.pointerId !== touch.id) return
    const rotation = rig.camera.rotation.clone().reorder('YXZ')
    rotation.y -= (event.clientX - touch.x) * 0.003
    rotation.x = Math.max(-1.25, Math.min(1.25, rotation.x - (event.clientY - touch.y) * 0.003))
    const direction = new Vector3(0, 0, -1).applyEuler(rotation)
    const position = rig.camera.position.clone()
    rig.setPose({ position: position.toArray(), target: position.clone().add(direction).toArray() })
    touch.x = event.clientX; touch.y = event.clientY
    render()
  })
  const releaseTouch = () => { touch = null }
  canvas.addEventListener('pointerup', releaseTouch)
  canvas.addEventListener('pointercancel', releaseTouch)
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      tour = false; label(walkButton, 'Take a walk'); walkButton.setAttribute('aria-pressed', 'false')
      rig.setMode('fp')
    }
  })
  // Prevent a backgrounded tab from introducing a large step on return.
  document.addEventListener('visibilitychange', () => { last = 0 })
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight, false)
    rig.resize(innerWidth / Math.max(1, innerHeight)); render()
  })

  derive()
  await renderer.compileAsync(scene, rig.camera)
  render()
  loading.hidden = true

  const api = {
    ready: true,
    pause: () => { running = false },
    resume: () => { running = true; timeline.thaw() },
    // Setters derive state without rendering. Three's post nodes cache within a browser
    // frame: drawing a pose setter before the time setter would cache the old time's scene.
    // The caller installs the complete state, then step/capture draws it, like __garden.
    setTime: (t: number) => { timeline.setTime(t); derive() },
    setPose: (pose: Pose) => { tour = false; rig.setPose(pose); derive() },
    station: (name: 'entry' | 'canopy' | 'flowers') => {
      tour = false
      if (name === 'flowers') {
        const p = routePose(1), x = ORIGIN.x + 2.9, z = ORIGIN.z + 1
        p.target = [x, heightFor(x, z) + 0.85, z]
        rig.setPose(p)
      } else rig.setPose(routePose(name === 'entry' ? 8 : -21))
      derive()
    },
    step: (n = 1) => { for (let i = 0; i < n; i++) tick(Clock.FIXED_DT) },
    breeze: (on: boolean) => { breeze = on; derive() },
    info: () => ({ seed: STUDY_SEED, time: timeline.t, settledAt: T_SETTLE, pose: rig.getPose(),
      paused: !running, tour, breeze,
      dpr, plants: plants.stats }),
    capture: async () => {
      render()
      type Backend = { device?: { queue?: { onSubmittedWorkDone(): Promise<void> } } }
      await (renderer.backend as unknown as Backend).device?.queue?.onSubmittedWorkDone()
      return canvas.toDataURL('image/png')
    },
  }
  ;(window as unknown as { __passage: typeof api }).__passage = api

  function frame(now: number): void {
    raf = requestAnimationFrame(frame)
    const dt = last === 0 ? Clock.FIXED_DT : Math.min(Clock.MAX_DT, (now - last) / 1000)
    last = now
    if (running && !document.hidden) tick(dt)
  }
  if (!harness) raf = requestAnimationFrame(frame)
  const dispose = () => { cancelAnimationFrame(raf); rig.detach(); pipeline.dispose(); renderer.dispose() }
  addEventListener('pagehide', dispose, { once: true })
  if (import.meta.hot) import.meta.hot.dispose(dispose)
}

void start().catch(error => {
  loading.hidden = false
  loading.textContent = `The garden could not open. ${error instanceof Error ? error.message : String(error)}`
  console.error(error)
})
