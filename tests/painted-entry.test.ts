import { test } from 'node:test'
import assert from 'node:assert/strict'
import { paintedCandidate, paintedEntrance, paintedExists } from '../src/world/paintedPlanting.ts'
import { ENTRY_XZ, ENTRY_FACING, FLORA_TILE, TREE_CELL, TREE_CELLS, TREE_MAX_PER_TILE } from '../src/world/config.ts'
import { ENTRY_SCHEMA } from '../src/world/schema.ts'
import { composesTheEntry, drawSeed, plantsAGarden, SEED_DRAWS } from '../src/world/spawn.ts'

test('each entrance tree occupies exactly one historical candidate slot at any entry bearing', () => {
  for (const facing of [ENTRY_FACING, 0, Math.PI / 2, -2.4]) {
    const entrance = paintedEntrance(ENTRY_XZ, facing), found = []
    const tx0 = Math.floor(ENTRY_XZ[0] / FLORA_TILE), tz0 = Math.floor(ENTRY_XZ[1] / FLORA_TILE)
    for (let tz = tz0 - 4; tz <= tz0 + 4; tz++) for (let tx = tx0 - 4; tx <= tx0 + 4; tx++) {
      for (let i = 0; i < TREE_MAX_PER_TILE; i++) {
        const x = tx * FLORA_TILE + (i % TREE_CELLS + 0.5) * TREE_CELL
        const z = tz * FLORA_TILE + (((i / TREE_CELLS) | 0) + 0.5) * TREE_CELL
        const p = paintedCandidate('entry-slots', tx, tz, i, x, z, 0.5, 0.5, entrance)
        if (p.anchor) found.push(p)
      }
    }
    assert.equal(found.length, 4)
    assert.equal(new Set(found.map(p => `${p.x}:${p.z}`)).size, 4)
    assert.equal(found.filter(p => p.blossom && p.height === 4.5).length, 1)
  }
})

test('entrance planting remains governed by the existing tree, bloom and corridor controls', () => {
  const entrance = paintedEntrance(ENTRY_XZ, ENTRY_FACING)
  for (const a of entrance) {
    const p = paintedCandidate('entry-controls', 0, 0, 0, a.x, a.z, 0.5, 0.5, entrance)
    assert.ok(paintedExists(ENTRY_SCHEMA, p, 0, 1, entrance))
    const noTrees = { ...ENTRY_SCHEMA, species: { ...ENTRY_SCHEMA.species, trees: 0 } }
    assert.equal(paintedExists(noTrees, p, 1, 0, entrance), false)
    const noBlooms = { ...ENTRY_SCHEMA, palette: { ...ENTRY_SCHEMA.palette, blooms: 'none' as const } }
    assert.equal(paintedExists(noBlooms, p, 1, 0, entrance), !p.blossom)
    const noCorridor = { ...ENTRY_SCHEMA, groves: { ...ENTRY_SCHEMA.groves, corridor: false } }
    assert.equal(paintedExists(noCorridor, p, 1, 0, entrance), false)
  }
})

test('painted entry redraw finds both composition and a planted floor without exhausting its backstop', () => {
  let draws = 0
  const accepted: string[] = []
  for (let i = 0; i < 200; i++) {
    const before = draws, seed = drawSeed(ENTRY_SCHEMA, () => `entry-regression-${++draws}`)
    assert.ok(composesTheEntry(ENTRY_SCHEMA, seed), seed)
    assert.ok(plantsAGarden(ENTRY_SCHEMA, seed), seed)
    assert.ok(draws - before < SEED_DRAWS, seed)
    accepted.push(seed)
  }
  let again = 0
  assert.deepEqual(Array.from({ length: 200 }, () => drawSeed(ENTRY_SCHEMA, () => `entry-regression-${++again}`)), accepted)
})
