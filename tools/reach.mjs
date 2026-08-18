// reach.mjs — DOES EVERY SCHEMA FIELD ACTUALLY REACH SOMETHING?
//
// Usage:  node tools/reach.mjs [--shot pole-wide] [--dpr 1]
//
// Boots the authored world, then boots it again with ONE field changed, and asserts the
// pixels differ. Non-zero exit if any field is inert.
//
// ── Why this tool exists ─────────────────────────────────────────────────────
// It exists because `mood.air` did not.
//
// The schema resolved it correctly. `worldFor` computed `HAZE_DENSITY × AIR_SCALE[air]`,
// `__garden.resolved()` reported it, `tests/authored.test.ts` asserted it, and the fixtures
// declared it — `maximal` asked for misted air at ×1.9 and `minimal` for clear at ×0.7.
// `atmosphere.ts` went on reading the constant from `config.ts`. Every number in the chain
// was right and the last link was missing, so six gardens rendered at one extinction and a
// no-rim sweep was published claiming to be "the thickest air a description can ask for".
//
// This is [LAWS §11](../LAWS.md)'s amendment arriving one level up. Phase 2.6 learned that a
// look-dev override a measuring tool silently drops does not FAIL — it AGREES with you, and
// three identical answers in a row is what finally exposed it. A schema field that reaches
// nothing is the same failure with a longer chain and a better disguise, because unlike a
// dropped `--look` it is visible and correct at every point except the one that matters.
//
// So the check cannot be "is the value right". It has to be "does changing it change the
// picture", which is the only question that has no way of being accidentally satisfied.
//
// ── TWO VERDICTS FOR "IT REACHES", AND THE SECOND ONE IS THE HONEST PART ─────
// A pixel diff cannot see a field whose whole effect is smaller than a frame can resolve.
// `species.blooms` is exactly that: bloom patches are capped at 5 per 26 u tile of 10–22
// dabs, so moving the multiplier across its ENTIRE range 0 → 1.5 changes 61 marks of
// 0.03–0.07 m scattered through a 130 m field, and any one framed shot will usually contain
// none of them. Three poses, two endpoints and DPR 2 all reported INERT for a field that
// demonstrably works.
//
// Forcing it to pass by hunting for a pose where it happens to show would be fitting the
// instrument to the answer. So the tool captures the LIVE MARK COUNTS alongside the pixels
// and reports three states rather than two:
//
//   ✓ REACHES        the pixels moved.
//   ~ reaches (count) the pixels did not, and the world did — the field is real and its
//                     effect is below what a single frame resolves. Not a pass to be proud
//                     of, and not a failure.
//   ✗ INERT           neither moved. The field is wired to nothing.
//
// Only the third fails the run. The middle state is what `mood.air` would NOT have produced:
// its counts were identical too, because it reached nothing at all.
//
// ── What it does NOT prove ───────────────────────────────────────────────────
// That a field reaches the RIGHT thing. `mood.air` wired to the grain would pass this. It
// proves the link exists; the contact sheets and the tone tables are what say it is the link
// the description asked for. A cheap test that catches a whole class of silent failure is
// worth having even though it is not the whole argument.

import { launch, openWorldPage, bootWorld, applyPose, applyTime, warmup, capturePng, loadShots, ensureServer, DEFAULTS, BASE_URL } from './boot.mjs'
import { imagediff } from './imagediff.mjs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * A LOOK-DEV OVERRIDE, so this gate can be asked its question of a build OTHER than the
 * shipped one — which is what it takes to tell a field that has ALWAYS reached nothing from
 * one this lane made inert. The file header already says a dropped `--look` agrees with you;
 * so does a gate that cannot be pointed at the build you are comparing against.
 */
const LOOK = (() => {
  const i = process.argv.indexOf('--look')
  return i >= 0 ? process.argv[i + 1] : undefined
})()

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

/**
 * ONE PERTURBATION PER FIELD, chosen to be the biggest legal move that field has — a field
 * nudged by a hair could be inert AND indistinguishable, and this tool is looking for the
 * link rather than for the sensitivity.
 *
 * ── THE TOOL'S OWN FIRST RUN LIED ABOUT THREE FIELDS ─────────────────────────
 * `groves.character`, `groves.scale` and `species.blooms` all reported INERT and all three
 * reach the world perfectly well. Two different mistakes, both mine, both worth keeping:
 *
 *   · THE POSE. `grove-walk` stands at the mouth of the CORRIDOR grove, which is authored
 *     rather than seeded and is blended in with `max`. Turning the seeded grove field off
 *     entirely changes nothing there — every trunk in frame belongs to the authored blob.
 *     Measured 100 u further out the same change takes trunks from 451 to 1. A reach test
 *     aimed at the one place a field cannot show is a reach test that reports the tool's
 *     framing as the engine's silence, so those two get an explicit OFF-CORRIDOR pose.
 *   · THE BASELINE. `species.blooms → 0` moves ~130 marks out of 35,606, and at
 *     `ground-detail` none of them were in frame. A field whose whole range is small needs
 *     the whole range: `from` lets a perturbation compare 0 against 1.5 rather than against
 *     the authored 1.0.
 *
 * The general lesson is the one this file exists to enforce, turned on itself: a NEGATIVE
 * result from an instrument is only evidence if the instrument could have produced a
 * positive one.
 *
 * `t` says which endpoint of the long dusk to test at, because some of these are much louder
 * at one end than at the other: the star and mote populations only exist at night.
 */

/**
 * A pose 170 u up the corridor from the grove — far enough out that the authored blob is
 * behind the witness and every tree in frame is one the SEEDED grove field put there.
 * Hand-specified rather than drawn from a manifest because no framed shot stands here: the
 * fourteen are a LOOK set and this is a probe (LAWS §7 distinguishes the two).
 */
const OFF_CORRIDOR = {
  name: 'off-corridor(probe)',
  camera: { position: [-193, 6.5, 240], target: [-193, 6.5, 150], fov: 60 },
}
const PERTURBATIONS = [
  { field: 'ground.cover', patch: (s) => ({ ...s, ground: { ...s.ground, cover: 'bare' } }) },
  { field: 'ground.regionScale', patch: (s) => ({ ...s, ground: { ...s.ground, regionScale: 2.5 } }) },
  { field: 'species.grass', patch: (s) => ({ ...s, species: { ...s.species, grass: 0 } }) },
  { field: 'species.tufts', patch: (s) => ({ ...s, species: { ...s.species, tufts: 0 } }), shot: 'ground-detail' },
  { field: 'species.trees', patch: (s) => ({ ...s, species: { ...s.species, trees: 0 } }), shot: 'grove-walk' },
  {
    field: 'species.blooms',
    // THE HARDEST FIELD IN THE TABLE TO SEE, and the numbers say why: bloom patches are
    // capped at 5 per 26 u tile of 10–22 dabs each, so the whole species is a few hundred
    // marks of 0.03–0.07 m against 388,000. Its reach test therefore needs all three levers
    // at once — the full range (0 vs 1.5, not 0 vs the authored 1), a KNEELING pose a metre
    // off the ground where a 5 cm dab is more than a pixel, and DUSK, where the near field
    // is still lit. Under-specified on any one of the three it reads INERT, which is the
    // tool's own lesson about negative results applied to its hardest case.
    from: (s) => ({ ...s, species: { ...s.species, blooms: 0 } }),
    patch: (s) => ({ ...s, species: { ...s.species, blooms: 1.5 } }),
    shot: 'kneel-marks',
    t: 0,
  },
  { field: 'groves.character', patch: (s) => ({ ...s, groves: { ...s.groves, character: 'none' } }), pose: OFF_CORRIDOR },
  { field: 'groves.scale', patch: (s) => ({ ...s, groves: { ...s.groves, scale: 2.5 } }), pose: OFF_CORRIDOR },
  { field: 'groves.corridor', patch: (s) => ({ ...s, groves: { ...s.groves, corridor: false } }), shot: 'grove-walk' },
  { field: 'grandTree.present', patch: (s) => ({ ...s, grandTree: { ...s.grandTree, present: false } }), shot: 'under-canopy' },
  { field: 'grandTree.stature', patch: (s) => ({ ...s, grandTree: { ...s.grandTree, stature: 'tall' } }), shot: 'under-canopy' },
  /**
   * `golden` RATHER THAN `blue-green`, because the table's rule is *the biggest legal move
   * that field has* and the fifth stop is now that move — the only one in `FOLIAGE_HUES` that
   * is not a green.
   *
   * Read the swap for what it is NOT, though. This probe passed on `blue-green` continuously
   * from Phase 3A while a visitor asking for gold leaves got a slightly yellower green, so
   * nothing about pointing it at the new stop is what made the stop reachable. A reach test
   * sets a field and asks whether the picture moves; it cannot ask whether the value a
   * SENTENCE wants is in the table. That question is only answered by asking the live endpoint
   * in a visitor's own words, and this file's header lesson has a third term now:
   * wired ≠ reachable by prose, and reachable ≠ in range.
   */
  { field: 'palette.register', patch: (s) => ({ ...s, palette: { ...s.palette, register: 'golden' } }), shot: 'ground-detail' },
  /**
   * THE ACCENT FIELD NEEDS A FRAME WITH BLOOMS IN IT.
   *
   * `palette.accent` chooses which three hues the bloom END of the anchor table carries; it
   * cannot move a pixel in a frame where no mark drew a bloom anchor. At the authored
   * `blooms: 'occasional'` the threshold sits above the ground layer's own hue compression, so
   * `ground-detail` contains no bloom-anchored mark at all and this probe reported the field
   * INERT — for the whole of Phase 3A onward, and still on `crown=phase26`, which is how the
   * form lane established it was not a regression.
   *
   * The field was wired. The QUESTION was unanswerable, which is LAWS §7's "a test that cannot
   * fail is not a test" met from the other end: a test that cannot pass. `from` raises the
   * bloom frequency on BOTH sides, so the two builds differ in exactly one field and that
   * field now has something to colour.
   */
  {
    field: 'palette.accent',
    from: (s) => ({ ...s, palette: { ...s.palette, blooms: 'abundant' } }),
    patch: (s) => ({ ...s, palette: { ...s.palette, blooms: 'abundant', accent: 'pale' } }),
    shot: 'ground-detail',
  },
  { field: 'palette.blooms', patch: (s) => ({ ...s, palette: { ...s.palette, blooms: 'abundant' } }), shot: 'ground-detail' },
  /**
   * `palette.bloomColour` NEEDS FLOWERS IN THE FRAME, which is a stronger requirement than
   * `palette.accent`'s.
   *
   * The accent colours every bloom-anchored MARK, so raising the bloom frequency is enough to
   * give it something to work on. This field colours the FLOWER — its petals and its head — and
   * a flower is a patch that has to exist, in frame, near enough to resolve. So the `from` side
   * raises `species.blooms` as well, on both sides, and the shot is the one aimed at the ground
   * a witness is standing on.
   *
   * If this ever reports INERT, read it before believing it: the first question is whether the
   * frame contains a flower at all (LAWS §7 — a test that cannot pass), and only the second is
   * whether the field is wired.
   */
  {
    field: 'palette.bloomColour',
    from: (s) => ({ ...s, species: { ...s.species, blooms: 1.5 }, palette: { ...s.palette, blooms: 'abundant' } }),
    patch: (s) => ({
      ...s,
      species: { ...s.species, blooms: 1.5 },
      palette: { ...s.palette, blooms: 'abundant', bloomColour: 'dusty-pink' },
    }),
    shot: 'kneel-marks',
  },
  { field: 'mood.air', patch: (s) => ({ ...s, mood: { ...s.mood, air: 'misted' } }) },
  { field: 'mood.sky', patch: (s) => ({ ...s, mood: { ...s.mood, sky: 'ember' } }), shot: 'dusk-band' },
  { field: 'poles[].bearing', patch: (s) => ({ ...s, poles: [{ ...s.poles[0], bearing: 'sw' }, ...s.poles.slice(1)] }) },
  { field: 'poles[].temperature', patch: (s) => ({ ...s, poles: [{ ...s.poles[0], temperature: 'pale-green' }, ...s.poles.slice(1)] }) },
  { field: 'poles.length', patch: (s) => ({ ...s, poles: [s.poles[0]] }), shot: 'east-rumour-wide' },
]

/** Boot the world with an explicit description, capture one shot, and report what is live. */
async function shoot(browser, schema, shot, opts, out, t) {
  const { ctx, page } = await openWorldPage(browser, opts)
  try {
    const qs = schema ? `&schema=${encodeURIComponent(JSON.stringify(schema))}` : ''
    await page.goto(`${BASE_URL}/?harness=1&dpr=${opts.dpr}${qs}`, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await page.waitForFunction(() => typeof window.__garden !== 'undefined', null, { timeout: 40_000 })
    await page.evaluate(() => window.__garden.ready)
    await applyPose(page, { ...shot.camera })
    await applyTime(page, t)
    await warmup(page, DEFAULTS.warmupFrames)
    await capturePng(page, out)
    const st = await page.evaluate(() => window.__garden.info().stats)
    return `${st.liveGroundMarks}/${st.liveFloraMarks}/${st.liveTrunks}`
  } finally {
    await ctx.close()
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const manifest = await loadShots('authored')
  const dpr = args.dpr != null ? Number(args.dpr) : 1
  const defaultShot = args.shot ?? 'pole-wide'
  const t = args.t != null ? Number(args.t) : 780 // deep night: the star and mote fields exist here
  const dir = await mkdtemp(join(tmpdir(), 'garden-reach-'))
  const opts = { dpr, look: LOOK }

  await ensureServer()
  const browser = await launch()
  const inert = []
  try {
    // A base capture per shot the table uses, so the comparison is like for like.
    const shots = new Map()
    const bases = new Map()
    for (const p of PERTURBATIONS) {
      const shot = p.pose ?? manifest.shots.find((x) => x.name === (p.shot ?? defaultShot))
      if (!shot) throw new Error(`unknown shot "${p.shot ?? defaultShot}"`)
      shots.set(p.field, shot)
    }
    // The authored description, sent through `?schema=` exactly as the perturbations are —
    // so the baseline and the variant differ ONLY in the field under test and not in how
    // they were booted.
    const authored = await (async () => {
      const { ctx, page } = await openWorldPage(browser, opts)
      try {
        await bootWorld(page, opts)
        return await page.evaluate(() => window.__garden.schema())
      } finally {
        await ctx.close()
      }
    })()
    // One base per FIELD rather than per shot, because a perturbation may move both sides
    // (`from`). Identical bases cost a capture each and buy a comparison that is like for
    // like without a special case.
    for (const p of PERTURBATIONS) {
      const out = join(dir, `base-${p.field.replace(/[^\w]/g, '_')}.png`)
      const live = await shoot(browser, p.from ? p.from(authored) : authored, shots.get(p.field), opts, out, p.t ?? t)
      bases.set(p.field, { out, live })
    }

    console.log(`reach · authored vs one-field-changed · t=${t}s · dpr ${dpr}\n`)
    for (const p of PERTURBATIONS) {
      const shot = shots.get(p.field)
      const out = join(dir, `${p.field.replace(/[^\w]/g, '_')}.png`)
      const live = await shoot(browser, p.patch(authored), shot, opts, out, p.t ?? t)
      const base = bases.get(p.field)
      const r = await imagediff(base.out, out, { tolerance: 0 })
      const pixels = !r.identical && !r.sizeMismatch
      const counts = live !== base.live
      const mark = pixels ? '✓' : counts ? '~' : '✗'
      const why = pixels
        ? `${r.changedPct.toFixed(2)}% of pixels moved`
        : counts
          ? `reaches the world, not this frame — live marks ${base.live} → ${live}`
          : 'INERT — this field reaches nothing'
      console.log(
        `  ${mark} ${p.field.padEnd(22)} ${(shot.name ?? p.shot ?? defaultShot).padEnd(20)} ` +
          `t=${String(p.t ?? t).padStart(3)}  ${why}`,
      )
      if (!pixels && !counts) inert.push(p.field)
    }
  } finally {
    await browser.close()
    await rm(dir, { recursive: true, force: true })
  }

  if (inert.length) {
    console.log(`\n✗ ${inert.length} field(s) reach nothing: ${inert.join(', ')}`)
    console.log('  A schema field that resolves, reports and reaches nothing does not FAIL —')
    console.log('  it AGREES with you. See LAWS §11 and the file header.')
    process.exit(1)
  }
  console.log(`\n✓ all ${PERTURBATIONS.length} schema fields reach the world.`)
}

await main()
