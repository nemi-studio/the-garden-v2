// Vercel project root: ambient/. Keep shared sources and the root build untouched.
import { spawnSync } from 'node:child_process'
import { cp, readFile, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = new URL('../', import.meta.url)
const source = new URL('dist-ambient/', root)
const output = new URL('./dist/', import.meta.url)
const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build:ambient'], {
  cwd: fileURLToPath(root), stdio: 'inherit',
})
if (result.error) throw result.error
if (result.status !== 0) process.exit(result.status ?? 1)

// Fail closed if a future build accidentally points this project at the full Garden.
const html = await readFile(new URL('index.html', source), 'utf8')
assert.match(html, /<title>The Garden · Ambient<\/title>/, 'Refusing a non-ambient entry')
assert.match(html, /<canvas\s+aria-hidden="true"/, 'Missing ambient canvas')
assert.match(html, /src="\.\/assets\//, 'Expected relative production asset URLs')
const manifest = JSON.parse(await readFile(new URL('.vite/manifest.json', source), 'utf8'))
assert.ok(manifest['index.html']?.isEntry, 'Missing ambient Vite entry')
const chunks = await Promise.all(Object.values(manifest).map(async chunk =>
  readFile(new URL(chunk.file, source), 'utf8')))
for (const protocol of ['garden-ambient:request-visibility', 'garden-ambient:visibility']) {
  assert.ok(chunks.some(chunk => chunk.includes(protocol)), `Missing ambient protocol: ${protocol}`)
}

// Only ambient/dist is replaced. The interactive Garden's root dist is never touched.
await rm(output, { recursive: true, force: true })
await cp(source, output, { recursive: true })
console.log('Ambient deployment ready in ambient/dist (copied from dist-ambient).')
