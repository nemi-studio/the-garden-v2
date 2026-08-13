/**
 * WHAT CAN BE ASKED FOR — the one table the panel and the printers both read.
 *
 * A dropdown's options and the switch statement that honours them are the same list said
 * twice, and the two of them drift the moment either grows an entry. Here they are said
 * once: the printers take these types, the panel builds its selects out of these arrays, and
 * a value the panel can offer is a value some printer has a branch for **because it does not
 * compile otherwise**.
 *
 * This module imports nothing, deliberately. It sits under both `src/export/**` (which
 * reaches the engine) and `src/ui/**` (which must never), so it has to be reachable from the
 * design system without dragging a renderer in behind it.
 */

/** One offer in a dropdown: what it is called, and what it means. */
export interface Choice<T extends string> {
  readonly value: T
  readonly text: string
}

/* ── STILL ─────────────────────────────────────────────────────────────────── */

/**
 * THE ONE OPTION EVERY PRINT SHARES (pre-launch review, 2026-08-13).
 *
 * Off by default, on all three. An export is the image and nothing else; this is the door
 * for the one case where somebody wants the details attached, and it attaches them BELOW the
 * picture rather than over it (`stamp.ts`).
 */
export interface Stamped {
  readonly timestamp: boolean
}

export interface StillOptions extends Stamped {
  /** A multiple of what is on screen. Clamped by the device, not by this list. */
  readonly scale: number
  /** The heavier grain, authored for print (`render/grade.ts`). */
  readonly grain: boolean
}

export const SCALES: readonly Choice<string>[] = [
  { value: '1', text: '1×' },
  { value: '2', text: '2×' },
  { value: '3', text: '3×' },
  { value: '4', text: '4×' },
]

/* ── FIELD ─────────────────────────────────────────────────────────────────── */

export type Pitch = 'fine' | 'medium' | 'coarse'
export type FieldInk = 'cobalt' | 'dusk' | 'night' | 'mono'
export type Texture = 'weave' | 'even' | 'scatter'

export interface FieldOptions extends Stamped {
  readonly pitch: Pitch
  readonly ink: FieldInk
  readonly texture: Texture
}

export const PITCHES: readonly Choice<Pitch>[] = [
  { value: 'fine', text: 'Fine' },
  { value: 'medium', text: 'Medium' },
  { value: 'coarse', text: 'Coarse' },
]

export const INKS: readonly Choice<FieldInk>[] = [
  { value: 'cobalt', text: 'Cobalt' },
  { value: 'dusk', text: 'Dusk' },
  { value: 'night', text: 'Night' },
  { value: 'mono', text: 'Mono' },
]

export const TEXTURES: readonly Choice<Texture>[] = [
  { value: 'weave', text: 'Weave' },
  { value: 'even', text: 'Even' },
  { value: 'scatter', text: 'Scatter' },
]

/* ── PLATE ─────────────────────────────────────────────────────────────────── */

export type Subject = 'grand' | 'grove' | 'bloom' | 'whole'
export type View = 'three-quarter' | 'front' | 'plan'
export type Contour = 'outline' | 'construction' | 'hatched'

export interface PlateOptions extends Stamped {
  readonly subject: Subject
  readonly view: View
  readonly contour: Contour
}

export const SUBJECTS: readonly Choice<Subject>[] = [
  { value: 'grand', text: 'Grand tree' },
  { value: 'grove', text: 'Grove' },
  { value: 'bloom', text: 'Bloom' },
  { value: 'whole', text: 'Whole garden' },
]

export const VIEWS: readonly Choice<View>[] = [
  { value: 'three-quarter', text: '3/4' },
  { value: 'front', text: 'Front' },
  { value: 'plan', text: 'Plan' },
]

export const CONTOURS: readonly Choice<Contour>[] = [
  { value: 'outline', text: 'Outline' },
  { value: 'construction', text: 'Construction' },
  { value: 'hatched', text: 'Hatched' },
]

/* ── FILM ──────────────────────────────────────────────────────────────────── */

/**
 * THE FOURTH PRINT, and the only one that is not a single moment.
 *
 * The panel offers NAMED PLACES and NAMED RADII rather than coordinates and numbers, and
 * that is the same rule the plate's subjects follow: a coordinate stops framing its subject
 * the moment the seed changes, and a radius in metres means one thing about a grand tree and
 * another about the patch of meadow you happen to be standing in. `tools/film.mjs` takes the
 * numbers, because a tool is where precision belongs.
 *
 * FACING IS NOT A CONTROL. A walk takes the direction you are already looking — the one
 * thing the panel can read for free and the one thing nobody wants to type in degrees.
 */
export type Shot = 'orbit' | 'grand' | 'walk'
export type Radius = 'close' | 'medium' | 'wide'

export interface FilmOptions {
  readonly shot: Shot
  /** Seconds of film. The frame rate is fixed at 30 — it has to divide 60. */
  readonly seconds: number
  /** Orbits only. A walk has no radius, and the panel disables it rather than pretending. */
  readonly radius: Radius
}

export const SHOTS: readonly Choice<Shot>[] = [
  { value: 'orbit', text: 'Orbit — here' },
  { value: 'grand', text: 'Orbit — grand tree' },
  { value: 'walk', text: 'Walk' },
]

export const RADII: readonly Choice<Radius>[] = [
  { value: 'close', text: 'Close' },
  { value: 'medium', text: 'Medium' },
  { value: 'wide', text: 'Wide' },
]

export const DURATIONS: readonly Choice<string>[] = [
  { value: '10', text: '10 s' },
  { value: '20', text: '20 s' },
  { value: '30', text: '30 s' },
]
