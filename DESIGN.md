# DESIGN — the interface system

Small and rigid. Every token, every component, and the rule for adding one.

This document governs `src/ui/**` and nothing else. It does not override
[`LOOK.md`](LOOK.md), [`LAWS.md`](LAWS.md) or [`SCHEMA.md`](SCHEMA.md) — those are about the
picture; this is about the chrome in front of it.

> **The system is spent.** The presentation lane rebuilt the product chrome out of it: the
> bar (a component), the garden's menu, and the export panel (a surface). `index.html` no
> longer ships any chrome of its own except the four things that must precede the bundle —
> the gate, the notes line, the HUD and the dev switcher.

---

## THE RULE

> **Adding an element to this interface is: tokens (if genuinely new) + one component file
> pair + one line in this document. Nothing else.**
>
> **Adding a screen is: one surface file pair + one line in this document.** A surface
> composes components and adds layout. It may not add a colour, a size, a shadow or a face.

Rigid means additions are boring. If an addition needs a fifth text role, a second focus
treatment, a new radius or a bespoke shadow, that is not an addition — it is a change to the
system, and it happens here first, in this file, before any component sees it.

**The two standing prohibitions:**

1. **No literals in components.** A component stylesheet may not contain a hex, a px, a ms,
   an `rgba()`, or a font name. Everything comes from a semantic token. Enforced by:

   ```sh
   grep -nE '^\s+[a-z-]+:[^;]*(#[0-9a-fA-F]{3,8}|[0-9]+px|[0-9]+ms|rgba?\()' \
     src/ui/components/*.css src/ui/surfaces/*.css src/ui/base.css \
     | grep -vE 'width: 1px|height: 1px|margin: -1px|duration: 1ms'
   ```

   It must print nothing. The four excluded patterns are the only allowed exceptions and
   they are not design values: the 1px/-1px pair is the visually-hidden idiom, and `1ms` is
   the reduced-motion off switch. (`rotate(180deg)` and `rotate(360deg)` are geometry — a
   half turn and a whole one — not quantities anyone tunes.)

2. **No global element selectors.** Every rule is reached through a `.gd-` class. `index.html`
   ships its own chrome that the harness photographs; a system that restyled `button` or
   `body` would silently change every frame captured since Phase 1.

---

## FILES

| file | what it is |
|---|---|
| [`src/ui/tokens.css`](src/ui/tokens.css) | **the one source file.** 132 tokens, two layers. |
| [`src/ui/fonts.css`](src/ui/fonts.css) | `@font-face` for the two families, from local bytes |
| [`src/ui/fonts/*.woff2`](src/ui/fonts/) | four variable subsets, 97 KB total |
| [`src/ui/base.css`](src/ui/base.css) | the `.gd-root` scope, the five text roles, reduced motion |
| [`src/ui/foundation.ts`](src/ui/foundation.ts) | those three, as one import. Every entry point takes it first. |
| [`src/ui/icons.ts`](src/ui/icons.ts) | Lucide geometry + `icon()` |
| [`src/ui/components/*.{ts,css}`](src/ui/components/) | one pair per component, eight pairs |
| [`src/ui/surfaces/*.{ts,css}`](src/ui/surfaces/) | one pair per surface, two pairs |
| [`src/ui/index.ts`](src/ui/index.ts) | the barrel. One import brings the foundation with it. |
| [`src/ui/gallery.html`](src/ui/gallery.html) | every token, component and surface on one page |

**See it:** `npm run dev` → <http://localhost:5173/src/ui/gallery.html>. Dev-only — `vite build`
reads `index.html`, so the gallery never reaches a bundle.

---

## TOKENS

Two layers. **Primitives** are named after what they are and are referenced only inside
`tokens.css`. **Semantics** are named after what they do and are the only thing components
consume. A palette change is a diff in the primitive block; the components do not move.

### Primitives

**ink** — one blue-grey ramp carrying surfaces, borders and text, because they are the same
neutral at different depths. Its three darkest steps are the world's own colours, so a panel
over the garden is a step in the same ramp the garden ends on.

`--gd-ink-` `1000` `950` `900` `850` `800` `700` `600` `500` `450` `350` `300` `200` `100` `50`

**azure** — the accent, and the only saturated hue in the interface.
`--gd-azure-` `700` `600` `500` `400` `300`

**clay** — the negative. The palette is red-free by inheritance from v1.
`--gd-clay-400` `--gd-clay-600`  ·  **sage** — the positive. `--gd-sage-400` `--gd-sage-600`

**translucent** — the only colour literals that repeat a hue; keep in sync with their parents
by hand. `--gd-azure-wash` `--gd-azure-glow` `--gd-clay-wash` `--gd-clay-glow` `--gd-sage-wash`
`--gd-scrim` `--gd-scrim-clear` `--gd-shade` `--gd-sheen`

**type** — `--gd-font-mono` (JetBrains Mono) `--gd-font-ui` (Hanken Grotesk) · six sizes
`--gd-text-` `2xs 11` `xs 12` `sm 13` `md 15` `lg 18` `xl 24` · `--gd-leading-` `tight 1.25`
`base 1.5` `loose 1.7` · `--gd-tracking-` `tight base wide` · `--gd-weight-` `regular 400`
`medium 500` `semibold 600`

**space** — 4px base: `--gd-space-` `1 4` `2 8` `3 12` `4 16` `5 24` `6 32` `7 48` `8 64`

**shape** — `--gd-radius-` `sm 4` `md 8` `lg 12` `pill` `glass 10` · `--gd-hairline 1px`

`--gd-radius-glass` is the glass family's own corner and it is deliberately not one of the
other four: it is the number that is adjusted in situ, and it has to move the bar, the panel,
the menu and the toast in one edit.

**geometry** — `--gd-control-` `sm 24` `md 30` `lg 36` (shared by button, input, select and the
checkbox's hit area, so a mixed row aligns without any component knowing about another) ·
`--gd-icon-` `sm 14` `md 16` `lg 20`

**motion** — `--gd-dur-` `fast 120ms` `base 175ms` `slow 320ms` `spin 900ms` `dwell 6000ms`
`breath 3800ms` · `--gd-ease` (decelerate; nothing bounces) · `--gd-ease-breath` (the one
symmetric curve) · `--gd-opacity-disabled 0.4`

`--gd-dur-breath` is the only duration here that is not a transition: everything else says how
long a change takes and this says how long a WAIT takes to repeat. It is measured against the
wait — the gardener answers in about seven seconds, so a breath is a little over half of one.
It needs `--gd-ease-breath` rather than `--gd-ease` because a breath that eased out and
snapped back would be a pulse, and a pulse reads as an alarm.

**depth** — `--gd-z-` `scene 0` `ui 10` `overlay 100` `modal 1000` `toast 1100` · `--gd-blur-glass`

### Semantics — the only layer components touch

| group | tokens |
|---|---|
| surface | `--gd-surface-ground` `-sunken` `--gd-surface` `-raised` `-hover` `-accent` `-scrim` `-scrim-clear` |
| text tiers | `--gd-text-primary` `-secondary` `-muted` `-faint` `-accent` `-on-accent` `-positive` `-negative` |
| border | `--gd-border` `-hover` `-accent` |
| **glass** | `--gd-glass` `-hover` `--gd-glass-border` `-active` · `--gd-text-on-glass` `-quiet` · `--gd-shadow-glass` |
| accent | `--gd-accent` `-hover` `-active` `-wash` |
| feedback | `--gd-positive` `-wash` · `--gd-negative` `-wash` |
| elevation | `--gd-shadow-float` `-edge` `-focus` `-focus-negative` · `--gd-text-shadow` |

`--gd-shadow-focus` is **the one focus treatment in the system.** Everything focusable wears
that ring; nothing wears an outline.

### Glass — what the in-world chrome is made of

> **Calvin's in-situ art direction, 2026-08-11. It supersedes the mockup-faithful dark
> treatment for everything that floats over the rendered frame.**

Chrome laid over a night garden is a **pane you can see the garden through, lit by the
garden** — not a dark card sitting on top of it. Off-white at a tenth over a 16px blur, a
hairline of the same off-white, a subtle corner, and **no cast shadow**: a shadow says the
chrome is a solid object above the picture, and the point of the pane is that it is in the
same air.

Every step of the `frost` ramp is `--gd-ink-50` — the same off-white the *text* is — at a
stated alpha, so the fill, the edge, the writing and the icons are one colour at four
distances. That is what makes it read as glass rather than as a grey.

**Who wears it:** the bar, the panel and dialog (so the welcome and the export panel come
with them), the popover a menu and a select share, the toast, and the controls that sit on
them — a bordered button, an input, a select trigger, a checkbox. An opaque dark well inside
a pane you can see through does not read as recessed; it reads as a hole cut in the glass. So
a field is the same off-white slightly denser than the surface holding it, and the grammar
survives: a thing you type into is *more* pane than its parent, a thing you press stands off
it.

**A glass surface may not be nested inside another one.** An element with `backdrop-filter`
is a *backdrop root*: a descendant's own `backdrop-filter` samples only what is painted inside
that root, which is usually nothing, so the blur silently does nothing while
`getComputedStyle` still reports it. This cost the bar's menu its blur for a whole round of
review — the diff said the two surfaces were identical and the screenshot said they were not
(DECISIONS, 2026-08-11). The bar therefore has a `.gd-bar__frame`: an unfiltered, positioned
box holding both the pill and the hoisted menu, so each blurs the garden rather than the other.

**Anything new that floats must be checked the same way** — not by reading the CSS, but by
disabling its blur and seeing whether the pixels move.

**What a translucent fill costs is legibility over a bright pole**, and LOOK §3 guarantees
there will be one. That is paid for explicitly — `--gd-text-shadow` on every glass surface —
rather than by quietly thickening the fill back toward opaque.

**The dark tiers are not deleted and not deprecated.** `--gd-surface-*` and the `--gd-text-*`
tiers are what a surface wears when there is nothing behind it: the gallery's own page, and
any future screen that is not laid over the garden. Glass degrades to a dark neutral there
anyway, which is why the gallery still reads.

**The one saturated thing left on the pane is the accent** — the checkbox's tick and the
focus ring. That is the system's standing rule (azure is the only hue allowed to be
saturated, so it reads as a pointer rather than as decoration) and the glass move does not
change it.

### Provenance — read this before replacing a colour

Values marked ◆ in `tokens.css` are lifted from chrome already on screen: `index.html`'s entry
styles (the bar, the gate, the HUD, the notes) and the world colours recorded in v1's
`tokens.css`. They are not proposals — they are what the garden already looks like, given
names. The accent `#7fb6d8` is the bar's caret colour; the three darkest inks are the sky,
floor and ground.

Values marked ○ are derived — interpolated between two ◆ anchors, or generated from an
anchor's hue.

> **The Figma panels have not been read.** They are not in this repository and nothing here
> records their hexes, so the palette above was reconstructed from shipped evidence rather
> than transcribed from the source. It lands in the right family — dark surfaces, one blue
> accent, four text tiers — but the ○ values in particular are almost certainly not Calvin's
> exact numbers. **Replacing them is a diff in one block of one file** (the primitives in
> `tokens.css`) and no component changes. That property is the reason the file is built in
> two layers, and it is what makes this gap cheap rather than structural.

### One theme

Dark only. The garden is a night garden and `index.html` already declares
`color-scheme: dark`; a light theme nothing renders would be two palettes to keep honest and
one of them unverifiable. Adding one is a second **semantics** block under
`[data-theme='light']` — the primitives do not move.

---

## TYPE

Two families and no third.

- **JetBrains Mono** — the instrument voice. HUD, numbers, seeds, coordinates, captions,
  section labels. Anything read as *data*.
- **Hanken Grotesk** — the human voice. Titles, prose, control labels, buttons. Anything read
  as *language*.

Self-hosted, from bytes in the repo, `font-display: block`. Not a CDN link, and not `swap`:
a capture is a frame taken at a pinned pose, and a font that arrives over the network arrives
at a different moment every run — one run screenshots the fallback, the next screenshots the
real face, and the diff blames the shader.

**The five text roles** (in `base.css`; there is no sixth):

| class | face | size / leading | for |
|---|---|---|---|
| `.gd-title` | Hanken semibold | 18 / 1.25 | a panel's or dialog's name |
| `.gd-body` | Hanken regular | 15 / 1.5 | sentences someone reads |
| `.gd-label` | Hanken medium | 13 / 1.25 | the name of a control |
| `.gd-caption` | Mono regular | 12 / 1.5 | the quiet line under a control |
| `.gd-data` | Mono tabular | 13 / 1.5 | seeds, poses, counts, coordinates |

Plus two modifiers: `.gd-over-world` (the drop shadow for text over the rendered frame) and
`.gd-sr-only`.

---

## ICONS — Lucide

**The choice, recorded.** v1 uses `lucide-react` (`Check`, `X`, `Leaf`, `LogOut`, `RotateCcw`,
`ArrowUp`). v2 adopts the same set, and it suits this interface for a reason beyond
continuity: Lucide is *strokes*, not fills — a 24×24 grid, 2px round caps, `currentColor`
throughout. An icon over the rendered frame should be a few thin lines the world shows
through, not a solid chip stamped on top of it. `currentColor` also means an icon inherits its
component's text tier, so no component ever names a colour for its icon.

**Vendored, not installed.** v2 has exactly one dependency (`three`), and this lane's boundary
is `src/ui/**`. Taking the package would mean a second runtime dependency, a 30 MB
`node_modules` entry, and an edit to `package.json` and the lockfile while FORM II works in
the same tree. What we need from it is geometry, which is ISC-licensed data — so `icons.ts`
holds the nodes copied verbatim from `lucide@1.30.0` with its own `defaultAttributes`. Same
set, same grid, same names. Switching to the package later is a one-line change in `icons.ts`
and nothing else in the system moves.

**The set** — 25. `chevron-down` `chevron-right` `check` `minus` `x` `info` `circle-check`
`triangle-alert` `loader-circle` · `camera` `video` `pen-tool` `grid-dots` `download` `play`
`zap` `share` · `arrow-up` `arrow-down` `arrow-left` `arrow-right` `arrow-big-up` `leaf`
`log-out` `rotate-ccw`.

`grid-dots` is the one icon in the set that is **drawn rather than copied**, and it says so
at the definition. The `lucide` package is not installed here — the whole set is transcribed —
and Lucide has no 2×2 dot; what it does have is a dot *idiom* (`<circle r>` on the 24-grid,
stroked at the default width) that `grip` and `ellipsis` both use, and this is four of those
on the corners of a square. Same grid, same stroke, same construction; only the arrangement
is ours. It exists because PLATE and FIELD were sharing the pen, and FIELD prints a screen
of dots.

The four arrows and the shift glyph exist because a **key-cap has to draw its key rather
than set it as a character**: `↑` and `↓` happen to fall inside the mono subsets and `←`
`→` `⇧` do not (see the `unicode-range` lists in `fonts.css`), so a row of arrows would
render half in the real face and half in whatever the system fell back to. An icon has no
subset.

The middle block is the presentation lane's: the four prints and the two ways a garden
leaves the page. `video` and `play` are drawn and unspent — the video export is a follow-up
(DECISIONS, 2026-08-11) and the icons are here so that lane adds an entry rather than a set.

`icon(name, { size })` returns a detached `<svg>`, always `aria-hidden` — no option to change
that, because every icon-only control in this system also carries a real label, so an icon
that announced itself would say the label twice. Default size is `1em`, matching the text
beside it; an icon standing alone takes `var(--gd-icon-md)`.

**Adding one:** copy the node array out of `node_modules/lucide/dist/esm/icons/<name>.mjs`,
keep the kebab name, add it to the list above. Do not draw one.

---

## COMPONENTS

Nine, canonised once each. A factory function, an options interface, a returned element —
plain DOM, no classes, no registry, no custom elements, no framework. The same idiom
`src/bar.ts` and `src/entry.ts` already use, because a design system that needed a runtime
would be a second engine in a repository that has one.

Stateless components return the element. Components with a life of their own return a small
handle with the verbs that drive them and an `el` to place. Nothing reads the DOM at module
scope, so importing a component costs nothing.

| component | export | returns | notes |
|---|---|---|---|
| **bar** | `bar()` | `BarHandle` | The product's one persistent control: a pane, a mark that opens a menu, a line to speak into, a way to send it. Both round controls carry the same well at rest — layout balance, not emphasis; a bar with a disc on one end and a bare glyph on the other is lopsided whatever the glyph is doing. Four states; `considering` breathes. Owns its own placeholder timer and releases the pointer lock before it takes the keyboard. Knows nothing about gardens — the suggestions, the menu entries and the failure sentences all come from `src/bar.ts`. |
| **button** | `button()` `setBusy()` | `HTMLButtonElement` | 3 variants (`primary` `secondary` `ghost`), 3 sizes, icon-only. No `danger` — destructive intent is carried by the sentence in the dialog, not by a red button. |
| **text input** | `input()` | `InputHandle` | Returns the `.gd-field` label/control/caption stack. `multiline`, `mono`, `setInvalid(reason)`. Recessed fill: a thing you type into is a well cut into the panel. |
| **keycap** | `keycap()` | `HTMLElement` | A key, drawn as a key. A `<kbd>`, mono, glass at a second thickness, with a bottom edge twice the hairline — that one asymmetry is what makes a rounded rectangle read as a *cap* rather than as a chip. Takes a string, or `{icon, text, label}` on `button()`'s own shape. |
| **checkbox** | `checkbox()` | `CheckboxHandle` | A real `<input type=checkbox>` made invisible, not replaced. Whole row is the hit target. Indeterminate supported. |
| **select** | `select()` | `SelectHandle` | Not a styled `<select>` — a native one draws its list with the OS, which on this product is a light grey Mac menu over a night garden. `role=combobox` + `listbox`. |
| **menu / popover** | `menu()` `popover()` | `MenuHandle` | `popover()` is the mechanism (open, Escape, outside press, roving focus, focus restored); `menu()` and `select()` both consume it, so they are provably the same keyboard. |
| **panel / dialog** | `panel()` `dialog()` | `HTMLElement` / `DialogHandle` | One surface, two ways of standing. A dialog *is* a panel that has stood up. Native `<dialog>` + `showModal()`. `scrim: 'blur'` (default) takes the screen; `scrim: 'clear'` keeps it, for a dialog laid over the living world. `register` picks the title's voice; `divider: false` drops the hairlines inside; `density: 'roomy'` steps every edge and the body gap up the space scale. |
| **toast** | `toast()` | `ToastHandle` | Bottom centre, newest nearest the edge. Each owns its own timer; the dwell pauses while you read it. |

### A panel has two densities

`default` is a working panel — a form is easier to read tight, because the eye travels
between a label and its control rather than around them. `roomy` is for a panel that is not
work: one you are meant to sit in for a moment before going somewhere. Measured, `default` →
`roomy`: body padding 16 → 32, body gap 16 → 24, header `16 16 12` → `32 32 24`, corner 10 →
12. The corner moves with the rest because a tight radius on a generous box reads as a card
somebody stretched.

It is a **density and not a padding**, and the distinction is what makes it a system change
rather than a one-off. `.gd-panel` declares four aliases — `--gd-panel-pad`, `-pad-tight`, `-gap`, `-radius` — and
the header, body, gap, footer and corner all read those instead of the scales directly.
`.gd-panel--roomy` re-points the four at higher rungs of the same scales. So the edges cannot
get out of step with each other, and **no new length enters the system**: every alias resolves
to a `--gd-space-*` that was already there.

The width is untouched by it on purpose. A density grows the breathing room, not the
footprint — the content column narrows by exactly the air it gained.

### A panel's title has three voices

`register: 'name'` (the default) is Hanken semibold: the panel is a place and its title is
language. `register: 'instrument'` is the mono, tracked, upper-case label the menu header
already wears: the panel is a control surface and its title is a legend on a machine —
*EXPORT*. That much is the type system's own rule (`base.css`) applied one level up, not a
second style: mono carries what is read as data, Hanken carries what is read as language.

`register: 'greeting'` is the same face one step up the scale — a panel that says hello.
Exactly one surface has that job and it is the first thing anybody sees. **The size lives in
the component, not in the surface that wanted it**, which is the whole reason the option
exists rather than a `font-size` in `welcome.css`.

### The distinctions worth stating

- **A menu and a select are not the same component.** They look nearly identical when open,
  which is exactly why the difference lives in code rather than in the reviewer's memory: a
  **menu performs** (its items are verbs, nothing is checked afterwards), a **select records**
  (it has a value, and the closed control shows it). If the thing you are building has a
  value, it is a select.

- **A toast is not how this product says the boundary moved.** That is the `#notes` line in
  `index.html` — it sits over the world, says what the gardener's words were adjusted to fit,
  and belongs to the garden rather than to the chrome. A toast reports something that already
  happened in the interface. Do not replace one with the other.

- **A toast is not visible over a modal dialog.** `<dialog>` lives in the platform's top
  layer, which is above every z-index including `--gd-z-toast`. A dialog states its own
  failures inline, in its own body.

### A component must be importable alone

`select()` returns a `.gd-field` — the label / control / caption stack — and for a whole lane
it did not import the stylesheet that describes one. Nothing noticed, because the gallery
imports the barrel and the barrel pulls `input.ts` in first, so every select anyone had ever
LOOKED AT was borrowing a stylesheet it had not asked for. The presentation lane imported
`select` on its own and got a bare `<div>` with the label sitting beside the control.

The rule this leaves behind is worth more than the fix: **a component imports every
stylesheet its own markup resolves against, including one another component happens to own.**
CSS imports are idempotent and the bundler dedupes, so the cost of being right is zero and
the cost of being wrong is invisible until somebody imports the file the way the docs say to.

### Two rules the components already keep

The garden integration adds one optional transport control to `bar()` using the same
button and icon system. It reads **Take a walk**, **Pause walk**, or **Resume walk**;
pause holds only the guided camera, while breeze, dusk, and tending continue. The
vendored Lucide `pause` icon joins the existing `play`. No permanent title or study copy
is added. `setPaused(paused, active)` updates the accessible label and pressed state.

The existing welcome footer can offer **Go in** and **Take a walk**, both system buttons.
Each closes and remembers the welcome before handing over; Enter on either belongs to
that button, not the global chat shortcut. Dialogs expose their title as an accessible
name. Export actions share a busy lock because all four producers borrow one renderer.

- **Nothing here can trap the pointer lock.** `src/bar.ts` states the rule this product cannot
  break: an interface element that takes the keyboard while the pointer is still locked makes
  the witness walk into a tree. No component in this system knows about the engine, the lock,
  or the canvas. Opening is the caller's decision; `onClose` is where the caller takes the
  lock back.

- **Nothing here owns a timer except the toast, and the toast owns only its own.** Also
  `src/bar.ts`: a timer owned by a parent re-renders the parent, and a parent that re-renders
  during a walk is a hitch in the walk.

---

## SURFACES

A **surface** is a screen: it composes components and adds layout, and that is the whole of
what it is allowed to do. It may declare grid and flex, gaps drawn from the space scale, and
widths drawn from the space scale. It may not declare a colour, a size, a shadow, a radius or
a face — if it needs one, the system is missing a token and the token comes first.

Surfaces live in `src/ui/surfaces/` and are covered by the same no-literals check as
components. Each imports `foundation.ts` first, so it is self-sufficient: a surface pulled
into the product on its own must still get the tokens its components resolve against.

| surface | export | what it is |
|---|---|---|
| **welcome** | `welcome()` | The first-visit dialog. Shown once per browser, over the living world. |
| **export panel** | `exportPanel()` | Three prints — still, plate, field — one dialog, one arrangement repeated. |

### The welcome

`dialog({ register: 'greeting', divider: false, density: 'roomy', scrim: 'clear' })` +
`keycap()` + `button()`. Four options and no CSS — every one of them is a decision the
component knows how to carry. **There is not
one type declaration in `welcome.css`** — no face, no size, no leading, no colour. Every one
of those comes from a text role in `base.css` or from a component, and what is left in the
surface is a two-column grid, a row of caps and a closing line that spans.

That was not true of the first version, and the correction is the clearest statement of the
rule this document opens with. It set its own sizes and colours, and it made the CTA
`primary` and then stretched it across the panel's footer from its own stylesheet — a surface
adding a style. What it actually needed were two things the SYSTEM was missing: a key-cap,
and a greeting register for a panel title. **If a surface needs a treatment, the treatment
goes into the system.** The CTA is now the system's button exactly as the export panel wears
it, and the footer is the panel's own right-aligned row.

The instruction rows are real: `Rig.tickFirstPerson` has bound the arrow keys alongside WASD
since the rig was written, so the caps this dialog draws are keys that do the thing. An
instruction is only worth drawing as a key if pressing it works.

Four further things about it are load-bearing:

- **The world stays visible and keeps moving.** Nothing is paused; the rAF driver runs the
  whole time it is on screen. You were already standing in the garden before you read a word
  of it (TENDING.md §1: there is no lobby), so it is a note laid over a place, not a door in
  front of one.
- **It is modal, and that is about the pointer lock rather than about the look.** `Rig` takes
  the lock on a click on the canvas. A non-modal overlay would let the first click fall
  through, so the world would grab the pointer *behind* a panel still telling you to click.
  `showModal()` makes everything behind it inert, so that click cannot land.
- **Dismissing is the handover, and it is the only one.** The button, a click anywhere, any
  key — all go through one path, which closes it and then hands the pointer to the world
  *inside the same gesture*. That timing is not stylistic: a browser grants a pointer-lock
  request only under user activation. The request is allowed to be refused, and a refusal is
  silent — you are left looking at the garden with a cursor, and one click does the rest.
- **It never appears when nobody is driving.** The guard is `!harness` — LAWS §11's rendering
  contract — and it lives in `handOver()` in `src/main.ts` alongside the bar's, so it is one
  condition rather than three copies. A dialog in a captured frame would be a catastrophe;
  the guard that prevents it should not be a line anyone has to remember.

Marked seen in `localStorage` on **dismissal**, not on display — someone who closed the tab
without reading it has not been welcomed. Every storage access is guarded: a browser that
refuses storage shows the welcome every time, which is a far better failure than one that
cannot start. `?dev=1` forces it, because a surface designed to happen once is otherwise
impossible to look at twice without clearing site data.

### The export panel

`dialog({ register: 'instrument', scrim: 'clear' })` + `select()` + `checkbox()` + `button()`.
Three things about it are load-bearing:

- **Every section is the same three parts** — a legend, a way to pull it, a row of choices —
  because they *are* the same thing three times. `section()` takes those four arguments, so
  adding the video export later is an entry rather than a layout.
- **It reports inline, and that is not a preference.** A `<dialog>` opened with `showModal()`
  is in the platform's top layer, which is above every z-index in the system including
  `--gd-z-toast`. A toast raised from inside it would be raised *behind* it. So each section
  carries its own quiet line and says what happened there, where the button that caused it
  is — including "this display could not hold 4×, saved at 2×", which is a thing the caller
  can only find out by trying.
- **The world stays visible.** `scrim: 'clear'`, the welcome's decision for the welcome's
  reason: the thing being exported is behind this panel, and covering it up to ask about it
  would be asking about something you cannot see.

The options it offers are not written here. They come from `src/export/options.ts`, which the
printers also read — so a value the panel can offer is a value some printer has a branch for
*because it does not compile otherwise*.

---

## PRODUCT CHROME

One decision that is design's but whose code lives in `src/main.ts` rather than here.

**The bar has left `index.html`.** It used to be forty lines of CSS and a block of markup in
the document head, for the reason the entry chrome still is: it had to exist before a module
had loaded. That stopped being true the moment it stopped being the first thing on screen —
the *world* is, and the bar is offered after the engine has been built (`handOver` in
`main.ts`). It is now a component built from tokens like everything else, and the `#notes`
line moved up to clear it.

What genuinely must still precede the bundle stays inline: the gate, the notes line, the HUD
and the dev switcher. The provenance marks in `tokens.css` that read *"index.html #bar-say"*
now read *"Phase 4's bar"* — the values are unchanged and their source is where it always
was, but the file they were lifted from no longer contains them.

**The debug HUD retires from the audience, not from the crew.** Build, seed, pose, pole,
marks, cpu and the controls line are instruments you read while making the thing, and noise
stencilled over the picture for everyone else. The readout is unchanged; its door is now
explicit — `?dev=1`, the same flag that opens the fixture switcher. The 4 Hz timer that
writes it is installed only when something is going to read it.

The condition is `dev && !harness`, not merely `dev`, so no combination of flags can put text
in a captured frame. This cost the harness nothing to change: `?harness=1` already hid the
HUD, and no tool in `tools/` reads `#hud` — they read `window.__garden`.

---

## USING IT

```ts
import { button, input, select, toast } from './ui/index.ts'
```

One import brings the typefaces, the tokens and the base scope with it. Put `.gd-root` on the
container that holds your interface — components work outside it, but prose inside a panel
needs somewhere to inherit from.

### Paper chrome · 9 September 2026

The user now asks for paper laid on the drawn night. This supersedes the glass material
above. `src/ui/tokens.css` replaces the frost ramp with near-white stock and PLOTTER's
ink hue. Existing chrome aliases remain shared by bar, menu, panel, welcome and toast;
no surface chooses its own colour. Blur, luminous edges and cast shadows are removed.
Focus remains a crisp ink ring. Export uses a 720ms paper/mark reveal, with reduced-motion
preferences honoured. See `NIGHT-PAPER.md` for the night world's separate exposure standard.

## 2026-09-09 — compact drawing machine

Export opens on **Export static / Export motion**, with Back on each working page. Static
formats read **Still / Line drawing / Dot print** (internal still/plate/field IDs stay intact),
with the existing camera, pen-tool and grid-dots icons. Controls sit before the artwork and
all static options update it automatically. One renderer owner coalesces pending changes;
Download always keeps the displayed bytes. Motion records only on an explicit Record.

`exportPanel` uses the central `--gd-export-width` (832px), field minimum (128px) and artwork
height cap (384px) tokens. Download sits in the panel footer, visible while the body scrolls.
The shared panel accepts a leading navigation control. The artwork component supplies
1–4× zoom, Fit image, and bounded pointer/keyboard panning; controls are circular, in the
existing ink and paper. Lucide **plus** joins the vendored set as minus's zoom companion.
No introductory/caption copy remains; progress, errors and recorder/device limitations do.

The bar's circular pause control exists visually only during a guided walk; its pressed
state holds the camera and allows resuming. Leaving the walk hides it. The world canvas
receives movement keys without the browser's native blue focus rectangle; UI controls keep
the system's ink focus ring. No renderer or print producer changes.
