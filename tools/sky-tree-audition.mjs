// A fixed authored garden: four poses, two pinned night times. No deployment or epoch write.
import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { launch, openWorldPage, bootWorld, loadShots, applyPose, applyTime, warmup, capturePng, adapterLabel } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
const tool = 'sky-tree-audition.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out', 'variant'], booleans: [], allowPositional: false })
const out = destination({ requested: resolve(args.out), tool })
const variant = args.variant ?? 'original'; args.done()
if (!['original', 'baseline', 'sky', 'trees', 'candidate'].includes(variant)) throw new Error('Unknown audition')
const manifest = await loadShots('authored'), report = { variant, adapter: null, frames: [] }
const browser = await launch()
try {
  report.adapter = adapterLabel()
  const { page } = await openWorldPage(browser, { dpr: 2 })
  await bootWorld(page, { look: variant === 'original' ? undefined : `audition=${variant}` })
  if (variant !== 'original') {
    const read = await page.evaluate(async () => (await import('/src/render/skyTreeStudy.ts')).SKY_TREE_STUDY)
    if (read.variant !== variant) throw new Error(`Requested ${variant}, read ${JSON.stringify(read)}`)
    report.settings = read
  }
  const entry = await page.evaluate(() => window.__garden.info().pose)
  for (const name of ['entrance', 'pole-wide', 'under-canopy', 'valley-floor']) {
    const pose = name === 'entrance' ? entry : manifest.shots.find(s => s.name === name)?.camera
    if (!pose) throw new Error(`No pose: ${name}`)
    await applyPose(page, pose)
    for (const t of [0, 3600]) {
      await applyTime(page, t); await warmup(page)
      const file = `authored-${name}-${t}.png`
      await capturePng(page, join(out, file))
      report.frames.push({ file, t, info: await page.evaluate(() => window.__garden.info()) })
      console.log(file)
    }
  }
} finally { await browser.close() }
await writeFile(guardWrite(join(out, 'report.json'), { tool }), JSON.stringify(report, null, 2))
