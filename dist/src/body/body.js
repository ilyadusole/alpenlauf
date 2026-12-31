// Moving male and female bodies with adjustable measurements, for any three.js game.
//
//   import { loadBodies } from './body/body.js'
//   const bodies = await loadBodies()
//   const anna = bodies.create({ sex: 'female', waist: -0.4, legLength: 0.5 })
//   scene.add(anna)
//   anna.fit({ height: 172, waist: 70, hips: 98 })   // or in centimetres
//   anna.play('walk')
//   anna.update(dt)                                  // every frame
//   anna.move({ hips: 0.5, stride: -0.3 })           // how she moves: sliders again, see MOVES
//
// Needs nothing but three.js, this folder and body.bin (made by tools/build-body.mjs from CC0 data).
// Everything is in metres. A body stands on y = 0 and faces +z, as glTF characters do.
import * as T from 'three'
import { motions, soles, seat, MOVES } from './motion.js'
import { paint, cover, muscled, DRESS } from './paint.js'
import { hair, hairMaterial } from './hair.js'
import { tighten, routes } from './strings.js'
import { join } from './hems.js'
import { cords, chains, string } from './cords.js'
import { support, cloths, finish } from './fabric.js'
import { outfit, outer, inside, cut, sew, fabric, ride } from './cloth.js'
import { beneath, level } from './beneath.js'
import { PIECES, OUTER, settingsOf, slots } from './pieces.js'
import { Skirt } from './skirt.js'
import { Drape } from './drape.js'
import { Legs } from './legs.js'
import { braFold, braInner, braOuter, braRound } from './bikini.js'
import { PARTS, shoulders, softParts, strongest, Springs } from './soft.js'
import { tie, hang, ground } from './ties.js'
import { nestle, settled } from './reach.js'
import { Touch } from './touch.js'
import { unpack, open } from './data.js'
import { Bones, kneel, fading, thinning, solid, veil } from './bones.js'
import { Muscles } from './muscles.js'
import { sink, sunk } from './sink.js'
import { Bust, FLAT, bustOf, busty } from './bust.js'
import { Seat, padding } from './seat.js'
import { lay, nippleProfile, NIPPLE_X, NIPPLE_Y } from './tailor.js'
import { QUILTS } from './sewn.js'
import { Fluff, fluffy } from './fluff.js'
import { crown, under } from './hat.js'
import { FLEX, MUSCLES, lifted, flexes, flexing, pull, pulls } from './flex.js'
import { Fatness, fatness, usual, load, layer, volume, weigh, manly, leanest, fattest, STEP } from './fat.js'
import { lard } from './lard.js'
import { Skin, FATS, OVER } from './skin.js'
import { FEATURES, MIDDLE, skull, MOODS, UNITS } from './face.js'
import { Mood, hollow, drop, gaze } from './mood.js'
import { Garment } from './garment.js'
import { form } from './form.js'
import { ease, FOLDS, fold, folds, folding, filled, creased, tucked, hold, letGo } from './fold.js'
import { raise, raised } from './raise.js'

const { abs, min, max, hypot, round } = Math
const v1 = new T.Vector3(), turned = new T.Quaternion()
const clamp = (x, a, b) => min(b, max(a, x))

// Sliders from -REACH to REACH, where 0 is an average adult of that frame and 1 is far from it. A little more is allowed, to 1.5.
// The bust and the fat on the buttocks go on to 2.4, larger than with large implants, and a bust of -2 is a flat chest.
// `muscle` is for all muscles, and those in MUSCLES each add to it. Those in FATS add fat in one place, on top of `fat`.
// Those of the face are in face.js.
// `viscosity` is how thick all fat is, from runny to firm, and `skin` how tight the skin over it is, see skin.js. The bust and
// the buttocks add their own to that: `bustGel` and `seatGel`, `bustSkin` and `seatSkin`.
// `age` is in years, `fat` is a percentage of the body, and `fatAt` is where it sits, from -1 (hips and thighs) to 1 (belly).
// Both are null for what is usual at that frame and age.
// `frame` is the build of the skeleton and what is on it, from 0 (feminine) to 1 (masculine). `sex`, 'female' or 'male', is
// short for either end, and `seat` for the size of the buttocks: `glutes` under `fatSeat`. `bust` is null for what is usual: a flat chest on a masculine frame.
export const SLIDERS = ['height', 'muscle', 'neck', 'shoulders', 'chest', 'bust', 'bustWide', 'bustGel', 'bustSkin', 'bustSet', 'waist', 'belly', 'hips', 'seatWide', 'seatGel', 'seatSkin', 'torso', 'armLength', 'upperArm', 'foreArm', 'hands', 'legLength', 'thigh', 'calf', 'feet', ...MUSCLES, ...FATS, 'viscosity', 'skin', ...FEATURES]
export { usual, leanest, fattest, MUSCLES, FATS }
export const REACH = 1.2
const ends = (k) => (k === 'bust' ? [FLAT, 2.4] : [-1.5, k === 'fatSeat' ? 2.4 : 1.5])
// `uneven` is how different the left and the right breast are, as they are on most people: 0 is not at all, and below 0 the other way round.
export const DEFAULTS = { frame: 0, age: 25, fat: null, fatAt: null, ...Object.fromEntries(SLIDERS.map((s) => [s, 0])), bust: null, uneven: 0 }

/** `rounds`: how often its long edges are divided, 7 for a bare body seen from close by. Fewer are ready sooner. */
export async function loadBodies(url = new URL('./body.bin', import.meta.url), { rounds = 7 } = {}) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`The body data did not load: ${r.status} ${url}`)
  return new Bodies(await unpack(await r.arrayBuffer()), rounds)
}
/** For body data that is already in memory. */
export const readBodies = async (buffer) => new Bodies(await unpack(buffer))

// Which way the surface faces at each point: the mean of the triangles `t` around it.
function normals(t, p, n) {
  n.fill(0)
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const k of [a, b, c]) (n[k] += x), (n[k + 1] += y), (n[k + 2] += z)
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = 1 / (hypot(n[i], n[i + 1], n[i + 2]) || 1)
    n[i] *= l
    n[i + 1] *= l
    n[i + 2] *= l
  }
}

// What all bodies share: the shapes, the triangles, the weights and the movements.
class Bodies {
  constructor(buffer, rounds) {
    const { head, bytes, numbers } = open(buffer)
    const half = (this.half = head.middle + head.left), n = half + head.bones.length * 2
    this.middle = head.middle
    this.count = head.vertices
    this.bones = head.bones.map(([name, parent]) => ({ name, parent }))
    this.boneAt = Object.fromEntries(head.bones.map(([name], i) => [name, i]))
    // Only the vertices that a shape moves are kept. After the vertices of the left half come the joints.
    this.shapes = {}
    for (const [name, { at, unit }] of Object.entries(head.shapes)) {
      const v = numbers(at, n * 3), index = []
      for (let i = 0; i < n; i++) if (name === 'base' || v[i] || v[n + i] || v[2 * n + i]) index.push(i)
      const move = new Float32Array(index.length * 3)
      index.forEach((i, k) => {
        for (let a = 0; a < 3; a++) move[k * 3 + a] = v[a * n + i] * unit
      })
      this.shapes[name] = { index: Uint16Array.from(index), move }
    }
    this.lods = head.lods.map(({ at, count }) => new T.BufferAttribute(Uint16Array.from(numbers(at, count)), 1))

    const skin = new Uint8Array(this.count * 4), weight = new Uint8Array(this.count * 4), eye = new Uint8Array(this.count)
    for (let i = 0; i < this.count; i++) {
      const right = i >= half, h = right ? i - head.left : i
      eye[i] = bytes[head.eye + h]
      for (let k = 0; k < 4; k++) {
        const b = bytes[head.skinBone + h * 4 + k]
        skin[i * 4 + k] = right ? head.mirror[b] : b
        weight[i * 4 + k] = bytes[head.skinWeight + h * 4 + k]
      }
    }
    this.skinIndex = new T.BufferAttribute(skin, 4)
    this.skinWeight = new T.BufferAttribute(weight, 4, true)

    // The average figure. Clothes, hair and eyes are drawn on it, so they fit every body.
    const base = this.shapes.base.move, rest = new Float32Array(this.count * 3)
    this.#mirror(base, rest)
    let low = Infinity
    for (let i = 1; i < rest.length; i += 3) low = min(low, rest[i])
    for (let i = 1; i < rest.length; i += 3) rest[i] -= low
    this.joints = this.bones.map((_, b) => new T.Vector3().fromArray(base, (half + b) * 3).setY(base[(half + b) * 3 + 1] - low))
    this.tips = this.bones.map((_, b) => new T.Vector3().fromArray(base, (half + this.bones.length + b) * 3).setY(base[(half + this.bones.length + b) * 3 + 1] - low))
    // How far along the arm (1 is the wrist) and the leg (1 is the ankle) a vertex is, and if it is an eye.
    this.limb = new T.BufferAttribute(new Float32Array(this.count * 3), 3)
    const limb = this.limb.array, group = this.bones.map(({ name }) => (/Hand/.test(name) ? 3 : /Arm$/.test(name) ? 1 : /Leg$|Foot|Toe/.test(name) ? 2 : 0))
    const J = (n) => this.joints[this.boneAt[n]], along = (a, b) => {
      const d = J(b).clone().sub(J(a)), l = d.lengthSq()
      return (x, y, z) => ((abs(x) - J(a).x) * d.x + (y - J(a).y) * d.y + (z - J(a).z) * d.z) / l
    }
    const arm = along('LeftArm', 'LeftHand'), leg = along('LeftUpLeg', 'LeftFoot')
    this.part = new Uint8Array(this.count) // 0 trunk and head, 1 arm, 2 leg, 3 hand: where most of the weight is
    for (let i = 0; i < this.count; i++) {
      const sum = [0, 0, 0, 0], p = [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]]
      for (let k = 0; k < 4; k++) sum[group[skin[i * 4 + k]]] += weight[i * 4 + k]
      this.part[i] = sum.indexOf(max(...sum))
      limb[i * 3 + 2] = eye[i] * 2 + bytes[head.open + (i < half ? i : i - head.left)] / 255 // how open to the light, and 2 more on an eye
    }
    this.rest = new T.BufferAttribute(rest, 3)
    this.eye = eye
    this.maw = hollow(this)
    for (const i of this.maw) limb[i * 3 + 2] = 0.05 + 0.35 * ease(0.136, 0.146, rest[i * 3 + 2] + 9 * rest[i * 3] ** 2)
    this.along = (i) => {
      const p = this.rest.array.subarray(i * 3, i * 3 + 3), on = [0, 1, 2, 3].reduce((s, k) => s + (group[this.skinIndex.array[i * 4 + k]] % 2 === 1 ? this.skinWeight.array[i * 4 + k] : 0), 0)
      // The chest fades into the arm over the armpit, as the bones' hold does.
      const far = arm(...p), t = min(1, max(0, (on - 50) / 155))
      this.limb.array[i * 3] = far > 0 ? far * t * t * (3 - 2 * t) : far
      this.limb.array[i * 3 + 1] = leg(...p)
    }
    for (let i = 0; i < this.count; i++) this.along(i)
    // The neighbours of each vertex on the left half, for the cloth. A neighbour across the middle is
    // the reflection of one on this side.
    const near = Array.from({ length: half }, () => new Set()), t = this.lods[0].array
    for (let i = 0; i < t.length; i += 3) for (let e = 0; e < 3; e++) {
      const a = t[i + e], b = t[i + ((e + 1) % 3)]
      if (a < half) near[a].add(b)
      if (b < half) near[b].add(a)
    }
    this.near = near.map((s) => Uint16Array.from(s))
    shoulders(this)
    this.busts = { female: new Bust(this), male: new Bust(this, 'male') }
    this.seats = { female: new Seat(this, 'female'), male: new Seat(this, 'male') }
    this.soft = softParts(this)
    this.motions = motions(this)
    this.tapes = tapes(this)
    const flex = head.flex?.lists ? bytes.subarray(head.flex.at, head.flex.at + half * head.flex.lists) : null, up = new Float32Array(this.count * 3)
    normals(this.lods[0].array, this.rest.array, up)
    this.skin = new Skin(this, flex ?? [], head.flex?.unit ?? 0, up)
    this.shapes.front = front(this)
    this.#refine(rounds)
    this.flex = lifted(this, flex, head.flex?.unit)
  }
  // Long edges show as corners in the outline of an arm or a shoulder. Each gets a point in its middle, on the
  // curve between its ends, and then so do the edges that are still long. These points come after `count`, up
  // to `total`, and only the full mesh has them.
  #refine(rounds) {
    this.coarse = this.lods[0].array
    this.total = this.count
    this.rounds = []
    // The cleft is finest, for its round sides, then the stomach, for its muscles, and then the back.
    const cleft = (i, R = this.rest.array) => abs(R[i * 3]) < 0.08 && R[i * 3 + 1] > 0.77 && R[i * 3 + 1] < 0.99 && R[i * 3 + 2] < -0.01
    const belly = (i, R = this.rest.array) => abs(R[i * 3]) < 0.085 && R[i * 3 + 1] > 0.9 && R[i * 3 + 1] < 1.22 && R[i * 3 + 2] > 0.02
    const back = (i, R = this.rest.array) => abs(R[i * 3]) < 0.13 && R[i * 3 + 1] > 0.98 && R[i * 3 + 1] < 1.34 && R[i * 3 + 2] < -0.02
    for (const [longest, here] of [[0.0145], [0.0145], [0.0125], [0.0075, belly], [0.0095, back], [0.006, cleft], [0.005, cleft]].slice(0, rounds)) {
      const R = this.rest.array, mids = new Map(), ends = [], fine = [], from = this.total, index = this.lods[0].array
      const mid = (a, b) => {
        const key = min(a, b) * 65536 + max(a, b)
        if (!mids.has(key)) {
          const long = !(this.eye[a] && this.eye[b]) && (!here || (here(a) && here(b))) && hypot(R[a * 3] - R[b * 3], R[a * 3 + 1] - R[b * 3 + 1], R[a * 3 + 2] - R[b * 3 + 2]) > longest
          mids.set(key, long ? from + ends.length / 2 : -1)
          if (long) ends.push(a, b)
        }
        return mids.get(key)
      }
      for (let i = 0; i < index.length; i += 3) {
        let v = [index[i], index[i + 1], index[i + 2]], m = [mid(v[0], v[1]), mid(v[1], v[2]), mid(v[2], v[0])]
        const n = m.filter((k) => k >= 0).length
        // Turned so that the edge that differs from the other two comes first.
        while ((n === 1 && m[0] < 0) || (n === 2 && m[0] >= 0)) (v = [v[1], v[2], v[0]]), (m = [m[1], m[2], m[0]])
        const [a, b, c] = v, [x, y, z] = m
        if (!n) fine.push(a, b, c)
        else if (n === 1) fine.push(a, x, c, x, b, c)
        else if (n === 2) fine.push(a, b, y, a, y, z, z, y, c)
        else fine.push(a, x, z, x, b, y, z, y, c, x, y, z)
      }
      this.total += ends.length / 2
      this.rounds.push({ from, ends: Uint16Array.from(ends) })
      this.lods[0] = new T.BufferAttribute(Uint16Array.from(fine), 1)
      const grow = (a) => {
        const o = new a.array.constructor(this.total * a.itemSize)
        o.set(a.array)
        return new T.BufferAttribute(o, a.itemSize, a.normalized)
      }
      for (const k of ['rest', 'limb', 'skinIndex', 'skinWeight']) this[k] = grow(this[k])
      const L = this.limb.array, B = this.skinIndex.array, W = this.skinWeight.array, near = this.rest.array
      for (let k = 0, i = from; i < this.total; i++, k += 2) {
        const [a, b] = [ends[k], ends[k + 1]], by = new Map()
        // Halfway for now, for the next round to measure by; `finish` puts it on the curve.
        for (let c = 0; c < 3; c++) (L[i * 3 + c] = (L[a * 3 + c] + L[b * 3 + c]) / 2), (near[i * 3 + c] = (near[a * 3 + c] + near[b * 3 + c]) / 2)
        for (const v of [a, b]) for (let c = v * 4; c < v * 4 + 4; c++) if (W[c]) by.set(B[c], (by.get(B[c]) ?? 0) + W[c])
        strongest(by).forEach(([bone, w], c) => ((B[i * 4 + c] = bone), (W[i * 4 + c] = w)))
      }
    }
    this.finish(this.rest.array, new Float32Array(this.total * 3))
    for (let i = this.count; i < this.total; i++) this.along(i)
    this.lift = muscled(this)
    // The surface of a woman with all sliders in the middle: her top is cut on this, so that its edges are straight on her.
    this.her = new T.BufferAttribute(new Float32Array(this.total * 3), 3)
    this.shape(recipe(this, DEFAULTS).mix, this.her.array, ...[0, 1].map(() => this.bones.map(() => new T.Vector3())))
    this.finish(this.her.array, new Float32Array(this.total * 3))
  }
  /** Fills in the points past `count` of a surface `p`, and all of its normals `n`. */
  finish(p, n, domes = []) {
    normals(this.coarse, p, n)
    for (const [{ by, edge }, share] of domes) by.shine(n, share, edge)
    for (const { from, ends } of this.rounds) {
      // A curve that leaves both ends at right angles to their normals.
      for (let k = 0, i = from * 3; k < ends.length; k += 2, i += 3) {
        const a = ends[k] * 3, b = ends[k + 1] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2]
        const u = (x * n[a] + y * n[a + 1] + z * n[a + 2]) / 8, v = -(x * n[b] + y * n[b + 1] + z * n[b + 2]) / 8
        for (let c = 0; c < 3; c++) p[i + c] = (p[a + c] + p[b + c]) / 2 - u * n[a + c] - v * n[b + c]
        // Light falls as on the coarse surface, which is the smoothest.
        const nx = n[a] + n[b], ny = n[a + 1] + n[b + 1], nz = n[a + 2] + n[b + 2], l = 1 / (hypot(nx, ny, nz) || 1)
        ;(n[i] = nx * l), (n[i + 1] = ny * l), (n[i + 2] = nz * l)
      }
    }
  }
  // The left half, and its reflection.
  #mirror(from, to) {
    to.set(from.subarray(0, this.half * 3))
    const left = this.count - this.half
    for (let i = this.half; i < this.count; i++) {
      const j = i - left
      to[i * 3] = -from[j * 3]
      to[i * 3 + 1] = from[j * 3 + 1]
      to[i * 3 + 2] = from[j * 3 + 2]
    }
  }
  // How far forward each point there is moved, in metres.
  get mound() {
    if (this.round) return this.round
    const R = this.rest.array, all = []
    for (let i = 0; i < this.half; i++) {
      const x = R[i * 3], y = R[i * 3 + 1], v = y - 0.795, far = hypot(x / 0.056, (y - 0.842) / 0.056)
      if (R[i * 3 + 2] < 0.02 || y < 0.76 || y > 0.95) continue
      // Beside it, along the top of the thigh, runs a shallow hollow that fades out towards the hip bone.
      const beside = Math.exp(-(((x - 0.04 - 0.3 * v - 1.35 * v * v) / 0.013) ** 2)) * ease(0.77, 0.815, y) * (1 - ease(0.85, 0.94, y))
      const by = 0.0195 * (far < 1 ? (1 - far ** 3) ** 2 : 0) - 0.0055 * beside
      if (Math.abs(by) > 1e-5) all.push([i * 3, by])
    }
    return (this.round = all)
  }
  /** Adds up the shapes, by name or as they are: positions of all vertices into `out`, joints into `joints` and `tips`. Feet at 0. */
  shape(mix, out, joints, tips) {
    const w = (this.work ??= new Float32Array(this.shapes.base.move.length))
    w.set(this.shapes.base.move)
    for (const [name, amount] of mix) {
      if (!amount) continue
      const { index, move } = this.shapes[name] ?? name
      for (let k = 0, m = 0; k < index.length; k++, m += 3) {
        const i = index[k] * 3
        w[i] += move[m] * amount
        w[i + 1] += move[m + 1] * amount
        w[i + 2] += move[m + 2] * amount
      }
    }
    let low = Infinity
    for (let i = 1; i < this.half * 3; i += 3) low = min(low, w[i])
    for (let i = 1; i < w.length; i += 3) w[i] -= low
    // The front of a woman is a little rounded between the hips, not flat.
    const her = mix.find(([name]) => name === 'female')?.[1] ?? 0
    if (her) this.mound.forEach(([i, by]) => ((w[i + 2] += by * her), (w[i + 1] -= by * her * 0.25)))
    for (const [{ by, edge }, share] of domesOf(mix)) by.smooth(w, share, edge)
    this.#mirror(w, out)
    const n = this.bones.length
    for (let b = 0; b < n; b++) {
      joints[b].fromArray(w, (this.half + b) * 3)
      tips[b].fromArray(w, (this.half + n + b) * 3)
    }
  }
  /** Makes the right breast a little smaller and lower than the left one, by `much`. */
  differ(P, domes, much) {
    const left = this.count - this.half
    for (const [{ by }, share] of domes) if (by.side > 0) for (const [i, w] of by.hold) {
      // In the middle between them nothing moves, so that both sides still meet.
      const k = i * 3, m = much * share * w * ease(0.004, 0.03, this.rest.getX(i))
      P[k + 1] += 0.0025 * m, P[k + 2] += 0.002 * m
      if (i >= this.middle) (P[k + left * 3 + 1] -= 0.0055 * m), (P[k + left * 3 + 2] -= 0.004 * m), (P[k + left * 3] -= 0.0025 * m)
    }
  }
  create(settings) {
    return new Body(this, settings)
  }
  /** Loads the skeleton that Body.xray() shows. Once is enough for all bodies. */
  /**
   * Loads a garment that was made in another program on the figure of `anna.form()`: from an address, a File, or the bytes of a .glb file.
   * `on` is the figure that it was made on: the settings of a body, for a file that does not say so itself. Then `anna.putOn(garment)`.
   */
  async loadGarment(what, { on, name } = {}) {
    if (typeof what === 'string' || what instanceof URL) {
      const r = await fetch(what)
      if (!r.ok) throw new Error(`The garment did not load: ${r.status} ${what}`)
      what = await r.arrayBuffer()
    }
    return Garment.from(this, what instanceof Blob ? await what.arrayBuffer() : what, { on, name })
  }
  async loadBones(url = new URL('./bones.bin', import.meta.url)) {
    if (this.bony) return this
    const r = await fetch(url)
    if (!r.ok) throw new Error(`The bones did not load: ${r.status} ${url}`)
    return this.readBones(await r.arrayBuffer())
  }
  /** For bones that are already in memory. */
  async readBones(buffer) {
    const data = await unpack(buffer)
    this.bony ??= new Bones(data, this)
    return this
  }
  /** Loads the muscles as well, for Body.xray(). */
  async loadMuscles(url = new URL('./muscles.bin', import.meta.url), bones) {
    if (this.fleshy) return this
    const [r] = await Promise.all([fetch(url), this.loadBones(bones)])
    if (!r.ok) throw new Error(`The muscles did not load: ${r.status} ${url}`)
    return this.readMuscles(await r.arrayBuffer())
  }
  /** For muscles that are already in memory. The bones come first. */
  async readMuscles(buffer) {
    if (!this.bony) throw new Error('Muscles need bones: load those first')
    const data = await unpack(buffer)
    this.fleshy ??= new Muscles(data, this)
    return this
  }
  /** A different person each time. `spread` is how far from average they can be. */
  random(settings = {}, spread = 0.6, dice = Math.random) {
    const { sex, ...own } = settings, s = { frame: dice() < 0.5 ? 0 : 1, age: 20 + round(dice() ** 2 * 55) }
    const some = () => clamp((dice() + dice() + dice() - 1.5) / 1.5, -1, 1) * spread
    for (const k of SLIDERS) s[k] = some() * (k === 'height' ? 1.4 : MUSCLES.includes(k) || FATS.includes(k) ? 0.6 : 1)
    if (sex !== undefined) own.frame = manly(sex)
    if ((own.frame ?? s.frame) > 0.5) s.bust = null
    // Most people have more fat than the average figure here, which is slim.
    const its = usual({ ...s, ...own }), much = some()
    s.fat = round((its.fat + much * (much > 0 ? 24 : 9)) * 10) / 10
    s.fatAt = clamp(its.fatAt + some(), -1, 1)
    return new Body(this, { ...s, ...own })
  }
}

// Which shapes, and how much of each, make up these settings.
// Below the belly a woman of the source stands further forward than most: this takes it back into one line with her belly.
function front(kit) {
  const R = kit.rest.array, index = [], move = [], ease = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x))
  for (let i = 0; i < kit.half; i++) {
    const x = R[i * 3], y = R[i * 3 + 1]
    if (kit.part[i] || kit.eye[i] || R[i * 3 + 2] < 0.02 || x > 0.09) continue
    const much = 0.0115 * Math.exp(-((x / 0.042) ** 2)) * ease(0.785, 0.845, y) * (1 - ease(0.868, 0.91, y)) * ease(0.02, 0.06, R[i * 3 + 2])
    if (much > 5e-5) index.push(i), move.push(0, 0, -much)
  }
  return { index: Uint16Array.from(index), move: Float32Array.from(move) }
}
const domesOf = (mix) => mix.filter(([shape]) => shape.by) // the bust and the buttocks, see mound.js
function recipe(kit, s) {
  const male = manly(s.frame), full = { ...s, bust: bustOf(s) }, mix = [], old = clamp((s.age - 25) / 55, 0, 1)
  for (const [sex, share] of [['female', 1 - male], ['male', male]]) {
    if (!share) continue
    mix.push([sex, share], [sex + '.old', old * share])
    mix.push([`${sex}.height${s.height < 0 ? '-' : '+'}`, abs(s.height) * share])
  }
  mix.push(...(kit.fatness ??= new Fatness(kit)).of(s))
  for (const k of SLIDERS) {
    if (k + '+' in kit.shapes && !/^(bust|seat)/.test(k)) {
      const v = s[k] + (MIDDLE[k] ?? 0)
      mix.push([k + (v < 0 ? '-' : '+'), abs(v)])
    }
  }
  const over = kit.skin.shape(s, male, old), own = felt(full)
  if (over) mix.push([over, 1])
  mix.push(['front', 1 - male])
  if (male < 1) mix.push([kit.busts.female.shape(own, old), 1 - male], [kit.seats.female.shape(own, old), 1 - male])
  if (male) mix.push([kit.seats.male.shape(own, old), male])
  // A flat masculine chest is left as it is.
  if (male && full.bust > FLAT) mix.push([kit.busts.male.shape(own, old), male * ease(FLAT, -1.5, full.bust)])
  return { mix, male }
}

// The bust and the buttocks are of the same fat and skin as the rest, and more or less so of their own.
const felt = (s) => ({ ...s, ...Object.fromEntries(['bust', 'seat'].flatMap((k) => [[k + 'Gel', clamp(s[k + 'Gel'] + 0.6 * s.viscosity, -1.5, 1.5)], [k + 'Skin', clamp(s[k + 'Skin'] + 0.6 * s.skin, -1.5, 1.5)]])) })

// Where the spots are: a bone, and how far from it on the average body, in metres.
const SPOTS = {
  head: ['Head', 0, 0.25, 0], chest: ['Spine2', 0, 0.02, 0.2], back: ['Spine2', 0, 0.02, -0.2], belly: ['Spine', 0, 0, 0.2], pelvis: ['Hips', 0, -0.09, 0.2],
  leftHand: ['LeftHand', 0.07, -0.03, 0], rightHand: ['RightHand', -0.07, -0.03, 0],
}
const BARE = { thick: [], cloth: [], ends: [], bare: [], pressure: [], belt: [] } // no clothes over the shape

// The same person without fat or muscle: only what bones follow.
const LEAN = { height: 1, shoulders: 1, chest: 1, hips: 0.5, torso: 1, armLength: 1, hands: 1, legLength: 1, feet: 1 }
const lean = (s) => ({ ...DEFAULTS, frame: s.frame, age: s.age, ...Object.fromEntries(Object.entries(LEAN).map(([k, much]) => [k, s[k] * much])) })

// And with all muscle but as little fat as can be. Of thicker limbs a part is muscle, and most of a bust is fat.
// Everything about clothes and hair that says where they are, and not what they look like.
// `loosely` leaves out how firmly it holds.
const shaping = (all, loosely) => {
  const { underwear, style, suitNeck, suitBack, suitWide, suitLeg, suitFront, suitSeat, over, front, back, halter, topOn, bottomsOn, topSize, bottomSize, lining, nippleSize, nippleProjection, fabricMannequin, ties, backTies, bow, weave, softness, stretch, tightness, hair } = all
  return JSON.stringify([!!underwear, style, suitNeck, suitBack, suitWide, suitLeg, suitFront, suitSeat, over, front, back, halter, topOn, bottomsOn, topSize, bottomSize, lining, nippleSize, nippleProjection, fabricMannequin, ties, backTies, bow, weave, !loosely && [softness, stretch, tightness], OUTER.map((g) => [...Object.keys(g.sliders), ...Object.keys(g.choices ?? {})].map((k) => all[settingsOf(g)][k])), hair.style, hair.volume])
}
const firm = (s) => ({ ...s, fat: leanest(s.frame), fatAt: null, belly: min(0, s.belly), waist: min(0, s.waist), hips: s.hips * 0.4, seatWide: s.seatWide * 0.4, seatGel: 0, seatSkin: 0, bust: min(-1, bustOf(s)), bustWide: 0, bustGel: 0, bustSkin: 0, bustSet: 0, ...Object.fromEntries(['upperArm', 'foreArm', 'thigh', 'calf'].map((k) => [k, s[k] * 0.6])), ...Object.fromEntries(FATS.map((k) => [k, 0])) })

/** One person. It is a Group, so place and turn it like any other object. */
export class Body extends T.Group {
  constructor(kit, settings = {}) {
    super()
    this.kit = kit
    this.name = 'Body'
    this.settings = { ...DEFAULTS }
    this.joints = kit.bones.map(() => new T.Vector3())
    this.tips = kit.bones.map(() => new T.Vector3())
    const g = new T.BufferGeometry(), n = kit.total * 3
    this.shapeAt = new Float32Array(kit.count * 3) // the skin, without clothes
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n), 3))
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n), 3))
    for (const k of FOLDS) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n), 3))
    for (const k of FLEX) g.setAttribute(k, kit.flex[k])
    g.setAttribute('skinIndex', kit.skinIndex)
    g.setAttribute('skinWeight', kit.skinWeight)
    g.setAttribute('aRest', kit.rest)
    g.setAttribute('aHer', kit.her.clone()) // where she lies on the pattern of her top
    g.setAttribute('aLimb', kit.limb)
    g.setAttribute('aTaut', new T.BufferAttribute(new Float32Array(kit.total * 2), 2))
    g.setIndex(kit.lods[0])
    this.dress = structuredClone(DRESS)
    this.overs = {} // the clothes over the underwear that were ever on, by name
    this.mesh = new T.SkinnedMesh(g, paint(this.dress, kit))
    this.bent = { value: new T.Vector4(), raise: { value: new T.Vector3() } } // how far the skin of the left and the right hip is filled in, and evened out, and that of the shoulders
    folds(this.mesh, this.bent)
    this.sunk = sunk() // how far bones and muscles give way under the skin, see sink.js
    this.pulls = pulls() // how far each group of muscles has thickened, see flex.js
    this.strain = new T.Vector4(0, 0, 0, 0) // how hard left arm, right arm, left leg and right leg work, 0 to 1. Movements set it.
    flexes(this.mesh, this.pulls)
    this.mesh.castShadow = this.mesh.receiveShadow = true
    const bones = kit.bones.map(({ name }) => Object.assign(new T.Bone(), { name }))
    kit.bones.forEach(({ parent }, i) => (parent < 0 ? this.mesh : bones[parent]).add(bones[i]))
    this.bone = Object.fromEntries(bones.map((b) => [b.name, b]))
    // The bones of the soft parts are not children of others: soft.js puts them in place.
    const soft = kit.soft.map(({ name }) => Object.assign(new T.Bone(), { name }))
    this.skeleton = new T.Skeleton([...bones, ...soft], [...bones, ...soft].map(() => new T.Matrix4()))
    this.flesh = new Springs(this, kit.soft.map((p, i) => ({ ...p, bone: soft[i] })))
    this.through = { value: 0 } // how far skin and clothes are faded, set by xray()
    this.veils = {}
    this.worns = [] // garments from another program, see putOn()
    this.spots = {}
    this.moves = { ...MOVES }
    this.softness = 1 // how much soft parts and hair move: 0 is not at all. Set by move({ soft })
    this.clips = {} // movements in this body's own manner
    this.time = 0 // that has passed since soft parts and hair were last moved
    this.lung = 0
    this.mesh.boundingSphere = new T.Sphere()
    this.mesh.boundingBox = new T.Box3()
    this.mesh.bind(this.skeleton, new T.Matrix4())
    this.add(this.mesh)
    this.mixer = new T.AnimationMixer(this)
    this.air = 0 // how high above the ground the movement lifts the feet
    this.sway = 0 // how far to the left the hips are, in metres
    this.playing = null
    this.kept = new Map() // how bones were before they were turned on top of the movement
    const { clothes, moves, ...body } = settings
    // Dressed before the shape is made, or everything would be made twice.
    for (const k in clothes) this.dress[k] && typeof this.dress[k] === 'object' && clothes[k] ? Object.assign(this.dress[k], clothes[k]) : (this.dress[k] = clothes[k])
    this.#dressed()
    if (moves) this.move(moves)
    this.set(body)
    if (clothes) this.wear(clothes)
  }

  /**
   * Changes the body. With `{ quick: true }`, for each step of a slider, the clothes only go along with the skin, which takes a tenth
   * of the time: call it once without at the end. Settings are any of SLIDERS from -1 to 1, `frame` from 0 (feminine) to 1 (masculine), `age` in years, `fat` in
   * percent and `fatAt` from -1 to 1 (null for what is usual, as for `bust`). `sex: 'male'` is the same as `frame: 1`. `weight` was a slider once: what was made with it still
   * works, and becomes `fat`.
   */
  set(settings, { quick = false } = {}) {
    if ('weight' in settings) {
      const { weight, ...others } = settings, s = { ...this.settings, ...others }
      if (!(abs(+weight) <= 1.25)) throw new Error('"weight" went from -1 to 1. Use `fat` in percent, or fit({ weight }) for kilograms')
      settings = { fat: usual(s).fat + STEP * weight, ...others }
    }
    if ('sex' in settings) {
      const { sex, ...others } = settings
      settings = { frame: manly(sex), ...others }
    }
    if ('seat' in settings) {
      const { seat, ...others } = settings
      if (Number.isNaN(+seat)) throw new Error('"seat" must be a number')
      settings = { ...others, ...padding(2 * seat + 1.2 * (others.glutes ?? 0), others.glutes) }
    }
    for (const k in settings) {
      if (!(k in DEFAULTS)) throw new Error(`A body has no setting "${k}"`)
      const usually = k === 'fat' || k === 'fatAt' || k === 'bust'
      if (usually && (settings[k] ?? null) === null) {
        this.settings[k] = null
        continue
      }
      this.settings[k] = k === 'frame' ? clamp(+settings[k], 0, 1) : k === 'fat' ? clamp(+settings[k], 0, 60) : k === 'fatAt' ? clamp(+settings[k], -REACH, REACH) : k === 'age' ? clamp(+settings[k], 18, 90) : clamp(+settings[k], ...ends(k))
      if (Number.isNaN(this.settings[k])) throw new Error(`"${k}" must be a number`)
    }
    this.held = this.hold
    const { mix, male } = recipe(this.kit, { ...this.settings, hold: this.held })
    this.domes = domesOf(mix)
    const s = { ...this.settings, bust: bustOf(this.settings), weight: clamp(load(this.settings), -1.25, 1.25) }, u = this.mesh.material.userData.uniforms
    Object.assign(this, fatness(s)) // `fat` in percent and `fatAt`, also when they are the usual ones
    // Muscles show on a strong body with little fat over them.
    const tone = (more) => clamp(0.22 + 1.0 * s.muscle + 0.7 * more - 0.9 * max(0, s.weight) - 0.35 * min(0, s.weight), 0, 1.25) * (0.75 + 0.25 * male) * (1 - 0.4 * clamp((s.age - 40) / 45, 0, 1))
    this.tone = tone(0)
    this.tones = Object.fromEntries(MUSCLES.map((k) => [k, tone(s[k]) * (1 - 0.7 * clamp(s[OVER[k]], 0, 1))]))
    this.tones.pecs *= 1 - 0.75 * busty(s.bust) // a bust lies over them, soft and smooth
    this.manly = male
    // How much a muscle shows when it thickens: big ones more, and those under fat or of old people less.
    this.brawn = clamp(0.85 + 0.6 * s.muscle - 0.3 * max(0, s.weight), 0.3, 1.5) * (0.85 + 0.45 * male) * (1 - 0.35 * clamp((s.age - 45) / 40, 0, 1))
    this.brawny = Object.fromEntries(MUSCLES.map((k) => [k, this.brawn * (1 + 0.35 * s[k])]))
    if (u) {
      u.uMale.value = male
      u.uFat.value = max(0, s.weight)
      MUSCLES.forEach((k, i) => (u.uTone.value[i] = this.tones[k]))
    }
    const soft = felt(s)
    this.flesh.list.forEach((p) => p.half || (p.give = clamp(PART[p.name.replace(/Left|Right/, '')].give(soft), 0.04, 1.2)))
    // A bust always has a top on, and so has a flat chest on a feminine frame.
    const was = this.sort, flat = s.bust < -1.75
    this.flat = flat && male > 0.5
    this.sort = { short: male > 0.5, pouch: male > 0.5, top: !this.flat }
    if (JSON.stringify(was) !== JSON.stringify(this.sort)) this.#dressed()
    this.kit.shape(mix, this.shapeAt, this.joints, this.tips)
    if (s.uneven) this.kit.differ(this.shapeAt, this.domes, s.uneven * (1 - 0.5 * this.held))
    // While a slider moves, the clothes go along with the skin instead of being made anew, and hair on a head that stays is left as it is.
    quick &&= !!this.plain || (!!this.cloth && !!this.clothes)
    this.rough = quick // still to be made to fit
    if (!quick) this.#fit()
    this.#cover(quick)
    if (!quick || !this.#ride()) this.#sew()
    this.#others(quick)
    if (!(quick && this.locks && this.#still())) this.#hair()
    // Bones are not turned at rest, so where a bone starts is all there is to know about it.
    this.kit.bones.forEach(({ name, parent }, i) => {
      const b = this.bone[name], at = this.joints[i]
      if (parent < 0) b.position.copy(at)
      else b.position.copy(at).sub(this.joints[parent])
      this.skeleton.boneInverses[i].makeTranslation(-at.x, -at.y, -at.z)
    })
    this.tall = 0
    for (let i = 1; i < this.shapeAt.length; i += 3) this.tall = max(this.tall, this.shapeAt[i])
    this.mesh.boundingSphere.set(new T.Vector3(0, this.tall * 0.5, 0), this.tall * 0.85)
    this.mesh.boundingBox.setFromCenterAndSize(this.mesh.boundingSphere.center, new T.Vector3(1, 1, 1).multiplyScalar(this.tall * 1.7))
    this.soles = soles(this)
    this.seat = seat(this)
    this.ground()
    this.boned = this.fleshed = this.larded = false
    this.#spots()
    if (this.lard) this.lard.geometry.made = false
    this.#fade()
    return this
  }

  /**
   * Fades skin, clothes and hair to show the skeleton: 0 is not at all, 1 is only bones. First `await bodies.loadBones()`.
   * With { muscles: true } the muscles are on them; for these `await bodies.loadMuscles()`. With
   * { fat: true } the fat under the skin is seen as well, more solid the thicker it is.
   */
  xray(amount, { muscles = false, fat = false } = {}) {
    if (!Number.isFinite(+amount)) throw new Error('xray() needs a number from 0 to 1')
    if (amount > 0 && !this.kit.bony) throw new Error('The bones are not loaded: await bodies.loadBones() first')
    if (amount > 0 && muscles && !this.kit.fleshy) throw new Error('The muscles are not loaded: await bodies.loadMuscles() first')
    this.through.value = clamp(+amount, 0, 1)
    this.meaty = !!muscles
    this.fatty = !!fat
    this.#fade()
    return this
  }
  // Bones are only made, and only follow the sliders, while they can be seen.
  #fade() {
    const much = this.through.value, gone = much >= 1
    if (this.ties || this.cords || this.skirt) this.#hung()
    this.#fluff()
    for (const m of this.worns) m.userData.fade(much)
    if ((!much && !this.bones) || !this.locks) return
    if (much && !this.boned) this.#bones()
    if (much && this.meaty && !this.fleshed) this.#muscles()
    this.bones.visible = much > 0
    this.bones.castShadow = gone
    if (much && this.fatty) this.#lard()
    this.lard?.children.forEach((m) => (m.visible = much > 0 && this.fatty))
    if (this.muscles) (this.muscles.visible = much > 0 && this.meaty), (this.muscles.castShadow = gone)
    for (const [k, mesh] of Object.entries({ mesh: this.mesh, clothes: this.clothes, ...this.overs })) {
      if (!mesh) continue
      if (much) fading(mesh.material, this.through)
      if (mesh.material.userData.fades) solid(mesh.material, !much)
      const v = (this.veils[k] ??= this.add(veil(mesh, this.bent, this.pulls)).children.at(-1))
      v.geometry = mesh.geometry
      if (!v.skeleton) v.bind(mesh.skeleton, mesh.bindMatrix)
      const place = OUTER.findIndex((g) => g.name === k) + 1
      const off = k === 'clothes' && this.dress.underwear && !this.worn.top && !this.worn.bottom
      mesh.renderOrder = (much ? 2 : 0) + place / 10
      mesh.visible = !gone && !off && (!place || this.outer.some((o) => o.garment.name === k)) && (k === 'mesh' || (!this.plain && this.mesh.geometry.index !== this.kit.lods[2]))
      v.visible = mesh.visible && much > 0
    }
    if (much) thinning(this.locks.material, this.through)
    this.locks.visible = much < 0.5
    if (this.ties || this.cords) this.#hung()
  }
  #bones() {
    const { kit } = this, all = kit.bony
    if (!this.bones) this.add((this.bones = all.mesh(this)))
    const bare = (kit.bare ??= { shapeAt: new Float32Array(kit.count * 3), normal: new Float32Array(kit.count * 3), joints: this.joints.map(() => new T.Vector3()), tips: this.tips.map(() => new T.Vector3()) })
    kit.shape(recipe(kit, lean(this.settings)).mix, bare.shapeAt, bare.joints, bare.tips)
    normals(kit.coarse, this.shapeAt, bare.normal)
    const { position } = this.bones.geometry.attributes
    this.bow = all.bend({ lean: bare.shapeAt, joints: this.joints, tips: this.tips })
    all.shape(position.array, { bend: this.bow, skin: this.shapeAt, normal: bare.normal, female: 1 - this.manly, face: skull(kit, this.settings) })
    const open = this.mood?.of('open')
    if (open) all.jaw(position.array, drop(open, this.joints[kit.boneAt.Head].clone().sub(kit.joints[kit.boneAt.Head])))
    position.needsUpdate = true
    this.boned = true
  }
  #muscles() {
    const { kit } = this, all = kit.fleshy, { normal: up } = kit.bare
    if (!this.muscles) this.add((this.muscles = all.mesh(this)))
    normals(kit.coarse, this.shapeAt, up)
    const { position, normal } = this.muscles.geometry.attributes
    all.shape(position.array, normal.array, { joints: this.joints, skin: this.#under(up), normal: up, bend: this.bow, fat: this.padded, manly: this.manly, settings: this.settings })
    const { aRaise } = this.muscles.geometry.attributes
    all.raise(aRaise.array, this.mesh.geometry.attributes.aFold.array)
    position.needsUpdate = normal.needsUpdate = aRaise.needsUpdate = true
    this.fleshed = true
  }

  /** How thick the fat under the skin is, in metres, at each point of `shapeAt`. It is only worked out when asked for. */
  get padded() {
    if (this.larded) return this.thick
    const { kit, settings: s } = this, bare = kit.firm ??= { at: new Float32Array(kit.count * 3), up: new Float32Array(kit.count * 3), joints: this.joints.map(() => new T.Vector3()), tips: this.tips.map(() => new T.Vector3()) }
    kit.shape(recipe(kit, firm(s)).mix, bare.at, bare.joints, bare.tips)
    normals(kit.coarse, this.shapeAt, bare.up)
    this.thick ??= new Float32Array(kit.count)
    layer(kit, this.thick, { skin: this.shapeAt, normal: bare.up, joints: this.joints, lean: bare.at, from: bare.joints, kilos: max(0, this.weigh().fat + 0.92 * kit.skin.litres(s, this.shapeAt)), male: this.manly, fat: this.fat, fatAt: this.fatAt })
    this.larded = true
    return this.thick
  }
  /** What the body weighs, in kilograms: { all, fat, lean }. An estimate from its volume. */
  weigh() {
    const all = weigh(volume(this.kit.coarse, this.shapeAt), this.tall, this.fat), fat = (all * this.fat) / 100
    return { all, fat, lean: all - fat }
  }
  // The surface that what is inside has to stay under, `less` metres further in: that of the skin as it is seen, with the
  // hollows between its muscles and where elastic presses it.
  #under(up, less = 0) {
    const at = (this.kit.beneath ??= new Float32Array(this.kit.count * 3)), { shapeAt: P, dip } = this
    for (let i = 0; i < dip.length; i++) for (let c = i * 3; c < i * 3 + 3; c++) at[c] = P[c] + up[c] * (dip[i] - less)
    return at
  }
  #lard() {
    if (!this.lard) this.add((this.lard = lard(this)))
    const g = this.lard.geometry
    if (g.made && this.larded) return
    const thick = this.padded, { position, normal, aThick } = g.attributes
    // Just under the skin. Muscles that thicken lift both the same way.
    normal.array.set(this.mesh.geometry.attributes.normal.array.subarray(0, normal.array.length))
    aThick.array.set(thick)
    position.array.set(this.#under(normal.array, 0.001))
    position.needsUpdate = normal.needsUpdate = aThick.needsUpdate = true
    g.made = true
  }

  // Normals of the skin, and then clothes and hair that stand off it a little.
  #cover(quick) {
    const p = this.shapeAt, g = this.mesh.geometry, n = g.attributes.normal.array, out = g.attributes.position.array
    if (this.mesh.material.userData.uniforms) this.mesh.material.userData.uniforms.uPlain.value = this.plain ? 1 + !!this.tense : +this.dress.fabricMannequin
    if (this.plain && this.tense) this.#strain()
    normals(this.kit.coarse, p, n)
    const { thick, cloth, ends, bare, pressure, belt } = this.plain ? BARE : (this.cloth ??= cover(this.dress, this.kit, this.sort, this.laid.array)), { half, count, near } = this.kit, left = count - half
    for (let i = 0, k = 0; k < count; i += 3, k++) {
      for (let a = i; a < i + 3; a++) out[a] = p[a] + n[a] * (thick[k] ?? 0)
    }
    // Cloth is pulled tight: it spans hollows, but never goes into the skin.
    for (let round = 0; round < 24; round++)
      for (const k of cloth) {
        let x = 0, y = 0, z = 0
        const list = near[k], i = k * 3
        for (const j of list) (x += out[j * 3]), (y += out[j * 3 + 1]), (z += out[j * 3 + 2])
        const m = 1 / list.length, d = max(thick[k], min(0.03, (x * m - p[i]) * n[i] + (y * m - p[i + 1]) * n[i + 1] + (z * m - p[i + 2]) * n[i + 2]) * ends[k])
        for (let a = i; a < i + 3; a++) out[a] = p[a] + n[a] * d
        if (k >= this.kit.middle) for (let a = i + left * 3; a < (k + left) * 3 + 3; a++) out[a] = p[a] + n[a] * d
      }
    // Press the fitted surface in before subdivision. Measurements still use shapeAt.
    if (!quick || !this.pressed) {
      const give = (1 + 0.35 * clamp(load(this.settings), -1.25, 1.25) - 0.15 * this.tone) * (0.35 + 1.3 * this.dress.tightness), press = (this.pressed ??= new Float32Array(count)).fill(0)
      // The strings take the shortest way over this body, and press in along it.
      const wear = this.worn
      this.ways = belt.length && this.mesh.geometry.index !== this.kit.lods[2] ? this.#routes(cut(this.kit, this.mesh.geometry.index.array, wear), p, n) : null
      if (this.ways) for (const i of belt) {
        const k = i * 3, neck = p[k + 1] > this.joints[this.kit.boneAt.Spine2].y, way = this.ways.found[(neck ? 'halter' : 'hip') + (p[k] < 0 ? -1 : 1)]
        if (!way) continue
        let near = 1
        for (const q of way.at) near = min(near, (q.x - p[k]) ** 2 + (q.y - p[k + 1]) ** 2 + (q.z - p[k + 2]) ** 2)
        press[i] += max(0, (neck ? 0.002 : 0.005) * give * (1 - ease(0.007, 0.032, Math.sqrt(near))))
      }
      for (let k = 0; k < pressure.length; k += 2) press[pressure[k] / 3] += pressure[k + 1] * give
    }
    for (let i = 0, k = 0; i < count; i++, k += 3) {
      const depth = this.pressed[i]
      if (depth) (out[k] -= n[k] * depth), (out[k + 1] -= n[k + 1] * depth), (out[k + 2] -= n[k + 2] * depth)
    }
    // Light falls on the cloth, not on the skin under it.
    this.kit.finish(out, n, this.domes)
    // The muscles stand out from it. The light on them is the shader's, which knows their slopes exactly.
    const m = this.manly
    for (const { muscle, index, her, his } of this.kit.lift) for (let k = 0; k < index.length; k++) {
      const v = index[k], i = v * 3, h = (her[k] + (his[k] - her[k]) * m) * this.tones[muscle] * (bare[v] ?? 1)
      for (let a = 0; a < 3; a++) out[i + a] += n[i + a] * h
    }
    // Displace the finished surface so the profile follows the chest in every pose.
    // Covered figures have their own cloth relief, and measurements use shapeAt.
    if (!this.plain && !this.dress.fabricMannequin && this.flat && !this.worn.top) {
      const { width, height } = nippleProfile(this.dress.nippleSize, this.dress.nippleProjection), rest = this.kit.rest.array
      for (let i = 0; i < rest.length; i += 3) {
        const y = rest[i + 1] - NIPPLE_Y
        if (abs(y) > 0.04 || rest[i + 2] <= 0.1) continue
        const x = abs(rest[i]) - NIPPLE_X
        if (abs(x) > 0.04) continue
        const lift = height * Math.exp(-(x * x + y * y) / (width * width))
        for (let j = i; j < i + 3; j++) out[j] += n[j] * lift
      }
    }
    // How far in it goes from the smooth surface. Between two points it may go in further than at either.
    const dip = (this.dip ??= new Float32Array(count)), deep = (v, a, b) => ((out[v] - (p[a] + p[b]) / 2) * (n[a] + n[b]) + (out[v + 1] - (p[a + 1] + p[b + 1]) / 2) * (n[a + 1] + n[b + 1]) + (out[v + 2] - (p[a + 2] + p[b + 2]) / 2) * (n[a + 2] + n[b + 2])) / 2
    for (let i = 0; i < count; i++) dip[i] = min(0, deep(i * 3, i * 3, i * 3))
    const { from, ends: sides } = this.kit.rounds[0]
    for (let k = 0; k < sides.length; k += 2) {
      const a = sides[k], b = sides[k + 1], d = deep((from + k / 2) * 3, a * 3, b * 3)
      if (d < dip[a]) dip[a] = d
      if (d < dip[b]) dip[b] = d
    }
    this.fleshed = false
    if (this.lard) this.lard.geometry.made = false
    const bends = Object.fromEntries(FOLDS.map((k) => [k, g.attributes[k].array]))
    fold(this.kit, out, n, this.joints, bends)
    raise(this.kit, out, n, this.joints, bends)
    for (const k of ['position', 'normal', ...FOLDS]) g.attributes[k].needsUpdate = true
    this.mood?.keep()
  }
  // Whether the head and the neck are where the hair was made for.
  #still() {
    const { boneAt } = this.kit
    return ['Head', 'Neck'].every((name, i) => this.combed?.[i].distanceTo(this.joints[boneAt[name]]) < 1e-5) && FEATURES.every((k, i) => this.combed[2][i] === this.settings[k])
  }
  // Hair and lashes. Closest to the head, hair is part of the skin mesh.
  #hair() {
    const { style, colour } = this.dress.hair, geometry = hair(this, style ?? (this.sort.short ? 'short' : 'long'), this.sort.short)
    // A hat lies on it.
    const on = this.outer.find((o) => o.garment.name === 'hat')
    if (on) {
      const { position, aLock } = geometry.attributes
      under(crown(this.kit, this.mesh.geometry.attributes.position.array, this.dress.hat), position.array, (i) => aLock.array[i * 4 + 3] > 2.5)
    }
    this.combed = [...['Head', 'Neck'].map((name) => this.joints[this.kit.boneAt[name]].clone()), FEATURES.map((k) => this.settings[k])]
    this.locks?.geometry.dispose()
    if (!this.locks) {
      this.locks = new T.SkinnedMesh(geometry, hairMaterial())
      this.locks.name = 'Hair'
      this.locks.castShadow = this.locks.receiveShadow = true
      this.locks.boundingSphere = this.mesh.boundingSphere
      this.add(this.locks)
    }
    this.locks.geometry = geometry
    this.mood?.lashes()
    this.#loose()
    // Hair has a skeleton of its own, of pieces that swing.
    const bones = geometry.userData.pieces.map(() => new T.Bone())
    if (this.locks.skeleton) this.locks.skeleton.dispose()
    this.locks.bind(new T.Skeleton(bones, bones.map(() => new T.Matrix4())), new T.Matrix4())
    this.swing = new Springs(this, geometry.userData.pieces.map((p, i) => ({ ...p, bone: bones[i] })))
    this.locks.material.color.set(colour)
  }
  // From far away the loose locks cannot be told apart.
  #loose() {
    const g = this.locks.geometry
    g.setDrawRange(0, this.mesh.geometry.index === this.kit.lods[2] ? g.userData.solid : Infinity)
  }
  // The clothes: a mesh of their own, on the same skeleton. From far away only their colours are left.
  #routes(made, P, N) {
    return { made, found: made.strings ? routes(this.kit, made, P, N) : {} }
  }
  // Moves the clothes as far as the skin under them has moved since they were made. False if they have to be made anew.
  #ride() {
    const { index, attributes } = this.mesh.geometry, base = this.sewn, g = this.clothes?.geometry
    if (this.plain || index === this.kit.lods[2]) return true
    if (!base || base.g !== g || base.index !== index) return false
    const { made, fitted, runs } = g.userData, P = attributes.position.array, N = attributes.normal.array, by = (base.by ??= new Float32Array(P.length)), turn = (base.turn ??= new Float32Array(N.length))
    for (let i = 0; i < P.length; i++) (by[i] = P[i] - base.P[i]), (turn[i] = N[i] - base.N[i])
    ride(made, base, by, turn, fitted, g.attributes)
    for (const [name, { visible, geometry }] of Object.entries(this.overs)) if (visible && base.overs[name]) ride(geometry.userData.made, base.overs[name], by, turn, geometry.userData.fitted, geometry.attributes)
    for (const wear of this.outer) if (wear.garment.made) this.#made(wear, this.raised)
    for (const name in runs) runs[name].forEach((p, j) => {
      p.copy(base.runs[name][j])
      for (const [i, w] of this.ways.found[name].by[j]) p.x += by[i * 3] * w, (p.y += by[i * 3 + 1] * w), (p.z += by[i * 3 + 2] * w)
    })
    return true
  }
  #sew() {
    const { index, attributes } = this.mesh.geometry, worn = index !== this.kit.lods[2], u = this.mesh.material.userData.uniforms, wear = this.worn, noCloth = !!this.dress.underwear && !wear.top && !wear.bottom
    if (u) u.uWorn.value = +worn
    if (this.clothes) this.clothes.visible = worn && !this.plain && !noCloth
    if (!worn || this.plain) for (const mesh of [...Object.values(this.overs), this.skirt?.mesh]) if (mesh) mesh.visible = false
    if (!worn || this.plain) return
    // A bikini with both pieces taken off leaves no cloth, and no cords or ties.
    if (noCloth) {
      for (const mesh of this.cords ?? []) if (mesh) mesh.userData.list = []
      for (const mesh of Object.values(this.ties ?? {})) mesh.visible = false
      if (this.cords || this.ties) this.#hung()
      if (this.outer.length && this.clothes) this.#over()
      return
    }
    // At another level of detail the strings have other points.
    const made = cut(this.kit, index.array, wear)
    if (this.ways && this.ways.made !== made) this.ways = this.#routes(made, this.shapeAt, attributes.normal.array)
    const g = sew(made, attributes.position.array, attributes.normal.array, this.clothes?.geometry, +(this.dress.front ? this.dress.front === 'pouch' : this.sort.pouch), attributes, made.strings && this.ways && { kit: this.kit, routes: this.ways.found }, this.dress.underwear ? this.dress : {})
    if (!this.clothes) {
      this.clothes = this.#cloth(g, fabric(), 'Clothes')
    }
    this.clothes.geometry = g
    this.clothes.material.userData.dress?.(this.dress, wear)
    this.clothes.castShadow = !this.clothes.material.userData.sheer
    this.#cords(made)
    this.#tie(g)
    // What #ride() starts from.
    const { fitted, runs = {} } = g.userData, keep = this.sewn?.at.length === fitted.length ? this.sewn : { at: new Float32Array(fitted.length), up: new Float32Array(fitted.length), P: new Float32Array(attributes.position.array.length), N: new Float32Array(attributes.normal.array.length) }
    keep.at.set(fitted), keep.up.set(g.attributes.normal.array), keep.P.set(attributes.position.array), keep.N.set(attributes.normal.array)
    this.sewn = Object.assign(keep, { g, index, runs: Object.fromEntries(Object.entries(runs).map(([name, line]) => [name, line.map((p) => p.clone())])) })
    this.#over()
  }
  #cloth(g, material, name) {
    const mesh = Object.assign(new T.SkinnedMesh(g, material), { name, castShadow: true, receiveShadow: true })
    folds(mesh, this.bent)
    flexes(mesh, this.pulls)
    mesh.boundingSphere = this.mesh.boundingSphere
    mesh.bind(this.skeleton, new T.Matrix4())
    this.add(mesh)
    return mesh
  }
  // What goes over the underwear, one garment after the other, each as high as those under it stand there.
  #over() {
    const { index, attributes } = this.mesh.geometry, P = attributes.position.array, N = attributes.normal.array, worn = this.outer
    for (const name in this.overs) this.overs[name].visible = worn.some((o) => o.garment.name === name)
    if (this.skirt) this.skirt.mesh.visible = worn.some((o) => o.garment.skirt)
    if (!worn.length) return
    const pouch = +(this.dress.front ? this.dress.front === 'pouch' : this.sort.pouch), raise = beneath(this.kit, this.clothes.geometry, this.ways, P, N)
    this.sewn.overs = {}
    for (const wear of worn) {
      const { garment, piece, cloth } = wear, { name } = garment, under = garment.skirt && raise.slice()
      if (garment.made) {
        this.#made(wear, raise)
        continue
      }
      const g = sew(cut(this.kit, index.array, wear), P, N, this.overs[name]?.geometry, garment.room ? pouch : 0, attributes, null, { raise })
      const mesh = (this.overs[name] ??= this.#cloth(g, fabric({ over: OUTER.indexOf(garment) + 1 }), garment.label))
      mesh.geometry = g
      mesh.visible = true
      mesh.material.userData.dress?.(this.dress, wear, cloth)
      mesh.castShadow = cloth.opacity > 0.6
      this.sewn.overs[name] = { at: g.userData.fitted.slice(), up: g.attributes.normal.array.slice() }
      level(this.kit, raise)
      if (garment.skirt) this.#skirt(wear, under)
    }
  }
  // One that has a shape of its own.
  #made(wear, raise) {
    const { garment, piece, cloth } = wear, { name } = garment, { position, normal } = this.mesh.geometry.attributes
    const g = garment.made({ kit: this.kit, P: position.array, N: normal.array, raise }, piece, this.dress[settingsOf(garment)]), mesh = (this.overs[name] ??= this.#cloth(g, fabric({ over: OUTER.indexOf(garment) + 1 }), garment.label))
    if (mesh.geometry !== g) mesh.geometry.dispose()
    mesh.geometry = g
    mesh.visible = true
    mesh.castShadow = cloth.opacity > 0.6
    mesh.material.userData.dress?.(this.dress, wear, cloth)
    this.raised = raise
  }
  // Fluff on what is made of wool.
  #fluff() {
    this.fluffs ??= {}
    const seen = !this.plain && this.mesh.geometry.index !== this.kit.lods[2] && !this.through.value, worn = this.outer
    for (const k of new Set([...Object.keys(this.fluffs), ...worn.map((o) => o.garment.name)])) {
      const wear = worn.find((o) => o.garment.name === k), all = wear && this.dress[settingsOf(wear.garment)], long = wear ? fluffy(wear.cloth) : 0, bobble = !!wear?.garment.made && all.bobble > 0.02
      for (const hangs of [false, true]) {
        const of = hangs ? wear?.garment.skirt && this.skirt?.mesh : this.overs[k], id = k + (hangs ? ' skirt' : '')
        let one = this.fluffs[id]
        if (!of || !seen || !of.visible || (long < 0.0003 && !bobble)) {
          if (one) one.mesh.visible = false
          continue
        }
        if (!one) {
          const material = fabric({ over: OUTER.indexOf(wear.garment) + 1, fluff: true })
          if (of.isSkinnedMesh) flexing(folding(material, this.bent), this.pulls)
          this.add((one = this.fluffs[id] = new Fluff(of, material)).mesh)
        }
        one.mesh.material.userData.dress(this.dress, wear, wear.cloth)
        one.fit(long, bobble, this.mesh.geometry.index !== this.kit.lods[0])
        one.mesh.visible = one.on
      }
    }
  }
  #skirt({ garment, piece, set, seam, cloth, ...wear }, raise) {
    const how = garment.sewn?.(this.dress), end = set[slots(piece)[1]], to = garment.name + seam.toFixed(4) + end.toFixed(4) + JSON.stringify(how ?? ''), was = this.skirt, all = this.dress[settingsOf(garment)]
    if (was?.to !== to) {
      was?.rings.dispose()
      const rings = new (garment.split ? Legs : garment.hangs ? Drape : Skirt)(this.kit, seam, end, garment.waistband && set[slots(piece)[0]], how).of(piece), mesh = was?.mesh ?? Object.assign(new T.Mesh(rings.geometry, fabric({ over: OUTER.indexOf(garment) + 1 })), { name: 'Skirt', castShadow: true, receiveShadow: true, frustumCulled: false })
      if (!was) this.add(mesh)
      mesh.geometry = rings.geometry
      mesh.boundingSphere = this.mesh.boundingSphere
      this.skirt = { rings, mesh, to }
    }
    this.skirt.rings.over(raise, garment.stands(0.05, 0) + 0.0016)
    if (garment.hangs) this.skirt.rings.fit({ at: this.shapeAt, long: this.joints[this.kit.boneAt.LeftUpLeg].y / this.kit.joints[this.kit.boneAt.LeftUpLeg].y }, { flare: all.flare, soft: cloth.softness * (garment.stiff ? 0 : how?.pleats ? 0.3 : 1), weight: cloth.weight, spread: garment.spread?.(this.dress) })
    if (garment.hangs && was?.rings !== this.skirt.rings && was?.rings instanceof Drape) this.skirt.rings.take(was.rings)
    this.skirt.mesh.visible = true
    this.skirt.mesh.renderOrder = OUTER.indexOf(garment) / 10 + 0.15
    this.skirt.mesh.castShadow = cloth.opacity > 0.6
    this.skirt.mesh.material.userData.dress?.(this.dress, { ...wear, set }, cloth)
    const { cell } = this.skirt.rings.sewn ?? {}
    this.skirt.mesh.material.userData.uniforms.uQuilt.value.set(...(cell ? [...cell, Object.keys(QUILTS).indexOf(how.quilt)] : [0, 0, 0]))
  }
  // The straps, as one mesh for the top and one for the bottom, in the colour of the trim.
  #cords(made) {
    const names = new Set(made.strings?.map((s) => s.name))
    chains(names).forEach((list, i) => {
      // And one along each edge of the cloth.
      list.push(...(made.bind ?? []).filter((b) => b.top === !i).map((b) => [b.name]))
      if (!list.length && !this.cords?.[i]) return
      const mesh = ((this.cords ??= [])[i] ??= this.add(cords()).children.at(-1))
      mesh.userData.list = list
      mesh.userData.hem = 0.0021 + 0.002 * cloths(this.dress)[i].trimWidth
      this.#trim(mesh.material, cloths(this.dress)[i])
    })
  }
  #trim(material, { trim, trimShine }) {
    const [roughness, specularIntensity, sheenRoughness, sheen] = finish(trimShine)
    Object.assign(material, { roughness, specularIntensity, sheen, sheenRoughness })
    material.sheenColor.set(trim).lerp(new T.Color('#d8ddff'), 0.22)
    material.color.set(trim)
  }
  // Bows or rings on the strings: at the hips, and behind the back and the neck.
  #tie(g) {
    const { ties, backTies, underwear, bow } = this.dress, hidden = new Set(this.outer.flatMap((o) => o.garment.covers)), { made, fitted } = g.userData, ways = this.ways?.found, P = this.shapeAt
    delete g.userData.knots
    for (const name of ['hip1', 'hip-1', 'band', 'neck']) {
      const hip = name[0] === 'h', side = name === 'hip1' ? 1 : -1, kind = hip ? ties : backTies
      this.ties?.[name]?.geometry.dispose()
      const pins = made.strings?.find((s) => s.name === name)?.samples
      // Under other clothes there is no room for them.
      if (!underwear || kind === 'none' || hidden.has(hip ? 'hips' : name) || !(hip ? ways?.[name] : pins)) {
        if (this.ties?.[name]) this.ties[name].visible = false
        continue
      }
      let j, at, normal
      if (hip) {
        // The point of the string that is furthest out.
        const way = ways[name]
        j = way.at.reduce((best, p, k) => (p.x * side > way.at[best].x * side ? k : best), 1)
        at = way.at[j].clone(), normal = way.up[j].clone()
      } else {
        // Its middle.
        j = pins.length >> 1
        const { i } = pins[j][0]
        at = new T.Vector3().fromArray(fitted, i * 3).setX(0), normal = new T.Vector3().fromBufferAttribute(g.attributes.normal, i).setX(0).normalize()
      }
      const mesh = ((this.ties ??= {})[name] ??= this.add(Object.assign(cords(), { name: 'Tie' })).children.at(-1))
      mesh.geometry = tie(kind, ground(this.kit, P, at, normal), bow)
      this.#trim(mesh.material, cloths(this.dress)[+hip])
      ;(g.userData.knots ??= {})[name] = { j, at, normal }
      if (hip) {
        // The skin that its ends may come to lie on when the leg is lifted.
        const near = [], p = new T.Vector3()
        for (let i = 0; i < this.kit.count; i++) if (this.kit.part[i] !== 1 && this.kit.part[i] !== 3 && P[i * 3] * side > 0.06 && p.fromArray(P, i * 3).distanceTo(at) < 0.36) near.push(i)
        mesh.userData.near = near.map((i) => [i, new T.Vector3()])
      }
      hang(mesh, g.userData.knots[name])
    }
  }
  // They are seen with the clothes, and fade with them.
  #hung(dt = 0) {
    if (this.skirt) {
      const { mesh } = this.skirt, seen = 1 - this.through.value
      mesh.visible = !!this.clothes?.visible && seen > 0.02 && this.outer.some((o) => o.garment.skirt)
      const clear = seen < 1 || !!mesh.material.userData.sheer
      if (mesh.material.transparent !== clear) (mesh.material.transparent = clear), (mesh.material.needsUpdate = true)
      mesh.material.opacity = seen
    }
    for (const mesh of this.cords ?? []) {
      if (!mesh) continue
      const lines = this.clothes?.geometry.userData.lines, seen = 1 - this.through.value
      mesh.visible = !!mesh.userData.list.length && !!lines && this.clothes.visible && seen > 0.02
      if (!mesh.visible) continue
      if (mesh.material.transparent !== seen < 1) (mesh.material.transparent = seen < 1), (mesh.material.needsUpdate = true)
      mesh.material.opacity = seen
      string(mesh, mesh.userData.list, lines, mesh.userData.hem)
      mesh.geometry.boundingSphere = this.mesh.boundingSphere
    }
    if (this.clothes?.visible && this.cords) join(this.clothes, this.cords.filter((c) => c?.visible))
    for (const name in this.ties ?? {}) {
      const mesh = this.ties[name], knot = this.clothes?.geometry.userData.knots?.[name], seen = 1 - this.through.value
      mesh.visible = !!knot && !knot.under && this.clothes.visible && seen > 0.2
      if (!mesh.visible) continue
      if (mesh.material.transparent !== seen < 1) (mesh.material.transparent = seen < 1), (mesh.material.needsUpdate = true)
      mesh.material.opacity = seen
      const turn = name[0] !== 'h' ? 0 : abs(this.bone[(name === 'hip1' ? 'Left' : 'Right') + 'UpLeg'].rotation.x), skin = turn > 0.5 && mesh.userData.near
      hang(mesh, knot, min(1, turn / 1.2), dt, skin && skin.map(([i, p]) => this.mesh.getVertexPosition(i, p)))
      mesh.updateWorldMatrix(false, false)
    }
  }
  // How taut the skin over the bust and the buttocks is, for each point of the mesh.
  #strain() {
    const a = this.mesh.geometry.attributes.aTaut, { kit } = this, left = kit.count - kit.half
    a.array.fill(0)
    for (let c = 0; c < 2; c++) {
      for (const [{ by, taut }, share] of this.domes) by.spread.forEach((i, k) => {
        const much = taut[k * 2 + 1] * share
        if (much > a.array[i * 2 + 1] || (c && much)) a.array[i * 2 + c] = c ? much : taut[k * 2]
        if (i >= kit.middle) a.array[(i + left) * 2 + c] = a.array[i * 2 + c]
      })
      for (const { from, ends } of kit.rounds) for (let e = 0; e < ends.length; e += 2) a.array[from * 2 + e + c] = (a.array[ends[e] * 2 + c] + a.array[ends[e + 1] * 2 + c]) / 2
    }
    a.needsUpdate = true
  }
  /** Shows only the shape: all of the body in one matt grey, in a bodysuit that is as thin as paint, and without its other clothes.
   * With `tension` the colours tell how taut the skin over the bust and the buttocks is: blue is slack, red is taut. */
  mannequin(on = true, { tension = false } = {}) {
    this.plain = !!on
    this.tense = !!tension
    if (this.hold !== this.held) this.set({})
    this.mesh.receiveShadow = !on // the edge of a shadow looks like an edge of the body
    this.#cover()
    this.#sew()
    this.#fade()
    return this
  }
  /** Wears a garment from another program, over the underwear: bodies.loadGarment() makes one. Several can be worn at once. */
  putOn(garment) {
    if (this.worns.some((m) => m.userData.garment === garment)) return this
    const mesh = garment.mesh(this)
    this.worns.push(mesh)
    this.add(mesh)
    garment.fit(mesh, this)
    this.#fade()
    return this
  }
  /** Takes off what putOn() put on. */
  takeOff(garment) {
    this.worns = this.worns.filter((m) => m.userData.garment !== garment || (m.removeFromParent(), m.geometry.dispose(), [m.material].flat().forEach((one) => one.dispose()), false))
    return this
  }
  #others(quick) {
    for (const m of this.worns) m.userData.garment.fit(m, this, quick)
  }
  /** This figure as a .glb file, in bytes, to make clothes on in Blender or another program. With `moves`, the names of the movements to go with it. */
  form(options) {
    return form(this, options)
  }
  /** Clothes and colours, any part of DRESS in paint.js: wear({ skin: '#8d5a3b', top: { colour: 'navy', sleeve: 1 } }) */
  wear(clothes, { quick = false } = {}) {
    const was = shaping(this.dress), kind = shaping(this.dress, true)
    for (const k in clothes) {
      if (!(k in this.dress)) throw new Error(`A body cannot wear "${k}"`)
      if (Array.isArray(this.dress[k])) this.dress[k] = [...clothes[k]]
      else if (this.dress[k] && typeof this.dress[k] === 'object') Object.assign(this.dress[k], clothes[k])
      else this.dress[k] = clothes[k]
    }
    // Only other colours and other light on them: everything stays where it is. A top that only holds more or less moves with the bust,
    // for each step of a slider.
    const same = was === shaping(this.dress), held = !same && kind === shaping(this.dress, true)
    if (this.locks && ((same && !this.rough) || (quick && (same || held)))) {
      this.mesh.material.userData.dress?.(this.dress, this.sort)
      this.clothes?.material.userData.dress?.(this.dress, this.worn)
      for (const wear of this.outer) for (const mesh of [this.overs[wear.garment.name], wear.garment.skirt && this.skirt?.mesh]) if (mesh) {
        mesh.material.userData.dress?.(this.dress, wear, wear.cloth)
        // Cloth that lets light through has no dark shadow.
        mesh.castShadow = wear.cloth.opacity > 0.6
      }
      this.skirt?.rings.feel?.({ soft: this.outer.find((o) => o.garment.hangs)?.cloth.softness, weight: this.outer.find((o) => o.garment.hangs)?.cloth.weight })
      const g = this.clothes?.geometry
      if (g && this.cords) this.#cords(g.userData.made)
      for (const [name, tie] of Object.entries(this.ties ?? {})) this.#trim(tie.material, cloths(this.dress)[+(name[0] === 'h')])
      this.locks.material.color.set(this.dress.hair.colour)
      if (held) this.set({}, { quick })
      else this.#fade()
      return this
    }
    this.#dressed()
    // Another top may give the bust another shape.
    if (this.held !== undefined && this.hold !== this.held) this.set({})
    else (this.rough = false), this.#fit(), this.#cover(), this.#sew(), this.#hair(), this.#fade()
    return this
  }
  /** How firmly a bikini top holds the bust, from 0 to 1. The shape alone is shown without it. */
  get hold() {
    return this.plain || !this.dress.underwear ? 0 : support(this.dress)
  }
  /** The clothes someone has on, cut to size. */
  get worn() {
    return outfit(this.dress, this.kit, this.sort, this.laid.array)
  }
  /** The clothes over the underwear, from the inside to the outside. */
  get outer() {
    return outer(this.dress, this.kit, this.sort)
  }
  get laid() {
    return this.mesh.geometry.attributes.aHer
  }
  // A top is cut for the bust under it.
  #fit() {
    if (!PIECES[this.worn.top]?.cups) return
    lay(this.kit, this.shapeAt, { fold: braFold, inner: braInner, outer: braOuter, round: braRound }, this.laid.array)
    this.laid.needsUpdate = true
    this.cloth = null
  }
  #dressed() {
    this.mesh.material.userData.dress?.(this.dress, this.sort)
    this.cloth = null
  }

  /** 0 is the full mesh (about 100 000 triangles), 1 is 9000 and 2 is 2600, for people further away. */
  detail(level) {
    const index = this.kit.lods[clamp(level, 0, this.kit.lods.length - 1)]
    if (this.mesh.geometry.index !== index) this.mesh.geometry.setIndex(index)
    if (this.mesh.material.userData.uniforms) this.mesh.material.userData.uniforms.uFine.value = index === this.kit.lods[2] ? 0 : 1
    this.#loose()
    this.#sew()
    this.#fade()
    return this
  }

  /** The body's measurements in centimetres, as a tailor would take them, and its `weight` in kilograms. */
  measure() {
    return { ...Object.fromEntries(Object.entries(this.kit.tapes).map(([k, tape]) => [k, tape(this) * 100])), weight: this.weigh().all }
  }

  /**
   * A place on the body to put something of your own: 'head', 'chest', 'back', 'belly', 'pelvis', 'leftHand' or 'rightHand'. It is a
   * Group on the skin that looks outwards along its z, with y up. It moves with the body, and stays on the skin when the shape changes.
   */
  spot(name) {
    const place = SPOTS[name]
    if (!place) throw new Error(`There is no spot "${name}" on a body`)
    if (!this.spots[name]) {
      const g = (this.spots[name] = Object.assign(new T.Group(), { name }))
      this.bone[place[0]].add(g)
      this.#spots()
    }
    return this.spots[name]
  }
  #spots() {
    for (const name in this.spots) {
      const [bone, x, y, z] = SPOTS[name], { kit } = this, R = kit.rest.array, N = this.mesh.geometry.attributes.normal.array, J = kit.joints[kit.boneAt[bone]]
      // The point of the average body that is closest to there, seen from the bone.
      let best = 0, least = 9
      for (let i = 0; i < kit.count; i++) {
        const d = (R[i * 3] - J.x - x) ** 2 + (R[i * 3 + 1] - J.y - y) ** 2 + (R[i * 3 + 2] - J.z - z) ** 2
        if (!kit.eye[i] && d < least) (least = d), (best = i)
      }
      const g = this.spots[name], out = new T.Vector3().fromArray(N, best * 3), up = abs(out.y) > 0.8 ? new T.Vector3(0, 0, -1) : new T.Vector3(0, 1, 0), side = up.cross(out).normalize()
      g.position.fromArray(this.shapeAt, best * 3).sub(this.joints[kit.boneAt[bone]])
      g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side, out.clone().cross(side), out))
    }
  }

  /** Shows a tape where a measurement is taken, or none: tape('waist'), tape(). Lengths have no tape. */
  tape(name, colour = '#ffd21f') {
    const tape = this.kit.tapes[name], u = this.mesh.material.userData.uniforms
    if (!u) return this
    u.uTape.value.w = 0
    u.uTapeOn.value = 0
    if (tape?.at) {
      const [o, d] = tape.at(this)
      u.uTape.value.set(d.x, d.y, d.z, o.dot(d))
      u.uTapeOn.value = tape.where + 1
      u.uTapeColour.value.set(colour)
    }
    return this
  }

  /**
   * Finds the sliders for these measurements in centimetres. It changes the slider of each measurement,
   * and `fat` as far as that helps; name others to change in `free`, or pass [] to hold the fat. `weight` in kilograms
   * can be asked for as well, and is reached with fat.
   * Returns what was reached: sliders stop at their ends, so not every body is possible.
   */
  fit(wanted, { free = ['fat'] } = {}) {
    // Fat counts in steps here, so that one is about as much as one on the other sliders.
    const names = Object.keys(wanted), own = usual(this.settings).fat, s = { ...this.settings, bust: bustOf(this.settings), fat: (this.fat - own) / STEP }, real = (s) => ({ ...s, fat: own + s.fat * STEP })
    const span = (k) => (k === 'fat' ? [(leanest(s.frame) - own) / STEP, (fattest(s.frame) - own) / STEP] : ends(k))
    for (const k of names) {
      if (!(k in this.kit.tapes) && k !== 'weight') throw new Error(`"${k}" cannot be measured. Choose from ${Object.keys(this.kit.tapes).join(', ')} and weight`)
      if (!(wanted[k] > 0)) throw new Error(k === 'weight' ? '"weight" must be in kilograms' : `"${k}" must be a length in centimetres`)
    }
    const scratch = { shapeAt: (this.kit.scratch ??= new Float32Array(this.shapeAt.length)), joints: this.joints.map((j) => j.clone()), tips: this.tips.map((t) => t.clone()) }
    const read = (settings) => {
      this.kit.shape(recipe(this.kit, { ...real(settings), hold: this.hold }).mix, scratch.shapeAt, scratch.joints, scratch.tips)
      return names.map((k) => {
        if (k !== 'weight') return this.kit.tapes[k](scratch) * 100
        let tall = 0
        for (let i = 1; i < scratch.shapeAt.length; i += 3) tall = max(tall, scratch.shapeAt[i])
        return weigh(volume(this.kit.coarse, scratch.shapeAt), tall, real(settings).fat)
      })
    }
    // Around the bust is the ribs as well; on a flat chest it is only the ribs.
    const knobs = [...new Set([...names.flatMap((k) => (k === 'weight' ? 'fat' : k !== 'bust' ? k : this.flat ? 'chest' : [k, 'chest'])), ...free])]
    let now = read(s)
    for (let round = 0; round < 10; round++) {
      const miss = names.map((k, i) => wanted[k] - now[i])
      if (max(...miss.map(abs)) < 0.05) break
      // How every measurement answers to every slider. Then the smallest steps that would close the gaps;
      // a slider that would go past its end stops there, and the others make up for it.
      const J = knobs.map((k) => {
        const h = s[k] > 0 ? -0.1 : 0.1
        return read({ ...s, [k]: s[k] + h }).map((v, i) => (v - now[i]) / h)
      })
      const step = knobs.map(() => 0)
      let open = knobs.map((_, i) => i), left = miss
      while (open.length) {
        const best = solve(open.map((i) => J[i]), left, round < 3 ? 3 : 0.01), over = open.filter((i, n) => s[knobs[i]] + best[n] < span(knobs[i])[0] - 1e-9 || s[knobs[i]] + best[n] > span(knobs[i])[1] + 1e-9)
        for (const i of over.length ? over : open) {
          const to = best[open.indexOf(i)]
          step[i] = over.length ? clamp(s[knobs[i]] + to, ...span(knobs[i])) - s[knobs[i]] : to
          left = left.map((m, n) => m - J[i][n] * step[i])
        }
        if (!over.length) break
        open = open.filter((i) => !over.includes(i))
      }
      knobs.forEach((k, i) => (s[k] += clamp(step[i], -1, 1)))
      now = read(s)
    }
    const { fat, bust, ...others } = real(s)
    this.set({ ...others, ...(knobs.includes('fat') && { fat }), ...(knobs.includes('bust') && { bust }) })
    return Object.fromEntries(names.map((k, i) => [k, now[i]]))
  }

  // ---- Moving ----

  /** Starts a movement by name ('idle', 'walk', 'run' ...) or any clip for these bones, blending from the last one. */
  play(what, { fade = 0.25, speed = 1, once = false } = {}) {
    const clip = typeof what === 'string' ? this.#clip(what) : what
    if (!clip) throw new Error(`No movement "${what}". Choose from ${Object.keys(this.kit.motions).join(', ')}`)
    const next = this.mixer.clipAction(clip), last = this.playing
    next.enabled = true
    this.rate = speed
    next.setEffectiveTimeScale(speed * this.tempo).setEffectiveWeight(1).setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity)
    next.clampWhenFinished = true
    if (last !== next || once) next.reset()
    next.play()
    if (last && last !== next) next.crossFadeFrom(last, fade, false)
    this.playing = next
    return next
  }
  get tempo() {
    return 2 ** (this.moves.speed * 0.8)
  }
  /** Changes how the body moves: any of MOVES from -1 to 1, move({ hips: 0.6, arms: -0.4, posture: 0.5 }). Also while it moves. */
  move(moves) {
    for (const k in moves) {
      if (!(k in MOVES)) throw new Error(`A body has no way of moving "${k}". Choose from ${Object.keys(MOVES).join(', ')}`)
      if (!Number.isFinite(+moves[k])) throw new Error(`"${k}" must be a number`)
      this.moves[k] = clamp(+moves[k], -REACH, REACH)
    }
    this.softness = max(0, 1 + this.moves.soft * (this.moves.soft < 0 ? 1 : 0.6))
    const last = this.playing, clip = last?.getClip(), own = clip && (this.clips[clip.name] === clip || this.kit.motions[clip.name] === clip), old = this.clips
    this.clips = {}
    if (own) {
      // The same moment of the same movement, in the new manner.
      const next = this.mixer.clipAction(this.#clip(clip.name))
      if (next !== last) {
        next.reset().setLoop(last.loop, last.repetitions).setEffectiveWeight(1)
        next.clampWhenFinished = true
        next.time = last.time
        next.paused = last.paused
        next.play()
        last.stop()
        this.playing = next
      }
    }
    for (const c of Object.values(old)) this.mixer.uncacheClip(c)
    this.playing?.setEffectiveTimeScale(this.rate * this.tempo)
    return this
  }
  #clip(name) {
    const usual = Object.keys(MOVES).every((k) => k === 'speed' || k === 'soft' || !this.moves[k])
    if (usual || !this.kit.motions[name]) return this.kit.motions[name]
    return (this.clips[name] ??= motions(this.kit, this.moves, name)[name])
  }
  /** How fast to move the body over the ground (m/s) so that the feet do not slide. */
  get pace() {
    const a = this.playing, f = a?.getClip().userData?.pace
    return f ? f(this) * a.getEffectiveTimeScale() : 0
  }
  /** Moves on by `dt` seconds. Bones can be turned by hand afterwards; then call ground(). */
  update(dt) {
    for (const [bone, q] of this.kept) bone.quaternion.copy(q)
    this.kept.clear()
    if (this.stood) this.bone.Hips.position.copy(this.stood), (this.stood = null)
    this.mixer.update(dt)
    this.ground()
    if (this.playing?.getClip().userData.seated) nestle(this, settled(this.playing.getEffectiveWeight()))
    this.touch?.follow(dt)
    this.time += dt
    if (this.mood?.step(dt)) this.#jaw()
    // Breathing gets deeper and faster with effort.
    this.effort = (this.effort ?? 0) + (min(1, this.pace / 3) - (this.effort ?? 0)) * (1 - Math.exp(-dt / 4))
    // Eyes shut for a moment every few seconds.
    this.blink = (this.blink ?? 1 + Math.random() * 3) - dt
    if (this.blink < -0.17) this.blink = 1.5 + Math.random() * 4
    // Wide open eyes show more under the lid too.
    const { eyeOpen, eyeSize } = this.settings, of = (k) => this.mood?.of(k) ?? 0, look = gaze(this, dt)
    // The upper lid goes along when they look down.
    const wide = 0.3 * of('eyesWide') - 0.12 * of('eyesNarrow') - (0.2 * of('lidsDown') - 62 * look.y) * (1 + 0.45 * min(0, eyeOpen)), lid = max(-0.1 * eyeOpen - 0.05 * eyeSize - wide, this.blink < 0 ? Math.sin((-this.blink / 0.17) * Math.PI) ** 0.7 : -1)
    for (const u of [this.mesh.material.userData.uniforms?.uLid, this.locks?.material.userData.uLid]) if (u) u.value = lid
    this.mesh.material.userData.uniforms?.uGaze?.value.set(look.x, look.y, look.pupil)
    this.lung = (this.lung + dt * (0.25 + 0.45 * this.effort)) % 1
    return this
  }
  /**
   * Changes the look on the face: `anna.express('smile')`, with the names in MOODS (face.js), or one of your own from the movements in
   * UNITS, `anna.express({ browsUp: 0.5, smile: 0.3 })`. `strength` is from 0 to 1, and `fade` how many seconds it takes. Without
   * anything the face relaxes. It stays until the next one, also when the body or the face itself changes.
   */
  express(mood = 'relaxed', { strength = 1, fade = 0.35 } = {}) {
    const units = typeof mood === 'string' ? MOODS[mood]?.[1] : mood
    if (!units) throw new Error(`There is no expression "${mood}". There are: ${Object.keys(MOODS).join(', ')}`)
    const odd = Object.keys(units).find((k) => !UNITS.includes(k))
    if (odd) throw new Error(`A face has no movement "${odd}". There are: ${UNITS.join(', ')}`)
    this.mood ??= new Mood(this)
    this.mood.go(Object.fromEntries(Object.entries(units).map(([k, v]) => [k, v * strength])), fade)
    if (fade <= 0) this.#jaw()
    return this
  }
  // The jaw bone opens with the mouth, once the face is still.
  #jaw() {
    if ((this.jawed ?? 0) === this.mood.of('open')) return
    this.jawed = this.mood.of('open')
    this.boned = this.fleshed = false
    if (this.through.value) this.#fade()
  }
  // Remembers how a bone is turned by the movement: update() puts it back.
  keep(bone) {
    if (!this.kept.has(bone)) this.kept.set(bone, bone.quaternion.clone())
  }
  keepAt() {
    this.stood ??= this.bone.Hips.position.clone()
  }
  /**
   * Takes hold of the body where a ray meets it, for example that of a Raycaster under the mouse:
   *   const grip = anna.grab(raycaster.ray) // null beside the body
   *   grip?.move(raycaster.ray)             // while the mouse moves
   *   grip?.release()                       // it swings back into its movement
   */
  grab(ray) {
    return (this.touch ??= new Touch(this)).grab(ray)
  }
  /** What the ray meets, without touching it: { point, bone, distance }, or null. */
  hit(ray) {
    return (this.touch ??= new Touch(this)).hit(ray)
  }
  /** Pushes the body where the ray meets it, in its direction. Returns the name of the bone, or null. */
  push(ray, strength) {
    return (this.touch ??= new Touch(this)).push(ray, strength)
  }
  // three.js calls this before it draws, when everything has its place. Only then is it known how the
  // body really moved, also through the game, so this is when soft parts and hair follow.
  updateMatrixWorld(force) {
    super.updateMatrixWorld(force)
    const far = this.mesh.geometry.index === this.kit.lods[2], dt = far ? 0 : this.time, amount = far ? 0 : this.softness
    this.time = 0
    // How far each leg is bent forward, from about 25 degrees on: that is when the skin at the hip folds.
    const { uBend } = this.mesh.material.userData.uniforms ?? {}
    pull(this)
    const angles = ['LeftUpLeg', 'RightUpLeg'].map((n) => (v1.set(0, -1, 0).applyQuaternion(this.bone[n].quaternion), Math.atan2(v1.z, -v1.y)))
    if (uBend) uBend.value.set(...angles.map(creased))
    this.bent.value.set(...angles.map(filled), ...angles.map(tucked))
    this.bent.raise.value.set(raised(this, 'Left'), raised(this, 'Right'), this.joints[this.kit.boneAt.Spine1].y)
    if (far) this.flesh.still(), this.swing?.still()
    this.flesh.follow(dt, amount, Math.sin(this.lung * 2 * Math.PI) * (1 + (this.effort ?? 0)))
    this.swing?.follow(dt, amount)
    if (this.bones?.visible) kneel(this, this.bones), sink(this, this.kit.bony.deepest, this.sunk)
    const worn = this.clothes?.visible ? [this.clothes, this.mesh] : []
    const over = Object.values(this.overs).filter((m) => m.visible)
    worn.push(...over)
    worn.forEach(hold)
    if (worn.length) tighten(this.clothes, { mesh: this.mesh, kit: this.kit, shape: this.shapeAt }), over.forEach((m) => tighten(m))
    if (this.skirt?.mesh.visible) this.skirt.rings.follow(this.mesh, dt, this.playing?.getClip().name === 'sit')
    if (this.ties || this.cords) this.#hung(dt)
    worn.forEach(letGo)
  }
  /** Sets the hips at the height where the lowest foot is on the ground. */
  ground() {
    this.bone.Hips.position.x = this.joints[0].x + (this.sway * this.joints[this.kit.boneAt.LeftUpLeg].y) / 0.875
    let low = this.soles()
    // Whoever sits on the floor touches it with the seat as well: the legs turn until the feet are as low.
    if (low > -0.3 * this.tall / 1.7) {
      const at = this.seat(), much = this.playing?.getClip().userData.seated ? settled(this.playing.getEffectiveWeight()) : 0
      if (much > 0) for (let k = 0; k < 4; k++) {
        const by = clamp((at - low) / (0.23 * this.tall), -0.3, 0.3) * much
        turned.setFromAxisAngle(v1.set(1, 0, 0), -by)
        for (const s of ['Left', 'Right']) this.keep(this.bone[s + 'UpLeg']), this.keep(this.bone[s + 'Foot']), this.bone[s + 'UpLeg'].quaternion.premultiply(turned)
        turned.invert()
        for (const s of ['Left', 'Right']) this.bone[s + 'Foot'].quaternion.multiply(turned)
        low = this.soles()
      }
      low = min(low, at)
    }
    this.bone.Hips.position.y = this.air - low
  }
  dispose() {
    this.mood?.dispose()
    this.mixer.stopAllAction()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.clothes?.geometry.dispose()
    this.clothes?.material.dispose()
    for (const one of Object.values(this.fluffs ?? {})) one.dispose()
    for (const m of [...Object.values(this.overs), this.skirt?.mesh]) m?.geometry.dispose(), m?.material.dispose()
    for (const m of [...(this.cords ?? []), ...Object.values(this.ties ?? {})]) m?.geometry.dispose(), m?.material.dispose()
    for (const m of [...this.worns]) this.takeOff(m.userData.garment)
    this.locks?.geometry.dispose()
    this.locks?.material.dispose()
    this.locks?.skeleton.dispose()
    this.skeleton.dispose()
    this.bones?.geometry.dispose()
    this.bones?.material.dispose()
    this.bones?.skeleton.dispose()
    this.muscles?.geometry.dispose()
    this.lard?.geometry.dispose()
    this.lard?.children.forEach((m) => m.material.dispose())
    this.muscles?.material.dispose()
    for (const v of Object.values(this.veils)) v.material.dispose()
    this.removeFromParent()
  }
}

const PART = Object.fromEntries(PARTS.map((p) => [p.name, p]))

// Least squares for a few unknowns, one column each. `calm` holds the answers near zero.
function solve(columns, goal, calm) {
  const n = columns.length, A = columns.map((a, i) => [...columns.map((b, j) => a.reduce((s, v, k) => s + v * b[k], i === j ? calm : 0)), a.reduce((s, v, k) => s + v * goal[k], 0)])
  for (let i = 0; i < n; i++) {
    let p = i
    for (let r = i + 1; r < n; r++) if (abs(A[r][i]) > abs(A[p][i])) p = r
    ;[A[i], A[p]] = [A[p], A[i]]
    for (let r = 0; r < n; r++) {
      if (r === i) continue
      const f = A[r][i] / A[i][i]
      for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]
    }
  }
  return A.map((r, i) => r[n] / r[i])
}

// ---- Tape measures ----
// A tape goes around a slice of the body and does not dip into hollows, so it is the slice's convex hull.
function tapes(kit) {
  const R = kit.rest.array, tri = kit.lods[0].array, J = (b, n) => b.joints[kit.boneAt[n]]
  const pick = (test) => {
    const list = []
    for (let i = 0; i < tri.length; i += 3) if (test(tri[i]) && test(tri[i + 1]) && test(tri[i + 2])) list.push(tri[i], tri[i + 1], tri[i + 2])
    return Uint16Array.from(list)
  }
  const around = (part, at, out, where = 0) => {
    // `at` gives a point on the slice and its direction; `out` is any direction across it.
    const tape = (b) => {
      const [o, d] = at(b), p = b.shapeAt, side = new T.Vector3(...out).cross(d).normalize(), up = side.clone().cross(d), cut = []
      const h = (i) => (p[i * 3] - o.x) * d.x + (p[i * 3 + 1] - o.y) * d.y + (p[i * 3 + 2] - o.z) * d.z
      for (let t = 0; t < part.length; t += 3) {
        const v = [part[t], part[t + 1], part[t + 2]], s = v.map(h)
        for (let e = 0; e < 3; e++) {
          const f = (e + 1) % 3
          if (s[e] < 0 === s[f] < 0) continue
          const k = s[e] / (s[e] - s[f]), q = [0, 1, 2].map((a) => p[v[e] * 3 + a] + (p[v[f] * 3 + a] - p[v[e] * 3 + a]) * k - o.getComponent(a))
          cut.push([q[0] * side.x + q[1] * side.y + q[2] * side.z, q[0] * up.x + q[1] * up.y + q[2] * up.z])
        }
      }
      return hull(cut)
    }
    return Object.assign(tape, { at, where })
  }
  const nearest = (x, y, z) => {
    let best = 0, d = Infinity
    for (let i = 0; i < kit.half; i++) {
      const e = hypot(R[i * 3] - x, R[i * 3 + 1] - y, R[i * 3 + 2] - z)
      if (e < d) (d = e), (best = i)
    }
    return best
  }
  const UP = new T.Vector3(0, 1, 0), trunk = pick((i) => kit.part[i] === 0 && !kit.eye[i]), hipsPart = pick((i) => (kit.part[i] === 0 || kit.part[i] === 2) && !kit.eye[i])
  // The height of a slice is that of a vertex on the back, which moves with the body.
  const level = (part, y) => {
    const v = nearest(0, y, -0.12)
    return around(part, (b) => [new T.Vector3(0, b.shapeAt[v * 3 + 1], 0), UP], [1, 0, 0])
  }
  const limb = (part, from, to, k) => around(part, (b) => [J(b, from).clone().lerp(J(b, to), k), J(b, to).clone().sub(J(b, from)).normalize()], [0, 0, 1], to === 'LeftFoot' || to === 'LeftLeg' ? 2 : 1)
  const leftArm = pick((i) => i < kit.half && kit.part[i] === 1), leftLeg = pick((i) => i < kit.half && kit.part[i] === 2)
  const hip = kit.joints[kit.boneAt.LeftUpLeg].y, shoulder = kit.joints[kit.boneAt.LeftArm].y, H = (k) => hip + (shoulder - hip) * k
  const span = (a, b) => (q) => J(q, a).distanceTo(J(q, b))
  let toe = 0, heel = 0
  for (let i = 0; i < kit.half; i++) {
    if (R[i * 3 + 1] > 0.05) continue
    if (R[i * 3 + 2] > R[toe * 3 + 2]) toe = i
    if (R[i * 3 + 2] < R[heel * 3 + 2]) heel = i
  }
  // The fullest of a few levels between the ribs and the armpits.
  const levels = [0.56, 0.6, 0.64, 0.68, 0.72, 0.76].map((k) => level(trunk, H(k))), fullest = (b) => levels.map((t) => [t(b), t]).reduce((a, c) => (c[0] > a[0] ? c : a))
  const finger = kit.boneAt.LeftHandMiddle3
  return {
    height: (b) => {
      let top = 0
      for (let i = 1; i < b.shapeAt.length; i += 3) top = max(top, b.shapeAt[i])
      return top
    },
    neck: around(trunk, (b) => [J(b, 'Neck').clone().lerp(J(b, 'Head'), 0.6), J(b, 'Head').clone().sub(J(b, 'Neck')).normalize()], [1, 0, 0]),
    shoulders: (b) => J(b, 'LeftArm').x * 2 + 0.07, // the bony points are a little outside the joints
    bust: Object.assign((b) => fullest(b)[0], { at: (b) => fullest(b)[1].at(b), where: 0 }),
    chest: level(trunk, H(0.55)),
    waist: level(trunk, H(0.37)),
    hips: level(hipsPart, H(-0.06)),
    armLength: (b) => span('LeftArm', 'LeftForeArm')(b) + span('LeftForeArm', 'LeftHand')(b),
    upperArm: limb(leftArm, 'LeftArm', 'LeftForeArm', 0.5),
    foreArm: limb(leftArm, 'LeftForeArm', 'LeftHand', 0.25),
    hands: (b) => J(b, 'LeftHand').distanceTo(b.tips[finger]),
    legLength: (b) => J(b, 'LeftUpLeg').y,
    thigh: limb(leftLeg, 'LeftUpLeg', 'LeftLeg', 0.35),
    calf: limb(leftLeg, 'LeftLeg', 'LeftFoot', 0.3),
    feet: (b) => hypot(b.shapeAt[toe * 3] - b.shapeAt[heel * 3], b.shapeAt[toe * 3 + 2] - b.shapeAt[heel * 3 + 2]),
  }
}
function hull(points) {
  if (points.length < 3) return 0
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const chain = (list) => {
    const h = []
    for (const p of list) {
      while (h.length > 1) {
        const a = h[h.length - 2], b = h[h.length - 1]
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break
        h.pop()
      }
      h.push(p)
    }
    return h
  }
  const h = [...chain(points), ...chain(points.reverse())]
  let l = 0
  for (let i = 1; i < h.length; i++) l += hypot(h[i][0] - h[i - 1][0], h[i][1] - h[i - 1][1])
  return l
}
export { retarget, MOVES } from './motion.js'
