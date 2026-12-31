// Makes the cloth that tailor.js cuts fine and smooth, and lays it in folds: rolls where a leg stands on the boot, creases inside the
// elbow and behind the knee, gathers over a hem, chambers of down. They are part of the shape, so light and shadow fall into them.
import { noise, min, max, abs, hypot, sin, cos, atan2, sqrt, exp, PI, clamp, mix, smooth } from './math.js'

/** Evens out the field `f` over the points of `list`, each with its neighbours in `near`. */
export function blur(f, list, near, rounds) {
  for (let round = 0; round < rounds; round++) {
    const was = f.slice()
    for (const i of list) {
      let s = 0
      for (const j of near[i]) s += was[j]
      if (near[i].length) f[i] = was[i] * 0.4 + (s / near[i].length) * 0.6
    }
  }
  return f
}

/** Which way each point faces. */
export function facing(P, index, out = new Float32Array(P.length)) {
  out.fill(0)
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    out[a] += x, out[a + 1] += y, out[a + 2] += z, out[b] += x, out[b + 1] += y, out[b + 2] += z, out[c] += x, out[c + 1] += y, out[c + 2] += z
  }
  for (let k = 0; k < out.length; k += 3) {
    const l = 1 / (hypot(out[k], out[k + 1], out[k + 2]) || 1)
    out[k] *= l, out[k + 1] *= l, out[k + 2] *= l
  }
  return out
}

/** Four triangles for each one, and all points moved to where they make a smooth surface (after Loop). A cut edge becomes a smooth line of
 * its own, whatever lies beside it. `m`: { position, rest, wear, bone, hold, index }, with 3, 3, 4, 4 and 4 numbers for each point.
 * `sides` of what comes back says between which two, `a` and `b`, the new point `i` is. */
export function refine(m) {
  const n = m.position.length / 3, sides = new Map(), T = m.index, P = m.position
  for (let t = 0; t < T.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = T[t + e], b = T[t + ((e + 1) % 3)], key = min(a, b) * 2097152 + max(a, b), far = T[t + ((e + 2) % 3)], s = sides.get(key)
    s ? (s.d = s.c === undefined ? undefined : far, s.many++) : sides.set(key, { a: min(a, b), b: max(a, b), c: far, d: undefined, many: 1, i: n + sides.size })
  }
  const all = n + sides.size, position = new Float32Array(all * 3), rest = new Float32Array(all * 3), wear = new Float32Array(all * 4), bone = new Uint8Array(all * 4), hold = new Uint8Array(all * 4)
  bone.set(m.bone), hold.set(m.hold)
  // Points that were there become the mean of those around them, or of the two beside them on an edge. What is drawn on the cloth
  // moves along in the same way, or straight stripes would get wavy.
  const count = new Uint16Array(n), beside = new Uint8Array(n)
  for (const { a, b, many } of sides.values()) {
    count[a]++, count[b]++
    if (many === 1) beside[a]++, beside[b]++
  }
  for (const [from, to, size] of [[P, position, 3], [m.rest, rest, 3], [m.wear, wear, 4]]) {
    const sum = new Float32Array(n * size), rim = new Float32Array(n * size)
    for (const { a, b, c, d, many, i } of sides.values()) for (let k = 0; k < size; k++) {
      const x = from[a * size + k], y = from[b * size + k]
      sum[a * size + k] += y, sum[b * size + k] += x
      if (many === 1) rim[a * size + k] += y, rim[b * size + k] += x
      to[i * size + k] = many === 2 && d !== undefined ? (x + y) * 0.375 + (from[c * size + k] + from[d * size + k]) * 0.125 : (x + y) / 2
    }
    for (let i = 0; i < n; i++) for (let k = i * size; k < i * size + size; k++) to[k] = beside[i] === 2 ? from[k] * 0.75 + rim[k] * 0.125 : beside[i] || count[i] < 3 ? from[k] : from[k] * 0.625 + (sum[k] / count[i]) * 0.375
  }
  for (const { a, b, i } of sides.values()) share(m, a, b, bone, hold, i)
  const index = new Uint32Array(T.length * 4), mid = (a, b) => sides.get(min(a, b) * 2097152 + max(a, b)).i
  for (let t = 0, o = 0; t < T.length; t += 3) {
    const a = T[t], b = T[t + 1], c = T[t + 2], u = mid(a, b), v = mid(b, c), w = mid(c, a)
    for (const i of [a, u, w, u, b, v, w, v, c, u, v, w]) index[o++] = i
  }
  return { position, rest, wear, bone, hold, index, sides }
}
// Half-way between two points the bones of both have a say. Only the four strongest are kept.
const on = [], much = []
function share({ bone, hold }, a, b, B, H, i) {
  on.length = much.length = 0
  for (const v of [a, b]) for (let k = v * 4; k < v * 4 + 4; k++) if (hold[k]) {
    const at = on.indexOf(bone[k])
    at < 0 ? (on.push(bone[k]), much.push(hold[k])) : (much[at] += hold[k])
  }
  while (on.length > 4) {
    const k = much.indexOf(min(...much))
    on.splice(k, 1), much.splice(k, 1)
  }
  const all = much.reduce((s, v) => s + v, 0) || 1
  let left = 255, most = 0
  for (let k = 0; k < on.length; k++) {
    B[i * 4 + k] = on[k], H[i * 4 + k] = Math.round((much[k] / all) * 255), left -= H[i * 4 + k]
    if (much[k] > much[most]) most = k
  }
  if (on.length) H[i * 4 + most] += left
}

// ---- Folds, all from 0 in the hollow to 1 on the back of a fold ----
const bump = (x, at, wide) => exp(-(((x - at) / wide) ** 2)), wild = (x, y, k) => noise(x, y, k)
// Rolls across `v`, as in cloth that is pushed together. Its hollows are narrower than its backs, but not so that the mesh has only single points in them. They wander, and end somewhere along `u`.
const rolls = (u, v, k) => {
  const at = v + 0.55 * wild(u * 0.5, v * 0.3, k) + 0.25 * wild(u * 1.1, v * 0.6, k + 1), s = min(1, sqrt(sin(PI * at) ** 2 + 0.03)), n = 0.5 + 0.5 * wild(u * 0.7, v * 0.45, k + 2)
  return mix(0.75, s * (1.35 - 0.35 * s), smooth(0.2, 0.62, n))
}
// Ridges that stand off cloth that is pulled: narrow backs, wide hollows.
const pulls = (u, v, k) => {
  const at = v + 0.6 * wild(u * 0.35, v * 0.4, k), s = 0.5 + 0.5 * cos(2 * PI * at), n = 0.5 + 0.5 * wild(u * 0.5, v * 0.7, k + 3)
  return s * s * smooth(0.25, 0.75, n)
}
/** How far trousers bulge out (m). `r`: where a point is on the average body, `t`: how far down the leg, `end`: where they end, `boots`: whether
 * they stand on boots. `much`: how creased the cloth is. */
export function legFolds([x, y, z], t, { end, boots, much, room = 0, baggy = false, tied = null }) {
  const axis = mix(0.1, 0.179, t), side = abs(x) - axis, k = x < 0 ? 40 : 10, turn = atan2(side, z - 0.012), around = turn * 0.085, back = smooth(0.5, -0.6, cos(turn)), inner = smooth(0.2, -0.8, sin(turn)), down = t * 0.8, wide = 1 + 0.6 * max(0, room)
  let h = 0
  const up = (end - t) * 0.8, slack = tied === null ? 1 : smooth(0.02, 0.09, up)
  // Gathers rise from a hem with elastic in it, some further than others.
  if (tied !== null) h += (0.006 + 0.009 * tied) * smooth(0.016, 0.034, up) * smooth(0.2, 0.05, up) * (pulls(up * 2, (around + 0.12 * up * sin(turn * 3 + k)) / 0.034, k + 16) - 0.35)
  // Over the boot, slanting from the shin to the heel.
  if (boots && tied === null) h += (baggy ? 0.003 : 0.0085) * wide * smooth(end - 0.24, end - 0.08, t) * smooth(end + 0.005, end - 0.03, t) * (rolls(around * 9, (down + 0.02 * cos(turn - 0.6)) / 0.056, k) - 0.6)
  h += (baggy ? 0.0045 : 0.0075) * wide * bump(t, 0.5, 0.1) * (0.25 + 0.75 * back) * (rolls(around * 10, (down - 0.014 * cos(turn)) / 0.036, k + 4) - 0.6)
  // From between the legs over the thigh.
  h += 0.006 * smooth(0.34, 0.06, t) * smooth(1.0, 0.93, y) * (0.35 + 0.65 * max(inner, back * 0.6)) * pulls(around * 8, (y * 0.8 - abs(x) * 0.95 + 0.25 * z) / 0.05, k + 8)
  // And long ones down the leg, as far as the rolls over the boot: where both cross, they would leave a row of dimples.
  // Loose cloth hangs in a few broad ones from the knee down, deeper towards the hem, and is smooth over the seat.
  if (baggy) h += (0.002 + 0.0075 * t) * slack * wide * smooth(0.12, 0.6, t) * (pulls(down * 1.6, (around + down * 0.09) / 0.125, k + 12) - 0.35)
  else h += 0.0055 * slack * wide * smooth(0.02, 0.2, t) * (boots ? smooth(end - 0.12, end - 0.26, t) : 1) * (pulls(down * 4, (around + down * 0.09) / 0.075, k + 12) - 0.25)
  return h * much
}
/** The same for stretch trousers that fit closely: they only crease where the leg bends, and above the boots. */
export function fittedFolds([x, y, z], t, { end, boots, much, room = 0 }) {
  const axis = mix(0.1, 0.179, t), side = abs(x) - axis, k = x < 0 ? 50 : 20, turn = atan2(side, z - 0.012), around = turn * 0.07, back = smooth(0.4, -0.7, cos(turn)), inner = smooth(0.2, -0.8, sin(turn)), down = t * 0.8, wide = 1 + 0.8 * max(0, room)
  let h = 0.0034 * wide * bump(t, 0.5, 0.05) * back * (rolls(around * 8, (down - 0.02 * cos(turn)) / 0.03, k) - 0.6)
  h += 0.0026 * wide * smooth(0.24, 0.05, t) * smooth(0.99, 0.93, y) * (0.3 + 0.7 * max(inner, back * 0.5)) * pulls(around * 8, (y * 0.8 - abs(x) * 0.95 + 0.25 * z) / 0.042, k + 8)
  // Over a boot they are drawn tight, and only slack at its top. In a boot they are pushed up a little.
  h += (boots ? 0.0036 : 0.0028) * wide * bump(t, boots ? min(0.66, end - 0.17) : 0.64, 0.05) * (rolls(around * 8, (down + 0.016 * cos(turn - 0.6)) / 0.036, k + 4) - 0.6)
  return h * much
}
/** The same for a top: `arm` above 0 is a sleeve and `t` how far down it, `hem` and `cuff` are where both end. */
export function topFolds([x, y, z], t, arm, { hem, cuff, much, free, room = 0 }) {
  const k = x < 0 ? 70 : 100, wide = 1 + 0.5 * max(0, room)
  let h = 0
  if (arm > 0) {
    // Around the sleeve, 0 is the outside of the arm.
    const turn = atan2(z + 0.012, (abs(x) - 0.17) * 0.7 + (y - 1.36) * 0.7), around = turn * 0.055, down = t * 0.44, inside = 0.4 + 0.6 * smooth(-0.6, 0.7, cos(turn - 1.2))
    h += 0.0075 * wide * bump(t, 0.52, 0.13) * inside * (rolls(around * 11, (down + 0.016 * sin(turn)) / 0.034, k) - 0.6)
    if (!free) h += 0.0062 * wide * smooth(cuff - 0.3, cuff - 0.1, t) * smooth(cuff - 0.01, cuff - 0.06, t) * (rolls(around * 11, down / 0.032, k + 5) - 0.6)
    h += 0.0045 * smooth(0.0, 0.15, t) * (pulls(down * 5, (around + down * 0.13) / 0.055, k + 9) - 0.25)
  } else {
    const turn = atan2(x, z + 0.015), around = turn * 0.155, over = y - hem
    // Gathers that rise from the hem, and one slack roll above it.
    if (!free) h += 0.0055 * smooth(0.0, 0.03, over) * smooth(0.17, 0.05, over) * (pulls(over * 9, around / 0.042, k + 13) - 0.3) + 0.006 * wide * bump(over, 0.085, 0.05) * (rolls(around * 5, over / 0.075, k + 17) - 0.5)
    else h += (0.005 + 0.013 * max(0, room)) * smooth(0.3 + 0.12 * max(0, room), 0.02, over) * (pulls(over * 3, around / (0.075 + 0.03 * max(0, room)), k + 13) - 0.3)
    // From the armpit towards the middle and the waist.
    h += 0.0068 * bump(y, 1.2, 0.12) * smooth(0.02, 0.13, abs(x)) * pulls(abs(x) * 7, ((y - 1.27) + (abs(x) - 0.16) * 0.85) / 0.052, k + 21)
    h += 0.0035 * (pulls(y * 4, (around + y * 0.12) / 0.085, k + 25) - 0.25)
  }
  return h * much
}
/** Chambers of down, `at` counted in chambers. */
export const down = (at, u, k) => {
  const s = abs(sin(at * PI))
  return 0.0135 * s ** 0.55 * (0.86 + 0.14 * wild(u * 26, at * 1.7, k))
}
/** Wool that is pushed down the calf, after the leg warmers of Body Studio: `far` is how far above the lower end (m), `turn` the way around. */
export const slouch = (turn, far) => {
  const s = far / 0.042 + 1.2 * far, w = sin(2 * PI * s + 1.5 * sin(turn) + 0.8 * sin(2 * turn + 1)) + 0.35 * sin(2 * PI * s * 0.53 + 1.9 * sin(turn * 2) + 2)
  return smooth(-1.15, 1.25, w) * mix(1, 0.35, smooth(0.05, 0.26, far))
}

/** Moves every point outward by `high(i)`, and says in `shade` how much light gets to it: less in the hollows. */
export function raise(m, high) {
  const n = m.position.length / 3, N = facing(m.position, m.index), h = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    h[i] = high(i)
    for (let c = 0; c < 3; c++) m.position[i * 3 + c] += N[i * 3 + c] * h[i]
  }
  m.normal = facing(m.position, m.index, N)
  // How deep it lies compared with what is around it, seen a few points wide.
  const deep = new Float32Array(n), sum = new Float32Array(n * 3), many = new Uint16Array(n)
  for (let t = 0; t < m.index.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = m.index[t + e], b = m.index[t + ((e + 1) % 3)]
    many[a]++, many[b]++
    for (let c = 0; c < 3; c++) (sum[a * 3 + c] += m.position[b * 3 + c]), (sum[b * 3 + c] += m.position[a * 3 + c])
  }
  for (let i = 0; i < n; i++) if (many[i]) for (let c = 0; c < 3; c++) deep[i] += (sum[i * 3 + c] / many[i] - m.position[i * 3 + c]) * m.normal[i * 3 + c]
  for (let round = 0; round < 3; round++) {
    const was = deep.slice(), s = new Float32Array(n)
    for (let t = 0; t < m.index.length; t += 3) {
      const [a, b, c] = [m.index[t], m.index[t + 1], m.index[t + 2]], v = was[a] + was[b] + was[c]
      s[a] += v - was[a], s[b] += v - was[b], s[c] += v - was[c]
    }
    for (let i = 0; i < n; i++) if (many[i]) deep[i] = was[i] * 0.5 + (s[i] / many[i]) * 0.5
  }
  m.shade = deep.map((d) => clamp(1 - d * 900, 0.45, 1.12))
  return m
}
