# Painted garden · 7 September 2026

The painted garden replaces the previous renderer at **garden.nemi.studio**. There is one
garden experience: no preview selector or alternate production study. Old prototype URLs
redirect to the garden, and shared links no longer carry the obsolete `vision` flag.

## Changes

- **Painterly depth:** layered pigment, matte lighting, irregular canopy bodies, loose
  surface leaves and hanging sprays restore the study's textured, mystical character.
- **Tree composition:** branching trunks and independently shaped canopy lobes replace
  round clumps. Three substantial entrance trees balance the landmark; a small pink
  blossom tree frames each default new entrance.
- **Movement:** rooted grass sways and seeded petals drift, flutter and hop. Motion follows
  garden time and remains reproducible when time is pinned or rewound.
- **Minimal interface:** the original glass UI remains. Take a walk is available from
  onboarding and the menu; one bottom-bar button pauses/resumes only the guided camera.
  Grass, dusk and chat-driven growth continue while the walk is held.
- **Chat and sharing:** existing schema fields recolour blossom and increase flowering-tree
  abundance. Colour edits preserve geometry and entrance orientation. Existing gardens,
  tending, validation and share encoding keep their established contracts.
- **Drawing machine:** Still PNG, editable Field SVG, geometric Plate SVG and Film WebM
  use the integrated garden. Exports restore the camera, clock and canvas afterward;
  simultaneous producers are prevented. Grove plates include landmark foliage, and grand
  portraits exclude neighbouring bare branches, with a full-grove fallback when absent.
- **Development record:** the two prototype studies, art-direction reports and dedicated
  review tools remain in the repository. Reference images and rendered evidence stay local.

No schema, codec, dependency or backend-route change. The browser/WebGPU support floor is
unchanged. Blossom amount uses seeded abundance, rather than individual-tree placement.

## Validation

- Production build, TypeScript and key-leak checks passed; **241/241 unit tests** passed.
- Feedback revision: **336/336 determinism checks** across six fixtures, **312 reviewed
  frames**, and **6/6 checks** for the corrected grand portrait and its fallback.
- Release default: **63/63 UI, motion, chat, share and export checks** passed. Chat replies
  are controlled fixtures in this test; this does not measure live model interpretation.
- Release default: **56/56 authored determinism checks** passed across process, camera
  path and step count at both dusk endpoints.
- **24/24 release rim frames match the approved painted revision byte for byte.** The
  intentional change from `flowers` is recorded as epoch `painted-garden` under LAWS §17.
- Walking profiles at DPR 2 on Apple/Metal: 599 measured frames each; authored p50/p95
  **8.4/16.7 ms**, maximal **8.3/15.9 ms**. Neither run exceeded 33.3 ms or recorded a long
  task. These short desktop samples do not establish mobile or sustained recording performance.

Film producer coverage remains one second per camera. The historical original-renderer
sparse-meadow failure remains documented; the painted corpus passing does not establish
its root cause. See [the detailed report](PAINTED-GARDEN.md) and
[the baseline record](BASELINE-V2.md). Release evidence: `shots/lanes/painted-release/`.

## Production verification

Implementation commit **`271c6fd`** was pushed to GitHub `main` and deployed by Vercel on
7 September. The public domain passed entry, default blossom, walk-only pause, real chat
recolouring to white, seed preservation, shared-link reload, PNG and Plate SVG downloads,
and restoration of the live canvas after exports. No browser errors were recorded.

The release smoke found that Vercel's prototype wildcard did not cover a trailing slash.
The follow-up routing rule explicitly covers those old study addresses as well. This
changes routing only; the tested garden bundle is unchanged. Evidence:
`shots/lanes/painted-release/production-verified/` (including the initial routing failure).
