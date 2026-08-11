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

// The structural floor: what the eighteen leaves cost with every string empty.
const naked = { ...bare, id: 'a', title: '' }
console.log(`\n  the eighteen leaves alone (id "a", no title/note, seed "${SEED}")`)
console.log(`    payload ${encodeGarden({ schema: naked, seed: SEED }).length} chars`)
console.log(`    the packed fields themselves: 11 bytes\n`)
