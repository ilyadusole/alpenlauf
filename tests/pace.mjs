// The picture gets coarser on a slow phone, but only if that helps, and sharp again when it can.
import assert from 'node:assert/strict'
import { Pace } from '../dist/src/pace.js'

// A phone that needs `fixed` ms for a frame and `each` ms for a million pixels, on a 60 Hz screen.
const play = (pace, seconds, fixed, each, least = 1000 / 60) => {
  let t = 0, changes = 0, ms = 0
  while (t < seconds * 1000) {
    ms = Math.max(least, fixed + (each * pace.pixels) / 1e6)
    changes += pace.frame(ms)
    t += ms
  }
  return { ms, changes }
}
const fresh = () => new Pace(5.5e5, 3e5, 8e5)

// Quick: as sharp as allowed. Slow: smooth again within a few seconds. Much too slow: the least there is.
let p = fresh()
play(p, 40, 2, 10)
assert.equal(p.pixels, 8e5)
p = fresh()
assert.ok(play(p, 4, 4, 38).ms < 21)
p = fresh()
play(p, 6, 5, 90)
assert.ok(p.pixels < 3.1e5)

// It settles down: no flickering between two sizes.
p = fresh()
play(p, 60, 4, 24)
assert.ok(play(p, 60, 4, 24).changes <= 4)
assert.ok(p.pixels > 4.5e5)

// Saving power, 30 frames a second whatever happens: the picture stays sharp.
p = fresh()
play(p, 8, 2, 10, 1000 / 30)
assert.equal(p.pixels, 5.5e5)

// A slow place, then an easy one.
p = fresh()
play(p, 6, 4, 45)
const coarse = p.pixels
play(p, 40, 4, 14)
assert.ok(coarse < 4.2e5 && p.pixels > 7e5)

// One long wait changes nothing.
p = fresh()
for (let i = 0; i < 200; i++) assert.equal(p.frame(i === 50 ? 3000 : 16.7), false)
console.log('Sharpness: all checks passed')
