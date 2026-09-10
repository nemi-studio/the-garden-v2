/**
 * THE WORLD. Terrain, atmosphere, sky, substance, three light poles — and, from Phase 2,
 * a garden growing on it and a long dusk moving through it.
 *
 * The assembly order below is still the argument order of LOOK.md: a ground that never
 * ends, an air that dissolves it, a sky that is part of the same air, one substance
 * crossing between them, lights to walk toward, and marks to walk among.
 *
 * Everything here is a pure function of (camera position, t). There is no accumulator and
 * no build step, which is why `verify.mjs` can assert that a shot reached by walking past
 * nine other shots is byte-identical to the same shot reached cold.
 */

import { Scene, Vector3, type PerspectiveCamera } from 'three/webgpu'
import { fog, positionWorld } from 'three/tsl'
import { Atmosphere } from './atmosphere'
import { Sky } from './sky'
import { TerrainField } from './terrain'
import { GroundSubstance, MoteField, Particulate, createSkySubstance } from './substance'
import { Poles, PoleLights } from './poles'
import { Timeline } from './time'
import { Flora, GroundMarkField } from './flora'
import { setTendWorlds, world as resolvedWorld, type ResolvedWorld } from './garden'
import { beginTend, finishSettling, tend, tendAt, tending } from './tend'
import { LOOKDEV, hasArmature, hasNearField } from '../lookdev'
import { PAINT, paintKeyDir } from '../paint'
import { PAINTED_GARDEN } from '../vision'
import { paintedTime, paintedCanopyAir } from '../render/paintedGarden'
import { DRAWN_GARDEN, drawMaterial } from '../render/drawnGarden'
import { colorOf } from './palette'
import { PaintedPetals } from './paintedPetals'

type TSL = any

export class World {
  readonly scene = new Scene()
  readonly timeline = new Timeline()
  /** Export-only hold on the current revision. Ambient time can keep moving in Film
   * without committing a tend that must still be in progress when the visitor returns. */
  captureRevisionTime: number | null = null
  readonly poles = new Poles()
  readonly atmosphere: Atmosphere
  readonly terrain = new TerrainField()
  readonly sky: Sky
  readonly skySubstance: Particulate
  readonly groundSubstance: GroundSubstance
  readonly lights = new PoleLights()
  readonly groundMarks = new GroundMarkField()
  readonly flora: Flora
  readonly petals = PAINTED_GARDEN ? new PaintedPetals() : null
  /** Phase 2.5: the cosmic register in the near field. Nothing else in the world moves
   *  under its own power, and this one still does not — it moves as a function of `t`. */
  readonly motes: MoteField | null

  private readonly eye = new Vector3()

  constructor() {
    this.atmosphere = new Atmosphere(this.poles, this.timeline)
    this.sky = new Sky(this.atmosphere)
    this.skySubstance = createSkySubstance(this.atmosphere, this.timeline)
    this.groundSubstance = new GroundSubstance(this.atmosphere, this.timeline)
    this.flora = new Flora(this.atmosphere, this.timeline)
    this.motes = LOOKDEV.cosmic ? new MoteField(this.atmosphere, this.timeline) : null

    // THE NO-RIM CLAUSE, in one line: every fogged material in this scene dissolves into
    // `skyColor` evaluated along its own view ray. The sky and the haze are not matched —
    // they are the same expression. The marks and the terrain both ride this.
    const hazeColor: TSL = this.atmosphere.hazeColor(positionWorld)
    const hazeFactor: TSL = this.atmosphere.hazeFactor(positionWorld)
    ;(this.scene as unknown as { fogNode: unknown }).fogNode = fog(hazeColor, hazeFactor)
    if (PAINTED_GARDEN && !DRAWN_GARDEN) {
      for (const cloud of [this.flora.crownMarks, this.flora.near.marks, this.flora.paintedMass,
        this.flora.grand.marks, this.flora.grand.paintedMass]) {
        if (cloud) paintedCanopyAir(cloud.mesh.material, this.atmosphere)
      }
    }

    this.scene.add(this.terrain.mesh)
    this.scene.add(this.sky.mesh)
    this.scene.add(this.skySubstance.sprite)
    this.scene.add(this.groundSubstance.particulate.sprite)
    this.scene.add(this.groundMarks.cloud.mesh)
    this.scene.add(this.flora.crownMarks.mesh)
    if (this.petals) this.scene.add(this.petals.cloud.mesh)
    if (this.flora.paintedMass) this.scene.add(this.flora.paintedMass.mesh)
    this.scene.add(this.flora.understory.mesh)
    this.scene.add(this.flora.near.marks.mesh)
    this.scene.add(this.flora.trunks.mesh)
    // FORM II ADDENDUM · the crown's shade. On `SHADOW_LAYER`, so the witness's camera never
    // draws it and the shadow camera always does — see `CrownShadow`.
    this.scene.add(this.flora.crownShadow.mesh)
    this.scene.add(this.flora.limbShadow.mesh)
    // The landmark's meshes are in the scene even in a world that has none, because a
    // revision can bring one and an object cannot arrive into a mesh nobody added. A world
    // without one commits zero instances, so it costs no draw and no triangle.
    this.scene.add(this.flora.grand.marks.mesh)
    if (this.flora.grand.paintedMass) this.scene.add(this.flora.grand.paintedMass.mesh)
    this.scene.add(this.flora.grand.trunk.mesh)
    if (LOOKDEV.cosmic) this.scene.add(this.flora.grand.dust.sprite)
    if (LOOKDEV.cosmic) this.scene.add(this.flora.canopyDust.sprite)
    if (this.motes) this.scene.add(this.motes.particulate.sprite)
    /**
     * ── FORM II ADDENDUM · WHO CASTS AND WHO RECEIVES ────────────────────────
     *
     * Stated in ONE place, as a list, because "does this mesh cast" is a property of the whole
     * scene and reading it out of seven constructors is how a garden ends up with one layer
     * silently missing from its own shade.
     *
     * CASTS · trunks and limbs (true geometry — the shadow pass runs the same `positionNode`,
     * so a bowed limb throws a bowed shadow), the landmark's bole, and the crown proxies
     * (`CrownShadow`, already `castShadow` on its own mesh and on `SHADOW_LAYER`).
     *
     * RECEIVES · the terrain, and the ground marks.
     *
     * NEITHER · the grass casting onto itself, the crowns casting onto themselves, the sky, the
     * substance layers. Grass self-shadowing is 105,000 blades in an extra pass to darken a
     * blade by the width of a blade at a third of a texel — the brief's word is "skip" and the
     * arithmetic agrees. Crown self-shadowing would need the real dabs in the pass, which is
     * the 600,000-instance bill the proxy exists to avoid.
     *
     * GROUND MARKS RECEIVE, and that is the one that earns its keep: a tree's shadow that
     * stopped at the terrain and left the grass standing in it lit would read as a decal on the
     * floor. Receiving costs a lookup in a fragment shader that is already running, not a pass.
     */
    // THE TILED LIMBS CAST THROUGH `LimbShadow`, NOT FROM THIS MESH — see that class for the
    // determinism failure that moved them. The LANDMARK still casts from its own cloud: 242
    // slots written once and never rebuilt, and its bow is therefore exact.
    this.flora.trunks.mesh.castShadow = false
    this.flora.grand.trunk.mesh.castShadow = true
    this.terrain.mesh.receiveShadow = true
    this.groundMarks.cloud.mesh.receiveShadow = true
    if (this.flora.paintedMass) this.flora.paintedMass.mesh.receiveShadow = true
    if (this.flora.grand.paintedMass) this.flora.grand.paintedMass.mesh.receiveShadow = true

    this.scene.add(this.lights.group)
    if (DRAWN_GARDEN) {
      for (const cloud of [this.flora.crownMarks, this.flora.near.marks, this.flora.grand.marks])
        drawMaterial(cloud.mesh.material, 'leaf', this.timeline)
      for (const cloud of [this.flora.paintedMass, this.flora.grand.paintedMass])
        if (cloud) drawMaterial(cloud.mesh.material, 'mass', this.timeline)
      for (const cloud of [this.flora.trunks, this.flora.grand.trunk])
        drawMaterial(cloud.mesh.material, 'wood', this.timeline)
      drawMaterial(this.terrain.mesh.material, 'ground', this.timeline)
      drawMaterial(this.groundMarks.cloud.mesh.material, 'grass', this.timeline)
      drawMaterial(this.flora.understory.mesh.material, 'flower', this.timeline)
      if (this.petals) drawMaterial(this.petals.cloud.mesh.material, 'flower', this.timeline)
    }
    if (PAINTED_GARDEN) {
      this.lights.fill.color.copy(colorOf('#829aab'))
      this.lights.fill.groundColor.copy(colorOf('#6b8064'))
    }
  }

  /**
   * Advance the world. `dt` is handed in — the world never reads a clock (LAWS §2).
   * The only stateful line here is `timeline.advance`, and it advances a SCALAR that
   * everything else is a pure function of, which is why the world still has no history.
   */
  tick(dt: number, camera: PerspectiveCamera): void {
    this.timeline.advance(dt)
    // THE TRANSITION'S CLOCK IS THE WORLD'S CLOCK (TENDING.md §4.1). `τ = t − tStart`, so
    // pinning `t` pins the transition, and there is no second clock to get out of step.
    // Set BEFORE anything reads it, so every system in this tick sees one τ.
    tendAt(this.captureRevisionTime ?? this.timeline.t)
    // The window has closed and the world has to become single-world again before `τ` may
    // drop back to idle — see `finishSettling` for the reversion bug that proves it.
    if (this.captureRevisionTime === null && tend().phase === 'settled') this.settleTend()
    this.eye.copy(camera.position)
    this.terrain.update(this.eye.x, this.eye.z)
    this.groundSubstance.update(camera)
    this.groundMarks.update(camera)
    this.flora.update(camera)
    this.petals?.update(camera, this.timeline.t)
    this.motes?.update(camera)
    this.sky.update(camera)
    // The sky substance rides the camera too — the shell is an ANGULAR placement, so it
    // must not parallax against the sky it is dusted onto.
    this.skySubstance.sprite.position.copy(this.eye)
    this.atmosphere.update(camera)
    if (PAINTED_GARDEN) {
      paintedTime.value = this.timeline.t
      for (const pole of this.poles.poles) pole.coreAngle.value *= 0.58
    }
    this.lights.update(this.eye, this.timeline, camera.quaternion)
    // PAINT PROOFING · the `edges` lever is light-aware and resolves opacity, which happens
    // before any light is in scope — so the key's bearing travels to it as a uniform. Written
    // AFTER `poles.update` (inside `atmosphere.update`) so it is this tick's bearing and not
    // the previous one, and only when the one lever that reads it is on: an idle build does
    // not pay a vector copy per frame for a flag nobody set.
    if (PAINT.edges.on) paintKeyDir.value.copy(this.poles.primary.dir.value)
  }

  /**
   * FORM II · RE-SEND EVERY MARK, without changing one. See `GardenDebugApi.reupload`.
   *
   * Marks every cloud fully dirty; the next tick's ordinary `commit` does the rest, so this
   * borrows the shipped upload path rather than adding a second one — a diagnostic with its
   * own code path can only tell you about its own code path.
   */
  reupload(): void {
    this.groundMarks.cloud.touchAll()
    this.flora.crownMarks.touchAll()
    this.flora.understory.touchAll()
    this.flora.near.marks.touchAll()
    this.flora.trunks.touchAll()
    this.flora.paintedMass?.touchAll()
    this.petals?.cloud.touchAll()
    if (this.flora.grand.paintedMass) {
      this.flora.grand.paintedMass.touchAll()
      this.flora.grand.paintedMass.commit(this.flora.grand.paintedMass.drawnMarks)
    }
    // The landmark has no per-tick update (it is written once and never changes), so nothing
    // downstream would flush it — it commits here, at the count it is already drawing.
    this.flora.grand.marks.touchAll()
    this.flora.grand.marks.commit(this.flora.grand.marks.drawnMarks)
    this.flora.grand.trunk.touchAll()
    this.flora.grand.trunk.commit(this.flora.grand.trunk.drawnMarks)
  }

  /** Re-derive everything camera-relative WITHOUT advancing time. Used after a pose jump
   *  so a single step renders the settled world rather than the previous one. */
  resettle(camera: PerspectiveCamera): void {
    // A JUMP LEAVES THE WORLD SETTLED, and from Phase 4 that includes the rebuild schedule.
    //
    // `pump` spends a bounded number of tiles per frame because it is racing a wave through
    // real time. A pinned `t` is not real time: the harness sets it, renders, and expects
    // the world THAT `t` DESCRIBES — so every tile the wave has reached must know its second
    // world before the frame, however many that is. Without this, a mid-transition capture
    // would depend on how many frames the harness happened to step to get there, which is
    // precisely the history LAWS §2 forbids.
    this.groundMarks.settleSchedule()
    this.flora.settleSchedule()
    this.tick(0, camera)
  }

  /**
   * PHASE 4 · A REVISION LANDED. The world changes AROUND the witness.
   *
   * Note what this is not: it is not a rebuild, not a swap and not a second construction.
   * Every system below installs the OTHER END of a lerp whose parameter is `t − tStart`, and
   * then the ordinary tick runs. The engine is the engine it has always been; what is new is
   * that four or five of its inputs now come in pairs.
   *
   * The order matters in exactly one place: `setTendWorlds` first, because everything after
   * it reads `world()` and `fromWorld()`.
   */
  /** True once the settle sweep has started; the sweep itself is the tiles rebuilding at
   *  the ordinary bounded rate, so this only has to fire once. */
  private sweeping = false

  /**
   * THE WINDOW HAS CLOSED. Install `(B, B)` everywhere and let the tiles catch up.
   *
   * Invisible by construction: at `τ ≥ duration` a tile holding `(A, B)` renders B because
   * the ramp is 1, and a rebuilt tile holding `(B, B)` renders B at any ramp at all. So the
   * sweep may take as long as it likes, and only when the last tile is single-world does the
   * transition actually end.
   */
  private settleTend(): void {
    if (!this.sweeping) {
      this.sweeping = true
      const to = tend().to
      // The uniforms' FROM endpoints move to B as well, or dropping the ramp to 0 would
      // read the colours of the world we just left.
      setTendWorlds(to, to)
      this.timeline.retune()
      this.poles.retune()
      this.lights.retune()
      if (tend().reach.ground || tend().reach.flora) this.terrain.rebuildInPlace()
      this.groundMarks.retune()
      this.flora.retune()
      return
    }
    if (this.groundMarks.dirtyTiles === 0 && this.flora.dirtyTiles === 0) {
      this.sweeping = false
      finishSettling()
    }
  }

  tendTo(to: ResolvedWorld, camera: PerspectiveCamera): void {
    const from = resolvedWorld()
    setTendWorlds(from, to)
    beginTend(to, this.timeline.t, [camera.position.x, camera.position.y, camera.position.z])
    // Uniform-only, and therefore free: the sky's two registers, the haze, the lights.
    this.timeline.retune()
    this.poles.retune()
    this.lights.retune()
    this.sweeping = false
    // The ground carries the density field all the way to the horizon, so a cover revision
    // repaints it — one rebuild, the same cost as the re-centre this engine pays on every
    // tile boundary, and it happens inside the held beat before the wave leaves the witness.
    if (tend().reach.ground || tend().reach.flora) this.terrain.rebuildInPlace()
    // The fields learn their second world ON THE WAVE'S SCHEDULE. See `TileGrid.pump`.
    if (tend().reach.ground || tend().reach.colour) this.groundMarks.retune()
    if (tend().reach.flora || tend().reach.colour || tend().reach.grand) this.flora.retune()
    this.resettle(camera)
  }

  /** The seed this world grew on — the resolved world's, which from Phase 4 is a different
   *  string on every visit. */
  seedOf(): string {
    return resolvedWorld().seed
  }

  stats() {
    return {
      vision: PAINTED_GARDEN ? 'painted' : 'original',
      paintedMasses: (this.flora.paintedMass?.liveMarks ?? 0) + (this.flora.grand.paintedMass?.liveMarks ?? 0),
      paintedPetals: this.petals?.cloud.liveMarks ?? 0,
      terrainVerts: this.terrain.vertexCount,
      terrainTris: this.terrain.triangleCount,
      stars: this.skySubstance.count,
      dust: this.groundSubstance.particulate.count,
      motes: this.motes ? this.motes.particulate.count : 0,
      canopyDust:
        (LOOKDEV.cosmic ? this.flora.canopyDust.count : 0) +
        (LOOKDEV.cosmic && this.flora.grand ? this.flora.grand.dust.count : 0),
      groundMarks: this.groundMarks.cloud.drawnMarks,
      floraMarks:
        this.flora.crownMarks.drawnMarks +
        this.flora.understory.drawnMarks +
        this.flora.near.marks.drawnMarks +
        this.flora.grand.marks.drawnMarks,
      /**
       * HOW FULL THIS GARDEN ACTUALLY IS (Phase 3A). The counts above are DRAW counts, and
       * a draw count is the capacity — every slot is submitted every frame and a retired
       * one is a degenerate. That is what makes an acceptance multiplier free (SCHEMA.md
       * §0) and it is also what makes the draw count useless as a measure of content: the
       * emptiest fixture in the corpus and the fullest one report the same 388,000.
       */
      liveGroundMarks: this.groundMarks.cloud.liveMarks,
      liveFloraMarks:
        this.flora.crownMarks.liveMarks +
        this.flora.understory.liveMarks +
        this.flora.near.marks.liveMarks +
        this.flora.grand.marks.liveMarks,
      liveTrunks: this.flora.trunks.liveMarks + this.flora.grand.trunk.liveMarks,
      trunks: this.flora.trunks.drawnMarks + this.flora.grand.trunk.drawnMarks,
      markTris:
        (this.petals?.cloud.drawnTriangles ?? 0) +
        (this.flora.paintedMass?.drawnTriangles ?? 0) +
        (this.flora.grand.paintedMass?.drawnTriangles ?? 0) +
        this.groundMarks.cloud.drawnTriangles +
        this.flora.crownMarks.drawnTriangles +
        this.flora.understory.drawnTriangles +
        this.flora.near.marks.drawnTriangles +
        this.flora.trunks.drawnTriangles +
        this.flora.grand.marks.drawnTriangles +
        this.flora.grand.trunk.drawnTriangles,
      /** Draw calls the world contributes: terrain, sky, 3 mark clouds, and the
       *  particulate layers — 2 in Phase 2, 4 once the near-field cosmic register is on.
       *  Phase 2.6's grand tree adds its crown, its trunk and its dust. */
      // What is actually DRAWN. The landmark's three meshes are always in the scene from
      // Phase 4, but a world with no landmark commits zero instances to them.
      drawCalls:
        (this.petals ? 1 : 0) +
        (this.flora.paintedMass ? 1 : 0) +
        (this.flora.grand.paintedMass?.drawnMarks ? 1 : 0) +
        // Phase 2's seven, plus the cosmic register's two, plus the landmark's — and, from
        // the form lane, the two extra mark clouds the crown handover needs: the coarse
        // crown, the understory and the fine near crown are three fade rules and therefore
        // three clouds (see `Flora`).
        (LOOKDEV.cosmic ? 9 : 7) +
        (hasArmature() ? 1 : 0) +
        // The fine near-crown cloud, which form II does not have: one grain needs one field.
        (hasNearField() ? 1 : 0) +
        (this.flora.grand.visible ? (LOOKDEV.cosmic ? 3 : 2) : 0),
      rebuilds: this.terrain.rebuilds,
      markRebuilds: this.groundMarks.rebuilds + this.flora.rebuilds,
      /** PHASE 4 · what the transition costs and whether it kept its promise. `union` is
       *  what is actually on screen mid-transition; `behind` is frames the rebuild schedule
       *  lost to the wave, and it must be 0. */
      tending: tending(),
      liveUnion:
        this.groundMarks.cloud.liveMarksUnion +
        this.flora.crownMarks.liveMarksUnion +
        this.flora.understory.liveMarksUnion +
        this.flora.near.marks.liveMarksUnion +
        this.flora.grand.marks.liveMarksUnion,
      behind: this.groundMarks.behind + this.flora.behind,
      /**
       * FORM II · WHAT THE LAST COMMIT ACTUALLY UPLOADED.
       *
       * `MarkCloud.commit` used to re-send every instance of every cloud every tick, which
       * made the world's CPU linear in its CAPACITY and put a ~600,000-mark ceiling on the
       * garden. It now sends the slot ranges that were written. This is the number that says
       * so, and it is read AFTER the frame's commits, so on a tick that rebuilt nothing it is
       * zero — which is most ticks, and is the whole saving.
       *
       * Reported rather than inferred, because "we only upload what changed" is precisely the
       * kind of claim that stays true in a comment long after it has stopped being true in a
       * buffer (LAWS §11).
       */
      /** FORM II · crowns the per-tile mark budget has thinned. See `CROWN_MARKS_PER_TILE`. */
      crownClamped: this.flora.crownClamped,
      /** FORM II CLOSE-OUT · and by HOW MUCH. See `Flora.crownShare`. */
      crownShare: this.flora.crownShare,
      /** THE CANOPY LANE · and how many candidates the budget refused to plant at all. See
       *  `Flora.unaffordable`. */
      unaffordable: this.flora.unaffordable,
      /** FORM II · marks the LANDMARK's recipe asked for and `GRAND_CROWN_MARKS` refused. Its
       *  own counter and not part of the tiles', because the landmark has its own budget and a
       *  single number would say a tile was crowded when the tree that was crowded is the one
       *  there is exactly one of. */
      grandClamped: this.flora.grand.clamped,
      uploadSlots:
        (this.petals?.cloud.uploadedSlots ?? 0) +
        (this.flora.paintedMass?.uploadedSlots ?? 0) +
        (this.flora.grand.paintedMass?.uploadedSlots ?? 0) +
        this.groundMarks.cloud.uploadedSlots +
        this.flora.crownMarks.uploadedSlots +
        this.flora.understory.uploadedSlots +
        this.flora.near.marks.uploadedSlots +
        this.flora.trunks.uploadedSlots +
        this.flora.grand.marks.uploadedSlots +
        this.flora.grand.trunk.uploadedSlots,
    }
  }
}
