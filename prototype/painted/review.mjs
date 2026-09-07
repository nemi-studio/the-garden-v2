// Isolated visual-study checks, not a production __garden gate or an epoch declaration.
// Example: node prototype/painted/review.mjs --out shots/lanes/painted-study/review-01 --times dusk,mid,night --check
import { mkdir, writeFile, access } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import sharp from 'sharp'
import { launch, openWorldPage, BASE_URL, ensureServer, adapterLabel } from '../../tools/boot.mjs'
import { destination, guardWrite, strictArgs } from '../../tools/evidence.mjs'

const tool = 'prototype/painted/review.mjs'
const args = strictArgs(process.argv.slice(2), {
  tool, flags: ['out', 'only', 'times'], booleans: ['check', 'help'], allowPositional: false,
})
const requested = args.out
const only = args.only ?? 'entry,canopy,flowers,meadow'
const requestedTimes = args.times ?? 'dusk'
const check = !!args.check
const help = !!args.help
args.done()
if (help) {
  console.log('Usage: node prototype/painted/review.mjs --out <fresh-directory> [--only entry,canopy,flowers,meadow] [--times dusk,mid,night] [--check]')
  process.exit(0)
}
if (!requested) throw new Error('Provide a fresh --out shots/lanes/painted-study/<review> directory.')
const stations = [...new Set(only.split(','))]
const times = [...new Set(requestedTimes.split(','))]
if (stations.some(name => !['entry', 'canopy', 'flowers', 'meadow'].includes(name))) {
  throw new Error('Unknown --only station; choose entry,canopy,flowers,meadow.')
}
if (times.some(name => !['dusk', 'mid', 'night'].includes(name))) {
  throw new Error('Unknown --times label; choose dusk,mid,night.')
}
const out = resolve(requested)
try { await access(out); throw new Error('Destination already exists; use a new review name.') }
catch (error) { if (error.code !== 'ENOENT') throw error }
destination({ requested: out, tool })
await ensureServer()
await mkdir(out, { recursive: true })

let browser = await launch()
const errors = []
const logs = { url: `${BASE_URL}/prototype/painted/?harness=1&dpr=2`,
  adapter: adapterLabel(), stations, times, states: {}, checks: {} }
const attachErrors = page => {
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
}
const boot = async (page, url = logs.url) => {
  await page.goto(url)
  await page.waitForFunction(() => window.__painted?.ready
    || document.querySelector('#loading')?.textContent?.startsWith('The garden could not open.'), null, { timeout: 90000 })
  const state = await page.evaluate(() => window.__painted?.info())
  if (!state) throw new Error(await page.locator('#loading').textContent())
  if (state.study !== 'painted') throw new Error('The requested painted study did not boot.')
  return state
}
const save = async (filename, data) => {
  const target = guardWrite(join(out, filename), { tool })
  await writeFile(target, data)
}
try {
  const { page, ctx } = await openWorldPage(browser)
  attachErrors(page)
  const initial = await boot(page)
  const timeValues = { dusk: 0, mid: initial.settledAt / 2, night: initial.settledAt }
  const capture = async (station, t = 0) => {
    const data = await page.evaluate(async ({ station, t }) => {
      window.__painted.pause()
      window.__painted.station(station)
      window.__painted.setTime(t)
      window.__painted.step(12)
      return window.__painted.capture()
    }, { station, t })
    return Buffer.from(data.split(',')[1], 'base64')
  }
  const control = await capture('entry')
  for (const time of times) {
    for (const station of stations) {
      const buffer = station === 'entry' && time === 'dusk' ? control : await capture(station, timeValues[time])
      const name = `${station}-${time}`
      await save(`${name}.png`, buffer)
      logs.states[name] = await page.evaluate(() => window.__painted.info())
    }
  }
  await capture('entry')
  await page.screenshot({ path: guardWrite(join(out, 'interface.png'), { tool }) })
  if (check) {
    const compare = async (name, a, b) => {
      if (a.equals(b)) return true
      const av = await sharp(a).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      const bv = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      if (av.info.width !== bv.info.width || av.info.height !== bv.info.height) {
        throw new Error(`Cannot compare ${name}: capture dimensions changed.`)
      }
      let pixels = 0, maxDelta = 0
      for (let i = 0; i < bv.data.length; i += 3) {
        const d = Math.max(...[0, 1, 2].map(k => Math.abs(av.data[i + k] - bv.data[i + k])))
        if (d) pixels++
        maxDelta = Math.max(maxDelta, d)
      }
      await save(`${name}-before.png`, a)
      await save(`${name}-after.png`, b)
      logs[`${name}Difference`] = { pixels, maxDelta }
      return false
    }
    // Visit every other station before returning to the control, even in a scoped run.
    await capture('canopy'); await capture('flowers'); await capture('meadow')
    logs.checks.pathIndependent = await compare('path', control, await capture('entry'))
    await page.evaluate(() => window.__painted.step(60))
    const stepped = await page.evaluate(() => window.__painted.capture())
    logs.checks.pinnedStepIndependent = await compare('steps', control, Buffer.from(stepped.split(',')[1], 'base64'))
    const later = await capture('entry', initial.settledAt)
    logs.checks.timeChangesPicture = !control.equals(later)
    logs.checks.timeReversible = await compare('time', control, await capture('entry'))
    await page.evaluate(() => window.__painted.breeze(true))
    const breeze = await capture('canopy', 20)
    await capture('flowers', 80)
    logs.checks.breezeReversible = await compare('breeze', breeze, await capture('canopy', 20))
    await page.evaluate(() => window.__painted.breeze(false))
    logs.checks.breezeChangesPicture = !breeze.equals(await capture('canopy', 20))
    await ctx.close()
    // A second PROCESS, not just a new document sharing the old GPU process (LAWS §2 A).
    await browser.close()
    browser = await launch()
    const cold = await openWorldPage(browser)
    attachErrors(cold.page)
    await boot(cold.page)
    const coldData = await cold.page.evaluate(async () => {
      window.__painted.station('entry'); window.__painted.setTime(0); window.__painted.step(12)
      return window.__painted.capture()
    })
    logs.checks.coldProcessIdentical = await compare('cold', control, Buffer.from(coldData.split(',')[1], 'base64'))
    // Exercise the actual frame driver and visible controls on an ordinary visit.
    await boot(cold.page, `${BASE_URL}/prototype/painted/`)
    const read = () => cold.page.evaluate(() => window.__painted.info())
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
    logs.checks.beginningResets = !reset.tour && reset.time < 0.5
      && Math.abs(reset.pose.position[2] - initial.pose.position[2]) < 0.1
    await cold.page.getByRole('button', { name: 'Breeze off', exact: true }).click()
    logs.checks.breezeControlWorks = (await read()).breeze
    await cold.page.setViewportSize({ width: 390, height: 844 })
    await cold.page.screenshot({ path: guardWrite(join(out, 'narrow-interface.png'), { tool }) })
    logs.checks.narrowControlsFit = await cold.page.locator('#controls').evaluate(el => {
      const r = el.getBoundingClientRect()
      return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
        && el.scrollWidth <= el.clientWidth
    })

    // Keep these interaction checks independent: a failed gesture must still leave a
    // usable page for the remaining checks, and every failure is named in review.json.
    const checkInteraction = async (name, test) => {
      try { logs.checks[name] = !!(await test()) }
      catch (error) {
        logs.checks[name] = false
        errors.push(`${name}: ${error.message}`)
      }
    }
    const beginningPaused = async () => {
      await cold.page.getByRole('button', { name: 'Beginning', exact: true }).click()
      await cold.page.getByRole('button', { name: 'Pause', exact: true }).click()
      return read()
    }
    await checkInteraction('pausedKeyboardMovesWithoutTime', async () => {
      const before = await beginningPaused()
      try {
        await cold.page.keyboard.down('w')
        await cold.page.waitForFunction(position => {
          const now = window.__painted.info().pose.position
          return Math.hypot(now[0] - position[0], now[2] - position[2]) > 0.05
        }, before.pose.position, { timeout: 5000 })
      } finally { await cold.page.keyboard.up('w') }
      const after = await read()
      return before.paused && after.paused && after.time === before.time
    })
    await checkInteraction('liveReducedMotionStopsOptionalMotion', async () => {
      await cold.page.emulateMedia({ reducedMotion: 'no-preference' })
      await cold.page.getByRole('button', { name: 'Beginning', exact: true }).click()
      if (!(await read()).breeze) {
        await cold.page.getByRole('button', { name: 'Breeze off', exact: true }).click()
      }
      await cold.page.getByRole('button', { name: 'Take a walk', exact: true }).click()
      const before = await read()
      if (!before.tour || !before.breeze) throw new Error('Could not establish an active walk and breeze.')
      await cold.page.emulateMedia({ reducedMotion: 'reduce' })
      await cold.page.waitForFunction(() => {
        const state = window.__painted.info()
        return !state.tour && !state.breeze
      }, null, { timeout: 5000 })
      return (await cold.page.getByRole('button', { name: 'Breeze off', exact: true }).getAttribute('aria-pressed')) === 'false'
        && (await cold.page.getByRole('button', { name: 'Walk again', exact: true }).getAttribute('aria-pressed')) === 'false'
    })

    // Browser-level touch injection creates real active pointers and exercises native
    // pointer capture. DOM-dispatched PointerEvents alone cannot test capture/release.
    const touchGesture = async gesture => {
      const session = await cold.ctx.newCDPSession(cold.page)
      const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
      try { return await gesture(touch) }
      finally {
        try { await touch('touchEnd', []) }
        finally { await session.detach() }
      }
    }
    const waitForLookChange = target => cold.page.waitForFunction(previous => {
      const current = window.__painted.info().pose.target
      return Math.hypot(...current.map((value, i) => value - previous[i])) > 0.05
    }, target, { timeout: 5000 })
    await checkInteraction('pausedTouchDragChangesView', async () => {
      await beginningPaused()
      return touchGesture(async touch => {
        await touch('touchStart', [{ id: 11, x: 120, y: 400 }])
        const before = await read()
        await touch('touchMove', [{ id: 11, x: 180, y: 425 }])
        await waitForLookChange(before.pose.target)
        const after = await read()
        return after.paused && before.time === after.time
          && await cold.page.evaluate(() => document.pointerLockElement === null)
      })
    })
    await checkInteraction('secondFingerReleaseKeepsPrimaryDrag', async () => {
      await beginningPaused()
      return touchGesture(async touch => {
        const primary = { id: 11, x: 110, y: 400 }
        await touch('touchStart', [primary])
        // The primary remains a real captured pointer. Send the secondary lifecycle
        // directly to exercise its handling without pretending CDP touchEnd can retain
        // an active point (that command requires an empty touchPoints list).
        await cold.page.evaluate(() => {
          const canvas = document.querySelector('#world')
          const secondary = { bubbles: true, pointerType: 'touch', pointerId: 1000,
            isPrimary: false, clientX: 225, clientY: 440 }
          canvas.dispatchEvent(new PointerEvent('pointerdown', secondary))
          canvas.dispatchEvent(new PointerEvent('pointerup', secondary))
        })
        const before = await read()
        await touch('touchMove', [{ id: 11, x: 170, y: 420 }])
        await waitForLookChange(before.pose.target)
        const after = await read()
        return after.paused && before.time === after.time
      })
    })
    await cold.ctx.close()
  }
  logs.errors = [...new Set(errors)]
  await save('review.json', JSON.stringify(logs, null, 2))
  console.log(JSON.stringify(logs, null, 2))
  if (errors.length || Object.values(logs.checks).some(value => !value)) process.exitCode = 1
} finally {
  await browser.close()
}
