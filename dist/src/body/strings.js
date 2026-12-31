// Tension on the narrow parts of a bikini. Sample the fitted cloth at intervals,
// then find a short path between the sewn ends, outside the moving body.
import * as T from 'three'
import { FLEX, blended } from './flex.js'
import { strongest } from './soft.js'
import { settle } from './hems.js'

const { abs, atan2, max, min, round, sqrt } = Math
const vec = () => new T.Vector3(), CORD = 0.003 // half as thick as a string
const NAPE = 0.02, NECK = 1.9 // the middle of the neck, and how far round it from the back the loop goes to each side
const HEMS = new Set(['front', 'under']), OVER = 0.0016 // how high the middle of a cord is over the skin

// Include the turned edges in the same cross section as the face of the string.
// Keep this plan with the cut. Many bodies can wear the same pattern.
/** `join` is how far out the front panel ends, where the strings of the hips begin. */
export function strings(made, topSize, bottomSize, join, below, full = false) {
  made.join = join
  const lines = new Map(), r = made.rest, around = (x, z) => atan2(abs(x), z - 0.02)
  const end = full ? 1.75 : Math.PI - 0.06 // with a full back they end where that begins
  // Where a cord takes the place of cloth: see cords.js. `below` tells how far under the waist a point is.
  const gone = new Uint8Array(made.count)
  const add = (key, i, t, count, pinned = true) => {
    if (t < 0 || t > 1) return
    if (!lines.has(key)) lines.set(key, { pins: Array(count + 1), points: [] })
    const { pins, points } = lines.get(key), u = t * count, j = round(u)
    points.push([i, u])
    if (pinned && !made.rim[i]) {
      const pin = pins[j] ??= { error: Infinity, vertices: [] }
      pin.vertices.push(i)
      if (abs(u - j) < pin.error) pin.i = i, pin.error = abs(u - j)
    }
  }
  // The hip strings begin where the front panel ends, a little on from its corner.
  let start = 0, many = 0
  for (let i = 0; i < made.count; i++) if (made.piece.getX(i) > 1 && r.getZ(i) > 0.03 && r.getY(i) > 0.89 && abs(abs(r.getX(i)) - join) < 0.004) (start += around(r.getX(i), r.getZ(i))), many++
  start = many ? start / many + 0.035 : 0.46 + 0.18 * bottomSize + 0.22 * max(0, bottomSize)
  // Where the outer edge of a cup comes down to the band, seen from the middle of the back. Behind that there is only a string.
  let beside = 9
  for (let i = 0; i < made.count; i++) if (made.piece.getX(i) === 1 && r.getY(i) > 1.149 && r.getY(i) < 1.155) beside = min(beside, atan2(abs(r.getX(i)), 0.035 - r.getZ(i)))
  // The cloth of the panel that has to stay between its cords: see tuck() in hems.js.
  const corner = []
  for (let i = 0; i < made.count; i++) {
    const x = r.getX(i), y = r.getY(i), z = r.getZ(i), side = x < 0 ? -1 : 1
    if (made.piece.getX(i) === 1) {
      // Under the cups and along the front the cloth stays, with the cord on its edge.
      const ahead = 1.88 - 0.16 * topSize, gap = 0.028 - 0.018 * topSize
      const bridge = z > 0.1 && abs(x) < gap - CORD * min(1, max(0.1, (1 - topSize) / 0.3)) && y < 1.1437
      if (y > 1.285 || bridge || (y < 1.1437 && atan2(abs(x), 0.035 - z) < (beside < 9 ? beside - 0.06 : ahead - 0.02))) gone[i] = 1
      // The one underband cord replaces both edges in the gap. Mark the upper
      // edge as strung too, but keep the cord anchored to the lower edge.
      if (y < 1.1408 || bridge) add('under', i, (1 - atan2(x, z - 0.035) / (Math.PI - ahead)) / 2, 32, y < 1.1408)
      if (y > 1.369) add('neck', i, (1 - atan2(x, NAPE - z) / NECK) / 2, 14)
      else if (y > 1.28 && z > 0.04) add('halter' + side, i, (y - 1.281) / 0.089, 12)
      if (y < 1.17) {
        if (z > 0.1 && abs(x) <= gap) add('bridge', i, (x / gap + 1) / 2, 8)
        else {
          // Follow the exposed string all the way to the outer cup seam. Only the string itself says how high it runs:
          // with the cup above it, its end would be pulled up and leave a kink beside the seam.
          const end = ahead
          add('band', i, (atan2(x, 0.035 - z) / end + 1) / 2, 46, y < 1.1437)
        }
      }
    } else if (!full && z < -0.025 && abs(x) < 0.004 && y < 0.956) {
      if (y > 0.822) gone[i] = 1
      add('back', i, (y - 0.82) / 0.136, 16)
    } else if (y > 0.89) {
      if (full && z < 0.03) continue
      if (z < 0.03 || abs(x) > join + 0.007) gone[i] = 2
      else if (abs(x) > join + 0.004) gone[i] = 1
      if (z > 0.03 && (abs(x) > join - 0.03 || below(x, y, z) < 0.0065) && abs(x) < join + 0.012) corner.push(i)
      if (z > 0.03 && abs(x) < join && below(x, y, z) < 0.0065) add('front', i, (x / join + 1) / 2, 14)
      add('hip' + side, i, (around(x, z) - start) / (end - start), 32)
    }
  }
  made.corner = corner
  // They are cords, which are round, not flat strips.
  for (const { points } of lines.values()) for (const [i] of points) {
    const p = (made.depth[i] - CORD) / CORD
    if (!made.rim[i] && p < 1) made.lift[i] = 0.0017 + 0.0014 * sqrt(max(0, 1 - p * p))
  }
  const all = made.index.array
  // Between the cups is nothing but the string, however close together they are.
  const middle = (i, j, k) => [i, j, k].every((n) => made.piece.getX(n) === 1 && r.getZ(n) > 0.1 && r.getY(n) < 1.16 && abs(r.getX(n)) < 0.03) && min(r.getX(i), r.getX(j), r.getX(k)) < 0.0095 && max(r.getX(i), r.getX(j), r.getX(k)) > -0.0095
  made.drawn = new T.BufferAttribute(all.filter((_, k) => { const f = k - (k % 3); return gone[all[f]] + gone[all[f + 1]] + gone[all[f + 2]] < 2 && !middle(all[f], all[f + 1], all[f + 2]) }), 1)
  return [...lines].map(([name, { pins, points }]) => {
    // Coarser levels may skip a sample. Interpolate between the remaining ones.
    const samples = pins.flatMap((pin, j) => [[pin, j]])
    const spans = []
    for (const [i, u] of points) {
      const k = samples.findIndex(([, j]) => j >= u)
      if (k > 0) spans.push(i, k, (u - samples[k - 1][1]) / (samples[k][1] - samples[k - 1][1]))
    }
    return { name, samples, spans: Float32Array.from(spans) }
  }).filter(({ samples }) => samples.length > 2)
}

const a = vec(), b = vec(), c = vec(), step = vec(), along = vec()
function pin() {
  return { skin: vec(), normal: vec(), at: vec(), local: new T.Matrix3(), shift: vec() }
}

// Sample the same bones and hip folds as the renderer. The inverse of the
// blended transform converts a correction back to the mesh's rest coordinates.
function contact(mesh, { i, vertices }, p, line) {
  const { position, normal } = mesh.geometry.attributes
  // Use the centre of each section to avoid tracking a single edge.
  const centre = along.set(0, 0, 0)
  if (line) centre.copy(line)
  else {
    for (const v of vertices) centre.add(a.fromBufferAttribute(position, v))
    centre.divideScalar(vertices.length)
  }
  mesh.applyBoneTransform(i, p.skin.copy(centre))
  // Three independent offsets give the linear part of the skin transform.
  mesh.applyBoneTransform(i, a.set(0.001, 0, 0).add(centre)).sub(p.skin).multiplyScalar(1000)
  mesh.applyBoneTransform(i, b.set(0, 0.001, 0).add(centre)).sub(p.skin).multiplyScalar(1000)
  mesh.applyBoneTransform(i, c.set(0, 0, 0.001).add(centre)).sub(p.skin).multiplyScalar(1000)
  p.local.set(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z).invert()
  p.normal.fromBufferAttribute(normal, i).applyMatrix3(p.local.transpose()).normalize()
  p.local.transpose()
  p.at.copy(p.skin)
}

// Keep the band in the plane of the two cup joins and the middle of the back.
// The plane follows the torso as it turns. Slide along the body at contact
// rather than pushing a sloping string into the ribs.
function alignBand(pins, last) {
  const back = pins[round(last / 2)].at
  const up = a.subVectors(pins[0].at, back).cross(b.subVectors(pins[last].at, back)).normalize()
  for (let j = 1; j < last; j++) {
    const { at, normal } = pins[j], height = c.subVectors(at, back).dot(up)
    const tangent = step.copy(up).addScaledVector(normal, -up.dot(normal))
    at.addScaledVector(tangent, -height / max(0.25, tangent.lengthSq()))
  }
}

// The front cord follows the lower cup edges, while the back cord samples the
// middle of the band. Join them in one plane through the front and back centres.
function levelUnderband(band, under) {
  const back = band[round((band.length - 1) / 2)].at
  const front = under[round((under.length - 1) / 2)].at
  const up = a.subVectors(band[0].at, band.at(-1).at).cross(b.subVectors(front, back)).normalize()
  for (const line of [band, under]) for (const { at, normal } of line) {
    const height = c.subVectors(at, back).dot(up)
    const tangent = step.copy(up).addScaledVector(normal, -up.dot(normal))
    // Limit sliding when the torso folds over the band.
    at.add(tangent.multiplyScalar(-height / max(0.25, tangent.lengthSq())).clampLength(0, 0.007))
  }
}

// ---- Lying on the skin ----
const LOW = 0.0013, ABOUT = 0.024, CELL = 0.03 // how high the middle of a strap is over the skin, and how far around it that is looked at
const face = new T.Triangle(), close = vec(), spot = vec()
// The triangles of the skin around each point of the straps, while it stands: { name: [[corner, ...]] }, and all corners in use.
function around(kit, P, spots) {
  const cells = new Map(), key = (x, y, z) => (Math.floor(x / CELL) + 512) * 2 ** 20 + (Math.floor(y / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512, t = kit.coarse, used = new Map(), near = {}
  for (const list of Object.values(spots)) for (const p of list) for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) cells.set(key(p.x + x * CELL, p.y + y * CELL, p.z + z * CELL), [])
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3
    if (kit.eye[t[i]] || kit.part[t[i]] === 1 || kit.part[t[i]] === 3) continue
    cells.get(key(P[a], P[a + 1], P[a + 2]))?.push(i)
  }
  const corner = (i) => { if (!used.has(i)) used.set(i, used.size); return used.get(i) }
  for (const [name, list] of Object.entries(spots)) near[name] = list.map((p) => {
    const all = []
    for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of cells.get(key(p.x + x * CELL, p.y + y * CELL, p.z + z * CELL))) {
      const a = t[i] * 3
      if ((P[a] - p.x) ** 2 + (P[a + 1] - p.y) ** 2 + (P[a + 2] - p.z) ** 2 < ABOUT * ABOUT) all.push(corner(t[i]), corner(t[i + 1]), corner(t[i + 2]))
    }
    return Uint32Array.from(all)
  })
  return { near, corners: Uint32Array.from(used.keys()), now: new Float32Array(used.size * 3) }
}
// How far `at` is out of the skin as it is posed now, with the closest point of that in `close` and which way it faces in `spot`.
function above(list, now, at) {
  let least = 9
  for (let k = 0; k < list.length; k += 3) {
    face.a.fromArray(now, list[k] * 3), face.b.fromArray(now, list[k + 1] * 3), face.c.fromArray(now, list[k + 2] * 3)
    const d = face.closestPointToPoint(at, u).distanceToSquared(at)
    if (d < least) (least = d), close.copy(u), face.getNormal(spot)
  }
  return sqrt(least) * (v.subVectors(at, close).dot(spot) < 0 ? -1 : 1)
}
// Straps that are pulled tight press into the skin all along, so they neither stand off it nor sink in.
function lie(g, { mesh, kit, shape }) {
  const { lines, runs = {}, fitted, made } = g.userData
  const skin = (g.userData.skin ??= around(kit, shape, Object.fromEntries(made.strings.filter(({ name }) => !HEMS.has(name) && name !== 'bridge').map(({ name, samples }) => [name, samples.map(([{ vertices }], j) => runs[name]?.[j]?.clone() ?? vertices.reduce((s, i) => s.add(u.fromArray(fitted, i * 3)), vec()).divideScalar(vertices.length))]))))
  skin.corners.forEach((i, k) => mesh.getVertexPosition(i, a).toArray(skin.now, k * 3))
  for (const name in skin.near) {
    const line = lines[name], last = line.length - 1
    line.forEach(({ at, normal }, j) => {
      const list = skin.near[name][j]
      if (!list.length) return
      if (name === 'back') {
        // Between the buttocks it stays in the middle.
        for (let round = 0; round < 3; round++) at.z += max(-0.001, above(list, skin.now, at) - LOW) * 0.8
        return
      }
      // Where it is sewn to the front panel it goes over from that. The tip of a cup is pressed down with it, see settle() in hems.js.
      const cup = name.startsWith('halter'), free = name.startsWith('hip') ? min(1, j / 3) : 1, h = above(list, skin.now, at)
      if (h > 0.03) return
      if (abs(h) > 0.0004) v.subVectors(at, close).multiplyScalar(Math.sign(h)).normalize()
      else v.copy(spot)
      at.lerp(close.addScaledVector(v, cup && !j ? LOW * 1.6 : LOW), free)
      if (j && j < last) normal.lerp(v, 0.5 * free).normalize()
    })
  }
}

/** Pulls the straps of `mesh` tight. `skin` is the body under them: { mesh, kit, shape }. */
export function tighten(mesh, skin) {
  const g = mesh.geometry, { made, fitted } = g.userData
  if (!fitted) return
  const position = g.attributes.position
  position.array.set(fitted)
  const pins = g.userData.pins ??= []
  for (const { name, samples, spans } of made.strings ?? []) {
    // The bridge is bounded by two cups and can slide freely between them.
    // Around the torso the string needs friction to stay at the fitted height.
    const slide = name === 'bridge' ? 0.015 : name.startsWith('halter') ? 0.005 : 0.0015
    const last = samples.length - 1
    for (let j = 0; j <= last; j++) contact(mesh, samples[j][0], pins[j] ??= pin(), g.userData.runs?.[name]?.[j])
    for (let j = 1; j < last; j++) {
      const p = pins[j], left = p.skin.distanceTo(pins[j - 1].skin), right = p.skin.distanceTo(pins[j + 1].skin)
      p.fraction = left / (left + right || 1)
    }
    // Move each sample toward the chord through its neighbours. Project out
    // any penetration at contact. Constrain sliding across the skin so the
    // narrow string cannot migrate off the part of the body it was fitted on.
    for (let pass = 0; pass < 48; pass++) for (let k = 1; k < last; k++) {
      const j = pass % 2 ? k : last - k, p = pins[j], l = pins[j - 1], r = pins[j + 1]
      step.lerpVectors(l.at, r.at, p.fraction).sub(p.skin)
      const lift = step.dot(p.normal)
      step.addScaledVector(p.normal, -lift).clampLength(0, slide)
      p.at.copy(p.skin).add(step).addScaledVector(p.normal, max(0, lift))
    }
    if (name === 'band') alignBand(pins, last)
    const cord = ((g.userData.lines ??= {})[name] ??= Array.from({ length: last + 1 }, () => ({ at: vec(), normal: vec() })))
    for (let j = 0; j <= last; j++) {
      cord[j].at.copy(pins[j].at), cord[j].normal.copy(pins[j].normal)
      // Between the buttocks the skin faces to both sides. The cord lies on both, straight behind.
      if (name === 'back') cord[j].normal.set(0, 0, -1), cord[j].at.copy(pins[j].skin).setX(pins[last].skin.x), (cord[j].at.z = min(pins[j].at.z, pins[j].skin.z) - 0.0055)
    }
    for (let j = 0; j <= last; j++) {
      const p = pins[j]
      p.shift.subVectors(p.at, p.skin).applyMatrix3(p.local)
      // In the central fold the two sides have opposing surface normals.
      // Move the whole string straight back so neither edge goes into a side.
      if (name === 'back') p.shift.set(0, 0, min(0, p.shift.z))
    }
    // These only lie on the edge of cloth, which stays where it is.
    if (HEMS.has(name)) continue
    for (let k = 0; k < spans.length; k += 3) {
      const i = spans[k], j = spans[k + 1], t = spans[k + 2]
      along.lerpVectors(pins[j - 1].shift, pins[j].shift, t)
      position.setXYZ(i, fitted[3 * i] + along.x, fitted[3 * i + 1] + along.y, fitted[3 * i + 2] + along.z)
    }
  }
  const { band, under } = g.userData.lines ?? {}
  if (band && under) levelUnderband(band, under)
  if (made.strings?.length && skin) {
    lie(g, skin)
    // That may have tilted it a little.
    if (band && under) levelUnderband(band, under)
  }
  // Where a bow or a ring is.
  for (const [name, knot] of Object.entries(g.userData.knots ?? {})) {
    const p = g.userData.lines[name][knot.j]
    knot.at.copy(p.at), knot.normal.copy(p.normal)
  }
  const sewn = made.strings?.find((s) => s.name === 'under')
  settle(mesh, made.hems, made.bind, made.corner, sewn && (sewn.on ??= new Set(sewn.spans.filter((_, k) => k % 3 === 0))))
  position.needsUpdate = true
  // The strings of the hips and the one behind meet in one point.
  const { back, hip1, 'hip-1': hip2 } = g.userData.lines ?? {}
  if (back && hip1 && hip2) {
    const ends = [hip1.at(-1), hip2.at(-1)]
    a.addVectors(ends[0].at, ends[1].at).multiplyScalar(0.5)
    for (const e of [...ends, back.at(-1)]) e.at.copy(a), (e.met = true)
  }
}

// ---- The way of a string over the body ----
// Strings that are pulled tight take the shortest way between their two ends: from the front panel over the hip to the
// middle of the back, and from the tip of a cup over the shoulder to the neck.
const FREE = /^(hip|halter)/, CLEAR = 0.0008, u = vec(), v = vec(), w = vec()
// The body close to a string: for each of its points the ones around it.
class Ground {
  constructor(kit, P, N, pts) {
    const { count, part } = kit, all = []
    const lo = vec().setScalar(9), hi = vec().setScalar(-9)
    for (const p of pts) lo.min(p), hi.max(p)
    for (let i = 0, k = 0; i < count; i++, k += 3) {
      if (part[i] === 1 || part[i] === 3 || P[k] < lo.x - 0.08 || P[k] > hi.x + 0.08 || P[k + 1] < lo.y - 0.08 || P[k + 1] > hi.y + 0.08 || P[k + 2] < lo.z - 0.08 || P[k + 2] > hi.z + 0.08) continue
      all.push(k)
    }
    this.P = P
    this.N = N
    this.near = pts.map((p) => all.filter((k) => (P[k] - p.x) ** 2 + (P[k + 1] - p.y) ** 2 + (P[k + 2] - p.z) ** 2 < 0.0064))
  }
  // How far `at` is out of the skin there, and which way the skin faces, into `n`.
  height(j, at, n) {
    const { P, N } = this
    let all = 0, d = 0, x = 0, y = 0, z = 0, best = 0, least = 9
    for (const k of this.near[j]) {
      const a = at.x - P[k], b = at.y - P[k + 1], c = at.z - P[k + 2], r = a * a + b * b + c * c
      if (r < least) (least = r), (best = k)
      if (r > 0.0007) continue
      const s = Math.exp(-r / 0.00005)
      ;(all += s), (d += s * (a * N[k] + b * N[k + 1] + c * N[k + 2])), (x += s * N[k]), (y += s * N[k + 1]), (z += s * N[k + 2])
    }
    // Far from the skin the closest point has to do.
    if (all < 1e-5) return n.fromArray(N, best).dot(v.set(at.x - P[best], at.y - P[best + 1], at.z - P[best + 2]))
    n.set(x, y, z).normalize()
    return d / all
  }
}
/** Where the free strings of a piece run on the surface P with normals N: { hip1: { at, up, by } } with a point, a direction and the shares of the body for each sample. */
export function routes(kit, made, P, N) {
  const found = {}
  // Points that were put between others to make the skin smooth lie halfway the two.
  const add = (p, i, share) => {
    if (i < kit.count) return p.addScaledVector(u.fromArray(P, i * 3), share)
    const { from, ends } = kit.rounds.findLast((r) => r.from <= i)
    add(p, ends[(i - from) * 2], share / 2)
    add(p, ends[(i - from) * 2 + 1], share / 2)
  }
  for (const { name, samples } of made.strings) {
    if (!FREE.test(name)) continue
    // Where the pattern has it: each point lies between some of the body.
    const from = samples.map(([{ vertices }]) => {
      const p = vec()
      for (const i of vertices) for (let k = i * 6; k < i * 6 + 6 && made.share[k]; k++) add(p, made.from[k], made.share[k] / vertices.length)
      return p
    })
    const at = from.map((p) => p.clone()), up = from.map(vec), last = at.length - 1, sewn = samples.map(([{ i }], j) => !j || j === last || (name[1] === 'i' && made.rest.getZ(i) > 0.03 && abs(made.rest.getX(i)) < made.join)), ground = new Ground(kit, P, N, from)
    // First only some of its points, and then more and more of them in between.
    for (const step of [4, 2, 1]) {
      const use = at.map((_, j) => j).filter((j) => j % step === 0 || sewn[j])
      if (step < 4) at.forEach((p, j) => {
        if (sewn[j] || j % step || j % (2 * step) === 0) return
        const [a, b] = [use[use.indexOf(j) - 1], use[use.indexOf(j) + 1]]
        // As far from the pattern as those beside it.
        p.copy(from[j]).addScaledVector(u.subVectors(at[a], from[a]), 0.5).addScaledVector(u.subVectors(at[b], from[b]), 0.5)
      })
      const long = use.map((j, k) => (k ? from[j].distanceTo(from[use[k - 1]]) : 0))
      for (let pass = 0; pass < 40; pass++) for (let n = 1; n < use.length - 1; n++) {
        const k = pass % 2 ? n : use.length - 1 - n, j = use[k], p = at[j]
        if (sewn[j]) continue
        p.lerpVectors(at[use[k - 1]], at[use[k + 1]], long[k] / (long[k] + long[k + 1] || 1))
        // It rests on the skin, and spans hollows.
        const d = ground.height(j, p, u)
        if (d < CLEAR) p.addScaledVector(u, CLEAR - d)
      }
    }
    const by = at.map((p, j) => {
      ground.height(j, p, up[j])
      const list = ground.near[j].map((k) => [k / 3, (P[k] - p.x) ** 2 + (P[k + 1] - p.y) ** 2 + (P[k + 2] - p.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 3)
      const all = list.reduce((s, e) => s + 1 / (e[1] + 1e-6), 0)
      return list.map(([i, r]) => [i, 1 / (r + 1e-6) / all])
    })
    found[name] = { at, up, by, sewn }
  }
  return found
}

// The way each sample runs: along the string, out of the skin, and across.
const frame = (at, j, up, m) => {
  u.subVectors(at[min(at.length - 1, j + 1)], at[max(0, j - 1)])
  v.copy(up).addScaledVector(u, -up.dot(u) / (u.lengthSq() || 1)).normalize()
  return m.makeBasis(u.normalize(), v, w.crossVectors(u, v))
}
/**
 * Moves the free strings of cloth `g` to their routes, on the surface P, N that elastic has pressed in by now. Each cross section turns
 * with the skin that it comes to lie on, and then moves with that skin. `skin` holds how the body's points follow the bones.
 */
export function reroute(kit, g, routes, P, N, skin) {
  const { made } = g.userData, at = g.attributes.position.array, up = g.attributes.normal.array, moving = [...Object.keys(skin), ...(kit.flex ? FLEX : [])]
  for (const k of moving) {
    const own = g.attributes[k], base = k === 'skinIndex' ? made.skin : k === 'skinWeight' ? made.weight : made[k]
    if (!base) continue
    // The pattern may be shared between people, and the way of their strings is not.
    if (own === base) g.setAttribute(k, base.clone())
    else own.array.set(base.array), (own.needsUpdate = true)
  }
  const kept = Object.keys(skin).filter((k) => g.attributes[k]).map((k) => g.attributes[k]), was = new T.Matrix4(), now = new T.Matrix4(), moved = [], from6 = [], share6 = [], p = vec(), sum = vec(), turn = vec()
  for (const { name, samples, spans } of made.strings) {
    const way = routes[name]
    if (!way) continue
    const last = samples.length - 1, ground = new Ground(kit, P, N, way.at), done = new Map()
    const from = samples.map(([{ vertices }]) => vertices.reduce((s, i) => s.add(u.fromArray(at, i * 3)), vec()).divideScalar(vertices.length)), face = samples.map(([{ i }]) => vec().fromArray(up, i * 3))
    // Its middle line, without the small steps from one corner of the cloth to the next.
    for (let round = 0; round < 4; round++) {
      const old = from.map((q) => q.clone())
      for (let j = 1; j < last; j++) if (!way.sewn[j]) from[j].copy(old[j]).multiplyScalar(2).add(old[j - 1]).add(old[j + 1]).divideScalar(4)
    }
    // Both ends are sewn on, and so is all along the panel.
    const to = ((g.userData.runs ??= {})[name] = way.at.map((q, j) => {
      if (way.sewn[j]) return from[j].clone()
      const r = q.clone(), d = ground.height(j, r, u)
      // As high over the skin as cloth lies, or where it spans a hollow.
      return r.addScaledVector(u, min(name[1] === 'i' ? 0.0028 : 1, max(OVER, d)) - d)
    })), out = way.up.map((n, j) => (way.sewn[j] ? face[j] : n)), turns = to.map((_, j) => frame(to, j, out[j], now).clone().multiply(frame(from, j, face[j], was).clone().transpose()))
    for (let k = 0; k < spans.length; k += 3) {
      const i = spans[k], b = spans[k + 1], a = b - 1, t = spans[k + 2], c = i * 3
      sum.set(0, 0, 0), turn.set(0, 0, 0)
      for (const [j, s] of [[a, 1 - t], [b, t]]) {
        // Only across and up: along the string it goes with its two samples.
        p.fromArray(at, c).sub(u.lerpVectors(from[a], from[b], t))
        sum.addScaledVector(p.applyMatrix4(turns[j]).add(to[j]), s)
        turn.addScaledVector(p.fromArray(up, c).applyMatrix4(turns[j]), s)
      }
      // From the corner of the panel it goes over to its own way little by little, as cloth does.
      const x = abs(made.rest.getX(i)), own = name[1] === 'i' && made.rest.getZ(i) > 0.03 ? min(1, max(0, (x - made.join + 0.006) / 0.03)) : 1, ease = own * own * (3 - 2 * own)
      if (!ease) continue
      sum.lerp(p.fromArray(at, c), 1 - ease).toArray(at, c)
      turn.normalize().lerp(p.fromArray(up, c), 1 - ease).normalize().toArray(up, c)
      // In small steps along the string, as all of it there moves the same.
      const step = round(t * 8), key = a * 9 + step
      if (!done.has(key)) {
        const hold = new Map()
        for (const [j, s] of [[a, 1 - step / 8], [b, step / 8]]) if (s) for (const [n, m] of way.by[j]) hold.set(n, (hold.get(n) ?? 0) + s * m)
        done.set(key, [i, moved.length])
        follow(g, i, hold, skin)
        const k = moved.length * 6
        moved.push([i])
        for (const [n, m] of hold) from6.push(n), share6.push(m)
        while (from6.length < k + 6) from6.push(0), share6.push(0)
      } else {
        const [like, n] = done.get(key)
        moved[n].push(i)
        for (const { array, itemSize } of kept) for (let c = 0; c < itemSize; c++) array[i * itemSize + c] = array[like * itemSize + c]
      }
    }
  }
  if (moved.length && kit.flex) {
    const flex = blended(kit.flex, Uint32Array.from(from6), Float32Array.from(share6), moved.length)
    for (const k of FLEX) moved.forEach((list, n) => {
      const to = g.attributes[k].array, from = flex[k].array
      for (const i of list) for (let c = 0; c < 4; c++) to[i * 4 + c] = from[n * 4 + c]
    })
  }
  for (const k of moving) if (g.attributes[k]) g.attributes[k].needsUpdate = true
}
// One point of the string moves as the points of the body in `hold` do, each by its share.
function follow(g, i, hold, skin) {
  const bones = new Map(), { skinIndex: I, skinWeight: W } = skin
  for (const [n, s] of hold) for (let k = n * 4; k < n * 4 + 4; k++) if (W.array[k]) bones.set(I.array[k], (bones.get(I.array[k]) ?? 0) + (s * W.array[k]))
  // In whole steps that come to exactly 1, or the string would be ragged.
  const best = strongest(bones)
  for (let k = 0; k < 4; k++) (g.attributes.skinIndex.array[i * 4 + k] = best[k]?.[0] ?? 0), (g.attributes.skinWeight.array[i * 4 + k] = best[k]?.[1] ?? 0)
  for (const name in skin) if (name !== 'skinIndex' && name !== 'skinWeight') {
    const from = skin[name], to = g.attributes[name], size = from.itemSize
    if (!to) continue
    for (let c = 0; c < size; c++) {
      let x = 0
      for (const [n, s] of hold) x += from.array[n * size + c] * s
      to.array[i * size + c] = x
    }
  }
}
