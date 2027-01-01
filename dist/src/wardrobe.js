// Body, clothes and gear for the skeleton in skeleton.js. Each piece is a function that draws itself on
// the standing figure and says which bones it follows. An outfit is plain data (see look.js): colours,
// and optionally its own list of pieces to wear. A new garment is one more function in PIECES.
import * as T from 'three'
import { Solids } from './solids.js'
import { BONES, boneIndex } from './skeleton.js'
import { smooth, clamp, mix, sin, cos, abs, min, max, PI, TAU } from './math.js'

export const LENS = 2 // the kind of what one can see through, see solids.js
export const EVERYTHING = ['body', 'trousers', 'jacket', 'scarf', 'gloves', 'boots', 'helmet', 'goggles', 'pack', 'skis', 'poles']

// Draws on the resting figure and keeps track of the bones.
export class Fitting extends Solids {
  constructor() {
    super()
    this.bones = []
    this.weight = []
    this.fine = false // whether one looks at it from close by, as in the changing room
    this.matt = [] // what is made of cloth, from one point to another
  }
  cloth(draw) {
    const from = this.kind.length
    draw()
    this.matt.push([from, this.kind.length])
    return this
  }
  // What `draw` adds is stiff and follows one bone.
  on(bone, draw) {
    draw(this)
    for (let i = this.weight.length; i < this.kind.length; i++) {
      this.bones.push(boneIndex[bone], boneIndex[bone])
      this.weight.push(0)
    }
    return this
  }
  // What `draw` adds goes along with both of these bones: `much(y, z)` is how much with the second one.
  between(one, other, much, draw) {
    draw(this)
    const back = this.at.clone().invert(), p = new T.Vector3()
    for (let i = this.weight.length; i < this.kind.length; i++) {
      p.fromArray(this.pos, i * 3).applyMatrix4(back)
      this.bones.push(boneIndex[one], boneIndex[other])
      this.weight.push(much(p.y, p.z))
    }
    return this
  }
  // What `draw` adds bends softly where these bones meet. `soft`: how far around a joint it bends (m).
  along(chain, soft, draw) {
    draw(this)
    const joints = chain.slice(1).map((name, i) => {
      // Limbs hang down from their joint, the back rises from it. A chain can also run back up a limb.
      const b = BONES[boneIndex[name]], a = BONES[boneIndex[chain[i]]], limb = /[LR]$/
      return b.parent === a.name ? { at: b.y, down: limb.test(name) } : { at: a.y, down: false }
    })
    for (let i = this.weight.length; i < this.kind.length; i++) {
      const y = this.pos[i * 3 + 1]
      let a = chain[0], b = a, w = 0
      for (const [k, j] of joints.entries()) {
        const f = smooth(-soft, soft, j.down ? j.at - y : y - j.at)
        if (f <= 0) break
        if (f < 1) {
          b = chain[k + 1]
          w = f
          break
        }
        a = b = chain[k + 1]
      }
      this.bones.push(boneIndex[a], boneIndex[b])
      this.weight.push(w)
    }
    return this
  }
  // A round tube through rings [height, half width, half depth, colour, forward], from the bottom up.
  tube(x, rings, sides = 14) {
    return this.skin(rings.map(([y, w, d, colour, z = 0]) => ({ points: Array.from({ length: sides }, (_, j) => [x + w * cos((j / sides) * TAU), y, d * sin((j / sides) * TAU) - z]), colour: () => colour })))
  }
  // A curved pane around the front of the head: `reach` to either side (radians), and half as `high` there as in the middle.
  pane(y, r, reach, high, colour, { deep = r, back = 0, nose = 0, slant = 0, turn = 0 } = {}) {
    const n = 22, rows = 7
    return this.skin(Array.from({ length: rows }, (_, k) => ({
      points: Array.from({ length: n }, (_, j) => {
        const a = (j / (n - 1)) * 2 - 1, round = (1 - abs(a) ** 5) ** 0.5, v = (k / (rows - 1)) * 2 - 1, bridge = v < 0 ? 1 - nose * Math.exp(-((a / 0.16) ** 2)) : 1, bulge = 1 - 0.09 * v * v
        return [sin(a * reach + turn) * r * bulge, y + v * high * round * bridge, back - cos(a * reach + turn) * deep * bulge + slant * v]
      }),
      colour: () => colour,
    })), { closed: false, cap: false })
  }
  // The frame of a pane: a ring around it, `wide` of its size, which stands out by `thick`.
  frame(y, r, reach, high, colour, { deep = r, back = 0, nose = 0, wide = 0.17, thick = 0.007 } = {}) {
    const n = 24, edge = [...Array.from({ length: n }, (_, j) => [-1 + (2 * j) / n, 1]), ...Array.from({ length: n }, (_, j) => [1 - (2 * j) / n, -1])], ring = (size, out) => ({
      points: edge.map(([a, v]) => {
        const round = (1 - abs(a) ** 5) ** 0.5, bridge = v < 0 ? 1 - nose * Math.exp(-((a / 0.16) ** 2)) : 1, turn = a * reach * (1 - (1 - size) * 0.55), bulge = 1 - 0.09 * (size * round) ** 2
        return [sin(turn) * (r * bulge + out), y + v * high * round * bridge * size, back - cos(turn) * (deep * bulge + out)]
      }),
      colour: () => colour,
    })
    return this.skin([ring(1, -0.012), ring(1.02, thick * 0.4), ring(1 - wide * 0.3, thick), ring(1 - wide * 0.8, thick), ring(1 - wide, thick * 0.3), ring(1 - wide, -0.004)], { cap: false })
  }
  // The shell of a helmet around [0, y, z], open over the face: `brow` and `nape` are how low it comes at the front and at the back.
  dome(y, z, [w, h, d], brow, nape, colour, rows = 11, sides = 32) {
    const low = (a) => mix(nape, brow, smooth(-0.1, 0.5, cos(a)))
    return this.skin(Array.from({ length: rows }, (_, k) => ({
      points: Array.from({ length: sides }, (_, j) => {
        const a = (j / sides) * TAU, bottom = Math.acos(clamp((low(a) - y) / h, -1, 1)), t = bottom * (1 - k / (rows - 1)) + 0.001, r = sin(t) * (1 + 0.04 * cos(2 * a) * sin(t))
        return [sin(a) * w * r, y + cos(t) * h, z - cos(a) * d * r]
      }),
      colour: () => colour,
    })), { cap: false })
  }
  // A bag with rounded corners: [height, half width, half depth, how far back its middle is], from the bottom up.
  bag(rings, colour, sides = 28) {
    return this.skin(rings.map(([y, w, d, z]) => ({ points: Array.from({ length: sides }, (_, j) => {
      const a = (j / sides) * TAU, c = cos(a), s = sin(a)
      return [Math.sign(c) * abs(c) ** 0.55 * w, y, z + Math.sign(s) * abs(s) ** 0.55 * d]
    }), colour: () => colour })))
  }
  // A housing with rounded corners along z: [z, half width, from how high, to how high]. Both of its ends are closed.
  hull(x, rings, colour, sides = this.fine ? 12 : 8) {
    const list = rings[0][0] < rings.at(-1)[0] ? rings.slice().reverse() : rings, ends = [list[0], list.at(-1)].map(([z, w, a, b]) => [z, w * 0.02, mix(a, b, 0.49), mix(a, b, 0.51)]), round = sides < 6 ? 1 : 0.45
    const ring = ([z, w, a, b]) => {
      if (sides < 6) return [[1, 0], [1, 0], [1, 1], [1, 1], [-1, 1], [-1, 1], [-1, 0], [-1, 0]].map(([u, v]) => [x + u * w, mix(a, b, v), z])
      return Array.from({ length: sides }, (_, j) => {
        const t = ((j + 0.5) / sides) * TAU, c = cos(t), d = sin(t)
        return [x + Math.sign(c) * abs(c) ** round * w, (a + b) / 2 + (Math.sign(d) * abs(d) ** round * (b - a)) / 2, z]
      })
    }
    return this.skin([ends[0], list[0], ...list, list.at(-1), ends[1]].map((r) => ({ points: ring(r), colour: () => colour })), { cap: false })
  }
  // Where edges of what was added since `from` meet without a step, light runs on over them.
  weld(from) {
    const { pos, nor } = this, all = new Map(), of = (list, i) => list.slice(i * 3, i * 3 + 3)
    for (let i = from; i < this.kind.length; i++) {
      const key = of(pos, i).map((v) => Math.round(v * 2e4)).join(), sum = all.get(key) || [0, 0, 0], n = of(nor, i)
      if (!sum.some(Boolean) || sum[0] * n[0] + sum[1] * n[1] + sum[2] * n[2] > 0) all.set(key, sum.map((v, k) => v + n[k]))
    }
    for (let i = from; i < this.kind.length; i++) {
      const sum = all.get(of(pos, i).map((v) => Math.round(v * 2e4)).join()), l = Math.hypot(...sum), n = of(nor, i)
      if (l && (n[0] * sum[0] + n[1] * sum[1] + n[2] * sum[2]) / l > 0.7) for (let k = 0; k < 3; k++) nor[i * 3 + k] = sum[k] / l
    }
    return this
  }
  // A flat piece that lies on a surface: `at(u, v)` is a point of that, for u and v from one number to another in so many steps.
  // It is `thick`, and `middle` is a point inside of what it lies on.
  slab(at, [u0, u1, nu], [v0, v1, nv], thick, colour, middle) {
    const e = 1e-3, sub = (a, b) => a.map((c, i) => c - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n)), up = (u, v) => cross(sub(at(u, v + e), at(u, v - e)), sub(at(u + e, v), at(u - e, v)))
    const [a, b] = [(u0 + u1) / 2, (v0 + v1) / 2], way = Math.sign(up(a, b).reduce((sum, c, i) => sum + c * (at(a, b)[i] - middle[i]), 0)) || 1
    const us = line(u0, u1, nu), vs = line(v0, v1, nv), lift = (u, v, h) => { const p = at(u, v), n = up(u, v), l = Math.hypot(...n) || 1; return p.map((c, i) => c + (n[i] / l) * way * h) }
    if (way < 0) us.reverse()
    const ring = (v, h) => ({ points: [lift(us[0], v, -0.002), ...[us[0], ...us, us[nu]].map((u) => lift(u, v, h)), lift(us[nu], v, -0.002)], colour: () => colour })
    return this.skin([ring(v0, -0.002), ring(v0, thick), ...vs.map((v) => ring(v, thick)), ring(v1, thick), ring(v1, -0.002)], { closed: false, cap: false })
  }
  // A flat strap down the back of a bag, through [height, how far back].
  webbing(x, line, half, colour) {
    return this.skin(line.map(([y, z], i) => {
      const [a, b] = [line[max(0, i - 1)], line[min(line.length - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), up = (b[1] - a[1]) / l, out = -(b[0] - a[0]) / l
      return { points: [[half, -0.002], [half, 0.0035], [-half, 0.0035], [-half, -0.002]].map(([s, h]) => [x + s, y + up * h, z + out * h]), colour: () => colour }
    }))
  }
  // A flat strap through some points, `half` as wide as that to either side along `across`.
  ribbon(line, across, half, colour, thick = 0.0032) {
    const n = line.length, rings = line.map((p, i) => {
      const a = line[max(0, i - 1)], b = line[min(n - 1, i + 1)], t = p.map((_, c) => b[c] - a[c]), [ax, ay, az] = across
      const out = [t[1] * az - t[2] * ay, t[2] * ax - t[0] * az, t[0] * ay - t[1] * ax], l = Math.hypot(...out) || 1
      return { points: [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([s, h]) => p.map((v, c) => v + across[c] * s * half + (out[c] / l) * h * thick * 0.5)), colour: () => colour }
    })
    return this.skin(rings)
  }
  // The strap of goggles around a head or a helmet, `r` to the sides and `deep` to the back. At the front it comes in to the frame.
  strap(y, r, deep, back, colour) {
    const n = 34, line = Array.from({ length: n }, (_, j) => {
      const a = ((j / (n - 1)) * 2 - 1) * 2.16, end = smooth(1.5, 2.12, abs(a))
      return [sin(a) * mix(r, 0.127, end), y - 0.006 * end, back + cos(a) * mix(deep, 0.127, end)]
    })
    // A clip at each end holds it to the frame.
    for (const s of [-1, 1]) this.ribbon([1.96, 2.04, 2.12, 2.2].map((a) => [s * sin(a) * 0.1285, y - 0.006, back + cos(a) * 0.1285]), [0, 1, 0], 0.0165, shade(colour, 1.6), 0.0075)
    return this.ribbon(line, [0, 1, 0], 0.0145, colour, 0.004).ribbon(line.slice(4, -4).map(([x, h, z]) => [x * 1.012, h, back + (z - back) * 1.012]), [0, 1, 0], 0.003, shade(colour, 2.6), 0.003)
  }
  // A flat band along a line that stands off the chest.
  strip(line, half, colour) {
    const across = [half, 0, 0], up = line.map((_, i) => {
      const [a, b] = [line[max(0, i - 1)], line[min(line.length - 1, i + 1)]], d = [b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1
      return [d[1] / l, -d[0] / l]
    })
    const out = line[2][2] > 0 === up[2][1] > 0 ? 1 : -1, ring = (p, [uy, uz]) => [[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([s, h]) => [p[0] + s * across[0], p[1] + out * uy * h * 0.009, p[2] + out * uz * h * 0.009])
    return this.skin(line.map((p, i) => ({ points: ring(p, up[i]), colour: () => colour })))
  }
  geometry() {
    const g = super.geometry()
    g.setAttribute('aBones', new T.Float32BufferAttribute(this.bones, 2))
    g.setAttribute('aWeight', new T.Float32BufferAttribute(this.weight, 1))
    return g
  }
}

const shade = (colour, much) => `#${new T.Color(colour).multiplyScalar(much).getHexString()}`
const luminance = (colour) => { const { r, g, b } = new T.Color(colour); return 0.21 * r + 0.72 * g + 0.07 * b }
// Skis, in m: half of how wide they are at the shovel, under the foot and at the tail, how long to the front and to the back, how high the tip is, and how early it begins to rise.
const SKIS = {
  piste: { wide: [0.067, 0.044, 0.06], front: 0.96, back: 0.82, high: 0.1, rise: 0.27 },
  race: { wide: [0.06, 0.039, 0.052], front: 1.07, back: 0.92, high: 0.075, rise: 0.2 },
  powder: { wide: [0.078, 0.062, 0.071], front: 1.0, back: 0.85, high: 0.13, rise: 0.42 },
  twin: { wide: [0.069, 0.051, 0.067], front: 0.92, back: 0.92, high: 0.1, rise: 0.28, twin: true },
}
export class Ski {
  constructor({ wide, front, back, high, rise, twin }, fine = true) {
    // Its two ends, and where it is widest near them. The front is at -z.
    Object.assign(this, { wide, high, rise, twin, tip: -front, tail: back, shovel: -front + 0.13, heel: back - (twin ? 0.13 : 0.035) })
    const { tip, tail, shovel, heel } = this, few = (n) => (fine ? n : max(2, Math.round(n * 0.7))), line = (a, b, c, n = few(c)) => Array.from({ length: n }, (_, i) => mix(a, b, i / n)), round = (from, to, c, n = few(c)) => Array.from({ length: n + 1 }, (_, i) => mix(from, to, sin((i / n) * Math.PI * 0.5)))
    this.stops = [...round(shovel, tip, 7).reverse(), ...line(shovel, shovel + rise, 7).slice(1), ...line(shovel + rise, heel - (twin ? rise : 0.1), 8), ...line(heel - (twin ? rise : 0.1), heel, twin ? 7 : 3), ...round(heel, tail, twin ? 7 : 5)]
  }
  /** At `z`: half of how wide it is, how high its base is, and how thick it is there. */
  at(z) {
    const { wide: [a, w, b], tip, tail, shovel, heel, high, rise, twin } = this, up = (q, h) => h * clamp(q) ** 2.1, front = z < 0
    const end = front ? clamp((shovel - z) / (shovel - tip)) : clamp((z - heel) / (tail - heel)), d = front ? min(1, z / shovel) : min(1, z / heel)
    // The side cut is part of a large circle, and the ends are round. A plain tail is nearly square.
    const half = mix(w, front ? a : b, d * d) * (1 - end ** (front || twin ? 2.3 : 5)) ** 0.5
    const low = 0.013 + 0.005 * (1 - d * d) + (front ? up((shovel + rise - z) / (shovel + rise - tip), high) : twin ? up((z - heel + rise) / (tail - heel + rise), high * 0.9) : up((z - heel + 0.1) / (tail - heel + 0.1), 0.012))
    return { half: max(half, 0.00001), low, thick: mix(0.0205, 0.0095, d ** 1.6) }
  }
}
// What holds the boot: a toe piece and a heel piece on their plates, with the brake.
function binding(f, x, ski, { dark, grey, steel, colour, w }) {
  const top = (z) => { const { low, thick } = ski.at(z); return low + thick }, light = '#d9dee3'
  // The plates, and what the sole slides on.
  f.hull(x, [[-0.3, 0.026, top(-0.3) - 0.004, top(-0.3) + 0.006], [-0.285, 0.033, top(-0.28) - 0.004, 0.05], [-0.125, 0.034, top(-0.12) - 0.004, 0.053], [-0.115, 0.03, top(-0.12) - 0.004, 0.05]], dark, 5)
  f.hull(x, [[0.075, 0.03, 0.034, 0.05], [0.085, 0.034, 0.034, 0.053], [0.25, 0.033, 0.032, 0.051], [0.272, 0.026, 0.032, 0.042]], dark, 5)
  f.box(x, 0.058, -0.15, 0.056, 0.014, 0.036, light).box(x, 0.044, -0.02, 0.022, 0.006, 0.2, grey)
  // The toe piece: a housing that falls off to the front, and two wings around the toe of the boot.
  f.hull(x, [[-0.292, 0.018, 0.047, 0.056], [-0.278, 0.027, 0.047, 0.07], [-0.25, 0.034, 0.047, 0.09], [-0.222, 0.037, 0.047, 0.104], [-0.205, 0.036, 0.05, 0.107], [-0.196, 0.031, 0.056, 0.102]], dark)
  f.hull(x, [[-0.262, 0.012, 0.075, 0.0855], [-0.25, 0.022, 0.08, 0.0945], [-0.222, 0.026, 0.09, 0.1085], [-0.207, 0.024, 0.095, 0.1105]], colour)
  f.box(x, 0.0785, -0.272, 0.014, 0.003, 0.012, light, [-0.75, 0, 0])
  f.bar([x, 0.063, -0.28], [x, 0.061, -0.297], 0.008, steel, 8)
  for (const m of [-1, 1]) {
    f.ribbon([[0.022, -0.203], [0.034, -0.2], [0.045, -0.189], [0.05, -0.174], [0.0515, -0.16]].map(([a, z]) => [x + m * a, 0.088, z]), [0, 1, 0], 0.0115, grey, 0.008)
    f.bar([x + m * 0.0505, 0.076, -0.163], [x + m * 0.0505, 0.1, -0.163], 0.006, steel, 6)
  }
  // The heel piece: a tower with a cup over the heel, the spring behind it, and the lever.
  f.hull(x, [[0.128, 0.03, 0.05, 0.094], [0.138, 0.034, 0.05, 0.112], [0.165, 0.034, 0.05, 0.12], [0.19, 0.03, 0.05, 0.108], [0.205, 0.024, 0.05, 0.09]], dark)
  f.hull(x, [[0.1, 0.02, 0.089, 0.098], [0.112, 0.031, 0.088, 0.103], [0.132, 0.034, 0.088, 0.112], [0.15, 0.03, 0.092, 0.118]], grey)
  f.hull(x, [[0.195, 0.02, 0.054, 0.092], [0.235, 0.019, 0.054, 0.088], [0.247, 0.015, 0.058, 0.084]], grey).bar([x, 0.071, 0.243], [x, 0.071, 0.254], 0.01, steel, 8)
  f.hull(x, [[0.146, 0.017, 0.114, 0.125], [0.17, 0.021, 0.115, 0.1285], [0.205, 0.019, 0.112, 0.1245], [0.24, 0.022, 0.113, 0.1245], [0.262, 0.021, 0.119, 0.1285], [0.27, 0.014, 0.1225, 0.128]], colour)
  if (f.fine) f.hull(x, [[0.236, 0.013, 0.122, 0.1262], [0.248, 0.015, 0.1245, 0.1285], [0.259, 0.012, 0.1275, 0.1302]], dark, 8)
  if (f.fine) f.box(x, 0.101, 0.2, 0.013, 0.003, 0.014, light, [0.72, 0, 0])
  // The brake: while the boot is in, its arms are folded up along the sides.
  for (const m of [-1, 1]) {
    const out = max(w + 0.007, 0.05)
    f.pipe([[x + m * 0.03, 0.054, 0.07], [x + m * out, 0.055, 0.075], [x + m * out, 0.06, 0.13], [x + m * (out + 0.001), 0.07, 0.185]], 0.0028, steel, 4)
    f.hull(x + m * (out + 0.001), [[0.172, 0.0035, 0.061, 0.074], [0.184, 0.0055, 0.06, 0.08], [0.215, 0.0055, 0.065, 0.088], [0.226, 0.003, 0.072, 0.086]], dark, 8)
  }
}
// Boots: half of how wide they are at a height, and how far they go to the front and to the back (m). The shell around the foot, the cuff
// around the shin, and that cuff when trousers go over it: lower and closer, so that it stays below the cloth.
const SHELL = [[0.088, 0.05, 0.176, 0.112], [0.112, 0.054, 0.175, 0.11], [0.138, 0.054, 0.164, 0.102], [0.158, 0.052, 0.13, 0.094], [0.176, 0.05, 0.09, 0.088], [0.2, 0.049, 0.062, 0.083], [0.208, 0.043, 0.05, 0.073]]
const CUFF = [[0.145, 0.057, 0.103, 0.1], [0.17, 0.0578, 0.093, 0.094], [0.19, 0.0585, 0.083, 0.09], [0.21, 0.06, 0.078, 0.085], [0.27, 0.064, 0.084, 0.076], [0.325, 0.068, 0.096, 0.071], [0.338, 0.0685, 0.099, 0.071]]
const SHAFT = [[0.145, 0.0555, 0.1, 0.098], [0.17, 0.0565, 0.091, 0.0935], [0.19, 0.057, 0.081, 0.086], [0.21, 0.057, 0.071, 0.07], [0.25, 0.055, 0.064, 0.056], [0.27, 0.047, 0.053, 0.047]]
// At the back, the shell and the cuff bend as one from above the heel, or the shell would stick out there when the shin leans forward.
const flex = (y) => smooth(0.112, 0.225, y), rear = (z) => smooth(0, 0.05, z)
const SEAM = -0.32 // the angle from the front, to the inside, where the outer half lies over the inner one
// More rows in between, on a smooth curve.
const dense = (rows, n) => rows.flatMap((r, i) => (i === rows.length - 1 ? [r] : Array.from({ length: n }, (_, k) => {
  const [a, b, c, d] = [rows[max(0, i - 1)], r, rows[i + 1], rows[min(rows.length - 1, i + 2)]], t = k / n
  return r.map((_, q) => (q ? b[q] + 0.5 * t * (c[q] - a[q] + t * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + t * (3 * (b[q] - c[q]) + d[q] - a[q]))) : mix(b[0], c[0], t)))
})))
// Where a boot is at an angle from the front, positive to the outside: a foot is squarer than an oval and narrower at the heel. `oval`: how much it is one anyway.
const outline = (a, w, front, back, oval = 0) => {
  const c = cos(a), d = sin(a), z = c > 0 ? c ** mix(0.8, 0.96, oval) * front : -((-c) ** mix(0.65, 0.9, oval)) * back
  return [Math.sign(d) * abs(d) ** mix(0.62, 0.92, oval) * w * (1 - 0.14 * (1 - oval) * smooth(0, -0.12, z)), 0, -z]
}
class Boot {
  constructor(rows, cuff = false) {
    this.rows = rows
    this.cuff = cuff
  }
  row(y) {
    const { rows } = this
    let k = 0
    while (k < rows.length - 2 && rows[k + 1][0] < y) k++
    const t = clamp((y - rows[k][0]) / (rows[k + 1][0] - rows[k][0]))
    return rows[k].map((v, i) => mix(v, rows[k + 1][i], t))
  }
  /** A point of it. `past`: how far it is past the seam, where it stands out. `grow`: how much larger it is (m). */
  at(a, y, past = PI, grow = 0) {
    const [, w, front, back] = this.row(y), g = grow + 0.0028 * (1 - smooth(0.2, 2.6, past)) * (this.cuff ? 1 : smooth(0.14, 0.16, y))
    const p = outline(a, w + g, front + g, back + g, this.cuff ? smooth(0.17, 0.25, y) : 0)
    p[1] = y
    return p
  }
  /** Lines across the instep, `z` from the ankle: (how far from the middle, how far to the back) gives a point. */
  over(z) {
    return walk((v) => {
      const { rows } = this, half = []
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * 1.5, need = (z - v) / cos(a) ** 0.8
        let k = rows.length - 2
        while (k >= 0 && rows[k][2] < need) k--
        if (k < 0) break
        half.push(this.at(a, mix(rows[k][0], rows[k + 1][0], clamp((rows[k][2] - need) / (rows[k][2] - rows[k + 1][2] || 1)))))
      }
      return half
    })
  }
  /** Lines around the cuff at `y`. */
  round(y) {
    return walk((v) => Array.from({ length: 41 }, (_, i) => this.at((i / 40) * 2.9, y + v)))
  }
}
// Goes along a line from its middle, as far as asked: the other half is the same.
function walk(line) {
  const known = new Map()
  return (u, v) => {
    if (!known.has(v)) known.set(v, line(v))
    const half = known.get(v), way = Math.sign(u) || 1
    let left = abs(u)
    for (let i = 1; i < half.length; i++) {
      const [a, b] = [half[i - 1], half[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      if (left <= l || i === half.length - 1) return a.map((c, k) => mix(c, b[k], l ? left / l : 0) * (k ? 1 : way))
      left -= l
    }
    return half[0]
  }
}
const both = (f) => [['L', -1], ['R', 1]].forEach(([k, s]) => f(k, s))
export const PIECES = {
  body(f, o) {
    f.on('head', () => f.ball(0, 1.6, -0.025, 1, o.skin, [0.108, 0.13, 0.118], 16).ball(0, 1.588, -0.14, 1, o.skin, [0.02, 0.026, 0.026], 8))
    f.along(['chest', 'neck', 'head'], 0.05, () => f.tube(0, [[1.4, 0.075, 0.075, o.skin], [1.48, 0.062, 0.064, o.skin], [1.56, 0.066, 0.07, o.skin]], 10))
  },
  // It goes around the neck twice. Its ends move: see scarf.js.
  scarf(f, o) {
    f.along(['chest', 'neck'], 0.05, () => f.tube(0, [[1.4, 0.112, 0.112], [1.405, 0.134, 0.132], [1.424, 0.147, 0.142], [1.442, 0.136, 0.132], [1.45, 0.124, 0.122], [1.46, 0.134, 0.13], [1.476, 0.137, 0.132], [1.492, 0.122, 0.12], [1.496, 0.1, 0.1]].map(([y, w, d], i) => [y, w, d, i === 4 ? shade(o.scarf, 0.6) : o.scarf]), 22))
  },
  trousers(f, o) {
    f.on('hips', () => f.ball(0, 0.885, 0.012, 1, o.trousers, [0.185, 0.135, 0.15], 16))
    both((k, s) => {
      f.along(['hips', 'thigh' + k, 'shin' + k], 0.075, () => f.tube(s * 0.1, [
        [0.2, 0.098, 0.105, o.trousers, -0.005], [0.27, 0.096, 0.102, o.trousers, -0.004], [0.34, 0.086, 0.092, o.trousers], [0.41, 0.082, 0.088, o.trousers], [0.455, 0.084, 0.09, o.trousers, 0.004], [0.49, 0.086, 0.093, o.trousers, 0.006],
        [0.525, 0.087, 0.092, o.trousers, 0.004], [0.58, 0.089, 0.093, o.trousers], [0.67, 0.095, 0.1, o.trousers], [0.77, 0.099, 0.11, o.trousers], [0.85, 0.102, 0.124, o.trousers], [0.92, 0.088, 0.116, o.trousers],
      ]))
      f.on('shin' + k, () => f.ball(s * 0.1, 0.45, -0.052, 1, o.trim, [0.058, 0.062, 0.05], 10))
    })
  },
  jacket(f, o) {
    f.along(['hips', 'spine', 'chest'], 0.075, () => f.tube(0, [
      [0.872, 0.19, 0.162, o.trim], [0.892, 0.194, 0.166, o.jacket], [0.94, 0.186, 0.158, o.jacket], [0.985, 0.174, 0.147, o.jacket], [1.03, 0.168, 0.14, o.jacket], [1.075, 0.171, 0.141, o.jacket], [1.11, 0.177, 0.145, o.jacket], [1.145, 0.187, 0.151, o.panel],
      [1.2, 0.205, 0.162, o.panel], [1.235, 0.21, 0.164, o.jacket], [1.3, 0.216, 0.163, o.jacket], [1.36, 0.208, 0.152, o.jacket], [1.41, 0.17, 0.13, o.jacket], [1.445, 0.112, 0.108, o.trim], [1.505, 0.1, 0.1, o.trim],
    ], 20))
    f.on('chest', () => f.bar([0, 1.1, -0.158], [0, 1.4, -0.135], 0.007, o.trim, 6))
    both((k, s) => {
      f.along(['chest', 'upperArm' + k, 'foreArm' + k], 0.06, () => f.tube(s * 0.215, [
        [0.89, 0.052, 0.054, o.trim], [0.915, 0.056, 0.058, o.jacket], [0.98, 0.058, 0.06, o.jacket], [1.05, 0.061, 0.063, o.jacket], [1.09, 0.063, 0.066, o.jacket], [1.12, 0.064, 0.068, o.jacket], [1.15, 0.065, 0.068, o.jacket],
        [1.19, 0.067, 0.07, o.panel], [1.25, 0.07, 0.073, o.jacket], [1.31, 0.075, 0.079, o.jacket], [1.36, 0.077, 0.084, o.jacket], [1.4, 0.069, 0.08, o.jacket], [1.435, 0.042, 0.055, o.jacket],
      ], 12))
    })
  },
  gloves(f, o) {
    both((k, s) => f.on('hand' + k, () => {
      f.tube(s * 0.215, [[0.86, 0.05, 0.054, o.glove], [0.93, 0.063, 0.067, o.trim]], 12)
      f.ball(s * 0.215, 0.818, 0, 1, o.glove, [0.052, 0.066, 0.058], 12).ball(s * 0.18, 0.832, -0.035, 1, o.glove, [0.024, 0.04, 0.026], 8)
    }))
  },
  boots(f, o) {
    const { fine } = f, dark = '#1b2129', foam = '#2c343e', steel = '#aeb8c2', lower = shade(o.boots, 0.5), covered = Boolean(o.covered)
    const low = covered ? SHELL.map(([y, w, front, back]) => [y, w, front, back - 0.009 * smooth(0.176, 0.2, y)]) : SHELL // and the shell inside it
    const shell = new Boot(fine ? dense(low, 2) : low), cuff = new Boot(fine ? dense(covered ? SHAFT : CUFF, 2) : covered ? SHAFT : CUFF, true)
    const sides = fine ? 34 : 15, near = 0.1 // how far it is from the seam to the next points
    const turns = Array.from({ length: sides + 1 }, (_, j) => SEAM + (!fine ? j / sides : j === 0 ? 0 : j === sides ? 1 : mix(near, TAU - near, (j - 1) / (sides - 2)) / TAU) * TAU), closing = [turns[0], ...turns, turns.at(-1)]
    both((k, s) => {
      const x = s * 0.1, put = ([a, y, z]) => [x + s * a, y, z], ref = [x, 0.11, -0.04]
      // Rings around it, from the seam where the outer half lies over the inner one, all the way around to that.
      const around = (list, y, boot, colour, grow = 0) => {
        const rings = list.map((v) => { const points = closing.map((a, j) => put(boot.at(a, y(a, v), j < 2 ? 0 : j > sides + 1 ? TAU : a - SEAM, grow + (v < 0 ? v : 0)))); return { points: s < 0 ? points.reverse() : points, colour: (j) => (j === sides + 2 ? dark : colour) } })
        return rings
      }
      // A buckle over a line across the boot: the ladder on the inside, the wire that hooks in there, and the lever on the outside.
      const buckle = (P, half, long) => {
        f.slab(P, [-long, -0.006, 5], [-half * 0.8, half * 0.8, 1], 0.0045, steel, ref)
        if (fine) for (let i = 0; i < 4; i++) f.slab(P, [-long + 0.007 + i * 0.0075, -long + 0.0095 + i * 0.0075, 1], [-half * 0.72, half * 0.72, 1], 0.0066, '#8b96a1', ref)
        for (const v of fine ? [-0.62, 0.62] : [0]) f.slab(P, [-long * 0.62, 0.02, fine ? 6 : 2], [half * (v - 0.13), half * (v + 0.13), 1], 0.0072, steel, ref)
        if (fine) f.slab(P, [0.008, long + 0.012, 5], [-half, half, 1], 0.0045, dark, ref)
        f.slab((u, v) => P(u, v * mix(1, 0.72, smooth(0.02, long + 0.006, u))), [0.012, long + 0.006, fine ? 7 : 4], [-half * 0.86, half * 0.86, 1], 0.0088, o.buckle, ref)
        if (fine) f.slab(P, [long - 0.012, long - 0.002, 1], [-half * 0.3, half * 0.3, 1], 0.0094, dark, ref)
      }
      f.between('foot' + k, 'shin' + k, (y, z) => flex(y) * rear(z), () => {
        // The sole: thick under the toes and the heel, where the binding holds it.
        const edge = Array.from({ length: fine ? 28 : 16 }, (_, j) => (j / (fine ? 28 : 16)) * TAU), sole = ([y, w, front, back]) => {
          const points = edge.map((a) => { const [px, , z] = outline(a, w, front, back); return put([px, y + (y < 0.07 ? 0.009 * smooth(-0.085, -0.06, z) * smooth(0.062, 0.04, z) : 0), z]) })
          return { points: s < 0 ? points.reverse() : points, colour: () => dark }
        }
        f.skin([[0.066, 0.044, 0.183, 0.126], [0.0885, 0.0475, 0.186, 0.128], [0.0885, 0.0475, 0.186, 0.128], [0.0905, 0.046, 0.183, 0.125]].map(sole))
        const from = f.kind.length
        f.skin(around(shell.rows.map((r) => r[0]), (a, y) => y, shell, lower)).weld(from)
        for (const z of [0.133, 0.102]) buckle(((line) => (u, v) => put(line(u, v)))(shell.over(z)), 0.0085, 0.034)
      })
      // Where the cuff leans away from the shell, there is soft rubber between them.
      f.along(['foot' + k, 'shin' + k], 0.16, () => f.skin((covered ? [[0.15, 0.046, 0.07, 0.082], [0.2, 0.044, 0.056, 0.062], [0.25, 0.042, 0.05, 0.046]] : [[0.15, 0.05, 0.075, 0.088], [0.205, 0.05, 0.062, 0.079], [0.26, 0.053, 0.06, 0.064]]).map(([y, w, front, back]) => {
        const points = Array.from({ length: 12 }, (_, j) => { const [px, , z] = outline((j / 12) * TAU, w, front, back); return put([px, y, z]) })
        return { points: s < 0 ? points.reverse() : points, colour: () => foam }
      }), { cap: false }))
      f.between('foot' + k, 'shin' + k, (y, z) => mix(1, flex(y), rear(z)), () => {
        const top = cuff.rows.at(-1)[0], low = (a) => { const c = cos(a), q = abs(sin(a)); return mix(c > 0 ? 0.187 : 0.171, 0.15, q ** 3) }, high = (a) => top - (covered ? 0 : 0.012 * (1 - cos(a)) * 0.5)
        // It lies outside the shell, lower at the ankles, and is open at the top.
        const steps = [0, 0.03, 0.03, 0.14, 0.3, 0.52, 0.76, 1].filter((_, i) => fine || (i !== 1 && i !== 2)), wall = steps.map((v, i) => around([v], (a) => mix(low(a), high(a), v), cuff, fine && !i ? dark : o.boots)[0])
        const lip = around([0], low, cuff, dark, -0.003)[0]
        f.skin([lip, wall[0], ...wall], { cap: covered })
        if (!covered) {
          // The liner stands out a little, higher at the shin, and is soft towards the leg.
          const soft = [[-0.004, -0.004], [0.008, -0.005], [0.013, -0.01], [0.009, -0.017], [-0.012, -0.021]].map(([up, grow]) => around([0], (a) => high(a) + up + (up > 0 ? 0.012 * max(0, cos(a)) ** 3 : 0), cuff, foam, grow)[0])
          f.cloth(() => f.skin(soft.map((r, i) => ({ ...r, colour: () => (i > 2 ? '#0d1014' : foam) }))))
        }
        const ring = (y) => ((line) => (u, v) => put(line(u, v)))(cuff.round(y)), c = [x, 0.24, 0]
        if (!o.snug) for (const y of covered ? [0.222] : [0.222, 0.274]) buckle(ring(y), 0.0085, 0.04)
        if (!covered) {
          // A strap around the top, with its loose end on the outside.
          f.slab(ring(0.313), [-0.12, 0.12, fine ? 22 : 10], [-0.0125, 0.0125, 1], 0.0045, dark, c)
          f.slab(ring(0.313), [0.03, 0.066, 4], [-0.0095, 0.0095, 1], 0.0062, o.buckle, c)
        }
        // The cuff turns on a bolt at either ankle.
        for (const m of [-1, 1]) {
          const [a, y, z] = cuff.at(m * 1.62, 0.166)
          f.bar(put([a - m * 0.003, y, z]), put([a + m * 0.0025, y, z]), 0.0085, steel, fine ? 14 : 6)
          if (fine) f.bar(put([a, y, z]), put([a + m * 0.0035, y, z]), 0.004, dark, 6)
        }
      })
    })
  },
  helmet(f, o) {
    f.on('head', () => {
      f.dome(1.662, 0.006, [0.146, 0.145, 0.167], 1.678, 1.572, o.helmet).dome(1.662, 0.006, [0.137, 0.136, 0.157], 1.684, 1.579, '#20262e', 11)
      // A band around it, room to breathe, a peak, and soft pads over the ears.
      f.pane(1.702, 0.1475, Math.PI, 0.008, o.band, { deep: 0.169, back: 0.006 })
      if (!o.fitted && (o.eyewear === 'goggles' || o.eyewear === 'wide')) f.strap(1.632, 0.15, 0.171, 0.006, '#1b2129')
      for (const x of [-0.052, 0, 0.052]) for (const z of [-0.075, 0.04]) f.ball(x, 1.662 + 0.145 * Math.sqrt(1 - (x / 0.146) ** 2 - ((z - 0.006) / 0.167) ** 2) - 0.002, z, 1, '#141a22', [0.009, 0.007, 0.03], 8)
      f.pane(1.682, 0.146, 1.0, 0.007, o.helmet, { deep: 0.178, back: 0.008 })
      // The pads: flat, and drawn in towards the jaw, with a seam around them.
      const pad = (s, more, rings, colour) => f.skin(rings.map(([y, out, thick, z, wide]) => ({ points: Array.from({ length: 18 }, (_, j) => {
        const a = (j / 18) * TAU, c = cos(a), b = sin(a)
        return [s * out + Math.sign(c) * abs(c) ** 0.7 * (thick + more), y, z + Math.sign(b) * abs(b) ** 0.8 * (wide - more * 3)]
      }), colour: () => colour })))
      const SOFT = [[1.532, 0.105, 0.004, -0.004, 0.012], [1.538, 0.106, 0.008, -0.004, 0.02], [1.556, 0.109, 0.0115, -0.001, 0.034], [1.58, 0.114, 0.013, 0.004, 0.045], [1.606, 0.12, 0.0125, 0.01, 0.051], [1.628, 0.124, 0.011, 0.013, 0.053], [1.64, 0.126, 0.008, 0.013, 0.053]]
      both((k, s) => pad(s, 0, SOFT, '#262d37') && pad(s, 0.0016, SOFT.slice(2, 6), '#343d4a').ribbon([[s * 0.127, 1.576, 0.012], [s * 0.1335, 1.6, 0.016]], [0, 0, 1], 0.009, o.band, 0.006))
      // The strap under the chin, and its clip.
      const chin = Array.from({ length: 15 }, (_, i) => {
        const a = (i / 7 - 1) * 1.45
        return [sin(a) * 0.107, 1.48 + 0.064 * (1 - cos(a)) ** 1.3, -0.066 * cos(a) - 0.004]
      })
      f.ribbon(chin, [0, 0, 1], 0.0085, '#20262e', 0.003).ribbon(chin.slice(9, 12).map(([x, y, z]) => [x * 1.02, y - 0.002, z]), [0, 0, 1], 0.011, '#0f1319', 0.007)
    })
  },
  goggles(f, o) {
    f.on('head', () => {
      f.frame(1.622, 0.119, 1.02, 0.053, '#1b2129', { deep: 0.131, back: -0.004, nose: 0.34 })
      f.as = LENS
      f.pane(1.623, 0.1195, 0.93, 0.043, o.goggles, { deep: 0.135, back: -0.004, nose: 0.3 })
      f.as = 0
    })
  },
  // One curved lens over most of the face.
  wide(f, o) {
    f.on('head', () => {
      f.frame(1.624, 0.121, 1.16, 0.064, '#f4f7f8', { deep: 0.135, back: -0.004, nose: 0.3, wide: 0.1, thick: 0.005 })
      f.as = LENS
      f.pane(1.625, 0.1215, 1.1, 0.057, o.goggles, { deep: 0.139, back: -0.004, nose: 0.27 })
      f.as = 0
    })
  },
  shades(f, o) {
    f.on('head', () => {
      f.as = LENS
      both((k, s) => f.ball(s * 0.034, 1.618, -0.128, 1, o.goggles, [0.0325, 0.024, 0.011], 12))
      f.as = 0
      f.bar([-0.012, 1.622, -0.138], [0.012, 1.622, -0.138], 0.0035, '#1b2129')
      both((k, s) => f.pipe([[s * 0.062, 1.622, -0.122], [s * 0.084, 1.622, -0.09], [s * 0.093, 1.618, 0.0]], 0.0035, '#1b2129'))
    })
  },
  // A visor that belongs to the helmet.
  visor(f, o) {
    f.on('head', () => {
      f.as = LENS
      f.pane(1.612, 0.148, 1.3, 0.072, o.goggles, { deep: 0.176, back: 0.0, nose: 0.16, slant: 0.004 })
      f.as = 0
      both((k, s) => f.ball(s * 0.148, 1.648, -0.03, 1, o.band, [0.012, 0.024, 0.024], 10))
    })
  },
  headband(f, o) {
    f.on('head', () => f.tube(0, [[1.645, 0.112, 0.126, o.helmet, -0.008], [1.65, 0.117, 0.131, o.helmet, -0.008], [1.665, 0.117, 0.131, o.band, -0.009], [1.68, 0.116, 0.13, o.helmet, -0.01], [1.695, 0.115, 0.128, o.helmet, -0.011], [1.7, 0.109, 0.122, o.helmet, -0.011]], 24))
  },
  // The big one, with a handle to pull when an avalanche starts.
  airbag(f, o) {
    f.on('chest', () => {
      const dark = shade(o.pack, 0.62)
      f.cloth(() => {
        f.bag([[1.0, 0.1, 0.05, 0.175], [1.012, 0.128, 0.072, 0.178], [1.05, 0.143, 0.086, 0.186], [1.2, 0.15, 0.094, 0.194], [1.37, 0.147, 0.09, 0.19], [1.385, 0.142, 0.084, 0.188]], o.pack)
        // The part that opens, and the lid.
        f.bag([[1.378, 0.15, 0.093, 0.19], [1.39, 0.153, 0.097, 0.192], [1.43, 0.148, 0.092, 0.188], [1.462, 0.128, 0.074, 0.18], [1.474, 0.095, 0.05, 0.176]], dark)
        f.bag([[1.04, 0.09, 0.01, 0.272], [1.05, 0.108, 0.026, 0.277], [1.2, 0.108, 0.03, 0.285], [1.225, 0.094, 0.018, 0.281]], dark)
      })
      for (const x of [-0.068, 0.068]) f.webbing(x, [[1.045, 0.306], [1.12, 0.313], [1.2, 0.3185], [1.24, 0.292], [1.3, 0.289], [1.37, 0.284], [1.39, 0.291], [1.43, 0.283], [1.462, 0.256]].reverse(), 0.011, o.buckle).box(x, 1.31, 0.293, 0.032, 0.03, 0.009, '#1b2129')
      f.box(0, 1.335, 0.286, 0.085, 0.026, 0.006, '#fffaf2')
      f.pipe([[-0.03, 1.47, 0.17], [-0.024, 1.496, 0.17], [0.024, 1.496, 0.17], [0.03, 1.47, 0.17]], 0.006, '#1b2129')
    })
  },
  pack(f, o) {
    f.on('chest', () => {
      const dark = shade(o.pack, 0.62)
      f.cloth(() => {
        f.bag([[1.045, 0.088, 0.04, 0.165], [1.055, 0.114, 0.06, 0.168], [1.09, 0.13, 0.072, 0.175], [1.2, 0.137, 0.079, 0.181], [1.33, 0.132, 0.072, 0.174], [1.345, 0.126, 0.066, 0.172]], o.pack)
        f.bag([[1.338, 0.133, 0.074, 0.174], [1.348, 0.137, 0.079, 0.176], [1.385, 0.13, 0.072, 0.17], [1.41, 0.108, 0.054, 0.162], [1.42, 0.08, 0.035, 0.158]], dark)
        // A pocket.
        f.bag([[1.075, 0.076, 0.008, 0.242], [1.085, 0.092, 0.022, 0.247], [1.18, 0.092, 0.025, 0.254], [1.2, 0.08, 0.014, 0.251]], dark)
      })
      both((k, s) => f.webbing(s * 0.058, [[1.41, 0.215], [1.385, 0.2415], [1.348, 0.255], [1.336, 0.2465], [1.28, 0.2535], [1.215, 0.2595], [1.195, 0.268], [1.17, 0.279], [1.09, 0.271]], 0.009, o.buckle).box(s * 0.058, 1.292, 0.256, 0.028, 0.026, 0.009, '#1b2129'))
      f.bar([-0.07, 1.176, 0.2795], [0.07, 1.176, 0.2795], 0.0028, '#1b2129').box(0.066, 1.168, 0.281, 0.006, 0.02, 0.004, o.buckle)
      f.pipe([[-0.026, 1.415, 0.15], [-0.021, 1.437, 0.15], [0.021, 1.437, 0.15], [0.026, 1.415, 0.15]], 0.005, '#1b2129')
      if (!o.back) both((k, s) => f.pipe([[s * 0.11, 1.4, 0.1], [s * 0.112, 1.42, 0.02], [s * 0.114, 1.4, -0.095], [s * 0.118, 1.34, -0.136], [s * 0.122, 1.26, -0.143], [s * 0.128, 1.17, -0.135], [s * 0.15, 1.09, -0.108]], 0.014, o.pack))
    })
  },
  skis(f, o) {
    const cut = SKIS[o.planks] || SKIS.piste, bright = luminance(o.skis) > 0.4, dark = '#171d24', steel = '#aeb8c2', grey = '#39434e', sheet = o.sheet || 'tips'
    both((k, s) => f.on('foot' + k, () => {
      const x = s * 0.1, ski = new Ski(cut, f.fine), { tip, tail, shovel, heel } = ski
      // Where the colour of the top sheet changes: along the ski, and across it, from -1 to 1.
      const cross = sheet === 'tips' ? [shovel + 0.13, shovel + 0.15, shovel + 0.165, shovel + 0.18, shovel + 0.19, heel - 0.12, heel - 0.135, heel - 0.15] : []
      const lanes = sheet === 'stripes' ? [-0.62, -0.5, -0.16, 0.16, 0.5, 0.62] : [], ink = (u, z) => {
        if (sheet === 'stripes') return abs(u) < 0.16 || (abs(u) > 0.5 && abs(u) < 0.62) ? o.tips : o.skis
        const at = sheet === 'tips' ? cross.findIndex((c) => z < c) : -1
        return sheet !== 'tips' ? o.skis : z > heel - 0.12 || [0, 2, 4].includes(at) || (z > heel - 0.15 && z < heel - 0.135) ? o.tips : o.skis
      }
      const stops = [...new Set([...ski.stops, ...cross])].sort((a, b) => b - a), across = [0.9, ...lanes.slice().reverse(), -0.9]
      // Around it: up the right side, over the top to the left, down there, and back under it. A corner is there twice, so that it is one.
      const rings = stops.map((z, i) => {
        const { half: w, low, thick: t } = ski.at(z), top = low + t, in2 = min(0.004, w * 0.3), mid = (z + (stops[i + 1] ?? z)) / 2
        // From further off there is no steel edge to be seen, and no groove above it.
        const side = (m) => !f.fine ? [[m * w, low], [m * w, low], [m * w, low], [m * w, low], [m * w, low], [m * w, top], [m * w, top]] : [[m * w, low], [m * w, low + 0.0026], [m * w, low + 0.0026], [m * (w - 0.001), top - min(0.003, t * 0.3)], [m * (w - 0.001), top - min(0.003, t * 0.3)], [m * (w - in2), top], [m * (w - in2), top]]
        const points = [...side(1), ...across.slice(1, -1).map((u) => [u * w, top]), ...side(-1).reverse()], n = points.length
        return { points: points.map(([a, y]) => [x + a, y, z]), colour: (j) => {
          if (j === n - 1) return o.tips // the base
          if (j < 6 || j > n - 8) { const part = j < 6 ? j : n - 2 - j; return part < 2 ? steel : part < 4 || !f.fine ? dark : shade(o.skis, 0.6) }
          const [a, b] = [points[j][0], points[j + 1][0]]
          return ink((a + b) / 2 / max(w, 1e-4), mid)
        } }
      })
      f.skin(rings, { cap: false })
      // What is printed on it, along lines on the top sheet.
      const on = (u, z, up = 0.0009) => { const { half, low, thick } = ski.at(z); return [x + u * half, low + thick + up, z] }
      const print = (line, colour) => f.skin(line.map(([u, a, b]) => ({ points: [on(u, max(a, b)), on(u, min(a, b))], colour: () => colour })), { closed: false, cap: false })
      if (sheet === 'chevrons') for (const [from, many, wide] of [[shovel + 0.05, 4, 0.034], [-0.42, 2, 0.02], [heel - 0.2, 3, 0.028]]) for (let i = 0; i < many; i++) {
        const z = from + i * wide * 1.9
        print([-0.86, -0.43, 0, 0.43, 0.86].map((u) => [u, z + abs(u) * 0.05, z + abs(u) * 0.05 + wide]), o.tips)
      }
      // Two peaks, the sign of the maker, and how long it is, in bars.
      const mark = bright ? '#1d2430' : '#fffaf2', z = -0.5
      print([[-0.6, z, z - 0.001], [-0.15, z, z - 0.062], [0.12, z, z - 0.03]], mark), print([[0.02, z, z - 0.001], [0.3, z, z - 0.04], [0.62, z, z - 0.001]], mark)
      for (const u of [-0.45, -0.15, 0.15, 0.45]) print([[u - 0.09, 0.36, 0.368], [u + 0.09, 0.36, 0.368]], mark)
      // A cap keeps the tip from splitting.
      print([-0.7, 0, 0.7].map((u) => [u, tip + 0.014 + abs(u) * 0.02, tip + 0.03 + abs(u) * 0.03]), dark)
      if (cut.twin) print([-0.7, 0, 0.7].map((u) => [u, tail - 0.014 - abs(u) * 0.02, tail - 0.03 - abs(u) * 0.03]), dark)
      binding(f, x, ski, { dark, grey, steel, colour: o.tips, w: ski.at(0).half })
    }))
  },
  poles(f, o) {
    both((k, s) => f.on('pole' + k, () => {
      const x = s * 0.215
      f.bar([x, 0.76, 0], [x, 0.9, 0], 0.017, '#15191e', 8).bar([x, -0.27, 0], [x, 0.78, 0], 0.0065, o.poles, 6, 0.0095).bar([x, -0.2, 0], [x, -0.19, 0], 0.045, '#1b2129', 10)
    }))
  },
}
export function dress(outfit) {
  const f = new Fitting()
  for (const piece of outfit.wears || EVERYTHING) PIECES[piece]?.(f, outfit)
  return f.geometry()
}
