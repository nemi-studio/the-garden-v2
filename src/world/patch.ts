/**
 * THE PATCH — how a garden is tended, and why the minimal-diff law is a CONSTRUCTION.
 *
 * Phase 4's endpoint takes `(current schema, one sentence)` and returns a revised schema.
 * The law it owes is one line:
 *
 *     FIELDS THE UTTERANCE DOES NOT ADDRESS COME BACK BIT-IDENTICAL.
 *
 * There are two ways to make that true and only one of them is checkable.
 *
 * The tempting way is to ask the model for a whole schema and hope it copies the rest
 * faithfully. That is a BEHAVIOUR: it can only be measured statistically, it degrades
 * without announcing itself, and its failure mode — "more blooms" quietly nudging
 * `regionScale` by a hundredth — is exactly what makes a tended garden feel like a slot
 * machine rather than like a garden.
 *
 * So the model is asked for a PATCH: a document in which every group and every leaf is
 * OPTIONAL. What it does not mention is not *expected* to be unchanged, it is UNTOUCHED,
 * because there is no code path here that could touch it. The law becomes a property of
 * the shape of the answer rather than a property of the answerer.
 *
 * Two consequences worth stating:
 *
 *   · THE GATE GETS SHARPER. With copying out of the picture, an
 *     expected-changed-fields assertion tests the model's JUDGEMENT ABOUT WHAT A SENTENCE
 *     IS ABOUT, which is the only thing worth testing. `tests/tend.test.ts` asserts on the
 *     resulting DIFF and not on the patch, so a model that helpfully re-sends an unchanged
 *     value still passes and a model that moves a tree still fails.
 *   · THE ANSWER GETS SHORT. A patch is tens of tokens where a document is hundreds, and
 *     TENDING.md §3 is the argument for why latency is a design material here.
 *
 * ── STILL UNTRUSTED ──────────────────────────────────────────────────────────
 * `applyPatch` merges; it does not check. Every value it writes goes straight into
 * `validateSchema(merged, current)` — with the CURRENT schema as the defaults, so a
 * malformed revision degrades toward the garden you are standing in rather than toward the
 * authored one. That is the same boundary as always, pointed at the right fallback.
 *
 * ── IMPORTS ONLY THE SCHEMA ──────────────────────────────────────────────────
 * Same discipline as `schema.ts`, `validation.ts`, `floor.ts` and `share.ts`. No three, no
 * engine, no `config.ts` — so `node --test` exercises the whole tending seam without a
 * browser.
 */

import { cloneSchema, type GardenSchema } from './schema.ts'
import { REACH_LANDINGS, type Reach } from './reach.ts'

/**
 * A PATCH IS A LIST OF CHANGES — `[{field: "species.blooms", value: "1.1"}]` — and it took
 * two live 400s to get there. Both are worth recording, because both are facts about
 * constrained decoding that no amount of reading would have produced.
 *
 * **First shape: a partial mirror of the schema, every group and every leaf optional.**
 *
 *     "Schemas contains too many optional parameters (25), which would make grammar
 *      compilation inefficient. (limit: 24)"
 *
 * A nested optional patch spends an optional parameter on every GROUP as well as on every
 * leaf — six groups the gardener has no opinion about, purely to reach what is underneath
 * them.
 *
 * **Second shape: flat, nineteen optional paths.** Under the limit, and still refused:
 *
 *     "Schema is too complex." · "Grammar compilation timed out."
 *
 * Which is the actual lesson, and the limit was only its shadow: an object with N optional
 * keys is a grammar over every ORDERED SUBSET of N keys, and that is not a thing you get to
 * have nineteen of. **Optionality is what is expensive, not size.**
 *
 * So the third shape has NO optional fields at all. One required array of one required pair
 * — a nineteen-stop enum and a string — which is a grammar a compiler can look at once. And
 * the shape it forced is the best of the three: a patch is now literally *the list of field
 * paths that moved*, which is exactly the vocabulary `diffFields` reports in and exactly the
 * vocabulary the tend corpus asserts in. One noun, three places.
 *
 * The values arrive as TEXT and `patchFromChanges` coerces them by path. That is not a
 * weakening: every value in this project has always gone through `validateSchema` on the
 * ordinary path, and a string where a number belongs is the same class of wrongness as a
 * number outside its range — clamped, reported, survivable.
 */
export type SchemaPatch = Readonly<Record<string, unknown>>

/** Paths whose value is a number. */
const NUMERIC = new Set([
  'ground.regionScale',
  'species.grass',
  'species.tufts',
  'species.trees',
  'species.blooms',
  'groves.scale',
])
/** Paths whose value is a boolean. */
const BOOLEAN = new Set(['groves.corridor', 'grandTree.present'])

/**
 * The wire form → the flat form. Never throws; drops what it cannot read.
 *
 * A value it cannot coerce is passed through AS THE STRING rather than dropped, so the
 * validator sees it, falls back to the value the garden already had, and says so in a note.
 * Dropping it silently would be the same outcome with no sentence attached, and this
 * project's rule about a boundary is that a clamp is reported.
 */
/**
 * The `reach` object off an answer, or null.
 *
 * Same discipline as `patchFromChanges` beside it: a malformed one is DROPPED rather than
 * repaired or thrown on, because the whole surface it feeds is a sentence the visitor may or
 * may not be shown, and there is no version of "half a reach note" worth having. The shape
 * is checked here; whether it is TRUE is `reachNote`'s question and it needs the diff to
 * answer it.
 */
export function reachFromAnswer(doc: unknown): Reach | null {
  const r = (doc as { reach?: unknown })?.reach
  if (!isObject(r)) return null
  const { asked, landed } = r as { asked?: unknown; landed?: unknown }
  if (typeof landed !== 'string' || !REACH_LANDINGS.includes(landed)) return null
  return { asked: typeof asked === 'string' ? asked : '', landed }
}

export function patchFromChanges(doc: unknown): SchemaPatch {
  const out: Record<string, unknown> = {}
  const changes = (doc as { changes?: unknown })?.changes
  if (!Array.isArray(changes)) return out

  for (const c of changes) {
    if (!isObject(c)) continue
    const field = c.field
    const raw = c.value
    if (typeof field !== 'string' || !PATCHABLE.includes(field)) continue
    const text = typeof raw === 'string' ? raw.trim() : raw

    if (NUMERIC.has(field)) {
      const n = typeof text === 'number' ? text : Number(text)
      out[field] = Number.isFinite(n) ? n : text
    } else if (BOOLEAN.has(field)) {
      const t = String(text).toLowerCase()
      out[field] = t === 'true' ? true : t === 'false' ? false : text
    } else if (field === 'poles') {
      out[field] = Array.isArray(raw) ? raw : polesFromText(String(text))
    } else {
      out[field] = text
    }
  }
  return out
}

/**
 * `"n:warm-gold, e:cold-blue"` → the ordered hierarchy.
 *
 * Written out rather than sent as an array of objects because an array of objects inside an
 * array of objects is the grammar complexity this shape exists to avoid, and because the
 * lights are the one field where the ORDER carries meaning — a single string keeps them one
 * value, which is what stops a patch from moving the second light without saying what the
 * first one is.
 */
function polesFromText(text: string): unknown {
  const parts = text
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length === 0) return text
  return parts.map((p) => {
    const [bearing, temperature] = p.split(':').map((x) => x.trim())
    return { bearing, temperature }
  })
}

/**
 * THE FIELDS A PATCH MAY REACH, as literal paths. The keys of `PATCH_SCHEMA`, and the only
 * keys `applyPatch` will read.
 *
 * `id` is deliberately absent: **a garden keeps its name while it is tended.** A revision
 * that renamed the garden would break the one thread that makes a sequence of links a
 * sequence of states OF ONE PLACE rather than a series of unrelated worlds.
 *
 * `schemaVersion` is absent for the reason it is absent from the generation schema: it is
 * the engine's stamp, not the gardener's.
 */
export const PATCHABLE: readonly string[] = [
  'title',
  'note',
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
  'palette.register',
  'palette.accent',
  'palette.bloomColour',
  'palette.blooms',
  'mood.air',
  'mood.sky',
  'poles',
]

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Apply a patch to a schema. NEVER throws, for any input at all — same contract as
 * `validateSchema`, and for the same reason: the caller is a language model.
 *
 * The result is a CANDIDATE document, not a validated schema. It goes to
 * `validateSchema(candidate, current)` next, always, on the ordinary path.
 */
export function applyPatch(current: GardenSchema, patch: unknown): GardenSchema {
  const out = cloneSchema(current) as unknown as Record<string, unknown>
  if (!isObject(patch)) return out as unknown as GardenSchema

  for (const path of PATCHABLE) {
    if (!Object.prototype.hasOwnProperty.call(patch, path)) continue
    const v = patch[path]

    if (path === 'poles') {
      // Only when it is an array. A patch that says `poles: {}` has not described a
      // hierarchy, and the safe reading of a malformed hierarchy is the one the garden
      // already has.
      if (Array.isArray(v)) out.poles = v
      continue
    }
    if (path === 'title' || path === 'note') {
      if (typeof v === 'string') out[path] = v
      continue
    }
    const dot = path.indexOf('.')
    const group = path.slice(0, dot)
    const leaf = path.slice(dot + 1)
    out[group] = { ...(out[group] as Record<string, unknown>), [leaf]: v }
  }

  return out as unknown as GardenSchema
}

// ── The diff ──────────────────────────────────────────────────────────────────

/**
 * Every leaf path at which two schemas differ, in a stable order.
 *
 * THIS is what the minimal-diff gate asserts on — not the patch. A model that re-sends
 * `species.trees: 1` when it was already 1 has not moved the trees, and a gate that read
 * the patch would fail it for a courtesy. A model that sets `species.trees: 0.9` when the
 * sentence was about flowers HAS moved the trees, and only the diff can see that.
 *
 * Poles are compared by rank AND by count, because "there are two lights now" and "the
 * second light turned blue" are different revisions and a caller asserting on one should
 * not be able to pass by accident on the other.
 */
export function diffFields(a: GardenSchema, b: GardenSchema): string[] {
  const out: string[] = []
  const cmp = (path: string, x: unknown, y: unknown): void => {
    if (!Object.is(x, y)) out.push(path)
  }

  cmp('id', a.id, b.id)
  cmp('title', a.title, b.title)
  cmp('note', a.note ?? '', b.note ?? '')
  cmp('ground.cover', a.ground.cover, b.ground.cover)
  cmp('ground.regionScale', a.ground.regionScale, b.ground.regionScale)
  cmp('species.grass', a.species.grass, b.species.grass)
  cmp('species.tufts', a.species.tufts, b.species.tufts)
  cmp('species.trees', a.species.trees, b.species.trees)
  cmp('species.blooms', a.species.blooms, b.species.blooms)
  cmp('groves.character', a.groves.character, b.groves.character)
  cmp('groves.scale', a.groves.scale, b.groves.scale)
  cmp('groves.corridor', a.groves.corridor, b.groves.corridor)
  cmp('grandTree.present', a.grandTree.present, b.grandTree.present)
  cmp('grandTree.stature', a.grandTree.stature, b.grandTree.stature)
  cmp('palette.register', a.palette.register, b.palette.register)
  cmp('palette.accent', a.palette.accent, b.palette.accent)
  cmp('palette.bloomColour', a.palette.bloomColour, b.palette.bloomColour)
  cmp('palette.blooms', a.palette.blooms, b.palette.blooms)
  cmp('mood.air', a.mood.air, b.mood.air)
  cmp('mood.sky', a.mood.sky, b.mood.sky)

  if (a.poles.length !== b.poles.length) out.push('poles.count')
  const n = Math.min(a.poles.length, b.poles.length)
  for (let i = 0; i < n; i++) {
    cmp(`poles[${i}].bearing`, a.poles[i].bearing, b.poles[i].bearing)
    cmp(`poles[${i}].temperature`, a.poles[i].temperature, b.poles[i].temperature)
  }
  return out
}

/**
 * Which SYSTEMS a revision reaches — the engine's own reading of a diff, and the reason
 * the minimal-diff law pays for itself in the frame budget rather than only in taste.
 *
 * `tend.ts` asks this once per revision and skips whole layers of tile rebuild when the
 * answer is no. A revision that moved only `mood` and `poles` needs no tile rebuilt at all:
 * the entire transition is uniforms. TENDING.md §4.7.
 *
 * It is deliberately CONSERVATIVE — every flag is "could this possibly have moved" rather
 * than "did it" — because a false yes costs a rebuild nobody sees and a false no is a
 * garden that half-changes.
 */
export interface RevisionReach {
  /** The ground-mark layer: the density field or the grass acceptance moved. */
  readonly ground: boolean
  /** The flora layer: groves, trees, tufts, blooms, the density field, or the clearing. */
  readonly flora: boolean
  /** The landmark itself appeared, vanished or changed stature. */
  readonly grand: boolean
  /** Mark colour: the anchor table moved, so every mark in the world is a new colour. */
  readonly colour: boolean
  /** Sky, air or poles — the uniform-only half. */
  readonly air: boolean
  /** True when nothing at all that the engine reads has moved. `title`-only revisions and
   *  `id` changes land here, and they are a no-op transition rather than a special case. */
  readonly none: boolean
}

export function revisionReach(a: GardenSchema, b: GardenSchema): RevisionReach {
  const field =
    a.ground.cover !== b.ground.cover || a.ground.regionScale !== b.ground.regionScale
  const ground = field || a.species.grass !== b.species.grass
  const grand =
    a.grandTree.present !== b.grandTree.present || a.grandTree.stature !== b.grandTree.stature
  const flora =
    field ||
    grand || // the clearing radius gates tree existence
    a.groves.character !== b.groves.character ||
    a.groves.scale !== b.groves.scale ||
    a.groves.corridor !== b.groves.corridor ||
    a.species.tufts !== b.species.tufts ||
    a.species.trees !== b.species.trees ||
    a.species.blooms !== b.species.blooms
  const colour =
    a.palette.register !== b.palette.register ||
    a.palette.accent !== b.palette.accent ||
    a.palette.bloomColour !== b.palette.bloomColour ||
    a.palette.blooms !== b.palette.blooms
  const air =
    a.mood.air !== b.mood.air ||
    a.mood.sky !== b.mood.sky ||
    a.poles.length !== b.poles.length ||
    a.poles.some((p, i) => b.poles[i] && (p.bearing !== b.poles[i].bearing || p.temperature !== b.poles[i].temperature))

  return {
    ground,
    flora,
    grand,
    colour,
    air,
    none: !ground && !flora && !grand && !colour && !air,
  }
}
