// sheet.mjs — compose captures into ONE labelled contact-sheet PNG.
//
// Usage:  node tools/sheet.mjs <img1.png> ... --out <sheet.png> [--cols 3] [--cell 640]
//   or:   node tools/sheet.mjs --dir shots/dusk --out shots/dusk-sheet.png [--cols 3]
//   or:   node tools/sheet.mjs --fixture maximal [--label dusk]        ← PER-FIXTURE MODE
//   or:   node tools/sheet.mjs --corpus [--label dusk]                 ← ALL SIX
//
// Each cell shows the capture (letterboxed to a fixed width) with its filename label on a bar
// beneath it. Cells flow left-to-right, top-to-bottom. Order follows the argument order (or, for
// --dir, the manifest order when present, else alphabetical).
//
// ── PER-FIXTURE MODE (Phase 3A) ──────────────────────────────────────────────
// One sheet per canonical garden, and the six-sheet set is the deliverable. It resolves
// the input directory and the output path from the fixture id, and orders the cells by
// THAT fixture's shot manifest — which matters, because the manifests are derived per
// world and a sparse garden's poses are not the authored one's in the same order by luck.

import sharp from 'sharp'
import { resolve, basename, dirname } from 'node:path'
import { readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { DEFAULTS, FIXTURES, loadShots } from './boot.mjs'
import { guardWrite, destination, strictArgs, reportAndExit } from './evidence.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    // `--corpus` is a FLAG, and the generic branch below would eat the next argument as
    // its value — which is how `--corpus --label night` silently rendered six dusk sheets
    // and reported them as dusk, correctly, while the caller had asked for night.
    if (a === '--corpus') args.corpus = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

const BG = { r: 12, g: 14, b: 20 } // near-black sheet backdrop, matches the night scene
const LABEL_H = 34
const PAD = 10
const GUTTER = 8

function escapeXml(s) {
  return s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]))
}

async function labelStrip(text, width) {
  const svg = `<svg width="${width}" height="${LABEL_H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" fill="#0b0e14"/>
    <text x="10" y="${LABEL_H / 2 + 5}" font-family="ui-monospace,Menlo,monospace" font-size="15" fill="#9fd7c8">${escapeXml(text)}</text>
  </svg>`
  return sharp(Buffer.from(svg)).png().toBuffer()
}

export async function sheet(paths, { out, cols = 3, cell = 640 } = {}) {
  if (!paths.length) throw new Error('no input images')
  const cellW = cell
  // Measure aspect from the first image to size cells uniformly.
  const first = await sharp(resolve(paths[0])).metadata()
  const aspect = first.height / first.width
  const imgH = Math.round(cellW * aspect)
  const cellH = imgH + LABEL_H

  const rows = Math.ceil(paths.length / cols)
  const sheetW = PAD * 2 + cols * cellW + (cols - 1) * GUTTER
  const sheetH = PAD * 2 + rows * cellH + (rows - 1) * GUTTER

  const composites = []
  for (let i = 0; i < paths.length; i++) {
    const col = i % cols
    const row = Math.floor(i / cols)
    const x = PAD + col * (cellW + GUTTER)
    const y = PAD + row * (cellH + GUTTER)
    const resized = await sharp(resolve(paths[i])).resize(cellW, imgH, { fit: 'fill' }).png().toBuffer()
    const label = await labelStrip(basename(paths[i]), cellW)
    composites.push({ input: resized, left: x, top: y })
    composites.push({ input: label, left: x, top: y + imgH })
  }

  const base = sharp({ create: { width: sheetW, height: sheetH, channels: 4, background: { ...BG, alpha: 1 } } })
  await base.composite(composites).png().toFile(guardWrite(out, { tool: 'sheet' }))
  return { out: resolve(out), cols, rows, count: paths.length, cellW, cellH, sheetW, sheetH }
}

/** Resolve --dir into an ordered list of PNG paths (manifest order if one covers them). */
async function pathsFromDir(dir, fixture = DEFAULTS.fixture) {
  const files = (await readdir(resolve(dir))).filter((f) => f.endsWith('.png'))
  let order = files
  try {
    const manifest = await loadShots(fixture)
    const rank = new Map(manifest.shots.map((s, i) => [`${s.name}.png`, i]))
    order = files.slice().sort((a, b) => (rank.has(a) ? rank.get(a) : 1e9) - (rank.has(b) ? rank.get(b) : 1e9) || a.localeCompare(b))
  } catch { order = files.sort() }
  return order.map((f) => resolve(dir, f))
}

/** Where a fixture's stills live and where its sheet goes. `authored` keeps the paths the
 *  documents already link to; the rest nest under their own id. */
export function fixturePaths(fixture, label, { lane = null } = {}) {
  const root = resolve(__dirname, '..', 'shots')
  // The INPUT stills may be read from anywhere, including sealed evidence — reading is not
  // what §13 polices. The OUTPUT sheet defaults into a lane directory, because a contact sheet
  // is a claim about a build and `shots/<label>-sheet.png` is the claim the documents link to.
  const dir =
    fixture === DEFAULTS.fixture ? resolve(root, label) : resolve(root, fixture, label)
  const laneRoot = resolve(root, 'lanes', lane ?? 'scratch')
  const out =
    fixture === DEFAULTS.fixture
      ? resolve(laneRoot, `${label}-sheet.png`)
      : resolve(laneRoot, `${fixture}-${label}-sheet.png`)
  return { dir, out }
}

/** One contact sheet for one fixture at one endpoint of the long dusk. */
export async function fixtureSheet(fixture, label = 'dusk', { cols = 2, cell = 640, lane = null, out: outOverride = null, forceDest = false } = {}) {
  const { dir, out: defaultOut } = fixturePaths(fixture, label, { lane })
  const out = destination({ requested: outOverride, fallback: defaultOut, tool: 'sheet', forceDest, quiet: true })
  const paths = await pathsFromDir(dir, fixture)
  if (!paths.length) throw new Error(`no captures in ${dir} — run: node tools/shotset.mjs --fixture ${fixture} --both`)
  return { fixture, label, ...(await sheet(paths, { out, cols, cell })) }
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = strictArgs(process.argv.slice(2), {
    tool: 'sheet',
    flags: ['out', 'cols', 'cell', 'dir', 'label', 'fixture', 'manifest', 'lane'],
    booleans: ['corpus', 'force-dest'],
  })
  const cols = args.cols ? Number(args.cols) : undefined
  const cell = args.cell ? Number(args.cell) : undefined

  if (args.corpus || args.fixture) {
    const label = args.label ?? 'dusk'
    const wanted = args.corpus ? FIXTURES : [args.fixture]
    let failed = 0
    for (const f of wanted) {
      try {
        const r = await fixtureSheet(f, label, {
          cols: cols ?? 2,
          cell: cell ?? 640,
          lane: args.lane,
          out: args.corpus ? null : args.out,
          forceDest: args['force-dest'],
        })
        console.log(`✓ ${r.fixture.padEnd(14)} ${r.label.padEnd(5)} ${r.count} shots · ${r.cols}×${r.rows} -> ${r.out}`)
      } catch (e) {
        failed++
        console.error(`✗ ${f.padEnd(14)} ${e.message}`)
      }
    }
    args.done()
    process.exit(failed ? 1 : 0)
  }

  if (!args.out) {
    console.error('usage: node tools/sheet.mjs (<img...> | --dir <dir>) --out sheet.png [--cols 3] [--cell 640]')
    console.error('   or: node tools/sheet.mjs (--fixture <id> | --corpus) [--label dusk|night]')
    process.exit(2)
  }
  const paths = args.dir ? await pathsFromDir(args.dir, args.manifest ?? DEFAULTS.fixture) : args._
  if (!paths.length) { console.error('no images'); process.exit(2) }
  const out = destination({
    requested: args.out,
    fallback: args.out,
    tool: 'sheet',
    forceDest: args['force-dest'],
  })
  const r = await sheet(paths, { out, cols: cols ?? 3, cell: cell ?? 640 })
  args.done()
  console.log(`✓ contact sheet ${r.count} shots · ${r.cols}×${r.rows} · ${r.sheetW}×${r.sheetH} -> ${r.out}`)
}
