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
  const choose = async (label, value) => {
    await page.getByRole('combobox', { name: label, exact: true }).click()
    await page.getByRole('option', { name: value, exact: true }).click()
  }
  const shot = name => page.screenshot({ path: guardWrite(join(out, name), { tool }) })
  const exportDialog = page.getByRole('dialog', { name: 'Export', exact: true })
  const back = () => exportDialog.getByRole('button', { name: 'Back', exact: true }).click()
  const staticPage = () => page.getByRole('button', { name: 'Export static', exact: true }).click()
  const motionPage = () => page.getByRole('button', { name: 'Export motion', exact: true }).click()
  const format = async name => {
    await page.getByRole('navigation', { name: 'Static formats' }).getByRole('button', { name, exact: true }).click()
    await ready()
  }
  const checkFileTypes = async (kind, types) => {
    const native = await shown()
    for (const type of types) {
      await choose('File type', type); await ready()
      const preview = await shown(), expected = { PNG: 'image/png', JPG: 'image/jpeg', SVG: 'image/svg+xml' }[type]
      check(`${kind}/${type}: preview uses the selected encoding`, preview.type.startsWith(expected))
      const receiving = page.waitForEvent('download')
      await exportDialog.getByRole('button', { name: 'Download', exact: true }).click()
      const file = await receiving, path = guardWrite(join(out, `${kind}.${type.toLowerCase()}`), { tool })
      await file.saveAs(path)
      check(`${kind}/${type}: downloaded bytes match the preview`, createHash('sha256').update(await readFile(path)).digest('hex') === preview.hash && file.suggestedFilename().endsWith(`.${type.toLowerCase()}`))
    }
    await choose('File type', types[0]); await ready()
    check(`${kind}: restoring native format restores the exact captured drawing`, (await shown()).hash === native.hash)
  }
  check('idle bar has no walk transport', await page.locator('.gd-bar__playback').isHidden())
  await page.evaluate(() => { document.exitPointerLock(); window.__garden.__engine.canvas.focus() })
  check('canvas focus has no blue edge or shadow', await page.locator('body > canvas').evaluate(c => document.activeElement === c && getComputedStyle(c).outlineStyle === 'none' && getComputedStyle(c).boxShadow === 'none'))
  await page.locator('.gd-bar__leaf').click()
  await page.getByRole('menuitem', { name: 'Take a walk', exact: true }).click()
  check('walking reveals a circular pause button', await page.locator('.gd-bar__playback').evaluate(b => !b.hidden && getComputedStyle(b).borderRadius === '9999px' && getComputedStyle(b).borderStyle === 'solid' && b.getAttribute('aria-label') === 'Pause walk'))
  await page.evaluate(() => { window.__garden.thawTime(); window.__garden.resume() })
  await page.getByRole('button', { name: 'Pause walk', exact: true }).click()
  const held = await page.evaluate(() => window.__garden.info())
  await page.waitForTimeout(180)
  check('pause holds only the guided camera', await page.evaluate(before => { const after=window.__garden.info(); return after.t > before.t && after.walkPaused && JSON.stringify(after.pose) === JSON.stringify(before.pose) }, held))
  await page.getByRole('button', { name: 'Resume walk', exact: true }).click()
  check('paused walk resumes without adding an idle play control', await page.evaluate(() => !window.__garden.info().walkPaused))
  await page.evaluate(() => window.__garden.__engine.canvas.focus())
  await page.keyboard.press('w')
  check('leaving the walk removes its pause control', await page.locator('.gd-bar__playback').isHidden() && await page.evaluate(() => !window.__garden.info().walking))
  await page.evaluate(() => window.__garden.pause()); await applyTime(page, 0); await warmup(page)
  await open()
  check('Export starts with static and motion, without making an artefact', await page.getByRole('button', { name: 'Export static', exact: true }).isVisible() && await page.getByRole('button', { name: 'Export motion', exact: true }).isVisible() && await page.locator('.gd-artwork img, .gd-artwork video').count() === 0)
  await shot('export-choose.png')
  await staticPage(); await ready()
  check('static page starts with Still and three icon selectors', (await shown()).type === 'image/png' && await page.locator('.gd-export__choices button > svg:not(.gd-button__spinner)').count() === 3 && !await page.getByRole('button', { name: 'Record', exact: true }).isVisible())
  check('desktop export is centred and capped at 832px', await exportDialog.evaluate(c => {const b=c.getBoundingClientRect();return b.width===832 && Math.abs(b.left-(innerWidth-b.width)/2)<1}))
  check('no duplicate actions or decorative copy', await exportDialog.getByRole('button', { name: 'Download', exact: true }).count() === 1 && !/One edition|Yours to look|A little of|Look closer/.test(await exportDialog.innerText()))
  await shot('still-viewer.png')
  await checkFileTypes('still', ['PNG', 'JPG'])
  await choose('Resolution', '1×'); await ready()
  check('Still resolution redraws the image', (await shown()).width === 2560)
  const grain = await shown()
  await page.locator('.gd-checkbox').filter({ hasText: 'Grain' }).click(); await ready()
  check('Still grain redraws the image', (await shown()).hash !== grain.hash)
  await format('Line drawing')
  const plate = await shown()
  check('Line drawing is the existing SVG Plate producer', plate.type.includes('svg') && plate.bytes > 1000)
  await checkFileTypes('line-drawing', ['SVG', 'PNG', 'JPG'])
  const stockChoice = page.getByRole('combobox', { name: 'Paper colour', exact: true })
  check('one shared paper colour defaults to Cream', await stockChoice.count() === 1 && (await stockChoice.innerText()).includes('Cream'))
  for (const name of ['Sand', 'Terracotta', 'Deep blue', 'Ink', 'Cream']) {
    await choose('Paper colour', name); await ready()
    const text = await page.locator('.gd-artwork img').evaluate(async img => (await (await fetch(img.src)).text()))
    check(`${name} redraws the actual Plate`, text.includes(`Stock: ${name};`))
  }
  for (const [label, value] of [['Subject', 'Grove'], ['View', 'Front'], ['Contour', 'Hatched']]) {
    const before = await shown()
    await choose(label, value); await ready()
    check(`${label} automatically updates the preview`, (await shown()).hash !== before.hash)
  }
  const beforeStamp = await shown()
  await page.locator('.gd-checkbox').filter({ hasText: 'Timestamp' }).click(); await ready()
  check('Timestamp redraws the print', (await shown()).hash !== beforeStamp.hash)
  await page.locator('.gd-checkbox').filter({ hasText: 'Timestamp' }).click(); await ready()
  await shot('line-drawing-viewer.png')
  await choose('Paper colour', 'Deep blue'); await ready()
  await format('Still')
  const still = await shown()
  check('Still inherits Deep blue', (await stockChoice.innerText()).includes('Deep blue'))
  const getting = page.waitForEvent('download')
  await exportDialog.getByRole('button', { name: 'Download', exact: true }).click()
  const downloaded = await getting
  const png = guardWrite(join(out, 'viewed-still.png'), { tool }); await downloaded.saveAs(png)
  check('download contains exactly the bytes being viewed', createHash('sha256').update(await readFile(png)).digest('hex') === still.hash)
  check('download keeps the selected stock in its filename', downloaded.suggestedFilename().includes('deep-blue'))
  await format('Dot print')
  const field = await shown()
  check('Dot print uses the existing SVG Field producer and shared stock', field.type.includes('svg') && field.bytes > 1_000_000 && (await stockChoice.innerText()).includes('Deep blue'))
  for (const [label, value] of [['Pitch', 'Coarse'], ['Texture', 'Even']]) {
    const before = await shown()
    await choose(label, value); await ready()
    check(`${label} automatically updates the preview`, (await shown()).hash !== before.hash)
  }
  await shot('dot-print-viewer.png')
  await checkFileTypes('dot-print', ['SVG', 'PNG', 'JPG'])
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  const viewport = page.locator('.gd-artwork__viewport')
  const box = await viewport.boundingBox()
  const drag = async (dx, dy) => { await page.mouse.move(box.x+box.width/2, box.y+box.height/2); await page.mouse.down(); await page.mouse.move(box.x+box.width/2+dx, box.y+box.height/2+dy, { steps: 6 }); await page.mouse.up() }
  await drag(10000, 10000)
  check('drag reaches the whole image top-left', await viewport.evaluate(v => v.scrollLeft===0 && v.scrollTop===0))
  await drag(-10000, -10000)
  check('drag reaches the whole image bottom-right', await viewport.evaluate(v => v.scrollLeft > 0 && v.scrollTop > 0 && Math.abs(v.scrollLeft+v.clientWidth-v.scrollWidth)<2 && Math.abs(v.scrollTop+v.clientHeight-v.scrollHeight)<2))
  check('zoom stops at 4x', await page.getByRole('button', { name: 'Zoom in', exact: true }).isDisabled())
  await shot('zoom-pan.png')
  await page.getByRole('button', { name: 'Fit image', exact: true }).click()
  check('Fit image restores the complete print', await viewport.evaluate(v => v.scrollWidth===v.clientWidth && v.scrollHeight===v.clientHeight))
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await format('Line drawing')
  check('changing format resets zoom', await page.locator('.gd-artwork__well').getAttribute('data-zoom') === '1')
  // Rapid changes must leave the preview AND download on the latest choice.
  await choose('Subject', 'Whole garden')
  await choose('View', 'Plan')
  await choose('Contour', 'Construction'); await ready()
  check('rapid choices settle on their latest metadata', await page.locator('.gd-artwork img').evaluate(async img => {const s=await (await fetch(img.src)).text();return /whole/i.test(s) && /plan/i.test(s) && /construction/i.test(s)}))
  const downloadsBeforeMotion = downloads.length
  await back(); await motionPage()
  check('motion is separate and never records on navigation', await page.getByRole('group', { name: 'Motion settings' }).isVisible() && await page.locator('.gd-artwork video').count() === 0 && !await page.getByRole('navigation', { name: 'Static formats' }).isVisible() && downloads.length === downloadsBeforeMotion)
  await choose('Shot', 'Walk'); await choose('Length', '10 s')
  check('Walk hides the irrelevant radius', await page.getByRole('combobox', { name: 'Radius', exact: true }).count() === 0)
  check('Walk offers a separate camera speed, defaulting to Slow', (await page.getByRole('combobox', {name:'Speed',exact:true}).innerText()).includes('Slow'))
  check('motion has no empty preview surface', await page.locator('.gd-artwork').isHidden())
  check('choosing an overflowing motion dropdown keeps the dialog open', await exportDialog.evaluate(dialog=>dialog.open))
  check('motion field labels stay below the header after choosing settings', await page.locator('.gd-export').evaluate(dialog => {
    const header=dialog.querySelector('.gd-panel__header').getBoundingClientRect()
    return [...dialog.querySelectorAll('[aria-label="Motion settings"] .gd-field:not([hidden]) .gd-field__label')].every(label=>label.getBoundingClientRect().top>=header.bottom)
  }))
  check('Record sits at the right edge of the motion footer', await page.locator('.gd-export').evaluate(dialog => {
    const record=[...dialog.querySelectorAll('button')].find(b=>b.textContent.trim()==='Record').getBoundingClientRect()
    const footer=dialog.querySelector('.gd-panel__footer').getBoundingClientRect()
    return record.left>footer.left+footer.width/2 && record.right<=footer.right
  }))
  await shot('motion-settings.png')
  const beforeFilm = await page.evaluate(() => window.__garden.info())
  const receivingFilm=page.waitForEvent('download',{timeout:120_000})
  await page.getByRole('button', { name: 'Record', exact: true }).click()
  check('motion settings and Record cannot compete for the renderer', await page.getByRole('button', { name: 'Record', exact: true }).isDisabled() && await page.getByRole('combobox', { name: 'Shot', exact: true }).isDisabled())
  await page.waitForFunction(()=>document.querySelector('.gd-export').dataset.producing==='false',null,{timeout:90_000})
  report.motion=await page.locator('.gd-export').evaluate(dialog=>({open:dialog.open,status:dialog.querySelector('.gd-export__motion-status').textContent}))
  console.log('MOTION RESULT',JSON.stringify(report.motion))
  if(!report.motion.open) throw new Error('Recording unexpectedly closed the export dialog')
  const recorded=await receivingFilm
  await recorded.saveAs(guardWrite(join(out,'downloaded-walk.webm'),{tool}))
  await page.waitForFunction(()=>document.querySelector('.gd-export').dataset.producing==='false')
  check('Record automatically downloads once, without a video preview', downloads.length === downloadsBeforeMotion+1 && await page.locator('.gd-artwork video').count()===0)
  check('recording restores the engine', await page.evaluate(before => {const after=window.__garden.info();return before.t===after.t && before.paused===after.paused && before.frozen===after.frozen && JSON.stringify(before.pose)===JSON.stringify(after.pose)}, beforeFilm))
  check('the Film download names the chosen walk speed', recorded.suggestedFilename().includes('film-walk-slow')&&(await readFile(join(out,'downloaded-walk.webm'))).length>1000)
  await shot('film-downloaded.png')
  await choose('Length', '20 s')
  check('motion changes do not record or download again', downloads.length===downloadsBeforeMotion+1 && await page.locator('.gd-artwork video').count() === 0 && !await exportDialog.getByRole('button', { name: 'Download', exact: true }).isVisible())
  await back(); await staticPage(); await ready()
  check('Back retains static settings and shared edition', (await stockChoice.innerText()).includes('Deep blue') && (await page.getByRole('combobox', { name: 'View', exact: true }).innerText()).includes('Plan'))
  await exportDialog.getByRole('button', { name: 'Close', exact: true }).click()
  await page.waitForFunction(() => window.__viewerUrls.size === 0)
  check('closing releases every artwork URL', await page.evaluate(() => window.__viewerUrls.size === 0 && !document.querySelector('.gd-artwork img, .gd-artwork video')))
  await open(); await staticPage(); await ready()
  await page.getByRole('navigation', { name: 'Static formats' }).getByRole('button', { name: 'Still', exact: true }).click()
  await exportDialog.getByRole('button', { name: 'Close', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.gd-export').dataset.producing === 'false')
  check('an in-flight producer cannot repopulate a closed viewer', await page.evaluate(() => !document.querySelector('.gd-artwork img') && window.__viewerUrls.size === 0))
  await open(); await staticPage(); await ready()
  check('reopening preserves stock without stale downloads', (await stockChoice.innerText()).includes('Deep blue'))
  await page.setViewportSize({ width: 390, height: 844 })
  await format('Line drawing')
  await shot('mobile-viewer.png')
  check('small viewport has no horizontal overflow', await exportDialog.evaluate(el => el.getBoundingClientRect().width <= innerWidth && el.scrollWidth <= el.clientWidth && el.querySelector('.gd-panel__body').scrollWidth <= el.querySelector('.gd-panel__body').clientWidth))
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('.gd-export').open && document.activeElement === window.__garden.__engine.canvas)
  check('Escape closes and restores canvas focus without blue outline', await page.evaluate(() => !document.querySelector('.gd-export').open && getComputedStyle(document.activeElement).outlineStyle === 'none'))
} catch (error) { report.errors.push(error.stack); console.error(error) }
finally { await browser.close() }
await save('report.json', JSON.stringify(report, null, 2))
if (report.errors.length || Object.values(report.checks).some(v => !v)) process.exitCode = 1
