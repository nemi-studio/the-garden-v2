# A passage — isolated visual prototype

Open **http://localhost:5173/prototype/** with the existing `npm run dev` server.
No new project, installation, dependency, account, or model call is needed.

This is a first walkable study of the rebuild direction: a short shaded passage with
connected plant forms, grouped foliage, close flowers, and light at depth. It is available
in development only; the production entry and Vite build configuration are unchanged.
The existing painterly-depth experiments have not been edited by this prototype.

## Walk it

- **Take a walk:** a 65-second guided route. Stop anywhere to explore; Walk again restarts it.
- **WASD / arrow keys:** walk. Click the canvas for mouse look; Escape releases it.
- **Touch:** drag to look, and use the guided walk to move.
- **Pause / Resume:** hold the virtual clock and movement together.
- **Breeze:** switch the new plant motion on or off. It starts off with reduced-motion preferences.
- **Beginning:** return to the entry and restart dusk.

## Boundaries

Only `prototype/` and `src/prototype/` contain implementation changes. Production `main.ts`
does not import the study. There are no schema leaves, codec changes, production look-dev
defaults, deployments, or changes to existing RNG sequences.

The study reuses `worldFor(AUTHORED_SCHEMA, seed)`, `heightFor`, terrain geometry, palette
clamps, atmosphere/sky, pole lighting, the eight-minute timeline, motes, the output grade,
the first-person rig, and the UI foundation/button component. The prototype's additional
streams are declared in `src/prototype/config.ts`, under the `passage:v1` namespace.

Plants are built once. Trees carry tapered curved branches and root buttresses, with
cupped leaf surfaces grouped around branch tips. Flower petals, centres, stems, and leaves
form connected heads. Actual crown leaves cast and receive shadows; a small transmitted
direct-light term illuminates thin foliage. Growing colours still use the existing clamp.
Tree sway and flower bending are functions of virtual time and seeded phase.

The authored route and its finite planting are specific to this study. It does not implement
the full procedural-world rebuild, tending, export harvest, distance-dependent plant
representations, collision, volumetric shafts, or a hardware quality-tier system. The
shared unbounded terrain remains beyond the planted passage.

## Review, 2026-09-07

Hardware captures use `tools/boot.mjs`'s Apple/Metal adapter assertion, headless Chromium,
DPR 2, live grain, and a pinned seed. `prototype/review.mjs` uses the existing evidence
write guard and refuses an existing destination directory.

Run a scoped review into a **new** directory:

```sh
node --import ./tests/resolve-ts.mjs prototype/review.mjs \
  --out shots/lanes/passage-study/my-review --check
```

Final evidence: [`final-review`](../shots/lanes/passage-study/final-review/).

- [Entry/interface](../shots/lanes/passage-study/final-review/interface.png)
- [Further along the passage](../shots/lanes/passage-study/final-review/canopy.png)
- [Flowers](../shots/lanes/passage-study/final-review/flowers.png)
- [Narrow interface](../shots/lanes/passage-study/final-review/narrow-interface.png)
- [Exact check results](../shots/lanes/passage-study/final-review/review.json)

All **12 scoped checks pass**: path independence; pinned step-count independence; a
nonconstant time response; returning from 240 seconds to dusk; returning to a breeze pose;
byte identity in a second browser process; guided camera movement; pause; resume; restart;
the breeze button; and controls fitting a 390×844 CSS-pixel viewport. No browser page errors
were reported. The screenshots were inspected at desktop and narrow widths. Viewport
emulation is not a physical-phone compatibility or performance result.

The first repeatability run correctly failed: debug setters rendered intermediate states
before the requested time was installed, and the post stack reused that browser frame's
cached scene. Setters now derive state without drawing, matching the existing engine's
protocol. The failure captures remain beside the successful review. Production rendering
was not altered to fix the prototype.

`npm test`: **233/233 pass**. `npm run build`: **pass**, including typecheck and the existing
key-leak gate. A separate Vite build of the prototype entry also passed, output to
`/private/tmp/garden-passage-preview`; its JS was about **261 kB gzip**, plus CSS/fonts.

These checks cover this bounded study, not the production six-fixture determinism suite.
No identity epoch is declared. Walking performance on representative devices, the full
charter/no-rim audit, and a human judgement of the art direction remain necessary before
selecting this as a production direction. The existing production determinism fault noted
in `PAINTERLY-DEPTH.md` is neither fixed nor re-certified here.
