// The ends of a scarf hang, stream and stay outside of the body: scarf.js.
import assert from 'node:assert/strict'
import { measure, Scarf } from '../dist/src/scarf.js'

const still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], NECK = 1.42, wide = 0.17, deep = 0.12
// A trunk that is an oval all the way up, and a wrap around the neck. The skier looks to -z.
const position = [], kinds = []
for (let y = 0.75; y < 1.4; y += 0.01) for (let a = 0; a < 90; a++) position.push(Math.sin((a * Math.PI) / 45) * wide, y, Math.cos((a * Math.PI) / 45) * deep), kinds.push(1)
for (let y = 1.39; y < 1.46; y += 0.01) for (let a = 0; a < 90; a++) position.push(Math.sin((a * Math.PI) / 45) * 0.1, y, Math.cos((a * Math.PI) / 45) * 0.1), kinds.push(2)
const make = () => new Scarf(measure(position, (i) => kinds[i], NECK, -1), { neck: 3, trunk: [[0, 0], [1, 1.03], [2, 1.19]], legs: [] })
const bones = (...m) => [0, 1, 2, 3].flatMap((b) => m[b] || still), run = (s, seconds, m, air, dt = 1 / 60, each = () => {}) => { for (let t = 0; t < seconds; t += dt) s.step(dt, m, [0, -1, 0], [0, 0, 0], air), each(s) }
const half = (s) => s.n / 2, at = (s, i) => [...s.at.slice(i * 3, i * 3 + 3)]
const inside = (s) => {
  let most = 0
  for (let i = 0; i < s.n; i++) {
    const [x, y, z] = at(s, i), r = Math.hypot(x / wide, z / deep)
    if (y < 1.36 && r < 1) most = Math.max(most, (1 - r) * deep)
  }
  return most
}
// Below the first few centimetres, which come out from under the wrap.
const long = (s) => Math.max(...s.threads.filter(([a, , , much]) => much === 1 && a % half(s) >= 15).map(([a, b, l]) => Math.hypot(...at(s, a).map((v, c) => v - at(s, b)[c])) / l))

const checks = {
  'standing, one end hangs in front and one behind, on the body'() {
    const s = make()
    run(s, 2, bones(), [0, 0, 0])
    const front = at(s, half(s) - 3), back = at(s, s.n - 3)
    assert.ok(front[2] < -deep * 0.8 && front[1] < 1.05 && back[2] > deep * 0.6 && back[1] < 0.9, `${front}, ${back}`)
    assert.ok(inside(s) < 0.003, `${inside(s)} m inside`)
    assert.ok(long(s) < 1.06, `${long(s)} times as long`)
  },
  'and comes to rest'() {
    const s = make()
    run(s, 4, bones(), [0, 0, 0])
    const was = s.at.slice()
    run(s, 0.1, bones(), [0, 0, 0])
    assert.ok(s.at.every((v, i) => Math.abs(v - was[i]) < 0.002))
  },
  'the faster, the higher it streams, and never gets longer or in'() {
    const high = [3, 10, 24].map((v) => {
      const s = make()
      let sum = 0, many = 0, worst = 0, stretched = 0
      run(s, 1, bones(), [0, 0, v])
      run(s, 1.5, bones(), [0, 0, v], 1 / 60, () => { (sum += s.at[(s.n - 3) * 3 + 1]), many++, (worst = Math.max(worst, inside(s))), (stretched = Math.max(stretched, long(s))) })
      assert.ok(worst < 0.012 && stretched < 1.2, `${v} m/s: ${worst} m inside, ${stretched} times as long`)
      return sum / many
    })
    assert.ok(high[0] < high[1] - 0.1 && high[1] < high[2] && high[2] > 1.15, `${high}`)
  },
  'it ripples in the wind'() {
    const s = make(), seen = []
    run(s, 1, bones(), [0, 0, 15])
    run(s, 1, bones(), [0, 0, 15], 1 / 60, () => seen.push(at(s, s.n - 3)))
    const spread = [0, 1, 2].map((c) => Math.max(...seen.map((p) => p[c])) - Math.min(...seen.map((p) => p[c])))
    assert.ok(Math.max(...spread) > 0.03, `${spread}`)
  },
  'a body with few and large triangles is as thick as it looks'() {
    // Eight points around, at the upper and at the lower end.
    const P = [], index = []
    for (const y of [0.7, 1.38]) for (let a = 0; a < 8; a++) P.push(Math.sin((a * Math.PI) / 4) * 0.16, y, Math.cos((a * Math.PI) / 4) * 0.16)
    for (let a = 0; a < 8; a++) index.push(a, (a + 1) % 8, a + 8, a + 8, (a + 1) % 8, ((a + 1) % 8) + 8)
    const { far } = measure(P, () => 1, NECK, -1, index)
    for (let l = 2; l < 20; l++) for (let a = 0; a < 36; a++) assert.ok(far[l * 36 + a] > 0.145 && far[l * 36 + a] < 0.162, `${l}, ${a}: ${far[l * 36 + a]}`)
  },
  'what is seen is whole, also after a jolt, a long frame or a bent back'() {
    const bent = [1, 0, 0, 0, 0, 0.5, -0.866, 0, 0, 0.866, 0.5, 0, 0, 0.5, 0.9, 1], s = make()
    run(s, 0.5, bones(), [0, 0, 10])
    s.step(0.7, bones(still, still, bent, bent), [0, -1, 0], [5, 0, 0], [0, 0, 30])
    s.step(0, bones(still, still, bent, bent), [0, -1, 0])
    run(s, 0.5, bones(), [4, -9, 12], 1 / 20)
    assert.ok(s.position.every(Number.isFinite) && s.normal.every(Number.isFinite) && s.at.every((v) => Math.abs(v) < 3))
    for (let i = 0; i < s.count; i++) assert.ok(Math.abs(Math.hypot(...s.normal.slice(i * 3, i * 3 + 3)) - 1) < 0.35)
    assert.ok(Math.max(...s.index) < s.count)
  },
}
for (const [name, check] of Object.entries(checks)) check(), console.log(`ok   ${name}`)
const s = make(), t = performance.now()
run(s, 5, bones(), [0, 0, 15])
console.log(`     ${((performance.now() - t) / 300).toFixed(2)} ms a frame`)
