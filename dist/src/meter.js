// How smoothly the game runs: what the last second was like, and a summary for each kind of place.
// The picture gets coarser by itself when frames take too long, so its size counts as much as the speed.
const MOST = 250 // ms, the last box also holds everything slower

class Tally {
  constructor() {
    this.boxes = new Uint32Array(MOST + 1)
    this.n = this.sum = this.code = this.picture = 0
  }
  add(ms, code, picture) {
    this.n++
    this.sum += ms
    this.code += code
    this.picture += picture
    this.boxes[Math.min(MOST, Math.round(ms))]++
  }
  // 99 out of 100 frames were at least this quick (ms).
  slowest() {
    let left = this.n * 0.01
    for (let i = MOST; i > 0; i--) if ((left -= this.boxes[i]) <= 0) return i
    return 0
  }
  read() {
    const n = this.n || 1
    return { frames: this.n, seconds: this.sum / 1000, fps: this.sum ? (this.n * 1000) / this.sum : 0, slowest: this.slowest(), code: this.code / n, picture: this.picture / n }
  }
}

export class Meter {
  constructor() {
    this.places = new Map()
    this.recent = new Tally()
    this.now = null // the last half second, to be shown
    this.skipped = true
  }
  // The next frame says nothing: the game was paused, or out of sight.
  skip() {
    this.skipped = true
  }
  // One frame: how long since the one before (ms), how much of that our own code took (ms), how much
  // of the full picture is drawn (0..1), and the names of the places it counts for. True when `now` is new.
  frame(ms, code, picture, names) {
    if (this.skipped) {
      this.skipped = false
      return false
    }
    this.recent.add(ms, code, picture)
    for (const name of names) {
      if (!this.places.has(name)) this.places.set(name, new Tally())
      this.places.get(name).add(ms, code, picture)
    }
    if (this.recent.sum < 500) return false
    this.now = this.recent.read()
    this.recent = new Tally()
    return true
  }
  // Places with less than two seconds say too little.
  summary() {
    return [...this.places].map(([name, t]) => ({ name, ...t.read() })).filter((r) => r.seconds >= 2)
  }
}
