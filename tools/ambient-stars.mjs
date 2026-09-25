/** Read-only backend isolation. The one forceWebGL edit exists only in a browser
 * response; no source, built asset, production route or world setting is changed. */
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {launch,openWorldPage,bootWorld,applyPose,applyTime,capturePng} from './boot.mjs'
import {destination,guardWrite,strictArgs} from './evidence.mjs'
import {AMBIENT_SHOT} from '../src/ambient/shot.ts'
const args=strictArgs(process.argv.slice(2),{tool:'ambient-stars',flags:['out','url'],booleans:[]})
const out=destination({requested:args.out,fallback:'shots/lanes/ambient-stars-v1/three-way',tool:'ambient-stars'})
if((await readdir(out)).length)throw Error('Fresh evidence directory required')
const file=name=>guardWrite(join(out,name),{tool:'ambient-stars'})
const ambientUrl=args.url||'http://127.0.0.1:4175/'
args.done()
const viewport={width:1920,height:1080},dpr=2
const results=[],patches=[],fallback=[],errors=[]

// Observe original scene objects and actual GPU draw state. These browser-only hooks
// forward every call unchanged. No substitute material or shader enters these frames.
import {instrument,diagnostics} from './ambient-star-probe.mjs'
const browser=await launch()
try{
 for(const backend of ['WebGPU','WebGL2']){
  console.log(`Capture full / ${backend}`)
  const {page,ctx}=await openWorldPage(browser,{viewport,dpr})
  page.on('pageerror',e=>errors.push({case:backend,message:e.message}))
  await page.addInitScript(instrument)
  if(backend==='WebGL2')await page.route('**/assets/*.js',async route=>{
   const response=await route.fetch(),body=await response.text(),needle='forceWebGL:!1'
   const count=body.split(needle).length-1
   if(count){assert.equal(count,1);patches.push({url:route.request().url(),from:needle,to:'forceWebGL:!0',
    originalSha256:createHash('sha256').update(body).digest('hex')})
    await route.fulfill({response,body:body.replace(needle,'forceWebGL:!0')})
   }else await route.fulfill({response,body})
  })
  await bootWorld(page,{dpr,seed:AMBIENT_SHOT.seed})
  await applyPose(page,{position:AMBIENT_SHOT.position,target:AMBIENT_SHOT.target,fov:AMBIENT_SHOT.fov,mode:'posed'})
  await applyTime(page,0)
  await page.evaluate(()=>{window.__starProbe.draws=[];window.__garden.step(1);window.__garden.__engine.renderer.backend.gl?.finish()})
  const name=backend==='WebGPU'?'full-webgpu':'full-webgl2'
  if(backend==='WebGL2') {
    // WebGL's non-preserved default buffer may clear between browser tasks.
    // Render + finish + read back in ONE task; time remains frozen at t=0.
    const data=await page.evaluate(()=>{
      const e=window.__garden.__engine
      window.__starProbe.draws=[];e.render();e.renderer.backend.gl.finish()
      return e.canvas.toDataURL('image/png')
    })
    await writeFile(file(`${name}.png`),Buffer.from(data.split(',')[1],'base64'))
  } else await capturePng(page,file(`${name}.png`))
  const info=await page.evaluate(()=>window.__garden.info()),probe=await diagnostics(page)
  assert.equal(probe.backend,backend)
  assert.ok(probe.draws.length,'The actual star draw must be observed')
  await writeFile(file(`${name}.json`),JSON.stringify({info,probe},null,2))
  results.push({name,info,probe})
  await ctx.close()
 }
 assert.equal(patches.length,1)
 console.log('Capture ambient / WebGL2')
 const ctx=await browser.newContext({viewport,deviceScaleFactor:dpr,reducedMotion:'reduce'})
 const p=await ctx.newPage();await p.addInitScript(instrument)
 await p.goto(ambientUrl);await p.waitForSelector('canvas[data-ready]')
 const info=await p.evaluate(()=>window.__ambient.info()),probe=await diagnostics(p)
 assert.equal(info.frames,1);assert.equal(info.time,0)
 await p.screenshot({path:file('ambient-webgl2.png'),scale:'device'})
 await writeFile(file('ambient-webgl2.json'),JSON.stringify({info,probe},null,2))
 results.push({name:'ambient-webgl2',info,probe})
 await ctx.close()

 // Capability faults on the UNPATCHED full build. The final case lets the product
 // preflight succeed, then fails renderer initialization to test its library fallback.
 for(const fault of ['missing-webgpu','no-adapter','device-init-failure']){
  console.log(`Check full-build capability path: ${fault}`)
  const {page,ctx}=await openWorldPage(browser,{viewport:{width:1280,height:720},dpr:1})
  await page.addInitScript(instrument)
  await page.addInitScript(fault=>{
   if(fault==='missing-webgpu')Object.defineProperty(navigator,'gpu',{value:undefined})
   else if(fault==='no-adapter')navigator.gpu.requestAdapter=async()=>null
   else {const request=navigator.gpu.requestAdapter.bind(navigator.gpu);let calls=0
    navigator.gpu.requestAdapter=async(...a)=>{const adapter=await request(...a);if(++calls>1&&adapter)adapter.requestDevice=async()=>{throw Error('Diagnostic: device initialization rejected')};return adapter}
   }
  },fault)
  const base=process.env.GARDEN_BASE_URL||'http://127.0.0.1:4174'
  await page.goto(`${base}/?harness=1&dpr=1`)
  await page.waitForFunction(()=>window.__garden||document.querySelector('#gate.on'),null,{timeout:45000})
  const status=await page.evaluate(()=>({gate:document.querySelector('#gate-msg')?.textContent,
   blocked:!!document.querySelector('#gate.on'),engine:!!window.__garden,
   backend:window.__garden?(window.__garden.__engine.renderer.backend.isWebGPUBackend?'WebGPU':'WebGL2'):null}))
  fallback.push({fault,...status})
  if(fault==='device-init-failure'){assert.equal(status.engine,true);assert.equal(status.backend,'WebGL2')}
  else{assert.equal(status.blocked,true);assert.equal(status.engine,false)}
  await ctx.close()
 }
}finally{await browser.close()}

const [gpu,gl,ambient]=results
for(const full of [gpu,gl]){
 assert.equal(full.info.seed,ambient.info.seed)
 assert.deepEqual(JSON.parse(full.info.garden.digest),ambient.info.schema)
 for(const key of ['position','target','fov'])assert.deepEqual(full.info.pose[key],ambient.info.pose[key])
 assert.equal(full.info.t,ambient.info.time);assert.equal(full.info.dpr,ambient.info.rendererDpr)
 assert.equal(full.probe.star.sizesSha256,ambient.probe.star.sizesSha256)
 assert.equal(full.probe.star.positionsSha256,ambient.probe.star.positionsSha256)
}
// Sky crop deliberately avoids trees and ground. Exact same native pixels in all panels.
const crop={left:1000,top:0,width:960,height:240}
const panels=[{name:gpu.name,title:'FULL GARDEN · WebGPU'},{name:gl.name,title:'FULL GARDEN · WebGL2'},{name:ambient.name,title:'AMBIENT · WebGL2'}]
const width=960,height=540,caption=70,layers=[],skyBuffers=[]
for(let col=0;col<3;col++){
 const p=panels[col],source=file(`${p.name}.png`),meta=await sharp(source).metadata()
 assert.deepEqual([meta.width,meta.height],[3840,2160])
 const sky=await sharp(source).extract(crop).removeAlpha().raw().toBuffer();skyBuffers.push(sky)
 await sharp(source).extract(crop).png().toFile(file(`${p.name}-sky.png`))
 for(let row=0;row<2;row++){
  const image=row===0?sharp(source).resize(width,height):sharp(source).extract(crop)
  const top=row*(height+caption),left=col*width
  layers.push({input:await image.png().toBuffer(),top:top+caption,left})
  const note=row===0?'Same authored garden / pose / t=0 / 3840×2160 / DPR 2':'SKY · 1:1 pixels · x=1000, y=0, 960×240'
  layers.push({input:Buffer.from(`<svg width="960" height="70"><rect width="100%" height="100%" fill="#f0eee5"/><text x="16" y="26" font-size="18" font-family="sans-serif" fill="#1a1a1a">${p.title}</text><text x="16" y="50" font-size="14" font-family="sans-serif" fill="#555">${note}</text></svg>`),top,left})
 }
}
await sharp({create:{width:2880,height:920,channels:3,background:'#f0eee5'}}).composite(layers).png().toFile(file('contact-sheet.png'))
const compare=(a,b)=>{let changed=0,maxDelta=0,total=0;for(let i=0;i<a.length;i+=3){let d=0;for(let c=0;c<3;c++){const v=Math.abs(a[i+c]-b[i+c]);d=Math.max(d,v);total+=v}if(d)changed++;maxDelta=Math.max(maxDelta,d)}return{changedPixels:changed,pixels:a.length/3,maxDelta,meanChannelDelta:total/a.length}}
const skyPairs={fullWebgpuVsFullWebgl2:compare(skyBuffers[0],skyBuffers[1]),fullWebgl2VsAmbientWebgl2:compare(skyBuffers[1],skyBuffers[2])}
const metrics=skyBuffers.map((b,i)=>{let sum=0,bright=0;for(let p=0;p<b.length;p+=3){const y=.2126*b[p]+.7152*b[p+1]+.0722*b[p+2];sum+=y;if(y>=100)bright++}return{name:panels[i].name,meanLuma:sum/(b.length/3),pixelsLumaAtLeast100:bright}})
await writeFile(file('report.json'),JSON.stringify({shot:AMBIENT_SHOT,viewport,dpr,crop,panels,skyPairs,metrics,patches,fallback,errors,
 method:'Full WebGL2 changes one forceWebGL literal only in a browser response. All source/build files remain untouched. GPU draw hooks forward unchanged.'},null,2))
console.log(JSON.stringify({skyPairs,metrics,fallback},null,2))
// Regression gates read the actual uploaded values and actual first-frame pixels,
// not the renderer's CPU-reported ratio (which was already correct before the fix).
assert.deepEqual(ambient.probe.draws.at(-1).uniforms,gl.probe.draws.at(-1).uniforms)
assert.equal(skyPairs.fullWebgl2VsAmbientWebgl2.changedPixels,0)
assert.ok(metrics.every(m=>m.pixelsLumaAtLeast100>0),'Every capture must contain visible stars')
assert.equal(errors.length,0)
