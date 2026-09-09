// drawn-night-1, specified before the candidate in NIGHT-PAPER.md. No old target changes.
import { access, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'
import { levels } from './levels.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
const tool = 'night-grades.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['input', 'out'], booleans: [], allowPositional: false })
const input = resolve(args.input ?? ''), requested = args.out; args.done()
if (!requested) throw new Error('Provide --input and a fresh --out')
try { await access(requested); throw new Error('Output exists; use a fresh destination') } catch (e) { if (e.code !== 'ENOENT') throw e }
const out = destination({ requested, tool })
const report = { standard: 'drawn-night-1', historical: { mids: 30, p50: 55, spread: 120, nightSpread: 160, blacks: 0.5 }, frames: [], crops: [], checks: {} }
const check = (key, okay) => { report.checks[key] = okay; console.log(`${okay ? 'PASS' : 'FAIL'} ${key}`) }
const files = (await readdir(input)).filter(n => /-(0|3600)\.png$/.test(n) && !n.includes('sheet'))
if (!files.length) throw new Error('No night endpoint frames')
for (const name of files) {
  const s = await levels(join(input, name))
  report.frames.push({ name, mids: s.midtoneMassPct, p50: s.luma.p50, spread: s.brightPoleSpread, blacks: s.clippedBlackPct,
    oldMids: s.midtoneMassPct >= 30, oldMedian: s.luma.p50 >= 55, oldSpread: s.brightPoleSpread >= 120 })
}
check('all frames retain the strict black ceiling', report.frames.every(s => s.blacks < 0.5))
for (const t of [0, 3600]) {
  for (const pose of ['entrance', 'pole-wide']) {
    const frame = report.frames.find(f => f.name === `authored-${pose}-${t}.png`)
    check(`${pose} t=${t}: readable night exposure`, !!frame && frame.mids >= 30 && frame.p50 >= 55)
  }
  for (const [pose, box, minRange, maxSat] of [
    ['under-canopy', [.08, .10, .50, .60], 24, .55],
    ['valley-floor', [0, 2 / 3, 1, 1 / 3], 16, 1],
  ]) {
    const source = join(input, `authored-${pose}-${t}.png`), meta = await sharp(source).metadata()
    const left = Math.round(meta.width * box[0]), top = Math.round(meta.height * box[1])
    const rect = { left, top, width: Math.min(meta.width - left, Math.round(meta.width * box[2])), height: Math.min(meta.height - top, Math.round(meta.height * box[3])) }
    const file = guardWrite(join(out, `${pose}-${t}.png`), { tool })
    await sharp(source).extract(rect).toFile(file)
    const s = await levels(file)
    const pct = q => { let sum = 0; for (let i = 0; i < 256; i++) { sum += s.histogram[i]; if (sum >= s.pixels * q) return i } return 255 }
    const range = pct(.9) - pct(.1)
    report.crops.push({ pose, t, rect, range, minRange, p95Saturation: s.saturation.p95, maxSat })
    check(`${pose} t=${t}: mark/wash separation ≥${minRange}`, range >= minRange)
    if (maxSat < 1) check(`${pose} t=${t}: muted saturation ≤${maxSat}`, s.saturation.p95 <= maxSat)
  }
}
await writeFile(guardWrite(join(out, 'report.json'), { tool }), JSON.stringify(report, null, 2))
if (Object.values(report.checks).some(v => !v)) process.exitCode = 1
