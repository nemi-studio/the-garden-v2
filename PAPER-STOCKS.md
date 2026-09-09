# Paper stocks · 9 September 2026

The five named stocks form one edition across Still, Plate and Field. The viewer opens
on Cream and remembers its selection while moving between prints and reopening the viewer.
Film retains the live garden's colours and the existing recorder. No new world schema field,
share version, gardener instruction, world palette or render mode is introduced.

| Stock | Paper | Ink | Measured contrast |
|---|---|---|---:|
| Cream | #F0EEE5 | #1b2430 | 13.47:1 |
| Sand | #D3C494 | #1b2430 | 9.01:1 |
| Terracotta | #9D513C | #F0EEE5 | 4.91:1 |
| Deep blue | #0F3A55 | #F0EEE5 | 10.28:1 |
| Ink | #1A1A1A | #F0EEE5 | 14.97:1 |

## Contract

`src/export/stocks.ts` owns names, pairs and the **4.5:1** minimum. It uses linearised
sRGB relative luminance. This is the contrast of the solid ink and paper; antialiasing,
continuous tone and sparse dot coverage necessarily blend them and are not falsely claimed
to have the same per-pixel contrast. All text, contours and the scale bar use full ink.
The production build calls `tools/stock-contrast.mjs` before bundling. Its negative control
uses identical ink and paper (1:1), exits 1 and is asserted by `tests/stocks.test.ts`.

All printed colours, including the optional appended timestamp/colophon, use the pair.
No visible text is added by default. Still converts the captured view to continuous ink
coverage, using the same light-carries-ink polarity as Field. Its capture, grain and
resolution path is retained; Film remains in colour. Plate remains the CPU drawing;
Field remains one independently editable circle per dot, with the same positions, radii,
order and adaptive tonal response. The removed Field-only ink control is replaced by the
single named stock selector. There is no colour picker.

PNG embeds a standard tEXt `Garden edition` chunk with a validated CRC; SVG embeds
`<metadata>`. Both record stock name, edition id and exact pair. Every print filename
includes the edition id. Download keeps the exact bytes shown in the viewer. The stock
control shares the renderer lock; closing or changing the edition cannot display a stale
in-flight result. The interface itself stays on the existing paper tokens.

The historical `PLOTTER` paper/ink anchors are retained for the live renderer, explicitly
separate from export stocks, so changing Cream to the requested #F0EEE5 does not recolour
the garden. This release keeps world epoch `drawn-night-paper-v3`.

## Evidence

`shots/lanes/night-paper-release/stocks-final/five-stocks-sheet.png` is the requested
single sheet: the same authored garden at t=0, all three prints, all five stocks. Original
PNG/SVG files, including timestamped versions, fine/medium/coarse Fields and the whole-garden
hatched Plate, are beside it. The agent inspected the sheet and actual source frame.

- **261/261 stock-contract checks:** named pair throughout, metadata and filename, no text
  unless requested, exact dimensions, capture state restored, editable circles, unchanged
  vector geometry/counts/weights across all five stocks, and Plate budgets.
- **Additional repeated-capture probe: 4/5**, so the combined tool reports **265/266 and
  exits red**. Terracotta's independently captured timestamp pair differs at one pixel,
  (2846,1070), maxΔ1, authored entry t=0, scale 2, 5120×3200. Both PNGs and the signature
  remain. This is not classified, fixed, tolerated away or represented as a clean
  deterministic capture. The first audit also recorded Sand at 3 pixels, maxΔ1,
  bounds (780,1423)–(796,1438), at the same fixture/time/size. Do not conflate either
  with a proven cause for the carried maximal-canopy fault.
- The first audit caught Plate reporting JavaScript string length as bytes (11-byte
  discrepancy in the unstamped grand study). The producer now reports the actual Blob's
  UTF-8 byte size. Drawn geometry is unchanged. `stocks-01/` is retained; the final run
  followed that concrete correction, not a retry to make the raster comparison agree.
- No frame replay, reused raster, capture substitution or relaxed assertion is used.
- Build/types/key-leak pass; unit **252/252** including contrast rejection, PNG metadata
  and raster pair tests. Compiled viewer **24/24**, including each named stop, a shared
  edition across formats, viewed/downloaded byte identity, lifecycle and mobile checks.
  `viewer-compiled/` is the completed run. The preceding dev run was interrupted by an
  HTML live reload during the Open Graph update; its partial results are retained.

The combined print script remains red because its extra cross-capture comparison is
strict. The named-stock feature does not claim to repair renderer repeatability. That
open gate travels with the explicitly carried determinism fault in the release record.

## Live

Source `0e21dd7` is deployed to https://garden.nemi.studio. Production offers all five
stocks and a single shared selection; actual Terracotta Still/Plate/Field downloads match
their viewed bytes and record the stock in both metadata and filename. Live verification
and the complete release record are in BASELINE-V2.md. The comparison sheet is local review
material, not a new user-facing render mode.
