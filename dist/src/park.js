// Shaped snow: jumps, the half-pipe, half bowls and rails, and the ski bridge. All of it is laid on
// top of the mountain as small functions of position, so that skis, tests and graphics agree.
// In a shape's own frame u runs along (dx, dz) and v to its right.
import { smooth, sqrt, abs, hypot, max, min, mix, hash } from './math.js'

const arc = (d, r) => r - sqrt(max(0, r * r - d * d))

export function kicker(x, z, dx, dz, size) {
  const len = 7 + size * 4.5, h = 0.9 + size * 1.15, w = 2.6 + size * 0.9
  return { kind: 'kicker', x, z, dx, dz, h, w, len, grid: [0, len, 20, -w - 1.05, w + 1.05, 14], face: true,
    up: (u, v) => (u < 0 || u > len || abs(v) > w + 1 ? 0 : h * (u / len) ** 1.75 * smooth(w + 1, w, abs(v))) }
}
// Half-pipe: a flat bottom, walls of 5 m that end almost upright, a deck to walk on, and banks outside.
export function halfpipe(x, z, dx, dz, len) {
  const flat = 3.4, r = 5.4, reach = 0.94 * r, lip = flat + reach, deck = lip + 2.2, foot = deck + 9, top = arc(reach, r)
  return { kind: 'pipe', x, z, dx, dz, len, lip, top, grid: [0, len, Math.round(len / 2.4), -foot, foot, 68],
    up(u, v) {
      const a = abs(v)
      if (u < 0 || u > len || a > foot) return 0
      const y = a < flat ? 0 : a < lip ? arc(a - flat, r) : a < deck ? top : top * smooth(foot, deck, a)
      return y * smooth(0, 13, u) * smooth(len, len - 10, u)
    },
    wall: (u, v) => (u > 8 && u < len - 6 && abs(abs(v) - lip) < 2.3 ? [0, v > 0 ? 1 : -1] : null) }
}
// Half bowl: the far half of a round bowl. Ride in, up the wall and out again.
export function bowl(x, z, dx, dz, size = 1) {
  const flat = 7.5 * size, r = 5, reach = 0.9 * r, lip = flat + reach, deck = lip + 1.8, foot = deck + 8, top = arc(reach, r)
  return { kind: 'bowl', x, z, dx, dz, lip, top, grid: [-foot * 0.35, foot, 34, -foot, foot, 52],
    up(u, v) {
      const d = hypot(u, v)
      if (d < flat || d > foot) return 0
      const y = d < lip ? arc(d - flat, r) : d < deck ? top : top * smooth(foot, deck, d)
      return y * smooth(-0.28, 0.3, u / d)
    },
    wall(u, v) {
      const d = hypot(u, v)
      return abs(d - lip) < 2 && u / d > 0.05 ? [u / d, v / d] : null
    } }
}

const COLOURS = [0xd8342b, 0x2467c9, 0xf2b61f, 0x2a9d62, 0xe2571f]
// The freestyle area on the Snowpark run. Its middle is kept clear.
export function buildPark(run, world) {
  const shapes = [], rails = []
  const at = (f, off) => {
    // (Dorfwiese crosses higher up. The park begins below that.)
    const s = (0.385 + (f - 0.3) * 0.86) * run.length, p = world.onRun(run, s), q = world.onRun(run, s + 8), l = hypot(q.x - p.x, q.z - p.z) || 1, dx = (q.x - p.x) / l, dz = (q.z - p.z) / l
    return [p.x + dz * off, p.z - dx * off, dx, dz]
  }
  const rail = (f, off, kind, len, h, n) => {
    const [x, z, dx, dz] = at(f, off)
    // A little ramp leads up to it.
    const ramp = 4.6, up = h + 0.12
    shapes.push({ kind: 'kicker', x, z, dx, dz, h: up, w: 1.4, len: ramp, grid: [0, ramp, 8, -2.3, 2.3, 10], face: true, up: (u, v) => (u < 0 || u > ramp || abs(v) > 2.2 ? 0 : up * (u / ramp) ** 1.5 * smooth(2.2, 1.4, abs(v))) })
    const a = ramp + 0.9, x0 = x + dx * a, z0 = z + dz * a, x1 = x + dx * (a + len), z1 = z + dz * (a + len)
    rails.push({ kind, x0, z0, x1, z1, dx, dz, len, h, y0: world.ground(x0, z0) + h, y1: world.ground(x1, z1) + h * (kind === 'down' ? 0.45 : 1), arch: kind === 'rainbow' ? 1.35 : 0, width: kind === 'box' ? 0.55 : 0.16, colour: COLOURS[n % COLOURS.length] })
  }
  rail(0.3, -10, 'box', 9, 0.4, 0)
  rail(0.3, -20, 'rail', 11, 0.6, 1)
  rail(0.3, 26, 'rainbow', 10, 0.5, 2)
  rail(0.335, -14, 'rail', 14, 0.75, 3)
  rail(0.335, 30, 'box', 12, 0.55, 4)
  shapes.push(kicker(...at(0.305, 13), 0.55), kicker(...at(0.345, 15), 1), kicker(...at(0.39, 17), 1.6), kicker(...at(0.39, -13), 0.8), kicker(...at(0.435, -18), 1.3), kicker(...at(0.44, 18), 2.1))
  // Half bowls on both sides, opening towards the middle.
  for (const [f, off, side] of [[0.49, 27, 1], [0.53, -27, -1], [0.57, 28, 1]]) {
    const [x, z, dx, dz] = at(f, off), t = 0.62
    const ax = dx * t + dz * side * (1 - t), az = dz * t - dx * side * (1 - t), l = hypot(ax, az)
    shapes.push(bowl(x, z, ax / l, az / l, 0.85))
  }
  shapes.push(halfpipe(...at(0.625, 21), 132))
  rail(0.63, -12, 'rail', 16, 0.7, 0)
  rail(0.63, -24, 'box', 14, 0.5, 1)
  rail(0.67, -17, 'down', 18, 1, 2)
  rail(0.7, -10, 'rainbow', 12, 0.5, 3)
  shapes.push(kicker(...at(0.73, -20), 1.2), kicker(...at(0.755, 14), 1.8), kicker(...at(0.79, -14), 2.6))
  return { shapes, rails }
}

// A few jumps at the side of the other runs.
export function sideJumps(run, world) {
  return [0, 1, 2].map((k) => {
    const s = run.length * (0.2 + k * 0.23 + 0.1 * hash(run.n, k)), p = world.onRun(run, s), q = world.onRun(run, s + 6), l = hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / l, dz = (q.z - p.z) / l
    const off = (hash(run.n, k, 1) > 0.5 ? 1 : -1) * min(12, p.w - 4.5)
    return kicker(p.x + dz * off, p.z - dx * off, dx, dz, 0.45 + hash(run.n, k, 2) * 0.5)
  })
}

// The bridge that carries one run over another.
export function buildBridge(b, world) {
  const end = (u) => world.ground(b.x + b.dx * u, b.z + b.dz * u), y0 = end(-b.reach), y1 = end(b.reach)
  return { ...b, half: 6.6, y0, y1, deck: (u) => mix(y0, y1, (u + b.reach) / (2 * b.reach)) + 0.28 * smooth(b.reach, b.reach - 3, abs(u)) + 0.5 * (1 - (u / b.reach) ** 2) }
}
