/**
 * THE GALLERY — every token and every component, on one page.
 *
 * It exists for two reasons and neither of them is documentation:
 *
 *   1. It is the only way to SEE the system. A design system whose only artefact is a
 *      markdown table is a set of claims about an interface nobody has looked at.
 *   2. It is the smoke test. Every component is built here with every variant, so a change
 *      to a token that breaks a component breaks this page immediately and visibly, on the
 *      machine of whoever made the change.
 *
 * Dev-only: `vite build` reads `index.html`, so nothing here is ever bundled. It is also
 * why this file is allowed to be long and repetitive — it is a specimen sheet, and a
 * specimen sheet that abstracted its specimens would be showing its abstractions.
 *
 *     npm run dev  →  http://localhost:5173/src/ui/gallery.html
 */

import {
  bar,
  button,
  keycap,
  checkbox,
  dialog,
  icon,
  ICON_NAMES,
  input,
  menu,
  panel,
  exportPanel,
  select,
  setBusy,
  toast,
  welcome,
} from './index.ts'

const root = document.getElementById('gallery')!

/** One titled block. */
function spec(title: string, ...contents: HTMLElement[]): void {
  const section = document.createElement('section')
  section.className = 'spec'
  const h = document.createElement('h2')
  h.textContent = title
  section.append(h, ...contents)
  root.appendChild(section)
}

function box(className: string, ...children: (HTMLElement | string)[]): HTMLElement {
  const el = document.createElement('div')
  el.className = className
  for (const c of children) {
    if (typeof c === 'string') el.appendChild(document.createTextNode(c))
    else el.appendChild(c)
  }
  return el
}

function swatch(token: string): HTMLElement {
  const el = box('swatch')
  const chip = document.createElement('b')
  chip.style.background = `var(${token})`
  const name = document.createElement('span')
  name.className = 'gd-caption'
  name.textContent = token.replace('--gd-', '')
  el.append(chip, name)
  return el
}

/* ── colour ────────────────────────────────────────────────────────────────── */

spec(
  'surfaces',
  box(
    'grid',
    swatch('--gd-surface-ground'),
    swatch('--gd-surface-sunken'),
    swatch('--gd-surface'),
    swatch('--gd-surface-raised'),
    swatch('--gd-surface-hover'),
    swatch('--gd-surface-accent'),
  ),
)

spec(
  'accent · feedback · border',
  box(
    'grid',
    swatch('--gd-accent'),
    swatch('--gd-accent-hover'),
    swatch('--gd-accent-active'),
    swatch('--gd-positive'),
    swatch('--gd-negative'),
    swatch('--gd-border'),
    swatch('--gd-border-hover'),
    swatch('--gd-border-accent'),
  ),
)

spec(
  'text tiers',
  (() => {
    const stack = box('stack')
    for (const tier of ['primary', 'secondary', 'muted', 'faint', 'accent', 'positive', 'negative']) {
      const p = document.createElement('p')
      p.className = 'gd-body'
      p.style.color = `var(--gd-text-${tier})`
      p.textContent = `text-${tier} — the garden closes over you.`
      stack.appendChild(p)
    }
    return stack
  })(),
)

/* ── type ──────────────────────────────────────────────────────────────────── */

spec(
  'the five text roles',
  (() => {
    const stack = box('stack')
    const roles: [string, string][] = [
      ['gd-title', 'A panel has a name'],
      ['gd-body', 'Sentences someone reads. Hanken Grotesk, fifteen over one-point-five.'],
      ['gd-label', 'The name of a control'],
      ['gd-caption', 'the quiet line under it — mono, twelve'],
      ['gd-data', 'seed 0x8f3a21  ·  pose 07  ·  dpr 2  ·  1284 × 720'],
    ]
    for (const [cls, text] of roles) {
      const p = document.createElement('p')
      p.className = cls
      p.textContent = text
      stack.appendChild(p)
    }
    return stack
  })(),
)

/* ── icons ─────────────────────────────────────────────────────────────────── */

spec(
  'icons — lucide, vendored',
  (() => {
    const grid = box('grid')
    for (const name of ICON_NAMES) {
      const cell = box('swatch')
      const wrap = document.createElement('div')
      wrap.style.color = 'var(--gd-text-secondary)'
      wrap.appendChild(icon(name, { size: 'var(--gd-icon-lg)' }))
      const label = document.createElement('span')
      label.className = 'gd-caption'
      label.textContent = name
      cell.append(wrap, label)
      grid.appendChild(cell)
    }
    return grid
  })(),
)

/* ── button ────────────────────────────────────────────────────────────────── */

const busy = button({ text: 'Growing', variant: 'primary' })
setBusy(busy, true)

spec(
  'button',
  box(
    'row',
    button({ text: 'Plant it', variant: 'primary' }),
    button({ text: 'Tend', variant: 'secondary' }),
    button({ text: 'Cancel', variant: 'ghost' }),
    button({ text: 'Unavailable', variant: 'secondary', disabled: true }),
  ),
  box(
    'row',
    button({ text: 'Small', size: 'sm', variant: 'secondary' }),
    button({ text: 'Medium', size: 'md', variant: 'secondary' }),
    button({ text: 'Large', size: 'lg', variant: 'secondary' }),
  ),
  box(
    'row',
    button({ text: 'Share', icon: 'arrow-up', variant: 'primary' }),
    button({ text: 'Start again', icon: 'rotate-ccw', variant: 'secondary' }),
    button({ icon: 'leaf', label: 'The garden', variant: 'ghost' }),
    button({ icon: 'log-out', label: 'Leave', variant: 'secondary', size: 'sm' }),
    busy,
  ),
)

/* ── input · checkbox · select ─────────────────────────────────────────────── */

const invalid = input({
  label: 'Seed',
  value: 'not-a-seed',
  mono: true,
  caption: 'eight hexadecimal digits',
})
invalid.setInvalid('The floor moved this to the nearest legal seed.')

spec(
  'text input',
  box(
    'col',
    input({ label: 'Say something to the garden', placeholder: 'let it grow wilder' }).el,
    input({ label: 'Seed', value: '0x8f3a21', mono: true, caption: 'eight hexadecimal digits' }).el,
    invalid.el,
    input({ label: 'Notes', multiline: true, placeholder: 'what changed, and why' }).el,
    input({ label: 'Locked', value: 'authored', disabled: true }).el,
  ),
)

spec(
  'checkbox',
  box(
    'stack',
    checkbox({ label: 'Show the heads-up display', checked: true }).el,
    checkbox({ label: 'Pin the device pixel ratio' }).el,
    checkbox({ label: 'Every fixture', indeterminate: true }).el,
    checkbox({ label: 'Headless capture', disabled: true }).el,
  ),
)

spec(
  'select',
  box(
    'col',
    select({
      label: 'Fixture',
      value: 'minimal',
      caption: 'the world the harness boots',
      options: [
        { value: 'minimal', text: 'minimal' },
        { value: 'sparse-meadow', text: 'sparse meadow' },
        { value: 'dense-wooded', text: 'dense wooded' },
        { value: 'bloom-heavy', text: 'bloom heavy' },
        { value: 'maximal', text: 'maximal' },
        { value: 'swatch', text: 'swatch (authored colour)' },
      ],
    }).el,
    select({
      label: 'Endpoint',
      placeholder: 'choose a time',
      options: [
        { value: 'dusk', text: 'the long dusk' },
        { value: 'night', text: 'night' },
        { value: 'noon', text: 'noon', disabled: true },
      ],
    }).el,
  ),
)

/* ── menu ──────────────────────────────────────────────────────────────────── */

spec(
  'menu / popover',
  box(
    'row',
    menu({
      trigger: button({ text: 'The garden', icon: 'leaf', variant: 'secondary' }),
      label: 'Garden actions',
      entries: [
        { kind: 'header', text: 'this garden' },
        { text: 'Share a link', icon: 'arrow-up', onSelect: () => toast({ text: 'Link copied.', tone: 'positive' }) },
        { text: 'Start again', icon: 'rotate-ccw', onSelect: () => toast({ text: 'Started again.' }) },
        { kind: 'separator' },
        { text: 'Leave', icon: 'log-out', onSelect: () => toast({ text: 'Left the garden.' }) },
      ],
    }).el,
    menu({
      trigger: button({ text: 'Pose', variant: 'ghost' }),
      placement: 'bottom-end',
      label: 'Pose',
      entries: [
        { text: 'Eye, at the horizon', checked: true, onSelect: () => {} },
        { text: 'Plan, down 400', checked: false, onSelect: () => {} },
        { text: 'Long lens, horizon', checked: false, onSelect: () => {} },
        { text: 'Deepest bowl', checked: false, disabled: true, onSelect: () => {} },
      ],
    }).el,
  ),
)

/* ── panel · dialog ────────────────────────────────────────────────────────── */

spec(
  'panel',
  panel({
    title: 'The long dusk',
    subtitle: 'fixture · minimal   seed · 0x8f3a21',
    body: [
      (() => {
        const p = document.createElement('p')
        p.className = 'gd-body'
        p.textContent =
          'Both endpoints are captured every sweep. The world between them is interpolated, never authored twice.'
        return p
      })(),
      checkbox({ label: 'Capture both endpoints', checked: true }).el,
    ],
    footer: [button({ text: 'Cancel', variant: 'ghost' }), button({ text: 'Capture', variant: 'primary' })],
  }),
)

const ask = dialog({
  title: 'Start this garden again?',
  subtitle: 'this cannot be undone',
  body: (() => {
    const p = document.createElement('p')
    p.className = 'gd-body'
    p.textContent =
      'Everything you have said to this garden will be forgotten, and it will open as it was authored.'
    return p
  })(),
  footer: [
    button({ text: 'Keep it', variant: 'ghost', onClick: () => ask.close() }),
    button({
      text: 'Start again',
      variant: 'primary',
      onClick: () => {
        ask.close()
        toast({ text: 'The garden was started again.', tone: 'positive' })
      },
    }),
  ],
})
document.body.appendChild(ask.el)

spec('dialog', box('row', button({ text: 'Open the dialog', variant: 'secondary', onClick: ask.open })))

/* ── toast ─────────────────────────────────────────────────────────────────── */

spec(
  'toast',
  box(
    'row',
    button({ text: 'Info', variant: 'secondary', onClick: () => toast({ text: 'The pose was set.' }) }),
    button({
      text: 'Positive',
      variant: 'secondary',
      onClick: () => toast({ text: 'All twelve poses are byte-identical.', tone: 'positive' }),
    }),
    button({
      text: 'Negative',
      variant: 'secondary',
      onClick: () =>
        toast({ text: 'The gardener could not answer. Nothing was changed.', tone: 'negative' }),
    }),
    button({
      text: 'Until dismissed',
      variant: 'ghost',
      onClick: () => toast({ text: 'This one waits for you.', dwell: 0 }),
    }),
  ),
)

/* ── surfaces ──────────────────────────────────────────────────────────────── */

spec(
  'surface — the welcome',
  (() => {
    const p = document.createElement('p')
    p.className = 'gd-body'
    p.textContent =
      'A surface, not a component: dialog + button, and layout only. In the product it is shown once per browser over the living world. Here it is forced, so it can be looked at twice.'
    return p
  })(),
  box(
    'row',
    button({
      text: 'Show the welcome',
      variant: 'secondary',
      onClick: () => welcome({ force: true, onEnter: () => toast({ text: 'The pointer went to the world.' }) }),
    }),
  ),
)

/* ── keycap ────────────────────────────────────────────────────────────────── */

spec(
  'keycap',
  box(
    'row',
    keycap('click'),
    keycap('W'),
    keycap({ icon: 'arrow-up', label: 'up arrow' }),
    keycap({ icon: 'arrow-left', label: 'left arrow' }),
    keycap({ icon: 'arrow-down', label: 'down arrow' }),
    keycap({ icon: 'arrow-right', label: 'right arrow' }),
    keycap({ icon: 'arrow-big-up', text: 'shift' }),
    keycap('esc'),
  ),
)

/* ── the export panel ──────────────────────────────────────────────────────── */

const prints = exportPanel({
  // The gallery has no engine, so nothing is rendered and nothing is downloaded. What is
  // being specimened is the panel: the sections, the busy state on a pull, and the two
  // things a section can say afterwards.
  still: async (o) => `Saved a ${o.scale}× still${o.grain ? ' with still grain' : ''}.`,
  plate: async () => null,
  film: async (o) =>
    o.shot === 'walk' ? `Saved a ${o.seconds}s walk at 30 fps.` : `Saved a ${o.seconds}s ${o.radius} orbit at 30 fps.`,
  field: async () => {
    throw new Error('Nothing to screen — the gallery has no world in it.')
  },
})

spec(
  'surface — the export panel',
  (() => {
    const p = document.createElement('p')
    p.className = 'gd-body'
    p.textContent =
      'Three prints, one dialog, one arrangement repeated. It reports on its own quiet line rather than in a toast, because a modal dialog is in the platform\u2019s top layer and a toast raised from inside it would be raised behind it.'
    return p
  })(),
  box('row', button({ text: 'Open the export panel', variant: 'secondary', onClick: prints.open })),
)

/* ── the bar ───────────────────────────────────────────────────────────────── */
//
// LAST, and fixed to the bottom of the window like it is in the product. Everything above
// scrolls past it, which is exactly what it does over the garden.

spec(
  'component — the bar',
  (() => {
    const p = document.createElement('p')
    p.className = 'gd-body'
    p.textContent =
      'At the bottom of this window, over everything. Say something and it holds its breath for two seconds, then refuses \u2014 the considering and failed states are the two worth looking at. The leaf opens the garden\u2019s menu.'
    return p
  })(),
)

const specimen = bar({
  placeholder: 'Plant something…',
  suggestions: ['colder', 'more flowers', 'one light, further off'],
  menu: {
    label: 'A specimen garden',
    entries: [
      { kind: 'header', text: 'A specimen garden' },
      { text: 'Share', icon: 'share', onSelect: () => toast({ text: 'Link copied.', tone: 'positive' }) },
      { text: 'Export', icon: 'download', onSelect: prints.open },
      { text: 'New garden', icon: 'rotate-ccw', onSelect: () => toast({ text: 'A new garden would grow here.' }) },
    ],
  },
  onSay: (said) =>
    new Promise((resolve) =>
      setTimeout(() => resolve({ ok: false, reason: `Nothing here can grow “${said}”.` }), 2000),
    ),
})
document.body.appendChild(specimen.el)
