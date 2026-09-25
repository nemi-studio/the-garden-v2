# garden-ambient deployment

**Live as of 25 September 2026:** https://ambient.nemi.studio/ serves the existing ambient application.

This directory is the Vercel project root for **garden-ambient** only.
The interactive Garden continues to use the repository root and its existing configuration.

## Project settings

| Vercel setting | Value |
| --- | --- |
| Root Directory | `ambient` |
| Include files outside the root directory in the Build Step | Enabled |
| Framework preset | Other (`framework: null` in this directory's vercel.json) |
| Install Command | `npm --prefix .. ci --include=dev` |
| Build Command | `npm run build` — executed inside `ambient/` |
| Output Directory | `dist` — means `ambient/dist`, not the repository-root Garden output |
| Node.js | 24.x |

Root Directory and outside-root access are project settings. The remaining build values
are pinned in **ambient/vercel.json**, so they cannot accidentally inherit the Garden's
root `vercel.json`. Do not alter that root file or the existing Garden project.

`ambient/package.json` is a deployment wrapper without a second dependency set. Installation
uses the existing root package-lock. `ambient/build.mjs` invokes the existing root
`npm run build:ambient`, checks the generated ambient entry and both visibility protocol
messages, then copies `dist-ambient/` byte-for-byte to `ambient/dist/`. Staging is needed
because Vercel publishes an output within this project's root. Shared source stays in
`src/`; no world source, renderer or assets are moved or duplicated into `ambient/`.

Local verification:

```sh
npm --prefix ambient run build
node --import ./tests/resolve-ts.mjs --test tests/ambient.test.ts
```

The ambient entry is `ambient/index.html` → `ambient/src-entry.ts` →
`src/ambient/runtime.ts`. It deliberately imports the shared world, materials, grade,
seed/schema and terrain outside this directory. The outside-root setting is required.
`vite.ambient.config.ts` sets `root: ambient`, `base: './'` and `outDir: ../dist-ambient`.
The root route serves its canvas directly; no SPA rewrite or `/ambient` prefix is needed.
`measure.html` and `preview.html` remain separately accessible and are not imported by `/`.

## Why the old deployment was interactive

On 25 September, the dashboard showed `garden-ambient` with an empty Root Directory,
Vite selected and `dist` as Output Directory. Its production deployment was created from
`main`, commit `b7b9ff2`. That revision's repository-root `vercel.json` explicitly selects
`npm run build`, `dist`, the Garden APIs and `/g/` routing. The ambient implementation was
still local, not in that production revision. Merely assigning another domain/project to
that revision builds the same interactive application.

Both public domains served `/assets/index-BRaNPx6P.js` and Vercel analytics before this fix.
The local root `.vercel/project.json` also points to `the-garden-v2`, NOT `garden-ambient`.
Never run an unqualified deploy using that link. Select `garden-ambient` explicitly and
use an isolated CLI working/link directory; do not re-link or push the interactive project.

Vercel reads configuration from the selected project root and supports shared sources
with the outside-root option: [configuration reference](https://vercel.com/docs/project-configuration/vercel-json),
[monorepo FAQ](https://vercel.com/docs/monorepos/monorepo-faq).

## Runtime acceptance

The deployed root must have title `The Garden · Ambient`, a single canvas, no onboarding,
chat/menu/navigation UI, and no interactive analytics/client bundle. The existing locked
camera, WebGL2 renderer, output look, native DPR, 30fps ceiling, and reduced-motion behavior
are unchanged. Preserve both messages: `garden-ambient:request-visibility` and
`garden-ambient:visibility`, with existing source/origin validation. Verify cross-origin
iframe visibility suspension and resume against the production domain after deployment.
The Webflow embed and `ambient/public/embed.js` are not modified by this wiring change.

## Applied deployment and evidence — 25 September 2026

The table above has been applied to **garden-ambient**, including verified outside-root
access. Production deployment: `dpl_GBypLEppuEbwk8eBziESkGZbLDZC`,
https://garden-ambient-kse0l4ct8-nemi2.vercel.app, aliased to https://ambient.nemi.studio/.
Vercel's own build log confirms `node build.mjs` → `npm run build:ambient`.
The first source upload returned a network error and created no deployment; the retry
built successfully. No changes to the application were needed to resolve that upload.

Deployment used a temporary, isolated source-upload directory containing the existing
shared source, ambient files, package lock and required build tools. No source was moved
in the repository; the staging directory is a deployment payload, not a second codebase.
The upload excluded the interactive API, root Vercel config, environment files and Git
metadata. The CLI explicitly selected `garden-ambient`; neither local Garden project link
was rewritten and no commit/push was made. These repository additions remain local and
must be included in any future Git-based ambient release. Do not redeploy the old `main`
revision, which does not contain the ambient implementation.

Verification in `shots/lanes/ambient-wiring-v1/`:

- Ambient wrapper build, TypeScript and key-leak gates pass; all five ambient unit tests pass.
- `runtime-check/report.json`: 41/41 existing runtime checks against staged production output.
- `cross-origin-check/report.json`: 53/53 existing embed/build checks; embed code unchanged.
- `live/report.json`: 21/21 production checks. Root HTML, renderer JavaScript and separate
  diagnostic/helper documents match the verified local bytes. No onboarding, chat, navigation
  or analytics bundle. Locked seed/camera/time, WebGL2 look, one-frame reduced motion and
  actual cross-origin handshake/visibility pause/resume verified; no console errors.
- `deployment/report.json`: selected production project settings and public entry points.
  Interactive production remains `dpl_6PeXRvEXE5xrCVXzxGq8E6AzKQVo`, with the same
  `/assets/index-BRaNPx6P.js`, repository-root build and routing configuration.
- `protected/report.json`: 290 protected files unchanged across V2 and V3, including source,
  interactive output, root configs/package files, local Vercel links and all existing embed
  and ambient runtime assets. `ambient/dist` is byte-identical to `dist-ambient`.

Files added in this wiring lane:

| File | Purpose |
| --- | --- |
| `ambient/package.json` | Independent ambient project/build entry; no duplicated dependencies. |
| `ambient/vercel.json` | Ambient-only install/build/output selection. |
| `ambient/build.mjs` | Runs the existing ambient build, checks its identity/protocol and stages only its output. |
| `ambient/DEPLOYMENT.md` | Exact settings, diagnosed cause and deployment/verification record. |
| `tools/ambient-live-check.mjs` | Repeatable production identity and real cross-origin smoke check. |

`AMBIENT.md` and `AMBIENT-EMBED.md` link to this current deployment record;
`BASELINE-V2.md` and `DECISIONS.md` record the boundary. No embed, renderer, root package,
root Vite or root Vercel configuration was changed. No picture identity change.
