// Additional viewer lifecycle checks. Existing release/Film gates are left intact.
import { readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { launch, openWorldPage, applyTime, warmup, ensureServer, adapterLabel, BASE_URL } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'

const tool = 'drawn-viewer.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out'], booleans: [], allowPositional: false })
const requested = args.out; args.done()
if (!requested) throw new Error('Provide a fresh --out under shots/lanes/')
const out = resolve(requested); destination({ requested: out, tool })
const save = (name, bytes) => writeFile(guardWrite(join(out, name), { tool }), bytes)
const report = { adapter: null, checks: {}, errors: [] }
const check = (name, pass) => { report.checks[name] = Boolean(pass); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}`) }
await ensureServer()
const browser = await launch(); report.adapter = adapterLabel()
try {
  const { page } = await openWorldPage(browser, { dpr: 2 })
  await page.route('**/_vercel/insights/script.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  page.on('pageerror', e => report.errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()) })
  const downloads = []
  page.on('download', d => downloads.push(d))
  // The capture harness intentionally omits product UI. Exercise an ordinary visit.
  await page.goto(`${BASE_URL}/?fixture=authored&dpr=2`)
  await page.waitForFunction(() => window.__garden?.ready)
  await page.evaluate(() => window.__garden.ready)
  await page.evaluate(() => window.__garden.pause())
  await applyTime(page, 0); await warmup(page)
  await page.evaluate(() => {
    const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL)
    window.__viewerUrls = new Set()
    URL.createObjectURL = blob => { const url = create(blob); window.__viewerUrls.add(url); return url }
    URL.revokeObjectURL = url => { window.__viewerUrls.delete(url); revoke(url) }

  })
  await page.locator('.gd-welcome[open]').getByRole('button', { name: 'Go in', exact: true }).click()
  const open = async () => {
    await page.locator('.gd-bar__leaf').click()
    await page.getByRole('menuitem', { name: 'Export', exact: true }).click()
  }
  const ready = () => page.waitForFunction(() => {
    const a = document.querySelector('.gd-artwork')
    return a && a.getAttribute('aria-busy') !== 'true' && a.querySelector('img')?.complete
  })
  const shown = () => page.evaluate(async () => {
    const img = document.querySelector('.gd-artwork img')
    const blob = await (await fetch(img.src)).blob()
    const bytes = await blob.arrayBuffer()
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('')
    return { hash, bytes: bytes.byteLength, type: blob.type, alt: img.alt, width: img.naturalWidth }
  })
  await open(); await ready()
  const plate = await shown()
  check('opening shows actual SVG artwork before any download', plate.type.includes('svg') && plate.bytes > 1000 && downloads.length === 0)
  await page.screenshot({ path: guardWrite(join(out, 'plate-viewer.png'), { tool }) })
  const stockChoice = page.getByRole('combobox', { name: 'Paper stock', exact: true })
  check('one stock selector defaults to Cream', await stockChoice.count() === 1 && (await stockChoice.innerText()).includes('Cream'))
  for (const name of ['Sand', 'Terracotta', 'Deep blue', 'Ink', 'Cream']) {
    await stockChoice.click()
    await page.getByRole('option', { name, exact: true }).click()
    await ready()
    const metadata = await page.locator('.gd-artwork img').evaluate(async img => (await (await fetch(img.src)).text()))
    check(`${name} selection redraws the visible Plate`, metadata.includes(`Stock: ${name};`) && (await page.locator('.gd-artwork__note').innerText()).includes(`${name} edition.`))
  }
  await stockChoice.click(); await page.getByRole('option', { name: 'Deep blue', exact: true }).click(); await ready()

  const sections = page.locator('.gd-export__section')
  await page.getByRole('navigation', { name: 'Drawings from this garden' }).getByRole('button', { name: 'Still', exact: true }).click(); await ready()
  const still = await shown()
  check('Still inherits the shared Deep blue stock', await page.locator('.gd-artwork__note').innerText().then(t => t.includes('Deep blue edition.')))
  check('Still is shown without downloading', still.type.includes('png') && still.width > 1000 && downloads.length === 0)
  check('navigation identifies the artwork being viewed', await page.getByRole('navigation', { name: 'Drawings from this garden' }).getByRole('button', { name: 'Still', exact: true }).getAttribute('aria-pressed') === 'true')
  await page.locator('.gd-artwork').getByRole('button', { name: 'Look closer' }).click()
  check('closer view is keyboard reachable and pressed', await page.locator('.gd-artwork__well').evaluate(el => document.activeElement === el && el.dataset.zoom === 'true'))
  const getting = page.waitForEvent('download')
  await page.locator('.gd-artwork').getByRole('button', { name: 'Download', exact: true }).click()
  const downloaded = await getting
  const png = guardWrite(join(out, 'viewed-still.png'), { tool }); await downloaded.saveAs(png)
  check('download contains exactly the bytes being viewed', createHash('sha256').update(await readFile(png)).digest('hex') === still.hash)
  await sections.nth(2).getByRole('button', { name: 'View', exact: true }).click(); await ready()
  const field = await shown()
  check('Field inherits the shared Deep blue stock without a separate ink control', await page.locator('.gd-artwork__note').innerText().then(t => t.includes('Deep blue edition.')) && await page.getByRole('combobox', { name: 'Ink', exact: true }).count() === 0)
  check('Field is the actual SVG producer output', field.type.includes('svg') && field.bytes > 1_000_000 && field.hash !== plate.hash)
  check('switching artwork resets zoom', await page.locator('.gd-artwork__well').getAttribute('data-zoom') === 'false')
  await page.screenshot({ path: guardWrite(join(out, 'field-viewer.png'), { tool }) })
  await page.getByRole('navigation', { name: 'Drawings from this garden' }).getByRole('button', { name: 'Film', exact: true }).click()
  check('choosing Film offers its controls before recording', downloads.length === 1 && !await page.locator('.gd-artwork video').count())
  await sections.last().getByRole('combobox', { name: 'Length', exact: true }).click()
  await page.getByRole('option', { name: '10 s', exact: true }).click()
  await sections.last().getByRole('button', { name: 'View', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.gd-artwork video')?.readyState >= 2, null, { timeout: 120_000 })
  check('Film View makes a playable object without a download', downloads.length === 1 && await page.locator('.gd-artwork video').evaluate(video => video.controls && video.videoWidth > 0))
  await page.locator('.gd-artwork video').evaluate(video => video.play())
  await page.waitForFunction(() => document.querySelector('.gd-artwork video').currentTime > 0.1)
  await page.locator('.gd-artwork video').evaluate(video => video.pause())
  check('the displayed Film plays', await page.locator('.gd-artwork video').evaluate(video => video.currentTime > 0))
  await page.screenshot({ path: guardWrite(join(out, 'film-viewer.png'), { tool }) })
  await page.getByRole('dialog', { name: 'Export', exact: true }).getByRole('button', { name: 'Close', exact: true }).click()
  await page.waitForFunction(() => window.__viewerUrls.size === 0)
  check('closing releases every viewer and download URL', await page.evaluate(() => window.__viewerUrls.size === 0 && !document.querySelector('.gd-artwork img, .gd-artwork video')))
  // Open, start a fresh Still, and dismiss while it is using the renderer.
  await open(); await ready()
  await sections.first().getByRole('button', { name: 'View', exact: true }).click()
  await page.getByRole('dialog', { name: 'Export', exact: true }).getByRole('button', { name: 'Close', exact: true }).click()
  await page.waitForFunction(() => !document.querySelector('.gd-export__section button[data-export-action]').disabled)
  check('a completed producer cannot repopulate a closed viewer', await page.evaluate(() => !document.querySelector('.gd-artwork img') && window.__viewerUrls.size === 0))
  await open(); await ready()
  check('reopening starts with a new Plate', (await shown()).type.includes('svg'))
  check('closing and reopening retains this edition stock', (await stockChoice.innerText()).includes('Deep blue') && (await page.locator('.gd-artwork__note').innerText()).includes('Deep blue edition.'))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: guardWrite(join(out, 'mobile-viewer.png'), { tool }) })
  check('mobile viewer fits without horizontal overflow', await page.locator('.gd-export').evaluate(el => el.getBoundingClientRect().width <= innerWidth && el.scrollWidth <= el.clientWidth))
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('.gd-export').open && document.activeElement === window.__garden.__engine.canvas)
  check('Escape closes and restores canvas focus', await page.evaluate(() => !document.querySelector('.gd-export').open && document.activeElement === window.__garden.__engine.canvas))
} catch (error) { report.errors.push(error.stack); console.error(error) }
finally { await browser.close() }
await save('report.json', JSON.stringify(report, null, 2))
if (report.errors.length || Object.values(report.checks).some(v => !v)) process.exitCode = 1
