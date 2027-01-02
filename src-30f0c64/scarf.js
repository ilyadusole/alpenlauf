// The two ends of a scarf: one hangs over the chest and one down the back. Each is a small net of points that hangs from the wrap around
// the neck, streams and ripples in the wind, and lies on whatever is worn underneath. What is seen of it is finer, with two sides and a
// fringe. This is all in the space of the skier, and there is no three.js in here.
import { TAU, min, max, abs, hypot, sqrt, sin, cos, atan2, floor, ceil, exp, clamp, mix } from './math.js'

const ACROSS = 5, DOWN = 14, FINE = 2, TASSELS = 11, THICK = 0.0055, FRINGE = 0.05
// Where they begin around the neck, from the front to the skier's left, how long and how wide they are (m).
const ENDS = [{ turn: 0.55, long: 0.44, wide: 0.13 }, { turn: 2.55, long: 0.6, wide: 0.135 }]
const LOW = 0.82, STEP = 0.025, LEVELS = 30, ROUND = 36 // heights and directions in which the body is measured

/**
 * Measures the skier that a scarf is for. `position`: all points of the figure, standing. `kind(i)`: 1 for the trunk and what is worn on it, 2 for
 * what is around the neck, and else 0. `neck`: how high the wrap is. `front`: 1 if they look to +z and -1 if to -z. With `index`, the triangles
 * between those points count too, however large they are.
 */
export function measure(position, kind, neck, front, index = []) {
  const far = new Float32Array(LEVELS * ROUND), n = position.length / 3, middle = [0, 0]
  let axis = 0, many = 0
  for (let i = 0; i < n; i++) if (kind(i) === 1 && position[i * 3 + 1] > neck - 0.4 && position[i * 3 + 1] < neck - 0.1) (axis += position[i * 3 + 2]), many++
  axis /= many || 1
  const reach = (x, y, z) => {
    const level = Math.round((y - LOW) / STEP)
    if (level < 0 || level >= LEVELS) return
    const at = level * ROUND + (Math.round((atan2(x, z - axis) / TAU) * ROUND + ROUND) % ROUND)
    far[at] = max(far[at], hypot(x, z - axis))
  }
  const rim = new Float32Array(ENDS.length)
  for (let i = 0; i < n; i++) if (kind(i) === 2) (middle[0] += position[i * 3 + 2]), middle[1]++
  const z = middle[1] ? middle[0] / middle[1] : axis
  for (let i = 0; i < n; i++) {
    const k = kind(i), x = position[i * 3], y = position[i * 3 + 1]
    if (k === 2 && abs(y - neck) < 0.028) {
      const dz = position[i * 3 + 2] - z, turn = atan2(x * front, dz * front)
      ENDS.forEach(({ turn: at }, e) => { if (abs(turn - at) < 0.25) rim[e] = max(rim[e], hypot(x, dz)) })
    }
    if (k === 1) reach(x, y, position[i * 3 + 2])
  }
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]].map((i) => i * 3), p = position
    if (kind(a / 3) !== 1 || kind(b / 3) !== 1 || kind(c / 3) !== 1) continue
    const many = ceil(max(hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]), hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2]), hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2])) / 0.016)
    for (let i = 0; i <= many && many > 1; i++) for (let j = 0; j <= many - i; j++) {
      const u = i / many, v = j / many, on = (k) => p[a + k] * (1 - u - v) + p[b + k] * u + p[c + k] * v
      reach(on(0), on(1), on(2))
    }
  }
  // Where no point was, it is as at those beside it, and all of it a little further out rather than further in.
  for (let round = 0; round < 3; round++) {
    const was = far.slice()
    for (let l = 0; l < LEVELS; l++) for (let a = 0; a < ROUND; a++) {
      const at = (dl, da) => was[clamp(l + dl, 0, LEVELS - 1) * ROUND + ((a + da + ROUND) % ROUND)], beside = [at(0, -1), at(0, 1), at(-1, 0), at(1, 0)].filter((v) => v > 0)
      if (beside.length) far[l * ROUND + a] = at(0, 0) ? max(at(0, 0), (at(0, 0) + beside.reduce((s, v) => s + v, 0)) / (1 + beside.length)) : beside.reduce((s, v) => s + v, 0) / beside.length
    }
  }
  return { far, axis, z, neck, front, rim: rim.map((v) => (v || 0.09) - 0.012) }
}

export class Scarf {
  /**
   * `shape` is from `measure`. `bones`: { neck, trunk: [[bone, how high it begins], ...] from the hips up, legs: [[bone, [x, y, z] of the hip, the
   * same of the knee, how thick], ...] }.
   */
  constructor(shape, bones) {
    Object.assign(this, { shape, bones, time: 0, ready: false })
    const n = (this.n = ENDS.length * ACROSS * DOWN)
    this.at = new Float64Array(n * 3), this.before = new Float64Array(n * 3), this.goal = new Float64Array(n * 3), this.up = new Float64Array(n * 3)
    // Where the first row of each is held: pushed together, in folds, inside of the wrap.
    this.held = ENDS.map(({ turn, wide }, e) => Array.from({ length: ACROSS }, (_, c) => {
      const u = (c / (ACROSS - 1)) * 2 - 1, a = turn + (u * wide * 0.27) / shape.rim[e], r = shape.rim[e] + (c % 2 ? 0.008 : -0.006)
      return [sin(a) * r * shape.front, shape.neck - 0.004 - 0.006 * abs(u), shape.z + cos(a) * r * shape.front]
    }))
    // Threads: along, across, both diagonals, and stiffer ones over two that keep it from crumpling: [a, b, how long, how much of it].
    this.threads = []
    ENDS.forEach(({ long, wide }, e) => {
      const dy = long / (DOWN - 1), dx = wide / (ACROSS - 1), i = (r, c) => (e * DOWN + r) * ACROSS + c, tie = (r, c, q, d, much) => { if (q < DOWN && d >= 0 && d < ACROSS) this.threads.push([i(r, c), i(q, d), hypot((q - r) * dy, (d - c) * dx), much]) }
      for (let r = 0; r < DOWN; r++) for (let c = 0; c < ACROSS; c++) tie(r, c, r + 1, c, 1), tie(r, c, r, c + 1, 0.8), tie(r, c, r + 1, c + 1, 0.35), tie(r, c, r + 1, c - 1, 0.35), tie(r, c, r + 2, c, 0.12), tie(r, c, r, c + 2, 0.08)
    })
    this.#mesh()
  }
  // Puts the point `o` of `at` outside of the body.
  #out(o, bones) {
    const { at, before, shape: { far, axis }, bones: { trunk, legs } } = this, x = at[o], y = at[o + 1], z = at[o + 2], q = [0, 0, 0]
    // Where on the standing figure that is: with the chest, or with what is under it.
    let k = trunk.length - 1, m = 0
    for (; k >= 0; k--) {
      m = trunk[k][0] * 16
      const dx = x - bones[m + 12], dy = y - bones[m + 13], dz = z - bones[m + 14]
      for (let c = 0; c < 3; c++) q[c] = bones[m + c * 4] * dx + bones[m + c * 4 + 1] * dy + bones[m + c * 4 + 2] * dz
      if (q[1] > trunk[k][1] || !k) break
    }
    const dz = q[2] - axis, r = hypot(q[0], dz) || 1e-6, l = (q[1] - LOW) / STEP
    if (l > 0 && l < LEVELS - 1) {
      const a = (atan2(q[0], dz) / TAU) * ROUND + ROUND, i = floor(l), j = floor(a), f = l - i, g = a - j, v = (p, s) => far[p * ROUND + (s % ROUND)]
      const deep = mix(mix(v(i, j), v(i, j + 1), g), mix(v(i + 1, j), v(i + 1, j + 1), g), f) + THICK + 0.004 - r
      if (deep > 0) {
        const X = (q[0] / r) * min(deep, 0.03), Z = (dz / r) * min(deep, 0.03)
        for (let c = 0; c < 3; c++) {
          at[o + c] += bones[m + c] * X + bones[m + 8 + c] * Z
          // It does not slip on what it lies on.
          before[o + c] = mix(before[o + c], at[o + c], 0.45)
        }
      }
    }
    for (const [bone, a, b, thick] of legs) {
      const m = bone * 16, on = (p, c) => bones[m + c] * p[0] + bones[m + 4 + c] * p[1] + bones[m + 8 + c] * p[2] + bones[m + 12 + c], A = [on(a, 0), on(a, 1), on(a, 2)], D = [on(b, 0) - A[0], on(b, 1) - A[1], on(b, 2) - A[2]]
      const t = clamp(((at[o] - A[0]) * D[0] + (at[o + 1] - A[1]) * D[1] + (at[o + 2] - A[2]) * D[2]) / (D[0] ** 2 + D[1] ** 2 + D[2] ** 2), 0, 1), w = [0, 1, 2].map((c) => at[o + c] - A[c] - D[c] * t), d = hypot(...w)
      if (d < thick && d > 1e-5) for (let c = 0; c < 3; c++) at[o + c] += (w[c] / d) * (thick - d)
    }
  }
  #facing() {
    const { at, up } = this
    for (let e = 0; e < ENDS.length; e++) for (let r = 0; r < DOWN; r++) for (let c = 0; c < ACROSS; c++) {
      const i = (q, d) => ((e * DOWN + clamp(q, 0, DOWN - 1)) * ACROSS + clamp(d, 0, ACROSS - 1)) * 3, o = i(r, c), a = i(r - 1, c), b = i(r + 1, c), p = i(r, c - 1), q = i(r, c + 1)
      const ux = at[q] - at[p], uy = at[q + 1] - at[p + 1], uz = at[q + 2] - at[p + 2], vx = at[b] - at[a], vy = at[b + 1] - at[a + 1], vz = at[b + 2] - at[a + 2]
      const x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, l = 1 / (hypot(x, y, z) || 1)
      up[o] = x * l, up[o + 1] = y * l, up[o + 2] = z * l
    }
  }
  /** `bones`: their matrices, one after the other. `below`: which way is down. `push`: what else pulls (m/s²). `air`: how the air comes at the skier (m/s). */
  step(dt, bones, below, push = [0, 0, 0], air = [0, 0, 0]) {
    const { at, before, goal, held, threads, n, bones: { neck, trunk } } = this, chest = trunk.at(-1)[0]
    // The wrap goes with the neck and the chest.
    held.forEach((row, e) => row.forEach((p, c) => {
      const o = (e * DOWN * ACROSS + c) * 3
      for (let k = 0; k < 3; k++) goal[o + k] = [neck, chest].reduce((sum, b) => sum + (bones[b * 16 + k] * p[0] + bones[b * 16 + 4 + k] * p[1] + bones[b * 16 + 8 + k] * p[2] + bones[b * 16 + 12 + k]) / 2, 0)
    }))
    if (!this.ready || !Number.isFinite(at[0] + at[n * 3 - 1]) || ENDS.some((_, e) => abs(at[e * DOWN * ACROSS * 3] - goal[e * DOWN * ACROSS * 3]) + abs(at[e * DOWN * ACROSS * 3 + 1] - goal[e * DOWN * ACROSS * 3 + 1]) > 0.5)) this.#begin(bones)
    // It has hung for a moment when one first sees it.
    const fresh = !this.ready
    this.ready = true
    const fast = hypot(...air), blow = fast > 0.1 ? air.map((v) => v / fast) : [0, 0, 0], time = fresh ? 0.8 : min(dt, 0.05), many = max(time ? 1 : 0, ceil(time * 110)), h = time / (many || 1)
    for (let k = 0; k < many; k++) {
      this.time += h
      this.#facing()
      this.#blow(h, below, push, fast, blow)
      for (let e = 0; e < ENDS.length; e++) for (let c = 0; c < ACROSS; c++) for (let k3 = 0, o = (e * DOWN * ACROSS + c) * 3; k3 < 3; k3++) {
        at[o + k3] = before[o + k3] = mix(at[o + k3], goal[o + k3], 1 / (many - k))
      }
      for (let round = 0; round < 4; round++) {
        for (const [a, b, long, much] of threads) {
          const p = a * 3, q = b * 3, dx = at[q] - at[p], dy = at[q + 1] - at[p + 1], dz = at[q + 2] - at[p + 2], l = hypot(dx, dy, dz) || 1e-9, first = a % (DOWN * ACROSS) < ACROSS, second = b % (DOWN * ACROSS) < ACROSS
          if (first && second) continue
          const f = ((l - long) / l) * much * (first || second ? 1 : 0.5)
          if (!first) at[p] += dx * f, at[p + 1] += dy * f, at[p + 2] += dz * f
          if (!second) at[q] -= dx * f, at[q + 1] -= dy * f, at[q + 2] -= dz * f
        }
        // Knitted wool gives a little, and no more than that.
        if (round === 3) for (const [a, b, long, much] of threads) {
          if (much !== 1) continue
          const p = a * 3, q = b * 3, dx = at[q] - at[p], dy = at[q + 1] - at[p + 1], dz = at[q + 2] - at[p + 2], l = hypot(dx, dy, dz), f = l > long * 1.06 ? (long * 1.06) / l - 1 : 0
          if (f) at[q] += dx * f, at[q + 1] += dy * f, at[q + 2] += dz * f
        }
        if (round & 1) for (let i = 0; i < n; i++) if (i % (DOWN * ACROSS) >= ACROSS) this.#out(i * 3, bones)
      }
    }
    this.#sew()
  }
  // To begin with it lies on the body, straight down from the wrap.
  #begin(bones) {
    const { at, before, held, shape: { far, axis, front } } = this, m = this.bones.trunk.at(-1)[0] * 16
    ENDS.forEach(({ long, wide, turn }, e) => {
      for (let r = 0; r < DOWN; r++) for (let c = 0; c < ACROSS; c++) {
        const [hx, hy, hz] = held[e][c], y = hy - (r * long) / (DOWN - 1), x = hx + (c / (ACROSS - 1) - 0.5 - (hx - held[e][ACROSS >> 1][0]) / wide) * wide * min(1, r / 3) * (cos(turn) > 0 ? front : -front)
        let z = hz
        for (let k = 0; k < 4 && r; k++) {
          const a = Math.round((atan2(x, z - axis) / TAU) * ROUND + ROUND) % ROUND, out = far[clamp(Math.round((y - LOW) / STEP), 0, LEVELS - 1) * ROUND + a] + THICK + 0.005
          z = axis + sqrt(max(1e-4, out * out - x * x)) * (z < axis ? -1 : 1)
        }
        for (let k = 0, o = ((e * DOWN + r) * ACROSS + c) * 3; k < 3; k++) at[o + k] = before[o + k] = bones[m + k] * x + bones[m + 4 + k] * y + bones[m + 8 + k] * z + bones[m + 12 + k]
      }
    })
  }
  // Moves everything on by `h` seconds.
  #blow(h, below, push, fast, blow) {
    const { at, before, up, time } = this, keep = exp(-1.6 * h), wave = min(6.5, 1.2 + fast * 0.3) * TAU
    ENDS.forEach(({ long }, e) => {
      for (let r = 1; r < DOWN; r++) for (let c = 0; c < ACROSS; c++) {
        const o = ((e * DOWN + r) * ACROSS + c) * 3, s = r / (DOWN - 1), u = c / (ACROSS - 1) - 0.5
        const vx = (at[o] - before[o]) / h, vy = (at[o + 1] - before[o + 1]) / h, vz = (at[o + 2] - before[o + 2]) / h, nx = up[o], ny = up[o + 1], nz = up[o + 2]
        // Waves run down it, and it twists a little.
        const ripple = fast * (0.05 + 0.3 * s) * (sin(time * wave - s * long * 15 + e * 2 + u * 1.6) + 0.45 * sin(time * wave * 1.63 - s * long * 24 + e + 1 - u * 2.4))
        const wx = blow[0] * fast + nx * ripple - vx, wy = blow[1] * fast + ny * ripple - vy, wz = blow[2] * fast + nz * ripple - vz, l = hypot(wx, wy, wz), c2 = wx * nx + wy * ny + wz * nz
        // Against its face the air pushes hard, and along it a little.
        const face = clamp(0.17 * l * c2, -140, 140), along = min(0.012 * l, 0.5 / h)
        const ax = below[0] * 9.8 + push[0] + nx * face + wx * along, ay = below[1] * 9.8 + push[1] + ny * face + wy * along, az = below[2] * 9.8 + push[2] + nz * face + wz * along
        before[o] = at[o], before[o + 1] = at[o + 1], before[o + 2] = at[o + 2]
        const most = 9 // m/s
        at[o] += clamp(vx * keep + ax * h, -most, most) * h, at[o + 1] += clamp(vy * keep + ay * h, -most, most) * h, at[o + 2] += clamp(vz * keep + az * h, -most, most) * h
      }
    })
  }
  // ---- What is seen ----
  #mesh() {
    const wide = (ACROSS - 1) * FINE + 1, high = (DOWN - 1) * FINE + 1, sheet = wide * high, one = sheet * 2 + TASSELS * 6, count = one * ENDS.length
    Object.assign(this, { wide, high, sheet, one, count, position: new Float32Array(count * 3), normal: new Float32Array(count * 3), rest: new Float32Array(count * 3), index: [] })
    ENDS.forEach((end, e) => {
      for (let side = 0; side < 2; side++) for (let r = 0; r < high; r++) for (let c = 0; c < wide; c++) {
        const i = e * one + side * sheet + r * wide + c
        this.rest[i * 3] = (c / (wide - 1) - 0.5) * end.wide, this.rest[i * 3 + 1] = -(r / (high - 1)) * end.long
        if (!r || !c) continue
        const a = i - wide - 1, b = i - wide, d = i - 1
        this.index.push(...(side ? [a, b, d, b, i, d] : [a, d, b, b, d, i]))
      }
      for (let t = 0; t < TASSELS; t++) {
        const i = e * one + sheet * 2 + t * 6
        for (let k = 0; k < 6; k++) this.rest[(i + k) * 3] = (t / TASSELS - 0.5) * end.wide, this.rest[(i + k) * 3 + 1] = -end.long - 0.0037 * k
        this.index.push(i, i + 1, i + 2, i + 2, i + 1, i + 3, i + 2, i + 3, i + 4, i + 4, i + 3, i + 5)
      }
    })
    this.index = Uint16Array.from(this.index)
  }
  #sew() {
    const { at, position: P, normal: N, wide, high, sheet, one } = this, curve = (f) => [(2 * f * f - f - f ** 3) / 2, (2 - 5 * f * f + 3 * f ** 3) / 2, (f + 4 * f * f - 3 * f ** 3) / 2, (f ** 3 - f * f) / 2]
    const parts = Array.from({ length: FINE }, (_, k) => curve(k / FINE)), p = new Float64Array(sheet * 3)
    for (let e = 0; e < ENDS.length; e++) {
      const get = (r, c, k) => at[((e * DOWN + clamp(r, 0, DOWN - 1)) * ACROSS + clamp(c, 0, ACROSS - 1)) * 3 + k]
      for (let r = 0; r < high; r++) for (let c = 0; c < wide; c++) {
        const y = floor(r / FINE), x = floor(c / FINE), v = parts[r % FINE], u = parts[c % FINE], o = (r * wide + c) * 3
        for (let k = 0; k < 3; k++) {
          let sum = 0
          for (let i = 0; i < 4; i++) if (v[i]) for (let j = 0; j < 4; j++) if (u[j]) sum += v[i] * u[j] * get(y + i - 1, x + j - 1, k)
          p[o + k] = sum
        }
      }
      for (let r = 0; r < high; r++) for (let c = 0; c < wide; c++) {
        const i = (q, d) => (clamp(q, 0, high - 1) * wide + clamp(d, 0, wide - 1)) * 3, o = i(r, c), a = i(r - 1, c), b = i(r + 1, c), f = i(r, c - 1), g = i(r, c + 1)
        const ux = p[g] - p[f], uy = p[g + 1] - p[f + 1], uz = p[g + 2] - p[f + 2], vx = p[b] - p[a], vy = p[b + 1] - p[a + 1], vz = p[b + 2] - p[a + 2]
        let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux
        const l = 1 / (hypot(x, y, z) || 1), w = 1 / (hypot(ux, uy, uz) || 1), s = (c / (wide - 1)) * 2 - 1
        x *= l, y *= l, z *= l
        // Thick in the middle, and rounded towards its two edges.
        const thick = THICK * sqrt(max(0, 1 - s ** 6)), lean = s * abs(s) ** 5 * 1.2
        for (const side of [1, -1]) {
          const j = (e * one + (side > 0 ? 0 : sheet)) * 3 + o, m = 1 / sqrt(1 + lean * lean)
          P[j] = p[o] + x * thick * side, P[j + 1] = p[o + 1] + y * thick * side, P[j + 2] = p[o + 2] + z * thick * side
          N[j] = (x * side + ux * w * lean) * m, N[j + 1] = (y * side + uy * w * lean) * m, N[j + 2] = (z * side + uz * w * lean) * m
        }
      }
      // The fringe goes on where the end points to.
      const last = (high - 1) * wide, before = (high - 3) * wide
      for (let t = 0; t < TASSELS; t++) {
        const i = e * one + sheet * 2 + t * 6
        for (const [k, u] of [[0, t + 0.1], [1, t + 0.9]]) {
          const c = clamp((u / TASSELS) * (wide - 1), 0, wide - 1.001), d = floor(c), f = c - d
          const on = (row, q) => p[(row + d) * 3 + q] * (1 - f) + p[(row + d + 1) * 3 + q] * f, dir = [0, 1, 2].map((q) => on(last, q) - on(before, q)), l = 1 / (hypot(...dir) || 1)
          for (let s = 0; s < 3; s++) for (let q = 0; q < 3; q++) {
            const o = (i + s * 2 + k) * 3 + q, other = (e * one + last + min(d, wide - 1)) * 3 + q
            P[o] = on(last, q) + (dir[q] * l * FRINGE * s) / 2 + (sin(this.time * 9 + t * 2.1) * 0.004 * s) * N[other]
            N[o] = N[other]
          }
        }
        // Each comes together at its end.
        for (let q = 0; q < 3; q++) {
          const a = (i + 4) * 3 + q, b = (i + 5) * 3 + q, m = (P[a] + P[b]) / 2
          P[a] = mix(P[a], m, 0.45), P[b] = mix(P[b], m, 0.45)
        }
      }
    }
  }
}
