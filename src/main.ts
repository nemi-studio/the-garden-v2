/**
 * Boot. Choose the world → GPU gate → engine → debug API → driver.
 *
 * `?harness=1` boots PAUSED with the rAF driver detached, so zero frames render before the
 * harness has set a pose. That is the whole determinism protocol: the engine simply does
 * not have a wall clock attached unless someone plugs one in.
 *
 * `?dpr=N` pins the device pixel ratio (the harness always does).
 *
 * PHASE 3A added one step BEFORE the engine exists: choosing the world. `selectWorld` reads
 * `?fixture=`, `?seed=` and `?schema=` and installs the result, because capacities, seeds,
 * the anchor table and the sky endpoints are all read at construction and this engine has
 * no swap-the-world-in-flight path by design — a world that could be replaced mid-run would
 * be a world with a history (LAWS §2).
 *
 * ── PHASE 3B ADDED TWO MORE WAYS TO NAME A WORLD, AND ONE RULE OVER ALL OF THEM ──
 *
 *   `/#g=…`  a share link. The garden travelled in the fragment; nothing is fetched.
 *   `/`      the entry experience: a prose field, one call to the gardener, then a world.
 *
 * The rule is LAWS §11's, unchanged and now load-bearing in a second way:
 *
 *     THE ENTRY EXPERIENCE APPEARS ONLY WHEN THE URL SAYS NOTHING AT ALL.
 *
 * `?fixture=`, `?seed=`, `?schema=` and `#g=` all NAME a world and all go straight to it.
 * `?harness=1` names none — it is a rendering contract — so `?harness=1&dpr=2`, the string
 * every gate has used since Phase 1, boots the shipped garden character for character as
 * before, and `?harness=1#g=…` boots the link's. See the precedence block below, which is
 * where getting this wrong cost a million pixels.
 *
 * That ordering is why the entry experience cost the gates nothing: the harness never
 * types a URL that could reach it.
 *
 * ── AND THE ENGINE IS STILL BUILT EXACTLY ONCE ───────────────────────────────
 * On the entry path the engine is not constructed until the gardener has answered and the
 * world is installed. There is no engine behind the landing page waiting to be re-pointed,
 * because a world that could be replaced would be a world with a history — and the whole
 * of §2 rests on there not being one.
 */

import { Engine } from './engine'
import { checkWebGPU, showGate } from './engine/gpu'
import { GARDEN_VERSION, installDebugApi, type GardenDebugApi } from './debug'
import { setWorld, world, worldFor } from './world/garden'
import { validateSchema } from './world/validation'
import { drawSeed, wakingPose } from './world/spawn'
import { applyGardenFloor } from './world/floor'
import { facingOfPose } from './world/facing'
import { formatIssues, selectWorld, type Selection } from './world/fixtures'
import { SWATCH_ID, swatchWorld } from './world/swatch'
import { payloadFromHash, type Garden } from './world/share'
import {
  SMALL_SCREEN_MESSAGE,
  askGardener,
  freshSeed,
  gardenFromHash,
  installDevSwitcher,
  isShortLinkPath,
  isTooSmall,
  showNotes,
  writeAddress,
  addressReady,
  type EntryResult,
} from './entry'
import { installBar, SAID } from './bar'
// The product, built from the design system (DESIGN.md). Imported directly rather than
// through the barrel, so the bundle carries the components these surfaces compose and not
// the ones they do not.
import { welcome } from './ui/surfaces/welcome.ts'
import { exportPanel } from './ui/surfaces/exportPanel.ts'
import { toast } from './ui/components/toast.ts'
import type { MenuEntry } from './ui/components/menu.ts'
import { still } from './export/still.ts'
import { field } from './export/field.ts'
import { film } from './export/film.ts'
import { plate } from './export/plate.ts'
import type { Provenance } from './export/sheet.ts'
import { ENTRY_SCHEMA } from './world/schema'
import type { Issue } from './world/validation'
import { installAnalytics, track } from './analytics.ts'

const params = new URLSearchParams(location.search)
const harness = params.get('harness') === '1'
// The profiler needs the world booted headless-clean but with the WALL CLOCK ATTACHED —
// it measures real frame cost on a real GPU, which is the one job the fixed-step pump
// cannot do.
const realtime = params.get('realtime') === '1'
const dev = params.get('dev') === '1'
const dprParam = params.get('dpr')
const dpr = dprParam ? Number(dprParam) : Math.min(window.devicePixelRatio || 1, 2)

/**
 * WHO NAMES THE WORLD, and in what order.
 *
 * The first version of this got it wrong in a way worth keeping, because the gate caught it
 * and the diagnosis is the interesting part. It read `harness || fixture || seed || schema`
 * as "the URL names a world", which quietly made `?harness=1#g=…` boot the SHIPPED garden
 * while claiming to boot the link's — `tools/gardens.mjs` reported a million pixels of
 * difference between a garden and its own share link, and the codec was innocent.
 *
 * The mistake was conflating two different things the URL says. `?harness=1` is a
 * RENDERING CONTRACT (boot paused, detach the driver); `?fixture=` / `?seed=` / `?schema=`
 * and `#g=` are WORLD NAMES. They are orthogonal, and the harness has always been able to
 * combine them — `?harness=1&fixture=minimal` boots minimal. A fragment is a world name
 * like any other and gets the same treatment.
 *
 * So the precedence is: a query parameter names a world; failing that, a fragment does;
 * failing both, the harness asks for the shipped one and everybody else gets the field.
 * LAWS §11 is untouched and now sharper — `?harness=1&dpr=2` carries no world name at all,
 * so it boots exactly what it booted in Phase 1, character for character.
 */
const hashPayload = payloadFromHash(location.hash)
const namedByQuery = params.has('fixture') || params.has('seed') || params.has('schema')
const named = namedByQuery || (harness && hashPayload === null)

// The page view's redaction hook, installed at module scope so it is in place before the
// deferred analytics script can drain its queue and send one. A no-op under `?harness=1`,
// and a no-op anywhere the script never arrives. See `analytics.ts`.
installAnalytics()

/** Build a `Selection` for a world that came from a link or from the gardener. The debug
 *  API and the HUD both read one, and there is no reason for them to learn that a garden
 *  can arrive by a second route. */
function selectionFor(r: EntryResult, from: string): Selection {
  const issues: Issue[] = r.notes.map((n) => ({
    path: n.path,
    kind: 'range',
    severity: 'warn',
    message: n.message,
  }))
  return {
    // A garden that arrived by link or by sentence has no written-down waking place, so it
    // gets the ENTRY POSE — one composed place, one direction, every time (`world/spawn.ts`).
    // That is also what makes a link honest: the person you hand it to stands where you
    // stood and looks the way you looked, rather than being re-probed into a different frame
    // of the same world.
    world: worldFor(r.garden.schema, r.garden.seed, wakingPose(r.garden.seed, undefined)),
    fixture: r.garden.schema.id || from,
    issues,
    ok: true,
  }
}

function report(selection: Selection): void {
  if (!selection.issues.length) return
  console.warn(
    `[garden] "${selection.fixture}" — ${selection.issues.length} schema issue(s)${selection.ok ? '' : ', REFUSED'}\n` +
      formatIssues(selection.issues),
  )
}

/**
 * THE DIRECT PATH — Phase 3A's, unchanged.
 *
 * Done at module scope rather than inside `boot()` so that nothing — not even the GPU
 * gate's failure path — can construct a world-reading object first. That was true before
 * this lane and it is still true; the entry path simply does not take it.
 */
/**
 * `?stage=` — A WORLD NAME THAT IS NOT A GARDEN (the paint-proofing lane).
 *
 * It sits FIRST in the precedence, above `?fixture=` and above the fragment, for the same
 * reason the block above sorts world names from rendering contracts: a stage is the most
 * specific thing a URL can say about what to build, and a caller who typed one has not asked
 * for a fallback. It is never the default and nothing reaches it by accident, so every tool
 * and every gate that predates this lane boots exactly what it booted before.
 *
 * The stage is deliberately NOT routed through `selectWorld`: it is not in `FIXTURES`, it is
 * not part of the corpus, and putting it there would make it a seventh thing every gate had
 * to have an opinion about. See `world/swatch.ts`.
 */
const stage = params.get('stage')

let selection: Selection | null = null
if (stage === SWATCH_ID) {
  selection = { world: swatchWorld(), fixture: SWATCH_ID, issues: [], ok: true }
  setWorld(selection.world)
} else if (stage) {
  console.warn(`[garden] unknown stage "${stage}" — the only stage is "${SWATCH_ID}". Ignored.`)
}

if (!selection && named) {
  selection = selectWorld(location.search)
  setWorld(selection.world)
  report(selection)
}

/** Build the engine on a world that is already installed. The only place `new Engine()`
 *  is reached from, on either path. */
async function grow(sel: Selection): Promise<{ engine: Engine; api: GardenDebugApi } | null> {
  const canvas = document.createElement('canvas')
  // Dialogs hand focus back here without adding another stop to the Tab sequence.
  canvas.tabIndex = -1
  canvas.classList.add('garden-world')
  document.body.insertBefore(canvas, document.getElementById('gate'))

  let engine: Engine
  try {
    engine = await Engine.create(canvas, dpr)
  } catch (e) {
    showGate(`The renderer would not start:\n\n${(e as Error).message}`)
    return null
  }

  let markReady = (): void => {}
  const ready = new Promise<void>((res) => {
    markReady = res
  })
  const api = installDebugApi(engine, ready, sel)

  window.addEventListener('resize', () => engine.resize())

  // ── THE HUD RETIRES FROM THE AUDIENCE, NOT FROM THE CREW ───────────────────
  //
  // Build, seed, pose, pole, marks, cpu and the controls line are crew instruments: they
  // are what you read while you are making the thing, and they are noise stencilled over
  // the picture for everybody else. So the readout is unchanged and its door is now
  // explicit — `?dev=1`, the flag that already opens the fixture switcher.
  //
  // `&& !harness` and not merely `dev`, so no combination of flags can put text in a
  // captured frame. It also costs the harness nothing to have changed: `?harness=1`
  // already hid the HUD, no tool in `tools/` reads `#hud` (they read `window.__garden`),
  // and the timer below never ran under the harness anyway.
  const hud = document.getElementById('hud')
  const showHud = dev && !harness
  if (!showHud) hud?.classList.add('hidden')

  if (harness) {
    if (realtime) {
      engine.start()
    } else {
      // Paused, driverless. Nothing renders until __garden.step() says so.
      engine.paused = true
      engine.step(1)
      await engine.settle()
    }
  } else {
    engine.start()
    // The timer exists only when something is going to read it. A 4 Hz interval writing
    // `textContent` into a hidden node is work every visitor would pay for and none of
    // them would see.
    if (showHud && hud) {
      setInterval(() => {
        const p = engine.rig.getPose()
        const h = engine.world.poles.primary.distance
        const tl = engine.world.timeline
        const st = engine.world.stats()
        hud.textContent =
          // The RESOLVED world's seed, not the module constant. Phase 4 gives every visit its
          // own country, and a HUD that reported the shipped seed on all of them would be a
          // second source of truth for the one thing a garden cannot be shared without.
          `${GARDEN_VERSION}  ${sel.fixture}  seed "${engine.world.seedOf()}"\n` +
          `${p.mode}  x ${p.position[0].toFixed(1)}  y ${p.position[1].toFixed(2)}  z ${p.position[2].toFixed(1)}\n` +
          `pole ${h.toFixed(0)}u   dusk ${(tl.phase * 100).toFixed(0)}%  t ${tl.t.toFixed(0)}s\n` +
          `${(st.groundMarks + st.floraMarks).toLocaleString()} marks   ${engine.lastFrameMs.toFixed(1)} ms cpu\n` +
          (engine.rig.pointerLocked || engine.rig.mode !== 'fp'
            ? 'WASD + shift · O orbit'
            : 'click to look around · WASD + shift · O orbit')
      }, 250)
    }
  }

  markReady()
  return { engine, api }
}

/**
 * Hide the entry chrome without removing it — a failed gardener call has to be able to put
 * the field back, and a removed node cannot.
 *
 * `instant` is not a preference. The fade is a HANDOVER: the chrome recedes and the world
 * is already there behind it, and that only means anything to someone who just typed a
 * sentence. A URL that named a world had no landing moment to recede from, so it gets none
 * — which also keeps a transitioning overlay off the page for the whole of a harness run,
 * where `?harness=1` is meant to produce a frame and nothing else.
 */
function dismissEntry({ instant = false } = {}): void {
  const entry = document.getElementById('entry')
  if (!entry) return
  if (instant) {
    entry.style.display = 'none'
    return
  }
  entry.classList.add('gone')
  // Only after the fade, or the browser skips the transition it was mid-way through.
  setTimeout(() => {
    if (entry.classList.contains('gone')) entry.style.display = 'none'
  }, 1400)
}

/**
 * THE FIRST GARDEN OF A VISIT.
 *
 * The default schema — the world as shipped — on a FRESH SEED. Yours from the first moment,
 * on a piece of country nobody else has walked, and in the address bar before the first
 * frame so it is shareable from its first instant (TENDING.md §1.1).
 *
 * ── THE SEED IS DRAWN UNTIL IT PLANTS SOMETHING WHERE YOU WAKE ───────────────
 * Phase 4 answered "a fresh country might be bare underfoot" by moving the witness
 * (`probeSpawn`). The entry pose retires that answer, because a pose that is a COMPOSITION
 * cannot be moved to find grass and still be the composition. So the same floor is met from
 * the other end: draw, ask `plantsAGarden`, and keep drawing if the answer is no.
 *
 * This stays inside LAWS §1 for the reason `freshSeed` already did. Nothing seeded reads a
 * random source; world code reads *the seed*. Which seed the boot path hands it was always
 * this layer's business, and it has simply stopped being the first one it thought of.
 */
function firstGarden(): EntryResult {
  const f = applyGardenFloor(validateSchema(ENTRY_SCHEMA).schema)
  return { garden: { schema: f.schema, seed: drawSeed(f.schema, freshSeed) }, notes: [] }
}

/**
 * SPEAKING TO THE GARDEN. The one flow this lane exists for.
 *
 * The order is the design (TENDING.md §3): the world holds its breath FIRST, before the
 * request goes out, so the wait belongs to the garden rather than to the network. Then the
 * answer lands and the same breath goes out as the growth wave — one gesture in two halves.
 */
function tending(
  api: GardenDebugApi,
  renameMenu: () => void,
): (said: string) => Promise<{ ok: boolean; reason?: string }> {
  return async (said) => {
    api.consider()
    // READ BEFORE THE CALL GOES OUT, not after it lands. "Behind me" means behind where they
    // were standing when they said it, and a seven-second answer is long enough to have
    // turned around in — so the facing is captured with the sentence, exactly as the schema
    // and the seed are.
    const pose = api.getPose()
    const current = {
      schema: world().schema,
      seed: world().seed,
      facing: facingOfPose(pose.position, pose.target),
    }
    const answer = await askGardener(said, current)

    if ('reason' in answer) {
      api.abandonConsider()
      return { ok: false, reason: SAID[answer.reason.code] ?? answer.reason.message }
    }

    // THE ADDRESS BAR IS THE LATEST STATE, from the instant the answer lands — before the
    // transition has drawn a frame of it. A link handed out mid-transition is a link to the
    // garden that is arriving, which is the only garden it could honestly be.
    //
    // It does not block the transition and it must not: `writeAddress` returns immediately,
    // puts `/g/<id>` in the bar off a hash, and mints in the background (`entry.ts`). The
    // growth wave below starts on the same tick it always did.
    currentGarden = answer.result.garden
    writeAddress(currentGarden, shortLinkIdFor)
    api.tend(answer.result.garden.schema)
    showNotes(answer.result.notes, answer.said)
    // WHAT WAS SAID, KEPT — this is the sentence that goes at the top of every print. Only
    // recorded on success, so a print never carries a sentence the garden did not take.
    lastSaid = said
    // The garden may have been renamed by that sentence, and its name is the menu's header.
    renameMenu()

    /**
     * GROWN ONCE, TENDED AFTERWARDS — and the distinction is made here because it exists
     * nowhere else.
     *
     * At the wire there is no grow: this is the only call site of `askGardener` and it
     * always sends the current schema, so `api/garden.ts` takes its tend branch every time.
     * The endpoint's `grow` path is Phase 3B's and no client reaches it any more.
     *
     * What a person does is still two different things, though, and the first one is the
     * one worth counting: arriving in a world nobody walked and turning it into theirs.
     * Every sentence after that is tending a garden they already have. So the FIRST
     * successful sentence of a visit is `garden grown` and the rest are `tend` — a fact
     * about the visit, held in the same module state `lastSaid` is, and never sent.
     *
     * Neither event carries a property. The count is the datum; what was said is not
     * telemetry (`analytics.ts`).
     */
    track(grownThisVisit ? 'tend' : 'garden grown')
    grownThisVisit = true
    return { ok: true }
  }
}

/** Whether this visit has already had a sentence land. See `track` above — it is the only
 *  thing that tells `garden grown` from `tend`, and it never leaves the browser. */
let grownThisVisit = false

/**
 * THE LAST THING SAID TO THIS GARDEN — the prose that becomes a print's title.
 *
 * Module state, and it is the only mutable thing in this file, so it is worth saying what it
 * is not: it is not world state and nothing renders from it. LAWS §2 forbids the WORLD having
 * a history; a print is a document about a world and is allowed to remember how it was asked
 * for. Null on a garden that arrived by link — nobody typed anything, and `sheet.ts` promotes
 * the garden's own name to the title in that case.
 */
let lastSaid: string | null = null

/**
 * THE GARDEN AS A SHAREABLE PAIR — `(schema, seed)`, which is the only thing an address can
 * be made out of.
 *
 * Module state for the same reason `lastSaid` is, and with the same disclaimer: nothing
 * renders from it. `world()` holds the RESOLVED world and is the source of truth for the
 * picture; this holds the two values the codec takes, which is what `writeAddress` and
 * `copyLink` need and what `world()` cannot hand back unresolved.
 *
 * It exists because the address bar no longer carries the garden on a fresh visit. When the
 * URL was always the fragment, "what garden is this" could be read out of `location.hash`;
 * now the bar may be bare, and reading the answer out of it would give `null` for a world
 * somebody is standing in.
 */
let currentGarden: Garden | null = null

/** Where a print comes from, read at the moment it is pulled and never cached: the garden's
 *  name changes when it is tended, and a print pulled after that must carry the new one. */
function provenance(): Provenance {
  const w = world()
  return { sentence: lastSaid, title: w.schema.title, seed: w.seed }
}

/**
 * How long a mint may take before it is abandoned and the fragment is written instead.
 *
 * It was once "how long Copy link will wait under somebody's finger", and 1.2 s was chosen
 * against that feeling. The mint is off the critical path now — nobody is watching it, the
 * address bar is already short, and the only thing that expires is the chance to make the id
 * resolvable. So it is longer: a slow store is worth waiting out when the wait costs nobody
 * anything, and a wedged one still gives up while the visitor is on the same garden.
 */
const MINT_TIMEOUT_MS = 4_000

/**
 * A SHORT ID FOR THIS GARDEN, or null if anything at all goes wrong.
 *
 * Null is a first-class answer here, not an error path. Every failure — no network, a store
 * that is down, a rail that is out, a 500, a timeout, a malformed reply — converges on the
 * same one, because the caller's response to all of them is identical and correct: fall back
 * to the fragment, which has needed nothing from a server since the day it was designed.
 *
 * That is why nothing in here throws, logs or toasts. A visitor is owed an address that
 * works, not an explanation of a subsystem they did not ask about.
 *
 * It returns the ID rather than a URL, because the address bar composes the URL and there
 * should be one place that knows how (`addressFor`).
 */
async function shortLinkIdFor(payload: string): Promise<string | null> {
  try {
    const r = await fetch('/api/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ payload }),
      signal: AbortSignal.timeout(MINT_TIMEOUT_MS),
    })
    if (!r.ok) return null
    const body = (await r.json()) as { ok?: boolean; id?: unknown }
    if (body.ok !== true || typeof body.id !== 'string' || body.id === '') return null
    return body.id
  } catch {
    return null
  }
}

/**
 * THE GARDEN BEHIND A SHORT LINK, or a sentence saying why there is not one.
 *
 * The payload arrives from `/api/link` and goes straight into `gardenFromHash` — the same
 * decoder, the same boundary, the same floor a fragment visit goes through, because it is
 * handed the same string wrapped in the same `#g=`. Nothing here inspects the payload; the
 * one job is to fetch it and let the existing path do what it already does.
 *
 * The two failures are told apart because they ask different things of the reader. A 404 is
 * final — that link never named a garden, or no longer does — and anything else is the shed
 * being locked right now, which is worth trying again.
 */
async function gardenFromShortLink(pathname: string): Promise<{ result: EntryResult } | { reason: string }> {
  const id = pathname.replace(/^\/g\//, '').replace(/\/$/, '')
  let r: Response
  try {
    r = await fetch(`/api/link?id=${encodeURIComponent(id)}`, { headers: { accept: 'application/json' } })
  } catch {
    return {
      reason:
        'That link could not be opened just now.\n\n' +
        'The garden it points to is fine — this is the lookup, not the world.\n' +
        'Try again in a moment.',
    }
  }
  if (r.status === 404) {
    return {
      reason:
        'No garden lives at that link.\n\n' +
        'A garden gets a short link when it is grown or changed. This one was never\n' +
        'made, or was copied down wrong.',
    }
  }
  if (!r.ok) {
    return {
      reason:
        'That link could not be opened just now.\n\n' +
        'The garden it points to is fine — this is the lookup, not the world.\n' +
        'Try again in a moment.',
    }
  }

  let payload: unknown
  try {
    payload = ((await r.json()) as { payload?: unknown }).payload
  } catch {
    payload = undefined
  }
  if (typeof payload !== 'string' || payload === '') {
    return { reason: 'That link could not be opened just now.\n\nThe answer from the lookup was not a garden.' }
  }

  const from = gardenFromHash(`#g=${payload}`)
  if (from === null) return { reason: 'That link could not be opened just now.' }
  return from
}

/**
 * COPY LINK — whatever the address bar holds, which is already the right answer.
 *
 * This function used to be the ONLY place a short link was made: it minted, and preferred the
 * result over `location.href`. That made it the one place two answers to "which garden is
 * this" could disagree, and it made the tidy link something you had to press a button to
 * find out about.
 *
 * Since the bar is always short (`writeAddress`), there is nothing left to prefer. The bar is
 * the garden's address, Share copies it, and the two cannot drift because there is only
 * one of them.
 *
 * ── THE TWO CASES IT STILL HAS TO HANDLE ─────────────────────────────────────
 *   · **A mint in flight.** The bar may hold a `/g/<id>` whose row is still being written, or
 *     be a moment away from falling back to the fragment. `addressReady()` lets that settle
 *     rather than racing it — bounded, because the mint that started it carries its own
 *     timeout, so this can only wait as long as that already allowed.
 *   · **A bare bar on a fresh visit.** Nothing has changed yet, so nothing has been written
 *     and `location.href` is `garden.nemi.studio`, which is a lovely address and not this
 *     garden. So the payload comes from the WORLD rather than from the URL, and the garden
 *     gets written into the bar on the way past — pressing Share is a moment where being
 *     handed a nameless URL would be indefensible.
 *
 * The privacy trade is real and is stated where it belongs — `api/link.ts` and GARDENER.md
 * §1.0, which now says *per change* rather than *per share*, because that is what happens.
 */
async function copyLink(): Promise<void> {
  // A fresh visit that has changed nothing has no address yet. Give it one.
  if (payloadFromHash(location.hash) === null && !isShortLinkPath() && currentGarden) {
    writeAddress(currentGarden, shortLinkIdFor)
  }
  await addressReady()

  try {
    await navigator.clipboard.writeText(location.href)
    // Counted where the clipboard SUCCEEDED, not where the button was pressed: a share is a
    // link that left, and a refused clipboard is a link that did not.
    track('share')
    toast({ text: 'Link copied. The whole garden travels in it.', tone: 'positive' })
  } catch {
    // Denied permission, or an insecure origin. The link is still in the address bar and
    // still correct, so the honest thing is to say where it is rather than to fail.
    toast({ text: 'The clipboard was refused. The link is in the address bar.', tone: 'negative' })
  }
}

/**
 * NEW GARDEN — a fresh seed and the default schema, by way of a cold boot.
 *
 * It is a NAVIGATION and not a swap, and that is LAWS §2 rather than laziness: capacities,
 * seeds, the anchor table and the sky endpoints are all read at construction, so a world
 * that could be replaced in flight would be a world with a history. `boot()` already grows a
 * fresh garden for a URL that says nothing (see the bottom of this file), so dropping the
 * fragment and reloading reaches that path exactly — the same path a first visit takes, with
 * nothing special about it.
 *
 * ── THE OLD GARDEN'S LINK KEEPS WORKING FOREVER ──────────────────────────────
 * Nothing is deleted here because nothing was ever stored. A garden IS its link: the schema
 * and the seed travel in the fragment and render with no network at all (GARDENER.md §0). A
 * link handed out before this button was pressed opens the same garden afterwards, on any
 * machine, for as long as the page is served — and that is a property of the codec, not a
 * promise this function has to keep.
 *
 * `replaceState` rather than `assign`, so the garden being left does not become a history
 * entry that Back would return to — the link is the way back, and it is the only one that
 * works from somebody else's browser.
 */
function newGarden(): void {
  try {
    history.replaceState(null, '', `${location.pathname}${location.search}`)
  } catch {
    // A hostile embedding can refuse this; the reload below still lands somewhere sane.
  }
  location.reload()
}

/**
 * HAND THE GARDEN TO A PERSON — the bar, and on a first visit the welcome.
 *
 * One function rather than the three copies of `installBar` this replaced, because the
 * predicate is subtle and was worth stating once: `!harness` is not "not a test", it is
 * LAWS §11's rendering contract, the one flag that says NOBODY IS DRIVING. Everything a
 * person is offered hangs off it. It matters most for the welcome, which is a dialog: a
 * dialog in a captured frame would be a catastrophe, and the guard that prevents it should
 * not be a line anyone has to remember to copy.
 *
 * The welcome's copy names the bar, so the two arriving together is also a correctness
 * property — a welcome without a bar would be telling you about something that is not there.
 */
function handOver(grown: { engine: Engine; api: GardenDebugApi }): void {
  if (harness) return
  const { engine } = grown

  // ── the three prints ──────────────────────────────────────────────────────
  //
  // The panel receives the existing producers' bytes, plus any device limitation. It
  // presents those bytes as artwork and owns the later download; makers do not save files.
  const prints = exportPanel({
    still: async (options) => {
      const print = await still(engine, provenance(), options)
      // The device's texture ceiling can refuse the multiplier that was chosen (see
      // `frame.ts`). Saying so is the difference between a smaller print and a wrong one.
      const asked = options.scale
      const got = Math.round(print.scale * 100) / 100
      return { print, note: got < asked - 0.01
        ? `This display could not hold ${asked}×. Made at ${got}×.`
        : undefined }
    },
    plate: async (options) => {
      return { print: await plate(engine, provenance(), options) }
    },
    field: async (options) => {
      return { print: await field(engine, provenance(), options) }
    },
    /**
     * A FILM TAKES AS LONG AS IT IS LONG, and that is the one export where the panel's quiet
     * line has something worth saying. It reports the length it got and, when the machine
     * could not keep up, how far behind it fell — because a film that quietly ran slow is a
     * film somebody would only discover was wrong after sharing it.
     */
    film: async (options, signal, progress) => {
      const made = await film(engine, provenance(), options, progress, signal)
      const size = `${made.width} × ${made.height}, ${(made.blob.size / 1024 / 1024).toFixed(1)} MB`
      return { print: made, note: made.late > 0
        ? `Downloaded ${made.seconds}s (${size}). This display could not hold 30 fps — ${made.late} of ${made.frames} frames ran long.`
        : `Downloaded ${made.seconds}s at 30 fps (${size}).` }
    },
    onDownload: kind => track('export', { kind }),
    onClose: () => engine.canvas.focus(),
  })

  // ── the bar, and the garden's own menu behind its mark ────────────────────
  //
  // The header is the garden's NAME, so the menu has to be rebuilt when the garden is
  // renamed — which happens whenever it is tended. `setMenu` is the whole reason the bar
  // returns a handle at all.
  let bar: ReturnType<typeof installBar> | null = null
  const takeWalk = (): void => {
    engine.takeWalk()
    bar?.setPaused(false)
    engine.canvas.focus()
  }
  // ACTIONS AND NOTHING ELSE. The garden's name used to head this list; it is a sentence, it
  // needed truncating to stop it setting the menu's width, and it was the one row here that
  // was not a thing you could do. The name still reaches a screen reader as the menu's
  // accessible label, which is where a name belongs.
  const menuFor = (): readonly MenuEntry[] => [
    { text: 'Take a walk', icon: 'play', onSelect: takeWalk },
    { text: 'Share', icon: 'share', onSelect: () => void copyLink() },
    { text: 'Export', icon: 'download', onSelect: () => prints.open() },
    { text: 'New garden', icon: 'rotate-ccw', onSelect: newGarden },
  ]
  const rename = (): void => bar?.setMenu(world().schema.title, menuFor())

  bar = installBar({
    onSay: tending(grown.api, rename),
    facing: () => {
      const pose = grown.api.getPose()
      return facingOfPose(pose.position, pose.target)
    },
    onTogglePause: () => engine.toggleWalkPause(),
    onDismiss: () => engine.canvas.focus(),
    menu: { label: world().schema.title, entries: menuFor() },
  })
  bar.setPaused(true, false)

  // `?dev=1` sees it every time. It is the one surface in the product that is designed to
  // happen once, which makes it the one surface that is otherwise impossible to look at
  // twice without clearing site data.
  // A click or movement key gives the walk back without moving the witness elsewhere.
  engine.canvas.addEventListener('click', () => {
    if (!engine.walk) return
    engine.leaveWalk()
    bar?.setPaused(true, false)
    takePointer(engine.canvas)
  })
  window.addEventListener('keydown', (event) => {
    if ((event.target as HTMLElement)?.closest?.('input, textarea, button, dialog[open]')) return
    if (/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(event.code)) {
      engine.leaveWalk()
      bar?.setPaused(true, false)
    }
  })
  welcome({ force: dev, onEnter: () => takePointer(engine.canvas), onWalk: takeWalk })
}

/**
 * THE HANDOVER ITSELF. Runs inside the gesture that dismissed the welcome, which is what
 * makes the lock request legal — a browser grants one only under user activation.
 *
 * It is a REQUEST and it is allowed to be refused: the browser declines if the document
 * lost activation, and some declines arrive as a rejected promise rather than a throw. Both
 * are fine and neither is worth a word to the visitor — a refused lock leaves you looking
 * at the garden with the cursor visible, and one click on it does what this was going to do.
 * What must not happen is an unhandled rejection on the way into someone's first garden.
 */
function takePointer(canvas: HTMLCanvasElement): void {
  canvas.focus()
  try {
    void Promise.resolve(canvas.requestPointerLock()).catch(() => {})
  } catch {
    // Same outcome as a rejection, by a different route. Same non-response.
  }
}

async function boot(): Promise<void> {
  // ── the two checks that must come before anything is offered ──
  //
  // Order matters: a phone cannot walk this garden and a machine without WebGPU cannot
  // draw it, and offering a text box to either is offering something that does not exist.
  if (!harness && isTooSmall()) {
    showGate(SMALL_SCREEN_MESSAGE)
    return
  }

  const check = await checkWebGPU()
  if (!check.ok) {
    showGate(check.reason)
    return
  }

  // ── a world named by the URL: the path every tool takes ──
  if (selection) {
    dismissEntry({ instant: true })
    const grown = await grow(selection)
    // A world the URL named is a world a TOOL named, nine times in ten. The bar is offered
    // anyway when a person is driving — `?harness=1` is the rendering contract that says
    // nobody is (LAWS §11), and it is the one flag that withholds it.
    if (grown) handOver(grown)
    return
  }

  // ── a world named by a SHORT link: /g/<id>, hydrated in place ──
  //
  // The address bar keeps saying `/g/<id>`. Nothing is redirected and no fragment is
  // written, because the id is this garden's name for as long as it IS this garden —
  // `writeFragment` hands the bar back the moment that stops being true.
  //
  // The payload is fetched and then handed to `gardenFromHash`, the same function the
  // fragment path calls, with the same string it would have been given. That is the
  // byte-identity gate met by construction rather than by a second implementation kept in
  // step: there is no second decode to drift.
  //
  // It costs an await before the first frame, which the codec was deliberately built to
  // avoid (GARDENER.md §1, reason 3). The reason it is paid here and only here: the world
  // cannot be built before the payload exists, and the alternative — booting the shipped
  // garden and swapping — would show somebody a world that is not theirs and then take it
  // away. A fragment visit is untouched and still synchronous.
  if (isShortLinkPath()) {
    const short = await gardenFromShortLink(location.pathname)
    if ('reason' in short) {
      showGate(short.reason)
      return
    }
    const sel = selectionFor(short.result, 'shared')
    setWorld(sel.world)
    // The bar already says `/g/<id>` and stays saying it — this garden IS that id until it
    // changes. Recording the pair is what lets Share answer without re-reading the URL.
    currentGarden = short.result.garden
    report(sel)
    dismissEntry({ instant: true })
    const grown = await grow(sel)
    if (grown) handOver(grown)
    return
  }

  // ── a world carried by a share link ──
  const fromHash = hashPayload === null ? null : gardenFromHash(location.hash)
  if (fromHash && 'result' in fromHash) {
    const sel = selectionFor(fromHash.result, 'shared')
    setWorld(sel.world)
    // A LONG LINK IS LEFT ALONE. It is canonical, it resolves forever, and somebody who was
    // handed one and opens it should see the address they were handed — rewriting it to a
    // short id on arrival would mint on a visit that changed nothing, which is exactly the
    // door §1.0 keeps narrow. It becomes short the moment they tend it.
    currentGarden = fromHash.result.garden
    report(sel)
    dismissEntry({ instant: true })
    const grown = await grow(sel)
    // A shared garden is a garden you are standing in, so it is a garden you can tend. The
    // link you were handed stays what it was; the address bar becomes yours as you speak.
    if (grown) handOver(grown)
    return
  }
  if (fromHash && 'reason' in fromHash) {
    // A link that is PRESENT and BROKEN. Somebody was handed this, so it gets a sentence
    // rather than a silent fall-through to the landing page.
    showGate(
      'That link is not a garden.\n\n' +
        `${fromHash.reason}\n\n` +
        'Links are self-contained — if one was cut short in the pasting, the rest of it\n' +
        'is not somewhere else. Open the garden without the link to grow a new one.',
    )
    return
  }

  // ── nothing in the URL: STRAIGHT INTO A GARDEN ──
  //
  // No lobby, no form, no synopsis. The default schema on a fresh seed, and the bar waiting
  // quietly underneath it.
  //
  // ── AND THE ADDRESS STAYS BARE UNTIL SOMETHING CHANGES (Calvin, 2026-08-13) ─
  //
  // This used to write the fragment here, so that the visit was shareable from its first
  // instant. It is still shareable from its first instant — `copyLink` builds the address
  // from the WORLD, not from the URL, so nothing is lost — but the first thing a stranger
  // sees is now `garden.nemi.studio` rather than three hundred characters of base64 stapled
  // to it.
  //
  // Nothing is stored either, and that is the part worth saying out loud: a visit that
  // arrives, looks, and leaves without touching anything sends the garden to no one. Minting
  // begins at the first CHANGE — the first sentence, or a deliberate Share — which is a
  // narrower door than "every visit" and is the door GARDENER.md §1.0 now describes.
  if (dev) installDevSwitcher()
  const first = firstGarden()
  const sel = selectionFor(first, 'yours')
  setWorld(sel.world)
  currentGarden = first.garden
  report(sel)
  dismissEntry({ instant: true })
  const grown = await grow(sel)
  if (grown) handOver(grown)
}

void boot()
