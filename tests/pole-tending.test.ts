import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three/webgpu'
import { Poles, PoleLights } from '../src/world/poles.ts'
import { Timeline } from '../src/world/time.ts'
import { world, worldFor, setWorld, setTendWorlds } from '../src/world/garden.ts'
import { AUTHORED_SCHEMA, POLE_COLOURS, type PoleTemperature } from '../src/world/schema.ts'
import { colorOf } from '../src/world/palette.ts'
import { beginTend, tendAt, finishSettling, TEND_DURATION } from '../src/world/tend.ts'

test('every pole temperature can lose as well as gain channels, then return to its original colour', () => {
  const original=world()
  try {
    let from=worldFor(AUTHORED_SCHEMA,original.seed)
    setWorld(from)
    const poles=new Poles(), camera=new PerspectiveCamera()
    const core=colorOf(from.poles[0].coreHex), halo=colorOf(from.poles[0].haloHex)
    for(const temperature of [...Object.keys(POLE_COLOURS),'warm-gold'] as PoleTemperature[]) {
      const to=worldFor({...from.schema,poles:[{...from.schema.poles[0],temperature},...from.schema.poles.slice(1)]},original.seed)
      setTendWorlds(from,to);beginTend(to,0,[0,0,0]);poles.retune()
      tendAt(TEND_DURATION+1);poles.update(camera)
      for(const [base,delta,hex] of [[core,poles.primary.dCore.value,to.poles[0].coreHex],[halo,poles.primary.dHalo.value,to.poles[0].haloHex]] as const) {
        const actual=base.clone().add(delta).toArray(), expected=colorOf(hex).toArray()
        assert.ok(actual.every((v,i)=>Math.abs(v-expected[i])<1e-15),`${temperature}: ${actual} != ${expected}`)
      }
      setTendWorlds(to,to);poles.retune();finishSettling();poles.update(camera)
      from=to
    }
  }finally{setWorld(original)}
})

test('a moved pole stays at its destination after a direct time jump and the settle sweep', () => {
  const original=world()
  try {
    const from=worldFor(AUTHORED_SCHEMA,original.seed)
    setWorld(from)
    const poles=new Poles(),camera=new PerspectiveCamera()
    const to=worldFor({...from.schema,poles:[{...from.schema.poles[0],bearing:'s'},...from.schema.poles.slice(1)]},original.seed)
    setTendWorlds(from,to);beginTend(to,0,[0,0,0]);poles.retune()
    // World.tick may enter the settle before another frame has sampled the destination.
    tendAt(TEND_DURATION+1);setTendWorlds(to,to);poles.retune();poles.update(camera)
    finishSettling();poles.update(camera)
    assert.deepEqual(poles.primary.world.toArray(),to.poles[0].position)
    assert.equal(poles.primary.gain.value,1)
  }finally{setWorld(original)}
})

test('the shadow and cross-light settle with their moved poles, without depending on prior frames', () => {
  const original=world()
  try {
    const from=worldFor(AUTHORED_SCHEMA,original.seed)
    setWorld(from)
    const lights=new PoleLights(),camera=new PerspectiveCamera(),timeline=new Timeline()
    const to=worldFor({...from.schema,poles:[{bearing:'s',temperature:'cold-blue'},{bearing:'w',temperature:'dusky-rose'}]},original.seed)
    setTendWorlds(from,to);beginTend(to,0,[0,0,0]);lights.retune()
    tendAt(TEND_DURATION+1);setTendWorlds(to,to);lights.retune();finishSettling()
    lights.update(camera.position,timeline,camera.quaternion)
    const snapshot=(l:PoleLights)=>[l.key.position.toArray(),l.key.target.position.toArray(),l.secondary.position.toArray(),l.secondary.color.toArray()]
    setWorld(to)
    const cold=new PoleLights();cold.update(camera.position,timeline,camera.quaternion)
    assert.deepEqual(snapshot(lights),snapshot(cold))
  }finally{setWorld(original)}
})
