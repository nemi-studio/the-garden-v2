// Report the charter's directional grades at BOTH dusk endpoints, beside the black gate.
// Reads an existing full sweep; it renders nothing and never rewrites source evidence.
import { access, readdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import sharp from 'sharp'
import { levels } from './levels.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'

const tool = 'painted-grades.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['before', 'after', 'out'], booleans: [], allowPositional: false })
const before = args.before, after = args.after, requested = args.out; args.done()
if (!before || !after || !requested) throw new Error('Provide --before, --after and a fresh --out')
const out = resolve(requested)
try { await access(out); throw new Error('Output exists; use a fresh destination') } catch (e) { if (e.code !== 'ENOENT') throw e }
destination({ requested: out, tool })
const thresholds = { midtoneMassPct: 30, p50: 55, brightPoleSpread: 120, clippedBlackPct: 0.5 }
const report = { thresholds, note: 'Mid-tones, median and pole spread are reported grades (SCHEMA §7), not per-pose gates. Blacks are a gate.', groups: [], canopyCrop: {}, frames: [] }
const names = (await readdir(after)).filter(n => /-(0|480)\.png$/.test(n) && !n.includes('-sheet'))
for (const name of names) {
  const a = await levels(join(before, name)), b = await levels(join(after, name))
  const compact = v => ({ mids: v.midtoneMassPct, p50: v.luma.p50, spread: v.brightPoleSpread,
    blacks: v.clippedBlackPct, saturation: v.saturation })
  report.frames.push({ name, before: compact(a), after: compact(b) })
}
const groups = new Map()
for (const row of report.frames) {
  const fixture = row.name.split(/-(?:rim-|pole-|under-|grove-|valley-|kneel-|star-|orbit-|crest-|south-|near-|ground-|sky-|horizon-|into-|away-|walking-|landmark-)/)[0]
  // Fixture identity is fixed by the six canonical names; pose names can evolve.
  const id = ['authored', 'sparse-meadow', 'dense-wooded', 'bloom-heavy', 'minimal', 'maximal'].find(f => row.name.startsWith(`${f}-`)) ?? fixture
  const key = `${id}/${row.name.endsWith('-480.png') ? 480 : 0}`
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push(row)
}
for (const [key, rows] of groups) {
  const aggregate = side => {
    const mean = f => rows.reduce((s, r) => s + f(r[side]), 0) / rows.length
    return { count: rows.length, meanMids: mean(v => v.mids), meanP50: mean(v => v.p50), meanSpread: mean(v => v.spread),
      maxBlacks: Math.max(...rows.map(r => r[side].blacks)), meanSaturation: mean(v => v.saturation.mean),
      belowMids: rows.filter(r => r[side].mids < 30).length, belowP50: rows.filter(r => r[side].p50 < 55).length,
      belowSpread: rows.filter(r => r[side].spread < 120).length, blackFailures: rows.filter(r => r[side].blacks >= 0.5).length }
  }
  report.groups.push({ key, before: aggregate('before'), after: aggregate('after') })
}
// Explicitly a fixed image crop, not an inferred semantic foliage mask. Same camera,
// rectangle and endpoint on both builds; it contains the near crown's painted surface.
for (const [side, dir] of [['before', before], ['after', after]]) {
  const input = join(dir, 'authored-under-canopy-0.png'), meta = await sharp(input).metadata()
  const rect = { left: Math.round(meta.width * 0.08), top: Math.round(meta.height * 0.10),
    width: Math.round(meta.width * 0.50), height: Math.round(meta.height * 0.60) }
  const file = guardWrite(join(out, `canopy-${side}.png`), { tool })
  await sharp(input).extract(rect).toFile(file)
  report.canopyCrop[side] = { rectangle: rect, ...(await levels(file)) }
}
await writeFile(guardWrite(join(out, 'report.json'), { tool }), JSON.stringify(report, null, 2))
for (const g of report.groups) console.log(`${g.key}: mids ${g.after.meanMids.toFixed(1)}%, p50 ${g.after.meanP50.toFixed(1)}, spread ${g.after.meanSpread.toFixed(1)}, max blacks ${g.after.maxBlacks.toFixed(3)}% · below directional grades ${g.after.belowMids}/${g.after.belowP50}/${g.after.belowSpread} of ${g.after.count}`)
console.log('Canopy crop saturation:', report.canopyCrop.before.saturation, '→', report.canopyCrop.after.saturation)
if (report.groups.some(g => g.after.blackFailures)) process.exitCode = 1
