// No scene download or GPU creation until the hero is visible. No input/UI modules.
// Shared look-development modules read the URL at import time. This authored entry
// accepts only its measurement flag, never world names or interactive look overrides.
const measure = new URLSearchParams(location.search).get('measure') === '1'
if (location.search || location.hash) history.replaceState(null, '', location.pathname + (measure ? '?measure=1' : ''))
let visible = false
let started = false
const canvas = document.querySelector('canvas')!
async function start(): Promise<void> {
  if (started || !visible || document.hidden) return
  started = true
  try {
    const { mountAmbient } = await import('../src/ambient/runtime')
    await mountAmbient(canvas)
  } catch {
    // Transparent iframe leaves the host's poster visible, including import/GPU failures.
    canvas.removeAttribute('data-ready')
  }
}
const observer = new IntersectionObserver(entries => {
  visible = entries.some(entry => entry.isIntersecting && entry.intersectionRatio > 0)
  void start()
})
observer.observe(canvas)
document.addEventListener('visibilitychange', () => void start())
