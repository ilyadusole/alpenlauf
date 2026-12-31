// Teeth, gums and a tongue, seen while the mouth is open. Each kind of tooth has its own outline: wide where it touches the
// next one, narrow at the gum, thin at the edge. They are made for the average head; mood.js puts them into others.
import * as T from 'three'

const { abs, min, max, sin, cos, hypot, sign, atan2, PI } = Math
const clamp = (x, a, b) => min(b, max(a, x)), ease = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x)), mix = (a, b, t) => a + (b - a) * t
const bent = (v, power) => sign(v) * abs(v) ** power

// From the middle of the mouth to the back, in millimetres: how wide, how high out of the gum, how much shorter than the first at its edge,
// how thick at the gum and at the edge, how much narrower at the gum, and what its edge loses towards the middle and away from it, by which powers.
// The back ones have no edge but cusps to chew with: two, one behind the other, or two such pairs.
const UPPER = [
  { wide: 8.7, high: 8.3, short: 0, thick: [6.4, 1.3], neck: 0.76, edge: (u) => 0.025 * abs(u) ** 5 + (u > 0 ? 0.07 * u ** 4 : 0) },
  { wide: 6.8, high: 7, short: 0.7, thick: [5.8, 1.2], neck: 0.72, edge: (u) => 0.05 * abs(u) ** 4 + (u > 0 ? 0.13 * u ** 3 : 0) },
  { wide: 7.7, high: 8.3, short: 0.1, thick: [7.4, 1.8], neck: 0.72, edge: (u) => 0.21 * abs(u + 0.08) ** 1.45, yellow: 0.7 },
  { wide: 7, high: 7.1, short: 0.8, thick: [8, 5.6], neck: 0.74, cusps: 1, yellow: 0.5 },
  { wide: 6.8, high: 6.4, short: 1.3, thick: [8.2, 6], neck: 0.76, cusps: 1, yellow: 0.4 },
  { wide: 10, high: 6, short: 1.7, thick: [10.6, 8.6], neck: 0.82, cusps: 2, yellow: 0.4 },
  { wide: 9.4, high: 5.7, short: 2, thick: [10.2, 8.2], neck: 0.82, cusps: 2, yellow: 0.4 },
]
const LOWER = [
  { wide: 5.5, high: 8.2, short: 0, thick: [5.6, 1.1], neck: 0.7, edge: (u) => 0.03 * abs(u) ** 5 },
  { wide: 6, high: 8.4, short: 0.1, thick: [5.8, 1.1], neck: 0.7, edge: (u) => 0.03 * abs(u) ** 5 + (u > 0 ? 0.05 * u ** 3 : 0) },
  { wide: 6.9, high: 9.4, short: -0.3, thick: [7, 1.7], neck: 0.72, edge: (u) => 0.18 * abs(u + 0.1) ** 1.45, yellow: 1 },
  { wide: 7, high: 7.8, short: 0.5, thick: [7.4, 5], neck: 0.76, cusps: 1, yellow: 0.5 },
  { wide: 7, high: 7.2, short: 0.9, thick: [7.8, 5.6], neck: 0.78, cusps: 1, yellow: 0.4 },
  { wide: 10.6, high: 6.6, short: 1.2, thick: [10, 8.2], neck: 0.84, cusps: 2, yellow: 0.4 },
  { wide: 10, high: 6.2, short: 1.4, thick: [9.8, 8], neck: 0.84, cusps: 2, yellow: 0.4 },
]
/** How far below its highest point the top of a back tooth is, in mm: `p` is from side to side, `q` from the tongue out, both up to 1, and `r` how near the rim. And how much of a groove is there. */
function crown(cusps, p, q, r) {
  const along = Math.exp(-((q / 0.26) ** 2)), across = cusps > 1 ? 0.85 * Math.exp(-(((p - 0.04) / 0.2) ** 2)) : 0
  // Grooves end before the rim, which is rounded and dips between two cusps.
  const inside = 1 - ease(0.55, 0.95, r), groove = max(along * (1 - 0.7 * ease(0.55, 0.9, abs(p))), across)
  const deep = groove * mix(0.25, 1, inside)
  return [1.15 * deep + (q > 0 ? 0.8 : 1.4) * max(0, r - 0.4) ** 2 / 0.36 + (cusps > 1 ? 0.3 * abs(p) ** 3 : 1.1 * abs(p) ** 1.8) * (1 - 0.6 * along), deep]
}
const ARCH = [0.0285, 0.043], MM = 0.001

/** One row of teeth in its gum, and the tongue with the lower one. Metres, where the average figure has them. */
export function row(lower) {
  const kinds = lower ? LOWER : UPPER, front = lower ? 0.1343 : 0.138, edge = lower ? 1.4895 : 1.487, up = lower ? -1 : 1, B = ARCH[1], A = lower ? ARCH[0] - 0.0015 : ARCH[0]
  const position = [], colour = [], index = []
  // Little light gets far in.
  const dark = (z) => 0.68 + 0.32 * clamp((z - 0.097) / 0.041, 0, 1) ** 1.2
  const spot = (a) => ({ x: A * sin(a), z: front - B * (1 - cos(a)), turn: atan2(B * sin(a), A * cos(a)) })
  // A net of points `m` around, or from side to side if it is `open`.
  const net = (rows, m, open, flip) => {
    const first = position.length / 3
    for (const r of rows) for (const [p, c] of r) position.push(...p), colour.push(...c)
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < (open ? m - 1 : m); j++) {
      const a = first + i * m + j, b = first + i * m + ((j + 1) % m), q = [a, b, b + m, a, b + m, a + m]
      index.push(...(flip ? q.reverse() : q))
    }
  }
  // How far out of its middle the front of a tooth is, in mm, from the gum at 0 to the edge at 1.
  const bulge = (v) => 0.9 * sin(PI * clamp(v, 0, 1) ** 0.62) + 0.35 * (1 - v)
  // Where each tooth stands: at `a` along the arch.
  let a = 0
  const stand = kinds.map((k) => {
    const step = () => (k.wide * MM) / 2 / hypot(A * cos(a), B * sin(a))
    a += step()
    const at = a
    a += step()
    return { ...k, a: at, from: at - (a - at), to: a }
  })
  const root = (k) => edge + up * (k.high + k.short) * MM
  for (const side of [1, -1]) stand.forEach((k, nth) => {
    // Nobody's stand quite straight.
    const own = (n) => sin((nth + 1) * 12.9 + side * 7.3 + n * 31.7 + up * 5) , { x, z, turn: straight } = spot(k.a), turn = straight + 0.035 * own(1), lean = 0.012 * own(2), forth = 0.16 * own(3), longer = 0.12 * own(4), M = 40, N = 20, back = !!k.cusps, CAP = back ? 9 : 5
    const rows = []
    for (let i = -3; i <= N + CAP; i++) {
      const v = min(1, i / N), cap = max(0, i - N) / CAP, line = []
      // Widest a quarter down from the edge, where the neighbours touch.
      const half = (k.wide / 2) * 1.012 * mix(k.neck, 1, sin((clamp(v, 0, 0.72) / 0.72) * PI * 0.5) ** 1.15)
      const out = bulge(v), thick = mix(k.thick[0], k.thick[1], back ? clamp(v, 0, 1) ** 2 : clamp(v, 0, 1) ** 0.75), deep = out + thick - 0.35
      const shut = back ? 1 - 0.98 * cap : cos(cap * PI * 0.5), low = cap ** 2 * -0.12
      for (let j = 0; j < M; j++) {
        const t = -PI / 2 + ((j + 0.5) / M) * 2 * PI // from the back around
        const flat = back ? 0.8 : mix(0.72, 0.42, v), u = bent(cos(t), back ? 0.75 : 0.62), px = half * u * (back ? shut : 1 - 0.02 * cap)
        const s = sin(t), q = bent(s, s > 0 ? flat : 0.8) * shut, pz = out - deep / 2 + (deep / 2) * q, [fall, groove] = back ? crown(k.cusps, u * shut, q, shut) : [0, 0]
        // A front that is a little round from side to side, with two shallow grooves near the edge.
        const round = (back ? 0.9 : 0.55) * u * u + (s > 0 && !back ? 0.07 * v * (Math.exp(-(((abs(u) - 0.34) / 0.1) ** 2)) ) : 0)
        const py = v < 0 ? v * k.high : back ? v * k.high - fall * v ** 3 + longer * v : v * k.high * (1 - k.edge(u) * v) - low + longer * v
        const X = (px + lean * py) * MM, Z = (pz - round + forth) * MM, w = z + -X * sin(turn) + Z * cos(turn)
        // Ivory at the gum, a little clear at the edge, and darker where two teeth meet.
        const aside = 1 - (back ? 0.3 : 0.42) * ease(0.72, 1, abs(u)) * (back ? 1 - cap : 1), d = dark(w) * aside * mix(0.72, 1, ease(-0.05, 0.4, v)) * (s < -0.2 ? mix(0.92, 1, cap) : 1) * (back ? 1 - 0.25 * groove * min(1, cap * 3) : 1), clear = back ? 0 : ease(0.8, 1, v) * 0.8, y = (k.yellow ?? 0) * 0.5 + 0.7 * (1 - ease(0, 0.6, v))
        line.push([
          [side * (x + X * cos(turn) + Z * sin(turn)), root(k) - up * py * MM, w],
          // Where little light gets, it has come off gums and cheeks.
          [d * mix(0.9 - 0.03 * y, 0.74, clear), d ** 1.24 * mix(0.815 - 0.075 * y, 0.7, clear), d ** 1.42 * mix(0.695 - 0.13 * y, 0.655, clear)],
        ])
      }
      rows.push(line)
    }
    net(rows, M, false, (side > 0) === lower)
  })
  // The gum: high over the middle of a tooth and down between two, thin where it ends on them, and full over their roots.
  const line = []
  for (const side of [-1, 1]) (side < 0 ? [...stand].reverse() : stand).forEach((k) => {
    for (let i = 0; i < 16; i++) {
      const t = side < 0 ? 1 - ((i + 0.5) / 16) * 2 : -1 + ((i + 0.5) / 16) * 2, v = 0.05 + 0.5 * abs(t) ** 2.3
      line.push({ a: side * mix(k.a, t < 0 ? k.from : k.to, abs(t)), y: root(k) - up * v * k.high * MM, out: mix(bulge(v) + 0.3, -1.2, abs(t) ** 2.2), full: 1 - t * t, thick: k.thick[0] })
    }
  })
  for (let n = 0; n < 3; n++) {
    const old = line.map((p) => ({ ...p }))
    line.forEach((p, i) => {
      const b = old[max(0, i - 1)], c = old[min(line.length - 1, i + 1)]
      for (const f of ['y', 'out', 'thick']) p[f] = old[i][f] / 2 + (b[f] + c[f]) / 4
    })
  }
  // The lower one turns back early: under it a small chin leaves little room.
  const strip = [[-0.3, -1.1], [-0.05, -0.1], [0.35, 0.3], [1.2, 0.55], [3, 0.7], ...(lower ? [[4.2, -0.8], [5.2, -3], [5.6, -6]] : [[6, 0.2], [10, -1.5], [14, -5]])].map(([rise, more], j) =>
    line.map(({ a, y, out, full }) => {
      const { x, z, turn } = spot(a), o = (j < 3 ? out + more : mix(out, 0.4 + 0.6 * full, min(1, (j - 2) / 2)) + more) * MM, w = z + o * cos(turn), d = dark(w) * [0.5, 0.75, 1, 1, 0.95, 0.85, 0.6, 0.4][j]
      return [[x + o * sin(turn), y + up * rise * MM, w], [0.8 * d, 0.345 * d, 0.3 * d]]
    }))
  net(strip, line.length, true, !lower)
  // And on the side of the tongue, where it is flatter.
  const inside = [[-0.2, 0.9], [0.1, 0.1], [0.8, -0.35], [2.2, -0.7], [4.5, -0.6], ...(lower ? [[6, 0.8]] : [[8, -2.5], [11, -7]])].map(([rise, more], j) =>
    line.map(({ a, y, full, thick }) => {
      const { x, z, turn } = spot(a), o = (0.35 - thick + more + 0.5 * (1 - full)) * MM, w = z + o * cos(turn), d = dark(w) * [0.6, 0.75, 0.85, 0.85, 0.75, 0.6, 0.45][j]
      return [[x + o * sin(turn), y + up * rise * MM, w], [0.8 * d, 0.345 * d ** 1.1, 0.3 * d ** 1.1]]
    }))
  net(inside, line.length, true, lower)
  if (lower) {
    // The tongue: broad, a little hollow along its middle, and rounded at the tip.
    const rows = []
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, w = 0.0195 * (1 - max(0, (u - 0.45) / 0.55) ** 2.4) ** 0.5, z = 0.072 + 0.0555 * u, h = 0.0085 * (1 - max(0, (u - 0.6) / 0.4) ** 2.5) ** 0.6
      rows.push(Array.from({ length: 29 }, (_, j) => {
        const s = (j / 28) * 2 - 1, d = 0.7 * dark(z + 0.012)
        return [[w * sin((s * PI) / 2), 1.474 + h * cos((s * PI) / 2) ** 0.7 - 0.0014 * Math.exp(-((s / 0.13) ** 2)) * u, z], [0.85 * d, 0.32 * d, 0.3 * d]]
      }))
    }
    net(rows, 29, true, false)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
// What hides behind the lower lip, from HIDDEN down to BOTTOM, gets flatter over a small chin. Over the smallest of all it begins further up, but not above MOST.
const BOTTOM = 1.474, HIDDEN = 1.4795, MOST = 1.4865
/** From which height down the lower row is flattened, and how much of its own height that part keeps, so that nothing of it is under `floor`. */
export function flatten(to, floor) {
  const from = clamp(floor + 0.0015, HIDDEN, MOST)
  return to.set(from, clamp((from - floor) / (from - BOTTOM), 0.05, 1))
}
/** Its `flat` is what flatten() gives. Its `lips` say where the lips are, in the metres of the row itself: the middle of the upper and of the lower one, and the height and place of a corner. */
export function enamel() {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, side: T.DoubleSide }), lips = (material.userData.lips = { value: new T.Vector4(1.49, 1.488, 1.488, 0.026) }), flat = (material.userData.flat = { value: new T.Vector2(HIDDEN, 1) })
  material.onBeforeCompile = (s) => {
    s.uniforms.uLips = lips
    s.uniforms.uFlat = flat
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRow;\nuniform vec2 uFlat;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvRow = position;\nif (position.y < uFlat.x) transformed.y = uFlat.x + (position.y - uFlat.x) * uFlat.y;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uLips;\nvarying vec3 vRow;')
      // The lips keep light off what is close behind them, the upper one most.
      .replace('#include <color_fragment>', `#include <color_fragment>
  float aside = min(1.0, vRow.x * vRow.x / (uLips.w * uLips.w));
  float lit = mix(0.42, 1.0, smoothstep(-0.002, 0.003, mix(uLips.x, uLips.z, aside) - vRow.y)) * mix(0.55, 1.0, smoothstep(-0.001, 0.0035, vRow.y - mix(uLips.y, uLips.z, aside)));
  // Light goes into teeth and comes out warmer.
  diffuseColor.rgb *= mix(vec3(0.62, 0.42, 0.34), vec3(1.0), lit) * lit;
  float bright = min(1.0, vColor.r * lit * 1.25), soft = 1.0 - smoothstep(0.5, 0.75, vColor.g / max(vColor.r, 0.001));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor += 0.16 * soft;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= bright;\nreflectedLight.indirectSpecular *= bright;')
  }
  return material
}
