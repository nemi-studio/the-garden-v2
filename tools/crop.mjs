// crop.mjs — a 1:1 window into a capture. Look-dev only: softness is a decision about
// pixels, and a 2560-wide frame shrunk to fit a screen has already thrown away the edges
// the decision is about.
//
// Usage: node tools/crop.mjs <src.png> <out.png> <left> <top> <w> <h> [scale]
import sharp from 'sharp'
import { guardWrite } from './evidence.mjs'
const [src, out, l, t, w, h, scale] = process.argv.slice(2)
await sharp(src).extract({ left: +l, top: +t, width: +w, height: +h }).resize(Math.round(+w * (+scale || 1)), null, { kernel: 'nearest' }).toFile(guardWrite(out, { tool: 'crop' }))
console.log('✓', out)
