// epoch.mjs — THE IDENTITY EPOCH PROTOCOL (LAWS §13, §16, §17).
//
// Usage:
//   node tools/epoch.mjs --judge --lane 4          triptychs of the three worst frames
//   node tools/epoch.mjs --judge --lane 4 --worst 5
//   node tools/epoch.mjs --list                    every epoch, oldest first
//   node tools/epoch.mjs --declare <name> --lane 4 --note "..."     ON CALVIN'S NOD ONLY
//
// ── WHY AN EPOCH AND NOT A RE-RECORD ────────────────────────────────────────
// LAWS §13 makes recorded evidence immutable and lets a lane that INTENDS to change the
// picture name new evidence. Phase 4 found the case §13 did not cover: a lane that changes
// the picture WITHOUT intending to, because identity turns out to be a property of the
// compiled shader rather than of the arithmetic in it (§16).
//
// The answer is not a lower tolerance — a threshold would decide by arithmetic exactly the
// thing that has to be decided by looking. It is an EPOCH:
//
//   1. JUDGE. The three worst frames by maxΔ, as a triptych — old, new, and the difference
//      amplified — at 1:1 on the worst region, because a 0.2% diff at maxΔ 4 is invisible
//      in a downscaled thumbnail and invisible is the whole question. A person looks.
//   2. DECLARE. On the nod, and only then: a new directory BESIDE the old evidence, never
//      over it, carrying the diff summary, the bisection that named the cause, and the law
//      it was declared under. The old epoch stays forever.
//   3. PIN. `identity.mjs` diffs against the CURRENT epoch and says which one by name, so
//      "byte-identical" is always a sentence with a date in it.
//
// An epoch is a fact about a build, and this file makes the fact durable. What it cannot do
// — deliberately — is declare one without a person having looked.

import sharp from 'sharp'
import { mkdir, readFile, readdir, copyFile, writeFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative, resolve } from 'node:path'
import { imagediff } from './imagediff.mjs'
import { guardWrite, unsealForDeclare, reportAndExit } from './evidence.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const SHOTS = resolve(ROOT, 'shots')
const EPOCHS = join(SHOTS, 'epochs')
const INDEX = join(EPOCHS, 'index.json')

// THE NIGHT ENDPOINT, IMPORTED. It was `780` in `epochPaths` below — the sixth copy of the
// same fact this lane found, and the one that would have re-recorded an epoch's night sweep
// at a `t` past the end of the evening. See `T_SETTLE` in `src/world/config.ts`.
const { T_SETTLE } = await import(join(ROOT, 'src', 'world', 'config.ts'))

/**
 * THE FIRST EPOCH IS NOT IN `shots/epochs/`, and that is deliberate.
 *
 * Phase 3A's evidence lives at `shots/rimsweep-{dusk,night}/` and every document in this
 * project points at those paths. Moving it to make the index tidy would break the
 * append-only law in the act of implementing it, so the index REFERS to it where it is.
 */
const PHASE_3A = {
  name: 'phase-3a',
  declaredIn: 'BASELINE-V2.md (Phase 3A appendix)',
  declaredAt: '2026-08-04',
  dirs: { dusk: 'rimsweep-dusk', night: 'rimsweep-night' },
  sheets: { dusk: 'rimsweep-dusk-sheet.png', night: 'rimsweep-night-sheet.png' },
  note: 'The world as Phase 2.6 shipped it, expressed as a schema and rendered byte-identical to the pre-schema build.',
}

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--judge') args.judge = true
    else if (a === '--list') args.list = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

/** Every declared epoch, oldest first. Phase 3A is always the first. */
export async function epochs() {
  let extra = []
  try {
    extra = JSON.parse(await readFile(INDEX, 'utf8'))
  } catch {
    /* no epoch has been declared yet — Phase 3A is the only one */
  }
  return [PHASE_3A, ...extra]
}

/** The epoch a lane is measured against: the most recently declared one. */
export async function currentEpoch() {
  const all = await epochs()
  return all[all.length - 1]
}

/**
 * Absolute paths for an epoch's two sweeps and — WHERE IT HAS THEM — its two sheets.
 *
 * `sheets` is nullable in the index and `form2` is declared with `null`, which every reader
 * here dereferenced anyway: `--list` and `identity.mjs` both died on
 * `Cannot read properties of null (reading 'dusk')`, so the current epoch could not be listed
 * or diffed against at all. Found while checking that this lane moved no sealed frame, which
 * is the check the tool exists for.
 *
 * A sheet is a COMPOSITE of the frames beside it, so an epoch without one is an epoch with
 * less evidence, not a broken one — the 24 frames are the claim and the sheets are how a
 * person reads them. So it is optional here, and `identity.mjs` skips a comparison it has no
 * file for rather than inventing one.
 */
export function epochPaths(e) {
  const base = e.name === PHASE_3A.name ? SHOTS : join(EPOCHS, e.name)
  const sheet = (k) => (e.sheets?.[k] ? join(base, e.sheets[k]) : null)
  return {
    dusk: { dir: join(base, e.dirs.dusk), sheet: sheet('dusk'), t: 0 },
    night: { dir: join(base, e.dirs.night), sheet: sheet('night'), t: e.times?.night ?? T_SETTLE },
  }
}

// ── the judgement ─────────────────────────────────────────────────────────────

const BG = { r: 10, g: 12, b: 17 }
const PAD = 12
const GUTTER = 8
const esc = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c])

async function rawRGB(path) {
  const { data, info } = await sharp(path).raw().toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height, channels: info.channels }
}

/**
 * THE WINDOW WHERE THE DIFFERENCE ACTUALLY IS.
 *
 * A frame is 2560×1600 and 0.24% of it is changed. Downscaled to a thumbnail that is
 * nothing — which is exactly the answer a threshold would give, and exactly why this is an
 * eye-judgement instead. So the triptych shows a 1:1 crop, and this finds where to put it:
 * the `w × h` window containing the most changed pixels, by a summed-area table over a
 * coarse grid.
 */
function worstWindow(a, b, w, h) {
  const CELL = 32
  const cols = Math.ceil(a.width / CELL)
  const rows = Math.ceil(a.height / CELL)
  const grid = new Float64Array(cols * rows)
  const ch = a.channels
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      const i = (y * a.width + x) * ch
      const d = Math.max(
        Math.abs(a.data[i] - b.data[i]),
        Math.abs(a.data[i + 1] - b.data[i + 1]),
        Math.abs(a.data[i + 2] - b.data[i + 2]),
      )
      // Weighted by the delta, not just counted: ten pixels at maxΔ 7 is a more interesting
      // place to look than a hundred at maxΔ 1.
      if (d > 0) grid[((y / CELL) | 0) * cols + ((x / CELL) | 0)] += d
    }
  }
  const cw = Math.ceil(w / CELL)
  const chh = Math.ceil(h / CELL)
  let best = { x: 0, y: 0, score: -1 }
  for (let gy = 0; gy + chh <= rows; gy++) {
    for (let gx = 0; gx + cw <= cols; gx++) {
      let s = 0
      for (let y = gy; y < gy + chh; y++) for (let x = gx; x < gx + cw; x++) s += grid[y * cols + x]
      if (s > best.score) best = { x: gx * CELL, y: gy * CELL, score: s }
    }
  }
  return {
    left: Math.min(best.x, Math.max(0, a.width - w)),
    top: Math.min(best.y, Math.max(0, a.height - h)),
    width: Math.min(w, a.width),
    height: Math.min(h, a.height),
  }
}

/** |a − b| × amplification, as an image. Grey where nothing moved. */
async function amplifiedDiff(a, b, amp, region) {
  const w = region ? region.width : a.width
  const h = region ? region.height : a.height
  const out = Buffer.alloc(w * h * 3)
  const ch = a.channels
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = (region ? region.left : 0) + x
      const sy = (region ? region.top : 0) + y
      const i = (sy * a.width + sx) * ch
      const o = (y * w + x) * 3
      const dr = Math.abs(a.data[i] - b.data[i])
      const dg = Math.abs(a.data[i + 1] - b.data[i + 1])
      const db = Math.abs(a.data[i + 2] - b.data[i + 2])
      const d = Math.max(dr, db, dg)
      if (d === 0) {
        // The unchanged frame, dimmed, so the eye can see WHERE in the picture it is.
        const l = Math.round((a.data[i] * 0.3 + a.data[i + 1] * 0.6 + a.data[i + 2] * 0.1) * 0.28)
        out[o] = out[o + 1] = out[o + 2] = l
      } else {
        const v = Math.min(255, d * amp)
        out[o] = Math.min(255, 60 + v)
        out[o + 1] = Math.round(v * 0.25)
        out[o + 2] = Math.round(v * 0.25)
      }
    }
  }
  return sharp(out, { raw: { width: w, height: h, channels: 3 } })
}

/**
 * One frame's judgement sheet.
 *
 * Top row: the whole frame, three ways, at a third. Bottom row: the same three at 1:1,
 * cropped to the window that holds most of the difference. The bottom row is the one that
 * decides — the top row is only there so you know where in the picture you are looking.
 */
async function judgeSheet(oldPath, newPath, outPath, meta, amp) {
  const [a, b] = await Promise.all([rawRGB(oldPath), rawRGB(newPath)])
  const CROP_W = 620
  const CROP_H = 400
  const region = worstWindow(a, b, CROP_W, CROP_H)

  const thumbW = Math.round(a.width / 4)
  const thumbH = Math.round(a.height / 4)

  const fullDiff = await (await amplifiedDiff(a, b, amp, null)).resize(thumbW, thumbH).png().toBuffer()
  const cropDiff = await (await amplifiedDiff(a, b, amp, region)).png().toBuffer()

  const cell = [
    { input: await sharp(oldPath).resize(thumbW, thumbH).png().toBuffer(), label: `${meta.epoch} (recorded)` },
    { input: await sharp(newPath).resize(thumbW, thumbH).png().toBuffer(), label: `lane ${meta.lane} (this build)` },
    { input: fullDiff, label: `difference × ${amp}` },
  ]
  const crop = [
    { input: await sharp(oldPath).extract(region).png().toBuffer(), label: `${meta.epoch} · 1:1` },
    { input: await sharp(newPath).extract(region).png().toBuffer(), label: `lane ${meta.lane} · 1:1` },
    { input: cropDiff, label: `difference × ${amp} · 1:1` },
  ]

  const rowW = PAD * 2 + thumbW * 3 + GUTTER * 2
  const cropRowW = PAD * 2 + CROP_W * 3 + GUTTER * 2
  const sheetW = Math.max(rowW, cropRowW)
  const TITLE_H = 52
  const LABEL_H = 20
  const sheetH = TITLE_H + thumbH + LABEL_H + 26 + CROP_H + LABEL_H + PAD * 2

  const layers = []
  const title =
    `<svg width="${sheetW - PAD * 2}" height="${TITLE_H}">` +
    `<style>.t1{font:15px monospace;fill:#e6edf5}.t2{font:12px monospace;fill:#8fa0b4}</style>` +
    `<text class="t1" x="0" y="17">${esc(meta.file)}</text>` +
    `<text class="t2" x="0" y="35">${esc(meta.summary)}</text>` +
    `<text class="t2" x="0" y="48">crop at 1:1 from (${region.left}, ${region.top}) — the ${CROP_W}×${CROP_H} window holding most of the difference</text></svg>`
  layers.push({ input: Buffer.from(title), left: PAD, top: PAD })

  for (let i = 0; i < 3; i++) {
    const left = PAD + i * (thumbW + GUTTER)
    layers.push({ input: cell[i].input, left, top: TITLE_H + PAD })
    layers.push({
      input: Buffer.from(
        `<svg width="${thumbW}" height="${LABEL_H}"><style>text{font:11px monospace;fill:#8fa0b4}</style><text x="0" y="13">${esc(cell[i].label)}</text></svg>`,
      ),
      left,
      top: TITLE_H + PAD + thumbH + 3,
    })
  }
  const cropTop = TITLE_H + PAD + thumbH + LABEL_H + 26
  for (let i = 0; i < 3; i++) {
    const left = PAD + i * (CROP_W + GUTTER)
    layers.push({ input: crop[i].input, left, top: cropTop })
    layers.push({
      input: Buffer.from(
        `<svg width="${CROP_W}" height="${LABEL_H}"><style>text{font:11px monospace;fill:#8fa0b4}</style><text x="0" y="13">${esc(crop[i].label)}</text></svg>`,
      ),
      left,
      top: cropTop + CROP_H + 3,
    })
  }

  await sharp({ create: { width: sheetW, height: sheetH, channels: 3, background: BG } })
    .composite(layers)
    .png()
    .toFile(guardWrite(outPath, { tool: 'epoch' }))
  return region
}

async function judge(args) {
  const lane = args.lane ?? '4'
  const worst = Number(args.worst ?? 3)
  const amp = Number(args.amp ?? 24)
  const epoch = await currentEpoch()
  const paths = epochPaths(epoch)
  const laneDir = join(SHOTS, 'lanes', lane)
  const out = join(laneDir, 'epoch-judgement')
  await mkdir(out, { recursive: true })

  console.log(`epoch judgement · lane "${lane}" against epoch "${epoch.name}"\n`)

  const all = []
  for (const label of ['dusk', 'night']) {
    const oldDir = paths[label].dir
    const newDir = join(laneDir, `rimsweep-${label}`)
    const s = await stat(newDir).catch(() => null)
    if (!s) {
      console.error(`✗ nothing rendered at ${relative(ROOT, newDir)} — run \`node tools/identity.mjs --lane ${lane}\` first.`)
      process.exit(2)
    }
    for (const f of (await readdir(oldDir)).filter((x) => x.endsWith('.png')).sort()) {
      const d = await imagediff(join(oldDir, f), join(newDir, f), { tolerance: 0 })
      all.push({ file: `${label}/${f}`, old: join(oldDir, f), new: join(newDir, f), ...d })
    }
  }

  // Ranked by maxΔ first — the eye reads the LOUDEST pixel before it reads how many there
  // are — then by how many carry it.
  all.sort((a, b) => b.maxDelta - a.maxDelta || b.changed - a.changed)
  const changed = all.filter((r) => r.changed > 0)
  console.log(`  ${changed.length} of ${all.length} frames differ. The ${worst} worst:\n`)

  for (const r of all.slice(0, worst)) {
    const summary = `${r.changed.toLocaleString()} px changed (${r.changedPct.toFixed(3)}% of the frame) · maxΔ ${r.maxDelta} of 255`
    const outPath = join(out, `${r.file.replace('/', '-')}`)
    await judgeSheet(r.old, r.new, outPath, { file: r.file, summary, epoch: epoch.name, lane }, amp)
    console.log(`  ${r.file.padEnd(34)} ${summary}`)
    console.log(`     → ${relative(ROOT, outPath)}`)
  }

  console.log('\n  ── the whole distribution ──')
  console.log(`     maxΔ:    worst ${all[0].maxDelta} · median of the differing ${changed[Math.floor(changed.length / 2)]?.maxDelta ?? 0}`)
  const pct = changed.map((r) => r.changedPct).sort((a, b) => a - b)
  console.log(`     changed: worst ${pct[pct.length - 1]?.toFixed(3) ?? 0}% · median ${pct[Math.floor(pct.length / 2)]?.toFixed(3) ?? 0}%`)
  console.log('')
  console.log('  Look at the bottom row of each sheet — that is 1:1, and 1:1 is the only scale')
  console.log('  at which this question has an answer. If it is imperceptible or acceptable:')
  console.log(`\n     node tools/epoch.mjs --declare <name> --lane ${lane} --note "..."\n`)
  console.log('  If it is not, the transition does not ship in this form. There is no third')
  console.log('  option in which the mark material changes and the old pixels come back.')
}

// ── the declaration ───────────────────────────────────────────────────────────

async function declare(args) {
  const name = args.declare
  const lane = args.lane ?? '4'
  const nightTime = Number(args['night-time'] ?? T_SETTLE)
  if (!Number.isFinite(nightTime) || nightTime <= 0) throw new Error('Invalid --night-time')
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
    console.error('✗ an epoch name is a lowercase slug — it becomes a directory and a sentence.')
    process.exit(2)
  }
  const all = await epochs()
  if (all.some((e) => e.name === name)) {
    console.error(`✗ epoch "${name}" already exists. Evidence is append-only (LAWS §13): pick another name.`)
    process.exit(2)
  }
  const from = await currentEpoch()
  const laneDir = join(SHOTS, 'lanes', lane)
  const dir = join(EPOCHS, name)

  // Rule 1 of §13, enforced rather than trusted: an epoch is written to a directory that
  // does not exist yet, and nothing here can write into a previous one.
  if (await stat(dir).catch(() => null)) {
    console.error(`✗ ${relative(ROOT, dir)} already exists. Nothing overwrites recorded evidence.`)
    process.exit(2)
  }

  /**
   * THE ONE EXEMPTION TO THE WRITE-GUARD, taken here by name (LAWS §13's enforcement clause).
   *
   * `shots/epochs/**` is sealed against every tool in this directory; `--declare` is the single
   * legitimate write into it, and it unseals exactly ONE destination — the new epoch's own
   * directory, which the check above has just proved does not exist. A run that has unsealed
   * `shots/epochs/<name>` still cannot touch `shots/dusk`, any previous epoch, or anything
   * else, and there is no flag anywhere that widens this.
   */
  unsealForDeclare(dir)
  unsealForDeclare(INDEX)

  /**
   * THE DIFF SUMMARY, AND WHAT HAPPENS WHEN THERE IS NOTHING TO DIFF AGAINST.
   *
   * §17 rule 2 requires an epoch to carry the per-frame diff against the epoch it supersedes.
   * That presumes the superseded epoch's frames are ON THIS DISK, and under the current policy
   * they may not be: `shots/` is gitignored by design and a check renders what it needs,
   * compares, and deletes (see `sealedRoots`). A fresh machine has no predecessor.
   *
   * The wrong answers are both available and both are refused. Reporting zeros would claim
   * byte-identity against a record nobody read. Refusing to declare would mean a machine with
   * no history can never acquire one, which makes the protocol unrecoverable exactly when it
   * is needed.
   *
   * So the summary records `compared: false` for those frames and the manifest says so in a
   * field a reader cannot miss. An epoch that could not measure what it superseded is still a
   * fact about a build — it is just a weaker one, and it says which.
   */
  const summary = []
  let comparedAny = false
  let missingPredecessor = null
  for (const label of ['dusk', 'night']) {
    const oldDir = epochPaths(from)[label].dir
    const haveOld = Boolean(await stat(oldDir).catch(() => null))
    if (!haveOld) missingPredecessor = relative(ROOT, oldDir)
    const newDir = join(laneDir, `rimsweep-${label}`)
    await mkdir(join(dir, `rimsweep-${label}`), { recursive: true })
    for (const f of (await readdir(newDir)).filter((x) => x.endsWith('.png')).sort()) {
      if (haveOld && (await stat(join(oldDir, f)).catch(() => null))) {
        const d = await imagediff(join(oldDir, f), join(newDir, f), { tolerance: 0 })
        summary.push({ file: `${label}/${f}`, compared: true, changed: d.changed, changedPct: d.changedPct, maxDelta: d.maxDelta })
        comparedAny = true
      } else {
        summary.push({ file: `${label}/${f}`, compared: false })
      }
      await copyFile(join(newDir, f), join(dir, `rimsweep-${label}`, f))
    }
    const sheetSrc = join(laneDir, `rimsweep-${label}-sheet.png`)
    if (await stat(sheetSrc).catch(() => null)) {
      await copyFile(sheetSrc, join(dir, `rimsweep-${label}-sheet.png`))
    }
  }
  if (missingPredecessor) {
    console.log(
      `\n⚠ the epoch this supersedes ("${from.name}") has no frames at ${missingPredecessor}.\n` +
        `  ${summary.filter((s) => !s.compared).length} of ${summary.length} frames are recorded WITHOUT a diff,\n` +
        `  and the manifest says so. This is a weaker epoch than one that measured what it replaced.`,
    )
  }

  const changed = summary.filter((s) => s.compared && s.changed > 0)
  const manifest = {
    name,
    declaredIn: 'BASELINE-V2.md',
    declaredAt: new Date().toISOString().slice(0, 10),
    supersedes: from.name,
    dirs: { dusk: 'rimsweep-dusk', night: 'rimsweep-night' },
    sheets: { dusk: 'rimsweep-dusk-sheet.png', night: 'rimsweep-night-sheet.png' },
    times: { dusk: 0, night: nightTime },
    note: args.note ?? '',
    /** §17 rule 2: the diff against the epoch this supersedes. `false` means its frames were
     *  not on this disk to compare against — see the summary's per-frame `compared` flag. */
    comparedToPredecessor: comparedAny,
    ...(missingPredecessor ? { predecessorFramesAbsentAt: missingPredecessor } : {}),
  }
  // NOTE THE ORDER, AND IT IS THE ONLY ORDER THAT IS SAFE. `INDEX` is what makes an epoch
  // EXIST — `identity.mjs` measures against whatever is last in it — so it is written LAST,
  // after every frame is copied and after `EPOCH.md` is on disk. It used to be written first,
  // and a crash in the `EPOCH.md` writer left exactly what you would expect: an epoch that
  // existed, that the tool then refused to declare again because the name was taken, and that
  // carried no record of what it was. Append-only evidence has to be append-only in the order
  // it is appended.

  /**
   * EPOCH.md, WRITTEN TRUTHFULLY OR NOT AT ALL.
   *
   * This was a template with a previous lane's story baked into it: it asserted that three
   * triptychs had been composed and looked at, and that a bisection had found the cause to be
   * the mark cloud's compiled shader. Both were true of the epoch the template was written
   * for, and both would have been printed, unchanged and in the first person, for every epoch
   * declared after it.
   *
   * An epoch record is the thing a future reader trusts instead of re-deriving. A sentence in
   * it that is true of a different build is worse than a missing sentence, so each of the three
   * sections below now says what actually happened on THIS declaration — including, where that
   * is the answer, that it could not be measured.
   */
  const cmp = summary.filter((s) => s.compared)
  const worst = cmp.length ? [...cmp].sort((a, b) => b.maxDelta - a.maxDelta)[0] : null
  const diffSection = worst
    ? `${changed.length} of ${cmp.length} compared frames differ. Worst: **${worst.file}**, ` +
      `${worst.changed.toLocaleString()} px (${worst.changedPct.toFixed(3)}%) at maxΔ ${worst.maxDelta} of 255.\n\n` +
      `| frame | changed px | % | maxΔ |\n|---|---:|---:|---:|\n` +
      cmp
        .sort((a, b) => b.maxDelta - a.maxDelta)
        .map((s) => `| ${s.file} | ${s.changed.toLocaleString()} | ${s.changedPct.toFixed(3)}% | ${s.maxDelta} |`)
        .join('\n')
    : `**Not measured.** \`${from.name}\`'s frames are not on this machine` +
      (missingPredecessor ? ` (\`${missingPredecessor}\`)` : '') +
      `, so none of the ${summary.length} frames in this epoch could be diffed against the one it\n` +
      `supersedes. \`shots/\` is gitignored by design and a check renders what it needs, compares,\n` +
      `and deletes — so a machine without history cannot produce this table, and inventing zeros\n` +
      `for it would claim a byte-identity nobody read.\n\n` +
      `**This is a weaker epoch than one that measured what it replaced, and that is what this\n` +
      `section is for.** The ${summary.length} frames beside it are still the record of this build;\n` +
      `what is missing is the comparison, not the evidence.`

  const judged = args.judged
    ? args.judged
    : `**No triptych was composed** — \`--judge\` needs the superseded epoch's frames and they were\nnot on this machine. Nothing here decided by arithmetic what §17 reserves for a person.`
  const bisection = args.bisection ?? '_None recorded on this declaration._'

  const md =
    `# EPOCH \`${name}\`\n\n` +
    `Declared ${manifest.declaredAt}. Supersedes \`${from.name}\`, which stays where it is, forever\n` +
    `([LAWS §13](../../../LAWS.md)).\n\n` +
    `${args.note ?? ''}\n\n` +
    `## What changed against \`${from.name}\`\n\n` +
    diffSection +
    `\n\n## How it was judged before it was declared\n\n` +
    `${judged}\n\n` +
    `A threshold cannot answer "is this imperceptible"; that is why the protocol has a person\n` +
    `in it ([LAWS §17](../../../LAWS.md)).\n\n` +
    `## The bisection that named the cause\n\n` +
    `${bisection}\n`
  await writeFile(join(dir, 'EPOCH.md'), md)
  await writeFile(INDEX, JSON.stringify([...(await epochs()).slice(1), manifest], null, 2) + '\n')

  console.log(`✓ epoch "${name}" declared.\n`)
  console.log(`  ${relative(ROOT, dir)}/                  the frames and the sheets`)
  console.log(`  ${relative(ROOT, join(dir, 'EPOCH.md'))}          the diff summary and the bisection`)
  console.log(`  ${relative(ROOT, INDEX)}                 the index; \`${from.name}\` is untouched`)
  console.log(`\n  \`identity.mjs\` now measures against "${name}" and says so by name.`)
}

async function list() {
  for (const e of await epochs()) {
    const p = epochPaths(e)
    console.log(`  ${e.name.padEnd(14)} ${e.declaredAt ?? ''}  ${relative(ROOT, p.dusk.dir)}`)
    if (e.note) console.log(`  ${' '.repeat(14)} ${e.note}`)
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.list) return list()
  if (args.declare) return declare(args)
  if (args.judge) return judge(args)
  console.error('one of --judge, --list, --declare <name>')
  process.exit(2)
}

if (import.meta.url === `file://${process.argv[1]}`) await main().catch(reportAndExit)
