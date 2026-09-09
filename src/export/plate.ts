/**
 * PLATE — a plotter line-study of the garden's real geometry.
 *
 * The one export that is not a photograph of the frame. It is a DRAWING, made from the
 * numbers the frame is made of (`harvest.ts`), on a sheet, in one pen. Vector out, because a
 * plotter study rasterised is a picture of a plotter study.
 *
 * ── ORTHOGRAPHIC, ALWAYS ─────────────────────────────────────────────────────
 * The witness's camera is a perspective camera and this is not it. A measured drawing has no
 * vanishing point: two trees of the same height are the same height on the sheet wherever
 * they stand, which is the whole reason to draw a garden rather than photograph it. The view
 * choices are therefore ELEVATIONS — a bearing and an angle above the ground — and the
 * bearing is taken from where the witness is standing, so the plate is drawn from where you
 * were looking even though it is not what you saw.
 *
 * ── OCCLUSION IS PAINTER'S ORDER AND A PAPER FILL ────────────────────────────
 * Sorted far-to-near, each mass filled with the paper colour before it is stroked. A nearer
 * lobe therefore erases the lines behind it, which is exactly what a pen does when it draws
 * the near tree after the far one and the paper is opaque. No hidden-line solver, no depth
 * buffer, and the artefact it can produce — a mass that should have been transparent — is
 * the artefact a real plotted study has.
 *
 * `construction` deliberately does NOT fill: that mode is the drawing with its working
 * shown, and a construction line you cannot see through is not one.
 */

import type { Engine } from '../engine'
import { heightFor } from '../world/terrain'
import { harvest, limbAt, limbRadiusAt, type Ball, type Dab, type Harvest, type Tube } from './harvest.ts'
import { stockFor, stockMetadata } from './stocks.ts'
import { colophonOf, filenameFor, readyForPrint, titleOf, type Provenance } from './sheet.ts'
import { stampFor, stampSvg } from './stamp.ts'
import { toSvg, type Print } from './print.ts'
import type { PlateOptions, Subject, View } from './options.ts'

/** The picture's width on the sheet, in user units. The sheet scales; the ratio does not. */
const PLATE_WIDTH = 2000

/** How much of the sheet a drawing may fill before it starts touching the edges. */
const INSET = 0.94

/** The pen. Stroke widths as a fraction of the picture's width, so one pen at any size. */
const PEN = {
  mass: 0.0013,
  limb: 0.0016,
  fine: 0.0008,
  construction: 0.0007,
} as const

/** How far apart the hatch runs, and the most a single mass may carry. */
const HATCH = { step: 0.011, max: 26, angle: Math.PI * 0.28 } as const

/**
 * THE RINGS that show a bole's bend — v1's segmented trunk, which is what makes a bent bole
 * read as a solid turning in space rather than as an outline that happens to curve.
 *
 * `pitch` is a fraction of the picture's width, so a bole carries the same ring density on any
 * sheet. But it is a FLOOR rather than the spacing: the real spacing is the wider of it and
 * `perWidth` × the limb's own thickness, because a ring pitch fixed in sheet units puts the
 * same close bands on a two-metre bole and a twig, and the twig comes out looking like a
 * caterpillar. A woodcut rings a thing about once per diameter; that is what `perWidth` is.
 *
 * `bulge` is the arc's depth as a fraction of the limb's half-width. It was 0.55 in the first
 * pass and that was too deep — deep scoops read as SCALES. A ring on a cylinder seen from the
 * side is shallow, and shallow is what says "this is a section, not a decoration".
 */
const RING = { pitch: 0.014, perWidth: 1.2, bulge: 0.26, max: 40 } as const
const RING_MAX = RING.max
const RING_BULGE = RING.bulge

/** How far each subject reaches, in world units. A bloom is a thing you crouch over and a
 *  whole garden is everything the tile field is holding; the four numbers are the whole
 *  difference between the four plates. */
const FRAME: Readonly<Record<Subject, { radius: number }>> = {
  grand: { radius: 26 },
  grove: { radius: 26 },
  bloom: { radius: 4 },
  whole: { radius: 62 },
}

/**
 * Element ceilings.
 *
 * ── THE DAB CEILING IS THE WHOLE ARGUMENT ABOUT WHAT A PLATE IS ──────────────
 *
 * A crown in this world is 48,000 marks. Drawing it dab for dab is the etching; drawing its
 * seven lobe outlines is the diagram, and the diagram is what the first plate shipped. So the
 * ceiling has to be high enough that a crown reads as a stipple rather than as a shape.
 *
 * ── THE FULL CROWN FITS, SO THE FULL CROWN IS DRAWN ─────────────────────────
 * Measured on the landmark, 3/4, outline — every dab against the same sheet at four ceilings:
 *
 *     ceiling   grain   elements   SVG
 *     60,000    1        46,893    4.75 MB   ← every mark the crown has
 *     30,000    2        24,002    2.53 MB
 *     18,000    3        16,371    1.79 MB
 *      9,000    6         8,743    1.04 MB
 *
 * Against the yardstick this project already has: the FIELD print's `fine` is 261,435 objects
 * and 11.10 MB, which `DECISIONS` calls past where Illustrator stays comfortable; its `medium`
 * is 116,290 and 4.94 MB and is the one that document tells you to reach for. A full-grain
 * plate is 46,893 objects — **less than half of medium, and a fifth of its object count.** It
 * opens and it edits. There is no case for subsampling a single tree.
 *
 * So the ceiling is the crown's own size and the landmark is drawn mark for mark.
 *
 * ── AND WHEN IT DOES ENGAGE, IT IS A GRAIN AND NOT A TRUNCATION ─────────────
 * It still engages: `grove` reaches past one tree and can carry several crowns plus the
 * understory. `within(…, 'even')` keeps every nth mark across the WHOLE set, so what comes out
 * is the same picture at a coarser grain rather than its near half — which is what a
 * draughtsman does when a mass is too dense to draw mark for mark. The stride is REPORTED, in
 * the sheet's `<desc>` and in the returned print, because a drawing that quietly left two
 * thirds of a tree out is a drawing lying about what it measured.
 */
const BUDGET = { balls: 900, tubes: 1600, dabs: 48000 } as const

/* ══ PROJECTION ══════════════════════════════════════════════════════════════ */

interface Camera {
  /** Screen right and screen up, as world vectors. `right` is always horizontal. */
  readonly rx: number
  readonly rz: number
  readonly ux: number
  readonly uy: number
  readonly uz: number
  /** Toward the eye. Depth is measured along it. */
  readonly dx: number
  readonly dy: number
  readonly dz: number
  /** `up.y`, kept because it is the only term a lobe's vertical semi-axis needs. */
  readonly tilt: number
}

function cameraFor(view: View, bearing: number): Camera {
  if (view === 'plan') {
    // Straight down, north up. `right` is +x and screen up is −z, so the plate reads like a
    // map of the ground you were standing on.
    return { rx: 1, rz: 0, ux: 0, uy: 0, uz: -1, dx: 0, dy: 1, dz: 0, tilt: 0 }
  }
  const elevation = view === 'front' ? 0.1 : 0.38 // radians: a shallow elevation, and a 22°
  const azimuth = view === 'front' ? bearing : bearing + 0.56 // 3/4 swings 32° off the walk
  const ce = Math.cos(elevation)
  const dx = Math.sin(azimuth) * ce
  const dy = Math.sin(elevation)
  const dz = Math.cos(azimuth) * ce
  // right = normalise(worldUp × dir); with worldUp = +y this is horizontal by construction.
  const rx = dz
  const rz = -dx
  const rl = Math.hypot(rx, rz) || 1
  const nrx = rx / rl
  const nrz = rz / rl
  // up = dir × right
  const ux = dy * nrz - dz * 0
  const uy = dz * nrx - dx * nrz
  const uz = dx * 0 - dy * nrx
  return { rx: nrx, rz: nrz, ux, uy, uz, dx, dy, dz, tilt: uy }
}

interface Focus {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly radius: number
}

const projX = (c: Camera, f: Focus, x: number, _y: number, z: number): number =>
  (x - f.x) * c.rx + (z - f.z) * c.rz

const projY = (c: Camera, f: Focus, x: number, y: number, z: number): number =>
  -((x - f.x) * c.ux + (y - f.y) * c.uy + (z - f.z) * c.uz)

const depth = (c: Camera, f: Focus, x: number, y: number, z: number): number =>
  (x - f.x) * c.dx + (y - f.y) * c.dy + (z - f.z) * c.dz

/* ══ WHAT IS BEING DRAWN ═════════════════════════════════════════════════════ */

const flat = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz)

/**
 * Where each subject is, decided from the world rather than from a coordinate.
 *
 * The same rule the shot list has had since Phase 2 (LAWS §7): a plate framed on a typed
 * coordinate stops framing its subject the moment the seed changes. So the grove is found by
 * looking for the most crown mass near the witness, and the bloom by looking for the nearest
 * flower patch — both of which are questions this world already answers.
 */
function focusFor(subject: Subject, h: Harvest, engine: Engine): Focus {
  const pose = engine.rig.getPose()
  const [ex, , ez] = pose.position
  const { radius } = FRAME[subject]

  if (subject === 'grand') {
    const base = engine.world.flora.grand.base
    // A world with no landmark has a base at the origin and no lobes. Then there is nothing
    // to frame and the plate falls back to the grove, which is the honest answer to "draw the
    // grand tree" in a garden that has none.
    if (engine.world.flora.grand.lobes.length > 0) {
      return { x: base.x, y: base.y + base.height * 0.45, z: base.z, radius }
    }
    return focusFor('grove', h, engine)
  }

  if (subject === 'bloom') {
    let best: { x: number; z: number; r: number } | null = null
    let bestD = Infinity
    for (const p of h.patches) {
      if (p.kind !== 'flowers') continue
      const d = flat(p.x, p.z, ex, ez)
      if (d < bestD) {
        bestD = d
        best = p
      }
    }
    if (best) {
      const y = heightFor(best.x, best.z)
      // Tight to the patch. The first version reached nearly twice its radius and produced a
      // sheet that was four flower stems and a great deal of paper — a bloom is a thing you
      // crouch over, and the framing has to be the crouch.
      return { x: best.x, y: y + best.r * 0.35, z: best.z, radius: Math.max(1.4, best.r * 1.15) }
    }
    return { x: ex, y: heightFor(ex, ez) + 1, z: ez, radius }
  }

  if (subject === 'grove') {
    // The densest crown mass within reach, weighted toward the witness — a grove is a thing
    // you are standing near, not the largest cluster in the tile field.
    let best = { x: ex, z: ez, score: -1 }
    for (const b of h.balls) {
      const away = flat(b.x, b.z, ex, ez)
      if (away > radius * 2) continue
      let mass = 0
      for (const o of h.balls) {
        if (flat(o.x, o.z, b.x, b.z) < radius * 0.6) mass += o.r * o.r
      }
      const score = mass / (1 + away * 0.08)
      if (score > best.score) best = { x: b.x, z: b.z, score }
    }
    const y = heightFor(best.x, best.z)
    return { x: best.x, y: y + 5, z: best.z, radius }
  }

  return { x: ex, y: heightFor(ex, ez) + 8, z: ez, radius }
}

/**
 * Everything inside the focus, cut to budget, ordered far-first for the painter.
 *
 * HOW the budget is spent is the whole of the difference between the two modes, and getting
 * it wrong is visible on the sheet:
 *
 *   `nearest` — drop the far ones. Right for MASSES: a crown thirty metres behind the
 *               subject can leave without anyone noticing it has.
 *   `even`    — keep every nth, across the whole set. Right for a STIPPLE: dropping the far
 *               tufts of a crown does not thin the crown, it shaves the back off it, and the
 *               landmark came out with foliage on the near twigs and bare wood behind them.
 *               An even sample thins the whole crown, which is what a draughtsman does when
 *               a mass is too dense to draw dab for dab.
 */
function within<T>(
  items: readonly T[],
  focus: Focus,
  at: (t: T) => readonly [number, number, number],
  cam: Camera,
  budget: number,
  mode: 'nearest' | 'even' = 'nearest',
): T[] {
  const kept: { item: T; d: number }[] = []
  for (const item of items) {
    const [x, y, z] = at(item)
    if (flat(x, z, focus.x, focus.z) > focus.radius * 1.25) continue
    kept.push({ item, d: depth(cam, focus, x, y, z) })
  }
  let cut = kept
  if (kept.length > budget) {
    if (mode === 'even') {
      const stride = Math.ceil(kept.length / budget)
      cut = kept.filter((_, i) => i % stride === 0)
    } else {
      cut = [...kept].sort((a, b) => b.d - a.d).slice(0, budget)
    }
  }
  // Far-first, so the pen draws the back of the picture before the front of it.
  return cut.sort((a, b) => a.d - b.d).map((k) => k.item)
}

/* ══ THE SHEET ═══════════════════════════════════════════════════════════════ */

const n = (v: number): string => (Math.abs(v) < 0.005 ? '0' : v.toFixed(2))

/** XML text, safe to put between tags. */
const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

interface Pen {
  readonly out: string[]
  readonly paper: string
  readonly ink: string
  readonly unit: number
}

function ellipse(pen: Pen, cx: number, cy: number, rx: number, ry: number, filled: boolean): void {
  pen.out.push(
    `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}"` +
      ` fill="${filled ? pen.paper : 'none'}" stroke="${pen.ink}"` +
      ` stroke-width="${n(pen.unit * PEN.mass)}"/>`,
  )
}

// `line()` lived here and drew exactly one thing: the lobe crosshairs. It went with them.

/**
 * Hatch a mass, in the mass's OWN frame.
 *
 * The runs are laid out inside the unit circle the ellipse is an affine image of, then mapped
 * back — so they follow the lobe's squash instead of cutting across it. Hatching that ignores
 * the form is hatching that makes every crown look flat, which is the one thing a line study
 * of a round object must not do.
 */
function hatch(pen: Pen, cx: number, cy: number, rx: number, ry: number): void {
  const step = (pen.unit * HATCH.step) / Math.max(rx, ry, 1e-3)
  if (!Number.isFinite(step) || step <= 0) return
  const runs = Math.min(HATCH.max, Math.floor(2 / step))
  if (runs < 2) return
  const nx = Math.cos(HATCH.angle)
  const ny = Math.sin(HATCH.angle)
  const tx = -ny
  const ty = nx
  const width = pen.unit * PEN.fine
  const spacing = 2 / (runs + 1)
  for (let i = 1; i <= runs; i++) {
    const d = -1 + i * spacing
    const half = Math.sqrt(Math.max(0, 1 - d * d))
    if (half < 1e-3) continue
    const p0x = d * nx - half * tx
    const p0y = d * ny - half * ty
    const p1x = d * nx + half * tx
    const p1y = d * ny + half * ty
    pen.out.push(
      `<line x1="${n(cx + p0x * rx)}" y1="${n(cy + p0y * ry)}"` +
        ` x2="${n(cx + p1x * rx)}" y2="${n(cy + p1y * ry)}"` +
        ` stroke="${pen.ink}" stroke-width="${n(width)}"/>`,
    )
  }
}

/**
 * CROSS-HATCH A LIMB — runs across its axis, inside its own silhouette.
 *
 * `hatched` has to mean something on every plate, and on the landmark it did not: that
 * subject's masses are TUFTS, a couple of user units across, and a mass narrower than the
 * hatch spacing carries no runs at all. The grand plate came out byte-comparable to the
 * outline one, which is a mode that silently does nothing.
 *
 * Hatched bark is the answer, and it is the right answer rather than a patch: a botanical
 * line study shades the limbs and stipples the foliage, which is exactly the division this
 * world already has. So every plate in this mode now has hatching in it, and on the grove it
 * has hatching in two registers — across the crowns and across the boles.
 */
function hatchLimb(
  pen: Pen,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r0: number,
  r1: number,
): void {
  const dx = bx - ax
  const dy = by - ay
  const len = Math.hypot(dx, dy)
  const step = pen.unit * HATCH.step
  if (len < step || Math.max(r0, r1) < step * 0.5) return
  const runs = Math.min(HATCH.max * 2, Math.floor(len / step))
  if (runs < 1) return
  const px = -dy / len
  const py = dx / len
  const width = pen.unit * PEN.fine
  for (let i = 1; i <= runs; i++) {
    const f = i / (runs + 1)
    const cx = ax + dx * f
    const cy = ay + dy * f
    // The radius at this station, so the run stops at the taper rather than at the widest
    // point — a hatch that overshoots the silhouette reads as a hairy limb.
    const r = (r0 + (r1 - r0) * f) * 0.92
    pen.out.push(
      `<line x1="${n(cx - px * r)}" y1="${n(cy - py * r)}" x2="${n(cx + px * r)}" y2="${n(cy + py * r)}"` +
        ` stroke="${pen.ink}" stroke-width="${n(width)}"/>`,
    )
  }
}

/* ══ THE SWEPT ARMATURE ══════════════════════════════════════════════════════ */

/**
 * ── WHY THIS SECTION EXISTS ──────────────────────────────────────────────────
 *
 * The first plate drew every limb as the straight line between its two ends, and the review
 * that found it is the right one: *v1 draws the tree, v2 draws a diagram.* The cause was one
 * level down in `harvest.ts` — the bow lives in a vertex attribute and the instance matrix
 * describes the chord — but the consequence was here, and so is the fix.
 *
 * **A limb is a curve and it is drawn as a curve.** No straight-line proxy, no two-segment
 * hinge, no "close enough at this size". The centreline is sampled off the same expression the
 * GPU bends the geometry with, and the result is fitted to cubics so what lands in Illustrator
 * is a smooth editable path rather than a polyline pretending to be one.
 */

/** How many stations a limb's curve is sampled at before it is fitted. Nine is comfortably
 *  past the point where the fitted cubic stops moving — the bow is one low-frequency hump
 *  plus a half-amplitude second octave, not an arbitrary spline. */
const STATIONS = 9

/** A sampled station: where the centreline is on the sheet, and how wide the limb is there. */
interface Station {
  readonly x: number
  readonly y: number
  readonly w: number
}

/**
 * A limb's real centreline, projected — the ONE place the plate learns what shape a branch is.
 *
 * The half-width is taken unforeshortened, as the straight version took it: a limb
 * foreshortened enough for the difference to show is a limb pointing at the eye, which is a
 * dot either way.
 */
function sweep(
  t: Tube,
  cam: Camera,
  focus: Focus,
  toX: (v: number) => number,
  toY: (v: number) => number,
  fit: number,
): Station[] {
  const out: Station[] = []
  for (let i = 0; i < STATIONS; i++) {
    const f = i / (STATIONS - 1)
    const [x, y, z] = limbAt(t, f)
    out.push({
      x: toX(projX(cam, focus, x, y, z)),
      y: toY(projY(cam, focus, x, y, z)),
      w: limbRadiusAt(t, f) * fit,
    })
  }
  return out
}

/** The unit screen-space normal at station `i`, from its neighbours' chord. */
function normalAt(p: readonly Station[], i: number): [number, number] {
  const a = p[Math.max(0, i - 1)]
  const b = p[Math.min(p.length - 1, i + 1)]
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  if (len < 1e-6) return [0, 0]
  return [-dy / len, dx / len]
}

/**
 * A smooth cubic through a run of points — Catmull-Rom converted to Bézier.
 *
 * Chosen over `Q` or a raw polyline because of what happens to the file AFTER it is written:
 * a plate is opened and edited, and a curve made of forty `L` commands is forty handles on
 * something that should have four. The conversion is the standard one (tangents at a sixth of
 * the neighbours' span) with the ends duplicated, so the path passes through every station.
 */
function through(pts: ReadonlyArray<readonly [number, number]>, moveTo = true): string {
  if (pts.length < 2) return ''
  let d = moveTo ? `M ${n(pts[0][0])} ${n(pts[0][1])}` : `L ${n(pts[0][0])} ${n(pts[0][1])}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C ${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(p2[0])} ${n(p2[1])}`
  }
  return d
}

/**
 * A bowed, tapered limb as its own silhouette — ONE closed path, two swept edges, two curved
 * ends.
 *
 * Up one edge and back down the other, so the limb is a single element a pen draws without
 * lifting and an editor selects in one click.
 *
 * ── THE ENDS ARE ARCS, AND THE FIRST VERSION'S STRAIGHT ONES WERE THE TELL ───
 * A limb's base is not an end. It is where the wood leaves its parent, and closing it with a
 * straight line draws a BAR ACROSS THE PARENT — which is what the first pass put at every
 * fork: a branch that reads as a tube stuck onto a trunk rather than as a limb grown out of
 * one. At the scale a bole is drawn it was the loudest thing on the sheet.
 *
 * So both ends close with the SAME shallow arc the rings are drawn with, bulging away along
 * the limb's own axis. A cylinder cut across is an ellipse and the visible half of it is that
 * arc; at a fork it reads as the ring at the joint, which is exactly what a woodcut shows
 * there. Same curvature as `limbRings` on purpose — an end cap that curved differently from
 * the rings beside it would read as a different object.
 */
function limbPath(pen: Pen, p: readonly Station[], filled: boolean): void {
  if (p.length < 2) return
  const near: Array<readonly [number, number]> = []
  const far: Array<readonly [number, number]> = []
  for (let i = 0; i < p.length; i++) {
    const [nx, ny] = normalAt(p, i)
    near.push([p[i].x + nx * p[i].w, p[i].y + ny * p[i].w])
    far.push([p[i].x - nx * p[i].w, p[i].y - ny * p[i].w])
  }
  far.reverse()

  /** The control point for an end cap: pushed along the axis, away from the limb's body. */
  const cap = (sign: number): string => {
    const j = sign > 0 ? p.length - 1 : 0
    const k = sign > 0 ? p.length - 2 : 1
    const dx = p[j].x - p[k].x
    const dy = p[j].y - p[k].y
    const len = Math.hypot(dx, dy) || 1
    const b = p[j].w * RING.bulge * 2
    return `${n(p[j].x + (dx / len) * b)} ${n(p[j].y + (dy / len) * b)}`
  }

  const farTail = through(far, false)
  const edges =
    `${through(near)}` +
    ` Q ${cap(1)} ${n(far[0][0])} ${n(far[0][1])}` +
    ` ${farTail.slice(farTail.indexOf(' C') + 1)}`

  const width = n(pen.unit * PEN.limb)
  if (filled) {
    // ── THE OCCLUDER, and it carries no ink ──
    //
    // Closed back over the base so it is a region the paper fill can occupy, because
    // painter's order is how this drawing hides what is behind it. Stroked with nothing.
    pen.out.push(`<path d="${edges} Z" fill="${pen.paper}" stroke="none"/>`)
  }
  /**
   * ── THE STROKE, AND ITS BASE IS LEFT OPEN ────────────────────────────────
   *
   * A limb's base is NOT an end. It is where the wood leaves its parent, and a line drawn
   * across it is a bar laid over the trunk — which is exactly what the first two passes put
   * at every fork: a branch that reads as a tube stuck on rather than a limb grown out. At
   * bole scale it was the loudest thing on the sheet.
   *
   * So the pen runs up one edge, round the tip, and back down the other — and stops. The two
   * edges simply arrive at the parent and end there, which is how a woodcut draws a fork and
   * what makes the wood continuous across it.
   *
   * TWO ELEMENTS PER LIMB rather than one, and it is the right two: a region and a stroke are
   * different jobs, a plotter would run them with different pens, and an editor selecting
   * "the branch outline" gets the outline rather than a filled blob. 121 limbs is 242 paths
   * against fifteen thousand dots — the count is not where a plate's weight is.
   */
  pen.out.push(
    `<path d="${edges}" fill="none" stroke="${pen.ink}"` +
      ` stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`,
  )
}

/**
 * THE RINGS — v1's ringed segments, which are what let a bole read as bent rather than as a
 * tapering outline that happens to be curved.
 *
 * A ring on a cylinder seen from the side is an ellipse, and the part of it a pen draws is the
 * near half: one shallow arc across the limb, bulging toward the viewer. Drawn as a quadratic
 * with the control point pushed along the local TANGENT, so the bulge follows the limb's
 * direction and every ring on a bending bole leans with it — which is the whole reason the
 * rings say anything a silhouette does not.
 *
 * Spacing is by ARC LENGTH rather than by station, so a long bole gets many and a short twig
 * gets none, and a limb keeps the same ring pitch however it is foreshortened.
 */
function limbRings(pen: Pen, p: readonly Station[], floorPitch: number): void {
  if (p.length < 2 || floorPitch <= 0) return
  // Cumulative screen arc length, so rings land at an even pitch along the drawn curve.
  const at: number[] = [0]
  for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y))
  const total = at[at.length - 1]
  // ONCE PER DIAMETER, or the sheet's own pitch, whichever is coarser — see `RING`.
  const mean = p.reduce((s, q) => s + q.w, 0) / p.length
  const pitch = Math.max(floorPitch, mean * 2 * RING.perWidth)
  if (total < pitch * 1.5) return
  const width = pen.unit * PEN.fine
  const rings = Math.min(RING_MAX, Math.floor(total / pitch))
  for (let k = 1; k <= rings; k++) {
    const want = (total * k) / (rings + 1)
    let i = 1
    while (i < at.length - 1 && at[i] < want) i++
    const span = at[i] - at[i - 1] || 1
    const f = (want - at[i - 1]) / span
    const cx = p[i - 1].x + (p[i].x - p[i - 1].x) * f
    const cy = p[i - 1].y + (p[i].y - p[i - 1].y) * f
    const w = p[i - 1].w + (p[i].w - p[i - 1].w) * f
    if (w < width * 1.5) continue
    const tx = (p[i].x - p[i - 1].x) / span
    const ty = (p[i].y - p[i - 1].y) / span
    const nx = -ty
    const ny = tx
    // Across the limb, bulging BACK along the axis by a fraction of the width — the near half
    // of the ring, which is the half that is not hidden by the bole itself.
    const bulge = w * RING_BULGE
    pen.out.push(
      `<path d="M ${n(cx - nx * w)} ${n(cy - ny * w)}` +
        ` Q ${n(cx - tx * bulge * 2)} ${n(cy - ty * bulge * 2)}` +
        ` ${n(cx + nx * w)} ${n(cy + ny * w)}"` +
        ` fill="none" stroke="${pen.ink}" stroke-width="${n(width)}"/>`,
    )
  }
}

/* ══ THE PLATE ═══════════════════════════════════════════════════════════════ */

export async function plate(
  engine: Engine,
  provenance: Provenance,
  options: PlateOptions,
): Promise<Print> {
  // The sheet's layout is measured against the real faces (`sheet.ts`), and a measurement
  // taken before they load lays out a title that then does not fit.
  await readyForPrint()
  const h = harvest(engine)
  const subject = options.subject === 'grand' && h.grandTubes.length === 0 ? 'grove' : options.subject
  const focus = focusFor(subject, h, engine)

  const pose = engine.rig.getPose()
  const bearing = Math.atan2(pose.position[0] - focus.x, pose.position[2] - focus.z)
  const cam = cameraFor(options.view, bearing)

  // ── what is in the picture, and at what grain ──
  //
  // The level of detail follows the framing, which is what a draughtsman does. Up close the
  // subject is drawn from the marks that make it; at garden scale it is drawn from its
  // masses, because forty thousand tufts at that size is a grey rectangle.
  //
  //   grand  — the ARMATURE and the tufts it carries. The nine query lobes are refused
  //            here on purpose: see `Harvest.grandLobes`.
  //   bloom  — the understory marks in one flower patch, and nothing else.
  //   grove
  //   whole  — every crown as a mass, the landmark's included.
  //
  // ── A CROWN IS DRAWN AS ITS MARKS WHEREVER ITS MARKS CAN BE SEEN ───────────
  //
  // Which is every framing but `whole`. The lobe envelope is a SCAFFOLD — the ellipsoid the
  // dabs were placed inside — and an outline of it is a drawing of the intention rather than
  // of the tree (LAWS §7, and the review that opened this lane in three words: *diagram, not
  // etching*). At sixty metres the masses come back, because thirty-four thousand marks a tile
  // is a grey rectangle and a draughtsman drawing a distant wood draws its shape.
  const wantsMasses = subject === 'whole'
  const massSource: readonly Ball[] = [...h.balls, ...h.grandLobes]
  const dabSource: readonly Dab[] =
    subject === 'bloom'
      ? h.dabs
      : subject === 'grand'
        ? h.grandDabs
        : subject === 'grove'
          // A grove includes the landmark's branches, so it must carry their foliage too.
          ? [...h.crownDabs, ...h.grandDabs, ...h.dabs]
          : []

  const balls = wantsMasses
    ? within<Ball>(massSource, focus, (b) => [b.x, b.y, b.z], cam, BUDGET.balls)
    : []
  // The armature is drawn at every framing except the bloom study, which is a crouch over the
  // ground and contains no wood.
  const tubes =
    subject === 'bloom'
      ? []
      : within<Tube>(subject === 'grand' ? h.grandTubes : h.tubes, focus, (t) => [(t.ax + t.bx) / 2, (t.ay + t.by) / 2, (t.az + t.bz) / 2], cam, BUDGET.tubes)
  const inFocus = dabSource.filter(
    (d) => flat(d.x, d.z, focus.x, focus.z) <= focus.radius * 1.25,
  ).length
  const dabs = within<Dab>(dabSource, focus, (d) => [d.x, d.y, d.z], cam, BUDGET.dabs, 'even')
  /** 1 means every mark was drawn. Higher is the grain, and it is stated rather than hidden. */
  const grain = dabs.length > 0 ? Math.max(1, Math.round(inFocus / dabs.length)) : 1

  // ── how big it is, in world units, before it is fitted ──
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  const see = (x: number, y: number, z: number, pad: number): void => {
    const sx = projX(cam, focus, x, y, z)
    const sy = projY(cam, focus, x, y, z)
    if (sx - pad < minX) minX = sx - pad
    if (sx + pad > maxX) maxX = sx + pad
    if (sy - pad < minY) minY = sy - pad
    if (sy + pad > maxY) maxY = sy + pad
  }
  for (const b of balls) see(b.x, b.y, b.z, Math.max(b.r, b.h))
  // ALONG THE CURVE, not across the chord. A bowed limb reaches furthest at its belly, which
  // is the one point neither endpoint knows about — sizing the sheet to the ends alone crops
  // the drawing exactly where the bow is most visible.
  for (const t of tubes) {
    for (let i = 0; i < STATIONS; i++) {
      const f = i / (STATIONS - 1)
      const [x, y, z] = limbAt(t, f)
      see(x, y, z, limbRadiusAt(t, f))
    }
  }
  for (const d of dabs) see(d.x, d.y, d.z, Math.max(d.r, d.h))
  // A bloom study is framed on the PATCH, not on the handful of stems standing in it. The
  // patch is metres across and its blooms are scattered; sizing the sheet to the stems alone
  // put the patch's own ring off the edge of the paper it was drawn on.
  if (options.subject === 'bloom') see(focus.x, focus.y, focus.z, focus.radius)
  if (!Number.isFinite(minX)) {
    // Nothing survived the focus. Frame the focus itself so the sheet is a sheet rather than
    // a division by zero.
    minX = -focus.radius
    maxX = focus.radius
    minY = -focus.radius * 0.6
    maxY = focus.radius * 0.6
  }

  const spanX = Math.max(maxX - minX, 1e-3)
  const spanY = Math.max(maxY - minY, 1e-3)
  // The sheet's own proportion is bounded: a whole-garden plan is very wide and a single
  // landmark is very tall, and neither should produce a sheet that will not print.
  const ratio = Math.min(1.35, Math.max(0.5, spanY / spanX))
  const imageW = PLATE_WIDTH
  const imageH = Math.round(PLATE_WIDTH * ratio)

  const fit = Math.min((imageW * INSET) / spanX, (imageH * INSET) / spanY)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const toX = (v: number): number => imageW / 2 + (v - cx) * fit
  const toY = (v: number): number => imageH / 2 + (v - cy) * fit

  // ── the drawing ──
  //
  // ONE depth-sorted pass over limbs and masses together. Drawing all the limbs and then all
  // the crowns would be two correctly-ordered drawings laid on top of each other, and the
  // near trunk would be erased by the paper fill of a crown thirty metres behind it.
  const filled = options.contour !== 'construction'
  const stock = stockFor(options.stock)
  const pen: Pen = { out: [], paper: stock.paper, ink: stock.ink, unit: imageW }
  const vertical = (r: number, hh: number): number =>
    Math.sqrt(r * r * (1 - cam.tilt * cam.tilt) + hh * hh * cam.tilt * cam.tilt) * fit

  if (options.view !== 'plan') groundLine(pen, cam, focus, minX, maxX, toX, toY, imageH)

  const strokes: { d: number; draw: () => void }[] = []

  for (const t of tubes) {
    strokes.push({
      d: depth(cam, focus, (t.ax + t.bx) / 2, (t.ay + t.by) / 2, (t.az + t.bz) / 2),
      draw: () => {
        const p = sweep(t, cam, focus, toX, toY, fit)
        limbPath(pen, p, filled)
        // THE RINGS ARE NOT A CONTOUR MODE. v1 shows them on every plate, and they are what
        // makes a bole read as bent — an outline that curves is a shape, and a ring that
        // leans is a solid turning in space. So they are drawn always, and `hatched` adds
        // bark shading on top of them rather than instead of them.
        limbRings(pen, p, pen.unit * RING.pitch)
        if (options.contour === 'hatched') {
          hatchLimb(pen, p[0].x, p[0].y, p[p.length - 1].x, p[p.length - 1].y, t.r0 * fit, t.r1 * fit)
        }
      },
    })
  }

  for (const b of balls) {
    strokes.push({
      d: depth(cam, focus, b.x, b.y, b.z),
      draw: () => {
        const bx = toX(projX(cam, focus, b.x, b.y, b.z))
        const by = toY(projY(cam, focus, b.x, b.y, b.z))
        const rx = b.r * fit
        const ry = vertical(b.r, b.h)
        ellipse(pen, bx, by, rx, ry, filled)
        if (options.contour === 'hatched') hatch(pen, bx, by, rx, ry)
        // ── THE CROSSHAIRS ARE GONE (2026-08-18) ──────────────────────────────
        //
        // They marked each lobe's centre and axis, and the argument for them was that a
        // construction drawing shows what the mass was built around. The argument against
        // them is Calvin's, and it is better: a crosshair is a REGISTRATION MARK, it is the
        // most diagram-like thing a sheet can carry, and it was being drawn on top of the
        // very scaffold this lane stopped drawing. Nothing replaces them — the working this
        // drawing shows is now the armature, which is a real object.
      },
    })
  }

  /**
   * ── A CANOPY IS THOUSANDS OF SMALL DOTS ──────────────────────────────────
   *
   * One element per dab, and the element is a CIRCLE rather than the squashed-and-hatched
   * ellipse the masses get. Two reasons, and the second is the one that shows:
   *
   *   · A crown dab is a few centimetres. At any sheet size that is under a millimetre, where
   *     an ellipse's eccentricity is invisible and its extra numbers are not — `<circle>` is
   *     three attributes against four and it is what an etcher's dot actually is.
   *   · Hatching a mark that is one pen-width across produces one run through the middle of
   *     it, which is a dot with a line through it. So the foliage is never hatched: a
   *     botanical study SHADES the wood and STIPPLES the leaves, and the stipple is the dots
   *     themselves being dense where the crown is dense.
   *
   * Filled with paper, so a near dab still erases what is behind it and the crown reads as a
   * mass with depth in it rather than as a transparent cloud.
   */
  const dabWidth = n(imageW * PEN.fine)
  for (const dab of dabs) {
    const rr = dab.r * fit
    if (rr < 0.25) continue
    strokes.push({
      d: depth(cam, focus, dab.x, dab.y, dab.z),
      draw: () => {
        const dx = toX(projX(cam, focus, dab.x, dab.y, dab.z))
        const dy = toY(projY(cam, focus, dab.x, dab.y, dab.z))
        pen.out.push(
          `<circle cx="${n(dx)}" cy="${n(dy)}" r="${n(rr)}"` +
            ` fill="${filled ? pen.paper : 'none'}" stroke="${pen.ink}" stroke-width="${dabWidth}"/>`,
        )
      },
    })
  }

  strokes.sort((a, b) => a.d - b.d)
  for (const s of strokes) s.draw()

  // The patches a bloom study was framed on, as the ground rings they are. Construction
  // only: on a finished plate they would be a circle nobody planted.
  if (options.contour === 'construction' && options.subject === 'bloom') {
    for (const p of h.patches) {
      // Inside the framing AND no bigger than it. A neighbouring bush of eight metres has a
      // centre near enough to qualify and a ring that crosses the whole sheet.
      if (flat(p.x, p.z, focus.x, focus.z) > focus.radius || p.r > focus.radius) continue
      const y = heightFor(p.x, p.z)
      const px = toX(projX(cam, focus, p.x, y, p.z))
      const py = toY(projY(cam, focus, p.x, y, p.z))
      ellipse(pen, px, py, p.r * fit, p.r * fit * Math.max(0.06, Math.abs(cam.dy)), false)
    }
  }

  /**
   * WHAT THE SHEET COST, counted rather than estimated.
   *
   * `elements` is every drawn thing — one per stroke, one per dot, exactly as asked — and it
   * is what decides whether a file opens comfortably. Reported on the print AND in `<desc>`,
   * because the grain is a decision about fidelity and a decision nobody can see is one
   * nobody can argue with.
   */
  const svg = document_(pen, imageW, imageH, provenance, options, fit, {
    elements: pen.out.length,
    dabs: dabs.length,
    dabsInFocus: inFocus,
    grain,
    limbs: tubes.length,
  })

  const blob = toSvg(svg)
  return {
    blob,
    filename: filenameFor(provenance, `plate-${options.subject}-${options.contour}-${stock.value}`, 'svg'),
    scale: 1,
    stock: stock.value,
    plate: { elements: pen.out.length, dabs: dabs.length, dabsInFocus: inFocus, grain, limbs: tubes.length, bytes: blob.size },
  }
}

/** What a plate drew, for a caller that wants to say so. See `BUDGET.dabs`. */
export interface PlateWeight {
  readonly elements: number
  readonly dabs: number
  readonly dabsInFocus: number
  /** 1 = every mark drawn. n = one mark in n, evenly across the whole crown. */
  readonly grain: number
  readonly limbs: number
}

/**
 * The ground the drawing stands on, sampled from the SAME terrain function the camera walks
 * on (`heightFor`) — so the horizon under a tree is the ground that tree is planted in,
 * rather than a rule drawn where the trunks happen to stop.
 */
function groundLine(
  pen: Pen,
  cam: Camera,
  focus: Focus,
  minX: number,
  maxX: number,
  toX: (v: number) => number,
  toY: (v: number) => number,
  imageH: number,
): void {
  const steps = 160
  const points: string[] = []
  for (let i = 0; i <= steps; i++) {
    const s = minX + ((maxX - minX) * i) / steps
    const x = focus.x + cam.rx * s
    const z = focus.z + cam.rz * s
    const y = heightFor(x, z)
    const sy = toY(projY(cam, focus, x, y, z))
    if (sy < -imageH || sy > imageH * 2) continue
    points.push(`${n(toX(s))},${n(sy)}`)
  }
  if (points.length < 2) return
  pen.out.push(
    `<polyline points="${points.join(' ')}" fill="none" stroke="${pen.ink}"` +
      ` stroke-width="${n(pen.unit * PEN.construction)}" stroke-linejoin="round"/>`,
  )
}

/** The sheet, with the picture in it. */
function document_(
  pen: Pen,
  imageW: number,
  imageH: number,
  provenance: Provenance,
  options: PlateOptions,
  fit: number,
  weight: PlateWeight,
): string {
  // One clock reading for the whole document: the bar and the `<desc>` are the same sentence,
  // and a print pulled across midnight should not disagree with itself.
  const stock = stockFor(options.stock)
  const now = new Date()
  const stamp = stampFor(imageW, provenance, now, options.timestamp)
  const height = imageH + stamp.height

  /**
   * ── THE SCALE BAR STAYED, ITS LABEL DID NOT (2026-08-13) ─────────────────
   *
   * The review is "the graphic and nothing else", and a `1 m` set in mono is text on a
   * drawing. But a measured orthographic study with no scale on it is not a tidier drawing,
   * it is a drawing that has stopped being measured — the whole reason this export is not a
   * photograph is that two trees of the same height are the same height on the sheet, and
   * nothing says how tall either is once the label is gone.
   *
   * A bar with serifs is a GRAPHIC and it is the one every measured drawing carries, so it
   * stays and the words come off. What it is worth is written into `<desc>`, which is
   * metadata rather than ink: an editor and a screen reader can both tell you the bar is one
   * metre, and nothing is printed.
   */
  const metre = fit
  const barY = imageH - imageW * 0.02
  const serif = imageW * 0.006
  const scaleBar =
    metre > imageW * 0.01 && metre < imageW * 0.5
      ? `<g stroke="${stock.ink}" stroke-width="${n(imageW * PEN.construction)}">` +
        `<line x1="${n(imageW * 0.02)}" y1="${n(barY)}" x2="${n(imageW * 0.02 + metre)}" y2="${n(barY)}"/>` +
        `<line x1="${n(imageW * 0.02)}" y1="${n(barY - serif)}" x2="${n(imageW * 0.02)}" y2="${n(barY + serif)}"/>` +
        `<line x1="${n(imageW * 0.02 + metre)}" y1="${n(barY - serif)}" x2="${n(imageW * 0.02 + metre)}" y2="${n(barY + serif)}"/>` +
        `</g>`
      : ''

  // THE GRAIN IS ON THE DOCUMENT, not only in a return value. A plate that subsampled a
  // crown and did not say so is a measured drawing making an unmeasured claim.
  const drawn =
    `${weight.elements} elements · ${weight.limbs} limbs · ${weight.dabs} marks` +
    (weight.grain > 1 ? ` at 1-in-${weight.grain} grain of ${weight.dabsInFocus}` : ' (every mark)')
  const study = `${options.subject} · ${options.view.replace('three-quarter', '3/4')} · ${options.contour} · ${drawn}`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${imageW}" height="${height}"` +
    ` viewBox="0 0 ${imageW} ${height}">\n` +
    // Metadata, not ink. Everything the sheet used to print is still recorded here, so a
    // stripped drawing is not an anonymous one — it is one that keeps its provenance out of
    // the picture.
    `  <metadata>${esc(stockMetadata(stock))}</metadata>\n` +
    `  <title>${esc(titleOf(provenance))}</title>\n` +
    `  <desc>${esc(`${colophonOf(provenance, now)}  ·  ${study}${scaleBar ? '  ·  scale bar = 1 m' : ''}`)}</desc>\n` +
    `  <rect width="${imageW}" height="${imageH}" fill="${stock.paper}"/>\n` +
    `  <g stroke-linecap="round">\n` +
    `    ${pen.out.join('\n    ')}\n` +
    `  </g>\n` +
    `  ${scaleBar}\n` +
    `  ${stampSvg(stamp, 0, imageH, imageW, stock)}\n` +
    `</svg>\n`
  )
}
