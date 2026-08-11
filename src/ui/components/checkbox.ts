/**
 * CHECKBOX.
 *
 * The element returned is a `<label>`, so the whole row — box and words — toggles, and the
 * platform gives us that for free by association rather than by a click handler that has to
 * remember not to fire twice.
 *
 * Both marks (check and dash) are in the DOM from the start and cross-fade by opacity.
 * Swapping the child on change would rebuild an SVG mid-transition, which is how a tick
 * ends up flickering on a machine that is also rendering a garden.
 */

import { icon } from '../icons.ts'
import './checkbox.css'

export interface CheckboxOptions {
  readonly label: string
  readonly checked?: boolean
  /** Neither on nor off — a parent whose children disagree. Cleared by any user click. */
  readonly indeterminate?: boolean
  readonly disabled?: boolean
  readonly onChange?: (checked: boolean) => void
}

export interface CheckboxHandle {
  /** The `<label>` wrapper. This is what you place. */
  readonly el: HTMLLabelElement
  readonly control: HTMLInputElement
  setChecked(checked: boolean): void
  setIndeterminate(indeterminate: boolean): void
}

export function checkbox(options: CheckboxOptions): CheckboxHandle {
  const el = document.createElement('label')
  el.className = 'gd-checkbox'

  const control = document.createElement('input')
  control.type = 'checkbox'
  control.className = 'gd-checkbox__input'
  control.checked = options.checked ?? false
  control.disabled = options.disabled ?? false
  el.appendChild(control)

  const box = document.createElement('span')
  box.className = 'gd-checkbox__box'
  // Both marks stack in the same grid cell (see checkbox.css); only opacity decides which
  // of them you can see, so there is nothing to insert or remove when the state changes.
  const check = icon('check', { size: 'var(--gd-icon-sm)', className: 'gd-checkbox__mark' })
  check.classList.add('gd-checkbox__mark--check')
  const dash = icon('minus', { size: 'var(--gd-icon-sm)', className: 'gd-checkbox__mark' })
  dash.classList.add('gd-checkbox__mark--dash')
  box.append(check, dash)
  el.appendChild(box)

  const text = document.createElement('span')
  text.className = 'gd-checkbox__label'
  text.textContent = options.label
  el.appendChild(text)

  const setIndeterminate = (value: boolean): void => {
    control.indeterminate = value
    el.dataset.indeterminate = value ? 'true' : 'false'
  }
  setIndeterminate(options.indeterminate ?? false)

  control.addEventListener('change', () => {
    // A click resolves the question the indeterminate state was asking, so it never
    // survives one. The platform already cleared the property; clear the mirror too.
    setIndeterminate(false)
    options.onChange?.(control.checked)
  })

  return {
    el,
    control,
    setChecked: (checked) => {
      control.checked = checked
    },
    setIndeterminate,
  }
}
