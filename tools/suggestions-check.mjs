// The generic bar re-reads product suggestions after changes; no world or live model.
import {writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {launch,openWorldPage,BASE_URL} from './boot.mjs'
import {destination,guardWrite,strictArgs} from './evidence.mjs'
const tool='suggestions-check.mjs'
const args=strictArgs(process.argv.slice(2),{tool,flags:['out'],booleans:[],allowPositional:false})
const out=destination({requested:resolve(args.out),tool});args.done()
const report={checks:{},errors:[]}, check=(k,v)=>{report.checks[k]=!!v;console.log(`${v?'PASS':'FAIL'} ${k}`)}
const browser=await launch()
try{
 const {page}=await openWorldPage(browser)
 page.on('pageerror',e=>report.errors.push(e.message))
 await page.route('**/@vite/client',r=>r.fulfill({contentType:'text/javascript',body:'export const createHotContext=()=>({on(){},accept(){},prune(){}});export const updateStyle=()=>{};export const removeStyle=()=>{};'}))
 await page.route('**/__suggestions',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
 await page.goto(BASE_URL+'/__suggestions');await page.clock.install()
 await page.evaluate(async()=>{
  const {bar}=await import('/src/ui/components/bar.ts')
  window.__words=['Mistier','Just one light']
  document.body.append(bar({placeholder:'Plant something…',suggestions:()=>window.__words,onSay:async()=>{window.__words=['Colder'];return{ok:true}}}).el)
 })
 const word=()=>page.locator('.gd-bar__ghost').textContent()
 await page.clock.runFor(7601);check('rotation reads the first available suggestion',await word()==='Mistier')
 await page.locator('.gd-bar__say').fill('One light');await page.locator('.gd-bar__say').press('Enter')
 check('successful tending resets the prompt',await word()==='Plant something…')
 await page.clock.runFor(7601);check('the next suggestion comes from the revised list',await word()==='Colder')
 const seen=[]
 for(let i=0;i<4;i++){await page.clock.runFor(7601);seen.push(await word())}
 check('fulfilled suggestions never return',!seen.includes('Mistier')&&!seen.includes('Just one light'))
 await page.evaluate(()=>window.__words=[]);await page.clock.runFor(7601)
 check('an empty suggestion list safely rests on the placeholder',await word()==='Plant something…')
 check('no script errors',report.errors.length===0)
}finally{await browser.close()}
await writeFile(guardWrite(join(out,'report.json'),{tool}),JSON.stringify(report,null,2)+'\n')
if(Object.values(report.checks).some(v=>!v))process.exitCode=1
