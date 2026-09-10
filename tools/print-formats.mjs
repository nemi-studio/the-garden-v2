// Native producers remain the source: all allowed encodings, every named stock.
import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'
import { STOCKS, stockMetadata } from '../src/export/stocks.ts'
import { launch, openWorldPage, bootWorld, applyTime, warmup } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
const tool = 'print-formats.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out'], booleans: [], allowPositional: false })
const out = destination({ requested: resolve(args.out), tool }); args.done()
const report = { checks: {}, files: [], errors: [] }
const check = (name, yes) => { report.checks[name] = !!yes; if (!yes) console.error('FAIL', name) }
const browser = await launch()
try {
  const { page } = await openWorldPage(browser, { dpr: 2 })
  page.on('pageerror', e => report.errors.push(e.message))
  await bootWorld(page); await applyTime(page, 0); await warmup(page)
  for (const stock of STOCKS) for (const kind of ['still', 'plate', 'field']) {
    const result = await page.evaluate(async ({ stock, kind }) => {
      const a = window.__garden, before = a.info(), { formatPrint } = await import('/src/export/format.ts')
      const settings = kind === 'still' ? { scale: 1, grain: true } : kind === 'plate'
        ? { subject: 'grand', view: 'three-quarter', contour: 'outline' } : { pitch: 'fine', texture: 'weave' }
      const producer = await import(`/src/export/${kind}.ts`)
      const source = await producer[kind](a.__engine, { title: a.schema().title, sentence: null, seed: before.garden.seed }, { ...settings, stock, timestamp: true })
      const data = async blob => new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(blob) })
      const outputs = []
      for (const format of kind === 'still' ? ['png', 'jpg'] : ['svg', 'png', 'jpg']) {
        const print = await formatPrint(source, format)
        outputs.push({ format, native: print === source, filename: print.filename, stock: print.stock, type: print.blob.type, b64: await data(print.blob) })
      }
      return { outputs, before, after: a.info() }
    }, { stock: stock.value, kind })
    const view = i => JSON.stringify([i.t, i.pose, i.paused, i.frozen, i.dpr])
    check(`${stock.value}/${kind}: producers restore the view`, view(result.before) === view(result.after))
    let size, original
    for (const output of result.outputs) {
      const name = `${stock.value}-${kind}.${output.format}`, bytes = Buffer.from(output.b64.split(',')[1], 'base64')
      await writeFile(guardWrite(join(out, name), { tool }), bytes)
      check(`${name}: filename and metadata keep the stock`, output.filename.includes(`-${stock.value}-`) && output.filename.endsWith(`.${output.format}`) && bytes.includes(Buffer.from(stockMetadata(stock))) && output.stock === stock.value)
      if (output.native) {
        check(`${name}: native bytes returned intact`, true)
        if (output.format === 'svg') {
          const markup = bytes.toString(), w = /<svg[^>]+\bwidth="(\d+)"/.exec(markup), h = /<svg[^>]+\bheight="(\d+)"/.exec(markup)
          size = [Number(w[1]), Number(h[1])]
          check(`${name}: only the requested timestamp is text`, (markup.match(/<text\b/g) || []).length === 1)
          if (kind === 'field') check(`${name}: individual dots stay editable`, (markup.match(/<circle\b/g) || []).length > 10000 && !/<image\b|<use\b|<path\b/.test(markup))
        }
      }
      if (output.format !== 'svg') {
        const meta = await sharp(bytes).metadata()
        if (!size) size = [meta.width, meta.height]
        check(`${name}: correct encoding and full artboard size`, meta.format === (output.format === 'jpg' ? 'jpeg' : 'png') && meta.width === size[0] && meta.height === size[1])
        const pixels = await sharp(bytes).removeAlpha().raw().toBuffer()
        if (output.format === 'png') original = pixels
        else {
          let error = 0; for (let i = 0; i < pixels.length; i++) error += (pixels[i] - original[i]) ** 2
          const psnr = 10 * Math.log10(255 ** 2 / (error / pixels.length))
          check(`${name}: JPEG retains drawing detail (PSNR ≥30 dB)`, psnr >= 30)
          output.psnr = psnr
        }
      }
      report.files.push({ path: name, filename: output.filename, bytes: bytes.length, type: output.type, size, psnr: output.psnr })
    }
    console.log('MEASURED', stock.text, kind)
  }
} catch (e) { report.errors.push(e.stack); console.error(e) } finally { await browser.close() }
await writeFile(guardWrite(join(out, 'report.json'), { tool }), JSON.stringify(report, null, 2))
console.log(`${Object.values(report.checks).filter(Boolean).length}/${Object.keys(report.checks).length} checks`)
if (report.errors.length || Object.values(report.checks).some(v => !v)) process.exitCode = 1
