// identity.mjs — IS THE AUTHORED WORLD STILL THE AUTHORED WORLD?
//
// Usage:
//   node tools/identity.mjs --lane 3b        render into shots/lanes/3b and diff to zero
//   node tools/identity.mjs --lane 3b --keep keep the frames even when they match
//   node tools/identity.mjs --lane 3b --epoch tending   measure against an older epoch
//   node tools/identity.mjs --lane 3b --headed          render headed — see parseArgs
//
// Exit 0 → every frame is byte-identical to the evidence recorded before this lane.
//
// ── THE APPEND-ONLY EVIDENCE PROTOCOL (LAWS §13) ─────────────────────────────
//
// Phase 3A published a claim this project now depends on:
//
//     "The authored fixture is BYTE-IDENTICAL to the pre-schema build: 24 full-resolution
//      rim-sweep frames and both contact sheets diff to zero against FILES WRITTEN BEFORE
//      `schema.ts` EXISTED."
//
// That claim has a precondition nothing enforced: **the old files must still be the old
// files.** Every render tool in `tools/` writes to a fixed path, so the ordinary way to
// check byte-identity is to re-render over the evidence and diff it against itself, which
// passes unconditionally and proves nothing. The failure is silent, total, and looks
// exactly like success.
//
// So the protocol, which this tool exists to make the easy path:
//
//   1. RECORDED EVIDENCE IS IMMUTABLE. `shots/rimsweep-dusk/`, `shots/rimsweep-night/` and
//      the sheets beside them are the record of a build. Nothing overwrites them.
//   2. A LANE RENDERS INTO ITS OWN DIRECTORY. `shots/lanes/<lane>/`. Append, never replace.
//   3. THE CLAIM IS THE DIFF BETWEEN THEM, at tolerance 0, with the file count asserted —
//      a missing frame is a frame that cannot differ, and a diff over a set nobody counted
//      is a diff that passes when the set is empty.
//   4. WHEN A LANE INTENDS TO CHANGE THE PICTURE, the new directory becomes the evidence
//      by being NAMED as such in BASELINE-V2, and the old one stays where it is. The
//      history of what this world looked like is append-only, which is the only form in
//      which "byte-identical to what shipped" stays checkable a phase later.
//
// ── AND THE CONTENTION SIGNATURE (LAWS §14) ──────────────────────────────────
// LAWS §7 records that this gate has a precondition: run concurrently with a CPU-heavy
// job, `verify.mjs` reported failures at **8 pixels, maxΔ 1**; run alone the same fixtures
// passed. So a non-zero diff is not automatically an engine bug, and the distinguishing
// evidence is the SIGNATURE rather than the exit code.
//
// This tool classifies rather than leaving the reader to. See `classify()`.

import { mkdir, readdir, rm, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative, resolve } from 'node:path'
import {
  applyPose,
  applyTime,
  bootWorld,
  capturePng,
  ensureServer,
  launch,
  openWorldPage,
  warmup,
  DEFAULTS,
} from './boot.mjs'
import { imagediff } from './imagediff.mjs'
import { sheet } from './sheet.mjs'
import { currentEpoch, epochPaths } from './epoch.mjs'
// THE SAME POSES `rimsweep.mjs` RENDERS, imported rather than restated. The first version
// of this file transcribed them from that file's header comments and produced a
// hundred-percent diff on eight of twelve frames — a perfect demonstration of why a second
// copy of a table is a second source of truth (LAWS §4's corollary, one directory over).
import { POSES } from './rimsweep.mjs'
import { reportAndExit } from './evidence.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SHOTS = resolve(__dirname, '..', 'shots')

function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--keep') args.keep = true
    // `--headed` re-opens a question that was ANSWERED on 2026-08-08 (DECISIONS): headless
    // renders this sweep byte-identically to headed, so headless is the default and this
    // flag exists to re-run the comparison rather than to work around it. If a headed run
    // ever disagrees with a headless one, that is a change of render environment and
    // epoch-class — LAWS §17, not a flag to flip and move on.
    else if (a === '--headed') args.headed = true
    else if (a.startsWith('--')) args[a.slice(2)] = argv[++i]
    else args._.push(a)
  }
  return args
}

/**
 * THE CONTENTION SIGNATURE, codified.
 *
 * Both real determinism bugs this project has caught were STRUCTURAL — a canopy that
 * vanished, an ember that broadcast — because history changes what is DRAWN. Contention
 * changes the last bit of a handful of pixels. The two do not resemble each other, and the
 * numbers say which is which:
 *
 *   · CONTENTION  — a few pixels, at maxΔ 1. Under 0.01% of the frame and one 8-bit step.
 *                   The GPU was shared; re-run alone. NOT an engine bug.
 *   · STRUCTURAL  — anything else. Thousands of pixels, or a delta the eye could see, or
 *                   both. Something in the world read a clock, a random, or state it did
 *                   not initialise.
 *
 * The middle ground — many pixels at maxΔ 1, or few pixels at a large delta — is
 * deliberately reported as UNCLASSIFIED and fails, because neither hypothesis explains it
 * and "we assumed it was the machine" is how a real bug ships.
 */
export function classify(r) {
  if (r.identical && !r.sizeMismatch) return { kind: 'identical', why: 'byte-identical' }
  if (r.sizeMismatch) return { kind: 'structural', why: 'the frames are different sizes' }
  const tiny = r.changed <= 64 && r.changedPct < 0.01
  if (tiny && r.maxDelta <= 1) {
    return {
      kind: 'contention',
      why: `${r.changed} px at maxΔ 1 — the GPU was shared (LAWS §7). Re-run alone before reading this as a bug.`,
    }
  }
  if (r.maxDelta <= 1 || tiny) {
    return {
      kind: 'unclassified',
      why: `${r.changed.toLocaleString()} px at maxΔ ${r.maxDelta} — neither a contention signature nor a clean structural one. Do not assume the machine.`,
    }
  }
  return {
    kind: 'structural',
    why: `${r.changed.toLocaleString()} px (${r.changedPct.toFixed(2)}%) at maxΔ ${r.maxDelta} — history changed what is DRAWN. This is an engine bug (LAWS §2).`,
  }
}

async function renderSweep(browser, outDir, t, opts) {
  await mkdir(outDir, { recursive: true })
  const { ctx, page } = await openWorldPage(browser, opts)
  const files = []
  try {
    await bootWorld(page, opts)
    for (const p of POSES) {
      const pose = await page.evaluate((q) => {
        const h = window.__garden.heightFor
        const EYE = 1.62
        const pos = [q.pos[0], q.pos[1] == null ? h(q.pos[0], q.pos[2]) + EYE : q.pos[1], q.pos[2]]
        return { position: pos, target: [q.target[0], q.target[1] == null ? pos[1] : q.target[1], q.target[2]], fov: q.fov }
      }, p)
      await applyPose(page, pose)
      await applyTime(page, t)
      await warmup(page, DEFAULTS.warmupFrames)
      const out = join(outDir, `${p.name}.png`)
      await capturePng(page, out)
      files.push(out)
    }
  } finally {
    await ctx.close()
  }
  return files
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const lane = args.lane ?? '3b'
  const opts = { dpr: args.dpr != null ? Number(args.dpr) : DEFAULTS.dpr, fixture: 'authored' }
  const laneDir = resolve(SHOTS, 'lanes', lane)

  /**
   * THE EVIDENCE IS AN EPOCH, AND THE EPOCH HAS A NAME (LAWS §17).
   *
   * Until Phase 4 this list was two hard-coded paths, and "byte-identical" was a sentence
   * with no date in it. It is now whichever epoch was declared last — Phase 3A until
   * somebody declares another — and every line this tool prints names it, so the claim is
   * always *identical to WHICH build*.
   *
   * `--epoch <name>` measures against an older one on purpose, which is how "what did this
   * lane change since two epochs ago" stays answerable.
   */
  const epoch = args.epoch ? (await import('./epoch.mjs')).epochs().then((e) => e.find((x) => x.name === args.epoch)) : null
  const against = (await epoch) ?? (await currentEpoch())
  if (args.epoch && !(await epoch)) {
    console.error(`✗ no epoch named "${args.epoch}". \`node tools/epoch.mjs --list\``)
    process.exit(2)
  }
  const ep = epochPaths(against)
  // Endpoint selection for an intentional new epoch, without relabelling its predecessor.
  if (args['night-time'] != null) {
    const t = Number(args['night-time'])
    if (!Number.isFinite(t) || t <= 0) throw new Error('Invalid --night-time')
    ep.night.t = t
    console.log(`  candidate night endpoint: ${t}s; predecessor pixels retain their recorded time`)
  }

  // Rule 1, enforced rather than trusted: the recorded evidence must already exist and this
  // tool must not be able to write into it.
  const recorded = [
    { label: 'dusk', dir: ep.dusk.dir, t: 0, sheet: ep.dusk.sheet },
    // `ep.night.t`, NOT a literal. This read `t: 780` and threw away the endpoint the epoch
    // itself carries, so a lane that moved the long dusk rendered night at the OLD `t` and
    // diffed it against an epoch recorded at the new one — 95% of every night frame changed,
    // and the tool called it "an engine bug (LAWS §2)". It was the seventh copy of 780 this
    // lane found, and the only one that accused the engine of the discrepancy it caused.
    { label: 'night', dir: ep.night.dir, t: ep.night.t, sheet: ep.night.sheet },
  ]
  for (const r of recorded) {
    const s = await stat(r.dir).catch(() => null)
    if (!s?.isDirectory()) {
      console.error(`✗ no recorded evidence at ${relative(SHOTS, r.dir)} — there is nothing to be identical to.`)
      process.exit(1)
    }
    if (resolve(r.dir).startsWith(resolve(laneDir))) {
      console.error('✗ the lane directory overlaps the recorded evidence. See LAWS §13.')
      process.exit(1)
    }
  }

  console.log(`byte-identity · authored · lane "${lane}" · dpr ${opts.dpr}\n`)
  console.log(`  epoch:              "${against.name}"${against.declaredAt ? `, declared ${against.declaredAt}` : ''}`)
  console.log(`  recorded evidence:  ${relative(SHOTS, ep.dusk.dir)}/, ${relative(SHOTS, ep.night.dir)}/  (immutable)`)
  console.log(`  this lane renders:  shots/lanes/${lane}/          (append-only)\n`)

  await ensureServer()
  const headless = args.headed !== true
  // A full sweep wants an uncontended GPU (LAWS §14's contention signature). Announce it
  // before it starts, so the machine's owner can time it rather than discover it
  // (CLAUDE.md, capture discipline §2).
  console.log(`  ${headless ? 'headless' : 'HEADED'} · full sweep, 24 frames + 2 sheets — about 10 s on an uncontended GPU.\n`)
  const browser = await launch({ headless })
  const findings = []
  let compared = 0

  try {
    for (const r of recorded) {
      const outDir = join(laneDir, `rimsweep-${r.label}`)
      const rendered = await renderSweep(browser, outDir, r.t, opts)

      // Rule 3: the file count is part of the claim. A sweep that rendered eleven frames
      // and diffed eleven frames to zero has said nothing about the twelfth.
      const before = (await readdir(r.dir)).filter((f) => f.endsWith('.png')).sort()
      const after = rendered.map((f) => f.split('/').pop()).sort()
      if (before.length !== after.length || before.some((f, i) => f !== after[i])) {
        findings.push({
          file: `${r.label}/(the set)`,
          kind: 'structural',
          why: `the recorded sweep has ${before.length} frames [${before.join(', ')}] and this one rendered ${after.length} [${after.join(', ')}] — the sweeps are not comparable`,
        })
        continue
      }

      console.log(`  ${r.label} · ${after.length} adversarial poses`)
      for (const name of before) {
        const d = await imagediff(join(r.dir, name), join(outDir, name), { tolerance: 0 })
        const c = classify(d)
        compared++
        console.log(`    ${c.kind === 'identical' ? '✓' : '✗'} ${name.padEnd(30)} ${c.why}`)
        if (c.kind !== 'identical') findings.push({ file: `${r.label}/${name}`, ...c })
      }

      // The contact sheet, rebuilt from this lane's frames and diffed against the recorded
      // one. It is a derived artifact, so it should be redundant — and it is exactly the
      // kind of redundancy that catches a compositor, a sharp version bump or a changed
      // cell size, none of which the frame diffs can see.
      //
      // AN EPOCH MAY NOT HAVE ONE. `form2` is declared with `sheets: null`, and the honest
      // response is to say so and compare one fewer thing — not to build a sheet and diff it
      // against itself, which is rule 1's silent failure wearing a tick.
      const s = await sheet(rendered, { out: join(laneDir, `rimsweep-${r.label}-sheet.png`), cols: 3, cell: 560 })
      if (!r.sheet) {
        console.log(`    – ${`rimsweep-${r.label}-sheet.png`.padEnd(30)} epoch "${against.name}" recorded no sheet — NOT COMPARED\n`)
        continue
      }
      const ds = await imagediff(r.sheet, s.out, { tolerance: 0 })
      const cs = classify(ds)
      compared++
      console.log(`    ${cs.kind === 'identical' ? '✓' : '✗'} ${`rimsweep-${r.label}-sheet.png`.padEnd(30)} ${cs.why}\n`)
      if (cs.kind !== 'identical') findings.push({ file: `rimsweep-${r.label}-sheet.png`, ...cs })
    }
  } finally {
    await browser.close()
  }

  if (findings.length === 0 && !args.keep) {
    /**
     * DELETE WHAT THIS RUN RENDERED, AND NOTHING ELSE.
     *
     * Identical frames are not evidence of anything once they have been compared, and 26 more
     * copies of the same 3 MB is not a thing to check in. That argument is about the FRAMES.
     *
     * This used to be `rm(laneDir, { recursive: true })` — the whole lane directory — and
     * `CLAUDE.md` sends every capture tool in this project to `shots/lanes/<lane>/`. So a lane
     * directory is not a scratch space for this tool's output; it is where the lane's contact
     * sheets, its measurements and its written report live. A PASSING identity run deleted all
     * of it, silently, as a tidy-up. It did exactly that to the canopy lane: report, four
     * sheets and six measurement files, on a 26/26 pass.
     *
     * The blast radius is now the four paths this run created and can recreate.
     */
    for (const r of recorded) {
      await rm(join(laneDir, `rimsweep-${r.label}`), { recursive: true, force: true })
      await rm(join(laneDir, `rimsweep-${r.label}-sheet.png`), { force: true })
    }
  }

  if (findings.length) {
    console.log(`✗ ${findings.length} of ${compared} comparisons are not byte-identical:\n`)
    for (const f of findings) console.log(`    ${f.kind.toUpperCase().padEnd(13)} ${f.file}\n      ${f.why}`)
    const kinds = new Set(findings.map((f) => f.kind))
    console.log('')
    if (kinds.size === 1 && kinds.has('contention')) {
      console.log('  Every finding carries the CONTENTION signature (LAWS §14). Close the other')
      console.log('  GPU-heavy work and run this alone before treating it as a regression.')
    } else {
      console.log('  At least one finding is STRUCTURAL or UNCLASSIFIED. The authored world has')
      console.log(`  moved against epoch "${against.name}". Frames kept in ${relative(process.cwd(), laneDir)}.`)
      console.log('')
      console.log('  IF THIS LANE TOUCHED SHADER CODE, this is expected and LAWS §17 says what to')
      console.log('  do about it — an UNDECLARED structural diff is a hard stop, a DECLARED epoch')
      console.log('  is a fact with a date on it:')
      console.log('')
      console.log(`      node tools/epoch.mjs --judge --lane ${lane}      # a person looks, at 1:1`)
      console.log(`      node tools/epoch.mjs --declare <name> --lane ${lane}   # only on their nod`)
    }
    process.exit(1)
  }

  // WHAT WAS COMPARED, COUNTED — never a sentence that names artifacts the run did not
  // reach. An epoch with no recorded sheets is compared on 24 frames, and saying "and both
  // contact sheets" anyway would be the instrument reporting the protocol instead of the run.
  const sheets = recorded.filter((r) => r.sheet).length
  console.log(`✓ ${compared}/${compared} byte-identical — the authored world is untouched.`)
  console.log(
    `  24 adversarial frames${sheets === 2 ? ' and both contact sheets' : sheets === 1 ? ' and one contact sheet' : ' (this epoch recorded no contact sheets)'}, at tolerance 0, against epoch`,
  )
  console.log(`  "${against.name}" — recorded before this lane and not written to by it (LAWS §13).`)
}

await main().catch(reportAndExit)
