/**
 * THE ONE SUBSTANCE (LOOK.md §5, and v1's deepest law carried forward).
 *
 * ONE particulate implementation — `Particulate` below — instantiated FOUR times:
 *
 *   · SKY    — specks on a shell that rides the camera, reaching BELOW the horizon so the
 *              field wraps past the ground instead of stopping at it.
 *   · GROUND — specks scattered on the terrain (placed by `heightFor`, the same height
 *              function the camera walks on), in tiles that follow the witness.
 *   · MOTES  — Phase 2.5: the same specks, drifting, in the near field and under the
 *              canopy. The cosmic register at arm's length.
 *   · CANOPY — Phase 2.5: the same specks again, inside the crown volumes, so the vault
 *              is made of the substance too and not only the ground and the sky are.
 *              Built by `flora.ts`, which is the only thing that knows where a crown is.
 *
 * Same geometry, same material, same brightness law, same colour. From grass fleck to
 * star is a change of two constructor arguments — which is exactly the claim §5 makes.
 * If the horizon were a seam, it would be visible right here, because the substance
 * crosses it and nothing about the substance changes as it does. Phase 2.5's addition to
 * that argument: the vault is not a seam either.
 *
 * Brightness follows v1's POWER LAW: m = LO + (HI−LO)·u^P with P = 3. That skew is what
 * turns a uniform halftone into "a few anchors and a lot of dust" — ~72% of marks land
 * below the midpoint, only the top few percent become anchors.
 */

import {
  AdditiveBlending,
  InstancedBufferAttribute,
  PointsNodeMaterial,
  Sprite,
  type PerspectiveCamera,
} from 'three/webgpu'
import {
  cameraPosition,
  color,
  instancedBufferAttribute,
  modelWorldMatrix,
  smoothstep,
  uv,
  vec3,
  vec4,
} from 'three/tsl'
import type { Atmosphere } from './atmosphere'
import { tendGather } from './tend'
import type { Timeline } from './time'
import { PALETTE, colorOf } from './palette'
import { rngFor } from '../engine/rng'
import { heightFor } from './terrain'
import { world } from './garden'
import {
  DUST_BRIGHT,
  DUST_FADE_BAND,
  DUST_GAIN,
  DUST_LIFT,
  DUST_PER_TILE,
  DUST_SIZE,
  DUST_TILE,
  DUST_TILES,
  MOTE_BRIGHT,
  MOTE_DRIFT_R,
  MOTE_FADE_BAND,
  MOTE_GAIN,
  MOTE_LIFT,
  MOTE_PERIOD,
  MOTE_PER_TILE,
  MOTE_SIZE,
  MOTE_TILE,
  MOTE_TILES,
  STAR_BRIGHT,
  STAR_COUNT,
  STAR_GAIN,
  STAR_MIN_COS,
  STAR_SHELL_RADIUS,
  STAR_SIZE_PX,
  TEND_GATHER_PULL,
  tileFieldRadius,
} from './config'

type TSL = any

/** m = LO + (HI−LO)·u^P — v1's power-law brightness, unchanged. */
export function powerLawBrightness(u: number, law: { lo: number; hi: number; power: number }): number {
  return law.lo + (law.hi - law.lo) * Math.pow(u, law.power)
}

export interface ParticulateOptions {
  name: string
  count: number
  /** Constant gain. Multiplied by `gainNode` if one is supplied. */
  gain: number
  /** Time-varying gain from the timeline (stars strengthen, dust dims). */
  gainNode?: unknown
  /** If set, a per-mark reveal attribute gates visibility against this uniform: a mark
   *  is out once the threshold passes its seeded value. POPULATION, not just brightness
   *  — which is what a sky actually does as the light goes. */
  revealNode?: unknown
  /** true → size is world-ish and shrinks with distance; false → constant screen size. */
  sizeAttenuation: boolean
  /** true → the mark's own light is attenuated by the haze it is seen through. */
  hazed: boolean
  /** If set, marks fade to nothing over the outer band of a disc of this radius around
   *  the layer's origin — so a FINITE field has no visible boundary. */
  fadeRadius?: number
  /** Width of that band, as a fraction of `fadeRadius`. Defaults to the ground dust's. */
  fadeBand?: number
  /**
   * If set, this layer DRIFTS: every mark's position gains a closed-form offset that is a
   * pure function of `(its own seeded phases, t)`. `timeNode` is the raw virtual clock.
   *
   * Closed form, not integration, and that distinction is the whole reason motes are
   * admissible at all. A velocity accumulated per frame would be a HISTORY, and LAWS §2
   * forbids the world having one — `setTime(400)` has to place every mote where it would
   * have been at 400 s whether you waited for it, scrubbed to it, or had a harness pin it.
   * Two incommensurable periods give a wandering path that never visibly repeats.
   */
  drift?: { timeNode: unknown; periods: readonly [number, number] }
  /**
   * PHASE 4 · THE HELD BREATH (TENDING.md §3).
   *
   * While the gardener is thinking, this layer drifts INWARD, toward the witness — the air
   * paying attention. `amount` is how far it may be pulled at full gather; `tendGather` is
   * the 0 → asymptote scalar, and it is EXACTLY 0 unless a sentence has been said, so
   * `p + (eye − p)·0 === p` and every gate ever run renders what it rendered before.
   */
  gather?: number
  atmosphere: Atmosphere
}

/**
 * The single particulate system. A `Sprite` rendered `count` times via instanced
 * attributes — the documented WebGPU path for sized point marks, since WebGPU point
 * primitives are 1 pixel and cannot carry a size.
 */
export class Particulate {
  readonly sprite: Sprite
  readonly count: number
  readonly positions: Float32Array
  readonly sizes: Float32Array
  readonly brightness: Float32Array
  readonly reveal: Float32Array
  /** Per-mark drift parameters, only allocated for a drifting layer:
   *  (phaseA, phaseB, horizontal radius, vertical radius). */
  readonly drift: Float32Array

  private readonly posAttr: InstancedBufferAttribute
  private readonly sizeAttr: InstancedBufferAttribute
  private readonly brightAttr: InstancedBufferAttribute
  private readonly revealAttr: InstancedBufferAttribute
  private readonly driftAttr: InstancedBufferAttribute | null

  constructor(opts: ParticulateOptions) {
    this.count = opts.count
    this.positions = new Float32Array(opts.count * 3)
    this.sizes = new Float32Array(opts.count)
    this.brightness = new Float32Array(opts.count)
    this.reveal = new Float32Array(opts.count)
    this.drift = new Float32Array(opts.drift ? opts.count * 4 : 0)

    this.posAttr = new InstancedBufferAttribute(this.positions, 3)
    this.sizeAttr = new InstancedBufferAttribute(this.sizes, 1)
    this.brightAttr = new InstancedBufferAttribute(this.brightness, 1)
    this.revealAttr = new InstancedBufferAttribute(this.reveal, 1)
    this.driftAttr = opts.drift ? new InstancedBufferAttribute(this.drift, 4) : null

    let posNode: TSL = instancedBufferAttribute(this.posAttr)
    const sizeNode: TSL = instancedBufferAttribute(this.sizeAttr)
    const brightNode: TSL = instancedBufferAttribute(this.brightAttr)

    if (opts.drift && this.driftAttr) {
      // THE DRIFT, in three sines. `d.x`/`d.y` are the mark's own seeded phases and
      // `d.z`/`d.w` its own radii, so no two motes share a path; the two periods are
      // coprime-ish, so a mote's horizontal and vertical wander never lock into an orbit.
      // Every term is a function of `t` alone — there is no state anywhere in this.
      const d: TSL = instancedBufferAttribute(this.driftAttr)
      const t: TSL = opts.drift.timeNode as TSL
      const a: TSL = t.mul((2 * Math.PI) / opts.drift.periods[0]).add(d.x)
      const b: TSL = t.mul((2 * Math.PI) / opts.drift.periods[1]).add(d.y)
      posNode = posNode.add(
        vec3(a.sin().mul(d.z), b.sin().mul(d.w), a.mul(0.77).add(d.y).cos().mul(d.z)),
      )
    }

    if (opts.gather) {
      // Toward the eye, never all the way to it: a mote that reached the camera would be a
      // mote in your face, and what this is about is the air leaning in.
      posNode = posNode.add(cameraPosition.sub(posNode).mul(tendGather.mul(opts.gather)))
    }

    const material = new PointsNodeMaterial()
    material.positionNode = posNode
    material.sizeNode = sizeNode
    material.sizeAttenuation = opts.sizeAttenuation
    material.transparent = true
    material.depthWrite = false
    material.blending = AdditiveBlending
    // NOT scene-fogged. An additive mark must be ATTENUATED by the haze, not mixed
    // toward it — the haze it would mix toward is already in the pixel underneath.
    material.fog = false

    // The mark itself: a solid-ish core with a long soft tail. Same sprite for a star
    // and for a fleck of ground dust; only the size and the gain differ.
    //
    // `uv()`, NOT `pointUV`: these are Sprite quads, not point primitives. WebGPU point
    // primitives are one pixel and carry neither a size nor a gl_PointCoord, which is
    // exactly why the sized-mark path has to be instanced quads in the first place.
    const d: TSL = (uv() as TSL).sub(0.5).length().mul(2.0).clamp(0.0, 1.0)
    const falloff: TSL = d.oneMinus().pow(2.3)

    let tint: TSL = color(colorOf(PALETTE.substance)).mul(brightNode).mul(opts.gain)
    if (opts.gainNode) tint = tint.mul(opts.gainNode as TSL)
    if (opts.revealNode) {
      // A soft edge on the reveal so the field FILLS IN rather than popping mark by mark.
      const rev: TSL = instancedBufferAttribute(this.revealAttr)
      tint = tint.mul(smoothstep(0.0, 0.09, (opts.revealNode as TSL).sub(rev)))
    }
    if (opts.hazed || opts.fadeRadius) {
      const world: TSL = modelWorldMatrix.mul(vec4(posNode, 1.0)).xyz
      if (opts.hazed) tint = tint.mul(opts.atmosphere.transmittance(world))
      if (opts.fadeRadius) {
        // Radial fade measured from the CAMERA, not from the field's origin: the field
        // follows the witness, so "the outer band" is a band around the witness.
        const r: TSL = world.sub(cameraPosition).xz.length()
        const fade: TSL = smoothstep(
          opts.fadeRadius,
          opts.fadeRadius * (1 - (opts.fadeBand ?? DUST_FADE_BAND)),
          r,
        )
        tint = tint.mul(fade)
      }
    }

    material.colorNode = tint
    material.opacityNode = falloff

    this.sprite = new Sprite(material)
    this.sprite.count = opts.count
    this.sprite.name = opts.name
    this.sprite.frustumCulled = false
    this.sprite.renderOrder = 10
  }

  /** Push the CPU arrays to the GPU. Call after any write to positions/sizes/brightness. */
  commit(): void {
    this.posAttr.needsUpdate = true
    this.sizeAttr.needsUpdate = true
    this.brightAttr.needsUpdate = true
    this.revealAttr.needsUpdate = true
    if (this.driftAttr) this.driftAttr.needsUpdate = true
  }
}

// ── Layer 1: the substance dusted onto the SKY ────────────────────────────────

/**
 * A seeded shell of specks. Placement is uniform over the shell's solid angle down to
 * STAR_MIN_COS — which is BELOW the horizon, so the field wraps past the ground rather
 * than stopping at it (LOOK.md §4/§5: the starfield is admissible dissolution).
 *
 * Positions, brightness and size come from THREE SEPARATE SUFFIX STREAMS (LAWS.md §3),
 * so adding a size law later could not and did not disturb the positions drawn before it.
 */
export function createSkySubstance(atmosphere: Atmosphere, timeline: Timeline): Particulate {
  const p = new Particulate({
    name: 'substance:sky',
    count: STAR_COUNT,
    gain: STAR_GAIN,
    gainNode: timeline.starGain,
    revealNode: timeline.starReveal,
    sizeAttenuation: false, // constant screen size: these marks are at angular infinity
    hazed: false, // the shell IS the sky volume; the gradient already carries its depth
    atmosphere,
  })

  const stream = world().stream
  const place = rngFor(stream.starPosition)
  const bright = rngFor(stream.starBrightness)
  const size = rngFor(stream.starSize)
  // A NEW stream (LAWS §3). Appending the reveal draw to `starBrightness` would have
  // shifted every size draw and re-rolled the entire sky.
  const reveal = rngFor(stream.starReveal)
  const cosMin = STAR_MIN_COS

  for (let i = 0; i < STAR_COUNT; i++) {
    const cosP = cosMin + place() * (1 - cosMin) // uniform over the cap's solid angle
    const sinP = Math.sqrt(Math.max(0, 1 - cosP * cosP))
    const theta = place() * Math.PI * 2
    p.positions[i * 3] = STAR_SHELL_RADIUS * sinP * Math.cos(theta)
    p.positions[i * 3 + 1] = STAR_SHELL_RADIUS * cosP
    p.positions[i * 3 + 2] = STAR_SHELL_RADIUS * sinP * Math.sin(theta)
    p.brightness[i] = powerLawBrightness(bright(), STAR_BRIGHT)
    p.sizes[i] = STAR_SIZE_PX[0] + (STAR_SIZE_PX[1] - STAR_SIZE_PX[0]) * size() ** 2
    // Brightest marks come out FIRST: the anchors are the stars you see at dusk, and the
    // dust fills in behind them. Reveal is anti-correlated with the power-law brightness.
    p.reveal[i] = reveal() * 0.82 + (1 - Math.min(1, p.brightness[i] / STAR_BRIGHT.hi)) * 0.18
  }
  p.commit()
  return p
}

// ── Layer 2: the same substance dusted onto the TERRAIN ───────────────────────

/**
 * Ground dust in camera-following tiles. Each tile's content is drawn from a stream
 * keyed by its INTEGER TILE COORDINATE — so a tile is the same specks whether you walk
 * onto it from the north or the south, whether it is the first tile built or the
 * thousandth. Determinism by construction, not by remembering.
 *
 * Every speck sits on `heightFor` — the same function the camera walks on. When the
 * terrain changes, the dust moves with it, because there is only one terrain.
 */
export class GroundSubstance {
  readonly particulate: Particulate
  private tileX = Number.NaN
  private tileZ = Number.NaN
  /**
   * Which tile currently occupies each slot in the instance buffer. A tile is addressed
   * by `tx mod N`, so it ALWAYS lands in the same slot no matter where the witness is —
   * which means crossing one tile boundary invalidates one row or column of tiles, not
   * all N². Regenerating 7 tiles instead of 49 is the difference between the dust
   * re-tile being invisible in the frame budget and it being a spike that lands on top
   * of a terrain re-centre.
   *
   * Determinism is untouched: a slot's CONTENT is still a pure function of the tile
   * coordinate it holds, and the modular address is a pure function of that coordinate.
   */
  private readonly slotTx: Int32Array
  private readonly slotTz: Int32Array
  private slotsValid = false
  rebuilds = 0
  /** Tiles regenerated on the most recent update — surfaced for profiling. */
  lastTilesBuilt = 0

  constructor(atmosphere: Atmosphere, timeline: Timeline) {
    this.slotTx = new Int32Array(DUST_TILES * DUST_TILES)
    this.slotTz = new Int32Array(DUST_TILES * DUST_TILES)
    this.particulate = new Particulate({
      name: 'substance:ground',
      count: DUST_TILES * DUST_TILES * DUST_PER_TILE,
      gain: DUST_GAIN,
      gainNode: timeline.dustGain,
      sizeAttenuation: true,
      hazed: true,
      // Half the field's extent: the fade completes well before the tiles run out.
      fadeRadius: tileFieldRadius(DUST_TILES, DUST_TILE),
      atmosphere,
    })
  }

  update(camera: PerspectiveCamera): void {
    const tx = Math.floor(camera.position.x / DUST_TILE)
    const tz = Math.floor(camera.position.z / DUST_TILE)
    if (tx === this.tileX && tz === this.tileZ) return
    this.tileX = tx
    this.tileZ = tz
    this.rebuild(tx, tz)
    this.rebuilds++
  }

  private rebuild(cx: number, cz: number): void {
    const N = DUST_TILES
    const half = (N - 1) / 2
    let built = 0
    for (let dz = -half; dz <= half; dz++) {
      for (let dx = -half; dx <= half; dx++) {
        const tx = cx + dx
        const tz = cz + dz
        const slot = (((tx % N) + N) % N) + (((tz % N) + N) % N) * N
        if (this.slotsValid && this.slotTx[slot] === tx && this.slotTz[slot] === tz) continue
        this.slotTx[slot] = tx
        this.slotTz[slot] = tz
        this.buildTile(slot, tx, tz)
        built++
      }
    }
    this.slotsValid = true
    this.lastTilesBuilt = built
    if (built > 0) this.particulate.commit()
  }

  /** Fill one slot with one tile's specks. Pure in (tx, tz) — that is the whole point. */
  private buildTile(slot: number, tx: number, tz: number): void {
    const p = this.particulate
    // CANONICAL DRAW ORDER, per tile — LAW, appends only (LAWS.md §3):
    //   place  : x, z, lift        (× DUST_PER_TILE)
    //   bright : brightness, size  (× DUST_PER_TILE)
    // A new per-speck property goes at the END of one of these loops, or into a third
    // stream. It never goes in the middle: that would re-roll every tile in the world.
    const stream = world().stream
    const place = rngFor(stream.dustTile(tx, tz))
    const bright = rngFor(stream.dustTileBrightness(tx, tz))
    const ox = tx * DUST_TILE
    const oz = tz * DUST_TILE
    let i = slot * DUST_PER_TILE
    for (let k = 0; k < DUST_PER_TILE; k++, i++) {
      const x = ox + place() * DUST_TILE
      const z = oz + place() * DUST_TILE
      const lift = DUST_LIFT[0] + (DUST_LIFT[1] - DUST_LIFT[0]) * place() ** 2
      const o = i * 3
      p.positions[o] = x
      p.positions[o + 1] = heightFor(x, z) + lift
      p.positions[o + 2] = z
      p.brightness[i] = powerLawBrightness(bright(), DUST_BRIGHT)
      p.sizes[i] = DUST_SIZE[0] + (DUST_SIZE[1] - DUST_SIZE[0]) * bright() ** 2
    }
  }
}

// ── Layer 3: the same substance, DRIFTING, in the near field ──────────────────

/**
 * THE MOTES — the cosmic register brought under the canopy (Phase 2.5, brief §2a).
 *
 * The walk's second finding: the cosmic register lived only in the wide landscape. From
 * the ground the sky was full of it and the garden had none. So a third instantiation of
 * `Particulate`, differing from the ground dust in four constructor arguments and one new
 * one — the drift — which is the strongest statement of ONE SUBSTANCE the engine makes:
 * from grass fleck to star to firefly, one language, one implementation.
 *
 * Two things make it more than "dust that moves":
 *
 * · POPULATION IS A FUNCTION OF THE DUSK. The reveal threshold sweeps from 0.16 to 1.0
 *   across the drift, exactly as the sky's does. A few motes greet you at entry and the
 *   air is full of them by deep night, so the arc rewards staying — the same device the
 *   star field already uses, one field lower and much closer to the eye.
 *
 * · THE MOTION IS A PURE FUNCTION OF `t`, in closed form (see `ParticulateOptions.drift`).
 *   That is not a nicety here. Motes are the first thing in this world that MOVES on its
 *   own, and the obvious implementation — a velocity integrated per frame — is precisely
 *   the history LAWS §2 forbids. `verify.mjs` check C would have caught it (12 steps and
 *   60 steps at a pinned `t` would differ); check D would have caught it twice.
 */
export class MoteField {
  readonly particulate: Particulate
  private tileX = Number.NaN
  private tileZ = Number.NaN
  private readonly slotTx: Int32Array
  private readonly slotTz: Int32Array
  private slotsValid = false
  rebuilds = 0
  lastTilesBuilt = 0

  constructor(atmosphere: Atmosphere, timeline: Timeline) {
    this.slotTx = new Int32Array(MOTE_TILES * MOTE_TILES)
    this.slotTz = new Int32Array(MOTE_TILES * MOTE_TILES)
    this.particulate = new Particulate({
      name: 'substance:motes',
      count: MOTE_TILES * MOTE_TILES * MOTE_PER_TILE,
      gain: MOTE_GAIN,
      gainNode: timeline.moteGain,
      revealNode: timeline.moteReveal,
      sizeAttenuation: true,
      hazed: true,
      fadeRadius: tileFieldRadius(MOTE_TILES, MOTE_TILE),
      fadeBand: MOTE_FADE_BAND,
      drift: { timeNode: timeline.tNode, periods: MOTE_PERIOD },
      // THE HELD BREATH. The near-field cosmic register is the one layer close enough to
      // the witness for a lean to be legible, so it is the one that carries the wait.
      gather: TEND_GATHER_PULL,
      atmosphere,
    })
  }

  update(camera: PerspectiveCamera): void {
    const tx = Math.floor(camera.position.x / MOTE_TILE)
    const tz = Math.floor(camera.position.z / MOTE_TILE)
    if (tx === this.tileX && tz === this.tileZ) return
    this.tileX = tx
    this.tileZ = tz
    this.rebuild(tx, tz)
    this.rebuilds++
  }

  private rebuild(cx: number, cz: number): void {
    const N = MOTE_TILES
    const half = (N - 1) / 2
    let built = 0
    for (let dz = -half; dz <= half; dz++) {
      for (let dx = -half; dx <= half; dx++) {
        const tx = cx + dx
        const tz = cz + dz
        const slot = (((tx % N) + N) % N) + (((tz % N) + N) % N) * N
        if (this.slotsValid && this.slotTx[slot] === tx && this.slotTz[slot] === tz) continue
        this.slotTx[slot] = tx
        this.slotTz[slot] = tz
        this.buildTile(slot, tx, tz)
        built++
      }
    }
    this.slotsValid = true
    this.lastTilesBuilt = built
    if (built > 0) this.particulate.commit()
  }

  /** One tile's motes. Pure in (tx, tz), like every other tile in this world. */
  private buildTile(slot: number, tx: number, tz: number): void {
    const p = this.particulate
    // CANONICAL DRAW ORDER, per tile — LAW, appends only (LAWS.md §3):
    //   place : x, z, lift, brightness, size, reveal   (× MOTE_PER_TILE)
    //   drift : phaseA, phaseB, radiusU                (× MOTE_PER_TILE)
    const stream = world().stream
    const place = rngFor(stream.moteTile(tx, tz))
    const drift = rngFor(stream.moteDrift(tx, tz))
    const ox = tx * MOTE_TILE
    const oz = tz * MOTE_TILE
    let i = slot * MOTE_PER_TILE
    for (let k = 0; k < MOTE_PER_TILE; k++, i++) {
      const x = ox + place() * MOTE_TILE
      const z = oz + place() * MOTE_TILE
      // Squared, so most motes hang low among the grass and a few ride up under the
      // canopy. A uniform band puts as many at head height as at ankle height, and reads
      // as a layer of lights rather than as air that has something in it.
      const lift = MOTE_LIFT[0] + (MOTE_LIFT[1] - MOTE_LIFT[0]) * place() ** 2
      const o = i * 3
      p.positions[o] = x
      p.positions[o + 1] = heightFor(x, z) + lift
      p.positions[o + 2] = z
      p.brightness[i] = powerLawBrightness(place(), MOTE_BRIGHT)
      p.sizes[i] = MOTE_SIZE[0] + (MOTE_SIZE[1] - MOTE_SIZE[0]) * place() ** 2
      // Brightest out first, as with the stars: the motes you meet at dusk are the
      // anchors, and the faint ones fill in behind them as the light goes.
      p.reveal[i] = place() * 0.8 + (1 - Math.min(1, p.brightness[i] / MOTE_BRIGHT.hi)) * 0.2

      const d = i * 4
      p.drift[d] = drift() * Math.PI * 2
      p.drift[d + 1] = drift() * Math.PI * 2
      const rU = 0.35 + 0.65 * drift()
      p.drift[d + 2] = MOTE_DRIFT_R[0] * rU
      p.drift[d + 3] = MOTE_DRIFT_R[1] * rU
    }
  }
}
