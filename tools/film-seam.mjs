// Inspect the actual encoded join, without re-recording or changing the original report.
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import sharp from 'sharp'
import {sheet} from './sheet.mjs'
import {destination,guardWrite,strictArgs} from './evidence.mjs'
const tool='film-seam.mjs',args=strictArgs(process.argv.slice(2),{tool,flags:['input','out'],booleans:[],allowPositional:false})
const input=resolve(args.input),out=destination({requested:resolve(args.out),tool});args.done()
const source=JSON.parse(await readFile(join(input,'report.json'))),exec=promisify(execFile)
const report={source:input,checks:{},cases:[],errors:[]}
try{
 for(const c of source.cases.filter(c=>c.shot==='orbit-360')){
  const files=[]
  for(const [name,n] of [['first',0],['middle',Math.floor(c.decoded.frames/2)],['last',c.decoded.frames-1]]){
   const file=guardWrite(join(out,`${c.id}-${name}.png`),{tool})
   await exec('ffmpeg',['-v','error','-i',join(input,`${c.id}.webm`),'-vf',`select='eq(n,${n})'`,'-frames:v','1',file])
   files.push(file)
  }
  const a=await sharp(files[0]).removeAlpha().raw().toBuffer(),b=await sharp(files[2]).removeAlpha().raw().toBuffer()
  let error=0,maxDelta=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);error+=d*d;maxDelta=Math.max(maxDelta,d)}
  const psnr=10*Math.log10(255**2/(error/a.length))
  report.cases.push({id:c.id,psnr,maxDelta,frames:c.decoded.frames,seconds:c.decoded.duration})
  report.checks[`${c.id}: exact camera/time closure and full recording`]=c.loopPass&&c.clockPass&&c.functionalPass&&c.realtimePass&&c.decoded.frames===600
  // Encoded VP9 is lossy: keep the strict source-pose/time equality separate from this
  // 30dB encoding floor (the same accepted image-fidelity floor as raster print formats).
  report.checks[`${c.id}: decoded seam retains the same picture (PSNR >=30dB)`]=psnr>=30
  await sheet(files,{out:join(out,`${c.id}-sheet.png`),cols:3,cell:560})
  console.log(`${c.id}: first/last ${psnr.toFixed(2)}dB, max delta ${maxDelta}`)
 }
 if(!report.cases.length)throw new Error('No 360 recordings found')
}catch(e){report.errors.push(e.stack)}
await writeFile(guardWrite(join(out,'report.json'),{tool}),JSON.stringify(report,null,2))
if(report.errors.length||Object.values(report.checks).some(v=>!v))process.exitCode=1
