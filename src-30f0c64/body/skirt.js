// A skirt goes around both legs, so it cannot be cut from the surface of the body as other clothes are. It is made of rings, one under the other.
// Each has its points on the body, all around one level of it. Every frame a ring is stretched around where those are now, as cloth that is
// pulled tight would lie: straight from one leg to the other, and over every hollow. Then the rings pull on each other, up and down.
import * as T from 'three'

const { min, max, abs, hypot, cos, sin, atan2, floor, round, PI } = Math
const STEP = 0.016, AROUND = 88, LOWEST = 0.36, ROUNDS = 10, HEM = 0.004, BESIDE = 7
const v = new T.Vector3(), ease = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x))

// The body at one level of the average figure: places on edges of its triangles, as [i, j, share of j].
export function level(kit, y) {
  const R = kit.rest.array, L = kit.limb.array, t = kit.coarse, seen = new Set(), all = []
  for (let k = 0; k < t.length; k++) {
    const i = t[k], j = t[k % 3 === 2 ? k - 2 : k + 1], a = R[i * 3 + 1], b = R[j * 3 + 1]
    if (i > j || a > y === b > y || L[i * 3] > 0 || L[j * 3] > 0 || kit.eye[i] || kit.part[i] === 1) continue
    const key = i * kit.count + j
    if (!seen.has(key)) seen.add(key), all.push([i, j, (y - a) / (b - a)])
  }
  return all
}
// The points of `flat`, [x, y, along, ...], that lie on the line that is stretched around all of them.
export function around(flat) {
  const order = Array.from({ length: flat.length / 3 }, (_, i) => i * 3).sort((a, b) => flat[a] - flat[b] || flat[a + 1] - flat[b + 1]), half = (list) => {
    const out = []
    for (const p of list) {
      for (let n = out.length; n > 1; n = out.length) {
        const a = out[n - 2], b = out[n - 1]
        if ((flat[b] - flat[a]) * (flat[p + 1] - flat[a + 1]) - (flat[b + 1] - flat[a + 1]) * (flat[p] - flat[a]) > 0) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(order), ...half(order.reverse())]
}

export class Skirt {
  /** `from` is where it begins and `to` where it ends, on the average figure. */
  constructor(kit, from, to) {
    const many = max(4, round((from - max(LOWEST, to)) / STEP)), used = new Map(), at = (i) => (used.has(i) || used.set(i, used.size), used.get(i))
    this.levels = Array.from({ length: many + 1 }, (_, k) => from + (max(LOWEST, to) - from) * (k / many))
    this.rings = this.levels.map((y) => level(kit, y).map(([i, j, s]) => [at(i), at(j), s, kit.rest.array[i * 3] < 0 ? -1 : 1]))
    this.points = Uint32Array.from(used.keys())
    this.high = new Float32Array(this.points.length)
    this.now = new Float32Array(this.points.length * 3)
    // One more row at the top, turned in, and one inside the hem.
    const rows = many + 3, n = rows * (AROUND + 1), index = []
    for (let r = 0; r + 1 < rows; r++) for (let k = 0; k < AROUND; k++) {
      const a = r * (AROUND + 1) + k, b = a + AROUND + 1
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
    this.geometry = new T.BufferGeometry().setIndex(index)
    for (const [k, size] of [['position', 3], ['normal', 3], ['aRest', 3], ['aLimb', 3], ['aPiece', 1]]) this.geometry.setAttribute(k, new T.BufferAttribute(new Float32Array(n * size), size))
    this.grid = Array.from({ length: many + 1 }, () => new Float32Array(AROUND * 3))
    this.frames = []
    this.push = new Float32Array((many + 1) * AROUND)
    this.out = Array.from({ length: many + 1 }, () => new Float32Array(AROUND * 3))
    // The pattern is that of the average figure, standing still.
    this.points.forEach((i, k) => this.now.set(kit.rest.array.subarray(i * 3, i * 3 + 3), k * 3))
    this.lay()
    const { position, aRest, aLimb } = this.geometry.attributes
    aRest.array.set(position.array)
    for (let r = 0; r < rows; r++) for (let k = 0; k <= AROUND; k++) aRest.setY(r * (AROUND + 1) + k, this.levels[min(many, max(0, r - 1))])
    for (let i = 0; i < n; i++) aLimb.setXYZ(i, -1, -1, 1)
  }
  /** What it is a part of: the number of the garment. */
  of(piece) {
    this.geometry.attributes.aPiece.array.fill(piece)
    this.geometry.attributes.aPiece.needsUpdate = true
    return this
  }
  /** How high it stands on the skin, over what is worn under it. */
  over(raise, own) {
    this.points.forEach((i, k) => (this.high[k] = raise[i] + own))
    return this
  }
  /** Puts it around the body as that is now: `mesh` is its skin. */
  follow(mesh) {
    this.points.forEach((i, k) => mesh.getVertexPosition(i, v).toArray(this.now, k * 3))
    this.lay()
  }
  lay() {
    const { rings, levels, now, high, grid, out } = this, last = rings.length - 1, a = new T.Vector3(), b = new T.Vector3()
    // The middle of the body or of one leg at each level.
    const middle = (k, side, to) => {
      let n = 0
      to.set(0, 0, 0)
      for (const [i, j, s, at] of rings[k]) if (!side || at === side) n++, (to.x += now[i * 3] * (1 - s) + now[j * 3] * s), (to.y += now[i * 3 + 1] * (1 - s) + now[j * 3 + 1] * s), (to.z += now[i * 3 + 2] * (1 - s) + now[j * 3 + 2] * s)
      return to.divideScalar(n || 1)
    }
    const row = (y) => levels.reduce((best, l, k) => (abs(l - y) < abs(levels[best] - y) ? k : best), 0)
    const waist = row(1.03), hips = row(0.92), low = row(max(levels[last], 0.6)), top = row(0.8)
    const trunk = middle(hips, 0, new T.Vector3()).sub(middle(waist, 0, a)).normalize(), across = middle(row(0.94), 1, new T.Vector3()).sub(middle(row(0.94), -1, a)).normalize(), legs = new T.Vector3()
    for (const side of [1, -1]) legs.add(b.copy(middle(low, side, b)).sub(middle(min(top, low - 1), side, a)).normalize())
    legs.normalize()
    const bend = max(0.001, trunk.angleTo(legs))
    const down = new T.Vector3(), x = new T.Vector3(), z = new T.Vector3(), c = new T.Vector3(), l = new T.Vector3(), r = new T.Vector3()
    for (let k = 0; k <= last; k++) {
// From along the trunk to along the thighs, in even steps, however far those are bent.
      const t = 1 - min(1, max(0, (levels[k] - 0.77) / 0.2))
      down.copy(trunk).multiplyScalar(sin((1 - t) * bend)).addScaledVector(legs, sin(t * bend)).normalize()
      x.copy(across).addScaledVector(down, -across.dot(down)).normalize()
      z.crossVectors(x, down).normalize()
      middle(k, 0, c), middle(k, 1, l), middle(k, -1, r)
      const split = levels[k] < 0.8, flat = []
      for (const [i, j, s, side] of rings[k]) {
        v.set(now[i * 3] * (1 - s) + now[j * 3] * s, now[i * 3 + 1] * (1 - s) + now[j * 3 + 1] * s, now[i * 3 + 2] * (1 - s) + now[j * 3 + 2] * s)
        const h = high[i] * (1 - s) + high[j] * s, from = split ? (side > 0 ? l : r) : c
        // Outwards from the middle of the leg it is on.
        a.subVectors(v, from)
        const u = a.dot(x), w = a.dot(z), m = h / (hypot(u, w) || 1)
        a.subVectors(v, c)
        flat.push(a.dot(x) + u * m, a.dot(z) + w * m, a.dot(down))
      }
      const line = around(flat)
      let lox = 9, hix = -9, loz = 9, hiz = -9
      for (const p of line) (lox = min(lox, flat[p])), (hix = max(hix, flat[p])), (loz = min(loz, flat[p + 1])), (hiz = max(hiz, flat[p + 1]))
      const mx = (lox + hix) / 2, mz = (loz + hiz) / 2, wide = (hix - lox) / 2 || 1, deep = (hiz - loz) / 2 || 1, ring = grid[k], face = out[k]
      this.frames[k] = { wide, deep, down: down.toArray(), x: x.toArray(), z: z.toArray(), mid: v.copy(c).addScaledVector(x, mx).addScaledVector(z, mz).toArray(), flat, c: c.toArray(), mx, mz }
      // From the middle of the back all the way around: where a ray outwards meets that line.
      let e = 0
      for (let n = 0; n < AROUND; n++) {
        const turn = (n / AROUND) * 2 * PI, dx = -sin(turn) * wide, dz = -cos(turn) * deep
        let far = 0, along = 0, nx = dx, nz = dz
        // The line goes around the other way, so the next ray meets the same piece of it or one shortly before.
        for (let tries = 0; tries < line.length; tries++, e = e ? e - 1 : line.length - 1) {
          const p = line[e], q = line[(e + 1) % line.length], px = flat[p] - mx, pz = flat[p + 1] - mz, ex = flat[q] - flat[p], ez = flat[q + 1] - flat[p + 1], cross = dx * ez - dz * ex
          if (abs(cross) < 1e-12) continue
          const t = (px * ez - pz * ex) / cross, s = (px * dz - pz * dx) / cross
          if (t < 0 || s < -1e-6 || s > 1 + 1e-6) continue
          far = t, along = flat[p + 2] + (flat[q + 2] - flat[p + 2]) * s, nx = ez, nz = -ex
          break
        }
        v.copy(c).addScaledVector(x, mx + dx * far).addScaledVector(z, mz + dz * far).addScaledVector(down, along).toArray(ring, n * 3)
        a.copy(x).multiplyScalar(nx).addScaledVector(z, nz).normalize().toArray(face, n * 3)
      }
    }
    if (bend > 0.6) this.cover()
    this.pull()
    this.sew()
  }
  // Where the body bends, what belongs to one ring may come out between others. Those go around that too.
  cover() {
    const { grid, frames } = this, last = grid.length - 1, dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z
    const push = this.push.fill(0)
    let any = false
    for (let k = 1; k < last; k++) {
      const { flat, c, x, z, down } = frames[k]
      for (let p = 0; p < flat.length; p += 3) {
        const px = c[0] + x[0] * flat[p] + z[0] * flat[p + 1] + down[0] * flat[p + 2], py = c[1] + x[1] * flat[p] + z[1] * flat[p + 1] + down[1] * flat[p + 2], pz = c[2] + x[2] * flat[p] + z[2] * flat[p + 1] + down[2] * flat[p + 2]
        let least = 0.012, best = -1, at = 0, out = 0
        for (let j = max(1, k - BESIDE); j <= min(last - 1, k + BESIDE); j++) {
          const f = frames[j], ax = px - f.mid[0], ay = py - f.mid[1], az = pz - f.mid[2], u = dot(f.x, ax, ay, az), w = dot(f.z, ax, ay, az)
          const n = ((atan2(-u / f.wide, -w / f.deep) / (2 * PI) + 1) % 1) * AROUND, i = (floor(n) % AROUND) * 3, g = grid[j], gx = g[i] - f.mid[0], gy = g[i + 1] - f.mid[1], gz = g[i + 2] - f.mid[2]
          const off = abs(dot(f.down, ax, ay, az) - dot(f.down, gx, gy, gz))
          if (off < least) (least = off), (best = j), (at = floor(n)), (out = hypot(u, w) - hypot(dot(f.x, gx, gy, gz), dot(f.z, gx, gy, gz)))
        }
        if (best < 0 || out <= 0 || out > 0.04) continue
        for (const n of [at % AROUND, (at + 1) % AROUND]) push[best * AROUND + n] = max(push[best * AROUND + n], out)
        any = true
      }
    }
    if (!any) return
    // One point that comes out lifts the cloth around it.
    let much = push.slice(), next = push.slice()
    for (let round = 0; round < 12; round++) {
      for (let k = 1; k < last; k++) for (let n = 0, a = k * AROUND; n < AROUND; n++) {
        const i = a + n, w = a + ((n + 1) % AROUND), e = a + ((n + AROUND - 1) % AROUND)
        next[i] = max(push[i], (much[w] + much[e] + much[i - AROUND] + much[i + AROUND]) / 4)
      }
      ;[much, next] = [next, much]
    }
    // And the sharpest of them are rounded off.
    for (let round = 0; round < 2; round++) {
      for (let k = 1; k < last; k++) for (let n = 0, a = k * AROUND; n < AROUND; n++) next[a + n] = (2 * much[a + n] + much[a + ((n + 1) % AROUND)] + much[a + ((n + AROUND - 1) % AROUND)] + much[a + n - AROUND] + much[a + n + AROUND]) / 6
      ;[much, next] = [next, much]
    }
    for (let k = 1; k < last; k++) {
      const { x, z, mid } = frames[k], g = grid[k]
      for (let n = 0; n < AROUND; n++) if (much[k * AROUND + n] > 1e-5) {
        const i = n * 3, gx = g[i] - mid[0], gy = g[i + 1] - mid[1], gz = g[i + 2] - mid[2], u = dot(x, gx, gy, gz), w = dot(z, gx, gy, gz), s = (much[k * AROUND + n] * 1.15) / (hypot(u, w) || 1)
        for (let a = 0; a < 3; a++) g[i + a] += (x[a] * u + z[a] * w) * s
      }
    }
  }
  // Cloth that is tight does not go into hollows that lie across it either: between the rings above and below, a point only goes outwards.
  pull() {
    const { grid, out } = this, last = grid.length - 1
    for (let round = 0; round < ROUNDS; round++) {
      for (let k = 1; k < last; k++) {
        const p = grid[k - 1], q = grid[k], r = grid[k + 1], o = out[k]
        for (let i = 0; i < q.length; i += 3) {
          const x = (p[i] + r[i]) / 2 - q[i], y = (p[i + 1] + r[i + 1]) / 2 - q[i + 1], z = (p[i + 2] + r[i + 2]) / 2 - q[i + 2], h = max(0, x * o[i] + y * o[i + 1] + z * o[i + 2])
          ;(q[i] += o[i] * h), (q[i + 1] += o[i + 1] * h), (q[i + 2] += o[i + 2] * h)
        }
      }
    }
  }
  sew() {
    const { grid, out, geometry } = this, { position, normal } = geometry.attributes, P = position.array, last = grid.length - 1, wide = (AROUND + 1) * 3
    for (let r = 0; r < grid.length + 2; r++) {
      const k = min(last, max(0, r - 1)), ring = grid[k], o = out[k], near = grid[r ? last - 1 : 1], inner = !r || r === grid.length + 1
      for (let n = 0; n <= AROUND; n++) {
        const i = (n % AROUND) * 3, to = r * wide + n * 3, long = inner ? hypot(near[i] - ring[i], near[i + 1] - ring[i + 1], near[i + 2] - ring[i + 2]) || 1 : 1
        for (let c = 0; c < 3; c++) P[to + c] = ring[i + c] + (inner ? (r ? -0.0022 : -0.0026) * o[i + c] + (r ? (near[i + c] - ring[i + c]) * (HEM / long) : 0) : 0)
      }
    }
    geometry.computeVertexNormals()
    // Both ends of each row are the same place.
    const N = normal.array
    for (let r = 0; r < grid.length + 2; r++) {
      const a = r * wide, b = a + AROUND * 3, m = 1 / (hypot(N[a] + N[b], N[a + 1] + N[b + 1], N[a + 2] + N[b + 2]) || 1)
      for (let c = 0; c < 3; c++) N[a + c] = N[b + c] = (N[a + c] + N[b + c]) * m
    }
    position.needsUpdate = normal.needsUpdate = true
  }
  dispose() {
    this.geometry.dispose()
  }
}
