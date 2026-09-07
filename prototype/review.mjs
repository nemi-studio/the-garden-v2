// Scoped local-study review; deliberately does not masquerade as the production __garden
// harness or declare an epoch. Uses the repository's hardware-adapter and evidence guards.
import { mkdir, writeFile, access } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { launch, openWorldPage, BASE_URL } from '../tools/boot.mjs'
import { guardWrite } from '../tools/evidence.mjs'

const { values } = parseArgs({ options: { out: { type: 'string' }, check: { type: 'boolean', default: false } } })
if (!values.out) throw new Error('Provide a fresh --out shots/lanes/passage-study/<review> directory.')
const out = resolve(values.out)
try { await access(out); throw new Error('Destination already exists; use a new review name.') }
catch (error) { if (error.code !== 'ENOENT') throw error }
guardWrite(join(out, 'entry.png'), { tool: 'prototype/review.mjs' })
await mkdir(out, { recursive: true })
let browser = await launch()
const errors = []
const logs = { url: `${BASE_URL}/prototype/?harness=1&dpr=2`, states: {}, checks: {} }
try {
  const { page, ctx } = await openWorldPage(browser)
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(logs.url)
  await page.waitForFunction(() => window.__passage?.ready, { timeout: 90000 })
  const capture = async (station, t = 0) => {
    const data = await page.evaluate(async ({ station, t }) => {
      window.__passage.pause()
      window.__passage.station(station)
      window.__passage.setTime(t)
      window.__passage.step(12)
      return await window.__passage.capture()
    }, { station, t })
    return Buffer.from(data.split(',')[1], 'base64')
  }
  const control = await capture('entry')
  for (const station of ['entry', 'canopy', 'flowers']) {
    const buffer = station === 'entry' ? control : await capture(station)
    const target = join(out, `${station}.png`)
    guardWrite(target, { tool: 'prototype/review.mjs' })
    await writeFile(target, buffer)
    logs.states[station] = await page.evaluate(() => window.__passage.info())
  }
  await capture('entry')
  const ui = join(out, 'interface.png')
  guardWrite(ui, { tool: 'prototype/review.mjs' })
  await page.screenshot({ path: ui })
  if (values.check) {
    const compare = async (name, a, b) => {
      if (a.equals(b)) return true
      const av = await sharp(a).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      const bv = await sharp(b).removeAlpha().raw().toBuffer()
      let pixels = 0, maxDelta = 0
      for (let i = 0; i < bv.length; i += 3) {
        const d = Math.max(...[0, 1, 2].map(k => Math.abs(av.data[i + k] - bv[i + k])))
        if (d) pixels++
        maxDelta = Math.max(maxDelta, d)
      }
      for (const [label, data] of [['before', a], ['after', b]]) {
        const path = join(out, `${name}-${label}.png`)
        guardWrite(path, { tool: 'prototype/review.mjs' }); await writeFile(path, data)
      }
      logs[`${name}Difference`] = { pixels, maxDelta }
      return false
    }
    logs.checks.pathIndependent = control.equals(await capture('entry'))
    await page.evaluate(() => window.__passage.step(60))
    const stepped = await page.evaluate(() => window.__passage.capture())
    logs.checks.pinnedStepIndependent = control.equals(Buffer.from(stepped.split(',')[1], 'base64'))
    const later = await capture('entry', 240)
    logs.checks.timeChangesPicture = !control.equals(later)
    logs.checks.timeReversible = await compare('time', control, await capture('entry'))
    await page.evaluate(() => window.__passage.breeze(true))
    const breeze = await capture('canopy', 20)
    await capture('flowers', 80)
    logs.checks.breezeReversible = await compare('breeze', breeze, await capture('canopy', 20))
    await ctx.close()
    // A second PROCESS, not merely a fresh document in the old GPU process (LAWS §2 A).
    await browser.close()
    browser = await launch()
    const cold = await openWorldPage(browser)
    cold.page.on('pageerror', error => errors.push(error.message))
    await cold.page.goto(logs.url)
    await cold.page.waitForFunction(() => window.__passage?.ready, { timeout: 90000 })
    const coldData = await cold.page.evaluate(async () => {
      window.__passage.station('entry'); window.__passage.setTime(0); window.__passage.step(12)
      return window.__passage.capture()
    })
    logs.checks.coldProcessIdentical = control.equals(Buffer.from(coldData.split(',')[1], 'base64'))
    // Exercise the real driver and the visible controls, independent of debug stepping.
    await cold.page.goto(`${BASE_URL}/prototype/`)
    await cold.page.waitForFunction(() => window.__passage?.ready, { timeout: 90000 })
    const read = () => cold.page.evaluate(() => window.__passage.info())
    await cold.page.getByRole('button', { name: 'Take a walk', exact: true }).click()
    const walking = await read()
    await cold.page.waitForTimeout(600)
    const moved = await read()
    logs.checks.guidedWalkMoves = moved.tour && moved.pose.position[2] < walking.pose.position[2]
    await cold.page.getByRole('button', { name: 'Pause', exact: true }).click()
    const paused = await read()
    await cold.page.waitForTimeout(200)
    logs.checks.pauseFreezesTime = paused.paused && (await read()).time === paused.time
    await cold.page.getByRole('button', { name: 'Resume', exact: true }).click()
    await cold.page.waitForTimeout(200)
    logs.checks.resumeAdvancesTime = (await read()).time > paused.time
    await cold.page.getByRole('button', { name: 'Beginning', exact: true }).click()
    const reset = await read()
    logs.checks.beginningResets = !reset.tour && reset.time < 0.5 && Math.abs(reset.pose.position[2] - 138) < 0.1
    await cold.page.getByRole('button', { name: 'Breeze off', exact: true }).click()
    logs.checks.breezeControlWorks = (await read()).breeze
    await cold.page.setViewportSize({ width: 390, height: 844 })
    const small = join(out, 'narrow-interface.png')
    guardWrite(small, { tool: 'prototype/review.mjs' })
    await cold.page.screenshot({ path: small })
    logs.checks.narrowControlsFit = await cold.page.locator('#controls').evaluate(el => {
      const r = el.getBoundingClientRect()
      return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
        && el.scrollWidth <= el.clientWidth
    })
    await cold.ctx.close()
  }
  logs.errors = errors
  const target = join(out, 'review.json')
  guardWrite(target, { tool: 'prototype/review.mjs' })
  await writeFile(target, JSON.stringify(logs, null, 2))
  console.log(JSON.stringify(logs, null, 2))
  if (errors.length || Object.values(logs.checks).some(value => !value)) process.exitCode = 1
} finally {
  await browser.close()
}
