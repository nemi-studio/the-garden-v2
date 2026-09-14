import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Timeline } from '../src/world/time.ts'
import { NIGHT, colorOf } from '../src/world/palette.ts'
import { world, worldFor, setWorld, setTendWorlds } from '../src/world/garden.ts'
import { AUTHORED_SCHEMA, type SkyRegister } from '../src/world/schema.ts'
import { beginTend, tendAt, finishSettling, TEND_DURATION } from '../src/world/tend.ts'
import { DRAWN_AIR_COVERAGE, drawnSkyOffset } from '../src/render/drawnMood.ts'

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

test('a tended night sky reaches each new register and keeps it after settling', () => {
  const original = world()
  try {
    let from = worldFor(AUTHORED_SCHEMA, original.seed)
    setWorld(from)
    const timeline = new Timeline()
    // Two successive requests expose a cached construction-time target, including
    // the settle sweep that installs (B, B) and drops the transition ramp to zero.
    for (const sky of ['ember', 'moonlit-blue', 'dusk-teal'] as SkyRegister[]) {
      const to = worldFor({ ...from.schema, mood: { ...from.schema.mood, sky } }, original.seed)
      const start = timeline.t
      setTendWorlds(from, to)
      beginTend(to, start, [0, 0, 0])
      timeline.retune()
      const t = start + TEND_DURATION + 1
      tendAt(t)
      timeline.setTime(t)
      const arrived = snapshot(timeline).sky
      const wash = timeline.skyWashDelta.value.toArray()
      setTendWorlds(to, to)
      timeline.retune()
      finishSettling()
      timeline.setTime(t)
      assert.deepEqual(snapshot(timeline).sky, arrived, `${sky}: settling must not undo a sky revision`)
      setWorld(to)
      const cold = new Timeline()
      cold.setTime(t)
      assert.deepEqual(snapshot(timeline).sky, snapshot(cold).sky, `${sky}: tending must reach a fresh boot of that sky`)
      assert.deepEqual(wash, cold.skyWashDelta.value.toArray(), `${sky}: the paper tint must travel with its sky`)
      from = to
    }
  } finally { setWorld(original) }
})

test('drawn mood preserves entry, exposes warm/cool hue, and bounds mist below opaque fog', () => {
  assert.deepEqual(drawnSkyOffset('dusk-teal').toArray(), [0, 0, 0])
  const warm = drawnSkyOffset('ember'), cold = drawnSkyOffset('moonlit-blue')
  assert.ok(warm.r > 0 && warm.b < 0)
  assert.ok(cold.r < 0 && cold.b > 0)
  for (const c of [warm, cold]) assert.ok(Math.abs(c.r * .2126 + c.g * .7152 + c.b * .0722) < 1e-15)
  const coverage = Object.values(DRAWN_AIR_COVERAGE)
  assert.equal(DRAWN_AIR_COVERAGE.settled, .045)
  assert.ok(coverage.every((c, i) => c >= 0 && c < .5 && (i === 0 || c > coverage[i - 1])))
})

test('mist settles at the same drawn coverage as a fresh visit, including a second request', () => {
  const original = world()
  try {
    let from = worldFor(AUTHORED_SCHEMA, original.seed)
    setWorld(from)
    const t = new Timeline(), base = DRAWN_AIR_COVERAGE.settled
    for (const air of ['hazy', 'misted', 'clear', 'settled'] as const) {
      const to = worldFor({ ...from.schema, mood: { ...from.schema.mood, air } }, original.seed)
      setTendWorlds(from, to); beginTend(to, t.t, [0, 0, 0]); t.retune()
      const end = t.t + TEND_DURATION + 1
      tendAt(end); t.setTime(end)
      assert.ok(Math.abs(base + t.drawnAirDelta.value - DRAWN_AIR_COVERAGE[air]) < 1e-15)
      setTendWorlds(to, to); t.retune(); finishSettling(); t.setTime(end)
      assert.ok(Math.abs(base + t.drawnAirDelta.value - DRAWN_AIR_COVERAGE[air]) < 1e-15)
      from = to
    }
  } finally { setWorld(original) }
})
