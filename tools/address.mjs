// address.mjs — LIVE VERIFY: IS THE ADDRESS BAR SHORT, THE WHOLE WAY THROUGH?
//
// Usage:  node tools/address.mjs
//
// Drives a real browser through the real client against the real `/api/link`, and asserts
// the four things Calvin's call is made of:
//
//   1. a fresh visit to `/` is BARE — no fragment, no id, nothing stored;
//   2. the first change puts `/g/<id>` in the bar, and no fragment ever appears there;
//   3. a second change puts a DIFFERENT `/g/<id>` there, still short;
//   4. every link ever handed out still opens — the two ids from this run, and a long `#g=`.
//
// ── WHAT IS REAL HERE AND WHAT IS NOT ────────────────────────────────────────
// Real: the client, `writeAddress`, `api/link.ts` through the dev server's adapter, the
// store dialect, the codec, the browser's own address bar.
//
// Faked: the MODEL, and only the model. `/api/garden` is intercepted in the page and
// answered from a recording in `tests/gardener/recorded/`. That is the right thing to fake
// and the only thing — a check that spends money to prove a URL is short would not be run,
// and a gate nobody runs is not a gate. The gardener's own path has its own live smoke
// (`tools/smoke.mjs --live`).
//
// The store is a MAP BEHIND AN UPSTASH-DIALECT SERVER started by this file, for the same
// reason: provisioning a real one to check a redirect is a cost with no finding in it, and
// `tests/link.test.ts` already drives the endpoint against the same dialect. What this adds
// on top of that test is the part a unit test cannot reach — a browser, a real address bar,
// and a page that navigates.

import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, openWorldPage } from './boot.mjs'
import { strictArgs, reportAndExit } from './evidence.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const PORT = 5199
const STORE_PORT = 5198

/** The two commands `api/link.ts` sends, over a Map. Same dialect as `link.test.ts`'s mock;
 *  this one has to be a real socket because the code under test is in another process. */
function startStore() {
  const rows = new Map()
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      let result = null
      try {
        const [verb, key, value, mode] = JSON.parse(body)
        if (verb === 'SET') {
          if (mode === 'NX' && rows.has(key)) result = null
          else {
            rows.set(key, value)
            result = 'OK'
          }
        } else if (verb === 'GET') {
          result = rows.has(key) ? rows.get(key) : null
        }
      } catch {
        result = null
      }
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ result }))
    })
  })
  return new Promise((ok) => server.listen(STORE_PORT, () => ok({ server, rows })))
}

/** A dev server of our own, so the store variables are in its environment. The one already
 *  running (if any) has no store and would answer `no-store` forever. */
async function startDev() {
  const child = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    env: {
      ...process.env,
      KV_REST_API_URL: `http://127.0.0.1:${STORE_PORT}`,
      KV_REST_API_TOKEN: 'local-verify-token',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const base = `http://localhost:${PORT}`
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(base)
      if (r.ok) return { child, base }
    } catch {
      /* not up yet */
    }
    await new Promise((ok) => setTimeout(ok, 200))
  }
  child.kill()
  throw new Error(`the verify dev server never came up on ${base}`)
}

/** A recorded gardener answer, replayed in the page. The world it grows is a real one — it
 *  went through the endpoint's own boundary when it was recorded. */
async function recordedAnswer(id) {
  const doc = JSON.parse(await readFile(join(ROOT, 'tests', 'gardener', 'recorded', `${id}.json`), 'utf8'))
  const text = doc.response.content.find((b) => b.type === 'text').text
  return { schema: { ...JSON.parse(text), schemaVersion: 1 }, id }
}

const SHORT = /^\/g\/[0-9abcdefghjkmnpqrstvwxyz]{10,26}$/
const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`  ${ok ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`)
}

async function main() {
  const args = strictArgs(process.argv.slice(2), { tool: 'address', flags: [], booleans: [] })
  args.done()

  console.log('the address bar · live · a real browser, a real /api/link, a faked model\n')
  const { server, rows } = await startStore()
  const { child, base } = await startDev()
  const browser = await launch()
  try {
    const { ctx, page } = await openWorldPage(browser, { dpr: 1, viewport: { width: 1280, height: 800 } })

    /**
     * EVERY ADDRESS THE BAR IS EVER GIVEN, not just the ones a poll happened to catch.
     *
     * `replaceState` is wrapped before the page's own script runs, so the log is the complete
     * sequence of writes. This is what makes "the fragment never lingers" checkable at all: a
     * fragment written and replaced a round trip later passes any end-state assertion, and it
     * is precisely the thing being ruled out.
     */
    await page.addInitScript(() => {
      window.__addressLog = []
      const real = history.replaceState.bind(history)
      history.replaceState = (a, b, url) => {
        window.__addressLog.push(String(url))
        return real(a, b, url)
      }
    })

    // THE MODEL, AND NOTHING ELSE, IS FAKED.
    const answers = [await recordedAnswer('the-great-tree'), await recordedAnswer('moonlit-orchard')]
    let asked = 0
    await page.route('**/api/garden', async (route) => {
      const a = answers[Math.min(asked++, answers.length - 1)]
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, schema: a.schema, changed: ['groves'], notes: [] }),
      })
    })

    // ── 1 · a fresh visit is bare ──
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await page.waitForFunction(() => typeof window.__garden !== 'undefined', null, { timeout: 40_000 })
    await page.evaluate(() => window.__garden.ready)
    const first = await page.evaluate(() => ({ path: location.pathname, hash: location.hash }))
    check(
      'a fresh visit to / is bare',
      first.path === '/' && first.hash === '',
      `${first.path}${first.hash}`,
    )
    check('and nothing was stored for it', rows.size === 0, `${rows.size} row(s)`)

    // ── the welcome dialog, dismissed the way a visitor dismisses it ──
    //
    // It is modal and it holds the keyboard on purpose (`ui/surfaces/welcome.ts`), so the bar
    // is not reachable until somebody has gone in. Pressing its button rather than removing
    // it from the DOM keeps this a check on the product's own path — the pointer-lock
    // handover runs inside that gesture too.
    await page.getByRole('button', { name: 'Go in' }).click({ timeout: 15_000 })
    await page.waitForSelector('input.gd-bar__say', { state: 'visible', timeout: 15_000 })

    // ── 2 · the first change goes short ──
    const say = async (words) => {
      // The bar rests closed and opens on a click or on Enter. Typed rather than `fill`ed,
      // because the field clears itself on a blur it did not expect and a value that was set
      // rather than typed is a value nothing in the component ever saw arrive.
      await page.click('input.gd-bar__say')
      await page.type('input.gd-bar__say', words, { delay: 5 })
      await page.press('input.gd-bar__say', 'Enter')
      await page.waitForFunction(
        (before) => location.pathname !== before,
        await page.evaluate(() => location.pathname),
        { timeout: 15_000 },
      )
      return page.evaluate(() => ({ path: location.pathname, hash: location.hash, href: location.href }))
    }

    const afterOne = await say('a great tree')
    check('the first change puts /g/<id> in the bar', SHORT.test(afterOne.path), afterOne.path)
    check('and no fragment beside it', afterOne.hash === '', afterOne.hash || '(none)')
    // NOT ASSERTED HERE, AND THE ABSENCE IS THE POINT. `say` returns the instant the bar
    // goes short, and the bar goes short off a hash — the store has not been told yet and
    // must not have been waited for. The row is checked below, once it has had the chance
    // to land; checking it now would be checking that minting blocks play.
    check('the bar went short before the store was told', rows.size === 0, `${rows.size} row(s)`)

    // ── 3 · a second change is a different short id ──
    const afterTwo = await say('a moonlit orchard')
    check('a second change puts a DIFFERENT /g/<id> there', SHORT.test(afterTwo.path) && afterTwo.path !== afterOne.path, `${afterOne.path} → ${afterTwo.path}`)
    check('still no fragment', afterTwo.hash === '', afterTwo.hash || '(none)')

    // NEVER A LONG URL, AT ANY POINT. Read off the log of every write rather than off the
    // end state: a fragment that appeared for a moment and was replaced a round trip later
    // would pass an end-state check, and it is exactly the thing being ruled out.
    const log = await page.evaluate(() => window.__addressLog)
    const long = log.filter((u) => u.includes('#g='))
    check('every address ever written was short', long.length === 0, long.length ? long[0].slice(0, 64) : `${log.length} write(s), all short`)
    check('one write per change, not two', log.length === 2, `${log.length} write(s)`)

    // AND THE MINTS DID LAND, behind the frames that were already being drawn. Waited for
    // here, where nobody is being kept from anything, rather than at the moment of the change.
    for (let i = 0; i < 50 && rows.size < 2; i++) await new Promise((ok) => setTimeout(ok, 100))
    check('both changes reached the store, in the background', rows.size === 2, `${rows.size} row(s)`)
    check(
      'and under the ids the bar was showing',
      [afterOne, afterTwo].every((a) => rows.has(`g:${a.path.slice(3)}`)),
      [...rows.keys()].join(' '),
    )

    await ctx.close()

    // ── 4 · every link ever handed out still opens, ON THE GARDEN IT NAMES ──
    //
    // "It opens" is not enough and would pass on a world that is not the one that was
    // shared: `terrainTris` is the same number in every garden this engine can build. So the
    // check is the garden's own NAME, read out of the world that came up.
    for (const [label, url, want] of [
      ['the first id', `${base}${afterOne.path}`, answers[0].schema.id],
      ['the second id', `${base}${afterTwo.path}`, answers[1].schema.id],
    ]) {
      const { ctx: c2, page: p2 } = await openWorldPage(browser, { dpr: 1, viewport: { width: 1280, height: 800 } })
      await p2.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
      await p2.waitForFunction(() => typeof window.__garden !== 'undefined', null, { timeout: 40_000 })
      await p2.evaluate(() => window.__garden.ready)
      const info = await p2.evaluate(() => ({
        id: window.__garden.schema().id,
        tris: window.__garden.info().stats.terrainTris,
        path: location.pathname,
      }))
      check(
        `${label} still opens, on the garden it names`,
        info.tris > 1000 && SHORT.test(info.path) && info.id === want,
        `${info.path} · "${info.id}"${info.id === want ? '' : ` (wanted "${want}")`}`,
      )
      await c2.close()
    }

    // A LONG LINK, THE KIND COPIED BEFORE ANY OF THIS EXISTED. It must open, and it must be
    // left exactly as it arrived — rewriting it on arrival would mint on a visit that
    // changed nothing (GARDENER.md §1.0).
    const payload = [...rows.values()][0]
    const { ctx: c3, page: p3 } = await openWorldPage(browser, { dpr: 1, viewport: { width: 1280, height: 800 } })
    await p3.goto(`${base}/#g=${payload}`, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await p3.waitForFunction(() => typeof window.__garden !== 'undefined', null, { timeout: 40_000 })
    await p3.evaluate(() => window.__garden.ready)
    const longVisit = await p3.evaluate(() => ({
      tris: window.__garden.info().stats.terrainTris,
      hash: location.hash,
      path: location.pathname,
    }))
    check('a long #g= link still opens', longVisit.tris > 1000, `${longVisit.tris} tris`)
    check(
      'and is left exactly as it arrived',
      longVisit.path === '/' && longVisit.hash === `#g=${payload}`,
      longVisit.path,
    )
    await c3.close()

    /**
     * ── THE TWO GATES THE 2026-08-15 AUDIT PUT IN, CHECKED AGAINST THE REAL ENDPOINT ──
     *
     * Both have unit tests in `tests/link.test.ts` driving `handleLinkRequest` directly.
     * What this adds is the part those cannot reach: a real socket, the dev server's Node
     * adapter, and a real store answering on the other side — the whole path a stranger
     * would use. The rows the checks above left behind are still in the store, so a
     * genuine payload to compare against is already in hand.
     */
    const call = async (init) => {
      const r = await fetch(`${base}/api/link`, init)
      return { status: r.status, body: await r.json().catch(() => null) }
    }
    const before = rows.size

    // 1. PADDING. A real garden — the one the browser just minted — with bytes appended.
    //    It still DECODES; what refuses it is the re-encode comparison.
    const padded = await call({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ payload: payload + 'A'.repeat(400) }),
    })
    check(
      'a padded payload is refused live, by the endpoint that stores things',
      padded.status === 400 && padded.body?.reasons?.[0]?.code === 'not-a-garden',
      `${padded.status} ${padded.body?.reasons?.[0]?.code ?? ''}`,
    )
    check('and it wrote nothing', rows.size === before, `${rows.size} row(s), was ${before}`)

    // 2. THE SCAN. Well-formed random ids, which is exactly what a scanner sends and what
    //    the CDN can never serve from cache. The rail has to answer before Redis does.
    let scanned = 0
    let railed = 0
    for (let i = 0; i < 70; i++) {
      const r = await fetch(`${base}/api/link?id=abcdefgh${String(i).padStart(2, '0')}`)
      if (r.status === 429) railed++
      else scanned++
    }
    check('an id scan is rate-limited live, before it reaches the store', railed > 0, `${railed}/70 refused by the rail`)
    check(
      'and the scan stopped costing store commands once the rail fired',
      scanned < 70,
      `${scanned} lookup(s) let through, ${railed} refused`,
    )

    // 3. AND THE ORDINARY VISIT IS UNHARMED — the same payload, minted again, from a caller
    //    the scan did not exhaust. Idempotent, so this is the id the browser already had.
    const honest = await call({
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.99' },
      body: JSON.stringify({ payload }),
    })
    check(
      'a real mint still works, and is still idempotent',
      honest.status === 200 && honest.body?.ok === true && rows.size === before,
      `${honest.status} → ${honest.body?.id ?? ''}`,
    )
    const reread = await fetch(`${base}/api/link?id=${honest.body?.id}`, {
      headers: { 'x-forwarded-for': '203.0.113.99' },
    })
    const rereadBody = await reread.json().catch(() => null)
    check(
      'and a real resolve still returns the payload byte for byte',
      reread.status === 200 && rereadBody?.payload === payload,
      `${reread.status} · ${rereadBody?.payload === payload ? 'identical' : 'DIFFERENT'}`,
    )
  } finally {
    await browser.close()
    child.kill()
    server.close()
  }

  const failed = results.filter((r) => !r.ok)
  console.log('')
  if (failed.length) {
    console.log(`✗ ${failed.length}/${results.length} checks failed:`)
    for (const f of failed) console.log(`    ${f.name}  ${f.detail}`)
    process.exit(1)
  }
  console.log(`✓ ${results.length}/${results.length} — the bar is short from the first change onward,`)
  console.log('  the fragment never appears in it, and every link handed out still opens.')
}

await main().catch(reportAndExit)
