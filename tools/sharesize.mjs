// sharesize.mjs — MEASURE THE LINK. See GARDENER.md §1.
//
// Usage: node --import ./tests/resolve-ts.mjs tools/sharesize.mjs
//
// The founding constraint of this lane is that viewing a garden needs no server, which is
// only true if a garden fits in a URL. "Fits" is not an opinion, so this prints the number.

import { encodeGarden, decodeGarden } from '../src/world/share.ts'
import { AUTHORED_SCHEMA } from '../src/world/schema.ts'

const SEED = 'the-garden-v2'
const ORIGIN = 'https://the-garden.example/'

const bare = { ...AUTHORED_SCHEMA }
delete bare.note

const longNote = 'a'.repeat(2000)
const cases = [
  ['authored (as shipped, with its note)', AUTHORED_SCHEMA],
  ['authored, no note', bare],
  ['typical prose note (180 chars)', { ...AUTHORED_SCHEMA, note: 'x'.repeat(180), title: 'y'.repeat(64) }],
  ['worst case (id 48 / title 200 / note at the share cap)', { ...AUTHORED_SCHEMA, id: 'i'.repeat(48), title: 't'.repeat(200), note: longNote }],
  ['worst case, all-emoji note (4 bytes/char)', { ...AUTHORED_SCHEMA, id: 'i'.repeat(48), title: 't'.repeat(200), note: '🌿'.repeat(500) }],
]

console.log(`share format · payload and full URL length\n  origin: ${ORIGIN}\n`)
for (const [label, schema] of cases) {
  const p = encodeGarden({ schema, seed: SEED })
  const url = `${ORIGIN}#g=${p}`
  const back = decodeGarden(p)
  console.log(`  ${label.padEnd(44)} payload ${String(p.length).padStart(5)}  url ${String(url.length).padStart(5)}  decode ${back.ok ? 'ok' : 'FAIL'}`)
}

// The structural floor: what the nineteen leaves cost with every string empty.
const naked = { ...bare, id: 'a', title: '' }
const payload = encodeGarden({ schema: naked, seed: SEED })

/**
 * MEASURED, NOT TRANSCRIBED — and it is here because the transcribed version fossilised.
 *
 * This line read "11 bytes" from Phase 3B until 2026-08-18, through `palette.bloomColour`
 * gaining three bits and `palette.register` gaining a fifth stop, because it was a literal
 * somebody typed once. A number that describes the wire and does not read the wire is the
 * same fact in two places, which is `FLORA_PER_TILE`'s lesson in a diagnostic.
 *
 * The fixed block is everything before `align()`; after it come four length-prefixed strings.
 * So subtracting the strings from the payload MEASURES the block without knowing one field
 * width — a prefix is one byte under 128 (`putString`), and `title`/`note` are empty here.
 */
const b64Bytes = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').length
const stringCost = 1 + 1 /* id "a" */ + 1 + 0 /* title "" */ + 1 + SEED.length
const fixed = b64Bytes(payload) - stringCost

console.log(`\n  the nineteen leaves alone (id "a", no title/note, seed "${SEED}")`)
console.log(`    payload ${payload.length} chars`)
console.log(`    the packed fields themselves: ${fixed} bytes  (measured, at ${naked.poles.length} poles)\n`)
