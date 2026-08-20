// gardens.mjs — THE GATE SUITE, OVER THE GARDENS PROSE MADE.
//
// Usage:
//   node tools/gardens.mjs                 all twelve
//   node tools/gardens.mjs --only <id,id>
//   node tools/gardens.mjs --dpr 2 --keep
//
// Exit 0 → every prose garden is deterministic and holds the charter's placed blacks.
//
// ── What it runs, and why it is not `verify.mjs --fixture <id>` ──────────────
// `verify.mjs` runs four determinism checks × fourteen framed poses × two endpoints, per
// fixture. That is the right shape for six standing worlds with hand-derived manifests and
// the wrong shape for twelve gardens that exist because somebody typed a sentence: it is
// 1,344 captures, and eleven of the fourteen poses would be aimed at furniture these
// worlds do not have.
//
// So this is the same QUESTIONS at corpus scale:
//
//   A · COLD-BOOT REPRODUCIBILITY — the same shot in two browser processes, byte-identical,
//       at tolerance 0. LAWS §7: determinism is the gate with no annotations, and a world a
//       language model described does not get to buy its way out of byte-identity any more
//       than a fixture does.
//   B · THE LINK IS THE WORLD — the same garden booted from `?schema=` and from `#g=…`
//       must be byte-identical. This is the claim the whole share format rests on, and it
//       is the one claim no unit test can make: `tests/share.test.ts` proves the schema
//       survives the wire, and only a pixel diff proves the WORLD does.
//   C · BLACKS ARE PLACED, NOT CRUSHED — LAWS §6, over every garden. A law, not a grade.
//   D · THE VALUE STRUCTURE, REPORTED — mid-tone mass, p50 and bright-spread, printed and
//       not asserted. These are GRADES (SCHEMA.md §7 learned that the hard way: `p50 ≥ 55`
//       turned out to measure how much sky is in frame), so the corpus reports them and the
//       reader judges. A gate that failed a garden for being a wood would be a gate that
//       forbids woods.
//
// ── THE POSES ARE DERIVED PER WORLD (LAWS §7) ────────────────────────────────
// Three, from that garden's own resolved world: where the witness wakes facing its
// destination, the same place kneeling, and the same place looking up. Never a hand-copied
// coordinate — the authored manifest's fourteen poses are aimed at the authored world's
// crest, valley and canopy spot, and pointing them at a garden that has none of those is
// exactly the failure `makeshots.mjs` exists to prevent, arriving through the back door.

import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import {
  applyPose,
  applyTime,
  capturePng,
  ensureServer,
  launch,
  openWorldPage,
  warmup,
  BASE_URL,
  DEFAULTS,
} from './boot.mjs'
import { imagediff } from './imagediff.mjs'
import { levels } from './levels.mjs'
import { reportAndExit } from './evidence.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const RECORDED = resolve(__dirname, '..', 'tests', 'gardener', 'recorded')
const TENDED = resolve(__dirname, '..', 'tests', 'gardener', 'tended')

const { validateSchema } = await import(resolve(__dirname, '..', 'src', 'world', 'validation.ts'))
const { applyGardenFloor } = await import(resolve(__dirname, '..', 'src', 'world', 'floor.ts'))
const { encodeGarden } = await import(resolve(__dirname, '..', 'src', 'world', 'share.ts'))
const { applyPatch, patchFromChanges } = await import(resolve(__dirname, '..', 'src', 'world', 'patch.ts'))
const { TENDS } = await import(resolve(__dirname, '..', 'tests', 'gardener', 'tends.ts'))

const SEED = 'the-garden-v2'
/** LAWS §6, and the only value target this file ASSERTS. Everything else it reports. */
const CLIP_BLACK_MAX = 0.5

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--keep') args.keep = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

/** One recorded answer, through the endpoint's own boundary — validate then floor — so what
 *  is gated is the world somebody would actually be handed. */
const settle = (raw, from) => applyGardenFloor(validateSchema({ ...raw, schemaVersion: 1 }, from).schema).schema

const gardenOf = (schema, id, source) => ({ id, source, schema, share: encodeGarden({ schema, seed: SEED }) })

/**
 * Every recorded garden — THE GROWN ONES AND THE TENDED ONES.
 *
 * ── WHY THE TENDS ARE HERE, AS OF THE RANGE LANE ─────────────────────────────
 *
 * They were not, and that was a hole with a familiar shape. This gate exists because *a stop
 * no end-to-end gate boots is a stop nobody will notice breaking* (DECISIONS, 2026-08-18) —
 * and it booted the thirteen GROWN gardens only, while a stop reached by a TEND was booted by
 * nothing at all. `palette.register: plum` is reached by "Purple trees.", which is a tend,
 * because a colour finding comes from somebody standing in a garden asking it to change. So
 * three new stops would have shipped with the charter checks run on none of them.
 *
 * A tend's garden is its base with its patch applied, exactly as `tools/record.mjs` computes
 * it: a recorded grow, or the RESULT of an earlier tend (`emptier-again` stands on `emptier`,
 * `deeper-copper` on `turning`). The chain is walked in corpus order, which is the order it
 * was recorded in.
 */
async function corpus() {
  const files = (await readdir(RECORDED)).filter((f) => f.endsWith('.json')).sort()
  const out = []
  const grown = new Map()
  for (const f of files) {
    const doc = JSON.parse(await readFile(join(RECORDED, f), 'utf8'))
    const text = doc.response.content.find((b) => b.type === 'text')?.text
    const schema = settle(JSON.parse(text))
    grown.set(doc.id, schema)
    out.push(gardenOf(schema, doc.id, doc.source))
  }

  const tended = new Map()
  for (const t of TENDS) {
    const from = 'garden' in t.base ? grown.get(t.base.garden) : tended.get(t.base.tend)
    if (!from) continue
    let doc
    try {
      doc = JSON.parse(await readFile(join(TENDED, `${t.id}.json`), 'utf8'))
    } catch {
      continue
    }
    const text = doc.response.content.find((b) => b.type === 'text')?.text
    // THE DEFAULTS ARE THE GARDEN BEING TENDED, which is the endpoint's own rule: a malformed
    // revision degrades toward the world under your feet rather than toward the authored one.
    const schema = settle(applyPatch(from, patchFromChanges(JSON.parse(text))), from)
    tended.set(t.id, schema)
    out.push(gardenOf(schema, `${t.id}(tend)`, doc.source))
  }
  return out
}

async function open(browser, opts, url) {
  const { ctx, page } = await openWorldPage(browser, opts)
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
  await page.waitForFunction(() => typeof window.__garden !== 'undefined', null, { timeout: 40_000 })
  await page.evaluate(() => window.__garden.ready)
  const info = await page.evaluate(() => window.__garden.info())
  if (!info.stats || info.stats.terrainTris < 1000) throw new Error('world did not build')
  return { ctx, page, info }
}

const bySchema = (g, dpr) => `${BASE_URL}/?harness=1&dpr=${dpr}&schema=${encodeURIComponent(JSON.stringify(g.schema))}`
/** `?harness=1` AND a fragment: the harness contract (paused, driverless) applied to the
 *  world a share link carries. The fragment is what is under test; the flag is what makes
 *  the frame deterministic. */
const byLink = (g, dpr) => `${BASE_URL}/?harness=1&dpr=${dpr}#g=${g.share}`

/**
 * THREE POSES, DERIVED FROM THIS GARDEN'S OWN WORLD.
 *
 * `spawn` and the primary pole come from `__garden.resolved()`, and the eye height comes
 * from `heightFor` — the one height function (LAWS §4), asked rather than assumed.
 */
async function posesFor(page) {
  return page.evaluate(() => {
    const G = window.__garden
    const R = G.resolved()
    const [x, z] = R.spawn
    const eye = G.heightFor(x, z) + 1.68
    const pole = R.poles[0].position
    // Toward the destination — the first thing this world's witness sees.
    const d = Math.hypot(pole[0] - x, pole[2] - z)
    const tx = x + ((pole[0] - x) / d) * 200
    const tz = z + ((pole[2] - z) / d) * 200
    return [
      { name: 'wake', camera: { position: [x, eye, z], target: [tx, pole[1] * 0.06 + eye, tz], fov: 46 } },
      // A metre off the ground: where the near-field marks are more than a pixel, which is
      // the pose `reach.mjs` had to learn about for `species.blooms`.
      { name: 'kneel', camera: { position: [x, G.heightFor(x, z) + 0.9, z], target: [tx, G.heightFor(x, z) + 0.75, tz], fov: 46 } },
      // Up. The vault where there is one, the sky where there is not — and for a garden
      // with no canopy this is not an empty test, it is the no-rim question asked upward.
      { name: 'vault', camera: { position: [x, eye, z], target: [x + 0.01, eye + 12, z], fov: 60 } },
    ]
  })
}

/** Live marks, read once the world has settled at the last pose taken. */
async function liveStats(page) {
  return page.evaluate(() => {
    const st = window.__garden.info().stats
    return { liveGroundMarks: st.liveGroundMarks, liveFloraMarks: st.liveFloraMarks, liveTrunks: st.liveTrunks }
  })
}

async function shoot(page, pose, out, t) {
  await applyPose(page, { ...pose.camera })
  await applyTime(page, t)
  await warmup(page, DEFAULTS.warmupFrames)
  await capturePng(page, out)
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const dpr = args.dpr != null ? Number(args.dpr) : 2
  const opts = { dpr }
  const only = args.only ? new Set(String(args.only).split(',').map((s) => s.trim())) : null
  const gardens = (await corpus()).filter((g) => !only || only.has(g.id))
  const dir = await mkdtemp(join(tmpdir(), 'garden-corpus-'))

  await ensureServer()
  const browser = await launch()
  const failures = []
  const table = []

  try {
    const sources = new Set(gardens.map((g) => g.source))
    console.log(`the prose corpus · ${gardens.length} gardens · dpr ${dpr} · recordings: ${[...sources].join(', ')}\n`)

    for (const g of gardens) {
      // ── A · cold-boot reproducibility, two separate browser contexts ──
      const a = await open(browser, opts, bySchema(g, dpr))
      const poses = await posesFor(a.page)
      for (const p of poses) await shoot(a.page, p, join(dir, `${g.id}.${p.name}.A.png`), 0)
      // Back to `wake`, so the counts below describe the frame the table reports on.
      await shoot(a.page, poses[0], join(dir, `${g.id}.wake.A2.png`), 0)
      // AFTER the poses, never before. `?harness=1` boots with a single step, and the mark
      // fields are camera-relative tilings that build as the camera settles — so stats read
      // at boot report a world that has not finished happening. The first version of this
      // file read them at `open()` and reported 30 live ground marks for a LUSH garden,
      // which sent a whole afternoon after a floor bug that did not exist. A statistic read
      // before the thing it measures has settled is not a low number, it is a wrong one.
      const liveA = await liveStats(a.page)
      await a.ctx.close()

      const b = await open(browser, opts, bySchema(g, dpr))
      for (const p of poses) await shoot(b.page, p, join(dir, `${g.id}.${p.name}.B.png`), 0)
      await b.ctx.close()

      // ── B · the link is the world ──
      const c = await open(browser, opts, byLink(g, dpr))
      const linkDigest = c.info.garden.digest
      for (const p of poses) await shoot(c.page, p, join(dir, `${g.id}.${p.name}.L.png`), 0)
      await shoot(c.page, poses[0], join(dir, `${g.id}.wake.L2.png`), 0)
      const liveC = await liveStats(c.page)
      await c.ctx.close()

      const marks = { g: liveA.liveGroundMarks, f: liveA.liveFloraMarks, t: liveA.liveTrunks }
      let repro = true
      let viaLink = true
      for (const p of poses) {
        const rA = await imagediff(join(dir, `${g.id}.${p.name}.A.png`), join(dir, `${g.id}.${p.name}.B.png`), { tolerance: 0 })
        const rL = await imagediff(join(dir, `${g.id}.${p.name}.A.png`), join(dir, `${g.id}.${p.name}.L.png`), { tolerance: 0 })
        if (!rA.identical || rA.sizeMismatch) {
          repro = false
          failures.push(`A/${g.id}/${p.name}: ${rA.changed} px differ (maxΔ ${rA.maxDelta})`)
        }
        if (!rL.identical || rL.sizeMismatch) {
          viaLink = false
          failures.push(`B/${g.id}/${p.name}: the link renders a different world (${rL.changed} px, maxΔ ${rL.maxDelta})`)
        }
      }
      if (liveA.liveGroundMarks !== liveC.liveGroundMarks || liveA.liveFloraMarks !== liveC.liveFloraMarks) {
        viaLink = false
        failures.push(`B/${g.id}: the link grew a different number of marks`)
      }
      // The digest is the canonical serialisation of the schema the engine actually built
      // from. Compared across the two boots, it separates "the link carried a different
      // garden" from "the same garden rendered differently" — one is a codec bug and the
      // other is an engine bug, and a pixel diff alone cannot tell them apart.
      if (linkDigest !== a.info.garden.digest) {
        viaLink = false
        failures.push(`B/${g.id}: the link decoded to a different schema`)
      }

      // ── C · blacks placed, and D · the value structure ──
      const lv = await levels(join(dir, `${g.id}.wake.A.png`))
      const blacksOk = lv.clippedBlackPct <= CLIP_BLACK_MAX
      if (!blacksOk) failures.push(`C/${g.id}: ${lv.clippedBlackPct.toFixed(2)}% of pixels clipped black`)

      table.push({ id: g.id, marks, lv })
      console.log(
        `  ${repro && viaLink && blacksOk ? '✓' : '✗'} ${g.id.padEnd(24)}` +
          ` repro ${repro ? '✓' : '✗'}  link ${viaLink ? '✓' : '✗'}  blacks ${blacksOk ? '✓' : '✗'}` +
          `   live ${String(marks.g).padStart(6)}/${String(marks.f).padStart(6)}/${String(marks.t).padStart(4)}` +
          `   digest ${linkDigest === a.info.garden.digest ? 'ok' : 'MISMATCH'}`,
      )
    }

    // ── the reported grades ──
    console.log('\n  value structure at the wake pose, dusk — REPORTED, NOT ASSERTED (SCHEMA.md §7)\n')
    console.log(`    ${'garden'.padEnd(24)}${'mid-tone'.padStart(10)}${'p50'.padStart(7)}${'spread'.padStart(9)}${'clip-blk'.padStart(10)}`)
    for (const r of table) {
      console.log(
        `    ${r.id.padEnd(24)}${(r.lv.midtoneMassPct.toFixed(1) + '%').padStart(10)}${String(r.lv.luma.p50).padStart(7)}` +
          `${String(r.lv.brightPoleSpread).padStart(9)}${(r.lv.clippedBlackPct.toFixed(2) + '%').padStart(10)}`,
      )
    }
    console.log(
      '\n    A wood is darker than a meadow and a bare plain has more sky in it. These are\n' +
        '    grades and they differ per garden BY DESIGN — the only law in this table is the\n' +
        '    last column, and it is asserted above.',
    )
  } finally {
    await browser.close()
    if (!args.keep) await rm(dir, { recursive: true, force: true })
    else console.log(`\n(captures kept in ${dir})`)
  }

  const total = gardens.length * (3 * 2 + 1)
  if (failures.length) {
    console.log(`\n✗ ${failures.length} failure(s):`)
    for (const f of failures) console.log(`    ${f}`)
    console.log('\n  A determinism failure here is an ENGINE bug (LAWS §2) — read the signature')
    console.log('  before the exit code: eight pixels at maxΔ 1 is a shared GPU, and a structural')
    console.log('  change is what a real one looks like (LAWS §7).')
    console.log('  A LINK failure is a codec bug: the schema survived the wire and the world did not.')
    process.exit(1)
  }
  console.log(
    `\n✓ ${total}/${total} checks — every prose garden is bit-identical across two cold boots,\n` +
      '  renders identically from its share link as from its schema, and places its blacks.',
  )
}

await main().catch(reportAndExit)
