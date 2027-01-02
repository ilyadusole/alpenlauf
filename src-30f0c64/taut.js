// Elastic straps. One of them always takes the shortest way over the body from where it is sewn on to where it is clipped on, however the
// skier stands: it slips to the side, and bridges hollows. Under each strap lies a strip of the body, a few points wide, which skinning
// moves. In every row of that strip the strap can slide sideways and lift off, but not go in, and is drawn towards the straight line
// between its places in the rows above and below. Like net.js this tells the shaders how far to move the points of what is seen.
import { min, max, hypot, clamp } from './math.js'

export const COLS = 17 // points of the strip across
/**
 * `t`: { position, normal, bone, hold, bands, edges }, with `bones` bones to a point. The first `edges` points are the edges of the straps. A
 * band has { at, strip, rows, from, half, fork }: where its edges begin, two for each row, and where its strip does, COLS for each row; up to
 * which row it is sewn on; how wide each half of it is in every row; and of which band's end it is a branch, or -1.
 */
export const strung = (t, bones) => t && t.bands.length ? {
  bones, edges: t.edges, count: t.position.length / 3, position: Float32Array.from(t.position), normal: Float32Array.from(t.normal), bone: Uint8Array.from(t.bone), hold: Float32Array.from(t.hold, (v) => v / 255), bands: t.bands,
} : null

const FAR = [16, 8, 4, 2, 1, 1, 1] // how many rows apart it is pulled straight, one after the other
const LOW = 0.0008 // how much lower the edges lie than the middle (m)
export class Taut {
  constructor(t) {
    Object.assign(this, t)
    this.way = new Float32Array(this.edges * 6)
    this.now = new Float32Array(this.count * 3)
    this.up = new Float32Array(this.count * 3)
    this.turn = new Float32Array(this.count * 9)
    // Where each strap is: its places, and how far to the side and how high they are over the strip, to begin with next time.
    this.lines = this.bands.map(({ rows }) => ({ p: new Float64Array(rows * 3), side: new Float64Array(rows).fill((COLS - 1) / 2), high: new Float64Array(rows) }))
    this.ready = false
  }
  // Where skinning puts all of it.
  #place(matrices) {
    const { count, position: P, normal: N, bone, hold, bones, now, up, turn } = this, m = new Float64Array(12)
    for (let i = 0; i < count; i++) {
      m.fill(0)
      for (let j = i * bones; j < i * bones + bones; j++) {
        const w = hold[j], b = bone[j] * 16
        if (w) for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) m[c * 3 + r] += w * matrices[b + c * 4 + r]
      }
      const o = i * 3
      let l = 0
      for (let r = 0; r < 3; r++) {
        now[o + r] = m[r] * P[o] + m[3 + r] * P[o + 1] + m[6 + r] * P[o + 2] + m[9 + r]
        up[o + r] = m[r] * N[o] + m[3 + r] * N[o + 1] + m[6 + r] * N[o + 2]
        l += up[o + r] ** 2
      }
      l = 1 / (Math.sqrt(l) || 1)
      for (let r = 0; r < 3; r++) up[o + r] *= l
      for (let k = 0; k < 9; k++) turn[i * 9 + k] = m[k]
    }
  }
  // Puts row `i` of band `b` as close to (x, y, z) as the body lets it.
  #lay(b, i, x, y, z) {
    const { now, up } = this, { p, side, high } = this.lines[b], row = this.bands[b].strip + i * COLS
    // It never gets far at once.
    const near = side[i] | 0
    let best = Infinity, k = 0, f = 0
    for (let c = max(0, near - 2), end = min(COLS - 2, near + 2); c <= end; c++) {
      const q = (row + c) * 3, dx = now[q + 3] - now[q], dy = now[q + 4] - now[q + 1], dz = now[q + 5] - now[q + 2]
      const s = clamp(((x - now[q]) * dx + (y - now[q + 1]) * dy + (z - now[q + 2]) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1), d = (now[q] + dx * s - x) ** 2 + (now[q + 1] + dy * s - y) ** 2 + (now[q + 2] + dz * s - z) ** 2
      if (d < best) (best = d), (k = c), (f = s)
    }
    side[i] = k + f
    const q = (row + k) * 3, g = 1 - f, X = now[q] * g + now[q + 3] * f, Y = now[q + 1] * g + now[q + 4] * f, Z = now[q + 2] * g + now[q + 5] * f
    high[i] = max(0, (x - X) * (up[q] * g + up[q + 3] * f) + (y - Y) * (up[q + 1] * g + up[q + 4] * f) + (z - Z) * (up[q + 2] * g + up[q + 5] * f))
    // Over a hollow it goes straight on.
    if (high[i] > 0) (p[i * 3] = x), (p[i * 3 + 1] = y), (p[i * 3 + 2] = z)
    else (p[i * 3] = X), (p[i * 3 + 1] = Y), (p[i * 3 + 2] = Z)
  }
  // Where row `i` was on the strip, as that stands now.
  #again(b, i) {
    const { now, up } = this, { p, side, high } = this.lines[b], k = min(COLS - 2, Math.floor(side[i])), f = side[i] - k, q = (this.bands[b].strip + i * COLS + k) * 3
    for (let c = 0; c < 3; c++) p[i * 3 + c] = (now[q + c] + up[q + c] * high[i]) * (1 - f) + (now[q + 3 + c] + up[q + 3 + c] * high[i]) * f
  }
  /** `matrices` are those of the bones, one after the other. */
  step(matrices) {
    this.#place(matrices)
    const { bands, lines, now } = this, ends = bands.map((_, b) => bands.flatMap((o, k) => (o.fork === b ? [k] : [])))
    bands.forEach(({ at, rows, from, fork }, b) => {
      const { p } = lines[b]
      for (let i = 0; i < rows; i++) {
        // It is held at both ends, where skinning has it.
        if ((fork < 0 && i <= from) || (i === rows - 1 && !ends[b].length)) for (let c = 0; c < 3; c++) p[i * 3 + c] = (now[(at + i * 2) * 3 + c] + now[(at + i * 2 + 1) * 3 + c]) / 2
        else this.#again(b, i)
      }
    })
    // First from far apart, which gets the whole of it there soon, and then closer and closer.
    for (let round = this.ready ? 1 : 12; round > 0; round--) for (const far of FAR) bands.forEach(({ rows, from, fork }, b) => {
      const { p } = lines[b], first = fork < 0 ? from : 0
      if (fork >= 0) for (let c = 0; c < 3; c++) p[c] = lines[fork].p[(bands[fork].rows - 1) * 3 + c]
      for (let i = first + 1; i < rows - 1; i++) {
        // Towards the closest point of the line between those above and below.
        const o = i * 3, u = max(first, i - far) * 3, v = min(rows - 1, i + far) * 3, dx = p[v] - p[u], dy = p[v + 1] - p[u + 1], dz = p[v + 2] - p[u + 2]
        const s = clamp(((p[o] - p[u]) * dx + (p[o + 1] - p[u + 1]) * dy + (p[o + 2] - p[u + 2]) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0.1, 0.9)
        this.#lay(b, i, p[u] + dx * s, p[u + 1] + dy * s, p[u + 2] + dz * s)
      }
      // Where it forks, all three pull.
      if (ends[b].length) {
        const e = max(first, rows - 1 - far) * 3, to = ends[b].map((k) => [lines[k].p, min(bands[k].rows - 1, far) * 3])
        this.#lay(b, rows - 1, ...[0, 1, 2].map((c) => (p[e + c] + to.reduce((sum, [q, o]) => sum + q[o + c], 0)) / (1 + to.length)))
      }
    })
    this.ready = true
    this.#tell()
  }
  // How far that is from where skinning alone would have its edges, as the clothes are before that.
  #tell() {
    const { bands, lines, turn, up, way, now } = this
    bands.forEach(({ at, strip, rows, half }, b) => {
      const { p, side } = lines[b]
      for (let i = 0; i < rows; i++) {
        const o = i * 3, a = max(0, i - 1) * 3, e = min(rows - 1, i + 1) * 3, k = min(COLS - 2, Math.floor(side[i])), f = side[i] - k, q = (strip + i * COLS + k) * 3
        const nx = up[q] * (1 - f) + up[q + 3] * f, ny = up[q + 1] * (1 - f) + up[q + 4] * f, nz = up[q + 2] * (1 - f) + up[q + 5] * f, dx = p[e] - p[a], dy = p[e + 1] - p[a + 1], dz = p[e + 2] - p[a + 2]
        let wx = dy * nz - dz * ny, wy = dz * nx - dx * nz, wz = dx * ny - dy * nx
        const l = half[i] / (hypot(wx, wy, wz) || 1)
        ;(wx *= l), (wy *= l), (wz *= l)
        for (const s of [-1, 1]) {
          const j = at + i * 2 + (s > 0 ? 1 : 0), t = j * 9, x = p[o] + wx * s - nx * LOW - now[j * 3], y = p[o + 1] + wy * s - ny * LOW - now[j * 3 + 1], z = p[o + 2] + wz * s - nz * LOW - now[j * 3 + 2]
          // Turned back to how the bones were when it was made.
          const A = turn[t], B = turn[t + 1], C = turn[t + 2], D = turn[t + 3], E = turn[t + 4], F = turn[t + 5], G = turn[t + 6], H = turn[t + 7], K = turn[t + 8], u = E * K - F * H, v = C * H - B * K, w = B * F - C * E, r = 1 / (A * u + D * v + G * w || 1)
          way[j * 6] = (u * x + (F * G - D * K) * y + (D * H - E * G) * z) * r
          way[j * 6 + 1] = (v * x + (A * K - C * G) * y + (B * G - A * H) * z) * r
          way[j * 6 + 2] = (w * x + (C * D - A * F) * y + (A * E - B * D) * z) * r
          // And it faces the way the body does there.
          const h = 1 / (hypot(nx, ny, nz) || 1), X = nx * h - up[j * 3], Y = ny * h - up[j * 3 + 1], Z = nz * h - up[j * 3 + 2]
          way[j * 6 + 3] = A * X + B * Y + C * Z
          way[j * 6 + 4] = D * X + E * Y + F * Z
          way[j * 6 + 5] = G * X + H * Y + K * Z
        }
      }
    })
  }
}
