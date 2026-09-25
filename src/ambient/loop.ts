/** Visibility owns scheduling. No idle rAF, interval or catch-up animation offscreen. */
export class AmbientLoop {
  private handle: number | null = null
  private last = 0
  private rendered = false
  private active = false
  private reduced = false
  private invalidated = true
  private draw: (dt: number) => void
  private request: (callback: FrameRequestCallback) => number
  private cancel: (id: number) => void
  constructor(draw: (dt: number) => void,
    request: (callback: FrameRequestCallback) => number = callback => requestAnimationFrame(callback),
    cancel: (id: number) => void = id => cancelAnimationFrame(id)) {
    this.draw = draw; this.request = request; this.cancel = cancel
  }

  set(active: boolean, reduced: boolean): void {
    this.active = active
    this.reduced = reduced
    if (!active || (reduced && this.rendered && !this.invalidated)) {
      if (this.handle !== null) this.cancel(this.handle)
      this.handle = null
      this.last = 0
      return
    }
    if (this.handle === null) this.handle = this.request(this.frame)
  }

  invalidate(): void { this.invalidated = true; this.set(this.active, this.reduced) }
  stop(): void { this.set(false, this.reduced) }

  private frame = (now: number): void => {
    this.handle = null
    if (!this.active) return
    const elapsed = this.last === 0 ? 0 : now - this.last
    if (this.last === 0 || elapsed >= 1000 / 30) {
      // Pausing never advances the garden. A dropped frame does not speed it up.
      this.draw(this.reduced || this.last === 0 ? 0 : Math.min(elapsed / 1000, 0.1))
      this.rendered = true
      this.invalidated = false
      this.last = now
    }
    this.set(this.active, this.reduced)
  }
}
