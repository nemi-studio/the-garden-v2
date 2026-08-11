# SIGNATURES — v2 reference corpus, measured

The five images in this folder are v2's calibration corpus. This file measures them with
the same yardstick as the v1 render captures (`tools/levels.mjs` /
`tools/levels-image.mjs`, Rec.709 luma on sRGB bytes), so the **histogram gap** between
where v2 wants to live and where v1 actually lives is a number, not a vibe.

**These are directional targets, not gates.** The refs are paintings and composites with
different exposure conventions — a daylit canopy (01) and a deep-night starfield (05)
should *not* be averaged into one "correct" exposure. Per-ref outliers are called out
below rather than smoothed away. What matters is the **shape** they agree on.

Measured 2026-08-02. Reproduce: `node tools/levels-image.mjs refs/v2 --label "v2 references"`.

## The five references

| image | dims | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | region up/mid/low | sat mean/p95 |
|---|---|---|---|---|---|---|---|
| 01.jpg | 736×976 | 13/126/248 | 44.9 | 122 | 0.00/0.00 | 68/102/210 | 0.565/1.000 |
| 02.jpg | 480×574 | 11/66/242 | 50.3 | 176 | 0.00/0.00 | 108/67/40 | 0.473/0.910 |
| 03.jpg | 736×920 | 6/68/195 | 53.8 | 127 | 0.03/0.00 | 55/69/80 | 0.440/0.710 |
| 04.jpg | 736×972 | 12/105/236 | 59.0 | 131 | 0.01/0.00 | 83/128/123 | 0.575/0.953 |
| 05.webp | 1148×1950 | 0/18/208 | 16.0 | 190 | 3.92/0.01 | 16/47/9 | 0.568/1.000 |
| **mean** | — | 8/77/226 | 44.8 | 149 | 0.79/0.00 | 66/83/92 | 0.524/0.915 |

(luma 0–255; midtone% = pixels in 0.25–0.75; bright-spread = p99−p50; region = median luma of
upper/middle/lower third.)

### What each one is, and its outlier trait

- **01 — the vaulting canopy** (WITNESS · VAULT · ONE SUBSTANCE). Two tiny figures at
  ground under a stippled canopy that fills the whole upper frame; a mark-for-mark foliage
  field. *Outlier:* the brightest, highest-key ref (p50 126, lower-third 210 — a sunlit
  lawn). Its absolute brightness is a daylight-painting convention, not a target; its
  **44.9% mid-tone mass and near-white bright pole** are.
- **02 — the luminous doorway** (LIGHT POLE · LUMINOUS DARKNESS). A dark teal formal garden
  mirrored in still water, built entirely around one pale-gold glowing portal at depth.
  *Outlier:* the **widest bright-spread of the painting set (176)** — a dark frame that
  earns its darkness with a single fierce luminous destination.
- **03 — the avenue** (VAULT · LIGHT POLE · WITNESS · NO RIM). Colossal trees converging
  overhead *and* along toward a bright horizon at the tunnel's end; a lone figure on the
  path, houses for scale; distance dissolves into blue atmospheric depth. *Typical:* sits
  closest to the corpus centre (p50 68, midtone 53.8%).
- **04 — the misted forest** (WITNESS · NO RIM). Cyclists, a walker, a cat at ground; tall
  trunks; a soft bright pole diffusing through haze that dissolves the far trees. *Outlier:*
  the **most mid-tone-massive (59.0%)** and the most evenly lit — pure atmospheric
  dissolution, no hard shadow.
- **05 — the starfield vault** (ONE SUBSTANCE · LIGHT POLE · NO RIM · LUMINOUS DARKNESS).
  Stars wrap from sky down across the ground as one particulate substance — the horizon is
  not a seam — swirling toward a golden light-pole, one tiny witness walking to it.
  *Outlier:* the **only dark ref** (p50 18, midtone 16%, 3.92% black — the void). It is the
  proof that darkness is admissible **when it keeps a real bright pole** — its bright-spread
  190 is the *widest of all five*, and its mid-band still holds 16% mid-tone.

## What the five agree on (the commonality)

Despite wildly different exposure conventions, the corpus is unanimous on shape:

1. **Real mid-tone mass.** Four of five sit at **45–59% mid-tone**; even the deep-night
   starfield holds 16%. The image lives in the middle of the range, not the shadow toe.
2. **A confident bright pole, always.** `bright-spread ≥ 122` for **every** ref (min 122,
   median 131, max 190), and every ref reaches `p99 ≥ 195` — a near-white luminous
   destination somewhere in frame. Boundlessness is *aimed at a light*, never empty.
3. **Placed, not clipped.** Highlights essentially never blow (clip-wht ≈ 0.00%) and only
   the starfield's void clips black at all (3.92%; the other four ≈ 0). The darkness is a
   *placement* of values, not a crushed toe.
4. **Saturated but not garish** (sat-mean 0.44–0.58). Colour carries the substance; it
   isn't pushed to neon.
5. **Composition owns the light, not a fixed stage.** Region medians (up/mid/low) swing
   hugely by picture — bright lawn low in 01, brightening-with-depth in 03, dark-all-over
   in 05. There is **no fixed "dark sky over lit disc" formula**; the light is wherever the
   pole is.

## The gap — v2 refs vs the v1 baseline

The v1 render baseline (12 captures, full table in [`../../BASELINE.md`](../../BASELINE.md);
reproduce with `node tools/levels-image.mjs shots/baseline --label "v1 baseline"`) aggregates to:

| corpus | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | region up/mid/low | sat mean/p95 |
|---|---|---|---|---|---|---|
| **v2 references (mean)** | 8 / 77 / 226 | **44.8** | **149** | 0.79 / 0.00 | 66 / 83 / 92 | 0.524 / 0.915 |
| **v1 baseline (mean)** | 4 / 21 / 63 | **2.1** | **42** | 0.01 / 0.00 | 10 / 25 / 21 | 0.326 / 0.672 |
| **range, v2 refs** | p50 18–126 | 16.0–59.0 | 122–190 | — | — | 0.44–0.58 |
| **range, v1 baseline** | p50 7–32 | 0.0–13.7 | 16–70 | — | — | 0.14–0.65 |

Reading the gap:

- **Mid-tone mass is the headline: 44.8% vs 2.1% — a ~20× difference.** v1 renders live
  almost entirely below luma 64; the refs live in the middle. This is the single largest,
  most actionable divergence.
- **The bright pole is ~3.5× wider** (149 vs 42) and reaches far higher (ref p99 median
  236 ≈ near-white; v1 p99 median 56 ≈ mid-grey). v1 has no luminous destination; the
  refs are built around one.
- **Neither corpus clips** — so v1's darkness is not a crush artefact, it is a *choice of
  placement*. That is precisely the choice v2 abandons: v1's near-black values were
  compensating for missing atmosphere and scale, not depicting them.
- Even the **most v1-like ref (05, the starfield)** — the one that shares v1's deep palette
  — still carries a bright-spread of 190 (wider than *any* v1 shot) and a real p99 of 208.
  Deep is allowed; *flat-and-dark* is not.

The target is not "make it brighter." It is **move the mass into the mid-tones and give
every scene a luminous pole**, while keeping darkness as an earned, atmospheric place — not
the whole tonal home. See [`../../LOOK.md`](../../LOOK.md) principle 6.
