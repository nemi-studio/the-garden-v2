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

import { decodeGarden, encodeGarden, payloadFromHash, SHARE_KEY, shortIdFor, type Garden } from './world/share.ts'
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
export function showNotes(notes: readonly Note[], said?: string): void {
  const box = $('notes')
  if (!box) return

  /**
   * TWO KINDS OF SENTENCE SHARE THIS LINE, AND `said` OUTRANKS THE OTHER.
   *
   * A clamp note is the machinery reporting on itself — *the gardener's regionScale was
   * adjusted to fit this world* — and it is addressed to nobody in particular. `said` is the
   * GARDEN answering the person who just spoke to it: *purple, in this garden's plum.* When
   * both exist the second is the one that was asked for, and stacking them would bury it
   * under a maintenance message.
   *
   * The clamp note is not lost by this, it is deprioritised: it fires on its own whenever a
   * sentence landed exactly and the boundary still had to move something, which is the case
   * it was written for.
   */
  if (said) {
    box.textContent = said
    box.classList.add('on')
    setTimeout(() => box.classList.remove('on'), 9000)
    return
  }

  if (notes.length === 0) return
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
  current?: { schema: unknown; seed: string; facing?: number },
): Promise<{ result: EntryResult; changed: readonly string[]; said?: string } | { reason: GardenReason }> {
  let res: Response
  try {
    res = await fetch('/api/garden', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(
        current
          ? {
              prose,
              schema: current.schema,
              seed: current.seed,
              // WHICH WAY THEY WERE LOOKING WHEN THEY SAID IT. One number, and it is the
              // only thing about the person that leaves this machine: not where they are
              // standing, not where they have walked. `facing` resolves "behind me" into a
              // compass point the schema already has and reaches nothing else — LAWS §20's
              // corollary, and `src/world/facing.ts` is why it is a facing and not a pose.
              ...(current.facing !== undefined ? { facing: current.facing } : {}),
            }
          : { prose },
      ),
    })
  } catch {
    return { reason: { code: 'network', message: 'The gardener could not be reached.' } }
  }

  let body: {
    ok?: boolean
    schema?: unknown
    seed?: string
    changed?: readonly string[]
    said?: string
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
    // ONE CLAUSE FROM THE GARDEN, or nothing. Composed by the endpoint from a table in
    // `src/world/reach.ts` and never by the model — see `GardenOk.said`. Passed through
    // rather than interpreted: this function's job is to return a world, and this is the
    // world speaking about what it did with the sentence.
    said: typeof body.said === 'string' ? body.said : undefined,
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
 * ── THE ADDRESS BAR IS ALWAYS SHORT (Calvin, 2026-08-13) ─────────────────────
 *
 * Write the garden into the address bar as `/g/<id>`, every time it changes.
 *
 * The rule this replaces put the fragment there and left it: three hundred characters, in
 * the bar, for the whole of a visit, and a short id only if somebody pressed the share button. The
 * fragment was right about WHAT to say and wrong about how to say it — nobody wants that in
 * front of a picture, and by the time you press Copy link the tidy version arrives too late
 * to be the thing you were looking at.
 *
 * ── HOW IT IS SHORT IMMEDIATELY, WITHOUT WAITING FOR A SERVER ────────────────
 * The id is a PURE FUNCTION of the payload (`shortIdFor`), so the client already knows what
 * this garden is called before anyone has been told. The bar can therefore hold the final
 * address while the store is still being written to, and that is what removes the two
 * things a naive version would have cost:
 *
 *   · **The fragment never lingers.** It is not written and then replaced a round trip
 *     later — the short address is the first thing written.
 *   · **Nothing waits.** `history.replaceState` happens on a resolved digest, not on a
 *     network call. Play is never gated on a mint, and a mint that never lands costs the
 *     visitor nothing but a longer URL.
 *
 * ── AND IT IS NEVER A WRONG ANSWER ───────────────────────────────────────────
 * Every write is stamped with an epoch. A mint that lands after the garden has changed again
 * is DISCARDED rather than written, because the URL naming the world you were in a moment
 * ago is the failure this whole surface exists to avoid — a URL that names the old world is
 * not a stale cache, it is a wrong answer, and it would be handed out by the Share
 * button that sits ten pixels away.
 *
 * ── FAILURE IS A LONGER URL, SILENTLY ────────────────────────────────────────
 * No network, a store that is down, a rail that is out, a 500, a digest refused by an
 * insecure origin: all of them converge on the fragment, which has needed nothing from a
 * server since the day it was designed. Nothing is said about it, because a visitor is owed
 * an address that works and not a report on a subsystem they did not ask about.
 */

/** Bumped by every write. A late mint compares against it and stays quiet if it lost. */
let addressEpoch = 0
/** The mint in flight, so Share can let it settle rather than race it. */
let addressSettled: Promise<void> = Promise.resolve()

/** Where the bar currently points, as much of it as composing a new address needs. */
export interface AddressFrom {
  readonly pathname: string
  readonly search: string
}

const here = (): AddressFrom => ({ pathname: location.pathname, search: location.search })

/**
 * The address bar's own text for a garden, given the id it is known by — or `null` for "no
 * id", which is the fragment.
 *
 * A `/g/<id>` REPLACES whatever path was there, including an older `/g/<id>`, and carries no
 * fragment beside it. Two names for one garden in one URL is two answers to which garden this
 * is, and they disagree the moment anybody tends.
 */
export function addressFor(payload: string, id: string | null, from: AddressFrom = here()): string {
  // A revised fixture is now named by its saved payload. Keeping a fixture/seed/schema
  // query beside that payload would make boot's explicit-query precedence reopen the OLD
  // garden. The old vision audition is obsolete: every garden now uses painted rendering.
  const params = new URLSearchParams(from.search)
  for (const key of ['fixture', 'seed', 'schema', 'stage', 'vision']) params.delete(key)
  const search = params.size ? `?${params}` : ''
  if (id !== null) return `/g/${id}${search}`
  return `${isShortLinkPath(from.pathname) ? '/' : from.pathname}${search}#${SHARE_KEY}=${payload}`
}

/** What the mint needs from the network, injectable so the tests can drive it. */
export type Minter = (payload: string) => Promise<string | null>
/** How the address is actually written. Injectable for the same reason. */
export type BarWriter = (url: string) => void

const toTheBar: BarWriter = (url) => {
  try {
    history.replaceState(null, '', url)
  } catch {
    // A hostile or exotic embedding can refuse this. It costs the share link and nothing
    // else, so it is not worth a message — the garden is the same garden either way.
  }
}

export function writeAddress(garden: Garden, mint: Minter, bar: BarWriter = toTheBar, from?: AddressFrom): void {
  const epoch = ++addressEpoch
  const payload = encodeGarden(garden)
  // Pinned at the top, not read per write: a later `put` must compose against the bar as it
  // was when this garden arrived, or a short write would read back its own `/g/<id>` as the
  // path to build the fallback fragment on.
  const base = from ?? here()
  const put = (id: string | null): void => {
    // The garden moved on while we were away. Whatever we were about to say is about a world
    // nobody is standing in.
    if (epoch !== addressEpoch) return
    bar(addressFor(payload, id, base))
  }

  addressSettled = shortIdFor(payload)
    .then((id) => {
      // SHORT FIRST, from a hash rather than from a server.
      put(id)
      return mint(payload).then((minted) => {
        // The endpoint lengthens an id on a collision, so its answer outranks ours — both
        // name this garden, but only one of them is in the store.
        if (minted !== null && minted !== id) put(minted)
        // A mint that did not land leaves a `/g/<id>` nobody can resolve. The fragment is
        // the honest address for a garden the store has not been told about.
        else if (minted === null) put(null)
      })
    })
    // No `crypto.subtle` (an insecure origin) — there is no id to write, so write the thing
    // that never needed one. Same for a `mint` that threw rather than answering null.
    .catch(() => put(null))
}

/** Let any in-flight mint settle. Bounded by the caller — this only awaits, never starts. */
export function addressReady(): Promise<void> {
  return addressSettled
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
