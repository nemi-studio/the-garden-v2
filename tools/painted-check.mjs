import { access, mkdir, writeFile, readFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import sharp from 'sharp'
import { launch, openWorldPage, bootWorld, applyPose, applyTime, warmup, capturePng, loadShots, ensureServer, adapterLabel, BASE_URL } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'

const tool = 'painted-check.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out'], booleans: [], allowPositional: false })
const requested = args.out; args.done()
if (!requested) throw new Error('Provide a fresh --out shots/lanes/painted-garden/<name>')
const out = resolve(requested)
try { await access(out); throw new Error('Destination exists') } catch (e) { if (e.code !== 'ENOENT') throw e }
destination({ requested: out, tool }); await mkdir(out, { recursive: true }); await ensureServer()
const report = { adapter: null, checks: {}, prints: {}, errors: [] }
const save = (name, bytes) => writeFile(guardWrite(join(out, name), { tool }), bytes)
const check = (name, okay) => { report.checks[name] = Boolean(okay); console.log(`${okay ? 'PASS' : 'FAIL'} ${name}`) }
const noAnalytics = page => page.route('**/_vercel/insights/script.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
const inspectErrors = page => {
  page.on('pageerror', e => report.errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') report.errors.push(`${m.text()} ${m.location().url}`) })
}
const frame = async page => Buffer.from((await page.evaluate(() => window.__garden.capture())).split(',')[1], 'base64')
let browser = await launch(); report.adapter = adapterLabel()
try {
  let { page, ctx } = await openWorldPage(browser)
  await noAnalytics(page); inspectErrors(page)
  await bootWorld(page, {})
  const poses = (await loadShots()).shots
  const pose = poses.find(s => s.name === 'grove-walk').camera
  const pin = async (p = pose, t = 0) => { await applyPose(page, p); await applyTime(page, t); await warmup(page); return frame(page) }
  const first = await pin()
  await pin(poses.find(s => s.name === 'valley-floor').camera)
  await pin(poses.find(s => s.name === 'pole-wide').camera)
  const returned = await pin()
  check('camera return pixels', first.equals(returned))
  if (!first.equals(returned)) { await save('path-before.png', first); await save('path-after.png', returned) }
  await page.evaluate(() => window.__garden.step(60))
  check('pinned extra steps', returned.equals(await frame(page)))
  const later = await pin(pose, 20)
  check('virtual time moves grass/light', !later.equals(first))
  check('virtual time rewind pixels', first.equals(await pin()))
  const original = await page.evaluate(() => ({ schema: window.__garden.schema(), seed: window.__garden.info().garden.seed }))
  const entry = poses.find(s => s.name === 'pole-wide').camera
  await pin(entry)
  const planting = await page.evaluate(() => window.__garden.trees())
  const anchor = await page.evaluate(async () => { const w = window.__garden.resolved(); return (await import('/src/world/paintedPlanting.ts')).paintedEntrance(w.spawn, w.facing ?? 0).find(t => t.blossom) })
  const entranceTree = planting.find(t => t.blossom && Math.abs(t.x - anchor.x) < 0.01 && Math.abs(t.z - anchor.z) < 0.01)
  check('standard entrance includes the small blossom tree', entranceTree?.height === 4.5)
  check('entry has several substantial trees', planting.filter(t => t.height >= 14 && t.height <= 21).length >= 3)
  check('tree table retains horizontal and hanging lobes', planting.every(t => t.branches === 7 && t.lobes === 12 && t.lobeH.some((h, i) => h > t.lobeR[i]) && t.lobeH.some((h, i) => t.lobeR[i] > h)))
  // Isolate the shared foliage clock: no camera, light, dusk or particle state moves.
  // Vite may version a live dependency URL after a source edit. Import that exact module
  // identity, otherwise this test changes an unused second uniform and proves nothing.
  const paintModule = await page.evaluate(() => performance.getEntriesByType('resource').find(e => /\/src\/render\/paintedGarden\.ts(?:\?|$)/.test(e.name))?.name)
  if (!paintModule) throw new Error('The live painted material module was not loaded')
  const stillGrass = await frame(page)
  await page.evaluate(async url => { (await import(url)).paintedTime.value = 3; window.__garden.__engine.render() }, paintModule)
  check('foliage wind visibly sways at a held garden time', !stillGrass.equals(await frame(page)))
  await page.evaluate(async url => { (await import(url)).paintedTime.value = 0; window.__garden.__engine.render() }, paintModule)
  check('foliage clock rewind restores pixels', stillGrass.equals(await frame(page)))
  const petalCentres = () => page.evaluate(() => Array.from(window.__garden.__engine.world.petals.cloud.mesh.geometry.getAttribute('aMarkCentre').array))
  const petalStart = await petalCentres()
  await applyTime(page, 3); await warmup(page)
  check('ambient petals change their canonical positions', JSON.stringify(petalStart) !== JSON.stringify(await petalCentres()))
  await applyTime(page, 0); await warmup(page)
  check('ambient petals rewind without accumulated motion', JSON.stringify(petalStart) === JSON.stringify(await petalCentres()))
  await pin()

  // Exercise every producer on the live engine, including both geometric drawing scales.
  await page.evaluate(() => { const a = window.__garden; a.takeWalk(); a.__engine.toggleWalkPause(); a.pause() })
  const before = await page.evaluate(() => window.__garden.info())
  const printCases = [
    ['still', { scale: 2, grain: true, timestamp: false }, 'still.png'],
    ['field', { pitch: 'fine', stock: 'cream', texture: 'weave', timestamp: false }, 'field.svg'],
    ['plate', { subject: 'grand', view: 'three-quarter', contour: 'outline', timestamp: false }, 'grand.svg'],
    ['plate', { subject: 'grove', view: 'front', contour: 'construction', timestamp: false }, 'grove.svg'],
    ['plate', { subject: 'bloom', view: 'three-quarter', contour: 'hatched', timestamp: false }, 'bloom.svg'],
    ['plate', { subject: 'whole', view: 'plan', contour: 'hatched', timestamp: false }, 'whole.svg'],
    // One-second producer smoke for each camera branch; the UI still offers 10/20/30 s.
    ...['walk', 'orbit', 'grand'].map(shot => ['film', { shot, radius: 'medium', seconds: 1 }, `film-${shot}.webm`]),
  ]
  for (const [kind, opts, name] of printCases) {
    const result = await page.evaluate(async ({ kind, opts }) => {
      const api = window.__garden, engine = api.__engine
      const producer = await import(`/src/export/${kind}.ts`)
      const made = await producer[kind](engine, { title: api.schema().title, sentence: null, seed: api.info().garden.seed }, opts)
      const b64 = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(made.blob) })
      return { b64, bytes: made.blob.size, filename: made.filename, late: made.late, frames: made.frames, info: api.info() }
    }, { kind, opts })
    const bytes = Buffer.from(result.b64.split(',')[1], 'base64'); await save(name, bytes)
    report.prints[name] = { bytes: result.bytes, filename: result.filename, late: result.late, frames: result.frames }
    check(`${name} contains artwork`, bytes.length > 1000 && (!name.endsWith('.svg') || (/<(path|circle|ellipse|line|polyline)\b/.test(bytes.toString()) && !/<image\b|<text\b/.test(bytes.toString()))))
    check(`${name} restores held walk`, result.info.paused && result.info.walking && result.info.walkPaused === before.walkPaused && result.info.t === before.t && result.info.frozen === before.frozen && JSON.stringify(result.info.pose) === JSON.stringify(before.pose) && result.info.dpr === before.dpr)
    if (kind !== 'plate') {
      const stats = await sharp(await frame(page)).stats()
      check(`${name} restores visible canvas`, stats.channels.some(c => c.mean > 10))
    }
  }
  const movingFilm = await page.evaluate(async () => {
    const a = window.__garden, e = a.__engine
    a.thawTime(); a.takeWalk()
    const before = a.info()
    await (await import('/src/export/film.ts')).film(e, { title: a.schema().title, sentence: null, seed: a.info().garden.seed }, { shot: 'walk', radius: 'medium', seconds: 1 })
    const after = a.info()
    a.step(1)
    const ticked = a.info()
    a.pause()
    return !after.frozen && !after.paused && after.walking && !after.walkPaused && after.t === before.t
      && JSON.stringify(before.pose) === JSON.stringify(after.pose) && ticked.t > after.t
  })
  check('film returns a live walk and dusk to their driver', movingFilm)
  // Plant removal must clear the new bodies, their stipple, and the CPU drawing harvest.
  await page.evaluate(() => window.__garden.leaveWalk())
  const nearPose = await page.evaluate(t => ({ position:[t.x+4,window.__garden.heightFor(t.x+4,t.z+7)+1.62,t.z+7], target:[t.cx,t.cy,t.cz], fov:52 }), entranceTree)
  await pin(nearPose)
  const remove = structuredClone(original.schema); remove.species.trees = 0; remove.grandTree.present = false
  await page.evaluate(schema => { const a = window.__garden; a.tend(schema); a.setTime(a.tending().tStart + 2); a.step(12) }, remove)
  check('crown leaves share their departing tree presence', await page.evaluate(() => {
    const flora = window.__garden.__engine.world.flora
    // Form II renders one crown grain. Legacy crown modes can also draw a near field;
    // inspect the clouds actually drawn instead of asserting on an inactive near buffer.
    const codes = [flora.crownMarks, flora.near.marks].flatMap(cloud => {
      const a = cloud.mesh.geometry.getAttribute('aMarkEmber')
      return Array.from({length:cloud.drawnMarks}, (_,i) => a.getW(i))
    })
    return codes.includes(1) && !codes.includes(2)
  }))
  await page.evaluate(() => { const a = window.__garden; a.setTime(a.tending().tStart + 30); a.step(40); a.setTime(a.info().t); a.step(12) })
  const removed = await page.evaluate(async () => {
    const a = window.__garden, h = (await import('/src/export/harvest.ts')).harvest(a.__engine)
    return { info: a.info(), tubes: h.tubes.length, balls: h.balls.length, grand: h.grandDabs.length }
  })
  check('removing trees clears painted bodies and drawing geometry', removed.info.stats.paintedMasses === 0 && removed.tubes === 0 && removed.balls === 0 && removed.grand === 0)
  check('removing trees clears all crown leaves', await page.evaluate(() => { const f=window.__garden.__engine.world.flora; return f.near.marks.liveMarks===0 && f.crownMarks.liveMarks===0 }))
  check('tending retains world seed', removed.info.garden.seed === original.seed)
  await save('after-removal.png', await frame(page))
  await page.evaluate(schema => { const a = window.__garden; a.tend(schema); a.setTime(a.tending().tStart + 30); a.step(40); a.setTime(a.info().t); a.step(12) }, original.schema)
  check('trees grow back through the same transition', await page.evaluate(() => window.__garden.info().stats.paintedMasses > 0))
  await ctx.close(); await browser.close()

  browser = await launch()
  ;({ page, ctx } = await openWorldPage(browser)); await noAnalytics(page); inspectErrors(page)
  await bootWorld(page, {})
  await applyPose(page, pose); await applyTime(page, 0); await warmup(page)
  check('fresh-process pixels', first.equals(await frame(page)))
  await ctx.close()

  // The actual product UI and actual chat form, with a deterministic endpoint response.
  ;({ page, ctx } = await openWorldPage(browser)); await noAnalytics(page); inspectErrors(page)
  let request = null
  await page.route('**/api/garden', async route => {
    request = route.request().postDataJSON()
    const schema = structuredClone(request.schema)
    const prose = request.prose.toLowerCase()
    if (prose.includes('make the blossom white')) schema.palette.bloomColour = 'white'
    else if (prose.includes('add more blossom trees')) schema.palette.blooms = 'abundant'
    else {
      schema.species.trees = 0; schema.grandTree.present = false
      schema.palette.bloomColour = 'plum'; schema.palette.register = 'teal-cool'
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, schema, seed: request.seed, notes: [], changed: ['species.trees', 'grandTree.present', 'palette'] }) })
  })
  await page.route('**/api/link', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":false}' }))
  await page.goto(`${BASE_URL}/?fixture=authored&vision=painted`)
  await page.waitForFunction(() => window.__garden?.ready); await page.evaluate(() => window.__garden.ready)
  const welcomeWalk = page.locator('.gd-welcome').getByRole('button', { name: 'Take a walk', exact: true })
  await welcomeWalk.waitFor()
  await page.screenshot({ path: guardWrite(join(out, 'welcome.png'), { tool }) })
  // Keyboard activation must close onboarding, without opening chat behind it.
  await welcomeWalk.focus(); await page.keyboard.press('Enter')
  check('welcome hands over to walk without opening chat', await page.evaluate(() => window.__garden.info().walking && !document.querySelector('dialog[open]') && document.querySelector('.gd-bar').dataset.state === 'waiting'))
  await page.getByRole('button', { name: 'Pause walk', exact: true }).click()
  const frozen = await page.evaluate(() => window.__garden.info())
  await page.waitForTimeout(180)
  check('walk pause holds view while the garden keeps moving', await page.evaluate(before => { const now = window.__garden.info(); return !now.paused && now.walkPaused && now.t > before.t && JSON.stringify(now.pose) === JSON.stringify(before.pose) }, frozen))
  await page.screenshot({ path: guardWrite(join(out, 'minimal-ui.png'), { tool }) })
  check('no prototype heading or extra overlay', await page.locator('.study-title, .painted-title, #study-ui').count() === 0)
  const send = async prose => { const box = page.getByRole('textbox', { name: 'Plant something…' }); await box.fill(prose); await box.press('Enter') }
  const settle = () => page.evaluate(() => { const a = window.__garden; a.pause(); a.setTime(a.tending().tStart + 30); a.step(40); a.setTime(a.info().t); a.step(12) })
  const shape = () => page.evaluate(() => window.__garden.trees().map(t => ({ x:t.x,z:t.z,height:t.height,lobeR:t.lobeR,lobeH:t.lobeH,lobeY:t.lobeY })))
  const beforeColour = await shape()
  const blossomCount = () => page.evaluate(() => window.__garden.trees().filter(t => t.blossom).length)
  const initialBlossoms = await blossomCount()
  await send('Make the blossom white')
  await page.waitForFunction(() => window.__garden.schema().palette.bloomColour === 'white'); await settle()
  check('chat recolours blossom without moving tree geometry', JSON.stringify(beforeColour) === JSON.stringify(await shape()))
  check('chat recolours while keeping the same blossom amount', await blossomCount() === initialBlossoms)
  await capturePng(page, join(out, 'white-blossom.png'))
  await page.evaluate(() => { window.__garden.thawTime(); window.__garden.resume() })
  await send('Add more blossom trees')
  await page.waitForFunction(() => window.__garden.schema().palette.blooms === 'abundant'); await settle()
  check('chat adds more seeded blossom trees', await blossomCount() > initialBlossoms)
  await capturePng(page, join(out, 'more-blossom.png'))
  await page.evaluate(() => { window.__garden.thawTime(); window.__garden.resume() })
  // Send through the original chat; the camera stays held and the revision can grow.
  await page.getByRole('textbox', { name: 'Plant something…' }).fill('Remove the trees and make the flowers plum')
  await page.getByRole('textbox', { name: 'Plant something…' }).press('Enter')
  await page.waitForFunction(() => window.__garden.schema().species.trees === 0)
  check('chat sends current schema, seed, and facing', request?.seed === original.seed && request?.schema?.schemaVersion === 1 && Number.isFinite(request?.facing))
  check('chat grows and applies palette with the walk held', await page.evaluate(() => !window.__garden.info().paused && window.__garden.info().walkPaused && window.__garden.schema().palette.bloomColour === 'plum'))
  await page.evaluate(() => { const a = window.__garden; a.pause(); a.setTime(a.tending().tStart + 30); a.step(40); a.setTime(a.info().t); a.step(12) })
  check('chat clears painted crowns', await page.evaluate(() => window.__garden.info().stats.paintedMasses === 0))
  await page.waitForFunction(() => location.hash.startsWith('#g='))
  check('share drops obsolete preview flag', !new URL(page.url()).searchParams.has('vision'))
  await page.locator('.gd-bar__leaf').click(); await page.getByRole('menuitem', { name: 'Export', exact: true }).click()
  const exportDialog = page.getByRole('dialog', { name: 'Export', exact: true })
  await page.getByRole('dialog', { name: 'Export', exact: true }).waitFor({ state: 'visible' })
  check('Export offers separate static and motion pages', await exportDialog.getByRole('button', { name: 'Export static', exact: true }).isVisible() && await exportDialog.getByRole('button', { name: 'Export motion', exact: true }).isVisible())
  await page.screenshot({ path: guardWrite(join(out, 'exports-ui.png'), { tool }) })
  await page.evaluate(() => { window.__garden.thawTime(); window.__garden.resume() })
  await exportDialog.getByRole('button', { name: 'Export static', exact: true }).click()
  check('exports cannot compete for the same camera', await exportDialog.getByRole('button', { name: 'Record', exact: true, includeHidden: true }).isDisabled())
  await page.waitForFunction(() => document.querySelector('.gd-export').dataset.producing === 'false' && document.querySelector('.gd-artwork img')?.complete)
  check('all three static formats remain available', await page.locator('.gd-export__choices button').count() === 3)
  const downloadPromise = page.waitForEvent('download')
  await exportDialog.getByRole('button', { name: 'Download', exact: true }).click()
  const download = await downloadPromise
  await download.saveAs(guardWrite(join(out, 'ui-still.png'), { tool }))
  check('original export UI downloads a real still', (await readFile(join(out, 'ui-still.png'))).length > 1000)
  check('live garden returns after UI export while walk stays paused', await page.evaluate(() => !window.__garden.info().paused && !window.__garden.info().frozen && window.__garden.info().walkPaused))
  // Reopening the address must use the revision, including when it began as a fixture.
  await page.goto(page.url())
  await page.waitForFunction(() => window.__garden?.ready); await page.evaluate(() => window.__garden.ready)
  check('shared garden reopens the revised schema and seed', await page.evaluate(seed => window.__garden.schema().species.trees === 0 && window.__garden.schema().palette.bloomColour === 'plum' && window.__garden.info().garden.seed === seed && window.__garden.info().stats.vision === 'painted', original.seed))
  await ctx.close()
  // New-country entry uses a different spawn AND facing from the authored fixture.
  // Cover it explicitly: losing that facing in tendTo rotates the four entrance trees.
  for (const seed of ['painted-entry-a', 'painted-entry-b', null]) {
    ;({ page, ctx } = await openWorldPage(browser)); await noAnalytics(page); inspectErrors(page)
    if (seed) await bootWorld(page, { seed })
    else {
      await page.goto(`${BASE_URL}/`)
      await page.waitForFunction(() => window.__garden?.ready); await page.evaluate(() => window.__garden.ready)
      await page.evaluate(() => { const a=window.__garden; a.pause(); a.setTime(0); a.step(12) })
    }
    const planting = await page.evaluate(async () => {
      const a=window.__garden,w=a.resolved()
      const { x, z } = (await import('/src/world/paintedPlanting.ts')).paintedEntrance(w.spawn, w.facing ?? 0).find(t => t.blossom)
      return { tree:a.trees().find(t=>t.blossom && Math.hypot(t.x-x,t.z-z)<0.01), facing:w.facing,
        geometry:JSON.stringify(a.trees().map(t=>[t.x,t.z,t.height,t.lobeR,t.lobeH,t.lobeY])) }
    })
    check(`${seed??'fresh visit'} includes the entrance blossom`, planting.tree?.height === 4.5)
    if (!seed) await capturePng(page, join(out, 'fresh-entrance.png'))
    await page.evaluate(() => { const a=window.__garden,s=structuredClone(a.schema()); s.palette.bloomColour='white'; a.tend(s); a.setTime(a.tending().tStart+30); a.step(40); a.setTime(a.info().t); a.step(12) })
    check(`${seed??'fresh visit'} recolours without rotating the entrance`, await page.evaluate(before=> {
      const a=window.__garden
      return a.resolved().facing===before.facing && JSON.stringify(a.trees().map(t=>[t.x,t.z,t.height,t.lobeR,t.lobeH,t.lobeY]))===before.geometry
    }, planting))
    if (!seed) {
      await page.evaluate(() => { const a=window.__garden,s=structuredClone(a.schema()); s.palette.blooms='none'; a.tend(s); a.setTime(a.tending().tStart+30); a.step(40); a.setTime(a.info().t); a.step(12) })
      check('no flowers removes blossom trees and ambient petals', await page.evaluate(()=>window.__garden.trees().every(t=>!t.blossom)&&window.__garden.info().stats.paintedPetals===0))
    }
    await ctx.close()
  }
} catch (e) {
  report.errors.push(e.stack); console.error(e)
} finally {
  await browser.close()
  await save('checks.json', JSON.stringify(report, null, 2))
}
if (report.errors.length || Object.values(report.checks).some(v => !v)) process.exitCode = 1
