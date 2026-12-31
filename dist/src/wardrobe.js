// Body, clothes and gear for the skeleton in skeleton.js. Each piece is a function that draws itself on
// the standing figure and says which bones it follows. An outfit is plain data (see look.js): colours,
// and optionally its own list of pieces to wear. A new garment is one more function in PIECES.
import * as T from 'three'
import { Solids } from './solids.js'
import { BONES, boneIndex } from './skeleton.js'
import { smooth, clamp, mix, sin, cos, abs, min, max, TAU } from './math.js'

export const LENS = 2 // the kind of what one can see through, see solids.js
export const EVERYTHING = ['body', 'trousers', 'jacket', 'scarf', 'gloves', 'boots', 'helmet', 'goggles', 'pack', 'skis', 'poles']

// Draws on the resting figure and keeps track of the bones.
export class Fitting extends Solids {
  constructor() {
    super()
    this.bones = []
    this.weight = []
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
    // The shell: [height, half width, how far it goes to the front, and to the back].
    const SHELL = [[0.088, 0.05, 0.176, 0.112], [0.112, 0.054, 0.176, 0.11], [0.138, 0.054, 0.164, 0.102], [0.158, 0.052, 0.13, 0.094], [0.176, 0.05, 0.09, 0.088], [0.2, 0.05, 0.062, 0.084]]
    // Around the foot, from the heel to the toes: rings of [height, half width, front, back].
    const sole = (f, x, rings, colour) => f.skin(rings.map(([y, w, front, back]) => ({ points: Array.from({ length: 18 }, (_, j) => {
      const a = (j / 18) * TAU, c = cos(a), z = c > 0 ? c ** 0.8 * front : -((-c) ** 0.65) * back, s = sin(a)
      return [x + Math.sign(s) * abs(s) ** 0.62 * w * (1 - 0.14 * smooth(0, -0.12, z)), y, -z]
    }), colour: () => colour })))
    both((k, s) => {
      const x = s * 0.1, dark = '#1b2129', band = shade(o.boots, 0.55)
      // A strap, with teeth where the lever holds it, and the lever, which lies on the outside.
      const buckle = (line, across, out) => {
        const lift = (p, v) => p.map((c, i) => c + out[i] * v)
        f.ribbon(line, across, 0.0095, band, 0.0045)
        f.ribbon(line.slice(1, 6).map((p) => lift(p, 0.002).map((c, i) => c + (i === 1 ? 0.0022 : 0))), across, 0.0068, o.buckle, 0.0055)
        f.ribbon(line.slice(7, 10).map((p) => p.map((c, i) => c + (i === 1 ? 0.002 : 0))), across, 0.0055, o.buckle, 0.004)
      }
      f.on('foot' + k, () => {
        sole(f, x, [[0.068, 0.043, 0.182, 0.125], [0.09, 0.047, 0.186, 0.128]], dark)
        sole(f, x, SHELL, o.boots)
        // Buckles: a strap over the shell, and its lever on the outside.
        for (const z of [0.118, 0.072]) {
          // Where the shell is, that far forward: from the outside over the top to the inside.
          const line = Array.from({ length: 13 }, (_, i) => {
            const u = 1 - i / 6, side = 0.93 * abs(u) ** 1.4, front = z / (1 - side * side) ** 0.4
            let k = SHELL.length - 2
            while (k > 0 && SHELL[k][2] < front) k--
            const [a, b] = [SHELL[k], SHELL[k + 1]], t = clamp((a[2] - front) / (a[2] - b[2])), w = mix(a[1], b[1], t)
            return [x + s * Math.sign(u) * (side ** 0.62 * w * (1 - 0.14 * smooth(0, 0.12, z)) + 0.0045 * side), mix(a[0], b[0], t) + 0.003, -z]
          })
          buckle(line, [0, 0, 1], [s, 0, 0])
        }
      })
      f.along(['foot' + k, 'shin' + k], 0.03, () => {
        // The cuff, which leans forward, with the tongue in it. Under trousers it ends lower, so that it can't come through them.
        if (o.covered) return f.tube(x, [[0.17, 0.057, 0.066, o.boots, -0.004], [0.21, 0.06, 0.068, o.boots], [0.25, 0.058, 0.062, o.boots, 0.004], [0.27, 0.05, 0.052, dark, 0.004]], 18)
        f.tube(x, [[0.17, 0.057, 0.066, o.boots, -0.004], [0.21, 0.06, 0.07, o.boots], [0.27, 0.064, 0.074, o.boots, 0.008], [0.325, 0.068, 0.079, o.boots, 0.016], [0.335, 0.064, 0.075, dark, 0.017]], 18)
        f.tube(x, [[0.2, 0.04, 0.03, dark, 0.026], [0.3, 0.043, 0.03, dark, 0.05], [0.345, 0.041, 0.028, dark, 0.062]], 12)
      })
      f.on('shin' + k, () => {
        // Elastic in a hem is tight there, so what is below it isn't made.
        for (const [y, z] of o.snug ? [] : o.covered ? [[0.222, 0.072]] : [[0.232, 0.077], [0.292, 0.089]]) {
          buckle(Array.from({ length: 13 }, (_, i) => {
            const a = (1 - i / 6) * 1.75
            return [x + s * sin(a) * 0.0655, y, -cos(a) * (z - 0.004) - (z - 0.07) * 0.6]
          }), [0, 1, 0], [s, 0, 0])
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
    // How wide and how long (m), how far the tip reaches up, and whether the tail does too.
    const [w, l, tip, tail] = { race: [0.8, 1.12, 0.8], powder: [1.32, 1.04, 1.25], twin: [1.08, 0.94, 1, 1] }[o.planks] || [1, 1, 1]
    both((k, s) => f.on('foot' + k, () => {
      const x = s * 0.1, front = 0.02 - 0.78 * l, sheet = o.sheet || 'tips'
      f.box(x, 0.022, 0.02, 0.096 * w, 0.018, 1.6 * l, '#141a22').box(x, 0.034, 0.02, 0.09 * w, 0.01, 1.58 * l, o.skis)
      if (sheet === 'tips') for (const z of [0.6 * l, 0.67 * l, -0.62 * l]) f.box(x, 0.041, z, 0.092 * w, 0.006, 0.045, o.tips)
      if (sheet === 'stripes') for (const d of [-0.026, 0, 0.026]) f.box(x + d * w, 0.041, 0.02, 0.011 * w, 0.004, 1.56 * l, o.tips)
      if (sheet === 'chevrons') for (const z of [-0.66, -0.58, -0.5, 0.42, 0.5, 0.58, 0.66]) for (const d of [-1, 1]) f.box(x + d * 0.021 * w, 0.041, z * l, 0.05 * w, 0.005, 0.02, o.tips, [0, d * 0.6, 0])
      const end = (z, way, high) => f.box(x, 0.05 * high, z - way * 0.06, 0.092 * w, 0.018, 0.16, o.tips, [way * 0.32 * high, 0, 0]).box(x, 0.095 * high, z - way * 0.17, 0.078 * w, 0.016, 0.09, o.tips, [way * 0.7 * high, 0, 0])
      end(front, 1, tip)
      if (tail) end(0.02 + 0.78 * l, -1, 0.95)
      f.box(x, 0.06, -0.21, 0.07, 0.05, 0.09, '#20262e').box(x, 0.065, 0.17, 0.07, 0.06, 0.1, '#20262e')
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
