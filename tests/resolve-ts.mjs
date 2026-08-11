// resolve-ts.mjs — teach Node's ESM resolver the extensionless relative imports that
// `src/` uses, so the schema and its validator can be tested WITHOUT a browser, a GPU or
// a bundler.
//
// Loaded with `node --import ./tests/resolve-ts.mjs --test`.
//
// ── Why this exists rather than a test framework ─────────────────────────────
// The whole point of `schema.ts` and `validation.ts` importing NOTHING is that the trust
// boundary can be exercised at property-test volume — 500 valid schemas and 2,000 seeded
// corruptions run in under a second, against a screenshot's 1.4. Node runs TypeScript
// natively now, so the only thing standing between `node --test` and those files was
// bundler-style specifiers (`from './config'`), which the ESM resolver correctly refuses
// to guess at.
//
// This is deliberately the SMALLEST possible bridge: it appends `.ts` to a relative
// specifier that failed to resolve, and does nothing else. No transpiler, no path mapping,
// no config file. If a test ever needs more than this, that is a signal the thing under
// test has grown a dependency it should not have.

import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context)
    } catch (e) {
      const relative = specifier.startsWith('./') || specifier.startsWith('../')
      if (relative && !/\.[cm]?[jt]sx?$/.test(specifier)) {
        return nextResolve(`${specifier}.ts`, context)
      }
      throw e
    }
  },
})
