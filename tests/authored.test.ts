/**
 * THE BYTE-IDENTITY TRUST BOUNDARY, asserted in numbers rather than in pixels.
 *
 * The corpus contains the world that shipped, expressed as a schema, and it must render
 * byte-identical to the Phase 2.6 build. `tools/verify.mjs --fixture authored` and a diff
 * against `shots/dusk` prove that in pixels; this file proves it in ARITHMETIC, which is
 * the version that fails in 80 ms instead of in twenty minutes and points at the field
 * that broke rather than at a frame that changed.
 *
 * The claim is stronger than "close enough": every assertion below is `Object.is`, because
 * SCHEMA.md §5's whole design is that resolving the authored schema is an IDENTITY and not
 * an interpolation that lands well.
 *
 *   · every continuous field is a MULTIPLIER or a BIAS whose authored value is exactly
 *     1 or exactly 0 — `x * 1 === x` and `x + 0 === x` are exact for every finite x;
 *   · every allometric exponent is `Math.pow(h / H_AUTHORED, k)`, and `Math.pow(1, k)`
 *     is exactly 1;
 *   · every discrete field is an ENUM whose authored stop IS the shipped literal.
 *
 * If a future field cannot be written that way, it is the wrong shape — and this file is
 * where that gets discovered, at the cost of one test run.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DENSITY_WAVELENGTH,
  GRAND_CLEARING_R,
  GRAND_CROWN_LOBE_H,
  GRAND_CROWN_LOBE_R,
  GRAND_CROWN_SHELL,
  GRAND_DAB_SCALE,
  GRAND_TREE_HEIGHT,
  GRAND_TREE_TRUNK_R,
  GROVE_T0,
  GROVE_T1,
  GROVE_WAVELENGTH,
  HAZE_DENSITY,
  SPAWN_XZ,
  WORLD_SEED,
  streamsFor,
} from '../src/world/config.ts'
import { AUTHORED_GRAND_HEIGHT, grandLobes, worldFor } from '../src/world/garden.ts'
import { AUTHORED_SCHEMA, STATURE_HEIGHT } from '../src/world/schema.ts'
import { FIXTURES, FIXTURE_IDS } from '../src/world/fixtures.ts'

const w = worldFor(AUTHORED_SCHEMA, WORLD_SEED, { spawn: FIXTURES.authored.spawn })

/** Object.is, so -0 and 0 are distinguishable and "close" is never good enough. */
const identical = (actual: number, expected: number, what: string) =>
  assert.ok(Object.is(actual, expected), `${what}: got ${actual}, shipped ${expected}`)

// ── the premise ───────────────────────────────────────────────────────────────

test('the authored stature IS the shipped grand-tree height, or every pow(1, k) below is a lie', () => {
  identical(STATURE_HEIGHT.towering, AUTHORED_GRAND_HEIGHT, 'STATURE_HEIGHT.towering')
  identical(AUTHORED_GRAND_HEIGHT, GRAND_TREE_HEIGHT, 'AUTHORED_GRAND_HEIGHT')
})

// ── the streams (LAWS §1 + §3) ────────────────────────────────────────────────

test('the stream suffixes are character-for-character what Phase 2.6 hashed', () => {
  const s = streamsFor(WORLD_SEED)
  assert.equal(s.terrainOctave(0), 'the-garden-v2:terrain:octave:0')
  assert.equal(s.starPosition, 'the-garden-v2:substance:sky:position')
  assert.equal(s.starReveal, 'the-garden-v2:substance:sky:reveal')
  assert.equal(s.regionDensity, 'the-garden-v2:field:density')
  assert.equal(s.regionBloom, 'the-garden-v2:field:bloom')
  assert.equal(s.groveField, 'the-garden-v2:field:grove')
  assert.equal(s.groundMarkTile(-3, 7), 'the-garden-v2:marks:ground:-3:7')
  assert.equal(s.groundMarkColor(-3, 7), 'the-garden-v2:marks:ground:-3:7:colour')
  assert.equal(s.floraTile(2, -5), 'the-garden-v2:flora:2:-5')
  assert.equal(s.floraLumen(2, -5), 'the-garden-v2:flora:2:-5:lumen')
  assert.equal(s.canopyDust(2, -5), 'the-garden-v2:substance:canopy:2:-5')
  assert.equal(s.trunkBow(2, -5), 'the-garden-v2:flora:2:-5:bow')
  assert.equal(s.moteTile(0, 0), 'the-garden-v2:substance:motes:0:0')
  assert.equal(s.moteDrift(0, 0), 'the-garden-v2:substance:motes:0:0:drift')
  assert.equal(s.dustTile(1, 1), 'the-garden-v2:substance:ground:tile:1:1')
  assert.equal(s.dustTileBrightness(1, 1), 'the-garden-v2:substance:ground:tile:1:1:brightness')
  assert.equal(s.grandTree, 'the-garden-v2:flora:grand')
  assert.equal(s.grandColor, 'the-garden-v2:flora:grand:colour')
  assert.equal(s.grandDust, 'the-garden-v2:substance:grand')
})

test('the seed is an argument, and a different seed keys different streams', () => {
  assert.notEqual(streamsFor('other').floraTile(0, 0), streamsFor(WORLD_SEED).floraTile(0, 0))
  assert.notEqual(
    worldFor(AUTHORED_SCHEMA, 'other').seeds.density,
    worldFor(AUTHORED_SCHEMA, WORLD_SEED).seeds.density,
  )
})

// ── the fields ────────────────────────────────────────────────────────────────

test('the region and grove fields resolve to the shipped thresholds EXACTLY', () => {
  identical(w.field.densityBias, 0, 'densityBias')
  identical(w.field.densityWavelength, DENSITY_WAVELENGTH, 'densityWavelength')
  identical(w.field.bloomWavelength, DENSITY_WAVELENGTH * 0.62, 'bloomWavelength')
  identical(w.field.groveBias!, 0, 'groveBias')
  identical(w.field.groveT0, GROVE_T0, 'groveT0')
  identical(w.field.groveT1, GROVE_T1, 'groveT1')
  identical(w.field.groveWavelength, GROVE_WAVELENGTH, 'groveWavelength')
  assert.equal(w.field.corridor, true)
  // The edges the field actually builds from. `-0.45 + 0` and `0.5 + 0` are the exact
  // literals `densityAt` used before the schema existed.
  identical(-0.45 + w.field.densityBias, -0.45, 'density lo edge')
  identical(0.5 + w.field.densityBias, 0.5, 'density hi edge')
})

test('every species multiplier is exactly 1 — an identity, not a value that rounds to one', () => {
  for (const [k, v] of Object.entries(w.species)) identical(v, 1, `species.${k}`)
})

// ── the landmark ──────────────────────────────────────────────────────────────

test('the grand tree resolves to its shipped dimensions', () => {
  assert.equal(w.grand.present, true)
  identical(w.grand.height, GRAND_TREE_HEIGHT, 'grand.height')
  identical(w.grand.trunkR, GRAND_TREE_TRUNK_R, 'grand.trunkR')
  identical(w.grand.lobeScale, 1, 'grand.lobeScale')
  identical(w.grand.dabScale, GRAND_DAB_SCALE, 'grand.dabScale')
  identical(w.grand.clearingR, GRAND_CLEARING_R, 'grand.clearingR')

  const lobes = grandLobes(w)
  identical(lobes.shell, GRAND_CROWN_SHELL, 'crown shell')
  identical(lobes.lobeR[0], GRAND_CROWN_LOBE_R[0], 'lobe r lo')
  identical(lobes.lobeR[1], GRAND_CROWN_LOBE_R[1], 'lobe r hi')
  identical(lobes.lobeH[0], GRAND_CROWN_LOBE_H[0], 'lobe h lo')
  identical(lobes.lobeH[1], GRAND_CROWN_LOBE_H[1], 'lobe h hi')
})

test('a taller stature scales allometrically rather than uniformly', () => {
  const tall = worldFor({ ...AUTHORED_SCHEMA, grandTree: { present: true, stature: 'immense' } }, WORLD_SEED)
  const s = 34 / 26
  identical(tall.grand.height, 34, 'immense height')
  identical(tall.grand.trunkR, GRAND_TREE_TRUNK_R * Math.pow(s, 1.15), 'immense trunkR')
  identical(tall.grand.lobeScale, Math.pow(s, 0.6), 'immense lobeScale')
  // Proportionally THICKER in the trunk and SLIMMER in the crown — the shape real trees
  // take, and the shape TREE_SCALE_TRUNK_R / TREE_SCALE_CROWN_R already give the tiled ones.
  assert.ok(tall.grand.trunkR / GRAND_TREE_TRUNK_R > s, 'trunk should thicken faster than height')
  assert.ok(tall.grand.lobeScale < s, 'crown should widen slower than height')
})

// ── the palette ───────────────────────────────────────────────────────────────

test('the anchor table is the shipped seven hues and the shipped seven weights', () => {
  // ANCHORS: deepGreen, sage, teal, blueGreen, then paleGreen, bloomGold, bloomRose.
  assert.deepEqual([...w.palette.anchorHues], [148, 128, 176, 196, 108, 42, 348])
  assert.deepEqual([...w.palette.anchorWeights], [0.3, 0.55, 0.72, 0.84, 0.9, 0.965, 1.0])
  assert.equal(w.palette.bloomFrom, 4)
})

test('the sky register resolves to the shipped dusk and night hues', () => {
  assert.deepEqual(w.sky.dusk, {
    zenith: '#0b1730',
    upper: '#1d3348',
    horizon: '#41626f',
    nadir: '#2b3a43',
  })
  assert.deepEqual(w.sky.night, {
    zenith: '#04070f',
    upper: '#080f1c',
    horizon: '#16232c',
    nadir: '#0c1116',
  })
})

test('the air resolves to the shipped extinction', () => {
  identical(w.air.hazeDensity, HAZE_DENSITY, 'hazeDensity')
})

// ── the poles ─────────────────────────────────────────────────────────────────

test('the three poles resolve to the three positions config.ts used to hold, verbatim', () => {
  assert.equal(w.poles.length, 3)
  assert.deepEqual([...w.poles[0].position], [-120, 34, -980])
  assert.deepEqual([...w.poles[1].position], [820, 26, -240])
  assert.deepEqual([...w.poles[2].position], [-260, 40, 1420])
  assert.equal(w.poles[0].coreHex, '#fff2d8')
  assert.equal(w.poles[0].haloHex, '#e79a4e')
  assert.equal(w.poles[1].coreHex, '#dff0ff')
  assert.equal(w.poles[1].haloHex, '#7fb6d8')
  assert.equal(w.poles[2].coreHex, '#ffe2e6')
  assert.equal(w.poles[2].haloHex, '#c8748a')
})

test('the ranks carry the shipped hierarchy, and prose cannot reach them', () => {
  identical(w.poles[0].coreGain, 4.4, 'primary coreGain')
  identical(w.poles[0].coreRadius, 46, 'primary coreRadius')
  identical(w.poles[0].vertStretch, 1.9, 'primary vertStretch')
  identical(w.poles[1].coreGain, 1.45, 'rank-1 coreGain')
  identical(w.poles[2].coreGain, 1.0, 'rank-2 coreGain')
  // ONE PRIMARY, structurally: gain falls with rank whatever the description says.
  for (let i = 1; i < w.poles.length; i++) {
    assert.ok(w.poles[i].coreGain < w.poles[0].coreGain, `rank ${i} must be dimmer than the destination`)
  }
})

test('the hierarchy holds for EVERY assignment of bearings and temperatures', () => {
  // Rank is the array index, so no permutation of what prose can say produces two equal
  // lights. Exhaustive over the temperatures at a fixed set of bearings.
  const temps = ['warm-gold', 'cold-blue', 'dusky-rose', 'moon-white', 'pale-green'] as const
  for (const a of temps) {
    for (const b of temps) {
      const r = worldFor(
        {
          ...AUTHORED_SCHEMA,
          poles: [
            { bearing: 'sw', temperature: a },
            { bearing: 'ne', temperature: b },
          ],
        },
        WORLD_SEED,
      )
      assert.ok(r.poles[0].coreGain > r.poles[1].coreGain)
      assert.ok(r.poles[0].coreRadius > r.poles[1].coreRadius)
    }
  }
})

test('the cross-light is the second pole when there is one, and a bearing when there is not', () => {
  assert.deepEqual([...w.crossLight.position], [...w.poles[1].position])
  assert.equal(w.crossLight.hex, w.poles[1].haloHex)

  const one = worldFor({ ...AUTHORED_SCHEMA, poles: [{ bearing: 'n', temperature: 'warm-gold' }] }, WORLD_SEED)
  assert.equal(one.poles.length, 1)
  // 90° clockwise from north is east, at the rank-1 radius. Nothing luminous goes there —
  // it is a LIGHT, so that a one-pole garden's marks still have a lit and a shadow side.
  assert.deepEqual([...one.crossLight.position], [820, 26, -240])
  assert.equal(one.crossLight.hex, '#7fb6d8')
})

// ── the spawn ─────────────────────────────────────────────────────────────────

test('the spawn is carried by the fixture, and the authored one is the shipped constant', () => {
  assert.deepEqual([...w.spawn], [-200, 148])
  assert.deepEqual([...FIXTURES.authored.spawn], [...SPAWN_XZ])
})

// ── resolution is itself deterministic ────────────────────────────────────────

test('worldFor is a pure function: the same schema and seed resolve identically', () => {
  const a = worldFor(AUTHORED_SCHEMA, WORLD_SEED)
  const b = worldFor(AUTHORED_SCHEMA, WORLD_SEED)
  const strip = (x: ReturnType<typeof worldFor>) => JSON.stringify({ ...x, stream: undefined })
  assert.equal(strip(a), strip(b))
})

test('every fixture resolves without throwing, and none of them can reach past a rank', () => {
  for (const id of FIXTURE_IDS) {
    const f = FIXTURES[id]
    const r = worldFor(f.schema, WORLD_SEED, { spawn: f.spawn })
    assert.ok(r.poles.length >= 1 && r.poles.length <= 3, `${id}: ${r.poles.length} poles`)
    assert.equal(r.poles[0].coreGain, 4.4, `${id}: the destination is always the primary rank`)
    assert.ok(r.air.hazeDensity > 0, `${id}: the air must still dissolve`)
    assert.equal(r.palette.anchorHues.length, 7, `${id}: the anchor table is always seven`)
    assert.equal(r.palette.anchorWeights.length, 7, `${id}: the weights are always seven`)
    // The clamp is downstream of all of this, but the TABLE must still be monotone or
    // `pickAnchor` would have unreachable entries for the wrong reason.
    for (let i = 1; i < r.palette.anchorWeights.length; i++) {
      assert.ok(
        r.palette.anchorWeights[i] >= r.palette.anchorWeights[i - 1],
        `${id}: anchor weights must be non-decreasing`,
      )
    }
    assert.equal(r.palette.anchorWeights[6], 1, `${id}: the table must be total`)
  }
})
