/**
 * PANEL / DIALOG.
 *
 * `panel()` builds a titled surface that sits in the layout. `dialog()` builds the same
 * surface as a native modal. They share their markup deliberately — a dialog IS a panel
 * that has stood up — so a form laid out in a panel looks identical when it is later shown
 * in a dialog, and nothing about it has to change.
 *
 * ── THE CALLER OWNS THE CONTENTS ─────────────────────────────────────────────
 * Both take `body` and `footer` as elements rather than as strings or as a schema. A panel
 * that described its own contents would be a layout engine, and this system does not have
 * one: it has a stack of fields with a known gap, which is what `.gd-panel__body` is.
 *
 * ── AND THE PLATFORM OWNS THE MODAL ──────────────────────────────────────────
 * `showModal()` gives focus containment, focus restoration, Escape and an inert background
 * for free, and puts the dialog in the top layer, which is above a full-viewport canvas
 * without any z-index having an opinion about it. The only thing added here is closing on
 * a click on the backdrop, which the platform deliberately does not do — and which is
 * suppressed when `dismissible` is false, for the one case where a dialog is a question
 * that must be answered.
 */

import { button } from './button.ts'
import './panel.css'

export interface PanelOptions {
  readonly title?: string
  /** Optional navigation before the title, e.g. Back in a multi-page surface. */
  readonly leading?: HTMLElement
  /**
   * WHICH VOICE THE TITLE IS IN, and it is a real distinction rather than a style.
   *
   * `name` (the default) is Hanken semibold: the panel is a place, and its title is language
   * — *Export settings.* `instrument` is the mono, tracked, upper-case label the menu header
   * already uses: the panel is a control surface, and its title is a legend on a machine —
   * *EXPORT*. Same rule as the type system's everywhere else (see `base.css`): mono carries
   * what is read as data, Hanken carries what is read as language.
   *
   * `greeting` is the same face one step up the scale, and it is a third VOICE rather than a
   * size knob: a panel that says hello. Exactly one surface has that job and it is the first
   * thing anybody sees, so the size lives here — in the component, where a size is allowed to
   * live — rather than in the surface, where DESIGN.md forbids one.
   */
  readonly register?: 'name' | 'instrument' | 'greeting'
  /**
   * The hairlines INSIDE the panel — under the header and over the footer. On by default: a
   * working panel is a bar, a working area and a row of actions, and the rules are what say
   * so. Off for a panel that is one continuous thing to read — a greeting, where the rules
   * chop a short piece of writing into three boxes and read as stiffness rather than as
   * structure. It is one switch and not two, because a panel with one rule and not the other
   * is a panel that has not decided.
   */
  readonly divider?: boolean
  /**
   * HOW MUCH AIR IT HOLDS. `default` is a working panel: a form is easier to read tight,
   * because the eye travels between a label and its control rather than around them.
   * `roomy` is for a panel that is not work — one you are meant to sit in for a moment
   * before going somewhere.
   *
   * It is a DENSITY and not a padding: it re-points the panel's own spacing aliases at
   * higher steps of the same scale, so header, body, gap and footer all move together and
   * neither this component nor any surface names a new size. `--gd-space-*` is still the
   * only place a length comes from.
   */
  readonly density?: 'default' | 'roomy'
  /** The mono line under the title: what this panel is looking at. */
  readonly subtitle?: string
  /** The contents. Placed in a column with the system's field gap between children. */
  readonly body: HTMLElement | readonly HTMLElement[]
  /** Actions, laid out right, primary last. */
  readonly footer?: readonly HTMLElement[]
}

/** Build the shared shell. Used by `panel()` and by `dialog()`. */
function shell(options: PanelOptions, extra?: HTMLElement): HTMLElement[] {
  const parts: HTMLElement[] = []

  if (options.title) {
    const header = document.createElement('header')
    header.className = 'gd-panel__header'
    if (options.divider === false) header.classList.add('gd-panel--bare')

    const heading = document.createElement('div')
    heading.className = 'gd-panel__heading'
    const title = document.createElement('h2')
    title.className = 'gd-panel__title'
    if (options.register && options.register !== 'name') {
      title.classList.add(`gd-panel__title--${options.register}`)
    }
    title.textContent = options.title
    const titleRow = document.createElement('div')
    titleRow.className = 'gd-panel__title-row'
    if (options.leading) titleRow.append(options.leading)
    titleRow.append(title)
    heading.append(titleRow)
    if (options.subtitle) {
      const sub = document.createElement('p')
      sub.className = 'gd-panel__subtitle'
      sub.textContent = options.subtitle
      heading.appendChild(sub)
    }
    header.appendChild(heading)
    if (extra) header.appendChild(extra)
    parts.push(header)
  }

  const body = document.createElement('div')
  body.className = 'gd-panel__body'
  const children = Array.isArray(options.body) ? options.body : [options.body as HTMLElement]
  body.append(...children)
  parts.push(body)

  if (options.footer?.length) {
    const footer = document.createElement('footer')
    footer.className = 'gd-panel__footer'
    if (options.divider === false) footer.classList.add('gd-panel--bare')
    footer.append(...options.footer)
    parts.push(footer)
  }

  return parts
}

/** A titled surface that sits in the layout. */
export function panel(options: PanelOptions): HTMLElement {
  const el = document.createElement('section')
  el.className = 'gd-panel gd-root'
  if (options.density === 'roomy') el.classList.add('gd-panel--roomy')
  el.append(...shell(options))
  return el
}

export interface DialogOptions extends PanelOptions {
  /** Escape, the backdrop and the close button all work. Defaults to true. Set false for a
   *  question that has to be answered rather than dismissed. */
  readonly dismissible?: boolean
  /**
   * What happens to everything behind it. `blur` (default) takes the screen. `clear` keeps
   * it — a light wash, no blur — for a dialog laid over the living world, where the world
   * is the point and the dialog is a note on top of it. Modality is the same either way.
   */
  readonly scrim?: 'blur' | 'clear'
  /** Fired after it closes, however it closed. */
  readonly onClose?: () => void
}

export interface DialogHandle {
  /** The `<dialog>`. Append it once; `open()` may then be called any number of times. */
  readonly el: HTMLDialogElement
  open(): void
  close(): void
  readonly isOpen: boolean
}

export function dialog(options: DialogOptions): DialogHandle {
  const dismissible = options.dismissible ?? true

  const el = document.createElement('dialog')
  if (options.title) el.setAttribute('aria-label', options.title)
  el.className = 'gd-dialog gd-panel gd-root'
  if (options.density === 'roomy') el.classList.add('gd-panel--roomy')
  if (options.scrim === 'clear') el.classList.add('gd-dialog--clear')

  const close = dismissible
    ? button({ icon: 'x', variant: 'ghost', size: 'sm', label: 'Close', onClick: () => el.close() })
    : undefined

  el.append(...shell(options, close))

  if (!dismissible) {
    // The platform's own dismissal, refused. `cancel` is Escape.
    el.addEventListener('cancel', (e) => e.preventDefault())
  } else {
    // Closing on a backdrop press. The backdrop is not an element, so there is nothing to
    // listen on: a press whose coordinates fall outside the dialog's own box IS the
    // backdrop. `mousedown` rather than `click`, so a drag that starts inside the dialog
    // and ends outside it does not close it.
    el.addEventListener('mousedown', (e) => {
      // A dropdown may extend beyond the sheet. Its options are still dialog
      // content; only a press retargeted to the dialog itself can be the backdrop.
      if (e.target !== el) return
      const box = el.getBoundingClientRect()
      const inside =
        e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom
      if (!inside) el.close()
    })
  }

  if (options.onClose) el.addEventListener('close', options.onClose)

  return {
    el,
    open: () => {
      if (!el.open) el.showModal()
    },
    close: () => el.close(),
    get isOpen() {
      return el.open
    },
  }
}
