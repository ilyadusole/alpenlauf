// Cloth that hangs: a skirt that is wider than the body, falls in folds and lies over the thighs of whoever sits. It is a net of points that
// starts at a ring around the waist. In every frame it falls a little, its threads keep their length, and it stays outside of the skin.
import * as T from 'three'
import { level, around } from './skirt.js'
import { Sewn } from './sewn.js'

const { min, max, abs, hypot, cos, sin, sqrt, ceil, floor, round, exp, PI } = Math
export const AROUND = 96, HEM = 0.004
const STEP = 0.021, FOLDS = 11
const SHUT = 0.022, PATIENCE = 0.3, THICK = 0.015, APART = 0.021, NEAR = 0.05, WIDE = NEAR * 2 // how far the points of the skin that it feels are apart, and how far off it feels them
const PARTS = 5, WEIGHT = 9.8, AIR = 2.2, GRIP = 0.02, FAST = 7 // steps in one frame, gravity, how soon air and skin slow it down, and what is too fast to be a movement
const v = new T.Vector3()

// The points of the skin that cloth can touch, some way apart, each with those around it in order: which way the skin faces there.
function skinOf(kit, high) {
  const R = kit.rest.array, L = kit.limb.array, cells = new Map(), kept = [], key = (x, y, z) => `${Math.floor(x / APART)},${Math.floor(y / APART)},${Math.floor(z / APART)}`
  const about = (x, y, z, by) => {
    const all = []
    for (let i = -by; i <= by; i++) for (let j = -by; j <= by; j++) for (let k = -by; k <= by; k++) all.push(...(cells.get(key(x + i * APART, y + j * APART, z + k * APART)) ?? []))
    return all
  }
  for (let i = 0; i < kit.count; i++) {
    const x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2]
    if (y > high || L[i * 3] > 0 || kit.eye[i] || kit.part[i] === 1) continue
    // What lies deep between the legs it never reaches.
    if (y < 0.93 && y > 0.7 && abs(x) < 0.022) continue
    if (about(x, y, z, 1).some((k) => hypot(R[kept[k] * 3] - x, R[kept[k] * 3 + 1] - y, R[kept[k] * 3 + 2] - z) < APART * 0.8)) continue
    const at = key(x, y, z)
    cells.set(at, [...(cells.get(at) ?? []), kept.push(i) - 1])
  }
  const fans = kept.map((i, own) => {
    const x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2], n = facing(kit, i)
    const a = new T.Vector3(abs(n.x) < 0.8 ? 1 : 0, 0, abs(n.x) < 0.8 ? 0 : 1).cross(n).normalize(), b = n.clone().cross(a), turns = []
    for (const k of about(x, y, z, 2)) {
      if (k === own || (x > 0) !== (R[kept[k] * 3] > 0) && y < 0.8) continue
      v.fromArray(R, kept[k] * 3).sub({ x, y, z })
      const far = v.length()
      if (far < APART * 2.3 && abs(v.dot(n)) < far * 0.75) turns.push([Math.atan2(v.dot(b), v.dot(a)), k, far])
    }
    // The nearest in each of eight directions.
    const best = Array(8).fill(null)
    for (const t of turns) {
      const s = Math.floor(((t[0] + PI) / (2 * PI)) * 7.999)
      if (!best[s] || t[2] < best[s][2]) best[s] = t
    }
    return best.filter(Boolean).map((t) => t[1])
  })
  return { points: Uint32Array.from(kept), fans, bottom: kept.flatMap((i, k) => (R[i * 3 + 1] > 0.78 && R[i * 3 + 1] < 1.06 ? [k] : [])), calf: kept.flatMap((i, k) => (R[i * 3 + 1] < 0.44 ? [k] : [])) }
}
const faces = new WeakMap()
// Which way the skin of the average figure faces.
function facing(kit, i) {
  if (!faces.has(kit)) {
    const g = new T.BufferGeometry().setIndex(new T.BufferAttribute(kit.coarse, 1)).setAttribute('position', new T.BufferAttribute(kit.rest.array.slice(0, kit.count * 3), 3))
    g.computeVertexNormals()
    faces.set(kit, g.attributes.normal.array)
  }
  return new T.Vector3().fromArray(faces.get(kit), i * 3)
}
// The ring at the waist, with its points as far apart as each other: [i, j, share of j] twice for each, and how much of the second.
function ringAt(kit, y) {
  const R = kit.rest.array, all = level(kit, y).map(([i, j, s]) => ({ i, j, s, x: R[i * 3] * (1 - s) + R[j * 3] * s, z: R[i * 3 + 2] * (1 - s) + R[j * 3 + 2] * s }))
  const mz = all.reduce((sum, p) => sum + p.z, 0) / all.length
  // From the middle of the back, by way of the right, all around.
  for (const p of all) p.turn = (Math.atan2(-p.x, -(p.z - mz)) + 2 * PI) % (2 * PI)
  all.sort((a, b) => a.turn - b.turn)
  const far = [0]
  all.forEach((p, k) => far.push(far[k] + hypot(all[(k + 1) % all.length].x - p.x, all[(k + 1) % all.length].z - p.z)))
  const whole = far.at(-1)
  let k = 0
  return Array.from({ length: AROUND }, (_, n) => {
    const at = (n / AROUND) * whole
    while (far[k + 1] < at) k++
    return { a: all[k], b: all[(k + 1) % all.length], s: (at - far[k]) / (far[k + 1] - far[k] || 1) }
  })
}

const felt = new WeakMap()

/**
 * Which threads tie the points of a net: `up` and `up2` are the points above each and `on` and `on2` those next to it, or -1. The first
 * `pinned` points go where the body does. `root` is the pinned point that each hangs from, and `deep` how many threads below that it is.
 */
export function net(count, pinned) {
  const all = { pinned }
  for (const k of ['up', 'up2', 'on', 'on2', 'root', 'deep']) all[k] = new Int32Array(count).fill(-1)
  return all
}

export class Drape {
  /** `from` is where it begins and `to` where it ends, on the average figure. One with a waistband goes on up to `top`. `how` is how it is sewn, see sewn.js. */
  constructor(kit, from, to, top = 0, how = null) {
    Object.assign(this, { kit, top, around: AROUND })
    this.rows = min(34, max(this.fewest ?? 9, round((from - to) / STEP)))
    Object.assign(this, { from, to })
    this.how = how
    // Every cloth feels the same points, so that one can go on from another.
    if (!felt.has(kit)) felt.set(kit, skinOf(kit, 1.13))
    Object.assign(this, felt.get(kit))
    const { rows } = this, links = (this.net = this.knit()), count = links.up.length, still = links.pinned
    Object.assign(this, { ring: ringAt(kit, from), upper: top ? ringAt(kit, top) : null })
    const many = this.points.length
    this.high = new Float32Array(many)
    this.now = new Float32Array(many * 3), this.was = new Float32Array(many * 3), this.mid = new Float32Array(many * 3), this.old = new Float32Array(many * 3), this.up = new Float32Array(many * 3)
    this.next = new Int32Array(many) // the next point of the skin in the same cell
    this.cells = new Int32Array(4096)
    this.at = new Float32Array(count * 3), this.before = new Float32Array(count * 3), this.speed = new Float32Array(count * 3)
    this.touch = new Float32Array(count * 7) // for each point: which way the skin faces, how far out it is, and how that moves
    this.wide = new Float32Array(rows + 1)
    this.gap = new Float32Array(count), this.drop = new Float64Array(count), this.pairs = new Uint16Array(count * 8), this.after = new Int32Array(count), this.held = new Uint8Array(count), this.shut = new Uint8Array(many)
    this.pin = new Float32Array(still * 3), this.pinned = new Float32Array(still * 3)
    this.drawn(how)
  }
  // The threads of a plain round one: rows of points, one under the other.
  knit() {
    const { rows, cutAt = -9, cutFrom = 99 } = this, W = AROUND, all = net((rows + 1) * W, W)
    for (let r = 0, i = 0; r <= rows; r++) for (let n = 0; n < W; n++, i++) {
      all.root[i] = n, all.deep[i] = r
      if (!r) continue
      all.up[i] = i - W
      if (r > 1) all.up2[i] = i - 2 * W
      // Where it is open nothing ties one side to the other.
      if (r <= cutFrom || n !== cutAt) all.on[i] = r * W + ((n + 1) % W)
      if (r <= cutFrom || (n !== cutAt && (n + 1) % W !== cutAt)) all.on2[i] = r * W + ((n + 2) % W)
    }
    return all
  }
  // Its mesh.
  drawn(how) {
    const { rows, from, to, top } = this, lines = rows + 3, n = lines * (AROUND + 1), index = []
    for (let r = 0; r + 1 < lines; r++) for (let k = 0; k < AROUND; k++) {
      const a = r * (AROUND + 1) + k, b = a + AROUND + 1
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
    this.geometry = new T.BufferGeometry().setIndex(index)
    for (const [k, size] of [['position', 3], ['normal', 3], ['aRest', 3], ['aLimb', 3], ['aCut', 3], ['aPiece', 1]]) this.geometry.setAttribute(k, new T.BufferAttribute(new Float32Array(n * size), size))
    const { aRest, aLimb } = this.geometry.attributes
    for (let r = 0; r < lines; r++) for (let k = 0; k <= AROUND; k++) {
      const down = min(rows, max(0, r - 1)) / rows, turn = (k / AROUND) * 2 * PI
      aRest.setXYZ(r * (AROUND + 1) + k, -0.14 * sin(turn), !r && top ? top : from + (to - from) * down, -0.14 * cos(turn)), aLimb.setXYZ(r * (AROUND + 1) + k, -1, -1, 1)
    }
    if (how) this.geometry = (this.sewn = new Sewn(this, how)).geometry
  }
  /** Opens it below row `from`, after the point `at` of each row. */
  open(at, from) {
    Object.assign(this, { cutAt: at % AROUND, cutFrom: from })
    this.net = this.knit()
  }
  of(piece) {
    this.geometry.attributes.aPiece.array.fill(piece)
    this.geometry.attributes.aPiece.needsUpdate = true
    return this
  }
  /** How high it stands on the skin, over what is worn under it. */
  over(raise, own) {
    this.points.forEach((i, k) => (this.high[k] = raise[i] + own))
    const lift = (ring) => ring.map(({ a, b, s }) => own + max(raise[a.i], raise[a.j]) * (1 - s) + max(raise[b.i], raise[b.j]) * s)
    this.lift = lift(this.ring)
    if (this.upper) this.liftUpper = lift(this.upper)
    return this
  }
  /** Cuts it for a body: `laid` has its points `at` where they are when it stands still, and how `long` its legs are next to those of the average figure; `flare` how much wider it gets, 0 to 1, or `spread` that in metres for each metre it is long; for the others see feel(). */
  fit(laid, { flare, soft, weight, spread }) {
    const { kit, rows, from, to } = this
    this.laid = laid.at
    this.long = ((from - to) * laid.long) / rows
    const girth = (y) => {
      const flat = []
      for (const [i, j, s] of level(kit, y)) flat.push(laid.at[i * 3] * (1 - s) + laid.at[j * 3] * s, laid.at[i * 3 + 2] * (1 - s) + laid.at[j * 3 + 2] * s, 0)
      const line = around(flat)
      return line.reduce((sum, p, k) => sum + hypot(flat[p] - flat[line[(k + 1) % line.length]], flat[p + 1] - flat[line[(k + 1) % line.length] + 1]), 0)
    }
    const waist = girth(from), more = 2 * PI * (spread ?? 0.62 + 0.38 * flare)
    const ease = this.ease ?? 1
    let least = 0
    for (let k = 0; k <= rows; k++) {
      const y = from + ((to - from) * k) / rows
      // Wide enough for the hips of anyone, whatever its cut.
      if (y > 0.8) least = max(least, girth(y) * (1 + 0.03 * ease) + 0.03 * ease)
      this.wide[k] = (max(waist + more * k * this.long, min(least, waist + 7 * k * this.long)) + (this.fuller?.(k * this.long, waist) ?? 0)) / AROUND
    }
    this.body = least
    this.gaps(more)
    this.feel({ soft, weight })
    this.fresh = true
    if (this.sewn) {
      this.sewn.fit()
      return this
    }
    // Its cut, for the pattern on it: a ring around a middle that is further off the less it widens.
    this.cuts(waist / more, more / (2 * PI))
    return this
  }
  cuts(off, share) {
    const { aCut } = this.geometry.attributes
    for (let i = 0; i < aCut.count; i++) aCut.setXYZ(i, ((i % (AROUND + 1)) / AROUND) * 2 * PI, off + min(this.rows, max(0, floor(i / (AROUND + 1)) - 1)) * this.long, share)
    aCut.needsUpdate = true
  }
  // How far each point is from the next one around, and from the one above.
  gaps() {
    this.drop.fill(this.long)
    for (let i = 0; i < this.gap.length; i++) this.gap[i] = this.wide[floor(i / AROUND)]
  }
  /** How soft and how heavy its cloth is, from 0 to 1. Light cloth floats, and heavy cloth falls straight and hardly swings out. */
  feel({ soft = 0.5, weight = 0.5 }) {
    // Very light cloth flutters.
    return Object.assign(this, { soft, flutter: max(0, 1 - weight / 0.35), air: AIR * max(0.8, 5 ** (1 - 2 * weight)), pull: WEIGHT * 3 ** (weight * 2 - 1) })
  }
  /** Goes on from how another one hangs, which was longer or shorter, or began higher or lower. */
  take(other) {
    // From a very different height, or much longer than before, it is hung anew.
    if (!other.hung || other.constructor !== this.constructor || abs(other.from - this.from) > 0.025 || other.to - this.to > 0.1) return this
    this.along(other, ((other.from - this.from) * this.long * this.rows) / (this.from - this.to))
    for (const k of ['pin', 'pinned']) this[k].set(other[k].subarray(0, AROUND * 3))
    this.now.set(other.now)
    this.hung = true
    return this
  }
  // Puts each point where the other one, which begins `lower`, is as far down.
  along(other, lower) {
    for (let r = 0; r <= this.rows; r++) {
      // What is above the other's upper edge goes straight up from there.
      const down = r * this.long + lower, at = max(0, down / other.long), above = max(0, -down), a = min(other.rows - 1, Math.floor(at)), s = at - a
      for (let i = 0; i < AROUND * 3; i++) {
        const p = other.at[a * AROUND * 3 + i], q = other.at[(a + 1) * AROUND * 3 + i]
        this.at[r * AROUND * 3 + i] = p + (q - p) * s + (i % 3 === 1 ? above : 0)
      }
    }
  }
  /** Moves on by `dt` seconds, around the body as that is now. `mesh` is its skin, and `sits` whether that is on a chair. */
  follow(mesh, dt, sits) {
    const { now, was, points, kit, to } = this
    was.set(now)
    points.forEach((i, k) => mesh.getVertexPosition(i, v).toArray(now, k * 3))
    // How far skin has moved, any of it and that under the skirt.
    let far = 0, near = 0
    for (let i = 0; i < now.length; i += 3) {
      const d = abs(now[i] - was[i]) + abs(now[i + 1] - was[i + 1]) + abs(now[i + 2] - was[i + 2])
      if (d > far) far = d
      if (d > near && kit.rest.array[points[i / 3] * 3 + 1] > to - 0.06) near = d
    }
    // It sits on a stool, which ends behind the bottom, beside the thighs and before the hollow of the knees.
    this.seat = sits ? { y: this.bottom.reduce((m, k) => min(m, now[k * 3 + 1]), 9) - 0.002, front: this.calf.reduce((m, k) => min(m, now[k * 3 + 2]), 9) - 0.02, back: this.bottom.reduce((m, k) => min(m, now[k * 3 + 2]), 9) - 0.01, side: 0.2 } : null
    this.pins(mesh)
    if (!this.hung || far > min(0.04 + FAST * min(dt, 0.1), this.split ? 0.25 : 9)) this.settle()
    else if (dt > 0.0005 || far > 0.0005 || this.fresh) {
      this.rush = dt > 0.0005 ? near / dt : 0
      const time = dt > 0.0005 ? min(dt, 0.05) : 0.016, many = min(6, max(this.fresh ? 3 : 1, ceil(time / 0.018), ceil(near / 0.045)))
      for (let k = 1; k <= many; k++) this.step(time / many, k / many, 1 / many, was, this.air)
      // Cloth that is still caught when nothing holds it any more, as after a deep squat, is hung anew.
      this.stuck = this.snags() > 5 ? (this.stuck ?? 0) + time : 0
      if (this.stuck > PATIENCE) this.settle(true)
    } else return
    this.fresh = false
    this.sew()
  }
  // How many threads are far too long, unless skin holds some of the cloth.
  snags() {
    const { at, held, drop, net: { up, pinned } } = this
    let n = 0, tight = 0
    for (let i = pinned; i < held.length; i++) {
      if (up[i] < 0) continue
      const a = i * 3, b = up[i] * 3
      if ((at[a] - at[b]) ** 2 + (at[a + 1] - at[b + 1]) ** 2 + (at[a + 2] - at[b + 2]) ** 2 > (drop[i] * 2) ** 2) n++
      tight += held[i]
    }
    return tight > 12 ? 0 : n
  }
  // Where the ring is now, and where it was.
  pins(mesh) {
    const { pin } = this
    this.pinned.set(pin)
    this.lay(mesh, this.ring, this.lift, pin)
    if (this.upper) this.lay(mesh, this.upper, this.liftUpper, (this.band ??= new Float32Array(AROUND * 3)))
  }
  // Puts a ring of cloth around the body as it is now.
  lay(mesh, ring, lift, pin) {
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
    const of = (i, to) => mesh.getVertexPosition(i, to), spot = ({ i, j, s }, to) => of(i, to).lerp(of(j, v), s)
    ring.forEach((p, n) => spot(p.a, a).lerp(spot(p.b, b), p.s).toArray(pin, n * 3))
    // Cloth is taut from one side of a hollow to the other, as over the cleft of the bottom.
    if (this.upper) {
      const flat = []
      for (let n = 0; n < AROUND; n++) flat.push(pin[n * 3], pin[n * 3 + 2], 0)
      const line = around(flat).map((p) => p / 3).sort((p, q) => p - q)
      line.forEach((p, k) => {
        const q = line[(k + 1) % line.length], many = (q - p + AROUND) % AROUND
        // Each point stays as high as it is: in a crouch the ends of the hollow lie far lower, and which ones they are can change at any time.
        for (let m = 1; m < many; m++) for (let c = 0, n = (p + m) % AROUND; c < 3; c += 2) pin[n * 3 + c] = pin[p * 3 + c] + ((pin[q * 3 + c] - pin[p * 3 + c]) * m) / many
      })
    }
    // Even, and outwards from the skin.
    for (let round = 0; round < 3; round++) {
      const old = pin.slice()
      for (let n = 0; n < AROUND; n++) for (let k = 0; k < 3; k++) pin[n * 3 + k] = old[n * 3 + k] / 2 + (old[((n + 1) % AROUND) * 3 + k] + old[((n + AROUND - 1) % AROUND) * 3 + k]) / 4
    }
    const axis = c.set(0, 0, 0), old = pin.slice()
    for (let n = 1; n + 1 < AROUND; n++) axis.add(b.fromArray(old, n * 3).sub(v.fromArray(old, 0)).cross(a.fromArray(old, n * 3 + 3).sub(v)))
    axis.normalize()
    for (let n = 0; n < AROUND; n++) {
      a.fromArray(old, ((n + 1) % AROUND) * 3).sub(b.fromArray(old, ((n + AROUND - 1) % AROUND) * 3)).cross(axis).normalize()
      for (let k = 0; k < 3; k++) pin[n * 3 + k] += a.getComponent(k) * lift[n]
    }
  }
  // Begins anew: hangs around the body as it stands still, and goes along while that moves to where it is now.
  settle(quick = false) {
    this.calm = true
    this.stuck = 0
    const { now, points, laid, at, speed, rows, wide, pin, long } = this, stand = new Float32Array(now.length), end = now.slice(), goal = pin.slice(), ring = this.ring, a = [0, 0, 0]
    points.forEach((i, k) => stand.set(laid.subarray(i * 3, i * 3 + 3), k * 3))
    const begin = new Float32Array(pin.length)
    ring.forEach(({ a: p, b: q, s }, n) => {
      for (let k = 0; k < 3; k++) begin[n * 3 + k] = (laid[p.i * 3 + k] * (1 - p.s) + laid[p.j * 3 + k] * p.s) * (1 - s) + (laid[q.i * 3 + k] * (1 - q.s) + laid[q.j * 3 + k] * q.s) * s
    })
    for (let n = 0; n < AROUND; n++) for (let k = 0; k < 3; k++) a[k] += begin[n * 3 + k] / AROUND
    for (let r = 0; r <= rows; r++) for (let n = 0; n < AROUND; n++) {
      const i = (r * AROUND + n) * 3, turn = (n / AROUND) * 2 * PI, x = begin[n * 3] - a[0], z = begin[n * 3 + 2] - a[2], all = (wide[r] * AROUND) / (2 * PI) - (wide[0] * AROUND) / (2 * PI), out = min(all, (this.steep ?? 9) * r * long), more = min(0.035, (all - out) * 0.6), far = hypot(x, z) || 1
      // In folds, not all alike.
      const by = 1 + (0.72 * out + (0.3 * out + more) * cos(FOLDS * turn + 0.7 * sin(2 * turn + 1) + 0.5 * sin(3 * turn))) / far + 0.02
      at[i] = a[0] + x * by, at[i + 1] = begin[n * 3 + 1] - sqrt(max(0.2, 1 - (out / (r * long || 1)) ** 2)) * r * long, at[i + 2] = a[2] + z * by
    }
    this.begin?.(begin)
    speed.fill(0)
    const from = stand.slice(), first = begin.slice(), { seat } = this
    this.sits = seat ?? (this.bent ? {} : null)
    let far = 0
    for (let i = 0; i < end.length; i++) far = max(far, abs(end[i] - stand[i]))
    now.set(from)
    const c = [0, 0, 0]
    for (let n = 0; n < AROUND * 3; n++) c[n % 3] += goal[n] / AROUND
    const many = min(54, ceil(far / 0.02)) + 2
    for (let k = 1; k <= many + (quick ? 8 : 48); k++) {
      const t = min(1, k / many), s = min(1, (k - 1) / many)
      this.was.set(now)
      // The legs swing around the hips to where they are, so that they lift the cloth.
      for (let i = 0; i < end.length; i += 3) {
        const x = from[i] - a[0], y = from[i + 1] - a[1], z = from[i + 2] - a[2], X = end[i] - c[0], Y = end[i + 1] - c[1], Z = end[i + 2] - c[2], p = hypot(x, y, z), q = hypot(X, Y, Z)
        const turn = Math.acos(max(-0.999, min(1, (x * X + y * Y + z * Z) / (p * q)))), u = turn < 0.01 ? 1 - t : (sin((1 - t) * turn) / sin(turn)) * (1 - t + (t * q) / p), w = turn < 0.01 ? t : (sin(t * turn) / sin(turn)) * (t + ((1 - t) * p) / q)
        now[i] = a[0] + (c[0] - a[0]) * t + x * u + X * w, now[i + 1] = a[1] + (c[1] - a[1]) * t + y * u + Y * w, now[i + 2] = a[2] + (c[2] - a[2]) * t + z * u + Z * w
      }
      for (let i = 0; i < pin.length; i++) (this.pinned[i] = first[i] + (goal[i] - first[i]) * s), (pin[i] = first[i] + (goal[i] - first[i]) * t)
      this.seat = t < 1 ? null : seat
      this.step(0.016, 1, 1, this.was, !quick && k > many + 40 ? 14 : 9)
    }
    now.set(end), pin.set(goal)
    speed.fill(0)
    this.hung = true, this.calm = false, this.sits = null
  }
  // How strongly air makes it flutter: a little at rest, and more the faster the body moves in it. Not while it is hung.
  gust(time) {
    if (this.calm) return 0
    const { pin, flutter } = this, now = (this.middleOf = [0, 0, 0])
    for (let n = 0; n < AROUND * 3; n++) now[n % 3] += pin[n] / AROUND
    this.clock = (this.clock ?? 0) + time
    this.wind = (this.wind ?? 0) + (min(3, this.rush ?? 0) - (this.wind ?? 0)) * min(1, time * 5)
    return flutter * (5 + 7.5 * this.wind)
  }
  // Whether two points are so close in the net that nothing has to keep them apart.
  beside(i, k) {
    const across = abs((i % AROUND) - (k % AROUND))
    return min(across, AROUND - across) < 3 && floor(i / AROUND) - floor(k / AROUND) < 3
  }
  // One step of `time` seconds, at the end of which the skin is `share` of the way from where it was; `part` is how much of the way that is.
  step(time, share, part, was, air) {
    const { shut, held, now, mid, old, up, fans, points, high, cells, next, at, before, speed, touch, gap, drop, pin, pinned, soft } = this, { up: above, up2, on, on2, root, deep, pinned: still } = this.net, many = points.length, count = above.length
    // The skin at the end of this step, and at its begin: what a point is next to then, it stays in front of.
    for (let i = 0; i < mid.length; i++) (mid[i] = was[i] + (now[i] - was[i]) * share), (old[i] = was[i] + (now[i] - was[i]) * (share - part))
    cells.fill(-1)
    const cell = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 4095, F = Math.floor
    for (let k = 0; k < many; k++) {
      const x = mid[k * 3], y = mid[k * 3 + 1], z = mid[k * 3 + 2], fan = fans[k]
      let nx = 0, ny = 0, nz = 0
      for (let f = 0; f < fan.length; f++) {
        const p = fan[f] * 3, q = fan[(f + 1) % fan.length] * 3, ax = mid[p] - x, ay = mid[p + 1] - y, az = mid[p + 2] - z, bx = mid[q] - x, by = mid[q + 1] - y, bz = mid[q + 2] - z
        nx += ay * bz - az * by, ny += az * bx - ax * bz, nz += ax * by - ay * bx
      }
      const l = 1 / (hypot(nx, ny, nz) || 1), h = cell(F(old[k * 3] / WIDE), F(old[k * 3 + 1] / WIDE), F(old[k * 3 + 2] / WIDE))
      up[k * 3] = nx * l, up[k * 3 + 1] = ny * l, up[k * 3 + 2] = nz * l
      next[k] = cells[h], cells[h] = k
    }
    // Where skin meets skin, as thigh and calf in a squat, what is between is held.
    if (share <= part) for (let k = 0; k < many; k++) {
      const p = k * 3, x = old[p], y = old[p + 1], z = old[p + 2], cx = F(x / WIDE - 0.5), cy = F(y / WIDE - 0.5), cz = F(z / WIDE - 0.5)
      shut[k] = 0
      for (let a = 0; a < 2 && !shut[k]; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) for (let q = cells[cell(cx + a, cy + b, cz + c)]; q >= 0; q = next[q]) {
        const o = q * 3
        if (up[p] * up[o] + up[p + 1] * up[o + 1] + up[p + 2] * up[o + 2] < -0.35 && (old[o] - x) ** 2 + (old[o + 1] - y) ** 2 + (old[o + 2] - z) ** 2 < SHUT * SHUT) shut[k] = 1
      }
      if (this.never?.[k]) shut[k] = 0
    }
    // What each point of the cloth has to stay in front of.
    for (let i = still; i < count; i++) {
      const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], cx = F(x / WIDE - 0.5), cy = F(y / WIDE - 0.5), cz = F(z / WIDE - 0.5), t = i * 7
      let least = NEAR * NEAR, best = -1
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) for (let k = cells[cell(cx + a, cy + b, cz + c)]; k >= 0; k = next[k]) {
        const d = (old[k * 3] - x) ** 2 + (old[k * 3 + 1] - y) ** 2 + (old[k * 3 + 2] - z) ** 2
        if (d < least) (least = d), (best = k)
      }
      touch[t + 3] = -9
      held[i] = best < 0 ? 0 : shut[best]
      if (best < 0) continue
      // Evened out over those around it that face about the same way.
      const bx = up[best * 3], by = up[best * 3 + 1], bz = up[best * 3 + 2], fan = fans[best]
      let sum = 0, nx = 0, ny = 0, nz = 0, d = 0, mx = 0, my = 0, mz = 0
      for (let f = -1; f < fan.length; f++) {
        const k = f < 0 ? best : fan[f], p = k * 3, dx = x - old[p], dy = y - old[p + 1], dz = z - old[p + 2], alike = up[p] * bx + up[p + 1] * by + up[p + 2] * bz
        if (alike < 0.3) continue
        const w = 1 / (dx * dx + dy * dy + dz * dz + 1e-4)
        sum += w, nx += w * up[p], ny += w * up[p + 1], nz += w * up[p + 2], d += w * (mid[p] * up[p] + mid[p + 1] * up[p + 1] + mid[p + 2] * up[p + 2] + high[k])
        mx += w * (now[p] - was[p]), my += w * (now[p + 1] - was[p + 1]), mz += w * (now[p + 2] - was[p + 2])
      }
      const l = 1 / (hypot(nx, ny, nz) || 1)
      touch[t] = nx * l, touch[t + 1] = ny * l, touch[t + 2] = nz * l, touch[t + 3] = d * l
      touch[t + 4] = (mx / sum) * (part / PARTS), touch[t + 5] = (my / sum) * (part / PARTS), touch[t + 6] = (mz / sum) * (part / PARTS)
    }
    // Which parts of the cloth are about to touch each other: they are kept `THICK` apart, so that it does not fold through itself.
    const { pairs, after } = this, wall = THICK * 1.3, broad = wall * 2
    let met = 0
    cells.fill(-1)
    for (let i = still; i < count; i++) {
      const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], cx = F(x / broad - 0.5), cy = F(y / broad - 0.5), cz = F(z / broad - 0.5)
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) for (let k = cells[cell(cx + a, cy + b, cz + c)]; k >= 0; k = after[k]) {
        if ((at[k * 3] - x) ** 2 + (at[k * 3 + 1] - y) ** 2 + (at[k * 3 + 2] - z) ** 2 > wall * wall || met + 2 > pairs.length) continue
        if (this.beside(i, k)) continue
        pairs[met++] = i, pairs[met++] = k
      }
      const h = cell(F(x / broad), F(y / broad), F(z / broad))
      after[i] = cells[h], cells[h] = i
    }
    const light = this.flutter > 0 || (this.calm && this.carried), h = time / PARTS, slow = exp(-air * h), fall = (light && this.calm ? 1.6 * WEIGHT : this.pull) * h * h, P = still, blow = this.flutter ? this.gust(time) * h * h : 0, { clock = 0 } = this, cx = blow && this.middleOf[0], cz = blow && this.middleOf[2]
    // Two points stay `long` apart: no more, and with `less` 1 no less either.
    const tie = (i, j, long, give, only) => {
      const a = i * 3, b = j * 3, x = at[b] - at[a], y = at[b + 1] - at[a + 1], z = at[b + 2] - at[a + 2], d = sqrt(x * x + y * y + z * z) || 1e-6, off = d - long
      if (only * off < 0) return
      const s = (off / d) * give, p = i < P ? 0 : j < P ? 1 : 0.5, q = j < P ? 0 : i < P ? 1 : 0.5
      at[a] += x * s * p, at[a + 1] += y * s * p, at[a + 2] += z * s * p, at[b] -= x * s * q, at[b + 1] -= y * s * q, at[b + 2] -= z * s * q
    }
    // The body takes some of the air around it along, or very light cloth would stay behind. So do shorts while they are hung (`carried`).
    const taken = [0, 0, 0]
    if (light) for (let n = 0; n < AROUND * 3; n++) taken[n % 3] += ((pin[n] - pinned[n]) / AROUND) * (part / time) * (this.calm ? 1 : 0.65) * (1 - slow) * h
    const { extra } = this.net, bend = 1.85 - 0.45 * soft, stiff = 0.3 - 0.2 * soft
    for (let part_ = 1; part_ <= PARTS; part_++) {
      const along = share - part * (1 - part_ / PARTS)
      for (let i = 0; i < P * 3; i++) at[i] = pinned[i] + (pin[i] - pinned[i]) * along
      for (let i = P * 3; i < count * 3; i += 3) {
        before[i] = at[i], before[i + 1] = at[i + 1], before[i + 2] = at[i + 2]
        at[i] += speed[i] * h, at[i + 1] += speed[i + 1] * h - fall, at[i + 2] += speed[i + 2] * h
        if (!light) continue
        at[i] += taken[0], at[i + 1] += taken[1], at[i + 2] += taken[2]
        if (!blow) continue
        // Waves run down along it, out and in, the more the further it is from where it is held.
        const x = at[i] - cx, z = at[i + 2] - cz, far = 1 / (hypot(x, z) || 1), turn = Math.atan2(x, z), low = min(1, max(deep[i / 3], 0) / 14)
        const by = blow * low * (sin(17 * clock + 34 * at[i + 1] + 3 * turn) + 0.7 * sin(25 * clock + 21 * at[i + 1] - 5 * turn + 1))
        at[i] += x * far * by, at[i + 2] += z * far * by, at[i + 1] += by * 0.35
      }
      for (let i = AROUND; i < count; i++) {
        const u = above[i], e = on[i], f = on2[i], long = drop[i]
        if (u >= 0) tie(u, i, long, 1, 0)
        if (e >= 0) tie(i, e, gap[i], 0.9, 0)
        if (up2[i] >= 0) tie(up2[i], i, ((long + drop[u]) / 2) * (bend + 0.05), stiff, -1)
        if (f >= 0) tie(i, f, ((gap[i] + gap[e]) / 2) * bend, stiff, -1)
        // Across: cloth can be pulled askew, but not far.
        if (u < 0 || e < 0 || above[e] < 0) continue
        const askew = sqrt(long * long + ((gap[i] + gap[u]) / 2) ** 2)
        tie(u, e, askew, 0.25, 0), tie(above[e], i, askew, 0.25, 0)
      }
      if (extra) for (const [i, j] of extra) tie(i, j, gap[j], 0.9, 0)
      for (let k = 0; k < met; k += 2) tie(pairs[k], pairs[k + 1], THICK, 0.6, -1)
      this.aside?.()
      for (let i = P; i < count; i++) {
        const p = i * 3, t = i * 7, low = deep[i], long = drop[i]
        if (held[i]) {
          at[p] = before[p] + touch[t + 4], at[p + 1] = before[p + 1] + touch[t + 5], at[p + 2] = before[p + 2] + touch[t + 6]
          continue
        }
        // Never further from the waist than its threads are long.
        const q = root[i] * 3, x = at[p] - at[q], y = at[p + 1] - at[q + 1], z = at[p + 2] - at[q + 2], most = (this.fall ? this.fall[i] : low * long) * 1.01, d = sqrt(x * x + y * y + z * z)
        if (root[i] >= 0 && d > most) (at[p] = at[q] + (x * most) / d), (at[p + 1] = at[q + 1] + (y * most) / d), (at[p + 2] = at[q + 2] + (z * most) / d)
        const { seat } = this
        if (at[p + 1] < 0.003) at[p + 1] = 0.003
        if (seat) {
          // Out of the stool, by the shortest way, and not at once.
          const top = seat.y - at[p + 1], behind = at[p + 2] - seat.back, ahead = seat.front - at[p + 2], beside = seat.side - abs(at[p]), least = min(top, behind, ahead, beside)
          if (least > 0) {
            const by = min(least, 0.004)
            if (least === top) at[p + 1] += by
            else if (least === behind) at[p + 2] -= by
            else if (least === ahead) at[p + 2] += by
            else at[p] += at[p] > 0 ? by : -by
          }
        }
        // Near the waist it hangs, however it swings, unless a thigh lifts it.
        if (root[i] >= 0 && root[i] < AROUND && low < 7 && (touch[t + 3] < -8 || touch[t] * at[p] + touch[t + 1] * at[p + 1] + touch[t + 2] * at[p + 2] > touch[t + 3] + 0.02) && at[p + 1] > at[q + 1] - 0.4 * low * long) at[p + 1] = at[q + 1] - 0.4 * low * long
        // Nor does it stay turned up, folded against itself, unless it lies on skin.
        if (low >= 3 && touch[t + 3] < -8) {
          const o = up2[i] * 3, high = at[p + 1] - at[above[i] * 3 + 1]
          if (high > 0 && (at[p] - at[o]) ** 2 + (at[p + 1] - at[o + 1]) ** 2 + (at[p + 2] - at[o + 2]) ** 2 < long * long * 1.7) at[p + 1] -= min(high, 0.004)
        }
        if (touch[t + 3] > -8) {
          const nx = touch[t], ny = touch[t + 1], nz = touch[t + 2], left = 1 - part_ / PARTS
          const under = touch[t + 3] - left * PARTS * (nx * touch[t + 4] + ny * touch[t + 5] + nz * touch[t + 6]) - (at[p] * nx + at[p + 1] * ny + at[p + 2] * nz)
          if (under > 0) {
            at[p] += nx * under, at[p + 1] += ny * under, at[p + 2] += nz * under
            // The skin takes it along.
            const sx = at[p] - before[p] - touch[t + 4], sy = at[p + 1] - before[p + 1] - touch[t + 5], sz = at[p + 2] - before[p + 2] - touch[t + 6], s = sx * nx + sy * ny + sz * nz
            at[p] -= (sx - s * nx) * GRIP, at[p + 1] -= (sy - s * ny) * GRIP, at[p + 2] -= (sz - s * nz) * GRIP
          }
        }
      }
      for (let i = P * 3; i < count * 3; i++) speed[i] = ((at[i] - before[i]) / h) * slow
    }
  }
  sew() {
    if (this.sewn) return this.sewn.sew()
    const { at, geometry, rows } = this, { position, normal } = geometry.attributes, P = position.array, N = normal.array, wide = (AROUND + 1) * 3
    const line = (r, n) => (r * AROUND + (n % AROUND)) * 3
    for (let r = 0; r <= rows; r++) for (let n = 0; n <= AROUND; n++) for (let c = 0; c < 3; c++) P[(r + 1) * wide + n * 3 + c] = at[line(r, n) + c]
    // The first and the last row are turned in, for which it takes knowing where in is.
    for (let n = 0; n <= AROUND; n++) for (let c = 0; c < 3; c++) (P[n * 3 + c] = at[line(0, n) + c]), (P[(rows + 2) * wide + n * 3 + c] = at[line(rows, n) + c])
    geometry.computeVertexNormals()
    for (let n = 0; n <= AROUND; n++) for (let c = 0; c < 3; c++) {
      const a = line(rows, n) + c
      if (this.upper) P[n * 3 + c] = this.band[(n % AROUND) * 3 + c]
      else P[n * 3 + c] -= 0.0026 * N[2 * wide + n * 3 + c]
      P[(rows + 2) * wide + n * 3 + c] += -0.002 * N[(rows + 1) * wide + n * 3 + c] + (at[a - AROUND * 3] - at[a]) * (HEM / this.long)
    }
    geometry.computeVertexNormals()
    for (let r = 0; r < rows + 3; r++) {
      const a = r * wide, b = a + AROUND * 3, m = 1 / (hypot(N[a] + N[b], N[a + 1] + N[b + 1], N[a + 2] + N[b + 2]) || 1)
      for (let c = 0; c < 3; c++) N[a + c] = N[b + c] = (N[a + c] + N[b + c]) * m
    }
    position.needsUpdate = normal.needsUpdate = true
  }
  dispose() {
    this.geometry.dispose()
  }
}
