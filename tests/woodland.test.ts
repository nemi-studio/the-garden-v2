import test from 'node:test'
import assert from 'node:assert/strict'
import { woodlandStyle, WOODLAND, type WoodlandStyle } from '../src/world/woodland.ts'
import { paintedTree, paintedEnvelope } from '../src/world/paintedRecipe.ts'
import { paintedCandidate, paintedEntrance } from '../src/world/paintedPlanting.ts'
import { PAINTED_LIMB_SLOTS, PAINTED_LOBE_SLOTS } from '../src/world/paintedRecipe.ts'
import { CANOPY_SWAY, HANG_DROP, HANG_REACH } from '../src/render/skyTreeStudy.ts'
import { worldFor, setWorld, setTendWorlds } from '../src/world/garden.ts'
import { AUTHORED_SCHEMA, cloneSchema, FOLIAGE_REGISTER } from '../src/world/schema.ts'
import { woodlandMarkColor, SAT_FLOOR, SAT_CEILING, LIGHT_FLOOR, LIGHT_CEILING } from '../src/world/palette.ts'

const styles: WoodlandStyle[] = [1, 2, 3, 4]
const ground = (x: number, z: number) => Math.sin(x / 17) + Math.cos(z / 13)
const spec = { x: -11, z: 23, height: 18, width: 11, seed: 'woodland-tests' }

test('woodland identity survives reordered builds, with all five habits represented', () => {
  const keys = Array.from({ length: 1000 }, (_, i) => `woodland-${i}`)
  const ids = keys.map(woodlandStyle)
  assert.deepEqual(keys.reverse().map(woodlandStyle).reverse(), ids)
  const counts = WOODLAND.map((_, id) => ids.filter(v => v === id).length)
  assert.ok(counts.every(n => n > 60))
  assert.ok(counts[1] > counts[2] && counts[3] > counts[4])
  for (const style of styles) {
    const first = paintedTree({ ...spec, style }, ground)
    for (const other of styles) paintedTree({ ...spec, style: other }, ground)
    assert.deepEqual(paintedTree({ ...spec, style }, ground), first)
  }
})

test('every woodland crown fits the existing buffers and its reported query bounds', () => {
  for (const style of styles) for (const height of [5, 12, 21, 34]) {
    const tree = paintedTree({ ...spec, style, height }, ground), profile = WOODLAND[style]
    assert.equal(tree.limbs.length, PAINTED_LIMB_SLOTS)
    assert.equal(tree.lobes.length, PAINTED_LOBE_SLOTS)
    assert.ok(tree.limbs.every(l => Object.values(l).every(Number.isFinite)))
    for (const root of tree.limbs.slice(8)) assert.equal(root.tipY, ground(root.tipX, root.tipZ) + .025)
    for (const l of tree.lobes) for (let i = 0; i <= 100; i++) {
      const y = i / 50 - 1, a = i * 2.39996, q = Math.sqrt(1 - y*y)
      const e = paintedEnvelope(q * Math.cos(a), y, q * Math.sin(a))
      assert.ok(l.y + y*l.h*e - 1.7*HANG_DROP*profile.hang - CANOPY_SWAY*profile.sway*.2 >= tree.cy-tree.ch-1e-10)
      assert.ok(l.y + y*l.h*e + CANOPY_SWAY*profile.sway*.2 <= tree.cy+tree.ch+1e-10)
      assert.ok(Math.hypot(l.x-tree.cx,l.z-tree.cz)+Math.max(l.r,l.d!)*e+.5*HANG_REACH+CANOPY_SWAY*profile.sway*1.1 <= tree.cr+1e-10)
    }
  }
})

test('a blossom ignores woodland identity and retains its recipe; entrance anchors stay put', () => {
  const original = paintedTree({ ...spec, blossom: true }, ground)
  for (const style of styles) assert.deepEqual(paintedTree({ ...spec, blossom: true, style }, ground), original)
  const entrance = paintedEntrance([0,0],0)
  assert.deepEqual(entrance.map(t => [t.x,t.z]), [[-18,-32],[21,-32],[-32,-42],[-14,-30]])
  for (const a of entrance) {
    const t = paintedCandidate('entry',0,0,0,a.x,a.z,.5,.5,[a])
    assert.deepEqual([t.x,t.z,t.blossom],[a.x,a.z,a.blossom])
    if (a.blossom) assert.deepEqual([t.style,t.height,t.width],[0,4.5,3.8])
  }
})

test('woodland pigment stays in the foliage clamp across all registers, including copper', () => {
  for (const register of FOLIAGE_REGISTER) {
    const schema = cloneSchema(AUTHORED_SCHEMA); schema.palette.register = register
    setWorld(worldFor(schema))
    for (const style of styles) for (const u of [0,.25,.5,.75,1]) {
      // Exact inverse of the palette's transfer constants, not the display helper's
      // abbreviated 0.41666 exponent (which biases an HSL floor measurement).
      const c = woodlandMarkColor(style,u,u,u), rgb = c.linear.map(v =>
        v < .0031308 ? v / .0773993808 : (Math.pow(v,1/2.4)-.0521327014)/.9478672986)
      const max = Math.max(...rgb), min = Math.min(...rgb), l = (max+min)/2
      const s = (max-min)/(1-Math.abs(2*l-1))
      assert.ok(l >= LIGHT_FLOOR-1e-6 && l <= LIGHT_CEILING+1e-6)
      assert.ok(s >= SAT_FLOOR-1e-6 && s <= SAT_CEILING+1e-6)
      assert.equal(c.bloom,false)
    }
  }
  const warm = cloneSchema(AUTHORED_SCHEMA), cool = cloneSchema(AUTHORED_SCHEMA)
  warm.palette.register='sage-warm'; cool.palette.register='teal-cool'
  setTendWorlds(worldFor(warm),worldFor(cool))
  for (const style of styles) assert.notDeepEqual(woodlandMarkColor(style,.5,.5,.5,true).linear,woodlandMarkColor(style,.5,.5,.5).linear)
  setWorld(worldFor(AUTHORED_SCHEMA))
})
