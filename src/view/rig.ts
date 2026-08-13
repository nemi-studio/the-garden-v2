/**
 * THE WITNESS (LOOK.md §1).
 *
 * First person is the PRIMARY view: eye height 1.62, terrain-following with light
 * smoothing, WASD + mouse-look on click-to-capture, Shift for a gentle sprint. Scale in
 * this world is a relationship between the landscape and someone small standing in it,
 * so the default camera has to be that someone.
 *
 * A debug orbit camera hangs off the `O` key. It is a tool, not a view — v1's mistake
 * was letting the fixed overhead orbit BE the composition, and LOOK.md explicitly does
 * not carry that over.
 *
 * The rig has a third mode, `posed`: an exact camera placement with both controllers
 * inert. That is the mode the harness drives, and it is a first-class part of the engine
 * rather than something a test reaches in and forces (LAWS.md §2).
 *
 * Everything here integrates against the dt it is HANDED. The rig never reads a clock.
 */

import { PerspectiveCamera, Vector3 } from 'three/webgpu'
import { heightFor } from '../world/terrain'
import {
  CAMERA_FAR,
  CAMERA_NEAR,
  DEFAULT_FOV,
  EYE_HEIGHT,
  EYE_SMOOTHING,
  MOUSE_SENSITIVITY,
  SPRINT_SPEED,
  WALK_SPEED,
} from '../world/config'
import { world } from '../world/garden'

export type RigMode = 'fp' | 'orbit' | 'posed'

export interface Pose {
  position: [number, number, number]
  target: [number, number, number]
  fov?: number
}

const PITCH_LIMIT = Math.PI / 2 - 0.02
const _fwd = new Vector3()
const _right = new Vector3()
const _look = new Vector3()

export class Rig {
  readonly camera: PerspectiveCamera
  mode: RigMode = 'fp'
  /** True once the pointer is captured — the HUD reports it so the hint can go away. */
  pointerLocked = false

  // ── first-person state ──
  private yaw = 0
  private pitch = 0
  // The witness wakes where the fixture's probe put them (SCHEMA.md §6), facing the
  // destination. Neither is a garden fact, so neither is in the schema.
  private x = world().spawn[0]
  private z = world().spawn[1]
  /** Smoothed eye altitude. Absolute, so the smoothing is on the CAMERA and not on the
   *  terrain — the ground itself is never soft. */
  private eyeY = 0
  private readonly keys = new Set<string>()
  /**
   * SYNTHETIC INPUT — movement injected by something other than a keyboard. It sums
   * with the keys rather than replacing them.
   *
   * This exists because a profiler that only measures a STATIC pose measures a lie: the
   * ground mesh re-centres and the dust field re-tiles only when the witness moves, so
   * the two most expensive things the engine does never happen in a frozen frame. The
   * profiler drives this to get an honest number (tools/profile.mjs), and a scripted
   * camera will use the same door.
   */
  readonly input = { forward: 0, strafe: 0, sprint: false }

  // ── orbit state (debug) ──
  private orbitTarget = new Vector3(0, 0, 0)
  private orbitRadius = 90
  private orbitYaw = 0.6
  private orbitPitch = 0.42
  private dragging = false
  /** Where the witness was standing when the debug orbit took over. */
  private parkedX = 0
  private parkedZ = 0
  private parkedEyeY = 0
  private parked = false

  private dom: HTMLElement | null = null

  constructor(aspect: number) {
    this.camera = new PerspectiveCamera(DEFAULT_FOV, aspect, CAMERA_NEAR, CAMERA_FAR)
    // ── WHICH WAY THE WITNESS IS FACING WHEN THEY OPEN THEIR EYES ─────────────
    //
    // A visit's world carries an authored `facing`, because the first frame is a COMPOSITION
    // (`ENTRY_XZ` in config.ts) and a composition is an angle as much as a place. Aiming at
    // the destination instead would put it dead centre, and the frame the entry pose exists
    // to hold does not centre it — it sets it off the grand tree's shoulder.
    //
    // Without one — every fixture, on the shipped seed — this is unchanged: face the
    // destination, so the first thing the witness sees is where to go.
    const dest = world().poles[0].position
    this.yaw = world().facing ?? Math.atan2(-(dest[0] - this.x), -(dest[2] - this.z))
    this.eyeY = heightFor(this.x, this.z) + EYE_HEIGHT
    this.applyFirstPerson()
  }

  // ── input ───────────────────────────────────────────────────────────────────

  attach(dom: HTMLElement): void {
    this.dom = dom
    dom.addEventListener('click', this.onClick)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    document.addEventListener('pointerlockchange', this.onLockChange)
    document.addEventListener('mousemove', this.onMouseMove)
    dom.addEventListener('mousedown', this.onMouseDown)
    window.addEventListener('mouseup', this.onMouseUp)
    dom.addEventListener('wheel', this.onWheel, { passive: true })
  }

  detach(): void {
    const dom = this.dom
    if (!dom) return
    dom.removeEventListener('click', this.onClick)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    document.removeEventListener('pointerlockchange', this.onLockChange)
    document.removeEventListener('mousemove', this.onMouseMove)
    dom.removeEventListener('mousedown', this.onMouseDown)
    window.removeEventListener('mouseup', this.onMouseUp)
    dom.removeEventListener('wheel', this.onWheel)
    this.dom = null
  }

  private onClick = (): void => {
    if (this.mode === 'fp' && !this.pointerLocked) this.dom?.requestPointerLock()
  }

  private onLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.dom
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const k = e.code
    if (k === 'KeyO') {
      this.toggleOrbit()
      return
    }
    this.keys.add(k)
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code)
  }

  private onMouseDown = (): void => {
    if (this.mode === 'orbit') this.dragging = true
  }

  private onMouseUp = (): void => {
    this.dragging = false
  }

  private onMouseMove = (e: MouseEvent): void => {
    if (this.mode === 'fp' && this.pointerLocked) {
      this.yaw -= e.movementX * MOUSE_SENSITIVITY
      this.pitch -= e.movementY * MOUSE_SENSITIVITY
      this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch))
    } else if (this.mode === 'orbit' && this.dragging) {
      this.orbitYaw -= e.movementX * MOUSE_SENSITIVITY * 2
      this.orbitPitch = Math.max(
        -1.4,
        Math.min(1.4, this.orbitPitch - e.movementY * MOUSE_SENSITIVITY * 2),
      )
    }
  }

  private onWheel = (e: WheelEvent): void => {
    if (this.mode !== 'orbit') return
    this.orbitRadius = Math.max(6, Math.min(1400, this.orbitRadius * Math.exp(e.deltaY * 0.0012)))
  }

  // ── modes ───────────────────────────────────────────────────────────────────

  /**
   * The orbit camera is a TOOL for looking at where the witness is standing, not a place
   * the witness goes. So entering it parks the witness, and leaving it puts them back —
   * otherwise pressing `O` twice silently teleports you to wherever the orbit rig
   * happened to be floating, which is both wrong and very easy not to notice.
   */
  toggleOrbit(): void {
    if (this.mode === 'orbit') {
      if (this.parked) {
        this.x = this.parkedX
        this.z = this.parkedZ
        this.eyeY = this.parkedEyeY
        this.parked = false
        this.mode = 'fp'
        this.applyFirstPerson()
      } else {
        this.setMode('fp')
      }
    } else {
      this.parkedX = this.x
      this.parkedZ = this.z
      this.parkedEyeY = this.eyeY
      this.parked = true
      this.orbitTarget.set(this.x, heightFor(this.x, this.z), this.z)
      this.setMode('orbit')
    }
  }

  setMode(mode: RigMode): void {
    if (mode === 'fp' && this.mode !== 'fp') {
      // Re-enter first person wherever the camera actually is, so a pose or an orbit
      // hand-off never teleports the witness.
      this.x = this.camera.position.x
      this.z = this.camera.position.z
      this.eyeY = heightFor(this.x, this.z) + EYE_HEIGHT
    }
    this.mode = mode
    if (mode !== 'fp' && this.pointerLocked) document.exitPointerLock()
  }

  // ── the tick ────────────────────────────────────────────────────────────────

  tick(dt: number): void {
    if (this.mode === 'fp') this.tickFirstPerson(dt)
    else if (this.mode === 'orbit') this.tickOrbit()
    // 'posed': the pose IS the state. Nothing to integrate.
  }

  private tickFirstPerson(dt: number): void {
    const k = this.keys
    let fx = 0
    let fz = 0
    if (k.has('KeyW') || k.has('ArrowUp')) fz += 1
    if (k.has('KeyS') || k.has('ArrowDown')) fz -= 1
    if (k.has('KeyD') || k.has('ArrowRight')) fx += 1
    if (k.has('KeyA') || k.has('ArrowLeft')) fx -= 1
    fz += this.input.forward
    fx += this.input.strafe

    if (fx !== 0 || fz !== 0) {
      const inv = 1 / Math.hypot(fx, fz)
      const sprint = this.input.sprint || k.has('ShiftLeft') || k.has('ShiftRight')
      const speed = (sprint ? SPRINT_SPEED : WALK_SPEED) * dt
      // Ground-plane basis from yaw alone: looking up must not slow you down.
      const sy = Math.sin(this.yaw)
      const cy = Math.cos(this.yaw)
      this.x += (-sy * fz + cy * fx) * inv * speed
      this.z += (-cy * fz - sy * fx) * inv * speed
    }

    // Terrain-following with light smoothing. Frame-rate independent: the exponential
    // decay is integrated over dt rather than applied per frame, so a 30 Hz tick and a
    // 60 Hz tick converge identically. That property is what lets the harness step at a
    // fixed dt and still see the world the player sees.
    const target = heightFor(this.x, this.z) + EYE_HEIGHT
    this.eyeY += (target - this.eyeY) * (1 - Math.exp(-EYE_SMOOTHING * dt))
    this.applyFirstPerson()
  }

  private applyFirstPerson(): void {
    this.camera.position.set(this.x, this.eyeY, this.z)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
  }

  private tickOrbit(): void {
    const cp = Math.cos(this.orbitPitch)
    _look.set(
      Math.sin(this.orbitYaw) * cp,
      Math.sin(this.orbitPitch),
      Math.cos(this.orbitYaw) * cp,
    )
    this.camera.position.copy(this.orbitTarget).addScaledVector(_look, this.orbitRadius)
    this.camera.lookAt(this.orbitTarget)
  }

  // ── the harness surface ─────────────────────────────────────────────────────

  /** Place the camera exactly. Puts the rig in `posed` — both controllers go inert. */
  setPose(pose: Pose): void {
    // An explicit pose is a deliberate relocation, so it discards any parked position —
    // otherwise leaving orbit afterwards would undo the pose.
    this.parked = false
    this.setMode('posed')
    this.camera.position.set(pose.position[0], pose.position[1], pose.position[2])
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(pose.target[0], pose.target[1], pose.target[2])
    if (typeof pose.fov === 'number') this.camera.fov = pose.fov
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld(true)
    // Keep the first-person state consistent so `setMode('fp')` afterwards is sane.
    this.x = this.camera.position.x
    this.z = this.camera.position.z
    this.eyeY = this.camera.position.y
    const e = this.camera.rotation.clone()
    e.reorder('YXZ')
    this.yaw = e.y
    this.pitch = e.x
  }

  getPose(): Pose & { mode: RigMode } {
    this.camera.getWorldDirection(_fwd)
    _right.copy(this.camera.position).addScaledVector(_fwd, 10)
    return {
      position: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      target: [_right.x, _right.y, _right.z],
      fov: this.camera.fov,
      mode: this.mode,
    }
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
  }
}
