// The smallest shape with four corners around what is in a picture. A tree fills little of a rectangle, and every empty pixel in that costs
// almost as much as one of the tree. See trees.js.
import { abs, hypot, max, min } from './math.js'

const area = (p) => abs(p.reduce((sum, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return sum + x * v - u * y }, 0)) / 2

/** The convex outline of some points, counter-clockwise. */
function around(points) {
  const all = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => {
    const out = []
    for (const p of list) {
      while (out.length > 1 && (out.at(-1)[0] - out.at(-2)[0]) * (p[1] - out.at(-2)[1]) - (out.at(-1)[1] - out.at(-2)[1]) * (p[0] - out.at(-2)[0]) <= 0) out.pop()
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(all), ...half([...all].reverse())]
}

// Leaves out one side after the other, always the one that adds the least, by drawing out the two beside it until they meet.
function fewer(shape, corners) {
  while (shape.length > corners) {
    let best = null
    const n = shape.length
    for (let i = 0; i < n; i++) {
      const a = shape[(i + n - 1) % n], b = shape[i], c = shape[(i + 1) % n], d = shape[(i + 2) % n], r = [b[0] - a[0], b[1] - a[1]], s = [c[0] - d[0], c[1] - d[1]], x = r[0] * s[1] - r[1] * s[0]
      if (abs(x) < 1e-12) continue
      const t = ((d[0] - a[0]) * s[1] - (d[1] - a[1]) * s[0]) / x, u = ((d[0] - a[0]) * r[1] - (d[1] - a[1]) * r[0]) / x
      if (t < 1 || u < 1) continue
      const p = [a[0] + r[0] * t, a[1] + r[1] * t], more = area([b, p, c])
      if (!best || more < best.more) best = { more, i, p }
    }
    if (!best) return null
    shape = shape.map((p, i) => (i === best.i ? best.p : p)).filter((_, i) => i !== (best.i + 1) % n)
  }
  return shape
}

/** How far all sides can go out before the shape is as large as the whole picture, which is `wide` heights across. */
export function room(corners, wide) {
  let least = 0, most = 1
  for (let i = 0; i < 20; i++) {
    const m = (least + most) / 2
    if (area(corners.map(([x, y, a, b]) => [x + a * m, y + b * m])) < wide) least = m
    else most = m
  }
  return least
}

/**
 * `drawn(x, y)` tells whether a pixel of a picture of `w` by `h` is drawn. Returns four corners counter-clockwise, or those of the whole picture if
 * nothing smaller will do. Each is [x, y, outX, outY], measured in heights of the picture: where it is, and which way it goes to move all
 * sides out by 1. From afar a pixel covers more of the picture, so there the shape has to be a little larger.
 */
export function outline(drawn, w, h) {
  const points = []
  for (let y = 0; y < h; y++) {
    let from = -1, to = -1
    for (let x = 0; x < w; x++) if (drawn(x, y)) from < 0 && (from = x), (to = x)
    if (from >= 0) for (const v of [y, y + 1]) points.push([from / h, v / h], [(to + 1) / h, v / h])
  }
  const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], tries = [box(0, 0, w / h, 1)]
  if (points.length) {
    const shape = around(points), four = fewer(shape, 4), [x, y] = [0, 1].map((c) => shape.map((p) => p[c]))
    tries.push(box(min(...x), min(...y), max(...x), max(...y)))
    if (four?.length === 4) tries.push(four)
  }
  const best = tries.reduce((a, b) => (area(b) < area(a) ? b : a))
  return best.map(([x, y], i) => {
    // How the sides before and after it face.
    const [a, b] = [best[(i + 3) % 4], best[(i + 1) % 4]], l = hypot(x - a[0], y - a[1]), m = hypot(b[0] - x, b[1] - y), p = [(y - a[1]) / l, (a[0] - x) / l], q = [(b[1] - y) / m, (x - b[0]) / m], k = 1 + p[0] * q[0] + p[1] * q[1]
    return [x, y, (p[0] + q[0]) / k, (p[1] + q[1]) / k]
  })
}
