/**
 * THE DRAWING MACHINE — a viewer with the existing four makers underneath.
 *
 * Opening the surface pulls a real Plate. View makes an object to inspect; Download
 * keeps that object's exact bytes. A choice change makes a new edition. Record retains
 * the existing make-and-download Film action; View offers the same film in the viewer.
 *
 * Every maker shares one renderer lock, including previews. Native dialog modality
 * keeps controls from taking the canvas pointer. Closing drops cached blobs and viewer
 * URLs; a producer already in flight still restores the engine, then discards its result.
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
import { artwork, type Edition, type PrintKind } from '../components/artwork.ts'
import { download } from '../../export/print.ts'
import { STOCKS, DEFAULT_STOCK, type StockId } from '../../export/stocks.ts'
import './exportPanel.css'
import {
  CONTOURS,
  DURATIONS,
  PITCHES,
  RADII,
  SCALES,
  SHOTS,
  SUBJECTS,
  TEXTURES,
  VIEWS,
  type Contour,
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

/** Actual producer bytes and any device limitation, reported beside the artwork. */
export type Producer<O> = (options: O) => Promise<Edition>

export interface ExportPanelOptions {
  readonly still: Producer<StillOptions>
  readonly plate: Producer<PlateOptions>
  readonly field: Producer<FieldOptions>
  readonly film: Producer<FilmOptions>
  readonly onDownload?: (kind: PrintKind) => void
  /** Fired after it closes, however it closed. Where the caller takes the pointer back. */
  readonly onClose?: () => void
}

export interface ExportPanelHandle {
  open(): void
  close(): void
  readonly isOpen: boolean
}

interface DrawingSession {
  run(task: () => Promise<void>): Promise<void>
  ticket(): number
  active(ticket: number): boolean
  readonly art: ReturnType<typeof artwork>
  readonly onDownload?: (kind: PrintKind) => void
}
interface DrawingSection {
  readonly el: HTMLElement
  view(): Promise<void>
  clear(): void
}

/** View first; keep the exact bytes that were viewed. Changing a choice makes a new print. */
function section<O>(
  legend: string,
  glyph: IconName,
  action: { readonly text: string; readonly icon: IconName },
  fields: readonly HTMLElement[],
  values: () => O,
  produce: Producer<O>,
  session: DrawingSession,
): DrawingSection {
  const kind = legend.toLowerCase() as PrintKind
  let cached: { key: string; edition: Edition } | null = null
  const el = document.createElement('section')
  el.className = 'gd-export__section'
  el.setAttribute('aria-label', `${legend} maker`)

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
  status.setAttribute('role', 'status')
  status.hidden = true

  const preview = button({ text: 'View', size: 'sm' })
  const pull = button({ text: action.text, icon: action.icon, variant: 'ghost', size: 'sm' })
  preview.dataset.exportAction = 'view'
  pull.dataset.exportAction = 'keep'
  if (kind === 'film') pull.title = 'Record and download a new film'
  const make = (keep: boolean, pressed: HTMLButtonElement): Promise<void> => session.run(async () => {
    const ticket = session.ticket()
    setBusy(pressed, true)
    status.hidden = true
    status.dataset.tone = 'quiet'
    session.art.pending(kind)
    try {
      const options = values(), key = JSON.stringify(options)
      const edition = cached?.key === key && !(kind === 'film' && keep) ? cached.edition : await produce(options)
      if (!session.active(ticket)) return
      cached = { key, edition }
      await session.art.show(edition, kind)
      if (!session.active(ticket)) return
      for (const choice of el.closest('dialog')?.querySelectorAll<HTMLElement>('[data-art-kind]') ?? [])
        choice.setAttribute('aria-pressed', String(choice.dataset.artKind === kind))
      if (!keep) session.art.el.closest('.gd-panel__body')?.scrollTo(0, 0)
      if (keep) { download(edition.print); session.onDownload?.(kind) }
      if (edition.note) { status.textContent = edition.note; status.hidden = false }
    } catch (e: unknown) {
      if (session.active(ticket)) {
        status.dataset.tone = 'negative'
        status.textContent = e instanceof Error ? e.message : 'That print could not be made.'
        status.hidden = false
        session.art.failed(status.textContent)
      }
    } finally { setBusy(pressed, false) }
  })
  preview.addEventListener('click', () => { void make(false, preview) })
  pull.addEventListener('click', () => { void make(true, pull) })
  head.appendChild(preview)
  head.appendChild(pull)
  el.appendChild(head)

  const row = document.createElement('div')
  row.className = 'gd-export__row'
  row.append(...fields)
  el.appendChild(row)
  el.appendChild(status)
  return { el, view: () => make(false, preview), clear: () => { cached = null; status.hidden = true } }
}

export function exportPanel(options: ExportPanelOptions): ExportPanelHandle {
  const art = artwork(options.onDownload)
  let generation = 0
  let inflight: Promise<void> | null = null
  let view: DialogHandle
  const session: DrawingSession = {
    art,
    onDownload: options.onDownload,
    ticket: () => generation,
    active: ticket => ticket === generation && view.isOpen,
    run(task) {
      if (inflight) return Promise.resolve()
      // All four makers borrow one renderer. Preview and download share this ownership.
      const actions = Array.from(view.el.querySelectorAll<HTMLButtonElement>('[data-export-action]'))
      for (const action of actions) action.disabled = true
      inflight = Promise.resolve().then(task).finally(() => {
        for (const action of actions) action.disabled = false
        inflight = null
      })
      return inflight
    },
  }
  const stock = select<StockId>({
    label: 'Paper stock', options: STOCKS, value: DEFAULT_STOCK,
    caption: 'One edition, across Still, Plate and Field.',
    onChange: () => {
      const kind = art.el.querySelector<HTMLElement>('.gd-artwork__well')?.dataset.kind ?? 'plate'
      const current = kind === 'still' ? still : kind === 'field' ? field : plate
      for (const section of [still, plate, field]) section.clear()
      if (kind === 'film') return
      const ticket = ++generation
      art.clear()
      void (inflight ?? Promise.resolve()).then(() => {
        if (session.active(ticket)) void current.view()
      })
    },
  })
  stock.el.classList.add('gd-export__stock')
  // Same renderer lock as the makers: no stock can change underneath an active print.
  stock.el.querySelector<HTMLButtonElement>('[role="combobox"]')!.dataset.exportAction = 'stock'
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
    () => ({
        stock: stock.value ?? DEFAULT_STOCK,
        scale: Number(stillScale.value ?? '2'),
        grain: stillGrain.control.checked,
        timestamp: stillStamp.control.checked,
      }), options.still, session,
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
    () => ({
        stock: stock.value ?? DEFAULT_STOCK,
        subject: plateSubject.value ?? 'grand',
        view: plateView.value ?? 'three-quarter',
        contour: plateContour.value ?? 'outline',
        timestamp: plateStamp.control.checked,
      }), options.plate, session,
  )

  /* ── FIELD ─────────────────────────────────────────────────────────────── */

  const fieldPitch = select<Pitch>({ label: 'Pitch', options: PITCHES, value: 'fine' })
  const fieldTexture = select<Texture>({ label: 'Texture', options: TEXTURES, value: 'weave' })
  const fieldStamp = checkbox({ label: 'Timestamp', checked: false })

  const field = section(
    'Field',
    'grid-dots',
    { text: 'Download', icon: 'zap' },
    [fieldPitch.el, fieldTexture.el, wrap(fieldStamp.el)],
    () => ({
        pitch: fieldPitch.value ?? 'fine',
        stock: stock.value ?? DEFAULT_STOCK,
        texture: fieldTexture.value ?? 'weave',
        timestamp: fieldStamp.control.checked,
      }), options.field, session,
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
    () => ({
        shot: filmShot.value ?? 'grand',
        radius: filmRadius.value ?? 'medium',
        seconds: Number(filmSeconds.value ?? '20'),
      }), options.film, session,
  )

  const sections = [still, plate, field, film]
  const choices = document.createElement('nav')
  choices.className = 'gd-export__choices'
  choices.setAttribute('aria-label', 'Drawings from this garden')
  for (const [i, kind] of ['Still', 'Plate', 'Field', 'Film'].entries()) {
    const choose = button({ text: kind, variant: 'ghost', size: 'sm', onClick: () => {
      if (kind === 'Film') {
        // Choosing Film reveals its shot and duration before any recording starts.
        const body = view.el.querySelector('.gd-panel__body')!
        body.scrollTop += film.el.getBoundingClientRect().top - body.getBoundingClientRect().top
      } else void sections[i].view()
    } })
    choose.dataset.artKind = kind.toLowerCase()
    choose.dataset.exportAction = 'view'
    choose.setAttribute('aria-pressed', 'false')
    choices.append(choose)
  }
  view = dialog({
    title: 'Export',
    subtitle: 'A little of this garden, to keep.',
    register: 'instrument',
    body: [choices, stock.el, art.el, ...sections.map(section => section.el)],
    // The world stays visible and keeps moving. Same decision the welcome makes, for the
    // same reason: the thing you are exporting is behind this panel, and covering it up to
    // ask about it would be asking about something you cannot see.
    scrim: 'clear',
    onClose: () => {
      generation++
      art.clear()
      for (const section of sections) section.clear()
      options.onClose?.()
    },
  })
  view.el.classList.add('gd-export')
  document.body.appendChild(view.el)

  return {
    open: () => {
      if (view.isOpen) return
      const ticket = ++generation
      view.open()
      view.el.scrollTo(0, 0)
      view.el.querySelector('.gd-panel__body')?.scrollTo(0, 0)
      // The first thing here is the actual drawing, not a list of file formats.
      // Reopening waits for any previous producer to return its borrowed camera.
      void (inflight ?? Promise.resolve()).then(() => {
        if (session.active(ticket)) void plate.view()
      })
    },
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
