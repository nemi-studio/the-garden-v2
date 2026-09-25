# Ambient — hosting preparation and Webflow embed

**25 September deployment update:** [ambient hosting is now wired and live](ambient/DEPLOYMENT.md). The earlier preparation report below is historical; the existing embed is unchanged.

24 September 2026. **Prepared locally; not deployed.** `ambient.nemi.studio` returned
DNS `ENOTFOUND` during this lane. No Vercel project, domain, Git remote, Webflow page,
interactive Garden route or renderer was changed. `FULL-RENDERER-FALLBACK-01` is out of scope.

## Build and future hosting settings

The existing `npm run build:ambient` passes types, Vite production bundling and key-leak
checks, and writes `dist-ambient/`. `base: './'` emits relative `./assets/…` references.
Serve that directory at **https://ambient.nemi.studio/**, not under a subdirectory.
`measure.html`, `preview.html`, `embed.js` and the AVIF poster ship as separate static
files. A root navigation fetches its entry and renderer JavaScript, not those files.

**Future settings only; do not click Deploy during this preparation lane.** Create a
separate Vercel project from the same repository when deployment is authorized:

| Setting in the NEW project | Value |
| --- | --- |
| Framework preset | Other |
| Root Directory | `ambient` |
| Include source files outside the Root Directory in the Build Step | Enabled — required for the shared renderer and root dependencies |
| Install Command override | `npm --prefix .. ci` |
| Build Command override | See below |
| Output Directory override | `dist` (that is `ambient/dist`, not the Garden's root `dist`) |
| Node.js | 24.x, matching the locally tested major version |
| Domain | `ambient.nemi.studio`, added only to the new project |
| Environment variables / Functions | None required; do not copy Garden keys or functions |

Build Command, executed with `ambient/` as its working directory:

```sh
npm --prefix .. run build:ambient && node -e "const fs=require('node:fs');fs.rmSync('dist',{recursive:true,force:true});fs.cpSync('../dist-ambient','dist',{recursive:true})"
```

This command was exercised locally from `ambient/`. It builds the existing ambient
artifact, then replaces only its project-local static staging directory. Both output
directories contain the same bytes. No new repository hosting configuration is needed.
The selected project root contains no `vercel.json` or `api/`, so the Garden's root-level
configuration is outside this project's configuration root. Do not configure the new
project at repository root: the existing `vercel.json` explicitly chooses the Garden's
build and output and would override dashboard values. Vercel documents project-root
configuration and the outside-source setting in its [configuration reference](https://vercel.com/docs/project-configuration/vercel-json)
and [monorepo FAQ](https://vercel.com/docs/monorepos/monorepo-faq).

These are locally checked settings, not a verified Vercel deployment. The eventual
build log must show `build:ambient`, and only the staged ambient directory may be served.
Use a source revision containing all ambient lane files; these changes are currently
local. A push can trigger other projects attached to the same repository, so this lane
performs no push. Do not re-link the existing local `.vercel` project.

Before public embedding, verify the new production origin allows framing by `nemi.studio`
and the Webflow staging origin: no authentication screen, `X-Frame-Options: DENY`,
`SAMEORIGIN`, or conflicting CSP `frame-ancestors`. The host's own CSP must allow this
origin in `frame-src` and the Webflow CDN in `img-src`. Verify HTTPS and the domain in the
new project after future deployment. No headers or DNS have been changed here.

## Webflow copy-paste block

Canonical block: [`ambient/webflow-embed.html`](ambient/webflow-embed.html).
It is self-contained, below 10,000 characters, and fetches no helper script.

1. Upload [`ambient/public/poster.avif`](ambient/public/poster.avif) (1920×1080,
   283,513 bytes) to the Webflow Assets panel. Webflow supports AVIF; use **Copy link**
   from that uploaded asset. See [Webflow's Assets documentation](https://help.webflow.com/hc/en-us/articles/33961269934227-Assets-panel).
2. Replace `REPLACE_WITH_WEBFLOW_AVIF_URL` with that actual CDN URL. A URL has not been
   supplied yet; the placeholder is intentionally not an invented asset location.
3. Paste the entire canonical block in ONE Webflow HTML Embed. `AMBIENT_ORIGIN` at the
   top of its script is the only ambient-origin setting. Do not paste it as an external
   script or add a preload/preconnect to the ambient origin: a refused gate should make
   no ambient request. Keep the image in initial HTML, not created by JavaScript.
4. The block replaces the Vimeo hero and its separate poster; do not leave a hidden
   Vimeo iframe or old CSS grain overlay in the page. Grain is already in the renderer.
5. Test on the published Webflow staging site before the main page. Designer rendering
   is not the embedding acceptance environment.

The image reserves the entire 16:9 area before loading. It remains underneath the
transparent iframe at all times. Width, reduced-motion and saveData gates run before
any graphics probe. The one-pixel WebGL2 probe runs only when the eligible host intersects
the viewport and the document is visible, then releases its context. Only after success
does the iframe mount. Missing IntersectionObserver, a thrown/null WebGL2 context, or
an ineligible initial policy leaves just the poster, without application console output.
No timer polls the gate and no external helper is fetched.

Once mounted, parent visibility messages use the existing origin/source-checked child
handshake. No message is sent to the initial about:blank document. Offscreen/hidden stops
the loop; re-entry resumes the same iframe. Enabling reduced motion/data saver or shrinking
below 768px removes the frame and releases that page's resources. It remains poster-only
until reload. An initially ineligible visit also stays poster-only until reload; rotating
it does not silently begin downloading a scene.

## Exact physical-device procedure (after the origin is live)

Target one **physical mid-range Android**, such as an available Pixel A-series or Galaxy
A-series, in current Chrome, and one **physical recent iPhone** in current Safari. Record
actual model/OS/browser versions rather than treating these examples as measured devices.
Desktop emulation, responsive mode and the existing Mac phone-shaped samples do not count.

1. Close other Garden, video, graphics and measurement tabs. Start with a cool device,
   unplugged, fixed screen brightness. Note battery %, power-saving state and room conditions.
2. For a cold run, clear this origin's site data/cache using browser settings before
   navigating, or disable cache in attached browser developer tools. Close all private
   tabs before beginning a fresh private session. Record the actual cache preparation;
   a new private tab alone is not proof of cold assets or cold OS shader caches.
3. Open **https://ambient.nemi.studio/measure.html** directly on the device. Enter the
   exact device/OS/browser, Wi-Fi or cellular connection and cache preparation. Use
   portrait first. Keep normal motion enabled for a performance sample; also run a
   separate reduced-motion check without overriding that preference in code.
4. Tap **Start a fresh run**. The full-width 16:9 shot scrolls into view. Keep it on screen,
   foregrounded and in the same orientation until complete (normally about 10–15 seconds;
   the timeout is 60 seconds). Do not scroll to the result while it is still measuring.
5. The page stops the render loop after 240 measured frames following 30 warm-up frames.
   Scroll to the report, add temperature/power observations if needed, then tap
   **Save measurement**. On iPhone, save the downloaded JSON to Files. Filenames include
   the run timestamp, so repeated results remain distinct.
6. Repeat three genuinely cold runs, resetting cache between them; retain all results,
   including slow or failed runs. Then make one explicitly labelled warm repeat.
   Repeat in landscape, changing orientation BEFORE starting the next run. Repeat the
   cold series on cellular if cellular eligibility is being considered. Do not discard
   a timeout or renderer failure as an outlier.
7. Check `validity.completeUninterrupted`. Hidden/resized runs remain evidence but cannot
   certify steady performance; make a separately labelled clean run. A reduced-motion
   run records one frame and a **null mean**, not a fabricated speed estimate.
8. Open the actual staged Webflow page and verify the gate: narrow portrait phones show
   the poster and fetch no ambient document; eligible landscape/tablet/desktop views may
   load the scene. Use the browser's remote Network inspector to confirm. Turn on
   reduced motion and data saver (where available) in separate visits and verify poster-only.
9. For a qualitative thermal check, close the diagnostic and leave **preview.html** visible
   for ten minutes on the physical device, same brightness/network and unplugged. That
   preview deliberately bypasses the host gate. Record start/end battery %, perceived
   warmth, dimming, frame degradation or OS warnings. Compare with ten minutes of the
   poster-only page under comparable conditions. These observations are not calibrated
   power measurements; do not infer a battery budget from a 10-second render sample.

The JSON includes first-frame time from iframe navigation through completed GPU work,
mean CPU+GPU frame cost (`gl.finish`), observed cadence, draw calls, actual backend, CSS
viewport/backing size/DPR, transfer totals and resource details. Transfers cover the
ambient document and its resources, **excluding** the diagnostic UI and host poster.
For the complete hero add the separately measured Webflow AVIF request and surrounding
page costs. TransferSize zero may mean cache or unavailable timing, never proof of a
zero-byte cold download. Safari's missing Network Information API is recorded as null;
per the requested policy it does not count as `saveData === true`.

The diagnostic intentionally bypasses the production width/motion gate to measure
phones that would receive the poster. `embedGate.admitted` records the decision the host
would make at run start; confirmed WebGL2 rendering supplies graphics-support evidence
without opening a second diagnostic context. On a failed boot, graphics support is
unconfirmed and the result is not an admission claim.

## Measurements and mobile decision

Physical-device acceptance is **pending**: the requested hostname is not live and no
physical Android/iPhone was available to this session. No thermal or battery observation
has been made. Local results validate tooling, not phone or Internet performance.

| Device / environment | First frame | Mean frame cost | Transfer | Backend | Host gate |
| --- | --- | --- | --- | --- | --- |
| Apple M5 Pro / headless Chromium, 1280×720 shot at DPR 2 | 481 ms | 2.16 ms | 274,090 B over loopback | WebGL2 | Yes, 1280px host |
| Mid-range Android, physical | Not measured | Not measured | Not measured | Not measured | Pending width/preferences/WebGL2 check |
| Recent iPhone, physical | Not measured | Not measured | Not measured | Not measured | Pending width/preferences/WebGL2 check |

**Recommendation pending evidence: retain 768 CSS px for this prepared snippet; do not
lower it to admit portrait phones. Mobile should provisionally get the poster.** This is
a conservative interim recommendation, not one established by phone results. A width
threshold is not a device-class test: a fresh landscape-phone visit can exceed 768px and
be admitted. Therefore the current block does NOT guarantee every phone gets a poster.
Measure landscape before accepting that case. If it fails, a larger width threshold
must be chosen and retested explicitly; no hidden device sniffing is added here.

The later decision should consider worst retained cold first-frame time against 1.5s,
steady mean against the existing 8ms ambient budget, sustained cadence below the 30fps
ceiling, context stability and thermal observations. A fast Mac mean is insufficient to
approve native-DPR mobile rendering. Do not widen performance targets to make a device pass.

Local evidence: `shots/lanes/ambient-embed-v1/check-2/desktop-local-only.json`.
The report records **17 steady draws**, observed **26.14fps** under the 30fps ceiling,
244 measured frames after 30 warm-up frames (the UI polls until at least 240).
The transfer figure includes headers and document/JavaScript, excludes the poster,
and uses the local server's compression. It is not a Vercel/CDN transfer measurement.
JavaScript totals **963,710 B raw / 272,524 B gzip / 219,559 B Brotli** (independent
compression calculation). The matched renderer artifact hashes are unchanged.

## Decision ledger

| Decision | Reason / consequence |
| --- | --- |
| No deployment or project mutation | Explicit lane instruction. Hosting and real-device acceptance remain pending. |
| Separate Vercel root `ambient/`, settings only | Keeps the Garden's build override, API functions and routes outside the ambient project. |
| Inline gate; no imported helper | Failed admission costs only the poster request. |
| IntersectionObserver before WebGL probe and iframe | No offscreen graphics allocation or ambient download. |
| Preserve base image and fixed 16:9 box | No layout change when the iframe arrives; renderer failure reveals the poster. |
| Release throwaway context; stop on changed policy | Avoid holding an extra GPU context or continuing after motion/data preferences change. |
| Use existing child handshake | Cross-origin visibility works without premature postMessage warnings. |
| Physical diagnostic runs below the host threshold | Makes measurements possible without changing or misrepresenting production admission. |
| Stop diagnostic after sampling; save provenance and failures | Avoid idle battery use and distinguish cold/warm, interrupted and single-frame results. |
| Keep 768 provisionally | No phone evidence supports lowering it; landscape-phone eligibility is explicitly unresolved. |
| No rendering reductions or identity change | Same renderer, seed, shot, grain/dither/dust, 30fps cap and native DPR as the star-corrected lane. |

## Verification

Evidence and final counts are recorded in `shots/lanes/ambient-embed-v1/` and BASELINE.
The original cross-origin harness attempt was blocked by Chromium's local-network access
policy when a synthetic localhost page requested 127.0.0.1. The corrected harness serves
the same built bytes under two intercepted HTTPS test origins. It tests real separate
origins without DNS or a hosted deployment; it is not claimed as Internet testing.

- **53/53 local browser/build-contract checks pass** in `check-2/report.json`: failed
  gates fetch only the image and emit no console messages; offscreen startup is lazy;
  the cross-origin iframe runs, pauses and resumes; mounting preserves dimensions;
  preference changes remove the iframe; root requests exclude diagnostic/helper files;
  measurement JSON saves correctly and the diagnostic stops after its sample.
- Ambient types/build/key-leak checks pass. The documented project-root build/staging
  command also passes. Source and artifact hashes confirm no interactive Garden change.
- The snippet is **3,108 characters** before substituting the actual AVIF URL.
- No full-world visual gates were rerun: this lane changes host integration and a separate
  diagnostic document, not scene code, pixels, schemas or identity. The previous star
  lane's renderer evidence remains authoritative.
- Hosted HTTPS/frame-header acceptance, the final Webflow asset URL and physical Android /
  iPhone measurements remain **open**. Nothing was deployed, committed or pushed.
