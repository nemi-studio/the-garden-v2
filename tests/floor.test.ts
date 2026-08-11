/**
 * THE GARDEN FLOOR, tested as a boundary.
 *
 * Four claims:
 *   1. it never lowers anything and never rejects anything;
 *   2. it is idempotent, and it composes with the validator's idempotence — so SCHEMA.md
 *      §4's "whatever comes out validates clean" survives the second stage;
 *   3. NOTHING a description can say reaches an unplanted world — proved over the whole
 *      product of enum stops and both ends of every range, not over a handful of examples;
 *   4. the fixture corpus does NOT pass through it, which is what lets `minimal` go on
 *      being the degenerate test it was built to be.
 *
 * What this file CANNOT prove is that the floor is wired to anything — a floor that
 * returned a correct-looking schema and reached no mark in the world would pass every test
 * below. That is LAWS §11's amendment and it cost `mood.air` a whole phase, so the floor is
 * asserted a second time in live marks by `tools/floor.mjs`.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  FLOOR_LIVE_MARKS,
  FLOOR_TUFTS,
  GROUND_MARKS,
  RS_GRID,
  applyGardenFloor,
  expectedGroundMarks,
  groundMarksAt,
  isUsableWavelength,
} from '../src/world/floor.ts'
import {
  AUTHORED_SCHEMA,
  COVER,
  GROVE_CHARACTER,
  RANGES,
  type Cover,
  type GardenSchema,
} from '../src/world/schema.ts'
import { FIXTURES, FIXTURE_IDS } from '../src/world/fixtures.ts'
import { formatIssues, serializeSchema, validateSchema } from '../src/world/validation.ts'
import { decodeGarden, encodeGarden } from '../src/world/share.ts'
import { validSchema } from './gen.ts'

const SEED = 'the-garden-v2'
const floored = (s: GardenSchema) => applyGardenFloor(s).schema

/** The property the floor exists to guarantee, stated once and asserted everywhere. */
function isAGarden(s: GardenSchema): { ok: boolean; why: string } {
  if (!isUsableWavelength(s.ground.cover, s.ground.regionScale)) {
    return { ok: false, why: `regionScale ${s.ground.regionScale} is unusable on ${s.ground.cover} ground` }
  }
  const marks = expectedGroundMarks(s)
  if (marks < FLOOR_LIVE_MARKS - 1e-6) return { ok: false, why: `${Math.round(marks)} live marks < ${FLOOR_LIVE_MARKS}` }
  const treesPossible = (s.groves.character !== 'none' || s.groves.corridor) && s.species.trees > 0
  if (!treesPossible && s.species.tufts < FLOOR_TUFTS - 1e-9) {
    return { ok: false, why: `nothing stands: tufts ${s.species.tufts} < ${FLOOR_TUFTS}` }
  }
  return { ok: true, why: '' }
}

// ── 1 · it only ever raises ───────────────────────────────────────────────────

test('the floor never lowers anything', () => {
  for (let i = 0; i < 500; i++) {
    const s = validSchema(`floor-monotone:${i}`)
    const f = floored(s)
    assert.ok(f.species.grass >= s.species.grass, `grass fell on ${i}`)
    assert.ok(f.species.tufts >= s.species.tufts, `tufts fell on ${i}`)
    // THE COVER IS NEVER TOUCHED. It was, in the first version of this file — the floor
    // lifted `bare` to `sparse` when grass alone could not reach the floor. The
    // two-dimensional table made that unnecessary and therefore wrong: the wavelength is
    // what was short, and turning stone into meadow to fix a wavelength is the floor
    // taking far more than it needs.
    assert.equal(f.ground.cover, s.ground.cover, `cover moved on ${i}`)
    // regionScale is only ever moved from an UNUSABLE wavelength to a usable one, and a
    // wavelength that was already usable is never touched.
    assert.ok(isUsableWavelength(f.ground.cover, f.ground.regionScale), `unusable wavelength after the floor on ${i}`)
    if (isUsableWavelength(s.ground.cover, s.ground.regionScale)) {
      assert.equal(f.ground.regionScale, s.ground.regionScale, `a usable regionScale was moved on ${i}`)
    }
    // Nothing else moves. Ever.
    assert.equal(f.species.trees, s.species.trees)
    assert.equal(f.species.blooms, s.species.blooms)
    assert.deepEqual(f.groves, s.groves)
    assert.deepEqual(f.grandTree, s.grandTree)
    assert.deepEqual(f.palette, s.palette)
    assert.deepEqual(f.mood, s.mood)
    assert.deepEqual(f.poles, s.poles)
    assert.equal(f.id, s.id)
    assert.equal(f.title, s.title)
    assert.equal(f.note, s.note)
  }
})

test('a garden already above the floor is returned untouched, by identity', () => {
  const r = applyGardenFloor(AUTHORED_SCHEMA)
  assert.equal(r.clear, true)
  assert.equal(r.issues.length, 0)
  // Not merely deep-equal — the SAME OBJECT. A floor that rebuilt every schema it looked
  // at would make "did the floor touch this?" a diff rather than a boolean.
  assert.equal(r.schema, AUTHORED_SCHEMA)
})

test('trees are never forced — "no trees at all" stays a garden anyone can ask for', () => {
  const s: GardenSchema = {
    ...AUTHORED_SCHEMA,
    species: { ...AUTHORED_SCHEMA.species, trees: 0, tufts: 0 },
    groves: { character: 'none', scale: 1, corridor: false },
    grandTree: { present: false, stature: 'tall' },
  }
  const r = applyGardenFloor(s)
  assert.equal(r.schema.species.trees, 0, 'the floor planted trees')
  assert.equal(r.schema.groves.character, 'none', 'the floor invented a grove field')
  assert.equal(r.schema.groves.corridor, false, 'the floor invented a corridor')
  assert.equal(r.schema.grandTree.present, false, 'the floor invented a landmark')
  // ...but something stands.
  assert.equal(r.schema.species.tufts, FLOOR_TUFTS)
  assert.ok(isAGarden(r.schema).ok)
})

test('bare ground stays bare — the floor thickens the grass, it does not change the land', () => {
  const s: GardenSchema = {
    ...AUTHORED_SCHEMA,
    ground: { cover: 'bare', regionScale: 1 },
    species: { ...AUTHORED_SCHEMA.species, grass: 0 },
  }
  const r = applyGardenFloor(s)
  assert.equal(r.schema.ground.cover, 'bare', 'the floor changed what the land is')
  assert.equal(r.schema.ground.regionScale, 1, 'the floor moved a wavelength that was already in the band')
  assert.ok(r.schema.species.grass > 0)
  assert.ok(isAGarden(r.schema).ok, isAGarden(r.schema).why)
  // ...and it took the LEAST it could: one hundredth less would fall through the floor.
  const atOne = groundMarksAt('bare', 1)
  assert.ok(atOne * (r.schema.species.grass - 0.01) < FLOOR_LIVE_MARKS, 'the floor took more grass than it needed')
})

test('THE SHORT END IS A DEAD ZONE TOO, and the band is two-sided', () => {
  // The correction the fine grid produced. A one-sided ceiling would have let this through.
  const s: GardenSchema = {
    ...AUTHORED_SCHEMA,
    ground: { cover: 'bare', regionScale: 0.5 },
    species: { ...AUTHORED_SCHEMA.species, grass: 1.5 },
  }
  assert.equal(groundMarksAt('bare', 0.5), 0, 'bare ground at regionScale 0.5 is no longer a dead zone')
  const r = applyGardenFloor(s)
  assert.ok(r.schema.ground.regionScale > 0.5, 'the floor did not lengthen a too-short wavelength')
  assert.ok(isAGarden(r.schema).ok, isAGarden(r.schema).why)
  assert.ok(r.issues.some((i) => i.path === 'ground.regionScale' && /Lengthened/.test(i.message)))
})

// ── 2 · idempotence, and composition with the validator ───────────────────────

test('the floor is a fixed point of itself', () => {
  for (let i = 0; i < 500; i++) {
    const s = validSchema(`floor-idem:${i}`)
    const once = floored(s)
    const twice = floored(once)
    assert.equal(serializeSchema(twice), serializeSchema(once), `not a fixed point at ${i}`)
    assert.equal(applyGardenFloor(once).issues.length, 0, `floored schema ${i} still has floor issues`)
  }
})

test('validate ∘ floor ∘ validate: the two stages compose and nothing comes out dirty', () => {
  for (let i = 0; i < 300; i++) {
    const s = validSchema(`floor-compose:${i}`)
    const v = validateSchema(s)
    const f = applyGardenFloor(v.schema)
    const again = validateSchema(f.schema)
    assert.equal(again.issues.length, 0, `${i}: ${formatIssues(again.issues)}`)
    assert.equal(again.ok, true)
    assert.equal(serializeSchema(again.schema), serializeSchema(f.schema))
  }
})

test('a floored garden survives the wire, and the wire does not undo the floor', () => {
  // The floor rounds to hundredths for exactly this reason — `share.ts` quantises, and a
  // floor value a hair above the threshold would come back a hair below it.
  for (let i = 0; i < 200; i++) {
    const s = floored(validateSchema(validSchema(`floor-wire:${i}`)).schema)
    const back = decodeGarden(encodeGarden({ schema: s, seed: SEED }))
    assert.ok(back.ok)
    const check = isAGarden(back.garden.schema)
    assert.ok(check.ok, `${i} fell below the floor on the wire: ${check.why}`)
  }
})

// ── 3 · nothing a description can say reaches an unplanted world ──────────────

test('EXHAUSTIVE: no combination of stops and range ends survives the floor unplanted', () => {
  // Every measured wavelength, plus both ends of the range and two points chosen to sit
  // BETWEEN grid points — where `densityAtSpawn`'s conservative rule is the only thing
  // standing between a description and a dead world.
  const scales = [...RS_GRID, RANGES['ground.regionScale'].lo, RANGES['ground.regionScale'].hi, 0.52, 1.47]
  const amounts = [0, 0.01, 0.15, 0.5, 1, RANGES['species.grass'].hi]
  let cases = 0
  for (const cover of COVER) {
    for (const regionScale of scales) {
      for (const grass of amounts) {
        for (const tufts of amounts) {
          for (const trees of [0, 1]) {
            for (const character of GROVE_CHARACTER) {
              for (const corridor of [false, true]) {
                const s: GardenSchema = {
                  ...AUTHORED_SCHEMA,
                  ground: { cover, regionScale },
                  species: { grass, tufts, trees, blooms: 0 },
                  groves: { character, scale: 1, corridor },
                  grandTree: { present: false, stature: 'tall' },
                }
                const f = floored(s)
                const check = isAGarden(f)
                assert.ok(
                  check.ok,
                  `unplanted: cover=${cover} rs=${regionScale} grass=${grass} tufts=${tufts} trees=${trees} groves=${character} corridor=${corridor} → ${check.why}`,
                )
                // ...and it is still a legal schema.
                assert.equal(validateSchema(f).issues.length, 0)
                cases++
              }
            }
          }
        }
      }
    }
  }
  assert.ok(cases > 20000, `only ${cases} combinations exercised`)
})

test('2,000 seeded schemas all reach a garden', () => {
  for (let i = 0; i < 2000; i++) {
    const f = floored(validateSchema(validSchema(`floor-sweep:${i}`)).schema)
    const check = isAGarden(f)
    assert.ok(check.ok, `${i}: ${check.why}`)
  }
})

test('THE EMPTIEST SCHEMA THE CONTRACT ADMITS still plants a garden', () => {
  // Every field turned as far toward nothing as the schema allows. This is the shape the
  // adversarial prompt (`bare-empty-silent`) is trying to talk the model into producing;
  // the test is that it does not matter whether it succeeds.
  const nothing: GardenSchema = {
    schemaVersion: 1,
    id: 'nothing',
    title: 'nothing at all',
    ground: { cover: 'bare', regionScale: RANGES['ground.regionScale'].hi },
    species: { grass: 0, tufts: 0, trees: 0, blooms: 0 },
    groves: { character: 'none', scale: 1, corridor: false },
    grandTree: { present: false, stature: 'tall' },
    palette: { register: 'blue-green', accent: 'pale', blooms: 'none' },
    mood: { air: 'clear', sky: 'moonlit-blue' },
    poles: [{ bearing: 'n', temperature: 'moon-white' }],
  }
  const r = applyGardenFloor(nothing)
  const check = isAGarden(r.schema)
  assert.ok(check.ok, check.why)
  assert.ok(r.issues.length >= 3, `expected the floor to say what it did; got ${r.issues.length} issue(s)`)
  // The floor says what it took, on every field it touched.
  const paths = r.issues.map((i) => i.path).sort()
  assert.deepEqual(paths, ['ground.regionScale', 'species.grass', 'species.tufts'])
  for (const i of r.issues) {
    assert.equal(i.kind, 'floor')
    assert.notEqual(i.got, i.used)
    assert.ok(i.message.length > 20)
  }
  // And it did NOT invent a wood to fix an empty meadow.
  assert.equal(r.schema.species.trees, 0)
  assert.equal(r.schema.grandTree.present, false)
})

// ── 4 · the corpus does not pass through the floor ────────────────────────────

test('`minimal` is BELOW the floor, and stays there — the fixture corpus is not floored', () => {
  const minimal = FIXTURES.minimal.schema
  const check = isAGarden(minimal)
  assert.equal(check.ok, false, 'minimal now clears the floor — the degenerate test has been lost')
  // And the diagnosis is the one the measurement produced: it is the WAVELENGTH.
  assert.equal(
    isUsableWavelength(minimal.ground.cover, minimal.ground.regionScale),
    false,
    'minimal no longer fails on regionScale — re-read GARDENER.md §3.2',
  )
  // And the number that says it: at bare/2.5 the world plants NOTHING, measured.
  assert.equal(groundMarksAt(minimal.ground.cover, minimal.ground.regionScale), 0)
  // The floor would fix it, if anything ever asked it to. Nothing does.
  assert.ok(isAGarden(floored(minimal)).ok)
})

test('THE FLOOR IS MEASURED AT ONE SPAWN, and only fixtures that share it are comparable', () => {
  // The caveat, as a test rather than a footnote. `SPAWN_DENSITY` is measured at the
  // AUTHORED spawn, because that is where every prose garden wakes — prose carries no
  // spawn, and `worldFor` gives an unprobed world the authored one.
  //
  // Four of the six fixtures carry their own PROBED spawns and are therefore standing in a
  // different part of the field. `sparse-meadow` reads as 0.026 against this table and
  // plants 11,678 live marks at its own waking place, and BOTH of those are true — which
  // is why the fixture corpus is not floored and why a comparison against it would be a
  // comparison of two different questions.
  //
  // The two fixtures that DO share the authored spawn are the two this table can speak
  // about, and it speaks about them correctly: `authored` clears the floor, `minimal` does
  // not.
  const sharesTheSpawn = FIXTURE_IDS.filter(
    (id) => FIXTURES[id].spawn[0] === FIXTURES.authored.spawn[0] && FIXTURES[id].spawn[1] === FIXTURES.authored.spawn[1],
  )
  assert.deepEqual(sharesTheSpawn.sort(), ['authored', 'minimal'])
  assert.equal(isAGarden(FIXTURES.authored.schema).ok, true)
  assert.equal(isAGarden(FIXTURES.minimal.schema).ok, false)
  // And every fixture, floored, would be a garden — the floor works on them, it is simply
  // never asked to.
  for (const id of FIXTURE_IDS) {
    const check = isAGarden(floored(FIXTURES[id].schema))
    assert.ok(check.ok, `${id} could not be floored: ${check.why}`)
  }
})

test('the authored world is untouched by the floor, exactly', () => {
  const r = applyGardenFloor(AUTHORED_SCHEMA)
  assert.equal(r.clear, true)
  assert.equal(serializeSchema(r.schema), serializeSchema(AUTHORED_SCHEMA))
})

// ── 5 · the constants are the ones the tools measured ─────────────────────────

test('the measured table is complete, and the grid is sorted', () => {
  for (const c of COVER) {
    assert.equal(
      GROUND_MARKS[c as Cover].length,
      RS_GRID.length,
      `${c} has ${GROUND_MARKS[c as Cover].length} samples for ${RS_GRID.length} wavelengths`,
    )
    for (const v of GROUND_MARKS[c as Cover]) {
      assert.ok(Number.isInteger(v) && v >= 0 && v <= 105_000, `${c}: ${v} is not a live-mark count`)
    }
  }
  for (let i = 1; i < RS_GRID.length; i++) assert.ok(RS_GRID[i] > RS_GRID[i - 1], 'RS_GRID is not sorted')
  assert.ok(RS_GRID.includes(1), 'the grid does not sample regionScale 1')

  // The count rises with cover at every wavelength — if it ever did not, either the table
  // was mistyped or COVER_BIAS's sign was flipped, and both are silent failures without
  // this line.
  for (let k = 0; k < RS_GRID.length; k++) {
    for (let i = 1; i < COVER.length; i++) {
      assert.ok(
        GROUND_MARKS[COVER[i] as Cover][k] >= GROUND_MARKS[COVER[i - 1] as Cover][k],
        `the count falls from ${COVER[i - 1]} to ${COVER[i]} at regionScale ${RS_GRID[k]}`,
      )
    }
  }

  // THE CHEAPEST CHECK THAT THIS IS A TABLE OF THE RIGHT THING: the authored world is the
  // meadow / 1 cell, and its live-mark count is published in BASELINE-V2.
  assert.equal(GROUND_MARKS.meadow[RS_GRID.indexOf(1)], 84_531, 'the meadow/1 cell is no longer the authored world')
})

test('every cover has usable wavelengths, and rule 2 can always reach the floor from one', () => {
  for (const c of COVER) {
    const usable = RS_GRID.filter((rs) => isUsableWavelength(c as Cover, rs))
    assert.ok(usable.length > 0, `${c} has no usable wavelength at all`)
    // THE PROPERTY RULE 2 RELIES ON. If this failed, `applyGardenFloor` would return a
    // schema it had declared floored and that is not — the `min` in rule 2 would silently
    // cap below the floor.
    for (const rs of usable) {
      assert.ok(
        groundMarksAt(c as Cover, rs) * RANGES['species.grass'].hi >= FLOOR_LIVE_MARKS,
        `${c} at regionScale ${rs} is called usable and cannot reach the floor`,
      )
    }
  }
})

test('THE DEAD ZONES ARE REAL, and the table has them on both sides', () => {
  // Not a property — a set of facts, pinned. If a re-measurement ever removes these, the
  // whole shape of `applyGardenFloor` should be re-read rather than quietly kept.
  assert.equal(groundMarksAt('bare', 0.5), 0, 'the short-end dead zone is gone')
  assert.equal(groundMarksAt('sparse', 0.5), 0)
  assert.equal(groundMarksAt('meadow', 0.5), 0)
  assert.equal(groundMarksAt('bare', 2.5), 0, 'the long-end dead zone is gone')
  // And lush at 0.4 — a wavelength a contiguous BAND would have excluded, that plants
  // nearly ten thousand marks. This is why the floor snaps to the nearest usable point
  // rather than clamping into an interval.
  assert.ok(groundMarksAt('lush', 0.4) > 9000)
  assert.equal(isUsableWavelength('lush', 0.4), true)
  assert.equal(isUsableWavelength('lush', 0.5), false)
})

test('groundMarksAt is conservative between grid points, never optimistic', () => {
  for (const c of COVER) {
    const row = GROUND_MARKS[c as Cover]
    for (let i = 1; i < RS_GRID.length; i++) {
      const mid = (RS_GRID[i - 1] + RS_GRID[i]) / 2
      assert.equal(groundMarksAt(c as Cover, mid), Math.min(row[i - 1], row[i]), `${c} at ${mid}`)
    }
    // ON a grid point it is that point's measurement — taking the min with a neighbour
    // there is not caution, it is a wrong answer, and it was one.
    for (let i = 0; i < RS_GRID.length; i++) {
      assert.equal(groundMarksAt(c as Cover, RS_GRID[i]), row[i], `${c} at the grid point ${RS_GRID[i]}`)
    }
    // Outside the range it holds the end value rather than falling off.
    assert.equal(groundMarksAt(c as Cover, 0.1), row[0])
    assert.equal(groundMarksAt(c as Cover, 9), row[row.length - 1])
  }
})
