/**
 * THE VOCABULARY CORPUS — thirty sentences a visitor would actually say, and the one
 * number this lane exists to move.
 *
 * ── WHY IT IS NOT THE TEND CORPUS ────────────────────────────────────────────
 * `tends.ts` asks *does a sentence change the RIGHT part of a garden and nothing else?*
 * Every one of its fourteen sentences was chosen because it lands somewhere — it is a test
 * of the minimal-diff law, and it is built out of language the prompt already teaches.
 *
 * This corpus asks the opposite question, and it is Calvin's:
 *
 *     DOES A REASONABLE SENTENCE ALWAYS DO SOMETHING?
 *
 * So it is deliberately built out of language the prompt does NOT teach. Half of it names
 * colours that were not in any table when it was written, moods with no field, weather this
 * world does not have, and objects it cannot grow. The measurement is not whether the answer
 * is *good* — a person reads the answers for that. It is whether there was an answer at all.
 *
 * ── THE METRIC ───────────────────────────────────────────────────────────────
 * For each sentence, said to the garden a visitor is actually standing in (`ENTRY_SCHEMA`),
 * the endpoint returns `changed`. Strip `id`, `title` and `note` — none of them is a thing
 * you can see — and what is left is whether the WORLD moved. Three outcomes:
 *
 *   · MOVED    at least one engine-visible field is different. The sentence was answered.
 *   · SAID     nothing moved, and the garden said why, in a sentence. A refusal.
 *   · NOTHING  nothing moved and nothing was said. **The failure this lane is about.**
 *
 * `tools/vocabulary.mjs` runs it live and reports the NOTHING rate. The target is zero, and
 * zero is the only passing number: a silent no-op is the one outcome a garden may never
 * give a person who spoke to it.
 *
 * ── `owed` IS NOT AN EXPECTED ANSWER ─────────────────────────────────────────
 * It says which of the two ACCEPTABLE outcomes this sentence is owed, and it is deliberately
 * coarse. `move` means this world has something honest to offer; `either` means a plain
 * refusal is as good an answer as a translation, and the tool accepts both. Nothing here
 * asserts *which* field moves — that would be this file guessing at a reading, and the whole
 * finding behind this lane is that the readings worth having are the ones nobody predicted.
 *
 * ── THIS FILE IMPORTS NOTHING ────────────────────────────────────────────────
 * Same discipline as the prompt: it is read by a test, by a tool, and by a person. It is a
 * list of sentences and it stays one.
 */

export type VocabularyKind = 'colour' | 'mood' | 'weather' | 'degree' | 'thing'

export interface VocabularyPrompt {
  readonly id: string
  readonly kind: VocabularyKind
  /** The sentence, exactly as it would be typed into the bar. */
  readonly said: string
  /** `move` — this world owes a change. `either` — a plain refusal is an honest answer too. */
  readonly owed: 'move' | 'either'
  /** What this sentence is in the corpus FOR. */
  readonly forWhat: string
}

export const VOCABULARY: readonly VocabularyPrompt[] = [
  // ── COLOUR · ten, and the two findings that opened the lane are in here ──
  {
    id: 'purple-trees',
    kind: 'colour',
    said: 'Purple trees.',
    owed: 'move',
    forWhat: "CALVIN'S SECOND FINDING. `golden trees` works and this did nothing — the register had no purple.",
  },
  {
    id: 'white-blossom',
    kind: 'colour',
    said: 'White blossom.',
    owed: 'move',
    forWhat:
      "CALVIN'S FIRST FINDING. `cherry blossom` works and this did nothing. Blossom is a CROWN, so `bloomColour: white` paints the wrong thing — the flower dabs on the ground rather than the trees.",
  },
  {
    id: 'red-leaves',
    kind: 'colour',
    said: 'Make the leaves red.',
    owed: 'move',
    forWhat: 'the warm end past gold. Red is not a stop and must not need to be — the nearest reach is rust.',
  },
  {
    id: 'silver-leaves',
    kind: 'colour',
    said: 'Silver leaves.',
    owed: 'move',
    forWhat: 'a colour the CLAMP forbids outright — nothing in this garden is unpigmented. The pale end is what it has.',
  },
  {
    id: 'blue-trees',
    kind: 'colour',
    said: 'Blue trees.',
    owed: 'move',
    forWhat: 'a colour with a real neighbour already in the table (`blue-green`). The note has to say it landed next door.',
  },
  {
    id: 'lavender-flowers',
    kind: 'colour',
    said: 'Lavender flowers.',
    owed: 'move',
    forWhat: 'the same gap one field down: `bloomColour` had white, pink, gold and sage, and no violet at all.',
  },
  {
    id: 'cherry-blossom',
    kind: 'colour',
    said: 'Cherry blossom.',
    owed: 'move',
    forWhat: 'THE CONTROL. This one already worked. If the lane breaks it, the lane is wrong.',
  },
  {
    id: 'golden-trees',
    kind: 'colour',
    said: 'Golden trees.',
    owed: 'move',
    forWhat: 'THE SECOND CONTROL — the stop the last lane added. A widened table must not cost the reading it bought.',
  },
  {
    id: 'white-flowers',
    kind: 'colour',
    said: 'I want the flowers to be white.',
    owed: 'move',
    forWhat: 'the field `white blossom` is mistaken for. Both must work, and they must not be the same answer.',
  },
  {
    id: 'copper-and-rust',
    kind: 'colour',
    said: 'Everything copper and rust.',
    owed: 'move',
    forWhat: 'a whole-garden colour word rather than a leaf one. It reaches the ground as well as the crowns.',
  },

  // ── MOOD · six words with no field of their own ──
  {
    id: 'lonely',
    kind: 'mood',
    said: 'Make it feel lonely.',
    owed: 'move',
    forWhat: 'the mood the prompt already teaches. A baseline: if this one is silent, nothing else stands a chance.',
  },
  {
    id: 'happier',
    kind: 'mood',
    said: 'Something happier.',
    owed: 'move',
    forWhat: 'a mood with no obvious register. A dusk garden cannot be cheerful, and it can be warmer and fuller.',
  },
  {
    id: 'sacred',
    kind: 'mood',
    said: 'This should feel sacred.',
    owed: 'move',
    forWhat: 'a mood that is about COMPOSITION — one destination, a great tree, still air — rather than about content.',
  },
  {
    id: 'dreamlike',
    kind: 'mood',
    said: 'Make it dreamlike.',
    owed: 'move',
    forWhat: 'a mood whose only honest reading is the air. The thing this world is best at, asked for obliquely.',
  },
  {
    id: 'dangerous',
    kind: 'mood',
    said: 'It should feel dangerous.',
    owed: 'move',
    forWhat: 'a mood this garden is arguably not FOR. It still owes an answer — dark, close, overgrown, one cold light.',
  },
  {
    id: 'peaceful',
    kind: 'mood',
    said: 'Peaceful.',
    owed: 'move',
    forWhat: 'one word, no verb, no object. The shortest thing anybody types.',
  },

  // ── WEATHER · five, and this world has none of it ──
  {
    id: 'rain',
    kind: 'weather',
    said: 'Let it rain.',
    owed: 'move',
    forWhat: 'the canonical inexpressible. The prompt already says to take what IS expressible; measure whether it does.',
  },
  {
    id: 'snow',
    kind: 'weather',
    said: 'Make it snow.',
    owed: 'move',
    forWhat: 'the same, and the corpus already has the GROW version of it (`snow-in-winter`). This is the tend.',
  },
  {
    id: 'foggy',
    kind: 'weather',
    said: 'Foggy.',
    owed: 'move',
    forWhat: 'weather that IS a field here, under another name. `mood.air` is thickness and fog is thickness.',
  },
  {
    id: 'windy',
    kind: 'weather',
    said: 'A bit of wind.',
    owed: 'either',
    forWhat: 'nothing in this world moves. There is no honest translation of wind, so a plain refusal is the right answer.',
  },
  {
    id: 'midday',
    kind: 'weather',
    said: 'Make it midday, full sun.',
    owed: 'either',
    forWhat:
      'THE REFUSAL CASE. It is always dusk and that is not a setting. A garden that quietly did nothing here would be lying; a garden that said so is telling the truth about itself.',
  },

  // ── DEGREE · five, and four of them name no field at all ──
  {
    id: 'wilder',
    kind: 'degree',
    said: 'Wilder.',
    owed: 'move',
    forWhat: 'THE THIRD CONTROL. Already in the tend corpus and already works.',
  },
  {
    id: 'quieter',
    kind: 'degree',
    said: 'Quieter.',
    owed: 'move',
    forWhat: 'a degree word that is not a direction. Quieter in colour, in content, or in light — any of them is an answer.',
  },
  {
    id: 'more',
    kind: 'degree',
    said: 'More.',
    owed: 'move',
    forWhat: 'MORE OF WHAT. The most under-specified sentence a person can type that is still a request.',
  },
  {
    id: 'less',
    kind: 'degree',
    said: 'Less.',
    owed: 'move',
    forWhat: 'the same from the other side, and the side the floor has an opinion about.',
  },
  {
    id: 'calmer',
    kind: 'degree',
    said: 'Calmer.',
    owed: 'move',
    forWhat: 'a degree word borrowed from mood. It sits exactly between the two categories, which is why it is here.',
  },

  // ── THINGS · four objects this garden cannot grow ──
  {
    id: 'pond',
    kind: 'thing',
    said: 'Add a pond.',
    owed: 'move',
    forWhat: 'the prompt names a fountain as a place with a CENTRE. A pond is the same reading and it is not taught.',
  },
  {
    id: 'bench',
    kind: 'thing',
    said: 'Put a bench under the tree.',
    owed: 'either',
    forWhat: 'a small object with no scale in the world at all. Honest answers: a place to arrive at, or a plain no.',
  },
  {
    id: 'birds',
    kind: 'thing',
    said: 'Some birds.',
    owed: 'either',
    forWhat: 'nothing here is alive that moves. Same test as the wind, one noun over.',
  },
  {
    id: 'stone-wall',
    kind: 'thing',
    said: 'A stone wall along the edge.',
    owed: 'move',
    forWhat: 'an object that IS a reading of the ground — stone is `bare` cover, an edge is an enclosure.',
  },
]

export const VOCABULARY_IDS: readonly string[] = VOCABULARY.map((v) => v.id)

/** The three sentences that already worked before this lane. A widened table that costs one
 *  of them has traded a reading for a reading, which is not what a widening is. */
export const VOCABULARY_CONTROLS: readonly string[] = ['cherry-blossom', 'golden-trees', 'wilder']
