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
import { bellyShape, centrelineAt, radiusAt } from '../src/export/bow.ts'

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

// ── THE BOW · the shape a plate has to follow to be drawing a tree ────────────
//
// `src/export/bow.ts` imports nothing precisely so these can run here. What they pin is the
// only thing standing between the plate and a diagram: that a limb's drawn centreline is the
// curve the GPU bends the geometry by, and not the chord between its ends.

const S_OCTAVE = 0.6 // TRUNK_BOW_S_OCTAVE; config.ts cannot load under `node --test`.

const near = (got: readonly number[], want: readonly number[]): void => {
  for (let i = 0; i < want.length; i++) {
    assert.ok(Math.abs(got[i] - want[i]) < 1e-12, `${got[i]} != ${want[i]} at ${i}`)
  }
}

const CHORD = { ax: 0, ay: 0, az: 0, bx: 0, by: 10, bz: 0, r0: 1, r1: 0.55, bowX: 2, bowZ: -1 }

test('the bow is zero at both ends, so a limb starts and ends where it says it does', () => {
  assert.ok(Math.abs(bellyShape(0, S_OCTAVE)) < 1e-12)
  assert.ok(Math.abs(bellyShape(1, S_OCTAVE)) < 1e-12)
  // And therefore the swept centreline meets the chord at its endpoints. To floating point and
  // not to the bit — `Math.sin(Math.PI)` is 1.2e-16, so the displacement at the tip is 5e-17 of
  // a metre. Asserted as a tolerance because claiming exactness here would be claiming
  // something about the library rather than about the curve.
  near(centrelineAt(CHORD, 0, S_OCTAVE), [0, 0, 0])
  near(centrelineAt(CHORD, 1, S_OCTAVE), [0, 10, 0])
})

test('the bow displaces horizontally and never vertically — a bowed trunk keeps its own top', () => {
  for (const f of [0.1, 0.25, 0.5, 0.75, 0.9]) {
    const [, y] = centrelineAt(CHORD, f, S_OCTAVE)
    assert.equal(y, 10 * f, `y moved at f=${f}`)
  }
})

test('THE CENTRELINE IS NOT THE CHORD — the whole reason the plate was a diagram', () => {
  // A pen following the chord draws the one line a bowed limb never occupies except at its
  // two ends. Measured at the belly: over a metre off, on a limb two units thick.
  let worst = 0
  for (let i = 1; i < 20; i++) {
    const f = i / 20
    const [x, , z] = centrelineAt(CHORD, f, S_OCTAVE)
    worst = Math.max(worst, Math.hypot(x, z))
  }
  assert.ok(worst > 1, `the belly is only ${worst.toFixed(3)} off the chord`)
})

test('the second octave is load-bearing: it is a branch, not a plain arc', () => {
  // With no second octave the curve is a symmetric sin hump peaking at the midpoint. With this
  // world's 0.6 the belly is pulled toward the ROOT and the far half counter-curves — which is
  // what makes a limb read as grown rather than as bent.
  const peak = (s: number): number => {
    let best = 0
    let at = 0
    for (let i = 0; i <= 1000; i++) {
      const f = i / 1000
      const v = bellyShape(f, s)
      if (v > best) {
        best = v
        at = f
      }
    }
    return at
  }
  assert.ok(Math.abs(peak(0) - 0.5) < 0.002, 'a plain arc should peak at the midpoint')
  assert.ok(peak(S_OCTAVE) < 0.42, `this world's belly should sit toward the root, got ${peak(S_OCTAVE)}`)
  assert.ok(bellyShape(0.85, S_OCTAVE) < bellyShape(0.85, 0), 'the far half should counter-curve')
})

test('an unbowed limb sweeps to its chord exactly, so a straight thing is drawn straight', () => {
  // Exactly here, and it IS exact: a zero bow multiplies the shape to zero before it is added,
  // so no rounding enters at all.
  const straight = { ...CHORD, bowX: 0, bowZ: 0 }
  for (const f of [0, 0.3, 0.5, 0.8, 1]) {
    assert.deepEqual(centrelineAt(straight, f, S_OCTAVE), [0, 10 * f, 0])
  }
})

test('the taper runs base to tip and is linear in between', () => {
  assert.equal(radiusAt(CHORD, 0), 1)
  assert.equal(radiusAt(CHORD, 1), 0.55)
  assert.ok(Math.abs(radiusAt(CHORD, 0.5) - 0.775) < 1e-12)
})
