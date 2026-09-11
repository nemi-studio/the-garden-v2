import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filmPixelRatio } from '../src/export/filmQuality.ts'

test('Film fits the approved frame while preserving each viewport aspect and device limits', () => {
  for (const [w, h, limit, expectedW, expectedH] of [
    [1280, 800, 8192, 3840, 2400],
    [1920, 1080, 8192, 3840, 2160],
    [1080, 1920, 8192, 2160, 3840],
    [800, 800, 8192, 2400, 2400],
    [1280, 800, 2048, 2048, 1280],
    [5120, 3200, 8192, 3840, 2400],
  ]) {
    const ratio = filmPixelRatio(w, h, limit)
    assert.equal(w * ratio, expectedW); assert.equal(h * ratio, expectedH)
    assert.ok(Math.max(w * ratio, h * ratio) <= limit)
    assert.ok(w * h * ratio ** 2 <= 3840 * 2400)
  }
})

test('Film refuses an invalid frame before resizing or starting a recorder', () => {
  for (const args of [[0, 800, 8192], [1280, 0, 8192], [NaN, 800, 8192], [1280, 800, Infinity], [1280, 800, -1]]) {
    assert.throws(() => filmPixelRatio(args[0], args[1], args[2]), /visible frame/)
  }
})
