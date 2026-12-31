// A knitted hat with a turned-up brim, and a bobble if one likes. It goes around the head and flattens the hair under it. See pieces.js for
// what each entry means.
import { mix, ease } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'
import { Shape } from './rolled.js'

const { PI, sin, cos, min, max, hypot, round, atan2 } = Math
const TURNS = 96, CLOSE = 0.0065 // points around, and how far off the head it is
const WALE = 0.5655 / 38 // how wide its ribs are, see fine() in cloth.js
const kits = new WeakMap()

function hatEdge(x, y, z, a, l, p, q) {
  return y
}
function hatBand(x, y, z, a, l, p, q) {
  return -1.0
}
// The points of the head that it can touch, and those in the middle of the forehead and of the back of the head.
function head(kit) {
  if (kits.has(kit)) return kits.get(kit)
  const R = kit.rest.array, points = [], middle = (front) => {
    const all = []
    for (let i = 0; i < kit.count; i++) if (Math.abs(R[i * 3]) < 0.004 && R[i * 3 + 1] > 1.46 && !kit.part[i] && !kit.eye[i] && R[i * 3 + 2] > 0.04 === front) all.push(i)
    return all.sort((a, b) => R[a * 3 + 1] - R[b * 3 + 1])
  }
  for (let i = 0; i < kit.count; i++) if (R[i * 3 + 1] > 1.485 && !kit.part[i] && !kit.eye[i]) points.push(i)
  // Evenly in all directions.
  const ways = Array.from({ length: 420 }, (_, i) => {
    const y = 1 - (1.7 * (i + 0.5)) / 420, r = Math.sqrt(max(0, 1 - y * y)), t = i * 2.39996
    return [r * cos(t), y, r * sin(t)]
  })
  const made = { points, ways, front: middle(true), back: middle(false) }
  kits.set(kit, made)
  return made
}
/** The room inside: for a direction from its middle how far away the hat is, and how far over its lower edge a point is. */
export function crown(kit, P, { low }) {
  const { points, ways, front, back } = head(kit), R = kit.rest.array
  const on = (list, y) => {
    let k = 1
    while (k < list.length - 1 && R[list[k] * 3 + 1] < y) k++
    const a = list[k - 1] * 3, b = list[k] * 3, s = min(1, max(0, (y - R[a + 1]) / (R[b + 1] - R[a + 1] || 1)))
    return [1, 2].map((c) => mix(P[a + c], P[b + c], s))
  }
  const [fy, fz] = on(front, mix(1.63, 1.59, low)), [by, bz] = on(back, mix(1.565, 1.505, low)), tilt = (fy - by) / (fz - bz)
  const over = (y, z) => y - by - (z - bz) * tilt, near = []
  let top = 0, lo = 9, hi = -9, x = 0
  for (const i of points) {
    const y = P[i * 3 + 1], z = P[i * 3 + 2]
    if (over(y, z) < -0.004) continue
    near.push(i), (top = max(top, y)), (lo = min(lo, z)), (hi = max(hi, z)), (x += P[i * 3])
  }
  const mid = [x / near.length, top - 0.1, (lo + hi) / 2]
  // It is taut, so it goes straight over hollows, as from the ears to the head.
  const flat = ways.map((n) => {
    let far = 0
    for (const i of near) far = max(far, (P[i * 3] - mid[0]) * n[0] + (P[i * 3 + 1] - mid[1]) * n[1] + (P[i * 3 + 2] - mid[2]) * n[2])
    return far
  })
  const reach = (x, y, z) => {
    let far = 9
    for (let k = 0; k < ways.length; k++) {
      const n = ways[k], d = n[0] * x + n[1] * y + n[2] * z
      if (d > 0.35) far = min(far, flat[k] / d)
    }
    return far
  }
  return { mid, over, reach, top }
}
/** Keeps hair under the hat: `at` are its points, and those for which `skip` is true stay. */
export function under(room, at, skip) {
  const { mid, over, reach } = room
  for (let i = 0; i < at.length; i += 3) {
    if (skip(i / 3)) continue
    const y = over(at[i + 1], at[i + 2])
    if (y < -0.03) continue
    const v = [at[i] - mid[0], at[i + 1] - mid[1], at[i + 2] - mid[2]], l = hypot(...v) || 1, far = reach(v[0] / l, v[1] / l, v[2] / l) + CLOSE - 0.0035 + 0.018 * ease(0.004, -0.03, y)
    if (l > far) for (let c = 0; c < 3; c++) at[i + c] = mid[c] + (v[c] / l) * far
  }
}

function make({ kit, P }, piece, all) {
  const room = crown(kit, P, all), { mid, over, reach } = room, shape = new Shape(), { long, bobble } = all
  // For each direction around: from where its lower edge is up to the top.
  const lines = Array.from({ length: TURNS }, (_, n) => {
    const t = (n / TURNS) * 2 * PI, ray = (e) => [sin(t) * cos(e), sin(e), cos(t) * cos(e)]
    let a = -1.2, b = 1.2
    for (let k = 0; k < 22; k++) {
      const e = (a + b) / 2, d = ray(e), r = reach(...d)
      over(mid[1] + d[1] * r, mid[2] + d[2] * r) > 0 ? (b = e) : (a = e)
    }
    const from = (a + b) / 2, line = []
    for (let k = 0; k <= 30; k++) {
      const e = mix(from, PI / 2, k / 30), d = ray(e), r = reach(...d) + CLOSE
      line.push([mid[0] + d[0] * r, mid[1] + d[1] * r, mid[2] + d[2] * r])
    }
    const far = [0]
    for (let k = 1; k < line.length; k++) far.push(far[k - 1] + hypot(...[0, 1, 2].map((c) => line[k][c] - line[k - 1][c])))
    const at = (s) => {
      let k = 1
      while (k < far.length - 1 && far[k] < s) k++
      const f = (s - far[k - 1]) / (far[k] - far[k - 1] || 1)
      return [0, 1, 2].map((c) => mix(line[k - 1][c], line[k][c], f))
    }
    return { t, at, whole: far.at(-1), way: [sin(t), 0, cos(t)] }
  })
  const ribs = 40, tall = 0.05, thick = 0.0045, wide = (n) => (n / TURNS) * ribs * WALE, row = (f) => Array.from({ length: TURNS + 1 }, (_, n) => f(lines[n % TURNS], n))
  // Its brim: from inside its lower edge, around that, up on the outside and over the fold to the hat.
  const rows = [], side = (s, out, v, light = 1) => row((l, n) => {
    const p = l.at(max(0, s))
    return shape.put(p[0] + l.way[0] * out, p[1] + min(0, s), p[2] + l.way[2] * out, wide(n), v, { light })
  })
  rows.push(side(0.012, -0.002, -0.014, 0.5), side(0.002, -0.0005, -0.004, 0.7))
  for (let k = 0; k <= 3; k++) rows.push(side(0.002 - 0.0035 * sin((k / 3) * PI), thick * (1 - cos((k / 3) * PI)) * 0.5 + 0.0005, 0.002 * k))
  for (let k = 1; k <= 7; k++) rows.push(side((tall * k) / 7, thick * (1 + 0.35 * sin((k / 7) * PI)) + 0.0005, 0.006 + (tall * k) / 7))
  rows.push(side(tall + 0.003, thick * 0.55, tall + 0.011), side(tall + 0.0005, 0.0005, tall + 0.016, 0.6))
  shape.net(rows, true)
  // The hat itself, with some of its length pushed down behind, and gathered at the top.
  const main = [], many = 26
  let peak
  for (let k = 0; k <= many; k++) {
    const s = k / many
    main.push(row((l, n) => {
      const p = l.at(mix(tall - 0.004, l.whole, s)), up = long * 0.075 * ease(0.1, 1, s), belly = 0.012 * long * sin(min(1, s * 1.15) * PI), tuck = 0.0022 * ease(0.6, 0.95, s) * cos((n / TURNS) * 2 * PI * 12)
      const fold = 0.0035 * long * sin(s * 15 + 1.3 * sin(l.t + 1)) * ease(0.02, 0.2, s) * (1 - ease(0.7, 1, s))
      const x = p[0] + l.way[0] * (belly + tuck + fold), y = p[1] + up, z = p[2] + l.way[2] * (belly + tuck + fold) - long * 0.05 * ease(0.25, 1, s) ** 1.5
      peak = [x, y, z]
      return shape.put(x, y, z, wide(n), tall + s * (l.whole - tall) * (1 + 0.4 * long), { light: 1 - 0.25 * ease(0.93, 1, s) - 0.3 * (1 - ease(0, 0.05, s)) })
    }))
  }
  shape.net(main, true)
  if (bobble > 0.02) {
    const r = mix(0.014, 0.026, bobble), ball = [], y = peak[1] + r * 0.8
    for (let k = 0; k <= 14; k++) {
      const e = (k / 14) * PI
      ball.push(Array.from({ length: 25 }, (_, n) => {
        const t = (n / 24) * 2 * PI
        return shape.put(peak[0] + r * sin(e) * sin(t), y - r * cos(e), peak[2] + r * sin(e) * cos(t), (n / 24) * 4 * WALE, 0.3 + r * e, { bobble: bobble > 0.02 ? mix(0.5, 1, bobble) : 0 })
      }))
    }
    shape.net(ball, true)
  }
  const bone = kit.boneAt.Head
  return shape.geometry(piece, () => [[bone, 1]])
}

export const hat = {
  name: 'hat', label: 'Woolly hat', layer: 2, place: 'top', edge: hatEdge, band: hatBand, looseness: 0, covers: [], made: make, bulky: true, elastic: true, sleeveless: true,
  usual: { colour: '#174f47', ...FABRICS.wool[1], ...CLOTH, low: 0.5, long: 0.35, bobble: 0.6 }, // low: 0 is over the ears, 1 covers them. long: 0 is close to the head, 1 hangs back
  sliders: { low: 'How low', long: 'Slouch', bobble: 'Bobble' },
  lengths: () => [0, 0],
  stands: () => 0,
}
