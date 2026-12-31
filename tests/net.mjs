// The net that clothes move with: it follows the body, keeps out of it, and settles.
import assert from 'node:assert/strict'
import { sewn, Net, pressure, ruffle, gale } from '../dist/src/net.js'

// A tube of cloth around a post: sewn tight at the top, loose further down. `over` says which of two tubes is worn over the other.
const AROUND = 20, DOWN = 14
function tube(radius, { free = 0.05, over = 0, low = 0.4, high = 1 } = {}) {
  const g = { position: [], normal: [], bone: [], hold: [], index: [], free: [], room: [], down: [], over: [], give: 0.5 }
  for (let r = 0; r < DOWN; r++) for (let a = 0; a < AROUND; a++) {
    const t = (a / AROUND) * Math.PI * 2, x = Math.cos(t), z = Math.sin(t), f = r < 2 ? 0 : free * (r / DOWN)
    g.position.push(x * radius, high - (r / (DOWN - 1)) * (high - low), z * radius), g.normal.push(x, 0, z), g.bone.push(0, 0, 0, 0), g.hold.push(255, 0, 0, 0)
    g.free.push(f), g.room.push(Math.min(f, 0.01)), g.down.push(0, -1, 0), g.over.push(over)
    if (r) {
      const b = (a + 1) % AROUND, i = r * AROUND
      g.index.push(i + a - AROUND, i + b, i + a, i + a - AROUND, i + b - AROUND, i + b)
    }
  }
  return g
}
const bones = (x = 0, y = 0, turn = 0) => [Math.cos(turn), Math.sin(turn), 0, 0, -Math.sin(turn), Math.cos(turn), 0, 0, 0, 0, 1, 0, x, y, 0, 1]
const DOWNWARDS = [0, -1, 0], run = (net, at, seconds = 2, ...more) => { for (let i = 0; i < seconds * 60; i++) net.step(1 / 60, at(i / 60), DOWNWARDS, ...more) }
const furthest = (net) => Math.max(...Array.from({ length: net.n }, (_, i) => Math.hypot(...[0, 1, 2].map((c) => net.at[i * 3 + c] - net.goal[i * 3 + c]))))
const inside = (net) => Math.max(...Array.from({ length: net.n }, (_, i) => -net.room[i] - [0, 1, 2].reduce((s, c) => s + (net.at[i * 3 + c] - net.goal[i * 3 + c]) * net.up[i * 3 + c], 0)))

const net = new Net(sewn([tube(0.15)]))
run(net, () => bones())
assert.ok(furthest(net) < 0.004, 'cloth that hangs the way it was cut stays as it is')
// Shaken, it moves, though never further than it may, and not into the body.
let most = 0
for (let i = 0; i < 120; i++) {
  net.step(1 / 60, bones(Math.sin(i / 8) * 0.2), DOWNWARDS)
  most = Math.max(most, furthest(net))
  for (let k = 0; k < net.n; k++) assert.ok(Math.hypot(...[0, 1, 2].map((c) => net.at[k * 3 + c] - net.goal[k * 3 + c])) <= net.free[k] + 1e-4)
  assert.ok(inside(net) < 1e-4, 'cloth stays out of the body')
}
assert.ok(most > 0.01, 'it swings')
for (let k = 0; k < AROUND * 2; k++) assert.ok(Math.hypot(net.at[k * 3] - net.goal[k * 3], net.at[k * 3 + 1] - net.goal[k * 3 + 1]) < 1e-6, 'what is sewn tight stays put')
// Bent over, it sags. Then it comes to rest.
run(net, () => bones(0, 0, 1.4), 3)
assert.ok(furthest(net) > 0.008, 'it sags')
const was = net.at.slice()
run(net, () => bones(0, 0, 1.4), 0.5)
assert.ok(net.at.every((v, i) => Math.abs(v - was[i]) < 0.002), 'it comes to rest')
// Another place, another time: no flying there.
net.step(1 / 60, bones(50, 9), DOWNWARDS)
assert.ok(furthest(net) < 1e-4)
net.at[5] = NaN
net.at[0] = NaN
net.step(1 / 60, bones(), DOWNWARDS)
assert.ok(net.at.every(Number.isFinite) && net.way.every(Number.isFinite), 'it recovers')
// The same movement in few or many pictures comes out alike.
const ends = [30, 60, 120].map((rate) => {
  const n = new Net(sewn([tube(0.15)]))
  for (let i = 0; i <= rate; i++) n.step(1 / rate, bones(0, 0, Math.min(1, i / rate)), DOWNWARDS)
  return n.at.slice()
})
for (const e of ends) assert.ok(e.every((v, i) => Math.abs(v - ends[1][i]) < 0.02), 'the same at any frame rate')

// Gusts throw soft cloth from side to side, and hardly move stiff cloth. What is sewn tight stays where it is.
const sway = (give, free) => {
  const n = new Net(sewn([{ ...tube(0.15, { free }), give }])), at = []
  for (let i = 0; i < 300; i++) {
    n.step(1 / 60, bones(), DOWNWARDS, [0, 0, 0], 5)
    at.push(n.at.reduce((s, v, k) => s + (k % 3 ? 0 : v - n.goal[k]), 0) / n.n)
  }
  return [Math.min(...at), Math.max(...at)]
}
const [left, right] = sway(1.1, 0.16), [a, b] = sway(0.3, 0.05), still = sway(1.1, 0)
assert.ok(left < -0.01 && right > 0.01, `soft cloth sways: ${left} to ${right}`)
assert.ok(b - a < (right - left) / 3, 'stiff cloth sways less')
assert.ok(still[1] - still[0] < 1e-6)
{
  const n = new Net(sewn([tube(0.15)])), way = n.within(new Float32Array(n.n * 6).fill(-1))
  for (let i = AROUND * 3; i < n.n; i++) {
    const at = [0, 1, 2].map((c) => way[i * 6 + c]), out = at.reduce((s, v, c) => s + v * n.normal[i * 3 + c], 0)
    assert.ok(Math.hypot(...at) <= n.free[i] + 1e-6 && out >= -n.room[i] - 1e-6 && way[i * 6 + 3] === -1, 'recorded movements stay in bounds')
  }
}
// Wind presses loose cloth against the front of a leg, blows it out behind, and keeps that restless. Without wind it hangs still.
assert.ok(pressure(-1) < -0.9 && pressure(0) > 0 && pressure(1) > 0 && ruffle(-1) === 0 && ruffle(1) === 1 && gale(0) === 0 && gale(20) > gale(8))
const blown = (speed, swing = 1) => {
  const n = new Net(sewn([{ ...tube(0.1, { free: 0.08 }), swing }])), seen = { front: [], back: [] }, low = new Float32Array(n.n * 3).fill(9), high = low.map(() => -9)
  for (let i = 0; i < 240; i++) {
    n.step(1 / 60, bones(), DOWNWARDS, [0, 0, 0], 0, [0, 0, -speed])
    if (i > 80) n.at.forEach((v, k) => ((low[k] = Math.min(low[k], v)), (high[k] = Math.max(high[k], v))))
    // The air comes from +z.
    if (i > 80) for (const [k, side] of [['front', 1], ['back', -1]]) {
      let out = 0, many = 0
      for (let p = AROUND * 6; p < n.n; p++) if (n.normal[p * 3 + 2] * side > 0.8) (out += (n.at[p * 3 + 2] - n.goal[p * 3 + 2]) * side), many++
      seen[k].push(out / many)
    }
  }
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length
  return { front: mean(seen.front), back: mean(seen.back), waves: Math.max(...high.map((v, k) => v - low[k])) }
}
const calm = blown(0), storm = blown(20), close = blown(20, 0)
assert.ok(storm.front < -0.004 && storm.back > 0.015, `pressed on in front and blown out behind: ${JSON.stringify(storm)}`)
assert.ok(storm.waves > 0.004 && calm.waves < 1e-3 && Math.abs(calm.back) < 0.004, `it flutters only in the wind: ${storm.waves}, ${calm.waves}`)
assert.ok(close.back < storm.back / 2, 'cloth that keeps its shape moves less')
// A raised thigh in a skirt lifts the top that is worn over it.
const lap = [[1, [0.05, 0.9, 0], [0.05, 0.5, 0]]], raised = [...bones(), 1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0.9, 0.9, 1], [bare, lifted] = [null, [0.12, 0.1]].map((skirt) => {
  const n = new Net(sewn([tube(0.15, { over: 1, free: 0.12 })], 4, lap, skirt))
  run(n, () => raised, 1)
  return Math.max(...Array.from({ length: n.n }, (_, i) => Math.hypot(...[0, 1, 2].map((c) => n.at[i * 3 + c] - n.goal[i * 3 + c]))))
})
assert.ok(lifted > bare + 0.01, 'a top lies over a skirt')
// Over trousers there is a crease between belly and thigh: what would be deep in it is held there, and is not pushed out over the thigh.
const pressed = [[...bones(), ...bones()], raised].map((pose) => {
  const n = new Net(sewn([tube(0.11, { over: -1, low: 0.4, high: 0.88, free: 0 }), tube(0.12, { over: 1, low: 0.7, high: 1.1, free: 0.12 })], 4, lap))
  run(n, () => pose, 1)
  return Math.min(...Array.from(n.above, (i) => n.held[i]))
})
assert.ok(pressed[1] < 0.2 && pressed[1] < pressed[0] + 1e-6, `what is in the crease is held: ${pressed}`)

// The end of a top stays over the bottoms, also when it is blown against them.
const both = new Net(sewn([tube(0.15, { over: -1, low: 0.2, high: 0.8, free: 0.03 }), tube(0.158, { over: 1, low: 0.5, high: 1.1, free: 0.06 })]))
assert.ok(both.above.length && both.below.length)
let under = 0, seen = 0
for (let i = 0; i < 200; i++) {
  both.step(1 / 60, bones(Math.sin(i / 11) * 0.12), DOWNWARDS, [6 * Math.sin(i / 30), 0, 4], 6)
  for (let k = 0; k < both.above.length; k++) {
    const a = both.above[k], from = (j) => Math.hypot(both.at[j * 3] - both.goal[0] + 0.15, both.at[j * 3 + 2])
    if (both.at[a * 3 + 1] > 0.78) continue
    seen++
    let near = both.below[0], best = 9
    for (const j of both.below) {
      const d = [0, 1, 2].reduce((s, c) => s + (both.at[a * 3 + c] - both.at[j * 3 + c]) ** 2, 0)
      if (d < best) (best = d), (near = j)
    }
    if (from(a) < from(near) - 0.004) under++
  }
}
assert.ok(under < seen * 0.01, `${under} of ${seen} points of a top got under the bottoms`)
console.log('Clothes that move: all checks passed')
