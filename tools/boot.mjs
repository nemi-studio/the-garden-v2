// boot.mjs — shared boot guard + deterministic-frame plumbing for the v2 harness.
//
// Usage (as a library — not a CLI):
//   import { launch, openWorldPage, bootWorld, applyPose, warmup, capturePng } from './boot.mjs'
//
// ── What changed from v1's harness, and why ──────────────────────────────────
// v1's boot.mjs had to MANUFACTURE determinism from outside the game: inject a virtual
// clock over requestAnimationFrame so no frame rendered during load, stub the React
// DevTools global hook to find r3f's zustand store, then mutate a live OrbitControls
// object to pose the camera. All of that existed because the engine had no opinion about
// time and no door to its camera.
//
// v2 designs determinism IN (see LAWS.md §2). The engine's clock only advances when
// someone calls tick(dt); `?harness=1` boots it PAUSED with the rAF driver detached, so
// zero frames render before a pose is set. Everything this file needs is a method on
// `window.__garden`:
//
//     __garden.ready            resolves when the engine exists
//     __garden.setPose(pose)    exact camera placement, controllers inert
//     __garden.step(n)          n ticks of exactly 1/60 s, each rendered
//     __garden.capture()        PNG data URL, after awaiting GPU completion
//     __garden.info()           seed, frame, pose, dpr, size, world stats
//
// So this file is a THIN adapter over a public API, not an intrusion. If a capture is
// not bit-identical, that is a bug in the engine — which is exactly where the brief
// wants the pressure.

import { chromium } from 'playwright'
import { readFile, writeFile } from 'node:fs/promises'
import { guardWrite } from './evidence.mjs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))

const { T_SETTLE } = await import(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'world', 'config.ts')
)

export const BASE_URL = process.env.GARDEN_BASE_URL || 'http://localhost:5173'

/**
 * GPU flags. v2 is WebGPU-only, so a real adapter on the real GPU is not a nicety — a
 * SwiftShader fallback would silently measure a different renderer. Same flags every run,
 * so the driver path is fixed and captures are reproducible on one machine.
 *
 * There is deliberately NO `--window-position` here. It was tried (2026-08-08, DECISIONS)
 * to keep the capture window off Calvin's screen, and macOS clamps every out-of-bounds
 * value back onto the display — negative to (0, 33), positive to (528, 77). It cannot do
 * the job on this platform, and a flag that does nothing is still a flag in the list that
 * renders every frame. Headless is what solved that problem instead.
 */
export const GPU_ARGS = [
  '--enable-unsafe-webgpu',
  '--enable-features=Vulkan,WebGPU',
  '--use-angle=metal',
  '--ignore-gpu-blocklist',
  '--enable-gpu-rasterization',
  '--enable-zero-copy',
  '--disable-features=CalculateNativeWinOcclusion',
  '--hide-scrollbars',
  '--force-color-profile=srgb', // pin colour management so readback bytes never drift with the display profile
  '--force-device-scale-factor=1', // OS zoom off; the per-context deviceScaleFactor is the only DPR lever
]

export const DEFAULTS = {
  viewport: { width: 1280, height: 800 },
  dpr: 2, // ultra-only, no quality tiers: the charter's one target configuration
  warmupFrames: 12, // see DECISIONS — nothing in v2 is temporal, so this is slack, not convergence
  colorScheme: 'dark',
  fixture: 'authored',
}

/**
 * THE CORPUS (Phase 3A). Six canonical garden descriptions, mirrored from
 * `src/world/fixtures.ts` — the engine is the source of truth and `bootWorld` VERIFIES
 * that what it got is what it asked for, so this list drifting would fail loudly rather
 * than silently measure the wrong garden.
 *
 * `authored` is the default everywhere, so every invocation of every tool that predates
 * this lane boots exactly the world it booted before.
 */
export const FIXTURES = ['authored', 'sparse-meadow', 'dense-wooded', 'bloom-heavy', 'minimal', 'maximal']

/**
 * PAINT PROOFING (look-dev only, nothing shipped). The five levers and their three stops,
 * mirrored from `src/paint.ts` in declaration order — the same arrangement as `FIXTURES`
 * above and for the same reason: the engine is the source of truth, and `bootWorld` compares
 * the engine's own canonical label against this file's, so a drift here fails loudly rather
 * than silently captioning a cell with a lever that was never on.
 */
export const PAINT_LEVERS = ['ramp', 'pigment', 'edges', 'stroke', 'air', 'bark']
export const PAINT_STOPS = ['subtle', 'mid', 'strong']

/**
 * A `?paint=` string in its canonical form: declaration order, `off` dropped, a bare lever
 * name expanded to `mid`. This is what a cell is labelled with, what a filename is built
 * from, and what the boot guard asserts the engine came back with — one string, four uses,
 * so a caption and a URL cannot disagree.
 */
export function canonicalPaint(spec) {
  if (!spec) return ''
  const chosen = new Map()
  for (const token of String(spec).split(',')) {
    const t = token.trim()
    if (!t) continue
    const [name, stop = 'mid'] = t.split(':').map((s) => s.trim())
    if (!PAINT_LEVERS.includes(name)) throw new Error(`unknown paint lever "${name}" — one of: ${PAINT_LEVERS.join(', ')}`)
    if (stop === 'off') continue
    if (!PAINT_STOPS.includes(stop)) throw new Error(`unknown stop "${stop}" — one of: off, ${PAINT_STOPS.join(', ')}`)
    chosen.set(name, stop)
  }
  return PAINT_LEVERS.filter((l) => chosen.has(l))
    .map((l) => `${l}:${chosen.get(l)}`)
    .join(',')
}

/** The canonical label as a filename fragment. `off` when nothing is on, so an OFF reference
 *  cell has a name rather than an empty one. */
export function paintSlug(spec) {
  const label = canonicalPaint(spec)
  return label ? label.replace(/:/g, '-').replace(/,/g, '_') : 'off'
}

/**
 * The shot manifest for a fixture. `authored` keeps `tools/shots.json` — untouched, and
 * therefore the manifest the byte-identity claim is a claim ABOUT. Every other fixture
 * derives its own into `tools/shots/<id>.json` (`node tools/makeshots.mjs --fixture <id>`),
 * because eye heights, the corridor crest and the canopy spot are all properties of a
 * particular world and a hand-copied pose stops testing what it claims (LAWS §7).
 */
export function shotsPathFor(fixture = DEFAULTS.fixture) {
  return fixture === 'authored'
    ? resolve(__dirname, 'shots.json')
    : resolve(__dirname, 'shots', `${fixture}.json`)
}

/**
 * THE ADAPTER EVERY FRAME IN THIS REPOSITORY IS DRAWN ON. LAWS §19 is the authority; this
 * constant and `assertHardwareAdapter` below are its mechanism.
 *
 * `GPU_ARGS` above ASKS for the real GPU. This is the check that it got one — because the
 * gap between asking and getting is exactly where a silent software run lives.
 * `src/engine/gpu.ts` opens an adapter and confirms that *an* adapter opened; it never asks
 * WHICH, so SwiftShader sails through the gate and renders a different picture under the
 * same filename.
 *
 * There is no flag to relax this and there will not be one. Moving to a machine that is not
 * this one is a change to this constant, in a reviewable diff, with a line in DECISIONS —
 * deliberately the same door §13 uses for unsealing evidence, and for the same reason: the
 * easiest thing to type must not be the thing that admits a bad frame.
 *
 * An unexpected adapter is epoch-class (§17) — a change of render environment, and a hard
 * stop rather than a constant to widen.
 */
export const REQUIRED_ADAPTER = { vendor: 'apple', architecture: /^metal/ }

/**
 * Known software rasterisers. Not the test — the test is `REQUIRED_ADAPTER`, and anything
 * that fails it is refused whether or not it appears here. This list exists only so the
 * error can say *software rasteriser* instead of leaving the reader to wonder whether
 * `google / swiftshader` is a real GPU they have not heard of.
 */
const SOFTWARE_ADAPTERS = [/swiftshader/i, /llvmpipe/i, /lavapipe/i, /\bwarp\b/i, /software/i, /basic render/i]

/** The last adapter a `launch()` verified, as `vendor / architecture`. For provenance lines. */
let verifiedAdapter = null
export function adapterLabel() {
  return verifiedAdapter
}

/**
 * Read the adapter WITHOUT booting the world.
 *
 * WebGPU is gated on a secure context, so `about:blank` has no `navigator.gpu` at all
 * (measured — it reports the API missing rather than the adapter missing, which would have
 * made this check quietly vacuous). It needs a real origin, and the cheapest real origin is
 * a stub Playwright fulfils itself: same-origin with `BASE_URL`, so `http://localhost` makes
 * it a secure context, and no request ever reaches the dev server. That keeps the preflight
 * usable before `ensureServer`, and keeps it from paying for an engine boot — 12 ms against
 * 213 ms for a round trip to a 404 on the real server.
 *
 * It requests a fresh adapter rather than reading the renderer's, because three's
 * `WebGPUBackend` keeps only the device (measured: `backend` exposes `device`, no adapter).
 * Same `powerPreference` as `src/engine/gpu.ts` asks for, so it is the same choice the
 * engine will make moments later — a proxy, and named as one.
 */
export async function readAdapter(browser) {
  const ctx = await browser.newContext()
  try {
    const page = await ctx.newPage()
    await page.route('**/*', (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>gpu preflight</title>' }),
    )
    await page.goto(`${BASE_URL}/__gpu-preflight`, { waitUntil: 'domcontentloaded' })
    return await page.evaluate(async () => {
      if (!navigator.gpu) return { ok: false, why: 'no-api' }
      const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
      if (!adapter) return { ok: false, why: 'no-adapter' }
      const i = adapter.info ?? null
      return {
        ok: true,
        vendor: i?.vendor ?? '',
        architecture: i?.architecture ?? '',
        device: i?.device ?? '',
        description: i?.description ?? '',
      }
    })
  } finally {
    await ctx.close()
  }
}

/**
 * CAPTURE PREFLIGHT. Refuse to hand back a browser that would render on the wrong GPU.
 *
 * A software adapter is not a slower version of the right answer, it is a different one:
 * different rasterisation, different filtering, different picture — under the same filename,
 * in the same directory, next to frames that were drawn on Metal. That is a bad frame that
 * looks exactly like a good one, which is the only kind this harness cannot survive.
 *
 * Measured on this machine, 2026-08-09, and the reason this check exists at all: a headless
 * run launched with `--enable-features=Vulkan` but WITHOUT `--use-angle=metal` lands on
 * `google / swiftshader`, renders at roughly 1–14 fps against Metal's ~115, and loses the
 * WebGPU device outright mid-run. See DECISIONS.
 */
export async function assertHardwareAdapter(browser) {
  const a = await readAdapter(browser)

  if (!a.ok) {
    throw new Error(
      a.why === 'no-api'
        ? 'CAPTURE PREFLIGHT FAILED — this browser has no WebGPU at all (`navigator.gpu` is missing).\n' +
          '  v2 is WebGPU-only by charter; there is no WebGL fallback to drop to.'
        : 'CAPTURE PREFLIGHT FAILED — WebGPU is present but no GPU adapter would open.\n' +
          '  Usually hardware acceleration is off, or the GPU is blocklisted for this build.',
    )
  }

  const named = [a.vendor, a.architecture, a.device, a.description].filter(Boolean).join(' ')
  const isSoftware = SOFTWARE_ADAPTERS.some((re) => re.test(named))
  const wanted = a.vendor === REQUIRED_ADAPTER.vendor && REQUIRED_ADAPTER.architecture.test(a.architecture)

  if (!wanted) {
    throw new Error(
      `CAPTURE PREFLIGHT FAILED — this browser is not on the hardware GPU.\n\n` +
        `  adapter:   ${a.vendor || '(no vendor)'} / ${a.architecture || '(no architecture)'}` +
        `${isSoftware ? '   ← a SOFTWARE rasteriser' : ''}\n` +
        `${a.description ? `  describes: ${a.description}\n` : ''}` +
        `  required:  ${REQUIRED_ADAPTER.vendor} / ${REQUIRED_ADAPTER.architecture.source}\n\n` +
        `  A software adapter renders a DIFFERENT PICTURE, not a slower one — and it would\n` +
        `  land under the same filename as a frame drawn on Metal. Refusing to render.\n\n` +
        `  Check the flags reaching Chromium: GPU_ARGS pins '--use-angle=metal', and\n` +
        `  '--enable-features=Vulkan' without it is the known way onto SwiftShader here.`,
    )
  }

  verifiedAdapter = `${a.vendor} / ${a.architecture}`
  return a
}

/**
 * Launch HEADLESS Chromium with a real GPU.
 *
 * Headless is the default as of 2026-08-08, and it is a MEASURED default rather than a
 * preference. Headless Chromium reports the same adapter as headed — `apple` / `metal-3`,
 * no SwiftShader — and a full identity sweep rendered headless came back byte-identical to
 * epoch `form`, to a headed control run in the same session, and to a second headless run:
 * 24 adversarial frames at both endpoints of the long dusk, plus both contact sheets, at
 * tolerance 0. See DECISIONS, "Captures render headless".
 *
 * This is why no capture opens a window on the machine it runs on. A tool that passes
 * `headless: false` is asserting it needs a window, and owes the reader a reason.
 *
 * `extraArgs` is for the ONE tool that needs more than the shared set: `profile.mjs` asks
 * for `--expose-gc` and precise memory info so it can report RETAINED heap rather than
 * gross. They are deliberately not in `GPU_ARGS` — every capture in this harness is meant
 * to be byte-identical across runs, and the way to keep that true is for the flag list
 * that renders a frame to be the same list every time.
 *
 * ── AND IT IS THE PREFLIGHT CHOKEPOINT ───────────────────────────────────────
 * The adapter is asserted HERE and not in `bootWorld`, because six tools launch a browser
 * without ever calling `bootWorld` — `floor`, `gardens`, `seeds`, `transition`, `v1form`,
 * and `boot` itself. Every one of them comes through this function, so this is the only
 * place a single check covers the whole harness. A browser that fails is closed before the
 * error leaves, so a refused run does not leave a Chromium behind.
 */
export async function launch({ headless = true, extraArgs = [] } = {}) {
  const browser = await chromium.launch({ headless, args: [...GPU_ARGS, ...extraArgs] })
  try {
    await assertHardwareAdapter(browser)
  } catch (e) {
    await browser.close()
    throw e
  }
  return browser
}

/**
 * Open the world with the harness contract: `?harness=1` (boots paused, driver detached)
 * and `?dpr=N` (pins the pixel ratio inside the engine, so it never reads
 * `window.devicePixelRatio`). A fresh isolated context per page.
 */
export async function openWorldPage(browser, opts = {}) {
  const o = { ...DEFAULTS, ...opts }
  const ctx = await browser.newContext({
    viewport: o.viewport,
    deviceScaleFactor: o.dpr,
    colorScheme: o.colorScheme,
    forcedColors: 'none',
    reducedMotion: 'reduce',
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.error('  [page error]', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error('  [console]', m.text())
  })
  return { ctx, page, opts: o }
}

/**
 * Navigate and hold until the engine is live. Retries the navigation once (a cold Vite
 * dep-optimise pass can miss the first budget).
 *
 * The guard also fails loudly if the GPU gate is showing — a WebGL2 fallback is out of
 * scope by charter, so "no WebGPU" must be an error here, never a quieter picture.
 */
export async function bootWorld(page, opts = {}) {
  const o = { ...DEFAULTS, ...opts }
  const realtime = o.realtime ? '&realtime=1' : ''
  // LOOK-DEV OVERRIDES (Phase 2.5). An extra query fragment — `mark=facet`, `post=0`,
  // `ease=legacy` — read once at module load by `src/lookdev.ts`. EVERY knob defaults to
  // the shipped value, so an empty `look` boots exactly what ships and the gates keep
  // measuring the world rather than a flag. See `tools/ab.mjs`.
  const look = o.look ? `&${String(o.look).replace(/^[?&]/, '')}` : ''
  // THE FIXTURE (Phase 3A). Appended only when it is not the default, so the URL every
  // gate has used since Phase 1 is character-for-character the URL it uses now — which is
  // what lets `--fixture authored` and no flag at all be the same measurement.
  // THE STAGE (paint proofing). `?stage=` names a world that is NOT a garden — the swatch
  // test card — and it is the most specific thing a URL can say, so it REPLACES the fixture
  // parameter rather than sitting beside it. Appended only when a caller asks for one, so
  // every invocation that predates this lane produces character-for-character the URL it
  // produced before. See `src/world/swatch.ts`.
  const stage = o.stage ? `&stage=${encodeURIComponent(o.stage)}` : ''
  const fixture =
    !o.stage && o.fixture && o.fixture !== DEFAULTS.fixture ? `&fixture=${encodeURIComponent(o.fixture)}` : ''
  const seed = o.seed ? `&seed=${encodeURIComponent(o.seed)}` : ''
  // AN EXPLICIT SCHEMA (Phase 3A's `?schema=`, wired to the harness). A tool that needs a
  // garden the fixture corpus does not contain has had this URL available since 3A and no
  // way to ask `bootWorld` for it — `tools/landmark.mjs` needs the AUTHORED world with one
  // palette leaf moved, which is not a fixture and should not become one.
  //
  // Appended only when a caller passes it, so every invocation that predates this line
  // produces character-for-character the URL it produced before. The fixture guard below is
  // unaffected: `?schema=` overlays the world, `selection.fixture` still names the corpus
  // entry it was overlaid onto, and a tool that asked for both still gets both checked.
  const schema = o.schema ? `&schema=${encodeURIComponent(JSON.stringify(o.schema))}` : ''
  // THE PAINT LEVERS (paint proofing). A comma-separated `lever:stop` list read once at
  // module load by `src/paint.ts`, every lever defaulting to OFF — so an absent `--paint` is
  // not "paint at zero", it is a build in which no paint node was ever constructed.
  const paint = o.paint ? `&paint=${encodeURIComponent(o.paint)}` : ''
  const url = `${BASE_URL}/?harness=1&dpr=${o.dpr}${realtime}${look}${stage}${fixture}${seed}${schema}${paint}`
  const attempt = async () => {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await page.waitForFunction(
      () => {
        const gate = document.getElementById('gate')
        if (gate && gate.classList.contains('on')) return 'gate'
        return typeof window.__garden !== 'undefined'
      },
      null,
      { timeout: 40_000 },
    )
    const gated = await page.evaluate(() => {
      const gate = document.getElementById('gate')
      return gate && gate.classList.contains('on') ? document.getElementById('gate-msg').textContent : null
    })
    if (gated) throw new Error(`GPU gate is showing: ${gated.replace(/\n+/g, ' ')}`)
    await page.evaluate(() => window.__garden.ready)
    const info = await page.evaluate(() => window.__garden.info())
    if (!info.stats || info.stats.terrainTris < 1000) {
      throw new Error(`world did not build (terrainTris=${info.stats && info.stats.terrainTris})`)
    }
    // A KNOB IS NOT A KNOB UNTIL A TOOL READS IT (LAWS §11), met from the other end: a
    // fixture the harness ASKED FOR and did not GET would render perfectly and measure the
    // wrong garden. `profile.mjs` silently dropping `--look` for a whole phase is what this
    // check exists to prevent happening again — so the boot guard asserts it rather than
    // trusting the query string to have been understood.
    const want = o.stage ?? o.fixture ?? DEFAULTS.fixture
    if (info.garden && info.garden.fixture !== want) {
      throw new Error(`asked for ${o.stage ? 'stage' : 'fixture'} "${want}" and the engine booted "${info.garden.fixture}"`)
    }
    // These audition names match their engine keys. A caption must describe the variant
    // actually built, including when an invalid value fell back to the shipped setting.
    const requestedLook = new URLSearchParams(o.look ?? '')
    if (requestedLook.has('vision') && info.stats.vision !== requestedLook.get('vision')) {
      throw new Error(`asked for vision=${requestedLook.get('vision')} and the engine reports ${info.stats.vision}`)
    }
    for (const key of ['crownGrouping', 'depthSeparation']) {
      if (requestedLook.has(key) && info.look?.[key] !== requestedLook.get(key)) {
        throw new Error(`asked for ${key}=${requestedLook.get(key)} and the engine reports ${info.look?.[key]}`)
      }
    }
    // THE SAME CHECK, FOR THE PAINT LEVERS. A sheet cell is captioned with a flag string and
    // its whole value is that someone can paste that string into the address bar and stand in
    // the thing they were looking at. A dropped `?paint=` would render the shipped look into
    // a cell captioned `ramp:strong` — a picture that is not the claim beneath it, which is
    // worse than a crash. So the engine's own CANONICAL label is compared, not the request.
    const wantPaint = canonicalPaint(o.paint)
    if (info.paint && info.paint.label !== wantPaint) {
      throw new Error(`asked for paint "${wantPaint || '(none)'}" and the engine reports "${info.paint.label || '(none)'}"`)
    }
    if (info.garden && !info.garden.ok) {
      throw new Error(`the garden description was REFUSED (${info.garden.issues} issue(s)); see the page console`)
    }
    return info
  }
  try {
    return await attempt()
  } catch (e1) {
    try {
      return await attempt()
    } catch (e2) {
      throw new Error(`bootWorld failed after retry: ${e2.message} (first: ${e1.message})`)
    }
  }
}

/** Place the camera exactly. One call, no clamps to relax, no live objects to mutate. */
export async function applyPose(page, pose) {
  await page.evaluate((p) => window.__garden.setPose(p), pose)
}

/** Render an EXACT, fixed number of ticks of exactly 1/60 s each. */
export async function warmup(page, frames = DEFAULTS.warmupFrames) {
  await page.evaluate((n) => window.__garden.step(n), frames)
}

/**
 * PIN virtual elapsed time (Phase 2). The world's lighting, sky, haze, star population
 * and grain are all pure functions of t, so this is the second axis of a shot: a pose
 * says WHERE, this says WHEN.
 *
 * `setTime` also FREEZES the clock, which matters more than it looks. `step(n)` advances
 * time by n/60 s, so without the freeze "pin t = 0 and render 12 frames" would in fact
 * capture t = 0.2 — reproducible, but a lie about what the shot is.
 */
export async function applyTime(page, t) {
  await page.evaluate((v) => window.__garden.setTime(v), t)
}

/** Select the grain preset. LIVE is the default; STILL is the heavier capture look. */
export async function applyGrain(page, preset) {
  await page.evaluate((v) => window.__garden.setGrain(v), preset)
}

/** The two authored endpoints of the long dusk, from the manifest. */
export function timesOf(manifest) {
  // The fallback is for a manifest written before `meta.times` existed. It imports the
  // endpoint rather than transcribing it — see `T_SETTLE`'s note in `src/world/config.ts`.
  const t = manifest.meta?.times ?? { dusk: 0, night: T_SETTLE }
  return [
    { label: 'dusk', t: t.dusk },
    { label: 'night', t: t.night },
  ]
}

/**
 * Capture the rendered frame. `__garden.capture()` awaits GPU completion, then reads the
 * canvas — so the PNG is the exact frame the last step() drew, with no DOM overlay and
 * no compositor pass in it.
 */
export async function capturePng(page, outPath) {
  // THE CHOKEPOINT. Every capture tool in this directory writes its frames through this one
  // function, so guarding HERE is the difference between a rule every tool has to remember and
  // a rule no tool can get around (LAWS §13's enforcement clause). A tool that forgets to call
  // `destination()` still cannot write over sealed evidence, because it cannot write a frame
  // without coming through here.
  const dest = guardWrite(outPath, { tool: 'capture' })
  const dataUrl = await page.evaluate(() => window.__garden.capture())
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const buf = Buffer.from(b64, 'base64')
  await writeFile(dest, buf)
  return buf.length
}

/** Load and parse a fixture's shots manifest. Defaults to the authored world's. */
export async function loadShots(fixture = DEFAULTS.fixture) {
  const path = shotsPathFor(fixture)
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (e) {
    if (e.code === 'ENOENT') {
      throw new Error(
        `no shot manifest for fixture "${fixture}" at ${path}.\n` +
          `  Derive it from the live world first:  node tools/makeshots.mjs --fixture ${fixture}`,
      )
    }
    throw e
  }
}

/** Confirm the dev server is reachable, with a clear message if not. */
export async function ensureServer() {
  try {
    const res = await fetch(BASE_URL, { method: 'GET' })
    return res.ok || res.status < 500
  } catch {
    throw new Error(`Dev server not reachable at ${BASE_URL}. Start it with \`npm run dev\` (or set GARDEN_BASE_URL).`)
  }
}
