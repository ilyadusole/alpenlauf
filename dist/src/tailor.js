// Ski clothes for any body of body/body.js. Clothes are cut from the surface of the body itself: a part of it is lifted off the
// skin, evened out, and gets a clean edge. So they fit everyone, and move with the same bones.
//
// `sew` makes them on the standing body of the designer. `skier` turns body, clothes and gear into the one light mesh that goes
// down the mountain, on the few bones of skeleton.js.
import * as T from 'three'
import { cut, inside } from './body/cloth.js'
import { BONES, boneIndex } from './skeleton.js'
import { Fitting, PIECES, LENS } from './wardrobe.js'
import { sewn } from './net.js'
import { COLS, strung } from './taut.js'
import { Scarf, measure } from './scarf.js'
import { settle, stuffs } from './fabric.js'
import { baked } from './hang.js'
import { beneath } from './body/beneath.js'
import { CROTCH } from './body/cut.js'
import { gathered, intoBoots, meant, hangs, shorts, reach, sleeve, hemline, bare, COVER, cropped, thermals, sockTop, warmTop, strapped, belted, beltLine, BELT, waistline, tucked } from './look.js'
import { blur, facing, refine, raise, legFolds, fittedFolds, topFolds, down, slouch } from './folds.js'
import { clamp, smooth, mix, min, max, abs, hypot, sin, cos, atan2, noise } from './math.js'

const DOWN = new T.Vector3(0, -1, 0), ACROSS = new T.Vector3(1, 0, 0), ANKLE = 0.1
const JACKET = 1, TROUSERS = 2, GLOVES = 3, NECK = 4, STRAPS = 5, KNIT = 6, SOCKS = 8, GARTER = 9 // what suit.js paints on them; 7 is a skirt or shorts, see hang.js, and 0 is everything else

// ---- The body, standing with its arms and legs straight down ----
// For each bone of the body: how it is turned, and where it is, from how it was made.
const MITT = [0, 62, 78, 40]
export function standing(body) {
  const { kit } = body, J = body.joints, at = kit.boneAt, turn = [], place = [], q = () => new T.Quaternion()
  const aim = (a, b) => q().setFromUnitVectors(J[at[b]].clone().sub(J[at[a]]).normalize(), DOWN)
  kit.bones.forEach(({ name, parent }, i) => {
    const s = name.startsWith('Left') ? 'Left' : 'Right', f = s === 'Left' ? 1 : -1, part = name.replace(/^(Left|Right)/, '')
    let own = parent < 0 ? q() : turn[parent].clone()
    if (part === 'Arm') own = aim(s + 'Arm', s + 'ForeArm')
    else if (part === 'ForeArm') own = aim(s + 'ForeArm', s + 'Hand')
    else if (part === 'UpLeg') own = aim(s + 'UpLeg', s + 'Leg')
    else if (part === 'Leg') own = aim(s + 'Leg', s + 'Foot')
    else if (part === 'Foot') own = q()
    else if (/^Hand(Index|Middle|Ring|Pinky)\d/.test(part)) own.multiply(q().setFromAxisAngle(new T.Vector3(0, 0, 1), -f * MITT[+part.at(-1)] * (Math.PI / 180))) // around the grip of a pole
    turn[i] = own
    place[i] = parent < 0 ? J[i].clone() : J[i].clone().sub(J[parent]).applyQuaternion(turn[parent]).add(place[parent])
  })
  // Feet flat, with the ankle where the boot has it.
  const up = ANKLE - (place[at.LeftFoot].y + place[at.RightFoot].y) / 2
  for (const p of place) p.y += up
  const matrix = kit.bones.map((_, i) => new T.Matrix4().compose(place[i], turn[i], new T.Vector3(1, 1, 1)).multiply(new T.Matrix4().makeTranslation(-J[i].x, -J[i].y, -J[i].z)))
  return { matrix, place, up }
}

// The game's skier has fewer bones, and faces the other way.
const ROLE = { Hips: 'hips', Spine: 'spine', Spine1: 'spine', Spine2: 'chest', Neck: 'neck', Head: 'head', Shoulder: 'chest', Arm: 'upperArm', ForeArm: 'foreArm', Hand: 'hand', UpLeg: 'thigh', Leg: 'shin', Foot: 'foot', ToeBase: 'foot' }
const role = (name) => {
  const [, side, part] = name.match(/^(Left|Right)?(.*)$/), r = ROLE[part] || (part.startsWith('Hand') && 'hand')
  return boneIndex[r + (side && !['chest', 'hips'].includes(r) ? side[0] : '')]
}
const about = (v) => [-v.x, v.y, -v.z]
function joints(body, { place }) {
  const at = body.kit.boneAt, P = (n) => about(place[at[n]]), out = { hips: P('Hips'), spine: P('Spine'), neck: P('Neck'), head: P('Head') }
  out.chest = about(place[at.Spine1].clone().lerp(place[at.Spine2], 0.6))
  for (const s of ['Left', 'Right']) {
    const k = s[0], hand = P(s + 'Hand')
    Object.assign(out, { ['upperArm' + k]: P(s + 'Arm'), ['foreArm' + k]: P(s + 'ForeArm'), ['hand' + k]: hand, ['pole' + k]: [hand[0], hand[1] - 0.075, hand[2] - 0.012], ['thigh' + k]: P(s + 'UpLeg'), ['shin' + k]: P(s + 'Leg'), ['foot' + k]: P(s + 'Foot') })
  }
  return out
}

/** How a body stands, where the bones of the game's skier are on it, and which of those each of its own goes with. */
export function frame(body) {
  const stand = standing(body)
  return { stand, joints: joints(body, stand), role: body.kit.bones.map(({ name }) => role(name)) }
}

// ---- Cloth ----
// Everything the body can tell about its surface, with only as many points as it has from a few metres away.
export function surface(body) {
  const { kit } = body, skin = kit.lods[1].array, g = body.mesh.geometry.attributes, n = kit.count
  if (!kit.sides) {
    // Points in the same place are one for the cloth, or it would come apart there.
    const first = new Map(), R = kit.rest.array
    const index = (kit.sewn = skin.map((i) => {
      const key = [0, 1, 2].map((c) => Math.round(R[i * 3 + c] * 2e4)).join()
      if (!first.has(key)) first.set(key, i)
      return first.get(key)
    }))
    const near = Array.from({ length: n }, () => new Set())
    for (let i = 0; i < index.length; i += 3) for (let e = 0; e < 3; e++) near[index[i + e]].add(index[i + ((e + 1) % 3)]), near[index[i + ((e + 1) % 3)]].add(index[i + e])
    kit.sides = near.map((s) => [...s])
    // Where a sleeve is sewn on: above 0 is the arm. Evened out, so that this line is no zigzag along the triangles.
    kit.sleeves = blur(Float32Array.from({ length: n }, (_, i) => (kit.part[i] === 1 || kit.part[i] === 3 ? 1 : -1)), [...new Set(index)], kit.sides, 7)
  }
  const index = kit.sewn
  // Where each point is, measured along this body's own bones, but in the numbers of the average one: so an edge or a
  // stripe at some height is straight on everyone. For arms and legs also how far along they are: 0.5 is the elbow or the knee.
  const J = (name) => body.joints[kit.boneAt[name]], M = (name) => kit.joints[kit.boneAt[name]], P = g.position.array, rest = new Float32Array(n * 3), limb = new Float32Array(n * 3)
  const steps = ['LeftFoot', 'LeftLeg', 'LeftUpLeg', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'].map((name) => [J(name).y, M(name).y]), wide = M('LeftArm').x / J('LeftArm').x
  const level = (y) => {
    let k = 1
    while (k < steps.length - 1 && y > steps[k][0]) k++
    const [a, b] = [steps[k - 1], steps[k]]
    return y < steps[0][0] ? y : y > b[0] ? b[1] + y - b[0] : mix(a[1], b[1], (y - a[0]) / (b[0] - a[0]))
  }
  const chain = (names) => {
    const [a, b, c] = names.map(J), u = b.clone().sub(a), v = c.clone().sub(b), p = new T.Vector3(), U = u.lengthSq(), V = v.lengthSq()
    // Evenly from one to the other around the joint, so that no edge has a corner there.
    return (x, y, z) => {
      const over = p.set(x, y, z).sub(b).dot(u) / U, under = p.dot(v) / V
      return 0.5 + 0.5 * mix(over, under, smooth(-0.45, 0.45, over + under))
    }
  }
  const arms = chain(['LeftArm', 'LeftForeArm', 'LeftHand']), legs = chain(['LeftUpLeg', 'LeftLeg', 'LeftFoot'])
  // Writes where [x, y, z] is into `rest` and `limb`. `own`: it belongs to an arm.
  const measure = (i, x, y, z, own, rest, limb) => {
    ;(rest[i * 3] = x * wide), (rest[i * 3 + 1] = own ? kit.rest.array[i * 3 + 1] : level(y)), (rest[i * 3 + 2] = z)
    ;(limb[i * 3] = arms(abs(x), y, z)), (limb[i * 3 + 1] = legs(abs(x), y, z))
  }
  const own = (i) => kit.part[i] === 1 || kit.part[i] === 3, dir = (a, b) => J(b).clone().sub(J(a)).normalize()
  for (let i = 0; i < n; i++) measure(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], own(i), rest, limb)
  // How far the skin is from the middle of the shin.
  const knee = J('LeftLeg'), shin = dir('LeftLeg', 'LeftFoot'), v = new T.Vector3()
  const shank = (i) => v.set(abs(P[i * 3]), P[i * 3 + 1], P[i * 3 + 2]).sub(knee).cross(shin).length()
  // The same for the whole leg.
  const thigh = dir('LeftUpLeg', 'LeftLeg'), core = (i) => mix(v.set(abs(P[i * 3]), P[i * 3 + 1], P[i * 3 + 2]).sub(knee).cross(thigh).length(), shank(i), smooth(0.44, 0.56, limb[i * 3 + 1]))
  // Which way things fall from each part of an arm once it hangs down.
  const falls = [dir('LeftArm', 'LeftForeArm'), dir('LeftForeArm', 'LeftHand')]
  return { kit, index, skin, knee, shin, shank, core, n, near: kit.sides, P, N: g.normal.array, rest, limb, own, measure, falls, bone: kit.skinIndex.array, hold: kit.skinWeight.array, part: kit.part, eye: kit.eye }
}
const lerp = (a, b, t, i, j, k = 3) => Array.from({ length: k }, (_, c) => a[i * k + c] + (a[j * k + c] - a[i * k + c]) * t)

// The outline around some points [x, z], and how far out it is in a direction, as a share of [x, z].
function outline(points) {
  const p = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (all) => {
    const h = []
    for (const c of all) {
      while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (c[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (c[0] - h.at(-2)[0]) <= 0) h.pop()
      h.push(c)
    }
    return h.slice(0, -1)
  }
  return [...half(p), ...half(p.reverse())]
}
function extent(ring, x, z) {
  for (let j = 0; j < ring.length; j++) {
    const [ax, az] = ring[j], [bx, bz] = ring[(j + 1) % ring.length], ex = bx - ax, ez = bz - az, d = x * ez - z * ex
    if (d < 1e-9) continue
    const t = (ax * ez - az * ex) / d, u = (ax * z - az * x) / d
    if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) return t
  }
  return 1
}
// The four strongest of some bones, { bone: share }, whose shares then add up to 255. The fifth is taken off all of them: where another bone
// comes into the first four it begins at nothing, or cloth would jump there.
function four(by) {
  const sorted = [...by].sort((a, b) => b[1] - a[1]), fifth = max(0, sorted[4]?.[1] ?? 0), rest = sorted.slice(0, 4).map(([b, w]) => [b, w - fifth]).filter(([, w]) => w > 0)
  const all = rest.length ? rest : [[sorted[0][0], 1]], sum = all.reduce((s, [, w]) => s + w, 0), hold = all.map(([, w]) => Math.round((w / sum) * 255)), bone = all.map(([b]) => b)
  hold[0] += 255 - hold.reduce((s, w) => s + w, 0)
  while (bone.length < 4) bone.push(0), hold.push(0)
  return { bone, hold }
}
// A jacket doesn't go into the hollows of the body: around the trunk it lies on what comes out furthest, like a ribbon would.
function span(Q, list, share = 0.94) {
  const STEP = 0.016, slices = new Map(), at = (i) => Math.round(Q[i * 3 + 1] / STEP)
  for (const i of list) for (let k = at(i) - 1; k <= at(i) + 1; k++) slices.has(k) ? slices.get(k).push(i) : slices.set(k, [i])
  const rings = new Map([...slices].map(([k, on]) => [k, outline(on.map((i) => [Q[i * 3], Q[i * 3 + 2]]))]))
  const out = list.map((i) => {
    const f = Q[i * 3 + 1] / STEP, lo = Math.floor(f), [a, b] = [lo, lo + 1].map((k) => (rings.has(k) ? extent(rings.get(k), Q[i * 3], Q[i * 3 + 2]) : 1))
    return clamp(mix(a, b, f - lo), 1, 2.5)
  })
  list.forEach((i, n) => ((Q[i * 3] *= 1 + (out[n] - 1) * share), (Q[i * 3 + 2] *= 1 + (out[n] - 1) * share)))
}

// `inside(i, rest, limb)` is how far a point is inside of the garment, in metres, and below 0 outside. `off(i)`: how far the cloth is off the
// skin, `least` of it however much it is evened out, in `rounds`. With `stuff` (see fabric.js) it then hangs from where it is `held`.
// `sleeved`: `along` is how far down the arm and not the leg. `folds(rest, along, seam)`: how far it bulges out (m), in `fine` rounds of finer cloth.
function garment(s, kind, { inside, off, least, rounds, hem = 0.7, stuff, held, bridge, follow, close, sleeved, folds, fine = 0, loose, across, supple = 0, most, ring }) {
  const { P, N, near, index, n } = s, at = s.rest.slice(), far = s.limb.slice(), from = new Float32Array(n).fill(-1), Q = new Float32Array(P.subarray(0, n * 3)), used = []
  for (const i of new Set(index)) {
    from[i] = inside(i, s.rest, s.limb)
    if (from[i] < -0.09 || s.eye[i]) continue
    used.push(i)
    const d = off(i)
    for (let c = 0; c < 3; c++) Q[i * 3 + c] += N[i * 3 + c] * d
  }
  if (bridge) span(Q, used.filter(bridge), across)
  const even = () => {
    const was = Q.slice()
    for (const i of used) {
      const list = near[i], k = i * 3
      let x = 0, y = 0, z = 0
      for (const j of list) (x += was[j * 3]), (y += was[j * 3 + 1]), (z += was[j * 3 + 2])
      const m = 0.55 / list.length
      Q[k] = was[k] * 0.45 + x * m, Q[k + 1] = was[k + 1] * 0.45 + y * m, Q[k + 2] = was[k + 2] * 0.45 + z * m
      const high = (Q[k] - P[k]) * N[k] + (Q[k + 1] - P[k + 1]) * N[k + 1] + (Q[k + 2] - P[k + 2]) * N[k + 2]
      const more = least(i) - high, less = most ? high - max(most(i), least(i)) : 0
      if (more > 0) for (let c = 0; c < 3; c++) Q[k + c] += N[k + c] * more
      if (less > 0) for (let c = 0; c < 3; c++) Q[k + c] -= N[k + c] * less
    }
  }
  for (let round = 0; round < rounds; round++) even()
  if (stuff) {
    const mine = new Uint8Array(n), triangles = [], { limb, own, falls } = s
    for (const i of used) mine[i] = 1
    for (let i = 0; i < index.length; i += 3) if (mine[index[i]] && mine[index[i + 1]] && mine[index[i + 2]]) triangles.push(index[i], index[i + 1], index[i + 2])
    settle(Q, {
      P, N, points: used, triangles, stiff: stuff.stiff, held: (i) => held(i, from[i]), floor: least,
      // Sleeves and legs are cut longer than the limb.
      size: (a, b) => {
        const [x, y, z] = [0, 1, 2].map((c) => abs(Q[a * 3 + c] - Q[b * 3 + c])), l = hypot(x, y, z) || 1
        return 1 + stuff.ease * 0.45 * (own(a) ? 1 : (y / l) ** 2)
      },
      pull: (i) => (own(i) ? ((d, side) => [d.x * side, d.y, d.z])(falls[limb[i * 3] < 0.5 ? 0 : 1], Math.sign(P[i * 3])) : [0, -1, 0]),
    })
    // The small folds come from folds.js.
    for (let round = 0; round < 5; round++) even()
  }
  // A band around the shin: `much` is 1 where it is, by how far down the leg the cloth has come, and `wide` how far from the middle of the shin, by how much it is in front.
  if (ring) for (const i of used) {
    if (s.own(i)) continue
    s.measure(i, Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2], false, at, far)
    const t = far[i * 3 + 1], a = ring.much(t)
    if (!a) continue
    const side = P[i * 3] < 0 ? -1 : 1, q = new T.Vector3(Q[i * 3] * side, Q[i * 3 + 1], Q[i * 3 + 2]).sub(s.knee), away = q.clone().addScaledVector(s.shin, -q.dot(s.shin)), l = away.length() || 1
    q.addScaledVector(away, mix(1, ring.wide(away.z / l, t) / l, a)).sub(away).add(s.knee)
    ;(Q[i * 3] = q.x * side), (Q[i * 3 + 1] = q.y), (Q[i * 3 + 2] = q.z)
  }
  // How far it may move, and how much of that towards the skin: see net.js.
  const free = new Float32Array(n), room = new Float32Array(n)
  if (loose) for (const i of used) {
    const slack = max(0, (Q[i * 3] - P[i * 3]) * N[i * 3] + (Q[i * 3 + 1] - P[i * 3 + 1]) * N[i * 3 + 1] + (Q[i * 3 + 2] - P[i * 3 + 2]) * N[i * 3 + 2] - loose.skin(i))
    free[i] = loose.much(i, slack, from[i]), room[i] = min(free[i], slack * 0.85)
  }
  for (const i of used) {
    s.measure(i, Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2], s.own(i), at, far)
    if (!close) from[i] = inside(i, at, far)
  }
  const M = new Float32Array(n * 3)
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3]
    const ux = Q[b] - Q[a], uy = Q[b + 1] - Q[a + 1], uz = Q[b + 2] - Q[a + 2], vx = Q[c] - Q[a], vy = Q[c + 1] - Q[a + 1], vz = Q[c + 2] - Q[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const k of [a, b, c]) (M[k] += x), (M[k + 1] += y), (M[k + 2] += z)
  }
  for (let k = 0; k < M.length; k += 3) {
    const l = 1 / (hypot(M[k], M[k + 1], M[k + 2]) || 1)
    ;(M[k] *= l), (M[k + 1] *= l), (M[k + 2] *= l)
  }
  // Skin bends sharply under the arms. Cloth doesn't: which bones it goes with is evened out in `supple` rounds.
  let goes = null
  if (supple) {
    goes = new Map(used.map((i) => [i, new Map([0, 1, 2, 3].filter((k) => s.hold[i * 4 + k]).map((k) => [s.bone[i * 4 + k], s.hold[i * 4 + k]]))]))
    for (let round = 0; round < supple; round++) {
      const next = new Map()
      for (const [i, own] of goes) {
        const list = near[i].filter((j) => goes.has(j)), to = new Map()
        for (const [b, w] of own) to.set(b, w * 0.5)
        for (const j of list) for (const [b, w] of goes.get(j)) to.set(b, (to.get(b) || 0) + (w * 0.5) / list.length)
        next.set(i, to)
      }
      goes = next
    }
  }
  // Cut along the edge, where `inside` is 0.
  const out = { position: [], normal: [], rest: [], wear: [], bone: [], hold: [], index: [] }, whole = new Map(), cuts = new Map(), tie = { free: [], room: [], down: [], same: [] }
  const falls = (i) => (s.own(i) ? ((d, side) => [d.x * side, d.y, d.z])(s.falls[s.limb[i * 3] < 0.5 ? 0 : 1], Math.sign(P[i * 3])) : [0, -1, 0])
  // On an edge it is between two points of the skin, `t` of the way from `i` to `j`, and goes with the bones of both.
  const put = (p, m, rest, along, i, seam = s.kit.sleeves[i], deep = 0, j = i, t = 0) => {
    out.position.push(...p), out.normal.push(...m), out.rest.push(...rest), out.wear.push(kind, along, seam, deep)
    const by = new Map()
    for (const [v, w] of [[i, 1 - t], [j, t]]) {
      if (goes?.has(v)) for (const [b, h] of goes.get(v)) by.set(b, (by.get(b) || 0) + h * w)
      else for (let k = v * 4; k < v * 4 + 4; k++) if (s.hold[k] * w) by.set(s.bone[k], (by.get(s.bone[k]) || 0) + s.hold[k] * w)
    }
    follow?.(by, m)
    const { bone, hold } = four(by)
    out.bone.push(...bone), out.hold.push(...hold)
    if (loose) tie.free.push(mix(free[i], free[j], t)), tie.room.push(mix(room[i], room[j], t)), tie.down.push(...falls(i)), tie.same.push(tie.same.length)
    return out.position.length / 3 - 1
  }
  const along = (i) => far[i * 3 + (sleeved ? 0 : 1)]
  const point = (i) => {
    if (!whole.has(i)) whole.set(i, put(lerp(Q, Q, 0, i, i), lerp(M, M, 0, i, i), lerp(at, at, 0, i, i), along(i), i, s.kit.sleeves[i], from[i]))
    return whole.get(i)
  }
  const edge = (i, j) => {
    const key = min(i, j) * 65536 + max(i, j)
    if (!cuts.has(key)) {
      const [a, b] = i < j ? [i, j] : [j, i], t = from[a] / (from[a] - from[b]), m = lerp(M, M, t, a, b), l = 1 / (hypot(...m) || 1)
      const p = lerp(Q, Q, t, a, b), r = lerp(at, at, t, a, b), length = mix(along(a), along(b), t), skin = lerp(P, P, t, a, b), normal = m.map((v) => v * l), seam = mix(s.kit.sleeves[a], s.kit.sleeves[b], t)
      // The hem turns back to the skin, so that the cloth has a thickness.
      const outer = put(p, normal, r, length, a, seam, 0, b, t), rim = put(p, normal, r, length, a, seam, 0, b, t), deep = normal.reduce((sum, v, c) => sum + v * (skin[c] - p[c]), 0) * hem, inner = put(p.map((v, c) => v + normal[c] * deep), normal, r, length, a, seam, 0, b, t)
      // It moves as one.
      if (loose) tie.same[rim] = tie.same[inner] = outer
      cuts.set(key, [outer, rim, inner])
    }
    return cuts.get(key)
  }
  const rims = []
  for (let i = 0; i < index.length; i += 3) {
    const t = [index[i], index[i + 1], index[i + 2]], ins = t.map((v) => from[v] > 0), count = ins.filter(Boolean).length
    if (!count) continue
    if (count === 3) {
      out.index.push(...t.map(point))
      continue
    }
    const k = count === 1 ? ins.indexOf(true) : ins.indexOf(false), [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], x = edge(a, b), y = edge(a, c)
    if (count === 1) out.index.push(point(a), x[0], y[0]), rims.push([x, y])
    else out.index.push(x[0], point(b), point(c), x[0], point(c), y[0]), rims.push([y, x])
  }
  const main = out.index.length, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), turned = new Map()
  for (const [x, y] of rims) {
    out.index.push(x[1], x[2], y[2], x[1], y[2], y[1])
    a.fromArray(out.position, x[1] * 3), b.fromArray(out.position, x[2] * 3).sub(a), c.fromArray(out.position, y[2] * 3).sub(a)
    b.cross(c).normalize()
    for (const v of [x[1], x[2], y[1], y[2]]) turned.set(v, (turned.get(v) || new T.Vector3()).add(b))
  }
  for (const [v, m] of turned) m.normalize().toArray(out.normal, v * 3)
  if (!fine) return out
  let m = out, hung = null, net = null
  for (let round = 0; round <= fine; round++) {
    // What moves is coarser by one round than what is seen, and carries it along.
    if (loose && round === fine - 1) (net = knit(m, tie, main * 4 ** round, loose)), (hung = net.hung)
    if (round === fine) break
    const n = m.position.length / 3
    m = refine(m)
    if (hung) halfway(hung, m.sides)
    else if (loose) between(tie, n, m.sides)
    delete m.sides
  }
  if (net) (m.net = net), (m.hung = hung), delete net.hung
  // Folds end at the hem, which is sewn.
  return raise(m, (i) => folds([m.rest[i * 3], m.rest[i * 3 + 1], m.rest[i * 3 + 2]], m.wear[i * 4 + 1], m.wear[i * 4 + 2]) * smooth(0, 0.016, m.wear[i * 4 + 3]))
}

// `tie` for the points that `refine` has put in the middle of others.
function between(tie, n, sides) {
  const { free, room, down, same } = tie
  for (const { a, b, i } of sides.values()) {
    free[i] = (free[a] + free[b]) / 2, room[i] = (room[a] + room[b]) / 2
    for (let c = 0; c < 3; c++) down[i * 3 + c] = (down[a * 3 + c] + down[b * 3 + c]) / 2
    const u = same[a], v = same[b]
    same[i] = u === v ? u : sides.get(min(u, v) * 2097152 + max(u, v))?.i ?? i
  }
}
// The net of the first `main` corners of `m`, and in `hung` which three of its points each point of `m` hangs on, and how much on each.
function knit(m, { free, room, down, same }, main, { give, swing = 0, over = -9, under = 9 }) {
  const id = new Map(), index = [], net = { position: [], normal: [], bone: [], hold: [], free: [], room: [], down: [], over: [], edge: [], index, give, swing }, N = facing(m.position, m.index)
  for (let i = 0; i < main; i++) {
    const v = m.index[i], t = i - (i % 3)
    // Where nothing moves there is no need for one.
    if ([0, 1, 2].every((k) => free[m.index[t + k]] < 0.0005 && m.rest[m.index[t + k] * 3 + 1] > over && m.rest[m.index[t + k] * 3 + 1] < under)) continue
    if (!id.has(v)) {
      id.set(v, id.size)
      for (let c = 0; c < 3; c++) net.position.push(m.position[v * 3 + c]), net.normal.push(N[v * 3 + c]), net.down.push(down[v * 3 + c])
      for (let c = 0; c < 4; c++) net.bone.push(m.bone[v * 4 + c]), net.hold.push(m.hold[v * 4 + c])
      net.free.push(free[v]), net.room.push(room[v]), net.edge.push(m.wear[v * 4 + 3] <= 0 ? 1 : 0), net.over.push(m.wear[v * 4 + 2] > 0 ? 0 : m.rest[v * 3 + 1] < over ? max(0.01, smooth(over, over - 0.09, m.rest[v * 3 + 1])) : m.rest[v * 3 + 1] > under ? -1 : 0)
    }
    index.push(id.get(v))
  }
  const n = m.position.length / 3
  net.hung = { on: new Array(n * 3).fill(0), much: new Array(n * 3).fill(0) }
  for (let i = 0; i < n; i++) (net.hung.on[i * 3] = id.get(same[i]) ?? 0), (net.hung.much[i * 3] = id.has(same[i]) ? 1 : 0)
  return net
}
function halfway({ on, much }, sides) {
  for (const { a, b, i } of sides.values()) {
    const o = i * 3
    let many = 0
    for (const v of [a * 3, b * 3]) for (let k = v; k < v + 3; k++) {
      if (!much[k]) continue
      let at = 0
      while (at < many && on[o + at] !== on[k]) at++
      if (at === 3) continue
      if (at === many) (on[o + at] = on[k]), (much[o + at] = 0), many++
      much[o + at] += much[k] / 2
    }
    while (many < 3) (on[o + many] = 0), (much[o + many++] = 0)
  }
}
/** For the shader, see loose.js: the three points that each one hangs on, from 1, and how much on the first two. `hung` is of a piece whose
 * net begins at `base`. */
function hooks(to, hung, n, base) {
  if (!hung) {
    for (let i = 0; i < n * 4; i++) to.push(0)
    return
  }
  const { on, much } = hung
  for (let i = 0; i < n * 3; i += 3) {
    const all = much[i] + much[i + 1] + much[i + 2], q = all ? Math.round((much[i] / all) * 255) : 0
    to.push(...(all ? [on[i] + base + 1, on[i + 1] + base + 1, on[i + 2] + base + 1, q * 256 + min(255 - q, Math.round((much[i + 1] / all) * 255))] : [0, 0, 0, 0]))
  }
}

// Fluffy wool: the surface again, further and further out, of which suit.js only paints the fibres.
function fur(g, long, layers) {
  const n = g.position.length / 3, out = { position: [], normal: [], rest: [], wear: [], bone: [], hold: [], index: [], shade: [] }, more = (a, b) => { for (const v of b) a.push(v) }
  for (let l = 1; l <= layers; l++) {
    const far = l / layers, base = out.position.length / 3
    for (let i = 0; i < n; i++) {
      const high = long * far, k = i * 3
      // The tips hang down a little.
      out.position.push(g.position[k] + g.normal[k] * high, g.position[k + 1] + g.normal[k + 1] * high - long * 0.35 * far * far, g.position[k + 2] + g.normal[k + 2] * high)
      out.wear.push(KNIT, g.wear[i * 4 + 1], far, 0)
    }
    more(out.normal, g.normal), more(out.rest, g.rest), more(out.bone, g.bone), more(out.hold, g.hold), g.shade && more(out.shade, g.shade)
    for (const v of g.index) out.index.push(base + v)
  }
  return out
}

// Thin cloth is cut from a coarser body than the one that is seen in the changing room (`close`), and its underlayers have a thickness too.
// So each point is moved to at least `least` above what is really there.
function clear(body, least, g, close, beside = 2.5e-5) { // `least` can differ from point to point
  if (!close) return g
  const { position: { array: P }, normal: { array: N } } = body.mesh.geometry.attributes, CELL = 0.014, cells = new Map(), key = (x, y, z) => (Math.floor(x / CELL) + 512) * 1048576 + (Math.floor(y / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512
  const { position: Q } = g, high = body.clothes?.visible ? beneath(body.kit, body.clothes.geometry, body.ways, P, N) : null
  let low = 9, top = -9
  for (let i = 1; i < Q.length; i += 3) (low = min(low, Q[i])), (top = max(top, Q[i]))
  for (let i = 0; i < P.length / 3; i++) {
    if (P[i * 3 + 1] < low - CELL || P[i * 3 + 1] > top + CELL) continue
    const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])
    cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i])
  }
  for (let v = 0; v < Q.length; v += 3) {
    // Above the plane of each point of the skin nearby that faces the same way.
    const [nx, ny, nz] = [g.normal[v], g.normal[v + 1], g.normal[v + 2]], rim = g.wear[(v / 3) * 4 + 3] <= 0
    let more = 0, way = 0
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const i of cells.get(key(Q[v] + a * CELL, Q[v + 1] + b * CELL, Q[v + 2] + c * CELL)) || []) {
      const x = Q[v] - P[i * 3], y = Q[v + 1] - P[i * 3 + 1], z = Q[v + 2] - P[i * 3 + 2], mx = N[i * 3], my = N[i * 3 + 1], mz = N[i * 3 + 2], up = x * mx + y * my + z * mz
      if (x * x + y * y + z * z - up * up > beside || (!rim && mx * nx + my * ny + mz * nz < 0.4)) continue
      const lack = (least.call ? least(v / 3) : least) + (high ? high[i] : 0) - up
      if (lack > more && lack < 0.02) (more = lack), (way = i)
    }
    if (more) for (let c = 0; c < 3; c++) Q[v + c] += N[way * 3 + c] * more
  }
  return g
}
// The clothes of `kit` (see look.js), cut for this body, as [garment, ...]. Each is kept until the body changes (`body.cutOut`).
export function cloth(body, kit, only = () => true, fine = 2) {
  const list = [], kept = (body.cutOut ??= new Map()), { cut, fit, cloth, weft, hands, neck, back } = kit, make = (name, wanted, ...depends) => {
    if (!wanted || !only(name)) return
    const key = [name, fine, ...depends].join()
    // A slider makes a new one with every step.
    if (kept.size > 24) kept.clear()
    if (!kept.has(key)) kept.set(key, cutters(body, kit, fine)[name](list))
    list.push(kept.get(key))
  }
  const coat = [cut, cloth, neck === 'scarf', kit.topRoom, kit.topLong, kit.topArms, kit.topSoft, kit.topFolds, back !== 'none'], pants = [tucked(kit), fit, kit.cuffs, weft, cut === 'none' || hemline(kit), kit.legRoom, kit.legLong, kit.legWaist, kit.legFlare, kit.legSoft, kit.legFolds, kit.hem, kit.legGather]
  make('trousers', fit !== 'none' && !hangs(kit), ...pants, cut)
  make('socks', kit.socks !== 'none' && bare(kit), sockTop(kit), fit === 'leggings', kit.under, kit.tights, kit.baseLegs)
  make('garter', strapped(kit), sockTop(kit), fit, waistline(kit), cut === 'none' || hemline(kit), kit.under, kit.tights, kit.baseLegs, belted(kit) && kit.beltCut, kit.strapCut)
  make('warmers', warm(kit), warmTop(kit), kit.socks, fit === 'leggings')
  if (warm(kit) && fluff(kit) > 0.001 && list.at(-1)?.wear[0] === KNIT) list.push(fur(list.at(-1), fluff(kit), fine > 1 ? 11 : 4))
  make('jacket', cut !== 'none', ...coat, kit.under, kit.under === 'swim' && [kit.swimTop, kit.swimEdge, kit.swimBack, kit.swimHold], kit.under === 'suit' && [kit.suitNeck, kit.suitBack, kit.suitWide, kit.suitEdge])
  make('hands', hands !== 'none', hands)
  make('neck', neck !== 'none', neck)
  make('straps', back !== 'none', ...coat)
  return list
}
const warm = (kit) => kit.calves === 'warmers' && bare(kit)
/** How long the fibres of leg warmers are (m). */
const fluff = ({ warmFluff: f = 0 }) => (f < 0 ? 0.009 * (1 + f) : mix(0.009, 0.021, f))
// What goes around the neck: a neck warmer that is pushed together a little, or a scarf that goes around twice.
function cowl(s, body, scarf, fine) {
  const AROUND = fine ? 96 : 40, { P, rest, part } = s, J = (name) => body.joints[body.kit.boneAt[name]], low = J('Neck').y - body.kit.joints[body.kit.boneAt.Neck].y
  const out = { position: [], normal: [], rest: [], wear: [], bone: [], hold: [], index: [] }, near = [], mid = J('Neck').z + 0.012, { Neck: neck, Spine2: chest } = body.kit.boneAt
  for (const i of new Set(s.index)) if (part[i] !== 1 && part[i] !== 3 && !s.eye[i] && rest[i * 3 + 1] > 1.36 && rest[i * 3 + 1] < 1.5 && abs(P[i * 3]) < 0.1 && P[i * 3 + 2] < mid + 0.085) near.push(i)
  // How far out the skin is there, all around, at a few heights.
  const LEVELS = [1.405, 1.43, 1.455, 1.48], skin = LEVELS.map((y) => {
    const ring = outline(near.filter((i) => abs(P[i * 3 + 1] - y - low) < 0.014).map((i) => [P[i * 3], P[i * 3 + 2] - mid])), far = Array.from({ length: AROUND }, (_, a) => min(0.088, 0.05 * extent(ring, 0.05 * sin((a / AROUND) * 2 * Math.PI), 0.05 * cos((a / AROUND) * 2 * Math.PI))))
    for (let round = 0; round < AROUND / 12; round++) far.splice(0, AROUND, ...far.map((v, a) => (v + far[(a + 1) % AROUND] + far[(a + AROUND - 1) % AROUND]) / 3))
    return far
  })
  const off = (a, y) => {
    const at = clamp((y - LEVELS[0]) / 0.025, 0, LEVELS.length - 1.001), k = Math.floor(at)
    return mix(skin[k][a % AROUND], skin[k + 1][a % AROUND], at - k)
  }
  // `line(a, t)`: [how far out, how high] all along the cut through it.
  const sheet = (STEPS, line) => {
    const base = out.position.length / 3, w = AROUND + 1, p = []
    for (let r = 0; r <= STEPS; r++) for (let a = 0; a <= AROUND; a++) {
      const turn = (a / AROUND) * 2 * Math.PI, [far, y] = line(a, turn, r / STEPS), up = Math.round(255 * smooth(1.4, 1.46, y))
      p.push(sin(turn) * far, y + low, mid + cos(turn) * far)
      // It goes with the neck and the chest, and not with the jaw.
      out.rest.push(sin(turn) * far, y, cos(turn) * far), out.wear.push(NECK, 0, -1, 0), out.bone.push(neck, chest, 0, 0), out.hold.push(up, 255 - up, 0, 0)
    }
    const index = []
    for (let r = 1; r <= STEPS; r++) for (let a = 0; a < AROUND; a++) {
      const i = (r - 1) * w + a, j = r * w + a
      index.push(i, i + 1, j, j, i + 1, j + 1)
    }
    const N = facing(p, index)
    for (let r = 0; r <= STEPS; r++) for (let c = 0; c < 3; c++) {
      const i = r * w * 3 + c, j = (r * w + AROUND) * 3 + c
      N[i] = N[j] = (N[i] + N[j]) / 2
    }
    for (const v of p) out.position.push(v)
    for (const v of N) out.normal.push(v)
    for (const v of index) out.index.push(base + v)
  }
  const wild = (turn, k, seed) => noise(sin(turn) * k + 5, cos(turn) * k + 5, seed)
  if (!scarf) sheet(fine ? 26 : 12, (a, turn, t) => {
    // Up at the outside, and a little way in again.
    const h = min(1, t / 0.86), y = mix(1.418, 1.482 - 0.016 * cos(turn), h) - 0.008 * smooth(0.86, 1, t), roll = abs(sin((h * 2.6 + 0.35 * wild(turn, 1.6, 3)) * Math.PI))
    return [off(a, y) + mix(0.012 + 0.006 * Math.sqrt(roll) + 0.004 * wild(turn, 4, 7), 0.004, smooth(0.88, 1, t)), y]
  })
  else for (const [high, wide, seed] of [[1.418, 0.021, 1], [1.45, 0.017, 2]]) sheet(fine ? 24 : 10, (a, turn, t) => {
    const phi = t * 2 * Math.PI, y = high + 0.008 * sin(turn * 1 + seed * 2.4) + 0.004 * wild(turn, 1.5, seed), pleat = 0.13 * sin(phi * 5 + turn * 3 + 3 * wild(turn, 1.2, seed + 3)) + 0.1 * sin(phi * 3 - turn * 2 + seed), r = 1 + 0.16 * wild(turn, 2.2, seed + 6) + pleat
    return [off(a, y) + wide * 0.9 + 0.002 + cos(phi) * wide * r, y + sin(phi) * 0.022 * r]
  })
  return out
}
// The neckline and the armholes of a tank top, which leave its straps.
const scoop = (x, y, z) => min(0.143 - abs(x) + 1.5 * max(0, 1.31 - y), mix(z > 0 ? 1.33 - 0.25 * z : 1.375, 1.5, smooth(0.052, 0.085, abs(x))) - y)
/** `kit` with how short a top can be on this body and still cover the chest: see COVER in look.js. */
export function measured(body, kit) {
  if (!body.covered || body.covered.shape !== body.cutOut) {
    const { P, N, rest, part, eye, index } = surface(body)
    let low = 1.09
    for (const i of new Set(index)) {
      const y = rest[i * 3 + 1], x = abs(P[i * 3])
      // The underside of the chest.
      if (y > 0.98 && y < low && x > 0.03 && x < 0.18 && P[i * 3 + 2] > 0.03 && N[i * 3 + 1] < -0.25 && N[i * 3 + 2] > 0 && part[i] !== 1 && part[i] !== 3 && !eye[i]) low = y
    }
    body.covered = { shape: (body.cutOut ??= new Map()), y: clamp(low - 0.03, COVER, 1.06) }
  }
  return kit && { ...kit, cover: body.covered.y }
}
// How a setting from -1 to 1 changes something that is usually `v`.
const vary = (by = 0, least, v, most) => (by < 0 ? mix(v, least, -by) : mix(v, most, by))
function cutters(body, kit, fine) {
  const s = surface(body), { rest, limb, part, P } = s, arm = (i) => part[i] === 1 || part[i] === 3, N = s.N, { cut } = kit
  const vest = cut === 'vest', puffy = cut === 'puffer' || vest, slim = kit.fit === 'slim', tank = cut === 'tank', light = cut === 'tee' || tank, tights = kit.fit === 'leggings', fitted = kit.fit === 'fitted', knit = cut === 'jumper', LEG = 0.8, ARM = 0.42, [coat, pants] = stuffs(kit), tight = (d) => smooth(0.035, 0.012, d)
  const end = reach(kit), cuff = sleeve(kit), boots = end > 0.62 && !bare(kit) && !intoBoots(kit)
  const hem = hemline(kit), waist = waistline(kit), top = kit.cut === 'none' || cropped(kit) ? waist : 1.03
  const leg = (i, rest, limb) => (end - limb[i * 3 + 1]) * LEG
  // A gathered hem: `drawn` is 1 where it is drawn in, and `puff` how far the cloth above bulges out over that (m).
  const tied = gathered(kit), up = (i) => (end - limb[i * 3 + 1]) * LEG, drawn = (i) => (tied === null || arm(i) ? 0 : smooth(0.07, 0.036, up(i)))
  const puff = (i) => (tied === null ? 0 : (0.008 + 0.052 * tied) * smooth(0.034, 0.075, up(i)) * smooth(0.28, 0.075, up(i)))
  // Without a jacket the top is tucked into the trousers.
  const shirt = (i) => (!arm(i) && (cut === 'none' || cropped(kit)) ? 0.021 * smooth(waist - 0.17, waist - 0.08, rest[i * 3 + 1]) * (tucked(kit) || cut === 'none' ? 1 : 0.3) : 0)
  // How far trousers have to be off the skin to go over a boot, which comes further out at the front.
  const over = (i) => {
    const t = limb[i * 3 + 1]
    if (!boots || t < 0.64 || arm(i)) return 0
    return smooth(0.64, 0.76, t) * max(0, mix(fitted ? 0.064 : slim ? 0.068 : 0.074, (fitted ? 0.083 : 0.09) + 0.046 * max(0, N[i * 3 + 2]), smooth(0.48, 0.71, t)) - s.shank(i))
  }
  // What is under a top stays close, however wide it is further down.
  const under = (i, off) => (cut === 'none' ? off : mix(off, min(off, light || knit ? 0.007 : 0.017), smooth(hem - 0.045, hem - 0.012, rest[i * 3 + 1])))
  const baggy = kit.fit === 'loose', usual = slim ? 0.012 : 0.03, loose = vary(kit.legRoom, 0.006, usual, 0.062), close = vary(kit.legRoom, 0.0045, usual / 2, 0.03)
  // Below the thigh a leg is a straight tube, down to where it is wide enough for a boot.
  const tube = (i, t = limb[i * 3 + 1]) => (boots ? smooth(0.16, 0.42, t) * (mix(slim ? 0.066 : 0.096, slim ? 0.079 : 0.102, smooth(0.35, 0.8, t)) + (baggy && kit.legRoom < 0 ? 0.03 : 0.02) * (kit.legRoom || 0) - s.core(i)) : 0)
  // Loose trousers swing from the calf down. Behind the thigh and the knee they would only sag into a bag, and between the legs there is no room.
  const swings = (i) => {
    const t = limb[i * 3 + 1], behind = smooth(0.35, -0.35, N[i * 3 + 2])
    return (1 - 0.5 * max(0, -Math.sign(P[i * 3]) * N[i * 3])) * mix(mix(0.42, 0.22, behind), 1.3, smooth(0.56, 0.84, t))
  }
  const legs = (i) => {
    const t = limb[i * 3 + 1] / end, inner = max(0, -Math.sign(P[i * 3]) * N[i * 3])
    // Between the legs there is not much room.
    const wide = loose * (1 - 0.6 * inner * smooth(0.02, 0.05, loose)) * (1 - 0.65 * smooth(top - 0.09, top, rest[i * 3 + 1]))
    if (tied !== null) return max(over(i), mix(under(i, max(shirt(i), 0.0045, tube(i), wide) + puff(i)), 0.005, drawn(i)))
    return max(over(i), under(i, max(shirt(i), 0.0045, tube(i), wide + (kit.legFlare || 0) * (kit.legFlare > 0 ? 0.055 : 0.02) * smooth(0.35, 1, t) * (1 - 0.5 * inner))))
  }
  // Stretch trousers: thicker than leggings, straight across the hollow between the muscles, and in a boot as thin as they can be.
  const stretch = (i) => {
    const t = limb[i * 3 + 1], room = vary(kit.legRoom, 0.0042, 0.0062, 0.017) * (boots ? 1 : 1 - 0.35 * smooth(0.6, 0.7, t))
    return max(over(i), under(i, max(min(shirt(i), 0.009), boots ? smooth(0.34, 0.6, t) * (0.061 - s.core(i)) : 0, room + (boots ? (kit.legFlare || 0) * (kit.legFlare > 0 ? 0.045 : 0.012) * smooth(0.5, 1, t / end) : 0))))
  }
  const trunk = light ? 0.017 : knit ? 0.024 : puffy ? 0.05 : 0.031, off = vary(kit.topRoom, trunk * 0.5, trunk, trunk + 0.052), least = vary(kit.topRoom, 0.55, 1, 1.5) * (light ? 0.62 : knit ? 0.85 : 1)
  // T-shirts and tank tops: as close as a second skin, or so wide that they hang from the shoulders and the chest.
  const fit = kit.topRoom || 0, close1 = max(0, -fit), wide1 = max(0, fit)
  const airy = (i) => {
    if (arm(i)) {
      const g = smooth(0, max(0.12, cuff), limb[i * 3])
      return vary(fit, 0.0042, mix(0.009, 0.017, g), mix(0.015, 0.058, g))
    }
    const h = smooth(1.36, 0.92, rest[i * 3 + 1])
    return vary(fit, 0.0042, mix(0.008, 0.021, h), mix(0.012, 0.115 * (1 - 0.62 * N[i * 3] ** 2), h)) // not as much at the sides, where the arms are
  }
  // Where an arm begins there is no sharp line. A sleeve that ends close to it would follow the triangles of the skin.
  const armhole = (i, limb) => (cuff - limb[i * 3]) * ARM + 0.5 * smooth(-0.35, -0.97, s.kit.sleeves[i])
  const { Hips: hips, LeftUpLeg, RightUpLeg } = body.kit.boneAt, thighs = [LeftUpLeg, RightUpLeg], mitts = kit.hands === 'mittens'
  const sock = tights ? 0.0084 : 0.0036
  const small = fine > 1 ? fine : 0 // nobody sees it on the slope
  return {
  trousers: () => clear(body, tights ? 0.0028 : fitted ? 0.0034 : 0.005, garment(s, TROUSERS, fitted ? {
    inside: (i, rest, limb) => (arm(i) ? -1 : min(waist - rest[i * 3 + 1], leg(i, rest, limb))),
    off: stretch, least: (i) => max(over(i), 0.0038), rounds: 5, hem: 0.9, fine,
    loose: cropped(kit) || cut === 'none' ? undefined : { give: 0, under: hem - 0.22, skin: () => 0, much: () => 0 },
    folds: (r, t) => fittedFolds(r, t, { end, boots, much: pants.crease, room: kit.legRoom }),
  } : tights ? {
    inside: (i, rest, limb) => (arm(i) ? -1 : min(waist - rest[i * 3 + 1], leg(i, rest, limb))),
    off: () => 0.004, least: () => 0.0028, rounds: 3, hem: 0.9, fine, loose: cropped(kit) || cut === 'none' ? undefined : { give: 0, under: hem - 0.22, skin: () => 0, much: () => 0 }, folds: ([x, y, z], t) => 0.0016 * smooth(0.12, 0, abs(t - 0.5)) * abs(sin(t * 210 + z * 30)),
  } : {
    inside: (i, rest, limb) => (arm(i) ? -1 : min(waist - rest[i * 3 + 1], leg(i, rest, limb))),
    stuff: pants, held: (i) => max(smooth(top - 0.1, top - 0.04, rest[i * 3 + 1]), tied !== null ? smooth(0.06, 0.036, up(i)) : boots ? smooth(0.74, 0.84, limb[i * 3 + 1]) : 0),
    // Elastic sits on the shaft of the boot, which has buckles in front, and further down also goes over the instep and the heel.
    ring: tied === null || !boots ? undefined : { much: (t) => smooth(0.062, 0.03, (end - t) * LEG), wide: (front, t) => 0.0735 + front * front * (front > 0 ? mix(0.046, 0.06, smooth(0.86, 0.92, t)) : 0.026 * smooth(0.84, 0.9, t)) },
    most: tied === null ? undefined : (i) => (up(i) < 0.085 && !arm(i) ? legs(i) + 0.001 : 1),
    // It sways about as far as it is wide, but not where it is held: at the waist and on the boots.
    loose: { give: 1 - pants.stiff, under: 0, skin: (i) => max(boots ? 0.014 : 0.0195, over(i)), swing: baggy ? 1 : 0, much: (i, slack) => (1 - max(smooth(top - 0.13, top - 0.04, rest[i * 3 + 1]), tied !== null ? smooth(0.12, 0.025, up(i)) : boots ? (baggy ? 0.45 : 1) * smooth(0.7, 0.86, limb[i * 3 + 1]) : 0)) * (0.3 + 0.7 * smooth(0, 0.2, limb[i * 3 + 1])) * (baggy ? swings(i) : 1) * min(baggy ? 0.1 : 0.08, (baggy ? 0.024 : 0.004) + slack * (baggy ? 1.9 : 1.1) + (boots ? 0 : 0.02 * smooth(end - 0.25, end, limb[i * 3 + 1]))) },
    // Close at the waist, and straight down over the boots.
    off: legs, least: (i) => max(over(i), min(legs(i), mix(max(shirt(i), close, tube(i) - 0.004) + 0.9 * puff(i), 0.004, drawn(i)))), rounds: 8,
    fine, folds: (r, t) => legFolds(r, t, { end, boots, much: 1.7 * pants.crease, room: kit.legRoom, baggy, tied }),
  }), fine > 1 && !boots, 1.5e-4),
  socks: () => clear(body, 0.0034, garment(s, SOCKS, {
    inside: (i, rest, limb) => (arm(i) ? -1 : min(limb[i * 3 + 1] - sockTop(kit), 0.97 - limb[i * 3 + 1]) * LEG),
    // Elastic at the top sits a little tighter.
    off: (i) => sock + 0.001 - (tights ? 0.0006 : 0.0014) * smooth(0.05, 0.01, (limb[i * 3 + 1] - sockTop(kit)) * LEG), least: () => sock - 0.0005, rounds: 2, hem: 0.9, fine: small, folds: (r, t) => 0.0012 * smooth(0.62, 0.72, t) * abs(sin(t * 190)),
  }), fine > 1),
  garter: (pieces) => garter(s, body, kit, sock, fine > 1, pieces),
  warmers: () => {
    const top = warmTop(kit), low = 0.8, boot = (i) => smooth(0.62, 0.72, limb[i * 3 + 1]) * (0.079 + 0.013 * max(0, N[i * 3 + 2]) - s.shank(i))
    return garment(s, KNIT, {
      inside: (i, rest, limb) => (arm(i) ? -1 : min(limb[i * 3 + 1] - top, low - limb[i * 3 + 1]) * LEG),
      // Wide enough for the top of the boot.
      off: (i) => max(tights ? 0.012 : 0.009, boot(i)), least: (i) => max(tights ? 0.011 : 0.008, boot(i)), rounds: 3, hem: 0.85, fine: small,
      // Pushed down, so that they lie in folds.
      folds: ([x, , z], t) => 0.0125 * slouch(atan2(abs(x) - mix(0.1, 0.179, t), z - 0.01) + (x < 0 ? 2.1 : 0), (low - t) * LEG) * smooth(0, 0.03, (low - t) * LEG),
    })
  },
  jacket: () => clear(body, 0.002, garment(s, JACKET, {
    // A shirt hangs free. Others are gathered at the hem and at the wrists.
    stuff: puffy ? null : coat, held: (i, d) => (light ? max(smooth(0.35, 1, close1), arm(i) ? 0 : smooth(1.3, 1.4, rest[i * 3 + 1])) : max(tight(d), arm(i) ? 0 : max(smooth(hem + 0.052, hem + 0.012, rest[i * 3 + 1]), smooth(1.37, 1.42, rest[i * 3 + 1])))),
    inside: (i, rest, limb) => min(arm(i) ? 1 : rest[i * 3 + 1] - hem, (light ? 1.425 : kit.neck === 'scarf' ? 1.42 : 1.436) - max(0, rest[i * 3 + 2]) * (light ? 0.24 : 0.1) - rest[i * 3 + 1], light && !tank ? armhole(i, limb) : arm(i) ? (cuff - limb[i * 3]) * ARM : 1, tank ? scoop(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]) : 1),
    off: (i) => light ? airy(i) : off * (1 - 0.35 * smooth(0.25, 1, arm(i) ? limb[i * 3] : 0)) * (1 - 0.35 * smooth(1.36, 1.44, rest[i * 3 + 1]) * (arm(i) ? 0 : 1)),
    least: (i) => light ? min(airy(i), vary(fit, 0.0038, arm(i) ? 0.0085 : 0.011, airy(i) * 0.7)) + (cropped(kit) ? 0.005 * (1 - close1) : 0) : least * (arm(i) ? 0.014 : mix(0.028, 0.02, smooth(0.95, 1.1, rest[i * 3 + 1]))), rounds: puffy ? 20 : light ? Math.round(vary(fit, 4, 14, 14)) : 24, sleeved: true, across: light ? 0.94 - 0.6 * close1 : 0.94, supple: light ? Math.round(6 + 3 * fit) : puffy ? 2 : 4,
    fine, folds: (r, t, seam) => (puffy ? (r[1] > 0.86 ? down(((seam > 0 ? t * 0.42 : r[1]) / 0.062), r[0] + r[2], seam > 0 ? 3 : 1) : 0) : topFolds(r, t, seam, { hem, cuff, much: 1.7 * coat.crease * (light ? 1 - 0.75 * close1 : 1), free: light, room: kit.topRoom })),
    // A shirt flutters at its hem. Others are held there, at the wrists and around the neck, and under the straps of a pack.
    loose: { give: puffy ? 0.12 : min(1.2, 1 - coat.stiff + (light ? 0.35 * wide1 : 0)), over: BELT, skin: (i) => (puffy ? 0.022 : light ? 0.005 : 0.009) + (arm(i) ? 0 : 0.012 * smooth(waist, waist - 0.04, rest[i * 3 + 1])), much: (i, slack, d) => (light ? (1 - close1) * (1 - 0.8 * smooth(1.22, 1.36, rest[i * 3 + 1]) * (arm(i) ? 0.5 : 1)) : max(0, 1 - max(arm(i) || rest[i * 3 + 1] > 1.3 ? tight(d - 0.02) : 0, arm(i) ? 0 : max(0.3 * smooth(hem + 0.07, hem + 0.02, rest[i * 3 + 1]), smooth(1.28, 1.4, rest[i * 3 + 1]))))) * (kit.back !== 'none' && !arm(i) ? mix(1, 0.08, smooth(1.02, 1.1, rest[i * 3 + 1])) : 1) * min(light ? 0.07 + 0.11 * wide1 : 0.07, 0.002 + slack * (puffy ? 0.5 : 1.2) + (light || !arm(i) ? (light ? 0.025 + 0.06 * wide1 : 0.03) * smooth(0.16 + 0.12 * wide1, 0.01, light ? d : rest[i * 3 + 1] - hem) : 0)) },
    bridge: (i) => !arm(i) && rest[i * 3 + 1] < 1.3,
    // It hangs from the hips more than it goes with the thighs.
    follow: (by, m) => {
      const share = mix(light ? 0.6 + 0.35 * wide1 : 0.5, 0.45 * wide1, smooth(-0.5, 0.1, m[2]))
      for (const thigh of thighs) if (by.has(thigh)) by.set(hips, (by.get(hips) || 0) + by.get(thigh) * share), by.set(thigh, by.get(thigh) * (1 - share))
    },
  }), light && kit.under !== 'thermals'),
  hands: () => garment(s, GLOVES, { inside: (i, rest, limb) => (arm(i) ? (limb[i * 3] - 0.9) * ARM : -1), off: () => (mitts ? 0.02 : 0.009), least: () => (mitts ? 0.01 : 0.006), rounds: mitts ? 9 : 2, fine: fine > 1 ? 1 : 0, folds: () => 0 }),
  neck: () => cowl(s, body, kit.neck === 'scarf', fine > 1 ? 1 : 0),
  straps: (pieces) => straps(s, body, pieces),
  }
}

// The straps of a pack lie on what is worn under them: from the back over the shoulder, down the chest, and around the ribs to the
// back again. Another one holds them together over the chest.
function straps(s, body, pieces) {
  const coat = pieces.find((g) => g.wear[0] === JACKET), P = coat ? coat.position : s.P.subarray(0, s.n * 3), bone = coat ? coat.bone : s.bone, hold = coat ? coat.hold : s.hold, shoulder = body.joints[body.kit.boneAt.LeftArm]
  const x = shoulder.x * 0.58, many = P.length / 3, trunk = [], out = { position: [], normal: [], rest: [], wear: [], bone: [], hold: [], index: [] }, spine = body.kit.boneAt.Spine2, middle = [shoulder.y - 0.1, shoulder.z - 0.01]
  for (let i = 0; i < many; i++) if ((coat ? coat.wear[i * 4 + 2] : s.kit.sleeves[i]) < 0 && P[i * 3 + 1] > shoulder.y - 0.42) trunk.push(i)
  // The outermost point of the cloth in one direction, from the middle of the trunk or from below the shoulder.
  const over = (a) => {
    const up = sin(a), ahead = -cos(a)
    let far = 0, on = 0
    for (const i of trunk) {
      const dy = P[i * 3 + 1] - middle[0], dz = P[i * 3 + 2] - middle[1], along = dy * up + dz * ahead
      if (along > far && abs(P[i * 3] - x) < 0.03 && abs(dy * ahead - dz * up) < 0.02) (far = along), (on = i)
    }
    return { p: [x, middle[0] + up * far, middle[1] + ahead * far], n: [0, up, ahead], on, far }
  }
  const around = (y, turn) => {
    const X = sin(turn), Z = cos(turn)
    let far = 0, on = 0
    for (const i of trunk) {
      const dx = P[i * 3], dz = P[i * 3 + 2] - middle[1], along = dx * X + dz * Z
      if (along > far && abs(P[i * 3 + 1] - y) < 0.02 && abs(dx * Z - dz * X) < 0.02) (far = along), (on = i)
    }
    return { p: [X * far, y, middle[1] + Z * far], n: [X, 0, Z], on, far }
  }
  const line = []
  for (let k = 0; k <= 22; k++) line.push(over(mix(-0.55, 3.62, k / 22)))
  const end = line.at(-1).p, first = Math.atan2(x, end[2] - middle[1])
  for (let k = 1; k <= 16; k++) {
    const t = k / 16
    line.push(around(end[1] - 0.1 * smooth(0, 0.7, t) - 0.01 * t, mix(first, 2.72, smooth(0, 1, t) * 0.4 + t * 0.6)))
  }
  const chest = Array.from({ length: 13 }, (_, k) => around(shoulder.y - 0.1, (k / 6 - 1) * Math.atan2(x, 0.12)))
  const band = (points, wide) => {
    const list = points.filter((p) => p.far > 0.03)
    for (let round = 0; round < 6; round++) {
      const was = list.map(({ p, n }) => [p, n])
      for (let i = 1; i < list.length - 1; i++) for (const k of [0, 1]) list[i][k ? 'n' : 'p'] = was[i][k].map((v, c) => v * 0.5 + (was[i - 1][k][c] + was[i + 1][k][c]) * 0.25)
    }
    for (const side of points === chest ? [1] : [1, -1]) {
      const base = out.position.length / 3, a = new T.Vector3(), b = new T.Vector3(), o = new T.Vector3(), w = new T.Vector3(), at = (i, v) => v.set(list[i].p[0] * side, list[i].p[1], list[i].p[2])
      // Rounded: its edges lie on the cloth, and its middle is padded.
      const shape = [[-1, -0.008, -1], [-0.94, 0.005, -0.7], [-0.5, 0.0095, -0.2], [0, 0.0105, 0], [0.5, 0.0095, 0.2], [0.94, 0.005, 0.7], [1, -0.008, 1]]
      list.forEach((p, i) => {
        at(max(0, i - 1), a), at(min(list.length - 1, i + 1), b), o.set(p.n[0] * side, p.n[1], p.n[2]).normalize()
        w.subVectors(b, a).cross(o).normalize()
        const half = wide(i / (list.length - 1))
        // It moves with the cloth it lies on, evened out along the strap. Its lower end belongs to the pack.
        const by = new Map(), last = points === chest ? 0 : smooth(0.8, 0.98, i / (list.length - 1))
        for (let k = max(0, i - 3); k <= min(list.length - 1, i + 3); k++) {
          const v = side > 0 ? list[k].on : nearest(P, -P[list[k].on * 3], P[list[k].on * 3 + 1], P[list[k].on * 3 + 2])
          for (let c = v * 4; c < v * 4 + 4; c++) if (hold[c]) by.set(bone[c], (by.get(bone[c]) || 0) + hold[c] * (1 - last))
        }
        by.set(spine, (by.get(spine) || 0) + 1785 * last)
        const with4 = four(by)
        at(i, a)
        for (const [x, high, lean] of shape) {
          b.copy(a).addScaledVector(w, x * half).addScaledVector(o, 0.006 + high * min(1, half / 0.02))
          out.position.push(b.x, b.y, b.z)
          b.copy(o).addScaledVector(w, lean * 1.3).normalize()
          out.normal.push(b.x, b.y, b.z), out.rest.push(x, i / (list.length - 1), 0), out.wear.push(STRAPS, 0, -1, 0)
          out.bone.push(...with4.bone), out.hold.push(...with4.hold)
        }
      })
      const n = shape.length
      for (let i = 1; i < list.length; i++) for (let j = 0; j < n - 1; j++) {
        const u = base + (i - 1) * n + j, v = base + i * n + j
        out.index.push(u, u + 1, v, v, u + 1, v + 1)
      }
    }
  }
  band(line, (t) => mix(0.0225, 0.011, smooth(0.5, 0.68, t))), band(chest, () => 0.008)
  return out
}
// What holds up socks: a belt around the waist, and on each leg a strap in front and one behind, with a clip on the sock.
function garter(s, body, kit, sock, close, pieces) {
  const { P, N, part, eye, bone, hold } = s, J = (k) => body.joints[body.kit.boneAt[k]], hip = J('LeftUpLeg'), knee = J('LeftLeg'), lift = hip.y - body.kit.joints[body.kit.boneAt.LeftUpLeg].y
  const out = { position: [], normal: [], rest: [], wear: [], bone: [], hold: [], index: [] }, least = [], top = sockTop(kit), tights = kit.fit === 'leggings' ? 0.0066 : 0.0028, hung = hangs(kit)
  // Under a top or a waistband nobody sees where it begins, and there it could only poke out.
  const belt = beltLine(kit), open = belted(kit), waist = open ? belt + lift : hung ? waistline(kit) - 0.055 + lift : min(0.98, hemline(kit) + 0.045) + lift
  // What it lies on: the skin, leggings and the socks, as triangles, sorted by their height.
  const layers = [{ position: P, normal: N, bone, hold, index: s.index, gap: tights, skin: true }, ...pieces.filter(({ wear }) => wear[0] === SOCKS || (wear[0] === TROUSERS && !hung)).map((q) => ({ ...q, gap: 0.0012 }))]
  const STEP = 0.01, low = knee.y - 0.05, high = waist + 0.07, shelves = new Map()
  for (const on of layers) for (let t = 0; t < on.index.length; t += 3) {
    const v = [on.index[t], on.index[t + 1], on.index[t + 2]], y = v.map((i) => on.position[i * 3 + 1]), from = min(...y), to = max(...y)
    if (to < low || from > high || (on.skin && v.some((i) => part[i] === 1 || part[i] === 3 || eye[i]))) continue
    for (let k = Math.floor(from / STEP); k <= Math.floor(to / STEP); k++) shelves.has(k) ? shelves.get(k).push([on, v]) : shelves.set(k, [[on, v]])
  }
  // The outermost of that from `x` on in the direction `turn`: 0 is to the front, and a quarter to the left.
  const at = (y, x, turn) => {
    const z = mix(hip.z, knee.z, clamp((hip.y - y) / (hip.y - knee.y), 0, 1)), X = sin(turn), Z = cos(turn)
    let far = 0.03, best = null
    for (const [on, v] of shelves.get(Math.floor(y / STEP)) || []) {
      // The line across this triangle at that height, and where it meets the direction.
      const Q = on.position, ends = []
      for (let e = 0; e < 3; e++) {
        const i = v[e], j = v[(e + 1) % 3], a = Q[i * 3 + 1] - y, b = Q[j * 3 + 1] - y
        if (a < 0 === b < 0) continue
        const f = a / (a - b), dx = mix(Q[i * 3], Q[j * 3], f) - x, dz = mix(Q[i * 3 + 2], Q[j * 3 + 2], f) - z
        ends.push([i, j, f, dx * X + dz * Z, dx * Z - dz * X])
      }
      if (ends.length < 2 || ends[0][4] < 0 === ends[1][4] < 0) continue
      const [a, b] = ends, f = a[4] / (a[4] - b[4]), along = mix(a[3], b[3], f) + on.gap
      if (along > far) (far = along), (best = [on, [[a[0], (1 - a[2]) * (1 - f)], [a[1], a[2] * (1 - f)], [b[0], (1 - b[2]) * f], [b[1], b[2] * f]]])
    }
    if (!best) return null
    const [on, shares] = best, n = [0, 0, 0], by = new Map()
    for (const [i, share] of shares) {
      let sum = 0
      for (let c = 0; c < 3; c++) n[c] += on.normal[i * 3 + c] * share
      for (let c = i * 4; c < i * 4 + 4; c++) sum += on.hold[c]
      for (let c = i * 4; c < i * 4 + 4; c++) if (on.hold[c]) by.set(on.bone[c], (by.get(on.bone[c]) || 0) + (on.hold[c] / sum) * share)
    }
    return { p: [x + X * (far - on.gap), y, z + Z * (far - on.gap)], n, by, gap: on.gap }
  }
  const even = (list, ring) => {
    const m = list.length
    for (const l of list) l.skin = l.p
    for (let round = 0; round < 8; round++) {
      const was = list.map(({ p, n }) => ({ p, n }))
      list.forEach((l, i) => {
        if (!ring && (i === 0 || i === m - 1)) return
        const a = was[(i + m - 1) % m], b = was[(i + 1) % m]
        l.p = l.p.map((v, c) => v * 0.5 + (a.p[c] + b.p[c]) * 0.25), l.n = l.n.map((v, c) => v * 0.5 + (a.n[c] + b.n[c]) * 0.25)
        // It spans hollows, but does not cut into what bulges.
        const deep = l.n.reduce((sum, v, c) => sum + v * (l.skin[c] - l.p[c]), 0)
        if (deep > 0) l.p = l.p.map((v, c) => v + l.n[c] * deep)
      })
    }
    return list
  }
  // The bones that go with some places of it. A belt sits on the hips, and the legs hardly pull at it, nor what keeps their creases in shape.
  const names = [...body.kit.bones, ...body.kit.soft].map(({ name }) => name), HIPS = names.indexOf('Hips')
  // Further down it goes with the legs more and more, and so do the straps, so that these stay together: in front, where
  // the hips fold, from further down.
  const sits = (y, turn) => 1 - smooth(mix(0.04, 0.07, smooth(0, 0.6, cos(turn))), mix(0.1, 0.16, smooth(0, 0.6, cos(turn))), waist - y)
  const goesWith = (points, sits = 0) => {
    const all = new Map(), add = (b, w) => all.set(b, (all.get(b) || 0) + w)
    for (const { by } of points) for (const [b, w] of by) {
      const less = /(UpLeg|Fold|Seat|Belly)$/.test(names[b]) ? 1 - 0.9 * sits : 1
      add(b, w * less), less < 1 && add(HIPS, w * (1 - less))
    }
    return four(all)
  }
  // `far(i)` is how far the point is from the clip (m).
  const tips = [], edges = [], strips = [], bands = []
  // `sewn(turn)`: how far down it is sewn on there (m). `strip`: the body under it, for each point of `list`. `fork`: the band at whose end this one begins.
  const band = (list, half, far, turn, sewn, strip, fork) => {
    even(list)
    // It runs through the point of the belt that is closest to it.
    for (const tip of tips) {
      const at = list.reduce((a, l) => (abs(l.p[1] - tip[1]) < abs(a.p[1] - tip[1]) ? l : a)).p, off = [tip[0] - at[0], 0, tip[2] - at[2]]
      if (hypot(...off) < 0.02 && abs(at[1] - tip[1]) < 0.02) for (const l of list) l.p = l.p.map((v, c) => v + off[c] * (1 - smooth(0.01, 0.07, abs(l.p[1] - tip[1]))))
    }
    const m = list.length, get = (i) => list[clamp(i, 0, m - 1)], wide = [], at = edges.length
    const base = out.position.length / 3, a = new T.Vector3(), b = new T.Vector3(), o = new T.Vector3(), w = new T.Vector3(), shape = [[-1, -0.0008, -1], [-0.9, 0.0005, -0.35], [0, 0.0008, 0], [0.9, 0.0005, 0.35], [1, -0.0008, 1]]
    for (let i = 0; i < m; i++) {
      const { p, n, gap } = get(i), d = far(i)
      a.set(...get(i - 1).p), b.set(...get(i + 1).p), o.set(...n).normalize(), w.subVectors(b, a).cross(o).normalize()
      const goes = goesWith((close ? [-6, -4, -2, 0, 2, 4, 6] : [-2, -1, 0, 1, 2]).map((k) => get(i + k)), open ? sits(p[1], turn) : 0), high = gap + 0.001, broad = half * (d < 0.019 ? 1.2 : 1)
      wide.push(broad)
      edges.push(out.wear.length / 4, out.wear.length / 4 + 4)
      for (const [x, more, lean] of shape) {
        b.set(...p).addScaledVector(w, x * broad).addScaledVector(o, high + more)
        out.position.push(b.x, b.y, b.z)
        b.copy(o).addScaledVector(w, lean).normalize()
        out.normal.push(b.x, b.y, b.z), out.rest.push(p[0], p[1] - lift, p[2]), out.wear.push(GARTER, d, x, 1), least.push(high + more)
        out.bone.push(...goes.bone), out.hold.push(...goes.hold)
      }
    }
    const n = shape.length
    for (let i = 1; i < m; i++) for (let j = 0; j < n - 1; j++) {
      const u = base + (i - 1) * n + j, v = base + i * n + j
      out.index.push(u, u + 1, v, v, u + 1, v + 1)
    }
    bands.push({ at, strip: strips.length, rows: m, from: fork < 0 ? max(0, list.findLastIndex((l) => waist - l.p[1] <= sewn(Math.atan2(l.p[0], l.p[2] - hip.z)))) : 0, half: wide, fork })
    for (const row of strip) for (const l of row) strips.push([l, goesWith([l])])
  }
  // Straight down, from the waist to just outside of the middle of the leg.
  const many = close ? 56 : 22, end = hip.y - (top * 2 + 0.05) * (hip.y - knee.y), leg = mix(hip.x, knee.x, top * 2)
  // How far a strap is from the middle of the body, and how far down the points of a belt come (m).
  const beside = (turn, t) => mix(hip.x * 0.95, leg + (turn % Math.PI ? 0 : 0.018), t), TIP = 0.055
  // From `from` to `to`, as shares of the way down, and at the end turned by `more`.
  // `trunk`: how many bands ago the one was made that it branches off, or -1.
  const AROUND = 1.25, strap = (turn, from = 0, to = 1, more = 0, trunk = -1) => {
    const n = max(6, Math.round(many * (to - from)))
    for (const side of [1, -1]) {
      const line = Array.from({ length: n }, (_, i, u = i / (n - 1), t = mix(from, to, u)) => at(mix(waist, end, t), side * beside(turn, t), side * (turn + more * smooth(0, 0.75, u)))).filter(Boolean)
      // The strip goes round to both sides, as long as that is the same leg.
      const strip = line.map((l, i) => {
        const t = mix(from, to, i / (n - 1)), row = [l], y = l.p[1], x = side * beside(turn, t), mid = side * (turn + more * smooth(0, 0.75, i / (n - 1)))
        for (const way of [-1, 1]) for (let c = 1, last = l; c <= (COLS - 1) / 2; c++) {
          const next = at(y, x, mid + (way * c * AROUND * 2) / (COLS - 1))
          if (next && next.p[0] * side > -0.004 && hypot(next.p[0] - last.p[0], next.p[2] - last.p[2]) < 0.04) last = next
          way < 0 ? row.unshift(last) : row.push(last)
        }
        return row
      })
      band(line, 0.0052, (i) => ((line.length - 1 - clamp(i, 0, line.length - 1)) / (n - 1)) * (to - from) * (waist - end) + (1 - to) * (waist - end), turn, sewn, strip, trunk < 0 ? -1 : bands.length - trunk)
    }
  }
  const fork = 1 - min(0.13 / (waist - end), 0.7)
  const turns = [0, Math.PI, ...(kit.strapCut === 'three' ? [Math.PI / 2] : [])]
  // Where around the hips the straps begin, and how near to the closest one it is: 1 where it hangs, 0 halfway to the next.
  const places = [1, -1].flatMap((side) => turns.map((turn) => {
    const l = at(waist - TIP, side * beside(turn, TIP / (waist - end)), side * turn)
    return l ? Math.atan2(l.p[0], l.p[2] - hip.z) : side * turn
  })).sort((a, b) => a - b)
  const tab = (turn) => {
    const next = places.findIndex((a) => a >= turn), b = next < 0 ? places[0] + 2 * Math.PI : places[next], a = next < 1 ? places[places.length - 1] - (next < 0 ? 0 : 2 * Math.PI) : places[next - 1]
    return (abs((turn - a) / (b - a) - 0.5) * 2) ** 3.4
  }
  // The belt lies on the skin all over, as it can be wide. `edges(turn)`: how far up and down it goes from its middle (m).
  const sash = (edges) => {
    const ROWS = close ? 9 : 5, m = (close ? 84 : 36) * (kit.beltCut === 'arched' ? 2 : 1), base = out.position.length / 3, rows = Array.from({ length: ROWS }, () => []), cap = kit.cut === 'none' ? 9 : hemline(kit) + 0.02 - belt
    // One of its points lies exactly on every strap, so that what comes down to it ends in a tip.
    const around = Array.from({ length: m }, (_, i) => (i > m / 2 ? i - m : i) * ((2 * Math.PI) / m))
    for (const a of places) around[(Math.round((a / (2 * Math.PI)) * m) + m) % m] = a
    for (let r = 0; r < ROWS; r++) for (let i = 0; i < m; i++) {
      const [up, down] = edges(around[i]), turn = around[i]
      rows[r].push(at(waist + mix(min(up, cap), down, r / (ROWS - 1)), 0, turn) || rows[r][i - 1] || rows[r - 1][i])
    }
    for (const row of rows) {
      const heights = row.map((l) => l.p[1])
      even(row, true)
      row.forEach((l, i) => (l.p = [l.p[0], heights[i], l.p[2]]))
    }
    if (kit.beltCut === 'arched') tips.push(...places.map((a) => rows[ROWS - 1][around.indexOf(a)].p))
    rows.forEach((row, r) => {
      for (let i = 0; i <= m; i++) {
        const l = row[i % m], o = new T.Vector3(...l.n).normalize(), across = (r / (ROWS - 1)) * 2 - 1, rim = abs(across) === 1, goes = goesWith([-1, 0, 1].map((k) => row[(i + k + m) % m]), sits(l.p[1], around[i % m])), high = l.gap + 0.0016 + (rim ? -0.0006 : 0.001)
        for (let c = 0; c < 3; c++) out.position.push(l.p[c] + o.getComponent(c) * high)
        if (rim) (o.y -= across * 0.5), o.normalize()
        out.normal.push(o.x, o.y, o.z), out.rest.push(l.p[0], l.p[1] - lift, l.p[2]), out.wear.push(GARTER, 1, across, 1), least.push(high)
        out.bone.push(...goes.bone), out.hold.push(...goes.hold)
        if (!r || !i) continue
        const v = base + r * (m + 1) + i, u = v - m - 1
        out.index.push(u - 1, v - 1, u, u, v - 1, v)
      }
    })
  }
  const point = (turn, wide) => max(0, 1 - abs(turn) / wide), BELTS = {
    plain: [() => [0.0115, -0.0115]],
    // Deep in front and over the hips, and narrower behind.
    wide: [(turn) => [mix(0.018, 0.031, smooth(-0.9, 0.1, cos(turn))), -mix(0.016, 0.034, smooth(-0.9, 0.1, cos(turn)))]],
    // It comes to a point in front, and to a smaller one behind.
    pointed: [(turn) => [0.013 + 0.009 * point(turn, 1), -0.013 - 0.04 * point(turn, 1.15) - 0.018 * point(Math.PI - abs(turn), 0.8)]],
    // It comes down to every strap, and arches up in between.
    arched: [(turn) => [0.013, mix(-0.009, -TIP, tab(turn))]],
    double: [() => [0.021, 0.009], () => [-0.007, -0.019]],
    scallop: [() => [0.013, -0.023]],
    alpine: [() => [0.02, -0.02]],
  }
  const cuts = BELTS[kit.beltCut] || BELTS.plain, sewn = (turn) => (open ? max(...cuts.map((edges) => -edges(turn)[1])) - 0.001 : 0)
  if (open) for (const edges of cuts) sash(edges)
  for (const turn of turns) {
    if (kit.strapCut !== 'forked') strap(turn)
    else strap(turn, 0, fork), strap(turn, fork, 1, -0.24, 2), strap(turn, fork, 1, 0.24, 4)
  }
  const over = (g, lift) => [1, 2].reduce((g) => clear(body, lift, g, close, 1e-4), g), made = over(out, (v) => least[v]), quad = (list, k, i) => list[k].slice(i * 4, i * 4 + 4)
  // What makes the straps take the shortest way: their edges, and the body under them.
  const under = over({
    position: strips.flatMap(([{ p, n, gap }]) => { const l = hypot(...n); return p.map((v, c) => v + (n[c] / l) * (gap + 0.001)) }), normal: strips.flatMap(([{ n }]) => n.map((v) => v / hypot(...n))), wear: strips.flatMap(() => [0, 0, 0, 1]),
  }, (v) => strips[v][0].gap + 0.001)
  const three = (k) => edges.flatMap((v) => made[k].slice(v * 3, v * 3 + 3))
  made.taut = {
    edges: edges.length, bands: bands.map((b) => ({ ...b, strip: b.strip + edges.length })), position: [...three('position'), ...under.position], normal: [...three('normal'), ...under.normal],
    bone: [...edges.flatMap((v) => quad(made, 'bone', v)), ...strips.flatMap(([, goes]) => goes.bone)], hold: [...edges.flatMap((v) => quad(made, 'hold', v)), ...strips.flatMap(([, goes]) => goes.hold)],
  }
  // Each row of points hangs between its two edges.
  const on = [], much = [], row = new Map(edges.map((v, i) => [v, i]))
  for (let v = 0, k = -1; v < made.wear.length / 4; v++) {
    if (row.has(v) && made.wear[v * 4 + 2] === -1) k = row.get(v)
    const share = (made.wear[v * 4 + 2] + 1) / 2
    if (k < 0) on.push(0, 0, 0), much.push(0, 0, 0)
    else on.push(k, k + 1, k), much.push(1 - share, share, 0)
  }
  made.strung = { on, much }
  return made
}
function nearest(P, x, y, z) {
  let best = 0, far = Infinity
  for (let i = 0; i < P.length; i += 3) {
    const d = (P[i] - x) ** 2 + (P[i + 1] - y) ** 2 + (P[i + 2] - z) ** 2
    if (d < far) (far = d), (best = i / 3)
  }
  return best
}

// ---- The gear: what wardrobe.js draws on its own standing figure, moved to where this body has its feet, hands and head ----
function gear(body, kit, joint, { up }, only = () => true, fine = true) {
  const f = new Fitting(), m = new T.Matrix4(), { P, rest, eye, n, index } = surface(body)
  f.fine = fine
  let wide = 0, front = 0, behind = 0, eyeY = 0, eyes = 0, spine = 0
  for (const i of new Set(index)) {
    const y = rest[i * 3 + 1]
    if (eye[i]) (eyeY += P[i * 3 + 1]), eyes++
    else if (y > 1.6) (wide = max(wide, abs(P[i * 3]))), (front = max(front, P[i * 3 + 2])), (behind = min(behind, P[i * 3 + 2]))
    else if (y > 1.15 && y < 1.32 && abs(rest[i * 3]) < 0.1) spine = max(spine, -P[i * 3 + 2])
  }
  const size = clamp(max(wide / 0.092, (front - behind) / 0.222), 0.8, 1.15) * 0.94, middle = (front + behind) / 2
  // From a place on the drawn figure to one on this body, `k` times as large.
  const move = (from, to, k = 1) => f.at.makeTranslation(...to).multiply(m.makeScale(k, k, k)).multiply(new T.Matrix4().makeTranslation(-from[0], -from[1], -from[2]))
  const sided = (piece, bone) => {
    const b = BONES[boneIndex[bone + 'R']]
    // Both sides are drawn at once. Bodies are the same on both sides, but for how far apart those are.
    const x = joint[bone + 'R'][0] - b.x, start = f.pos.length
    move([0, b.y, b.z], [0, joint[bone + 'R'][1], joint[bone + 'R'][2]])
    PIECES[piece](f, { ...kit, covered: warm(kit) || !bare(kit), snug: gathered(kit) !== null && reach(kit) > 0.8 })
    for (let i = start; i < f.pos.length; i += 3) f.pos[i] += Math.sign(f.pos[i]) * x
  }
  if (only('boots')) sided('boots', 'foot')
  if (only('skis')) sided('skis', 'foot')
  if (only('poles')) sided('poles', 'pole')
  const head = [0, eyeY / eyes + up, -middle]
  const hat = only('head') ? kit.head : ''
  if (hat === 'helmet' || hat === 'visor') move([0, 1.622, 0], head, size), PIECES.helmet(f, { ...kit, fitted: true }), hat === 'visor' && PIECES.visor(f, kit)
  // A band goes over the hair, where there is much of it.
  const { hair } = body.dress, full = (hair.style ?? (body.sort.short ? 'short' : 'long')) !== 'short' && hair.style !== 'none'
  if (hat === 'headband') {
    // It fits tightly, so it is made for this forehead.
    const eye = eyeY / eyes, more = full ? 0.017 : hair.style === 'none' ? 0.003 : 0.009
    let side = 0, from = 0, to = 0
    for (let i = 0; i < n; i++) {
      const y = P[i * 3 + 1] - eye
      if (y > 0.022 && y < 0.075 && abs(P[i * 3]) < 0.12) (side = max(side, abs(P[i * 3]))), (from = max(from, P[i * 3 + 2])), (to = min(to, P[i * 3 + 2]))
    }
    f.at.makeTranslation(0, head[1], -(from + to) / 2).multiply(m.makeScale((side + more) / 0.117, size, ((from - to) / 2 + more) / 0.131)).multiply(new T.Matrix4().makeTranslation(0, -1.622, -0.009))
    PIECES.headband(f, kit)
  }
  if (hat === 'beanie') {
    move([0, 1.622, 0], head, size * 0.94)
    f.on('head', () => {
      f.tube(0, [[1.638, 0.137, 0.152, kit.band, -0.01], [1.645, 0.143, 0.158, kit.band, -0.01], [1.683, 0.142, 0.157, kit.band, -0.012], [1.69, 0.137, 0.152, kit.band, -0.012]], 24)
      f.tube(0, [[1.68, 0.134, 0.149, kit.helmet, -0.012], [1.72, 0.13, 0.145, kit.helmet, -0.014], [1.755, 0.112, 0.127, kit.helmet, -0.017], [1.785, 0.078, 0.09, kit.helmet, -0.02], [1.8, 0.035, 0.042, kit.helmet, -0.022]], 24)
      f.ball(0, 1.822, 0.022, 0.036, kit.band, [1, 1, 1], 12)
    })
  }
  // Goggles sit on the face, so they follow how far forward it is.
  if (kit.head !== 'visor' && kit.eyewear !== 'none' && only('eyewear')) {
    move([0, 1.622, kit.eyewear === 'shades' ? -0.132 : -0.118], [0, head[1], -front - (kit.eyewear === 'shades' ? 0.003 : 0.002)], size * 0.97)
    PIECES[kit.eyewear](f, kit)
    // The strap, over the helmet or the hat, or in the hair.
    if (kit.eyewear !== 'shades') {
      const [w, d] = { helmet: [0.152, 0.174], beanie: [0.139, 0.153], headband: [0.12, 0.134] }[kit.head] || [0.119, 0.13], over = full && (kit.head === 'none' || kit.head === 'headband') ? 0.012 : 0
      move([0, 1.622, 0], head, size)
      f.on('head', () => f.strap(1.63, w + over, d + over, 0.007, '#1b2129'))
    }
  }
  if (kit.back !== 'none' && only('back')) move([0, 1.24, 0.13], [0, joint.neck[1] - 0.2, spine + ({ puffer: 0.05, vest: 0.05, none: 0.01, tee: 0.017, jumper: 0.024 }[kit.cut] ?? 0.03) + (kit.cut === 'none' ? 0 : 0.04 * max(0, kit.topRoom || 0))]), PIECES[kit.back](f, kit)
  f.at.identity()
  return f
}

// Where the net of each piece begins in the one of them all.
function nets(pieces) {
  const begin = new Map()
  let n = 0
  for (const g of pieces) if (g.net) begin.set(g, n), (n += g.net.free.length)
  return begin
}
const total = (pieces) => pieces.reduce((n, g) => n + (g.net ? g.net.free.length : 0), 0)

// ---- For the designer: on the skeleton of the body itself ----
/** Clothes and gear as one mesh for `body.skeleton`: `aRest` and `aWear` tell suit.js what to paint. `only(name)` leaves things out. */
export function sew(body, kit, only) {
  const stand = standing(body), joint = joints(body, stand), pieces = cloth(body, kit, only), f = gear(body, kit, joint, stand, only)
  const position = [], normal = [], colour = [], rest = [], wear = [], bone = [], hold = [], index = [], hung = [], begin = nets(pieces), ends = total(pieces), taut = pieces.find((g) => g.taut)?.taut
  for (const g of pieces) {
    const base = position.length / 3
    // The straps come after all of the nets.
    hooks(hung, g.strung ?? g.hung, g.position.length / 3, g.strung ? ends : begin.get(g))
    for (const v of g.index) index.push(base + v)
    const more = (a, b) => { for (const v of b) a.push(v) }
    more(position, g.position), more(normal, g.normal), more(rest, g.rest), more(wear, g.wear), more(bone, g.bone), more(hold, g.hold)
    for (let i = 0; i < g.position.length; i++) colour.push(g.shade?.[Math.floor(i / 3)] ?? 1)
  }
  // Gear is drawn on the standing body: back to how the body was made.
  const { boneAt, bones } = body.kit, mine = BONES.map(({ name }) => {
    const [, r, k] = name.match(/^(.*?)([LR])?$/), s = k === 'L' ? 'Left' : 'Right'
    return boneAt[{ hips: 'Hips', spine: 'Spine', chest: 'Spine2', neck: 'Neck', head: 'Head', upperArm: s + 'Arm', foreArm: s + 'ForeArm', hand: s + 'Hand', pole: s + 'Hand', thigh: s + 'UpLeg', shin: s + 'Leg', foot: s + 'Foot' }[r]]
  }), back = bones.map((_, i) => stand.matrix[i].clone().invert()), p = new T.Vector3(), q = new T.Vector3(), a = new T.Vector3(), base = position.length / 3
  for (const v of f.index) index.push(base + v)
  for (let i = 0; i < f.kind.length; i++) {
    const A = mine[f.bones[i * 2]], B = mine[f.bones[i * 2 + 1]], w = f.weight[i]
    p.set(-f.pos[i * 3], f.pos[i * 3 + 1], -f.pos[i * 3 + 2])
    const o = p.clone().set(-f.nor[i * 3], f.nor[i * 3 + 1], -f.nor[i * 3 + 2]), pole = BONES[f.bones[i * 2]].name
    // On the mountain a pole has a bone of its own. Here it goes through the fist, square to the arm.
    if (pole.startsWith('pole')) a.set(...joint[pole]), a.set(-a.x, a.y, -a.z), p.sub(a).applyAxisAngle(ACROSS, Math.PI / 2).add(a), o.applyAxisAngle(ACROSS, Math.PI / 2)
    q.copy(p).applyMatrix4(back[A]).lerp(a.copy(p).applyMatrix4(back[B]), w)
    position.push(q.x, q.y, q.z)
    o.transformDirection(back[w > 0.5 ? B : A])
    normal.push(o.x, o.y, o.z)
    colour.push(f.col[i * 3], f.col[i * 3 + 1], f.col[i * 3 + 2])
    rest.push(0, 0, 0)
    wear.push(0, f.kind[i], f.matt.some(([a, b]) => i >= a && i < b) ? -2 : -1, 0)
    bone.push(A, B, 0, 0)
    hold.push(Math.round((1 - w) * 255), 255 - Math.round((1 - w) * 255), 0, 0)
    hung.push(0, 0, 0, 0)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
  g.setAttribute('aRest', new T.Float32BufferAttribute(rest, 3))
  g.setAttribute('aWear', new T.Float32BufferAttribute(wear, 4))
  g.setAttribute('aHung', new T.Uint16BufferAttribute(hung, 4))
  g.userData.net = sewn(pieces.filter((p) => p.net).map((p) => p.net), 4, ['Left', 'Right'].map((k) => [body.kit.boneAt[k + 'UpLeg'], ...['UpLeg', 'Leg'].map((n) => body.joints[body.kit.boneAt[k + n]].toArray())]), girth(body, kit))
  g.userData.taut = strung(taut, 4)
  g.setAttribute('skinIndex', new T.Uint8BufferAttribute(bone, 4))
  g.setAttribute('skinWeight', new T.Uint8BufferAttribute(hold, 4, true))
  // Lenses come last, because one can see through them.
  const pane = (i) => i >= base && f.kind[i - base] === LENS, plain = [], lenses = []
  for (let i = 0; i < index.length; i += 3) (pane(index[i]) ? lenses : plain).push(index[i], index[i + 1], index[i + 2])
  g.setIndex([...plain, ...lenses])
  g.addGroup(0, plain.length, 0)
  if (lenses.length) g.addGroup(plain.length, lenses.length, 1)
  return g
}

/** The poles alone, on the standing figure of the game. */
export function sticks(body, kit) {
  const stand = standing(body), f = gear(body, kit, joints(body, stand), stand, (name) => name === 'poles')
  return { position: f.pos, normal: f.nor, color: f.col, bones: f.bones, index: f.index }
}

// ---- For the mountain ----
/** The skier as plain lists of numbers, which can be stored: how the mesh is made, and where the bones are. */
export function skier(body, look) {
  look = { ...look, kit: measured(body, look.kit) }
  const stand = standing(body), joint = joints(body, stand), { kit } = look, s = surface(body), pieces = cloth(body, kit, undefined, 1), f = gear(body, kit, joint, stand, undefined, false)
  const roles = body.kit.bones.map(({ name }) => role(name)), soft = body.kit.soft.map(({ a, b, t = 0.5 }) => [a, b, t]), many = roles.length
  const rest = new Array(f.pos.length).fill(0), wear = f.kind.flatMap(() => [0, 0, -1, 0]), p = new T.Vector3(), q = new T.Vector3(), o = new T.Vector3(), k = new T.Color()
  // One point of the surface of the body: as it stands, on two bones.
  const put = (P, N, i, bone, hold, h, colour, kind = 0) => {
    const by = new Map()
    for (let c = 0; c < 4; c++) {
      const w = hold[h * 4 + c] / 255, b = bone[h * 4 + c]
      if (!w) continue
      for (const [n, share] of b < many ? [[b, w]] : [[soft[b - many][0], w * (1 - soft[b - many][2])], [soft[b - many][1], w * soft[b - many][2]]]) by.set(n, (by.get(n) || 0) + share)
    }
    p.set(0, 0, 0), q.set(0, 0, 0)
    const has = new Map()
    for (const [n, w] of by) {
      p.addScaledVector(o.fromArray(P, i * 3).applyMatrix4(stand.matrix[n]), w)
      q.addScaledVector(o.fromArray(N, i * 3).transformDirection(stand.matrix[n]), w)
      has.set(roles[n], (has.get(roles[n]) || 0) + w)
    }
    q.normalize()
    const [a, b = a] = [...has].sort((x, y) => y[1] - x[1])
    f.pos.push(-p.x, p.y, -p.z), f.nor.push(-q.x, q.y, -q.z), f.col.push(...colour), f.kind.push(kind), f.bones.push(a[0], b[0]), f.weight.push(a === b ? 0 : b[1] / (a[1] + b[1]))
  }
  const start = () => f.kind.length
  let skirt = null
  const hung = new Array(f.kind.length * 4).fill(0), begin = nets(pieces), ends = total(pieces), taut = pieces.find((g) => g.taut)?.taut
  for (const g of pieces) {
    const base = start()
    // The straps come after all of the nets.
    hooks(hung, g.strung ?? g.hung, g.position.length / 3, g.strung ? ends : begin.get(g))
    f.parts.push([f.index.length, 1])
    for (const v of g.index) f.index.push(base + v)
    for (let i = 0; i < g.position.length / 3; i++) put(g.position, g.normal, i, g.bone, g.hold, i, Array(3).fill(min(1, g.shade?.[i] ?? 1))), rest.push(g.rest[i * 3], g.rest[i * 3 + 1], g.rest[i * 3 + 2]), wear.push(...g.wear.slice(i * 4, i * 4 + 4))
  }
  if (hangs(kit)) {
    const base = start(), spot = (i, to) => {
      put(s.P, s.N, i, s.bone, s.hold, i, [0, 0, 0])
      const n = f.kind.length - 1, all = [...f.bones.slice(-2), f.weight[n]]
      to.fromArray(f.pos, n * 3)
      f.pos.length -= 3, f.nor.length -= 3, f.col.length -= 3, f.kind.length--, f.bones.length -= 2, f.weight.length--
      return all
    }, g = baked(body, kit, waistline(kit), joint, spot, padding(body, kit))
    skirt = [base, base + g.thigh.length, hemOf(g.position)]
    f.skirt = g.live
    f.parts.push([f.index.length, 1])
    for (const v of g.index) f.index.push(base + v)
    for (const v of g.position) f.pos.push(v)
    for (const v of g.normal) f.nor.push(v)
    for (const v of g.rest) rest.push(v)
    for (const v of g.wear) wear.push(v)
    for (const w of g.thigh) f.col.push(1, 1, 1), f.kind.push(0), f.bones.push(boneIndex.thighL, boneIndex.thighR), f.weight.push(w)
  }
  // Of the body only what the clothes leave open: the head, and the underlayers where there is nothing over them.
  const { rest: R, limb, part } = s, arm = (i) => part[i] === 1 || part[i] === 3, tint = (c) => k.set(c).toArray(), thermal = kit.under === 'thermals'
  const cuff = sleeve(kit), end = hangs(kit) ? 0 : reach(kit), under = thermals(kit), long = max(0.01, under.sleeve), tight = under.leg + 0.02, hem = under.hem > 0.96 ? under.hem : 0
  // Short sleeves and armholes are open: one can look in under the arm, as one can up into shorts and skirts.
  const open = kit.cut !== 'none' && cuff < 0.75, airy = kit.cut === 'tee' || kit.cut === 'tank'
  const within = inShorts(kit)
  const shown = (i) => {
    const y = R[i * 3 + 1]
    if (!arm(i) && within(R[i * 3], y)) return false
    if (arm(i)) return limb[i * 3] < 0.95 ? kit.cut === 'none' || limb[i * 3] > cuff - (open ? 0.6 : 0.095) : kit.hands === 'none'
    if (y > (airy ? 1.33 : 1.4)) return true
    if (limb[i * 3 + 1] > 0.92) return false
    if (open && y > 1.1 && (s.kit.sleeves[i] > -0.995 || (kit.cut === 'tank' && scoop(R[i * 3], y, R[i * 3 + 2]) < 0.05))) return true
    return y > 0.9 ? kit.cut === 'none' || (cropped(kit) && y > waistline(kit) - 0.04 && y < hemline(kit) + 0.04) : kit.fit === 'none' || limb[i * 3 + 1] > end - 0.05
  }
  const { face } = look, blood = 0.4 * (2 * face.rosy - 1), skin = tint(face.skin).map((v, i) => v * (1 + blood * [0.03, -0.24, -0.29][i])), shirt = tint(kit.base), tights = tint(kit.leggings), white = tint('#e9e6e0'), iris = tint(face.eyes), lips = tint(face.lips || '#b0665a')
  // A bikini or a bodysuit is the piece that was cut for this body, see below. The skin right under it has its colour, in case it shows through.
  const swim = !thermal && !!body.clothes, worn = swim && body.worn, dipped = swim && tint(kit.base), trim = swim && tint(kit.baseTrim)
  const paint = (i) => {
    const [x, y, z] = [R[i * 3], R[i * 3 + 1], R[i * 3 + 2]]
    if (s.eye[i]) return z > 0.128 ? iris : white
    if (y > 1.4 && !arm(i)) return abs(y - 1.523) < 0.006 && z > 0.13 && abs(x) < 0.022 ? skin.map((v, c) => mix(v, lips[c], 0.7)) : skin
    if (thermal) return arm(i) ? (limb[i * 3] < long ? shirt : skin) : y > 0.96 ? (y < hem ? skin : shirt) : limb[i * 3 + 1] < tight ? tights : skin
    return swim && !arm(i) && [worn.top, worn.bottom].some((piece) => piece && inside(body.kit, worn, piece, i) > 0.006) ? dipped : skin
  }
  const dressed = (i) => !s.eye[i] && (arm(i) ? limb[i * 3] < long : R[i * 3 + 1] <= 1.4 && (R[i * 3 + 1] > 0.96 ? R[i * 3 + 1] >= hem : limb[i * 3 + 1] < tight))
  const index = s.skin, seen = new Map(), base = start()
  f.parts.push([f.index.length, 1])
  for (let i = 0; i < index.length; i += 3) {
    const t = [index[i], index[i + 1], index[i + 2]]
    if (!t.some(shown)) continue
    for (const v of t) {
      if (!seen.has(v)) {
        seen.set(v, base + seen.size)
        put(s.P, s.N, v, s.bone, s.hold, v, paint(v))
        const under = thermal && dressed(v)
        under ? rest.push(R[v * 3], R[v * 3 + 1], R[v * 3 + 2]) : rest.push(0, 0, 0)
        wear.push(0, under && arm(v) ? limb[v * 3] * 0.55 : 0, R[v * 3 + 1] > 1.4 && !arm(v) ? -1 : arm(v) && limb[v * 3] > 0.93 ? -1 : -3, +under)
      }
      f.index.push(seen.get(v))
    }
  }
  if (swim) {
    // Cut once more, from the coarser skin of this skier. Each point is a mean of some of the skin.
    const made = cut(body.kit, body.kit.lods[1].array, worn), six = made.from.length / made.count, P = new Float32Array(made.count * 3), way = P.slice(), all = (made.drawn ?? made.index).array, map = new Map(), from = start()
    for (let i = 0; i < made.count; i++) {
      for (let j = i * six; j < (i + 1) * six; j++) for (let c = 0; c < 3; c++) (P[i * 3 + c] += s.P[made.from[j] * 3 + c] * made.share[j]), (way[i * 3 + c] += s.N[made.from[j] * 3 + c] * made.share[j])
      for (let c = 0; c < 3; c++) P[i * 3 + c] += way[i * 3 + c] * (made.lift[i] + 0.002)
    }
    // Cloth only shines if it is made to.
    const matt = meant(kit, 'baseShine') > 0.45 ? -1 : -2
    // Of one that is in one piece, what is seen of it ends where the clothes do.
    const covered = (v) => {
      if (worn.bottom) return (made.piece.getX(v) > 1 ? kit.fit : kit.cut) !== 'none'
      const y = made.rest.getY(v), waist = waistline(kit)
      return y > waist - 0.01 ? kit.cut !== 'none' && (!cropped(kit) || (y > hemline(kit) + 0.04 && !(airy && y > 1.3)) || y < waist - 0.002) : kit.fit !== 'none'
    }
    f.parts.push([f.index.length, 1])
    for (let i = 0; i < all.length; i += 3) {
      if ([all[i], all[i + 1], all[i + 2]].every(covered)) continue
      for (const v of [all[i], all[i + 1], all[i + 2]]) {
        if (!map.has(v)) {
          map.set(v, from + map.size)
          put(P, way, v, made.skin.array ?? made.skin, made.weight.array ?? made.weight, v, made.rim[v] ? trim : dipped)
          rest.push(made.rest.getX(v), made.rest.getY(v), made.rest.getZ(v)), wear.push(0, 0, matt, made.rim[v] ? 0 : 1)
        }
        f.index.push(map.get(v))
      }
    }
    // The strings would get lost at that size. They are laid on as bands, a little wider than they are, to be seen from behind the skier.
    const g = body.clothes.geometry, { position: at, normal: up, skinIndex, skinWeight } = g.attributes, mid = [], A = new T.Vector3(), B = new T.Vector3(), side = new T.Vector3()
    for (const { name, samples } of g.userData.made.strings ?? []) {
      if ((/^(back|front|hip)/.test(name) ? kit.fit : kit.cut) !== 'none') continue
      const pins = samples.map(([pin]) => pin).filter(Boolean), base = start()
      const middle = ({ vertices }, to) => to.copy(vertices.reduce((sum, v) => sum.add(o.fromBufferAttribute(at, v)), new T.Vector3())).divideScalar(vertices.length)
      f.parts.push([f.index.length, 1])
      pins.forEach((pin, j) => {
        const out = new T.Vector3().fromBufferAttribute(up, pin.i)
        middle(pins[max(0, j - 1)], A), middle(pins[min(pins.length - 1, j + 1)], B)
        side.crossVectors(B.sub(A), out).normalize()
        middle(pin, A)
        // Its two edges, and its middle a little higher.
        for (const [k, far, high] of [[0, -0.0055, 0.002], [1, 0, 0.0055], [2, 0.0055, 0.002]]) {
          mid.length = 0
          A.clone().addScaledVector(side, far).addScaledVector(out, high).toArray(mid)
          put(mid, out.clone().addScaledVector(side, far * 90).normalize().toArray(), 0, skinIndex.array, skinWeight.array, pin.i, trim)
          rest.push(0, 0, 0), wear.push(0, 0, -1, 0)
          if (j && k) {
            const n = base + j * 3 + k
            f.index.push(n - 1, n - 4, n, n, n - 4, n - 3)
          }
        }
      })
    }
  }
  // Hair, without the loose locks. It hangs from the head, and over the shoulders it stays with the chest.
  const hair = body.locks?.geometry, head = body.kit.boneAt.Head, chest = body.kit.boneAt.Spine2
  if (hair?.index) {
    const all = hair.userData.whole ?? hair.index, end = hair.userData.solid ?? all.count, H = all.array, P = hair.attributes.position.array, N = hair.attributes.normal.array, map = new Map(), from = start(), neck = body.joints[body.kit.boneAt.Neck].y, colour = tint(face.hair), top = capped(body, kit)
    // On the slope it does not move out of the way of a thick top, so it is tucked into the collar of that.
    const collar = ['none', 'tee', 'tank'].includes(kit.cut) ? -9 : body.joints[body.kit.boneAt.Neck].y - body.kit.joints[body.kit.boneAt.Neck].y + 1.41
    f.parts.push([f.index.length, 1])
    for (let i = 0; i < end; i += 3) {
      const t = [H[i], H[i + 1], H[i + 2]]
      if (t.some((v) => P[v * 3 + 1] < collar || top(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]))) continue
      for (const v of t) {
        if (!map.has(v)) {
          map.set(v, from + map.size)
          const down = Math.round(255 * smooth(neck + 0.03, neck - 0.06, P[v * 3 + 1]))
          put(P, N, v, [head, chest, 0, 0], [255 - down, down, 0, 0], 0, colour)
          rest.push(0, 0, 0), wear.push(0, 0, -1, 0)
        }
        f.index.push(map.get(v))
      }
    }
  }
  // Legs move a little within a skirt that is baked in. What it hides of them is slimmer, so that nothing comes through.
  if (skirt) {
    const [from, to, low] = skirt, legs = [boneIndex.thighL, boneIndex.thighR, boneIndex.shinL, boneIndex.shinR], hip = joint.thighL[1]
    for (let i = 0; i < f.kind.length; i++) {
      if ((i >= from && i < to) || !legs.includes(f.bones[i * 2])) continue
      const y = f.pos[i * 3 + 1], much = 0.014 * smooth(low + 0.004, low + 0.05, y) * smooth(hip + 0.04, hip - 0.06, y)
      for (let c = 0; c < 3; c++) f.pos[i * 3 + c] -= f.nor[i * 3 + c] * much
    }
  }
  // The net stands as the skier does, and goes with two bones too.
  const stood = (g) => {
    const from = start()
    for (let i = 0; i < g.position.length / 3; i++) put(g.position, g.normal, i, g.bone, g.hold, i, [0, 0, 0])
    const weight = f.weight.splice(from)
    f.kind.length = from, f.col.length = from * 3
    return { ...g, position: f.pos.splice(from * 3), normal: f.nor.splice(from * 3), bone: f.bones.splice(from * 2), hold: weight.flatMap((w) => [(1 - w) * 255, w * 255]) }
  }
  const net = sewn(pieces.filter((p) => p.net).map(({ net }) => ({ ...stood(net), down: net.down.flatMap((_, k) => (k % 3 ? [] : [0, -1, 0])) })), 2, ['L', 'R'].map((k) => [boneIndex['thigh' + k], joint['thigh' + k], joint['shin' + k]]), girth(body, kit))
  while (hung.length < f.kind.length * 4) hung.push(0)
  const g = f.geometry(), n = f.kind.length, list = (name) => g.attributes[name].array
  return { cover: kit.cover, skirt: f.skirt, net, taut: taut && strung(stood(taut), 2), aHung: Uint16Array.from(hung), joints: joint, tall: body.tall + stand.up, position: list('position'), normal: list('normal'), aPaint: list('aPaint'), aBones: Uint8Array.from(f.bones), aWeight: Uint8Array.from(f.weight, (w) => Math.round(w * 255)), aRest: Float32Array.from(rest), aWear: Float32Array.from(wear), index: n > 65535 ? Uint32Array.from(f.index) : Uint16Array.from(f.index) }
}
/** Whether a point of the hair is under the helmet or the hat, which leave no room for it. */
export function capped(body, kit) {
  if (kit.head === 'none' || kit.head === 'headband') return () => false
  const { P, eye, index } = surface(body)
  let y = 0, n = 0
  for (const i of new Set(index)) if (eye[i]) (y += P[i * 3 + 1]), n++
  const rim = y / n + (kit.head === 'beanie' ? 0.022 : -0.045)
  return (hx, hy, hz) => hy > rim - (kit.head !== 'beanie' ? 0 : 0.25 * max(0, 0.03 - hz)) && hz < 0.2
}
/** The mesh of a stored skier. */
export function rebuild(d) {
  const g = new T.BufferGeometry(), set = (name, size, norm = false) => g.setAttribute(name, new T.BufferAttribute(d[name], size, norm))
  set('position', 3), set('normal', 4, true), set('aPaint', 4, true), set('aBones', 2), set('aWeight', 1, true), set('aRest', 3), set('aWear', 4), set('aHung', 4)
  g.setIndex(new T.BufferAttribute(d.index, 1))
  return g
}

// Where the lowest part of a skirt begins.
const hemOf = (P) => P.filter((_, i) => i % 3 === 1).sort((a, b) => a - b)[Math.floor(P.length / 30)]
// How thick the thighs are in a skirt, at the upper end and at the knee: see `sewn` in net.js.
function girth(body, kit) {
  if (!hangs(kit)) return null
  const { P, part } = surface(body), [a, b] = ['LeftUpLeg', 'LeftLeg'].map((k) => body.joints[body.kit.boneAt[k]]), d = b.clone().sub(a), l = d.lengthSq(), p = new T.Vector3(), sum = [0, 0], many = [0, 0]
  for (let i = 0; i < P.length / 3; i++) {
    const t = p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(a).dot(d) / l, end = t > 0.2 && t < 0.35 ? 0 : t > 0.8 && t < 1 ? 1 : -1
    if (end < 0 || part[i] === 1 || part[i] === 3 || P[i * 3] * a.x <= 0) continue
    sum[end] += p.addScaledVector(d, -t).length(), many[end]++
  }
  return sum.map((v, k) => v / (many[k] || 1) + (kit.fit === 'skirt' ? 0.048 : 0.026 + 0.022 * max(0, kit.legRoom || 0)))
}
/** How thick that is what is worn under a skirt, for each point of the skin (m). */
export function padding(body, kit) {
  const { kit: K } = body, { position: { array: P }, normal: { array: N } } = body.mesh.geometry.attributes, J = (k) => K.joints[K.boneAt[k]].y, hip = J('LeftUpLeg'), knee = J('LeftLeg'), foot = J('LeftFoot'), R = K.rest.array
  const out = body.clothes?.visible ? beneath(K, body.clothes.geometry, body.ways, P, N) : new Float32Array(K.count), socks = kit.socks !== 'none' && bare(kit) ? sockTop(kit) : 9, wool = warm(kit) ? warmTop(kit) : 9
  for (let i = 0; i < K.count; i++) {
    const y = R[i * 3 + 1], t = y > knee ? (0.5 * (hip - y)) / (hip - knee) : 0.5 + (0.5 * (knee - y)) / (knee - foot)
    if (y > hip + 0.05 || K.part[i] === 1) continue
    out[i] += max(0.0065 * smooth(socks - 0.05, socks - 0.01, t), (0.014 + fluff(kit)) * smooth(wool - 0.05, wool - 0.01, t))
  }
  return out
}

// What is between the legs of shorts, well inside of them, where there is not enough room for the cloth to stay in front of it. In metres on the average body.
const inShorts = (kit) => {
  if (kit?.fit !== 'shorts') return () => false
  const { how: { inseam } } = shorts(kit), low = CROTCH - 0.65 * inseam
  return (x, y) => y > low && y < CROTCH + 0.02 && abs(x) < 0.026 + 0.12 * max(0, CROTCH - y)
}
/** Leaves out what the clothes hide of the body, its underlayers and its hair, so that nothing pokes through. Without `kit` all of it is back. */
export function tuck(body, kit) {
  const { kit: K } = body, J = (k) => body.joints[K.boneAt[k]]
  const wrist = J('LeftHand'), elbow = J('LeftForeArm'), dir = wrist.clone().sub(elbow), long = dir.lengthSq(), arm = J('LeftArm'), first = elbow.clone().sub(arm), l1 = first.lengthSq(), v = new T.Vector3()
  // A height of the average body on this one.
  const level = (y) => {
    const [a, b] = y < K.joints[K.boneAt.Spine].y ? ['Hips', 'Spine'] : ['Spine', 'Spine1'], u = K.joints[K.boneAt[a]].y, v = K.joints[K.boneAt[b]].y
    return mix(J(a).y, J(b).y, (y - u) / (v - u))
  }
  const cuff = kit && sleeve(kit), end = kit && reach(kit), knee = J('LeftLeg').y, hip = J('LeftUpLeg').y, neck = J('Neck').y - 0.012, foot = J('LeftFoot').y, rise = arm.y - K.joints[K.boneAt.LeftArm].y, waist = kit && (cropped(kit) || kit.cut === 'none') ? level(waistline(kit) - 0.006) : J('Spine').y, crop = kit && cropped(kit) ? hemline(kit) + 0.014 + J('Spine1').y - K.joints[K.boneAt.Spine1].y : 0
  const within = inShorts(kit), lower = hip - K.joints[K.boneAt.LeftUpLeg].y
  // Up close to the edge of trousers: its muscles move, and could come through the cloth.
  // Skin stays under what hangs, as that can swing. Cords and bows (`string`) stand out from it, and would come through.
  const hidden = (X, y, z, string) => {
    if (within(X, y - lower)) return true
    const x = abs(X), out = v.set(x, y, z).sub(arm).dot(first) / l1, along = v.set(x, y, z).sub(elbow).dot(dir) / long
    // How far it is from the middle of the arm: hips can be further out than the shoulders.
    const beside = along > 0 ? v.set(x, y, z).sub(elbow).addScaledVector(dir, -along).length() : v.set(x, y, z).sub(arm).addScaledVector(first, -max(0, out)).length()
    if (x > arm.x * 0.85 && out > -0.35 && beside < (along > 0.9 ? 0.2 : 0.105)) {
      if (x > arm.x + 0.05 && along > 0.99) return kit.hands !== 'none' && along > 1.03
      return kit.cut !== 'none' && kit.cut !== 'tank' && (along > 0 ? 0.5 + 0.5 * along : 0.5 * out) < (cuff > 0.9 ? 1 : cuff - 0.05)
    }
    if (y > neck) return false
    if (kit.cut === 'tank' && y > waist) return y > crop && scoop(X, y - rise, z) > 0.012
    if (y > waist - 0.02) return kit.cut !== 'none' && y > crop
    const t = y > knee ? (0.5 * (hip - y)) / (hip - knee) : 0.5 + (0.5 * (knee - y)) / (knee - foot)
    return y < foot + 0.09 || (kit.fit !== 'none' && t < (hangs(kit) ? (string ? min(0.2, end - 0.03) : -0.01) : end > 0.6 ? end - 0.05 : end - 0.014)) || (warm(kit) && t > warmTop(kit) + 0.04) || (kit.socks !== 'none' && bare(kit) && t > sockTop(kit) + 0.016)
  }
  const thin = (geometry, all, hides) => {
    if (!geometry || !all) return
    if (!kit) return geometry.setIndex(all)
    const P = geometry.attributes.position.array, I = all.array, list = [], gone = (i) => hides(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])
    for (let i = 0; i < I.length; i += 3) if (!gone(I[i]) || !gone(I[i + 1]) || !gone(I[i + 2])) list.push(I[i], I[i + 1], I[i + 2])
    geometry.setIndex(list)
  }
  const whole = (g) => (g ? (g.userData.whole ??= g.index) : null)
  thin(body.mesh.geometry, K.lods[0], hidden)
  thin(body.clothes?.geometry, whole(body.clothes?.geometry), hidden)
  thin(body.locks?.geometry, whole(body.locks?.geometry), kit && capped(body, kit))
  // The cords and bows of a bikini follow the pose, so what they lie on says where they are.
  const knots = body.clothes?.geometry.userData.knots, cords = (body.cords || []).filter((c) => c?.geometry.index)
  for (const knot of Object.values(knots || {})) knot.under = !!kit && hidden(knot.at.x, knot.at.y, knot.at.z, true)
  if (!cords.length) return
  const S = body.mesh.geometry.attributes.position.array, CELL = 0.03, near = new Map(), key = (x, y, z) => (Math.floor(x / CELL) + 512) * 1048576 + (Math.floor(y / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512
  if (kit) for (let i = 0; i < K.count; i++) {
    if (K.part[i] === 1 || K.eye[i]) continue
    const p = body.mesh.getVertexPosition(i, new T.Vector3()), k = key(p.x, p.y, p.z), one = [p.x, p.y, p.z, +hidden(S[i * 3], S[i * 3 + 1], S[i * 3 + 2], true)]
    near.has(k) ? near.get(k).push(one) : near.set(k, [one])
  }
  for (const { geometry: g } of cords) {
    const seen = new Map(), under = (x, y, z) => {
      const id = `${x},${y},${z}`
      if (seen.has(id)) return seen.get(id)
      let least = 9, is = 0
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const [u, v, w, h] of near.get(key(x + a * CELL, y + b * CELL, z + c * CELL)) || []) {
        const d = (x - u) ** 2 + (y - v) ** 2 + (z - w) ** 2
        if (d < least) (least = d), (is = h)
      }
      return seen.set(id, is), is
    }
    thin(g, whole(g), under)
  }
}

/** The ends of the scarf for `body` in the clothes `g`, which are from `sew`. */
export function wrap(body, g) {
  const { bones, soft, boneAt, joints: rest } = body.kit, names = [...bones, ...soft].map(({ name }) => name), J = (name) => body.joints[boneAt[name]], position = [], kinds = []
  for (const { position: P, skinIndex: B, skinWeight: W, aWear } of [body.mesh.geometry.attributes, g.attributes]) for (let i = 0; i < P.count; i++) {
    let most = 0
    for (let c = 1; c < 4; c++) if (W.array[i * 4 + c] > W.array[i * 4 + most]) most = c
    const name = names[B.array[i * 4 + most]], around = aWear?.getX(i) === NECK
    if (!around && /Arm|Hand|Leg|Foot|Toe|Head|Eye|Thumb|Finger|Index|Fold/.test(name)) continue
    position.push(P.getX(i), P.getY(i), P.getZ(i)), kinds.push(around || name === 'Neck' ? 2 : 1)
  }
  const trunk = ['Hips', 'Spine', 'Spine1', 'Spine2'].filter((k) => boneAt[k] !== undefined)
  return new Scarf(measure(position, (i) => kinds[i], 1.42 + J('Neck').y - rest[boneAt.Neck].y, 1), {
    neck: boneAt.Neck, trunk: trunk.map((k, i) => [boneAt[k], i ? J(k).y : 0]), legs: ['Left', 'Right'].map((k) => [boneAt[k + 'UpLeg'], J(k + 'UpLeg').toArray(), J(k + 'Leg').toArray(), 0.085]),
  })
}
