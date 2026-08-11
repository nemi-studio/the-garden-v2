/**
 * SELECT / DROPDOWN.
 *
 * Not a styled `<select>`. A native select cannot be styled where it matters — the open
 * list is drawn by the operating system, so on this product it would be a light grey Mac
 * menu opening over a night garden. So the list is ours, built from `.gd-popover` and
 * `.gd-menu` (the same material and the same rows as `menu()`), and the keyboard comes
 * from `popover()` so it is provably the same keyboard.
 *
 * What it gives up by not being native, it pays back explicitly: `role="combobox"` on the
 * trigger, `role="listbox"` on the list, `aria-selected` on the chosen option, and
 * `aria-activedescendant` following the highlight, so the announcement is the same one a
 * native select makes.
 *
 * ── A MENU AND A SELECT ARE NOT THE SAME COMPONENT ───────────────────────────
 * They look nearly identical open, which is exactly why the distinction has to be in the
 * code rather than in the reviewer's memory: a menu PERFORMS (its items are verbs, nothing
 * is checked afterwards), a select RECORDS (it has a value, and the closed control shows
 * it). If the thing you are building has a value, it is this one.
 */

import { icon } from '../icons.ts'
import { popover, type Placement } from './menu.ts'
import './menu.css'
// `.gd-field` — the label / control / caption stack this returns — is described in
// `input.css`, and this file has to bring it. It did not, and nothing noticed for a whole
// lane: the gallery imports the barrel, which pulls `input.ts` in first, so every select
// ever LOOKED AT was borrowing a stylesheet it had not asked for. The presentation lane
// imported `select` on its own and got a bare `<div>` with the label sitting beside the
// control. A component that cannot be imported alone is not a component.
import './input.css'
import './select.css'

let sequence = 0

export interface SelectOption<T extends string = string> {
  readonly value: T
  readonly text: string
  readonly disabled?: boolean
}

export interface SelectOptions<T extends string = string> {
  /** The label above the control. Required, same as the input's. */
  readonly label: string
  readonly labelHidden?: boolean
  readonly options: readonly SelectOption<T>[]
  /** The value chosen at build time. Omit for an empty control showing `placeholder`. */
  readonly value?: T
  readonly placeholder?: string
  /** The quiet mono line under the control. */
  readonly caption?: string
  readonly placement?: Placement
  readonly disabled?: boolean
  readonly onChange?: (value: T) => void
}

export interface SelectHandle<T extends string = string> {
  /** The `.gd-field` wrapper. This is what you place. */
  readonly el: HTMLElement
  /** The chosen value, or null if nothing is chosen. */
  readonly value: T | null
  /** Choose from code. Does NOT fire `onChange` — a caller that sets a value already knows. */
  setValue(value: T | null): void
  destroy(): void
}

export function select<T extends string = string>(options: SelectOptions<T>): SelectHandle<T> {
  const id = `gd-select-${++sequence}`
  const listId = `${id}-list`

  const field = document.createElement('div')
  field.className = 'gd-field'

  const label = document.createElement('span')
  label.className = options.labelHidden ? 'gd-sr-only' : 'gd-field__label'
  label.id = `${id}-label`
  label.textContent = options.label
  field.appendChild(label)

  const anchor = document.createElement('div')
  // `.gd-anchor` is `inline-flex`, which is right for a menu trigger (it should be the size
  // of the thing it opens from) and wrong for a select (it should be the size of the field
  // it fills). The second class is the difference, rather than a rule reaching down from
  // `.gd-field` into another component's element.
  anchor.className = 'gd-anchor gd-select__anchor'

  const trigger = document.createElement('button')
  trigger.type = 'button'
  trigger.id = id
  trigger.className = 'gd-select'
  trigger.disabled = options.disabled ?? false
  trigger.setAttribute('role', 'combobox')
  trigger.setAttribute('aria-haspopup', 'listbox')
  trigger.setAttribute('aria-controls', listId)
  trigger.setAttribute('aria-labelledby', label.id)

  const valueText = document.createElement('span')
  valueText.className = 'gd-select__value'
  trigger.appendChild(valueText)
  trigger.appendChild(
    icon('chevron-down', { size: 'var(--gd-icon-sm)', className: 'gd-select__chevron' }),
  )
  anchor.appendChild(trigger)

  const panel = document.createElement('div')
  panel.className = 'gd-popover gd-select__list'
  panel.dataset.placement = options.placement ?? 'bottom-start'

  const list = document.createElement('ul')
  list.className = 'gd-menu'
  list.id = listId
  list.setAttribute('role', 'listbox')
  list.setAttribute('aria-labelledby', label.id)
  panel.appendChild(list)
  anchor.appendChild(panel)
  field.appendChild(anchor)

  const caption = document.createElement('p')
  caption.className = 'gd-field__caption'
  caption.textContent = options.caption ?? ''
  caption.hidden = !options.caption
  field.appendChild(caption)

  let value: T | null = options.value ?? null

  /** Every option row, including disabled ones — the index must match `options.options`. */
  const rows: HTMLButtonElement[] = []

  const paint = (): void => {
    const chosen = options.options.find((o) => o.value === value)
    valueText.textContent = chosen?.text ?? options.placeholder ?? ''
    trigger.dataset.empty = chosen ? 'false' : 'true'
    for (const [i, row] of rows.entries()) {
      row.setAttribute('aria-selected', String(options.options[i].value === value))
    }
  }

  const choose = (index: number): void => {
    const option = options.options[index]
    if (!option || option.disabled) return
    value = option.value
    paint()
    control.close()
    options.onChange?.(option.value)
  }

  for (const [i, option] of options.options.entries()) {
    const li = document.createElement('li')
    li.setAttribute('role', 'none')
    const row = document.createElement('button')
    row.type = 'button'
    row.id = `${listId}-${i}`
    row.className = 'gd-menu__item'
    row.setAttribute('role', 'option')
    row.setAttribute('aria-selected', 'false')
    row.disabled = option.disabled ?? false

    const text = document.createElement('span')
    text.className = 'gd-menu__text'
    text.textContent = option.text
    row.appendChild(text)
    row.appendChild(icon('check', { size: 'var(--gd-icon-sm)', className: 'gd-menu__mark' }))

    row.addEventListener('click', () => choose(i))
    li.appendChild(row)
    list.appendChild(li)
    rows.push(row)
  }

  const enabled = (): readonly HTMLButtonElement[] => rows.filter((r) => !r.disabled)

  const control = popover({
    trigger,
    panel,
    options: enabled,
    // Open onto what is already chosen, not onto the top of the list — the first thing an
    // arrow key does should be to move away from where you are, not to jump somewhere else.
    initial: () => {
      const chosen = rows.find((r) => r.getAttribute('aria-selected') === 'true')
      const i = chosen ? enabled().indexOf(chosen) : -1
      return i < 0 ? 0 : i
    },
    onChoose: (activeIndex) => {
      const row = enabled()[activeIndex]
      if (row) choose(rows.indexOf(row))
    },
    onOpen: () => trigger.setAttribute('aria-activedescendant', ''),
    onClose: () => trigger.removeAttribute('aria-activedescendant'),
  })

  // The highlight and `aria-activedescendant` are the same fact told two ways; keeping
  // them together here means no keyboard path can move one without the other.
  list.addEventListener('focusin', (e) => {
    const row = (e.target as HTMLElement).closest('.gd-menu__item')
    if (row?.id) trigger.setAttribute('aria-activedescendant', row.id)
  })

  paint()

  return {
    el: field,
    get value() {
      return value
    },
    setValue(next) {
      value = next
      paint()
    },
    destroy: control.destroy,
  }
}
