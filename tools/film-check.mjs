// Sustained Film acceptance through the product's actual Export panel.
// Decoding happens after the browser closes, so it cannot steal recording headroom.
import { access, readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { launch, openWorldPage, ensureServer, BASE_URL, adapterLabel } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
import { sheet } from './sheet.mjs'

const tool = 'film-check.mjs', exec = promisify(execFile)
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out', 'only'], booleans: [], allowPositional: false })
const requested = args.out, only = args.only?.split(','); args.done()
if (!requested) throw new Error('Provide a fresh --out under shots/lanes/')
const out = resolve(requested)
try { await access(out); throw new Error('Output exists; choose a fresh destination') } catch (e) { if (e.code !== 'ENOENT') throw e }
destination({ requested: out, tool })
const cases = [
  { id: 'authored-walk-10', fixture: 'authored', shot: 'walk', seconds: 10 },
  { id: 'authored-orbit-20', fixture: 'authored', shot: 'orbit', seconds: 20 },
  { id: 'authored-grand-30', fixture: 'authored', shot: 'grand', seconds: 30 },
  { id: 'maximal-walk-30', fixture: 'maximal', shot: 'walk', seconds: 30 },
  { id: 'maximal-orbit-30', fixture: 'maximal', shot: 'orbit', seconds: 30 },
  { id: 'maximal-grand-30', fixture: 'maximal', shot: 'grand', seconds: 30 },
  { id: 'tending-walk-10', fixture: 'authored', shot: 'walk', seconds: 10, tending: true },
].filter(c => !only || only.includes(c.id))
if (!cases.length || only?.some(id => !cases.some(c => c.id === id))) throw new Error('Unknown Film case')
const report = { source: BASE_URL, adapter: null, cases: [], errors: [] }
const save = (name, bytes) => writeFile(guardWrite(join(out, name), { tool }), bytes)
await ensureServer()
const browser = await launch(); report.adapter = adapterLabel()
try {
  const { page } = await openWorldPage(browser, { dpr: 2 })
  await page.route('**/_vercel/insights/script.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  page.on('pageerror', e => report.errors.push(e.message))
  for (const c of cases) {
    console.log(`RECORD ${c.id}`)
    await page.goto(`${BASE_URL}/?fixture=${c.fixture}&dpr=2`)
    await page.waitForFunction(() => window.__garden?.ready); await page.evaluate(() => window.__garden.ready)
    const welcome = page.locator('.gd-welcome').getByRole('button', { name: 'Take a walk', exact: true })
    if (await welcome.isVisible()) await welcome.click()
    else {
      await page.locator('.gd-bar__leaf').click()
      await page.getByRole('menuitem', { name: 'Take a walk', exact: true }).click()
    }
    await page.getByRole('button', { name: 'Pause walk', exact: true }).click()
    await page.locator('.gd-bar__leaf').click()
    await page.getByRole('menuitem', { name: 'Export', exact: true }).click()
    await page.getByRole('button', { name: 'Export motion', exact: true }).click()
    const section = page.getByRole('dialog', { name: 'Export', exact: true })
    for (const [label, value] of [['Shot', { walk: 'Walk', orbit: 'Orbit — here', grand: 'Orbit — grand tree' }[c.shot]], ['Length', `${c.seconds} s`]]) {
      await section.getByRole('combobox', { name: label, exact: true }).click()
      await page.getByRole('option', { name: value, exact: true }).click()
    }
    const before = await page.evaluate(tending => {
      const a = window.__garden
      a.pause(); a.setTime(0); a.step(12)
      if (tending) {
        const s = structuredClone(a.schema()); s.palette.bloomColour = 'white'; s.palette.blooms = 'abundant'
        a.tend(s); a.setTime(a.tending().tStart + 2); a.step(12)
        if (a.tending().phase === 'idle') throw new Error('Tending case did not enter a transition')
      }
      return { info: a.info(), tending: a.tending() }
    }, Boolean(c.tending))
    const start = Date.now()
    await section.getByRole('button', { name: 'Record', exact: true }).click()
    await page.waitForFunction(() => document.querySelector('.gd-artwork video')?.readyState >= 2, null, { timeout: 240_000 })
    const downloading = page.waitForEvent('download')
    await section.getByRole('button', { name: 'Download', exact: true }).click()
    const download = await downloading
    await download.saveAs(guardWrite(join(out, `${c.id}.webm`), { tool }))
    await section.getByRole('button', { name: 'Record', exact: true }).waitFor({ state: 'visible' })
    await page.waitForFunction(() => document.querySelector('.gd-export').dataset.producing === 'false')
    const after = await page.evaluate(() => ({ info: window.__garden.info(), tending: window.__garden.tending() }))
    const status = await section.locator('.gd-artwork__note').innerText()
    const a = before.info, b = after.info
    const restored = a.paused === b.paused && a.walkPaused === b.walkPaused && a.walking === b.walking
      && a.t === b.t && a.frozen === b.frozen && a.dpr === b.dpr && JSON.stringify(a.pose) === JSON.stringify(b.pose)
    const transitionHeld = !c.tending || JSON.stringify(before.tending) === JSON.stringify(after.tending)
    const r = { ...c, bytes: (await readFile(join(out, `${c.id}.webm`))).length,
      wallSeconds: (Date.now() - start) / 1000, status, restored, transitionHeld, before, after }
    report.cases.push(r)
    console.log(`${c.id}: ${status} · restored ${restored} · transition held ${transitionHeld}`)
  }
} catch (e) { report.errors.push(e.stack) }
finally { await browser.close() }

for (const c of report.cases) {
  try {
    const file = join(out, `${c.id}.webm`)
    const probe = JSON.parse((await exec('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', file], { maxBuffer: 8e6 })).stdout)
    const video = probe.streams.find(s => s.codec_type === 'video')
    const packets = JSON.parse((await exec('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_packets', '-show_entries', 'packet=pts_time,duration_time', '-of', 'json', file], { maxBuffer: 8e6 })).stdout).packets
    const duration = Number(packets.at(-1).pts_time) + Number(packets.at(-1).duration_time ?? 1 / 30) - Number(packets[0].pts_time)
    const frames = Number(video.nb_read_frames)
    const decode = await exec('ffmpeg', ['-v', 'error', '-i', file, '-fps_mode', 'passthrough', '-enc_time_base', '1:1000', '-f', 'null', '-'], { maxBuffer: 8e6 })
    c.decoded = { codec: video.codec_name, width: video.width, height: video.height, frames, duration,
      effectiveFps: frames / duration, errors: decode.stderr }
    c.functionalPass = c.bytes > 1000 && frames >= c.seconds * 30 * 0.9 && !decode.stderr && c.restored && c.transitionHeld
    c.realtimePass = duration <= c.seconds * 1.1 && frames >= c.seconds * 30 * 0.97
    const files = []
    for (const [label, t] of [['start', 0], ['middle', duration * 0.5], ['end', duration * 0.96]]) {
      const image = guardWrite(join(out, `${c.id}-${label}.png`), { tool })
      await exec('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', image])
      files.push(image)
    }
    await sheet(files, { out: join(out, `${c.id}-sheet.png`), cols: 3, cell: 480 })
    console.log(`DECODE ${c.id}: ${frames} frames, ${duration.toFixed(2)}s, ${c.decoded.effectiveFps.toFixed(1)} fps · functional ${c.functionalPass} · real-time ${c.realtimePass}`)
  } catch (e) { report.errors.push(`${c.id}: ${e.stack}`) }
}
await save('report.json', JSON.stringify(report, null, 2))
if (report.errors.length || report.cases.length !== cases.length || report.cases.some(c => !c.functionalPass)) process.exitCode = 1
