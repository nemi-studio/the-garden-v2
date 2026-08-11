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
import { keycap, type KeycapSpec } from '../components/keycap.ts'
import { dialog } from '../components/panel.ts'
import './welcome.css'

/** Where the "you have been here" mark lives. */
const SEEN_KEY = 'garden.welcomed.v1'

/**
 * WHAT THE GARDEN ASKS OF YOU, in the order you will need it.
 *
 * Three rows and a closing line. The rows are (keys you press) → (what happens); the closing
 * line is not a key at all, so it is not pretending to be one — it runs the full width and
 * reads as the sentence it is.
 *
 * ── THE ARROWS ARE REAL ──────────────────────────────────────────────────────
 * `Rig.tickFirstPerson` has bound `ArrowUp/Down/Left/Right` alongside `WASD` since the rig
 * was written (`src/view/rig.ts`). They are shown here rather than WASD because they are the
 * keys that need no explaining and the ones a stranger tries first — and because an
 * instruction is only worth drawing as a key if pressing that key does the thing. Nothing in
 * the world had to change for this line to be true; it already was.
 */
interface Row {
  /** Printed or drawn on caps, in order. */
  readonly caps: readonly (string | KeycapSpec)[]
  /** Quiet words after the caps, for a gesture that is not a key press. */
  readonly then?: string
  readonly does: string
}

const ROWS: readonly Row[] = [
  { caps: ['click'], then: '+ move mouse', does: 'to look around' },
  {
    caps: [
      { icon: 'arrow-up', label: 'up arrow' },
      { icon: 'arrow-left', label: 'left arrow' },
      { icon: 'arrow-down', label: 'down arrow' },
      { icon: 'arrow-right', label: 'right arrow' },
    ],
    does: 'to walk',
  },
  { caps: [{ icon: 'arrow-big-up', text: 'shift' }], does: 'to hurry' },
]

/** The last line. It is the whole point of the product, and it is not a keystroke. */
const CLOSING = 'Type in the chat below to speak to your garden…'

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
  for (const row of ROWS) {
    const dt = document.createElement('dt')
    dt.className = 'gd-welcome__row'
    for (const cap of row.caps) dt.appendChild(keycap(cap))
    if (row.then) {
      const then = document.createElement('span')
      then.className = 'gd-label'
      then.textContent = row.then
      dt.appendChild(then)
    }
    const dd = document.createElement('dd')
    dd.className = 'gd-label gd-welcome__does'
    dd.textContent = row.does
    keys.append(dt, dd)
  }

  // The closing line spans both columns, so it is not indented into the consequence column
  // as though it were the answer to a key nobody pressed.
  const closing = document.createElement('p')
  closing.className = 'gd-label gd-welcome__closing'
  closing.textContent = CLOSING

  const opening = document.createElement('p')
  // `.gd-label` and not `.gd-body`: the same size as the rows beside it, at the tight
  // leading. The surface names a ROLE; it does not name a size, which is the whole of
  // DESIGN.md's rule about what a surface may add.
  opening.className = 'gd-label gd-welcome__opening'
  opening.textContent = 'There was nothing to set up. It is already growing around you.'

  const any = document.createElement('p')
  any.className = 'gd-caption'
  any.textContent = 'or press anything at all'

  // THE SYSTEM'S BUTTON, exactly as the export panel wears it: the default variant, one size
  // up. The first version made it `primary` and then stretched it across the footer from
  // this surface's own stylesheet — a surface adding a style, which is the one thing
  // DESIGN.md says a surface may never do. If this CTA ever genuinely needs a treatment the
  // system does not have, the treatment goes into the system.
  const enter = button({ text: 'Go in', size: 'lg' })

  const view = dialog({
    title: 'The garden is growing around you.',
    register: 'greeting',
    body: [opening, keys, closing],
    footer: [any, enter],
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
