// levels.mjs — tone statistics for an image: where the frame's light actually sits.
//
// Works on ANY image sharp can decode (png/jpg/webp/avif/…), not just harness captures — so it
// measures reference paintings/composites and v1 baseline PNGs with the same yardstick.
//
// Usage:  node tools/levels.mjs <img> [--json] [--out <stats.json>]
//   e.g.  node tools/levels.mjs shots/baseline/wide-establishing.png
//         node tools/levels.mjs refs/v2/ref-01.jpg --json
//
// Reports (Rec.709 luma on the sRGB-encoded bytes — the standard perceptual tone read):
//   · 256-bin luminance histogram
//   · % pixels clipped at black (0) and white (255)
//   · p1 / p50 / p99 luminance
//   · median luminance by image region — upper third / middle / lower third
//     (a proxy for crown vs mid vs ground)
//   · mean and p95 saturation (S = (max-min)/max per pixel)
//   · mid-tone mass — % of pixels in luminance 0.25–0.75 (64–191 of 255)
//   · bright-pole spread — p99 minus p50 luminance (how far the highlights reach past the median)
// Prints a one-line human summary; add --json for the full object on stdout.

import sharp from 'sharp'
import { resolve } from 'node:path'
import { writeFile } from 'node:fs/promises'

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') args.json = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

const luma709 = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b

/** Percentile from a 256-bin integer histogram (returns a 0-255 bin index). */
function pctFromHist(hist, totalN, p) {
  const target = p * totalN
  let cum = 0
  for (let i = 0; i < 256; i++) { cum += hist[i]; if (cum >= target) return i }
  return 255
}

function medianFromHist(hist) {
  let n = 0
  for (let i = 0; i < 256; i++) n += hist[i]
  return pctFromHist(hist, n, 0.5)
}

export async function levels(path) {
  const img = sharp(resolve(path))
  const meta = await img.metadata()
  const { width, height } = meta
  const data = await img.raw().ensureAlpha().toBuffer()
  const total = width * height

  const hist = new Uint32Array(256)
  const regionHist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)] // upper/mid/lower
  const satHist = new Uint32Array(256) // saturation quantised 0-255
  let black = 0, white = 0, midtone = 0
  const third = height / 3
  const MID_LO = 64, MID_HI = 191 // luminance 0.25–0.75 of 255 (mid-tone band)

  for (let y = 0; y < height; y++) {
    const region = y < third ? 0 : y < 2 * third ? 1 : 2
    let row = y * width * 4
    for (let x = 0; x < width; x++, row += 4) {
      const r = data[row], g = data[row + 1], b = data[row + 2]
      const l = Math.round(luma709(r, g, b))
      hist[l]++
      regionHist[region][l]++
      if (l === 0) black++
      else if (l === 255) white++
      if (l >= MID_LO && l <= MID_HI) midtone++
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
      const s = mx === 0 ? 0 : Math.round(((mx - mn) / mx) * 255)
      satHist[s]++
    }
  }

  const meanSat = (() => {
    let sum = 0
    for (let i = 0; i < 256; i++) sum += i * satHist[i]
    return sum / total / 255
  })()

  const stats = {
    file: resolve(path),
    width,
    height,
    pixels: total,
    clippedBlackPct: (100 * black) / total,
    clippedWhitePct: (100 * white) / total,
    luma: {
      p1: pctFromHist(hist, total, 0.01),
      p50: pctFromHist(hist, total, 0.5),
      p99: pctFromHist(hist, total, 0.99),
    },
    // Mid-tone mass: share of the frame that lives in the middle of the range (not crushed dark,
    // not blown out). Bright-pole spread: how far the p99 highlight reaches past the p50 median —
    // a confident bright pole shows a wide spread, a flat dark frame a narrow one.
    midtoneMassPct: (100 * midtone) / total,
    brightPoleSpread: pctFromHist(hist, total, 0.99) - pctFromHist(hist, total, 0.5),
    regionMedianLuma: {
      upperThird: medianFromHist(regionHist[0]),
      middle: medianFromHist(regionHist[1]),
      lowerThird: medianFromHist(regionHist[2]),
    },
    saturation: {
      mean: meanSat, // 0-1
      p95: pctFromHist(satHist, total, 0.95) / 255, // 0-1
    },
    histogram: Array.from(hist),
  }
  return stats
}

/** One-line human summary (0-255 luma unless noted). */
export function summarize(s) {
  return [
    `p1/p50/p99 ${s.luma.p1}/${s.luma.p50}/${s.luma.p99}`,
    `clip ${s.clippedBlackPct.toFixed(2)}%blk ${s.clippedWhitePct.toFixed(2)}%wht`,
    `region(up/mid/low) ${s.regionMedianLuma.upperThird}/${s.regionMedianLuma.middle}/${s.regionMedianLuma.lowerThird}`,
    `sat mean ${s.saturation.mean.toFixed(3)} p95 ${s.saturation.p95.toFixed(3)}`,
    `midtone ${s.midtoneMassPct.toFixed(1)}% · bright-spread ${s.brightPoleSpread}`,
  ].join(' · ')
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2))
  const path = args._[0]
  if (!path) {
    console.error('usage: node tools/levels.mjs <img.png> [--json] [--out stats.json]')
    process.exit(2)
  }
  const s = await levels(path)
  if (args.out) await writeFile(resolve(args.out), JSON.stringify(s, null, 2))
  if (args.json) console.log(JSON.stringify(s, null, 2))
  else console.log(`${path.split('/').pop()}  ${summarize(s)}`)
}
