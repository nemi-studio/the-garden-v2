/**
 * THE FACING CONVENTION, PINNED TO THE WORLD RATHER THAN TO A COMMENT.
 *
 * `src/world/facing.ts` contains one piece of engine convention — that a compass bearing
 * clockwise from north is `-yaw` — and it was DERIVED from `rig.ts` and `POLE_PLACEMENT`
 * rather than measured, which makes it exactly the kind of claim that is true until somebody
 * changes a sign somewhere else.
 *
 * So it is not asserted against literals. It is asserted against:
 *
 *   · the shipped entry pose, which is a composed direction somebody chose by eye, and
 *   · all eight rows of `POLE_PLACEMENT`, run through the SAME expression `rig.ts` uses to
 *     aim the camera at a pole.
 *
 * If north stops being `-z`, if the rig's yaw changes hand, or if the placement table is
 * re-authored, this fails with the compass point it got — rather than "put the light behind
 * me" quietly pointing at the light.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { COMPASS, POLE_PLACEMENT, type Compass } from '../src/world/schema.ts'
import { compassOfYaw, facingFrom, standingFrom } from '../src/world/facing.ts'
import { ENTRY_FACING, ENTRY_XZ, GRAND_TREE_XZ } from '../src/world/config.ts'

/** `rig.ts` line for line: the yaw that aims the camera from (x, z) at (tx, tz). */
const yawToward = (x: number, z: number, tx: number, tz: number): number =>
  Math.atan2(-(tx - x), -(tz - z))

test('every bearing in the placement table round-trips through the rig expression', () => {
  // The strongest pin available, and it uses no literal of mine: aim the camera from the
  // world's origin at each rank-0 pole exactly as `rig.ts` does, and ask which way it is
  // looking. The answer must be the compass point that pole is filed under.
  for (const c of COMPASS) {
    const [px, , pz] = POLE_PLACEMENT[0][c]
    assert.equal(compassOfYaw(yawToward(0, 0, px, pz)), c, `rank 0, ${c} at [${px}, ${pz}]`)
  }
})

test('the three ranks agree, so a rumour is not filed under a different sky', () => {
  for (let rank = 0; rank < POLE_PLACEMENT.length; rank++) {
    for (const c of COMPASS) {
      const [px, , pz] = POLE_PLACEMENT[rank][c]
      assert.equal(compassOfYaw(yawToward(0, 0, px, pz)), c, `rank ${rank}, ${c}`)
    }
  }
})

test('THE SHIPPED ENTRY POSE LOOKS NORTH, and the landmark it frames is north of it', () => {
  // Two independent readings of the same composition. `ENTRY_FACING` is the authored number
  // somebody chose so the frame holds the tree; the second is where the tree actually is.
  // They are 5.5° apart — the deliberate off-centre of SCHEMA §2.4 — and they must land on
  // the same stop, or "behind me" is answered against a different north from the one the
  // visitor is looking down.
  assert.equal(compassOfYaw(ENTRY_FACING), 'n')
  assert.equal(compassOfYaw(yawToward(ENTRY_XZ[0], ENTRY_XZ[1], GRAND_TREE_XZ[0], GRAND_TREE_XZ[1])), 'n')
})

test('behind is the opposite stop, and right is clockwise — the whole of what a sentence can name', () => {
  const north = standingFrom(ENTRY_FACING)
  assert.deepEqual(north, { ahead: 'n', behind: 's', left: 'w', right: 'e' })

  // Facing east, your right hand points south. Getting this backwards is the one error that
  // would be invisible in a live run — every answer would be plausible and half would be wrong.
  const east = standingFrom(yawToward(0, 0, 1, 0))
  assert.deepEqual(east, { ahead: 'e', behind: 'w', left: 'n', right: 's' })
})

test('every stop is reachable, and the four names are always four different stops', () => {
  const seen = new Set<Compass>()
  for (let i = 0; i < 360; i++) {
    const yaw = (i * Math.PI) / 180
    const s = standingFrom(yaw)
    seen.add(s.ahead)
    assert.equal(new Set([s.ahead, s.behind, s.left, s.right]).size, 4, `yaw ${i}°`)
    for (const c of [s.ahead, s.behind, s.left, s.right]) assert.ok(COMPASS.includes(c))
  }
  assert.equal(seen.size, 8)
})

test('a visitor who has spun for a while is still looking somewhere', () => {
  // Yaw accumulates without wrapping — `rig.ts` subtracts mouse movement from it forever —
  // so the negative-modulo path is the ordinary path for anyone who has turned left twice.
  for (const turns of [-40, -13, -1, 0, 1, 13, 40]) {
    const yaw = turns * Math.PI * 2
    assert.equal(compassOfYaw(yaw), 'n', `${turns} whole turns from north is still north`)
  }
  // And half a turn from north is south however many whole ones came before it.
  for (const turns of [-12.5, -0.5, 0.5, 12.5]) {
    assert.equal(compassOfYaw(turns * Math.PI * 2), 's', `${turns} turns`)
  }
  assert.equal(compassOfYaw(-1000), compassOfYaw(-1000 + Math.PI * 2 * 100))
})

test('a facing that did not arrive is undefined, never a default — no north to fall back to', () => {
  // Every client before today, every tool in `tools/`, and every recorded fixture sends no
  // facing at all. A default would answer them all with a bearing nobody asked for.
  for (const body of [
    {},
    { facing: undefined },
    { facing: null },
    { facing: 'nw' },
    { facing: NaN },
    { facing: Infinity },
    { facing: -Infinity },
    { facing: {} },
    { facing: [0] },
    null,
    undefined,
    'not an object',
    42,
  ]) {
    assert.equal(facingFrom(body), undefined, JSON.stringify(body) ?? 'undefined')
  }
})

test('a facing that did arrive is passed through exactly, including zero', () => {
  // `0` is due north and is also falsy, which is the one value a careless parse drops.
  assert.equal(facingFrom({ facing: 0 }), 0)
  assert.equal(facingFrom({ facing: ENTRY_FACING }), ENTRY_FACING)
  assert.equal(facingFrom({ facing: -1000.5 }), -1000.5)
})
