/**
 * THE SHEET — the furniture every print carries, and the one place its geometry is decided.
 *
 * Three prints leave this application and they are three different media (`inks.ts`), but
 * they are the same DOCUMENT: a sentence at the top, a picture, and a line of small type at
 * the bottom saying where it came from. That document is described here once, in units of
 * the picture's own width, so a still at 2× and a plate at plotter scale are recognisably
 * the same object rather than two designs that happen to share a domain name.
 *
 * ── WHY THE GEOMETRY IS A FUNCTION OF THE IMAGE WIDTH ────────────────────────
 * Because the prints have no fixed size. A still is whatever the window was, times a
 * multiplier; a plate is a vector sheet with no pixels at all. A layout in points would be
 * right for one of them. Everything below is a FRACTION of the picture's width, so the
 * proportions survive the scale and there is no size at which the title is suddenly
 * enormous.
 *
 * ── PROSE-AS-TITLE ───────────────────────────────────────────────────────────
 * The title is **what was said to grow this garden**, verbatim. Not the schema's `title` —
 * that is the gardener's name for the world, which is a different and lesser thing to put
 * at the top of a print. The gardener's name goes in the colophon, where it belongs beside
 * the seed.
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
export const HOME = 'nemi.the-garden.com'

/** The type this document is set in — the same two faces the interface uses (`fonts.css`),
 *  because a print in a third face would be a third design. */
const UI_FACE = "'Hanken Grotesk', system-ui, sans-serif"
const MONO_FACE = "'JetBrains Mono', ui-monospace, Menlo, monospace"

/**
 * The proportions, all against the picture's width. Changed here or nowhere.
 *
 * The title is allowed TWO lines and no third: a sentence about a garden is a sentence, and
 * one long enough to need three lines is one this layout should ellipsize rather than
 * silently redesign itself around.
 */
const M = {
  margin: 0.055,
  titleSize: 0.03,
  titleLead: 1.28,
  titleMax: 2,
  gapAboveImage: 0.042,
  gapBelowImage: 0.034,
  colophonSize: 0.0115,
  /** The separator between colophon fields. A middle dot, spaced. */
  sep: '  ·  ',
} as const

export interface Sheet {
  readonly width: number
  readonly height: number
  /** Where the picture goes. */
  readonly imageX: number
  readonly imageY: number
  readonly imageW: number
  readonly imageH: number
  /** Title lines, already wrapped, with the baseline of each. */
  readonly title: readonly { readonly text: string; readonly y: number }[]
  readonly titleX: number
  readonly titleSize: number
  readonly colophon: string
  readonly colophonX: number
  readonly colophonY: number
  readonly colophonSize: number
  readonly uiFace: string
  readonly monoFace: string
}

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
  parts.push(
    now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
  )
  parts.push(HOME)
  return parts.join(M.sep)
}

/** A 2D context kept only for measuring text. Never drawn into, never attached. */
let ruler: CanvasRenderingContext2D | null = null
function measurer(): CanvasRenderingContext2D {
  if (!ruler) {
    const c = document.createElement('canvas')
    c.width = 1
    c.height = 1
    ruler = c.getContext('2d') as CanvasRenderingContext2D
  }
  return ruler
}

/**
 * Break a line to fit, at word boundaries, into at most `max` lines.
 *
 * The overflow is an ellipsis on the last line rather than a third line, for `M.titleMax`'s
 * reason. Measured with the real face, which is why `readyForPrint()` has to have resolved
 * before anything calls this — a measurement taken against the fallback face lays out a
 * title that then does not fit.
 */
function wrap(text: string, font: string, width: number, max: number): string[] {
  const ctx = measurer()
  ctx.font = font
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['']
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`
    // The last permitted line keeps taking words rather than starting a forbidden one; it
    // is truncated below, so a long sentence ends in an ellipsis instead of vanishing.
    const breaks = line !== '' && ctx.measureText(next).width > width && lines.length < max - 1
    if (breaks) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  lines.push(line)

  const last = lines.length - 1
  if (ctx.measureText(lines[last]).width > width) {
    let cut = lines[last]
    while (cut.length > 1 && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1)
    lines[last] = `${cut}…`
  }
  return lines
}

/**
 * Lay out a sheet around a picture of the given pixel size.
 *
 * Everything is rounded to whole pixels: the canvas prints are rasters and a half-pixel
 * margin is a soft edge on a print that is otherwise crisp. The plate is a vector sheet and
 * does not need the rounding, but it costs it nothing and keeps the two layouts identical.
 */
export function sheetFor(imageW: number, imageH: number, p: Provenance, now: Date): Sheet {
  const margin = Math.round(imageW * M.margin)
  const titleSize = Math.round(imageW * M.titleSize)
  const colophonSize = Math.max(8, Math.round(imageW * M.colophonSize))
  const lead = Math.round(titleSize * M.titleLead)

  const titleFont = `${titleSize}px ${UI_FACE}`
  const lines = wrap(titleOf(p), titleFont, imageW, M.titleMax)

  // The first baseline sits one cap-height below the top margin. `titleSize * 0.78` is a
  // serviceable cap height for both faces and is not worth measuring per glyph.
  const firstBaseline = margin + Math.round(titleSize * 0.78)
  const title = lines.map((text, i) => ({ text, y: firstBaseline + i * lead }))

  const titleBottom = firstBaseline + (lines.length - 1) * lead + Math.round(titleSize * 0.26)
  const imageY = titleBottom + Math.round(imageW * M.gapAboveImage)
  const colophonY = imageY + imageH + Math.round(imageW * M.gapBelowImage) + colophonSize

  return {
    width: imageW + margin * 2,
    height: colophonY + Math.round(colophonSize * 0.35) + margin,
    imageX: margin,
    imageY,
    imageW,
    imageH,
    title,
    titleX: margin,
    titleSize,
    colophon: colophonOf(p, now),
    colophonX: margin,
    colophonY,
    colophonSize,
    uiFace: UI_FACE,
    monoFace: MONO_FACE,
  }
}

/**
 * Both faces, actually loaded.
 *
 * `font-display: block` (see `fonts.css`) means the INTERFACE never paints a fallback — but
 * a canvas is not the interface. `ctx.fillText` with an unloaded family silently falls back
 * to the generic, and the print goes out in the wrong face with no error anywhere. So every
 * print awaits this first, and it is cheap after the first call: the faces are already in
 * the document.
 */
export async function readyForPrint(): Promise<void> {
  const want = [`400 16px ${UI_FACE}`, `600 16px ${UI_FACE}`, `400 16px ${MONO_FACE}`]
  await Promise.all(want.map((f) => document.fonts.load(f).catch(() => [])))
  await document.fonts.ready
}

/** Draw the furniture onto a sheet-sized canvas. The picture is the caller's to place. */
export function drawFurniture(
  ctx: CanvasRenderingContext2D,
  sheet: Sheet,
  stock: { readonly paper: string; readonly ink: string; readonly quiet: string },
  quietAlpha = 1,
): void {
  ctx.fillStyle = stock.paper
  ctx.fillRect(0, 0, sheet.width, sheet.height)

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = stock.ink
  ctx.font = `600 ${sheet.titleSize}px ${sheet.uiFace}`
  for (const line of sheet.title) ctx.fillText(line.text, sheet.titleX, line.y)

  ctx.globalAlpha = quietAlpha
  ctx.fillStyle = stock.quiet
  ctx.font = `400 ${sheet.colophonSize}px ${sheet.monoFace}`
  ctx.fillText(sheet.colophon, sheet.colophonX, sheet.colophonY)
  ctx.globalAlpha = 1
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
