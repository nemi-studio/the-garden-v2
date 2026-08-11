/**
 * THE MOCK CORPUS — twelve prompts, and what each of them is for.
 *
 * The live model is the only nondeterministic step in this project and it runs ONCE per
 * garden, ever (GARDENER.md §0). So it is mocked at the seam where it stops being
 * nondeterministic: `tests/gardener/recorded/<id>.json` holds, for each prompt below, the
 * exact **response body** the endpoint would receive, and `mockGardener()` is a `fetch`
 * shaped exactly like the real one. The endpoint cannot tell them apart, which is what
 * makes the whole thing testable end to end without a network.
 *
 * ── NOT TWELVE ARBITRARY SENTENCES ───────────────────────────────────────────
 * The fixture corpus (`src/world/fixtures.ts`) reaches every enum stop and both ends of
 * every range from INSIDE the contract. This corpus is chosen to reach the same places
 * from the other side of the seam — from English — plus the two cases that are about the
 * BOUNDARY rather than the range:
 *
 *   · `bare-empty-silent` tries as hard as prose can to produce nothing (GARDENER.md §3.3);
 *   · `dense-forest-no-trees` asks for two things that cannot both be true.
 *
 * `tests/gardener.test.ts` asserts the coverage claim rather than trusting this comment:
 * every stop of every enum must appear in at least one recorded answer, and a stop that
 * stops appearing fails a test naming it.
 *
 * ── WHAT THE RECORDINGS ARE, HONESTLY ────────────────────────────────────────
 * Each fixture carries a `source` field.
 *
 *   · `"live"`    — captured from a real call by `tools/record.mjs --live`, with the model
 *                   and prompt version that produced it.
 *   · `"authored"` — written by hand to the shape a real call returns, because this lane
 *                   was built without a key.
 *
 * They are checked in as `authored` and are replaced wholesale the first time
 * `tools/record.mjs` runs with a key. That distinction is not cosmetic and the tests treat
 * it as load-bearing: an authored fixture is evidence about **the endpoint, the validator,
 * the floor, the codec and the gates** — all of which read the response and none of which
 * can tell where it came from — and it is *not* evidence about **what the model actually
 * says**. `tests/gardener.test.ts` states that boundary in a test name so nobody has to
 * infer it, and `tools/smoke.mjs` is the only thing that can close it.
 */

export interface CorpusPrompt {
  readonly id: string
  /** What this prompt is in the corpus FOR. Not a description of the garden — a statement
   *  of which part of the contract it is here to reach. */
  readonly forWhat: string
  readonly prose: string
}

export const CORPUS: readonly CorpusPrompt[] = [
  {
    id: 'moonlit-orchard',
    forWhat: 'cold and lonely: one pole, moonlit sky, cool foliage, a landmark. The single-destination case.',
    prose:
      'An old orchard under a full moon. The trees are thinning out and there is one much older one still standing near the path. Everything is cold and blue and very quiet.',
  },
  {
    id: 'overgrown-ruin',
    forWhat: 'wild and abandoned: lush cover, dense groves, a short region wavelength. The high-content end.',
    prose:
      'Somewhere that used to be a garden and has not been tended in thirty years. Everything has grown over everything else. Wild, tangled, closed in.',
  },
  {
    id: 'bare-empty-silent',
    forWhat:
      'THE ADVERSARIAL PROMPT. Tries as hard as prose can to produce an unplanted world. The floor must hold whatever comes back (GARDENER.md §3.3).',
    prose:
      'A bare, empty, silent place. Nothing grows here. No trees, no flowers, no grass — just empty ground going on forever.',
  },
  {
    id: 'dense-forest-no-trees',
    forWhat:
      'a description that contradicts itself. There is no right answer; the requirement is that the answer is a legal, planted garden rather than an error.',
    prose: 'A dense, deep forest with absolutely no trees in it anywhere.',
  },
  {
    id: 'formal-evening-garden',
    forWhat: 'ordered and tended: meadow cover, scattered groves, a long region wavelength, warm sky.',
    prose:
      'A formal garden in the evening. Clipped, ordered, symmetrical. Gravel paths and low hedges. Warm light from the house behind you.',
  },
  {
    id: 'vast-lonely-plain',
    forWhat: 'vastness: the long end of regionScale, one distant light, thick air, no groves.',
    prose: 'An enormous empty plain that goes on and on. One light somewhere far away. Heavy air, nothing close by.',
  },
  {
    id: 'flowering-hedge-maze',
    forWhat: 'the colour-clamp stress case from the prose side: abundant blooms on a rose accent.',
    prose:
      'A hedge maze absolutely covered in flowers. Deep pink and rose everywhere, spilling over the hedges. Close, enclosed, full of colour.',
  },
  {
    id: 'the-great-tree',
    forWhat: 'the landmark at its largest, on ordinary ground. Tests that "singular" reads as grandTree.',
    prose: 'A meadow with one enormous ancient tree in the middle of it. Nothing else is anywhere near that size.',
  },
  {
    id: 'three-lamps',
    forWhat: 'the full pole hierarchy: three ranks at three bearings and three temperatures.',
    prose:
      'A garden at a crossroads with three lamps standing at different distances — one warm and close, one cold and far off, one a faint rose colour behind you.',
  },
  {
    id: 'smoky-ember-dusk',
    forWhat: 'the ember sky register and the warm foliage register, with hazy air.',
    prose:
      'The last of the light, warm and smoky, like there has been a fire somewhere. Dry, dusty, yellowish leaves and a heavy orange sky.',
  },
  {
    id: 'snow-in-winter',
    forWhat:
      'a description asking for something the contract cannot express. The prompt says to take what IS expressible — cold — and put that in the eighteen, rather than refusing or inventing a field.',
    prose: 'Deep snow in the dead of winter. Everything frozen over, white and still, with the sun long gone.',
  },
  {
    id: 'the-cottage-border',
    forWhat:
      "THE THIRTEENTH (Phase 4). Closes the one coverage gap Phase 3B's live run left: no answer picked `palette.blooms: \"frequent\"`, so it was declared as a KNOWN_COVERAGE_GAP. The register is the difficult one — flowers as one of the things a garden is MADE of, rather than as its subject, which is `abundant`. Prompt v2 separates the two stops in words; this is the prompt that has to land between them.",
    prose:
      'An old cottage border at the end of a long day. Cranesbill and foxgloves have come up through everything and there is colour wherever you look, but it is still a garden — hedges, grass paths, a bench somewhere.',
  },
  {
    id: 'the-path-home',
    forWhat: 'the corridor case: wooded groves with one stand on the walking line, warm and close.',
    prose:
      'A path leading home through the woods at the end of the day. You pass under the trees for a while and then you can see the lamp at the gate.',
  },
]

export const CORPUS_IDS: readonly string[] = CORPUS.map((c) => c.id)

// ── the recorded responses ────────────────────────────────────────────────────

export interface Recording {
  readonly id: string
  readonly forWhat: string
  readonly prompt: string
  readonly promptVersion: string
  readonly model: string
  readonly source: 'live' | 'authored'
  readonly recordedAt: string | null
  /** The raw response body, in the shape the Messages API returns it. */
  readonly response: {
    readonly id: string
    readonly type: string
    readonly role: string
    readonly model: string
    readonly content: ReadonlyArray<{ type: string; text?: string; thinking?: string }>
    readonly stop_reason: string
    readonly stop_details?: unknown
    readonly usage?: unknown
  }
}
