// A single pinned entry and its real Plate, with the supplied references beside them.
// This is a review artefact, not a replacement gate or another runtime render mode.
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import { launch, openWorldPage, bootWorld, loadShots, applyPose, applyTime,
  warmup, capturePng, ensureServer, adapterLabel } from './boot.mjs'
import { destination, guardWrite, strictArgs } from './evidence.mjs'

const tool = 'drawn-review.mjs'
const args = strictArgs(process.argv.slice(2), { tool, flags: ['out'], booleans: [], allowPositional: false })
const requested = args.out; args.done()
if (!requested) throw new Error('Provide a fresh --out below shots/lanes/')
const out = resolve(requested)
destination({ requested: out, tool })
const save = (name, bytes) => writeFile(guardWrite(join(out, name), { tool }), bytes)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const baseline = JSON.parse(await readFile('shots/lanes/v3-baseline/source-sha256.json', 'utf8'))
const renderSeams = new Set(['src/world/world.ts', 'src/world/atmosphere.ts', 'src/world/poles.ts'])
const changed = []
for (const [file, expected] of Object.entries(baseline)) {
  if (hash(await readFile(file)) !== expected) changed.push(file)
}
const unexpected = changed.filter(file => !renderSeams.has(file))
if (unexpected.length) throw new Error(`Protected source changed: ${unexpected.join(', ')}`)
const report = { adapter: null, errors: [], source: { checked: Object.keys(baseline).length,
  unchanged: Object.keys(baseline).length - changed.length, renderSeams: changed, unexpected } }

await ensureServer()
const browser = await launch(); report.adapter = adapterLabel()
try {
  const { page } = await openWorldPage(browser, { dpr: 2 })
  await page.route('**/_vercel/insights/script.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
  page.on('pageerror', e => report.errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()) })
  await bootWorld(page, { fixture: 'authored', dpr: 2 })
  const pose = (await loadShots('authored')).shots.find(s => s.name === 'pole-wide').camera
  await applyPose(page, pose); await applyTime(page, 0); await warmup(page)
  await capturePng(page, join(out, 'entry.png'))
  const made = await page.evaluate(async () => {
    const a = window.__garden
    const before = a.info()
    const print = await (await import('/src/export/plate.ts')).plate(a.__engine,
      { title: a.schema().title, sentence: null, seed: before.garden.seed },
      { subject: 'grand', view: 'three-quarter', contour: 'outline', timestamp: false })
    return { svg: await print.blob.text(), detail: print.plate, before, after: a.info(), schema: a.schema() }
  })
  const sameView = a => JSON.stringify({ t: a.t, pose: a.pose, paused: a.paused, frozen: a.frozen, dpr: a.dpr })
  report.plateRestoredView = sameView(made.before) === sameView(made.after)
  report.world = { fixture: 'authored', seed: made.before.garden.seed, pose, t: 0, dpr: 2,
    schemaHash: hash(JSON.stringify(made.schema)) }
  report.plate = made.detail
  await save('plate.svg', made.svg)
} finally { await browser.close() }
await save('report.json', JSON.stringify(report, null, 2))
if (report.errors.length || !report.plateRestoredView) throw new Error(JSON.stringify(report))

const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Garden — drawn world review</title>
<style>
:root{color-scheme:light;font:16px/1.55 system-ui,sans-serif;color:#253a37;background:#eeede6}
*{box-sizing:border-box}body{margin:0}main{max-width:1500px;margin:auto;padding:40px 28px 70px}
h1{font-size:28px;font-weight:500;letter-spacing:-.03em;margin:8px 0}h2{font-size:19px;font-weight:500;margin-top:44px}
p{max-width:780px;color:#52655d}.eyebrow{font-size:12px;text-transform:uppercase;letter-spacing:.12em}
a{color:inherit;text-underline-offset:4px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:22px}
figure{margin:0}figcaption{font-size:13px;color:#52655d;margin-top:9px}img{display:block;width:100%;height:auto}
.compare{position:relative;aspect-ratio:1.6;overflow:hidden}.compare img{position:absolute;inset:0}
#drawn{clip-path:inset(0 0 0 50%)}label{display:flex;align-items:center;gap:20px;font-size:13px;margin:14px 0}
input{flex:1;accent-color:#5e765c}.references{display:grid;grid-template-columns:1fr 1fr 1.5fr;gap:22px;align-items:start}
.references img{height:430px;object-fit:contain;object-position:top;background:#e3e5dc}
.plate{background:#f7f5ef}.plate img{height:500px;object-fit:contain}
video{display:block;width:100%;background:#1b2430}details{margin-top:35px;font-size:14px}
@media(max-width:700px){main{padding:22px 16px}.pair,.references{grid-template-columns:1fr}.references img{height:auto}.plate img{height:auto}}
</style>
<main>
<div class="eyebrow">The Garden · v3 · drawn world review</div>
<h1>The world becomes a drawing</h1>
<p>Same garden, seed, camera and moment. Flat pigment, leaf marks and ink contours, with the colour balance selected from the earlier leaf-print pass.
The walking world is coloured and in perspective; the Plate is its measured drawing in one pen.</p>
<p><a href="/?fixture=authored">Walk through this version</a> · <a href="entry.png">Open the full-size entry</a></p>
<div class="compare"><img src="../../v3-baseline/authored/dusk/pole-wide.png" alt="The previous painted entry">
<img id="drawn" src="entry.png" alt="The same entry resolved as a drawing"></div>
<label>Painted <input aria-label="Reveal the drawn entry" type="range" min="0" max="100" value="50"> Drawn</label>
<h2>The reference family</h2>
<div class="references">
<figure><img src="../../../../refs/v3/88cc017012f1050519f36360c0987d4c.jpg" alt="Reference with hanging stippled foliage and flat green shadow fields"><figcaption>Hanging foliage, layered marks and colour fields.</figcaption></figure>
<figure><img src="../../../../refs/v3/download.png" alt="Reference with dense fine foliage and expressive black branches"><figcaption>Fine repeated leaf texture and dark branching.</figcaption></figure>
<figure><img src="entry.png" alt="The first v3 drawn entry"><figcaption>The current entry. Tree placement and the small blossom tree are unchanged.</figcaption></figure>
</div>
<h2>One garden, two media</h2>
<div class="pair">
<figure><img src="entry.png" alt="Coloured perspective world"><figcaption>The walking view at t = 0.</figcaption></figure>
<figure class="plate"><img src="plate.svg" alt="Actual SVG Plate of this garden’s grand tree"><figcaption><a href="plate.svg">The existing Plate producer, unchanged.</a></figcaption></figure>
</div>
<h2>The selected shade and colour</h2>
<div class="pair">
<figure><img src="../../v3-look/07-approved-balance/night/pole-wide.png" alt="The selected charcoal night sky, quiet ground and pink blossom"><figcaption>The night balance selected from the earlier leaf-print pass.</figcaption></figure>
<figure><img src="../../v3-look/07-approved-balance/dusk/under-canopy.png" alt="Soft green stippled foliage with ink branches"><figcaption>The same leaf colour and paper texture, seen from below.</figcaption></figure>
</div>
<h2>A short walk</h2>
<video controls preload="none" poster="entry.png" src="../film/authored-walk-10.webm" aria-label="Ten-second Film recorded by the garden’s own recorder"></video>
<p>Open Export in the garden to see the drawing machine: actual Still, Plate, Field and Film objects to inspect and keep. This page is development evidence; it does not replace the live garden.</p>
<details><summary>Fixed conditions and protected-source check</summary><pre>${JSON.stringify(report, null, 2).replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</pre></details>
</main>
<script>document.querySelector('input').addEventListener('input',e=>document.querySelector('#drawn').style.clipPath='inset(0 0 0 '+(100-e.target.value)+'%)')</script>
</html>`
await save('index.html', html)
console.log(JSON.stringify({ out, ...report }, null, 2))
