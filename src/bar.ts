/**
 * THE BAR, IN THIS PRODUCT'S WORDS.
 *
 * The control itself is `src/ui/components/bar.ts` — a pill, a line, a mark that opens a
 * menu, and the pointer-lock discipline that keeps typing from walking the witness into a
 * tree. None of that knows what a garden is, which is the point.
 *
 * What is left here is the vocabulary: the sentences someone might say to a garden, the
 * gardener's failure codes in the bar's voice, and the one place the control is mounted.
 * A wiring file, and it is short on purpose.
 */

// The foundation first: this module is an entry point into the design system, and a
// component pulled in without its tokens renders as unstyled text on a black screen.
import './ui/foundation.ts'
import { bar, type BarHandle } from './ui/components/bar.ts'
import type { MenuEntry } from './ui/components/menu.ts'
import { gardenSuggestions } from './gardenSuggestions'
import { world } from './world/garden'

/** The resting line. What the garden asks of you before it has asked anything else. */
const PLACEHOLDER = 'Plant something…'

/**
 * The suggestions, in the imperative of a gardener.
 *
 * Not a feature list and not a syntax. Every one of them is a sentence someone might say out
 * loud standing in a night garden, and between them they cover the four kinds of thing a
 * revision can be: how much grows, what colour it is, how thick the air is, and where the
 * light is.
 *
 * Set in sentence case — capital first, no full stop. All-lower-case reads as a command
 * line, and the one thing this bar must never look like is a command line.
 */
// gardenSuggestions owns the words and omits requests this garden already fulfils.

export interface BarHandlers {
  /** Something was said. Resolve when the world has answered — the bar stays in its
   *  considering state until then, and the RESULT decides what it does next. */
  readonly onSay: (said: string) => Promise<{ ok: boolean; reason?: string }>
  /** The bar was dismissed, or its menu closed. Hand the pointer back to the walk. */
  readonly onDismiss?: () => void
  readonly onTogglePause?: () => boolean
  readonly facing?: () => number | undefined
  /** The garden's own name, and what its menu offers. Re-supplied through `setMenu` when
   *  the garden is renamed by being tended. */
  readonly menu: { readonly label: string; readonly entries: readonly MenuEntry[] }
}

/**
 * Wire the bar and put it on the page.
 *
 * Returns the two pieces of external state: garden menu and walk transport. Typing,
 * focus and the request lifecycle stay inside the component and its handlers.
 */
export function installBar(handlers: BarHandlers): Pick<BarHandle, 'setMenu' | 'setPaused'> {
  const handle = bar({
    placeholder: PLACEHOLDER,
    suggestions: () => gardenSuggestions(world().schema, handlers.facing?.()),
    menu: handlers.menu,
    // Matched to `MAX_PROSE_CHARS` in `api/garden.ts`: the field should refuse what the
    // endpoint would refuse, at the moment it is typed rather than after a round trip.
    maxLength: 1000,
    onSay: handlers.onSay,
    onDismiss: handlers.onDismiss,
    onTogglePause: handlers.onTogglePause,
  })
  document.body.appendChild(handle.el)
  return { setMenu: handle.setMenu, setPaused: handle.setPaused }
}

/** The gardener's failure codes, in the bar's voice. Phase 3B's map, plus the rails. */
export const SAID: Readonly<Record<string, string>> = {
  'no-key': 'This garden has no gardener configured yet.',
  'empty-prose': 'Say something about the garden.',
  'prose-too-long': 'That is longer than a sentence about a garden needs to be.',
  'rate-limited': 'Too many changes at once. Wait a minute and try again.',
  busy: 'The gardener is busy. Try again in a moment.',
  refused: 'The gardener would not do that. Try describing the garden.',
  'refused-schema': 'What came back was not a garden this world can grow.',
  'upstream-busy': 'The gardener is busy. Try again in a moment.',
  'upstream-timeout': 'The gardener took too long to answer.',
  'upstream-unreachable': 'The gardener could not be reached.',
  'answer-truncated': 'The gardener ran out of room mid-answer.',
  network: 'The gardener could not be reached.',
  // ── the rails (GARDENER.md §7) ──
  //
  // These two are not failures and they must not sound like failures. Nothing is broken,
  // nothing was lost, and the garden you are standing in is entirely unaffected — the only
  // thing that has stopped is the ability to ask for a NEW one. The sentence says that in
  // the world's own voice and then says what you can still do, because a decline that
  // leaves someone with nothing to do next is a decline that reads as an error.
  resting: 'The gardener is resting; your garden is still yours to walk and share.',
  'daily-rest': 'The gardener is resting; your garden is still yours to walk and share.',
}
