/**
 * THE ENGINE. `tick(dt)` on a virtual clock is the definition of time here; the wall
 * clock is a driver you can unplug (LAWS.md §2).
 *
 *   engine.tick(dt)      — advance the world by dt. Pure w.r.t. the clock.
 *   engine.render()      — draw the current state. Reads nothing but state.
 *   engine.step(n)       — n fixed-dt ticks, each rendered. The harness's whole vocabulary.
 *   engine.start()/stop()— attach/detach the rAF driver.
 *
 * Nothing in the world reads `performance.now`, `Date.now` or `Math.random`, so a fixed
 * pose plus a fixed step count is a fixed picture — byte for byte, run after run. v1 had
 * to hijack requestAnimationFrame from outside to get that property; here it is the
 * engine's own shape.
 */

import { BasicShadowMap, PCFShadowMap, PCFSoftShadowMap, WebGPURenderer } from 'three/webgpu'
import { Clock } from './engine/clock'
import { World } from './world/world'
import { Rig } from './view/rig'
import { buildOutput, grainPhase, grainPixel } from './render/grade'
import { GRAIN_HZ, WORLD_SEED } from './world/config'
import { LOOKDEV } from './lookdev'
import type { RenderPipeline } from 'three/webgpu'
import { walkPose, type WalkStart } from './view/walk'
import { heightFor } from './world/terrain'
import { EYE_HEIGHT } from './world/config'

export class Engine {
  readonly renderer: WebGPURenderer
  readonly world: World
  readonly rig: Rig
  readonly clock = new Clock()
  readonly pipeline: RenderPipeline
  readonly canvas: HTMLCanvasElement
  readonly seed = WORLD_SEED

  paused = false
  /** Suspended explicitly while an export owns the camera; no second animation driver. */
  walk: WalkStart | null = null

  takeWalk(): void {
    this.walk = { pose: this.rig.getPose(), t: this.world.timeline.t }
    this.rig.setMode('posed')
    this.paused = false
  }

  /** Hold the camera's route, while world time (grass, dusk, tending) keeps moving. */
  toggleWalkPause(): boolean {
    if (!this.walk) this.takeWalk()
    else if (this.walk.heldAt === undefined) this.walk = { ...this.walk, heldAt: this.world.timeline.t }
    else this.walk = { pose: this.walk.pose, t: this.walk.t + this.world.timeline.t - this.walk.heldAt }
    return this.walk?.heldAt !== undefined
  }

  leaveWalk(): void {
    if (!this.walk) return
    this.walk = null
    this.rig.setMode('fp')
  }
  /** Wall-clock ms of the previous rAF, for the driver's dt. Driver-local, not world state. */
  private lastRaf = 0
  private rafHandle = 0
  private running = false
  /** Real-time frame cost of the last rendered frame, ms. HUD only. */
  lastFrameMs = 0

  private constructor(canvas: HTMLCanvasElement, renderer: WebGPURenderer) {
    this.canvas = canvas
    this.renderer = renderer
    this.world = new World()
    this.rig = new Rig(canvas.clientWidth / Math.max(1, canvas.clientHeight))
    this.pipeline = buildOutput(renderer, this.world.scene, this.rig.camera)
    this.rig.attach(canvas)
    this.resize()
    // One tick so the terrain, the dust and the pole exist before the first frame.
    this.tick(0)
  }

  static async create(canvas: HTMLCanvasElement, dpr: number): Promise<Engine> {
    const renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL: false })
    renderer.setPixelRatio(dpr)
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    /**
     * ── FORM II ADDENDUM · SHADOWS, AND NOTHING ABOUT THEM BY DEFAULT ────────
     *
     * `renderer.shadowMap.type` is `PCFShadowMap` whether or not anybody sets it. That is the
     * v1 trap exactly: v1 shipped `PCFSoft` for a whole project because a library default put
     * it there, nobody chose it, nobody measured it, and it was found by reading the source.
     *
     * So BOTH lines are written, the type comes from a named look-dev knob with three runnable
     * alternatives, and `isShippedLook()` reports a build whose filter is not the shipped one.
     * The value happening to equal the default is the point: it is a coincidence that has been
     * checked, not a decision that was never taken. DECISIONS carries the audition.
     */
    renderer.shadowMap.enabled = LOOKDEV.shadows
    renderer.shadowMap.type =
      LOOKDEV.shadowFilter === 'basic'
        ? BasicShadowMap
        : LOOKDEV.shadowFilter === 'pcfsoft'
          ? PCFSoftShadowMap
          : PCFShadowMap
    // r181+: init once, then render() is synchronous. That synchronicity is what lets
    // step(n) be an ordinary loop instead of an await chain.
    await renderer.init()
    return new Engine(canvas, renderer)
  }

  /** Advance the world by dt seconds. The ONLY way time moves. */
  tick(dt: number): void {
    this.clock.advance(dt)
    this.rig.tick(dt)
    if (this.walk) this.rig.setPose(walkPose(this.walk, this.walk.heldAt ?? this.world.timeline.t + (this.world.timeline.frozen ? 0 : dt), heightFor, EYE_HEIGHT))
    this.world.tick(dt, this.rig.camera)
    // The grain phase is a DISCRETE function of virtual time, never of a frame counter
    // and never of the wall clock — so a pinned t is a pinned grain field (LAWS §10).
    grainPhase.value = Math.floor(this.world.timeline.t * GRAIN_HZ)
  }

  render(): void {
    /**
     * ── FORM II CLOSE-OUT · THE SHADOW MAP IS DERIVED STATE, SO IT IS BROUGHT CURRENT HERE ──
     *
     * Every other camera-relative thing in this world is re-derived by `tick`, and the shadow
     * map was the one that was not: it is rendered by three, from three's own cache, on three's
     * own schedule. The consequence was a frame that could be captured with a shadow map still
     * describing where the camera USED to be — `verify.mjs` on `dense-wooded` reported 170,084 px
     * at maxΔ 225 on `under-canopy`, and `?shadows=0` passed 56/56 on the same build.
     *
     * `needsUpdate` is three's own door for exactly this and it is set unconditionally, for the
     * same reason `MarkCloud.commit` uploads the instance matrix unconditionally (see `marks.ts`):
     * **a conditional refresh of derived state is what produced both of this engine's
     * determinism failures.** The rule the two of them share is now one rule — if a frame can be
     * captured, everything the frame is made of is re-derived before it, and no cache decides
     * that for us.
     */
    this.pipeline.render()
  }

  /** n fixed-dt ticks, each one rendered. The harness's entire interface to time. */
  step(n = 1): void {
    for (let i = 0; i < n; i++) {
      this.tick(Clock.FIXED_DT)
      this.render()
    }
  }

  resize(): void {
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    this.renderer.setSize(w, h, false)
    this.rig.resize(w / Math.max(1, h))
    // The grain is authored in CSS pixels, not device pixels, so it needs to know the
    // ratio between them (LAWS §10). This is the only place that ratio can change.
    grainPixel.value = this.renderer.getPixelRatio()
  }

  // ── the default driver ──────────────────────────────────────────────────────

  start(): void {
    if (this.running) return
    this.running = true
    this.lastRaf = 0
    const frame = (now: number): void => {
      this.rafHandle = requestAnimationFrame(frame)
      if (this.paused) {
        this.lastRaf = now
        return
      }
      const dt = this.lastRaf === 0 ? Clock.FIXED_DT : Math.min((now - this.lastRaf) / 1000, Clock.MAX_DT)
      this.lastRaf = now
      const t0 = performance.now()
      this.tick(dt)
      this.render()
      this.lastFrameMs = performance.now() - t0
    }
    this.rafHandle = requestAnimationFrame(frame)
  }

  stop(): void {
    this.running = false
    cancelAnimationFrame(this.rafHandle)
  }

  /**
   * Block until every command submitted to the GPU has retired. Without this a canvas
   * snapshot can race the frame that is meant to be in it — the one genuinely
   * asynchronous seam in an otherwise synchronous engine.
   */
  async settle(): Promise<void> {
    type Queue = { onSubmittedWorkDone?: () => Promise<void> }
    const device = (this.renderer as unknown as { backend?: { device?: { queue?: Queue } } }).backend
      ?.device
    await device?.queue?.onSubmittedWorkDone?.()
  }
}
