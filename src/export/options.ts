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
