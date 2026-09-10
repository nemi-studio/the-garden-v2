/** An actual producer output, with a bounded, draggable preview and one download. */
import { button } from './button'
import { download, type Print } from '../../export/print'
import './artwork.css'

export type PrintKind = 'still' | 'plate' | 'field' | 'film'
export interface Edition { readonly print: Print; readonly note?: string }
const words: Record<PrintKind, string> = {
  still: 'Still of this garden', plate: 'Line drawing of this garden',
  field: 'Dot print of this garden', film: 'Film of this garden',
}

export function artwork(onDownload?: (kind: PrintKind) => void, extraActions: readonly HTMLElement[] = []) {
  const el = document.createElement('figure')
  el.className = 'gd-artwork'
  const well = document.createElement('div')
  well.className = 'gd-artwork__well'
  const viewport = document.createElement('div')
  viewport.className = 'gd-artwork__viewport'
  viewport.tabIndex = 0
  viewport.setAttribute('role', 'region')
  viewport.setAttribute('aria-label', 'Drawing preview; zoom with the buttons, drag or use arrow keys to pan')
  const stage = document.createElement('div')
  stage.className = 'gd-artwork__stage'
  viewport.append(stage)
  const toolbar = document.createElement('div')
  toolbar.className = 'gd-artwork__zoom'
  toolbar.setAttribute('role', 'group')
  toolbar.setAttribute('aria-label', 'Preview zoom')
  const caption = document.createElement('div')
  caption.className = 'gd-artwork__caption'
  const note = document.createElement('p')
  note.className = 'gd-artwork__note'
  note.setAttribute('role', 'status')
  const actions = document.createElement('div')
  actions.className = 'gd-artwork__actions'
  let current: { edition: Edition; kind: PrintKind } | null = null
  let url: string | null = null
  let version = 0
  let scale = 1
  let dragging: { id: number; x: number; y: number; left: number; top: number } | null = null

  // The stage grows in both axes. Native scroll bounds keep every edge reachable, even
  // for tall SVGs; a transformed image alone would lose its top/left beyond the scroller.
  const layout = (): void => {
    const img = stage.querySelector('img')
    const w = viewport.clientWidth, h = viewport.clientHeight
    if (!img || !w || !h) return
    const fit = Math.min(w / img.naturalWidth, h / img.naturalHeight)
    const iw = img.naturalWidth * fit * scale, ih = img.naturalHeight * fit * scale
    stage.style.width = `${Math.max(w, iw)}px`
    stage.style.height = `${Math.max(h, ih)}px`
    img.style.width = `${iw}px`
    img.style.height = `${ih}px`
    well.dataset.zoom = String(scale)
    viewport.dataset.pannable = String(scale > 1)
    smaller.disabled = scale === 1
    larger.disabled = scale === 4
    reset.disabled = scale === 1
  }
  const zoomTo = (next: number): void => {
    const cx = (viewport.scrollLeft + viewport.clientWidth / 2) / Math.max(1, stage.clientWidth)
    const cy = (viewport.scrollTop + viewport.clientHeight / 2) / Math.max(1, stage.clientHeight)
    scale = Math.max(1, Math.min(4, next))
    layout()
    viewport.scrollLeft = cx * stage.clientWidth - viewport.clientWidth / 2
    viewport.scrollTop = cy * stage.clientHeight - viewport.clientHeight / 2
  }
  const smaller = button({ icon: 'minus', label: 'Zoom out', onClick: () => zoomTo(scale - 1) })
  const larger = button({ icon: 'plus', label: 'Zoom in', onClick: () => zoomTo(scale + 1) })
  const reset = button({ icon: 'rotate-ccw', label: 'Fit image', onClick: () => zoomTo(1) })
  toolbar.append(smaller, larger, reset)
  viewport.addEventListener('pointerdown', event => {
    if (scale === 1 || event.button !== 0 || el.getAttribute('aria-busy') === 'true') return
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop }
    viewport.setPointerCapture(event.pointerId)
    viewport.dataset.dragging = 'true'
    viewport.focus({ preventScroll: true })
    event.preventDefault()
  })
  viewport.addEventListener('pointermove', event => {
    if (!dragging || event.pointerId !== dragging.id) return
    viewport.scrollLeft = dragging.left - (event.clientX - dragging.x)
    viewport.scrollTop = dragging.top - (event.clientY - dragging.y)
  })
  const endDrag = (): void => {
    if (dragging && viewport.hasPointerCapture(dragging.id)) viewport.releasePointerCapture(dragging.id)
    dragging = null
    delete viewport.dataset.dragging
  }
  viewport.addEventListener('pointerup', endDrag)
  viewport.addEventListener('pointercancel', endDrag)
  viewport.addEventListener('lostpointercapture', endDrag)
  new ResizeObserver(layout).observe(viewport)

  const keep = button({ text: 'Download', icon: 'download', onClick: () => {
    if (!current || el.getAttribute('aria-busy') === 'true') return
    download(current.edition.print)
    onDownload?.(current.kind)
  } })
  actions.append(...extraActions, keep)
  caption.append(note, actions)
  well.append(viewport, toolbar)
  el.append(well)
  const release = (): void => {
    endDrag()
    const video = stage.querySelector('video')
    if (video) { video.pause(); video.removeAttribute('src'); video.load() }
    stage.replaceChildren()
    stage.removeAttribute('style')
    if (url) URL.revokeObjectURL(url)
    url = null
    current = null
    keep.hidden = true
    toolbar.hidden = true
    scale = 1
    well.dataset.zoom = '1'
    delete well.dataset.kind
    delete viewport.dataset.pannable
    viewport.scrollTo(0, 0)
  }
  const clear = (): void => {
    version++
    release()
    note.textContent = ''
    el.removeAttribute('aria-busy')
  }
  clear()
  return {
    el, footer: caption, clear,
    pending(kind: PrintKind): void {
      // Also invalidates an image decode already underway. A later choice can never
      // expose the prior choice's download while its own producer is waiting.
      version++
      el.setAttribute('aria-busy', 'true')
      note.textContent = kind === 'film' ? 'Recording…' : 'Drawing…'
      keep.hidden = true
      toolbar.hidden = true
    },
    failed(message: string): void {
      release()
      el.removeAttribute('aria-busy')
      note.textContent = message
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
      } else { media.alt = words[kind]; media.draggable = false }
      media.src = next
      try {
        // Decode SVG as an image; never inject exported markup into the document.
        if (media instanceof HTMLImageElement) await media.decode()
        if (ticket !== version) { URL.revokeObjectURL(next); return }
        release()
        url = next
        current = { edition, kind }
        stage.append(media)
        well.dataset.kind = kind
        note.textContent = edition.note ?? ''
        keep.hidden = false
        toolbar.hidden = kind === 'film'
        layout()
      } catch (error) {
        URL.revokeObjectURL(next)
        if (ticket === version) throw error
      } finally {
        if (ticket === version) el.removeAttribute('aria-busy')
      }
    },
  }
}
