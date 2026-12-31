// A thick scarf: twice around the neck, with both ends hanging down in front. It lies on the skin and on what is worn there. See pieces.js
// for what each entry means.
import { mix, ease } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'
import { Shape } from './rolled.js'

const { PI, sin, cos, min, max, hypot, round, sqrt } = Math
const TURNS = 84, ROUND = 26, WALE = 0.5655 / 38
const kits = new WeakMap()

function scarfEdge(x, y, z, a, l, p, q) {
  return y
}
function scarfBand(x, y, z, a, l, p, q) {
  return -1.0
}
// The points of the skin around the neck and on the front of the trunk.
function skin(kit) {
  if (kits.has(kit)) return kits.get(kit)
  const R = kit.rest.array, L = kit.limb.array, neck = [], front = [], all = []
  for (let i = 0; i < kit.count; i++) {
    if (kit.part[i] || kit.eye[i] || L[i * 3] > 0.02) continue
    const x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2]
    if (y > 1.425 && y < 1.462 && z < 0.09) neck.push(i)
    if (y > 0.95 && y < 1.43 && Math.abs(x) < 0.13 && z > 0) front.push(i)
    if (y > 0.95 && y < 1.5 && Math.abs(x) < 0.19) all.push(i)
  }
  const made = { neck, front, shoulders: all.filter((i) => R[i * 3 + 1] > 1.26 && R[i * 3 + 1] < 1.425), hold: all.filter((_, k) => !(k % 3)) }
  kits.set(kit, made)
  return made
}

function make({ kit, P, N, raise }, piece, { long, thick }) {
  const { neck, front, shoulders, hold } = skin(kit), shape = new Shape(), r = mix(0.013, 0.024, thick), Q = new Float32Array(P.length)
  // On the clothes below it.
  for (const list of [neck, front, shoulders]) for (const i of list) for (let c = 0; c < 3; c++) Q[i * 3 + c] = P[i * 3 + c] + N[i * 3 + c] * raise[i]
  let cx = 0, cz = 0
  for (const i of neck) (cx += Q[i * 3] / neck.length), (cz += Q[i * 3 + 2] / neck.length)
  // Around the neck: how wide that is each way, and how high the shoulders are where the scarf lies on them.
  const smooth = (list, rounds) => {
    for (let k = 0; k < rounds; k++) list = list.map((v, n) => (list[(n + TURNS - 1) % TURNS] + 2 * v + list[(n + 1) % TURNS]) / 4)
    return list
  }
  const ways = Array.from({ length: TURNS }, (_, n) => [sin((n / TURNS) * 2 * PI), cos((n / TURNS) * 2 * PI)])
  const wide = smooth(ways.map(([a, b]) => {
    let far = 0
    for (const i of neck) far = max(far, (Q[i * 3] - cx) * a + (Q[i * 3 + 2] - cz) * b)
    return far
  }), 6)
  const seat = (out, half) => smooth(ways.map(([a, b], n) => {
    const x = cx + a * (wide[n] + out), z = cz + b * (wide[n] + out)
    let high = 0
    for (const i of shoulders) {
      const d = hypot(Q[i * 3] - x, Q[i * 3 + 2] - z)
      // As a ball that lies on it.
      if (d < half) high = max(high, Q[i * 3 + 1] + sqrt(half * half - d * d))
    }
    return high
  }), 8)
  const loop = (out, up, half, turn) => {
    const high = seat(out, half), rows = []
    for (let n = 0; n <= TURNS; n++) {
      const m = n % TURNS, t = (m / TURNS) * 2 * PI, [a, b] = ways[m], sag = 0.012 * max(0, b), rad = wide[m] + out + sag * 0.8, y = high[m] + up(t) - sag * 0.4
      rows.push(Array.from({ length: ROUND + 1 }, (_, k) => {
        const e = ((k % ROUND) / ROUND) * 2 * PI
        // Folds run along it and slowly around, some deeper than others.
        const fold = 1 + 0.13 * sin(3 * e + t * 2 + turn) + 0.08 * sin(5 * e - t * 3 + turn * 2) + 0.05 * sin(2 * e + 5 * t + turn), h = half * fold
        const o = h * 1.05 * cos(e), v = h * 1.18 * sin(e)
        return shape.put(cx + a * (rad + o), y + v, cz + b * (rad + o), (k / ROUND) * 9 * WALE, (n / TURNS) * 0.62, { light: 1 - 0.35 * max(0, -cos(e)) - 0.2 * max(0, -sin(e)) })
      }))
    }
    // The threads run along it, so its ribs do as well.
    shape.net(rows.map((row) => row), true)
  }
  loop(r * 1.15, () => r * 0.1, r * 1.08, 0)
  loop(r * 0.75, (t) => r * (1.75 + 0.35 * sin(t + 0.6)), r * 0.98, 2)
  // Its ends come out below, and hang straight down from where the chest is furthest out.
  const fall = (x, half) => {
    const list = [], step = 0.01, from = 1.4 + (P[neck[0] * 3 + 1] - kit.rest.array[neck[0] * 3 + 1])
    let z = -9
    for (let k = 0; k <= 46; k++) {
      const y = from - k * step
      let far = -9
      for (const i of front) if (Math.abs(Q[i * 3] - x) < half && Math.abs(Q[i * 3 + 1] - y) < 0.009) far = max(far, Q[i * 3 + 2])
      z = max(z - 0.0022, far)
      list.push([y, z])
    }
    for (let round = 0; round < 8; round++) for (let k = 1; k < list.length - 1; k++) list[k][1] = max(list[k][1], (list[k - 1][1] + list[k + 1][1]) / 2)
    return (s) => {
      const k = min(list.length - 1.001, s / step), i = Math.floor(k)
      return [list[i][0] - (k - i) * step, mix(list[i][1], list[i + 1][1], k - i)]
    }
  }
  const tail = (x, length, turn, over) => {
    const half = mix(0.033, 0.042, thick), flat = mix(0.0045, 0.0075, thick), at = fall(x, half), rows = [], many = max(6, round(length / 0.012)), lean = Math.sign(x) * 0.012
    const spot = (s, k, more = 1) => {
      // Once around it: over the front from one side to the other, and back behind.
      const e = (k / ROUND) * 2 * PI, u = cos(e), v = sin(e), [y, z] = at(s), pinch = mix(0.62, 1, ease(0, 0.09, s)), lift = flat + 0.001 + over
      const wave = 0.0035 * sin(u * 5 + turn + s * 9) * ease(0, 0.06, s)
      return [x + lean * (s / 0.3) + u * half * pinch * more, y, z + lift + v * flat * (1 + 0.8 * (1 - pinch)) + wave]
    }
    for (let k = 0; k <= many; k++) rows.push(Array.from({ length: ROUND + 1 }, (_, n) => shape.put(...spot((k / many) * length, n % ROUND), (n / ROUND) * 13 * WALE, (k / many) * length, { light: 1 - 0.3 * max(0, -sin((n / ROUND) * 2 * PI)) })))
    shape.net(rows, false)
    // Closed below, with a fringe.
    const last = rows.at(-1), mid = spot(length + 0.002, ROUND / 4)
    mid[0] = x + lean * (length / 0.3), mid[2] -= flat
    const c = shape.put(...mid, 0, length)
    for (let n = 1; n < last.length; n++) shape.index.push(last[n - 1], c, last[n])
    for (let i = 0; i < 9; i++) {
      const u = ((i + 0.5) / 9) * 2 - 1, [y, z] = at(length), px = x + lean * (length / 0.3) + u * half * 0.94, pz = z + flat + 0.001 + over + 0.0035 * sin(u * 5 + turn + length * 9), rows = []
      for (let k = 0; k <= 5; k++) {
        const s = k / 5, thin = 0.0036 * (k ? (k === 5 ? 0.35 : 0.85 + 0.15 * sin(s * 9)) : 0.7), [ny, nz] = at(length + 0.05 * s)
        rows.push(Array.from({ length: 7 }, (_, n) => shape.put(px + 0.004 * sin(i * 2.4) * s + thin * cos((n / 6) * 2 * PI), ny + 0.003, max(pz, nz + flat + over) + thin * sin((n / 6) * 2 * PI), 0.02 * (n / 6), length + 0.05 * s, { light: 0.9 })))
      }
      shape.net(rows, false)
    }
  }
  const drop = mix(0.1, 0.36, long)
  tail(0.046, drop, 0.4, 0.004)
  tail(-0.04, drop * 0.82, 2.2, 0)
  // It moves with the skin around it, evenly, so that it does not tear.
  const S = kit.skinIndex.array, W = kit.skinWeight.array
  const holds = (x, y, z) => {
    const by = new Map()
    for (const i of hold) {
      const d = (P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2 + (P[i * 3 + 2] - z) ** 2
      if (d > 0.0075) continue
      const w = Math.exp(-d / 0.0011)
      for (let k = i * 4; k < i * 4 + 4; k++) if (W[k]) by.set(S[k], (by.get(S[k]) ?? 0) + w * W[k])
    }
    return by.size ? by : [[kit.boneAt.Spine2, 1]]
  }
  // All around the tube at one place is held alike.
  let row = -1, kept
  return shape.geometry(piece, (x, y, z, i) => {
    const n = Math.floor(i / 3)
    if (n !== row) (row = n), (kept = [...holds(x, y, z)])
    return kept
  })
}

export const scarf = {
  name: 'scarf', label: 'Scarf', layer: 2, place: 'top', edge: scarfEdge, band: scarfBand, looseness: 0, covers: ['neck'], made: make, bulky: true, elastic: true, sleeveless: true,
  usual: { colour: '#d8202a', ...FABRICS.wool[1], ...CLOTH, long: 0.6, thick: 0.5 }, // long: how far its ends hang down. thick: 0 is a thin one
  sliders: { long: 'Length', thick: 'Thickness' },
  lengths: () => [0, 0],
  stands: () => 0,
}
