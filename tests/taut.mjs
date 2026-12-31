// Elastic straps take the shortest way over the body: taut.js.
import assert from 'node:assert/strict'
import { COLS, Taut, strung } from '../dist/src/taut.js'

const ROWS = 40, HALF = 0.005, R = 0.1, still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
// Straps down a body, which is as thick as `thick(y)`. Each is { turn(share), from, to, fork }, and ends at `down` times its length.
const over = (thick, straps, bone = () => 0) => {
  const edge = { p: [], n: [], b: [] }, strip = { p: [], n: [], b: [] }, bands = []
  const at = (to, a, y, x = 0) => {
    const r = thick(y)
    to.p.push(r * Math.sin(a) + x * Math.cos(a), y, r * Math.cos(a) - x * Math.sin(a)), to.n.push(Math.sin(a), 0, Math.cos(a)), to.b.push(bone(y))
  }
  for (const { turn, from = 0, to = 1, fork = -1 } of straps) {
    bands.push({ at: edge.b.length, strip: strip.b.length, rows: ROWS, from: fork < 0 ? 3 : 0, half: Array(ROWS).fill(HALF), fork })
    for (let i = 0; i < ROWS; i++) {
      const t = i / (ROWS - 1), y = -0.4 * (from + (to - from) * t)
      for (const x of [-HALF, HALF]) at(edge, turn(t), y, x)
      for (let c = 0; c < COLS; c++) at(strip, turn(t) + ((c / (COLS - 1)) * 2 - 1) * 1.25, y)
    }
  }
  const all = (k) => [...edge[k], ...strip[k]], n = edge.b.length
  return strung({ edges: n, bands: bands.map((b) => ({ ...b, strip: b.strip + n })), position: all('p'), normal: all('n'), bone: all('b'), hold: all('b').map(() => 255) }, 1)
}
const long = (p, from = 0) => {
  let sum = 0
  for (let i = from + 1; i < p.length / 3; i++) sum += Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2], p[i * 3 + 2] - p[i * 3 - 1])
  return sum
}
const settle = (t, bones, times = 30) => {
  const taut = new Taut(t)
  for (let k = 0; k < times; k++) taut.step(bones)
  return taut
}

const checks = {
  'a strap that bulges to the side goes straight round a leg'() {
    // Rolled out flat, the shortest way on a cylinder is a straight line.
    const taut = settle(over(() => R, [{ turn: (t) => t * 0.8 + 0.5 * Math.sin(Math.PI * t) }]), still), { p } = taut.lines[0], from = 3 * 3
    const a = Math.atan2(p[from], p[from + 2]), down = p[from + 1] + 0.4, best = Math.hypot(down, R * (0.8 - a))
    assert.ok(long(p, 3) < best * 1.004 && long(p, 3) > best * 0.99, `${long(p, 3)}, ${best}`)
    for (let i = 0; i < ROWS; i++) assert.ok(Math.hypot(p[i * 3], p[i * 3 + 2]) > R * 0.995, 'into the leg')
  },
  'it bridges a hollow, and lies on what bulges'() {
    const hollow = settle(over((y) => R - 0.03 * Math.sin((-y / 0.4) * Math.PI) ** 2, [{ turn: () => 0 }]), still).lines[0].p
    assert.ok(long(hollow, 3) < 0.375 && hollow[20 * 3 + 2] > R - 0.006, `${long(hollow, 3)}, ${hollow[20 * 3 + 2]}`)
    const thick = (y) => R + 0.03 * Math.sin((-y / 0.4) * Math.PI) ** 2, bulge = settle(over(thick, [{ turn: () => 0 }]), still).lines[0].p
    for (let i = 0; i < ROWS; i++) assert.ok(Math.hypot(bulge[i * 3], bulge[i * 3 + 2]) > thick(bulge[i * 3 + 1]) - 0.002)
  },
  'both of its ends stay where they are held, and it goes with the body'() {
    // The lower half turns by a right angle, forwards or backwards.
    const lower = (s) => [1, 0, 0, 0, 0, 0, s, 0, 0, -s, 0, 0, 0, -0.2, 0.2 * s, 1]
    for (const s of [-1, 1]) {
      const bones = [...still, ...lower(s)], taut = settle(over(() => R, [{ turn: () => 0.6 }], (y) => +(y < -0.2)), bones), { p } = taut.lines[0], { now } = taut
      for (const i of [0, 1, 2, 3, ROWS - 1]) for (let c = 0; c < 3; c++) assert.ok(Math.abs(p[i * 3 + c] - (now[i * 6 + c] + now[i * 6 + 3 + c]) / 2) < 1e-6, 'an end came off')
      const plain = Array.from({ length: ROWS * 3 }, (_, k) => (now[Math.floor(k / 3) * 6 + (k % 3)] + now[Math.floor(k / 3) * 6 + 3 + (k % 3)]) / 2)
      assert.ok(long(p, 3) < long(plain, 3) * 0.97, `${long(p, 3)} of ${long(plain, 3)}`)
      assert.ok(taut.way.every(Number.isFinite))
      // It comes to rest.
      const was = p.slice()
      taut.step(bones)
      assert.ok(p.every((v, k) => Math.abs(v - was[k]) < 2e-4), 'it never rests')
    }
  },
  'what the shaders are told puts it there'() {
    const turned = [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0.3, 0.1, -0.2, 1], taut = settle(over(() => R, [{ turn: (t) => 0.5 * Math.sin(Math.PI * t) }]), turned), { way, position: P, lines } = taut
    for (let i = 0; i < ROWS; i++) {
      const mid = [0, 0, 0]
      for (const e of [0, 1]) for (let c = 0; c < 3; c++) {
        const j = i * 2 + e, at = [0, 1, 2].map((k) => P[j * 3 + k] + way[j * 6 + k])
        mid[c] += (turned[c] * at[0] + turned[4 + c] * at[1] + turned[8 + c] * at[2] + turned[12 + c]) / 2
      }
      assert.ok(Math.hypot(...mid.map((v, c) => v - lines[0].p[i * 3 + c])) < 0.0015, `row ${i}`)
    }
  },
  'one that forks stays in one piece, and pulls into a Y'() {
    const taut = settle(over(() => R, [{ turn: () => 0, to: 0.6 }, { turn: (t) => -0.35 * t, from: 0.6, fork: 0 }, { turn: (t) => 0.35 * t, from: 0.6, fork: 0 }]), still), [trunk, a, b] = taut.lines.map(({ p }) => p), end = [...trunk.slice(-3)]
    for (const p of [a, b]) for (let c = 0; c < 3; c++) assert.ok(Math.abs(p[c] - end[c]) < 1e-3)
    assert.ok(Math.abs(end[0]) < 1e-3 && a[(ROWS - 1) * 3] < -0.02 && b[(ROWS - 1) * 3] > 0.02)
  },
}
for (const [name, run] of Object.entries(checks)) run(), console.log(`ok   ${name}`)
