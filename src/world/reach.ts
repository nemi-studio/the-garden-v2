/**
 * NEAREST REACH — what the garden says when it could not do exactly what was asked.
 *
 * ── THE RULE THIS FILE EXISTS FOR ────────────────────────────────────────────
 *
 *     A reasonable sentence must always DO something, and the garden must never
 *     pretend it did something else.
 *
 * Measured before this lane (`tools/vocabulary.mjs`, thirty ordinary visitor sentences
 * against production): four in thirty moved nothing at all and said nothing about it, and
 * seven more moved a field while moving 17–38° of paint — a wrong answer quietly given. Both
 * of those are the same failure from a visitor's side: *I said something and the garden did
 * not answer.*
 *
 * The range half is `schema.ts`'s (three more registers, one more bloom colour). This file is
 * the other half: when a sentence lands on a NEIGHBOUR rather than on the thing it named, the
 * garden says so, in one clause, and when a sentence is outside this world entirely it says
 * that instead of quietly doing nothing.
 *
 * ── WHY THE MODEL DOES NOT WRITE THE SENTENCE ────────────────────────────────
 *
 * It writes two things and neither of them is a claim about the world:
 *
 *   · `asked`  — the visitor's OWN word for what they wanted, echoed back. Untrusted text,
 *                but it is text the visitor themselves just typed, so echoing it can be
 *                wrong about grammar and cannot be wrong about the garden.
 *   · `landed` — WHICH FIELD it put that request into, as a path, or `exact`, or `outside`.
 *
 * The descriptive half — *what this garden's plum actually is* — comes from `VOICE` below,
 * which is a table in this repository next to the hues it describes. So the composed sentence
 * cannot claim a colour the world does not have: the model chooses which row to read, and the
 * row is written by whoever authored the hue.
 *
 * And the endpoint checks the choice against the real diff before any of it is shown. A note
 * naming a field that did not move is a FALSE note, which is worse than no note, so it is
 * dropped rather than shown. `never silent, never false` is two separate mechanisms and this
 * is the second one.
 *
 * ── THIS FILE IMPORTS ONLY THE SCHEMA ────────────────────────────────────────
 * Same discipline as `schema.ts`, `validation.ts`, `share.ts` and `floor.ts`: no three, no
 * engine, no `config.ts`. It is exercised by `node --test` at property volume, which is what
 * makes "the note is never about a field that did not move" a tested claim rather than a
 * comment.
 */

import type { GardenSchema } from './schema.ts'

/** What the gardener returns beside its list of changes. Two strings, both required — see
 *  `PATCH_SCHEMA` for why nothing here is optional. */
export interface Reach {
  /** The visitor's own words for what they asked for. Empty when they got it exactly. */
  readonly asked: string
  /** A schema path, or `exact`, or `outside`. */
  readonly landed: string
}

/** The gardener did what was asked; there is nothing to explain. */
export const REACH_EXACT = 'exact'
/** The request is not a thing this world has at all. */
export const REACH_OUTSIDE = 'outside'

/**
 * WHAT EACH STOP ACTUALLY IS, in the world's own voice.
 *
 * A short noun phrase that completes *"«asked», in this garden's ___."* Every one of them is
 * written to be TRUE of the render rather than flattering to the name — `golden` is bronze,
 * `white` is cream, `plum` is an aubergine — because the entire point of saying this out loud
 * is that the visitor asked for one thing and got a neighbour, and a note that oversold the
 * neighbour would be the silent no-op with better manners.
 *
 * Only the fields a colour, weather or mood word actually lands on are here. A sentence that
 * lands somewhere else has still visibly moved the world, and this file stays quiet rather
 * than narrating a change the person can see.
 */
export const VOICE: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'palette.register': {
    'deep-green': 'deep green',
    'sage-warm': 'warm sage',
    'teal-cool': 'cold teal',
    'blue-green': 'blue-green — the coldest the leaves will take',
    golden: 'bronze, which is what gold is at this hour',
    copper: 'rust',
    plum: 'plum, which is an aubergine at this light',
    'dusk-blue': 'slate blue',
  },
  'palette.bloomColour': {
    mixed: 'flowers of several colours at once',
    white: 'cream — there is no unpigmented white here',
    'dusty-pink': 'dusty rose',
    gold: 'warm gold',
    sage: 'pale sage',
    plum: 'lavender',
  },
  'palette.accent': {
    'gold-rose': 'gold and dusky rose',
    gold: 'gold and amber',
    rose: 'rose and deep pink',
    pale: 'pale greens and moonlit whites',
  },
  'palette.blooms': {
    none: 'flowerless green',
    rare: 'few flowers, come across',
    occasional: 'ordinary scattering of flower',
    frequent: 'flowers wherever you look',
    abundant: 'flower-first planting',
  },
  'mood.air': {
    clear: 'thin air',
    settled: 'ordinary air',
    hazy: 'softened distance',
    misted: 'heaviest air',
  },
  'mood.sky': {
    'dusk-teal': 'blue-green dusk',
    'moonlit-blue': 'colder, moonlit blue',
    ember: 'warm, smoky sky',
  },
  'ground.cover': {
    bare: 'open ground, stone and dirt',
    sparse: 'thin, scattered growth',
    meadow: 'ordinary planted ground',
    lush: 'lushest ground',
  },
}

/**
 * EVERY ENTRY ABOVE IS A BARE NOUN PHRASE, AND THE FIRST DRAFT WAS NOT.
 *
 * They are composed into *"«asked», in this garden's ___."*, so a leading article collides
 * with the possessive and the sentence comes out broken. The first live run of this table
 * shipped four of those before anybody read them aloud:
 *
 *     "sacred, in this garden's a softened distance."
 *     "dreamlike, in this garden's the heaviest air there is here."
 *     "more, in this garden's growth over nearly all of it."
 *
 * Each was TRUE and each was unreadable, which is its own kind of not-answering. The rule for
 * anything added here: it must complete the frame with no article and no verb, and the way to
 * check that is to say the whole sentence out loud rather than to read the cell.
 * `tests/reach.test.ts` pins the shape as far as a test can — no leading article — and the
 * rest is the same eye that approves a colour.
 */

/**
 * The value at a schema path, for the paths `VOICE` covers.
 *
 * Deliberately NOT a general path reader. Everything this can be asked about is an enum stop
 * named in the table above, so a path outside it returns undefined and the note is dropped —
 * which is the same refusal a missing voice row gets, and for the same reason.
 */
function stopAt(schema: GardenSchema, path: string): string | undefined {
  switch (path) {
    case 'palette.register':
      return schema.palette.register
    case 'palette.bloomColour':
      return schema.palette.bloomColour
    case 'palette.accent':
      return schema.palette.accent
    case 'palette.blooms':
      return schema.palette.blooms
    case 'mood.air':
      return schema.mood.air
    case 'mood.sky':
      return schema.mood.sky
    case 'ground.cover':
      return schema.ground.cover
    default:
      return undefined
  }
}

/** The longest a visitor's echoed phrase may be in a composed sentence. Long enough for
 *  "white cherry blossom", short enough that a runaway answer cannot become the UI. */
const ASKED_MAX = 48

/**
 * The visitor's phrase, made safe to put in a sentence.
 *
 * It is MODEL OUTPUT ECHOING VISITOR INPUT, so it is untrusted twice over: collapse
 * whitespace, drop anything that is not ordinary prose, trim the trailing punctuation the
 * composed sentence supplies itself, and cap the length. Returns null for anything left
 * empty — a note built on an empty phrase is not a note.
 */
export function cleanAsked(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const s = raw
    .replace(/\s+/g, ' ')
    // Letters, digits, spaces and the three marks a phrase legitimately carries. Everything
    // else — brackets, quotes, angle brackets, backticks — is removed rather than escaped,
    // because this string is composed into a sentence and never into markup.
    .replace(/[^\p{L}\p{N} '’-]/gu, '')
    .trim()
    .replace(/[\s'’-]+$/u, '')
  if (s === '' || s.length > ASKED_MAX) return null
  return s.toLowerCase()
}

/**
 * THE SENTENCE, or null for "say nothing".
 *
 * `changed` is the endpoint's real diff — the fields that actually moved between the garden
 * that went in and the garden coming out — and it is the reason this cannot lie about a
 * neighbour it did not actually land on.
 */
export function reachNote(reach: Reach | null, changed: readonly string[], schema: GardenSchema): string | null {
  if (!reach) return null
  if (reach.landed === REACH_EXACT) return null

  const asked = cleanAsked(reach.asked)
  if (asked === null) return null

  // ── OUTSIDE THIS WORLD ──
  // "This garden has no ___" rather than "there is no ___ here", because the first takes a
  // singular and a plural without caring: *no wind*, *no birds*, *no bench*. A refusal that
  // has to guess the number of a noun it was handed will get it wrong in public.
  //
  // THE ARTICLE IS DROPPED HERE AND NOWHERE ELSE. Asked for "a bench", the gardener echoes
  // "a bench" — correctly, it is the visitor's phrase — and the refusal frame already
  // supplies the determiner, so the first live run said *"This garden has no a bench."* The
  // NEIGHBOUR frame has the opposite need ("a gardener's blue" keeps its article), so this
  // is a property of this one sentence rather than of the phrase.
  if (reach.landed === REACH_OUTSIDE) return `This garden has no ${asked.replace(/^(a|an|the) /, '')}.`

  // ── A NEIGHBOUR ──
  // Only if that field really moved. The model chose the row; the diff decides whether the
  // row is true.
  if (!changed.includes(reach.landed)) return null
  const stop = stopAt(schema, reach.landed)
  if (stop === undefined) return null
  const voice = VOICE[reach.landed]?.[stop]
  if (voice === undefined) return null
  return `${asked}, in this garden's ${voice}.`
}

/**
 * THE BACKSTOP, and it is the one sentence in this file the gardener does not get a say in.
 *
 * If the engine-visible diff is empty and nothing above produced a sentence, the visitor said
 * something and the world neither moved nor spoke — the exact failure this lane was opened to
 * remove. There is no honest way to invent a reason at that point, and there is an honest way
 * to refuse to be silent.
 *
 * It is deliberately a poor sentence. Every time it fires, the prompt failed to classify a
 * request that a person made in good faith, and `tools/vocabulary.mjs` counts it — a backstop
 * that read well would be a backstop nobody hurried to stop needing.
 */
export const REACH_BACKSTOP = 'Nothing in this garden moved for that.'

/** Which paths the gardener may name as a landing. Exported so the prompt's enum and this
 *  file cannot drift — `tests/gardener.test.ts` binds them. */
export const REACH_LANDINGS: readonly string[] = [...Object.keys(VOICE), REACH_EXACT, REACH_OUTSIDE]
