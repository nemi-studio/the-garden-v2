/**
 * THE EXPORTS — what leaves, and what is written on it.
 *
 * The pre-launch review (2026-08-13) made one rule for all three prints: **the export is the
 * image and nothing else**, with a timestamp bar as the single opt-in exception, appended
 * BELOW the frame and never over it.
 *
 * The picture itself is checked where pictures are checked — `tools/prints.mjs` pulls every
 * print from a real page and asserts no `<text>` survives in one that should carry none. What
 * is checked HERE is the part that is arithmetic and therefore worth pinning: the bar's
 * geometry, its one line, and the fact that it fits.
 *
 * `stampFor` takes no DOM on purpose. The old furniture measured its title with a canvas
 * `TextMetrics`, which is why nothing about the sheet was ever testable without a browser;
 * the bar is monospace, so its width is a multiplication.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stampFor, stampText } from '../src/export/stamp.ts'
import { colophonOf, filenameFor, titleOf, HOME, type Provenance } from '../src/export/sheet.ts'

const NOW = new Date(Date.UTC(2026, 7, 13, 12, 0, 0))

const said: Provenance = { sentence: 'quieter, and lose the tree', title: 'A hushed meadow', seed: 'abc12345' }
const handed: Provenance = { sentence: null, title: 'A hushed meadow', seed: 'abc12345' }

// ── what the line says ──────────────────────────────────────────────────────

test('the sentence leads the line when there was one, and the name when there was not', () => {
  assert.ok(stampText(said, NOW).startsWith('quieter, and lose the tree'))
  assert.ok(stampText(handed, NOW).startsWith('A hushed meadow'))
})

test('nothing is ever said twice', () => {
  // A handed garden's name is its title AND would be its colophon's first field. It appears
  // once — the failure this guards is a bar reading "A hushed meadow · A hushed meadow · …".
  const line = stampText(handed, NOW)
  assert.equal(line.split('A hushed meadow').length - 1, 1)
})

test('the line carries what the old colophon carried', () => {
  const line = stampText(said, NOW)
  for (const part of ['A hushed meadow', 'seed abc12345', '2026', HOME]) {
    assert.ok(line.includes(part), `the bar dropped "${part}"`)
  }
  assert.equal(colophonOf(handed, NOW).startsWith(titleOf(handed)), false)
})

// ── the bar itself ──────────────────────────────────────────────────────────

test('off means zero height, and zero of everything else', () => {
  const off = stampFor(2400, said, NOW, false)
  assert.equal(off.height, 0)
  assert.equal(off.text, '')
  assert.equal(off.size, 0)
})

test('the bar scales with the picture, so a 1x still and a 2400-unit print are one design', () => {
  const small = stampFor(1200, said, NOW, true)
  const large = stampFor(2400, said, NOW, true)
  // Within a pixel, because every dimension is rounded to whole device pixels — the claim is
  // proportionality, and asserting exact doubling would be asserting the rounding.
  for (const [k, a, b] of [
    ['size', large.size, small.size * 2],
    ['height', large.height, small.height * 2],
    ['padX', large.padX, small.padX * 2],
  ] as const) {
    assert.ok(Math.abs(a - b) <= 1, `${k}: ${a} vs ${b}`)
  }
})

test('type never falls below a size anybody can read', () => {
  // A 1x still on a small window. The bar is allowed to be proportionally taller rather than
  // set type at four pixels.
  const tiny = stampFor(300, said, NOW, true)
  assert.ok(tiny.size >= 9, `size ${tiny.size}`)
})

/**
 * THE ONE THAT WAS ACTUALLY WRONG. The first bar ran its line off the right-hand edge of a
 * 2,400-unit field print — visible only by rasterising the SVG and looking at it, which is
 * exactly the class of bug a monospace face lets a test catch instead.
 */
test('a line too long for the bar is ellipsized, never overflowed', () => {
  const wordy: Provenance = {
    sentence: 'a very long sentence about a garden '.repeat(20),
    title: 'A garden with an extremely long name that goes on for some time',
    seed: 'abc12345',
  }
  for (const width of [300, 1200, 2400, 6400]) {
    const s = stampFor(width, wordy, NOW, true)
    const drawn = s.size * 0.6 * s.text.length
    assert.ok(drawn <= width - s.padX * 2, `at ${width}: ${drawn.toFixed(0)} into ${width - s.padX * 2}`)
    assert.ok(s.text.endsWith('…'), `at ${width}: no ellipsis`)
  }
})

test('a line that fits is left exactly alone', () => {
  const s = stampFor(6400, said, NOW, true)
  assert.equal(s.text, stampText(said, NOW))
  assert.ok(!s.text.endsWith('…'))
})

// ── the filename still says which garden this is ────────────────────────────

test('the file is named after the garden, not after the export', () => {
  assert.equal(filenameFor(said, 'still', 'png'), 'quieter-and-lose-the-tree-still-abc12345.png')
  // The field leaves as SVG now; the name follows the extension it is actually saved with.
  assert.equal(filenameFor(handed, 'field-fine-cobalt', 'svg'), 'a-hushed-meadow-field-fine-cobalt-abc12345.svg')
})
