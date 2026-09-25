import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AmbientLoop } from '../src/ambient/loop'
import { ambientSize } from '../src/ambient/shot'
import { BoxGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera } from 'three/webgpu'
import { compactLockedMesh } from '../src/ambient/compact'

function driver() {
  let next = 0
  const scheduled = new Map<number, FrameRequestCallback>(), draws: number[] = []
  const loop = new AmbientLoop(dt => draws.push(dt), callback => { scheduled.set(++next, callback); return next },
    id => { scheduled.delete(id) })
  const at = (time: number) => { const callbacks = [...scheduled.values()]; scheduled.clear(); callbacks.forEach(c => c(time)) }
  return { loop, draws, at, scheduled }
}

test('ambient stops scheduling offscreen; resuming never catches up hidden time', () => {
  const d = driver()
  d.loop.set(true, false); d.at(1); d.at(35)
  assert.equal(d.draws.length, 2)
  d.loop.set(false, false)
  assert.equal(d.scheduled.size, 0)
  d.at(50000)
  d.loop.set(true, false); d.at(51000)
  assert.equal(d.draws.at(-1), 0)
  assert.equal(d.scheduled.size, 1)
})

test('ambient reduced motion draws once, redraws only on resize and resumes on preference change', () => {
  const d = driver()
  d.loop.set(true, true); d.at(10)
  assert.deepEqual(d.draws, [0]); assert.equal(d.scheduled.size, 0)
  d.loop.set(true, true); assert.equal(d.scheduled.size, 0)
  d.loop.invalidate(); d.at(100)
  assert.deepEqual(d.draws, [0, 0]); assert.equal(d.scheduled.size, 0)
  d.loop.set(true, false); d.at(200); d.at(234)
  assert.equal(d.draws.length, 4)
})

test('ambient driver never exceeds thirty fps on a high-refresh display', () => {
  const d = driver(); d.loop.set(true, false)
  for (let time = 1; time <= 10001; time += 1000 / 144) d.at(time)
  assert.ok(d.draws.length <= 301)
  assert.ok(d.draws.length >= 280)
})

test('ambient preserves native detail with a DPR 2 floor and no fixed backing cap', () => {
  assert.deepEqual(ambientSize(1280,720,1), { width:2560, height:1440, dpr:2 })
  assert.deepEqual(ambientSize(1920,1080,2), { width:3840, height:2160, dpr:2 })
  assert.deepEqual(ambientSize(2560,1080,2), { width:5120, height:2880, dpr:2 })
  assert.deepEqual(ambientSize(3840,2160,3), { width:11520, height:6480, dpr:3 })
  for (const [w,h] of [[390,844], [800,800]]) {
    const size = ambientSize(w,h,3)
    assert.equal(size.dpr,3)
    assert.ok(size.width >= w*3 && size.height >= h*3)
    assert.ok(Math.abs(size.width / size.height - 16/9) < .003)
  }
})

test('locked compaction preserves order, every attribute and source records; keeps shadow casters', () => {
  const geometry = new BoxGeometry()
  geometry.setAttribute('tag', new InstancedBufferAttribute(new Float32Array([11, 22, 33, 44]), 1))
  const mesh = new InstancedMesh(geometry, new MeshBasicMaterial(), 4)
  mesh.setMatrixAt(0,new Matrix4().makeTranslation(0,0,-8))
  mesh.setMatrixAt(1,new Matrix4().makeScale(0,0,0))
  mesh.setMatrixAt(2,new Matrix4().makeTranslation(500,0,-8))
  mesh.setMatrixAt(3,new Matrix4().makeTranslation(1,0,-8))
  const camera = new PerspectiveCamera(46,16/9,.2,5200); camera.updateMatrixWorld()
  const result = compactLockedMesh(mesh,camera)
  assert.equal(result.count,2)
  assert.deepEqual([...result.geometry.getAttribute('tag').array],[11,44])
  assert.equal(mesh.count,4)
  assert.deepEqual([...mesh.geometry.getAttribute('tag').array],[11,22,33,44])
  assert.equal(compactLockedMesh(mesh).count,3)
})
