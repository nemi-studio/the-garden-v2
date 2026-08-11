/**
 * THE FOUNDATION — the three stylesheets nothing in this system works without.
 *
 * It exists so that "bring the tokens with you" is one line rather than three, and so that
 * there is exactly one answer to *where do the tokens come from*.
 *
 *     Every entry point into this system imports this first.
 *
 * That means the barrel (`index.ts`) and it means every surface (`welcome.ts`, and whatever
 * follows it). A surface that imported only the components it composes would render
 * unstyled — the components carry their own CSS but not the tokens that CSS resolves
 * against — and it would do so only in the build where nothing else had pulled the barrel
 * in first, which is the worst possible way to find out.
 *
 * Importing it twice costs nothing: the bundler dedupes, and CSS imports are idempotent.
 */

import './fonts.css'
import './tokens.css'
import './base.css'
