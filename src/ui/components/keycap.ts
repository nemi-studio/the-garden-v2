/**
 * KEYCAP — a key, drawn as a key.
 *
 * A component rather than a surface's private markup, for the reason DESIGN.md gives and the
 * presentation lane got wrong once already: it has a fill, a hairline and a radius, and
 * anything with those three is a component. A surface that drew its own key shapes would be
 * inventing visual language, and the next surface that needed one would invent it again.
 *
 * ── IT IS A `<kbd>` ──────────────────────────────────────────────────────────
 * The platform has an element for exactly this and it carries the meaning to a screen reader
 * for free. Nothing is added to it: no `aria-label`, no role. The character on it — `⇧`, `↑` —
 * is the character on the key, and a reader that announces it announces the right thing.
 */

import { icon, type IconName } from '../icons.ts'
import './keycap.css'

export interface KeycapSpec {
  /** Printed on the cap. Omit for an icon-only cap, which then requires `label`. */
  readonly text?: string
  /** Drawn on the cap, before any text — the way a real shift key carries both. */
  readonly icon?: IconName
  /**
   * The accessible name, required when there is no `text`. An icon is `aria-hidden` by
   * construction, so an icon-only cap with no name is a key no screen reader can offer —
   * the same rule, and the same wording, that `button()` keeps.
   */
  readonly label?: string
}

/** Build one. A bare string is the common case: what is printed on the cap, verbatim. */
export function keycap(spec: string | KeycapSpec): HTMLElement {
  const el = document.createElement('kbd')
  el.className = 'gd-keycap'

  if (typeof spec === 'string') {
    el.textContent = spec
    return el
  }
  if (!spec.text && spec.label) el.setAttribute('aria-label', spec.label)
  if (spec.icon) el.appendChild(icon(spec.icon, { size: 'var(--gd-icon-sm)' }))
  if (spec.text) {
    const words = document.createElement('span')
    words.textContent = spec.text
    el.appendChild(words)
  }
  return el
}
