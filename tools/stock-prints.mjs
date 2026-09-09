// All three printers on every stock; geometry/weight/no-text gates and one eye sheet.
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { STOCKS, assertStockContrast, stockMetadata } from '../src/export/stocks.ts'
import { launch, openWorldPage, bootWorld, applyTime, warmup, capturePng, adapterLabel } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
const tool = 'stock-prints.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out'], booleans: [], allowPositional: false })
const requested = args.out; args.done()
if (!requested) throw Error('Provide a fresh --out')
const out = resolve(requested); destination({ requested: out, tool }); await mkdir(out, { recursive: true })
const save = (name, bytes) => writeFile(guardWrite(join(out,name),{tool}),bytes)
const report = { adapter: null, fixture: 'authored', time: 0, checks: {}, prints: [], errors: [] }
const check = (label, yes) => { report.checks[label] = Boolean(yes); if (!yes) console.error('FAIL',label) }
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const cases = [
 ['still',{scale:2,grain:true,timestamp:false},'still'],
 ['still',{scale:2,grain:true,timestamp:true},'still-stamped'],
 ['plate',{subject:'grand',view:'three-quarter',contour:'outline',timestamp:false},'plate'],
 ['plate',{subject:'grand',view:'three-quarter',contour:'outline',timestamp:true},'plate-stamped'],
 ['plate',{subject:'whole',view:'plan',contour:'hatched',timestamp:false},'plate-whole'],
 ...['fine','medium','coarse'].map(pitch=>['field',{pitch,texture:'weave',timestamp:false},`field-${pitch}`]),
 ['field',{pitch:'fine',texture:'weave',timestamp:true},'field-stamped'],
]
const baseline = new Map(), thumbnails=[]
assertStockContrast()
const browser = await launch(); report.adapter=adapterLabel()
try {
 const {page,ctx}=await openWorldPage(browser,{dpr:2})
 page.on('pageerror',e=>report.errors.push(e.message))
 await bootWorld(page); await applyTime(page,0); await warmup(page)
 await capturePng(page,join(out,'source.png'))
 for (const stock of STOCKS) {
  const row={}
  for(const [kind,settings,label] of cases){
   const result=await page.evaluate(async({kind,opts})=>{
    const a=window.__garden,before=a.info(), producer=await import(`/src/export/${kind}.ts`)
    const print=await producer[kind](a.__engine,{title:a.schema().title,sentence:null,seed:a.info().garden.seed},opts)
    const b64=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(print.blob)})
    const after=a.info()
    return {b64,filename:print.filename,stock:print.stock,plate:print.plate,restored:before.t===after.t&&before.dpr===after.dpr&&before.paused===after.paused&&JSON.stringify(before.pose)===JSON.stringify(after.pose)}
   },{kind,opts:{...settings,stock:stock.value}})
   const bytes=Buffer.from(result.b64.split(',')[1],'base64'),ext=kind==='still'?'png':'svg',name=`${stock.value}-${label}.${ext}`
   await save(name,bytes); row[label]=bytes
   const key=`${stock.value}/${label}`
   check(`${key}: stock in filename and metadata`,result.filename.includes(`-${stock.value}-`)&&bytes.includes(Buffer.from(stockMetadata(stock)))&&result.stock===stock.value)
   check(`${key}: capture state restored`,result.restored)
   let geometry,objects=null,circles=null,weights=null
   if(ext==='svg'){
    const text=bytes.toString(),texts=(text.match(/<text\b/g)||[]).length
    check(`${key}: no text except requested bar`,texts===(settings.timestamp?1:0)&&!/<image\b|<use\b|<pattern\b/.test(text))
    const colours=[...text.matchAll(/(?:fill|stroke)="(#[a-f\d]{6})"/gi)].map(m=>m[1].toLowerCase())
    check(`${key}: every drawing and furniture colour belongs to stock`,colours.length>1&&colours.every(c=>[stock.paper.toLowerCase(),stock.ink.toLowerCase()].includes(c)))
    objects=(text.match(/<(circle|path|line|polyline|rect|ellipse|g)\b/g)||[]).length
    circles=(text.match(/<circle\b/g)||[]).length
    weights=[...text.matchAll(/stroke-width="([^"]+)"/g)].map(m=>m[1])
    geometry=text.replace(/<metadata>[\s\S]*?<\/metadata>/g,'').replace(/<desc>[\s\S]*?<\/desc>/g,'').replace(/#[a-f\d]{6}/gi,'#STOCK')
    if(kind==='plate') check(`${key}: declared plate budget`,result.plate.dabs<=48000&&result.plate.limbs<=1600&&result.plate.bytes===bytes.length)
    if(kind==='field') check(`${key}: separate editable circles`,circles>10000&&!/<path\b|<ellipse\b|<line\b|<polyline\b/.test(text))
    if(stock.value==='cream')baseline.set(label,{hash:hash(geometry),objects,circles,weights,bytes:bytes.length})
    else {const first=baseline.get(label);check(`${key}: identical geometry counts and pen weights`,first.hash===hash(geometry)&&first.objects===objects&&first.circles===circles&&JSON.stringify(first.weights)===JSON.stringify(weights));check(`${key}: stock adds only small metadata bytes`,Math.abs(bytes.length-first.bytes)<100)}
   }else{
    const meta=await sharp(bytes).metadata()
    check(`${key}: exact image size plus optional bar`,meta.width===5120&&meta.height===(settings.timestamp?3333:3200))
   }
   report.prints.push({stock:stock.value,label,filename:result.filename,path:name,bytes:bytes.length,objects,circles,plate:result.plate,geometryHash:geometry?hash(geometry):undefined})
  }
  const still=await sharp(row.still).raw().toBuffer(), stamped=await sharp(row['still-stamped']).extract({left:0,top:0,width:5120,height:3200}).raw().toBuffer()
  check(`${stock.value}: timestamp never changes Still image`,still.equals(stamped))
  for(const label of ['still','plate','field-fine']){
    const image=await sharp(row[label],label==='still'?{}:{density:72}).resize(620,390,{fit:'contain',background:stock.paper}).png().toBuffer()
    thumbnails.push({input:image,left:160+(['still','plate','field-fine'].indexOf(label))*640,top:100+STOCKS.indexOf(stock)*420})
  }
  console.log('MEASURED',stock.text)
 }
 await ctx.close()
} catch(e){report.errors.push(e.stack);console.error(e)} finally{await browser.close()}
const labelSvg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2100" height="2240"><rect width="2100" height="2240" fill="#f5f3ec"/><g fill="#1b2430" font-family="sans-serif" font-size="25"><text x="24" y="40">The Garden · five paper stocks · one garden at night</text>${['Still','Plate','Field'].map((v,i)=>`<text x="${160+i*640}" y="85">${v}</text>`).join('')}${STOCKS.map((v,i)=>`<text x="24" y="${290+i*420}" font-size="20">${v.text}</text>`).join('')}</g></svg>`)
await sharp(labelSvg).composite(thumbnails).png().toFile(guardWrite(join(out,'five-stocks-sheet.png'),{tool}))
await save('report.json',JSON.stringify(report,null,2))
console.log(`${Object.values(report.checks).filter(Boolean).length}/${Object.keys(report.checks).length} checks; ${report.errors.length} errors`)
if(report.errors.length||Object.values(report.checks).some(v=>!v))process.exitCode=1
