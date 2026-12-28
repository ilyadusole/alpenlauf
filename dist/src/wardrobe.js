// Body, clothes and gear for the skeleton in skeleton.js. Each piece is a function that draws itself on
// the standing figure and says which bones it follows. An outfit is plain data (see OUTFITS): colours,
// and optionally its own list of pieces to wear. A new garment is one more function in PIECES.
import * as T from 'three'
import { Solids } from './solids.js'
import { BONES, boneIndex } from './skeleton.js'
import { smooth, sin, cos, TAU } from './math.js'

export const OUTFITS = {
  classic: { name: 'Classic', jacket: '#ea5a23', panel: '#fffaf2', trim: '#c42712', trousers: '#23456f', boots: '#3f6289', buckle: '#ffbc2e', helmet: '#264468', band: '#ff5426', goggles: '#ffba38', glove: '#172b49', skis: '#ff4d22', tips: '#ffcf4f', poles: '#172b49', pack: '#395353', scarf: '#ffcf4f', skin: '#c98f6c' },
  glacier: { name: 'Glacier', jacket: '#1fa5b8', panel: '#eafcff', trim: '#0d5a78', trousers: '#20262e', boots: '#2e3a45', buckle: '#8ff0ff', helmet: '#f4f7f8', band: '#1fa5b8', goggles: '#5fd3ff', glove: '#20262e', skis: '#1c8fd0', tips: '#eafcff', poles: '#c9d4da', pack: '#22404e', scarf: '#ff7a59', skin: '#8a5a3c' },
  alpenrose: { name: 'Alpenrose', jacket: '#c2255c', panel: '#ffd8e4', trim: '#7d1138', trousers: '#ece6dc', boots: '#5b3850', buckle: '#ffd43b', helmet: '#2b2130', band: '#ff8fb1', goggles: '#c77dff', glove: '#2b2130', skis: '#e64980', tips: '#ffe066', poles: '#2b2130', pack: '#4a2f45', scarf: '#ffe066', skin: '#e3b08e' },
  retro: { name: 'Retro 86', jacket: '#ffd43b', panel: '#5f3dc4', trim: '#12b886', trousers: '#5f3dc4', boots: '#f03e3e', buckle: '#ffffff', helmet: '#12b886', band: '#ffd43b', goggles: '#ff6bd6', glove: '#f03e3e', skis: '#12b886', tips: '#ff6bd6', poles: '#ffd43b', pack: '#3b2a7a', scarf: '#ff6bd6', skin: '#6b4429' },
}
export const EVERYTHING = ['body', 'trousers', 'jacket', 'gloves', 'boots', 'helmet', 'goggles', 'pack', 'skis', 'poles']

// Draws on the resting figure and keeps track of the bones.
class Fitting extends Solids {
  constructor() {
    super()
    this.bones = []
    this.weight = []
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
  geometry() {
    const g = super.geometry()
    g.setAttribute('aBones', new T.Float32BufferAttribute(this.bones, 2))
    g.setAttribute('aWeight', new T.Float32BufferAttribute(this.weight, 1))
    return g
  }
}

const both = (f) => [['L', -1], ['R', 1]].forEach(([k, s]) => f(k, s))
const PIECES = {
  body(f, o) {
    f.on('head', () => f.ball(0, 1.6, -0.025, 1, o.skin, [0.108, 0.13, 0.118], 16).ball(0, 1.588, -0.14, 1, o.skin, [0.02, 0.026, 0.026], 8))
    f.along(['chest', 'neck', 'head'], 0.05, () => f.tube(0, [[1.4, 0.075, 0.075, o.skin], [1.48, 0.062, 0.064, o.skin], [1.56, 0.066, 0.07, o.skin]], 10))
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
    both((k, s) => {
      const x = s * 0.1
      f.on('foot' + k, () => {
        f.box(x, 0.095, -0.02, 0.09, 0.05, 0.33, '#1b2129').box(x, 0.135, -0.02, 0.108, 0.08, 0.27, o.boots).ball(x, 0.13, -0.14, 1, o.boots, [0.055, 0.048, 0.06], 10)
        for (const z of [-0.09, -0.02]) f.box(x, 0.177, z, 0.114, 0.014, 0.028, o.buckle)
      })
      f.along(['foot' + k, 'shin' + k], 0.03, () => f.tube(x, [[0.12, 0.066, 0.082, o.boots], [0.2, 0.068, 0.078, o.boots], [0.33, 0.08, 0.088, o.boots, 0.012]], 12))
      f.on('shin' + k, () => { for (const y of [0.225, 0.285]) f.box(x, y, -0.07, 0.115, 0.018, 0.05, o.buckle) })
    })
  },
  helmet(f, o) {
    f.on('head', () => {
      f.ball(0, 1.662, 0.006, 1, o.helmet, [0.152, 0.146, 0.168], 20).tube(0, [[1.628, 0.157, 0.17, o.band, -0.008], [1.65, 0.157, 0.17, o.band, -0.008]], 20)
      both((k, s) => f.ball(s * 0.126, 1.585, 0.012, 1, o.trim, [0.035, 0.068, 0.06], 10))
    })
  },
  goggles(f, o) {
    f.on('head', () => {
      f.ball(0, 1.626, -0.108, 1, '#1b2129', [0.114, 0.058, 0.062], 14)
      f.as = 2
      f.ball(0, 1.626, -0.12, 1, o.goggles, [0.106, 0.05, 0.064], 16)
      f.as = 0
    })
  },
  pack(f, o) {
    f.on('chest', () => {
      f.ball(0, 1.24, 0.19, 1, o.pack, [0.142, 0.19, 0.085], 16).ball(0, 1.15, 0.245, 1, o.pack, [0.112, 0.078, 0.045], 12)
      both((k, s) => f.bar([s * 0.085, 1.1, 0.262], [s * 0.085, 1.37, 0.236], 0.01, o.buckle).pipe([[s * 0.11, 1.4, 0.1], [s * 0.112, 1.42, 0.02], [s * 0.114, 1.4, -0.095], [s * 0.118, 1.34, -0.136], [s * 0.122, 1.26, -0.143], [s * 0.128, 1.17, -0.135], [s * 0.15, 1.09, -0.108]], 0.014, o.pack))
    })
  },
  skis(f, o) {
    both((k, s) => f.on('foot' + k, () => {
      const x = s * 0.1
      f.box(x, 0.022, 0.02, 0.096, 0.018, 1.6, '#141a22').box(x, 0.034, 0.02, 0.09, 0.01, 1.58, o.skis)
      for (const z of [0.6, 0.67, -0.62]) f.box(x, 0.041, z, 0.092, 0.006, 0.045, o.tips)
      f.box(x, 0.05, -0.84, 0.092, 0.018, 0.16, o.tips, [0.32, 0, 0]).box(x, 0.095, -0.95, 0.078, 0.016, 0.09, o.tips, [0.7, 0, 0])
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
