import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FILM_FPS, FILM_SPEED, filmTime, loopTime, loopTurn, walkFrames, orbitFrames} from '../src/export/filmPath.ts'
import {EYE_HEIGHT, EYE_SMOOTHING, WALK_SPEED, SPRINT_SPEED} from '../src/world/config.ts'
import {GUIDED_WALK_SPEED} from '../src/view/walk.ts'
import type {Pose} from '../src/view/rig.ts'

const start: Pose = {position:[5,EYE_HEIGHT,9],target:[8,EYE_HEIGHT+2,5],fov:55}
test('every offered duration samples one ambient second per output second from the current time',()=>{
  for(const seconds of [10,20,30]) for(const t of [0,37.5,3600]) {
    const values=Array.from({length:seconds*FILM_FPS},(_,i)=>filmTime(t,i))
    assert.equal(values[0],t)
    assert.ok(Math.abs(values.at(-1)!-t-(seconds-1/FILM_FPS))<1e-10)
    values.slice(1).forEach((v,i)=>assert.ok(Math.abs(v-values[i]-1/FILM_FPS)<1e-10))
  }
})
test('the three walk speeds match guided, normal and Shift walking without altering framing',()=>{
  assert.deepEqual(FILM_SPEED,{slow:GUIDED_WALK_SPEED,medium:WALK_SPEED,fast:SPRINT_SPEED})
  for(const speed of ['slow','medium','fast'] as const){
    const poses=walkFrames(start,301,speed,()=>0),end=poses.at(-1)!
    assert.deepEqual(poses[0],start)
    assert.ok(Math.abs(Math.hypot(end.position[0]-5,end.position[2]-9)-FILM_SPEED[speed]*10)<1e-10)
    poses.forEach(p=>{assert.equal(p.fov,55);p.target.forEach((v,i)=>assert.ok(Math.abs(v-p.position[i]-[3,2,-4][i])<1e-12))})
  }
})
test('walk altitude matches the live rigs 60Hz smoothing across uneven terrain',()=>{
  const ground=(x:number,z:number)=>Math.sin(x*.1)*3+Math.cos(z*.2)
  const poses=walkFrames(start,300,'medium',ground)
  let y=start.position[1]
  for(let tick=0;tick<600;tick++){
    if(tick%2===0)assert.ok(Math.abs(poses[tick/2].position[1]-y)<1e-12)
    const d=WALK_SPEED*(tick+1)/60,x=5+.6*d,z=9-.8*d
    y+=(ground(x,z)+EYE_HEIGHT-y)*(1-Math.exp(-EYE_SMOOTHING/60))
  }
})
test('orbits keep one altitude and target while clearing every hill on the complete circle',()=>{
  const ground=(x:number,z:number)=>Math.sin(x*.12)*13+Math.cos(z*.2)*7
  for(const radius of [12,39,130])for(const n of [300,600,900]){
    const centre={x:10,y:20,z:-40},poses=orbitFrames(centre,radius,n,ground,47)
    assert.equal(new Set(poses.map(p=>p.position[1])).size,1)
    for(const p of poses){
      const [x,y,z]=p.position
      assert.ok(Math.abs(Math.hypot(x-centre.x,z-centre.z)-radius)<1e-10)
      assert.ok(y-ground(x,z)>=6-1e-10)
      assert.deepEqual(p.target,[10,20,-40]);assert.equal(p.fov,47)
    }
    assert.notDeepEqual(poses[0],poses.at(-1))
    const distance=(a:Pose,b:Pose)=>Math.hypot(...a.position.map((v,i)=>v-b.position[i]))
    assert.ok(Math.abs(distance(poses[0],poses[1])-distance(poses[0],poses.at(-1)!))<1e-10)
  }
})
test('the 360 portfolio loop returns exactly to its first pose with a gentle camera seam',()=>{
  const n=600,centre={x:10,y:20,z:-40},ground=(x:number,z:number)=>Math.sin(x*.12)*13+Math.cos(z*.2)*7
  const poses=orbitFrames(centre,39,n,ground,47,true)
  assert.deepEqual(poses.at(-1),poses[0])
  assert.equal(new Set(poses.map(p=>p.position[1])).size,1)
  const progress=Array.from({length:n},(_,i)=>loopTurn(i,n))
  assert.equal(progress[0],0);assert.equal(progress.at(-1),1)
  progress.slice(1).forEach((p,i)=>assert.ok(p>progress[i]))
  assert.ok(progress[1]<1/n/100)
  assert.ok(1-progress[n-2]<1/n/100)
  for(const p of poses) assert.ok(p.position[1]>=ground(p.position[0],p.position[2])+6-1e-10)
})
test('360 ambience closes at the same time without ever exceeding live speed or going negative',()=>{
  for(const start of [0,73.25,3600]){
    const values=Array.from({length:600},(_,i)=>loopTime(start,i,600))
    assert.equal(values[0],start);assert.equal(values.at(-1),start)
    assert.ok(Math.max(...values)>start+6)
    for(let i=1;i<values.length;i++){
      assert.ok(values[i]>=start)
      assert.ok(Math.abs(values[i]-values[i-1])<=1/FILM_FPS)
      assert.ok(Math.abs(values[i]-values[599-i])<1e-10)
    }
  }
})
