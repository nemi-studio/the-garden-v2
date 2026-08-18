// nokeys.mjs — IS THERE ANY KEY MATERIAL IN WHAT ACTUALLY SHIPS?
//
// Usage:  node tools/nokeys.mjs [--dist dist]
//
// Wired into `npm run build`, so it runs on every build rather than on the days someone
// remembers to think about it. Exit 1 fails the build.
//
// ── Why this is a grep and not a code review ─────────────────────────────────
// The endpoint holds an API key. Nothing in `src/` imports `api/`, Vite only bundles what
// `index.html` reaches, and the key is read from the environment at request time and never
// at module scope. Every one of those is true, and every one of them is a BELIEF ABOUT THE
// BUILD rather than a fact about the artifact.
//
// A secret leaks through a file someone believed was server-side. The only instrument that
// can catch that belief being wrong is one that reads the thing that ships — so this reads
// `dist/`, byte by byte, and does not consult the source at all.
//
// ── What it looks for, and why each one ──────────────────────────────────────
//   1. A LITERAL KEY. `sk-ant-…` in any file. The direct failure.
//   2. THE VARIABLE'S NAME. `ANTHROPIC_API_KEY` anywhere in the bundle means a client
//      module read an env var that only exists on a server — which either inlined a value
//      (a leak) or inlined `undefined` (a bug that fails at runtime in front of someone).
//      Vite inlines `import.meta.env.*` at build time, so this is the shape a leak here
//      would actually take.
//   3. THE ENDPOINT ITSELF. A string that only `api/garden.ts` contains. If the endpoint
//      got pulled into the client graph, its constants came with it, and next time someone
//      adds a constant it might be a secret.
//   4. THE UPSTREAM URL. `api.anthropic.com` in the bundle means the browser was about to
//      call the model directly, which is the architecture this lane exists to not have.
//
// ── What it does NOT prove ───────────────────────────────────────────────────
// That the deployed environment is configured correctly, that the key is scoped, or that
// the endpoint is rate-limited well. It proves one thing: the artifact a browser downloads
// contains no key material and no path to the model. That is a small claim, and it is the
// one that is checkable from here.

import { readdir, readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')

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
 * THE PATTERNS. Each carries the reason it is here, because a failing grep with no
 * explanation is a failing grep somebody deletes.
 */
const PATTERNS = [
  {
    name: 'API key',
    re: /sk-ant-[A-Za-z0-9_-]{8,}/,
    why: 'A literal Anthropic key is in the shipped bundle. Revoke it now, then find how it got there.',
  },
  {
    // Deliberately not the string itself, or this file would match its own pattern when
    // someone greps the repo for leaks.
    name: 'key-shaped secret',
    re: /\bsk-[a-z]{2,}-[A-Za-z0-9_-]{16,}/,
    why: 'A secret-shaped string is in the shipped bundle.',
  },
  {
    name: "the key's environment variable",
    re: /ANTHROPIC_API_KEY/,
    why:
      'A client module read a server-only environment variable. Vite inlines those at build\n' +
      '    time, so this is either a leaked value or an inlined `undefined` — a leak or a\n' +
      '    runtime failure, and both are bugs.',
  },
  {
    name: 'model endpoint',
    re: /api\.anthropic\.com/,
    why:
      'The browser bundle contains the upstream URL, which means the client was about to call\n' +
      '    the model directly. The whole architecture of this lane is that it does not.',
  },
  {
    name: 'gardener prompt in the client graph',
    // TWO KINDS OF ALTERNATIVE, AND THE SECOND KIND IS THE ONE THAT WORKS.
    //
    // `GARDENER_SYSTEM` and `RESPONSE_SCHEMA` are IDENTIFIERS, and the build minifies
    // identifiers away — an import of either is renamed to a single letter before it
    // reaches `dist/`. They are kept because they cost nothing and would catch the string
    // appearing as a literal, but on their own this pattern is blind. Measured: a client
    // file importing `RESPONSE_SCHEMA` and using it shipped the whole field guide (+2 kB)
    // and this gate stayed GREEN.
    //
    // So each half of the module gets a canary made of CONTENT, which minification cannot
    // touch because it is data rather than a name:
    //
    //   · `You are the gardener`  — the first line of GARDENER_SYSTEM (+18 kB when it leaks)
    //   · `lowercase hyphenated…` — a RESPONSE_SCHEMA field description
    //   · `One entry per field…`  — the PATCH_SCHEMA `changes` description
    //
    // IF A FUTURE EDIT REWORDS ANY OF THOSE THREE STRINGS, THIS PATTERN GOES QUIET WITHOUT
    // FAILING — a green build would then mean "nothing was checked" while reading as
    // "nothing was found", which is the worst way for a gate to end. So the coupling is
    // asserted from both ends in `tests/gardener.test.ts`: that the strings are still the
    // words the prompt uses, and that this file still greps for exactly them.
    re: /You are the gardener|GARDENER_SYSTEM|RESPONSE_SCHEMA|lowercase hyphenated slug naming this garden|One entry per field this sentence changes/,
    why:
      'The gardener prompt reached the browser. `src/gardener/gardenerPrompt.ts` lives under\n' +
      '    `src/`, so nothing structural keeps it out of the bundle — it stays out only because\n' +
      '    no client module imports it, and that is a belief about the build rather than a fact\n' +
      "    about the artifact. It is 720 lines of teaching text and the model's field guide;\n" +
      '    the renderer needs the schema\'s NAMES and enum stops, and none of its prose.',
  },
  {
    name: 'server endpoint in the client graph',
    // Canaries: strings that exist ONLY in a server surface. Two surfaces now, and each
    // gets its own pair — a prose one from the file's header and a constant one — so that
    // rewording a comment cannot quietly retire the check.
    re: /THE GARDENER'S SERVER SURFACE|GARDENER_FALLBACKS|THE SHORT-LINK SERVER SURFACE|LINKS_DAILY_MINTS/,
    why:
      'A file from `api/` was pulled into the client graph. Nothing in src/ may import one —\n' +
      '    they are server surfaces and their constants are server constants. `api/garden.ts`\n' +
      '    holds the model key; `api/link.ts` holds the short-link store token.',
  },
]

/** Files whose bytes a browser can fetch. Everything under dist/ qualifies. */
async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(p)
    else yield p
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const dist = resolve(ROOT, args.dist ?? 'dist')

  try {
    const s = await stat(dist)
    if (!s.isDirectory()) throw new Error('not a directory')
  } catch {
    console.error(`✗ no build to check at ${relative(ROOT, dist)} — run \`vite build\` first.`)
    process.exit(1)
  }

  const findings = []
  let files = 0
  let bytes = 0

  for await (const path of walk(dist)) {
    const buf = await readFile(path)
    files++
    bytes += buf.length
    // Latin1 rather than utf8: a binary asset decoded as utf8 loses bytes to replacement
    // characters, and a key hidden in one would go with them.
    const text = buf.toString('latin1')
    for (const p of PATTERNS) {
      const m = p.re.exec(text)
      if (m) {
        const at = m.index
        findings.push({
          file: relative(ROOT, path),
          pattern: p.name,
          why: p.why,
          // A window, never the match itself — printing a found key into a CI log is how
          // one leak becomes two.
          near: text.slice(Math.max(0, at - 40), at).replace(/\s+/g, ' ').slice(-40),
          length: m[0].length,
        })
      }
    }
  }

  console.log(`no-keys · ${files} file(s), ${(bytes / 1024).toFixed(0)} kB in ${relative(ROOT, dist)}\n`)

  if (findings.length) {
    for (const f of findings) {
      console.log(`  ✗ ${f.file}`)
      console.log(`    found: ${f.pattern} (${f.length} chars) after "…${f.near}"`)
      console.log(`    ${f.why}\n`)
    }
    console.log(`✗ ${findings.length} finding(s). This build must not ship.`)
    process.exit(1)
  }

  for (const p of PATTERNS) console.log(`  ✓ no ${p.name}`)
  console.log('\n✓ the shipped artifact contains no key material and no path to the model.')
}

await main()
