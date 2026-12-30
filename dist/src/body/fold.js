// Bones alone leave a gap where a bent thigh meets the belly: each side of the fold only turns with its own bone.
// Here the skin of the hip is laid out once for a leg bent to a right angle, and spans the fold as living skin
// does: straight from the belly to the thigh. What that adds comes in little by little while the leg bends.
import * as T from 'three'

const { min, max, hypot, atan2, exp } = Math
export const ease = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x))
const CALM = 25, FLAT = 3 // rounds of evening out how the skin faces, and where it is, deep in the fold
const PUSH = 0.033, SOFT = 0.4
// Where the curve leaves the belly and where it lands on the thigh: heights from the joint, on the average figure.
const TOP = 0.06, END = -0.15
// How much flatter the front of the thigh gets next to the hip, where nothing pulls its muscles tight any more.
const FLATTER = 0.24
const DEEP = 2.2, EVEN = 25 // how far a leg bends with the knee at the chest

/** How much of it shows when a leg is bent forward by `angle`: 0 standing, 1 at a right angle. Further on, thigh and belly press together. */
export const filled = (angle) => (angle <= 0 ? 0 : min(1, 1 - Math.cos(angle)) * (1 - 0.6 * ease(1.65, 2.4, angle)))
/** And how much of the crease that this leaves. */
export const creased = (angle) => 0.35 * ease(0.8, 1.6, angle) + 0.65 * ease(1.5, 2.2, angle)

/** How far the skin at the side of the hip is evened out, for a knee pulled up to the chest. */
export const tucked = (angle) => ease(1.6, DEEP, angle)

// The skin of the left hip that takes part, on the average figure, and what each bone does to it.
function plan(kit) {
  const R = kit.rest.array, hip = kit.joints[kit.boneAt.LeftUpLeg], list = [], share = new Float32Array(kit.half), known = new Set()
  const skin = (i) => kit.part[i] !== 1 && kit.part[i] !== 3 && !kit.eye[i]
  // How far round the leg from the front: outwards is positive.
  const round = (i) => atan2(R[i * 3] - hip.x, R[i * 3 + 2] - hip.z), high = (i) => R[i * 3 + 1] - hip.y
  const rows = [TOP, END].map((y) => Array.from({ length: kit.half }, (_, i) => i).filter((i) => skin(i) && Math.abs(high(i) - y) < 0.02 && R[i * 3] > 0.02))
  const along = [], ends = [[], []], soft = [], less = new Float32Array(kit.half), inner = new Float32Array(kit.half), press = new Float32Array(kit.half)
  for (let i = 0; i < kit.half; i++) {
    const y = high(i), a = round(i), t = (TOP - y) / (TOP - END)
    less[i] = skin(i) ? ease(0.5, 1.1, a) * (1 - ease(2, 2.7, a)) * ease(-0.12, -0.03, y) * (1 - ease(0.03, 0.075, y)) : 0
    press[i] = skin(i) ? FLATTER * ease(-0.29, -0.09, y) * (1 - ease(0.02, 0.105, y)) * ease(0.03, 0.08, R[i * 3]) * ease(0, 0.04, R[i * 3 + 2] - hip.z) : 0
    if (max(less[i], press[i]) > 0.001) soft.push(i), known.add(i), kit.near[i].forEach((j) => known.add(j))
    if (!skin(i) || ((t < 0 || t > 1) && press[i] < 0.001)) continue
    share[i] = t < 0 || t > 1 ? 0 : ease(-0.55, 0.05, a) * (1 - ease(1.15, 1.9, a)) * ease(0.04, 0.4, t) * (1 - ease(0.5, 1, t))
    // Next to the middle, thigh and belly would go through each other.
    const deep = hypot((R[i * 3] - 0.06) / 0.06, (R[i * 3 + 1] - 0.845) / 0.07)
    inner[i] = deep < 1 ? (1 - deep * deep) * ease(0.04, 0.09, R[i * 3 + 2]) * (1 - ease(0.875, 0.915, R[i * 3 + 1])) : 0
    if (max(share[i], inner[i], press[i]) < 0.001) continue
    list.push(i), along.push(t), known.add(i), kit.near[i].forEach((j) => known.add(j))
    // Its column begins and ends at a mean of the skin around there.
    rows.forEach((row, k) => {
      if (share[i] < 0.001) return ends[k].push([])
      const mean = row.map((j) => [j, exp(-(((round(j) - a) / 0.16) ** 2) - ((high(j) - (k ? END : TOP)) / 0.008) ** 2)]).filter(([, w]) => w > 0.001), sum = mean.reduce((s, [, w]) => s + w, 0)
      ends[k].push(mean.map(([j, w]) => [j * 3, w / sum]))
      mean.forEach(([j]) => known.add(j))
    })
  }
  // Only triangles that touch it matter for the way it faces.
  const faces = [], t = kit.coarse
  for (let i = 0; i < t.length; i += 3) if ([0, 1, 2].some((k) => t[i + k] < kit.half && max(share[t[i + k]], less[t[i + k]], inner[t[i + k]], press[t[i + k]]) > 0.001)) for (let k = 0; k < 3; k++) faces.push(t[i + k]), known.add(t[i + k])
  const kind = [...kit.bones, ...kit.soft].map(({ name }) => (/^Left(UpLeg|Leg|Foot|Toe|Thigh)/.test(name) ? 1 : name === 'LeftFold' ? 2 : name === 'LeftSeat' ? 3 : 0))
  return { list, share, along, ends, soft, less, inner, press, seen: share.map((s, i) => max(s, inner[i], 4 * press[i])), faces, known: [...known], kind }
}

/**
 * What to add to the skin at rest, for p and n of a body with these joints. `move` is for where it is and `turn` for
 * the way it faces, once the hip is filled in; `tuck` and `tuckTurn` are the same for a thigh pulled right up.
 */
export function fold(kit, p, n, joints, { aFold: move, aFoldTurn: turn, aTuck: tuck, aTuckTurn: tuckTurn }) {
  const { list, share, along, ends, soft, less, inner, press, seen, faces, known, kind } = (kit.hip ??= plan(kit)), J = joints[kit.boneAt.LeftUpLeg], SI = kit.skinIndex.array, SW = kit.skinWeight.array
  const at = (kit.laid ??= new Float32Array(kit.count * 3)), up = (kit.faced ??= new Float32Array(kit.count * 3)), M = new Map()
  // The skin as the bones leave it when the leg is bent by `angle`, with this much of `move`. In the plane of the
  // bend a bone turns y and z: the leg by the angle, the fold by half of that and a little forward (see soft.js).
  const bend = (angle, much) => {
    const c1 = Math.cos(angle), s1 = Math.sin(angle), c2 = Math.cos(angle / 2), s2 = Math.sin(angle / 2)
    const cos = [1, c1, c2, 0.52 + 0.48 * c1], sin = [0, s1, s2, 0.48 * s1], out = (PUSH * min(1.2, 1 - c1)) / hypot(s2, 1 + c2)
    for (const i of known) {
      let c = 0, s = 0, f = 0
      for (let k = i * 4; k < i * 4 + 4; k++) if (SW[k]) {
        const w = SW[k] / 255, b = kind[SI[k]]
        ;(c += cos[b] * w), (s += sin[b] * w)
        if (b === 2) f += w
      }
      M.set(i, [c, s])
      const y = p[i * 3 + 1] + move[i * 3 + 1] * much - J.y, z = p[i * 3 + 2] + move[i * 3 + 2] * much - J.z
      at[i * 3] = p[i * 3] + move[i * 3] * much
      at[i * 3 + 1] = c * y + s * z + f * out * s2
      at[i * 3 + 2] = c * z - s * y + f * out * (1 + c2)
    }
  }
  const left = kit.count - kit.half
  // How far the front of the thigh goes in, and that for the leg as it is bent now.
  const flat = (i) => press[i] * min(0, J.z - p[i * 3 + 2])
  const flatten = (some, much) => {
    for (const i of some) if (press[i]) {
      const [c, s] = M.get(i), d = flat(i) * much
      ;(at[i * 3 + 1] += s * d), (at[i * 3 + 2] += c * d)
    }
  }
  // What was done to the points of `some` since they were at `from`, taken back to how the body stands: the bones turn it again.
  const store = (some, from, share, much, move, turn, before, far = 1, extra = 0) => {
    for (const i of known) up[i * 3] = up[i * 3 + 1] = up[i * 3 + 2] = 0
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i] * 3, b = faces[i + 1] * 3, c = faces[i + 2] * 3, ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2]
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
      for (const v of [a, b, c]) (up[v] += x), (up[v + 1] += y), (up[v + 2] += z)
    }
    // Deep in the fold neighbours can face opposite ways, which would show as dark lines. There they agree on one.
    for (const i of known) {
      const l = 1 / (hypot(up[i * 3], up[i * 3 + 1], up[i * 3 + 2]) || 1)
      for (let c = 0; c < 3; c++) up[i * 3 + c] *= l
    }
    for (let round = 0; round < CALM; round++)
      for (const i of some) {
        if (!inner[i]) continue
        const near = kit.near[i], h = min(1, inner[i] * 1.6) * 0.9
        for (let c = 0; c < 3; c++) {
          let sum = 0
          for (const j of near) sum += up[j * 3 + c]
          up[i * 3 + c] += (sum / near.length - up[i * 3 + c]) * h
        }
      }
    some.forEach((i, k) => {
      const [c, s] = M.get(i), d = 1 / (c * c + s * s), back = (y, z) => [(c * y - s * z) * d, (s * y + c * z) * d]
      const [y, z] = back(at[i * 3 + 1] - from[k][1], at[i * 3 + 2] - from[k][2]), [ny, nz] = back(up[i * 3 + 1], up[i * 3 + 2]), l = 1 / (hypot(up[i * 3], ny, nz) || 1), e = min(1, share[i] * 4)
      const d3 = extra && flat(i) * extra, m = [at[i * 3] - from[k][0], y, z - d3].map((v) => v * far), r = [up[i * 3], ny, nz].map((v, a) => (v * l - n[i * 3 + a] - before[i * 3 + a] * much) * e)
      m[2] += d3
      move.set(m, i * 3), turn.set(r, i * 3)
      if (i >= kit.middle) (m[0] *= -1), (r[0] *= -1), move.set(m, (i + left) * 3), turn.set(r, (i + left) * 3)
    })
    for (const { from, ends } of kit.rounds) for (let k = 0, i = from * 3; k < ends.length; k += 2, i += 3) for (let c = 0; c < 3; c++) {
      move[i + c] = (move[ends[k] * 3 + c] + move[ends[k + 1] * 3 + c]) / 2
      turn[i + c] = (turn[ends[k] * 3 + c] + turn[ends[k + 1] * 3 + c]) / 2
    }
  }
  const now = (some) => some.map((i) => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]])
  for (const a of [move, turn, tuck, tuckTurn]) a.fill(0)

  // Sitting. A column leaves the belly downwards and runs forward on to the thigh, in one curve.
  bend(Math.PI / 2, 0)
  let from = now(list)
  flatten(list, 1)
  const mean = (some) => some.reduce((s, [j, w]) => ((s[0] += at[j + 1] * w), (s[1] += at[j + 2] * w), s), [0, 0])
  const target = list.map((i, k) => {
    const [ay, az] = mean(ends[0][k]), [by, bz] = mean(ends[1][k]), t = along[k], u = 1 - t, down = SOFT * hypot(by - ay, bz - az), on = TOP - END
    const p0 = u * u * (1 + 2 * t), p1 = t * t * (3 - 2 * t), t0 = t * u * u * down, t1 = t * t * u * on
    return [ay * p0 + by * p1 - t0, az * p0 + bz * p1 - t1]
  })
  list.forEach((i, k) => {
    at[i * 3 + 1] += (target[k][0] - at[i * 3 + 1]) * share[i]
    at[i * 3 + 2] += (target[k][1] - at[i * 3 + 2]) * share[i]
  })
  for (let round = 0; round < FLAT; round++)
    for (const i of list) {
      if (!inner[i]) continue
      const near = kit.near[i], h = inner[i] * 0.8
      for (let c = 0; c < 3; c++) {
        let sum = 0, count = 0
        for (const j of near) (sum += at[j * 3 + c]), count++
        at[i * 3 + c] += (sum / count - at[i * 3 + c]) * h
      }
    }
  store(list, from, seen, 0, move, turn, turn)

  // The knee at the chest. At the side of the hip the skin bunches up where the crease ends: it is evened out.
  // The light falls as on the even skin. The shape itself only goes a little of the way, to keep the outline of the hip.
  const much = filled(DEEP)
  bend(DEEP, much)
  from = now(soft)
  flatten(soft, 1 - much)
  for (let round = 0; round < EVEN; round++)
    for (const i of soft) {
      const near = kit.near[i], h = less[i] * 0.7
      for (let c = 0; c < 3; c++) {
        let sum = 0, count = 0
        for (const j of near) (sum += at[j * 3 + c]), count++
        at[i * 3 + c] += (sum / count - at[i * 3 + c]) * h
      }
    }
  store(soft, from, less.map((s, i) => max(s, press[i])), much, tuck, tuckTurn, turn, 0.15, 1 - much)
}

/** The names of its attributes on a geometry. */
export const FOLDS = ['aFold', 'aFoldTurn', 'aTuck', 'aTuckTurn']
const VARS = '#include <common>\nattribute vec3 aFold, aFoldTurn, aTuck, aTuckTurn;\nuniform vec4 uFold;\nuniform vec3 uRaise;\nvec2 folded() { return position.y > uRaise.z ? vec2(position.x > 0.0 ? uRaise.x : uRaise.y, 0.0) : position.x > 0.0 ? uFold.xz : uFold.yw; }'
/**
 * Adds it to the vertex shader of a material: `amount` is a uniform: how far the left and the right hip are filled in, and how far they are evened out.
 * Its `raise` is another: how far the left and the right shoulder are raised (see raise.js), and the height above which that counts.
 */
export function folding(material, amount) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.onBeforeCompile = function (s, ...rest) {
    before.call(this, s, ...rest)
    s.uniforms.uFold = amount
    s.uniforms.uRaise = amount.raise
    s.vertexShader = s.vertexShader.replace('#include <common>', VARS)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(objectNormal + mat2x3(aFoldTurn, aTuckTurn) * folded());')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += mat2x3(aFold, aTuck) * folded();')
  }
  material.customProgramCacheKey = () => key + ' fold 2'
  return material
}

/** The materials that draw a mesh's shadow. */
export const DEPTH = ['customDepthMaterial', 'customDistanceMaterial']
/** Lets a skinned mesh fold: what is seen, its shadow, and `getVertexPosition` for rays and measurements. */
export function folds(mesh, amount) {
  folding(mesh.material, amount)
  mesh.customDepthMaterial = folding(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), amount)
  mesh.customDistanceMaterial = folding(new T.MeshDistanceMaterial(), amount)
  mesh.applyBoneTransform = function (i, target) {
    const { aFold, aTuck } = this.geometry.attributes, { x, y, z, w } = amount.value, r = amount.raise.value, high = target.y > r.z, k = high ? (target.x > 0 ? r.x : r.y) : target.x > 0 ? x : y, l = high ? 0 : target.x > 0 ? z : w
    if (aFold && (k || l)) {
      const a = aFold.array, b = aTuck.array, o = i * 3
      ;(target.x += a[o] * k + b[o] * l), (target.y += a[o + 1] * k + b[o + 1] * l), (target.z += a[o + 2] * k + b[o + 2] * l)
    }
    if (!this.held) return T.SkinnedMesh.prototype.applyBoneTransform.call(this, i, target)
    const { array: B } = this.geometry.attributes.skinIndex, { array: W } = this.geometry.attributes.skinWeight, m = this.held, unit = W instanceof Uint8Array ? 1 / 255 : 1, { x: u, y: v, z: q } = target
    let a = 0, b = 0, d = 0
    for (let n = i * 4; n < i * 4 + 4; n++) {
      const by = W[n] * unit, o = B[n] * 16
      if (by) (a += by * (m[o] * u + m[o + 4] * v + m[o + 8] * q + m[o + 12])), (b += by * (m[o + 1] * u + m[o + 5] * v + m[o + 9] * q + m[o + 13])), (d += by * (m[o + 2] * u + m[o + 6] * v + m[o + 10] * q + m[o + 14]))
    }
    return target.set(a, b, d)
  }
}
const all = new T.Matrix4()
/** Until letGo(), where points of this mesh are is worked out from how its bones are at this moment, which is several times faster. */
export function hold(mesh) {
  const { bones, boneInverses } = mesh.skeleton, held = (mesh.holds ??= new Float32Array(bones.length * 16))
  bones.forEach((b, k) => all.multiplyMatrices(mesh.bindMatrixInverse, b.matrixWorld).multiply(boneInverses[k]).toArray(held, k * 16))
  mesh.held = held
}
export const letGo = (mesh) => (mesh.held = null)
