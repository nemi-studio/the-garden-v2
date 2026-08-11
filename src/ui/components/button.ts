/**
 * BUTTON.
 *
 * ── THE SHAPE EVERY COMPONENT IN THIS SYSTEM HAS ─────────────────────────────
 * A factory function, an options interface, a returned element. No classes, no base class,
 * no registry, no custom elements, no framework — the same plain-DOM idiom `src/bar.ts`
 * and `src/entry.ts` already use, because a design system that needed a runtime would be a
 * second engine in a repository that has one.
 *
 * Stateless components (button, input, checkbox) return the element itself. Components
 * with a life of their own (menu, panel, toast) return a small handle with the verbs that
 * drive them and an `el` to place. That is the only distinction, and it is visible in the
 * return type.
 *
 * Nothing here reads the DOM at module scope, so importing a component costs nothing and
 * cannot run before the page exists.
 */

import { icon, type IconName } from '../icons.ts'
import './button.css'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost'
export type ControlSize = 'sm' | 'md' | 'lg'

export interface ButtonOptions {
  /** The words on it. Omit only for an icon-only button, which then requires `label`. */
  readonly text?: string
  /** How loud. Defaults to `secondary` — the variant that is right most of the time. */
  readonly variant?: ButtonVariant
  readonly size?: ControlSize
  /** An icon before the text, or the whole button when there is no text. */
  readonly icon?: IconName
  /**
   * The accessible name. Required when there is no `text`, because an icon is
   * `aria-hidden` by construction and a button with no name is a button no screen reader
   * can offer. Also becomes the `title`, so the mouse gets the same answer.
   */
  readonly label?: string
  readonly type?: 'button' | 'submit'
  readonly disabled?: boolean
  readonly onClick?: (event: MouseEvent) => void
}

/**
 * Build one.
 *
 * `type` defaults to `button` rather than the platform's `submit`, which is the correct
 * default outside a form and the merciful one inside it: the surprise submit is a bug
 * every codebase ships once.
 */
export function button(options: ButtonOptions): HTMLButtonElement {
  const el = document.createElement('button')
  el.type = options.type ?? 'button'
  el.className = 'gd-button'
  el.classList.add(`gd-button--${options.variant ?? 'secondary'}`)
  if (options.size && options.size !== 'md') el.classList.add(`gd-button--${options.size}`)
  if (!options.text) el.classList.add('gd-button--icon')
  el.disabled = options.disabled ?? false

  const name = options.label ?? options.text
  if (!options.text && name) {
    el.setAttribute('aria-label', name)
    el.title = name
  }

  // The spinner is always in the DOM and hidden by CSS, never inserted on demand: a
  // spinner that appears by mutating children reflows the button at the exact moment
  // someone is looking at it.
  el.appendChild(icon('loader-circle', { className: 'gd-button__spinner' }))
  if (options.icon) el.appendChild(icon(options.icon))
  if (options.text) {
    const span = document.createElement('span')
    span.textContent = options.text
    el.appendChild(span)
  }

  if (options.onClick) el.addEventListener('click', options.onClick)
  return el
}

/**
 * Say that this button is waiting on something.
 *
 * Separate from `button()` because busy is a thing that happens to a button, not a thing a
 * button is built as, and every caller that has one has it after an await. The button keeps
 * its label and its width — the spinner takes the leading slot — so nothing beside it moves.
 */
export function setBusy(el: HTMLButtonElement, busy: boolean): void {
  el.dataset.busy = busy ? 'true' : 'false'
  el.setAttribute('aria-busy', busy ? 'true' : 'false')
}
