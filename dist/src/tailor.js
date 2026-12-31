// Ski clothes for any body of body/body.js. Clothes are cut from the surface of the body itself: a part of it is lifted off the
// skin, evened out, and gets a clean edge. So they fit everyone, and move with the same bones.
//
// `sew` makes them on the standing body of the designer. `skier` turns body, clothes and gear into the one light mesh that goes
// down the mountain, on the few bones of skeleton.js.
import * as T from 'three'
import { cut, inside } from './body/cloth.js'
import { BONES, boneIndex } from './skeleton.js'
import { Fitting, PIECES } from './wardrobe.js'
import { settle, stuffs } from './fabric.js'
import { reach, sleeve, hemline } from './look.js'
import { clamp, smooth, mix, min, max, abs, hypot, sin, cos } from './math.js'

const DOWN = new T.Vector3(0, -1, 0), ACROSS = new T.Vector3(1, 0, 0), ANKLE = 0.1
const JACKET = 1, TROUSERS = 2, GLOVES = 3, NECK = 4, STRAPS = 5, KNIT = 6, SKIRT = 7 // what suit.js paints on them; 0 is everything else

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
function surface(body) {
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
    return (x, y, z) => 0.5 * min(1, p.set(x, y, z).sub(a).dot(u) / U) + 0.5 * max(0, p.set(x, y, z).sub(b).dot(v) / V)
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
  // Which way things fall from each part of an arm once it hangs down.
  const falls = [dir('LeftArm', 'LeftForeArm'), dir('LeftForeArm', 'LeftHand')]
  return { kit, index, skin, shank, n, near: kit.sides, P, N: g.normal.array, rest, limb, own, measure, falls, bone: kit.skinIndex.array, hold: kit.skinWeight.array, part: kit.part, eye: kit.eye }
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
// A jacket doesn't go into the hollows of the body: around the trunk it lies on what comes out furthest, like a ribbon would.
function span(Q, list) {
  const STEP = 0.016, slices = new Map(), at = (i) => Math.round(Q[i * 3 + 1] / STEP)
  for (const i of list) for (let k = at(i) - 1; k <= at(i) + 1; k++) slices.has(k) ? slices.get(k).push(i) : slices.set(k, [i])
  const rings = new Map([...slices].map(([k, on]) => [k, outline(on.map((i) => [Q[i * 3], Q[i * 3 + 2]]))]))
  const out = list.map((i) => {
    const f = Q[i * 3 + 1] / STEP, lo = Math.floor(f), [a, b] = [lo, lo + 1].map((k) => (rings.has(k) ? extent(rings.get(k), Q[i * 3], Q[i * 3 + 2]) : 1))
    return clamp(mix(a, b, f - lo), 1, 2.5)
  })
  list.forEach((i, n) => ((Q[i * 3] *= 1 + (out[n] - 1) * 0.94), (Q[i * 3 + 2] *= 1 + (out[n] - 1) * 0.94)))
}

// `inside(i, rest, limb)` is how far a point is inside of the garment, in metres, and below 0 outside. `off(i)`: how far the cloth is off the
// skin, `least` of it however much it is evened out, in `rounds`. With `stuff` (see fabric.js) it then hangs from where it is `held`.
function garment(s, kind, { inside, off, least, rounds, hem = 0.7, stuff, held, bridge, follow, close }) {
  const { P, N, near, index, n } = s, at = s.rest.slice(), far = s.limb.slice(), from = new Float32Array(n).fill(-1), Q = new Float32Array(P.subarray(0, n * 3)), used = []
  for (const i of new Set(index)) {
    from[i] = inside(i, s.rest, s.limb)
    if (from[i] < -0.09 || s.eye[i]) continue
    used.push(i)
    const d = off(i)
    for (let c = 0; c < 3; c++) Q[i * 3 + c] += N[i * 3 + c] * d
  }
  if (bridge) span(Q, used.filter(bridge))
  for (let round = 0; round < rounds; round++) {
    const was = Q.slice()
    for (const i of used) {
      const list = near[i], k = i * 3
      let x = 0, y = 0, z = 0
      for (const j of list) (x += was[j * 3]), (y += was[j * 3 + 1]), (z += was[j * 3 + 2])
      const m = 0.55 / list.length
      Q[k] = was[k] * 0.45 + x * m, Q[k + 1] = was[k + 1] * 0.45 + y * m, Q[k + 2] = was[k + 2] * 0.45 + z * m
      const high = (Q[k] - P[k]) * N[k] + (Q[k + 1] - P[k + 1]) * N[k + 1] + (Q[k + 2] - P[k + 2]) * N[k + 2], more = least(i) - high
      if (more > 0) for (let c = 0; c < 3; c++) Q[k + c] += N[k + c] * more
    }
  }
  if (stuff) {
    const mine = new Uint8Array(n), triangles = [], { limb, own, falls } = s
    for (const i of used) mine[i] = 1
    for (let i = 0; i < index.length; i += 3) if (mine[index[i]] && mine[index[i + 1]] && mine[index[i + 2]]) triangles.push(index[i], index[i + 1], index[i + 2])
    settle(Q, {
      P, N, points: used, triangles, stiff: stuff.stiff, held: (i) => held(i, from[i]), floor: least,
      // Sleeves and legs are cut longer than the limb.
      size: (a, b) => {
        const [x, y, z] = [0, 1, 2].map((c) => abs(Q[a * 3 + c] - Q[b * 3 + c])), l = hypot(x, y, z) || 1
        return 1 + stuff.ease * (own(a) ? 1 : (y / l) ** 2)
      },
      pull: (i) => (own(i) ? ((d, side) => [d.x * side, d.y, d.z])(falls[limb[i * 3] < 0.5 ? 0 : 1], Math.sign(P[i * 3])) : [0, -1, 0]),
    })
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
  // Cut along the edge, where `inside` is 0.
  const out = { position: [], normal: [], rest: [], wear: [], bone: [], hold: [], index: [] }, whole = new Map(), cuts = new Map()
  const put = (p, m, rest, along, i) => {
    out.position.push(...p), out.normal.push(...m), out.rest.push(...rest), out.wear.push(kind, along)
    for (let k = 0; k < 4; k++) out.bone.push(s.bone[i * 4 + k]), out.hold.push(s.hold[i * 4 + k])
    follow?.(out, i)
    return out.position.length / 3 - 1
  }
  const along = (i) => (s.part[i] === 1 || s.part[i] === 3 ? far[i * 3] : far[i * 3 + 1])
  const point = (i) => {
    if (!whole.has(i)) whole.set(i, put(lerp(Q, Q, 0, i, i), lerp(M, M, 0, i, i), lerp(at, at, 0, i, i), along(i), i))
    return whole.get(i)
  }
  const edge = (i, j) => {
    const key = min(i, j) * 65536 + max(i, j)
    if (!cuts.has(key)) {
      const [a, b] = i < j ? [i, j] : [j, i], t = from[a] / (from[a] - from[b]), near = t < 0.5 ? a : b, m = lerp(M, M, t, a, b), l = 1 / (hypot(...m) || 1)
      const p = lerp(Q, Q, t, a, b), r = lerp(at, at, t, a, b), length = mix(along(a), along(b), t), skin = lerp(P, P, t, a, b), normal = m.map((v) => v * l)
      // The hem turns back to the skin, so that the cloth has a thickness.
      const outer = put(p, normal, r, length, near), rim = put(p, normal, r, length, near), inner = put(p.map((v, c) => mix(v, skin[c], hem)), normal, r, length, near)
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
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), turned = new Map()
  for (const [x, y] of rims) {
    out.index.push(x[1], x[2], y[2], x[1], y[2], y[1])
    a.fromArray(out.position, x[1] * 3), b.fromArray(out.position, x[2] * 3).sub(a), c.fromArray(out.position, y[2] * 3).sub(a)
    b.cross(c).normalize()
    for (const v of [x[1], x[2], y[1], y[2]]) turned.set(v, (turned.get(v) || new T.Vector3()).add(b))
  }
  for (const [v, m] of turned) m.normalize().toArray(out.normal, v * 3)
  return out
}

// The clothes of `kit` (see look.js), cut for this body, as [garment, ...]. Each is kept until the body changes (`body.cutOut`).
function cloth(body, kit, only = () => true) {
  const list = [], kept = (body.cutOut ??= new Map()), { cut, fit, cloth, weft, hands, neck, back } = kit, make = (name, wanted, ...depends) => {
    if (!wanted || !only(name)) return
    const key = [name, ...depends].join()
    // A slider makes a new one with every step.
    if (kept.size > 24) kept.clear()
    if (!kept.has(key)) kept.set(key, cutters(body, kit)[name](list))
    list.push(kept.get(key))
  }
  const coat = [cut, cloth, neck === 'scarf', kit.topRoom, kit.topLong, kit.topArms, kit.topSoft], pants = [fit, weft, cut === 'none' || kit.topLong, kit.legRoom, kit.legLong, kit.legFlare, kit.legSoft]
  make('skirt', fit === 'skirt', ...pants, cut)
  make('trousers', fit !== 'none' && fit !== 'skirt', ...pants, cut)
  make('warmers', warm(kit), reach(kit))
  make('jacket', cut !== 'none', ...coat)
  make('hands', hands !== 'none', hands)
  make('neck', neck !== 'none', neck)
  make('straps', back !== 'none', ...coat)
  return list
}
const warm = (kit) => kit.calves === 'warmers' && reach(kit) < 0.6, below = (kit) => max(0.555, reach(kit) + 0.03) // leg warmers, and where they begin
// How a setting from -1 to 1 changes something that is usually `v`.
const vary = (by = 0, least, v, most) => (by < 0 ? mix(v, least, -by) : mix(v, most, by))
function cutters(body, kit) {
  const s = surface(body), { rest, limb, part, P } = s, arm = (i) => part[i] === 1 || part[i] === 3, N = s.N, { cut } = kit
  const vest = cut === 'vest', puffy = cut === 'puffer' || vest, slim = kit.fit === 'slim', light = cut === 'tee', knit = cut === 'jumper', LEG = 0.8, ARM = 0.42, [coat, pants] = stuffs(kit), tight = (d) => smooth(0.035, 0.012, d)
  const end = reach(kit), cuff = sleeve(kit), boots = end > 0.62 && kit.fit !== 'skirt'
  // The hem of the top, and the waist of what is below it, which has to go up under it.
  const hem = hemline(kit), waist = cut === 'none' ? 1.035 : min(1.035, hem + (light || knit ? 0.035 : 0.06)) // no further than it has to, so that it can't come through the top
  // Without a jacket the top is tucked into the trousers.
  const shirt = (i) => (cut === 'none' && !arm(i) ? 0.021 * smooth(0.86, 0.95, rest[i * 3 + 1]) : 0)
  // How far trousers have to be off the skin to go over a boot, which comes further out at the front.
  const over = (i) => {
    const t = limb[i * 3 + 1]
    return !boots || t < 0.42 || arm(i) ? 0 : smooth(0.42, 0.5, t) * max(0, mix(slim ? 0.068 : 0.074, 0.09 + 0.046 * max(0, N[i * 3 + 2]), smooth(0.48, 0.71, t)) - s.shank(i))
  }
  // What is under a top stays close, however wide it is further down.
  const under = (i, off) => (cut === 'none' ? off : mix(off, min(off, light || knit ? 0.007 : 0.017), smooth(hem - 0.045, hem - 0.012, rest[i * 3 + 1])))
  const usual = slim ? 0.012 : kit.fit === 'shorts' ? 0.019 : 0.024, loose = vary(kit.legRoom, 0.006, usual, 0.062), close = vary(kit.legRoom, 0.0045, usual / 2, 0.03)
  const legs = (i) => {
    const t = limb[i * 3 + 1] / end, inner = max(0, -Math.sign(P[i * 3]) * N[i * 3])
    // Between the legs there is not much room.
    const wide = loose * (1 - 0.6 * inner * smooth(0.02, 0.05, loose)) * (1 - 0.65 * smooth(0.94, 1.03, rest[i * 3 + 1]))
    return max(over(i), under(i, max(shirt(i), 0.0045, wide + (kit.legFlare || 0) * (kit.legFlare > 0 ? 0.055 : 0.02) * smooth(0.35, 1, t) * (1 - 0.5 * inner))))
  }
  const trunk = light ? 0.017 : knit ? 0.024 : puffy ? 0.05 : 0.031, off = vary(kit.topRoom, trunk * 0.5, trunk, trunk + 0.052), least = vary(kit.topRoom, 0.55, 1, 1.5) * (light ? 0.62 : knit ? 0.85 : 1)
  const { Hips: hips, LeftUpLeg, RightUpLeg, Neck: neck, Spine2: chest } = body.kit.boneAt, thighs = [LeftUpLeg, RightUpLeg], mitts = kit.hands === 'mittens'
  return {
  trousers: () => garment(s, TROUSERS, {
    inside: (i, rest, limb) => (arm(i) ? -1 : min(waist - rest[i * 3 + 1], (end - limb[i * 3 + 1]) * LEG)),
    stuff: pants, held: (i) => max(smooth(0.93, 0.99, rest[i * 3 + 1]), boots ? smooth(0.74, 0.84, limb[i * 3 + 1]) : 0),
    // Close at the waist, and straight down over the boots.
    off: legs, least: (i) => max(over(i), min(legs(i), max(shirt(i), close))), rounds: 8,
  }),
  skirt: () => skirt(s, body, { top: waist, end, stuff: pants, hem: cut === 'none' ? 9 : hem, room: kit.legRoom || 0, flare: kit.legFlare || 0, off: (i) => under(i, max(shirt(i), 0.012)) }),
  warmers: () => garment(s, KNIT, {
    inside: (i, rest, limb) => (arm(i) ? -1 : min(limb[i * 3 + 1] - below(kit), 0.8 - limb[i * 3 + 1]) * LEG),
    // Pushed down, so that they lie in folds, and over the top of the boots.
    off: (i) => max(0.013 + 0.007 * sin(limb[i * 3 + 1] * 150 + P[i * 3] * 22), smooth(0.6, 0.68, limb[i * 3 + 1]) * (0.078 + 0.014 * max(0, N[i * 3 + 2]) + 0.006 * sin(limb[i * 3 + 1] * 150) - s.shank(i))),
    least: (i) => max(0.008, smooth(0.62, 0.68, limb[i * 3 + 1]) * (0.074 + 0.012 * max(0, N[i * 3 + 2]) - s.shank(i))), rounds: 1,
  }),
  jacket: () => garment(s, JACKET, {
    // A shirt hangs free. Others are gathered at the hem and at the wrists.
    stuff: puffy ? null : coat, held: (i, d) => (light ? (arm(i) ? 0 : smooth(1.3, 1.4, rest[i * 3 + 1])) : max(tight(d), arm(i) ? 0 : max(smooth(hem + 0.052, hem + 0.012, rest[i * 3 + 1]), smooth(1.37, 1.42, rest[i * 3 + 1])))),
    inside: (i, rest, limb) => min(rest[i * 3 + 1] - hem, (light ? 1.425 : kit.neck === 'scarf' ? 1.42 : 1.436) - max(0, rest[i * 3 + 2]) * (light ? 0.24 : 0.1) - rest[i * 3 + 1], arm(i) ? (cuff - limb[i * 3]) * ARM : 1),
    off: (i) => off * (1 - (light ? 0 : 0.35) * smooth(0.25, 1, arm(i) ? limb[i * 3] : 0)) * (1 - (light ? 0.6 : 0.35) * smooth(1.36, 1.44, rest[i * 3 + 1]) * (arm(i) ? 0 : 1)),
    least: (i) => least * (arm(i) ? 0.014 : mix(0.028, 0.02, smooth(0.95, 1.1, rest[i * 3 + 1]))), rounds: puffy ? 20 : light ? 14 : 24,
    bridge: (i) => !arm(i) && rest[i * 3 + 1] < 1.3,
    // It hangs from the hips more than it goes with the thighs.
    follow: ({ bone, hold }, i) => {
      const share = N[i * 3 + 2] < 0 ? 0.88 : 0.5
      for (let k = bone.length - 4; k < bone.length; k++) {
        if (!thighs.includes(bone[k])) continue
        const off = Math.round(hold[k] * share), hip = bone.indexOf(hips, bone.length - 4), free = hip >= 0 ? hip : hold.indexOf(0, hold.length - 4)
        if (free >= 0) (hold[k] -= off), (hold[free] += off), (bone[free] = hips)
      }
    },
  }),
  hands: () => garment(s, GLOVES, { inside: (i, rest, limb) => (arm(i) ? (limb[i * 3] - 0.9) * ARM : -1), off: () => (mitts ? 0.02 : 0.009), least: () => (mitts ? 0.01 : 0.006), rounds: mitts ? 9 : 2 }),
  neck: () => garment(s, NECK, {
    close: true, // cut along the body, because the cloth folds under the jaw
    // It goes with the neck and the chest, and not with the jaw.
    follow({ bone, hold }, i) {
      const k = bone.length - 4, up = Math.round(255 * smooth(1.4, 1.455, rest[i * 3 + 1]))
      bone.splice(k, 4, neck, chest, 0, 0), hold.splice(k, 4, up, 255 - up, 0, 0)
    },
    inside: (i, rest) => (arm(i) ? -1 : min(rest[i * 3 + 1] - 1.408, 1.476 - max(0, rest[i * 3 + 2] - 0.02) * 0.35 - rest[i * 3 + 1])), off: () => (kit.neck === 'scarf' ? 0.06 : 0.019), least: () => (kit.neck === 'scarf' ? 0.05 : 0.009), rounds: 5 }),
  straps: (pieces) => straps(s, body, pieces),
  }
}

// A skirt is a tube of its own: around the hips and both legs together, wider and with deeper folds towards the hem.
function skirt(s, body, { top, end, stuff, room, flare, off, hem }) {
  const AROUND = 60, DOWN = 12, { P, N, rest, limb, n, part } = s, on = [], J = (name) => body.joints[body.kit.boneAt[name]], hip = J('LeftUpLeg').y, knee = J('LeftLeg').y, foot = J('LeftFoot').y
  for (const i of new Set(s.index)) if (part[i] !== 1 && part[i] !== 3 && !s.eye[i] && rest[i * 3 + 1] < 1.1) on.push(i)
  // Where the waist is on this body, and the hem.
  const level = (y) => {
    let at = 0, far = 9
    for (const i of on) if (abs(rest[i * 3 + 1] - y) < far) (far = abs(rest[i * 3 + 1] - y)), (at = P[i * 3 + 1])
    return at
  }
  const high = level(top), free = min(high, hem < 2 ? level(hem - 0.012) : 9) // below the hem of the top it can be as wide as it likes
  const low = end < 0.5 ? mix(hip, knee, end * 2) : mix(knee, foot, end * 2 - 1), many = AROUND * DOWN, skin = new Float32Array(many * 3), up = new Float32Array(many * 3), Q = new Float32Array(many * 3), triangles = [], points = Array.from({ length: many }, (_, i) => i), wide = new Float32Array(AROUND)
  for (let r = 0; r < DOWN; r++) {
    const y = mix(high, low, r / (DOWN - 1)), down = clamp((free - y) / (free - low)), slice = on.filter((i) => abs(P[i * 3 + 1] - y) < 0.022), ring = outline(slice.map((i) => { const d = off(i); return [P[i * 3] + N[i * 3] * d, P[i * 3 + 2] + N[i * 3 + 2] * d] }))
    // Around the middle of the legs there, which is further forward at the knees.
    const mid = (min(...ring.map((v) => v[1])) + max(...ring.map((v) => v[1]))) / 2, round = ring.map(([x, z]) => [x, z - mid])
    for (let a = 0; a < AROUND; a++) {
      const t = (a / AROUND) * 2 * Math.PI, x = sin(t), z = cos(t), body = extent(round, x, z), k = (r * AROUND + a) * 3
      // It hangs from where the hips are widest. A tight one goes in again below them.
      wide[a] = max(body + 0.004, r && down ? wide[a] - (y < hip ? 0.012 * max(0, -room) : 0) : 0)
      const fold = max(0.1, 0.35 + room * 0.4 + flare * 0.4) * down, far = wide[a] + down * (0.03 + 0.05 * max(0, room) + 0.1 * max(-0.25, flare)) + 0.017 * fold * sin(t * 10 + 1.3 * sin(t * 3))
      skin.set([x * body, y, mid + z * body], k), up.set([x, 0, z], k), Q.set([x * far, y, mid + z * far], k)
      const b = (a + 1) % AROUND
      if (r) triangles.push((r - 1) * AROUND + a, r * AROUND + a, r * AROUND + b, (r - 1) * AROUND + a, r * AROUND + b, (r - 1) * AROUND + b)
    }
  }
  settle(Q, { P: skin, N: up, points, triangles, stiff: stuff.stiff, held: (i) => (i < AROUND * 2 || Q[i * 3 + 1] > free ? 1 : 0), floor: (i) => (Q[i * 3 + 1] > free ? 0 : 0.011 + (0.014 * Math.floor(i / AROUND)) / DOWN), size: () => 1 + stuff.ease * 0.6, pull: () => [0, -1, 0], steps: 30 })
  const M = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(Q, 3)).setIndex(triangles)
  M.computeVertexNormals()
  const normal = M.attributes.normal.array, out = { position: [], normal: [], rest: [], wear: [], bone: [], hold: [], index: [] }, { Hips: hips, LeftUpLeg, RightUpLeg } = body.kit.boneAt
  // Outside and inside. At the back it is sewn together, with a point for either end of the pattern.
  for (const side of [1, -1]) {
    const base = out.position.length / 3
    for (let r = 0; r < DOWN; r++) for (let a = 0; a <= AROUND; a++) {
      const c = (a + AROUND / 2) % AROUND, i = (r * AROUND + c) * 3, turn = (a / AROUND - 0.5) * 2 * Math.PI, y = Q[i + 1], t = (hip - y) / (hip - knee), left = smooth(-0.075, 0.075, Q[i])
      for (let k = 0; k < 3; k++) out.position.push(Q[i + k] - (side < 0 ? normal[i + k] * 0.003 : 0)), out.normal.push(normal[i + k] * side)
      out.rest.push(turn * 0.16, mix(top, 0.9 - end * 0.8, r / (DOWN - 1)), 0), out.wear.push(SKIRT, r / (DOWN - 1))
      // Over the lap it goes with the thighs.
      const with_ = smooth(-0.16, 0.3, t) * mix(0.86, 0.98, smooth(-0.6, 0.6, cos(turn))), l = Math.round(255 * with_ * left), g = Math.round(255 * with_ * (1 - left))
      out.bone.push(hips, LeftUpLeg, RightUpLeg, 0), out.hold.push(255 - l - g, l, g, 0)
    }
    for (let r = 1; r < DOWN; r++) for (let a = 0; a < AROUND; a++) {
      const w = AROUND + 1, [p, q, u, v] = [(r - 1) * w + a, r * w + a, r * w + a + 1, (r - 1) * w + a + 1].map((k) => k + base)
      side > 0 ? out.index.push(p, q, u, p, u, v) : out.index.push(p, u, q, p, v, u)
    }
  }
  return out
}

// The straps of a pack lie on what is worn under them: from the back over the shoulder and down to the ribs.
function straps(s, body, pieces) {
  const coat = pieces.find((g) => g.wear[0] === JACKET) || { position: s.P.subarray(0, s.n * 3), bone: s.bone, hold: s.hold }, P = coat.position, shoulder = body.joints[body.kit.boneAt.LeftArm], x = shoulder.x * 0.56, many = P.length / 3
  const middle = [shoulder.y - 0.1, shoulder.z - 0.01], line = [], out = { position: [], normal: [], rest: [], wear: [], bone: [], hold: [], index: [] }
  // Around the shoulder in steps: the outermost point of the cloth in each direction.
  for (let k = 0; k <= 15; k++) {
    const a = -0.55 + (k / 15) * 4.7, up = Math.sin(a), ahead = -Math.cos(a)
    let far = 0, on = 0
    for (let i = 0; i < many; i++) {
      const dy = P[i * 3 + 1] - middle[0], dz = P[i * 3 + 2] - middle[1], along = dy * up + dz * ahead
      if (abs(P[i * 3] - x) < 0.03 && along > far && abs(dy * ahead - dz * up) < 0.03) (far = along), (on = i)
    }
    if (far > 0.03) line.push({ x: x + (k > 9 ? ((k - 9) / 6) ** 1.6 * shoulder.x * 0.42 : 0), y: middle[0] + up * (far + 0.004), z: middle[1] + ahead * (far + 0.004), up, ahead, on })
  }
  // A padded band: its top, and both edges.
  const side = [[-1, 0, -1, 0], [-1, 1, -1, 0], [-1, 1, 0, 1], [1, 1, 0, 1], [1, 1, 1, 0], [1, 0, 1, 0]]
  for (const s of [1, -1]) {
    const base = out.position.length / 3
    for (const p of line)
      for (const [w, h, nx, n] of side) {
        out.position.push(s * p.x + w * 0.0165, p.y + p.up * h * 0.009, p.z + p.ahead * h * 0.009)
        out.normal.push(nx, n * p.up, n * p.ahead), out.rest.push(0, 0, 0), out.wear.push(STRAPS, 0)
        // It moves with the cloth it lies on. The other side has the same points, but for left and right.
        const at = s > 0 ? p.on : nearest(P, -P[p.on * 3], P[p.on * 3 + 1], P[p.on * 3 + 2])
        for (let k = 0; k < 4; k++) out.bone.push(coat.bone[at * 4 + k]), out.hold.push(coat.hold[at * 4 + k])
      }
    for (let i = 1; i < line.length; i++)
      for (const j of [0, 2, 4]) {
        const [a, b, c, d] = [(i - 1) * 6 + j, (i - 1) * 6 + j + 1, i * 6 + j + 1, i * 6 + j].map((v) => base + v)
        out.index.push(a, c, b, a, d, c)
      }
  }
  return out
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
function gear(body, kit, joint, { up }, only = () => true) {
  const f = new Fitting(), m = new T.Matrix4(), { P, rest, eye, n, index } = surface(body)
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
    PIECES[piece](f, { ...kit, covered: warm(kit) || (kit.fit !== 'skirt' && reach(kit) > 0.62) })
    for (let i = start; i < f.pos.length; i += 3) f.pos[i] += Math.sign(f.pos[i]) * x
  }
  if (only('boots')) sided('boots', 'foot')
  if (only('skis')) sided('skis', 'foot')
  if (only('poles')) sided('poles', 'pole')
  const head = [0, eyeY / eyes + up, -middle]
  const hat = only('head') ? kit.head : ''
  if (hat === 'helmet' || hat === 'visor') move([0, 1.622, 0], head, size), PIECES.helmet(f, kit), hat === 'visor' && PIECES.visor(f, kit)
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
      f.on('head', () => f.pane(1.63, w + over, 2.12, 0.015, '#1b2129', { deep: d + over, back: 0.007, turn: Math.PI }))
    }
  }
  if (kit.back !== 'none' && only('back')) move([0, 1.24, 0.13], [0, joint.neck[1] - 0.2, spine + ({ puffer: 0.05, vest: 0.05, none: 0.01, tee: 0.017, jumper: 0.024 }[kit.cut] ?? 0.03) + (kit.cut === 'none' ? 0 : 0.04 * max(0, kit.topRoom || 0))]), PIECES[kit.back](f, kit)
  f.at.identity()
  return f
}

// ---- For the designer: on the skeleton of the body itself ----
/** Clothes and gear as one mesh for `body.skeleton`: `aRest` and `aWear` tell suit.js what to paint. `only(name)` leaves things out. */
export function sew(body, kit, only) {
  const stand = standing(body), joint = joints(body, stand), pieces = cloth(body, kit, only), f = gear(body, kit, joint, stand, only)
  const position = [], normal = [], colour = [], rest = [], wear = [], bone = [], hold = [], index = []
  for (const g of pieces) {
    const base = position.length / 3
    for (const v of g.index) index.push(base + v)
    const more = (a, b) => { for (const v of b) a.push(v) }
    more(position, g.position), more(normal, g.normal), more(rest, g.rest), more(wear, g.wear), more(bone, g.bone), more(hold, g.hold)
    for (let i = 0; i < g.position.length; i++) colour.push(1)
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
    wear.push(0, f.kind[i])
    bone.push(A, B, 0, 0)
    hold.push(Math.round((1 - w) * 255), 255 - Math.round((1 - w) * 255), 0, 0)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
  g.setAttribute('aRest', new T.Float32BufferAttribute(rest, 3))
  g.setAttribute('aWear', new T.Float32BufferAttribute(wear, 2))
  g.setAttribute('skinIndex', new T.Uint8BufferAttribute(bone, 4))
  g.setAttribute('skinWeight', new T.Uint8BufferAttribute(hold, 4, true))
  g.setIndex(index)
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
  const stand = standing(body), joint = joints(body, stand), { kit } = look, s = surface(body), pieces = cloth(body, kit), f = gear(body, kit, joint, stand)
  const roles = body.kit.bones.map(({ name }) => role(name)), soft = body.kit.soft.map(({ a, b, t = 0.5 }) => [a, b, t]), many = roles.length
  const rest = new Array(f.pos.length).fill(0), wear = f.kind.flatMap(() => [0, 0]), p = new T.Vector3(), q = new T.Vector3(), o = new T.Vector3(), k = new T.Color()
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
  for (const g of pieces) {
    const base = start()
    f.parts.push([f.index.length, 1])
    for (const v of g.index) f.index.push(base + v)
    for (let i = 0; i < g.position.length / 3; i++) put(g.position, g.normal, i, g.bone, g.hold, i, [1, 1, 1]), rest.push(g.rest[i * 3], g.rest[i * 3 + 1], g.rest[i * 3 + 2]), wear.push(g.wear[i * 2], g.wear[i * 2 + 1])
  }
  // Of the body only what the clothes leave open: the head, and the underlayers where there is nothing over them.
  const { rest: R, limb, part } = s, arm = (i) => part[i] === 1 || part[i] === 3, tint = (c) => k.set(c).toArray(), thermal = kit.under === 'thermals'
  const cuff = sleeve(kit), end = kit.fit === 'skirt' ? 0 : reach(kit), long = { long: 1, short: 0.2, bare: 0.01 }[kit.sleeves], tight = { long: 1, knee: 0.55, bare: 0.14 }[kit.tights]
  const shown = (i) => {
    const y = R[i * 3 + 1]
    if (arm(i)) return limb[i * 3] < 0.95 ? kit.cut === 'none' || limb[i * 3] > cuff - 0.095 : kit.hands === 'none'
    if (y > 1.4) return true
    if (limb[i * 3 + 1] > 0.92) return false
    return y > 0.9 ? kit.cut === 'none' : kit.fit === 'none' || limb[i * 3 + 1] > end - 0.05
  }
  const { face } = look, blood = 0.4 * (2 * face.rosy - 1), skin = tint(face.skin).map((v, i) => v * (1 + blood * [0.03, -0.24, -0.29][i])), shirt = tint(kit.base), tights = tint(kit.leggings), white = tint('#e9e6e0'), iris = tint(face.eyes), lips = tint(face.lips || '#b0665a')
  // A bikini is the piece that was cut for this body, see below. The skin right under it has its colour, in case it shows through.
  const swim = !thermal && !!body.clothes, worn = swim && body.worn, dipped = swim && tint(kit.base), trim = swim && tint(kit.baseTrim)
  const paint = (i) => {
    const [x, y, z] = [R[i * 3], R[i * 3 + 1], R[i * 3 + 2]]
    if (s.eye[i]) return z > 0.128 ? iris : white
    if (y > 1.4 && !arm(i)) return abs(y - 1.523) < 0.006 && z > 0.13 && abs(x) < 0.022 ? skin.map((v, c) => mix(v, lips[c], 0.7)) : skin
    if (thermal) return arm(i) ? (limb[i * 3] < long ? shirt : skin) : y > 0.96 ? shirt : limb[i * 3 + 1] < tight ? tights : skin
    return swim && !arm(i) && [worn.top, worn.bottom].some((piece) => piece && inside(body.kit, worn, piece, i) > 0.006) ? dipped : skin
  }
  const index = s.skin, seen = new Map(), base = start()
  f.parts.push([f.index.length, 1])
  for (let i = 0; i < index.length; i += 3) {
    const t = [index[i], index[i + 1], index[i + 2]]
    if (!t.some(shown)) continue
    for (const v of t) {
      if (!seen.has(v)) {
        seen.set(v, base + seen.size)
        put(s.P, s.N, v, s.bone, s.hold, v, paint(v))
        rest.push(0, 0, 0), wear.push(0, 0)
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
    f.parts.push([f.index.length, 1])
    for (let i = 0; i < all.length; i += 3) {
      if ((made.piece.getX(all[i]) > 1 ? kit.fit : kit.cut) !== 'none') continue
      for (const v of [all[i], all[i + 1], all[i + 2]]) {
        if (!map.has(v)) {
          map.set(v, from + map.size)
          put(P, way, v, made.skin.array ?? made.skin, made.weight.array ?? made.weight, v, made.rim[v] ? trim : dipped)
          rest.push(0, 0, 0), wear.push(0, 0)
        }
        f.index.push(map.get(v))
      }
    }
    // The strings would get lost at that size. They are laid on as bands, a little wider than they are, to be seen from behind the skier.
    const g = body.clothes.geometry, { position: at, normal: up, skinIndex, skinWeight } = g.attributes, mid = [], A = new T.Vector3(), B = new T.Vector3(), side = new T.Vector3()
    for (const { name, samples } of g.userData.made.strings) {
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
          rest.push(0, 0, 0), wear.push(0, 0)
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
    f.parts.push([f.index.length, 1])
    for (let i = 0; i < end; i += 3) {
      const t = [H[i], H[i + 1], H[i + 2]]
      if (t.some((v) => top(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]))) continue
      for (const v of t) {
        if (!map.has(v)) {
          map.set(v, from + map.size)
          const down = Math.round(255 * smooth(neck + 0.03, neck - 0.06, P[v * 3 + 1]))
          put(P, N, v, [head, chest, 0, 0], [255 - down, down, 0, 0], 0, colour)
          rest.push(0, 0, 0), wear.push(0, 0)
        }
        f.index.push(map.get(v))
      }
    }
  }
  const g = f.geometry(), n = f.kind.length, list = (name) => g.attributes[name].array
  return { joints: joint, tall: body.tall + stand.up, position: list('position'), normal: list('normal'), aPaint: list('aPaint'), aBones: Uint8Array.from(f.bones), aWeight: Uint8Array.from(f.weight, (w) => Math.round(w * 255)), aRest: Float32Array.from(rest), aWear: Float32Array.from(wear), index: n > 65535 ? Uint32Array.from(f.index) : Uint16Array.from(f.index) }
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
  set('position', 3), set('normal', 4, true), set('aPaint', 4, true), set('aBones', 2), set('aWeight', 1, true), set('aRest', 3), set('aWear', 2)
  g.setIndex(new T.BufferAttribute(d.index, 1))
  return g
}

/** Leaves out what the clothes hide of the body, its underlayers and its hair, so that nothing pokes through. Without `kit` all of it is back. */
export function tuck(body, kit) {
  const { kit: K } = body, J = (k) => body.joints[K.boneAt[k]]
  const wrist = J('LeftHand'), elbow = J('LeftForeArm'), dir = wrist.clone().sub(elbow), long = dir.lengthSq(), arm = J('LeftArm'), first = elbow.clone().sub(arm), l1 = first.lengthSq(), v = new T.Vector3()
  const cuff = kit && sleeve(kit), end = kit && reach(kit) - (kit.fit === 'skirt' ? 0.02 : 0), knee = J('LeftLeg').y, hip = J('LeftUpLeg').y, neck = J('Neck').y - 0.012, foot = J('LeftFoot').y, waist = J('Spine').y
  const hidden = (X, y, z) => {
    const x = abs(X), out = v.set(x, y, z).sub(arm).dot(first) / l1, along = v.set(x, y, z).sub(elbow).dot(dir) / long
    // How far it is from the middle of the arm: hips can be further out than the shoulders.
    const beside = along > 0 ? v.set(x, y, z).sub(elbow).addScaledVector(dir, -along).length() : v.set(x, y, z).sub(arm).addScaledVector(first, -max(0, out)).length()
    if (x > arm.x * 0.85 && out > -0.35 && beside < (along > 0.9 ? 0.2 : 0.105)) {
      if (x > arm.x + 0.05 && along > 0.99) return kit.hands !== 'none' && along > 1.03
      return kit.cut !== 'none' && (along > 0 ? 0.5 + 0.5 * along : 0.5 * out) < (cuff > 0.9 ? 1 : cuff - 0.05)
    }
    if (y > neck) return false
    if (y > waist - 0.02) return kit.cut !== 'none'
    const t = y > knee ? (0.5 * (hip - y)) / (hip - knee) : 0.5 + (0.5 * (knee - y)) / (knee - foot)
    return y < foot + 0.09 || (kit.fit !== 'none' && t < end - 0.05) || (warm(kit) && t > below(kit) + 0.04)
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
}
