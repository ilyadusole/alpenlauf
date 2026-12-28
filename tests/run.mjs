import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
globalThis.fetch = async (url) => new Response(await readFile(url))
const { step, fresh, finish, gates } = await import('../dist/ski.js')
const { width, pitch, point, route } = await import('../dist/course.js')
const dt = 1 / 120
function tick(p, steer = 0, brake = 0, tuck = 0) {
  step(p, { steer, brake, tuck, edge: false }, dt, () => {})
  assert.ok(Number.isFinite(p.v) && Math.abs(p.x) < width(p.d))
}
const p = fresh()
p.v = 3.8
for (let i = 0; i < 80; i++) tick(p, 1)
assert.ok(p.x > 1 && p.heading > 0.8 && p.turn > 0.4)
const x = p.x
for (let i = 0; i < 200; i++) tick(p, -1)
assert.ok(p.x < x && p.heading < -0.8 && p.turn < -0.4 && p.stamps === 1)
p.h = 0.001
p.vy = 4.65
for (let i = 0; i < 140; i++) tick(p)
assert.ok(p.h === 0 && p.stamps === 3)
for (let i = 0; i < 200; i++) tick(p, 0, 1)
assert.equal(p.v, 0)
for (let i = 0; i < 80; i++) tick(p)
assert.ok(p.v > 0)
assert.equal(Math.round(route(0, 4) - route(finish, 4)), 424)
for (let d = 0; d <= finish; d++) {
  assert.ok(pitch(d) > 0 && point(d).every(Number.isFinite))
  assert.ok(Math.abs(point(d)[1] - route(d, 4)) < 0.4)
}
for (let mode of ['straight', 'race', 'right', 'left', 'tuck']) {
  let p = fresh()
  p.v = 3.8
  p.race = mode === 'race'
  for (let i = 0; i < 300 * 120 && p.d < finish; i++) {
    const g = gates[p.passed] || { x: 0, d: finish }
    const steer =
      mode === 'right'
        ? 1
        : mode === 'left'
          ? -1
          : p.race
            ? Math.max(-1, Math.min(1, ((g.x - p.x) / Math.max(8, g.d - p.d)) * 1.25))
            : 0
    tick(p, steer, 0, mode === 'tuck' ? 1 : 0)
  }
  console.log(
    mode,
    p.d,
    Math.round(p.t) + ' s',
    Math.round(p.top * 3.6) + ' km/h',
    p.hits + ' gates',
  )
  assert.equal(p.d, finish)
  if (p.race) assert.equal(p.hits, 16)
  else assert.equal(p.passed, 0)
  if (mode === 'straight') {
    assert.ok(p.t > 100 && p.t < 135)
    assert.ok(p.top * 3.6 < 50)
  }
  if (mode === 'tuck') {
    assert.ok(p.stamps & 4)
    assert.ok(p.top * 3.6 > 60 && p.top * 3.6 < 85)
  }
}
