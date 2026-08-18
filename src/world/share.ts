/**
 * THE SHARE FORMAT — a garden as a link, and the reason there is no server behind it.
 *
 * A garden is `(schema, seed)`. Phase 3A made both of those small by construction: the
 * schema is eighteen leaves, sixteen of which are enums or bounded numbers, and the seed
 * is one string. So a garden does not need a database row — it fits in a URL, and if it
 * fits in a URL then viewing one needs no backend at all, forever, for as long as the
 * static bundle is served from anywhere.
 *
 * That is the whole architectural claim of this lane and it is worth stating in its
 * strongest form: **the only server surface in this project is prose → schema.** Once the
 * gardener has answered, its answer is encoded here verbatim and the network is never
 * needed again. Revisits do not re-call the model. Shares do not re-call the model. A link
 * opened in five years renders the same world it rendered today, because the world is
 * `worldFor(schema, seed)` and both arguments travelled in the link.
 *
 * ── WHY A HAND-ROLLED CODEC AND NOT gzip+base64 ──────────────────────────────
 *
 *   1. THE DEPENDENCY RULE. Runtime dep three only. `CompressionStream` would satisfy that
 *      (it is a platform API, not a package) but it is asynchronous and its output is not
 *      specified byte-for-byte across implementations — so "the same garden always yields
 *      the same link" would become a hope about zlib versions rather than a property.
 *   2. THE SCHEMA IS ALREADY THE COMPRESSION. Seventeen of nineteen leaves are enums or
 *      bounded numbers. Packed as bits they are **13 bytes** at three poles, twelve at one —
 *      measured by `tools/sharesize.mjs`, which computes it rather than repeating it. A
 *      general-purpose compressor run over the JSON would be doing badly what the contract
 *      already did well.
 *   3. DETERMINISM IS THE POINT. `encode` is a pure function of `(schema, seed)` — same
 *      garden, same link, on every machine, forever. That is the same standard LAWS §1
 *      holds the world to, applied to the world's name.
 *
 * ── WHAT IS LOSSY, SAID PLAINLY ──────────────────────────────────────────────
 * Continuous fields are quantised to **hundredths** — the resolution of the numbers the
 * gardener is asked for, and of every number in the corpus. A schema carrying `1.2345`
 * shares as `1.23`. The round trip is therefore not `decode(encode(s)) === s` for every
 * `s`; it is `encode(decode(encode(s))) === encode(s)` for every `s`, which is the property
 * a link actually needs: **what you see is what you shared.** `tests/share.test.ts` proves
 * the second over the corpus and over 500 seeded schemas, and proves it does not hold
 * accidentally by exhibiting a schema where the first fails.
 *
 * ── THIS FILE IMPORTS ONLY THE SCHEMA ────────────────────────────────────────
 * Same discipline as `schema.ts` and `validation.ts`: no three, no engine, no `config.ts`
 * (which reads a URL through `lookdev.ts` and so cannot be loaded under `node --test`).
 * The default seed is therefore NOT known here — a link always carries its seed explicitly.
 * Thirteen bytes to never have an implicit argument.
 */

import {
  AIR_REGISTER,
  BLOOM_ACCENT,
  BLOOM_COLOUR,
  BLOOM_FREQUENCY,
  COMPASS,
  COVER,
  FOLIAGE_REGISTER,
  GROVE_CHARACTER,
  RANGES,
  SKY_REGISTER,
  STATURE,
  POLE_TEMPERATURE,
  type GardenSchema,
  type RangeKey,
} from './schema.ts'

/** Bumped only when the wire layout changes. A link from a future version is refused
 *  whole, exactly as an unknown `schemaVersion` is (SCHEMA.md §4). */
export const SHARE_VERSION = 1

/** The fragment key. `#g=…` — a fragment and never a query, because a fragment is not
 *  sent to the server, and a garden that never reaches a server cannot be logged by one. */
export const SHARE_KEY = 'g'

/** Quantisation of every continuous field. Hundredths — see the header. */
const Q = 100

export interface Garden {
  readonly schema: GardenSchema
  readonly seed: string
}

// ── bit writer / reader ───────────────────────────────────────────────────────
//
// Big-endian bit order, MSB first within each byte. Chosen because it makes a hex dump
// of a link readable in the same order as the field table below, which is worth more
// than any performance argument at eleven bytes.

class BitWriter {
  private readonly bytes: number[] = []
  private acc = 0
  private nbits = 0

  put(value: number, width: number): void {
    for (let i = width - 1; i >= 0; i--) {
      this.acc = (this.acc << 1) | ((value >>> i) & 1)
      if (++this.nbits === 8) {
        this.bytes.push(this.acc & 0xff)
        this.acc = 0
        this.nbits = 0
      }
    }
  }

  /** Pad to the next byte boundary with zeros. Called once, before the strings. */
  align(): void {
    if (this.nbits > 0) this.put(0, 8 - this.nbits)
  }

  byte(v: number): void {
    this.bytes.push(v & 0xff)
  }

  raw(bs: Uint8Array): void {
    for (const b of bs) this.bytes.push(b)
  }

  done(): Uint8Array {
    this.align()
    return Uint8Array.from(this.bytes)
  }
}

class BitReader {
  private i = 0
  private nbits = 0
  private readonly bytes: Uint8Array
  // Written out rather than as a parameter property, because `node --test` strips types
  // rather than compiling them and a parameter property is syntax it cannot strip. The
  // no-browser test path is a constraint on how this file may be written, not only on
  // what it may import.
  constructor(bytes: Uint8Array) {
    this.bytes = bytes
  }

  get(width: number): number {
    let v = 0
    for (let k = 0; k < width; k++) {
      if (this.i >= this.bytes.length) throw new RangeError('share: truncated')
      const bit = (this.bytes[this.i] >>> (7 - this.nbits)) & 1
      v = (v << 1) | bit
      if (++this.nbits === 8) {
        this.nbits = 0
        this.i++
      }
    }
    return v >>> 0
  }

  align(): void {
    if (this.nbits > 0) {
      this.nbits = 0
      this.i++
    }
  }

  byte(): number {
    if (this.i >= this.bytes.length) throw new RangeError('share: truncated')
    return this.bytes[this.i++]
  }

  take(n: number): Uint8Array {
    if (this.i + n > this.bytes.length) throw new RangeError('share: truncated')
    const out = this.bytes.subarray(this.i, this.i + n)
    this.i += n
    return out
  }

  get remaining(): number {
    return this.bytes.length - this.i
  }
}

// ── base64url, by hand ────────────────────────────────────────────────────────
//
// Not `btoa`: that is latin1-in-a-string and needs a conversion either side. Twenty lines
// of table lookup is cheaper than a conversion whose edge cases would need their own test.

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const B64_INV = /* @__PURE__ */ (() => {
  const m = new Int8Array(128).fill(-1)
  for (let i = 0; i < B64.length; i++) m[B64.charCodeAt(i)] = i
  return m
})()

function toBase64Url(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]
    const b = i + 1 < bytes.length ? bytes[i + 1] : -1
    const c = i + 2 < bytes.length ? bytes[i + 2] : -1
    out += B64[a >>> 2]
    out += B64[((a & 3) << 4) | (b < 0 ? 0 : b >>> 4)]
    if (b < 0) break
    out += B64[((b & 15) << 2) | (c < 0 ? 0 : c >>> 6)]
    if (c < 0) break
    out += B64[c & 63]
  }
  // No `=` padding. The length is recoverable and padding is a character that means
  // nothing and that half the world's URL handling escapes.
  return out
}

function fromBase64Url(s: string): Uint8Array {
  const n = s.length
  const bytes: number[] = []
  let acc = 0
  let nbits = 0
  for (let i = 0; i < n; i++) {
    const code = s.charCodeAt(i)
    const v = code < 128 ? B64_INV[code] : -1
    if (v < 0) throw new RangeError('share: not base64url')
    acc = (acc << 6) | v
    nbits += 6
    if (nbits >= 8) {
      nbits -= 8
      bytes.push((acc >>> nbits) & 0xff)
    }
  }
  return Uint8Array.from(bytes)
}

// ── the field table ───────────────────────────────────────────────────────────
//
// Every enum's WIRE VALUE IS ITS INDEX IN THE ARRAY DECLARED BY schema.ts. That is a real
// coupling and it is deliberate: appending a stop to an enum is a wire-compatible change
// (old links keep decoding), and REORDERING one is not. `tests/share.test.ts` pins each
// array's current order so a reorder fails a test rather than silently repainting every
// garden anyone has ever shared.

const enc = new TextEncoder()
const dec = new TextDecoder('utf-8', { fatal: false })

/** Quantise a range-bounded number to hundredths of its own scale, as an integer offset
 *  from the range floor. Integer arithmetic throughout, so `1` survives as exactly `1`. */
function quantise(key: RangeKey, v: number): number {
  const { lo, hi } = RANGES[key]
  const loQ = Math.round(lo * Q)
  const hiQ = Math.round(hi * Q)
  const q = Math.round(v * Q)
  return Math.min(hiQ, Math.max(loQ, q)) - loQ
}

function dequantise(key: RangeKey, n: number): number {
  const { lo, hi } = RANGES[key]
  const loQ = Math.round(lo * Q)
  const hiQ = Math.round(hi * Q)
  const q = Math.min(hiQ, Math.max(loQ, loQ + n))
  // `q / Q` and not `lo + n / Q`: the first is one division of an integer and lands on
  // exactly 1 for q = 100; the second accumulates a representation error in `lo`.
  return q / Q
}

/** Index of a value in its enum array. Never called with an unknown value — `encode`'s
 *  precondition is a validated schema — but a wrong answer here would be a silently
 *  different garden, so it throws rather than defaulting. */
function idx<T extends string>(stops: readonly T[], v: T, what: string): number {
  const i = stops.indexOf(v)
  if (i < 0) throw new RangeError(`share: ${what} "${v}" is not a stop of this enum`)
  return i
}

function at<T extends string>(stops: readonly T[], i: number, what: string): T {
  if (i < 0 || i >= stops.length) throw new RangeError(`share: ${what} index ${i} out of range`)
  return stops[i]
}

/** Length-prefixed UTF-8. One byte under 128 bytes, two above — `note` is the only field
 *  that can reach the second case, and the bit is worth having for the other three. */
function putString(w: BitWriter, s: string, max: number): void {
  let bs = enc.encode(s)
  if (bs.length > max) {
    // Truncate on a UTF-8 boundary rather than mid-sequence, so a decoded link never
    // carries a replacement character the author did not write.
    let cut = max
    while (cut > 0 && (bs[cut] & 0xc0) === 0x80) cut--
    bs = bs.subarray(0, cut)
  }
  const n = bs.length
  if (n < 128) {
    w.byte(n)
  } else {
    w.byte(0x80 | (n >>> 8))
    w.byte(n & 0xff)
  }
  w.raw(bs)
}

function getString(r: BitReader): string {
  const b0 = r.byte()
  const n = b0 < 128 ? b0 : ((b0 & 0x7f) << 8) | r.byte()
  return dec.decode(r.take(n))
}

const ID_MAX = 48
const TITLE_MAX = 200
/**
 * THE ONE PLACE THIS FORMAT IS TIGHTER THAN THE VALIDATOR, and the reason is measured.
 *
 * `validation.ts` admits a 2,000-character note. At 2,000 bytes the worst-case link is
 * **3,070 characters** (`tools/sharesize.mjs`) — fine in every current browser and above
 * the length several link-handling surfaces quietly cut. At 1,000 the worst case is under
 * 1,800 and a typical garden is ~400, so the cap buys a comfortable margin against a field
 * that is prose about a garden rather than part of one.
 *
 * The endpoint refuses prose longer than this outright (`api/garden.ts`), so a gardener-
 * authored world never reaches the truncation path; only a hand-written 2,000-character
 * `note` can, and it truncates on a UTF-8 boundary and says so in the measurement tool.
 * Truncation is idempotent, which is what keeps `encode(decode(encode(s))) === encode(s)`
 * true rather than nearly true.
 */
export const SHARE_NOTE_MAX_BYTES = 1000
const NOTE_MAX = SHARE_NOTE_MAX_BYTES
/** The seed is not a schema field, so nothing else bounds it. A world seed is a name. */
const SEED_MAX = 64

/**
 * A garden as a base64url string. Pure: the same `(schema, seed)` yields the same string
 * on every machine, forever.
 *
 * PRECONDITION: `schema` came out of `validateSchema`. Enum stops are looked up rather
 * than defaulted, so an unvalidated schema throws here instead of encoding a garden
 * nobody described.
 */
export function encodeGarden(g: Garden): string {
  const s = g.schema
  const w = new BitWriter()

  w.put(SHARE_VERSION, 8)

  w.put(idx(COVER, s.ground.cover, 'ground.cover'), 2)
  w.put(quantise('ground.regionScale', s.ground.regionScale), 8)

  w.put(quantise('species.grass', s.species.grass), 8)
  w.put(quantise('species.tufts', s.species.tufts), 8)
  w.put(quantise('species.trees', s.species.trees), 8)
  w.put(quantise('species.blooms', s.species.blooms), 8)

  w.put(idx(GROVE_CHARACTER, s.groves.character, 'groves.character'), 3)
  w.put(quantise('groves.scale', s.groves.scale), 8)
  w.put(s.groves.corridor ? 1 : 0, 1)

  w.put(s.grandTree.present ? 1 : 0, 1)
  w.put(idx(STATURE, s.grandTree.stature, 'grandTree.stature'), 2)

  // THREE BITS, not two. `golden` is the fifth foliage register and a two-bit field cannot
  // name it — so this is a WIRE LAYOUT CHANGE, the same one `palette.bloomColour` made when
  // it was added, and it moves every link by a bit. `SHARE_VERSION` still reads 1 for the
  // reason it did then: nothing has been handed out that this build has to keep decoding.
  // The first link that outlives a layout change is the one that bumps it.
  w.put(idx(FOLIAGE_REGISTER, s.palette.register, 'palette.register'), 3)
  w.put(idx(BLOOM_ACCENT, s.palette.accent, 'palette.accent'), 2)
  w.put(idx(BLOOM_FREQUENCY, s.palette.blooms, 'palette.blooms'), 3)
  w.put(idx(BLOOM_COLOUR, s.palette.bloomColour, 'palette.bloomColour'), 3)

  w.put(idx(AIR_REGISTER, s.mood.air, 'mood.air'), 2)
  w.put(idx(SKY_REGISTER, s.mood.sky, 'mood.sky'), 2)

  // 1–3, stored as n−1. A zero-pole garden cannot be encoded, which is LOOK §3 made
  // unrepresentable rather than merely rejected.
  const poles = s.poles.slice(0, 3)
  if (poles.length < 1) throw new RangeError('share: a garden with no destination cannot be encoded (LOOK §3)')
  w.put(poles.length - 1, 2)
  for (const p of poles) {
    w.put(idx(COMPASS, p.bearing, 'poles[].bearing'), 3)
    w.put(idx(POLE_TEMPERATURE, p.temperature, 'poles[].temperature'), 3)
  }

  // One bit for "there is a note", so the common case pays a bit rather than a byte.
  w.put(s.note !== undefined && s.note !== '' ? 1 : 0, 1)

  w.align()
  putString(w, s.id, ID_MAX)
  putString(w, s.title, TITLE_MAX)
  if (s.note !== undefined && s.note !== '') putString(w, s.note, NOTE_MAX)
  putString(w, g.seed, SEED_MAX)

  return toBase64Url(w.done())
}

export type DecodeResult =
  | { readonly ok: true; readonly garden: Garden }
  | { readonly ok: false; readonly reason: string }

/**
 * A link back to a garden. NEVER THROWS — a link is untrusted input in exactly the sense
 * SCHEMA.md §4 means it, and the caller of this function is, eventually, a stranger's
 * clipboard. The result is a *raw* schema shape; it still goes through `validateSchema`
 * before it reaches `worldFor`, because this file checks the wire and that file checks the
 * garden, and those are two different questions.
 */
export function decodeGarden(text: string): DecodeResult {
  let r: BitReader
  try {
    r = new BitReader(fromBase64Url(text))
  } catch (e) {
    return { ok: false, reason: (e as Error).message }
  }
  try {
    const v = r.get(8)
    if (v !== SHARE_VERSION) {
      return {
        ok: false,
        reason: `share: link format v${v}, this build knows v${SHARE_VERSION}. Refused whole.`,
      }
    }

    const cover = at(COVER, r.get(2), 'ground.cover')
    const regionScale = dequantise('ground.regionScale', r.get(8))
    const grass = dequantise('species.grass', r.get(8))
    const tufts = dequantise('species.tufts', r.get(8))
    const trees = dequantise('species.trees', r.get(8))
    const blooms = dequantise('species.blooms', r.get(8))
    const character = at(GROVE_CHARACTER, r.get(3), 'groves.character')
    const scale = dequantise('groves.scale', r.get(8))
    const corridor = r.get(1) === 1
    const present = r.get(1) === 1
    const stature = at(STATURE, r.get(2), 'grandTree.stature')
    const register = at(FOLIAGE_REGISTER, r.get(3), 'palette.register')
    const accent = at(BLOOM_ACCENT, r.get(2), 'palette.accent')
    const bloomFreq = at(BLOOM_FREQUENCY, r.get(3), 'palette.blooms')
    const bloomColour = at(BLOOM_COLOUR, r.get(3), 'palette.bloomColour')
    const air = at(AIR_REGISTER, r.get(2), 'mood.air')
    const sky = at(SKY_REGISTER, r.get(2), 'mood.sky')

    const poleCount = r.get(2) + 1
    const poles = []
    for (let i = 0; i < poleCount; i++) {
      poles.push({
        bearing: at(COMPASS, r.get(3), 'poles[].bearing'),
        temperature: at(POLE_TEMPERATURE, r.get(3), 'poles[].temperature'),
      })
    }
    const hasNote = r.get(1) === 1

    r.align()
    const id = getString(r)
    const title = getString(r)
    const note = hasNote ? getString(r) : undefined
    const seed = getString(r)

    const schema: GardenSchema = {
      schemaVersion: 1,
      id,
      title,
      ...(note !== undefined ? { note } : {}),
      ground: { cover, regionScale },
      species: { grass, tufts, trees, blooms },
      groves: { character, scale, corridor },
      grandTree: { present, stature },
      palette: { register, accent, blooms: bloomFreq, bloomColour },
      mood: { air, sky },
      poles,
    }
    return { ok: true, garden: { schema, seed } }
  } catch (e) {
    return { ok: false, reason: (e as Error).message }
  }
}

/** `#g=…` — the whole share format, as it appears after the origin. */
export function fragmentFor(g: Garden): string {
  return `#${SHARE_KEY}=${encodeGarden(g)}`
}

// ── the short id ──────────────────────────────────────────────────────────────
//
// Crockford's base32 minus its checksum symbols: no `i`, no `l`, no `o`, no `u`. The first
// three are dropped because a short link gets read aloud and written down, and the fourth
// because an alphabet that cannot spell an obscenity is one fewer thing to apologise for.

const SHORT_ID_ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz'
export const SHORT_ID_CHARS = 10

/**
 * THE ID IS A PURE FUNCTION OF THE PAYLOAD, and that is the whole idempotence story: the
 * same garden yields the same link on every machine and every day, so a garden minted twice
 * writes one row and returns one answer, and no table of "links I have already made" has to
 * exist anywhere.
 *
 * Ten characters is fifty bits. The birthday bound puts a first collision somewhere past
 * thirty million distinct gardens, which this will not see — but "will not" is a forecast
 * and the mint path does not rely on it: a collision is DETECTED at write time by
 * `api/link.ts` (the stored payload is compared) and answered by lengthening
 * deterministically, so correctness rests on the comparison rather than on the estimate.
 *
 * ── IT IS IN THE CODEC BECAUSE BOTH SIDES NEED IT ────────────────────────────
 * It began in `api/link.ts`, which was right while minting was a thing a button did. It is
 * not right now that the address bar holds a short id at all times: the client writes
 * `/g/<id>` the instant a garden changes — before the store has been told — and it can only
 * do that if it computes the same id the endpoint will. One hash, in the file that already
 * owns what a payload is; two would be two answers to what a garden is called (LAWS §4).
 *
 * It is the one async function in this file, and it is the reason the boot path does not
 * call it: `SubtleCrypto` has no synchronous door. Nothing on the critical path waits for
 * it — see `writeAddress` in `entry.ts`.
 */
export async function shortIdFor(payload: string, chars: number = SHORT_ID_CHARS): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload)))
  let out = ''
  let acc = 0
  let bits = 0
  let i = 0
  while (out.length < chars) {
    if (bits < 5) {
      acc = (acc << 8) | digest[i % digest.length]
      bits += 8
      i++
    }
    bits -= 5
    out += SHORT_ID_ALPHABET[(acc >>> bits) & 31]
  }
  return out
}

/** Pull the payload out of a `location.hash`. Returns null when there is no garden in it,
 *  which is the ordinary case on a first visit and is not an error. */
export function payloadFromHash(hash: string): string | null {
  const h = hash.startsWith('#') ? hash.slice(1) : hash
  if (h === '') return null
  for (const part of h.split('&')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    if (part.slice(0, eq) === SHARE_KEY) {
      const raw = part.slice(eq + 1)
      // A hash can arrive percent-encoded from a client that was being careful. base64url
      // has no character that needs it, so decoding is a no-op on a well-formed link and a
      // repair on a mangled one.
      try {
        return decodeURIComponent(raw)
      } catch {
        return raw
      }
    }
  }
  return null
}
