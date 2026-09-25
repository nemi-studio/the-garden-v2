// Live deployment identity + real cross-origin embedding, without changing the embed.
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { launch, adapterLabel } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
import { AMBIENT_SHOT } from '../src/ambient/shot.ts'
import { createHash } from 'node:crypto'

const args = strictArgs(process.argv.slice(2), { tool: 'ambient-live-check', flags: ['url', 'out'], booleans: [] })
const url = args.url || 'https://ambient.nemi.studio/'
const out = destination({ requested: args.out, fallback: 'shots/lanes/ambient-wiring-v1/live', tool: 'ambient-live-check' })
args.done()
if ((await readdir(out)).length) throw Error('Use a fresh evidence directory')
const file = name => guardWrite(join(out, name), { tool: 'ambient-live-check' })
const checks = [], errors = [], consoleErrors = [], requests = []
const check = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}`) }
const hash = b => createHash('sha256').update(b).digest('hex')
let info
const browser = await launch()
try {
  for (const path of ['index.html', 'embed.js', 'preview.html', 'measure.html']) {
    const response = await fetch(new URL(path === 'index.html' ? './' : path, url))
    const bytes = Buffer.from(await response.arrayBuffer())
    const local = await readFile(join('ambient/dist', path))
    check(`live ${path} equals verified ambient artifact`, response.ok && hash(bytes) === hash(local), { status: response.status, sha256: hash(bytes) })
  }
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('request', r => requests.push(r.url()))
  await page.goto(url)
  await page.waitForSelector('canvas[data-ready]', { timeout: 45000 })
  info = await page.evaluate(() => window.__ambient.info())
  check('ambient root title', await page.title() === 'The Garden · Ambient')
  check('no onboarding, chat, navigation or interactive app', await page.locator('dialog,input,button,textarea,nav,a').count() === 0 && await page.evaluate(() => !window.__garden))
  check('locked shot, seed, camera and initial time', info.shot === AMBIENT_SHOT.id && info.seed === AMBIENT_SHOT.seed && info.time === 0 &&
    JSON.stringify(info.pose.position) === JSON.stringify(AMBIENT_SHOT.position) && JSON.stringify(info.pose.target) === JSON.stringify(AMBIENT_SHOT.target) && info.pose.fov === AMBIENT_SHOT.fov, info.pose)
  check('existing WebGL2 rendering and look flags', info.backend === 'WebGL2' && !info.failed && info.output.grain && info.output.dither && info.output.dust)
  await page.waitForTimeout(300)
  check('reduced-motion root renders one frame', await page.evaluate(() => window.__ambient.info().frames) === 1)
  check('root loads only ambient assets, no UI analytics or diagnostics', !requests.some(r => /insights|measure\.html|preview\.html|embed\.js|index-BRaNPx6P/.test(r)), requests)
  for (const asset of requests.filter(r => new URL(r).pathname.startsWith('/assets/'))) {
    const response = await fetch(asset)
    const bytes = Buffer.from(await response.arrayBuffer())
    const local = await readFile(join('ambient/dist', new URL(asset).pathname))
    check('live renderer asset equals verified local bytes', response.ok && hash(bytes) === hash(local), asset)
  }
  await page.screenshot({ path: file('ambient-live-entry.png') })
  await context.close()

  const hostOrigin = 'https://ambient-host-check.nemi.test'
  const embed = (await readFile('ambient/webflow-embed.html','utf8')).replace('https://ambient.nemi.studio', new URL(url).origin)
    .replace('REPLACE_WITH_WEBFLOW_AVIF_URL', hostOrigin + '/poster.avif')
  const host = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'no-preference' })
  const h = await host.newPage()
  h.on('pageerror', e => errors.push(e.message))
  h.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  const hostRequests = []
  h.on('request', r => hostRequests.push(r.url()))
  await h.addInitScript(() => {
    if (top !== window) return
    window.__visibilityRequests = []
    window.addEventListener('message', event => { if (event.data?.type === 'garden-ambient:request-visibility') window.__visibilityRequests.push(event.origin) })
  })
  const poster = await readFile('ambient/public/poster.avif')
  await h.route(hostOrigin + '/poster.avif', route => route.fulfill({ contentType: 'image/avif', body: poster }))
  await h.route(hostOrigin + '/', route => route.fulfill({ contentType: 'text/html', body:
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><style>body{margin:0}</style><div style="height:1800px"></div>' + embed + '<div style="height:1800px"></div>' }))
  // Only the test host/poster are intercepted. The iframe and all renderer assets
  // come directly from production, including real framing and response headers.
  await h.goto(hostOrigin + '/')
  await h.waitForTimeout(300)
  check('offscreen cross-origin host does not fetch ambient', !hostRequests.some(r => r.startsWith(new URL(url).origin)))
  await h.locator('img').scrollIntoViewIfNeeded()
  await h.waitForSelector('iframe')
  const child = await (await h.locator('iframe').elementHandle()).contentFrame()
  await child.waitForSelector('canvas[data-ready]', { timeout: 45000 })
  check('production cross-origin request-visibility handshake arrives', (await h.evaluate(() => window.__visibilityRequests)).includes(new URL(url).origin))
  check('production iframe contains no UI', await child.locator('input,button,dialog,textarea,nav').count() === 0)
  const frame = await child.evaluate(() => window.__ambient.info().frames)
  await h.waitForTimeout(500)
  check('visible iframe animates', await child.evaluate(() => window.__ambient.info().frames) > frame)
  await h.evaluate(() => scrollTo(0,0)); await h.waitForTimeout(250)
  const paused = await child.evaluate(() => window.__ambient.info().frames)
  await h.waitForTimeout(400)
  check('offscreen iframe stops', await child.evaluate(() => window.__ambient.info().frames) === paused)
  await h.locator('img').scrollIntoViewIfNeeded(); await h.waitForTimeout(400)
  check('visible iframe resumes', await child.evaluate(() => window.__ambient.info().frames) > paused)
  await h.evaluate(() => { Object.defineProperty(document,'hidden',{ configurable:true, value:true }); document.dispatchEvent(new Event('visibilitychange')) })
  await h.waitForTimeout(250)
  const hidden = await child.evaluate(() => window.__ambient.info().frames)
  await h.waitForTimeout(400)
  check('hidden host sends pause through existing protocol', await child.evaluate(() => window.__ambient.info().frames) === hidden)
  await host.close()
  check('no material console errors', consoleErrors.length === 0, consoleErrors)
  check('no browser exceptions', errors.length === 0, errors)
} catch (error) { check('live verification completes', false, error.stack); console.error(error.message) }
finally {
  await browser.close()
  await writeFile(file('report.json'), JSON.stringify({ url, adapter: adapterLabel(), checks, errors, consoleErrors, info, requests }, null, 2))
}
if (checks.some(c => !c.pass)) process.exitCode = 1
