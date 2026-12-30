// What the bust and the buttocks have in common: a dome of gel on the body with skin over it, see gel.js. It is worked out anew
// for each body and not added up from ready-made shapes, as the sum of two of those shows dents. Last of all the skin there is
// evened out.
import { settle } from './gel.js'

const { max, min, hypot, exp, log2 } = Math
export const smooth = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x)), mix = (a, b, t) => a + (b - a) * t
const add = (to, { index, move }, much) => index.forEach((i, k) => { for (let c = 0; c < 3; c++) to[i * 3 + c] += move[k * 3 + c] * much })
export const SKIN = 0.0045 // how tight the skin of a young woman is, compared with the weight of the gel
// From 0, slack, to 1, taut: each step of a third pulls twice as hard. Skin at 25 that nothing stretches is at a quarter.
const level = (pull) => min(1, max(0, (log2(pull / SKIN) + 0.75) / 3))

/**
 * `on` lists the shapes that make the body it sits on. `side` is 1 in front and -1 behind. The rest are functions of a point x, y, z,
 * with z out of the body: `flat` where it is taken off to find what is under it, `lets` how much the skin goes along with it, `even`
 * how much is evened out in the end, and `keeps(u, v)` how much of its edge stays on that side of it. `area` is [x, y] of the lowest
 * corner of what lies under it, and `filling` what settings come to for gel.js. With `legs` they are part of that.
 */
export class Mound {
  constructor(kit, { on, side, flat, lets, even, keeps, area, filling, legs = false }) {
    const { half, part, eye, rest } = kit, P = new Float32Array(rest.array), list = Array.from({ length: half }, (_, i) => i).filter((i) => (!part[i] || (legs && part[i] === 2)) && !eye[i])
    Object.assign(this, { kit, side, keeps, area, filling, list, known: new Map() })
    add(P, kit.shapes[on[0]], 1)
    this.from = P.slice()
    for (const k of on.slice(1)) add(P, kit.shapes[k], 1)
    const of = (f) => (i) => f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2] * side)
    // The body under it, with only itself flattened. Each point stays where it is seen from the front, and goes back to
    // what is around it, the nearest first.
    this.ribs = P.slice()
    const own = this.around(list.filter(of(flat)), P)
    for (let step = 0; step < 400; step++) for (const { k, by } of own) {
      let z = 0
      for (const [j, w] of by) z += this.ribs[j + 2] * w
      this.ribs[k + 2] = z
    }
    this.lets = new Map(list.map((i) => [i, of(lets)(i)]).filter(([, w]) => w > 0))
    this.spread = [...this.lets.keys()]
    this.even = this.around(list.filter((i) => of(even)(i) > 0), P, 0.006).map((v) => ({ ...v, much: of(even)(v.k / 3) }))
  }
  // For each point the ones around it, and how much each counts. Those over the middle are reflections of points on this side.
  around(points, P, least = 1e-4) {
    const { near, half, count } = this.kit, left = count - half
    return points.map((i) => {
      const by = Array.from(near[i], (n) => {
        const over = n >= half, j = (over ? n - left : n) * 3, x = over ? -P[j] : P[j]
        return [j, 1 / (least + hypot(x - P[i * 3], P[j + 1] - P[i * 3 + 1], P[j + 2] - P[i * 3 + 2])), over ? -1 : 1]
      }), all = by.reduce((sum, [, w]) => sum + w, 0)
      return { k: i * 3, by: by.map(([j, w, side]) => [j, w / all, side]) }
    })
  }
  // How far out the body under it is at x, y, from a table: a slope through what is around it.
  #relief() {
    const W = this.ribs, { side: out, area: [X, Y] } = this, at = []
    for (const i of this.list) if (W[i * 3 + 2] * out > 0 && W[i * 3] < 0.2 && W[i * 3 + 1] > Y - 0.04 && W[i * 3 + 1] < Y + 0.43) for (const side of [1, -1]) at.push([W[i * 3] * side, W[i * 3 + 1], W[i * 3 + 2] * out])
    const STEP = 0.006, across = 44, up = 66, table = new Float32Array(across * up), many = at.length, A = Float64Array.from(at.flat()), by = new Float64Array(many)
    for (let n = 0; n < table.length; n++) {
      const x = X + (n % across) * STEP, y = Y + ((n / across) | 0) * STEP
      let w = 0, z = 0, a = 0, b = 0, xx = 1e-7, xy = 0, yy = 1e-7, mx = 0, my = 0
      for (let i = 0, k = 0; i < many; i++, k += 3) {
        const px = A[k], py = A[k + 1], t = (by[i] = exp(-((px - x) ** 2 + (py - y) ** 2) / 0.00022))
        ;(w += t), (z += A[k + 2] * t), (mx += px * t), (my += py * t)
      }
      ;(w = max(w, 1e-12)), (z /= w), (mx /= w), (my /= w)
      for (let i = 0, k = 0; i < many; i++, k += 3) {
        const u = A[k] - mx, v = A[k + 1] - my, t = by[i] / w, h = A[k + 2] - z
        ;(xx += u * u * t), (xy += u * v * t), (yy += v * v * t), (a += u * h * t), (b += v * h * t)
      }
      const d = xx * yy - xy * xy
      table[n] = z + ((a * yy - b * xy) * (x - mx) + (b * xx - a * xy) * (y - my)) / d
    }
    return (x, y) => {
      const u = min(across - 1.001, max(0, (x - X) / STEP)), v = min(up - 1.001, max(0, (y - Y) / STEP)), i = u | 0, j = v | 0, f = u - i, g = v - j, n = j * across + i
      return (table[n] * (1 - f) + table[n + 1] * f) * (1 - g) + (table[n + across] * (1 - f) + table[n + across + 1] * f) * g
    }
  }
  /** The way from the average body to this one, as a shape. `old` is 0 at 25 and 1 at 80. */
  shape(s, old) {
    const own = this.filling(s, old), key = Object.values(own).map((v) => v.toFixed(6)).join()
    let made = this.known.get(key)
    if (!made) {
      if (this.known.size > 20) this.known.clear()
      this.known.set(key, (made = this.#make(own)))
    }
    return made
  }
  #make(own) {
    const { ribs: W, from, kit, spread, side } = this, Q = W.slice(), to = [0, 0, 0], find = settle({ ...own, ribs: (this.relief ??= this.#relief()) })
    // A top presses the front of it a little flat.
    const press = own.press ?? 0
    let peak = 1e-6
    if (press) for (const i of spread) if (find(W[i * 3], W[i * 3 + 1], to)) peak = max(peak, to[2])
    for (const i of spread) {
      const k = i * 3
      if (!find(W[k], W[k + 1], to)) continue
      if (press) to[2] -= press * peak * smooth(0.62, 1, to[2] / peak)
      for (let c = i < kit.middle ? 1 : 0; c < 3; c++) Q[k + c] += to[c] * this.lets.get(i) * (c === 2 ? side : 1)
    }
    const index = spread.filter((i) => hypot(Q[i * 3] - from[i * 3], Q[i * 3 + 1] - from[i * 3 + 1], Q[i * 3 + 2] - from[i * 3 + 2]) > 1e-5)
    // How taut the skin is, over the dome and a little around it: for each point that, and how much to show of it.
    const taut = Float32Array.from(spread.flatMap((i) => {
      const x = W[i * 3], y = W[i * 3 + 1]
      return [level(find.tension(x, y)), (1 - smooth(1.1, 1.5, hypot(x - own.x, y - own.y) / own.radius)) * this.lets.get(i)]
    }))
    // Taut skin is smooth, and slack skin keeps its folds. Where it meets the body it keeps its edge.
    const edge = Float32Array.from(this.even, ({ k }) => {
      const u = (W[k] - own.x) / own.radius, v = (W[k + 1] - own.y) / own.radius, r = hypot(u, v)
      return mix(0.5, 1, smooth(0.15, 0.55, level(find.tension(W[k], W[k + 1])))) * (1 - this.keeps(u / (r || 1), v / (r || 1)) * exp(-(((r - 1) / 0.2) ** 2)) * min(1, own.height / 0.05))
    })
    return { by: this, edge, taut, index: Uint16Array.from(index), move: Float32Array.from(index.flatMap((i) => [0, 1, 2].map((c) => Q[i * 3 + c] - from[i * 3 + c]))) }
  }
  /** Light rolls evenly over it: the normals `N` of all points there become more like those around them. */
  shine(N, amount, edge) {
    const { half, middle, count } = this.kit, go = (this.go ??= new Float32Array(this.even.length * 3)), left = count - half
    // Where the other side is not quite the same, it keeps that.
    const other = Float32Array.from(this.even.flatMap(({ k }) => (k / 3 >= middle ? [N[k + left * 3] + N[k], N[k + left * 3 + 1] - N[k + 1], N[k + left * 3 + 2] - N[k + 2]] : [0, 0, 0])))
    for (let step = 0; step < 6; step++) {
      this.even.forEach(({ k, by, much }, n) => {
        let x = 0, y = 0, z = 0
        for (const [j, w, side] of by) (x += N[j] * w * side), (y += N[j + 1] * w), (z += N[j + 2] * w)
        const m = 0.6 * amount * much * (edge?.[n] ?? 1)
        ;(go[n * 3] = mix(N[k], x, m)), (go[n * 3 + 1] = mix(N[k + 1], y, m)), (go[n * 3 + 2] = mix(N[k + 2], z, m))
      })
      this.even.forEach(({ k }, n) => { for (let c = 0; c < 3; c++) N[k + c] = go[n * 3 + c] })
    }
    this.even.forEach(({ k }, n) => {
      const l = 1 / (hypot(N[k], N[k + 1], N[k + 2]) || 1), twin = k + left * 3
      for (let c = 0; c < 3; c++) N[k + c] *= l
      if (k / 3 >= middle) (N[twin] = other[n * 3] - N[k]), (N[twin + 1] = N[k + 1] + other[n * 3 + 1]), (N[twin + 2] = N[k + 2] + other[n * 3 + 2])
    })
  }
  /** Evens out the surface `P` there, with whatever fat and muscle did to it. Small lumps go, and its size stays. */
  smooth(P, amount, edge) {
    const go = (this.go ??= new Float32Array(this.even.length * 3))
    // A step that evens out also shrinks, so each is followed by one the other way.
    for (let step = 0; step < 24; step++) {
      const way = (step % 2 ? -0.62 : 0.6) * amount
      this.even.forEach(({ k, by, much: own }, n) => {
        const much = own * (edge?.[n] ?? 1)
        let x = 0, y = 0, z = 0
        for (const [j, w, side] of by) (x += P[j] * w * side), (y += P[j + 1] * w), (z += P[j + 2] * w)
        ;(go[n * 3] = (x - P[k]) * way * much), (go[n * 3 + 1] = (y - P[k + 1]) * way * much), (go[n * 3 + 2] = (z - P[k + 2]) * way * much)
      })
      this.even.forEach(({ k }, n) => ((P[k] += go[n * 3]), (P[k + 1] += go[n * 3 + 1]), (P[k + 2] += go[n * 3 + 2])))
    }
  }
}
