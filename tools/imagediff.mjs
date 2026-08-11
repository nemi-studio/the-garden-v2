// imagediff.mjs — per-pixel gate between two captures. Exits non-zero if ANY pixel differs.
//
// Usage:  node tools/imagediff.mjs <a.png> <b.png> [--out <diff.png>] [--tolerance 0]
//   e.g.  node tools/imagediff.mjs shots/baseline/wide-establishing.png /tmp/rerun.png --out /tmp/diff.png
//
// Exit code 0 → identical (within tolerance); 1 → differences found; 2 → usage/size error.
// The diff image paints unchanged pixels as a dimmed greyscale of A and changed pixels hot red,
// with intensity scaled by the magnitude of the change (so subtle drift is still visible).
// --tolerance is the max per-channel 0-255 delta treated as "same" (default 0 = bit-exact gate).

import sharp from 'sharp'
import { resolve } from 'node:path'
import { guardWrite } from './evidence.mjs'

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

async function rawRGBA(path) {
  const img = sharp(resolve(path))
  const meta = await img.metadata()
  const data = await img.raw().ensureAlpha().toBuffer()
  return { data, width: meta.width, height: meta.height }
}

/** Compare two captures. Returns stats + (optionally) a written diff PNG. */
export async function imagediff(aPath, bPath, { out, tolerance = 0 } = {}) {
  const [a, b] = await Promise.all([rawRGBA(aPath), rawRGBA(bPath)])
  if (a.width !== b.width || a.height !== b.height) {
    return { sizeMismatch: true, a: [a.width, a.height], b: [b.width, b.height], changed: Infinity, total: 0, identical: false }
  }
  const { width, height } = a
  const total = width * height
  const da = a.data, db = b.data
  const diffBuf = out ? Buffer.alloc(total * 4) : null
  let changed = 0
  let maxDelta = 0
  let sumDelta = 0
  for (let i = 0, p = 0; p < total; p++, i += 4) {
    const dr = Math.abs(da[i] - db[i])
    const dg = Math.abs(da[i + 1] - db[i + 1])
    const dbl = Math.abs(da[i + 2] - db[i + 2])
    const dd = Math.max(dr, dg, dbl)
    const isDiff = dd > tolerance
    if (isDiff) { changed++; sumDelta += dd; if (dd > maxDelta) maxDelta = dd }
    if (diffBuf) {
      if (isDiff) {
        // Hot red, brighter with larger delta.
        const inten = Math.min(255, 90 + dd * 3)
        diffBuf[i] = inten; diffBuf[i + 1] = 30; diffBuf[i + 2] = 30; diffBuf[i + 3] = 255
      } else {
        // Dimmed grey backdrop from A's luma.
        const luma = (0.2126 * da[i] + 0.7152 * da[i + 1] + 0.0722 * da[i + 2]) * 0.35
        const g = luma | 0
        diffBuf[i] = g; diffBuf[i + 1] = g; diffBuf[i + 2] = g; diffBuf[i + 3] = 255
      }
    }
  }
  if (diffBuf) {
    await sharp(diffBuf, { raw: { width, height, channels: 4 } }).png().toFile(guardWrite(out, { tool: 'imagediff' }))
  }
  return {
    identical: changed === 0,
    changed,
    total,
    changedPct: (100 * changed) / total,
    maxDelta,
    meanDeltaOfChanged: changed ? sumDelta / changed : 0,
    width,
    height,
    out: out ? resolve(out) : null,
  }
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2))
  const [aPath, bPath] = args._
  if (!aPath || !bPath) {
    console.error('usage: node tools/imagediff.mjs <a.png> <b.png> [--out diff.png] [--tolerance 0]')
    process.exit(2)
  }
  const r = await imagediff(aPath, bPath, { out: args.out, tolerance: args.tolerance != null ? Number(args.tolerance) : 0 })
  if (r.sizeMismatch) {
    console.error(`✗ size mismatch: A=${r.a.join('x')} B=${r.b.join('x')}`)
    process.exit(1)
  }
  const tag = r.identical ? '✓ IDENTICAL' : '✗ DIFFER'
  console.log(`${tag}  ${r.changed.toLocaleString()}/${r.total.toLocaleString()} px (${r.changedPct.toFixed(4)}%) · maxΔ ${r.maxDelta} · meanΔ(changed) ${r.meanDeltaOfChanged.toFixed(1)}${r.out ? ` · diff -> ${r.out}` : ''}`)
  process.exit(r.identical ? 0 : 1)
}
