/**
 * ANALYTICS — how many people came, and which four things they did.
 *
 * Vercel Web Analytics, added 2026-08-18. Page views plus four custom events, and nothing
 * that could name a visitor or reconstruct what they typed.
 *
 * ── WHY THERE IS NO PACKAGE ──────────────────────────────────────────────────
 * `@vercel/analytics` is not installed and will not be. GARDENER.md §0.2 holds runtime deps
 * to `three` alone — the same rule that made `api/garden.ts` speak the Messages API with
 * `fetch` and a JSON body rather than through an SDK. It is met the same way here: Vercel
 * documents a package-free path for plain HTML, which is a queue shim and a `<script defer>`
 * in `index.html`, and this file is the typed door onto the `window.va` that shim installs.
 *
 * That is not a workaround. The package's job is framework route detection and a typed
 * `track()`; this application has one page and this file is the typed `track()`.
 *
 * ── WHAT IS SENT, AND WHAT IS DELIBERATELY NOT ───────────────────────────────
 * Vercel identifies visitors by a hash of the incoming request rather than a cookie, and
 * discards it after 24 hours — there is no identifier stored on the device, which is why
 * this needs no consent banner and why the world does not have one.
 *
 * What THIS file adds to that is four event names and one property. Never:
 *
 *   · **the prose.** What somebody typed to their garden is the most personal thing in this
 *     application and it is not telemetry. It is not sent here, ever, in any form —
 *     not the text, not its length, not a hash of it.
 *   · **the garden.** No schema, no payload, no seed, no `id`, no `title`. A garden is
 *     already a thing this project is careful about writing down (GARDENER.md §1.0); it is
 *     not going to arrive here by a side door.
 *   · **the short link.** No `/g/<id>`, which is the one URL that names a specific garden.
 *     See `redact()` — the page view's own path is scrubbed before it is sent.
 *
 * So `tend` carries no properties at all. The count is the datum; what was said is not.
 *
 * ── IT NEVER THROWS AND IT NEVER BLOCKS ──────────────────────────────────────
 * Every call is fire-and-forget inside a `try`. A blocked script, an ad blocker, a local dev
 * server with no `/_vercel` route — all of them are the same non-event. Nothing in the world
 * waits on this and nothing in the world fails because of it.
 */

/** What a custom event may carry. Vercel accepts strings, numbers, booleans and null, and
 *  no nested objects; the Pro plan allows two properties per event and this file uses one. */
type EventData = Readonly<Record<string, string | number | boolean | null>>

/** The four things worth counting. A union rather than a string so a typo is a build error
 *  and not a second event name that quietly splits the total in the dashboard. */
export type GardenEvent = 'garden grown' | 'tend' | 'share' | 'export'

declare global {
  interface Window {
    /** Installed by the queue shim in `index.html`, drained by Vercel's script once it
     *  loads. Absent under `node --test`, and absent in any browser where the script was
     *  blocked — both are handled by the guard in `track`. */
    va?: (command: string, properties?: unknown) => void
    /** The harness sets this. See `track`. */
    __garden?: unknown
  }
}

/**
 * TRUE WHEN THIS PAGE IS A MEASUREMENT RIG RATHER THAN A VISIT.
 *
 * `?harness=1` is what every gate in `tools/` drives (LAWS §2), and a contact sheet is not
 * a visitor. Without this, a full evidence sweep would post two dozen page views and the
 * dashboard would be measuring the project's own instruments.
 *
 * Read from the URL directly rather than imported from `lookdev.ts`, because this file must
 * stay loadable anywhere and must not pull the world's configuration into a counter.
 */
function isHarness(): boolean {
  try {
    return new URLSearchParams(location.search).has('harness')
  } catch {
    return false
  }
}

/**
 * THE PAGE VIEW'S PATH, WITH THE GARDEN TAKEN OUT OF IT.
 *
 * `/g/<id>` names one specific garden, and a log of which ids were opened and when is
 * exactly the record GARDENER.md §1.0 promises the store does not keep — "no caller, no
 * timestamp, no sentence, no referrer". Sending it to an analytics endpoint instead of a
 * Redis row would be keeping that record somewhere else and calling it a different word.
 *
 * So every short-link visit reports as `/g/[id]`, which says a short link was opened and
 * not which one. That is the number worth having, and it is the whole of what is sent.
 */
export function redact(pathname: string): string {
  return /^\/g\/[^/]+\/?$/.test(pathname) ? '/g/[id]' : pathname
}

/** One event, or silence. Never throws; never returns anything worth waiting for. */
export function track(name: GardenEvent, data?: EventData): void {
  if (isHarness()) return
  try {
    window.va?.('event', data ? { name, data } : { name })
  } catch {
    // A counter that can break the thing it counts is worse than no counter.
  }
}

/**
 * THE PAGE VIEW, SENT ONCE, WITH THE PATH REDACTED.
 *
 * Vercel's script sends its own page view automatically on load. That one would carry the
 * real `/g/<id>`, so `beforeSend` is installed to rewrite it — the documented hook for
 * exactly this, and the reason `redact` is a pure function with a test rather than an inline
 * regular expression.
 *
 * Called from `main.ts` before the world is built, so it is in place before the deferred
 * script can drain its queue.
 */
export function installAnalytics(): void {
  if (isHarness()) return
  try {
    window.va?.('beforeSend', (event: { url?: string } | null) => {
      if (!event || typeof event.url !== 'string') return event
      try {
        const u = new URL(event.url)
        u.pathname = redact(u.pathname)
        // The fragment is the garden itself. It is never sent to a server by a browser, and
        // it is not going to start being sent by this file.
        u.hash = ''
        return { ...event, url: u.toString() }
      } catch {
        return event
      }
    })
  } catch {
    /* the same non-event as everything else in here */
  }
}
