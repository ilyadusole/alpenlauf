// What closes a bikini at the hips, the back and the neck: bows, long ties or rings. Each is a small mesh on the string, which goes along with the skin
// there, and whose ends hang straight down however someone moves.
import * as T from 'three'

const { min, max, hypot } = Math, V = (...a) => new T.Vector3(...a)
const THICK = 0.0021 // half as thick as the cord

// How far along the cord each point is, for the look of its cloth, see cords.js.
function length(g, long) {
  const { uv } = g.attributes, at = new Float32Array(uv.count * 3)
  for (let i = 0; i < uv.count; i++) (at[i * 3] = uv.getX(i) * long), (at[i * 3 + 1] = 0.8 * Math.cos(uv.getY(i) * 2 * Math.PI))
  return g.setAttribute('aCord', new T.BufferAttribute(at, 3))
}
// A cord along points, flattened towards the skin.
function cord(points, closed = false, thick = THICK, sides = 7) {
  const line = new T.CatmullRomCurve3(points, closed, 'centripetal'), steps = max(8, points.length * 5)
  return length(new T.TubeGeometry(line, steps, thick, sides, closed), line.getLength())
}
// Remembers of every point how high it is over the skin, for drape().
function joined(all, out) {
  const g = new T.BufferGeometry(), at = [], up = [], cloth = [], index = []
  for (const part of all) {
    const from = at.length / 3
    at.push(...part.attributes.position.array), up.push(...part.attributes.normal.array), cloth.push(...(part.attributes.aCord ?? length(part, 0.012).attributes.aCord).array)
    for (const i of part.index.array) index.push(i + from)
    part.dispose()
  }
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(up, 3))
  g.setAttribute('aCord', new T.Float32BufferAttribute(cloth, 3))
  g.setIndex(index)
  g.setAttribute('over', new T.Float32BufferAttribute(Array.from({ length: at.length / 3 }, (_, i) => at[i * 3 + 2] - max(-0.02, out(at[i * 3], at[i * 3 + 1]))), 1))
  return g
}
/**
 * A tie of one of the kinds in styles.js. It lies in the plane x, y, with y up and z out of the skin. `out(x, y)` is how far the skin
 * there stands out of that plane, in metres, so that the ends lie on it. `size` goes from 0 to 1.
 */
export function tie(kind, out, size = 0.5) {
  const big = 0.7 + 0.6 * size, on = (x, y, over = 0.005) => V(x, y, max(-0.02, out(x, y)) + over)
  if (kind === 'ring') {
    const r = 0.011 * big, round = Array.from({ length: 16 }, (_, i) => (i / 16) * 2 * Math.PI)
    return joined([cord(round.map((a) => on(r * Math.cos(a), r * Math.sin(a), 0.005)), true, 0.0017 * big, 8)], out)
  }
  const all = [], long = (kind === 'long' ? 0.13 : 0.062) * big, wide = (kind === 'long' ? 0.024 : 0.03) * big
  for (const s of [1, -1]) {
    // A loop out of the knot, that sinks a little under its own weight, and an end.
    all.push(cord([[0.001, 0], [0.42, 0.24], [0.86, 0.12], [1, -0.18], [0.78, -0.42], [0.4, -0.26], [0.001, -0.03]].map(([x, y], i) => on(s * x * wide, y * wide, 0.005 + 0.004 * Math.sin((i / 6) * Math.PI)))))
    const down = s > 0 ? long : long * 0.88, end = Array.from({ length: 9 }, (_, i) => i / 8)
    all.push(cord(end.map((t) => on(s * (0.002 + 0.011 * big * Math.sin(t * 1.9)), -down * t, 0.0062))))
    // The end has a knot of its own, or it would fray.
    const last = new T.SphereGeometry(0.0031, 8, 6), p = on(s * (0.002 + 0.011 * big * Math.sin(1.9)), -down)
    all.push(last.translate(p.x, p.y, p.z))
  }
  const knot = new T.SphereGeometry(0.0046, 12, 8)
  knot.scale(1.15, 0.95, 0.85)
  all.push(knot.translate(0, 0, 0.004))
  return joined(all, out)
}

const side = V(), up = V(), away = V(), frame = new T.Matrix4(), here = V(), pull = V(), way = V(), DOWN = V(0, -9.8, 0)
/** Puts a tie at a point of the string: `normal` is out of the skin there. Its ends hang down along the skin, and a little off it where the leg is `bent`, which is rounder there. */
export function hang(mesh, { at, normal }, bent = 0, dt = 0, skin = null) {
  away.copy(normal).normalize()
  const lean = swing(mesh, at, dt)
  // Straight down, as far as that is along the skin. Where the skin faces up or down it keeps the way it had.
  up.copy(lean).negate().normalize()
  const lift = -up.dot(away)
  up.addScaledVector(away, lift)
  if (up.lengthSq() < 0.03) up.copy(mesh.up)
  else mesh.up.copy(up.normalize())
  side.crossVectors(up, away).normalize()
  up.crossVectors(away, side)
  mesh.quaternion.setFromRotationMatrix(frame.makeBasis(side, up, away))
  // Thrown away from the skin, the ends lift off it; the skin itself keeps them out.
  const level = max(0, lift - max(0, -away.y))
  mesh.rotateX(-0.05 - 0.13 * bent - min(0.9, level))
  mesh.position.copy(at).addScaledVector(away, 0.005 * bent)
  drape(mesh, skin)
}
// Where the leg is lifted under it, the ends lie over the thigh. `skin` is points of the skin around the tie, as they are now.
const ROWS = 24, STEP = 0.009, ACROSS = 5, HIGH = 0.03 // a grid from just over the knot down, and from side to side
const field = new Float32Array(ROWS * ACROSS), path = new Float32Array(ROWS)
function drape(mesh, skin) {
  const g = mesh.geometry, { position, over } = g.attributes, held = g.userData
  if (!skin && !held.draped) return
  const flat = (held.flat ??= position.array.slice())
  held.draped = !!skin
  position.array.set(flat)
  position.needsUpdate = true
  if (!skin) return
  turned.copy(mesh.quaternion).invert()
  field.fill(-1)
  for (const p of skin) {
    here.copy(p).sub(mesh.position).applyQuaternion(turned)
    if (here.z < -0.1) continue
    // Each point carries a small round piece of the thigh, and the outermost counts.
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < ACROSS; c++) {
      const d = (HIGH - r * STEP - here.y) ** 2 + ((c - 2) * 0.012 - here.x) ** 2
      if (d < 0.0016) field[r * ACROSS + c] = max(field[r * ACROSS + c], here.z - d * 45)
    }
  }
  const at = (x, y) => {
    const u = min(ACROSS - 1.001, max(0, x / 0.012 + 2)), v = min(ROWS - 1.001, max(0, (HIGH - y) / STEP)), c = Math.floor(u), r = Math.floor(v), k = r * ACROSS + c, a = u - c, b = v - r
    return (field[k] * (1 - a) + field[k + 1] * a) * (1 - b) + (field[k + ACROSS] * (1 - a) + field[k + ACROSS + 1] * a) * b
  }
  for (let c = 0; c < ACROSS; c++) for (let r = 1; r < ROWS - 1; r++) field[r * ACROSS + c] = max(field[r * ACROSS + c], (field[(r - 1) * ACROSS + c] + field[(r + 1) * ACROSS + c]) / 2)
  // Both ends hang together, also where the thigh ends between them.
  for (let r = 0; r < ROWS; r++) {
    const row = field.subarray(r * ACROSS, (r + 1) * ACROSS), most = max(...row) - 0.02
    for (let c = 0; c < ACROSS; c++) row[c] = max(row[c], most)
  }
  // The way over the thigh is longer than straight down, but the cord is not: how far along it each row is.
  const top = Math.round(HIGH / STEP)
  for (let r = top + 1; r < ROWS; r++) path[r] = path[r - 1] + hypot(STEP, max(0, field[r * ACROSS + 2]) - max(0, field[(r - 1) * ACROSS + 2]))
  path.fill(0, 0, top + 1)
  for (let i = 0; i < position.count; i++) {
    const x = flat[i * 3]
    let y = flat[i * 3 + 1]
    if (y < 0) {
      let r = top + 1
      while (r < ROWS - 1 && path[r] < -y) r++
      y = HIGH - (r - 1 + min(1, (-y - path[r - 1]) / (path[r] - path[r - 1]))) * STEP
    }
    position.setXYZ(i, x, y, max(flat[i * 3 + 2], at(x, y) + over.getX(i) + 0.001))
  }
}
// Which way the ends hang: a weight on a short string, that is carried along by the hip and swings after it.
const BEAT = 9, DAMP = 0.16 // radians in a second, and how soon it comes to rest
function swing(mesh, at, dt) {
  const s = (mesh.userData.swing ??= { way: DOWN.clone(), speed: V(), was: V(), pace: V(), known: 0 })
  if (!(dt > 0)) return s.way
  here.copy(at).applyMatrix4(mesh.parent.matrixWorld)
  // After a jump from one place to another it starts again.
  if (s.known && here.distanceTo(s.was) > 0.4) s.known = 0
  if (s.known < 2) {
    if (s.known++) s.pace.subVectors(here, s.was).divideScalar(dt)
    s.was.copy(here), s.way.copy(DOWN), s.speed.set(0, 0, 0)
    return s.way
  }
  // What it feels: its weight, and the opposite of how the hip speeds up.
  pull.subVectors(here, s.was).divideScalar(dt)
  // In a jump it weighs nothing for a moment, but it is tied and lies on the skin, so it never turns over.
  way.subVectors(pull, s.pace).divideScalar(-dt).clampLength(0, 14).add(DOWN)
  way.y = min(way.y, -5)
  s.pace.copy(pull), s.was.copy(here)
  mesh.parent.getWorldQuaternion(turned).invert()
  way.applyQuaternion(turned)
  const steps = max(1, Math.ceil(dt / 0.01)), h = dt / steps
  for (let i = 0; i < steps; i++) {
    s.speed.addScaledVector(pull.subVectors(way, s.way), BEAT * BEAT * h).multiplyScalar(Math.exp(-2 * DAMP * BEAT * h))
    s.way.addScaledVector(s.speed, h)
  }
  s.way.y = min(s.way.y, -5)
  return s.way
}
const turned = new T.Quaternion()

/** How far the surface `P` stands out of the plane through `at` that faces `normal`, near there: a function for tie(). */
export function ground({ count, part }, P, at, normal) {
  const up = V(0, 1, 0).addScaledVector(normal, -normal.y).normalize(), side = V().crossVectors(up, normal), all = [], p = V()
  for (let i = 0; i < count; i++) {
    if (part[i] === 1 || part[i] === 3) continue // the arms hang beside it
    p.fromArray(P, i * 3).sub(at)
    if (p.lengthSq() > 0.045 || p.dot(normal) < -0.07) continue
    const x = p.dot(side), y = p.dot(up)
    if (Math.abs(x) < 0.07 && y > -0.2 && y < 0.05) all.push([x, y, p.dot(normal)])
  }
  return (x, y) => {
    let w = 1e-9, z = 0
    for (const [a, b, c] of all) {
      const s = 1 / (1e-6 + hypot(a - x, b - y) ** 4)
      ;(w += s), (z += s * c)
    }
    return z / w
  }
}
