/**
 * THE EXPORT PANEL — three prints, one dialog.
 *
 * A SURFACE: it composes `dialog()`, `button()`, `select()` and `checkbox()`, and the only
 * thing it adds is layout (`exportPanel.css`). Every section is the same three parts — a
 * legend, a way to pull it, and a row of choices — because they ARE the same thing three
 * times, and a panel where each print had invented its own arrangement would be three panels
 * sharing a border.
 *
 * ── THE SECTIONS ARE DATA ────────────────────────────────────────────────────
 * `section()` takes a legend, an icon, some fields and a producer. Adding a fourth print is
 * therefore an entry, not a layout, which is the property the video export will need when it
 * arrives — see DECISIONS for why it did not arrive in this lane.
 *
 * ── IT REPORTS INLINE, AND THAT IS NOT A PREFERENCE ──────────────────────────
 * A `<dialog>` opened with `showModal()` lives in the platform's top layer, which is above
 * every z-index in the system including `--gd-z-toast`. A toast raised from in here would be
 * raised behind it. So each section carries its own quiet line and says what happened there,
 * where the button that caused it is — which is where someone is already looking.
 *
 * ── AND IT MUST NOT TAKE THE POINTER ─────────────────────────────────────────
 * `dialog()`'s modality is what keeps a click meant for a select from reaching the canvas
 * and grabbing the pointer lock behind the panel (`welcome.ts` states the same rule). On
 * close, `onClose` hands the walk back — the caller's job, as everywhere else in this system.
 */

// The foundation first, so this surface is self-sufficient: a surface that imported only
// the components it composes would render unstyled in the build where nothing else had
// pulled the barrel in.
import '../foundation.ts'
import { button, setBusy } from '../components/button.ts'
import { checkbox } from '../components/checkbox.ts'
import { dialog, type DialogHandle } from '../components/panel.ts'
import { select } from '../components/select.ts'
import { icon, type IconName } from '../icons.ts'
import './exportPanel.css'
import {
  CONTOURS,
  DURATIONS,
  INKS,
  PITCHES,
  RADII,
  SCALES,
  SHOTS,
  SUBJECTS,
  TEXTURES,
  VIEWS,
  type Contour,
  type FieldInk,
  type FieldOptions,
  type FilmOptions,
  type Pitch,
  type PlateOptions,
  type Radius,
  type Shot,
  type StillOptions,
  type Subject,
  type Texture,
  type View,
} from '../../export/options.ts'

/**
 * What a section does when its button is pressed.
 *
 * Resolving with a string puts that sentence on the section's quiet line — "the device
 * capped this at 2×", "saved as …". Resolving with null says nothing, which is right when
 * the browser's own download shelf has already said it. Rejecting puts the error's message
 * on the same line, in the negative tier: a failed export is reported where it was asked
 * for, never swallowed and never in a toast nobody can see.
 */
export type Producer<O> = (options: O) => Promise<string | null>

export interface ExportPanelOptions {
  readonly still: Producer<StillOptions>
  readonly plate: Producer<PlateOptions>
  readonly field: Producer<FieldOptions>
  readonly film: Producer<FilmOptions>
  /** Fired after it closes, however it closed. Where the caller takes the pointer back. */
  readonly onClose?: () => void
}

export interface ExportPanelHandle {
  open(): void
  close(): void
  readonly isOpen: boolean
}

/** One section's parts, assembled the same way every time. */
function section(
  legend: string,
  glyph: IconName,
  action: { readonly text: string; readonly icon: IconName },
  fields: readonly HTMLElement[],
  run: () => Promise<string | null>,
): HTMLElement {
  const el = document.createElement('section')
  el.className = 'gd-export__section'

  const head = document.createElement('div')
  head.className = 'gd-export__head'

  const name = document.createElement('h3')
  name.className = 'gd-export__legend'
  name.appendChild(icon(glyph, { size: 'var(--gd-icon-lg)' }))
  const words = document.createElement('span')
  words.textContent = legend
  name.appendChild(words)
  head.appendChild(name)

  const status = document.createElement('p')
  status.className = 'gd-export__status'
  status.hidden = true

  const pull = button({ text: action.text, icon: action.icon, size: 'lg' })
  pull.addEventListener('click', () => {
    if (pull.dataset.busy === 'true') return
    // All producers borrow the same renderer/camera. A film and a high-resolution
    // still cannot own them simultaneously, even though they have separate buttons.
    const actions = Array.from(el.closest('dialog')?.querySelectorAll<HTMLButtonElement>('.gd-export__head > button') ?? [pull])
    if (actions.some(action => action.dataset.busy === 'true')) return
    for (const action of actions) action.disabled = true
    setBusy(pull, true)
    status.hidden = true
    status.dataset.tone = 'quiet'
    void run()
      .then((note) => {
        if (note) {
          status.textContent = note
          status.hidden = false
        }
      })
      .catch((e: unknown) => {
        status.dataset.tone = 'negative'
        status.textContent = e instanceof Error ? e.message : 'That print could not be made.'
        status.hidden = false
      })
      .finally(() => {
        setBusy(pull, false)
        for (const action of actions) action.disabled = false
      })
  })
  head.appendChild(pull)
  el.appendChild(head)

  const row = document.createElement('div')
  row.className = 'gd-export__row'
  row.append(...fields)
  el.appendChild(row)
  el.appendChild(status)
  return el
}

export function exportPanel(options: ExportPanelOptions): ExportPanelHandle {
  /* ── STILL ─────────────────────────────────────────────────────────────── */

  const stillScale = select({ label: 'Resolution', options: SCALES, value: '2' })
  const stillGrain = checkbox({ label: 'Grain', checked: true })
  // OFF, on all three. An export is the image; the bar is the exception somebody asks for.
  const stillStamp = checkbox({ label: 'Timestamp', checked: false })

  const still = section(
    'Still',
    'camera',
    { text: 'Download', icon: 'download' },
    [stillScale.el, wrap(stillGrain.el), wrap(stillStamp.el)],
    () =>
      options.still({
        scale: Number(stillScale.value ?? '2'),
        grain: stillGrain.control.checked,
        timestamp: stillStamp.control.checked,
      }),
  )

  /* ── PLATE ─────────────────────────────────────────────────────────────── */

  const plateSubject = select<Subject>({ label: 'Plate name', options: SUBJECTS, value: 'grand' })
  const plateView = select<View>({ label: 'View', options: VIEWS, value: 'three-quarter' })
  const plateContour = select<Contour>({ label: 'Contour', options: CONTOURS, value: 'outline' })
  const plateStamp = checkbox({ label: 'Timestamp', checked: false })

  const plate = section(
    'Plate',
    'pen-tool',
    { text: 'Download', icon: 'zap' },
    [plateSubject.el, plateView.el, plateContour.el, wrap(plateStamp.el)],
    () =>
      options.plate({
        subject: plateSubject.value ?? 'grand',
        view: plateView.value ?? 'three-quarter',
        contour: plateContour.value ?? 'outline',
        timestamp: plateStamp.control.checked,
      }),
  )

  /* ── FIELD ─────────────────────────────────────────────────────────────── */

  const fieldPitch = select<Pitch>({ label: 'Pitch', options: PITCHES, value: 'fine' })
  const fieldInk = select<FieldInk>({ label: 'Ink', options: INKS, value: 'cobalt' })
  const fieldTexture = select<Texture>({ label: 'Texture', options: TEXTURES, value: 'weave' })
  const fieldStamp = checkbox({ label: 'Timestamp', checked: false })

  const field = section(
    'Field',
    'grid-dots',
    { text: 'Download', icon: 'zap' },
    [fieldPitch.el, fieldInk.el, fieldTexture.el, wrap(fieldStamp.el)],
    () =>
      options.field({
        pitch: fieldPitch.value ?? 'fine',
        ink: fieldInk.value ?? 'cobalt',
        texture: fieldTexture.value ?? 'weave',
        timestamp: fieldStamp.control.checked,
      }),
  )

  /* ── FILM ──────────────────────────────────────────────────────────────── */

  const filmRadius = select<Radius>({ label: 'Radius', options: RADII, value: 'medium' })
  const filmSeconds = select({ label: 'Length', options: DURATIONS, value: '20' })

  /**
   * A WALK HAS NO RADIUS, so the control is not there for a walk.
   *
   * Hidden rather than disabled, and that is the design system's answer rather than a
   * shortcut: `select()` has no disabled state to set, and inventing one here would be a
   * component's worth of behaviour living in a surface. A control that does not apply is
   * better absent than present and inert — nobody has to work out why it will not take.
   */
  const filmShot = select<Shot>({
    label: 'Shot',
    options: SHOTS,
    value: 'grand',
    onChange: (v) => {
      filmRadius.el.hidden = v === 'walk'
    },
  })

  const film = section(
    'Film',
    'video',
    { text: 'Record', icon: 'video' },
    [filmShot.el, filmRadius.el, filmSeconds.el],
    () =>
      options.film({
        shot: filmShot.value ?? 'grand',
        radius: filmRadius.value ?? 'medium',
        seconds: Number(filmSeconds.value ?? '20'),
      }),
  )

  const view: DialogHandle = dialog({
    title: 'Export',
    register: 'instrument',
    body: [still, plate, field, film],
    // The world stays visible and keeps moving. Same decision the welcome makes, for the
    // same reason: the thing you are exporting is behind this panel, and covering it up to
    // ask about it would be asking about something you cannot see.
    scrim: 'clear',
    onClose: options.onClose,
  })
  view.el.classList.add('gd-export')
  document.body.appendChild(view.el)

  return {
    open: view.open,
    close: view.close,
    get isOpen() {
      return view.isOpen
    },
  }
}

/** A checkbox in a row of fields needs the same top edge as the labelled controls beside it,
 *  and it has no label of its own to occupy that band. One wrapper, no new component. */
function wrap(el: HTMLElement): HTMLElement {
  const box = document.createElement('div')
  box.className = 'gd-export__aside'
  box.appendChild(el)
  return box
}
