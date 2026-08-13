/**
 * WHERE A PRINT CAME FROM — the words, and the file it is saved under.
 *
 * ── THIS FILE USED TO BE A LAYOUT, AND IS NOT ANY MORE ───────────────────────
 * It described a SHEET: a sentence set large at the top, a picture inset in margins, a
 * colophon in small mono at the bottom, all in fractions of the picture's width so that a
 * still at 2× and a plate at plotter scale were recognisably the same document.
 *
 * The pre-launch review retired the document (2026-08-13). **An export is the image and
 * nothing else** — furniture baked into a picture is furniture nobody can take off, and what
 * a person wants out of this is the picture. So `sheetFor`, `drawFurniture` and the wrapping
 * that fed them are gone rather than left unreferenced: a layout that nothing draws is a
 * layout that will be wrong the first time anybody looks at it again.
 *
 * What survives is what was never about layout — the two SENTENCES a print can carry, and
 * the name it is saved under. `stamp.ts` is the only thing that draws them now, only when
 * the timestamp checkbox is on, and only in a bar beneath the frame.
 *
 * ── PROSE-AS-TITLE ───────────────────────────────────────────────────────────
 * The title is **what was said to grow this garden**, verbatim. Not the schema's `title` —
 * that is the gardener's name for the world, which is a different and lesser thing. The
 * gardener's name goes in the colophon, where it belongs beside the seed.
 *
 * A garden you were HANDED has no sentence: nobody typed anything, the link carried a
 * description. Then the gardener's name is promoted to the title and the colophon drops it,
 * so no print ever says the same words twice.
 */

/** Where a print came from. Assembled by the caller from the world it is printing. */
export interface Provenance {
  /** What was said to grow or tend this garden, verbatim. Null for a garden from a link. */
  readonly sentence: string | null
  /** The garden's own name, out of its description. */
  readonly title: string
  readonly seed: string
}

/** The domain a print points home to. One constant, printed on everything that leaves. */
export const HOME = 'garden.nemi.studio'

/**
 * The one face any export still sets — JetBrains Mono, on the timestamp bar and nowhere else.
 *
 * It is named HERE rather than in `stamp.ts`, which is the file that draws with it, so that
 * `readyForPrint` does not have to import from the thing that imports from it. One direction,
 * no cycle, and the constant sits beside the sentences it will be setting.
 */
export const PRINT_FACE = "'JetBrains Mono', ui-monospace, Menlo, monospace"

/** The separator between colophon fields. A middle dot, spaced. */
const SEP = '  \u00b7  '

/** The title line of a print: the sentence, or the garden's name when there was no sentence. */
export function titleOf(p: Provenance): string {
  const said = p.sentence?.trim()
  return said && said.length > 0 ? said : p.title
}

/**
 * The colophon: everything a stranger holding this print needs to find the garden again.
 *
 * The garden's own name leads it — unless the title is already the garden's name, which is
 * the no-sentence case, and then it is dropped rather than repeated. The date is the date
 * the PRINT was pulled, not a fact about the world: the garden has no history (LAWS §2) and
 * would have none to report.
 */
export function colophonOf(p: Provenance, now: Date): string {
  const parts: string[] = []
  const title = titleOf(p)
  if (p.title && p.title !== title) parts.push(p.title)
  parts.push(`seed ${p.seed}`)
  parts.push(now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))
  parts.push(HOME)
  return parts.join(SEP)
}

/**
 * The faces the timestamp bar needs, actually loaded.
 *
 * `font-display: block` (see `fonts.css`) means the INTERFACE never paints a fallback — but
 * a canvas is not the interface. `ctx.fillText` with an unloaded family silently falls back
 * to the generic, and the print goes out in the wrong face with no error anywhere. So every
 * print awaits this first, and it is cheap after the first call: the faces are already in
 * the document.
 */
export async function readyForPrint(): Promise<void> {
  await document.fonts.load(`400 16px ${PRINT_FACE}`).catch(() => [])
  await document.fonts.ready
}

/** A filename that is a sentence about the garden rather than `export-3.png`. */
export function filenameFor(p: Provenance, kind: string, ext: string): string {
  const slug = titleOf(p)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)
  return `${slug || 'garden'}-${kind}-${p.seed}.${ext}`
}
