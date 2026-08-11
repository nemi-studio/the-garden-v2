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

import './keycap.css'

/**
 * Build one. `label` is what is printed on the cap, verbatim — an arrow, a letter, or a
 * glyph and a word together the way a real shift key is marked.
 */
export function keycap(label: string): HTMLElement {
  const el = document.createElement('kbd')
  el.className = 'gd-keycap'
  el.textContent = label
  return el
}
