import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Timeline } from '../src/world/time.ts'
import { NIGHT, colorOf } from '../src/world/palette.ts'
import { world } from '../src/world/garden.ts'

const snapshot = (t: Timeline) => ({ sky: t.skyHorizon.value.toArray(), phase: t.phase,
  key: t.keyIntensity, stars: t.starReveal.value, motes: t.moteReveal.value, clock: t.tNode.value })

test('entry is the selected night register at elapsed zero, with the night population', () => {
  const t = new Timeline()
  assert.equal(t.t, 0)
  const selected = colorOf(world().sky.night.horizon).toArray()
  // Linear interpolation at the old endpoint can differ by an IEEE rounding bit.
  assert.ok(t.skyHorizon.value.toArray().every((c, i) => Math.abs(c - selected[i]) < 1e-15))
  assert.ok(Math.abs(t.keyIntensity - NIGHT.keyNight) < 1e-15)
  assert.equal(t.starReveal.value, 1)
  assert.equal(t.moteReveal.value, 1)
})

test('the hour stays within night and only the sky drifts, monotonically', () => {
  const t = new Timeline(), entry = snapshot(t)
  let previous = entry.sky
  for (const seconds of [60, 900, 1800, 2700, 3600]) {
    t.setTime(seconds)
    const now = snapshot(t)
    assert.ok(now.sky.every((c, i) => c < previous[i] && c >= entry.sky[i] * .80))
    assert.equal(now.key, entry.key)
    assert.equal(now.stars, entry.stars)
    assert.equal(now.motes, entry.motes)
    previous = now.sky
  }
  t.setTime(7200)
  assert.deepEqual(snapshot(t).sky, previous)
  assert.equal(t.tNode.value, 7200) // animation remains a clock after the sky settles
})

test('night pinning, rewind and accumulated advances resolve to the same state', () => {
  const a = new Timeline(), b = new Timeline()
  a.setTime(1800)
  const pinned = snapshot(a)
  a.advance(120)
  assert.deepEqual(snapshot(a), pinned)
  b.thaw()
  for (let i = 0; i < 1800; i++) b.advance(1)
  assert.deepEqual(snapshot(b), pinned)
  a.setTime(7200); a.setTime(1800)
  assert.deepEqual(snapshot(a), pinned)
})
