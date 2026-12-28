import { T, Batch, scene, tint, blend, lowDetail } from './engine.js'
import { rnd, cos, sin, clamp, mix, PI, abs, min, max } from './art.js'
import { point, route, ground, edges, heights, peaks, nearY, width, map, yaw } from './course.js'
import { gates } from './ski.js'
const chunks = []
function tile(m, x, z, d) {
  chunks.push({ m, x, z, d })
}
function light(a, b, c) {
  let u = new T.Vector3().subVectors(new T.Vector3(...b), new T.Vector3(...a))
  let v = new T.Vector3().subVectors(new T.Vector3(...c), new T.Vector3(...a))
  let n = u.cross(v).normalize()
  if (n.y < 0) n.negate()
  return 0.68 + 0.31 * n.y + 0.25 * n.x - 0.16 * n.z
}
function mountains() {
  const distant = new Batch()
  const step = lowDetail ? 2 : 1
  for (let j = 0; j < 160; j += step)
    for (let i = 0; i < 160; i += step) {
      const pt = (i, j) => [(i - 80) * 192, peaks[j * 161 + i] * 0.13, (j - 80) * 192]
      let a = pt(i, j),
        b = pt(i + step, j),
        c = pt(i + step, j + step),
        d = pt(i, j + step)
      if (Math.abs(a[0]) < 1344 && Math.abs(a[2]) < 1344) continue
      const haze = clamp(Math.hypot(a[0], a[2]) / 22000, 0.14, 0.79)
      const col = blend(0x4583a5, 0xf7fbff, clamp((a[1] + 175) / 790, 0, 1))
      for (let q of [
        [a, b, c],
        [a, c, d],
      ])
        distant.tri(blend(tint(col, light(...q)), 0xc3e2fc, haze), ...q)
    }
  distant.mesh(scene, true)
  const valley = new Batch()
  for (let i = -1600; i < 1600; i += 32)
    for (let j = -1600; j < 1600; j += 32) {
      if (i >= -416 && i < 736 && j >= 224 && j < 1600) continue
      const pt = (x, z) => [x, nearY(x, z), z]
      let a = pt(i, j),
        b = pt(i + 32, j),
        c = pt(i + 32, j + 32),
        d = pt(i, j + 32)
      let col = blend(0x74a0b5, 0xe3f2ff, 0.23 + rnd() * 0.4)
      valley.tri(tint(col, light(a, b, c)), a, b, c)
      valley.tri(tint(col, light(a, c, d)), a, c, d)
    }
  valley.mesh()
  for (let j = 0; j < 344; j += 16)
    for (let i = 0; i < 288; i += 16) {
      const levels = lowDetail ? [1, 4] : [1]
      for (let res of levels) {
        const patch = new Batch()
        for (let u = i; u < i + 16; u += res)
          for (let v = j; v < min(j + 16, 344); v += res) {
            const pt = (x, z) => [x * 4 - 416, heights[z * 289 + x] / 40, z * 4 + 224]
            let a = pt(u, v),
              b = pt(u + res, v),
              c = pt(u + res, v + res),
              d = pt(u, v + res)
            let edge = (edges[v * 289 + u] + edges[v * 289 + u + 290]) / 20
            const groom = clamp((edge + 3) / 13, 0, 1)
            const snow = blend(0xeaf5ff, 0xbad8f2, groom)
            for (let q of [
              [a, b, c],
              [a, c, d],
            ]) {
              let k = light(...q)
              patch.tri(
                tint(
                  snow,
                  0.95 + (k - 0.96) * (0.32 + groom * 0.45) + ((u * 113 + v * 29) % 17) * 0.001,
                ),
                ...q,
              )
            }
          }
        if (lowDetail) {
          // Hide cracks where adjacent tiles switch between resolutions.
          if (res > 1)
            for (let k = 0; k < 16; k += res) {
              const at = (u, v) => [u * 4 - 416, heights[v * 289 + u] / 40, v * 4 + 224]
              const skirt = (a, b) =>
                patch.quad(0xc6def3, a, b, [b[0], b[1] - 7, b[2]], [a[0], a[1] - 7, a[2]])
              for (let v of [j, min(344, j + 16)]) skirt(at(i + k, v), at(i + k + res, v))
              if (j + k < 344) for (let u of [i, i + 16]) skirt(at(u, j + k), at(u, j + k + res))
            }
          tile(patch.mesh(), i * 4 - 384, j * 4 + 256, res === 1 ? 128 : -128)
        } else patch.mesh()
      }
    }
}
function pine(b, x, z, h, r, far) {
  let y = ground(x, z) - 0.42
  const cone = (base, size, top, color, n, wave) => {
    let last
    for (let i = 0; i <= n; i++) {
      let a = (i * 2 * PI) / n,
        rad = size * (1 + (i % 2) * 0.16)
      let next = [x + rad * cos(a), base + (i % 2) * wave, z + rad * sin(a)]
      if (last)
        b.tri(tint(color, 0.9 + 0.17 * cos(a) + 0.055 * sin(a) + rnd() * 0.07), last, next, [
          x,
          top,
          z,
        ])
      last = next
    }
  }
  if (!far) b.rod(0x57433e, [x, y - 0.55, z], [x, y + h * 0.32, z], r * 0.113, r * 0.085, 5)
  if (!far) {
    const shadow = (a, b) => [x + a, ground(x + a, z + b) + 0.062, z + b]
    for (let i = 0; i < 9; i++) {
      const v = (j) => shadow(-j * h * 0.083, r * (1 - j * 0.1))
      const w = (j) => shadow(-j * h * 0.083, -r * (1 - j * 0.1))
      b.quad(0xa3c4e0, v(i), v(i + 1), w(i + 1), w(i))
    }
  }
  let n = far ? 2 : lowDetail ? 3 : 5
  for (let i = 0; i < n; i++) {
    let base = y + h * (0.095 + i * (0.75 / n)),
      sz = r * 1.31 * (1 - (i * 0.735) / n),
      top = min(y + h, base + h * (far ? 0.55 : 0.35))
    cone(base, sz, top, 0x155066, far ? 5 : 10, sz * 0.18)
    cone(base + h * 0.06, sz * 0.895, top + 0.27, 0xd7edff, far ? 5 : 10, sz * 0.12)
  }
}
function trees() {
  const bins = new Map()
  // Add small groups of ornamental firs just outside the safety net.
  const trees = map.trees.slice()
  for (let side of [-1, 1])
    for (let d = -7; d < 1220; d += 25 + rnd() * 45) {
      if (rnd() < 0.27) continue
      for (let i = 0; i < 6; i++) {
        const k = d + i * 4.5
        let [x, , z] = point(k, side * (width(k) + 4 + rnd() * 13))
        const h = 6 + rnd() * 8
        trees.push([x, z, h, h * (0.134 + rnd() * 0.07)])
      }
    }
  for (let [x, z, h, r] of trees) {
    let key = [Math.floor(x / 50), Math.floor(z / 50)].join(',')
    if (!bins.has(key)) bins.set(key, [])
    bins.get(key).push([x, z, h, r])
  }
  for (let chars of bins.values()) {
    const hi = new Batch(),
      lo = new Batch()
    for (let [x, z, h, r] of chars) {
      pine(hi, x, z, h, r, false)
      pine(lo, x, z, h, r, true)
    }
    let [x, z] = chars[0]
    let cutoff = lowDetail ? 90 : 160
    tile(hi.mesh(), x, z, cutoff)
    tile(lo.mesh(), x, z, -cutoff)
  }
}
function chalet(b, x, z, h, w) {
  let y = ground(x, z),
    d = w * 0.62
  b.box(0x744639, x, y, z, w, h * 1.5, d)
  for (let s of [-1, 1]) {
    const a = y + h * 0.75
    b.tri(
      0x925640,
      [x - w / 2, a, z + (s * d) / 2],
      [x + w / 2, a, z + (s * d) / 2],
      [x, a + h * 0.32, z + (s * d) / 2],
    )
    b.quad(
      s < 0 ? 0xbedcf7 : 0xffffff,
      [x, a + h * 0.33, z + d * 0.61],
      [x, a + h * 0.33, z - d * 0.61],
      [x + s * w * 0.61, a - 0.35, z - d * 0.61],
      [x + s * w * 0.61, a - 0.35, z + d * 0.61],
    )
    for (let n = -2; n <= 2; n++)
      b.box(0x263f55, x + n * w * 0.17, y + h * 0.48, z + s * d * 0.502, w * 0.088, h * 0.21, 0.09)
  }
  b.box(0x543532, x + w * 0.31, y + h * 0.82, z, 0.58, h * 0.65, 0.62)
}
function objects() {
  const batch = new Batch()
  for (let b of map.buildings) {
    const xs = b.pts.map((p) => p[0]),
      zs = b.pts.map((p) => p[1])
    chalet(
      batch,
      (min(...xs) + max(...xs)) / 2,
      (min(...zs) + max(...zs)) / 2,
      min(12, b.h || 7),
      min(22, max(7, max(...xs) - min(...xs))),
    )
  }
  for (let l of map.lifts) {
    let last
    for (let [x, z] of l.path) {
      let y = ground(x, z) + 15
      batch.rod(0x465366, [x, y - 16, z], [x, y, z], 0.48, 0.31)
      batch.box(0x273e54, x, y, z, 7, 0.44, 0.76)
      if (last)
        for (let s of [-1, 1]) {
          let a = new T.Vector3(last[0] + s * 3, last[1], last[2]),
            b = new T.Vector3(x + s * 3, y, z)
          batch.rod(0x263a50, a.toArray(), b.toArray(), 0.065, 0.065, 3)
          const n = Math.ceil(a.distanceTo(b) / 43)
          for (let i = 0; i < n; i++) {
            let p = a.clone().lerp(b, (i + 0.37) / n)
            batch.rod(0x254562, p.toArray(), [p.x, p.y - 2.7, p.z], 0.09)
            batch.box(0x22465b, p.x, p.y - 2.9, p.z, 3.6, 0.85, 1.3)
            batch.box(0xf34e28, p.x, p.y - 3.44, p.z, 3.6, 0.29, 1.3)
          }
        }
      last = [x, y, z]
    }
  }
  batch.mesh()
}
function sign(b, d, u, w, h, bottom, col, side = 1) {
  const pt = (x, y) => point(d, u + x * side, y)
  const panel = (x1, x2, y1, y2, c) => b.quad(c, pt(x1, y1), pt(x1, y2), pt(x2, y2), pt(x2, y1))
  b.rod(0x243451, pt(0, -0.15), pt(0, h + bottom), 0.041)
  panel(0, w, bottom, bottom + h, col)
  const v = (x, y) => {
    let a = pt(w * x, bottom + h * 0.65 + w * (y - 0.5))
    a[2] += 0.024
    return a
  }
  b.tri(0xffffff, v(0.1, 0.31), v(0.37, 0.69), v(0.61, 0.31))
  b.tri(0xffffff, v(0.27, 0.31), v(0.62, 0.82), v(0.91, 0.31))
  if (h > 3)
    for (let n of [0, 0.23]) {
      const q = (x, y) => {
        let a = pt(x * w, y + bottom + n)
        a[2] += 0.03
        return a
      }
      b.quad(0xffffff, q(0, 0.44), q(1, 0.72), q(1, 0.85), q(0, 0.57))
    }
}
function course() {
  for (let d = -16; d < 1200; d += 40) {
    const b = new Batch()
    for (let s of [-1, 1])
      for (let i = d; i < d + 40; i += 4) {
        const pt = (k, y) => point(k, s * (width(k) - 0.06), y)
        if (i % 160 < 68 || i > 1100) {
          b.rod(0xdb3724, pt(i, -0.14), pt(i, 1.38), 0.046)
          for (let j = 0; j < 6; j++) {
            const a = 0.2 + j * 0.2
            b.quad(
              j === 5 ? 0xe94024 : 0xfa6b40,
              pt(i, a),
              pt(i + 4, a),
              pt(i + 4, a + 0.055),
              pt(i, a + 0.055),
            )
          }
          for (let j = 0; j < 10; j++) {
            let k = i + j * 0.4
            b.quad(0xf77b58, pt(k, 0.2), pt(k + 0.032, 0.2), pt(k + 0.032, 1.2), pt(k, 1.2))
          }
        } else if (!(i % 12)) {
          b.rod(0x165196, pt(i, -0.2), pt(i, 1.65), 0.065)
          b.rod(0xffffff, pt(i, 1.4), pt(i, 1.62), 0.071)
        }
      }
    for (let j = -4; j <= 4; j++) {
      let curve = (i, o) => point(i, j * 3.8 + o + 0.38 * sin(i * 0.042), 0.034)
      for (let i = d; i < d + 40; i += 2) {
        b.quad(0xcddff1, curve(i, 0), curve(i + 2, 0), curve(i + 2, 0.047), curve(i, 0.047))
      }
    }
    let [x, y, z] = point(d + 20)
    tile(b.mesh(), x, z, 190)
  }
  let b = new Batch()
  for (let s of [-1, 1]) sign(b, 5.4, s * 5.6, 1.12, 4, 0.55, 0xff4823, s)
  b.mesh()
  b = new Batch()
  for (let g of gates) {
    let col = g.red ? 0xf94324 : 0x116cf0
    for (let s of [-1, 1]) {
      sign(b, g.d, g.x + g.half * s, 1.32, 1.18, 1.49, col, s)
      b.rod(
        col,
        point(g.d, g.x + (g.half + 1.32) * s, -0.12),
        point(g.d, g.x + (g.half + 1.32) * s, 2.67),
        0.039,
      )
    }
    for (let i = -5.7; i < 5.6; i += 0.95) {
      const q = (d, u) => point(g.d + d, g.x + u, 0.056)
      b.quad(g.red ? 0xffad9b : 0x8dc4fa, q(0, i), q(0, i + 0.95), q(0.55, i + 0.95), q(0.55, i))
    }
  }
  for (let s of [-1, 1]) b.rod(0x103950, point(1200, s * 23, -1), point(1200, s * 23, 6), 0.33)
  for (let i = -23; i < 23; i++)
    for (let j = 0; j < 3; j++) {
      const q = (x, y) => point(1200, x, 4 + y * 0.75)
      b.quad((i + j) % 2 ? 0xffffff : 0x182945, q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j))
    }
  raceMesh = b.mesh()
  const ends = new Batch()
  for (let s of [-1, 1]) sign(ends, 1200, s * 12, 1.45, 4, 0.6, 0x0679b2, s)
  ends.mesh()
}
let raceMesh
export function build() {
  mountains()
  trees()
  objects()
  course()
}
export function cull(x, z, race) {
  raceMesh.visible = !!race
  for (let { m, x: a, z: b, d } of chunks) {
    let range = Math.hypot(x - a, z - b)
    m.visible = d > 0 ? range < d : range >= -d && (d === -128 || range < 530)
  }
}
