// Four seeded woodland profiles at a fixed entrance anchor and night time.
// Dev-server response substitution only; no runtime flag or production mode.
import { writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { launch, openWorldPage, bootWorld, applyPose, applyTime, warmup, capturePng, adapterLabel } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
import { createHash } from 'node:crypto'
const tool = 'woodland-review.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out'], booleans: [], allowPositional: false })
const out = destination({ requested: resolve(args.out), tool }); args.done()
const report = { adapter: null, trees: [], errors: [] }, browser = await launch()
const hash = text => createHash('sha256').update(text).digest('hex')
try {
  report.adapter = adapterLabel()
  const { page } = await openWorldPage(browser, { dpr: 2, viewport: { width: 900, height: 900 } })
  page.on('pageerror', e => report.errors.push(e.message))
  await page.route('**/_vercel/insights/script.js', r => r.fulfill({ status: 200, body: '' }))
  let profile = 1
  report.audition = 'The first entrance anchor uses each production profile in turn. Other seeded trees, terrain, camera and time are held fixed. This is a profile comparison, not four unmodified gardens.'
  report.substitutions = []
  await page.route('**/src/world/paintedPlanting.ts*', async route => {
    const response = await route.fetch(), source = await response.text()
    const needle = 'const style = blossom ? 0 : anchor?.style ?? woodlandStyle(`${seed}:${tx}:${tz}:${i}`);'
    if (source.split(needle).length !== 2) throw new Error('Woodland audition: planting expression changed')
    const changed = source.replace(needle, `const style = blossom ? 0 : anchor?.style === 1 ? ${profile} : anchor?.style ?? woodlandStyle(\`${'${seed}:${tx}:${tz}:${i}'}\`);`)
    report.substitutions.push({ profile, original: hash(source), audition: hash(changed) })
    await route.fulfill({ response, body: changed })
  })
  let pose, anchor
  for (const [id, name] of ['Silver birch', 'Weeping willow', 'English oak', 'Copper beech'].entries()) {
    profile = id + 1
    await bootWorld(page, { fixture: 'authored', seed: '6q3g571v4k', dpr: 2 })
    await warmup(page)
    const trees = await page.evaluate(() => window.__garden.trees())
    anchor ??= trees.find(t => t.style === 'Silver birch')
    const tree = trees.find(t => Math.abs(t.x - anchor?.x) < .1 && Math.abs(t.z - anchor?.z) < .1)
    if (!tree || tree.style !== name) throw new Error(`Missing ${name} at the fixed anchor`)
    const base = await page.evaluate(t => window.__garden.heightFor(t.x,t.z), tree)
    pose ??= { position: [tree.x, base + 3.5, tree.z + 35], target: [tree.x, base + 8.5, tree.z], fov: 40 }
    await applyPose(page, pose); await applyTime(page, 0); await warmup(page)
    await capturePng(page, join(out, `${id + 1}-${name.toLowerCase().replaceAll(' ', '-')}.png`))
    report.trees.push({ tree, pose, t: 0 })
    console.log(name)
  }
} finally { await browser.close() }
await writeFile(guardWrite(join(out, 'report.json'), { tool }), JSON.stringify(report, null, 2))
if (report.errors.length) throw new Error(report.errors.join('\n'))
