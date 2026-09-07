// Integration review on the REAL engine. No separate prototype world or driver.
import { access, mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { launch, openWorldPage, bootWorld, applyPose, applyTime, warmup, capturePng,
  loadShots, ensureServer, adapterLabel, FIXTURES } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
import { POSES as RIM_POSES } from './rimsweep.mjs'
import { sheet } from './sheet.mjs'

const tool = 'painted-garden.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out', 'fixtures', 'only', 'times'], booleans: ['help', 'rims', 'entrance'], allowPositional: false })
const requested = args.out, fixtures = (args.fixtures ?? 'authored').split(',')
const only = args.only?.split(','), times = (args.times ?? '0').split(',').map(Number)
const help = args.help, rims = args.rims, entrance = args.entrance; args.done()
if (help) { console.log('node tools/painted-garden.mjs --out shots/lanes/painted-garden/<fresh> [--fixtures authored,...] [--only pole-wide,under-canopy,...] [--times 0,480] [--rims] [--entrance]'); process.exit(0) }
if (!requested || fixtures.some(f => !FIXTURES.includes(f)) || times.some(t => !Number.isFinite(t) || t < 0)) throw new Error('Provide a fresh --out, valid fixtures and nonnegative times.')
const out = resolve(requested)
try { await access(out); throw new Error('Destination exists; use a fresh name.') } catch (e) { if (e.code !== 'ENOENT') throw e }
destination({ requested: out, tool }); await mkdir(out, { recursive: true }); await ensureServer()
const browser = await launch()
const report = { adapter: adapterLabel(), vision: 'painted', frames: {}, errors: [] }
try {
  const { page, ctx } = await openWorldPage(browser)
  // The deployment-only analytics endpoint does not exist on Vite. No tracking in QA.
  await page.route('**/_vercel/insights/script.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  page.on('pageerror', e => report.errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') report.errors.push(`${m.text()} ${m.location().url}`) })
  for (const fixture of fixtures) {
    const info = await bootWorld(page, { fixture })
    if (info.stats.vision !== 'painted' || !info.look.shipped) throw new Error('The painted renderer did not boot.')
    const manifest = await loadShots(fixture)
    if (entrance) {
      manifest.shots.push({ name: 'entrance', camera: info.pose })
      const blossom = await page.evaluate(() => {
        const a = window.__garden, p = a.info().pose.position
        const tree = a.trees().filter(t => t.blossom).sort((a, b) => Math.hypot(a.x-p[0],a.z-p[2])-Math.hypot(b.x-p[0],b.z-p[2]))[0]
        return tree ? { position: [tree.x + 4, a.heightFor(tree.x + 4, tree.z + 9) + 1.62, tree.z + 9],
          target: [tree.cx, tree.cy - 0.5, tree.cz], fov: 52 } : null
      })
      if (blossom) manifest.shots.push({ name: 'blossom', camera: blossom })
    }
    if (only?.some(name => !manifest.shots.some(s => s.name === name))) throw new Error(`Unknown shot for ${fixture}`)
    for (const t of times) {
      const files = []
      for (const shot of manifest.shots.filter(s => !only || only.includes(s.name))) {
        await applyPose(page, shot.camera); await applyTime(page, t); await warmup(page)
        const name = `${fixture}-${shot.name}-${t}`, file = join(out, `${name}.png`)
        await capturePng(page, file); files.push(file)
        report.frames[name] = await page.evaluate(() => window.__garden.info())
        console.log(name)
      }
      await sheet(files, { out: join(out, `${fixture}-${t}-sheet.png`), cols: 4, cell: 360 })
      if (rims) {
        const files = []
        for (const shot of RIM_POSES) {
          const camera = await page.evaluate(q => {
            const height = window.__garden.heightFor
            const p = [q.pos[0], q.pos[1] ?? height(q.pos[0], q.pos[2]) + 1.62, q.pos[2]]
            const target = [q.target[0], q.target[1] ?? p[1], q.target[2]]
            return { position: p, target, fov: q.fov }
          }, shot)
          await applyPose(page, camera); await applyTime(page, t); await warmup(page)
          const name = `${fixture}-rim-${shot.name}-${t}`, file = join(out, `${name}.png`)
          await capturePng(page, file); files.push(file)
          report.frames[name] = await page.evaluate(() => window.__garden.info())
        }
        await sheet(files, { out: join(out, `${fixture}-rims-${t}-sheet.png`), cols: 4, cell: 360 })
      }
    }
  }
  await ctx.close()
} finally {
  await browser.close()
  await writeFile(guardWrite(join(out, 'review.json'), { tool }), JSON.stringify(report, null, 2))
}
if (report.errors.length) throw new Error(report.errors.join('\n'))
