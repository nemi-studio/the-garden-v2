/** Mount over an EXISTING poster. No input interception, no styles outside this element.
 * Keep the poster in the host page's initial HTML so failures and loading stay pleasant. */
export function mountGardenAmbient(host, { src }) {
  const url = new URL(src, location.href)
  const frame = document.createElement('iframe')
  frame.title = 'Ambient garden'
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('inert', '')
  frame.setAttribute('allow', 'autoplay')
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  Object.assign(frame.style, { position: 'absolute', inset: '0', width: '100%', height: '100%',
    border: '0', pointerEvents: 'none', background: 'transparent', zIndex: '2' })
  let visible = false, loaded = false
  const sync = () => {
    const active = visible && !document.hidden
    if (active && !loaded) { loaded = true; frame.src = url.href; host.append(frame) }
    if (loaded) frame.contentWindow?.postMessage({ type: 'garden-ambient:visibility', visible: active }, url.origin)
  }
  const observer = new IntersectionObserver(entries => {
    visible = entries.some(entry => entry.isIntersecting && entry.intersectionRatio > 0); sync()
  })
  const message = event => {
    if (event.source === frame.contentWindow && event.origin === url.origin &&
      event.data?.type === 'garden-ambient:request-visibility') sync()
  }
  frame.addEventListener('load', sync)
  window.addEventListener('message', message)
  document.addEventListener('visibilitychange', sync)
  observer.observe(host)
  return () => {
    observer.disconnect(); frame.remove()
    window.removeEventListener('message', message)
    document.removeEventListener('visibilitychange', sync)
  }
}
