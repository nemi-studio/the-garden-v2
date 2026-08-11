/**
 * MENU / POPOVER — one canon entry, two exports.
 *
 *   popover()  the MECHANISM: open, close, Escape, outside click, roving focus over a list
 *              of options, focus returned to the trigger. Not a component you place — it is
 *              behaviour bound to elements you already have.
 *   menu()     the COMPONENT: a trigger and a list of actions, built on that mechanism.
 *
 * `select()` is built on the same `popover()`. That is the whole reason it is exported: a
 * dropdown and a menu that each grew their own arrow-key handling would drift, and the
 * drift would be invisible until someone pressed End in the wrong one. Same surface (see
 * menu.css), same keys, different semantics — a menu performs, a select records a value.
 *
 * ── IT NEVER TRAPS THE POINTER LOCK ──────────────────────────────────────────
 * `src/bar.ts` states the rule this product cannot break: an interface element that takes
 * the keyboard while the pointer is still locked makes the witness walk into a tree. So
 * this module knows nothing about the engine, the lock, or the canvas. Opening is the
 * caller's decision; `onClose` is where the caller takes the lock back. Same containment
 * the bar was written to.
 *
 * ── CLOSE IS IDEMPOTENT AND LEAVES NOTHING BEHIND ────────────────────────────
 * Every way out — Escape, an outside press, choosing something, `destroy()` — goes through
 * one `close()`, and the two document-level listeners exist only while open. A popover that
 * forgets a `mousedown` listener on the document is the leak that surfaces months later as
 * "the second menu closes the first one's".
 */

import { icon, type IconName } from '../icons.ts'
import './menu.css'

export type Placement = 'top-start' | 'top-end' | 'bottom-start' | 'bottom-end'

/* ══ THE MECHANISM ═══════════════════════════════════════════════════════════ */

export interface PopoverOptions {
  /** The control that opens it. Its `aria-expanded` is written here. */
  readonly trigger: HTMLElement
  /** The floating element. Its `data-open` is written here. */
  readonly panel: HTMLElement
  /** Every focusable option inside the panel, in order. Re-read on each open. */
  readonly options: () => readonly HTMLElement[]
  /** Which option is highlighted when it opens. Defaults to the first. */
  readonly initial?: () => number
  /** Choosing the highlighted option — Enter or Space. Omit for menus, whose items are
   *  real buttons and already answer both keys themselves. */
  readonly onChoose?: (index: number) => void
  readonly onOpen?: () => void
  readonly onClose?: () => void
}

export interface PopoverHandle {
  open(): void
  close(): void
  readonly isOpen: boolean
  /** Move the highlight. Wraps at both ends. */
  highlight(index: number): void
  readonly activeIndex: number
  destroy(): void
}

export function popover(config: PopoverOptions): PopoverHandle {
  const { trigger, panel } = config
  let open = false
  let active = -1
  let items: readonly HTMLElement[] = []

  trigger.setAttribute('aria-expanded', 'false')
  panel.dataset.open = 'false'

  const highlight = (next: number): void => {
    if (items.length === 0) return
    active = ((next % items.length) + items.length) % items.length
    for (const [i, el] of items.entries()) el.dataset.active = String(i === active)
    items[active].focus()
  }

  const onKeydown = (e: KeyboardEvent): void => {
    switch (e.key) {
      case 'Escape':
        e.preventDefault()
        close()
        return
      case 'ArrowDown':
        e.preventDefault()
        highlight(active + 1)
        return
      case 'ArrowUp':
        e.preventDefault()
        highlight(active - 1)
        return
      case 'Home':
        e.preventDefault()
        highlight(0)
        return
      case 'End':
        e.preventDefault()
        highlight(items.length - 1)
        return
      case 'Enter':
      case ' ':
        if (config.onChoose && active >= 0) {
          e.preventDefault()
          config.onChoose(active)
        }
        return
      case 'Tab':
        // Tabbing out closes rather than walking the page behind the panel.
        close()
    }
  }

  // `mousedown` rather than `click`: closing on click would let the release land on
  // whatever is underneath once the panel has gone.
  const onOutside = (e: MouseEvent): void => {
    if (!trigger.contains(e.target as Node) && !panel.contains(e.target as Node)) close()
  }

  function doOpen(): void {
    if (open) return
    open = true
    items = config.options()
    panel.dataset.open = 'true'
    trigger.setAttribute('aria-expanded', 'true')
    document.addEventListener('keydown', onKeydown)
    document.addEventListener('mousedown', onOutside)
    highlight(config.initial?.() ?? 0)
    config.onOpen?.()
  }

  function close(): void {
    if (!open) return
    open = false
    panel.dataset.open = 'false'
    trigger.setAttribute('aria-expanded', 'false')
    document.removeEventListener('keydown', onKeydown)
    document.removeEventListener('mousedown', onOutside)
    for (const el of items) el.dataset.active = 'false'
    active = -1
    // Back where it came from. A panel that closes into nowhere strands the keyboard at
    // the top of the document.
    trigger.focus()
    config.onClose?.()
  }

  const onTriggerClick = (): void => (open ? close() : doOpen())
  trigger.addEventListener('click', onTriggerClick)

  return {
    open: doOpen,
    close,
    get isOpen() {
      return open
    },
    highlight,
    get activeIndex() {
      return active
    },
    destroy() {
      close()
      trigger.removeEventListener('click', onTriggerClick)
    },
  }
}

/* ══ THE COMPONENT ═══════════════════════════════════════════════════════════ */

export interface MenuItem {
  readonly kind?: 'item'
  readonly text: string
  readonly icon?: IconName
  /** Draws the check, and makes this a choice rather than an action to a screen reader. */
  readonly checked?: boolean
  readonly disabled?: boolean
  readonly onSelect: () => void
}

export interface MenuSeparator {
  readonly kind: 'separator'
}

export interface MenuHeader {
  readonly kind: 'header'
  readonly text: string
}

export type MenuEntry = MenuItem | MenuSeparator | MenuHeader

export interface MenuOptions {
  /** The control that opens it. This component wires its click and its ARIA. */
  readonly trigger: HTMLElement
  readonly entries: readonly MenuEntry[]
  /** Which corner it grows from. Defaults to `bottom-start`. */
  readonly placement?: Placement
  /** The accessible name of the list, announced when it opens. */
  readonly label?: string
  /** Fired after it closes — where a caller takes the pointer lock back. */
  readonly onClose?: () => void
}

export interface MenuHandle {
  /** The anchor holding trigger and panel. This is what you place. */
  readonly el: HTMLElement
  open(): void
  close(): void
  readonly isOpen: boolean
  destroy(): void
}

export function menu(options: MenuOptions): MenuHandle {
  const anchor = document.createElement('div')
  anchor.className = 'gd-anchor'
  anchor.appendChild(options.trigger)

  const panel = document.createElement('div')
  panel.className = 'gd-popover'
  panel.dataset.placement = options.placement ?? 'bottom-start'

  const list = document.createElement('ul')
  list.className = 'gd-menu'
  list.setAttribute('role', 'menu')
  if (options.label) list.setAttribute('aria-label', options.label)
  panel.appendChild(list)
  anchor.appendChild(panel)

  options.trigger.setAttribute('aria-haspopup', 'menu')

  const buttons: HTMLButtonElement[] = []

  for (const entry of options.entries) {
    const li = document.createElement('li')

    if (entry.kind === 'separator') {
      li.className = 'gd-menu__separator'
      li.setAttribute('role', 'separator')
      list.appendChild(li)
      continue
    }
    if (entry.kind === 'header') {
      li.className = 'gd-menu__header'
      li.setAttribute('role', 'presentation')
      li.textContent = entry.text
      // The header is bounded and may be truncated (menu.css). The whole of it stays
      // reachable by hovering, so a garden named in a long sentence is still legible.
      li.title = entry.text
      list.appendChild(li)
      continue
    }

    li.setAttribute('role', 'none')
    const item = document.createElement('button')
    item.type = 'button'
    item.className = 'gd-menu__item'
    // `menuitemradio` when the item records a choice, `menuitem` when it does a thing.
    // The difference is what a screen reader says about it, so it follows `checked`.
    item.setAttribute('role', entry.checked === undefined ? 'menuitem' : 'menuitemradio')
    if (entry.checked !== undefined) item.setAttribute('aria-checked', String(entry.checked))
    item.disabled = entry.disabled ?? false

    if (entry.icon) item.appendChild(icon(entry.icon, { size: 'var(--gd-icon-sm)' }))
    const text = document.createElement('span')
    text.className = 'gd-menu__text'
    text.textContent = entry.text
    item.appendChild(text)
    // The check is always present and always occupies its slot; only opacity moves, so
    // selecting an item never re-lays-out the row.
    item.appendChild(icon('check', { size: 'var(--gd-icon-sm)', className: 'gd-menu__mark' }))

    item.addEventListener('click', () => {
      control.close()
      entry.onSelect()
    })
    li.appendChild(item)
    list.appendChild(li)
    if (!item.disabled) buttons.push(item)
  }

  const control = popover({
    trigger: options.trigger,
    panel,
    options: () => buttons,
    onClose: options.onClose,
  })

  return {
    el: anchor,
    open: control.open,
    close: control.close,
    get isOpen() {
      return control.isOpen
    },
    destroy: control.destroy,
  }
}
