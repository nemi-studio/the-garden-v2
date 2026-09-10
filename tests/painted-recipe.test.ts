import { test } from 'node:test'
import assert from 'node:assert/strict'
import { paintedTree, paintedEnvelope, PAINTED_LIMB_SLOTS, PAINTED_LOBE_SLOTS } from '../src/world/paintedRecipe.ts'
import { HANG_DROP, HANG_REACH, CANOPY_SWAY } from '../src/render/skyTreeStudy.ts'

const spec = { x: -11, z: 23, height: 18, width: 16, seed: 'painted-recipe-test' }
const ground = (x: number, z: number) => Math.sin(x * 0.08) + Math.cos(z * 0.1)

test('entrance habits vary crowns and print coverage without rerolling the wood or lobe phases', () => {
  const open = paintedTree({ ...spec, habit: 'open' }, ground)
  const pendant = paintedTree({ ...spec, habit: 'pendant' }, ground)
  assert.deepEqual(open.limbs, pendant.limbs)
  assert.deepEqual(open.lobes.map(l => l.phase), pendant.lobes.map(l => l.phase))
  assert.ok(open.lobes.some((l, i) => l.r > pendant.lobes[i].r && l.h < pendant.lobes[i].h))
  for (const a of [open, pendant]) {
    assert.ok(a.lobes.some(l => l.h > l.r))
    assert.ok(a.lobes.some(l => l.r > l.h))
  }
  assert.ok(open.lobes.every((l, i) => l.printScale! < pendant.lobes[i].printScale!))
})

test('painted tree identity is independent of build order and blossom colour', () => {
  const first = paintedTree(spec, ground)
  for (let i = 0; i < 20; i++) paintedTree({ ...spec, seed: `other-${i}` }, ground)
  assert.deepEqual(paintedTree(spec, ground), first)
  const blossom = paintedTree({ ...spec, blossom: true }, ground)
  assert.deepEqual(blossom.limbs, first.limbs)
  assert.deepEqual(blossom.lobes.map(({ blossom: _, ...l }) => l), first.lobes.map(({ blossom: _, ...l }) => l))
  assert.notDeepEqual(paintedTree({ ...spec, seed: 'another' }, ground), first)
})

test('every painted size uses fixed branch and lobe capacities', () => {
  for (const height of [4.5, 11, 18, 26, 34]) {
    const a = paintedTree({ ...spec, height, width: height * 0.8 }, ground)
    assert.equal(a.limbs.length, PAINTED_LIMB_SLOTS)
    assert.equal(a.lobes.length, PAINTED_LOBE_SLOTS)
    assert.equal(a.branches, 7)
    assert.ok(a.limbs.every(l => Object.values(l).every(Number.isFinite)))
    assert.ok(a.lobes.some(l => l.r > l.h * 2))
    assert.ok(a.lobes.some(l => l.h > l.r))
    assert.ok(a.lobes.every(l => l.d !== l.r))
  }
})

test('roots end on the sole ground callback and boughs attach to the bowed leader', () => {
  const a = paintedTree(spec, ground), leader = a.limbs[0]
  const gy = ground(spec.x, spec.z), dx = leader.tipX - spec.x, dz = leader.tipZ - spec.z
  for (const root of a.limbs.slice(8)) assert.equal(root.tipY, ground(root.tipX, root.tipZ) + 0.025)
  for (let b = 0; b < 7; b++) {
    const f = 0.44 + b / 7 * 0.38, limb = a.limbs[b + 1]
    const bend = Math.sin(f * Math.PI) + 0.6 * Math.sin(f * Math.PI * 2)
    assert.ok(Math.abs(2 * limb.x - limb.tipX - (spec.x + dx * f + leader.bowX * bend)) < 1e-12)
    assert.ok(Math.abs(2 * limb.z - limb.tipZ - (spec.z + dz * f + leader.bowZ * bend)) < 1e-12)
    assert.ok(Math.abs(2 * limb.y - limb.tipY - (gy + spec.height * 0.87 * f)) < 1e-12)
  }
})

test('the canonical query envelope contains the deformed lobes and hanging fringe', () => {
  for (const blossom of [false, true]) {
    const a = paintedTree({ ...spec, blossom }, ground)
    for (const l of a.lobes) for (let j = 0; j < 100; j++) {
      const y = j / 50 - 1, theta = j * 2.39996, radial = Math.sqrt(1 - y * y)
      const x = Math.cos(theta) * radial, z = Math.sin(theta) * radial, e = paintedEnvelope(x, y, z)
      assert.ok(l.y + y * l.h * e + CANOPY_SWAY * 0.2 <= a.cy + a.ch)
      assert.ok(l.y + y * l.h * e - (blossom ? 0.5 : 1.7) * HANG_DROP - CANOPY_SWAY * 0.2 >= a.cy - a.ch - 1e-12)
      assert.ok(Math.hypot(l.x - a.cx, l.z - a.cz) + Math.max(l.r, l.d!) * e + 0.5 * HANG_REACH + CANOPY_SWAY * 1.1 <= a.cr)
    }
  }
})
