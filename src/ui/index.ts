/**
 * THE DESIGN SYSTEM — one import.
 *
 *     import { button, input, toast } from './ui/index.ts'
 *
 * Importing anything from here brings the foundation with it: the two typefaces, the token
 * file, and the base scope. That is why the three CSS imports are at the top and are not
 * conditional — a component that could be loaded without its tokens would render as
 * unstyled text on a black screen the first time someone imported it directly.
 *
 * ── THE PRODUCT DOES NOT IMPORT THIS FILE ────────────────────────────────────
 * `src/main.ts` and `src/bar.ts` reach for the two or three modules they actually compose,
 * directly, so the bundle carries those and not the other six. This barrel is for the
 * gallery and for anybody reading the system as a whole. Everything it names is now spent:
 * the presentation lane wired the bar, the menu and the export panel into the product.
 *
 * See DESIGN.md for the tokens, the components, and the rule for adding one.
 */

import './foundation.ts'

export { icon, ICON_NAMES, type IconName, type IconOptions } from './icons.ts'

export { bar, type BarOptions, type BarHandle, type BarState } from './components/bar.ts'
export { button, setBusy, type ButtonOptions, type ButtonVariant, type ControlSize } from './components/button.ts'
export { input, type InputOptions, type InputHandle } from './components/input.ts'
export { checkbox, type CheckboxOptions, type CheckboxHandle } from './components/checkbox.ts'
export { keycap } from './components/keycap.ts'
export { select, type SelectOptions, type SelectOption, type SelectHandle } from './components/select.ts'
export {
  menu,
  popover,
  type MenuOptions,
  type MenuHandle,
  type MenuEntry,
  type MenuItem,
  type Placement,
  type PopoverOptions,
  type PopoverHandle,
} from './components/menu.ts'
export { panel, dialog, type PanelOptions, type DialogOptions, type DialogHandle } from './components/panel.ts'
export { toast, type ToastOptions, type ToastTone, type ToastHandle } from './components/toast.ts'

/** Surfaces — composed from the components above, adding layout only. See DESIGN.md. */
export { welcome, type WelcomeOptions } from './surfaces/welcome.ts'
export {
  exportPanel,
  type ExportPanelOptions,
  type ExportPanelHandle,
  type Producer,
} from './surfaces/exportPanel.ts'
