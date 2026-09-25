import { readFile, writeFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync, brotliCompressSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { launch, adapterLabel } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'

const args = strictArgs(process.argv.slice(2), { tool: 'ambient-check', flags: ['out', 'url'], booleans: [] })
const out = destination({ requested: args.out, fallback: 'shots/lanes/ambient-fidelity-v1/check', tool: 'ambient-check' })
if ((await readdir(out)).length) throw new Error('Use a fresh evidence directory')
const file = name => guardWrite(join(out, name), { tool: 'ambient-check' })
const url = args.url || 'http://127.0.0.1:4175/'
args.done()
const checks = [], errors = [], metrics = []
const check = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}`) }
const bundle = []
for (const name of await readdir('dist-ambient/assets')) {
  const bytes = await readFile(join('dist-ambient/assets', name))
  bundle.push({ name, bytes: bytes.length, gzip: gzipSync(bytes).length, brotli: brotliCompressSync(bytes).length })
}
const browser = await launch()
try {
  // Fresh contexts disable HTTP caches; the first sample also has a fresh browser process.
  // The phone viewport below is explicitly not a phone measurement.
  for (const spec of [
    { name: 'desktop-cold', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 },
    { name: 'desktop-4k', viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 },
    { name: 'desktop-ultrawide', viewport: { width: 2560, height: 1080 }, deviceScaleFactor: 2 },
    { name: 'phone-layout-only', viewport: { width: 390, height: 390 }, deviceScaleFactor: 3 },
  ]) {
    console.log(`Measuring ${spec.name} at native DPR ${spec.deviceScaleFactor}`)
    const context = await browser.newContext({ ...spec, reducedMotion: 'no-preference' })
    const page = await context.newPage()
    await page.addInitScript(() => {
      window.__ambientInputListeners = []
      const add = EventTarget.prototype.addEventListener
      EventTarget.prototype.addEventListener = function(type, ...rest) {
        if (/^(pointer|mouse|touch|key|wheel)/.test(type)) window.__ambientInputListeners.push(type)
        return add.call(this, type, ...rest)
      }
    })
    const cdp = await context.newCDPSession(page)
    await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    page.on('pageerror', e => errors.push({ case: spec.name, message: e.message }))
    await page.goto(`${url}?measure=1`)
    // Locator/waitForFunction inject Playwright's own pointer interceptors. Sample
    // application listeners BEFORE that injection; do not whitelist or hide app listeners.
    const listenersAtStartup = await page.evaluate(() => new Promise((resolve, reject) => {
      const deadline = performance.now() + 60000
      const poll = () => {
        if (window.__ambient?.info().measuredFrames >= 120) return resolve([...window.__ambientInputListeners])
        if (performance.now() > deadline) return reject(new Error('Ambient startup timed out'))
        setTimeout(poll, 50)
      }
      poll()
    }))
    const info = await page.evaluate(() => window.__ambient.info())
    metrics.push({ name: spec.name, ...info, device: 'Host Mac GPU; NOT a physical phone or mid-range certification' })
    const coverWidth = Math.max(spec.viewport.width, spec.viewport.height * 16/9)
    const expectedDpr = Math.max(2,spec.deviceScaleFactor)
    check(`${spec.name}: native resolution with DPR 2 floor`, info.size.dpr === expectedDpr &&
      info.size.width === Math.floor(coverWidth*expectedDpr) &&
      info.size.height === Math.floor(coverWidth/(16/9)*expectedDpr), info.size)
    check(`${spec.name}: renderer grain and dust restored`, info.output.grain && info.output.dither &&
      info.output.dust && info.grainPixel === expectedDpr && info.rendererDpr === expectedDpr &&
      info.backing[0] === info.size.width && info.backing[1] === info.size.height,
      { output:info.output, grainPixel:info.grainPixel, rendererDpr:info.rendererDpr, backing:info.backing })
    check(`${spec.name}: restored detail stays below 8ms mean`, info.meanFrameMs < 8, info.meanFrameMs)
    check(`${spec.name}: actual WebGL hardware`, !/swiftshader|llvmpipe|software/i.test(info.gpu), info.gpu)
    const start = await page.evaluate(() => ({frames:window.__ambient.info().frames,at:performance.now()}))
    await page.waitForTimeout(2100)
    const end = await page.evaluate(() => ({frames:window.__ambient.info().frames,at:performance.now()}))
    const intervalMs = end.at-start.at, frames = end.frames-start.frames
    metrics.at(-1).cadence = {frames,intervalMs,fps:frames*1000/intervalMs}
    check(`${spec.name}: no more than 30fps`, frames <= Math.ceil(intervalMs*30/1000)+1, metrics.at(-1).cadence)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(100)
    const before = await page.evaluate(() => window.__ambient.info().frames)
    await page.waitForTimeout(500)
    check(`${spec.name}: reduced motion stops scheduling`, await page.evaluate(() => window.__ambient.info().frames) === before)
    check(`${spec.name}: no interactive UI`, await page.locator('input,button,dialog,a,textarea').count() === 0)
    check(`${spec.name}: no input listeners`, listenersAtStartup.length === 0, listenersAtStartup)
    if (spec.name === 'desktop-cold') {
      await page.screenshot({ path: file('ambient-desktop-moving-time.png') })
      // Actual context loss: the last frame must not remain as a broken opaque canvas.
      await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
      await page.waitForTimeout(150)
      check('context loss returns to transparent poster', await page.locator('canvas[data-ready]').count() === 0)
    }
    await context.close()
  }
  const reduced = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })
  const page = await reduced.newPage()
  await page.goto(url); await page.waitForSelector('canvas[data-ready]')
  await page.waitForTimeout(300)
  const first = await page.evaluate(() => window.__ambient.info())
  check('reduced-motion entry draws exactly one frame', first.frames === 1, first.frames)
  const locked = await page.screenshot({ path: file('ambient-locked.png') })
  await reduced.close()

  const altered = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })
  const a = await altered.newPage()
  await a.goto(`${url}?crown=phase2&grain=99&shadows=0&seed=unexpected#ignored`)
  await a.waitForSelector('canvas[data-ready]')
  const ignored = await a.screenshot({ path: file('ambient-ignored-overrides.png') })
  const hash = b => createHash('sha256').update(b).digest('hex')
  check('authored shot ignores URL look/world overrides and repeats exactly', hash(locked) === hash(ignored), { baseline:hash(locked), altered:hash(ignored) })
  await altered.close()

  const failure = await browser.newContext()
  const f = await failure.newPage()
  await f.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...rest) {
      if (/webgl/.test(type)) return null
      return original.call(this, type, ...rest)
    }
  })
  await f.goto(url); await f.waitForTimeout(2000)
  check('failed context leaves no visible canvas or error UI', await f.locator('canvas[data-ready]').count() === 0 &&
    await f.locator('body').innerText() === '')
  await failure.close()

  // Host iframe integration, using an actual IntersectionObserver and trusted messages.
  const host = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' })
  const h = await host.newPage()
  await h.route('**/ambient-host-check', route => route.fulfill({ contentType: 'text/html', body: `
    <style>body{margin:0}#hero{position:relative;height:720px;background:#123}#space{height:2000px}</style>
    <div id="space"></div><div id="hero"></div><div id="space"></div>
    <script type="module">import {mountGardenAmbient} from '/embed.js';mountGardenAmbient(document.querySelector('#hero'),{src:'${url}'});</script>` }))
  await h.goto(new URL('ambient-host-check', url).href)
  await h.waitForTimeout(300)
  check('offscreen host does not even create an iframe', await h.locator('iframe').count() === 0)
  await h.locator('#hero').scrollIntoViewIfNeeded()
  await h.waitForSelector('iframe')
  const child = await (await h.locator('iframe').elementHandle()).contentFrame()
  await child.waitForFunction(() => window.__ambient?.info().frames > 2)
  await h.evaluate(() => scrollTo(0, 0)); await h.waitForTimeout(150)
  const held = await child.evaluate(() => window.__ambient.info())
  await h.waitForTimeout(600)
  check('offscreen iframe stops the render loop', (await child.evaluate(() => window.__ambient.info())).frames === held.frames)
  await h.locator('#hero').scrollIntoViewIfNeeded()
  await child.waitForFunction(n => window.__ambient.info().frames > n, held.frames)
  check('visible iframe resumes without catching up hidden time', (await child.evaluate(() => window.__ambient.info())).time - held.time < .3)
  // Document visibility is a browser-owned state; exercise the real listener with a
  // controlled hidden getter (a structural test, not a claim about physical tab timing).
  await child.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')) })
  const hidden = await child.evaluate(() => window.__ambient.info().frames)
  await h.waitForTimeout(400)
  check('document.hidden stops the loop', await child.evaluate(() => window.__ambient.info().frames) === hidden)
  await host.close()
  check('no browser exceptions', errors.length === 0, errors)
} catch (error) { errors.push({ fatal: error.stack }); throw error }
finally {
  await writeFile(file('report.json'), JSON.stringify({ adapter: adapterLabel(), checks, errors, bundle, metrics,
    phone: 'Not measured: physical mid-range phone required.', network: 'Loopback, cold HTTP cache; not an Internet load-time certification.' }, null, 2))
  await browser.close()
}
if (checks.some(c => !c.pass)) process.exitCode = 1
