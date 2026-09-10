/** The drawing machine: choose static or motion, then see exactly what will be kept. */
import '../foundation.ts'
import { button, setBusy } from '../components/button.ts'
import { checkbox } from '../components/checkbox.ts'
import { dialog, type DialogHandle } from '../components/panel.ts'
import { select } from '../components/select.ts'
import { type IconName } from '../icons.ts'
import { artwork, type Edition, type PrintKind } from '../components/artwork.ts'
import { STOCKS, STILL_STOCKS, DEFAULT_STOCK } from '../../export/stocks.ts'
import { formatPrint, RASTER_FORMATS, VECTOR_FORMATS, type PrintFormat } from '../../export/format.ts'
import { download } from '../../export/print.ts'
import {
  CONTOURS, DURATIONS, PITCHES, RADII, SCALES, SHOTS, SUBJECTS, TEXTURES, VIEWS, WALK_SPEEDS, ORBIT_360_SECONDS,
  type StillOptions, type PlateOptions, type FieldOptions, type FilmOptions,
} from '../../export/options.ts'
import './exportPanel.css'

export type Producer<O> = (options: O) => Promise<Edition>
export interface ExportPanelOptions {
  readonly still: Producer<StillOptions>
  readonly plate: Producer<PlateOptions>
  readonly field: Producer<FieldOptions>
  readonly film: (options: FilmOptions, signal?: AbortSignal, progress?: (done: number, total: number) => void) => Promise<Edition>
  readonly onDownload?: (kind: PrintKind) => void
  readonly onClose?: () => void
}
export interface ExportPanelHandle { open(): void; close(): void; readonly isOpen: boolean }
type Page = 'choose' | 'static' | 'motion'
type StaticKind = Exclude<PrintKind, 'film'>

export function exportPanel(options: ExportPanelOptions): ExportPanelHandle {
  let page: Page = 'choose'
  let kind: StaticKind = 'still'
  let generation = 0
  let view: DialogHandle
  type Job = { ticket: number; kind: PrintKind; make: () => Promise<Edition> }
  let queued: Job | null = null
  let running = false
  let motionAbort: AbortController | null = null
  let visit = 0
  let source: { key: string; edition: Edition } | null = null

  const landing = document.createElement('div')
  landing.className = 'gd-export__landing'
  const workspace = document.createElement('div')
  workspace.className = 'gd-export__workspace'
  const choices = document.createElement('nav')
  choices.className = 'gd-export__choices'
  choices.setAttribute('aria-label', 'Static formats')
  const fields = document.createElement('div')
  fields.className = 'gd-export__fields'
  const extras = document.createElement('div')
  extras.className = 'gd-export__extras'
  const motion = document.createElement('div')
  motion.className = 'gd-export__fields'
  motion.setAttribute('role', 'group')
  motion.setAttribute('aria-label', 'Motion settings')
  const motionFooter = document.createElement('div')
  motionFooter.className = 'gd-artwork__caption'
  const motionNote = document.createElement('p')
  motionNote.className = 'gd-artwork__note gd-export__motion-status'
  motionNote.setAttribute('role', 'status')
  const record = button({ text: 'Record', icon: 'video', onClick: () => {
    if (running || page !== 'motion' || !view.isOpen) return
    const settings: FilmOptions = { shot: shot.value!, seconds: shot.value === 'orbit-360' ? ORBIT_360_SECONDS : Number(length.value), radius: radius.value!, speed: speed.value! }
    const controller = new AbortController()
    motionAbort = controller
    request('film', async () => {
      try { return await options.film(settings, controller.signal, (done, total) => {
        if (!controller.signal.aborted && page === 'motion') motionNote.textContent = `Recording ${Math.ceil(done / total * settings.seconds)} / ${settings.seconds} s…`
      }) } finally { if (motionAbort === controller) motionAbort = null }
    })
  } })
  const motionActions = document.createElement('div')
  motionActions.className = 'gd-artwork__actions'
  motionActions.append(record)
  motionFooter.append(motionNote, motionActions)
  const art = artwork(options.onDownload)

  const active = (ticket: number): boolean => generation === ticket && view.isOpen
  const busy = (): void => {
    record.disabled = running
    setBusy(record, running && page === 'motion')
    for (const control of motion.querySelectorAll<HTMLButtonElement>('button[role="combobox"]')) control.disabled = running
    view.el.dataset.producing = String(running)
  }
  // One renderer owner, with one replaceable pending request. Choices made during an
  // expensive capture are coalesced, not dropped. The producer always finishes restoring
  // its engine before another starts, even when the dialog was closed and reopened.
  const drain = async (): Promise<void> => {
    if (running) return
    running = true
    busy()
    try {
      while (queued) {
        const job: Job = queued
        queued = null
        try {
          const edition = await job.make()
          if (active(job.ticket)) {
            if (job.kind === 'film') {
              download(edition.print)
              options.onDownload?.('film')
              motionNote.textContent = edition.note ?? 'Downloaded.'
            } else await art.show(edition, job.kind)
          }
        } catch (error) {
          if (active(job.ticket)) {
            const message = error instanceof Error ? error.message : String(error)
            if (job.kind === 'film') motionNote.textContent = message
            else art.failed(message)
          }
        }
      }
    } finally { running = false; busy() }
  }
  const request = (next: PrintKind, make: () => Promise<Edition>): void => {
    queued = { ticket: ++generation, kind: next, make }
    if (next === 'film') motionNote.textContent = 'Recording…'
    else art.pending(next)
    void drain()
  }
  const refresh = (): void => {
    if (!view?.isOpen || page !== 'static') return
    grain.el.hidden = kind !== 'still' || stillStock.value === 'none'
    const shared = { stock: stock.value!, timestamp: stamp.control.checked }
    const format = kind === 'still' ? rasterFormat.value! : vectorFormat.value!
    const produce = <O,>(settings: O, make: Producer<O>, format: PrintFormat): void => {
      const key = JSON.stringify([kind, settings]), owner = visit
      request(kind, async () => {
        const edition = source?.key === key ? source.edition : await make(settings)
        if (owner === visit) source = { key, edition }
        return { ...edition, print: await formatPrint(edition.print, format) }
      })
    }
    if (kind === 'still') {
      const settings = { ...shared, stock: stillStock.value!, scale: Number(scale.value), grain: stillStock.value === 'none' ? false : grain.control.checked }
      produce(settings, options.still, format)
    } else if (kind === 'plate') {
      const settings = { ...shared, subject: subject.value!, view: angle.value!, contour: contour.value! }
      produce(settings, options.plate, format)
    } else {
      const settings = { ...shared, pitch: pitch.value!, texture: texture.value! }
      produce(settings, options.field, format)
    }
  }
  const stock = select({ label: 'Paper colour', options: STOCKS, value: DEFAULT_STOCK, onChange: value => {
    stillStock.setValue(value)
    refresh()
  } })
  const stillStock = select({ label: 'Paper colour', options: STILL_STOCKS, value: DEFAULT_STOCK, onChange: value => {
    if (value !== 'none') stock.setValue(value)
    refresh()
  } })
  const rasterFormat = select({ label: 'File type', options: RASTER_FORMATS, value: 'png', onChange: refresh })
  const vectorFormat = select({ label: 'File type', options: VECTOR_FORMATS, value: 'svg', onChange: refresh })
  const scale = select({ label: 'Resolution', options: SCALES, value: '2', onChange: refresh })
  const grain = checkbox({ label: 'Grain', checked: true, onChange: refresh })
  const stamp = checkbox({ label: 'Timestamp', checked: false, onChange: refresh })
  const subject = select({ label: 'Subject', options: SUBJECTS, value: 'grand', onChange: refresh })
  const angle = select({ label: 'View', options: VIEWS, value: 'three-quarter', onChange: refresh })
  const contour = select({ label: 'Contour', options: CONTOURS, value: 'outline', onChange: refresh })
  const pitch = select({ label: 'Pitch', options: PITCHES, value: 'fine', onChange: refresh })
  const texture = select({ label: 'Texture', options: TEXTURES, value: 'weave', onChange: refresh })
  const motionChanged = (): void => {
    if (page === 'motion') { generation++; motionNote.textContent = '' }
    radius.el.hidden = shot.value === 'walk'
    speed.el.hidden = shot.value !== 'walk'
    length.el.hidden = shot.value === 'orbit-360'
  }
  const shot = select({ label: 'Shot', options: SHOTS, value: 'grand', onChange: motionChanged })
  const radius = select({ label: 'Radius', options: RADII, value: 'medium', onChange: motionChanged })
  const length = select({ label: 'Length', options: DURATIONS, value: '20', onChange: motionChanged })
  const speed = select({ label: 'Speed', options: WALK_SPEEDS, value: 'slow', onChange: motionChanged })
  motion.append(shot.el, radius.el, speed.el, length.el)
  extras.append(grain.el, stamp.el)

  const formats: readonly { kind: StaticKind; text: string; icon: IconName }[] = [
    { kind: 'still', text: 'Still', icon: 'camera' },
    { kind: 'plate', text: 'Line drawing', icon: 'pen-tool' },
    { kind: 'field', text: 'Dot print', icon: 'grid-dots' },
  ]
  const formatButtons = formats.map(format => {
    const choose = button({ text: format.text, icon: format.icon, variant: 'ghost', onClick: () => {
      if (kind === format.kind) return
      kind = format.kind
      arrange()
      refresh()
    } })
    choices.append(choose)
    return choose
  })
  const arrange = (): void => {
    fields.replaceChildren((kind === 'still' ? stillStock : stock).el, (kind === 'still' ? rasterFormat : vectorFormat).el, ...(kind === 'still' ? [scale.el] : kind === 'plate'
      ? [subject.el, angle.el, contour.el] : [pitch.el, texture.el]))
    grain.el.hidden = kind !== 'still' || stillStock.value === 'none'
    formatButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(formats[i].kind === kind)))
  }
  const navigate = (next: Page): void => {
    motionAbort?.abort()
    generation++
    visit++; source = null
    queued = null
    art.clear()
    motionNote.textContent = ''
    page = next
    landing.hidden = next !== 'choose'
    workspace.hidden = next === 'choose'
    back.hidden = next === 'choose'
    choices.hidden = fields.hidden = extras.hidden = next !== 'static'
    motion.hidden = record.hidden = next !== 'motion'
    art.el.hidden = art.footer.hidden = next !== 'static'
    motionFooter.hidden = next !== 'motion'
    radius.el.hidden = shot.value === 'walk'
    speed.el.hidden = shot.value !== 'walk'
    length.el.hidden = shot.value === 'orbit-360'
    view.el.dataset.page = next
    view.el.querySelector('.gd-panel__title')!.textContent = next === 'choose' ? 'Export' : `Export ${next}`
    view.el.querySelector('.gd-panel__body')!.scrollTop = 0
    arrange()
    busy()
    if (next === 'static') refresh()
  }
  const staticEntry = button({ text: 'Export static', icon: 'camera', onClick: () => {
    navigate('static'); formatButtons[formats.findIndex(f => f.kind === kind)].focus()
  } })
  const motionEntry = button({ text: 'Export motion', icon: 'video', onClick: () => {
    navigate('motion'); motion.querySelector<HTMLButtonElement>('button')?.focus()
  } })
  landing.append(staticEntry, motionEntry)
  const back = button({ icon: 'arrow-left', label: 'Back', variant: 'ghost', onClick: () => {
    const previous = page
    navigate('choose')
    ;(previous === 'motion' ? motionEntry : staticEntry).focus()
  } })
  workspace.append(choices, fields, extras, motion, art.el)
  view = dialog({ title: 'Export', leading: back, register: 'instrument', body: [landing, workspace], footer: [art.footer, motionFooter], scrim: 'clear', onClose: () => {
    motionAbort?.abort()
    generation++
    visit++; source = null
    queued = null
    art.clear()
    motionNote.textContent = ''
    options.onClose?.()
  } })
  view.el.classList.add('gd-export')
  document.body.append(view.el)
  navigate('choose')
  return {
    open: () => { if (view.isOpen) return; navigate('choose'); view.open(); staticEntry.focus() },
    close: () => view.close(),
    get isOpen() { return view.isOpen },
  }
}
