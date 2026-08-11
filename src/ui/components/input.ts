/**
 * TEXT INPUT.
 *
 * Returns a `.gd-field` — the label / control / caption stack — rather than a bare
 * `<input>`, because a field without its label is a thing every caller then has to
 * assemble, and three callers assemble it three ways. The input is on the handle for
 * anything the caller needs to do to it directly.
 *
 * ── ONE THING THIS COMPONENT REFUSES TO DO ───────────────────────────────────
 * It does not validate. `setInvalid` is told, never decided — the reason string comes from
 * the caller, which in this product means it comes from `src/world/validation.ts` and says
 * what the boundary actually moved. A component that invented its own message would be a
 * second validator with no tests, disagreeing with the real one at the worst moment.
 */

import './input.css'
import type { ControlSize } from './button.ts'

let sequence = 0
/** Unique enough for `for`/`id` and stable within one page's lifetime. */
const nextId = (prefix: string): string => `${prefix}-${++sequence}`

export interface InputOptions {
  /** The label above the control. Always required — a field with no name is a puzzle. */
  readonly label: string
  /** Render the label to screen readers only, for a control whose context is obvious. */
  readonly labelHidden?: boolean
  readonly value?: string
  readonly placeholder?: string
  /** The quiet mono line under the control: a constraint, a count, a unit. */
  readonly caption?: string
  readonly size?: ControlSize
  /** Mono with tabular figures — for seeds, hashes, coordinates. */
  readonly mono?: boolean
  /** Multi-line. Builds a `<textarea>` instead of an `<input>`. */
  readonly multiline?: boolean
  readonly maxLength?: number
  readonly disabled?: boolean
  readonly onInput?: (value: string) => void
  /** Enter, on a single-line input. Never fires on a multiline one, where Enter is a newline. */
  readonly onCommit?: (value: string) => void
}

export interface InputHandle {
  /** The `.gd-field` wrapper. This is what you place. */
  readonly el: HTMLElement
  /** The control itself, for focus, selection, or reading `.value`. */
  readonly control: HTMLInputElement | HTMLTextAreaElement
  /** Mark the field wrong and say why, or clear it. The reason replaces the caption. */
  setInvalid(reason: string | null): void
}

export function input(options: InputOptions): InputHandle {
  const id = nextId('gd-input')
  const field = document.createElement('div')
  field.className = 'gd-field'

  const label = document.createElement('label')
  label.className = options.labelHidden ? 'gd-sr-only' : 'gd-field__label'
  label.htmlFor = id
  label.textContent = options.label
  field.appendChild(label)

  const control = document.createElement(options.multiline ? 'textarea' : 'input') as
    | HTMLInputElement
    | HTMLTextAreaElement
  control.id = id
  control.className = 'gd-input'
  if (options.size && options.size !== 'md') control.classList.add(`gd-input--${options.size}`)
  if (options.mono) control.classList.add('gd-input--mono')
  if (options.multiline) control.classList.add('gd-input--area')
  if (!options.multiline) (control as HTMLInputElement).type = 'text'
  control.value = options.value ?? ''
  if (options.placeholder) control.placeholder = options.placeholder
  if (options.maxLength !== undefined) control.maxLength = options.maxLength
  control.disabled = options.disabled ?? false
  // The bar has always turned these off for prose typed at a garden, and for the same
  // reason: the browser's guesses about a sentence like "let it grow wilder" are noise.
  control.autocomplete = 'off'
  control.spellcheck = false
  field.appendChild(control)

  // The caption element exists from the start even when there is no caption, so that
  // `setInvalid` can fill it without inserting a node and pushing the page down.
  const caption = document.createElement('p')
  caption.className = 'gd-field__caption'
  caption.id = `${id}-caption`
  caption.textContent = options.caption ?? ''
  caption.hidden = !options.caption
  control.setAttribute('aria-describedby', caption.id)
  field.appendChild(caption)

  if (options.onInput) {
    control.addEventListener('input', () => options.onInput?.(control.value))
  }
  if (options.onCommit && !options.multiline) {
    // Annotated because `control` is a union of two element types and TypeScript cannot
    // pick an event map for the union — the listener is a plain `Event` until we say so.
    control.addEventListener('keydown', (event: Event) => {
      if ((event as KeyboardEvent).key === 'Enter') options.onCommit?.(control.value)
    })
  }

  const setInvalid = (reason: string | null): void => {
    field.dataset.invalid = reason ? 'true' : 'false'
    control.setAttribute('aria-invalid', reason ? 'true' : 'false')
    caption.textContent = reason ?? options.caption ?? ''
    caption.hidden = caption.textContent === ''
  }

  return { el: field, control, setInvalid }
}
