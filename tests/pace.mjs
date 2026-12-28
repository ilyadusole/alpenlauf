// The picture gets coarser on a slow phone, but only if that helps, and sharp again when it can.
import assert from 'node:assert/strict'
import { Pace } from '../dist/src/pace.js'

// A phone that needs `fixed` ms for a frame and `each` ms for a million pixels. Its screen shows a new
// picture 60 times a second, so a frame that comes too late waits for the next time.
const TICK = 1000 / 60
const play = (pace, seconds, fixed, each, least = TICK) => {
  let t = 0, changes = 0, debt = 0, uneven = 0, n = 0, last = 0
  while (t < seconds * 1000) {
    const cost = Math.max(least, fixed + (each * pace.pixels) / 1e6), slot = pace.steady ? 2 : 1
    debt += cost
    const ticks = Math.max(slot, Math.floor(debt / TICK + 1e-6)), ms = ticks * TICK
    debt = Math.max(0, debt - ms)
    changes += pace.frame(ms)
    if (t > seconds * 500) uneven += ms !== last, n++
    last = ms
    t += ms
  }
  return { ms: (seconds * 500) / n, changes, uneven: uneven / n }
}
const fresh = () => new Pace(5.5e5, 3e5, 8e5)

// Quick: as sharp as allowed. Slow: smooth again within a few seconds. Much too slow: the least there is.
let p = fresh()
play(p, 40, 2, 10)
assert.equal(p.pixels, 8e5)
p = fresh()
play(p, 4, 4, 28)
assert.ok(play(p, 4, 4, 28).ms < 20)
assert.equal(p.steady, false)
p = fresh()
play(p, 6, 5, 90)
assert.ok(p.pixels < 3.6e5)
// ... and then an even 30 frames a second, not 40 uneven ones.
let r = play(p, 10, 5, 70)
assert.equal(p.steady, true)
assert.ok(r.uneven < 0.03 && Math.abs(r.ms - 1000 / 30) < 1)
p.again() // too soon
assert.equal(p.steady, true)
play(p, 180, 5, 70)
p.again()
assert.equal(p.steady, false)
// The same when it isn't the pixels that take the time, but then the picture stays sharp.
p = fresh()
play(p, 8, 24, 1)
r = play(p, 8, 24, 1)
assert.ok(p.steady && r.uneven < 0.03 && p.pixels >= 5.4e5)

// It settles down: no flickering between two sizes.
p = fresh()
play(p, 60, 4, 24)
assert.ok(play(p, 60, 4, 24).changes <= 4)
assert.ok(p.pixels > 4.5e5)

// Saving power, 30 frames a second whatever happens: the picture stays sharp.
p = fresh()
play(p, 8, 2, 10, 1000 / 30)
assert.equal(p.pixels, 5.5e5)
assert.equal(p.steady, false)

// A slow place, then an easy one.
p = fresh()
play(p, 6, 4, 32)
const coarse = p.pixels
play(p, 40, 4, 14)
assert.ok(coarse < 4.7e5 && p.pixels > 7e5)

// One long wait changes nothing.
p = fresh()
for (let i = 0; i < 200; i++) assert.equal(p.frame(i === 50 ? 3000 : 16.7), false)
console.log('Sharpness: all checks passed')
