// Replay real gardener answers through the live tending path, at a fixed pose/time.
// No schema-only pass: report changed pixels, live counts, and a cold target comparison.
// node --import ./tests/resolve-ts.mjs tools/prompt-reach.mjs --responses <dir> --out <new-dir> [--only 01,05]
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { launch, openWorldPage, applyPose, capturePng, BASE_URL, adapterLabel } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
import { imagediff } from './imagediff.mjs'
import assert from 'node:assert/strict'
import { decodeGarden } from '../src/world/share.ts'
import { validateSchema } from '../src/world/validation.ts'
const tool='prompt-reach.mjs'
const args=strictArgs(process.argv.slice(2),{tool,flags:['responses','out','only'],booleans:['ui'],allowPositional:false})
const responses=resolve(args.responses), out=destination({requested:resolve(args.out),tool})
const only=args.only?.split(','), ui=!!args.ui; args.done()
const report={baseUrl:BASE_URL,adapter:null,time:30,ui,rows:[]}
const rows=[]
for(const file of (await readdir(responses)).filter(f=>f.endsWith('.json')).sort()) {
 const id=file.replace('.json',''); if(only&&!only.includes(id))continue
 rows.push({id,...JSON.parse(await readFile(join(responses,file),'utf8'))})
}
const browser=await launch()
async function open(schema,seed,product=false) {
 const {ctx,page}=await openWorldPage(browser,{dpr:1})
 await page.route('**/_vercel/insights/script.js',r=>r.fulfill({contentType:'text/javascript',body:''}))
 await page.goto(`${BASE_URL}/?${product?'':'harness=1&'}dpr=1&seed=${encodeURIComponent(seed)}&schema=${encodeURIComponent(JSON.stringify(schema))}`,{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>!!window.__garden,{timeout:45000}); await page.evaluate(()=>window.__garden.ready)
 await page.evaluate(()=>window.__garden.pause())
 if(product) {
  await page.locator('.gd-welcome[open]').getByRole('button',{name:'Go in',exact:true}).click()
  await page.evaluate(()=>{document.exitPointerLock();window.__garden.pause()})
 }
 return {ctx,page}
}
async function settled(page,t=30) {
 await page.evaluate(async t=>{const a=window.__garden; a.pause();a.setTime(t);a.step(32);await new Promise(requestAnimationFrame);a.step(2)},t)
}
async function capture(page,id,label) {
 const path=join(out,`${id}-${label}.png`); await capturePng(page,path);return path
}
async function otherViews(page,id,label,pose) {
 const views=[]
 const dx=pose.target[0]-pose.position[0], dz=pose.target[2]-pose.position[2]
 for(const [name,angle] of [['right',-Math.PI/2],['back',Math.PI],['left',Math.PI/2]]) {
  const c=Math.cos(angle),s=Math.sin(angle)
  await applyPose(page,{...pose,target:[pose.position[0]+dx*c-dz*s,pose.target[1],pose.position[2]+dx*s+dz*c]})
  await settled(page);views.push({name,file:await capture(page,id,`${label}-${name}`)})
 }
 await applyPose(page,pose);await settled(page)
 return views
}
try {
 report.adapter=adapterLabel()
 for(const row of rows){
  if(!row.body?.ok){report.rows.push({id:row.id,prose:row.prose,error:row.body});continue}
  const {ctx,page}=await open(row.base,row.seed,ui)
  let pose,before,after,mid,stats,transition,request,address,beforeViews=[],afterViews=[]
  try {
   pose=await page.evaluate(()=>window.__garden.getPose())
   await settled(page);before=await capture(page,row.id,'before')
   if(['02','06','14'].includes(row.id))beforeViews=await otherViews(page,row.id,'before',pose)
   await page.evaluate(()=>{const a=window.__garden;a.setTime(0);a.step(2)})
   if(ui) {
    await page.route('**/api/link',r=>r.fulfill({status:503,contentType:'application/json',body:'{}'}))
    await page.route('**/api/garden',r=>{request=r.request().postDataJSON();return r.fulfill({contentType:'application/json',body:JSON.stringify(row.body)})})
    await page.locator('.gd-bar__say').fill(row.prose)
    await page.locator('.gd-bar__say').press('Enter')
    await page.waitForFunction(()=>document.querySelector('.gd-bar')?.dataset.state==='waiting')
    assert.equal(request.prose,row.prose);assert.equal(request.seed,row.seed)
    assert.deepEqual(request.schema,validateSchema(row.base).schema);assert.ok(Number.isFinite(request.facing))
    await page.waitForFunction(()=>location.hash.startsWith('#g='))
    address=await page.evaluate(()=>location.hash)
    const decoded=decodeGarden(address.replace(/^#g=/,''))
    assert.ok(decoded.ok);assert.deepEqual(decoded.garden,{schema:row.body.schema,seed:row.seed})
   } else await page.evaluate(schema=>window.__garden.tend(schema),row.body.schema)
   const half=await page.evaluate(()=>window.__garden.tending().shape.duration/2)
   await page.evaluate(async t=>{const a=window.__garden;a.setTime(t);a.step(12);await new Promise(requestAnimationFrame);a.step(2)},half)
   mid=await capture(page,row.id,'mid')
   await settled(page); after=await capture(page,row.id,'after')
   stats=await page.evaluate(()=>window.__garden.info().stats)
   transition=await page.evaluate(()=>window.__garden.tending())
   if(beforeViews.length)afterViews=await otherViews(page,row.id,'after',pose)
  }finally{await ctx.close()}
  const cold=await open(row.body.schema,row.seed)
  let target
  try{await applyPose(cold.page,pose);await settled(cold.page);target=await capture(cold.page,row.id,'target')}finally{await cold.ctx.close()}
  // CPU image analysis happens only after this row's browser contexts have closed.
  const effect=await imagediff(before,after), agreement=await imagediff(after,target)
  const turns=[]
  for(let i=0;i<beforeViews.length;i++)turns.push({name:beforeViews[i].name,before:beforeViews[i].file,after:afterViews[i].file,effect:await imagediff(beforeViews[i].file,afterViews[i].file)})
  const reachesPixels=effect.changed>0||turns.some(v=>v.effect.changed>0)
  const result={id:row.id,prose:row.prose,changed:row.body.changed,said:row.body.said,pose,stats,transition,request,address,effect,agreement,turns,reachesPixels,files:{before,mid,after,target}}
  report.rows.push(result)
  await writeFile(guardWrite(join(out,`${row.id}-report.json`),{tool}),JSON.stringify(result,null,2)+'\n')
  console.log(`${row.id} ${row.prose}: ${effect.changedPct.toFixed(3)}% moved, target discrepancy ${agreement.changed} pixels / maxΔ${agreement.maxDelta}, ${transition.phase}`)
 }
}finally{await browser.close()}
await writeFile(guardWrite(join(out,'report.json'),{tool}),JSON.stringify(report,null,2)+'\n')
if(report.rows.some(r=>!r.reachesPixels || r.transition?.phase!=='idle'))process.exitCode=1
