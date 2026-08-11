/**
 * TOAST.
 *
 * ── IT OWNS ITS OWN TIMER, AND THAT IS THE POINT ─────────────────────────────
 * `src/bar.ts` states this repository's rule about timers: one owned by a parent
 * re-renders the parent, and a parent that re-renders during a walk is a hitch in the walk.
 * A toast is the most timer-shaped thing an interface has, so each one holds its own,
 * touches only its own element, and cannot cause a frame. The region is a plain container
 * with no state and no clock.
 *
 * ── THE DWELL PAUSES WHILE YOU ARE READING IT ────────────────────────────────
 * Hover or focus stops the clock and restarts it on the way out. A message that vanishes
 * mid-sentence because a fixed timer expired is a message that was never delivered.
 *
 * ── WHAT A TOAST IS FOR, AND WHAT IT IS NOT ──────────────────────────────────
 * It reports something that already happened. It is never a question, never the only place
 * a failure is stated, and never how this product says the boundary moved — that is the
 * `#notes` line in `index.html`, which sits over the world, says what the gardener's words
 * were adjusted to, and belongs to the garden rather than to the chrome. Do not replace
 * one with the other.
 */

import { icon, type IconName } from '../icons.ts'
import { button } from './button.ts'
import './toast.css'

export type ToastTone = 'info' | 'positive' | 'negative'

const ICON_FOR: Record<ToastTone, IconName> = {
  info: 'info',
  positive: 'circle-check',
  negative: 'triangle-alert',
}

export interface ToastOptions {
  readonly text: string
  /** Defaults to `info`. `negative` also changes how it is announced — see below. */
  readonly tone?: ToastTone
  /** How long it stays, in ms. Defaults to `--gd-dur-dwell`. `0` means until dismissed. */
  readonly dwell?: number
}

export interface ToastHandle {
  /** Take it away now. Safe to call twice. */
  dismiss(): void
}

/** The one region, made on first use and reused after. */
let region: HTMLElement | null = null

function toastRegion(): HTMLElement {
  if (region?.isConnected) return region
  region = document.createElement('div')
  region.className = 'gd-toast-region gd-root'
  // Polite, not assertive: a toast never interrupts. The single exception is a negative
  // one, which carries `role="alert"` on the toast itself.
  region.setAttribute('aria-live', 'polite')
  region.setAttribute('role', 'status')
  document.body.appendChild(region)
  return region
}

/** Read a duration token off the region, so the dwell is the token and not a copy of it. */
function dwellFromToken(el: HTMLElement): number {
  const raw = getComputedStyle(el).getPropertyValue('--gd-dur-dwell').trim()
  const ms = raw.endsWith('ms') ? Number.parseFloat(raw) : Number.parseFloat(raw) * 1000
  return Number.isFinite(ms) ? ms : 0
}

export function toast(options: ToastOptions): ToastHandle {
  const tone = options.tone ?? 'info'
  const host = toastRegion()

  const el = document.createElement('div')
  el.className = 'gd-toast'
  el.dataset.tone = tone
  el.dataset.shown = 'false'
  // A failure is the one thing worth interrupting for; everything else waits its turn in
  // the region's polite queue.
  if (tone === 'negative') el.setAttribute('role', 'alert')

  el.appendChild(icon(ICON_FOR[tone], { size: 'var(--gd-icon-md)', className: 'gd-toast__icon' }))

  const text = document.createElement('p')
  text.className = 'gd-toast__text'
  text.textContent = options.text
  el.appendChild(text)

  let gone = false
  let timer = 0

  const dismiss = (): void => {
    if (gone) return
    gone = true
    window.clearTimeout(timer)
    el.dataset.shown = 'false'
    // Leave after the transition rather than on a timer of its own, so the element goes
    // away exactly when it has finished going away.
    el.addEventListener('transitionend', () => el.remove(), { once: true })
  }

  el.appendChild(
    button({ icon: 'x', variant: 'ghost', size: 'sm', label: 'Dismiss', onClick: dismiss }),
  )

  host.appendChild(el)
  // Two frames: one for the element to exist at its starting style, one for the change to
  // be a transition rather than the initial paint.
  requestAnimationFrame(() => requestAnimationFrame(() => (el.dataset.shown = 'true')))

  const dwell = options.dwell ?? dwellFromToken(host)
  const start = (): void => {
    if (dwell > 0 && !gone) timer = window.setTimeout(dismiss, dwell)
  }
  const stop = (): void => window.clearTimeout(timer)

  // The clock stops while you are reading it, by pointer or by keyboard.
  el.addEventListener('pointerenter', stop)
  el.addEventListener('pointerleave', start)
  el.addEventListener('focusin', stop)
  el.addEventListener('focusout', start)
  start()

  return { dismiss }
}
