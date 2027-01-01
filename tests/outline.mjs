// The four corners around a picture: nothing that is drawn lies outside, and little else inside.
import assert from 'node:assert/strict'
import { outline, room } from '../dist/src/outline.js'

const W = 64, H = 64, area = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % 4]; return s + x * v - u * y }, 0) / 2
const shapes = {
  tree: [(x, y) => y > 4 && y < 58 && Math.abs(x - 32) < (58 - y) * 0.25, 0.22],
  ragged: [(x, y) => y > 3 && y < 60 && Math.abs(x - 32) < 3 + (60 - y) * (y % 7 < 3 ? 0.3 : 0.12), 0.42],
  ball: [(x, y) => Math.hypot(x - 32, y - 20) < 15, 0.28],
  dot: [(x, y) => x === 10 && y === 50, 0.02],
  all: [() => true, 1.01],
}
for (const [name, [has, most]] of Object.entries(shapes)) {
  const p = outline(has, W, H), size = area(p)
  assert.equal(p.length, 4)
  assert.ok(size > 0 && size < most, `${name}: ${size.toFixed(3)} of the picture, and the right way round`)
  const inside = (x, y) => p.every(([a, b], i) => { const [c, d] = p[(i + 1) % 4]; return (c - a) * (y - b) - (d - b) * (x - a) >= -1e-6 })
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (has(x, y)) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) assert.ok(inside((x + i) / W, (y + j) / H), `${name} at ${x}, ${y}`)
  const far = room(p, 1), large = area(p.map(([x, y, a, b]) => [x + a * far, y + b * far]))
  assert.ok(name === 'all' ? far < 1e-5 : Math.abs(large - 1) < 1e-3, `${name}: as large as the picture when ${far} further out`)
  // Moved out by a little, every side is that far away.
  const out = p.map(([x, y, a, b]) => [x + a * 0.02, y + b * 0.02])
  p.forEach(([x, y], i) => { const [a, b] = out[i], [c, d] = out[(i + 1) % 4], far = ((c - a) * (y - b) - (d - b) * (x - a)) / Math.hypot(c - a, d - b); assert.ok(Math.abs(far - 0.02) < 1e-6, `${name}: side ${i} is ${far} away`) })
}
assert.deepEqual(outline(() => false, 2 * W, H).map(([x, y]) => [x, y]), [[0, 0], [2, 0], [2, 1], [0, 1]], 'an empty picture is drawn whole')
console.log('Outlines: all checks passed')
