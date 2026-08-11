# LOOK — the v2 charter

v2's thesis: **REAL LIGHT, UNREAL GARDEN.** Physically-grounded behaviour (atmosphere,
distance, light on slopes); authored, mark-based substance. The realism lives in the
physics, never the materials.

Six principles, extracted from `refs/v2/` and confirmed 08-02. Where a principle has a
measurable signature, the numbers below it come from
[`refs/v2/SIGNATURES.md`](refs/v2/SIGNATURES.md) (the five references) set against the v1
render baseline ([`BASELINE.md`](BASELINE.md)) — the gap is the brief.

## 1. THE WITNESS

Scale is a relationship between the landscape and someone small inside it. In first
person, the player is the figure. Every composition must work with a witness at ground
level.

> **In the refs:** four of the five place a tiny human (or a cat) at ground — the two
> seated figures under the canopy (01), the lone walker on the avenue (03), the cyclists
> (04), the single figure climbing toward the light (05). The witness is never incidental;
> it is the device that makes the vault read as vast. A composition with no witness has no
> scale.

## 2. THE VAULT

Scale lives overhead and along, not outward. The garden closes over you. The camera lives
inside, looking up and along — never down at a tabletop.

> **In the refs:** the canopy fills the upper frame (01), the tree avenue converges both
> overhead and down its length (03), the trunks tower past the top edge (04), the starfield
> curls into a vault overhead (05). **Measured:** region medians (upper/middle/lower third)
> swing enormously between refs — bright lawn low in 01 (210), brightening with depth in 03,
> dark overhead in 05 — because the light is *compositional*, not a fixed overhead source.
> There is no single "sky band / ground band" formula to reproduce; there is a volume you
> are inside. (Contrast v1, whose region profile is a near-fixed dark-top / lit-middle
> stage: up/mid/low ≈ 10/25/21.)

## 3. THE LIGHT POLE

One luminous destination at depth per scene. Light has direction and pull; boundlessness
is aimed, not empty. The far light is what you walk toward.

> **Measured — the sharpest signature in the corpus.** Every reference carries a confident
> bright pole: **bright-pole spread (p99−p50) ≥ 122 for all five** (min 122, median 131,
> max 190), and every ref reaches **p99 ≥ 195** — a near-white destination somewhere in
> frame. The pure case is 02, a dark garden built entirely around one glowing doorway
> (spread 176). The v1 baseline has no such pole: bright-spread median **39**, p99 median
> **56** (mid-grey). v2 owes every scene a luminous elsewhere.

## 4. NO RIM

Distance dissolves, never terminates. Admissible dissolution mechanisms (per the refs):
atmospheric haze, dark murk, canopy closure, starfield wrapping to ground. A visible world
edge is a bug at charter level.

> **In the refs:** haze eats the far trunks (04), blue atmospheric depth swallows the
> avenue's end (03), dark water-murk closes the garden (02), the starfield simply wraps past
> the ground with no horizon line (05). None shows a floor that stops. **Measured:**
> highlights essentially never clip (clip-wht ≈ 0.00%) and only the starfield void clips
> black at all (3.92%; the rest ≈ 0) — the edge is dissolved in *value and atmosphere*, not
> drawn and not crushed. v1's disc-into-void is exactly the terminating rim this forbids.

## 5. ONE SUBSTANCE

Ground and sky share particulate marks. From grass fleck to star, one language. The horizon
is not a seam. (Direct continuation of v1's deepest law: the unit of the image is the mark.)

> **In the refs:** 01 is a single stippled foliage field top to bottom; 05 is the purest
> statement — the *same* particulate substance is stars in the sky and flecks on the
> ground, so there is no horizon seam at all, only one continuous field curling through the
> frame. This is the one law v2 inherits from v1 wholesale and pushes further: v1 already
> proved the mark is the unit (the floor fleck lattice and the star shell are one idea); v2
> removes the seam between them.

## 6. LUMINOUS DARKNESS

Deep palette with real mid-tone mass and a confident bright pole. v1's near-black values
were compensating for missing atmosphere and scale; v2 does not inherit them.

> **Measured — the headline gap.** The refs carry **44.8% mid-tone mass** on average
> (four of five at 45–59%; even the deep-night starfield holds 16%). The v1 baseline carries
> **2.1%** — v1 renders live almost entirely below luma 64, in the shadow toe. That ~20×
> difference is the single most actionable divergence in the corpus. Crucially, *neither*
> corpus clips its blacks — so v1's darkness is a **placement**, not a crush, and it is that
> placement v2 abandons. The proof that deep is still allowed is ref 05: it shares v1's dark
> palette (p50 18) yet earns it with the *widest* bright pole of all five (spread 190). Deep
> is fine; **flat-and-dark is not**. Move the mass into the mid-tones; give the dark a pole.

---

## Carried over from v1, unchanged

The mark language; the authored-colour clamp as contract; deterministic `rngFor` + suffix
streams; byte-identity by construction; validation as trust boundary; one `srgbToLinear`
per shader seam; prose/engine anti-drift laws.

## Explicitly NOT carried over

The clearing/stage model (lit disc in darkness); the v1 value structure; the fixed overhead
camera as the primary view.

---

## Measured signatures (full table)

Rec.709 luma on sRGB bytes, via `tools/levels-image.mjs` (2026-08-02). Directional targets,
not gates — the refs are paintings/composites with different exposure conventions; read the
*shape*, note the outliers. Full analysis in [`refs/v2/SIGNATURES.md`](refs/v2/SIGNATURES.md).

| corpus / image | p1/p50/p99 | midtone% | bright-spread | clip blk/wht | region up/mid/low | sat mean/p95 |
|---|---|---|---|---|---|---|
| **v2 ref 01** (vaulting canopy) | 13/126/248 | 44.9 | 122 | 0.00/0.00 | 68/102/210 | 0.565/1.000 |
| **v2 ref 02** (luminous doorway) | 11/66/242 | 50.3 | 176 | 0.00/0.00 | 108/67/40 | 0.473/0.910 |
| **v2 ref 03** (the avenue) | 6/68/195 | 53.8 | 127 | 0.03/0.00 | 55/69/80 | 0.440/0.710 |
| **v2 ref 04** (misted forest) | 12/105/236 | 59.0 | 131 | 0.01/0.00 | 83/128/123 | 0.575/0.953 |
| **v2 ref 05** (starfield vault) | 0/18/208 | 16.0 | 190 | 3.92/0.01 | 16/47/9 | 0.568/1.000 |
| **v2 references — mean** | 8/77/226 | **44.8** | **149** | 0.79/0.00 | 66/83/92 | 0.524/0.915 |
| **v1 baseline — mean (12 shots)** | 4/21/63 | **2.1** | **42** | 0.01/0.00 | 10/25/21 | 0.326/0.672 |

The two mean rows are the charter in one line: v2 moves the median light up (**p50 21→77**),
fills the mid-tones (**2.1%→44.8%**), and roughly triples the bright pole (**42→149**), while
keeping blacks placed rather than crushed.
