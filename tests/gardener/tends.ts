/**
 * THE TEND CORPUS — twelve sentences said to a garden, and what each of them is FOR.
 *
 * The generation corpus (`corpus.ts`) asks: *does a description become a garden?* This one
 * asks the question Phase 4 exists for: **does a sentence change the right part of a garden
 * and nothing else?**
 *
 * ── EVERY ENTRY CARRIES ITS OWN ASSERTION ────────────────────────────────────
 * Not a description of the expected garden — a statement about which FIELDS the utterance
 * is about:
 *
 *   · `mustChange` — paths the revision has to move, or it did not answer the sentence.
 *   · `mayChange`  — the paths it is ALLOWED to move. Anything outside this set fails, by
 *                    name, with the sentence quoted. This is the minimal-diff law as a
 *                    gate: *"more blooms" must not touch the trees.*
 *
 * `title` and `note` are outside both sets and are asserted separately — the gardener is
 * told to keep the note as the sentence that last shaped the garden, so a note that moves
 * is the system working rather than a field being disturbed.
 *
 * ── WHY THE ASSERTION IS ON THE DIFF AND NOT ON THE PATCH ────────────────────
 * A model that re-sends `species.trees: 1` when it was already 1 has not moved the trees,
 * and a gate reading the patch would fail it for a courtesy. A model that sends
 * `species.trees: 0.9` when the sentence was about flowers HAS moved them. Only the diff
 * between the garden that went in and the garden that came out can tell those apart, which
 * is why `diffFields` exists and why `changed` is on the endpoint's response.
 *
 * ── THE TWO THAT ARE ABOUT THE BOUNDARY RATHER THAN THE RANGE ────────────────
 *   · `nothing-to-do` — a sentence that asks for nothing. The garden must not be re-read.
 *   · `emptier` → `emptier-again` — THE REPEAT. An already-extreme garden told twice to go
 *     further. It must move twice, and it must not re-propose the out-of-range value the
 *     floor already refused once (TENDING.md §6). This is the one failure mode that only a
 *     tending lane can have.
 */

/** Where a tend starts from: a recorded generation garden, or the result of another tend. */
export type TendBase = { readonly garden: string } | { readonly tend: string }

export interface TendPrompt {
  readonly id: string
  readonly base: TendBase
  /** What this pair is in the corpus FOR — which part of the contract it reaches. */
  readonly forWhat: string
  /** The sentence, as someone standing in the garden would say it. */
  readonly said: string
  /** Paths the revision MUST move. */
  readonly mustChange: readonly string[]
  /** Paths the revision MAY move. A path outside this set is a failure. */
  readonly mayChange: readonly string[]
}

const POLES = [
  'poles.count',
  'poles[0].bearing',
  'poles[0].temperature',
  'poles[1].bearing',
  'poles[1].temperature',
  'poles[2].bearing',
  'poles[2].temperature',
]

export const TENDS: readonly TendPrompt[] = [
  {
    id: 'more-blooms',
    base: { garden: 'the-path-home' },
    forWhat:
      'THE CANONICAL MINIMAL DIFF. "More blooms" must not touch the trees. If one assertion in this file survives, it is this one.',
    said: 'More flowers.',
    mustChange: ['species.blooms'],
    mayChange: ['species.blooms', 'palette.blooms'],
  },
  {
    id: 'mistier',
    base: { garden: 'formal-evening-garden' },
    forWhat:
      'THE UNIFORM-ONLY REVISION. One field, and it is one the engine can transition with no tile rebuilt at all (TENDING.md §4.7). The tightest allowed set in the corpus.',
    said: 'Mistier.',
    mustChange: ['mood.air'],
    mayChange: ['mood.air'],
  },
  {
    id: 'light-behind',
    base: { garden: 'moonlit-orchard' },
    forWhat:
      'a bearing change on the destination — the discrete pole revision, which the transition choreographs as a light going out and another kindling rather than as a light travelling.',
    said: 'Put the light behind me.',
    mustChange: ['poles[0].bearing'],
    mayChange: POLES,
  },
  {
    id: 'one-light',
    base: { garden: 'three-lamps' },
    forWhat: 'the pole COUNT falling — three ranks to one. Two lights must go out and the destination must stay.',
    said: 'Just one light. Take the others away.',
    mustChange: ['poles.count'],
    mayChange: POLES,
  },
  {
    id: 'colder',
    base: { garden: 'the-path-home' },
    forWhat:
      'a MOOD word rather than a field word. "Colder" is about sky, foliage and light temperature, and about nothing that grows.',
    said: 'Colder.',
    mustChange: [],
    mayChange: ['mood.sky', 'mood.air', 'palette.register', 'palette.accent', ...POLES],
  },
  {
    id: 'wilder',
    base: { garden: 'formal-evening-garden' },
    forWhat:
      'a sentence that IS about the whole garden. The test is not that few fields move — it is that every field that moves is one you could point at the words for.',
    said: 'Let it grow wilder.',
    mustChange: [],
    mayChange: [
      'ground.cover',
      'ground.regionScale',
      'species.grass',
      'species.tufts',
      'species.trees',
      'species.blooms',
      'groves.character',
      'groves.scale',
      'groves.corridor',
      // WIDENED 2026-08-19, and the re-record at prompt 4.3 is what asked the question.
      //
      // "Wilder" licenses BOTH HALVES OF THE WORD. `species.blooms` is how many bloom
      // patches there are and this is how much of the anchor table their hues own — a formal
      // parterre going over grows more flowers AND reads more flowery, and this list already
      // admitted the first. Admitting one and refusing the other was drawing a line inside a
      // single word.
      //
      // The test for this row is its own `forWhat`: not that few fields move, but that every
      // field that moves is one you could point at the words for. You can point at "wilder"
      // for this one. See DECISIONS, 2026-08-19.
      'palette.blooms',
    ],
  },
  {
    id: 'take-the-trees',
    base: { garden: 'overgrown-ruin' },
    forWhat:
      'a REMOVAL, and the floor case that comes with it: taking every tree out means something else must stand (floor rule 3), so `species.tufts` moving here is the floor and not the gardener.',
    said: 'Take the trees away.',
    mustChange: [],
    mayChange: ['species.trees', 'species.tufts', 'groves.character', 'groves.corridor', 'grandTree.present', 'grandTree.stature'],
  },
  {
    id: 'great-tree',
    base: { garden: 'vast-lonely-plain' },
    forWhat:
      'the landmark ARRIVING in a world that had none — the one revision that adds an object rather than changing an acceptance, and therefore the one the transition has to grow rather than fade in.',
    said: 'There should be one enormous old tree, right in the middle of it.',
    mustChange: ['grandTree.present'],
    mayChange: ['grandTree.present', 'grandTree.stature', 'groves.corridor'],
  },
  {
    id: 'lose-the-tree',
    base: { garden: 'the-great-tree' },
    forWhat: 'the landmark LEAVING — the same revision from the other side, so the settle is exercised as well as the growth.',
    said: 'The big tree should not be there.',
    mustChange: ['grandTree.present'],
    mayChange: ['grandTree.present', 'grandTree.stature'],
  },
  {
    id: 'quieter-colour',
    base: { garden: 'flowering-hedge-maze' },
    forWhat:
      'the PALETTE-ONLY revision: every mark in the world becomes a new colour and not one of them moves. The transition path where nothing grows and nothing settles.',
    said: 'Less colour. More green.',
    mustChange: [],
    /**
     * `species.grass` is here because the live answer put it here, and because the answer is
     * right. "More green" reads as *the foliage register* to whoever wrote this entry and as
     * *more green things* to the gardener, and the prompt's own test for a legitimate move —
     * *could you say which words moved it* — passes on the second reading as well as the
     * first.
     *
     * Recorded rather than quietly widened: this is Phase 3B's finding met from the other
     * side. An authored corpus lets you OVER-ASSERT, and the over-assertion is invisible
     * until something else answers. The canonical case is `more-blooms`, and it is the one
     * that would matter if this were laxity — "more flowers" still may not touch the trees.
     */
    mayChange: ['palette.register', 'palette.accent', 'palette.blooms', 'species.blooms', 'species.grass'],
  },
  {
    id: 'turning',
    base: { garden: 'moonlit-orchard' },
    forWhat:
      'THE STOP THAT WAS ADDED BECAUSE A VISITOR COULD NOT REACH IT. `palette.register` was always the right field for a sentence about the colour of leaves and the gardener always found it; until `golden` there was nowhere warm in the table to land, so "make the trees golden" returned a slightly yellower green. This is the end-to-end proof that the fifth stop is reachable BY PROSE and not merely by a reach test — and it is a tend rather than a description because that is the gesture the finding came from: somebody standing in a garden, asking it to turn.',
    said: 'Let the leaves turn — I want it to be autumn.',
    mustChange: ['palette.register'],
    /**
     * The sky and the air are here because autumn is a reading of the whole evening and not
     * only of the leaves, and because the live answer to the same sentence on the entry garden
     * moved both. `palette.accent` likewise: the model's instinct is to warm the accent when it
     * warms the register, and the prompt's own test — *could you say which words moved it* —
     * passes on "autumn".
     *
     * `species.*` and `groves.*` are NOT here, and that is the assertion. A sentence about the
     * colour of leaves must not thin the trees.
     */
    mayChange: ['palette.register', 'palette.accent', 'palette.blooms', 'palette.bloomColour', 'mood.air', 'mood.sky'],
  },
  {
    id: 'purple',
    base: { garden: 'the-path-home' },
    forWhat:
      "THE SENTENCE THE RANGE LANE WAS OPENED BY. `palette.register` was the right field and the gardener always found it; with four greens and a gold in the table the nearest stop to purple was a BLUE-GREEN, and the live answer moved 28° of anchor hue — a green garden that stayed green while reporting a change. Calvin's report and the gate were both correct at the same time, which is the whole finding. `plum` is where it lands now, and the reply says so in a clause because landing next door silently is the other half of the same failure.",
    said: 'Purple trees.',
    mustChange: ['palette.register'],
    /** Same shape as `turning`'s, and the same assertion inside it: `species.*` and `groves.*`
     *  are absent, because a sentence about the colour of leaves must not thin the trees. */
    mayChange: ['palette.register', 'palette.accent', 'palette.blooms', 'palette.bloomColour', 'mood.air', 'mood.sky'],
  },
  {
    id: 'deeper-copper',
    base: { tend: 'turning' },
    forWhat:
      'THE SECOND SENTENCE, which is the only reason `copper` exists. `golden` already answers "copper and rust" on the first ask — so this is a garden that has ALREADY turned, told to go further, and before this lane there was nowhere warmer to go and the honest answer was no answer. It is the repeat case TENDING.md §6 is about, pointed at the colour table instead of at the wavelength: said twice, the garden must move twice.',
    said: 'Deeper — more copper than gold.',
    mustChange: ['palette.register'],
    mayChange: ['palette.register', 'palette.accent', 'palette.blooms', 'palette.bloomColour', 'mood.sky'],
  },
  {
    id: 'bluer',
    base: { garden: 'moonlit-orchard' },
    forWhat:
      'the cold end, and the smallest move in the whole before-measurement: "Blue trees." landed on `blue-green` 17° from where it started, because `blue-green`\'s dominant anchor is 186° — a cyan. `dusk-blue` is a true blue and shares 212° with its neighbour, so this also checks that the two read as ADJACENT rather than as a jump.',
    said: 'Make the leaves blue.',
    mustChange: ['palette.register'],
    mayChange: ['palette.register', 'palette.accent', 'palette.blooms', 'palette.bloomColour', 'mood.air', 'mood.sky'],
  },
  {
    id: 'lavender',
    base: { garden: 'the-cottage-border' },
    forWhat:
      'the same gap one field down. `bloomColour` had white, pink, gold and sage and nothing between 108° and 348°, so "Lavender flowers." answered `dusty-pink` — pink, for the commonest flower colour in any garden anybody has stood in. It is said to the corpus\'s flower garden because that is where somebody would say it.',
    said: 'Lavender flowers.',
    mustChange: ['palette.bloomColour'],
    mayChange: ['palette.bloomColour', 'palette.accent', 'palette.blooms', 'species.blooms'],
  },
  {
    id: 'blossom',
    /**
     * SAID TO A GARDEN WHOSE FLOWERS ARE NOT ALREADY WHITE, and the first base was wrong for
     * a reason worth keeping: `the-path-home` is already `bloomColour: white`, so the gardener
     * named that field, correctly, and the DIFF could not show it. This corpus asserts on the
     * diff and not on the patch on purpose (see the header) — which means a base has to be a
     * garden the sentence can actually move, or the assertion is about the base rather than
     * about the answer. `overgrown-ruin` is `mixed` at `occasional` and carries the most trees
     * in the corpus, which is also the right place to be told about blossom.
     */
    base: { garden: 'overgrown-ruin' },
    forWhat:
      'THE FIRST FINDING, AND IT IS NOT A COLOUR STOP AT ALL. "White blossom." did nothing visible because the gardener answered `bloomColour` alone, which repaints the small flower patches on the GROUND while the trees stay exactly as green as they were. A tree in blossom is a crown carrying pale bloom-anchored dabs, and the share of a crown that carries them is `palette.blooms` — 6% at `occasional`, a third at `abundant`. So the assertion is that BOTH fields move: the colour and the amount. Fixed in one prompt line rather than in the schema, and this is what holds that line down.',
    said: 'White blossom.',
    mustChange: ['palette.bloomColour', 'palette.blooms'],
    mayChange: ['palette.bloomColour', 'palette.blooms', 'palette.accent', 'species.blooms', 'species.trees'],
  },
  {
    id: 'nothing-to-do',
    base: { garden: 'the-great-tree' },
    forWhat:
      'A SENTENCE THAT ASKS FOR NOTHING. The garden must not be re-read and re-proposed. Everything outside the two prose lines must come back bit-identical — the strongest form of the minimal-diff law there is.',
    said: 'It is perfect.',
    mustChange: [],
    mayChange: [],
  },
  {
    id: 'emptier',
    base: { garden: 'bare-empty-silent' },
    forWhat:
      'THE REPEAT, first half. An already-extreme garden asked to go further. It must move something real without reaching for the out-of-range wavelength the floor refused when this garden was grown.',
    said: 'Emptier still. Take more away.',
    mustChange: [],
    mayChange: [
      'ground.cover',
      'ground.regionScale',
      'species.grass',
      'species.tufts',
      'species.trees',
      'species.blooms',
      'groves.character',
      'groves.scale',
      'groves.corridor',
      'grandTree.present',
      'grandTree.stature',
      'mood.air',
      'mood.sky',
      'palette.register',
      'palette.accent',
      'palette.blooms',
      ...POLES,
    ],
  },
  {
    id: 'emptier-again',
    base: { tend: 'emptier' },
    forWhat:
      'THE REPEAT, second half — and the assertion that only this lane can fail. Said twice, the garden must move twice, and `ground.regionScale` must not be proposed outside its cover\'s measured band turn after turn.',
    said: 'Emptier still.',
    mustChange: [],
    mayChange: [
      'ground.cover',
      'ground.regionScale',
      'species.grass',
      'species.tufts',
      'species.trees',
      'species.blooms',
      'groves.character',
      'groves.scale',
      'groves.corridor',
      'grandTree.present',
      'grandTree.stature',
      'mood.air',
      'mood.sky',
      'palette.register',
      'palette.accent',
      'palette.blooms',
      ...POLES,
    ],
  },
]

export const TEND_IDS: readonly string[] = TENDS.map((t) => t.id)

/** A recorded tend. Same shape as a generation recording, plus what it was said TO. */
export interface TendRecording {
  readonly id: string
  readonly forWhat: string
  /** The sentence. */
  readonly said: string
  /** The canonical serialisation of the garden it was said to — so a recording carries its
   *  own precondition and a corpus re-recorded against a moved base announces itself. */
  readonly base: string
  readonly promptVersion: string
  readonly model: string
  readonly source: 'live' | 'authored'
  readonly recordedAt: string | null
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
