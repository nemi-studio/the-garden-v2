/**
 * THE BAR — the one control this product is actually made of.
 *
 * A pill at the bottom of the frame: a mark on the left that opens the garden's menu, a
 * line to speak into, and a way to send it. You are already standing in the garden; this is
 * how you talk to it (TENDING.md §1). It is a COMPONENT rather than a surface because it
 * has an appearance of its own — a fill, a radius, a shadow — and DESIGN.md is explicit that
 * something with those is a component, whatever else it also is.
 *
 * What it does NOT hold is any of this product's vocabulary. The suggestions, the menu's
 * entries, the failure sentences and the network all belong to the caller (`src/bar.ts`),
 * so this file can be read without knowing what a gardener is.
 *
 * ── IT OWNS ITS OWN TIMER ────────────────────────────────────────────────────
 * The rotating placeholder advances on an interval that lives INSIDE this module and
 * touches nothing else. That is v1's hitch lesson and it is law here: a timer owned by a
 * parent re-renders the parent, and a parent that re-renders during a walk is a hitch in
 * the walk. `toast()` states the same rule for the same reason.
 *
 * ── AND IT MUST NEVER TRAP THE POINTER-LOCK FLOW ─────────────────────────────
 * The failure this rule exists to forbid is the one every in-game console has: a text field
 * that swallows `W` while the pointer is still locked, so the witness walks into a tree
 * while you type the word "walk". So focusing the bar RELEASES the lock deliberately, and
 * dismissing it hands the canvas back. Esc and a click away both dismiss. The menu is held
 * to the same rule — opening it releases the lock, closing it calls `onDismiss`.
 *
 * This module cannot reach the engine, cannot reach the world, and cannot cause a frame.
 */

import { button } from './button.ts'
import { menu, type MenuEntry, type MenuHandle } from './menu.ts'
import './bar.css'

/** How long each suggestion sits before the next, and how long the crossfade takes. */
const ROTATE_MS = 7000
const FADE_MS = 600

/** How long a refusal stays on screen before the bar comes back by itself. */
const REASON_MS = 5000

export type BarState = 'waiting' | 'open' | 'considering' | 'failed'

export interface BarOptions {
  /** The resting placeholder. Also the first thing the rotation shows. */
  readonly placeholder: string
  /** Further placeholders, cycled after the first. Omit for a bar that does not rotate. */
  readonly suggestions?: readonly string[] | (() => readonly string[])
  /** The mark on the left, and what its menu contains. Omit for a bar with no menu. */
  readonly menu?: { readonly label: string; readonly entries: readonly MenuEntry[] }
  readonly maxLength?: number
  /**
   * Something was said. Resolve when the world has answered — the bar stays in its
   * considering state until then, and the RESULT decides what it does next.
   */
  readonly onSay: (said: string) => Promise<{ ok: boolean; reason?: string }>
  /** The bar was dismissed, or its menu closed. Hand the pointer back to the walk. */
  readonly onDismiss?: () => void
  readonly onTogglePause?: () => boolean
}

export interface BarHandle {
  /** The bar's outer element. This is what you place. */
  readonly el: HTMLElement
  /** Replace the menu's contents. The garden's name is in there, and a garden can be
   *  renamed by being tended, so the menu cannot be built once and left. */
  setMenu(label: string, entries: readonly MenuEntry[]): void
  setPaused(paused: boolean, active?: boolean): void
  readonly state: BarState
}

export function bar(options: BarOptions): BarHandle {
  const el = document.createElement('div')
  el.className = 'gd-bar gd-root'
  el.dataset.state = 'waiting'

  /**
   * ── THE FRAME EXISTS SO THE MENU CAN BE BLURRED ──────────────────────────
   *
   * An element with `backdrop-filter` becomes a BACKDROP ROOT: a descendant's own
   * `backdrop-filter` then samples only what is painted inside that root, which for a
   * popover nested in the pill is nothing at all. The blur silently does nothing. It is
   * not an error, it does not warn, and `getComputedStyle` still reports `blur(16px)` —
   * which is exactly why a computed-style diff said the two surfaces were identical while
   * the screenshot said they plainly were not.
   *
   * MEASURED, over grass, mean pixel-to-pixel gradient inside each surface:
   *
   *     pill      0.059   ← the backdrop is smoothed flat
   *     popover  11.5     ← the grass is crisp through it, 195× the detail
   *     popover with its blur forced OFF  11.481   ← a difference of 0.02
   *
   * The last line is the proof: removing the blur changed nothing, so the blur was never
   * there. The fix is structural rather than cosmetic — the panel is hoisted OUT of the
   * pill into this frame, which has no filter of its own, so its backdrop root is the
   * document and what it samples is the garden.
   */
  const frame = document.createElement('div')
  frame.className = 'gd-bar__frame'
  el.appendChild(frame)

  const pill = document.createElement('div')
  pill.className = 'gd-bar__pill'
  frame.appendChild(pill)

  // ── the mark, and the menu behind it ──
  let menuSlot: HTMLElement | null = null
  let handle: MenuHandle | null = null
  if (options.menu) {
    menuSlot = document.createElement('div')
    menuSlot.className = 'gd-bar__mark'
    pill.appendChild(menuSlot)
  }

  // ── the line ──
  const line = document.createElement('div')
  line.className = 'gd-bar__line'
  pill.appendChild(line)

  const field = document.createElement('input')
  field.type = 'text'
  field.className = 'gd-bar__say'
  field.autocomplete = 'off'
  field.spellcheck = false
  field.maxLength = options.maxLength ?? 1000
  field.setAttribute('aria-label', options.placeholder)
  line.appendChild(field)

  const ghost = document.createElement('span')
  ghost.className = 'gd-bar__ghost'
  ghost.textContent = options.placeholder
  line.appendChild(ghost)

  // THE CONSIDERING STATE and the refusal share the line the field was on. Both are in the
  // DOM from the start and shown by state, so nothing is inserted while someone is watching.
  const said = document.createElement('p')
  said.className = 'gd-bar__said'
  line.appendChild(said)

  const reason = document.createElement('p')
  reason.className = 'gd-bar__reason'
  line.appendChild(reason)

  // ── the way to send it ──
  // `ghost` rather than `primary`: the two round controls at the ends of the pill are given
  // their well by `bar.css` (the same well, at rest, on both ends — see the note there), and
  // a variant that filled itself would be a second opinion about the same disc.
  const send = button({
    icon: 'arrow-up',
    variant: 'ghost',
    label: 'Say it to the garden',
    onClick: () => void submit(),
  })
  send.classList.add('gd-bar__send')
  pill.appendChild(send)

  const playback = options.onTogglePause ? button({ icon: 'pause', variant: 'ghost', label: 'Pause walk' }) : null
  const setPaused = (paused: boolean, active = true): void => {
    if (!playback) return
    playback.hidden = !active
    const label = paused ? 'Resume walk' : 'Pause walk'
    playback.setAttribute('aria-label', label)
    playback.setAttribute('aria-pressed', String(paused))
    playback.title = label
  }
  if (playback) {
    playback.classList.add('gd-bar__playback')
    pill.insertBefore(playback, send)
    playback.addEventListener('click', () => setPaused(options.onTogglePause!()))
    setPaused(false, false)
  }

  /* ── state ─────────────────────────────────────────────────────────────── */

  let state: BarState = 'waiting'
  const setState = (s: BarState): void => {
    state = s
    el.dataset.state = s
  }

  const dismiss = (): void => {
    if (state === 'considering') return
    field.value = ''
    typed = false
    ghost.classList.remove('gd-bar__ghost--hidden')
    field.blur()
    setState('waiting')
    options.onDismiss?.()
  }

  const open = (): void => {
    if (state === 'considering') return
    setState('open')
    // Releasing the pointer lock is what makes typing safe. Done BEFORE focus, so the first
    // keystroke cannot reach the walk.
    if (document.pointerLockElement) document.exitPointerLock()
    field.focus()
  }

  async function submit(): Promise<void> {
    const text = field.value.trim()
    if (text === '') {
      dismiss()
      return
    }
    said.textContent = text
    field.value = ''
    typed = false
    field.blur()
    setState('considering')

    const result = await options.onSay(text)
    if (result.ok) {
      setState('waiting')
      which = 0
      ghost.textContent = options.placeholder
      ghost.classList.remove('gd-bar__ghost--hidden')
    } else {
      reason.textContent = result.reason ?? 'That could not be answered.'
      setState('failed')
      // The reason goes away on its own and the bar comes back. Nothing here is a decision
      // anybody has to make, and a garden you cannot get back to is not a garden.
      window.setTimeout(() => {
        if (state === 'failed') dismiss()
      }, REASON_MS)
    }
  }

  /* ── the rotation · this module's own timer, and nothing else's ─────────── */

  let typed = false
  const rotation = () => [options.placeholder, ...(typeof options.suggestions === 'function' ? options.suggestions() : options.suggestions ?? [])]
  let which = 0
  if (typeof options.suggestions === 'function' || rotation().length > 1) {
    const rotate = window.setInterval(() => {
      if (typed || state !== 'waiting') return
      ghost.classList.add('gd-bar__ghost--fading')
      window.setTimeout(() => {
        // Re-check after the fade: a request or camera turn may have landed meanwhile.
        if (typed || state !== 'waiting') { ghost.classList.remove('gd-bar__ghost--fading'); return }
        const rota = rotation()
        which = (which + 1) % rota.length
        ghost.textContent = rota[which]
        ghost.classList.remove('gd-bar__ghost--fading')
      }, FADE_MS)
    }, ROTATE_MS)
    // Nothing here outlives the page, but a timer with no owner is a habit rather than a bug
    // waiting, so it is stopped explicitly on the one event that ends this module's life.
    window.addEventListener('pagehide', () => window.clearInterval(rotate))
  }

  /* ── listening ─────────────────────────────────────────────────────────── */

  field.addEventListener('input', () => {
    typed = field.value.length > 0
    ghost.classList.toggle('gd-bar__ghost--hidden', typed)
  })
  field.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      void submit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      dismiss()
    }
    // Everything else is typing, and typing must not reach the walk.
    e.stopPropagation()
  })
  field.addEventListener('blur', () => {
    if (state === 'open' && field.value.trim() === '') dismiss()
  })
  line.addEventListener('click', (e) => {
    e.stopPropagation()
    open()
  })

  // The one global key: anywhere in the world, start speaking. It must not fire while the
  // menu has the keyboard, or Enter on a menu item would also open the bar behind it.
  window.addEventListener('keydown', (e) => {
    if (state === 'considering' || handle?.isOpen) return
    // A dialog or button owns its own Enter/Space gesture. Do not open chat behind it.
    if ((e.target as HTMLElement)?.closest?.('button, dialog[open], input, textarea, select')) return
    if (e.key === 'Enter' && document.activeElement !== field) {
      e.preventDefault()
      open()
    }
  })

  /* ── the menu ──────────────────────────────────────────────────────────── */

  /** The hoisted panel, so a rebuild can take the old one out of the frame with it. */
  let hoisted: HTMLElement | null = null

  const buildMenu = (label: string, entries: readonly MenuEntry[]): void => {
    if (!menuSlot) return
    handle?.destroy()
    menuSlot.replaceChildren()
    hoisted?.remove()
    hoisted = null

    const trigger = button({ icon: 'leaf', variant: 'ghost', label })
    trigger.classList.add('gd-bar__leaf')
    // Opening the menu is the same hand-off focusing the field is: the keyboard is about to
    // belong to the interface, so the walk cannot still have the pointer.
    trigger.addEventListener('click', () => {
      if (document.pointerLockElement) document.exitPointerLock()
    })

    handle = menu({
      trigger,
      entries,
      placement: 'top-start',
      label,
      onClose: () => options.onDismiss?.(),
    })
    menuSlot.appendChild(handle.el)
    // OUT of the pill — see the note on `frame`. `popover()` only ever touches this
    // element's `data-open` and asks whether it contains an event target, so moving it in
    // the DOM costs it nothing and its listeners come with it.
    const panel = handle.el.querySelector<HTMLElement>('.gd-popover')
    if (panel) {
      frame.appendChild(panel)
      hoisted = panel
    }
  }

  if (options.menu) buildMenu(options.menu.label, options.menu.entries)

  return {
    el,
    setMenu: buildMenu,
    setPaused,
    get state() {
      return state
    },
  }
}
