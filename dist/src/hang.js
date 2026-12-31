// The skirt: a flared one from body-studio, cloth that hangs from the waist and falls in folds, see body/drape.js. In the changing
// room it really hangs and moves. On the mountain that costs a lot, so there it can keep the shape in which it hangs on someone
// who is gliding, and goes along with the hips and the thighs. The setting for it is in graphics.js. Usually it has been recorded in
// some movements, and is a blend of those. Or it really hangs there too.
import * as T from 'three'
import { Drape } from './body/drape.js'
import { Skeleton, boneIndex } from './skeleton.js'
import { glide, move } from './stance.js'
import { reach, hemline, cropped } from './look.js'
import { clamp, mix, smooth, min, max, abs, sin, cos, PI } from './math.js'

const KIND = 7, BAND = 0.033, OFF = 0.0085 // what suit.js paints on it; how high the waistband is, and how far the cloth is off the skin (m)

/** Where it begins, where it hangs from and where it ends, on the average body (m); and how it is cut. */
export function plan(kit, joints, waist) {
  // Below a top it is as wide as the body down to the hem of that, so that it can't come through.
  const free = kit.cut === 'none' || cropped(kit), from = max(0.87, free ? waist - BAND : min(waist - BAND, hemline(kit) + 0.012))
  const end = reach(kit), [hip, knee, foot] = joints, to = end < 0.5 ? mix(hip, knee, end * 2) : mix(knee, foot, end * 2 - 1)
  const { legFlare = 0, legRoom = 0, legSoft = 0, weft } = kit
  return { top: waist, from, to: min(to, from - 0.1), flare: clamp(0.34 + (legFlare < 0 ? 0.3 : 0.6) * legFlare + 0.15 * legRoom), soft: clamp(0.55 + 0.4 * legSoft), weight: weft === 'denim' ? 0.75 : 0.5 }
}

export class Hang {
  /** Cuts it for `body`. The one before is `old`: it goes on from how that hangs. `over` is how thick that is what is worn under it (m). */
  constructor(body, kit, waist, old, over = new Float32Array(body.kit.count)) {
    const J = (name) => body.kit.boneAt[name], mean = body.kit.joints, own = body.joints, names = ['LeftUpLeg', 'LeftLeg', 'LeftFoot'], p = plan(kit, names.map((n) => mean[J(n)].y), waist)
    this.body = body
    this.drape = new Drape(body.kit, p.from, p.to, p.top)
    this.drape.over(over, OFF).fit({ at: body.shapeAt, long: own[J('LeftUpLeg')].y / mean[J('LeftUpLeg')].y }, p)
    if (old) this.drape.take(old.drape)
    const { geometry } = this.drape, n = geometry.attributes.position.count, around = this.around = this.drape.pin?.length / 3 || this.drape.ring.length, wear = new Float32Array(n * 4), rest = geometry.attributes.aRest
    // For suit.js: around and down, with the waistband above.
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / (around + 1)), down = clamp((r - 1) / this.drape.rows)
      rest.setX(i, ((i % (around + 1)) / around - 0.5) * 2 * PI * 0.16), rest.setZ(i, 0)
      wear.set([KIND, r ? 0.085 + 0.915 * down : 0, 0, 0], i * 4)
    }
    geometry.setAttribute('aWear', new T.BufferAttribute(wear, 4))
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3))
    for (const k of ['aLimb', 'aCut', 'aPiece']) geometry.deleteAttribute(k)
  }
  get geometry() { return this.drape.geometry }
  /** Moves on by `dt` with the body. */
  follow(dt) {
    this.body.updateMatrixWorld(true)
    this.drape.follow(this.body.mesh, dt, false)
  }
  dispose() {
    this.drape.dispose()
  }
}

const flip = (p) => p.set(-p.x, p.y, -p.z) // cloth and body face the other way
const HIPS = boneIndex.hips, LEFT = boneIndex.thighL, RIGHT = boneIndex.thighR
// Each point of the skirt goes with the hips, with `thigh` its share for both thighs and `right` that of the right one.
function blend(m, bones, thigh, right) {
  const H = bones[HIPS].elements, L = bones[LEFT].elements, R = bones[RIGHT].elements
  for (let e = 0; e < 16; e++) m.elements[e] = H[e] * (1 - thigh) + thigh * (L[e] * (1 - right) + R[e] * right)
  return m
}
const net = (around, r, k) => r * (around + 1) + k

/**
 * How it hangs on someone who is gliding, on the standing figure of the mountain. `joints` are those of its bones, and `skin(i, to)` is
 * where a point of the skin is on it, as [bone, bone, share of the second]. In `live` is what `Swaying` needs.
 */
export function baked(body, kit, waist, joints, skin, over) {
  const skeleton = new Skeleton()
  skeleton.fit(joints)
  glide(skeleton)
  const bones = skeleton.uniform.value, at = new Map(), v = new T.Vector3(), a = new T.Vector3(), held = new Map()
  const mesh = {
    getVertexPosition(i, to) {
      if (!at.has(i)) {
        const [b, c, w] = skin(i, v)
        held.set(i, [...v.toArray(), b, c, w])
        at.set(i, flip(v.clone().applyMatrix4(bones[b]).lerp(a.copy(v).applyMatrix4(bones[c]), w)))
      }
      return to.copy(at.get(i))
    },
  }
  const hang = new Hang(body, kit, waist, null, over), { drape, around } = hang
  drape.follow(mesh, 1 / 60, false)
  const { position, normal, aRest, aWear } = drape.geometry.attributes, lines = drape.rows + 3, out = { position: [], normal: [], rest: [], wear: [], thigh: [], index: [] }
  const hip = joints.thighL[1], knee = joints.shinL[1], m = new T.Matrix4(), n = new T.Matrix3(), p = new T.Vector3()
  const begin = drape.ring.reduce((sum, { a: { i, j, s } }) => sum + mix(body.shapeAt[i * 3 + 1], body.shapeAt[j * 3 + 1], s), 0) / around + (hip - body.joints[body.kit.boneAt.LeftUpLeg].y)
  const share = (row, k) => {
    const turn = (k / around) * 2 * PI, y = begin - row * drape.long
    return [smooth(-0.22, 0.4, (hip - y) / (hip - knee)) * mix(0.8, 0.97, smooth(0.5, -0.5, cos(turn))), smooth(-0.55, 0.55, sin(turn))] // the skier's right is +x there and -x here
  }
  // Fewer points: every other one around, and every other row.
  const rows = [0, 1], few = { at: [], share: [], rest: [], wear: [], index: [] }
  for (let r = 3; r < lines - 2; r += 2) rows.push(r)
  rows.push(lines - 2)
  for (const side of [1, -1]) {
    const base = out.position.length / 3, many = around / 2 + 1
    rows.forEach((r, row) => {
      for (let k = 0; k < many; k++) {
        const i = net(around, r, k * 2), [thigh, right] = share(max(0, r - 1), k * 2)
        n.setFromMatrix4(blend(m, bones, thigh, right).invert())
        flip(p.fromBufferAttribute(normal, i).multiplyScalar(side)).applyMatrix3(n).normalize()
        out.normal.push(p.x, p.y, p.z)
        flip(p.fromBufferAttribute(position, i).addScaledVector(v.fromBufferAttribute(normal, i), side < 0 ? -0.003 : 0)).applyMatrix4(m)
        out.position.push(p.x, p.y, p.z), out.rest.push(aRest.getX(i), aRest.getY(i), 0), out.wear.push(KIND, aWear.getY(i), right, 0), out.thigh.push(thigh)
        if (!row || !k) continue
        const [A, B, C, D] = [base + (row - 1) * many + k - 1, base + row * many + k - 1, base + (row - 1) * many + k, base + row * many + k]
        side > 0 ? out.index.push(A, B, C, B, D, C) : out.index.push(A, C, B, B, C, D)
      }
    })
  }
  // The one that is recorded has all its folds.
  rows.forEach((r, row) => {
    for (let k = 0; k <= around; k++) {
      const i = net(around, r, k), n = row * (around + 1) + k
      few.at.push(i), few.share.push(...share(max(0, r - 1), k)), few.rest.push(aRest.getX(i), aRest.getY(i), 0), few.wear.push(KIND, aWear.getY(i), 0, 0)
      if (row && k) few.index.push(n - around - 2, n - 1, n - around - 1, n - 1, n, n - around - 1)
    }
  })
  // To go on from there: the cloth, with only those points of the skin that it feels.
  const used = new Map(), own = (i) => (used.has(i) || used.set(i, used.size), used.get(i)), pin = (ring) => ring?.map(({ a, b, s }) => ({ a: { i: own(a.i), j: own(a.j), s: a.s }, b: { i: own(b.i), j: own(b.j), s: b.s }, s })) ?? null
  const cloth = { ...drape, points: Uint32Array.from(drape.points, own), ring: pin(drape.ring), upper: pin(drape.upper), pin: null, pinned: null }
  for (const k of ['kit', 'geometry', 'laid', 'seat', 'settle']) delete cloth[k]
  const all = [...used.keys()], count = (drape.rows + 1) * around, live = {
    cloth, around, skin: Float32Array.from(all.flatMap((i) => (held.has(i) || mesh.getVertexPosition(i, a), held.get(i)))), high: Float32Array.from(all, (i) => body.kit.rest.array[i * 3 + 1]),
    stand: new Float32Array(count * 3), share: new Float32Array(count * 2), rest: aRest.array.slice(), wear: aWear.array.slice(), index: Uint16Array.from(drape.geometry.index.array),
  }
  for (let i = 0; i < count; i++) {
    const [thigh, right] = share(Math.floor(i / around), i % around)
    live.share.set([thigh, right], i * 2)
    flip(p.fromArray(drape.at, i * 3)).applyMatrix4(blend(m, bones, thigh, right).invert()).toArray(live.stand, i * 3)
  }
  hang.dispose()
  live.few = { across: around + 1, at: Uint16Array.from(few.at), share: Float32Array.from(few.share), rest: Float32Array.from(few.rest), wear: Float32Array.from(few.wear), index: Uint16Array.from(few.index) }
  live.few.shapes = record(live, joints)
  return { ...out, live }
}

const PUSH = 2.6, SWING = 5 // the most that the air and that a turn may do to it (m/s²)
/** The skirt that really hangs on the mountain. `live` is from `baked`, and `skeleton` is that of the skier. */
export class Swaying {
  constructor({ cloth, around, skin, high, stand, share, rest, wear, index }, skeleton) {
    Object.assign(this, { around, skin, stand, share, skeleton, n: around * (cloth.rows + 1) })
    const count = rest.length / 3, g = (this.geometry = new T.BufferGeometry()), set = (name, array, size) => g.setAttribute(name, new T.BufferAttribute(array, size))
    set('position', new Float32Array(count * 3), 3), set('normal', new Float32Array(count * 3), 3), set('aRest', rest, 3), set('aWear', wear, 4)
    set('aPaint', new Float32Array(count * 4).map((_, i) => (i % 4 < 3 ? 1 : 0)), 4)
    g.setIndex(new T.BufferAttribute(index, 1))
    // A copy, as what is stored must stay as it is.
    this.drape = Object.assign(Object.create(Drape.prototype), structuredClone(cloth), { geometry: g, kit: { rest: { array: Float32Array.from({ length: high.length * 3 }, (_, i) => (i % 3 === 1 ? high[(i - 1) / 3] : 0)) } }, hung: false })
    delete this.drape.pin, delete this.drape.pinned
    // To begin anew takes the cloth a hundred steps. Here it takes the shape that is baked in.
    this.drape.settle = () => this.#rest()
    this.bones = skeleton.uniform.value.map(() => new T.Matrix4())
    this.back = new T.Matrix4()
    this.at = new T.Vector3(), this.to = new T.Vector3(), this.was = null, this.v = new T.Vector3(), this.time = 0, this.force = new T.Vector3(), this.turned = new T.Matrix3()
    const { bones, at } = this
    this.mesh = {
      getVertexPosition(i, to) {
        const k = i * 6, w = skin[k + 5]
        to.fromArray(skin, k).applyMatrix4(bones[skin[k + 3]])
        return flip(w ? to.lerp(at.fromArray(skin, k).applyMatrix4(bones[skin[k + 4]]), w) : to)
      },
    }
  }
  #rest() {
    const { drape, stand, share, bones, n } = this, m = new T.Matrix4(), p = new T.Vector3()
    for (let i = 0; i < n; i++) flip(p.fromArray(stand, i * 3).applyMatrix4(blend(m, bones, share[i * 2], share[i * 2 + 1]))).toArray(drape.at, i * 3)
    drape.speed.fill(0)
    drape.stuck = 0
    drape.hung = true
  }
  /** Moves on by `dt` seconds. `speed` and `wind` are [x, y, z] of the skier and the air (m/s), and `p` how the skeleton stands. */
  follow(dt, speed, wind) {
    const { drape, back, bones, skeleton, force, v, turned, around, n } = this, { matrixWorld } = skeleton.root
    back.copy(matrixWorld).invert()
    skeleton.uniform.value.forEach((m, i) => bones[i].multiplyMatrices(back, m))
    if (dt > 0) {
      dt = min(dt, 0.05)
      this.time += dt
      turned.setFromMatrix4(back)
      // The air blows it back, though no more than looks good. In a turn it swings outwards.
      force.fromArray(wind).sub(v.fromArray(speed)).multiplyScalar(0.25).clampLength(0, PUSH)
      const { to } = this
      if (this.was) force.add(to.copy(this.was).sub(v).divideScalar(dt).multiplyScalar(0.5).clampLength(0, SWING))
      this.was = (this.was || new T.Vector3()).copy(v)
      flip(force.applyMatrix3(turned))
      force.y = min(0, force.y)
      // On a slope it hangs straight down, and in a flip towards the feet.
      flip(to.set(0, -1, 0).applyMatrix3(turned))
      force.addScaledVector(to.set(to.x, to.y + 1, to.z), drape.pull * smooth(0.45, 0.8, 1 - to.y))
      const { speed: S, rows } = drape, t = this.time, gust = 0.35 * min(PUSH, v.length())
      for (let i = around; i < n; i++) {
        const low = Math.floor(i / around) / rows, turn = ((i % around) / around) * 2 * PI, wave = gust * low * sin(t * 13 + turn * 4 - low * 5)
        S[i * 3] += (force.x * low - sin(turn) * wave) * dt, S[i * 3 + 1] += force.y * low * dt, S[i * 3 + 2] += (force.z * low - cos(turn) * wave) * dt
      }
    }
    drape.follow(this.mesh, dt, false)
    if (!Number.isFinite(drape.at[this.n * 3 - 1])) this.#rest(), drape.sew()
  }
  dispose() {
    this.geometry.dispose()
  }
}

// ---- Recorded ----
const BEAT = 0.5, FRAMES = 6 // how long one flutter in the wind takes (s), and in how many pictures
// The movements it is recorded in: how the skier does them, how hard they are pulled to the side (m/s²), and what tells how much of it there is.
const MOVES = [
  [{ speed: 17, edge: -0.95 }, -9, (p) => p.lean],
  [{ speed: 17, edge: 0.95 }, 9, (p) => p.lean],
  [{ speed: 24, tuck: 1 }, 0, (p) => p.tuck],
  [{ speed: 14, air: true, airTime: 0.55, vy: -5 }, 0, (p) => p.air],
  [{ sit: 1 }, 0, (p) => p.sit],
]
// Lets it hang through all of them. What comes back is each shape on the standing figure: gliding, each movement and each picture of the
// flutter as the way there from gliding; and how much of each movement there was.
function record(live, joints) {
  const { few } = live, n = few.at.length, skeleton = new Skeleton(), m = new T.Matrix4(), p = new T.Vector3()
  skeleton.fit(joints)
  glide(skeleton)
  const sway = new Swaying(live, skeleton), { position } = sway.geometry.attributes, out = [], much = []
  let time = 0
  const go = (state, side, seconds, dt = 1 / 30) => {
    for (let k = Math.round(seconds / dt); k > 0; k--) {
      time += dt
      move(skeleton, state, time, dt)
      sway.follow(dt, [side * time, state.vy || 0, -(state.speed || 0)], [side * time, 0, 0])
    }
  }
  const take = () => {
    const to = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) flip(p.fromBufferAttribute(position, few.at[i])).applyMatrix4(blend(m, sway.bones, few.share[i * 2], few.share[i * 2 + 1]).invert()).toArray(to, i * 3)
    return to
  }
  const even = { speed: 13 }
  go(even, 0, 0.6)
  const waves = Array.from({ length: FRAMES }, () => (go(even, 0, BEAT / FRAMES, BEAT / FRAMES / 3), take())), base = waves[0].map((_, i) => waves.reduce((sum, w) => sum + w[i], 0) / FRAMES)
  for (const [state, side, of] of MOVES) {
    go(state, side, 0.55)
    out.push(take())
    much.push(of(skeleton.p))
  }
  sway.dispose()
  return { base, much, moves: [...out, ...waves].map((w) => w.map((v, i) => v - base[i])) }
}

/** The skirt as a blend of what was recorded. It takes next to no time. */
export class Recorded {
  constructor({ few }, skeleton) {
    const n = few.at.length, g = (this.geometry = new T.BufferGeometry()), set = (name, array, size) => g.setAttribute(name, new T.BufferAttribute(array, size))
    set('position', new Float32Array(n * 3), 3), set('normal', new Float32Array(n * 3), 3), set('aRest', few.rest, 3), set('aWear', few.wear, 4)
    set('aPaint', new Float32Array(n * 4).map((_, i) => (i % 4 < 3 ? 1 : 0)), 4)
    g.setIndex(new T.BufferAttribute(few.index, 1))
    Object.assign(this, { few, skeleton, n, time: 0, last: null, back: new T.Matrix4(), bones: skeleton.uniform.value.map(() => new T.Matrix4()), now: new Float32Array(n * 3) })
    this.springs = ['lean', 'tuck', 'air', 'sit'].map((name) => ({ name, x: 0, v: 0 }))
  }
  follow(dt, [, vy], wind, p, speed) {
    const { few: { shapes: { base, much, moves }, share, across }, now, n, bones, back, skeleton, geometry } = this, [lean, tuck, air, sit] = this.springs
    dt = min(dt, 0.05)
    this.time += dt
    // It lags behind, and swings on a little. Every bump throws it up.
    if (this.last !== null) air.v -= clamp(vy - this.last, -5, 5) * 0.35 * (1 - p.sit)
    this.last = vy
    for (const s of this.springs) for (let k = 0, many = Math.ceil(dt / 0.01); k < many; k++) {
      s.v += ((p[s.name] - s.x) * 170 - s.v * 11) * (dt / many)
      s.x += s.v * (dt / many)
    }
    const amount = [clamp(lean.x / much[0], 0, 1.25), clamp(lean.x / much[1], 0, 1.25), clamp(tuck.x / much[2], -0.15, 1.15), clamp(air.x / much[3], -0.3, 1.15), clamp(sit.x / much[4], -0.1, 1.1)]
    // The flutter goes round and round, from one picture to the next.
    const at = ((this.time / BEAT) * FRAMES) % FRAMES, k = Math.floor(at), blow = clamp(speed / 13, 0, 1.4) * (1 - clamp(p.sit))
    const parts = [...amount.map((a, i) => [a, moves[i]]), [blow * (1 - at + k), moves[MOVES.length + k]], [blow * (at - k), moves[MOVES.length + ((k + 1) % FRAMES)]]].filter(([a]) => abs(a) > 0.002)
    now.set(base)
    for (const [a, way] of parts) for (let i = 0; i < now.length; i++) now[i] += way[i] * a
    back.copy(skeleton.root.matrixWorld).invert()
    for (const b of [HIPS, LEFT, RIGHT]) bones[b].multiplyMatrices(back, skeleton.uniform.value[b])
    const { array: P } = geometry.attributes.position, { array: N } = geometry.attributes.normal, H = bones[HIPS].elements, L = bones[LEFT].elements, R = bones[RIGHT].elements
    for (let i = 0; i < n; i++) {
      const x = now[i * 3], y = now[i * 3 + 1], z = now[i * 3 + 2], t = share[i * 2], r = share[i * 2 + 1] * t, l = t - r, h = 1 - t
      for (let c = 0; c < 3; c++) {
        const v = (H[c] * h + L[c] * l + R[c] * r) * x + (H[c + 4] * h + L[c + 4] * l + R[c + 4] * r) * y + (H[c + 8] * h + L[c + 8] * l + R[c + 8] * r) * z + H[c + 12] * h + L[c + 12] * l + R[c + 12] * r
        P[i * 3 + c] = c === 1 ? v : -v
      }
    }
    // Across the way around and the way down. The first and the last of each row are the same place.
    const rows = n / across
    for (let r = 0; r < rows; r++) for (let c = 0; c < across; c++) {
      const i = (r * across + c) * 3, a = (r * across + (c ? c - 1 : across - 2)) * 3, b = (r * across + (c < across - 1 ? c + 1 : 1)) * 3, u = (max(0, r - 1) * across + c) * 3, d = (min(rows - 1, r + 1) * across + c) * 3
      const ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], dx = P[d] - P[u], dy = P[d + 1] - P[u + 1], dz = P[d + 2] - P[u + 2]
      const nx = dy * az - dz * ay, ny = dz * ax - dx * az, nz = dx * ay - dy * ax, q = 1 / (Math.hypot(nx, ny, nz) || 1)
      N[i] = nx * q, N[i + 1] = ny * q, N[i + 2] = nz * q
    }
    geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = true
  }
  dispose() {
    this.geometry.dispose()
  }
}
