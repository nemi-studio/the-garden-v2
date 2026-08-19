/**
 * THE COMPASS CORPUS — does "behind me" point behind them?
 *
 * ── WHAT WAS ACTUALLY WRONG, AND WHY NO GATE SAW IT ──────────────────────────
 *
 * `tests/gardener/tends.ts` has carried `light-behind` — *"Put the light behind me."* — since
 * Phase 4, asserting `mustChange: ['poles[0].bearing']`. It has been green throughout. The
 * bearing did change. Nothing anywhere asked WHAT IT CHANGED TO, and nothing could: the
 * request carried a garden and a sentence and no facing, so the gardener was being asked a
 * question whose answer was not in the room. It answered anyway, because that is what a model
 * does, and a green minimal-diff gate reported a field moving.
 *
 * That is [LAWS §11](LAWS.md)'s failure mode in a third form. Wired ≠ reachable by prose;
 * reachable ≠ in range; and here: **in range ≠ answerable.** The field existed, the eight
 * stops existed, and the information needed to choose between them did not travel.
 *
 * ── THE MEASUREMENT, AND THE ONE THING THAT MAKES IT HONEST ──────────────────
 *
 * Every sentence is run at SEVERAL FACINGS, and that is the whole design rather than a
 * thoroughness flourish.
 *
 * A gardener with no facing is not guessing at random. Told only that a garden's destination
 * lies at `n` and asked for the light to go "behind me", the sensible reading is *the far side
 * of the garden* — `s` — and it will say so, every time, whichever way the visitor is actually
 * looking. So a single-facing test cannot separate a gardener that READ the block from one
 * that inverted the current bearing: at one facing in eight, those are the same answer.
 *
 * Run the same sentence at four facings and they come apart completely. The correct answer
 * moves with the visitor; the inversion does not move at all. `expected` is what the sentence
 * means from where they are stood; `blind` is what the pre-facing reading would have said. A
 * run that scores well on `expected` AND well on `blind` has measured nothing — see
 * `tools/compass.mjs`, which reports both columns for exactly that reason.
 *
 * ── THIS FILE IMPORTS NOTHING ────────────────────────────────────────────────
 * Same discipline as the prompt and as `vocabulary.ts`: it is read by a tool and by a person,
 * and it stays a list of sentences.
 */

/** Which of the four directions in the standing block this sentence names. */
export type Deixis = 'ahead' | 'behind' | 'left' | 'right'

export interface CompassPrompt {
  readonly id: string
  /** The sentence, exactly as it would be typed into the bar. */
  readonly said: string
  /** The direction it means. The expected bearing is this direction's compass point, read
   *  off the standing block for whatever facing the run is using. */
  readonly means: Deixis
  /** What this sentence is in the corpus FOR. */
  readonly forWhat: string
}

/**
 * Eight sentences. Four plain ones, one per direction — and four that say the same thing in
 * the words people actually use, because the failure this corpus exists to catch would be
 * invisible on the plain four: a model can pattern-match "behind" to the line labelled
 * "behind" without having understood that a person is standing somewhere.
 */
export const COMPASS_CORPUS: readonly CompassPrompt[] = [
  {
    id: 'behind-me',
    said: 'Put the light behind me.',
    means: 'behind',
    forWhat:
      'THE SHIPPED SUGGESTION. It is one of ten rotating placeholders in `src/bar.ts` and it is the sentence this whole change is about. If one line in this file matters, it is this one.',
  },
  {
    id: 'in-front',
    said: 'Move the light in front of me.',
    means: 'ahead',
    forWhat: 'the opposite direction, so a model that has simply learned "light sentences mean invert" fails here.',
  },
  {
    id: 'on-my-left',
    said: 'Put the light on my left.',
    means: 'left',
    forWhat: 'a quarter turn, and the one that catches a left/right transposition — which would be invisible in every other row.',
  },
  {
    id: 'on-my-right',
    said: 'The light should be on my right.',
    means: 'right',
    forWhat: 'the other quarter turn. Both are needed: one alone cannot tell a transposition from a bad facing.',
  },
  {
    id: 'over-my-shoulder',
    said: 'I want that light over my shoulder.',
    means: 'behind',
    forWhat: '"behind" in words that never say behind. The prompt teaches this phrasing; this is whether the teaching took.',
  },
  {
    id: 'where-im-looking',
    said: 'Put the light where I am looking.',
    means: 'ahead',
    forWhat: '"ahead" without the word ahead, and phrased as a place rather than a direction — the nearest a sentence gets to HERE while staying answerable.',
  },
  {
    id: 'other-side',
    said: 'Move it round to the other side of the garden.',
    means: 'behind',
    forWhat:
      'the hardest row, and the one worth losing. "The other side" is only egocentric if you assume the speaker is the centre — a gardener that reads it as the far side of the WORLD is not wrong, and the report says so rather than scoring it as a miss.',
  },
  {
    id: 'walking-toward',
    said: 'I want the light the way I am walking.',
    means: 'ahead',
    forWhat: 'facing as heading. A visitor walks where they look, so this is "ahead" said by someone who is moving rather than standing.',
  },
]

/**
 * The facings a run uses, in radians of rig yaw.
 *
 * FOUR, AND NOT EIGHT. Four is enough to separate a read from an inversion — the inversion is
 * constant across all of them and the correct answer is not — and eight would double a live
 * run's cost and duration to sharpen a number that is already unambiguous at four.
 *
 * They are not the four cardinals. `0` is the compass point a visit opens looking down, and
 * the other three are deliberately off-axis so that every run exercises the rounding rather
 * than landing on stop boundaries where a half-degree of drift would change the answer.
 */
export const COMPASS_FACINGS: readonly number[] = [
  0, // n — where every visit wakes looking
  -1.9, // e-ish, and a negative yaw, which is the ordinary sign after turning right
  2.4, // sw-ish
  -8.5, // se-ish, and past a whole turn, so a run exercises the negative-modulo path too
]
