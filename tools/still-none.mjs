// Original-colour Still through the product UI, checked against the actual canvas pixels.
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import sharp from 'sharp'
import {launch,openWorldPage,BASE_URL} from './boot.mjs'
import {destination,guardWrite,strictArgs} from './evidence.mjs'
import {SCREEN_METADATA} from '../src/export/stocks.ts'
const tool='still-none.mjs',args=strictArgs(process.argv.slice(2),{tool,flags:['out'],booleans:[],allowPositional:false})
const out=destination({requested:resolve(args.out),tool});args.done()
const report={source:BASE_URL,checks:{},errors:[]},check=(name,pass)=>{report.checks[name]=!!pass;console.log(`${pass?'PASS':'FAIL'} ${name}`)}
const save=(name,bytes)=>writeFile(guardWrite(join(out,name),{tool}),bytes)
const browser=await launch()
try{
 const{page}=await openWorldPage(browser,{dpr:2});page.on('pageerror',e=>report.errors.push(e.message))
 await page.goto(`${BASE_URL}/?fixture=authored&dpr=2`)
 await page.waitForFunction(()=>window.__garden?.ready);await page.evaluate(()=>window.__garden.ready)
 await page.locator('.gd-welcome[open]').getByRole('button',{name:'Go in',exact:true}).click()
 const before=await page.evaluate(async()=>{const a=window.__garden;a.pause();a.setTime(73.25);a.step(12);await new Promise(requestAnimationFrame);a.step(1);return{info:a.info(),image:await a.capture()}})
 report.world=before.info
 const expected=Buffer.from(before.image.split(',')[1],'base64');await save('screen.png',expected)
 await page.locator('.gd-bar__leaf').click();await page.getByRole('menuitem',{name:'Export',exact:true}).click()
 await page.getByRole('button',{name:'Export static',exact:true}).click()
 const ready=()=>page.waitForFunction(()=>document.querySelector('.gd-export').dataset.producing==='false'&&document.querySelector('.gd-artwork img')?.complete)
 const choose=async(label,name)=>{await page.getByRole('combobox',{name:label,exact:true}).click();await page.getByRole('option',{name,exact:true}).click();await ready()}
 await ready()
 check('Cream is the initial Still stock',(await page.getByRole('combobox',{name:'Paper colour',exact:true}).innerText()).includes('Cream'))
 await page.getByRole('combobox',{name:'Paper colour',exact:true}).click()
 await page.getByRole('option',{name:'None',exact:true}).waitFor({state:'visible'})
 report.stockMenu=await page.getByRole('option').locator('.gd-menu__text').allTextContents()
 check('None is last after all five colour papers',JSON.stringify(report.stockMenu)===JSON.stringify(['Cream','Sand','Terracotta','Deep blue','Ink','None']))
 await page.getByRole('option',{name:'Deep blue',exact:true}).click();await ready()
 await choose('Resolution','1×');await choose('Paper colour','None')
 check('screen colour hides the extra print grain',!await page.locator('.gd-checkbox').filter({hasText:'Grain'}).isVisible())
 const bytes=Buffer.from(await page.locator('.gd-artwork img').evaluate(async img=>[...new Uint8Array(await(await fetch(img.src)).arrayBuffer())]))
 const screen=await sharp(expected).ensureAlpha().raw().toBuffer(),plain=await sharp(bytes).ensureAlpha().raw().toBuffer()
 check('None PNG is pixel-identical to the standard screen capture',screen.equals(plain))
 check('None PNG declares original colours in metadata',bytes.includes(Buffer.from(SCREEN_METADATA)))
 const download=async ext=>{const event=page.waitForEvent('download');await page.getByRole('button',{name:'Download',exact:true}).click();const d=await event,path=guardWrite(join(out,`still-none.${ext}`),{tool});await d.saveAs(path);check(`${ext}: filename declares None`,d.suggestedFilename().includes('-still-none-')&&d.suggestedFilename().endsWith(`.${ext}`));return readFile(path)}
 check('PNG download is exactly the viewed file',(await download('png')).equals(bytes))
 await choose('File type','JPG');const jpg=await download('jpg'),jpeg=await sharp(jpg).ensureAlpha().raw().toBuffer()
 let error=0;for(let i=0;i<jpeg.length;i+=4)for(let c=0;c<3;c++)error+=(jpeg[i+c]-plain[i+c])**2
 report.jpegPsnr=10*Math.log10(255**2/(error/(jpeg.length/4*3)))
 check('JPG retains original colour and metadata',report.jpegPsnr>=30&&jpg.includes(Buffer.from(SCREEN_METADATA)))
 await choose('File type','PNG')
 await page.locator('.gd-checkbox').filter({hasText:'Timestamp'}).click();await ready()
 const stamped=Buffer.from(await page.locator('.gd-artwork img').evaluate(async img=>[...new Uint8Array(await(await fetch(img.src)).arrayBuffer())]))
 await save('timestamped.png',stamped)
 const size=await sharp(expected).metadata(),top=await sharp(stamped).extract({left:0,top:0,width:size.width,height:size.height}).ensureAlpha().raw().toBuffer()
 const diff={changed:0,maxDelta:0,bounds:null},hits=[]
 for(let i=0;i<top.length;i+=4){let d=0;for(let c=0;c<4;c++)d=Math.max(d,Math.abs(top[i+c]-screen[i+c]));if(d){const x=i/4%size.width,y=Math.floor(i/4/size.width);diff.changed++;diff.maxDelta=Math.max(diff.maxDelta,d);diff.bounds=diff.bounds?[Math.min(diff.bounds[0],x),Math.min(diff.bounds[1],y),Math.max(diff.bounds[2],x),Math.max(diff.bounds[3],y)]:[x,y,x,y];if(hits.length<100)hits.push({x,y,before:[...screen.subarray(i,i+4)],after:[...top.subarray(i,i+4)]})}}
 report.timestampDiff={...diff,hits}
 check('optional timestamp never changes the screen image',top.equals(screen))
 await page.locator('.gd-checkbox').filter({hasText:'Timestamp'}).click();await ready()
 for(const format of ['Line drawing','Dot print']){
  await page.getByRole('button',{name:format,exact:true}).click();await ready()
  check(`${format} retains the shared Deep blue stock`,(await page.getByRole('combobox',{name:'Paper colour',exact:true}).innerText()).includes('Deep blue'))
  await page.getByRole('combobox',{name:'Paper colour',exact:true}).click()
  check(`${format} has no None option`,await page.getByRole('option',{name:'None',exact:true}).count()===0)
  await page.keyboard.press('Escape')
 }
 await choose('Paper colour','Sand')
 await page.getByRole('button',{name:'Still',exact:true}).click();await ready()
 check('a colour choice still applies across the edition',(await page.getByRole('combobox',{name:'Paper colour',exact:true}).innerText()).includes('Sand')&&await page.locator('.gd-checkbox').filter({hasText:'Grain'}).isVisible())
 const after=await page.evaluate(()=>window.__garden.info())
 check('captures restore the garden view and time',JSON.stringify([before.info.t,before.info.pose,before.info.paused,before.info.dpr])===JSON.stringify([after.t,after.pose,after.paused,after.dpr]))
}catch(e){report.errors.push(e.stack);console.error(e)}finally{await browser.close()}
await save('report.json',JSON.stringify(report,null,2))
if(report.errors.length||Object.values(report.checks).some(v=>!v))process.exitCode=1
