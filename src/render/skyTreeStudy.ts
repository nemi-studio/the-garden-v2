/** Local A/B controls only; no visitor-facing mode or schema field. The proposed build
 * has one look. A production bundle ignores the audition query entirely. */
const requested = typeof window !== 'undefined' && import.meta.env?.DEV
  ? new URLSearchParams(window.location.search).get('audition') : null
const variant = requested === 'baseline' || requested === 'sky' || requested === 'trees' ? requested : 'candidate'
export const SKY_TREE_STUDY = Object.freeze({
  variant,
  sky: variant === 'sky' || variant === 'candidate',
  trees: variant === 'trees' || variant === 'candidate',
})
// Existing six-leaf sprays keep their seeded identities and budget. Longer, wider
// pendant tips, rather than additional crown balls or a different tree population.
export const HANG_DROP = SKY_TREE_STUDY.trees ? 1.4 : 1
export const HANG_REACH = SKY_TREE_STUDY.trees ? 1.75 : 1
export const CANOPY_SWAY = SKY_TREE_STUDY.trees ? 0.18 : 0
