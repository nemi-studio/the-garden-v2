/**
 * DETERMINISM — the seeded random core. Ported verbatim from v1 `lib/idHash.ts`
 * (hashId + rngFor), extended with the lattice hash the terrain needs.
 *
 * PURE and TOTAL: no Math.random, no Date, no globals. The same seed string always
 * yields the same sequence, forever, on every machine. See LAWS.md §1–§3 — in
 * particular the SUFFIX-STREAM LAW: to add a new draw to an existing thing, do NOT
 * insert it into an existing stream (that shifts every later draw and re-rolls the
 * world); open a NEW stream with a suffix, `rngFor(`${seed}${SUFFIX}`)`.
 *
 * Not for security/crypto — this is a visual-variation seed only.
 */

/** FNV-1a 32-bit hash of a string → unsigned 32-bit integer. */
export function hashId(id: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/**
 * A mulberry32 PRNG seeded from hashId(id). Returns a stateful function yielding
 * successive numbers in [0, 1). rngFor(id) called twice produces two independent
 * generators emitting the identical sequence.
 */
export function rngFor(id: string): () => number {
  let a = hashId(id)
  return function next(): number {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Integer-lattice hash → [0,1). The spatial sibling of rngFor: where rngFor keys a
 * stream off an identity string, this keys a single value off a 2D integer cell plus a
 * numeric seed. Total over the whole int32 range including negatives (`^` coerces to
 * int32, `Math.imul` stays in it), so terrain at x = -9_000 is as well-defined as at 0.
 *
 * This is what makes `heightFor` a PURE FUNCTION OF POSITION rather than of traversal
 * order — no accumulation, no state, so the same (x,z) yields the same height whether
 * it is the first vertex built or the millionth. That property is what lets the camera,
 * the mesh, and any future placement all read one function (LAWS.md §4).
 */
export function latticeHash(ix: number, iz: number, seed: number): number {
  let h = (seed ^ 0x811c9dc5) | 0
  h = Math.imul(h ^ ix, 0x01000193)
  h = Math.imul(h ^ iz, 0x01000193)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  h = Math.imul(h, 0x297a2d39)
  h ^= h >>> 15
  return (h >>> 0) / 4294967296
}

/** Signed variant of `latticeHash` → [-1, 1). */
export function latticeHashSigned(ix: number, iz: number, seed: number): number {
  return latticeHash(ix, iz, seed) * 2 - 1
}
