// Keeps the game smooth: draws a coarser picture when frames take too long, and a sharper one again
// when there is time to spare.
import { clamp, min, max } from './math.js'

const SLOW = 20.5, GOOD = 17.6 // ms for a frame

export class Pace {
  // How many pixels to draw: to begin with, at least and at most.
  constructor(pixels, least, most) {
    Object.assign(this, { pixels, least, most, sum: 0, n: 0, rest: 0, good: 0, patience: 4000, hold: 0, tried: null })
  }
  #to(pixels) {
    const next = clamp(pixels, this.least, this.most), change = Math.abs(next / this.pixels - 1) > 0.02
    if (change) this.pixels = next
    this.good = 0
    this.rest = change ? 6 : 0 // the first frames after a change say nothing
    return change
  }
  // One frame of so many milliseconds. True if `pixels` has changed.
  frame(ms) {
    if (ms > 250) return false // a hiccup, or back from another tab
    if (this.rest > 0) return this.rest--, false
    this.sum += ms
    this.n++
    if (this.sum < 600 || this.n < 12) return false
    const mean = this.sum / this.n, time = this.sum, { tried } = this
    this.sum = this.n = 0
    this.hold = max(0, this.hold - time)
    this.tried = null
    // Fewer pixels were no help twice over: something else sets the speed, such as a phone that
    // saves power by showing 30 frames a second. Then it may as well look good.
    if (tried?.down && mean > SLOW && mean > tried.mean * 0.95) {
      const failed = tried.failed + 1
      if (failed >= 2) {
        this.hold = 20000
        return this.#to(tried.start)
      }
      if (this.#to(this.pixels * 0.72)) {
        this.tried = { ...tried, mean, failed }
        return true
      }
      this.hold = 20000
      return this.#to(tried.start)
    }
    if (mean > SLOW) {
      if (this.hold) return false
      // It was fine until it got sharper: wait longer before the next try.
      if (tried?.up) this.patience = min(64000, this.patience * 2)
      const start = this.pixels
      if (!this.#to(this.pixels * clamp(17 / mean, 0.55, 0.88))) return false
      this.tried = { down: true, start, mean, failed: 0 }
      return true
    }
    this.good = mean < GOOD ? this.good + time : 0
    if (this.good < this.patience || !this.#to(this.pixels * 1.15)) return false
    this.tried = { up: true }
    return true
  }
}
