import { readFile, writeFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync, brotliCompressSync } from 'node:zlib'
import { launch, adapterLabel } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'

const args = strictArgs(process.argv.slice(2), { tool: 'ambient-embed-check', flags: ['out', 'url'], booleans: [] })
const out = destination({ requested: args.out, fallback: 'shots/lanes/ambient-embed-v1/check', tool: 'ambient-embed-check' })
if ((await readdir(out)).length) throw new Error('Use a fresh evidence directory')
const url = args.url || 'http://127.0.0.1:4175/'
args.done()
const file = name => guardWrite(join(out, name), { tool: 'ambient-embed-check' })
const checks = [], measurements = [], errors = [], network = []
const check = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}`) }
const snippet = await readFile('ambient/webflow-embed.html', 'utf8')
check('single self-contained snippet under 10,000 characters', snippet.length < 10000 && !/<script[^>]+src=/.test(snippet), snippet.length)
check('ambient origin occurs once', snippet.split('https://ambient.nemi.studio').length === 2)
const bundle = []
for (const name of await readdir('dist-ambient/assets')) {
  const data = await readFile(join('dist-ambient/assets', name))
  bundle.push({ name, bytes: data.length, gzip: gzipSync(data).length, brotli: brotliCompressSync(data).length })
}
const index = await readFile('dist-ambient/index.html', 'utf8')
check('built entry uses relative asset URLs', /src="\.\/assets\//.test(index) && !/src="\/(?!\/)/.test(index))
for (const name of ['measure.html', 'preview.html', 'embed.js', 'poster.avif']) {
  check(`${name} ships intact`, (await readFile('dist-ambient/' + name)).equals(await readFile('ambient/public/' + name)))
}
const browser = await launch()
const poster = await readFile('ambient/public/poster.avif')
const hostOrigin = 'https://nemi.test'
const ambientOrigin = 'https://ambient.nemi.test'
const hostMarkup = snippet.replace('https://ambient.nemi.studio', ambientOrigin).replace('REPLACE_WITH_WEBFLOW_AVIF_URL', hostOrigin + '/webflow-poster.avif')
try {
  for (const spec of [
    { name: '767px', width: 767 },
    { name: 'reduced-motion', width: 1024, reduced: true },
    { name: 'save-data', width: 1024, saveData: true },
    { name: 'webgl-null', width: 1024, gl: 'null' },
    { name: 'webgl-throws', width: 1024, gl: 'throw' },
    { name: 'no-observer', width: 1024, noObserver: true },
    { name: 'eligible-lazy-768px', width: 768, eligible: true },
  ]) {
    const context = await browser.newContext({ viewport: { width: spec.width, height: 900 }, deviceScaleFactor: 2,
      reducedMotion: spec.reduced ? 'reduce' : 'no-preference' })
    await context.route(ambientOrigin + '/**', async route => {
      const requested = new URL(route.request().url())
      const response = await fetch(new URL(requested.pathname + requested.search, url))
      await route.fulfill({ status: response.status, contentType: response.headers.get('content-type') || 'application/octet-stream', body: Buffer.from(await response.arrayBuffer()) })
    })
    const page = await context.newPage()
    const requests = [], messages = []
    page.on('request', r => requests.push(r.url()))
    page.on('pageerror', e => errors.push({ case: spec.name, message: e.message }))
    page.on('console', m => messages.push({ type: m.type(), text: m.text() }))
    await page.addInitScript(spec => {
      if (top !== window) return
      window.__glProbes = 0
      if (spec.saveData) Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true })
      if (spec.noObserver) window.IntersectionObserver = undefined
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        if (type === 'webgl2') {
          window.__glProbes++
          if (spec.gl === 'null') return null
          if (spec.gl === 'throw') throw new Error('Simulated unavailable context')
        }
        return original.call(this, type, ...args)
      }
    }, spec)
    await page.route(hostOrigin + '/webflow-poster.avif', r => r.fulfill({ contentType: 'image/avif', body: poster }))
    await page.route(hostOrigin + '/', r => r.fulfill({ contentType: 'text/html', body:
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><style>body{margin:0}</style>' +
      (spec.eligible ? '<div style="height:1800px"></div>' : '') + hostMarkup + '<div style="height:1800px"></div>' }))
    await page.goto(hostOrigin + '/')
    await page.waitForTimeout(400)
    const before = await page.locator('img').evaluate(img => ({ loaded: img.complete && img.naturalWidth > 0, priority: img.fetchPriority,
      box: { w: img.parentElement.clientWidth, h: img.parentElement.clientHeight } }))
    check(`${spec.name}: high-priority loaded 16:9 poster`, before.loaded && before.priority === 'high' && Math.abs(before.box.w / before.box.h - 16/9) < .01, before)
    if (!spec.eligible) {
      check(`${spec.name}: no iframe and no second asset request`, await page.locator('iframe').count() === 0 &&
        requests.length === 2 && requests.every(r => r.startsWith(hostOrigin)), requests)
      check(`${spec.name}: failure is quiet`, messages.length === 0, messages)
      check(`${spec.name}: context probe only after cheaper gates`, await page.evaluate(() => window.__glProbes) === (spec.gl ? 1 : 0))
    } else {
      check('offscreen eligible embed: no iframe, no context probe, no ambient fetch', await page.locator('iframe').count() === 0 &&
        await page.evaluate(() => window.__glProbes) === 0 && requests.length === 2, requests)
      await page.locator('img').scrollIntoViewIfNeeded()
      await page.waitForSelector('iframe')
      const child = page.frames().find(f => f.url().startsWith(ambientOrigin)) || await page.locator('iframe').elementHandle().then(e => e.contentFrame())
      await child.waitForSelector('canvas[data-ready]')
      const after = await page.locator('img').evaluate(img => ({ w: img.parentElement.clientWidth, h: img.parentElement.clientHeight }))
      check('mounting does not change layout', JSON.stringify(before.box) === JSON.stringify(after), { before: before.box, after })
      check('iframe is non-interactive and not focusable', await page.locator('iframe').evaluate(f => f.tabIndex === -1 && f.hasAttribute('inert') && f.getAttribute('aria-hidden') === 'true' && getComputedStyle(f).pointerEvents === 'none'))
      const start = await child.evaluate(() => window.__ambient.info().frames)
      await page.waitForTimeout(350)
      check('visible cross-origin child runs', await child.evaluate(() => window.__ambient.info().frames) > start)
      await page.screenshot({ path: file('webflow-embed.png') })
      await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(250)
      const frozen = await child.evaluate(() => window.__ambient.info().frames)
      await page.waitForTimeout(350)
      check('offscreen host stops child rendering', await child.evaluate(() => window.__ambient.info().frames) === frozen)
      await page.locator('img').scrollIntoViewIfNeeded(); await page.waitForTimeout(350)
      check('re-entry resumes without new iframe navigation', await child.evaluate(() => window.__ambient.info().frames) > frozen && requests.filter(r => r === ambientOrigin + '/').length === 1)
      await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(150)
      check('changed preference removes the live frame and keeps poster', await page.locator('iframe').count() === 0 && await page.locator('img').isVisible())
      check('root never fetches diagnostic documents or helper', !requests.some(r => /(?:measure|preview)\.html|\/embed\.js/.test(r)), requests)
      network.push(...requests)
    }
    await context.close()
  }
  for (const spec of [
    { name: 'desktop-local-only', width: 1280, height: 1000, dpr: 2 },
    { name: 'reduced-motion-diagnostic', width: 390, height: 844, dpr: 3, reduced: true },
  ]) {
    const context = await browser.newContext({ viewport: { width: spec.width, height: spec.height }, deviceScaleFactor: spec.dpr,
      reducedMotion: spec.reduced ? 'reduce' : 'no-preference' })
    const page = await context.newPage()
    page.on('pageerror', e => errors.push({ case: spec.name, message: e.message }))
    const cdp = await context.newCDPSession(page)
    await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await page.goto(new URL('measure.html', url).href)
    await page.fill('#device', 'Host Mac GPU / headless Chromium; NOT a physical phone')
    await page.fill('#network', 'Loopback HTTP, cache disabled by CDP')
    await page.selectOption('#cache', 'disabled-devtools')
    await page.click('#start')
    await page.waitForFunction(() => !document.querySelector('#save').disabled, undefined, { timeout: 65000 })
    const data = JSON.parse(await page.locator('#report').innerText())
    measurements.push({ case: spec.name, ...data })
    await writeFile(file(spec.name + '.json'), JSON.stringify(data, null, 2))
    check(`${spec.name}: measurement completes appropriately`, data.status === (spec.reduced ? 'single-frame-reduced-motion' : 'complete'), data.status)
    check(`${spec.name}: first frame/backend/transfer recorded`, data.firstFrameMs > 0 && data.backend === 'WebGL2' && data.transfer.bytes > 0, { firstFrame: data.firstFrameMs, transfer: data.transfer.bytes })
    check(`${spec.name}: admission decision matches real policy`, data.embedGate.admitted === !spec.reduced, data.embedGate)
    check(`${spec.name}: no fabricated mean for single-frame run`, spec.reduced ? data.meanFrameMs === null : data.meanFrameMs > 0 && data.validity.completeUninterrupted, data.validity)
    const child = page.frames().find(f => /measure=1/.test(f.url()))
    await page.waitForTimeout(150)
    const frames = await child.evaluate(() => window.__ambient.info().frames)
    await page.waitForTimeout(350)
    check(`${spec.name}: finished diagnostic stops rendering`, await child.evaluate(() => window.__ambient.info().frames) === frames)
    await page.fill('#notes', 'Notes added after the run')
    const download = page.waitForEvent('download')
    await page.click('#save')
    const downloaded = await download
    const bytes = await readFile(await downloaded.path())
    check(`${spec.name}: downloadable JSON includes final operator notes`, JSON.parse(bytes).operator.observations === 'Notes added after the run')
    await context.close()
  }
} catch (error) {
  check('browser workflow completes', false, error.stack)
  console.error(error.message)
} finally {
  await browser.close()
  check('no uncaught browser errors', errors.length === 0, errors)
  await writeFile(file('report.json'), JSON.stringify({ checks, errors, bundle, measurements, network, adapter: adapterLabel(), snippetCharacters: snippet.length }, null, 2))
}
if (checks.some(c => !c.pass)) process.exitCode = 1
