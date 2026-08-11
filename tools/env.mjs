// env.mjs — LOAD `.env.local` FOR LOCAL RUNS, AND NOTHING ELSE.
//
// Usage (library):  import { loadLocalEnv, keyStatus } from './env.mjs'
//
// ── Why this file exists rather than a dependency ────────────────────────────
// Node 20.6+ ships `process.loadEnvFile()`, so a dotenv package would be a runtime
// dependency for a feature the runtime already has. The charter's dependency rule is about
// what SHIPS, and this is a dev-time tool — but a dependency you do not need is a
// dependency you have to trust, and this one would be trusted with a file containing a key.
//
// ── WHAT IT WILL NOT DO ──────────────────────────────────────────────────────
// Print, log, echo, return or interpolate a value. `keyStatus()` answers *is there a key*
// and nothing else — not the key, not a prefix, not a length, not a fingerprint. A "safe"
// four-character prefix in a log is four characters an attacker no longer has to guess, and
// a length narrows the search space of a leak somewhere else. The only two answers this
// module gives about a secret are `present` and `absent`.
//
// ── PRECEDENCE ───────────────────────────────────────────────────────────────
// A variable already in the environment WINS over the file. That is the ordinary
// convention and it is the safe direction: `ANTHROPIC_API_KEY=… node tools/smoke.mjs
// --live` must use the key you just typed, not silently substitute a stale one from a file
// you forgot was there.

import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Files tried, in order. `.env.local` first because it is the git-ignored one. */
const FILES = ['.env.local', '.env']

/**
 * Load `.env.local` (then `.env`) into `process.env`, without overwriting anything already
 * set. Returns the list of files it read — never their contents.
 */
export function loadLocalEnv() {
  const read = []
  for (const name of FILES) {
    const path = resolve(ROOT, name)
    if (!existsSync(path)) continue
    // Snapshot the names that were already set, so the file cannot override them.
    const before = new Set(Object.keys(process.env))
    const preserved = {}
    for (const k of before) preserved[k] = process.env[k]
    try {
      process.loadEnvFile(path)
    } catch (e) {
      // A malformed env file is a thing to say plainly, and the message must not carry a
      // line of the file with it.
      console.error(`  ⚠ could not read ${name}: ${e.code ?? e.name}`)
      continue
    }
    for (const k of before) process.env[k] = preserved[k]
    read.push(name)
  }
  return read
}

/**
 * Is there a key? `'present'` or `'absent'`. Deliberately not a value, a prefix, a length or
 * a hash — see the header.
 */
export function keyStatus(name = 'ANTHROPIC_API_KEY') {
  const v = process.env[name]
  return typeof v === 'string' && v.trim() !== '' ? 'present' : 'absent'
}

/** One line for a tool's banner. Names the variable and the files, never a value. */
export function envBanner(files, name = 'ANTHROPIC_API_KEY') {
  const from = files.length ? files.join(', ') : 'the environment only'
  return `  env: ${name} ${keyStatus(name)} · loaded from ${from}`
}
