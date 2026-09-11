// Sustained Film acceptance through the product's actual Export panel.
// Decoding happens after the browser closes, so it cannot steal recording headroom.
import { access, readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'
import { launch, openWorldPage, ensureServer, BASE_URL, adapterLabel } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
import { sheet } from './sheet.mjs'
import { imagediff } from './imagediff.mjs'
import { loopTime } from '../src/export/filmPath.ts'
import { FILM_BITRATE } from '../src/export/filmQuality.ts'

const tool = 'film-check.mjs', exec = promisify(execFile)
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out', 'only', 'bitrate-mbps', 'fps', 'dpr', 'size'], booleans: ['seam-frames'], allowPositional: false })
const requested = args.out, only = args.only?.split(','), seamFrames = args['seam-frames']
const bitrateOverride = args['bitrate-mbps'] === undefined ? null : Number(args['bitrate-mbps']) * 1e6
const fps = Number(args.fps ?? 30), dpr = Number(args.dpr ?? 2)
const expectedSize = String(args.size ?? '3840x2400').split('x').map(Number)
args.done()
if (expectedSize.length !== 2 || expectedSize.some(v => !Number.isSafeInteger(v) || v <= 0)) throw new Error('Provide the expected encoded size as WIDTHxHEIGHT')
if (![30, 60].includes(fps) || ![2, 3].includes(dpr)) throw new Error('Audition 30 or 60 fps at DPR 2 or 3')
if (bitrateOverride !== null && (!Number.isSafeInteger(bitrateOverride) || bitrateOverride <= 0 || bitrateOverride > 100e6)) {
  throw new Error('Choose a test bitrate above 0 and at most 100 Mbps')
}
if (!requested) throw new Error('Provide a fresh --out under shots/lanes/')
const out = resolve(requested)
try { await access(out); throw new Error('Output exists; choose a fresh destination') } catch (e) { if (e.code !== 'ENOENT') throw e }
destination({ requested: out, tool })
const cases = [
  { id: 'authored-walk-10', fixture: 'authored', shot: 'walk', seconds: 10 },
  { id: 'authored-walk-medium-20', fixture: 'authored', shot: 'walk', speed: 'medium', seconds: 20 },
  { id: 'authored-orbit-20', fixture: 'authored', shot: 'orbit', seconds: 20 },
  { id: 'authored-grand-30', fixture: 'authored', shot: 'grand', seconds: 30 },
  { id: 'maximal-walk-30', fixture: 'maximal', shot: 'walk', speed: 'fast', seconds: 30 },
  { id: 'maximal-orbit-30', fixture: 'maximal', shot: 'orbit', seconds: 30 },
  { id: 'maximal-grand-30', fixture: 'maximal', shot: 'grand', seconds: 30 },
  { id: 'tending-walk-10', fixture: 'authored', shot: 'walk', seconds: 10, tending: true },
  { id: 'authored-orbit360-20', fixture: 'authored', shot: 'orbit-360', seconds: 20 },
  { id: 'maximal-orbit360-20', fixture: 'maximal', shot: 'orbit-360', seconds: 20 },
  { id: 'tending-orbit360-20', fixture: 'authored', shot: 'orbit-360', seconds: 20, tending: true },
].filter(c => !only || only.includes(c.id))
if (!cases.length || only?.some(id => !cases.some(c => c.id === id))) throw new Error('Unknown Film case')
if (fps !== 30 && (cases.some(c => c.shot !== 'orbit-360') || !['127.0.0.1', 'localhost'].includes(new URL(BASE_URL).hostname))) {
  throw new Error('The 60 fps audition is limited to local development Orbit — 360 cases; Walk needs rate-aware terrain integration')
}
const report = { source: BASE_URL, bitrateOverride, fps, dpr, expectedSize, moduleOverrides: [], adapter: null, cases: [], errors: [] }
const save = (name, bytes) => writeFile(guardWrite(join(out, name), { tool }), bytes)
await ensureServer()
const browser = await launch(); report.adapter = adapterLabel()
try {
  const { page } = await openWorldPage(browser, { dpr })
  if (fps !== 30) {
    // Test-only Vite response substitution. No source file, world clock or frame
    // tolerance changes. Film retains its existing two render/settle steps per frame.
    await page.route(url => url.pathname === '/src/export/filmPath.ts', async route => {
      const response = await route.fetch(), original = await response.text()
      const declaration = /^export const FILM_FPS = 30;?$/gm
      if ([...original.matchAll(declaration)].length !== 1) throw new Error('Expected exactly one development FILM_FPS declaration')
      const body = original.replace(declaration, `export const FILM_FPS = ${fps};\nwindow.__filmTestFps = FILM_FPS;`)
      const hash = text => createHash('sha256').update(text).digest('hex')
      report.moduleOverrides.push({ url: route.request().url(), before: hash(original), after: hash(body), fps })
      await route.fulfill({ response, body })
    })
  }
  // Audition an encoder budget without changing the product or its rendering path.
  // The report distinguishes the product request, test override and browser setting.
  await page.addInitScript(bitrateOverride => {
    const NativeRecorder = window.MediaRecorder
    window.__filmEncoders = []
    window.MediaRecorder = class extends NativeRecorder {
      constructor(stream, options) {
        const selected = bitrateOverride === null ? options : { ...options, videoBitsPerSecond: bitrateOverride }
        super(stream, selected)
        const entry = { productRequested: options?.videoBitsPerSecond, requested: selected?.videoBitsPerSecond,
          effective: this.videoBitsPerSecond, mimeType: this.mimeType }
        window.__filmEncoders.push(entry)
        this.addEventListener('start', () => { entry.effective = this.videoBitsPerSecond; entry.mimeType = this.mimeType })
      }
    }
  }, bitrateOverride)
  await page.route('**/_vercel/insights/script.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  page.on('pageerror', e => report.errors.push(e.message))
  for (const c of cases) {
    console.log(`RECORD ${c.id}`)
    await page.goto(`${BASE_URL}/?fixture=${c.fixture}&dpr=${dpr}`)
    await page.waitForFunction(() => window.__garden?.ready); await page.evaluate(() => window.__garden.ready)
    if (fps !== 30 && await page.evaluate(() => window.__filmTestFps) !== fps) throw new Error('Frame-rate override was not loaded; use the local Vite development server')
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
    const choices=[['Shot', { walk: 'Walk', orbit: 'Orbit — here', grand: 'Orbit — grand tree', 'orbit-360': 'Orbit — 360' }[c.shot]]]
    if(c.shot!=='orbit-360')choices.push(['Length',`${c.seconds} s`])
    for (const [label, value] of choices) {
      await section.getByRole('combobox', { name: label, exact: true }).click()
      await page.getByRole('option', { name: value, exact: true }).click()
    }
    if (c.shot === 'walk') {
      await section.getByRole('combobox', {name:'Speed',exact:true}).click()
      const value=c.speed ?? 'slow'
      await page.getByRole('option',{name:value[0].toUpperCase()+value.slice(1),exact:true}).click()
    }
    const before = await page.evaluate(({tending,seamFrames,frames}) => {
      const a = window.__garden
      a.pause(); a.setTime(113.25); a.step(12)
      if (tending) {
        const s = structuredClone(a.schema()); s.palette.bloomColour = 'white'; s.palette.blooms = 'abundant'
        a.tend(s); a.setTime(a.tending().tStart + 2); a.step(12)
        if (a.tending().phase === 'idle') throw new Error('Tending case did not enter a transition')
      }
      const canvas=a.__engine.canvas, capture=canvas.captureStream.bind(canvas)
      window.__filmSamples=[];window.__loopImages=[]
      canvas.captureStream=(...args)=>{
        const stream=capture(...args), track=stream.getVideoTracks()[0], request=track.requestFrame.bind(track)
        track.requestFrame=()=>{const info=a.info();window.__filmSamples.push({t:info.t,pose:info.pose,ground:a.heightFor(info.pose.position[0],info.pose.position[2])});if(seamFrames&&(window.__filmSamples.length===1||window.__filmSamples.length===frames))window.__loopImages.push(canvas.toDataURL('image/png'));request()}
        return stream
      }
      return { info: a.info(), tending: a.tending() }
    }, {tending:Boolean(c.tending),seamFrames:seamFrames&&c.shot==='orbit-360',frames:c.seconds*fps})
    const start = Date.now()
    const downloading = page.waitForEvent('download', {timeout: 240_000})
    await section.getByRole('button', { name: 'Record', exact: true }).click()
    const download = await downloading
    await download.saveAs(guardWrite(join(out, `${c.id}.webm`), { tool }))
    await section.getByRole('button', { name: 'Record', exact: true }).waitFor({ state: 'visible' })
    await page.waitForFunction(() => document.querySelector('.gd-export').dataset.producing === 'false')
    const after = await page.evaluate(() => ({ info: window.__garden.info(), tending: window.__garden.tending() }))
    const encoders = await page.evaluate(() => window.__filmEncoders)
    const encoderPass = encoders.length === 1 && encoders.every(e => e.effective > 0
      && e.requested === (bitrateOverride ?? FILM_BITRATE))
    const status = await section.locator('.gd-export__motion-status').innerText()
    const samples=await page.evaluate(()=>window.__filmSamples)
    const clockPass=samples.length===c.seconds*fps && samples.every((s,i)=>{
      // loopTime is the unchanged 30 fps producer; scale its excursion for the
      // selected sample rate while preserving its exact endpoint convention.
      const expected=c.shot==='orbit-360'?before.info.t+(loopTime(before.info.t,i,c.seconds*fps)-before.info.t)*30/fps:before.info.t+i/fps
      return Math.abs(s.t-expected)<1e-9
    })
    const loopPass=c.shot!=='orbit-360'||(JSON.stringify(samples[0])===JSON.stringify(samples.at(-1))&&await section.getByRole('combobox',{name:'Speed',exact:true}).count()===0&&await section.getByRole('combobox',{name:'Length',exact:true}).count()===0)
    const noPreview=await page.locator('.gd-artwork video').count()===0 && await page.locator('.gd-artwork').isHidden()
    const orbitPass=c.shot==='walk' || (new Set(samples.map(s=>s.pose.position[1])).size===1 && samples.every(s=>s.pose.position[1]-s.ground>=6-1e-8))
    const expectedSpeed={slow:.432,medium:3.4,fast:6.1}[c.speed??'slow']
    const p=samples.at(-1)?.pose.position, p0=before.info.pose.position
    const walkPass=c.shot!=='walk' || Math.abs(Math.hypot(p[0]-p0[0],p[2]-p0[2])-expectedSpeed*(samples.length-1)/fps)<1e-8
    const a = before.info, b = after.info
    const restored = a.paused === b.paused && a.walkPaused === b.walkPaused && a.walking === b.walking
      && a.t === b.t && a.frozen === b.frozen && a.dpr === b.dpr && JSON.stringify(a.size) === JSON.stringify(b.size) && JSON.stringify(a.pose) === JSON.stringify(b.pose)
    const transitionHeld = !c.tending || JSON.stringify(before.tending) === JSON.stringify(after.tending)
    const r = { ...c, bytes: (await readFile(join(out, `${c.id}.webm`))).length,
      wallSeconds: (Date.now() - start) / 1000, status, encoders, encoderPass, restored, transitionHeld, clockPass, loopPass, noPreview, orbitPass, walkPass, before, after,
      first:samples[0],last:samples.at(-1), filename:download.suggestedFilename() }
    await save(`${c.id}-samples.json`,JSON.stringify(samples))
    if(seamFrames&&c.shot==='orbit-360'){
      const images=await page.evaluate(()=>window.__loopImages)
      for(const [i,image] of images.entries())await save(`${c.id}-raw-${i}.png`,Buffer.from(image.split(',')[1],'base64'))
      r.rawSeam=images.length===2?await imagediff(join(out,`${c.id}-raw-0.png`),join(out,`${c.id}-raw-1.png`),{tolerance:0}):{identical:false}
    }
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
      effectiveFps: frames / duration, averageBitsPerSecond: c.bytes * 8 / duration, errors: decode.stderr }
    c.resolutionPass = video.width === expectedSize[0] && video.height === expectedSize[1]
    c.functionalPass = c.bytes > 1000 && frames >= c.seconds * fps * 0.9 && !decode.stderr && c.resolutionPass && c.encoderPass && c.restored && c.transitionHeld && c.clockPass && c.loopPass && (!c.rawSeam || c.rawSeam.identical) && c.noPreview && c.orbitPass && c.walkPass
    c.realtimePass = duration <= c.seconds * 1.1 && frames >= c.seconds * fps * 0.97
    const files = []
    for (const [label, t] of [['start', 0], ['middle', duration * 0.5], ['end', duration * 0.96]]) {
      const image = guardWrite(join(out, `${c.id}-${label}.png`), { tool })
      if(c.shot==='orbit-360'&&label==='end')await exec('ffmpeg',['-v','error','-i',file,'-vf',`select='eq(n,${frames-1})'`,'-frames:v','1',image])
      else await exec('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', image])
      files.push(image)
    }
    await sheet(files, { out: join(out, `${c.id}-sheet.png`), cols: 3, cell: 480 })
    console.log(`DECODE ${c.id}: ${frames} frames, ${duration.toFixed(2)}s, ${c.decoded.effectiveFps.toFixed(1)} fps · functional ${c.functionalPass} · real-time ${c.realtimePass}`)
  } catch (e) { report.errors.push(`${c.id}: ${e.stack}`) }
}
await save('report.json', JSON.stringify(report, null, 2))
if (report.errors.length || report.cases.length !== cases.length || report.cases.some(c => !c.functionalPass || !c.realtimePass)) process.exitCode = 1
