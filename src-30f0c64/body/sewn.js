// How cloth that hangs is sewn: in pleats, with one side over the other, or padded. The net of drape.js moves as a whole, and here it is
// given its real surface, which is finer: rows of points on the net, some way in front of it or beside it.
import * as T from 'three'

const { min, max, abs, floor, hypot, cos, sin, sqrt, PI } = Math
const mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x))
export const PLEATS = { knife: 'Knife', box: 'Box', accordion: 'Accordion', kilt: 'Kilt' }
export const QUILTS = { rows: 'Rows', squares: 'Squares', diamonds: 'Diamonds' }

// One pleat, seen from above: how far along the skirt, how far out, how much cloth lies before it, all in widths of a pleat, and how light it is there.
const SHAPES = {
  // Each lies over the next one.
  knife: [[0, 0.3, 0, 0.75], [0.3, 0.55, 0.32, 1], [0.7, 0.86, 0.75, 1], [1.12, 1, 1.18, 1], [1.17, 0.86, 1.26, 0.9], [1.1, 0.5, 1.4, 0.5], [0.98, 0.2, 1.6, 0.45]],
  // A wide one in front, and between two of them the cloth goes back under both.
  box: [[0, 0, 0, 0.45], [0.1, 0.02, 0.12, 0.45], [0.13, 0.3, 0.25, 0.5], [0.06, 0.8, 0.45, 0.8], [0.11, 0.97, 0.52, 1], [0.35, 1, 0.76, 1], [0.65, 1, 1.06, 1], [0.89, 0.97, 1.3, 1], [0.94, 0.8, 1.37, 0.8], [0.87, 0.3, 1.57, 0.5], [0.9, 0.02, 1.7, 0.45]],
  accordion: [[0, 0, 0, 0.45], [0.09, 0.12, 0.13, 0.55], [0.41, 0.88, 0.65, 0.95], [0.5, 1, 0.77, 1], [0.59, 0.88, 0.89, 0.95], [0.91, 0.12, 1.41, 0.55]],
}
SHAPES.kilt = SHAPES.knife
const LENGTH = { knife: 1.75, box: 1.82, accordion: 1.54, kilt: 1.75 }, DEEP = { knife: 0.26, box: 0.24, accordion: 0.5, kilt: 0.26 }
const FLAT = 0.13 // which part of a kilt has no pleats, to each side of the front

/**
 * `rings` is the net, a Drape, and `how` the way it is sewn: { pleats: one of PLEATS, many } or { wrap: how far up it opens, 0 to 1 } or
 * { quilt: one of QUILTS, size: of its squares in metres, puff: 0 to 1 }.
 */
export class Sewn {
  constructor(rings, how) {
    Object.assign(this, { rings, how })
    const { rows } = rings, around = rings.around, at = [], index = []
    // A point: how far around and down on the net, how far in front of it, what it is on the cloth, how far from an edge that the net does not have, and how light.
    this.points = at
    const patch = (list, turned = false) => {
      for (let r = 1; r < list.length; r++) for (let k = 1; k < list[r].length; k++) {
        const a = list[r - 1][k - 1], b = list[r - 1][k], c = list[r][k - 1], d = list[r][k]
        index.push(...(turned ? [a, b, c, b, d, c] : [a, c, b, b, c, d]))
      }
    }
    const put = (n, r, more) => at.push({ n, r, out: 0, aside: 0, free: 9, light: 1, ...more }) - 1
    const fine = how.quilt ? 3 : 1, down = Array.from({ length: rows * fine + 1 }, (_, k) => k / fine)
    if (how.pleats) {
      const { many } = how, shape = SHAPES[how.pleats], long = LENGTH[how.pleats], columns = []
      // From the middle of the back all around. A kilt has none in front.
      const plain = how.pleats === 'kilt' ? FLAT : 0, wide = (1 - 2 * plain) / many, front = around / 2
      let cloth = 0
      for (let p = 0; p < many; p++) {
        const from = (p < many / 2 ? 0 : 2 * plain) + p * wide
        if (plain && p === Math.ceil(many / 2)) {
          for (let k = 0; k <= 16; k++) columns.push({ n: from * around - 2 * plain * around * (1 - k / 16), u: 0, h: 1.05, x: cloth + (2 * plain * k) / 16, light: 1, wide: wide })
          cloth += 2 * plain
        }
        for (const [u, h, x, light] of shape) columns.push({ n: from * around, u, h, x: cloth + x * wide, light, wide })
        cloth += long * wide
      }
      columns.push({ ...columns[0], n: around, x: cloth })
      this.whole = cloth
      this.columns = columns
      patch(down.map((r) => columns.map((c) => put(c.n, r, { pleat: c, light: mix(1, c.light, 0.25 + 0.75 * ease(0, 0.4, r / rows)) }))))
    } else if (how.quilt) {
      const many = around * 2
      patch(down.map((r) => Array.from({ length: many + 1 }, (_, k) => put(k / 2, r, { quilt: true }))))
    } else {
      // The side that lies on top ends at `cut`, on the left thigh. Above where it opens it goes on over the other one, all the way to the hip.
      const cut = (this.cut = around * 0.5 + around * 0.07), start = (this.start = max(2, rows * mix(0.82, 0.3, how.wrap))), side = around * 0.12
      rings.open(floor(cut), Math.ceil(start))
      const from = floor(cut) + 1, last = from + around - 1
      // Rounded corners at the hem.
      const near = (n) => min(abs(n - from), abs(n - last)), lift = (n) => 1 - 0.26 * (1 - ease(-around * 0.03, around * 0.12, near(n))) ** 1.5
      patch(down.map((r) => Array.from({ length: around + 3 }, (_, k) => {
        // It goes on a little over the other side, so that it shuts where it hangs straight.
        const n = from + min(around - 1, k), past = max(0, k - around + 1) * 0.6 * ease(start - 0.5, start + 0.5, r)
        return put(n, r > start ? start + (r - start) * lift(n) : r, { over: 1 + past * 0.7, past, free: r > start ? (n === last ? 1.8 - past : near(n)) : 9 })
      })))
      // What closes it above where it opens.
      patch(down.filter((r) => r <= Math.ceil(start)).map((r) => [0, 0.5, 1].map((k) => put(last + k, min(r, start + 1), { over: 1 }))))
      const wide = (r) => side * (1 - (r / (start + 1)) ** 1.6), top = down.filter((r) => r <= start + 1)
      patch(top.map((r) => Array.from({ length: 15 }, (_, k) => put(last + (k / 14) * (wide(r) + 1), r, { over: 2 + 1.2 * ease(0, 2, k), free: (1 - k / 14) * (wide(r) + 1) }))))
      // Its bow, at the end of that: two loops, a knot and two ends that hang down.
      const knot = last + side - 0.5, strip = (path, wide_, twist = 0) => {
        const list = path.map(([n, r, out], j) => [-1, 0, 1].map((s) => {
          const a = path[max(0, j - 1)], b = path[min(path.length - 1, j + 1)], dn = (b[0] - a[0]) * 0.55, dr = b[1] - a[1], l = hypot(dn, dr) || 1
          return put(knot + n + ((-dr / l) * s * wide_) / 0.55, r + (dn / l) * s * wide_, { over: 0, out: out + 0.0012 * (1 - abs(s)) + twist * s, light: 1 })
        }))
        patch(list, true)
      }
      const loop = (way) => Array.from({ length: 15 }, (_, k) => {
        const t = (k / 14) * 2 * PI, far = (1 - cos(t)) / 2
        return [way * 4.4 * far, 0.62 + 0.55 * sin(t) * (0.4 + far) + 0.5 * far, 0.008 + 0.006 * far * (sin(t) > 0 ? 1 : 0.2)]
      })
      strip(loop(1), 0.32), strip(loop(-1), 0.32)
      for (const [way, long] of [[0.4, 6.4], [-0.25, 7.4]]) strip(Array.from({ length: 9 }, (_, k) => [way * (0.4 + k * 0.42), 0.62 + (min(long, rows - 1) * k) / 8, 0.0085 + 0.002 * sin(k * 1.1 + way)]), 0.36)
      strip([[-0.75, 0.72, 0.009], [-0.4, 0.7, 0.015], [0, 0.7, 0.0168], [0.4, 0.7, 0.015], [0.75, 0.72, 0.009]], 0.42)
    }
    // The waistband above it, and the hem turned in.
    const g = (this.geometry = new T.BufferGeometry()), main = at.length, wide = how.quilt ? around * 2 : around, step = around / wide
    patch([0, 1, 2].map((r) => Array.from({ length: wide + 1 }, (_, k) => put(k * step, 0, { band: 1 - r / 2 }))))
    this.main = main
    const n = at.length
    for (const [k, size] of [['position', 3], ['normal', 3], ['aRest', 3], ['aLimb', 3], ['aCut', 3], ['aPiece', 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * size), size))
    g.setIndex(index)
    // Which points are in the same place, where it comes all the way around.
    this.same = []
    const seen = new Map()
    at.forEach((p, i) => {
      if (p.over === 0) return
      const key = [((p.n % around) + around) % around, p.r, p.band ?? -1, p.pleat ? `${p.pleat.u} ${p.pleat.h}` : '', how.quilt || how.pleats ? '' : p.over].join()
      seen.has(key) ? this.same.push(seen.get(key), i) : seen.set(key, i)
    })
    this.face = new Float32Array((rows + 1) * around * 3)
  }
  /** Its pattern: where each point is on the cloth. */
  fit() {
    const { rings, how, points } = this, { aRest, aLimb, aCut } = this.geometry.attributes, { rows, long, wide, around, from, to, top } = rings, scale = (to - from) / rows
    const girth = wide[rows] * around
    points.forEach((p, i) => {
      const turn = (p.n / around) * 2 * PI, r = p.r, w = mix(wide[floor(min(rows - 1, r))], wide[floor(min(rows - 1, r)) + 1], min(1, r - floor(min(rows - 1, r))))
      let x = (p.n - around / 2) * w, y = -r * long
      if (p.pleat) x = p.pleat.x * girth
      if (p.quilt) x = (p.n / around) * girth
      if (p.band !== undefined) y = p.band * (top - from)
      // Beside an opening it has an edge as at its hem.
      const rest = p.over === 0 ? (from + to) / 2 : p.band !== undefined ? from + p.band * (top - from) : min(from + scale * r, max(to, to + p.free * w))
      aRest.setXYZ(i, -0.14 * sin(turn), rest, -0.14 * cos(turn))
      aLimb.setXYZ(i, -1, -1, p.light)
      aCut.setXYZ(i, x, y, -1)
    })
    if (how.quilt) {
      // As many as go around, and a whole number of rows.
      const n = max(1, Math.round((rows * long) / how.size)), m = max(4, Math.round(girth / how.size))
      this.cell = [girth / m, (rows * long) / n]
      points.forEach((p, i) => p.quilt && (p.puffed = this.bulge((p.n / around) * girth, p.r * long, aLimb, i)))
    }
    for (const a of [aRest, aLimb, aCut]) a.needsUpdate = true
  }
  /** Puts it on the net as that hangs now. */
  sew() {
    const { rings, how, points, face, geometry, main } = this, { rows, long, wide, band, around: W, cutAt, cutFrom } = rings, at = this.even(rings.at), { position, normal } = geometry.attributes, P = position.array, N = normal.array
    // Which way the net faces.
    for (let r = 0; r <= rows; r++) for (let n = 0; n < W; n++) {
      const open = cutAt !== undefined && r > cutFrom
      const e = (r * W + (open && n === cutAt ? n : (n + 1) % W)) * 3, w = (r * W + (open && n === (cutAt + 1) % W ? n : (n + W - 1) % W)) * 3, u = (max(0, r - 1) * W + n) * 3, d = (min(rows, r + 1) * W + n) * 3, i = (r * W + n) * 3
      const ax = at[e] - at[w], ay = at[e + 1] - at[w + 1], az = at[e + 2] - at[w + 2], bx = at[d] - at[u], by = at[d + 1] - at[u + 1], bz = at[d + 2] - at[u + 2]
      const x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax, l = 1 / (hypot(x, y, z) || 1)
      face[i] = x * l, face[i + 1] = y * l, face[i + 2] = z * l
    }
    const s = [0, 0, 0], f = [0, 0, 0], side = [0, 0, 0]
    for (let i = 0; i < points.length; i++) {
      const p = points[i], r = min(rows - 1e-4, p.r), a = floor(r), v = r - a
      let n = p.n, b = floor(n), t = n - b, out = p.out
      if (p.pleat) {
        const { u, h, wide: w } = p.pleat, k = r / rows, width = mix(wide[a], wide[a + 1], v) * W * w
        // Pressed flat at the waist, and open further down.
        out = 0.0012 + h * mix(0.0022, max(0.004, width * DEEP[how.pleats]), ease(-0.05, 0.9, k))
        if (how.pleats === 'accordion') out = 0.001 + h * width * mix(0.34, DEEP.accordion, k)
        n += mix(u, min(1, u), how.pleats === 'box' ? 0 : ease(0.5, 1, k) * 0.5) * w * W
        b = floor(n), t = n - b
      }
      if (p.over) out += 0.0016 * p.over
      for (let c = 0; c < 3; c++) s[c] = f[c] = 0
      for (let q = 0; q < 4; q++) {
        const share = (q & 1 ? t : 1 - t) * (q & 2 ? v : 1 - v), j = ((a + (q >> 1)) * W + ((b + (q & 1)) % W + W) % W) * 3
        if (share) for (let c = 0; c < 3; c++) (s[c] += at[j + c] * share), (f[c] += face[j + c] * share)
      }
      if (p.past) for (let c = 0; c < 3; c++) {
        const j = (a * W + ((b - 1) % W)) * 3 + c
        s[c] += (s[c] - at[j] * (1 - v) - at[j + W * 3] * v) * p.past
      }
      if (p.quilt) out += p.puffed
      if (p.band) for (let c = 0; c < 3; c++) s[c] = mix(s[c], band[(b % W) * 3 + c] * (1 - t) + band[((b + 1) % W) * 3 + c] * t, p.band)
      for (let c = 0; c < 3; c++) P[i * 3 + c] = s[c] + f[c] * out
    }
    geometry.computeVertexNormals()
    for (let k = 0; k < this.same.length; k += 2) {
      const a = this.same[k] * 3, b = this.same[k + 1] * 3, m = 1 / (hypot(N[a] + N[b], N[a + 1] + N[b + 1], N[a + 2] + N[b + 2]) || 1)
      for (let c = 0; c < 3; c++) N[a + c] = N[b + c] = (N[a + c] + N[b + c]) * m
    }
    position.needsUpdate = normal.needsUpdate = true
  }
  // Pressed or padded cloth is stiffer than the net, so it does not go into every hollow of that.
  even(at) {
    const { rows, around: W, cutAt = -9 } = this.rings
    let from = at, to = (this.smooth ??= [at.slice(), at.slice()])[0]
    for (let round = 0; round < 4; round++) {
      to.set(from)
      for (let r = 1; r < rows; r++) for (let n = 0; n < W; n++) {
        if (n === cutAt || n === (cutAt + 1) % W) continue
        const i = (r * W + n) * 3, e = (r * W + ((n + 1) % W)) * 3, w = (r * W + ((n + W - 1) % W)) * 3
        for (let c = 0; c < 3; c++) to[i + c] = from[i + c] / 2 + (from[e + c] + from[w + c] + from[i - W * 3 + c] + from[i + W * 3 + c]) / 8
      }
      from = to
      to = this.smooth[(round + 1) % 2]
    }
    // Not into the body, though.
    const { touch } = this.rings, all = from
    for (let i = W; i < rows * W; i++) {
      const p = i * 3, t = i * 7
      if (touch[t + 3] < -8) continue
      const under = touch[t] * (at[p] - all[p]) + touch[t + 1] * (at[p + 1] - all[p + 1]) + touch[t + 2] * (at[p + 2] - all[p + 2])
      // A pleat or padding is in front of it anyway.
      if (under > 0.0025) for (let c = 0; c < 3; c++) all[p + c] += touch[t + c] * (under - 0.0025)
    }
    return all
  }
  // How far padding stands out between its seams, at x around and y down.
  bulge(x, y, light, i) {
    const { how: { quilt, puff }, cell } = this
    let a = x / cell[0], b = y / cell[1]
    if (quilt === 'diamonds') [a, b] = [a + b / 1, a - b / 1]
    // From a seam to the middle: 0 to 1.
    const to = (v) => 1 - abs(2 * (v - floor(v)) - 1), p = to(b), q = quilt === 'rows' ? 1 : to(a), round = (t) => sqrt(max(0, 1 - (1 - t) ** 2.2))
    const h = quilt === 'rows' ? round(p) : round(p) * round(q)
    light.setZ(i, mix(0.62, 1, ease(0, 0.35, min(p, q))))
    // Down is never the same everywhere.
    return 0.0015 + h * mix(0.35, 1, puff) * min(0.03, cell[1] * 0.45) * (1 + 0.1 * sin(a * 3.1 + b * 2.3) + 0.06 * sin(a * 7.7 - floor(b) * 1.9))
  }
  dispose() {
    this.geometry.dispose()
  }
}
