// Controlled renderer promises exercise the UI's queue/failure lifecycle without GPU work.
// Real producer/Film coverage lives in drawn-viewer.mjs and film-check.mjs.
import { writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { launch, openWorldPage, BASE_URL } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
const tool='export-state.mjs'
const args=strictArgs(process.argv.slice(2),{tool,flags:['out'],booleans:[],allowPositional:false})
const out=resolve(args.out);args.done();destination({requested:out,tool})
const report={checks:{},errors:[]}
const check=(name,pass)=>{report.checks[name]=!!pass;console.log(`${pass?'PASS':'FAIL'} ${name}`)}
const b=await launch()
try {
  const {page}=await openWorldPage(b,{dpr:2})
  page.on('pageerror',e=>report.errors.push(e.message))
  await page.route('**/@vite/client',r=>r.fulfill({contentType:'text/javascript',body:'export const createHotContext = () => ({on(){},accept(){},prune(){}}); export const updateStyle = (id,css) => {const s=document.createElement("style");s.textContent=css;document.head.append(s)}; export const removeStyle = () => {};'}))
  await page.route('**/__export-ui-test',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'}))
  await page.goto(BASE_URL+'/__export-ui-test')
  await page.evaluate(async()=>{
    const {exportPanel}=await import('/src/ui/surfaces/exportPanel.ts')
    window.__calls=[];window.__waiting=[];window.__active=0;window.__peak=0;window.__urls=new Set()
    const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL)
    URL.createObjectURL=b=>{const u=create(b);window.__urls.add(u);return u}
    URL.revokeObjectURL=u=>{window.__urls.delete(u);revoke(u)}
    const make=kind=>async (options,signal)=>{
      window.__active++;window.__peak=Math.max(window.__active,window.__peak);window.__calls.push({kind,options})
      try {await new Promise((resolve,reject)=>{
        const waiting={resolve,reject};window.__waiting.push(waiting)
        signal?.addEventListener('abort',()=>{window.__waiting.splice(window.__waiting.indexOf(waiting),1);reject(new DOMException('Cancelled','AbortError'))},{once:true})
      })}finally{window.__active--}
      return {print:{blob:new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><metadata>${JSON.stringify({kind,options})}</metadata><rect width="1600" height="1000" fill="#f0eee5"/><circle cx="800" cy="500" r="300" fill="#1a1a1a"/></svg>`],{type:'image/svg+xml'}),filename:'test.svg',scale:1,stock:options.stock}}
    }
    window.__panel=exportPanel({still:make('still'),plate:make('plate'),field:make('field'),film:make('film')})
    window.__panel.open()
  })
  const finish=()=>page.evaluate(()=>window.__waiting.shift().resolve())
  const ready=()=>page.waitForFunction(()=>document.querySelector('.gd-artwork img')?.complete && document.querySelector('.gd-export').dataset.producing==='false')
  const choose=async value=>{await page.getByRole('combobox',{name:'Paper colour',exact:true}).click();await page.getByRole('option',{name:value,exact:true}).click()}
  await page.getByRole('button',{name:'Export static',exact:true}).click()
  await choose('Sand');await choose('Terracotta');await choose('Deep blue')
  check('changes coalesce while one producer holds the renderer',await page.evaluate(()=>window.__calls.length===1&&window.__active===1))
  check('pending settings have no stale download',!await page.getByRole('button',{name:'Download',exact:true}).isVisible())
  await finish();await page.waitForFunction(()=>window.__calls.length===2)
  check('only the final pending settings are produced',await page.evaluate(()=>window.__calls[1].options.stock==='deep-blue'&&window.__peak===1))
  await finish();await ready()
  check('only the current edition owns an object URL',await page.evaluate(()=>window.__urls.size===1))
  const callsBeforeFormat = await page.evaluate(()=>window.__calls.length)
  await page.getByRole('combobox',{name:'File type',exact:true}).click()
  check('Still offers PNG and JPG, without SVG',await page.getByRole('option',{name:'SVG',exact:true}).count()===0)
  await page.getByRole('option',{name:'JPG',exact:true}).click();await ready()
  check('format changes reuse the captured moment',await page.evaluate(n=>window.__calls.length===n&&window.__urls.size===1,callsBeforeFormat))
  check('JPG preview contains the actual JPEG download',await page.locator('.gd-artwork img').evaluate(async img=>(await(await fetch(img.src)).blob()).type==='image/jpeg'))
  await page.getByRole('combobox',{name:'File type',exact:true}).click()
  await page.getByRole('option',{name:'PNG',exact:true}).click();await ready()
  check('returning to PNG still uses the same native producer result',await page.evaluate(n=>window.__calls.length===n,callsBeforeFormat))
  const view=page.locator('.gd-artwork__viewport')
  await page.getByRole('button',{name:'Zoom in',exact:true}).click()
  await page.getByRole('button',{name:'Fit image',exact:true}).click()
  const geometry=await view.evaluate(v=>({zoom:v.parentElement.dataset.zoom, style:v.firstElementChild.getAttribute('style'), client:[v.clientWidth,v.clientHeight],scroll:[v.scrollWidth,v.scrollHeight],stage:[v.firstElementChild.clientWidth,v.firstElementChild.clientHeight],image:[v.querySelector('img').getBoundingClientRect().width,v.querySelector('img').getBoundingClientRect().height]}))
  report.fitGeometry=geometry;console.log(geometry)
  check('Fit image has zero overflow',geometry.client.every((v,i)=>v===geometry.scroll[i]))
  await choose('Sand')
  await page.getByRole('button',{name:'Back',exact:true}).click()
  await page.getByRole('button',{name:'Export motion',exact:true}).click()
  check('motion cannot start while static producer restores the renderer',await page.getByRole('button',{name:'Record',exact:true}).isDisabled())
  await finish();await page.waitForFunction(()=>document.querySelector('.gd-export').dataset.producing==='false')
  check('navigating away discards the completed static result',await page.locator('.gd-artwork img').count()===0&&await page.evaluate(()=>window.__urls.size===0))
  await page.getByRole('button',{name:'Back',exact:true}).click()
  await page.getByRole('button',{name:'Export static',exact:true}).click()
  await page.evaluate(()=>window.__waiting.shift().reject(new Error('Test producer unavailable')))
  await page.waitForFunction(()=>document.querySelector('.gd-artwork__note').textContent.includes('Test producer unavailable'))
  check('failed options show an error, not an old download',await page.locator('.gd-artwork img').count()===0&&!await page.getByRole('button',{name:'Download',exact:true}).isVisible())
  await choose('Cream');await finish();await ready()
  check('a later choice recovers after a producer failure',await page.locator('.gd-artwork img').count()===1)
  await choose('Ink')
  await page.getByRole('button',{name:'Close',exact:true}).click()
  await page.evaluate(()=>window.__panel.open())
  await page.getByRole('button',{name:'Export static',exact:true}).click()
  await finish();await page.waitForFunction(()=>window.__waiting.length===1)
  check('close/reopen still waits for the prior engine owner',await page.evaluate(()=>window.__peak===1&&window.__urls.size===0))
  await finish();await ready()
  check('reopen receives its own current edition',await page.locator('.gd-artwork img').evaluate(async img=>(await(await fetch(img.src)).text()).includes('edition: ink')))
  await page.getByRole('button',{name:'Close',exact:true}).click()
  await page.waitForFunction(()=>window.__urls.size===0)
  check('closing releases all URLs after queue and error paths',await page.evaluate(()=>window.__urls.size===0))
  await page.evaluate(()=>window.__panel.open())
  await page.getByRole('button',{name:'Export motion',exact:true}).click()
  await page.getByRole('button',{name:'Record',exact:true}).click()
  check('recording owns the renderer and has no preview',await page.evaluate(()=>window.__active===1)&&await page.locator('.gd-artwork').isHidden())
  await page.getByRole('button',{name:'Back',exact:true}).click()
  await page.waitForFunction(()=>window.__active===0)
  check('Back cancels recording and releases the producer',await page.evaluate(()=>window.__waiting.length===0&&window.__urls.size===0))
  await page.getByRole('button',{name:'Export motion',exact:true}).click()
  await page.getByRole('button',{name:'Record',exact:true}).click()
  const downloaded=page.waitForEvent('download')
  await finish();await downloaded
  await page.waitForFunction(()=>document.querySelector('.gd-export').dataset.producing==='false'&&window.__urls.size===0)
  check('a successful recording downloads without retaining preview bytes',await page.locator('.gd-artwork video').count()===0&&await page.evaluate(()=>window.__urls.size===0))
} catch(e){report.errors.push(e.stack);console.error(e)} finally {await b.close()}
await writeFile(guardWrite(join(out,'report.json'),{tool}),JSON.stringify(report,null,2))
if(report.errors.length||Object.values(report.checks).some(v=>!v))process.exitCode=1
