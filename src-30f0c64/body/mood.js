// Expressions: how a face moves, on top of how it is made. A few movements, each a shape in body.bin made by
// tools/build-face.mjs from MakeHuman's expressions, add up to all of them. They are worked out here and not where the
// skin is drawn, and only while something changes: a face that rests costs nothing. Inside the mouth are teeth and a tongue.
import * as T from 'three'
import { UNITS } from './face.js'
import { row, enamel, flatten } from './teeth.js'

const { abs, min, max, sqrt, hypot } = Math
const back = new T.Matrix4(), tri = [0, 1, 2].map(() => new T.Vector3())
const clamp = (x, a, b) => min(b, max(a, x))

// ---- What all faces share ----
const shared = new WeakMap()
function parts(kit) {
  if (shared.has(kit)) return shared.get(kit)
  const { half, count, middle, coarse: t, rounds } = kit, left = count - half
  // Each movement for both sides, by the number of a point among those that move.
  const at = new Map(), points = [], place = (i) => (at.has(i) || (at.set(i, points.length), points.push(i)), at.get(i))
  const units = UNITS.map((name) => {
    const { index, move } = kit.shapes['mood ' + name] ?? { index: [] }, on = [], by = []
    index.forEach((i, k) => {
      if (i >= half) return
      const [x, y, z] = move.subarray(k * 3, k * 3 + 3)
      on.push(place(i)), by.push(x, y, z)
      if (i >= middle) on.push(place(i + left)), by.push(-x, y, z)
    })
    return { on: Uint16Array.from(on), by: Float32Array.from(by) }
  })
  // The light changes on every triangle that has such a point, and that at all its corners depends on all triangles there.
  const lit = new Set(), faces = [], all = []
  for (let i = 0; i < t.length; i += 3) if (at.has(t[i]) || at.has(t[i + 1]) || at.has(t[i + 2])) lit.add(t[i]).add(t[i + 1]).add(t[i + 2])
  for (let i = 0; i < t.length; i += 3) if (lit.has(t[i]) || lit.has(t[i + 1]) || lit.has(t[i + 2])) faces.push(t[i], t[i + 1], t[i + 2])
  const changes = new Set([...points, ...lit]), curves = []
  for (const { from, ends } of rounds) for (let k = 0; k < ends.length; k += 2) if (changes.has(ends[k]) || changes.has(ends[k + 1])) curves.push(from + k / 2, ends[k], ends[k + 1]), changes.add(from + k / 2)
  for (const i of changes) all.push(i)
  // The skin of the upper lids, down to its edge.
  const R = kit.rest.array, hood = [], over = (i) => !kit.eye[i] && abs(abs(R[i * 3]) - 0.0296) < 0.0165 && R[i * 3 + 1] > 1.5528 && R[i * 3 + 1] < 1.5615 && R[i * 3 + 2] > 0.1262
  for (let i = 0; i < t.length; i += 3) if (over(t[i]) && over(t[i + 1]) && over(t[i + 2])) hood.push(t[i], t[i + 1], t[i + 2])
  const made = { units, hood, points: Uint16Array.from(points), at, lit: Uint16Array.from(lit), faces: Uint16Array.from(faces), curves: Uint16Array.from(curves), all: Uint16Array.from(all), mouth: mouth(kit) }
  shared.set(kit, made)
  return made
}

/** The points of the inside of the mouth, from the back to where the lips meet. Little light gets there: `limb` says how much. */
export function hollow(kit) {
  const R = kit.rest.array, L = kit.limb.array, t = kit.lods[0].array, near = new Map(), link = (a, b) => (near.has(a) || near.set(a, []), near.get(a).push(b))
  let first = 0, least = 9
  for (let i = 0; i < t.length; i++) if (R[t[i] * 3 + 1] > 1.44) {
    const b = t[i % 3 === 2 ? i - 2 : i + 1], d = hypot(R[t[i] * 3], R[t[i] * 3 + 1] - 1.507, R[t[i] * 3 + 2] - 0.047)
    link(t[i], b), link(b, t[i])
    if (d < least) (least = d), (first = t[i])
  }
  const seen = new Set([first]), next = [first]
  while (next.length) for (const j of near.get(next.pop())) if (!seen.has(j) && L[j * 3 + 2] < 0.5) seen.add(j), next.push(j)
  return [...seen]
}

// How far down the skin over an eye comes at `x`, and how far out it is there. With `mood`, where it was without the expression.
function edge(S, hood, x, mood) {
  let low = 9, front = 0
  for (let i = 0; i < hood.length; i += 3) for (let n = 0; n < 3; n++) {
    const a = hood[i + n], b = hood[i + ((n + 1) % 3)], ax = S[a * 3], bx = S[b * 3]
    if (ax > x === bx > x) continue
    const t = (x - ax) / (bx - ax), y = (1 - t) * (S[a * 3 + 1] - (mood ? mood.shift(a) : 0)) + t * (S[b * 3 + 1] - (mood ? mood.shift(b) : 0))
    if (y < low) (low = y), (front = (1 - t) * S[a * 3 + 2] + t * S[b * 3 + 2])
  }
  return low < 9 ? [low, front] : [9, 0]
}

// ---- Teeth ----
// They stand where the inside of the lips is on this head.
const HINGE = [1.535, 0.062]
/** How the lower jaw goes when the mouth opens: it turns around its joints before the ears, and stays as it is. `off` is how this head differs from the average one. */
export const drop = (open, { y: oy, z: oz }) => {
  const y = HINGE[0] + oy, z = HINGE[1] + oz
  return new T.Matrix4().makeTranslation(0, y, z).multiply(new T.Matrix4().makeRotationX(0.31 * open)).multiply(new T.Matrix4().makeTranslation(0, -y, -z))
}
const SPOT = 0.002, spot = (x, z) => x * 1000 + z
function mouth(kit) {
  // The inside of either lip says where they stand.
  const R = kit.rest.array, by = (from, to) => kit.maw.filter((i) => abs(R[i * 3]) < 0.028 && R[i * 3 + 2] > 0.115 && R[i * 3 + 2] < 0.147 && R[i * 3 + 1] > from && R[i * 3 + 1] < to)
  // Where the skin of the lips ends, around a corner of the mouth: from the middle of the upper one to that of the lower one.
  const t = kit.lods[0].array, ways = new Map(), link = (a, b) => (ways.has(a) || ways.set(a, new Set()), ways.get(a).add(b)), here = (i) => i < kit.half && abs(R[i * 3 + 1] - 1.489) < 0.012 && R[i * 3 + 2] > 0.1
  for (let i = 0; i < t.length; i++) {
    const a = t[i], b = t[i % 3 === 2 ? i - 2 : i + 1]
    if (here(a) && here(b)) link(a, b), link(b, a)
  }
  const { index, move } = kit.shapes['mood open'], falls = new Map(Array.from(index, (i, k) => [i, move[k * 3 + 1] < -0.01]))
  const [from, to] = [false, true].map((lower) => {
    let least = 9, best = 0
    for (const i of ways.keys()) if (R[i * 3] < 5e-4 && !!falls.get(i) === lower) {
      const d = hypot(R[i * 3 + 1] - 1.4882, R[i * 3 + 2] - 0.1455)
      if (d < least) (least = d), (best = i)
    }
    return best
  })
  const far = new Map([[from, 0]]), prior = new Map(), next = new Set([from])
  while (next.size) {
    let i = -1
    for (const j of next) if (i < 0 || far.get(j) < far.get(i)) i = j
    next.delete(i)
    for (const j of ways.get(i)) {
      const d = far.get(i) + hypot(R[i * 3] - R[j * 3], R[i * 3 + 1] - R[j * 3 + 1], R[i * 3 + 2] - R[j * 3 + 2])
      if (d < (far.get(j) ?? 9)) far.set(j, d), prior.set(j, i), next.add(j)
    }
  }
  let corner = to
  for (let i = to; i !== undefined; i = prior.get(i)) if (R[i * 3] > R[corner * 3]) corner = i
  const lips = [from, to, corner]
  // How low the lower row reaches in each spot of 2 mm, and the skin that may be under it.
  const under = row(true), low = new Map(), Q = under.attributes.position
  for (let i = 0; i < Q.count; i++) {
    const k = spot(Math.floor(abs(Q.getX(i)) / SPOT), Math.floor(Q.getZ(i) / SPOT))
    low.set(k, min(low.get(k) ?? 9, Q.getY(i)))
  }
  const inner = new Set(kit.maw), below = []
  for (let i = 0; i < t.length; i += 3) if ([0, 1, 2].every((n) => t[i + n] < kit.half && !inner.has(t[i + n]) && R[t[i + n] * 3] < 0.036 && R[t[i + n] * 3 + 1] > 1.41 && R[t[i + n] * 3 + 1] < 1.482 && R[t[i + n] * 3 + 2] > 0.055)) below.push(t[i], t[i + 1], t[i + 2])
  // The lining behind the lower lip, and the skin before it.
  const tuck = kit.maw.filter((i) => R[i * 3 + 1] < 1.4865 && R[i * 3 + 2] > 0.12), before = []
  for (let i = 0; i < t.length; i += 3) if ([0, 1, 2].every((n) => !inner.has(t[i + n]) && abs(R[t[i + n] * 3]) < 0.036 && R[t[i + n] * 3 + 1] > 1.41 && R[t[i + n] * 3 + 1] < 1.487 && R[t[i + n] * 3 + 2] > 0.09)) before.push(t[i], t[i + 1], t[i + 2])
  return Object.assign([{ geometry: row(false), by: by(1.4925, 1.512) }, { geometry: under, by: by(1.468, 1.487) }], { lips, low, below, tuck, before, chin: Array.from({ length: kit.half }, (_, i) => i).filter((i) => !kit.maw.includes(i) && R[i * 3] < 0.02 && R[i * 3 + 1] > 1.455 && R[i * 3 + 1] < 1.476 && R[i * 3 + 2] > 0.12) })
}

// ---- The eyes ----
/**
 * What the eyes of a body do at this moment, after `dt` seconds: how far they are turned, in metres on the average eye, to the left of the
 * person and up, and how wide the pupils are. They never quite rest: they jump a little every second or so, and look away now and then.
 */
export function gaze(body, dt) {
  const e = (body.eyes ??= { x: 0, y: 0, toX: 0, toY: 0, wait: 1 }), of = (k) => body.mood?.of(k) ?? 0
  if ((e.wait -= dt) < 0) {
    const away = Math.random() < 0.15, far = away ? 0.0021 : 0.0005, turn = Math.random() * 2 * Math.PI
    ;(e.toX = far * Math.cos(turn)), (e.toY = 0.5 * far * Math.sin(turn)), (e.wait = away ? 0.4 + 0.5 * Math.random() : 0.5 + 1.8 * Math.random())
  }
  const t = 1 - Math.exp(-dt / 0.018)
  ;(e.x += (e.toX - e.x) * t), (e.y += (e.toY - e.y) * t)
  return { x: e.x, y: e.y - 0.0026 * of('lookDown'), pupil: 1 + 0.22 * of('eyesWide') - 0.1 * of('browsDown') }
}

// ---- The face of one body ----
export class Mood {
  constructor(body) {
    this.body = body
    this.parts = parts(body.kit)
    this.now = new Float32Array(UNITS.length)
    this.goal = new Float32Array(UNITS.length)
    this.start = new Float32Array(UNITS.length)
    this.left = 0 // of the time that the change takes
    this.long = 1
    const n = this.parts.all.length * 3
    this.base = new Float32Array(n), this.light = new Float32Array(n)
    this.work = { p: new Float32Array(body.kit.total * 3), n: new Float32Array(body.kit.total * 3) }
    this.moved = new Float32Array(this.parts.points.length * 3)
    this.shown = false
    this.keep()
  }
  /** How much of a movement there is now. */
  of(unit) {
    return this.now[UNITS.indexOf(unit)]
  }
  go(units, fade) {
    UNITS.forEach((k, i) => (this.goal[i] = clamp(+(units[k] ?? 0) || 0, 0, 1.2)))
    this.start.set(this.now)
    this.long = this.left = max(1e-6, fade)
    if (fade <= 0) this.step(1)
  }
  /** Lets time pass. Returns if the face has just come to rest in another expression. */
  step(dt) {
    if (!this.left) return false
    this.left = max(0, this.left - dt)
    // Slowly at first and at the end, as muscles do.
    const t = 1 - this.left / this.long, s = t * t * (3 - 2 * t)
    for (let i = 0; i < this.now.length; i++) this.now[i] = this.left ? this.start[i] + (this.goal[i] - this.start[i]) * s : this.goal[i]
    this.show()
    return !this.left
  }
  // Remembers the face at rest, after the body was given its shape.
  keep() {
    const { position, normal } = this.body.mesh.geometry.attributes, { all } = this.parts, { p, n } = this.work
    all.forEach((i, k) => {
      for (let c = 0; c < 3; c++) (this.base[k * 3 + c] = position.array[i * 3 + c]), (this.light[k * 3 + c] = normal.array[i * 3 + c])
    })
    const { faces, curves } = this.parts
    for (const list of [faces, curves]) for (const i of list) for (let c = i * 3; c < i * 3 + 3; c++) p[c] = position.array[c]
    this.#surface(p, n)
    // What the same sums give for the face at rest, so that only what the expression changes is added.
    this.plain ??= { p: new Float32Array(all.length * 3), n: new Float32Array(all.length * 3) }
    all.forEach((i, k) => {
      for (let c = 0; c < 3; c++) (this.plain.p[k * 3 + c] = p[i * 3 + c]), (this.plain.n[k * 3 + c] = n[i * 3 + c])
    })
    this.at = null
    this.sunk = []
    this.shown = false
    if (this.now.some(Boolean)) this.show()
  }
  // Normals and the points on the curves between others, only where a face can move. As finish() in body.js.
  #surface(p, n) {
    const { lit, faces: t, curves } = this.parts
    for (let k = 0; k < t.length; k++) n[t[k] * 3] = n[t[k] * 3 + 1] = n[t[k] * 3 + 2] = 0
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
      ;(n[a] += x), (n[a + 1] += y), (n[a + 2] += z), (n[b] += x), (n[b + 1] += y), (n[b + 2] += z), (n[c] += x), (n[c + 1] += y), (n[c + 2] += z)
    }
    for (const k of lit) {
      const i = k * 3, l = 1 / (hypot(n[i], n[i + 1], n[i + 2]) || 1)
      ;(n[i] *= l), (n[i + 1] *= l), (n[i + 2] *= l)
    }
    const { array: N } = this.body.mesh.geometry.attributes.normal
    // The other ends of the curves lie outside, where nothing changes.
    for (let k = 0; k < curves.length; k += 3) for (const e of [curves[k + 1], curves[k + 2]]) if (e < this.body.kit.count && !this.inside(e)) (n[e * 3] = N[e * 3]), (n[e * 3 + 1] = N[e * 3 + 1]), (n[e * 3 + 2] = N[e * 3 + 2])
    for (let k = 0; k < curves.length; k += 3) {
      const i = curves[k] * 3, a = curves[k + 1] * 3, b = curves[k + 2] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2]
      const u = (x * n[a] + y * n[a + 1] + z * n[a + 2]) / 8, v = -(x * n[b] + y * n[b + 1] + z * n[b + 2]) / 8, nx = n[a] + n[b], ny = n[a + 1] + n[b + 1], nz = n[a + 2] + n[b + 2], l = 1 / (hypot(nx, ny, nz) || 1)
      for (let c = 0; c < 3; c++) p[i + c] = (p[a + c] + p[b + c]) / 2 - u * n[a + c] - v * n[b + c]
      ;(n[i] = nx * l), (n[i + 1] = ny * l), (n[i + 2] = nz * l)
    }
  }
  inside(i) {
    this.parts.within ??= new Set(this.parts.lit)
    return this.parts.within.has(i)
  }
  // Puts the expression of this moment on the skin, the lashes and the teeth.
  show() {
    // How much the skin folds around the mouth and the eyes, for paint.js.
    const { uMirth, uBrow } = this.body.mesh.material.userData.uniforms ?? {}, of = (k) => this.of(k)
    uMirth?.value.set(min(1.1, 0.6 * of('smile') + of('grin')), min(1.2, of('cheeks') + 0.5 * of('eyesNarrow')))
    uBrow?.value.set(of('browsUp'), of('browsInner'), of('browsDown'))
    const { body, parts: { units, points, all }, base, light, plain, moved, now } = this, { position, normal } = body.mesh.geometry.attributes, { p, n } = this.work
    const some = now.some((v) => v > 1e-4)
    if (!some && !this.shown) return this.#teeth()
    moved.fill(0)
    units.forEach(({ on, by }, u) => {
      const w = now[u]
      if (w) for (let k = 0; k < on.length; k++) (moved[on[k] * 3] += by[k * 3] * w), (moved[on[k] * 3 + 1] += by[k * 3 + 1] * w), (moved[on[k] * 3 + 2] += by[k * 3 + 2] * w)
    })
    if (some) {
      for (let k = 0; k < all.length; k++) for (let c = 0; c < 3; c++) p[all[k] * 3 + c] = plain.p[k * 3 + c]
      points.forEach((i, k) => ((p[i * 3] += moved[k * 3]), (p[i * 3 + 1] += moved[k * 3 + 1]), (p[i * 3 + 2] += moved[k * 3 + 2])))
      this.#surface(p, n)
    }
    const P = position.array, N = normal.array
    for (let k = 0; k < all.length; k++) {
      const i = all[k] * 3, j = k * 3
      if (some) {
        for (let c = 0; c < 3; c++) (P[i + c] = base[j + c] + p[i + c] - plain.p[j + c]), (N[i + c] = light[j + c] + n[i + c] - plain.n[j + c])
        const l = 1 / (hypot(N[i], N[i + 1], N[i + 2]) || 1)
        ;(N[i] *= l), (N[i + 1] *= l), (N[i + 2] *= l)
      } else for (let c = 0; c < 3; c++) (P[i + c] = base[j + c]), (N[i + c] = light[j + c])
    }
    if (some) this.#tuck(P)
    position.needsUpdate = normal.needsUpdate = true
    this.shown = some
    this.lashes()
    this.#teeth()
  }
  // A small chin that recedes has little room behind it. The lining of the mouth stays inside.
  #tuck(P) {
    const { tuck, before } = this.parts.mouth
    for (const i of tuck) {
      const x = P[i * 3], y = P[i * 3 + 1]
      let front = -9
      for (let k = 0; k < before.length; k += 3) {
        const a = before[k] * 3, b = before[k + 1] * 3, c = before[k + 2] * 3, X = x - P[c], Y = y - P[c + 1]
        const bx = P[b] - P[c], by = P[b + 1] - P[c + 1], ax = P[a] - P[c], ay = P[a + 1] - P[c + 1], d = by * ax - bx * ay, u = (by * X - bx * Y) / d, v = (ax * Y - ay * X) / d
        if (u >= 0 && v >= 0 && u + v <= 1) front = max(front, u * P[a + 2] + v * P[b + 2] + (1 - u - v) * P[c + 2])
      }
      if (front > 0) P[i * 3 + 2] = min(P[i * 3 + 2], front - 0.0025)
    }
  }
  /** Lashes go along with the lids. Called when there are new ones as well. */
  lashes() {
    const g = this.body.locks?.geometry, list = g?.userData.lashes
    if (!list) return
    const P = g.attributes.position, S = this.body.mesh.geometry.attributes.position.array, { hood } = this.parts
    list.still ??= list.map(({ first }) => P.array.slice(first * 3, first * 3 + 24))
    list.forEach(({ first, on }, k) => {
      let x = 0, y = 0, z = 0
      // Those in the middle have their roots on the eye. Where the skin of the upper lid comes further down than that, they go with it, and
      // do not stay behind.
      if (this.shown && this.body.kit.eye[on[0][0] / 3]) {
        const X = on.reduce((s, [i, w]) => s + S[i] * w, 0), Y = on.reduce((s, [i, w]) => s + S[i + 1] * w, 0), Z = on.reduce((s, [i, w]) => s + S[i + 2] * w, 0)
        const [low, front] = edge(S, hood, X), sunk = min(0, low - Y) - (this.sunk[k] ??= min(0, edge(S, hood, X, this)[0] - on.reduce((s, [i, w]) => s + (S[i + 1] - this.shift(i / 3)) * w, 0)))
        if (sunk < 0) (y = sunk), (z = max(0, front - Z) * min(1, -sunk / 0.0008))
      }
      for (const [i, w] of on) {
        const o = this.parts.at.get(i / 3) * 3
        if (o >= 0) (x += this.moved[o] * w), (y += this.moved[o + 1] * w), (z += this.moved[o + 2] * w)
      }
      for (let v = 0; v < 8; v++) {
        const i = (first + v) * 3, s = list.still[k]
        ;(P.array[i] = s[v * 3] + x), (P.array[i + 1] = s[v * 3 + 1] + y), (P.array[i + 2] = s[v * 3 + 2] + z)
      }
    })
    P.needsUpdate = true
  }
  // How much higher the expression has put a point.
  shift(i) {
    const k = this.parts.at.get(i)
    return k === undefined ? 0 : this.moved[k * 3 + 1]
  }
  // They are only there while the mouth may be open.
  #teeth() {
    const { body, parts: { mouth } } = this, open = this.of('open'), any = !body.through.value && (open > 0.001 || this.of('grin') > 0.05 || this.of('smile') > 0.05)
    if (!this.teeth) {
      if (!any) return
      const material = [enamel(), enamel()]
      this.teeth = mouth.map(({ geometry }, i) => Object.assign(new T.Mesh(geometry, material[i]), { name: 'Teeth', receiveShadow: true, matrixAutoUpdate: false }))
      body.bone.Head.add(...this.teeth)
    }
    for (const m of this.teeth) m.visible = any
    if (!any) return
    const head = body.joints[body.kit.boneAt.Head]
    // How the lips of this face differ from the average ones: a size and a place along each axis.
    this.at ??= mouth.map(({ by }, lower) => [0, 1, 2].map((c) => {
      const R = body.kit.rest.array, S = body.shapeAt, n = by.length, mean = (A) => by.reduce((s, i) => s + A[i * 3 + c], 0) / n, a = mean(R), b = mean(S)
      const wide = c ? 1 : clamp(sqrt(by.reduce((s, i) => s + S[i * 3] ** 2, 0) / by.reduce((s, i) => s + R[i * 3] ** 2, 0)), 0.8, 1.25)
      // How far out they stand is told by where the lips meet: further in the skin follows the mouth only in part.
      if (c === 2) {
        const out = (list) => list.reduce((s, i) => s + S[i * 3 + 2] - R[i * 3 + 2], 0) / list.length, lips = out([mouth.lips[0]])
        // The lower ones have to stay behind the skin of the chin, which does not come along with the mouth.
        return [1, lower ? min(lips, b - a, out(mouth.chin) + 0.0005) : lips]
      }
      return [wide, b - a * wide]
    }))
    this.teeth.forEach((mesh, lower) => {
      const [[sx, ox], [, oy], [, oz]] = this.at[lower]
      mesh.matrix.makeScale(sx, 1, 1).setPosition(ox, oy, oz)
      if (lower && open) mesh.matrix.premultiply(drop(open, { y: oy, z: oz })).premultiply(new T.Matrix4().makeTranslation(0, -0.0025 * min(1, open * 3), 0)) // behind the lip
      // The lips, as the row sees them.
      const P = body.mesh.geometry.attributes.position, [top, low, side] = mouth.lips.map((i) => new T.Vector3().fromBufferAttribute(P, i).applyMatrix4(back.copy(mesh.matrix).invert()))
      if (lower) flatten(mesh.material.userData.flat.value, this.#under(back.copy(mesh.matrix).invert()) + 0.0015)
      mesh.material.userData.lips.value.set(top.y, low.y, side.y, max(0.01, side.x))
      mesh.matrix.premultiply(new T.Matrix4().makeTranslation(-head.x, -head.y, -head.z))
      mesh.matrixWorldNeedsUpdate = true
    })
  }
  // How high the skin of the chin comes, seen by the lower row through `to`, where that would come out of it.
  #under(to) {
    const { low, below } = this.parts.mouth, P = this.body.mesh.geometry.attributes.position
    let high = 0
    for (let i = 0; i < below.length; i += 3) {
      const [a, b, c] = tri.map((v, n) => v.fromBufferAttribute(P, below[i + n]).applyMatrix4(to)), d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z)
      if (max(a.y, b.y, c.y) < 1.468 || !d) continue
      const on = (f, k) => Math.floor(f(a[k], b[k], c[k]) / SPOT)
      for (let m = max(0, on(min, 'x')); m <= on(max, 'x'); m++) for (let n = on(min, 'z'); n <= on(max, 'z'); n++) {
        const foot = low.get(spot(m, n)), x = (m + 0.5) * SPOT - c.x, z = (n + 0.5) * SPOT - c.z
        const u = ((b.z - c.z) * x + (c.x - b.x) * z) / d, v = ((c.z - a.z) * x + (a.x - c.x) * z) / d
        if (foot === undefined || min(u, v, 1 - u - v) < -0.02) continue
        const y = u * a.y + v * b.y + (1 - u - v) * c.y
        if (y > foot - 0.0015) high = max(high, y)
      }
    }
    return high
  }
  dispose() {
    this.teeth?.forEach((m) => (m.material.dispose(), m.removeFromParent()))
  }
}
