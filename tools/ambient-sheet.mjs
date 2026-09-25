import { readFile, writeFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { launch, openWorldPage, bootWorld, capturePng, applyPose, applyTime } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
import { AMBIENT_SHOT } from '../src/ambient/shot.ts'

const args = strictArgs(process.argv.slice(2), { tool: 'ambient-sheet', flags: ['out', 'url'], booleans: [] })
const out = destination({ requested: args.out, fallback: 'shots/lanes/ambient-fidelity-v1/comparison', tool: 'ambient-sheet' })
if ((await readdir(out)).length) throw new Error('Use a fresh comparison directory')
const file = name => guardWrite(join(out,name), { tool: 'ambient-sheet' })
const url = args.url || 'http://127.0.0.1:4175/'
args.done()
const viewport = {width:1920,height:1080}, dpr = 2
let full, ambient
const browser = await launch()
try {
  // The ordinary built Garden, with no look overrides. Only pose/time/DPR are pinned.
  const {page,ctx} = await openWorldPage(browser,{dpr,viewport})
  await bootWorld(page,{dpr,seed:AMBIENT_SHOT.seed})
  await applyPose(page,{position:AMBIENT_SHOT.position,target:AMBIENT_SHOT.target,fov:AMBIENT_SHOT.fov,mode:'posed'})
  await applyTime(page,AMBIENT_SHOT.time)
  await page.evaluate(()=>window.__garden.step(1))
  await capturePng(page,file('full-garden.png'))
  full = await page.evaluate(()=>window.__garden.info())
  await writeFile(file('full-garden-info.json'),JSON.stringify(full,null,2))
  await ctx.close()

  const context = await browser.newContext({viewport,deviceScaleFactor:dpr,reducedMotion:'reduce'})
  const a = await context.newPage()
  await a.goto(url)
  await a.waitForSelector('canvas[data-ready]')
  ambient = await a.evaluate(()=>window.__ambient.info())
  assert.equal(ambient.frames,1)
  await a.screenshot({path:file('ambient.png'),scale:'device'})
  await writeFile(file('ambient-info.json'),JSON.stringify(ambient,null,2))
  await context.close()
} finally { await browser.close() }

// A like-for-like sheet is only valid if these conditions really match. The full
// harness's `time` is its step counter; `t` is the pinned garden animation time.
assert.equal(full.seed,ambient.seed)
assert.deepEqual(JSON.parse(full.garden.digest),ambient.schema)
assert.deepEqual(full.pose.position,ambient.pose.position)
assert.deepEqual(full.pose.target,ambient.pose.target)
assert.equal(full.pose.fov,ambient.pose.fov)
assert.equal(full.t,ambient.time)
assert.equal(full.dpr,ambient.size.dpr)
assert.equal(ambient.grainPixel,full.dpr)
assert.equal(ambient.rendererDpr,full.dpr)
const fullMeta=await sharp(file('full-garden.png')).metadata()
const ambientMeta=await sharp(file('ambient.png')).metadata()
assert.deepEqual([fullMeta.width,fullMeta.height],[3840,2160])
assert.deepEqual([ambientMeta.width,ambientMeta.height],[fullMeta.width,fullMeta.height])

// Image work runs only after the GPU browser is closed. Keep the source 4K frames
// and provide literal 1:1 crops so downsampling cannot conceal a resolution loss.
const sources=[{src:'full-garden.png',title:'FULL GARDEN · WebGPU'}, {src:'ambient.png',title:'AMBIENT · WebGL2'}]
const crops=[{name:'Foliage · 1:1 pixels',left:0,top:0,width:960,height:540},
  {name:'Grass and ground · 1:1 pixels',left:1440,top:1620,width:960,height:540}]
const width=960,height=540,caption=70,composites=[]
for(let row=0;row<3;row++) for(let col=0;col<2;col++) {
  const source=sources[col],top=row*(height+caption),left=col*width
  const input=sharp(file(source.src))
  const image=row===0 ? input.resize(width,height) : input.extract(crops[row-1])
  composites.push({input:await image.png().toBuffer(),left,top:top+caption})
  const note=row===0 ? 'Same seed, schema, camera, t=0 · DPR 2 · source 3840 × 2160' : crops[row-1].name
  composites.push({input:Buffer.from(`<svg width="${width}" height="${caption}"><rect width="100%" height="100%" fill="#f0eee5"/><text x="18" y="26" fill="#1a1a1a" font-size="17" font-family="sans-serif">${source.title}</text><text x="18" y="50" fill="#595959" font-size="14" font-family="sans-serif">${note}</text></svg>`),left,top})
}
await sharp({create:{width:width*2,height:(height+caption)*3,channels:3,background:'#f0eee5'}})
  .composite(composites).png().toFile(file('contact-sheet.png'))
await writeFile(file('sources.json'),JSON.stringify({shot:AMBIENT_SHOT,viewport,dpr,
  backing:[fullMeta.width,fullMeta.height],matched:{seed:true,schema:true,pose:true,time:true,grainScale:true,rendererDpr:true,dimensions:true},
  sources,crops,fullBuild:'Existing dist/ served read-only; unchanged in this lane',ambientUrl:url},null,2))
await sharp(file('ambient.png')).resize(1920,1080).avif({quality:65,effort:4}).toFile(file('poster.avif'))
await writeFile(file('review.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ambient fidelity · matched comparison</title>
<style>body{margin:0;background:#f0eee5;color:#1a1a1a;font:15px system-ui}header{padding:20px;position:sticky;top:0;background:#f0eee5}button{padding:10px;margin-right:8px;background:transparent;border:1px solid #777}#frame{overflow:auto;max-height:80vh}#frame img{width:100%;display:block}#frame.native img{width:3840px;max-width:none}p{margin:12px 0 0}.sheet{width:100%;display:block;margin-top:24px}</style>
<header><button id="full">Full Garden</button><button id="ambient">Ambient</button><button id="size">View 1:1 pixels</button><p id="label">Ambient · same seed, camera and garden time · 3840 × 2160 / DPR 2</p></header>
<div id="frame"><img id="picture" src="ambient.png" alt="Locked Garden frame"></div><img class="sheet" src="contact-sheet.png" alt="Full Garden and ambient, paired frame and one-to-one detail crops">
<script>const picture=document.querySelector('#picture'),frame=document.querySelector('#frame'),label=document.querySelector('#label');for(const [id,src,text] of [['full','full-garden.png','Full Garden'],['ambient','ambient.png','Ambient']])document.getElementById(id).onclick=()=>{picture.src=src;label.textContent=text+' · same seed, camera and garden time · 3840 × 2160 / DPR 2'};document.getElementById('size').onclick=()=>{const native=frame.classList.toggle('native');document.getElementById('size').textContent=native?'Fit frame':'View 1:1 pixels'};</script></html>`)
console.log(`Saved ${file('contact-sheet.png')}`)
