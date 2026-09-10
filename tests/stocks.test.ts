import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { STOCKS, STILL_STOCKS, stockFor, contrastRatio, assertStockContrast, inkStill } from '../src/export/stocks.ts'
import { crc32, withPngMetadata } from '../src/export/pngMetadata.ts'

test('the five named stocks have measurable 4.5:1 ink contrast; Cream is default', () => {
  assert.equal(stockFor().value, 'cream')
  assert.equal(stockFor().paper, '#F0EEE5')
  assert.equal(STOCKS.length, 5)
  assertStockContrast()
  assert.equal(contrastRatio('#000000', '#ffffff'), 21)
  assert.equal(contrastRatio('#ffffff', '#ffffff'), 1)
  assert.throws(() => stockFor('arbitrary' as never), /Unknown paper/)
})
test('the build contrast command exits red for a deliberately illegible pair', () => {
  const run = spawnSync(process.execPath, ['--import', './tests/resolve-ts.mjs', 'tools/stock-contrast.mjs', '--negative-control'], { encoding: 'utf8' })
  assert.equal(run.status, 1)
  assert.match(run.stderr, /1.00:1 is below 4.5:1/)
})
test('None is last and Still-only, without inventing a paper pair or changing the default', () => {
  assert.deepEqual(STILL_STOCKS.slice(0,-1),STOCKS)
  assert.deepEqual(STILL_STOCKS.at(-1),{value:'none',text:'None'})
  assert.equal(stockFor().value,'cream')
  assert.throws(()=>stockFor('none' as never),/Unknown paper/)
})
test('Still uses only mixtures of its stock endpoints, including light-ink editions', () => {
  for (const stock of STOCKS) {
    const pixels = new Uint8ClampedArray([0,0,0,255, 255,255,255,255, 128,128,128,255])
    inkStill(pixels, stock)
    const read = (hex: string) => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16))
    assert.deepEqual([...pixels.slice(0,3)], read(stock.paper))
    assert.deepEqual([...pixels.slice(4,7)], read(stock.ink))
    for(let c=0;c<3;c++) assert.ok(pixels[8+c]>=Math.min(pixels[c],pixels[4+c]) && pixels[8+c]<=Math.max(pixels[c],pixels[4+c]))
  }
})
test('PNG edition metadata has a valid CRC and leaves existing image chunks untouched', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==', 'base64')
  const record = 'Stock: Terracotta; edition: terracotta; paper: #9D513C; ink: #F0EEE5'
  const out = new Uint8Array(await (await withPngMetadata(new Blob([png]), record)).arrayBuffer())
  const view = new DataView(out.buffer), n = view.getUint32(33)
  assert.equal(new TextDecoder().decode(out.slice(37,41)), 'tEXt')
  assert.equal(new TextDecoder().decode(out.slice(41,41+n)), `Garden edition\0${record}`)
  assert.equal(view.getUint32(41+n), crc32(out.slice(37,41+n)))
  assert.deepEqual(out.slice(0,33), new Uint8Array(png.slice(0,33)))
  assert.deepEqual(out.slice(45+n), new Uint8Array(png.slice(33)))
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926)
})
