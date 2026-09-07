# The painted garden — second visual study

Open **http://localhost:5173/prototype/painted/** with `npm run dev`.
The first study remains at **http://localhost:5173/prototype/**.

This is the second, isolated prototype prompted by the references in `refs/v3/`: a
deep canopy of patterned colour, hanging leaf strokes, a small blossom tree, and a
moving meadow. The reference images inform the composition; they are not shipped assets.

## Walk it

- **Take a walk:** follow the 65-second route from beneath the vault into the opening.
- **Stop here:** leave the route and explore. WASD/arrow keys walk; click for mouse look.
- **Touch:** drag to look and use the guided walk to move.
- **Pause:** hold garden time and the tour; looking and manual walking remain available.
- **Breeze:** toggle the rooted plant motion. Reduced-motion preferences start it off;
  changing that preference to reduce motion also stops an active tour.
- **Beginning:** return to the entrance and restart dusk. The shared dusk lasts eight minutes.

## What changed

| Part | Study implementation |
| --- | --- |
| Canopy | [canopy.ts](../../src/prototype-painted/canopy.ts): connected, deformed crown masses with local pigment texture, aligned surface dabs, soft coverage at edges, hanging sprigs, and curved branches. |
| Meadow | [meadow.ts](../../src/prototype-painted/meadow.ts): fine grass, coherent colour swathes, rounded flattened flower strokes and low fern shapes. The first study's rooted grass bend is retained. |
| Composition | [config.ts](../../src/prototype-painted/config.ts): an asymmetric vault, small blossom accent and a quiet opening. Tree identities and random streams belong to this study. |
| Light and ground | [main.ts](../../src/prototype-painted/main.ts): more open sky/bounce fill, narrower pole cores with their original halo/bearing/rank, and a textured ground wash on the existing terrain material. |
| Interface | [study.css](../../src/prototype-painted/study.css) and [index.html](index.html): existing UI tokens and button components, responsive controls and comparison link. |

All growing colours pass through the existing palette clamp. The pigment masks contain
scalar coverage/illumination, not a second colour conversion. Fine texture stays in object
or world coordinates. Branch sway and plant bend derive from virtual time; the grass roots
remain fixed. The pole core scale is reapplied only after the shared update resets it.

The study builds 13 trees, 156 crown masses, 228,696 surface/fringe dabs, 367,974 grass
blades and 2,854 flower assemblies. The meadow uses three instanced draws and about
1.78 million triangles. These are fixed construction budgets, not schema fields or
frame-dependent quality decisions.

## Architecture and scope

New implementation lives only in `src/prototype-painted/` and `prototype/painted/`.
The production entry does not import it; the production build configuration, schema,
codec, resolved world and original RNG streams are unchanged. Existing painterly-depth
experiments and the first prototype remain intact.

The study reuses `worldFor(AUTHORED_SCHEMA, seed)`, `heightFor`, terrain geometry, the
timeline, sky/atmosphere, pole lighting, motes, the single output grade, and the camera rig.
It is a finite planted route on shared unbounded terrain. It does not implement production
tending, streaming vegetation, collisions, a WebGL fallback, or device quality tiers.
No dependency or external asset download was added. It is available through the dev
server; the normal production build intentionally does not publish this second entry.

## Verification — 2026-09-07

Final evidence is in [final-review](../../shots/lanes/painted-study/final-review/):
[entrance](../../shots/lanes/painted-study/final-review/entry-dusk.png),
[night](../../shots/lanes/painted-study/final-review/entry-night.png),
[flowers](../../shots/lanes/painted-study/final-review/flowers-dusk.png),
[interface](../../shots/lanes/painted-study/final-review/interface.png),
[narrow layout](../../shots/lanes/painted-study/final-review/narrow-interface.png),
[results](../../shots/lanes/painted-study/final-review/review.json).

All **17 scoped checks pass** on the asserted Apple/Metal adapter in headless Chromium
at DPR 2. These include byte-identical images after changing pose, pinned step count,
time and breeze; a second browser process; actual guided movement, pause/resume/reset;
paused keyboard/touch exploration; live reduced-motion preferences; and narrow controls.
No browser errors were recorded. Dusk/night and desktop/narrow captures were inspected.

```sh
node --import ./tests/resolve-ts.mjs prototype/painted/review.mjs \
  --out shots/lanes/painted-study/a-new-review --times dusk,night --check
```

The harness asserts hardware through `tools/boot.mjs`, uses the existing evidence guards,
refuses an existing destination, and supports `--only entry,canopy,flowers,meadow` and
`--times dusk,mid,night` for narrower reviews.

`npm test`: **233/233 pass**. `npm run build`: **pass**, including typecheck and key gate.
A separate Vite build of this entry passed into `/private/tmp/garden-painted-preview`:
about **265 kB gzip** of JavaScript, plus CSS/fonts. Vite reports its usual chunk-size warning.

These checks establish this prototype's behavior on the measured adapter, not a new
production identity epoch or a full six-fixture audit. Phone performance and compatibility
have not been measured on physical devices. The production determinism issue recorded in
`PAINTERLY-DEPTH.md` is outside this study and has not been re-certified.
