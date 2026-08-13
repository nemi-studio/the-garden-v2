// evidence.mjs — THE WRITE-GUARD. Evidence is append-only AND the tools physically refuse
// to break the law.
//
// ── WHY THIS EXISTS ───────────────────────────────────────────────────────────
// LAWS §13 has said since Phase 3B that recorded evidence is immutable and that a lane
// renders into its own directory. It was true, it was written down, and the form lane
// destroyed 168 frames of the previous epoch's build anyway — with a command that was obeying
// the law in every character a person types:
//
//     node tools/shotset.mjs --both --fixture <id> --out shots/lanes/form/sweep/<id>
//
// `shotset.mjs` honoured `--out` only when the run had ONE pass, and `--both` is two. The flag
// was dropped, the sweep wrote over `shots/dusk`, `shots/night` and every per-fixture set, and
// nothing anywhere said a word. It was not recoverable: the same lane had moved the crown's
// dabs onto a per-tree stream, so re-rendering the old look reproduces the old crown LAW in a
// re-rolled world and not the old BYTES.
//
// A discipline that depends on every tool remembering is a discipline with a failure rate. So
// this module is the law as a MECHANISM, and it has exactly three clauses:
//
//   1 · SEALED PATHS ARE REFUSED. `shots/EVIDENCE.json` registers the standing evidence; every
//       tool refuses it as an output destination. `epoch.mjs --declare` is the ONE exemption
//       and it takes it explicitly, by name, in one line that is easy to grep for. There is no
//       flag that unseals — not `--force-dest`, not anything — because the whole point is that
//       the moment of carelessness cannot reach the frames. New evidence goes in a lane
//       directory and becomes evidence by being NAMED (§13 rule 4).
//
//   2 · LANE WORK GOES UNDER `shots/lanes/<lane>/`. Any destination inside `shots/` that is
//       not under `shots/lanes/` needs `--force-dest`, and the resolved path is PRINTED BACK
//       before a single frame renders. Paths outside `shots/` are not evidence and are not
//       policed — a scratch directory is not a claim about the world.
//
//   3 · A DESTINATION, ONCE RESOLVED, IS PINNED. Every guarded write must land inside it. This
//       is the `--out` bug's direct fix and it catches the exact shape of it: a flag that was
//       READ and then discarded. `--out` is not a convenience on a capture tool; it is the only
//       mechanism §13 has, so a tool that accepts one and writes elsewhere is a hard error.
//
// And the general form of the same bug, clause 3's sibling:
//
//   4 · AN UNCONSUMED FLAG ABORTS THE RUN. `strictArgs` records every flag the caller passed
//       and `args.done()` fails if any of them was never read. An option a tool ignores is an
//       option that agrees with you (LAWS §11's Phase 2.6 amendment), and this project has now
//       paid for that twice — once in a wrong measurement, once in deleted frames.

import { readFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname, extname, relative, sep, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
export const ROOT = resolve(__dirname, '..')
export const SHOTS = resolve(ROOT, 'shots')
export const LANES = resolve(SHOTS, 'lanes')
const REGISTRY = resolve(SHOTS, 'EVIDENCE.json')

/**
 * Is `p` inside `root` (or equal to it)? Path-SEGMENT aware, so `shots/dusk-sheet.png` is not
 * read as being inside `shots/dusk` — a prefix test on strings would seal the sheet by
 * accident and, far worse, would fail to seal a sibling whose name merely happened to differ.
 */
function inside(p, root) {
  if (p === root) return true
  const rel = relative(root, p)
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

let sealedCache = null

/**
 * The sealed roots, absolute. Read once; the registry is data, not configuration.
 *
 * ── GENERATE ON DEMAND · 2026-08-09 ──────────────────────────────────────────
 *
 * This function used to treat a MISSING register as a hard error, on the argument that
 * *"no sealed paths" and "the file listing the sealed paths could not be read" must never look
 * the same from here.* That argument was correct under the policy it was written for, where
 * `shots/` was a growing archive and an absent register could only mean something had gone
 * wrong.
 *
 * The policy changed. **The disk's default state is now EMPTY**: a check renders what it needs,
 * compares, and deletes. Under that policy an absent register is the ordinary case — it means
 * nothing is standing evidence yet — and a tool that refuses to render until it finds a file
 * that is *supposed* to be absent is a tool that expects history. Nothing here may expect
 * history.
 *
 * **The old argument survives where it still applies.** Absent and unreadable are still not
 * allowed to look the same, so they are still distinguished — they simply resolve the other way
 * round now:
 *
 *   · **ENOENT → no sealed roots.** The expected state. Nothing is sealed, everything is
 *     writable, and the tool renders.
 *   · **PRESENT BUT UNREADABLE** — a permission error, a truncated write, malformed JSON —
 *     **is still a hard stop.** A register that exists is a register somebody wrote on purpose,
 *     and failing to parse it would silently unseal exactly the directories it was written to
 *     protect. That is the failure the original paragraph is about, and it is the half that
 *     did not change.
 */
export function sealedRoots() {
  if (sealedCache) return sealedCache
  let raw = null
  try {
    raw = readFileSync(REGISTRY, 'utf8')
  } catch (e) {
    if (e.code !== 'ENOENT') {
      throw new Error(
        `evidence: the standing-evidence register at ${REGISTRY} EXISTS and could not be read ` +
          `(${e.message}).\n` +
          `  That is not the same as there being none, and it is not recoverable by guessing:\n` +
          `  a register somebody wrote is a register that seals something. Fix the file.`,
      )
    }
    sealedCache = []
    return sealedCache
  }
  let reg
  try {
    reg = JSON.parse(raw)
  } catch (e) {
    throw new Error(
      `evidence: the standing-evidence register at ${REGISTRY} is present and malformed ` +
        `(${e.message}).\n` +
        `  Refusing to treat an unparseable register as an empty one — that would unseal\n` +
        `  exactly the directories it was written to protect.`,
    )
  }
  sealedCache = (reg.sealed ?? []).map((e) => ({ path: resolve(SHOTS, e.path), why: e.why }))
  return sealedCache
}

/** The sealed root containing `p`, or null. */
export function sealedRootFor(p) {
  const abs = resolve(p)
  for (const s of sealedRoots()) if (inside(abs, s.path)) return s
  return null
}

/**
 * THE ONE EXEMPTION, and it is deliberately awkward to reach.
 *
 * `epoch.mjs --declare` writes a NEW epoch directory beside the old ones, which is the single
 * legitimate write into sealed space in this project. It calls this by name, once, and the
 * unseal is scoped to one destination rather than to the process: a run that has unsealed
 * `shots/epochs/form` still cannot touch `shots/dusk`.
 */
const unsealed = new Set()
export function unsealForDeclare(dest) {
  unsealed.add(resolve(dest))
}

export class EvidenceError extends Error {
  constructor(msg) {
    super(msg)
    this.name = 'EvidenceError'
  }
}

/**
 * Refuse, loudly and by name, or return the path.
 *
 * Never a silent redirect. A tool that quietly wrote somewhere else would be the same class of
 * failure as the one that quietly wrote HERE — the caller's mental model and the filesystem
 * would disagree, which is the precondition of every incident this module is about.
 */
export function guardWrite(p, { tool = 'tool' } = {}) {
  const abs = resolve(p)
  // GENERATE ON DEMAND · the disk's default state is empty, so the parent of anything written
  // may not exist yet. Made here, once, rather than in twenty callers that each remember.
  mkdirSync(dirname(abs), { recursive: true })
  for (const u of unsealed) if (inside(abs, u)) return abs
  const sealed = sealedRootFor(abs)
  if (sealed) {
    throw new EvidenceError(
      `${tool}: REFUSED — ${relative(ROOT, abs)} is inside standing evidence ` +
        `(${relative(SHOTS, sealed.path)}).\n` +
        `  ${sealed.why}\n\n` +
        `  LAWS §13: recorded evidence is immutable, and a lane renders into its own\n` +
        `  directory — shots/lanes/<lane>/. New evidence becomes evidence by being NAMED in\n` +
        `  BASELINE-V2.md, never by overwriting the old.\n\n` +
        `  There is no flag that unseals this. If a directory genuinely stops being evidence,\n` +
        `  remove it from shots/EVIDENCE.json in a reviewable edit — that is the only door.`,
    )
  }
  const pinned = activeDestination
  if (pinned && !inside(abs, pinned.root)) {
    throw new EvidenceError(
      `${tool}: REFUSED — write to ${relative(ROOT, abs)} escapes the destination this run\n` +
        `  resolved: ${relative(ROOT, pinned.root)}${pinned.requested ? '  (from --out)' : ''}\n\n` +
        `  LAWS §13 enforcement clause 3: a destination, once resolved, is PINNED. A tool that\n` +
        `  accepts --out and writes elsewhere is exactly the bug that cost this project 168\n` +
        `  frames — the flag was read, and then discarded.`,
    )
  }
  return abs
}

let activeDestination = null

/**
 * Resolve, announce and PIN this run's output root.
 *
 * Called once, before anything renders. Everything after it goes through `guardWrite`, so a
 * tool cannot resolve one destination and write to another even by accident.
 *
 * GENERATE ON DEMAND: the hole a tool renders into is dug by `guardWrite`, not here. `--out` is
 * sometimes a directory and sometimes a FILE (`capture.mjs` passes one image path), so creating
 * the resolved root here made a directory named `foo.png` and the next write failed EISDIR.
 * Every write goes through `guardWrite` and every write knows its own parent, so that is where
 * the `mkdir` belongs.
 */
export function destination({ requested, fallback, tool = 'tool', forceDest = false, quiet = false }) {
  const root = resolve(requested ?? fallback)
  const sealed = sealedRootFor(root)
  if (sealed && !unsealed.size) {
    throw new EvidenceError(
      `${tool}: REFUSED — ${relative(ROOT, root)} is standing evidence ` +
        `(${relative(SHOTS, sealed.path)}).\n  ${sealed.why}\n\n` +
        `  Render into shots/lanes/<lane>/ and NAME it in BASELINE-V2.md (LAWS §13 rule 4).`,
    )
  }
  const inShots = inside(root, SHOTS)
  const inLanes = inside(root, LANES)
  if (inShots && !inLanes && !forceDest) {
    throw new EvidenceError(
      `${tool}: REFUSED — ${relative(ROOT, root)} is inside shots/ but not under shots/lanes/.\n\n` +
        `  LAWS §13 enforcement clause 2: lane work writes under shots/lanes/<lane>/. If this\n` +
        `  really belongs outside a lane directory, say so:\n\n` +
        `      --force-dest\n\n` +
        `  and the resolved path is printed back before anything renders.`,
    )
  }
  // CREATE IT HERE, so "resolved" and "exists" are one fact. A tool that resolved a
  // destination and then failed to mkdir it would fail deep inside an image encoder with a
  // libvips error, which is the least legible way this could possibly go wrong.
  //
  // ── A FILE IS ANYTHING WITH AN EXTENSION, NOT ANYTHING ENDING `.png` ────────
  // This read `root.endsWith('.png')`, which was true of every destination in the project
  // until an export tool asked for a `.svg` — and then it made a DIRECTORY named
  // `field-fine.svg` and the write failed with `EISDIR`, which is a legible error about
  // entirely the wrong thing. The distinction being drawn was never about PNGs; it is
  // "did the caller name a file or a directory", and an extension is how that is spelled.
  mkdirSync(extname(root) === '' ? root : dirname(root), { recursive: true })
  activeDestination = { root, requested: requested != null }
  if (!quiet) {
    const where = relative(ROOT, root) || '.'
    const how = requested != null ? '--out' : 'default'
    console.log(`· ${tool} → ${where}   (${how}${forceDest ? ', --force-dest' : ''})`)
  }
  return root
}

/** Release the pin — for tools that legitimately write two roots in one run (a lane directory
 *  and a scratch diff, say). Explicit, so it reads as a decision at the call site. */
export function repin(root, opts = {}) {
  return destination({ requested: root, fallback: root, ...opts })
}

/** Drop the pin entirely. Only for tools whose whole job is writing outside `shots/`. */
export function unpin() {
  activeDestination = null
}

/**
 * STRICT ARGUMENTS — clause 4.
 *
 * One parser, shared, replacing twenty-four copies of the same six lines. It knows which flags
 * a tool declares, refuses anything else, and — the part that matters — records which flags
 * were actually READ so `done()` can fail on one that was passed and ignored.
 *
 * `boolean` flags take no value; everything else consumes the next argv entry.
 */
export function strictArgs(argv, { tool = 'tool', flags = [], booleans = [], allowPositional = true } = {}) {
  const known = new Set([...flags, ...booleans, 'help'])
  const raw = {}
  const positional = []
  const seen = new Set()
  const read = new Set()

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) {
      if (!allowPositional) {
        fail(`${tool}: unexpected argument "${a}" — this tool takes flags only.`, known)
      }
      positional.push(a)
      continue
    }
    const name = a.slice(2)
    if (!known.has(name)) {
      fail(`${tool}: unknown flag "--${name}".`, known)
    }
    seen.add(name)
    raw[name] = booleans.includes(name) ? true : argv[++i]
    if (raw[name] === undefined) fail(`${tool}: "--${name}" needs a value.`, known)
  }

  const args = new Proxy(
    { _: positional },
    {
      get(target, prop) {
        if (prop === '_') return positional
        if (prop === 'done') return () => done()
        if (typeof prop !== 'string') return undefined
        read.add(prop)
        return raw[prop]
      },
      has(_t, prop) {
        if (typeof prop === 'string') read.add(prop)
        return prop in raw
      },
    },
  )

  function done() {
    const ignored = [...seen].filter((f) => !read.has(f))
    if (ignored.length) {
      throw new EvidenceError(
        `${tool}: ${ignored.map((f) => `"--${f}"`).join(', ')} ` +
          `${ignored.length === 1 ? 'was' : 'were'} passed and never read.\n\n` +
          `  LAWS §13 enforcement clause 4: an unconsumed flag aborts the run. An option a\n` +
          `  tool ignores does not fail — it AGREES with you (LAWS §11), and this project has\n` +
          `  paid for that twice: once in a wrong measurement, once in deleted frames.`,
      )
    }
  }

  return args
}

function fail(msg, known) {
  throw new EvidenceError(`${msg}\n  known flags: ${[...known].sort().map((f) => `--${f}`).join(' ')}`)
}

/** Print an EvidenceError the way a gate prints, and exit non-zero. Every tool's CLI wraps in
 *  this so a refusal reads as a refusal rather than as a stack trace. */
export function reportAndExit(e) {
  if (e instanceof EvidenceError) {
    console.error(`\n${e.message}\n`)
    process.exit(2)
  }
  throw e
}
