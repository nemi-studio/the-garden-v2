/**
 * ENTRY — and from Phase 4 there is no entry PAGE at all.
 *
 * Phase 3B shipped a lobby: a title, a text field, a button, and a garden on the other side
 * of them. It is a good lobby and it is the wrong shape, because it puts a form between a
 * person and a place. v1's soul, restored (TENDING.md §1):
 *
 *     YOU ENTER THE GARDEN FIRST. YOU TEND IT FROM INSIDE, BY SPEAKING TO IT.
 *
 * So what is left in this file is the four things the landing page was doing that were
 * never about being a page: asking the gardener, reading a link, writing the address bar,
 * and saying who this experience is not for. The prose field became `src/bar.ts`.
 *
 * ── THE ENGINE IS CONSTRUCTED ONCE, AFTER THE WORLD EXISTS ───────────────────
 * LAWS §2 forbids a world with a history, and `setWorld` must precede `new Engine()`. So
 * the landing page holds no engine at all: the schema arrives, the world is installed,
 * and *then* the engine is built. There is no swap, no reload and no second construction —
 * which means the engine this page produces is bit-for-bit the engine a share link
 * produces, and `verify.mjs` check A is measuring the same thing on both paths.
 *
 * ── FAILURE IS HONEST AND NEVER A WRONG WORLD ────────────────────────────────
 * If the gardener cannot answer, this page SAYS SO and offers the field back. It does not
 * quietly boot the authored garden and let someone believe it is theirs.
 *
 * That is a different rule from the validator's, and the difference is worth stating: the
 * validator degrades TOWARD the shipped world because a half-legible description still
 * describes something, and this page refuses because a failed request described nothing at
 * all. Clamps are shown as what they are — the garden opens, with a quiet line naming what
 * the boundary or the floor moved.
 *
 * ── THE URL BECOMES THE GARDEN AT THE MOMENT IT OPENS ────────────────────────
 * `history.replaceState` writes the fragment as the world is installed, so the address bar
 * is already the share link before the first frame. There is no "copy link" button,
 * because a button is a second thing that can be pointing at a different world than the
 * one on screen.
 */

import { decodeGarden, fragmentFor, payloadFromHash, type Garden } from './world/share.ts'
import { validateSchema, type Issue } from './world/validation.ts'
import { applyGardenFloor, type FloorIssue } from './world/floor.ts'
import { WORLD_SEED } from './world/config'
import { FIXTURE_IDS } from './world/fixtures'

/** Everything the boundary or the floor moved, flattened to one shape for one renderer. */
export interface Note {
  readonly path: string
  readonly message: string
}

export interface EntryResult {
  readonly garden: Garden
  readonly notes: readonly Note[]
}

const $ = (id: string): HTMLElement | null => document.getElementById(id)

/** The quiet line that says what the boundary or the floor moved. Never an error, never a
 *  modal — the garden is already open behind it. */
export function showNotes(notes: readonly Note[]): void {
  const box = $('notes')
  if (!box || notes.length === 0) return
  const which = [...new Set(notes.map((n) => n.path))]
  box.textContent =
    which.length === 1
      ? `The gardener's ${which[0]} was adjusted to fit this world.`
      : `${which.length} of the gardener's choices were adjusted to fit this world: ${which.join(', ')}.`
  box.classList.add('on')
  // It goes away on its own. Nothing here is a decision anyone has to make.
  setTimeout(() => box.classList.remove('on'), 9000)
}

const asNotes = (issues: ReadonlyArray<Issue | FloorIssue>): Note[] =>
  issues.map((i) => ({ path: i.path || 'description', message: i.message }))

/**
 * Ask the gardener.
 *
 * PHASE 4: it takes the garden you are STANDING IN as well as the sentence. With one, the
 * endpoint grows a world; with both, it revises one — and what comes back is the whole
 * revised schema plus `changed`, the list of fields the sentence actually moved
 * (`src/world/patch.ts`).
 *
 * Still one call, still per revision rather than per frame, and still the only network this
 * project has.
 */
export async function askGardener(
  prose: string,
  current?: { schema: unknown; seed: string },
): Promise<{ result: EntryResult; changed: readonly string[] } | { reason: GardenReason }> {
  let res: Response
  try {
    res = await fetch('/api/garden', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(current ? { prose, schema: current.schema, seed: current.seed } : { prose }),
    })
  } catch {
    return { reason: { code: 'network', message: 'The gardener could not be reached.' } }
  }

  let body: {
    ok?: boolean
    schema?: unknown
    seed?: string
    changed?: readonly string[]
    notes?: ReadonlyArray<{ path: string; message: string }>
    reasons?: ReadonlyArray<{ code: string; message: string }>
  }
  try {
    body = await res.json()
  } catch {
    return { reason: { code: 'unreadable', message: 'The gardener answered with something unreadable.' } }
  }

  if (!res.ok || !body.ok) {
    const first = body.reasons?.[0]
    return { reason: first ?? { code: 'unknown', message: 'The gardener could not answer.' } }
  }

  // THE ANSWER IS RE-VALIDATED HERE TOO, and not because the endpoint is distrusted. It is
  // because this function has exactly one caller-visible contract — it returns a world —
  // and the only way to keep that true for a garden that arrived over a network is to run
  // it through the same boundary a link runs through. One path in, one boundary, no
  // exception for the path we happen to control.
  const v = validateSchema(body.schema)
  const f = applyGardenFloor(v.schema)
  return {
    result: {
      garden: { schema: f.schema, seed: typeof body.seed === 'string' ? body.seed : WORLD_SEED },
      notes: [...asNotes(v.issues), ...asNotes(f.issues), ...(body.notes ?? []).map((n) => ({ path: n.path, message: n.message }))],
    },
    changed: body.changed ?? [],
  }
}

export interface GardenReason {
  readonly code: string
  readonly message: string
}

/**
 * PHASE 4 · A FRESH COUNTRY PER VISIT (TENDING.md §1.1).
 *
 * The seed is chosen HERE, in the boot path, and not in world code — so LAWS §1 is
 * untouched: nothing seeded reads a random source, it reads *the seed*, which is now chosen
 * one layer further out exactly as `?seed=` has always chosen it. From the moment it is
 * picked the world is deterministic, and `writeFragment` puts it in the address bar before
 * the first frame, so the visit is shareable from its first instant.
 *
 * Eight base-32 characters: 40 bits, which is more distinct countries than anyone will ever
 * walk, and short enough that the link stays a link.
 */
export function freshSeed(): string {
  const bytes = new Uint8Array(5)
  crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += b.toString(32).padStart(2, '0')
  return out
}

/**
 * A garden from the fragment, if there is one there.
 *
 * Returns `null` for "no garden in this URL", which is the ordinary first visit. Returns a
 * failure for a link that is present and broken, because a mangled link is a thing someone
 * was handed and it deserves a sentence rather than silence.
 */
export function gardenFromHash(hash: string): { result: EntryResult } | { reason: string } | null {
  const payload = payloadFromHash(hash)
  if (payload === null) return null
  const d = decodeGarden(payload)
  if (!d.ok) return { reason: d.reason }
  const v = validateSchema(d.garden.schema)
  const f = applyGardenFloor(v.schema)
  return {
    result: {
      garden: { schema: f.schema, seed: d.garden.seed },
      notes: [...asNotes(v.issues), ...asNotes(f.issues)],
    },
  }
}

/**
 * The dev fixture switcher, behind `?dev=1`.
 *
 * What is NOT behind the flag is `?fixture=` / `?seed=` / `?schema=` themselves — every
 * tool in `tools/` passes them, and gating the PARAMETER to tidy a UI would have broken
 * every gate in the project. The flag gates the switcher, not the switch.
 */
export function installDevSwitcher(): void {
  const box = $('dev')
  if (!box) return
  box.classList.add('on')
  for (const id of FIXTURE_IDS) {
    const a = document.createElement('a')
    a.href = `?fixture=${encodeURIComponent(id)}`
    a.textContent = id
    box.appendChild(a)
  }
}

/** True for `/g/<id>` — a garden opened by short link, which is the one entry that does NOT
 *  write a fragment on arrival. See `writeFragment` for what happens the moment it changes. */
export function isShortLinkPath(pathname: string = location.pathname): boolean {
  return /^\/g\/[^/]+\/?$/.test(pathname)
}

/**
 * Write the garden into the address bar. Called as the world is installed, so the URL is the
 * share link before the first frame is drawn.
 *
 * ── AND IT ALWAYS LANDS ON `/` ───────────────────────────────────────────────
 * A short id and a fragment are two names for one garden, and a fragment write means the
 * garden just became a different one. So a write from `/g/<id>` returns the address bar to
 * `/#g=…`, dropping the id rather than sitting beside it.
 *
 * The alternative was to leave `/g/<id>#g=<new>` in the bar, and it is worse in the exact
 * way that matters: the id would still resolve, still to the garden as it WAS, so the URL
 * would carry two answers to "which garden is this" and they would disagree the moment
 * anybody tended. A URL that names the old world is not a stale cache, it is a wrong
 * answer, and it would be handed out by the Copy link button that sits ten pixels away.
 *
 * Nothing is lost by dropping it. The id was minted from a payload, so it is still valid,
 * still resolves, and can still be re-minted for the new garden the next time Copy link is
 * pressed — which is exactly what happens.
 */
export function writeFragment(garden: Garden): void {
  try {
    const path = isShortLinkPath() ? '/' : location.pathname
    history.replaceState(null, '', `${path}${location.search}${fragmentFor(garden)}`)
  } catch {
    // A hostile or exotic embedding can refuse this. It costs the share link and nothing
    // else, so it is not worth a message — the garden is the same garden either way.
  }
}

/**
 * Desktop-first; phones get the plain message. v1's pattern.
 *
 * Coarse pointer AND a narrow viewport: a touchscreen laptop is not a phone, and a narrow
 * desktop window is someone resizing rather than someone on a train. A first-person walk
 * with WASD on a six-inch screen is not a smaller version of this experience, it is a
 * worse one, and saying so is more respectful than shipping it.
 */
export function isTooSmall(): boolean {
  const coarse = matchMedia('(pointer: coarse)').matches
  const narrow = Math.min(window.innerWidth, window.innerHeight) < 520
  return coarse && narrow
}

export const SMALL_SCREEN_MESSAGE =
  'This garden is walked with a keyboard.\n\n' +
  'It needs a desktop or a laptop — WASD to walk, the mouse to look around,\n' +
  'and about thirteen minutes for the dusk to become night.\n\n' +
  'Come back from one of those.'
