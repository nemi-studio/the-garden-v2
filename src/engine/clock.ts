/**
 * THE VIRTUAL CLOCK. The engine's only notion of time.
 *
 * LAWS.md §2 (DETERMINISM IS AN ENGINE FEATURE): world code never reads
 * `performance.now()`, `Date.now()` or `Math.random()`. It reads `clock.time`, which
 * only ever advances because someone called `tick(dt)`. Wall-clock rAF is the DEFAULT
 * DRIVER of tick — not its definition. The harness swaps that driver for a fixed-step
 * pump and gets byte-identical frames for free, without reaching into anything.
 */
export class Clock {
  /** Accumulated virtual seconds. Advanced only by tick(). */
  time = 0
  /** Number of ticks taken. The frame counter the harness reports. */
  frame = 0
  /** The dt of the most recent tick, seconds. */
  dt = 0

  /** The fixed step the harness (and the rAF driver's clamp) uses: exactly 60 Hz. */
  static readonly FIXED_DT = 1 / 60
  /**
   * The largest dt the rAF driver will pass through. A tab that was backgrounded for
   * ten seconds must not teleport the witness ten seconds forward; it takes one step.
   */
  static readonly MAX_DT = 1 / 15

  advance(dt: number): void {
    this.dt = dt
    this.time += dt
    this.frame++
  }

  reset(): void {
    this.time = 0
    this.frame = 0
    this.dt = 0
  }
}
