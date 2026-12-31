// Cloth that is worn: a net of points that goes along with the body, and sags, swings and creases on the way. Every point has a place on
// the body, where skinning alone would put it, and may leave that by so much: not at all where the cloth is sewn tight, further where it is
// loose, and never into the skin. What is seen is much finer than the net, and hangs on it: see loose.js.
import { min, max, abs, hypot, sqrt, sin, ceil, exp, clamp, smooth } from './math.js'

/**
 * Puts pieces of cloth into one net: [{ position, normal, bone, hold, index, free, room, down, give }], with `bones` bones to a point. `free` is
 * how far a point may leave its place (m), `room` how far of that it may go towards the skin, `down` which way it hung when it was cut, and
 * `give` how soft it is, from 0 to 1. With `swing`, up to 1, it hangs by itself rather than keeping its shape, and the wind gets into it. `thighs`: [bone, [x, y, z] of the hip, the same of the knee] for each.
 * `skirt`: how thick the thighs are with a skirt on, at the upper end and at the knee. It isn't in here, but a top has to lie over it.
 */
export function sewn(pieces, bones = 4, thighs = [], skirt = null) {
  const out = { position: [], normal: [], bone: [], hold: [], free: [], room: [], down: [], over: [], edge: [], give: [], swing: [], index: [] }
  for (const g of pieces) {
    const base = out.free.length, more = (a, b) => { for (const v of b) a.push(v) }
    for (const v of g.index) out.index.push(base + v)
    for (const k of ['position', 'normal', 'bone', 'hold', 'free', 'room', 'down', 'over']) more(out[k], g[k])
    more(out.edge, g.edge || g.free.map(() => 0))
    more(out.give, g.free.map(() => g.give))
    more(out.swing, g.free.map(() => g.swing || 0))
  }
  const { index, position: P } = out, n = out.free.length, long = (a, b) => hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]), sides = new Map(), threads = [], bends = [], once = new Map()
  for (let i = 0; i < index.length; i += 3) for (let e = 0; e < 3; e++) {
    const a = index[i + e], b = index[i + ((e + 1) % 3)], c = index[i + ((e + 2) % 3)], key = min(a, b) * n + max(a, b)
    // Two triangles with a side in common: their far corners say how much the cloth is bent there.
    if (sides.has(key)) bends.push([sides.get(key), c]), once.delete(key)
    else sides.set(key, c), threads.push([a, b]), once.set(key, [a, b])
  }
  // Hems: each point of one, and the two beside it.
  const hems = [], next = new Map()
  for (const [a, b] of once.values()) if (out.edge[a] && out.edge[b]) for (const [i, j] of [[a, b], [b, a]]) next.has(i) ? next.get(i).push(j) : next.set(i, [j])
  for (const [i, [a, b, c]] of next) if (b !== undefined && c === undefined && out.free[i] > 0.0005) hems.push([i, a, b])
  // The end of a top lies over the bottoms: `above` are its points, and `below` those of the bottoms that it can come to lie on.
  const above = [], below = []
  if (skirt || out.over.some((v) => v < 0)) for (let i = 0; i < n; i++) if (out.over[i] > 0) above.push(i)
  const low = min(...above.map((i) => P[i * 3 + 1]))
  for (let i = 0; i < n; i++) if (out.over[i] < 0 && P[i * 3 + 1] > low - 0.2 && above.length) below.push(i)
  // How thick the thighs are with these bottoms on, at the upper end and at the knee.
  const rods = thighs.map(([bone, a, b]) => {
    if (skirt) return [bone, ...a, ...b, ...(above.length ? skirt : [0, 0])]
    const d = b.map((v, c) => v - a[c]), l = d.reduce((sum, v) => sum + v * v, 0), sum = [0, 0], many = [0, 0]
    for (const i of below) {
      const p = [0, 1, 2].map((c) => P[i * 3 + c] - a[c]), t = (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / l, end = t > 0.12 && t < 0.35 ? 0 : t > 0.35 && t < 0.6 ? 1 : -1
      if (end >= 0 && P[i * 3] * a[0] > 0) (sum[end] += hypot(...p.map((v, c) => v - d[c] * t))), many[end]++
    }
    return [bone, ...a, ...b, many[0] ? sum[0] / many[0] : 0, many[1] ? sum[1] / many[1] : many[0] ? sum[0] / many[0] : 0]
  }).filter((r) => r[7])
  const beside = above.map(() => []), place = new Map(above.map((i, k) => [i, k]))
  for (const [a, b] of threads) for (const [i, j] of [[a, b], [b, a]]) if (place.has(i)) beside[place.get(i)].push(j)
  // Threads that can't move, as both of their ends are sewn tight, need no work.
  const loose = ([a, b]) => out.free[a] > 0.0005 || out.free[b] > 0.0005, list = (all) => all.filter(loose), T = list(threads), B = list(bends)
  return {
    n, rods, hems: Uint16Array.from(hems.flat()), above: Uint16Array.from(above), below: Uint16Array.from(below), beside: Uint16Array.from(beside.flat()), off: Float32Array.from(above, (i) => out.over[i]), sides: Uint8Array.from(beside, (l) => l.length), on: new Uint16Array(above.length), even: new Float32Array(above.length * 3), position: Float32Array.from(P), normal: Float32Array.from(out.normal), bone: Uint8Array.from(out.bone), hold: Float32Array.from(out.hold, (v) => v / 255), bones, down: Float32Array.from(out.down), free: Float32Array.from(out.free), room: Float32Array.from(out.room), give: Float32Array.from(out.give), swing: Float32Array.from(out.swing),
    index: Uint16Array.from(index), threads: Uint16Array.from(T.flat()), long: Float32Array.from(T, ([a, b]) => long(a, b)), bends: Uint16Array.from(B.flat()), wide: Float32Array.from(B, ([a, b]) => long(a, b)),
  }
}

const DEEP = [0.55, 0.95] // how far from the middle of a thigh, next to how thick it is, cloth is held, and where it is free
const BENT = 0.6 // and how much further that goes with a bent hip
// ---- The wind ----
const HARD = 60, DRAG = 0.5 // how hard fast air presses on cloth (m/s²), and how much of that takes it along
/** How hard air at `speed` (m/s) presses. Real air would press thin cloth ten times as hard, which looks the same as cloth can't go further. */
export const gale = (speed) => HARD * min(1, speed / 22) ** 1.2
/** How that is spread around a leg or a body, by which way the cloth faces: `c` is -1 for right into the wind and 1 for away from it. It is pressed on in front,
 * and air that rushes past the sides sucks it outwards, and a little behind. */
export const pressure = (c) => (c < 0 ? 0.25 - 1.25 * c * c : 0.25 + 0.2 * c)
/** And how restless the air is there: calm in front, and full of whirls from the sides on. */
export const ruffle = (c) => smooth(-0.55, 0.15, c)
const SLACK = 0.03 // how much longer than its threads cloth is that swings: it takes that to billow and to ripple
const STEP = 1 / 55, ROUNDS = 3, G = 9.8 // the longest step (s), how often the threads are gone through in one, and how heavy cloth is (m/s²)
export class Net {
  constructor(net) {
    Object.assign(this, net)
    const { n } = this, room = () => new Float32Array(n * 3)
    this.links = new Map([...this.below].map((i) => [i, []]))
    for (let j = 0; j < this.threads.length; j += 2) for (const [a, b] of [[j, j + 1], [j + 1, j]]) if (this.links.has(this.threads[b])) this.links.get(this.threads[a])?.push(this.threads[b])
    this.tick = 0
    // The highest point of the end of a top goes with the belly.
    this.waist = 3 * this.above.reduce((m, i) => (this.position[i * 3 + 1] > this.position[m * 3 + 1] ? i : m), this.above[0] || 0)
    this.held = new Float32Array(n).fill(1)
    Object.assign(this, { at: room(), before: room(), goal: room(), last: room(), up: room(), fall: room(), flat: room(), bent: room(), many: new Float32Array(n), turn: new Float32Array(n * 9), way: new Float32Array(n * 6), ready: false, time: 0, gusts: true })
  }
  // Where skinning puts the net. `bones` are matrices, one after the other.
  #place(bones) {
    const { n, position: P, normal: N, bone, hold, goal, last, up, down, fall, turn, bones: many } = this
    last.set(goal)
    for (let i = 0; i < n; i++) {
      let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, k = 0, x = 0, y = 0, z = 0
      for (let j = i * many; j < i * many + many; j++) {
        const w = hold[j], m = bone[j] * 16
        if (!w) continue
        a += w * bones[m], b += w * bones[m + 1], c += w * bones[m + 2], d += w * bones[m + 4], e += w * bones[m + 5], f += w * bones[m + 6]
        g += w * bones[m + 8], h += w * bones[m + 9], k += w * bones[m + 10], x += w * bones[m + 12], y += w * bones[m + 13], z += w * bones[m + 14]
      }
      const o = i * 3, X = P[o], Y = P[o + 1], Z = P[o + 2], u = N[o], v = N[o + 1], w = N[o + 2], t = i * 9
      goal[o] = a * X + d * Y + g * Z + x, goal[o + 1] = b * X + e * Y + h * Z + y, goal[o + 2] = c * X + f * Y + k * Z + z
      const nx = a * u + d * v + g * w, ny = b * u + e * v + h * w, nz = c * u + f * v + k * w, l = 1 / (hypot(nx, ny, nz) || 1)
      up[o] = nx * l, up[o + 1] = ny * l, up[o + 2] = nz * l
      // It was cut hanging down. Turned over, it falls the other way.
      const p = down[o], q = down[o + 1], r = down[o + 2]
      fall[o] = -G * (a * p + d * q + g * r), fall[o + 1] = -G * (b * p + e * q + h * r), fall[o + 2] = -G * (c * p + f * q + k * r)
      turn[t] = a, turn[t + 1] = b, turn[t + 2] = c, turn[t + 3] = d, turn[t + 4] = e, turn[t + 5] = f, turn[t + 6] = g, turn[t + 7] = h, turn[t + 8] = k
    }
  }
  /** Moves on by `dt`. `below` is which way is down, `pull` what else pulls at all of it (m/s²), `blow` how hard the air flutters it, and `air` how that comes at the body: [x, y, z] in m/s. */
  step(dt, bones, below, push = [0, 0, 0], blow = 0, air = null) {
    this.down_ = below
    const pull = below.map((v, c) => v * G + push[c])
    const fast = air ? hypot(...air) : 0
    this.hard = gale(fast)
    this.wind = fast ? air.map((v) => v / fast) : [0, 0, 0]
    this.#place(bones)
    const { n, at, before, goal, last } = this
    let far = 0
    for (let i = 0; i < goal.length; i += 7) far = max(far, abs(goal[i] - last[i]))
    // To somewhere else, and not by moving there.
    if (!this.ready || far > 0.6 || !Number.isFinite(at[0] + at[n * 3 - 1])) at.set(goal), before.set(goal), last.set(goal), (this.ready = true)
    if (!dt) at.set(goal), before.set(goal), this.#lift(bones), this.#lie(), this.#above()
    else {
      const time = min(dt, 0.05), many = ceil(time / STEP), h = time / many
      for (let k = 1; k <= many; k++) this.#move(h, k / many, 1 / many, bones, pull, blow)
    }
    if (dt) this.#calm(), this.#calm()
    this.#told()
  }
  /** Several movements added up can go too far. This keeps each point of `way`, as #told() makes it, out of the body and no further off than it may be. */
  within(way) {
    const { n, free, room, normal: N } = this
    for (let i = 0, o = 0, k = 0; i < n; i++, o += 3, k += 6) {
      let x = way[k], y = way[k + 1], z = way[k + 2]
      const inside = -room[i] - (x * N[o] + y * N[o + 1] + z * N[o + 2])
      if (inside > 0) x += N[o] * inside, y += N[o + 1] * inside, z += N[o + 2] * inside
      const l = hypot(x, y, z), s = l > free[i] ? free[i] / l : 1
      way[k] = x * s, way[k + 1] = y * s, way[k + 2] = z * s
    }
    return way
  }
  // Where a knee or a hip squashes the cloth, single points of it end up on the wrong side of those around them. This evens out how far they went.
  #calm() {
    const { at, goal, threads, n, flat, free, many, up, room, swing } = this
    flat.fill(0)
    many.fill(0)
    for (let j = 0; j < threads.length; j += 2) {
      const a = threads[j], b = threads[j + 1], p = a * 3, q = b * 3
      many[a]++, many[b]++
      flat[p] += at[q] - goal[q], flat[p + 1] += at[q + 1] - goal[q + 1], flat[p + 2] += at[q + 2] - goal[q + 2]
      flat[q] += at[p] - goal[p], flat[q + 1] += at[p + 1] - goal[p + 1], flat[q + 2] += at[p + 2] - goal[p + 2]
    }
    for (let i = 0; i < n; i++) {
      if (!many[i] || free[i] < 0.0005) continue
      const o = i * 3
      for (let k = o; k < o + 3; k++) at[k] += (goal[k] + flat[k] / many[i] - at[k]) * (0.75 - 0.4 * swing[i])
      const inside = -room[i] - ((at[o] - goal[o]) * up[o] + (at[o + 1] - goal[o + 1]) * up[o + 1] + (at[o + 2] - goal[o + 2]) * up[o + 2])
      if (inside > 0) at[o] += up[o] * inside, at[o + 1] += up[o + 1] * inside, at[o + 2] += up[o + 2] * inside
    }
  }
  #move(h, share, part, bones, pull, blow) {
    const { n, at, before, goal, last, up, fall, free, room, give, held, swing, threads, long, bends, wide, hard, down_: below, wind: [wx, wy, wz] } = this, [px, py, pz] = pull, t = (this.time += h), hh = h * h
    // In the wind a hem would ride up without some more weight.
    const heavy = min(1, hard / 20) * G * 0.45
    // Gusts throw soft cloth from side to side.
    const gust = this.gusts ? min(5, blow) * (1.5 * sin(t * 2.6) + 0.8 * sin(t * 6.1 + 1)) : 0
    for (let i = 0; i < n; i++) {
      if (free[i] < 0.0005) continue
      const o = i * 3, soft = give[i], slow = exp(-(9 - 5 * soft) * h), airy = swing[i], back = (1 - exp(-(9 - 7 * soft) * h)) * (1 - 0.85 * airy), flap = blow * soft * soft * 1.6 * sin(t * 9 + goal[o + 1] * 24 + goal[o] * 19 - goal[o + 2] * 15) + blow * (0.4 + soft) * sin(t * 31 + goal[o + 1] * 38 + goal[o] * 21) * sin(t * 19 + goal[o + 2] * 27 - goal[o + 1] * 16)
      // How the air pushes at it.
      let ax = 0, ay = 0, az = 0
      if (hard) {
        const x = up[o], y = up[o + 1], z = up[o + 2], c = x * wx + y * wy + z * wz, much = hard * max(airy, 0.22 * soft)
        const wave = sin(t * 15 + goal[o + 1] * 25 + x * 2.2) + 0.6 * sin(t * 23.5 + goal[o + 1] * 38 - x * 3 + 1.3)
        const out = much * (pressure(c) + airy * ruffle(c) * (0.35 + 0.35 * soft) * wave), along = much * DRAG * (0.6 + 0.4 * c)
        ax = wx * along + x * out, ay = wy * along + y * out, az = wz * along + z * out
      }
      for (let c = 0; c < 3; c++) {
        const k = o + c, way = (goal[k] - last[k]) * part, here = last[k] + (goal[k] - last[k]) * share, v = at[k] - before[k]
        before[k] = at[k]
        // It is slowed down to how fast the body moves, and drawn to its shape.
        const next = at[k] + way + (v - way) * slow + ((c ? (c > 1 ? pz : py) : px + gust * soft * soft) + fall[k] + up[k] * flap + (c ? (c > 1 ? az : ay) : ax) + below[c] * heavy * airy) * (0.6 + 0.6 * soft) * hh
        at[k] = next + (here - next) * back * 0.35
      }
    }
    if (this.above.length) this.#lift(bones), this.#lie()
    for (let round = 0; round < ROUNDS; round++) {
      for (let k = 0, j = 0; k < long.length; k++, j += 2) {
        const a = threads[j] * 3, b = threads[j + 1] * 3, x = at[b] - at[a], y = at[b + 1] - at[a + 1], z = at[b + 2] - at[a + 2], l = sqrt(x * x + y * y + z * z) || 1e-6, u = free[threads[j]], v = free[threads[j + 1]], airy = swing[threads[j]], most = long[k] * (1 + SLACK * airy)
        // Cloth hardly stretches, and rather creases than gets shorter.
        if (airy && l > long[k] && l < most) continue
        const much = ((l - (l > most ? most : long[k])) / l) * (l > most ? 0.95 : 0.6 - 0.45 * airy) / (u + v), s = much * u, r = much * v
        at[a] += x * s, at[a + 1] += y * s, at[a + 2] += z * s, at[b] -= x * r, at[b + 1] -= y * r, at[b + 2] -= z * r
      }
      for (let k = 0, j = 0; k < wide.length; k++, j += 2) {
        const p = bends[j], q = bends[j + 1], a = p * 3, b = q * 3, x = at[b] - at[a], y = at[b + 1] - at[a + 1], z = at[b + 2] - at[a + 2], l = sqrt(x * x + y * y + z * z) || 1e-6
        const much = ((l - wide[k]) / l) * (0.14 - 0.12 * give[p]) / (free[p] + free[q]), s = much * free[p], r = much * free[q]
        at[a] += x * s, at[a + 1] += y * s, at[a + 2] += z * s, at[b] -= x * r, at[b + 1] -= y * r, at[b + 2] -= z * r
      }
      for (let i = 0; i < n; i++) {
        const o = i * 3, most = free[i] * held[i], gx = last[o] + (goal[o] - last[o]) * share, gy = last[o + 1] + (goal[o + 1] - last[o + 1]) * share, gz = last[o + 2] + (goal[o + 2] - last[o + 2]) * share
        if (most < 0.0005) {
          at[o] = gx, at[o + 1] = gy, at[o + 2] = gz
          continue
        }
        let x = at[o] - gx, y = at[o + 1] - gy, z = at[o + 2] - gz
        const inside = -room[i] - (x * up[o] + y * up[o + 1] + z * up[o + 2])
        if (inside > 0) x += up[o] * inside, y += up[o + 1] * inside, z += up[o + 2] * inside
        const l = sqrt(x * x + y * y + z * z), s = l > most ? most / l : 1
        at[o] = gx + x * s, at[o + 1] = gy + y * s, at[o + 2] = gz + z * s
      }
      this.#above()
    }
    this.#hem()
    if (this.above.length && share === 1) for (let k = 0; k < 6; k++) this.#iron(), this.#lift(bones), this.#above()
  }
  // A hem is sewn: it bends less than the rest, so what moves a point of it moves those beside it as well.
  #hem() {
    const { at, goal, held, hems } = this
    for (let round = 0; round < 3; round++) for (let k = 0; k < hems.length; k += 3) {
      const i = hems[k] * 3, a = hems[k + 1] * 3, b = hems[k + 2] * 3
      for (let c = 0; c < 3; c++) at[i + c] += (goal[i + c] + ((at[a + c] - goal[a + c] + at[b + c] - goal[b + c]) / 2) * held[hems[k]] - at[i + c]) * 0.5
    }
  }
  // A raised thigh lifts the end of a top. In a deep tuck, what would be far inside of it is held between belly and thigh, and stays there.
  #lift(bones) {
    const { at, goal, fall, above, rods, off, held, waist } = this, [fx, fy, fz] = [fall[waist], fall[waist + 1], fall[waist + 2]]
    held.fill(1)
    for (const [bone, ax, ay, az, bx, by, bz, thick, thin] of rods) {
      const m = bone * 16, on = (x, y, z, c) => bones[m + c] * x + bones[m + 4 + c] * y + bones[m + 8 + c] * z + bones[m + 12 + c]
      const px = on(ax, ay, az, 0), py = on(ax, ay, az, 1), pz = on(ax, ay, az, 2), dx = on(bx, by, bz, 0) - px, dy = on(bx, by, bz, 1) - py, dz = on(bx, by, bz, 2) - pz, l = dx * dx + dy * dy + dz * dz
      // How far the hip is bent: the thigh goes on from the belly, or right across it. A skirt leaves no crease there, and lifts the top.
      const bent = this.below.length && BENT * smooth(0.6, 0.15, -(dx * fx + dy * fy + dz * fz) / (sqrt(l) * G))
      for (let k = 0; k < above.length; k++) {
        const o = above[k] * 3, x = at[o] - px, y = at[o + 1] - py, z = at[o + 2] - pz, t = (x * dx + y * dy + z * dz) / l
        if (t < 0 || t > 1) continue
        const u = x - dx * t, v = y - dy * t, w = z - dz * t, far = sqrt(u * u + v * v + w * w) || 1e-6, full = (thick + (thin - thick) * clamp((t - 0.23) / 0.25)) * 0.9, r = full * smooth(-0.05, 0.12, t) * (0.6 + 0.4 * off[k])
        const X = goal[o] - px, Y = goal[o + 1] - py, Z = goal[o + 2] - pz, T = clamp((X * dx + Y * dy + Z * dz) / l), much = smooth(DEEP[0] + bent, DEEP[1] + bent, hypot(X - dx * T, Y - dy * T, Z - dz * T) / full)
        held[above[k]] = min(held[above[k]], much)
        if (far < r) at[o] += (u / far) * (r - far) * much, at[o + 1] += (v / far) * (r - far) * much, at[o + 2] += (w / far) * (r - far) * much
      }
    }
  }
  // Finds what each point of the end of a top lies on now, the nearest point of the bottoms: from the last one on to closer ones beside it.
  // Some are looked for everywhere each time, in case it slid across a gap.
  #lie() {
    const { at, above, below, on, links } = this, tick = this.looked ? (this.tick = (this.tick + 1) % 12) : -1
    if (!below.length) return
    this.looked = true
    for (let k = 0; k < above.length; k++) {
      const o = above[k] * 3, x = at[o], y = at[o + 1], z = at[o + 2]
      let best = 9
      const nearer = (i) => {
        const b = i * 3, u = at[b] - x, v = at[b + 1] - y, w = at[b + 2] - z, d = u * u + v * v + w * w
        return d < best ? ((best = d), (on[k] = i), true) : false
      }
      if (tick < 0 || k % 12 === tick) for (let j = 0; j < below.length; j++) nearer(below[j])
      else for (let more = nearer(on[k]); more; ) {
        more = false
        for (const i of links.get(on[k])) more = nearer(i) || more
      }
    }
  }
  // Lying on it point by point leaves it bumpy. This evens it out.
  #iron() {
    const { at, goal, held, above, beside, sides, even } = this
    for (let k = 0, j = 0; k < above.length; k++) {
      let x = 0, y = 0, z = 0
      for (const end = j + sides[k]; j < end; j++) {
        const b = beside[j] * 3
        x += at[b] - goal[b], y += at[b + 1] - goal[b + 1], z += at[b + 2] - goal[b + 2]
      }
      even[k * 3] = x / sides[k], even[k * 3 + 1] = y / sides[k], even[k * 3 + 2] = z / sides[k]
    }
    for (let k = 0; k < above.length; k++) for (let c = 0; c < 3; c++) {
      const o = above[k] * 3 + c
      at[o] += (goal[o] + even[k * 3 + c] * held[above[k]] - at[o]) * 0.65
    }
  }
  // Keeps it outside of that.
  #above() {
    const { at, up, above, on, off, held } = this, OFF = 0.013 // creases in the bottoms are about as high
    if (!this.below.length) return
    for (let k = 0; k < above.length; k++) {
      // It comes out over their waistband little by little, or there would be a step.
      const o = above[k] * 3, b = on[k] * 3, out = smooth(0, 0.8, off[k]) * held[above[k]], lack = OFF * off[k] - (at[o] - at[b]) * up[b] - (at[o + 1] - at[b + 1]) * up[b + 1] - (at[o + 2] - at[b + 2]) * up[b + 2]
      // Within a crease of the bottoms, or far inside of them, that would be the wrong way.
      if (lack > 0 && lack < 0.045 && up[o] * up[b] + up[o + 1] * up[b + 1] + up[o + 2] * up[b + 2] > 0.35) at[o] += up[b] * lack * out, at[o + 1] += up[b + 1] * lack * out, at[o + 2] += up[b + 2] * lack * out
    }
  }
  // How far each point is from where skinning puts it, and how much its normal has turned, both as on the standing body: `way`.
  #told() {
    const { n, at, goal, index, flat, bent, turn, way } = this
    for (const [from, to] of [[goal, flat], [at, bent]]) {
      to.fill(0)
      for (let i = 0; i < index.length; i += 3) {
        const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3, ux = from[b] - from[a], uy = from[b + 1] - from[a + 1], uz = from[b + 2] - from[a + 2], vx = from[c] - from[a], vy = from[c + 1] - from[a + 1], vz = from[c + 2] - from[a + 2]
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
        to[a] += x, to[a + 1] += y, to[a + 2] += z, to[b] += x, to[b + 1] += y, to[b + 2] += z, to[c] += x, to[c + 1] += y, to[c + 2] += z
      }
    }
    for (let i = 0; i < n; i++) {
      const o = i * 3, t = i * 9, a = turn[t], b = turn[t + 1], c = turn[t + 2], d = turn[t + 3], e = turn[t + 4], f = turn[t + 5], g = turn[t + 6], h = turn[t + 7], k = turn[t + 8]
      const A = e * k - f * h, B = c * h - b * k, C = b * f - c * e, D = a * A + d * B + g * C, r = abs(D) > 1e-3 ? 1 / D : 0
      const p = 1 / (hypot(flat[o], flat[o + 1], flat[o + 2]) || 1), q = 1 / (hypot(bent[o], bent[o + 1], bent[o + 2]) || 1)
      // Back through the matrix that skinning used.
      const undo = (x, y, z, j) => {
        way[j] = clamp((A * x + (g * f - d * k) * y + (d * h - g * e) * z) * r, -1, 1)
        way[j + 1] = clamp((B * x + (a * k - g * c) * y + (g * b - a * h) * z) * r, -1, 1)
        way[j + 2] = clamp((C * x + (d * c - a * f) * y + (a * e - d * b) * z) * r, -1, 1)
      }
      undo(at[o] - goal[o], at[o + 1] - goal[o + 1], at[o + 2] - goal[o + 2], i * 6)
      undo(bent[o] * q - flat[o] * p, bent[o + 1] * q - flat[o + 1] * p, bent[o + 2] * q - flat[o + 2] * p, i * 6 + 3)
    }
  }
}
