// The skirt and the shorts: those of body-studio, cloth that hangs from the waist and falls in folds, see body/drape.js, and for shorts
// goes around each leg, see body/legs.js. In the changing room it really hangs and moves. On the mountain that costs a lot, so there it can keep the shape in which it hangs on someone
// who is gliding, and goes along with the hips and the thighs. The setting for it is in graphics.js. Usually it has been recorded in
// some movements, and is a blend of those. Or it really hangs there too.
import * as T from 'three'
import { Drape } from './body/drape.js'
import { Legs } from './body/legs.js'
import { BONES, Skeleton, boneIndex } from './skeleton.js'
import { glide } from './stance.js'
import { Felt, Mix, record } from './loose.js'
import { Away, Core, forHanging } from './away.js'
import { gale, pressure, ruffle } from './net.js'
import { reach, hemline, cropped, shorts } from './look.js'
import { clamp, mix, smooth, min, max, sin, cos, PI } from './math.js'

const KIND = 7, BAND = 0.033, OFF = 0.0085 // what suit.js paints on it; how high the waistband is, and how far the cloth is off the skin (m)
const WEIGHT = { denim: 0.75, ripstop: 0.25, silk: 0.2 } // cloth below 0.35 flutters

/** Where it begins, where it hangs from and where it ends, on the average body (m); and how it is cut. */
export function plan(kit, joints, waist) {
  // Below a top it is as wide as the body down to the hem of that, so that it can't come through.
  const free = kit.cut === 'none' || cropped(kit), from = max(0.87, free ? waist - BAND : min(waist - BAND, hemline(kit) + 0.012))
  const end = reach(kit), [hip, knee, foot] = joints, to = end < 0.5 ? mix(hip, knee, end * 2) : mix(knee, foot, end * 2 - 1)
  const { legFlare = 0, legRoom = 0, legSoft = 0, weft } = kit, cloth = { soft: clamp(0.55 + 0.4 * legSoft), weight: WEIGHT[weft] ?? 0.5 }
  if (kit.fit === 'shorts') return { top: waist, from, ...shorts(kit), ...cloth }
  return { top: waist, from, to: min(to, from - 0.1), flare: clamp(0.34 + (legFlare < 0 ? 0.3 : 0.6) * legFlare + 0.15 * legRoom), ...cloth }
}

export class Hang {
  /** Cuts it for `body`. The one before is `old`: it goes on from how that hangs. `over` is how thick that is what is worn under it (m). */
  constructor(body, kit, waist, old, over = new Float32Array(body.kit.count)) {
    const J = (name) => body.kit.boneAt[name], mean = body.kit.joints, own = body.joints, names = ['LeftUpLeg', 'LeftLeg', 'LeftFoot'], p = plan(kit, names.map((n) => mean[J(n)].y), waist)
    this.body = body
    this.drape = new (p.how ? Legs : Drape)(body.kit, p.from, p.to, p.top, p.how)
    this.drape.over(over, OFF).fit({ at: body.shapeAt, long: own[J('LeftUpLeg')].y / mean[J('LeftUpLeg')].y }, p)
    if (old) this.drape.take(old.drape)
    const { geometry } = this.drape, n = geometry.attributes.position.count, wear = new Float32Array(n * 4), rest = geometry.attributes.aRest, { drawn } = (this.plan = layout(this.drape))
    // For suit.js: around and down, with the waistband above.
    for (let i = 0; i < n; i++) {
      const { row, turn } = drawn[i]
      rest.setX(i, (turn - PI) * 0.16), rest.setZ(i, 0)
      wear.set([KIND, row < 0 ? 0 : 0.085 + 0.915 * clamp(row / this.drape.rows), 0, 0], i * 4)
    }
    geometry.setAttribute('aWear', new T.BufferAttribute(wear, 4))
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3))
    for (const k of ['aLimb', 'aCut', 'aPiece']) geometry.deleteAttribute(k)
  }
  get geometry() { return this.drape.geometry }
  /** Moves on by `dt` with the body, against air that comes from the front at `speed`. */
  follow(dt, { speed = 0 } = {}) {
    this.body.updateMatrixWorld(true)
    if (dt > 0 && speed > 0.5) {
      this.air ??= new Float32Array(this.plan.knots.flatMap(({ row, turn }) => [max(0, row) / this.drape.rows, turn]))
      this.time = (this.time || 0) + min(dt, 0.05)
      this.drape.blown = true
      blowOn(this.drape, this.air, 0, 0, -speed, this.time, min(dt, 0.05))
    } else this.drape.blown = false
    this.drape.follow(this.body.mesh, dt, false)
  }
  dispose() {
    this.drape.dispose()
  }
}

// The wind on cloth that hangs, for `dt` seconds: see net.js. The air comes along [x, y, z] (m/s), and `air` has how far down each point is and how far around.
function blowOn(drape, air, x, y, z, time, dt) {
  const { speed: S } = drape, fast = Math.hypot(x, y, z), hard = gale(fast) * (drape.split ? 0.12 : 0.24) * dt
  if (fast < 0.5) return
  for (let i = drape.net.pinned, n = air.length / 2; i < n; i++) {
    const low = air[i * 2], turn = air[i * 2 + 1], u = -sin(turn), w = -cos(turn), c = (u * x + w * z) / fast
    const out = hard * low * (pressure(c) + 0.8 * ruffle(c) * (sin(time * 14 - low * 6 + turn * 3) + 0.6 * sin(time * 22 - low * 9 - turn * 5 + 1))), along = (hard * low * 0.3) / fast
    S[i * 3] += u * out + x * along, S[i * 3 + 1] += y * along, S[i * 3 + 2] += w * out + z * along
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
/**
 * How a cloth is laid out. `knots` are the points of its net and `drawn` those of its mesh, each with its `row` (-1 is the edge of the waistband), how
 * far around it is (`turn`, from the back by way of the skier's right), and for shorts on which leg (`side`: 0 is the right one, -1 neither) and whether
 * that is on the `inner` side. `sheets` are the parts of the mesh: where each row begins, and how many points it has, without the turned in edge at the hem. `alike`: which points are in one place.
 */
function layout(drape) {
  const { around, rows, net, where, cutAs, drawnAt, curves, rowsAt } = drape, half = around / 2, round = (2 * PI) / around
  if (!where) {
    const wide = around + 1, all = drape.geometry.attributes.position.count, lines = all / wide
    return {
      knots: Array.from(net.up, (_, i) => ({ row: Math.floor(i / around), turn: (i % around) * round, side: -1 })),
      drawn: Array.from({ length: all }, (_, i) => ({ row: i < wide ? -1 : min(rows, Math.floor(i / wide) - 1), turn: (i % wide) * round, side: -1 })),
      sheets: [{ wide, starts: Array.from({ length: lines - 1 }, (_, r) => r * wide), keep: [0, 1] }], alike: Int32Array.from({ length: all }, (_, i) => (i % wide === around ? i - around : i)), step: [1, 2],
    }
  }
  const spot = (i, turn) => ({ row: where.row[i], side: where.side[i], inner: where.side[i] >= 0 && where.place[i] > half, middle: where.place[i] < 0, turn: turn ?? (where.place[i] + max(0, where.side[i]) * half) * round })
  const drawn = [], wide = rowsAt.cloth / 2, loop = rowsAt.hems[0].inner - rowsAt.hems[0].hem
  for (let i = 0; i < cutAs.length; i++) {
    const [turn, row] = cutAs[i], from = drawnAt[i]
    drawn.push(from === -1 ? { row: -1, turn, side: -1 } : from < 0 ? drawn[i - loop] : { ...spot(curves[from][1], turn), row })
  }
  const starts = (from, size, to) => Array.from({ length: (to - from) / size }, (_, r) => from + r * size)
  return {
    knots: Array.from(net.up, (_, i) => spot(i)), drawn, alike: drape.alike, step: [2, 3],
    sheets: [{ wide, starts: starts(0, wide, rowsAt.hems[0].hem - drape.down * loop), keep: [0, 1, 2, 4, 5] }, ...rowsAt.hems.map(({ hem, inner }) => ({ wide: loop, starts: starts(hem - drape.down * loop, loop, inner), keep: [0] }))],
  }
}
/** A mesh with fewer points: one of `skip` rows, and one of `step` around. */
function thinned({ sheets, alike }, step, skip = 2) {
  const at = [], index = [], first = new Map()
  for (const { wide, starts, keep } of sheets) {
    const last = starts.length - 1, rows = [...keep]
    for (let r = keep.at(-1) + (skip > 1 || keep.length > 2 ? skip : 1); r < last; r += skip) rows.push(r)
    if (rows.at(-1) < last) rows.push(last)
    const many = (wide - 1) / step + 1
    rows.forEach((r, row) => {
      for (let k = 0; k < many; k++) {
        const n = at.push(starts[r] + k * step) - 1
        if (row && k) index.push(n - many - 1, n - 1, n - many, n - 1, n, n - many)
      }
    })
  }
  const same = at.map((i, n) => (first.has(alike[i]) || first.set(alike[i], n), first.get(alike[i])))
  return { at, index, same }
}

// What the points `at` of the mesh are made of: each is a mix of up to eight points of the net, or of those of the waistband. For shorts
// they are on curves, see drawn() in body/legs.js, and stand out for the folds.
function mixture({ around, curves, drawnAt, blend, cutAs, stand, upper }, { drawn }, at) {
  const from = new Uint16Array(at.length * 8), share = new Float32Array(at.length * 8), out = new Float32Array(at.length), band = new Uint8Array(at.length)
  at.forEach((i, n) => {
    const { row, turn } = drawn[i], k = (turn / (2 * PI)) * around
    let o = n * 8
    const add = (point, much) => ((from[o] = point), (share[o++] = much)), line = ([p, a, b, q, f], much) => {
      add(p, (much * (2 * f * f - f - f ** 3)) / 2), add(a, (much * (2 - 5 * f * f + 3 * f ** 3)) / 2), add(b, (much * (f + 4 * f * f - 3 * f ** 3)) / 2), add(q, (much * (f ** 3 - f * f)) / 2)
    }
    if (row < 0) {
      const a = Math.floor(k + 1e-4)
      band[n] = upper ? 1 : 0
      add(a % around, 1 - (k - a)), add((a + 1) % around, k - a)
    } else if (curves) {
      const t = cutAs[i][1] % 1 || 1
      line(curves[drawnAt[i]], t), line(curves[blend[i]], 1 - t)
      out[n] = stand[i]
    } else add(row * around + (Math.round(k) % around), 1)
  })
  return { from, share, out, band }
}
// Which way each point faces. Those in the same place face the same way.
function face(P, N, index, same) {
  N.fill(0)
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    for (let k = 0; k < 3; k++) {
      const o = same[index[i + k]] * 3
      N[o] += nx, N[o + 1] += ny, N[o + 2] += nz
    }
  }
  for (let i = 0; i < same.length; i++) {
    const o = same[i] * 3
    if (o === i * 3) {
      const q = 1 / (Math.sqrt(N[o] ** 2 + N[o + 1] ** 2 + N[o + 2] ** 2) || 1)
      N[o] *= q, N[o + 1] *= q, N[o + 2] *= q
    } else (N[i * 3] = N[o]), (N[i * 3 + 1] = N[o + 1]), (N[i * 3 + 2] = N[o + 2])
  }
}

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
  const hang = new Hang(body, kit, waist, null, over), { drape, plan: laid } = hang
  drape.follow(mesh, 1 / 60, false)
  const { position, normal, aRest, aWear } = drape.geometry.attributes, out = { position: [], normal: [], rest: [], wear: [], thigh: [], index: [] }
  const hip = joints.thighL[1], knee = joints.shinL[1], m = new T.Matrix4(), n = new T.Matrix3(), p = new T.Vector3()
  const begin = drape.ring.reduce((sum, { a: { i, j, s } }) => sum + mix(body.shapeAt[i * 3 + 1], body.shapeAt[j * 3 + 1], s), 0) / drape.around + (hip - body.joints[body.kit.boneAt.LeftUpLeg].y)
  // Its share for the thighs, and that of the right one: the skier's right is +x there and -x here.
  const share = ({ row, turn, side, inner, middle }) => {
    const y = begin - max(0, row) * drape.long, thigh = smooth(-0.22, 0.4, (hip - y) / (hip - knee)) * mix(0.8, 0.97, smooth(0.5, -0.5, cos(turn))), right = middle ? 0.5 : smooth(-0.55, 0.55, sin(turn))
    if (side < 0) return [thigh, right]
    const own = smooth(0, 4, row - drape.split)
    return [inner ? mix(thigh, 0.97, own) : thigh, mix(inner ? 0.5 : right, 1 - side, own)]
  }
  // Fewer points, and without the small folds at the waistband.
  const { at: few2, index } = thinned(laid, laid.step[1])
  for (const side of [1, -1]) {
    const base = out.position.length / 3
    for (const i of few2) {
      const [thigh, right] = share(laid.drawn[i])
      n.setFromMatrix4(blend(m, bones, thigh, right).invert())
      flip(p.fromBufferAttribute(normal, i).multiplyScalar(side)).applyMatrix3(n).normalize()
      out.normal.push(p.x, p.y, p.z)
      flip(p.fromBufferAttribute(position, i).addScaledVector(v.fromBufferAttribute(normal, i), (side < 0 ? -0.003 : 0) - (drape.stand?.[i] ?? 0))).applyMatrix4(m)
      out.position.push(p.x, p.y, p.z), out.rest.push(aRest.getX(i), aRest.getY(i), 0), out.wear.push(KIND, aWear.getY(i), right, 0), out.thigh.push(thigh)
    }
    for (let i = 0; i < index.length; i += 3) out.index.push(base + index[i], base + index[side > 0 ? i + 1 : i + 2], base + index[side > 0 ? i + 2 : i + 1])
  }
  // The one that is recorded has all its folds.
  const few = thinned(laid, laid.step[0]), full = thinned(laid, laid.step[0], 1), where = new Map(full.at.map((i, n) => [i, n]))
  const painted = ({ at, index, same }) => ({ same: Uint16Array.from(same), index: Uint16Array.from(index), rest: Float32Array.from(at.flatMap((i) => [aRest.getX(i), aRest.getY(i), 0])), wear: Float32Array.from(at.flatMap((i) => [KIND, aWear.getY(i), 0, 0])) })
  // To go on from there: the cloth, with only those points of the skin that it feels.
  const used = new Map(), own = (i) => (used.has(i) || used.set(i, used.size), used.get(i)), pin = (ring) => ring?.map(({ a, b, s }) => ({ a: { i: own(a.i), j: own(a.j), s: a.s }, b: { i: own(b.i), j: own(b.j), s: b.s }, s })) ?? null
  const still = drape.net.pinned * 3, cloth = { ...drape, points: Uint32Array.from(drape.points, own), ring: pin(drape.ring), upper: pin(drape.upper), pin: new Float32Array(still), pinned: new Float32Array(still) }
  if (drape.fork) {
    const on = ([i, j, s]) => [own(i), own(j), s]
    cloth.fork = { crotch: own(drape.fork.crotch), legs: drape.fork.legs.map((rows) => rows.map(({ near, far, behind, share }) => ({ near: on(near), far: on(far), behind: on(behind), share }))) }
    cloth.tacks = drape.tacks.map(({ back, front, out, ...t }) => ({ ...t, back: on(back), front: on(front), out: on(out) }))
  }
  for (const k of ['kit', 'geometry', 'laid', 'seat', 'settle', 'strands', 'curves', 'curved', 'cutAs', 'drawnAt', 'blend', 'alike', 'facing', 'stand', 'rowsAt', 'flat']) delete cloth[k]
  const all = [...used.keys()], count = laid.knots.length, live = {
    cloth, skin: Float32Array.from(all.flatMap((i) => (held.has(i) || mesh.getVertexPosition(i, a), held.get(i)))), high: Float32Array.from(all, (i) => body.kit.rest.array[i * 3 + 1]),
    stand: new Float32Array(count * 3), share: new Float32Array(laid.knots.flatMap(share)), air: new Float32Array(laid.knots.flatMap(({ row, turn }) => [row / drape.rows, turn])),
    shape: { ...painted(full), ...mixture(drape, laid, full.at), thighs: Float32Array.from(full.at.flatMap((i) => share(laid.drawn[i]))) },
  }
  for (let i = 0; i < count; i++) flip(p.fromArray(drape.at, i * 3)).applyMatrix4(blend(m, bones, live.share[i * 2], live.share[i * 2 + 1]).invert()).toArray(live.stand, i * 3)
  hang.dispose()
  live.few = { ...painted(few), at: Uint16Array.from(few.at, (i) => where.get(i)), share: Float32Array.from(few.at.flatMap((i) => share(laid.drawn[i]))) }
  live.few.shapes = recorded(live, joints)
  return { ...out, live }
}

/** The skirt that really hangs on the mountain. `live` is from `baked`, and `skeleton` is that of the skier. */
export class Swaying {
  constructor({ cloth, skin, high, stand, share, air, shape }, skeleton) {
    Object.assign(this, { skin, stand, share, air, skeleton, n: share.length / 2 })
    const { rest, wear, index } = shape, count = rest.length / 3, g = (this.geometry = new T.BufferGeometry()), set = (name, array, size) => g.setAttribute(name, new T.BufferAttribute(array, size))
    set('position', new Float32Array(count * 3), 3), set('normal', new Float32Array(count * 3), 3), set('aRest', rest, 3), set('aWear', wear, 4)
    set('aPaint', new Float32Array(count * 4).map((_, i) => (i % 4 < 3 ? 1 : 0)), 4)
    g.setIndex(new T.BufferAttribute(index, 1))
    // A copy, as what is stored must stay as it is.
    this.drape = Object.assign(Object.create((cloth.split ? Legs : Drape).prototype), structuredClone(cloth), { geometry: g, kit: { rest: { array: Float32Array.from({ length: high.length * 3 }, (_, i) => (i % 3 === 1 ? high[(i - 1) / 3] : 0)) } }, hung: false })
    // To begin anew takes the cloth a hundred steps. Here it takes the shape that is baked in.
    this.drape.settle = () => this.#rest()
    this.drape.sew = () => this.#sew(shape)
    this.bones = skeleton.uniform.value.map(() => new T.Matrix4())
    this.at = new T.Vector3(), this.to = new T.Vector3(), this.time = 0, this.force = new T.Vector3()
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
  #sew({ from, share, out, band, index, same }) {
    const { drape: { at, band: top }, geometry: { attributes: { position, normal } } } = this, P = position.array, N = normal.array
    for (let i = 0, o = 0; i < out.length; i++, o += 8) {
      const of = band[i] ? top : at
      let x = 0, y = 0, z = 0
      for (let k = o; k < o + 8; k++) {
        const s = share[k], p = from[k] * 3
        if (s) (x += of[p] * s), (y += of[p + 1] * s), (z += of[p + 2] * s)
      }
      P[i * 3] = x, P[i * 3 + 1] = y, P[i * 3 + 2] = z
    }
    face(P, N, index, same)
    for (let i = 0; i < out.length; i++) if (out[i]) (P[i * 3] += N[i * 3] * out[i]), (P[i * 3 + 1] += N[i * 3 + 1] * out[i]), (P[i * 3 + 2] += N[i * 3 + 2] * out[i])
    // Once more for the folds.
    if (this.drape.split) face(P, N, index, same)
    position.needsUpdate = normal.needsUpdate = true
  }
  /** Moves on by `dt` seconds. `felt` is what the skier feels, see loose.js. */
  follow(dt, felt) {
    const { drape, bones, force, air, n, to } = this
    felt.bones.forEach((m, i) => bones[i].copy(m))
    if (dt > 0) {
      dt = min(dt, 0.05)
      this.time += dt
      // Around each leg shorts catch less air than a skirt.
      drape.blown = true
      const airy = drape.split ? 0.35 - 0.2 * drape.flutter : 1
      flip(force.copy(felt.force)).multiplyScalar(airy)
      force.y = min(0, force.y)
      // On a slope it hangs straight down, and in a flip towards the feet.
      flip(to.copy(felt.below))
      force.addScaledVector(to.set(to.x, to.y + 1, to.z), drape.pull * smooth(0.45, 0.8, 1 - to.y))
      const { speed: S } = drape, t = this.time, gust = (drape.split ? 0.6 : 0.9) * (1 - drape.flutter) * min(1, felt.gust * 9) // very light cloth flutters by itself
      for (let i = drape.net.pinned; i < n; i++) {
        const low = air[i * 2], turn = air[i * 2 + 1], wave = gust * low * sin(t * 13 + turn * 4 - low * 5)
        S[i * 3] += (force.x * low - sin(turn) * wave) * dt, S[i * 3 + 1] += force.y * low * dt, S[i * 3 + 2] += (force.z * low - cos(turn) * wave) * dt
      }
    }
    if (dt > 0) flip(to.fromArray(felt.air)), blowOn(drape, air, to.x, to.y, to.z, this.time, dt)
    drape.follow(this.mesh, dt, false)
    if (!Number.isFinite(drape.at[this.n * 3 - 1])) this.#rest(), drape.sew()
  }
  dispose() {
    this.geometry.dispose()
  }
}

// Where each point is and how it faces, in `way`: 6 numbers for each, as on the standing figure. `thighs` is how each goes along with the
// thighs, see `blend`. `back` puts them there from how they are on `bones`, and otherwise they come from there.
function restated(way, { position: { array: P }, normal: { array: N } }, thighs, bones, back) {
  const H = bones[HIPS].elements, L = bones[LEFT].elements, R = bones[RIGHT].elements
  for (let i = 0, o = 0, w = 0; w < way.length; i += 2, o += 3, w += 6) {
    const t = thighs[i], r = t * thighs[i + 1], l = t - r, h = 1 - t, on = (e) => H[e] * h + L[e] * l + R[e] * r
    const a = on(0), b = on(1), c = on(2), d = on(4), e = on(5), f = on(6), g = on(8), j = on(9), k = on(10), x = on(12), y = on(13), z = on(14)
    if (back) {
      const A = e * k - f * j, B = c * j - b * k, C = b * f - c * e, q = 1 / (a * A + d * B + g * C), D = g * f - d * k, E = a * k - g * c, G = d * c - a * f, I = d * j - g * e, J = g * b - a * j, K = a * e - d * b
      const u = -P[o] - x, v = P[o + 1] - y, s = -P[o + 2] - z, m = -N[o], n = N[o + 1], p = -N[o + 2]
      way[w] = (A * u + D * v + I * s) * q, way[w + 1] = (B * u + E * v + J * s) * q, way[w + 2] = (C * u + G * v + K * s) * q
      way[w + 3] = (A * m + D * n + I * p) * q, way[w + 4] = (B * m + E * n + J * p) * q, way[w + 5] = (C * m + G * n + K * p) * q
    } else {
      const u = way[w], v = way[w + 1], s = way[w + 2], m = way[w + 3], n = way[w + 4], p = way[w + 5]
      P[o] = -(a * u + d * v + g * s + x), P[o + 1] = b * u + e * v + j * s + y, P[o + 2] = -(c * u + f * v + k * s + z)
      N[o] = -(a * m + d * n + g * p), N[o + 1] = b * m + e * n + j * p, N[o + 2] = -(c * m + f * n + k * p)
    }
  }
}
/** `Swaying` for another core: used like a `Net`. */
export class Hung {
  constructor(live) {
    const bones = BONES.map(() => new T.Matrix4())
    this.sway = new Swaying(live, { uniform: { value: bones } })
    this.felt = { bones, below: new T.Vector3(), force: new T.Vector3(), gust: 0, air: null }
    this.thighs = live.shape.thighs
    this.way = new Float32Array(this.thighs.length * 3)
  }
  step(dt, bones, below, push, blow, air) {
    const { felt, sway } = this
    felt.bones.forEach((m, i) => m.fromArray(bones, i * 16))
    felt.below.fromArray(below), felt.force.fromArray(push)
    Object.assign(felt, { gust: blow / 11, air })
    sway.follow(dt, felt)
    restated(this.way, sway.geometry.attributes, this.thighs, felt.bones, true)
  }
}
let core = null
/** The same as `Swaying`, and looks the same, but it is worked out on another core of the processor. Until that is ready, and where there is none, it is done here. */
export class Afar {
  constructor({ cloth, skin, high, stand, share, air, shape }, skeleton) {
    const live = { cloth, skin, high, stand, share, air, shape }
    this.here = new Swaying(live, skeleton)
    this.thighs = shape.thighs
    this.away = new Away(live, this.thighs.length * 3, (core ||= new Core(forHanging(import.meta.url))))
    this.geometry = this.here.geometry
  }
  follow(dt, felt) {
    const { away, here, geometry: { attributes } } = this
    if (!away.step(...felt.told(min(dt, 0.05))) || !away.known) return here.follow(dt, felt)
    // The bones may have moved on since.
    restated(away.way, attributes, this.thighs, felt.bones, false)
    attributes.position.needsUpdate = attributes.normal.needsUpdate = true
  }
  dispose() {
    this.away.dispose()
    this.here.dispose()
  }
}

// Lets it hang through all of the recorded movements, each as a shape on the standing figure.
function recorded(live, joints) {
  const { few } = live, n = few.at.length, skeleton = new Skeleton(), m = new T.Matrix4(), p = new T.Vector3()
  skeleton.fit(joints)
  glide(skeleton)
  const felt = new Felt(skeleton), sway = new Swaying(live, skeleton), { position } = sway.geometry.attributes, take = () => {
    const to = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) flip(p.fromBufferAttribute(position, few.at[i])).applyMatrix4(blend(m, felt.bones, few.share[i * 2], few.share[i * 2 + 1]).invert()).toArray(to, i * 3)
    return to
  }
  const shapes = record(skeleton, (dt, ...air) => (felt.follow(dt, ...air), sway.follow(dt, felt)), take)
  sway.dispose()
  return shapes
}

/** The skirt as a blend of what was recorded. It takes next to no time. */
export class Recorded {
  constructor({ few }) {
    const n = few.at.length, g = (this.geometry = new T.BufferGeometry()), set = (name, array, size) => g.setAttribute(name, new T.BufferAttribute(array, size))
    set('position', new Float32Array(n * 3), 3), set('normal', new Float32Array(n * 3), 3), set('aRest', few.rest, 3), set('aWear', few.wear, 4)
    set('aPaint', new Float32Array(n * 4).map((_, i) => (i % 4 < 3 ? 1 : 0)), 4)
    g.setIndex(new T.BufferAttribute(few.index, 1))
    Object.assign(this, { few, n, mix: new Mix(few.shapes), now: new Float32Array(n * 3) })
  }
  follow(dt, { bones }, vy, p, speed) {
    const { few: { shapes, share, same, index }, n, geometry } = this, now = this.mix.blend(shapes.base, this.now, dt, vy, p, speed)
    const { array: P } = geometry.attributes.position, { array: N } = geometry.attributes.normal, H = bones[HIPS].elements, L = bones[LEFT].elements, R = bones[RIGHT].elements
    for (let i = 0; i < n; i++) {
      const x = now[i * 3], y = now[i * 3 + 1], z = now[i * 3 + 2], t = share[i * 2], r = share[i * 2 + 1] * t, l = t - r, h = 1 - t
      for (let c = 0; c < 3; c++) {
        const v = (H[c] * h + L[c] * l + R[c] * r) * x + (H[c + 4] * h + L[c + 4] * l + R[c + 4] * r) * y + (H[c + 8] * h + L[c + 8] * l + R[c + 8] * r) * z + H[c + 12] * h + L[c + 12] * l + R[c + 12] * r
        P[i * 3 + c] = c === 1 ? v : -v
      }
    }
    face(P, N, index, same)
    geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = true
  }
  dispose() {
    this.geometry.dispose()
  }
}
