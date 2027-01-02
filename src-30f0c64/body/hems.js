// The edges of clothes run in even curves, on every body and in every pose. The cloth is cut out of the skin, which is wavy over muscles, fat
// and hollows, and bends unevenly at the joints. So each edge gets pins, a centimetre apart, that are evened out into one line. The edge goes
// where that line is and the cloth beside it goes along, less and less further in. It slides along the skin, and spans small hollows.
import * as T from 'three'
import { chains, even } from './cords.js'

const { min, max, hypot, floor, round, ceil } = Math
const STEP = 0.01, WIDE = 0.026, ROUNDS = 9, FAR = 0.018, TURN = 0.13, SPAN = 0.0035, SHORT = 0.05, NEAR = 0.008, UNDER = 0.002, REACH = 0.02
const ease = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x))

// The edges as lists of places in made.edge, one after the other.
function loops(edge, at) {
  const n = edge.length / 5, seen = new Uint8Array(n), all = [], p = (e, c) => at[edge[e * 5] * 3 + c]
  const gap = (a, b) => hypot(p(a, 0) - p(b, 0), p(a, 1) - p(b, 1), p(a, 2) - p(b, 2))
  const beside = (e) => [edge[e * 5 + 3], edge[e * 5 + 4]].filter((x) => x !== e && (edge[x * 5 + 3] === e || edge[x * 5 + 4] === e))
  const walk = (e) => {
    const list = []
    for (let next = e; next !== undefined; next = beside(e).find((x) => !seen[x])) (e = next), (seen[e] = 1), list.push(e)
    return list
  }
  for (let e = 0; e < n; e++) if (!seen[e] && beside(e).length < 2) all.push(walk(e))
  for (let e = 0; e < n; e++) if (!seen[e]) all.push(walk(e))
  // What the cut left in pieces, end to end.
  for (let i = 0; i < all.length; i++) for (let j = 0; j < all.length; j++) if (i !== j && all[i].length && all[j].length && gap(all[i][0], all[i].at(-1)) > NEAR) {
    const [a, b] = [all[i], all[j]]
    if (gap(a.at(-1), b[0]) < NEAR) a.push(...b)
    else if (gap(a.at(-1), b.at(-1)) < NEAR) a.push(...b.reverse())
    else if (gap(a[0], b.at(-1)) < NEAR) a.unshift(...b)
    else if (gap(a[0], b[0]) < NEAR) a.unshift(...b.reverse())
    else continue
    b.length = 0
    j = -1
  }
  return all.filter((a) => a.length > 8).map((list) => ({ list, closed: gap(list[0], list.at(-1)) < 2 * NEAR }))
}

// Where an edge turns a corner, as places in `list`: seen over a centimetre it goes on in quite another direction.
const CORNER = 0.7, SEEN = 0.009 // the cosine of how far it turns
function corners(edge, at, list, way, closed) {
  const n = list.length, long = way.at(-1), found = [], p = (k, c) => at[edge[list[k] * 5] * 3 + c]
  const turn = list.map((_, k) => {
    if (!closed && (way[k] < SEEN || long - way[k] < SEEN)) return 1
    // Beside a cup there is none: on a very full bust its edge is cut crooked, which has to be evened out.
    if (p(k, 1) > 1.155 && p(k, 1) < 1.37) return 1
    let a = k, b = k
    for (let s = 0; s < SEEN && a !== b + 1; ) { const q = (a + n - 1) % n; s += hypot(p(a, 0) - p(q, 0), p(a, 1) - p(q, 1), p(a, 2) - p(q, 2)); a = q }
    for (let s = 0; s < SEEN && b !== a - 1; ) { const q = (b + 1) % n; s += hypot(p(b, 0) - p(q, 0), p(b, 1) - p(q, 1), p(b, 2) - p(q, 2)); b = q }
    const u = [0, 1, 2].map((c) => p(k, c) - p(a, c)), v = [0, 1, 2].map((c) => p(b, c) - p(k, c))
    return (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (hypot(...u) * hypot(...v) || 1)
  })
  for (const k of turn.map((_, k) => k).sort((a, b) => turn[a] - turn[b])) {
    if (turn[k] > CORNER) break
    if (found.every((f) => { const d = Math.abs(way[f] - way[k]); return min(d, closed ? long - d : d) > 2 * SEEN })) found.push(k)
  }
  return found.sort((a, b) => a - b)
}

/** The plan for a piece as it is cut, `rounded` if it has no corners: { pins, runs: [{ from, count, closed }], who, pin, t, share, edges }. */
export function hems({ edge, rest, depth, count, rim }, rounded) {
  const at = rest.array ?? rest, runs = [], pins = [], who = [], pin = [], t = [], share = [], place = [], beside = []
  for (const { list, closed } of loops(edge, at)) {
    const way = [0]
    for (let k = 1; k < list.length; k++) way.push(way[k - 1] + hypot(...[0, 1, 2].map((c) => at[edge[list[k] * 5] * 3 + c] - at[edge[list[k - 1] * 5] * 3 + c])))
    const long = way.at(-1)
    if (long < SHORT) continue
    // Each stretch from one corner to the next is a line of its own, so that corners stay sharp.
    const turns = rounded ? [] : corners(edge, at, list, way, closed), ends = closed && turns.length ? [...turns, turns[0] + list.length] : [0, ...turns, list.length - 1]
    const spot = (k) => (k >= list.length ? list[k - list.length] : list[k]), far = (k) => (k >= list.length ? way[k - list.length] + long + STEP / 5 : way[k])
    for (let s = 1; s < ends.length; s++) {
      const [a, b] = [ends[s - 1], ends[s]], span = far(b) - far(a), loop = closed && !turns.length, many = max(4, round(span / STEP)), from = pins.length
      for (let j = 0, k = a; j <= many; j++) {
        while (k < b && far(k) < far(a) + (j / many) * span) k++
        pins.push(edge[spot(j === many && loop ? a : k) * 5])
      }
      for (let k = a; k <= b; k++) {
        if (k === b && s < ends.length - 1) continue
        if (k === a + list.length) continue
        const u = min(many - 1e-4, ((far(k) - far(a)) / span) * many), j = floor(u)
        place.push([edge[spot(k) * 5], from + j, u - j, runs.length])
      }
      runs.push({ from, count: many + 1, closed: loop })
    }
  }
  const edges = place.length
  for (const [i, j, u] of place) who.push(i), pin.push(j), t.push(u), share.push(1)
  // The two other points of each place are its turned edge, and go with it.
  const own = new Map(place.map(([i, j, u]) => [i, [j, u]])), is = new Uint8Array(count)
  for (let k = 0; k < edge.length; k += 5) {
    const o = own.get(edge[k])
    is[edge[k]] = 1
    if (o) for (const i of [edge[k + 1], edge[k + 2]]) who.push(i), pin.push(o[0]), t.push(o[1]), share.push(1)
  }
  // The cloth beside it follows the closest place of each edge near it.
  const cells = new Map(), key = (x, y, z) => ((x + 512) << 20) | ((y + 512) << 10) | (z + 512), cell = (k, c) => floor(at[k * 3 + c] / WIDE)
  let last = null
  for (const p of place) {
    const k = p[0]
    if (last && last[3] === p[3] && hypot(at[k * 3] - at[last[0] * 3], at[k * 3 + 1] - at[last[0] * 3 + 1], at[k * 3 + 2] - at[last[0] * 3 + 2]) < 0.003) continue
    last = p
    const c = key(cell(k, 0), cell(k, 1), cell(k, 2))
    cells.has(c) ? cells.get(c).push(p) : cells.set(c, [p])
  }
  // All places in a cell and the cells around it, listed once.
  const lists = new Map(), around = (x, y, z) => {
    const k = key(x, y, z)
    if (!lists.has(k)) {
      const list = []
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) list.push(...(cells.get(key(x + a, y + b, z + c)) ?? []))
      lists.set(k, list)
    }
    return lists.get(k)
  }
  for (let i = 0; i < count; i++) {
    if (is[i] || rim[i] || depth[i] > WIDE * 1.3) continue
    const list = around(cell(i, 0), cell(i, 1), cell(i, 2)), best = new Map(), x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2]
    for (let j = 0; j < list.length; j++) {
      const p = list[j], o = p[0] * 3, u = x - at[o], v = y - at[o + 1], w = z - at[o + 2], d = u * u + v * v + w * w
      if (d < WIDE * WIDE && !(best.get(p[3])?.[0] <= d)) best.set(p[3], [d, p])
    }
    if (!best.size) continue
    if (rounded) for (const [, p] of best.values()) beside.push(i, p[0])
    let all = 0
    for (const [d] of best.values()) all += 1 / (d + 1e-8)
    for (const [d, p] of best.values()) {
      const s = ((1 - ease(0, WIDE, Math.sqrt(d))) / (d + 1e-8)) / all
      if (s > 0.01) who.push(i), pin.push(p[1]), t.push(p[2]), share.push(s)
    }
  }
  return { ...(rounded && { beside: Uint32Array.from(beside) }), pins: Uint32Array.from(pins), runs, who: Uint32Array.from(who), pin: Uint32Array.from(pin), t: Float32Array.from(t), share: Float32Array.from(share), edges }
}
/** How far each point is from the closest edge, along the cloth as it lies on the body: put in the third place of `limb`, and no more than WIDE. */
export function inward({ beside }, edge, at, limb) {
  const next = new Map()
  for (let k = 2; k < limb.length; k += 3) limb[k] = WIDE
  for (let k = 0; k < edge.length; k += 5) {
    next.set(edge[k], [edge[edge[k + 3] * 5], edge[edge[k + 4] * 5]])
    for (let c = 0; c < 3; c++) limb[edge[k + c] * 3 + 2] = 0
  }
  for (let k = 0; k < beside.length; k += 2) {
    const i = beside[k] * 3, o = beside[k + 1] * 3, [p, q] = next.get(beside[k + 1]).map((j) => j * 3)
    let x = at[q] - at[p], y = at[q + 1] - at[p + 1], z = at[q + 2] - at[p + 2]
    const l = hypot(x, y, z) || 1, u = at[i] - at[o], v = at[i + 1] - at[o + 1], w = at[i + 2] - at[o + 2], along = (u * x + v * y + w * z) / l
    limb[i + 2] = min(limb[i + 2], hypot(u - (along * x) / l, v - (along * y) / l, w - (along * z) / l))
  }
}
/** Two plans as one, where the second piece begins at point `from`. */
export const both = (a, b, from) => {
  const n = a.pins.length, join = (x, y, add = 0) => { const all = new x.constructor(x.length + y.length); all.set(x); y.forEach((v, k) => (all[x.length + k] = v + add)); return all }
  // The edges come first in each, and `edges` is only used on a plan of its own.
  return { pins: join(a.pins, b.pins, from), runs: [...a.runs, ...b.runs.map((r) => ({ ...r, from: r.from + n }))], who: join(a.who, b.who, from), pin: join(a.pin, b.pin, n), t: join(a.t, b.t), share: join(a.share, b.share) }
}

// Where a line still turns too sharply, seen from above the skin, the pin gives way to the two beside it, and they to it.
function soften(s, up, from, n, closed, live) {
  const last = closed ? n - 1 : n
  for (let round = 0; round < 40; round++) {
    let sharp = false
    for (let k = closed ? 0 : 1; k < (closed ? last : n - 1); k++) {
      if (live && !live[from + k]) continue
      const o = k * 3, p = ((k + last - 1) % last) * 3, q = ((k + 1) % last) * 3, m = (from + k) * 3
      let a = (s[p] + s[q]) / 2 - s[o], b = (s[p + 1] + s[q + 1]) / 2 - s[o + 1], c = (s[p + 2] + s[q + 2]) / 2 - s[o + 2]
      const d = a * up[m] + b * up[m + 1] + c * up[m + 2]
      ;(a -= d * up[m]), (b -= d * up[m + 1]), (c -= d * up[m + 2])
      const far = hypot(a, b, c), most = (TURN / 4) * hypot(s[q] - s[p], s[q + 1] - s[p + 1], s[q + 2] - s[p + 2])
      if (far <= most) continue
      sharp = true
      const by = (0.5 * (far - most)) / far
      ;(a *= by), (b *= by), (c *= by)
      ;(s[o] += a), (s[o + 1] += b), (s[o + 2] += c)
      for (const e of [p, q]) if (closed || (e && e < (n - 1) * 3)) (s[e] -= a / 2), (s[e + 1] -= b / 2), (s[e + 2] -= c / 2)
    }
    if (!sharp) break
  }
  if (closed) for (let c = 0; c < 3; c++) s[last * 3 + c] = s[c]
}
/** Which stretches of the edges get a cord of their own: all where no string is. Each is { name, pins, closed, top }. */
export function bindings({ hems: { pins, runs }, strings, piece }, isTop) {
  const strung = new Set(), all = [], used = new Set(chains(new Set(strings?.map((s) => s.name))).flat(2).map((n) => n.replace(/^-(?=h)/, '')))
  for (const { name, spans } of strings ?? []) if (used.has(name)) for (let k = 0; k < spans.length; k += 3) strung.add(spans[k])
  for (const { from, count, closed } of runs) {
    const free = Array.from({ length: count }, (_, k) => !strung.has(pins[from + k])), top = isTop((piece.array ?? piece)[pins[from]])
    const add = (list, closed) => list.length > (closed ? 3 : 8) && all.push({ name: 'hem' + all.length, pins: list.map((k) => from + k), closed, top })
    if (free.every(Boolean)) { add([...free.keys()], closed); continue }
    // Each goes on to the first pin that has a string. In a loop, begin where there is one.
    const n = closed ? count - 1 : count, first = closed ? free.indexOf(false) : 0
    let list = []
    for (let j = 0; j <= n; j++) {
      const k = closed ? (first + j) % n : j
      if (j < n || closed) list.push(k)
      if (j === n || !free[k]) add(list, false), (list = [k])
    }
  }
  return all
}
// How far each pin of a run has to go, from the line `at` they are on, with normals `up`, to an even one.
function aim(run, at, up, to, live) {
  const { from, count: n, closed } = run, line = at.subarray(from * 3, (from + n) * 3), s = even(line, n, ROUNDS, closed)
  soften(s, up, from, n, closed, live)
  for (let k = 0; k < n; k++) {
    const o = k * 3, q = (from + k) * 3, x = up[q], y = up[q + 1], z = up[q + 2]
    let a = s[o] - line[o], b = s[o + 1] - line[o + 1], c = s[o + 2] - line[o + 2]
    const d = a * x + b * y + c * z, h = min(SPAN, max(0, d))
    ;(a -= d * x), (b -= d * y), (c -= d * z)
    const l = min(1, FAR / (hypot(a, b, c) || 1))
    ;(to[q] = a * l + h * x), (to[q + 1] = b * l + h * y), (to[q + 2] = c * l + h * z)
  }
}
// Moves everything that follows the pins, by how far they go.
function pull({ who, pin, t, share }, by, at) {
  for (let k = 0; k < who.length; k++) {
    const i = who[k] * 3, a = pin[k] * 3, u = t[k], w = share[k], v = (1 - u) * w, s = u * w
    ;(at[i] += by[a] * v + by[a + 3] * s), (at[i + 1] += by[a + 1] * v + by[a + 4] * s), (at[i + 2] += by[a + 2] * v + by[a + 5] * s)
  }
}
/** Evens out the edges of cloth that lies on the body as it stands: points `at`, normals `up`. */
export function trim(plan, at, up) {
  const { pins, runs } = plan, n = pins.length, line = new Float32Array(n * 3), out = new Float32Array(n * 3), by = new Float32Array(n * 3)
  pins.forEach((i, k) => { for (let c = 0; c < 3; c++) (line[k * 3 + c] = at[i * 3 + c]), (out[k * 3 + c] = up[i * 3 + c]) })
  for (const run of runs) aim(run, line, out, by)
  pull(plan, by, at)
  if (plan.edges) between(plan, line.map((v, k) => v + by[k]), at, up)
}
// Small dents of the skin between two pins are still there: the edge goes to the curve through the pins, and the cloth beside it along.
const FINE = 6, DENT = 0.003
function between({ runs, who, pin, t, share, edges }, line, at, up) {
  const n = line.length / 3, sum = new Float32Array(n * FINE * 3), many = new Float32Array(n * FINE), before = new Int32Array(n), after = new Int32Array(n)
  for (const { from, count, closed } of runs) for (let k = 0; k < count; k++) {
    before[from + k] = from + (k ? k - 1 : closed ? count - 2 : 0)
    after[from + k] = from + (k < count - 1 ? k + 1 : closed ? 1 : k)
  }
  for (let k = 0; k < edges; k++) {
    const i = who[k] * 3, b = pin[k], c = after[b], a = before[b] * 3, d = after[c] * 3, u = t[k], v = u * u, w = v * u, by = [0, 1, 2].map((e) => {
      const p = line[a + e], q = line[b * 3 + e], r = line[c * 3 + e], s = line[d + e]
      return q + 0.5 * ((r - p) * u + (2 * p - 5 * q + 4 * r - s) * v + (3 * q - p - 3 * r + s) * w) - at[i + e]
    })
    // Never into the skin.
    const deep = min(0, by[0] * up[i] + by[1] * up[i + 1] + by[2] * up[i + 2]), j = b * FINE + min(FINE - 1, floor(u * FINE))
    for (let e = 0; e < 3; e++) sum[j * 3 + e] += by[e] - deep * up[i + e]
    many[j]++
  }
  for (let j = 0; j < many.length; j++) if (many[j]) {
    const l = many[j] * max(1, hypot(sum[j * 3], sum[j * 3 + 1], sum[j * 3 + 2]) / many[j] / DENT)
    for (let e = 0; e < 3; e++) sum[j * 3 + e] /= l
  }
  for (let k = 0; k < who.length; k++) {
    const i = who[k] * 3, x = max(0, t[k] * FINE - 0.5), a = min(FINE - 1, floor(x)), b = min(FINE - 1, a + 1), u = min(1, x - a), j = pin[k] * FINE
    const v = many[j + a] ? (many[j + b] ? 1 - u : 1) : 0, w = many[j + b] ? 1 - v : 0
    for (let e = 0; e < 3; e++) at[i + e] += (sum[(j + a) * 3 + e] * v + sum[(j + b) * 3 + e] * w) * share[k]
  }
}

const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), p = new T.Vector3(), m = new T.Matrix3()
/** Evens them out as the body is posed now. The points of `mesh` are those of the standing body, so each way is turned back to there. */
export function settle(mesh, plan, bind, corner, strung) {
  const { pins, runs } = plan, { position, normal } = mesh.geometry.attributes, n = pins.length
  const own = (mesh.geometry.userData.hems ??= { line: new Float32Array(n * 3), out: new Float32Array(n * 3), by: new Float32Array(n * 3), back: new Float32Array(n * 9) }), { line, out, by, back } = own
  for (let k = 0; k < n; k++) {
    const i = pins[k]
    mesh.applyBoneTransform(i, p.fromBufferAttribute(position, i))
    p.toArray(line, k * 3)
    // How the skin turns there.
    p.fromBufferAttribute(position, i)
    mesh.applyBoneTransform(i, a.set(0.001, 0, 0).add(p))
    mesh.applyBoneTransform(i, b.set(0, 0.001, 0).add(p))
    mesh.applyBoneTransform(i, c.set(0, 0, 0.001).add(p))
    const x = line[k * 3], y = line[k * 3 + 1], z = line[k * 3 + 2]
    m.set(a.x - x, b.x - x, c.x - x, a.y - y, b.y - y, c.y - y, a.z - z, b.z - z, c.z - z).multiplyScalar(1000).invert().toArray(back, k * 9)
    p.fromBufferAttribute(normal, i).applyMatrix3(m.transpose()).normalize().toArray(out, k * 3)
  }
  // Where cloth gave way to strings there is no edge to look after.
  if (bind?.length && !own.live) for (const { pins: list } of ((own.live = new Uint8Array(n)), bind)) for (const k of list) own.live[k] = 1
  for (const run of runs) aim(run, line, out, by, own.live)
  // The lower edge of a top goes with the string that is sewn to it.
  const under = mesh.geometry.userData.lines?.under
  if (strung && under) for (const k of (strung.pins ??= [...pins.keys()].filter((k) => strung.has(pins[k])))) {
    const q = k * 3
    p.set(line[q] + by[q], line[q + 1] + by[q + 1], line[q + 2] + by[q + 2])
    let least = REACH
    for (let j = 1; j < under.length; j++) {
      const start = under[j - 1].at, way = b.subVectors(under[j].at, start), u = min(1, max(0, c.subVectors(p, start).dot(way) / (way.lengthSq() || 1)))
      const d = c.copy(start).addScaledVector(way, u).distanceTo(p)
      if (d < least) (least = d), a.copy(c).addScaledVector(under[j].normal, -0.0016)
    }
    if (least < REACH) (by[q] += a.x - p.x), (by[q + 1] += a.y - p.y), (by[q + 2] += a.z - p.z)
  }
  // The cords along them, a little inside the edge so that it does not show.
  const lines = (mesh.geometry.userData.lines ??= {})
  for (const { name, pins: list, closed } of bind ?? []) {
    const cord = (lines[name] ??= Object.assign(list.map(() => ({ at: new T.Vector3(), normal: new T.Vector3(), met: true })), { closed, hem: true }))
    list.forEach((k, j) => {
      cord[j].normal.fromArray(out, k * 3)
      cord[j].at.fromArray(line, k * 3).add(p.fromArray(by, k * 3)).addScaledVector(cord[j].normal, 0.0008)
    })
  }
  // Where one ends at a string, it runs into that.
  for (const { name, closed, pins: list, top } of bind ?? []) if (!closed) for (const from of [0, 1]) {
    const near = [0, 1, 2, 3, 4].map((j) => lines[name].at(from ? -1 - j : j)), last = near[0]
    let least = top ? 1.6 * REACH : REACH, to, tip = false
    // The bridge is only a line to cut along.
    for (const other in lines) if (!lines[other].hem && other !== 'bridge') for (let j = 1; j < lines[other].length; j++) {
      const start = lines[other][j - 1].at, way = b.subVectors(lines[other][j].at, start), u = min(1, max(0, c.subVectors(last.at, start).dot(way) / (way.lengthSq() || 1)))
      const d = c.copy(start).addScaledVector(way, u).distanceTo(last.at)
      if (d < least) (least = d), (to = a.copy(c))
    }
    // At the tip of a cup both its edges come together where the strap begins.
    for (const n of ['halter1', 'halter-1']) if (lines[n]?.length > 2 && last.at.distanceTo(lines[n][0].at) < REACH) (tip = true), (to = a.lerpVectors(lines[n][0].at, lines[n][1].at, 0.6))
    if (!to) continue
    // The last few centimetres turn towards it, and never back.
    const down = min(0, b.subVectors(to, last.at).dot(last.normal))
    for (let j = 0; j < 4; j++) {
      const { at, normal: out } = near[j], k = list.at(from ? -1 - j : j) * 3
      c.copy(at)
      at.lerp(b.lerpVectors(to, near[4].at, j / 4), 1 - j / 5)
      // It goes round what is under it, not through.
      const sunk = b.subVectors(at, c).dot(out) - down * (1 - j / 4)
      if (j && sunk < 0) at.addScaledVector(out, -sunk)
      // The cloth of a cup goes along, down onto the skin and to a point.
      if (tip) {
        b.subVectors(at, c)
        const d = b.dot(out)
        if (j && d < 0) b.addScaledVector(out, -d * (j / 4))
        for (let q = 0; q < 3; q++) by[k + q] += b.getComponent(q)
      }
    }
  }
  for (let k = 0; k < n; k++) p.fromArray(by, k * 3).applyMatrix3(m.fromArray(back, k * 9)).toArray(by, k * 3)
  pull(plan, by, position.array)
  if (corner?.length && lines.front) tuck(mesh, plan, corner, lines, back)
  if (lines.under) feet(mesh, plan, bind, lines, back)
}
const way = new T.Vector3(), out = new T.Vector3(), to = new T.Vector3(), best = new T.Vector3()
// How far `at` is over the line to the wrong side, as a way back to it in `to`, no more than `deep` down. Seen from above the skin the
// right side is where `sign` says.
function over(line, at, sign, deep = 1) {
  let least = 9, past = 0
  for (let j = 1; j < line.length; j++) {
    const { at: from, normal } = line[j - 1]
    way.subVectors(line[j].at, from)
    const u = min(1, max(0, a.subVectors(at, from).dot(way) / (way.lengthSq() || 1)))
    a.copy(from).addScaledVector(way, u)
    const d = a.distanceToSquared(at)
    if (d >= least) continue
    ;(least = d), best.copy(a)
    past = b.crossVectors(way, normal).multiplyScalar(sign).dot(c.subVectors(at, a))
    out.copy(normal)
  }
  if (past >= (deep ? UNDER : 0)) return false
  to.subVectors(best, at)
  // Under the cord it lies no higher than the middle of that, or it would show on top.
  const lift = to.dot(out), down = max(-deep, min(0, lift))
  if (past >= 0) to.copy(out).multiplyScalar(down)
  else to.addScaledVector(out, down - lift)
  return true
}
const closest = (corner, pins, at) => corner.map((i) => {
  let best = 0, least = 9
  pins.forEach((p, k) => {
    const d = (at[p * 3] - at[i * 3]) ** 2 + (at[p * 3 + 1] - at[i * 3 + 1]) ** 2 + (at[p * 3 + 2] - at[i * 3 + 2]) ** 2
    if (d < least) (least = d), (best = k)
  })
  return best
})
// Around the corners of the front panel the cloth ends at its cords, wherever those are now.
function tuck(mesh, plan, corner, lines, back) {
  const { position } = mesh.geometry.attributes, { front, hip1, 'hip-1': hip2 } = lines
  const top = [...hip2.slice(0, 6).reverse(), ...front, ...hip1.slice(0, 6)], middle = front[front.length >> 1].at
  const legs = Object.values(lines).filter((l) => l.hem && !l.closed).flatMap((l) => [l.slice(0, 9), l.slice(-9).reverse()]).filter((l) => min(l[0].at.distanceTo(front[0].at), l[0].at.distanceTo(front.at(-1).at)) < REACH)
  // The closest pin says how the skin is turned there. That stays the same for all who wear this cut.
  const near = (corner.near ??= closest(corner, plan.pins, mesh.geometry.userData.made.rest.array))
  const signs = legs.map((l) => (a.subVectors(l[1].at, l[0].at).cross(l[1].normal).dot(b.subVectors(middle, l[1].at)) > 0 ? 1 : -1))
  corner.forEach((i, n) => {
    mesh.applyBoneTransform(i, p.fromBufferAttribute(position, i))
    const x = p.x, y = p.y, z = p.z
    let moved = false
    legs.forEach((l, k) => { if (p.distanceTo(l[0].at) < 0.05 && over(l, p, signs[k])) p.add(to), (moved = true) })
    if (over(top, p, 1)) p.add(to), (moved = true)
    if (!moved) return
    p.set(p.x - x, p.y - y, p.z - z).applyMatrix3(m.fromArray(back, near[n] * 9))
    position.setXYZ(i, position.getX(i) + p.x, position.getY(i) + p.y, position.getZ(i) + p.z)
  })
}
// Along the edges of the cups all of the cloth goes with the cord there, as pins a centimetre apart leave some of a crooked cut, and at
// their lower corners, where the cords come down on the string, it ends at both of them.
const FOOT = 0.024, SIDE = 0.012, inside = new T.Vector3(), by1 = new T.Vector3()
function feet(mesh, plan, bind, lines, back) {
  const { position } = mesh.geometry.attributes, { made } = mesh.geometry.userData, tops = bind.filter((h) => h.top && !h.closed)
  const stood = (i) => mesh.applyBoneTransform(i, p.fromBufferAttribute(position, i)), go = (i, pin, way) => {
    way.applyMatrix3(m.fromArray(back, pin * 9))
    position.setXYZ(i, position.getX(i) + way.x, position.getY(i) + way.y, position.getZ(i) + way.z)
  }
  // The string under the cups lies on the cloth that is sewn to it.
  const under = lines.under, high = under.map(() => 0), laid = (plan.laid ??= [])
  if (!laid.length) for (const i of new Set(made.drawn?.array ?? made.index.array)) if ((made.piece.array ?? made.piece)[i] === 1 && made.rest.array[i * 3 + 2] > 0.03 && made.rest.array[i * 3 + 1] < 1.146) {
    stood(i)
    let j = 0
    under.forEach((q, k) => { if (q.at.distanceToSquared(p) < under[j].at.distanceToSquared(p)) j = k })
    laid.push([i, j])
  }
  for (const [i, j] of laid) {
    stood(i)
    const { at, normal } = under[j], h = c.subVectors(p, at).dot(normal)
    if (h <= high[j]) continue
    way.subVectors(under[min(under.length - 1, j + 1)].at, under[max(0, j - 1)].at).normalize()
    c.addScaledVector(normal, -h).addScaledVector(way, -c.dot(way))
    if (c.lengthSq() < 0.00001) high[j] = h
  }
  raise(under, high, 0.005)
  for (const h of tops) {
    const { edge, beside, foot } = (h.seam ??= seam(h, tops, plan, made)), all = lines[h.name], lift = all.map(() => 0), last = all.length - 1
    // On a bust in motion the skin around the pins turns every way.
    calm(all)
    // How far each point of the edge is from the cord, sideways, and how high the cloth is under that.
    const shift = (h.shift ??= new Float32Array(edge.length * 3))
    edge.forEach(([i, j], n) => {
      stood(i)
      let least = 9, at = 1, u = 0
      for (let k = max(1, j - 2); k <= min(last, j + 3); k++) {
        way.subVectors(all[k].at, all[k - 1].at)
        const t = min(1, max(0, a.subVectors(p, all[k - 1].at).dot(way) / (way.lengthSq() || 1))), d = a.addScaledVector(way, -t).lengthSq()
        if (d < least) (least = d), (at = k), (u = t), best.copy(a)
      }
      const { normal } = all[at - 1], up = best.dot(normal)
      lift[at - 1] = max(lift[at - 1], up), lift[at] = max(lift[at], up)
      best.addScaledVector(normal, -up).negate().clampLength(0, SIDE).toArray(shift, n * 3)
    })
    for (const [i, n, share] of beside) go(i, edge[n][2], by1.fromArray(shift, n * 3).multiplyScalar(share))
    // The cord is sewn on top of the cloth. That does not go down to it, or the skin would come through.
    raise(all, lift, 0.009)
    if (!foot) continue
    const { who, from, near, mate } = foot, end = from ? all.slice(-12).reverse() : all.slice(0, 12), other = lines[mate]
    // A point in the cup says on which side of each cord the cloth is.
    inside.addVectors(all[all.length >> 1].at, other[other.length >> 1].at).multiplyScalar(0.5)
    const side = (line, j) => (a.subVectors(line[j].at, line[j - 1].at).cross(line[j].normal).dot(b.subVectors(inside, line[j].at)) > 0 ? 1 : -1), s = side(end, 1)
    let j = 1
    lines.under.forEach((q, k) => { if (k && q.at.distanceTo(end[0].at) < lines.under[j].at.distanceTo(end[0].at)) j = k })
    const string = lines.under.slice(max(0, j - 6), j + 7), t = side(lines.under, j)
    who.forEach((i, n) => {
      stood(i)
      const x = p.x, y = p.y, z = p.z
      let moved = false
      if (over(end, p, s, 0.002)) p.add(to), (moved = true)
      if (over(string, p, t, 0.002)) p.add(to), (moved = true)
      if (moved) go(i, near[n], by1.set(p.x - x, p.y - y, p.z - z))
    })
  }
}
// Where cloth may be joined to a cord, and how far beside its edge it goes along.
const JOINED = 0.016, BESIDE = 0.01
/** Sews the edges of the cloth to the cords as they are drawn: each point of an edge goes to the middle of its cord, so that the two cannot come apart. */
export function join(mesh, cords) {
  const { made, hems: own } = mesh.geometry.userData, middles = cords.flatMap((c) => c.geometry.userData.middles ?? []), { position } = mesh.geometry.attributes
  if (!made?.hems || !own || !middles.length || !mesh.held) return
  const sewn = (made.joined ??= edging(made)), { list, beside } = sewn, moved = (own.moved ??= new Float32Array(list.length * 3)).fill(0), at = (own.at ??= new Int32Array(list.length * 2).fill(-1))
  // Finds the closest place of a cord, among some: how far that is, squared, its number, and the way there in to1.
  let least = 9, place = -1
  const seek = ({ way }, from, to) => {
    least = 9, place = -1
    for (let r = max(1, from); r <= min(way.length / 3 - 1, to); r++) {
      const o = r * 3, x = way[o - 3], y = way[o - 2], z = way[o - 1], u = way[o] - x, v = way[o + 1] - y, w = way[o + 2] - z
      const t = min(1, max(0, ((p.x - x) * u + (p.y - y) * v + (p.z - z) * w) / (u * u + v * v + w * w || 1))), dx = x + u * t - p.x, dy = y + v * t - p.y, dz = z + w * t - p.z, d = dx * dx + dy * dy + dz * dz
      if (d < least) (least = d), (place = r), to1.set(dx, dy, dz)
    }
  }
  const P = position.array
  const now = (i) => mesh.applyBoneTransform(i, p.fromBufferAttribute(position, i)), { skinIndex, skinWeight } = mesh.geometry.attributes, B = skinIndex.array, W = skinWeight.array, of = mesh.held, unit = 1 / (W instanceof Uint8Array ? 255 : 1)
  // Moves a point by (x, y, z) as the body is posed now: its own bones say which way that is on the standing one.
  const go = (i, x, y, z) => {
    const e = m.elements.fill(0)
    for (let k = i * 4; k < i * 4 + 4; k++) {
      const w = W[k] * unit, o = B[k] * 16
      if (w) for (let c = 0; c < 3; c++) (e[c * 3] += of[o + c * 4] * w), (e[c * 3 + 1] += of[o + c * 4 + 1] * w), (e[c * 3 + 2] += of[o + c * 4 + 2] * w)
    }
    way.set(x, y, z).applyMatrix3(m.invert())
    ;(P[i * 3] += way.x), (P[i * 3 + 1] += way.y), (P[i * 3 + 2] += way.z)
  }
  list.forEach(([i, u, v], n) => {
    if (at[n * 2] === -2) return
    now(i)
    // The cord stays the same one, and the place along it hardly changes from one moment to the next. Some lie at none.
    let which = at[n * 2]
    if (which >= 0 && middles[which]) seek(middles[which], at[n * 2 + 1] - 2, at[n * 2 + 1] + 3), best.copy(to1)
    else {
      let closest = JOINED * JOINED
      which = -2
      middles.forEach((c, k) => {
        seek(c, 1, 1e9)
        if (least < closest) (closest = least), (which = k), (at[n * 2 + 1] = place), best.copy(to1)
      })
      at[n * 2] = which
      if (which < 0) return
      place = at[n * 2 + 1]
    }
    at[n * 2 + 1] = place
    best.toArray(moved, n * 3)
    go(i, best.x, best.y, best.z)
    // The turned edge is inside the cord as well.
    for (const j of [u, v]) for (let c = 0; c < 3; c++) P[j * 3 + c] = P[i * 3 + c]
  })
  const { halter1, 'halter-1': halter2 } = mesh.geometry.userData.lines ?? {}, tips = [halter1, halter2].filter(Boolean).map((l) => l[0].at)
  for (let k = 0; k < beside.length; k += 3) {
    const i = beside[k], n = beside[k + 1], o = n * 3, share = beside[k + 2]
    if (at[n * 2] < 0) continue
    let x = moved[o] * share, y = moved[o + 1] * share, z = moved[o + 2] * share
    // What lies under the cord stays under it, and the cloth beside it is not lifted over it.
    if (share > 0.1) {
      now(i)
      // At the tip of a cup both cords lie close to the skin, and there it has to stay over that.
      let tip = 9
      for (const q of tips) tip = min(tip, q.distanceTo(p))
      const cord = middles[at[n * 2]]
      seek(cord, at[n * 2 + 1] - 2, at[n * 2 + 1] + 3)
      out.fromArray(cord.side, place * 3).normalize()
      const was = -to1.dot(out), high = was + x * out.x + y * out.y + z * out.z, off = Math.sqrt(max(0, least - was * was)) * (1 - share), top = min(max(was, -0.0005), 0.0025 * ease(cord.wide * 0.8, cord.wide * 2, off)) + 0.009 * (1 - ease(0.007, 0.018, tip))
      if (high > top) (x += out.x * (top - high)), (y += out.y * (top - high)), (z += out.z * (top - high))
    }
    go(i, x, y, z)
  }
  position.needsUpdate = true
}
const to1 = new T.Vector3()
// The points along the edges of underwear, each with those of its turned edge, and the cloth beside them: point, which of those, share.
function edging(made) {
  const { hems: plan, edge } = made, piece = made.piece.array ?? made.piece, depth = made.depth.array ?? made.depth, rest = made.rest.array, list = [], beside = [], place = new Set(plan.who.filter((_, k) => plan.share[k] === 1)), cells = new Map(), used = new Set()
  const cell = (i, a = 0, b = 0, c = 0) => (floor(rest[i * 3] / BESIDE) + a) * 1e6 + (floor(rest[i * 3 + 1] / BESIDE) + b) * 1e3 + floor(rest[i * 3 + 2] / BESIDE) + c
  for (let k = 0; k < edge.length; k += 5) {
    const i = edge[k]
    if (piece[i] > 3 || !place.has(i) || used.has(i)) continue
    for (const j of [i, edge[k + 1], edge[k + 2]]) used.add(j)
    const c = cell(i)
    cells.has(c) ? cells.get(c).push(list.length) : cells.set(c, [list.length])
    list.push([i, edge[k + 1], edge[k + 2]])
  }
  for (const i of new Set(made.drawn?.array ?? made.index.array)) {
    if (used.has(i) || piece[i] > 3 || depth[i] > BESIDE * 1.3) continue
    let least = BESIDE * BESIDE, n = -1
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const k of cells.get(cell(i, a, b, c)) ?? []) {
      const e = list[k][0] * 3, d = (rest[e] - rest[i * 3]) ** 2 + (rest[e + 1] - rest[i * 3 + 1]) ** 2 + (rest[e + 2] - rest[i * 3 + 2]) ** 2
      if (d < least && piece[list[k][0]] === piece[i]) (least = d), (n = k)
    }
    if (n >= 0) beside.push(i, n, 1 - ease(0.002, BESIDE, Math.sqrt(least)))
  }
  return { list, beside: Float32Array.from(beside) }
}
function calm(line) {
  for (let round = 0; round < 3; round++) {
    const was = a.copy(line[0].at), faced = b.copy(line[0].normal)
    for (let j = 1; j < line.length - 1; j++) {
      const { at, normal } = line[j], next = line[j + 1]
      c.copy(at), way.copy(normal)
      at.multiplyScalar(2).add(was).add(next.at).multiplyScalar(0.25)
      normal.multiplyScalar(2).add(faced).add(next.normal).normalize()
      was.copy(c), faced.copy(way)
    }
  }
}
// Lifts a cord by at least `lift` at each of its places, but its ends, in an even curve.
function raise(line, lift, most) {
  const last = line.length - 1, at = (list, j) => list[min(last, max(0, j))]
  let high = lift.map((_, j) => min(most, max(at(lift, j - 1), at(lift, j), at(lift, j + 1))))
  for (let round = 0; round < 3; round++) high = high.map((h, j) => (at(high, j - 1) + 2 * h + at(high, j + 1)) / 4)
  line.forEach((q, j) => q.at.addScaledVector(q.normal, high[j] * min(1, j / 2, (last - j) / 2)))
}
// The points along one edge of a cup, as [point, place in its cord, pin], the cloth beside them, as [point, which of those, share], and
// the points around its lower corner.
function seam(h, tops, plan, made) {
  const rest = made.rest.array, piece = made.piece.array ?? made.piece, depth = made.depth.array ?? made.depth, list = made.edge, far = (i, j) => hypot(rest[i * 3] - rest[j * 3], rest[i * 3 + 1] - rest[j * 3 + 1], rest[i * 3 + 2] - rest[j * 3 + 2])
  const place = new Map(h.pins.map((k, j) => [k, j])), points = [], beside = []
  for (let k = 0; k < list.length; k += 5) if (piece[list[k]] === 1) points.push(k)
  // The cups may be so close together that each is near the edge of the other.
  const own = rest[plan.pins[h.pins[h.pins.length >> 1]] * 3]
  const pins = closest(points.map((k) => list[k]), plan.pins, rest), edge = []
  points.forEach((k, n) => {
    const j = place.get(pins[n])
    if (j === undefined || rest[list[k] * 3] * own < 0) return
    for (const i of new Set([list[k], list[k + 1], list[k + 2]])) beside.push([i, edge.length, 1])
    edge.push([list[k], j, pins[n]])
  })
  const used = new Set(points.flatMap((k) => [list[k], list[k + 1], list[k + 2]])), drawn = [...new Set(made.drawn?.array ?? made.index.array)].filter((i) => piece[i] === 1 && rest[i * 3 + 2] > 0.03)
  for (const i of drawn) if (!used.has(i) && depth[i] < SIDE && rest[i * 3] * own > 0) {
    let n = -1, least = SIDE
    edge.forEach(([e], k) => { const d = far(i, e); if (d < least) (least = d), (n = k) })
    if (n >= 0) beside.push([i, n, 1 - ease(0, SIDE, least)])
  }
  const y = (k) => rest[plan.pins[h.pins.at(k)] * 3 + 1], from = y(0) > y(-1), low = plan.pins[h.pins.at(from ? -1 : 0)], mate = tops.find((o) => o !== h && rest[plan.pins[o.pins[0]] * 3] * rest[low * 3] > 0)
  if (!mate || rest[low * 3 + 1] > 1.17) return { edge, beside }
  const who = drawn.filter((i) => rest[i * 3] * own > 0 && far(i, low) < FOOT)
  return { edge, beside, foot: { who, from, near: closest(who, plan.pins, rest), mate: mate.name } }
}
