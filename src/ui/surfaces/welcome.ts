/**
 * THE WELCOME — shown once per browser, over the living world.
 *
 * ── IT IS A SURFACE, NOT A COMPONENT ─────────────────────────────────────────
 * It composes `dialog()` and `button()` and adds no visual language of its own — see
 * DESIGN.md on surfaces. If this file ever needs a colour, a size or a shadow, that is the
 * signal that the system is missing a token, not that this file should invent one.
 *
 * ── THE WORLD STAYS VISIBLE AND KEEPS MOVING ─────────────────────────────────
 * `scrim: 'clear'` — a light wash, no blur. You are already standing in the garden before
 * you have read a word of this (TENDING.md §1: there is no lobby), so the dialog is a note
 * laid over a place, not a door in front of one. Nothing is paused; the rAF driver is
 * running the whole time this is on screen.
 *
 * ── AND IT MUST NOT FIGHT THE POINTER LOCK ───────────────────────────────────
 * This is the reason it is MODAL rather than a floating panel, and the reason matters more
 * than the appearance. `Rig` takes the pointer lock on a click on the canvas. A
 * non-modal overlay would let the first click fall through, so the world would grab the
 * pointer *behind* an instruction panel that is still telling you to click — and the
 * pointer would be locked to a view you cannot see. `showModal()` makes everything behind
 * it inert, so that click cannot land.
 *
 * Dismissing is therefore the handover, and it is the ONLY handover: `onEnter` runs inside
 * the dismissing gesture, which is what makes the pointer-lock request legal (a browser
 * only grants one under user activation). Anything that dismisses — the button, a click, a
 * key — goes through the same path, so there is no way out of this dialog that leaves the
 * pointer somewhere the world does not have it.
 *
 * ── ONCE PER BROWSER, AND WRITTEN ON DISMISSAL ───────────────────────────────
 * Marked seen when it is dismissed, not when it is shown: someone who closed the tab
 * without reading it has not been welcomed. `localStorage` throws in some privacy modes,
 * so every access is guarded — a browser that cannot remember shows the welcome every
 * time, which is a far better failure than one that cannot start.
 */

// The foundation first, so this surface is self-sufficient: `src/main.ts` imports this file
// and nothing else from the system, and must still get the tokens the panel resolves
// against. See foundation.ts.
import '../foundation.ts'
import { button } from '../components/button.ts'
import { dialog } from '../components/panel.ts'
import './welcome.css'

/** Where the "you have been here" mark lives. */
const SEEN_KEY = 'garden.welcomed.v1'

/**
 * What the garden asks of you, in the order you will need it.
 *
 * Four lines and no fifth. The bar teaches itself — it is on screen, it has a rotating
 * ghost line of things to say, and it is the one thing here that would be discovered
 * without help — but it is the whole point of the product, so it gets a line anyway.
 */
const KEYS: readonly (readonly [key: string, does: string])[] = [
  ['click', 'to look around'],
  ['W A S D', 'to walk'],
  ['shift', 'to hurry'],
  ['the line below', 'to speak to the garden'],
]

export interface WelcomeOptions {
  /**
   * Runs once, inside the gesture that dismissed the dialog. This is where the caller hands
   * the pointer to the world — and it must be synchronous, because a browser will only
   * grant a pointer-lock request while the user's gesture is still on the stack.
   */
  readonly onEnter: () => void
  /** Show it even if this browser has been welcomed before. For the gallery and for `?dev=1`. */
  readonly force?: boolean
}

/**
 * Show it, if this browser has not been welcomed.
 *
 * Returns whether it was shown, so a caller can tell the difference between "dismissed" and
 * "never appeared" — the two cases differ in whether `onEnter` will ever run.
 */
export function welcome(options: WelcomeOptions): boolean {
  if (!options.force && hasBeenWelcomed()) return false

  const keys = document.createElement('dl')
  keys.className = 'gd-welcome__keys'
  for (const [key, does] of KEYS) {
    const dt = document.createElement('dt')
    dt.className = 'gd-welcome__key'
    dt.textContent = key
    const dd = document.createElement('dd')
    dd.className = 'gd-welcome__does'
    dd.textContent = does
    keys.append(dt, dd)
  }

  const opening = document.createElement('p')
  opening.className = 'gd-body'
  opening.textContent = 'There was nothing to set up. It is already growing around you.'

  const any = document.createElement('p')
  any.className = 'gd-welcome__any'
  any.textContent = 'or press anything at all'

  const enter = button({ text: 'Go in', variant: 'primary', size: 'lg' })
  enter.classList.add('gd-welcome__enter')

  const view = dialog({
    title: 'You are in the garden.',
    body: [opening, keys],
    footer: [enter, any],
    // No close cross: there is one way in and it is the button. Every other way out is
    // wired below, and all of them run the same handover.
    dismissible: false,
    // The world is the point. It stays visible and it keeps moving.
    scrim: 'clear',
  })
  view.el.classList.add('gd-welcome')
  document.body.appendChild(view.el)

  let entered = false
  /**
   * The one way out. Idempotent, because three listeners and a button all lead here and
   * two of them can fire for a single physical action (a click is a pointerdown and a
   * click). Order matters: close FIRST so the dialog has released the top layer, then hand
   * over — still inside this gesture, which is what keeps the pointer-lock request legal.
   */
  const go = (): void => {
    if (entered) return
    entered = true
    document.removeEventListener('pointerdown', go, true)
    document.removeEventListener('keydown', go, true)
    view.el.close()
    view.el.remove()
    remember()
    options.onEnter()
  }

  enter.addEventListener('click', go)
  // Capture phase, on the document: the dialog is modal, so these see everything that can
  // still happen — including a press on the backdrop, which is not an element anyone can
  // listen to directly.
  document.addEventListener('pointerdown', go, true)
  document.addEventListener('keydown', go, true)

  view.open()
  // The button holds focus, so the keyboard has somewhere to be and Enter does the obvious
  // thing. `showModal()` would focus it anyway; saying so here means it survives the
  // dialog ever gaining a second focusable child.
  enter.focus()
  return true
}

/** Guarded: a browser that refuses storage shows the welcome every time, which is a far
 *  better failure than one that cannot start. */
function hasBeenWelcomed(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) !== null
  } catch {
    return false
  }
}

function remember(): void {
  try {
    window.localStorage.setItem(SEEN_KEY, '1')
  } catch {
    // Nothing to do and nothing worth saying. The cost is seeing this again.
  }
}
