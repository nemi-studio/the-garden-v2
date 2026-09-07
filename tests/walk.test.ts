import { test } from 'node:test'
import assert from 'node:assert/strict'
import { walkPose } from '../src/view/walk.ts'

const start = { t: 17, pose: { position: [8, 3.62, 12] as [number, number, number], target: [8, 3.62, 2] as [number, number, number], fov: 58 } }
const ground = (x: number, z: number) => 2 + Math.sin((x - 8) * 0.1) * Math.sin((z - 12) * 0.1)
test('guided walk starts at the chosen view and keeps its field of view', () => {
  assert.deepEqual(walkPose(start, start.t, ground, 1.62), start.pose)
})
test('walk follows the sole ground callback and is independent of prior samples', () => {
  const expected = walkPose(start, 95, ground, 1.62)
  for (let t = 800; t >= 0; t -= 3) walkPose(start, t, ground, 1.62)
  assert.deepEqual(walkPose(start, 95, ground, 1.62), expected)
  assert.notDeepEqual(expected.position, start.pose.position)
  assert.equal(expected.position[1], ground(expected.position[0], expected.position[2]) + 1.62)
})
test('the route stays finite through its turns and settles a raised camera smoothly', () => {
  const raised = { ...start, pose: { ...start.pose, position: [8, 12, 12] as [number, number, number] } }
  assert.equal(walkPose(raised, start.t, ground, 1.62).position[1], 12)
  for (let t = 17; t <= 720; t++) {
    const p = walkPose(raised, t, ground, 1.62)
    assert.ok([...p.position, ...p.target].every(Number.isFinite))
    assert.ok(p.position[1] >= ground(p.position[0], p.position[2]) + 1.62)
  }
})
