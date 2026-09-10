import { writeFile, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'
import { destination, guardWrite, strictArgs } from './evidence.mjs'
const tool = 'sky-tree-review.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['input', 'out'], booleans: [], allowPositional: false })
const input = resolve(args.input), out = destination({ requested: resolve(args.out), tool }); args.done()
const save = (name, data) => writeFile(guardWrite(join(out, name), { tool }), data)
const images = {}
for (const [key, source] of Object.entries({ before: 'before', sky: 'sky', after: 'final' })) {
  for (const name of ['entrance', 'under-canopy']) {
    const filename = `${key}-${name}.png`
    await save(filename, await readFile(join(input, source, `authored-${name}-0.png`)))
    images[`${key}-${name}`] = filename
  }
}
await save('canopy-sway.webm', await readFile(join(input, 'motion-entry/canopy-sway.webm')))
await save('motion-poster.png', await readFile(join(input, 'motion-entry/start.png')))
// The full frame stays unaltered. The contact sheet scales the two captures equally.
const panels = await Promise.all(['before', 'sky'].map(key => sharp(join(out, images[`${key}-entrance`])).resize(1280, 800).toBuffer()))
const labels = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="2584" height="866"><rect width="2584" height="866" fill="#f0eee5"/><g font-family="sans-serif" font-size="24" fill="#1b2430"><text x="20" y="42">Current sky</text><text x="1320" y="42">Subtle sky wash · same garden and moment</text></g></svg>')
await sharp(labels).composite(panels.map((input, i) => ({ input, left: i * 1304, top: 66 }))).png().toFile(guardWrite(join(out, 'sky-comparison.png'), { tool }))
const compare = (a, b, label) => `<div class="comparison"><img src="${a}" alt="Before ${label}"><img class="after" src="${b}" alt="Proposed ${label}"></div><label class="scrubber">Before <input type="range" min="0" max="100" value="50" aria-label="Compare ${label}"> After</label>`
await save('index.html', `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Garden · sky and foliage study</title>
<style>
:root{font:16px/1.6 system-ui,sans-serif;color:#1b2430;background:#f0eee5;color-scheme:light}*{box-sizing:border-box}body{margin:0}main{max-width:1380px;margin:auto;padding:36px 24px 70px}h1{font-size:32px;letter-spacing:-.04em;font-weight:500;margin:0}h2{font-size:21px;font-weight:500;margin:38px 0 8px}p{max-width:800px;color:#656861;margin:10px 0 22px}a{color:inherit;text-underline-offset:4px}.eyebrow{font-size:12px;letter-spacing:.13em;text-transform:uppercase;margin-bottom:12px}.comparison{position:relative;aspect-ratio:1.6;overflow:hidden}.comparison img{position:absolute;width:100%;height:100%;inset:0}.after{clip-path:inset(0 0 0 50%)}.scrubber{display:flex;gap:16px;align-items:center;margin-top:14px;font-size:13px}.scrubber input{flex:1;accent-color:#617853}video{display:block;width:100%;height:auto;background:#1b2430}.links{display:flex;gap:24px;flex-wrap:wrap}.note{font-size:13px}
</style><main><div class="eyebrow">The Garden · local study · not deployed</div><h1>A little light. Longer hanging leaves.</h1>
<p>Same garden, camera and moment on both sides. Move each slider to compare.</p>
<h2>The sky, on its own</h2><p>A faint warm wash around the existing light, with the night colour and paper tooth retained. The ground and foliage lighting stay as they were.</p>
${compare(images['before-entrance'], images['sky-entrance'], 'the sky')}
<h2>The hanging edges</h2><p>Longer sprays hang beyond the crown, within the existing leaf budget. Both sides below use the proposed sky, so this comparison shows the foliage change alone.</p>
${compare(images['sky-entrance'], images['after-entrance'], 'the hanging leaves')}
<h2>Under the canopy</h2>${compare(images['sky-under-canopy'], images['after-under-canopy'], 'the canopy from below')}
<h2>A slower sway</h2><p>Twelve seconds from a fixed camera. The crown texture and leaves flex together; the wood stays rooted. The grass keeps its existing movement.</p>
<video controls loop preload="metadata" poster="motion-poster.png" src="canopy-sway.webm" aria-label="Twelve seconds of hanging foliage and canopy sway"></video>
<h2>Keep the drawing</h2><p>Still now offers PNG or JPG. Line drawing and Dot print offer SVG, PNG or JPG. File type changes keep the same captured moment, selected paper stock, and complete drawing.</p>
<div class="links"><a href="/?fixture=authored&audition=candidate">Open the local garden</a><a href="sky-comparison.png">Open the sky comparison sheet</a></div>
<p class="note">Authored garden · seed the-garden-v2 · image time 0 · proposed picture, awaiting your eye before release.</p></main>
<script>document.querySelectorAll('input').forEach(input=>input.addEventListener('input',()=>input.parentElement.previousElementSibling.querySelector('.after').style.clipPath='inset(0 0 0 '+(100-input.value)+'%)'))</script></html>`)
console.log(join(out, 'index.html'))
