/**
 * ICONS — Lucide, vendored.
 *
 * ── WHY LUCIDE ───────────────────────────────────────────────────────────────
 * Because v1 already uses it (`lucide-react` in `the-garden/package.json`: Check, X, Leaf,
 * LogOut, RotateCcw, ArrowUp) and it is the right shape for this interface anyway — a
 * 24×24 grid, 2px round-capped strokes, `currentColor` throughout. Strokes rather than
 * fills matter here specifically: an icon over the rendered frame is a few thin lines the
 * world shows through, not a solid chip stamped on top of it. And `currentColor` means an
 * icon inherits its component's text tier automatically, so no component ever has to name
 * a colour for its icon.
 *
 * ── WHY VENDORED RATHER THAN THE PACKAGE ─────────────────────────────────────
 * v2 has exactly one dependency (`three`), and this lane's boundary is `src/ui/**`; adding
 * `lucide` would mean a second runtime dependency, a 30 MB `node_modules` entry and an
 * edit to `package.json` and the lockfile while FORM II is working in the same tree. What
 * we actually need from the package is the geometry, which is ISC-licensed data.
 *
 * So this file holds the icon nodes copied verbatim from `lucide@1.30.0`, along with the
 * package's own `defaultAttributes`. Same set, same grid, same names — the adoption is
 * real; only the delivery mechanism is a paste. Switching to the package later is a
 * one-line change at the bottom of this file and nothing else in the system moves.
 *
 * Adding an icon is one line: copy the node array out of
 * `node_modules/lucide/dist/esm/icons/<kebab-name>.mjs`, keep the kebab name, and add a
 * doc line to DESIGN.md. Do not draw one.
 *
 *   lucide — ISC License — Copyright (c) for portions of Lucide are held by Cole Bemis
 *   2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by
 *   Lucide Contributors 2022.  https://github.com/lucide-icons/lucide
 */

/** One SVG child: a tag name and its attributes. Lucide's own on-disk format, unchanged. */
type IconNode = readonly [tag: string, attrs: Readonly<Record<string, string | number>>]

/**
 * THE SET. Small on purpose — an interface that needs a fiftieth icon has a naming problem,
 * not an icon problem.
 *
 * The first block is what the seven components need to work at all; the second is the
 * handful of app-level icons v1 shipped, carried over so the two products keep the same
 * vocabulary for the same actions.
 */
const ICONS = {
  // structural — consumed by the components in this system
  'chevron-down': [['path', { d: 'm6 9 6 6 6-6' }]],
  'chevron-right': [['path', { d: 'm9 18 6-6-6-6' }]],
  check: [['path', { d: 'M20 6 9 17l-5-5' }]],
  minus: [['path', { d: 'M5 12h14' }]],
  // Lucide plus — companion to minus in the preview zoom controls.
  plus: [['path', { d: 'M5 12h14' }], ['path', { d: 'M12 5v14' }]],
  x: [
    ['path', { d: 'M18 6 6 18' }],
    ['path', { d: 'm6 6 12 12' }],
  ],
  info: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'M12 16v-4' }],
    ['path', { d: 'M12 8h.01' }],
  ],
  'circle-check': [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'm9 12 2 2 4-4' }],
  ],
  'triangle-alert': [
    ['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3' }],
    ['path', { d: 'M12 9v4' }],
    ['path', { d: 'M12 17h.01' }],
  ],
  'loader-circle': [['path', { d: 'M21 12a9 9 0 1 1-6.219-8.56' }]],

  // the presentation lane — the four prints, and the two ways a garden leaves this page
  camera: [
    ['path', { d: 'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z' }],
    ['circle', { cx: '12', cy: '13', r: '3' }],
  ],
  video: [
    ['path', { d: 'm16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5' }],
    ['rect', { x: '2', y: '6', width: '14', height: '12', rx: '2' }],
  ],
  'pen-tool': [
    ['path', { d: 'M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z' }],
    ['path', { d: 'm18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18' }],
    ['path', { d: 'm2.3 2.3 7.286 7.286' }],
    ['circle', { cx: '11', cy: '11', r: '2' }],
  ],
  download: [
    ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }],
    ['path', { d: 'm7 10 5 5 5-5' }],
    ['path', { d: 'M12 15V3' }],
  ],
  play: [['path', { d: 'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z' }]],
  // lucide/icons/pause.svg — the existing set's transport companion.
  pause: [
    ['rect', { x: '14', y: '3', width: '5', height: '18', rx: '1' }],
    ['rect', { x: '5', y: '3', width: '5', height: '18', rx: '1' }],
  ],
  zap: [
    ['path', { d: 'M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z' }],
  ],
  /**
   * THE DOT GRID — the field print's own mark, so it stops sharing the plate's pen.
   *
   * DRAWN, not copied, and that is a deviation from this file's own rule worth stating: the
   * `lucide` package is not installed here (the whole set is transcribed — see the header),
   * and Lucide has no 2×2 dot. What it does have is a dot IDIOM used by `grip`, `ellipsis`
   * and every other dotted glyph — `<circle r>` on the 24-grid, stroked at the default
   * width — and this is four of those on the corners of a square. Same grid, same stroke,
   * same construction; only the arrangement is ours. If the package is ever installed and
   * ships a real one, replace this.
   *
   * It reads as what FIELD exports: a screen of dots.
   */
  'grid-dots': [
    ['circle', { cx: '8', cy: '8', r: '1.5' }],
    ['circle', { cx: '16', cy: '8', r: '1.5' }],
    ['circle', { cx: '8', cy: '16', r: '1.5' }],
    ['circle', { cx: '16', cy: '16', r: '1.5' }],
  ],
  share: [
    ['path', { d: 'M12 2v13' }],
    ['path', { d: 'm16 6-4-4-4 4' }],
    ['path', { d: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8' }],
  ],

  // app-level — the actions v1 named, named the same way here
  'arrow-up': [
    ['path', { d: 'm5 12 7-7 7 7' }],
    ['path', { d: 'M12 19V5' }],
  ],
  // The other three, plus the shift glyph, so a key-cap can DRAW the key rather than set it
  // as a character. `↑` and `↓` happen to be in the mono subset and `←` `→` `⇧` are not
  // (see the `unicode-range` lists in `fonts.css`), so half a row of arrows would render in
  // the real face and half in whatever the system fell back to. An icon has no subset.
  'arrow-down': [
    ['path', { d: 'M12 5v14' }],
    ['path', { d: 'm19 12-7 7-7-7' }],
  ],
  'arrow-left': [
    ['path', { d: 'm12 19-7-7 7-7' }],
    ['path', { d: 'M19 12H5' }],
  ],
  'arrow-right': [
    ['path', { d: 'M5 12h14' }],
    ['path', { d: 'm12 5 7 7-7 7' }],
  ],
  'arrow-big-up': [['path', { d: 'M9 18v-6H5l7-7 7 7h-4v6z' }]],
  leaf: [
    ['path', { d: 'M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z' }],
    ['path', { d: 'M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12' }],
  ],
  'log-out': [
    ['path', { d: 'm16 17 5-5-5-5' }],
    ['path', { d: 'M21 12H9' }],
    ['path', { d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4' }],
  ],
  'rotate-ccw': [
    ['path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }],
    ['path', { d: 'M3 3v5h5' }],
  ],
} as const satisfies Record<string, readonly IconNode[]>

/** Every icon this interface may draw. A name outside this union does not compile. */
export type IconName = keyof typeof ICONS

/** The names, for the gallery and for anything that wants to enumerate the set. */
export const ICON_NAMES = Object.keys(ICONS) as readonly IconName[]

/** Lucide's `defaultAttributes`, verbatim. `stroke: currentColor` is the load-bearing one. */
const SVG_NS = 'http://www.w3.org/2000/svg'
const DEFAULTS: Readonly<Record<string, string>> = {
  xmlns: SVG_NS,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': '2',
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
}

export interface IconOptions {
  /** CSS length for width and height. Defaults to `1em`, so the icon is the size of the
   *  text beside it and no component has to pick a pixel. Pass `var(--gd-icon-md)` and
   *  friends when an icon stands alone. */
  readonly size?: string
  /** Extra class names, e.g. a component's own `…__icon` hook. */
  readonly className?: string
}

/**
 * Draw one. Returns a detached `<svg>`; the caller decides where it goes.
 *
 * It is `aria-hidden` unconditionally and there is no option to change that. An icon in
 * this system is never the only thing carrying a meaning — every icon-only control in the
 * components below also carries a real label — so an icon that announced itself would only
 * ever say the label twice.
 */
export function icon(name: IconName, options: IconOptions = {}): SVGSVGElement {
  const size = options.size ?? '1em'
  const svg = document.createElementNS(SVG_NS, 'svg')
  for (const [k, v] of Object.entries(DEFAULTS)) svg.setAttribute(k, v)
  svg.setAttribute('width', size)
  svg.setAttribute('height', size)
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  svg.classList.add('gd-icon')
  if (options.className) svg.classList.add(options.className)

  for (const [tag, attrs] of ICONS[name] as readonly IconNode[]) {
    const child = document.createElementNS(SVG_NS, tag)
    for (const [k, v] of Object.entries(attrs)) child.setAttribute(k, String(v))
    svg.appendChild(child)
  }
  return svg
}
