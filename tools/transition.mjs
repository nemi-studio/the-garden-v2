// transition.mjs — THE WORLD CHANGING AROUND YOU, CAPTURED AND GATED.
//
// Usage:
//   node tools/transition.mjs --all                    a triptych per corpus revision
//   node tools/transition.mjs --tend more-blooms       one of them
//   node tools/transition.mjs --verify                 byte-identity AT A PINNED τ, mid-transition
//   node tools/transition.mjs --ab                     wave vs breath, same revision, same τ
//
// Output: shots/lanes/4/transition/<tend>-<character>.png  (before · mid · after, with
// levels under each) and the individual frames beside them.
//
// ── WHAT --verify IS FOR, AND WHY IT IS THE HARD ONE ────────────────────────
// `verify.mjs` asks whether a SETTLED world is reproducible. This asks whether a world
// that is halfway through changing is — which is a strictly stronger claim, because it is
// the claim that `world = f(t, schemaA, schemaB, tStart)` is a function rather than a
// process. Two cold browser processes, the same revision, the same pinned τ, tolerance 0.
//
// If this fails, the transition has a history and the whole mechanism is wrong. That is
// exactly why it is a gate and not a screenshot.

import sharp from 'sharp'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { launch, openWorldPage, applyPose, capturePng, ensureServer, BASE_URL } from './boot.mjs'
import { imagediff } from './imagediff.mjs'
import { levels } from './levels.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const OUT = join(ROOT, 'shots', 'lanes', '4', 'transition')

const { validateSchema } = await import(join(ROOT, 'src', 'world', 'validation.ts'))
const { applyGardenFloor } = await import(join(ROOT, 'src', 'world', 'floor.ts'))
const { applyPatch, patchFromChanges, diffFields } = await import(join(ROOT, 'src', 'world', 'patch.ts'))
const { TENDS } = await import(join(ROOT, 'tests', 'gardener', 'tends.ts'))
const { RECORDINGS, TEND_RECORDINGS, answerOf, patchOf } = await import(join(ROOT, 'tests', 'gardener', 'mock.ts'))
const { GRAND_TREE_XZ } = await import(join(ROOT, 'src', 'world', 'config.ts'))
import { guardWrite, reportAndExit } from './evidence.mjs'

const SEED = 'the-garden-v2'

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--all') args.all = true
    else if (a === '--verify') args.verify = true
    else if (a === '--ab') args.ab = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

const settle = (raw, defaults) => applyGardenFloor(validateSchema({ ...raw, schemaVersion: 1 }, defaults).schema).schema

/** Every corpus revision, resolved to the pair of schemas it is between. */
function revisions() {
  const byTend = new Map()
  const out = []
  const from = (b) => {
    if ('garden' in b) {
      const rec = RECORDINGS.get(b.garden)
      return rec ? settle(answerOf(rec)) : null
    }
    return byTend.get(b.tend) ?? null
  }
  for (const t of TENDS) {
    const rec = TEND_RECORDINGS.get(t.id)
    const a = from(t.base)
    if (!rec || !a) continue
    const b = settle(applyPatch(a, patchFromChanges(patchOf(rec))), a)
    byTend.set(t.id, b)
    out.push({ id: t.id, said: t.said, a, b, changed: diffFields(a, b).filter((p) => p !== 'title' && p !== 'note') })
  }
  return out
}

async function open(browser, opts, url) {
  const { ctx, page } = await openWorldPage(browser, opts)
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
  await page.waitForFunction(() => typeof window.__garden !== 'undefined', null, { timeout: 40_000 })
  await page.evaluate(() => window.__garden.ready)
  return { ctx, page }
}

/**
 * Stand where the witness wakes, facing WHAT THIS REVISION IS ABOUT — derived from this
 * garden's own world (LAWS §7), never a hand-copied coordinate. The wave radiates from the
 * spawn, so this is also the one place from which the transition's character is legible.
 *
 * ── AND THE SECOND POSE, WHICH THIS TOOL SHIPPED WITHOUT ─────────────────────
 * The first version aimed at the destination for every revision, which is right for twelve
 * of thirteen and silently wrong for the thirteenth. `great-tree` is *"there should be one
 * enormous old tree"* — the one revision that ADDS AN OBJECT — and `GRAND_TREE_XZ` is a
 * fixed authored position on the AUTHORED pole's sightline, so in a garden whose light lies
 * elsewhere the landmark arrives behind the camera. The sheet showed three identical frames
 * while a 22,000-mark tree grew out of frame. Exactly the failure `makeshots.mjs` exists to
 * prevent — a pose that still renders and has stopped testing what it claims — reached
 * through a tool nobody thought of as a manifest.
 *
 * So a revision that touches the landmark is framed on the landmark. It is derived here
 * rather than added to `tools/shots.json` deliberately: that manifest's fourteen poses are
 * what `verify.mjs` reports 56/56 over and what every contact sheet in this project is,
 * and a fifteenth would move a published number to fix a picture in a different tool.
 */
async function poseAtSpawn(page, aimAtLandmark = false) {
  return page.evaluate(
    ({ grand, aimAtLandmark }) => {
      const G = window.__garden
      const w = G.resolved()
      const [sx, sz] = w.spawn
      const p = w.poles[0].position
      const target = aimAtLandmark ? [grand[0], 14, grand[1]] : [p[0], 12, p[2]]
      // Nearer subject, tighter lens: a landmark 60 u away at fov 50 is a shape on the
      // horizon, and what this frame has to show is a canopy closing over a clearing.
      return { position: [sx, G.heightFor(sx, sz) + 1.6, sz], target, fov: aimAtLandmark ? 62 : 50 }
    },
    { grand: GRAND_TREE_XZ, aimAtLandmark },
  )
}

/** Apply a revision and pin the world at a τ. Returns what the world says about itself. */
async function atTau(page, schema, tau) {
  return page.evaluate(
    ({ schema, tau }) => {
      const G = window.__garden
      if (schema) {
        G.setTime(0)
        G.step(2)
        G.tend(schema)
      }
      const t0 = G.tending().tStart
      G.setTime(t0 + tau)
      G.step(2)
      const i = G.info()
      return {
        tau,
        phase: G.tending().phase,
        behind: G.tending().behind,
        live: i.stats.liveGroundMarks + i.stats.liveFloraMarks,
        union: i.stats.liveUnion,
        draws: i.stats.drawCalls,
        digest: i.garden.digest,
        from: i.garden.from,
      }
    },
    { schema, tau },
  )
}

const BG = { r: 12, g: 14, b: 20 }
const LABEL_H = 44
const PAD = 10
const GUTTER = 8
const esc = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c])

/** before · mid · after, side by side, with what each frame measures under it. */
async function sheet(frames, outPath, title) {
  const metas = await Promise.all(frames.map((f) => sharp(f.path).metadata()))
  const w = Math.round(metas[0].width / 2)
  const h = Math.round(metas[0].height / 2)
  const sheetW = PAD * 2 + w * frames.length + GUTTER * (frames.length - 1)
  const sheetH = PAD * 2 + h + LABEL_H + 26

  const layers = []
  for (let i = 0; i < frames.length; i++) {
    const left = PAD + i * (w + GUTTER)
    layers.push({ input: await sharp(frames[i].path).resize(w, h).toBuffer(), left, top: PAD + 26 })
    const l = frames[i].levels
    const svg = `<svg width="${w}" height="${LABEL_H}"><style>text{font:11px monospace;fill:#8fa0b4}</style>
      <text x="0" y="14">${esc(frames[i].label)}</text>
      <text x="0" y="30" fill="#5d6b7c">p50 ${l.luma.p50}  mid ${l.midtoneMassPct.toFixed(1)}%  clip-blk ${l.clippedBlackPct.toFixed(2)}%</text></svg>`
    layers.push({ input: Buffer.from(svg), left, top: PAD + 26 + h + 4 })
  }
  layers.push({
    input: Buffer.from(
      `<svg width="${sheetW - PAD * 2}" height="22"><style>text{font:13px monospace;fill:#c9d4e0}</style><text x="0" y="15">${esc(title)}</text></svg>`,
    ),
    left: PAD,
    top: 4,
  })

  await sharp({ create: { width: sheetW, height: sheetH, channels: 3, background: BG } })
    .composite(layers)
    .png()
    .toFile(guardWrite(outPath, { tool: 'transition' }))
}

async function triptych(browser, rev, character) {
  const url = `${BASE_URL}/?harness=1&dpr=1&tend=${character}&schema=${encodeURIComponent(JSON.stringify(rev.a))}`
  const { ctx, page } = await open(browser, { dpr: 1 }, url)
  const aimAtLandmark = rev.changed.some((p) => p.startsWith('grandTree'))
  await applyPose(page, await poseAtSpawn(page, aimAtLandmark))

  const shape = await page.evaluate(() => window.__garden.tending().shape)
  /**
   * WHERE "MID" IS depends on what the frame is looking at.
   *
   * The wave reaches the near ground in the first second and the far edge in the last, so a
   * mid frame at 45% of the window catches the near field halfway through — which is right
   * for a revision about the ground and wrong for one about the landmark, whose delay is
   * clamped to the end of the window and which therefore grows in the last 0.7 s. A fixed
   * fraction would have shown a tree that had not started yet and called it "mid".
   */
  const mid = aimAtLandmark ? shape.duration - shape.window * 0.45 : shape.duration * 0.45
  const marks = [
    { tau: -0.2, label: 'before' },
    { tau: mid, label: `mid · τ ${mid.toFixed(2)}s` },
    { tau: shape.duration + 0.5, label: 'after' },
  ]

  const frames = []
  let first = true
  for (const m of marks) {
    const state = await atTau(page, first ? rev.b : null, m.tau)
    first = false
    const path = join(OUT, `${rev.id}-${character}-${m.label.split(' ')[0]}.png`)
    await capturePng(page, path)
    frames.push({ path, label: m.label, levels: await levels(path), state })
  }
  await ctx.close()

  const title =
    `${rev.id} · "${rev.said}" · ${character} · moved: ${rev.changed.join(', ') || '(nothing)'}` +
    (aimAtLandmark ? ' · framed on the landmark' : '')
  await sheet(frames, join(OUT, `${rev.id}-${character}.png`), title)
  const behind = Math.max(...frames.map((f) => f.state.behind))
  const union = Math.max(...frames.map((f) => f.state.union))
  console.log(
    `  ${behind === 0 ? '✓' : '✗'} ${rev.id.padEnd(18)} ${character.padEnd(7)} ` +
      `union ${String(union).padStart(7)}  behind ${behind}  ${rev.changed.length} field(s)`,
  )
  return { behind, union }
}

/**
 * BYTE-IDENTITY AT A PINNED τ, INCLUDING MID-TRANSITION.
 *
 * Two cold processes, the same revision, the same τ. And the second half is the one that
 * makes it a real test: the same τ reached by STEPPING THROUGH the transition must equal
 * the same τ reached by jumping straight to it — path independence, applied to a world that
 * is halfway through changing.
 */
async function verify(browser, rev) {
  const taus = [0.3, 1.2, 2.4, 3.6]
  let pass = 0
  let fail = 0
  const tmp = join(OUT, '_verify')
  await mkdir(tmp, { recursive: true })

  for (const tau of taus) {
    const shots = []
    for (const run of [0, 1]) {
      const url = `${BASE_URL}/?harness=1&dpr=1&schema=${encodeURIComponent(JSON.stringify(rev.a))}`
      const { ctx, page } = await open(browser, { dpr: 1 }, url)
      await applyPose(page, await poseAtSpawn(page))
      if (run === 1) {
        // Reach the same τ by WALKING THROUGH the transition rather than jumping to it.
        await page.evaluate(
          ({ schema, tau }) => {
            const G = window.__garden
            G.setTime(0)
            G.step(2)
            G.tend(schema)
            const t0 = G.tending().tStart
            for (let k = 1; k <= 8; k++) {
              G.setTime(t0 + (tau * k) / 8)
              G.step(1)
            }
          },
          { schema: rev.b, tau },
        )
      } else {
        await atTau(page, rev.b, tau)
      }
      const p = join(tmp, `${rev.id}-t${tau}-${run}.png`)
      await capturePng(page, p)
      shots.push(p)
      await ctx.close()
    }
    const d = await imagediff(shots[0], shots[1], { tolerance: 0 })
    if (d.changed === 0) {
      pass++
      console.log(`  ✓ τ ${String(tau).padEnd(5)} identical — jumped to and walked to are the same world`)
    } else {
      fail++
      console.log(`  ✗ τ ${String(tau).padEnd(5)} ${d.changed} px at maxΔ ${d.maxDelta} — THE TRANSITION HAS A HISTORY`)
    }
  }
  return { pass, fail }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  await ensureServer()
  await mkdir(OUT, { recursive: true })
  const revs = revisions()
  if (revs.length === 0) {
    console.error('no tend corpus recorded — `node tools/record.mjs --live --tends`')
    process.exit(2)
  }

  const browser = await launch()
  let bad = 0

  if (args.verify) {
    console.log('byte-identity at a pinned τ, MID-TRANSITION · two cold processes, tolerance 0\n')
    // The revision that moves the most: if any transition has a history, this one does.
    const rev = revs.find((r) => r.id === (args.tend ?? 'wilder')) ?? revs[0]
    console.log(`  ${rev.id} · "${rev.said}" · ${rev.changed.length} field(s) moved\n`)
    const r = await verify(browser, rev)
    console.log(`\n${r.fail ? '✗' : '✓'} ${r.pass}/${r.pass + r.fail} pinned τ byte-identical.`)
    bad += r.fail
  } else if (args.ab) {
    console.log('THE A/B · the same revision, the same τ, two transition characters\n')
    const rev = revs.find((r) => r.id === (args.tend ?? 'wilder')) ?? revs[0]
    for (const character of ['wave', 'breath']) {
      const r = await triptych(browser, rev, character)
      bad += r.behind
    }
  } else {
    const wanted = args.tend ? revs.filter((r) => r.id === args.tend) : revs
    console.log(`before · mid · after, ${wanted.length} revision(s), character ${args.character ?? 'wave'}\n`)
    for (const rev of wanted) {
      const r = await triptych(browser, rev, args.character ?? 'wave')
      bad += r.behind
    }
    console.log(`\n  sheets in shots/lanes/4/transition/`)
  }

  await browser.close()
  if (bad) {
    console.log('\n  A non-zero `behind` means the rebuild schedule lost a frame to the wave —')
    console.log('  a tile learned its second world late, which is a POP. TENDING.md §4.7.')
    process.exit(1)
  }
}

await main().catch(reportAndExit)
