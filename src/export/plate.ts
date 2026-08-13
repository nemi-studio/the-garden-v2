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
import { harvest, type Ball, type Dab, type Harvest, type Tube } from './harvest.ts'
import { PLOTTER } from './inks.ts'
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

/** How far each subject reaches, in world units. A bloom is a thing you crouch over and a
 *  whole garden is everything the tile field is holding; the four numbers are the whole
 *  difference between the four plates. */
const FRAME: Readonly<Record<Subject, { radius: number }>> = {
  grand: { radius: 26 },
  grove: { radius: 26 },
  bloom: { radius: 4 },
  whole: { radius: 62 },
}

/** Element ceilings. A plate is a drawing, and a drawing with forty thousand strokes in it
 *  is a file nobody can open and a plot nobody would run. What is dropped is always the
 *  farthest, and the count is reported so the caller can say what it did. */
const BUDGET = { balls: 900, tubes: 1600, dabs: 5000 } as const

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

function line(pen: Pen, x1: number, y1: number, x2: number, y2: number, width: number): void {
  pen.out.push(
    `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"` +
      ` stroke="${pen.ink}" stroke-width="${n(pen.unit * width)}"/>`,
  )
}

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

/** A tapered limb as its own silhouette: two edges and two ends, closed. */
function limb(
  pen: Pen,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r0: number,
  r1: number,
  filled: boolean,
): void {
  const dx = bx - ax
  const dy = by - ay
  const len = Math.hypot(dx, dy)
  if (len < 1e-3) return
  // Screen-space normal. The radii are taken unforeshortened: a limb foreshortened enough
  // for the difference to show is a limb pointing at the eye, which is a dot either way.
  const px = (-dy / len) * r0
  const py = (dx / len) * r0
  const qx = (-dy / len) * r1
  const qy = (dx / len) * r1
  const d =
    `M ${n(ax + px)} ${n(ay + py)} L ${n(bx + qx)} ${n(by + qy)}` +
    ` L ${n(bx - qx)} ${n(by - qy)} L ${n(ax - px)} ${n(ay - py)} Z`
  pen.out.push(
    `<path d="${d}" fill="${filled ? pen.paper : 'none'}" stroke="${pen.ink}"` +
      ` stroke-width="${n(pen.unit * PEN.limb)}" stroke-linejoin="round"/>`,
  )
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
  const focus = focusFor(options.subject, h, engine)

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
  const wantsMasses = options.subject !== 'bloom'
  const massSource: readonly Ball[] =
    options.subject === 'grand' ? h.balls : [...h.balls, ...h.grandLobes]
  const dabSource: readonly Dab[] =
    options.subject === 'bloom' ? h.dabs : options.subject === 'grand' ? h.grandDabs : []

  const balls = wantsMasses
    ? within<Ball>(massSource, focus, (b) => [b.x, b.y, b.z], cam, BUDGET.balls)
    : []
  const tubes = wantsMasses
    ? within<Tube>(h.tubes, focus, (t) => [(t.ax + t.bx) / 2, (t.ay + t.by) / 2, (t.az + t.bz) / 2], cam, BUDGET.tubes)
    : []
  const dabs = within<Dab>(dabSource, focus, (d) => [d.x, d.y, d.z], cam, BUDGET.dabs, 'even')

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
  for (const t of tubes) {
    see(t.ax, t.ay, t.az, t.r0)
    see(t.bx, t.by, t.bz, t.r1)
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
  const pen: Pen = { out: [], paper: PLOTTER.paper, ink: PLOTTER.ink, unit: imageW }
  const vertical = (r: number, hh: number): number =>
    Math.sqrt(r * r * (1 - cam.tilt * cam.tilt) + hh * hh * cam.tilt * cam.tilt) * fit

  if (options.view !== 'plan') groundLine(pen, cam, focus, minX, maxX, toX, toY, imageH)

  const strokes: { d: number; draw: () => void }[] = []

  for (const t of tubes) {
    strokes.push({
      d: depth(cam, focus, (t.ax + t.bx) / 2, (t.ay + t.by) / 2, (t.az + t.bz) / 2),
      draw: () => {
        const ax = toX(projX(cam, focus, t.ax, t.ay, t.az))
        const ay = toY(projY(cam, focus, t.ax, t.ay, t.az))
        const bx = toX(projX(cam, focus, t.bx, t.by, t.bz))
        const by = toY(projY(cam, focus, t.bx, t.by, t.bz))
        limb(pen, ax, ay, bx, by, t.r0 * fit, t.r1 * fit, filled)
        if (options.contour === 'hatched') hatchLimb(pen, ax, ay, bx, by, t.r0 * fit, t.r1 * fit)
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
        if (options.contour === 'construction') {
          // The lobe's own centre and axis — what the crown was built around, which is the
          // one thing the finished mass hides and a construction drawing is for.
          const tick = Math.min(rx, ry) * 0.35
          line(pen, bx - tick, by, bx + tick, by, PEN.construction)
          line(pen, bx, by - tick, bx, by + tick, PEN.construction)
        }
      },
    })
  }

  for (const dab of dabs) {
    const rx = dab.r * fit
    if (rx < 0.4) continue
    strokes.push({
      d: depth(cam, focus, dab.x, dab.y, dab.z),
      draw: () => {
        const dx = toX(projX(cam, focus, dab.x, dab.y, dab.z))
        const dy = toY(projY(cam, focus, dab.x, dab.y, dab.z))
        ellipse(pen, dx, dy, rx, vertical(dab.r, dab.h), filled)
        if (options.contour === 'hatched') hatch(pen, dx, dy, rx, vertical(dab.r, dab.h))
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

  return {
    blob: toSvg(document_(pen, imageW, imageH, provenance, options, fit)),
    filename: filenameFor(provenance, `plate-${options.subject}-${options.contour}`, 'svg'),
    scale: 1,
  }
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
): string {
  // One clock reading for the whole document: the bar and the `<desc>` are the same sentence,
  // and a print pulled across midnight should not disagree with itself.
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
      ? `<g stroke="${PLOTTER.quiet}" stroke-width="${n(imageW * PEN.construction)}">` +
        `<line x1="${n(imageW * 0.02)}" y1="${n(barY)}" x2="${n(imageW * 0.02 + metre)}" y2="${n(barY)}"/>` +
        `<line x1="${n(imageW * 0.02)}" y1="${n(barY - serif)}" x2="${n(imageW * 0.02)}" y2="${n(barY + serif)}"/>` +
        `<line x1="${n(imageW * 0.02 + metre)}" y1="${n(barY - serif)}" x2="${n(imageW * 0.02 + metre)}" y2="${n(barY + serif)}"/>` +
        `</g>`
      : ''

  const study = `${options.subject} · ${options.view.replace('three-quarter', '3/4')} · ${options.contour}`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${imageW}" height="${height}"` +
    ` viewBox="0 0 ${imageW} ${height}">\n` +
    // Metadata, not ink. Everything the sheet used to print is still recorded here, so a
    // stripped drawing is not an anonymous one — it is one that keeps its provenance out of
    // the picture.
    `  <title>${esc(titleOf(provenance))}</title>\n` +
    `  <desc>${esc(`${colophonOf(provenance, now)}  ·  ${study}${scaleBar ? '  ·  scale bar = 1 m' : ''}`)}</desc>\n` +
    `  <rect width="${imageW}" height="${imageH}" fill="${PLOTTER.paper}"/>\n` +
    `  <g stroke-linecap="round">\n` +
    `    ${pen.out.join('\n    ')}\n` +
    `  </g>\n` +
    `  ${scaleBar}\n` +
    `  ${stampSvg(stamp, 0, imageH, imageW)}\n` +
    `</svg>\n`
  )
}
