// Keeps the game smooth: draws a coarser picture when frames take too long, and a sharper one again
// when there is time to spare. If even the coarsest is too much for 60 frames a second, it settles
// for a steady 30: that looks smoother than frames that come now sooner, now later.
import { clamp, min, max, abs } from './math.js'

const SLOW = 20.5, GOOD = 17.6 // ms for a frame

export class Pace {
  // How many pixels to draw: to begin with, at least and at most.
  constructor(pixels, least, most) {
    Object.assign(this, { pixels, least, most, steady: false, sum: 0, n: 0, rest: 0, good: 0, late: 0, since: 0, patience: 4000, hold: 0, tried: null })
  }
  // A new run: after three steady minutes, have another go at full speed.
  again() {
    if (this.since < 180000) return
    Object.assign(this, { steady: false, sum: 0, n: 0, rest: 10, good: 0, late: 0, tried: null })
  }
  #to(pixels) {
    const next = clamp(pixels, this.least, this.most), change = abs(next / this.pixels - 1) > 0.02
    if (change) this.pixels = next
    this.good = 0
    this.rest = change ? 3 : 0 // the first frames after a change say nothing
    return change
  }
  #settle() {
    this.steady = true
    this.since = 0
    this.late = 0
    this.tried = null
    this.rest = 10
  }
  // One frame of so many milliseconds. True if `pixels` has changed.
  frame(ms) {
    if (ms > 250) return false // a hiccup, or back from another tab
    if (this.steady) this.since += ms
    if (this.rest > 0) return this.rest--, false
    this.sum += ms
    this.n++
    if (this.sum < 450 || this.n < 10) return false
    const mean = this.sum / this.n, time = this.sum, { tried } = this, twice = this.steady ? 2 : 1, slow = SLOW * twice - (twice - 1) * 3
    this.sum = this.n = 0
    this.hold = max(0, this.hold - time)
    this.tried = null
    // Fewer pixels were no help twice over: something else sets the speed.
    if (tried?.down && mean > slow && mean > tried.mean * 0.95) {
      const failed = tried.failed + 1
      if (failed < 2 && this.#to(this.pixels * 0.72)) {
        this.tried = { ...tried, mean, failed }
        return true
      }
      // Exactly 30 frames a second: the phone saves power, and may as well look good.
      this.hold = 20000
      if (abs(mean - 1000 / 30) > 1.5) this.#settle()
      return this.#to(tried.start)
    }
    if (mean > slow) {
      // It was fine until it got sharper: wait longer before the next try.
      if (tried?.up) this.patience = min(64000, this.patience * 2)
      const start = this.pixels
      if (!this.hold && this.#to(this.pixels * clamp((17 * twice) / mean, 0.55, 0.88))) {
        this.tried = { down: true, start, mean, failed: 0 }
        return true
      }
      this.good = 0
      this.late += time
      if (!this.steady && this.late > 1800 && abs(mean - 1000 / 30) > 1.5) this.#settle()
      return false
    }
    this.late = max(0, this.late - time)
    this.good = mean < GOOD * twice ? this.good + time : 0
    if (this.good < this.patience || !this.#to(this.pixels * 1.15)) return false
    this.tried = { up: true }
    return true
  }
}
