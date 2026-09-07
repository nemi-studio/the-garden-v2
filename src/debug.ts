/**
 * `window.__garden` — the debug API, and the harness's ONLY door into the engine.
 *
 * This is the contract the brief asks for: "the harness must never need to reach into
 * internals again." Every determinism control the v1 harness had to invent from outside
 * — freezing time, pumping an exact frame count, finding the camera through a React
 * DevTools hook and mutating a live controls object — is a method here instead.
 *
 * Because it is an ENGINE FEATURE rather than test scaffolding, it is also the thing you
 * use by hand in the console. Nothing below is gated on a build flag.
 */

import { Vector2 } from 'three/webgpu'
import type { Engine } from './engine'
import type { Pose, RigMode } from './view/rig'
import { heightFor } from './world/terrain'
import { densityAt, groveAt } from './world/field'
import { setGrain, type GrainPreset } from './render/grade'
import { T_SETTLE } from './world/config'
import { LOOKDEV, isShippedLook } from './lookdev'
import { PAINT, PAINTING, paintLabel, type Lever, type Stop } from './paint'
import { world, worldFor, fromWorld } from './world/garden'
import { abandonConsidering, beginConsidering, tend as tendState, TEND_SHAPE, tendGlobal } from './world/tend'
import { applyGardenFloor } from './world/floor'
import { FIXTURE_IDS, type Selection } from './world/fixtures'
import { serializeSchema, validateSchema, type Issue } from './world/validation'
import { diffFields } from './world/patch'
import type { GardenSchema } from './world/schema'

const _size = new Vector2()

export interface GardenDebugApi {
  readonly version: string
  /** The one string every seeded value in this world descends from. */
  readonly seed: string
  /** Resolves once the engine exists and the first frame is on screen. */
  readonly ready: Promise<void>

  paused: boolean
  pause(): void
  resume(): void
  /** n fixed-dt (1/60 s) ticks, each rendered. Deterministic by construction. */
  step(n?: number): void

  setPose(pose: Pose): void
  getPose(): Pose & { mode: RigMode }
  /** Inject synthetic movement (see Rig.input). Sums with the keyboard. */
  setInput(input: Partial<{ forward: number; strafe: number; sprint: boolean }>): void
  setMode(mode: RigMode): void

  // ── the long dusk (Phase 2) ──
  /**
   * Pin virtual elapsed time. THE control the harness needs now that the world moves:
   * state is f(t), so setting t IS setting the world. `t = 0` is dusk (entry);
   * `t = T_SETTLE` is the deep-night endpoint.
   */
  setTime(t: number): void
  /** Hand time back to the driver after a `setTime` pin. */
  thawTime(): void
  /** Current virtual elapsed seconds, and the eased drift 0 → 1 derived from it. */
  time(): { t: number; phase: number; settle: number; frozen: boolean }

  /** Grain preset: LIVE (light, default) or STILL (heavier, for capture and print). */
  setGrain(preset: GrainPreset): void

  // ── the schema (Phase 3A) ──
  /**
   * THE DESCRIPTION THIS WORLD WAS GROWN FROM. Read-only, and there is deliberately no
   * `setSchema`: capacities, seeds, the anchor table and the sky endpoints are all read at
   * construction, so a world that could be replaced in flight would be a world with a
   * history (LAWS §2). Change the world by changing the URL — which is a reload, which is
   * a cold boot, which is the thing `verify.mjs` check A already measures.
   */
  schema(): GardenSchema
  /** Every issue the trust boundary raised while parsing this world's description. Empty
   *  for all six fixtures — a fixture that does not validate clean is a bug in the fixture. */
  schemaIssues(): readonly Issue[]
  /** The six canonical schemas, by id. */
  fixtures(): readonly string[]
  /** The resolved numbers the world was actually built from — what `worldFor` returned,
   *  minus the stream closures. This is how a harness checks that a schema field REACHED
   *  something without taking a screenshot. */
  resolved(): Record<string, unknown>

  /** Ground height at (x,z) — the SAME function the camera and the dust use. */
  heightFor(x: number, z: number): number
  /** The region field, 0 (bare) → 1 (meadow). Same function the marks and the ground
   *  tint read, so a probe here is a probe of what you are looking at. */
  densityAt(x: number, z: number): number
  /** Grove weight, 0 (open) → 1 (deep in a grove). */
  groveAt(x: number, z: number): number
  /** The crown you are standing under, if any — the charter's canopy-closure test asked
   *  as a question rather than guessed at with coordinates. */
  canopyOver(x: number, z: number): { x: number; y: number; z: number; r: number } | null
  /** Densest canopy cover within `radius`. Only sees crowns in the LOADED tiles, so pose
   *  the camera near the area first. */
  bestCanopySpot(x: number, z: number, radius: number): { x: number; z: number; cover: number }
  /**
   * EVERY LOADED TREE, as the frame is actually made of it (form lane).
   *
   * The v1 side of this project's form benchmark is measured by walking v1's scene graph, one
   * InstancedMesh per crown. v2's crowns all live in two instanced clouds, so the same walk
   * cannot separate one tree from the next — and reading `config.ts` instead would report what
   * the code INTENDS rather than what it grew, which is the distinction LAWS §7 keeps having to
   * restate. This reads the tree table the near-crown field renders from.
   */
  trees(): ReturnType<Engine['world']['flora']['treeStats']>
  /** Bush and flower-patch centres currently loaded — the form review's derived poses. */
  understory(): ReturnType<Engine['world']['flora']['understorySpots']>
  /**
   * THE LANDMARK, MEASURED — `trees()`'s counterpart for the one tree that is not in the tile
   * field, and the instrument form II's first item is judged by.
   *
   * The same distinction `trees()` exists for: the armature's crown extent, grain and COVER are
   * a CONSEQUENCE of 121 tubes leaning off each other, so reading `config.ts` would report the
   * recipe rather than the tree. Every number here is a bounding box of dabs that were written.
   */
  grand(): Engine['world']['flora']['grand']['stats'] & {
    /** WHERE IT ACTUALLY STANDS. Added for the entry lane, which frames the composition on
     *  this point and cannot ask `config.ts` for it: the x/z are authored but the y is the
     *  terrain's answer, so the landmark's position is only knowable from the world that was
     *  built. `tools/entry.mjs` projects the frame through it. */
    readonly base: Engine['world']['flora']['grand']['base']
  }
  /**
   * THE KEY'S SHADOW, AS THE RENDERER HAS IT — position, target, filter state and the shadow
   * camera's own matrix.
   *
   * Added at form II's close-out for the reason LAWS §7 keeps restating: the shadow pass was
   * producing two different pictures of one pose and every INPUT to it was believed to be a pure
   * function of that pose. Believed, because nothing could read them back. This is what reading
   * them back looks like, and it is ordinary engine API rather than test scaffolding.
   */
  shadow(): {
    pos: [number, number, number]
    target: [number, number, number]
    intensity: number
    radius: number
    bias: number
    normalBias: number
    cameraMatrix: number[]
    cameraWorld: number[]
    lightWorld: number[]
    shadowMatrix: number[]
  }

  /** CPU cost of the last driven frame in ms (tick + render submit), no allocation.
   *  rAF deltas are vsync-bound and so cannot show headroom; this can. */
  cpuMs(): number

  /**
   * FORM II · RE-SEND EVERY MARK, unconditionally, without changing one.
   *
   * The diagnostic that separates the only two hypotheses available when a mark cloud renders
   * the wrong thing: the CPU array is wrong, or the CPU array is right and the GPU's copy is
   * stale. Capture, call this, step once, capture again — if the second frame is correct, the
   * arrays were always correct and an upload was lost.
   *
   * It is engine API rather than a test fixture for LAWS §2's reason: this project has now met
   * a lost upload twice, both times invisible from JavaScript, and both times the thing that
   * would have settled it in one minute was the ability to ask for a re-send.
   */
  reupload(): void

  info(): GardenInfo
  takeWalk(): void
  leaveWalk(): void
  /** A PNG data URL of the exact current frame. Awaits GPU completion first. */
  capture(): Promise<string>

  // ── tending (Phase 4) ──
  /**
   * REVISE THE GARDEN. The world changes around the witness — no rebuild, no cut.
   *
   * This is NOT the `setSchema` Phase 3A refused to write. That one would have REPLACED a
   * world, which is a world with a history; this installs a second one alongside the first
   * and everything downstream is a pure function of `(t, from, to, tStart)` — see
   * `src/world/tend.ts`. The engine is still constructed exactly once.
   *
   * The schema goes through the same boundary a link goes through, so the harness cannot
   * reach past the validator or the floor by using this door.
   */
  tend(schema: unknown): { ok: boolean; changed: readonly string[]; tStart: number }
  /** Where the transition is: its phase, its τ, and the shape it is running. */
  tending(): {
    phase: string
    tau: number
    global: number
    tStart: number
    shape: typeof TEND_SHAPE
    reach: Record<string, boolean>
    behind: number
  }
  /** Say something without an answer yet — the considering state, for capturing the held
   *  breath. `abandon` puts the air back. */
  consider(): void
  abandonConsider(): void
}

export interface GardenInfo {
  walking: boolean
  walkPaused: boolean
  seed: string
  frame: number
  time: number
  paused: boolean
  mode: RigMode
  pose: Pose & { mode: RigMode }
  dpr: number
  size: [number, number]
  /** Virtual elapsed time and the eased drift derived from it. */
  t: number
  phase: number
  frozen: boolean
  /** The look-dev configuration this build is running (LAWS §11). `shipped` is true only
   *  when every override is at its default — which is what makes a harness measurement a
   *  measurement OF THE PRODUCT rather than of whatever flag was left on. */
  look: typeof LOOKDEV & { shipped: boolean }
  /**
   * PAINT PROOFING — which of the five levers this build is running, and at which stop.
   *
   * `label` is the CANONICAL flag string derived from what the engine actually parsed, never
   * from what a tool asked for. `tools/swatch.mjs` asserts that the label it gets back is the
   * label it requested, so a dropped or misspelled `?paint=` fails loudly instead of quietly
   * rendering the shipped look into a cell captioned as a lever. That is LAWS §11's
   * corollary — a knob is not a knob until a tool reads it — met from the reporting end.
   *
   * `{ painting: false, label: '' }` on every build that did not ask for one, which is every
   * gate and every visitor.
   */
  paint: Record<Lever, Stop> & { painting: boolean; label: string }
  /** WHICH GARDEN this is (Phase 3A). `fixture` is the corpus id, `digest` is the
   *  canonical serialisation of the schema — two builds that report the same digest were
   *  grown from the same description. */
  garden: { fixture: string; seed: string; digest: string; from: string; ok: boolean; issues: number }
  poles: Record<string, number>
  stats: ReturnType<Engine['world']['stats']>
}

export const GARDEN_VERSION = 'v2-garden-0.3.0'

export function installDebugApi(engine: Engine, ready: Promise<void>, selection: Selection): GardenDebugApi {
  const api: GardenDebugApi = {
    version: GARDEN_VERSION,
    seed: engine.seed,
    ready,

    get paused() {
      return engine.paused
    },
    set paused(v: boolean) {
      engine.paused = v
    },
    pause() {
      engine.paused = true
    },
    resume() {
      engine.paused = false
    },
    step(n = 1) {
      engine.step(n)
    },

    setPose(pose: Pose) {
      engine.leaveWalk()
      engine.rig.setPose(pose)
      // A pose is a jump, not a movement: re-derive everything camera-relative NOW so a
      // single step() after it renders the settled world rather than the previous one.
      engine.world.resettle(engine.rig.camera)
    },
    getPose() {
      return engine.rig.getPose()
    },
    setMode(mode: RigMode) {
      engine.rig.setMode(mode)
    },
    setInput(input) {
      Object.assign(engine.rig.input, input)
    },

    setTime(t: number) {
      engine.world.timeline.setTime(t)
      // Re-derive everything that reads t, so a step() after this renders the pinned
      // world rather than the previous one.
      engine.world.resettle(engine.rig.camera)
    },
    thawTime() {
      engine.world.timeline.thaw()
    },
    time() {
      return {
        t: engine.world.timeline.t,
        phase: engine.world.timeline.phase,
        settle: T_SETTLE,
        frozen: engine.world.timeline.frozen,
      }
    },

    setGrain,

    schema: () => world().schema,
    schemaIssues: () => selection.issues,
    fixtures: () => FIXTURE_IDS,
    resolved() {
      const w = world()
      return {
        seed: w.seed,
        spawn: w.spawn,
        // Beside `spawn`, because the waking POSE is both of them and a readout that carried
        // only half of it is how two doors were found booting the same garden facing
        // different ways with nothing able to say so (DECISIONS, 2026-08-13).
        facing: w.facing,
        field: w.field,
        species: w.species,
        grand: w.grand,
        palette: w.palette,
        sky: w.sky,
        air: w.air,
        poles: w.poles,
        crossLight: w.crossLight,
      }
    },

    heightFor,
    densityAt,
    groveAt,
    canopyOver: (x, z) => engine.world.flora.canopyOver(x, z),
    bestCanopySpot: (x, z, r) => engine.world.flora.bestCanopySpot(x, z, r),
    trees: () => engine.world.flora.treeStats(),
    understory: () => engine.world.flora.understorySpots(),
    grand: () => ({ ...engine.world.flora.grand.stats, base: engine.world.flora.grand.base }),
    shadow() {
      const k = engine.world.lights.key
      // READ AS LEFT BY THE LAST RENDER. An earlier version of this getter called
      // `updateMatrices` first, which recomputes the very thing it was built to inspect — the
      // instrument overwriting its own evidence, and it reported "identical" for two frames
      // that were not (LAWS §7).
      return {
        pos: [k.position.x, k.position.y, k.position.z],
        target: [k.target.position.x, k.target.position.y, k.target.position.z],
        intensity: k.shadow.intensity,
        radius: k.shadow.radius,
        bias: k.shadow.bias,
        normalBias: k.shadow.normalBias,
        cameraMatrix: k.shadow.camera.projectionMatrix.elements.slice(),
        cameraWorld: k.shadow.camera.matrixWorld.elements.slice(),
        lightWorld: k.matrixWorld.elements.slice(),
        shadowMatrix: k.shadow.matrix.elements.slice(),
      }
    },

    cpuMs() {
      return engine.lastFrameMs
    },

    reupload() {
      engine.world.reupload()
    },

    takeWalk: () => engine.takeWalk(),
    leaveWalk: () => engine.leaveWalk(),
    info(): GardenInfo {
      const size = engine.renderer.getDrawingBufferSize(_size)
      return {
        walking: engine.walk !== null,
        walkPaused: engine.walk?.heldAt !== undefined,
        seed: engine.seed,
        frame: engine.clock.frame,
        time: engine.clock.time,
        paused: engine.paused,
        mode: engine.rig.mode,
        pose: engine.rig.getPose(),
        dpr: engine.renderer.getPixelRatio(),
        size: [size.width, size.height],
        t: engine.world.timeline.t,
        phase: engine.world.timeline.phase,
        frozen: engine.world.timeline.frozen,
        look: { ...LOOKDEV, shipped: isShippedLook() },
        paint: {
          ramp: PAINT.ramp.stop,
          pigment: PAINT.pigment.stop,
          edges: PAINT.edges.stop,
          stroke: PAINT.stroke.stop,
          air: PAINT.air.stop,
          bark: PAINT.bark.stop,
          painting: PAINTING,
          label: paintLabel(),
        },
        garden: {
          fixture: selection.fixture,
          seed: world().seed,
          digest: serializeSchema(world().schema),
          /** PHASE 4 · the garden being tended FROM. Equal to `digest` unless a transition
           *  is running, which is how a harness tells "settled" from "mid-answer". */
          from: serializeSchema(fromWorld().schema),
          ok: selection.ok,
          issues: selection.issues.length,
        },
        poles: engine.world.poles.distances(),
        stats: engine.world.stats(),
      }
    },

    tend(schema: unknown) {
      const v = validateSchema(schema, world().schema)
      const floored = applyGardenFloor(v.schema)
      const before = world().schema
      engine.world.tendTo(worldFor(floored.schema, world().seed, { spawn: world().spawn, facing: world().facing }), engine.rig.camera)
      return {
        ok: v.ok,
        changed: diffFields(before, floored.schema),
        tStart: tendState().tStart,
      }
    },
    tending() {
      const s = tendState()
      return {
        phase: s.phase,
        tau: engine.world.timeline.t - s.tStart,
        global: tendGlobal(),
        tStart: s.tStart,
        shape: TEND_SHAPE,
        reach: { ...s.reach },
        behind: engine.world.groundMarks.behind + engine.world.flora.behind,
      }
    },
    consider() {
      beginConsidering(engine.world.timeline.t)
      engine.world.resettle(engine.rig.camera)
    },
    abandonConsider() {
      abandonConsidering(engine.world.timeline.t)
      engine.world.resettle(engine.rig.camera)
    },

    async capture(): Promise<string> {
      await engine.settle()
      return engine.canvas.toDataURL('image/png')
    },
  }

  // The engine itself, for ad-hoc console work and for harness debugging. Not part of
  // the stable surface above — anything the harness needs REGULARLY gets a method.
  ;(api as unknown as { __engine: Engine }).__engine = engine
  ;(window as unknown as { __garden: GardenDebugApi }).__garden = api
  return api
}
