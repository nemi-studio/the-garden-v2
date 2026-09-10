// Fixed camera, real renderer, fixed 30 Hz garden time. A review clip, not a Film preset.
import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { launch, openWorldPage, bootWorld, applyPose, applyTime, warmup, capturePng } from './boot.mjs'
import { imagediff } from './imagediff.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
const tool = 'canopy-motion.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out'], booleans: [], allowPositional: false })
const out = destination({ requested: resolve(args.out), tool }); args.done()
const report = { errors: [], checks: {} }, browser = await launch()
try {
  const { page } = await openWorldPage(browser, { dpr: 2 })
  page.on('pageerror', e => report.errors.push(e.message))
  await bootWorld(page)
  // Entrance, tilted up for the hanging edges. The camera stays fixed for the whole clip.
  const pose = await page.evaluate(() => window.__garden.getPose())
  pose.target[1] += 1.8
  await applyPose(page, pose); await applyTime(page, 0); await warmup(page)
  report.pose = pose
  await capturePng(page, join(out, 'start.png'))
  const result = await page.evaluate(async () => {
    const a = window.__garden, engine = a.__engine
    const stream = engine.canvas.captureStream(0), track = stream.getVideoTracks()[0]
    const chunks = [], recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 16000000 })
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
    const stopped = new Promise(resolve => { recorder.onstop = resolve })
    const rendered = [], start = performance.now()
    recorder.start()
    try {
      for (let i = 0; i < 360; i++) {
        // Pin through Timeline directly: camera and fields stay put, no resettle per frame.
        engine.world.timeline.setTime(i / 30)
        const at = performance.now(); a.step(1)
        await engine.renderer.backend.device.queue.onSubmittedWorkDone()
        rendered.push(performance.now() - at)
        track.requestFrame()
        await new Promise(r => setTimeout(r, Math.max(0, start + (i + 1) * 1000 / 30 - performance.now())))
      }
    } finally { recorder.stop(); await stopped; stream.getTracks().forEach(t => t.stop()) }
    const blob = new Blob(chunks, { type: 'video/webm' })
    const data = await new Promise(resolve => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob) })
    rendered.sort((a, b) => a - b)
    return { data, frames: rendered.length, p95RenderMs: rendered[Math.floor(rendered.length * .95)], wallSeconds: (performance.now() - start) / 1000 }
  })
  const { data, ...timing } = result; report.recording = timing
  await writeFile(guardWrite(join(out, 'canopy-sway.webm'), { tool }), Buffer.from(data.split(',')[1], 'base64'))
  await applyTime(page, 4); await warmup(page); await capturePng(page, join(out, 'time-4.png'))
  await applyTime(page, 0); await warmup(page); await capturePng(page, join(out, 'rewound.png'))
  report.rewind = await imagediff(join(out, 'start.png'), join(out, 'rewound.png'))
  report.motion = await imagediff(join(out, 'start.png'), join(out, 'time-4.png'))
  report.checks['time rewind is byte identical'] = report.rewind.identical
  report.checks['four seconds moves the picture'] = !report.motion.identical
  report.checks['render p95 stays under 33.3ms'] = timing.p95RenderMs < 1000 / 30
} catch (e) { report.errors.push(e.stack); console.error(e) } finally { await browser.close() }
await writeFile(guardWrite(join(out, 'report.json'), { tool }), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
if (report.errors.length || Object.values(report.checks).some(v => !v)) process.exitCode = 1
