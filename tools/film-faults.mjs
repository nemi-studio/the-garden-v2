// Exercise real engine restoration through interrupted/failed recorder lifecycles.
import {writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {launch,openWorldPage,bootWorld,BASE_URL} from './boot.mjs'
import {destination,guardWrite,strictArgs} from './evidence.mjs'
const tool='film-faults.mjs',args=strictArgs(process.argv.slice(2),{tool,flags:['out'],booleans:[],allowPositional:false})
const out=resolve(args.out);args.done();destination({requested:out,tool})
const report={source:BASE_URL,checks:{},errors:[]},browser=await launch()
try{
 const {page}=await openWorldPage(browser,{dpr:2});await bootWorld(page)
 page.on('pageerror',e=>report.errors.push(e.message))
 report.cases=await page.evaluate(async()=>{
  // Resolve the exact Vite graph URLs, including its HMR query. A bare import would
  // create a second Uniform object and test an unused clock stuck at zero.
  const main=await(await fetch('/src/main.ts')).text(),worldModule=await(await fetch('/src/world/world.ts')).text()
  const filmUrl=main.match(/from "([^"]*\/export\/film\.ts[^"]*)"/)[1]
  const paintUrl=worldModule.match(/from "([^"]*\/render\/paintedGarden\.ts[^"]*)"/)[1]
  const {film}=await import(filmUrl),{paintedTime}=await import(paintUrl)
  const a=window.__garden,e=a.__engine,Native=window.MediaRecorder,capture=e.canvas.captureStream.bind(e.canvas),settle=e.settle.bind(e)
  const provenance={title:'Recording recovery',sentence:null,seed:a.info().garden.seed}
  const options={shot:'walk',seconds:.2,radius:'medium',speed:'slow'}
  const snapshot=()=>JSON.stringify({pose:e.rig.getPose(),mode:e.rig.mode,paused:e.paused,t:a.time(),walk:e.walk,input:e.rig.input,clock:e.clock,tending:a.tending(),hold:e.world.captureRevisionTime,dpr:e.renderer.getPixelRatio(),size:[e.canvas.width,e.canvas.height]})
  const cases=[]
  for(const kind of ['cancel','constructor','asynchronous-error','stopped-early','gpu-readback','hidden-tab','empty-output','loop-cancel','resized-window']){
   e.canvas.captureStream=capture;window.MediaRecorder=Native;e.settle=settle
   a.pause();a.setTime(73.25);a.step(12)
   const before=snapshot(),streams=[],recorders=[],controller=new AbortController(),uniforms=[]
   e.canvas.captureStream=(...args)=>{const s=capture(...args);streams.push(s);return s}
   class Observed extends Native{constructor(...args){super(...args);recorders.push(this)}}
   window.MediaRecorder=Observed
   if(kind==='constructor')window.MediaRecorder=class extends Observed{constructor(...args){throw new Error('Injected recorder construction failure')}}
   if(kind==='asynchronous-error')window.MediaRecorder=class extends Observed{start(){super.start();queueMicrotask(()=>this.dispatchEvent(new Event('error')))}}
   if(kind==='stopped-early')window.MediaRecorder=class extends Observed{start(){super.start();setTimeout(()=>{if(this.state!=='inactive')this.stop()},5)}}
   if(kind==='gpu-readback'){let n=0;e.settle=async()=>{if(++n===2)throw new Error('Injected GPU readback failure');await settle()}}
   if(kind==='hidden-tab')Object.defineProperty(document,'hidden',{configurable:true,value:true})
   if(kind==='empty-output')window.MediaRecorder=class{static isTypeSupported(){return true}state='inactive';start(){this.state='recording'}stop(){this.state='inactive';queueMicrotask(()=>this.onstop?.())}}
   let error=''
   try{await film(e,provenance,kind==='loop-cancel'?{...options,shot:'orbit-360'}:options,(done)=>{uniforms.push({world:a.time().t,leaves:paintedTime.value});if((kind==='cancel'||kind==='loop-cancel')&&done===3)controller.abort();if(kind==='resized-window'&&done===3)e.renderer.setSize(640,400,false)},controller.signal)}catch(err){error=err.name+': '+err.message}
   finally{if(kind==='hidden-tab')delete document.hidden;window.MediaRecorder=Native;e.canvas.captureStream=capture;e.settle=settle}
   cases.push({kind,error,restored:snapshot()===before,tracksStopped:streams.every(s=>s.getTracks().every(t=>t.readyState==='ended')),recordersStopped:recorders.every(r=>r.state==='inactive'),uniforms})
  }
  return cases
 })
 for(const c of report.cases){report.checks[`${c.kind}: clear error and complete restoration`]=!!c.error&&c.restored&&c.tracksStopped&&c.recordersStopped;report.checks[`${c.kind}: foliage and ambient clocks agree`]=c.uniforms.every(u=>u.world===u.leaves)}
}catch(e){report.errors.push(e.stack)}finally{await browser.close()}
await writeFile(guardWrite(join(out,'report.json'),{tool}),JSON.stringify(report,null,2))
console.log(JSON.stringify(report,null,2))
if(report.errors.length||Object.values(report.checks).some(v=>!v))process.exitCode=1
