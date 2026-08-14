/**
 * THE CANOPY LANE'S ARITHMETIC — the three claims that hold the population up.
 *
 * All three are here rather than in a capture gate because all three fail SILENTLY in
 * pixels. A tree table one lobe too narrow renders a garden; a coverage floor nothing binds
 * renders a garden; a lattice whose pitch does not divide the tile renders a garden. Each
 * one just renders a WORSE garden, which is exactly the failure that got this lane opened
 * — 97.1% of the world below its own coverage floor, and every gate in the project green.
 *
 * ── WHY THE FIRST ONE EXISTS AT ALL ──────────────────────────────────────────
 *
 * `TREE_ROW` was `12 + 1 + 4 · (CROWN_LOBES_MIN + BRANCH_MAX_PER_TREE)`, which equalled the
 * lobe count until FORM II gave each branch a second lobe at mid-limb and changed
 * `LOBE_SLOTS_PER_TREE` alone. From that commit the row held eight lobes and a three-branch
 * tree grew eleven, so the last three were written over the NEXT tree's leading fields and
 * read back out of them — a crown lobe with a radius of the neighbour's HEIGHT, taking most
 * of the tree's dabs a world away from the tree. Measured on the shipped seed: 24.0% of trees
 * carried a lobe wider than their own crown, and the tallest 30% of the garden were bare
 * trunks with some foliage scattered near them.
 *
 * `Float32Array` writes out of range are silent and reads out of range are `undefined`
 * coerced to a number, so nothing in this project could have caught it except an assertion
 * that the row is as wide as the list it holds. That is the first test below, and it is the
 * whole reason this file exists.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BRANCH_MAX_PER_TREE,
  CROWN_COVER_FLOOR,
  CROWN_DAB_COVER,
  CROWN_LIMB_LOBES,
  CROWN_LOBES_MIN,
  CROWN_MARKS_PER_TILE,
  FLORA_TILE,
  LOBE_SLOTS_PER_TREE,
  TREE_ROW,
  TREE_TABLE_HEAD,
  TREE_CELL,
  TREE_CELLS,
  TREE_CELL_JITTER,
  TREE_CROWN_MARKS,
  TREE_MAX_PER_TILE,
} from '../src/world/config.ts'

test('the tree table row holds every lobe a tree can grow', () => {
  // The claim, in one line. Everything else in this test is why it is not `>=` by accident.
  assert.ok(
    TREE_ROW >= TREE_TABLE_HEAD + 4 * LOBE_SLOTS_PER_TREE,
    `TREE_ROW=${TREE_ROW} holds ${(TREE_ROW - TREE_TABLE_HEAD) / 4} lobes; a tree can grow ${LOBE_SLOTS_PER_TREE}`,
  )
  // And the lobe count is what the armature actually builds — satellites, one lobe per branch
  // tip, and CROWN_LIMB_LOBES more per branch at mid-limb. Asserted here so that a lane which
  // adds a third lobe per limb has to come through this file.
  assert.equal(LOBE_SLOTS_PER_TREE, CROWN_LOBES_MIN + BRANCH_MAX_PER_TREE * (1 + CROWN_LIMB_LOBES))
})

test('a single crown can always be paid for out of one tile budget', () => {
  // `plantWhatFits` keeps the last candidate in a tile whatever it costs, on the grounds that
  // it can always be afforded. That is only true while the per-crown clamp sits below the
  // per-tile budget, so the two constants are asserted against each other rather than trusted
  // to have been chosen together.
  assert.ok(
    TREE_CROWN_MARKS[1] <= CROWN_MARKS_PER_TILE,
    `one crown may want ${TREE_CROWN_MARKS[1]} of a ${CROWN_MARKS_PER_TILE} tile budget`,
  )
})

test('the coverage floor is a fraction of the coverage target, and a real one', () => {
  // A floor at or above the target would make every tile drop to one tree; a floor at zero
  // would make the rule a no-op and this lane a comment. Both are silent in pixels.
  assert.ok(CROWN_COVER_FLOOR > 0, 'the floor must bind')
  assert.ok(
    CROWN_COVER_FLOOR < CROWN_DAB_COVER,
    `floor ${CROWN_COVER_FLOOR} must sit below the target ${CROWN_DAB_COVER}`,
  )
})

test('the tree lattice divides the tile exactly, and guarantees a separation', () => {
  if (TREE_CELLS === 0) return // `?pop=scatter` — the control has no lattice and claims none.

  // THE PITCH DIVIDES THE TILE. If it did not, the cells either side of a tile boundary would
  // be a different size from the cells inside it, and the minimum separation this whole scheme
  // buys would hold everywhere except at the boundaries — which is where a scatter's worst
  // pairs already were.
  assert.equal(TREE_CELL * TREE_CELLS, FLORA_TILE)
  assert.equal(TREE_MAX_PER_TILE, TREE_CELLS * TREE_CELLS)

  // THE SEPARATION IS POSITIVE. Two candidates in adjacent cells are at least
  // `pitch × (1 − jitter)` apart along the shared axis, whatever the draws do, and that is the
  // whole guarantee — so a jitter of 1 quietly turns this back into the old scatter.
  assert.ok(TREE_CELL_JITTER >= 0 && TREE_CELL_JITTER < 1, 'jitter must leave a gap')
  const separation = TREE_CELL * (1 - TREE_CELL_JITTER)
  assert.ok(separation > 1, `minimum separation ${separation.toFixed(2)} m is not a separation`)
})
