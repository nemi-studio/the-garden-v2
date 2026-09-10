// The actual paper surfaces, plus the dark-world → cream-print reveal and reduced motion.
import { access, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launch, openWorldPage, applyTime, warmup, ensureServer, BASE_URL } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
const tool = 'night-ui.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out'], booleans: [], allowPositional: false })
const requested = args.out; args.done()
if (!requested) throw new Error('Provide a fresh --out')
try { await access(requested); throw new Error('Output exists') } catch (e) { if (e.code !== 'ENOENT') throw e }
const out = destination({ requested, tool }), report = { surfaces: {}, checks: {}, errors: [] }
const check = (key, ok) => { report.checks[key] = !!ok; console.log(`${ok ? 'PASS' : 'FAIL'} ${key}`) }
await ensureServer()
const browser = await launch()
try {
  const { page } = await openWorldPage(browser, { dpr: 2 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  page.on('pageerror', e => report.errors.push(e.message))
  await page.route('**/_vercel/insights/script.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  // Product UI is deliberately absent in harness mode: use an ordinary visit.
  await page.goto(`${BASE_URL}/?fixture=authored&dpr=2`)
  await page.waitForFunction(() => window.__garden?.ready)
  await page.evaluate(() => window.__garden.ready)
  await page.evaluate(() => window.__garden.pause())
  await applyTime(page, 0); await warmup(page)
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()))
  const shot = name => page.screenshot({ path: guardWrite(join(out, `${name}.png`), { tool }) })
  const surface = async (name, selector) => {
    const s = await page.locator(selector).last().evaluate(el => {
      const s = getComputedStyle(el)
      return { background: s.backgroundColor, color: s.color, border: s.borderTopColor, blur: s.backdropFilter, shadow: s.boxShadow, textShadow: s.textShadow }
    })
    report.surfaces[name] = s
    check(`${name}: paper, print ink, no frost or elevation`, s.background === 'rgba(247, 245, 239, 0.97)' && s.color === 'rgb(27, 36, 48)' && s.blur === 'none' && s.shadow === 'none' && s.textShadow === 'none')
  }
  const trees = await page.evaluate(() => window.__garden.trees())
  check('entrance print density reaches the live tree records', trees.some(t => t.printScale < .8) && trees.some(t => t.printScale > 1))
  await surface('bar', '.gd-bar__pill'); await shot('entry-bar')
  await page.evaluate(async () => { const { welcome } = await import('/src/ui/surfaces/welcome.ts'); welcome({ force: true, onEnter: () => {} }) })
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.gd-welcome[open]')).opacity === '1')
  await surface('welcome', '.gd-welcome[open]'); await shot('welcome')
  await page.locator('.gd-welcome[open]').getByRole('button', { name: 'Go in', exact: true }).click()
  await page.locator('.gd-bar__leaf').click()
  await page.waitForFunction(() => getComputedStyle([...document.querySelectorAll('.gd-popover')].at(-1)).opacity === '1')
  await surface('menu', '.gd-popover'); await shot('menu')
  await page.getByRole('menuitem', { name: 'Export', exact: true }).click()
  await surface('viewer', '.gd-export')
  const duration = await page.locator('.gd-export').evaluate(el => getComputedStyle(el).transitionDuration)
  check('export uses the slower paper reveal', duration === '0.72s')
  await shot('reveal-arriving')
  await page.getByRole('button', { name: 'Export static', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.gd-artwork img')?.complete && document.querySelector('.gd-artwork')?.getAttribute('aria-busy') !== 'true')
  await page.waitForTimeout(800)
  await shot('reveal-settled')
  await page.keyboard.press('Escape')
  await page.evaluate(async () => { const { toast } = await import('/src/ui/components/toast.ts'); toast({ text: 'A little of this garden, to keep.', dwell: 0 }) })
  await surface('toast', '.gd-toast'); await page.waitForTimeout(200); await shot('toast')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.gd-bar__leaf').click()
  await page.getByRole('menuitem', { name: 'Export', exact: true }).click()
  const reduced = await page.locator('.gd-export').evaluate(el => getComputedStyle(el).transitionDuration)
  const backdrop = await page.locator('.gd-export').evaluate(el => getComputedStyle(el, '::backdrop').transitionDuration)
  check('reduced motion bypasses the slow reveal', [reduced, backdrop].every(d => d.split(',').every(s => Number.parseFloat(s) <= .001)))
  const contrast = await page.evaluate(() => {
    const l = rgb => rgb.map(c => c / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((v, c, i) => v + c * [.2126, .7152, .0722][i], 0)
    const paper = l([247, 245, 239].map(c => c * .97))
    return { primary: (paper + .05) / (l([27, 36, 48]) + .05), secondary: (paper + .05) / (l([98, 103, 96]) + .05) }
  })
  report.contrast = contrast
  check('primary and secondary text remain readable over black', contrast.primary >= 4.5 && contrast.secondary >= 4.5)
} finally {
  await browser.close()
  await writeFile(guardWrite(join(out, 'report.json'), { tool }), JSON.stringify(report, null, 2))
}
if (report.errors.length || Object.values(report.checks).some(v => !v)) process.exitCode = 1
