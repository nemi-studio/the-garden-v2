import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatPrint, withJpegMetadata, RASTER_FORMATS, VECTOR_FORMATS } from '../src/export/format.ts'

test('native PNG and editable SVG pass through byte-for-byte; Still has no SVG option', async () => {
  for (const [format, type] of [['png', 'image/png'], ['svg', 'image/svg+xml;charset=utf-8']] as const) {
    const print = { blob: new Blob(['original bytes'], { type }), filename: `garden-cream.${format}`, scale: 1 }
    assert.equal(await formatPrint(print, format), print)
  }
  assert.deepEqual(RASTER_FORMATS.map(f => f.value), ['png', 'jpg'])
  assert.deepEqual(VECTOR_FORMATS.map(f => f.value), ['svg', 'png', 'jpg'])
  await assert.rejects(formatPrint({ blob: new Blob([], { type: 'image/png' }), filename: 'still.png', scale: 1 }, 'svg'), /Still/)
})

test('JPEG edition metadata leaves every compressed image byte intact', async () => {
  const source = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 42, 43, 0xff, 0xd9])
  const record = 'Stock: Sand; edition: sand; paper: #D3C494; ink: #1b2430'
  const blob = await withJpegMetadata(new Blob([source]), record)
  assert.equal(blob.type, 'image/jpeg')
  const out = new Uint8Array(await blob.arrayBuffer()), length = new DataView(out.buffer).getUint16(4)
  assert.deepEqual([...out.slice(0, 4)], [0xff, 0xd8, 0xff, 0xfe])
  assert.equal(new TextDecoder().decode(out.slice(6, 4 + length)), `Garden edition: ${record}`)
  assert.deepEqual(out.slice(4 + length), source.slice(2))
  await assert.rejects(withJpegMetadata(new Blob(['bad']), record), /not a JPEG/)
  await assert.rejects(withJpegMetadata(new Blob([source]), 'x'.repeat(65534)), /too long/)
})
