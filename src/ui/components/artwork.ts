/** A print as an object to look at. The bytes come from the existing producers. */
import { stockFor } from '../../export/stocks'
import { button } from './button'
import { download, type Print } from '../../export/print'
import './artwork.css'

export type PrintKind = 'still' | 'plate' | 'field' | 'film'
export interface Edition { readonly print: Print; readonly note?: string }
const words: Record<PrintKind, string> = {
  still: 'A moment in this garden.',
  plate: 'This garden, in ink.',
  field: 'The marks beneath your feet.',
  film: 'A little time in the garden.',
}

export function artwork(onDownload?: (kind: PrintKind) => void) {
  const el = document.createElement('figure')
  el.className = 'gd-artwork'
  const well = document.createElement('div')
  well.className = 'gd-artwork__well'
  well.tabIndex = 0
  well.setAttribute('aria-label', 'Drawing viewer')
  const caption = document.createElement('figcaption')
  caption.className = 'gd-artwork__caption'
  const title = document.createElement('p')
  title.className = 'gd-artwork__title'
  const note = document.createElement('p')
  note.className = 'gd-artwork__note'
  note.setAttribute('role', 'status')
  const labels = document.createElement('div')
  labels.append(title, note)
  const actions = document.createElement('div')
  actions.className = 'gd-artwork__actions'
  let current: { edition: Edition; kind: PrintKind } | null = null
  let url: string | null = null
  let version = 0
  const zoom = button({ text: 'Look closer', variant: 'ghost', size: 'sm', onClick: () => {
    const expanded = well.dataset.zoom !== 'true'
    well.dataset.zoom = String(expanded)
    zoom.setAttribute('aria-pressed', String(expanded))
    well.focus()
  } })
  zoom.setAttribute('aria-pressed', 'false')
  const keep = button({ text: 'Download', icon: 'download', size: 'sm', onClick: () => {
    if (!current) return
    download(current.edition.print)
    onDownload?.(current.kind)
  } })
  actions.append(zoom, keep)
  caption.append(labels, actions)
  el.append(well, caption)
  const release = (): void => {
    const video = well.querySelector('video')
    if (video) { video.pause(); video.removeAttribute('src'); video.load() }
    well.replaceChildren()
    if (url) URL.revokeObjectURL(url)
    url = null
    current = null
    actions.hidden = true
    well.dataset.zoom = 'false'
    zoom.setAttribute('aria-pressed', 'false')
  }
  const clear = (): void => {
    version++
    release()
    title.textContent = 'A drawing of this garden.'
    note.textContent = ''
    el.removeAttribute('aria-busy')
  }
  clear()
  return {
    el,
    clear,
    pending(kind: PrintKind): void {
      el.setAttribute('aria-busy', 'true')
      title.textContent = words[kind]
      note.textContent = kind === 'film' ? 'Recording this little journey…' : 'Putting the garden on paper…'
      actions.hidden = true
    },
    failed(message: string): void {
      el.removeAttribute('aria-busy')
      note.textContent = message
      actions.hidden = !current
    },
    async show(edition: Edition, kind: PrintKind): Promise<void> {
      const ticket = ++version
      const next = URL.createObjectURL(edition.print.blob)
      const media = kind === 'film' ? document.createElement('video') : document.createElement('img')
      media.className = 'gd-artwork__image'
      if (media instanceof HTMLVideoElement) {
        media.controls = true
        media.playsInline = true
        media.preload = 'metadata'
        media.setAttribute('aria-label', words[kind])
      } else media.alt = words[kind]
      media.src = next
      try {
        // Decode as an image, including SVG. No SVG markup is ever injected into the DOM.
        if (media instanceof HTMLImageElement) await media.decode()
        if (ticket !== version) { URL.revokeObjectURL(next); return }
        release()
        url = next
        current = { edition, kind }
        well.append(media)
        well.dataset.kind = kind
        title.textContent = words[kind]
        note.textContent = [edition.print.stock ? `${stockFor(edition.print.stock).text} edition.` : '', edition.note ?? 'Yours to look at, and to keep.'].filter(Boolean).join(' ')
        actions.hidden = false
        zoom.hidden = kind === 'film'
      } catch (error) {
        URL.revokeObjectURL(next)
        if (ticket === version) throw error
      } finally {
        if (ticket === version) el.removeAttribute('aria-busy')
      }
    },
  }
}
