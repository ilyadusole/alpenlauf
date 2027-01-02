// Bones alone leave a step where a raised arm meets the shoulder: on one side of it the skin stays with the collarbone, on the other it goes
// up with the arm. Here the skin around the joint is laid out once for an arm held out to the side, and evened out as one sheet that goes from
// the neck over the shoulder on to the arm. What that adds comes in while the arm goes up. It travels in the attributes of fold.js, which
// have nothing else to do that high up.
import * as T from 'three'
import { ease } from './fold.js'

const { min, max, abs, hypot, acos, PI } = Math
// The pose: how far the arm is out, how far it is turned around itself, and how far the shoulder goes up with it, in degrees.
const OUT = 89, TWIST = 84, LIFT = 20, D = PI / 180
const FULL = 0.011, DEEP = 0.05 // how much higher the muscle between neck and shoulder stands, and how far down that shows, in metres
const ROUNDS = 36, KEEP = 0.2 // how often it is evened out, and how much of that is kept where it would take something off

const STEPS = 24, place = (k) => 0.45 + (k / STEPS) * 1.75 // places on the way from the inner end of the collarbone, at 0, to the joint of the arm, at 1, and on

const v = new T.Vector3(), w = new T.Vector3(), Z = new T.Vector3(0, 0, 1), Y = new T.Vector3(0, 1, 0), DOWN = new T.Vector3(0, -1, 0)
/** How much of it shows on either side, 0 to 1: for an arm that goes up at the side, and not for one that points forward. */
export function raised({ bone, joints, kit }, side) {
  const J = (n) => joints[kit.boneAt[side + n]]
  v.copy(J('ForeArm')).sub(J('Arm')).normalize().applyQuaternion(bone[side + 'Arm'].quaternion).applyQuaternion(bone[side + 'Shoulder'].quaternion)
  return ease(0.55, 1.5, acos(max(-1, min(1, -v.y)))) * ease(0.25, 0.85, side === 'Left' ? v.x : -v.x)
}

// The skin of the left shoulder that takes part, on the average figure.
function plan(kit) {
  const R = kit.rest.array, J = (n) => kit.joints[kit.boneAt[n]], at = J('LeftArm'), along = J('LeftForeArm').clone().sub(at).normalize(), over = Z.clone().cross(along)
  const share = new Float32Array(kit.half), list = [], known = new Set(), faces = [], t = kit.coarse
  for (let i = 0; i < kit.half; i++) {
    if (kit.part[i] > 1 || kit.eye[i]) continue // trunk and arms
    v.fromArray(R, i * 3).sub(at)
    const far = v.dot(along), up = v.dot(over)
    // From beside the neck to the middle of the upper arm, and not under the arm.
    const [x, y] = [R[i * 3], R[i * 3 + 1]], high = y - at.y
    share[i] = max(ease(0.055, 0.09, x) * (1 - ease(0.07, 0.15, far)) * ease(-0.055, 0, up) * (1 - ease(0.13, 0.18, hypot(up, far))), ease(0.03, 0.055, x) * (1 - ease(0.1, 0.14, x)) * ease(0.02, 0.06, high) * (1 - ease(0.13, 0.17, high)))
    if (share[i] > 0.001) list.push(i), known.add(i), kit.near[i].forEach((j) => known.add(j))
  }
  for (let i = 0; i < t.length; i += 3) if ([0, 1, 2].some((k) => share[t[i + k]] > 0.001)) for (let k = 0; k < 3; k++) faces.push(t[i + k]), known.add(t[i + k])
  return { list, share, faces, known: [...known], arm: new Set([...kit.bones].map(({ name }, i) => (/^Left(Arm|ForeArm|Hand)/.test(name) ? i : -1))), blade: kit.boneAt.LeftShoulder }
}

/** Adds it to `move` and `turn`, which fold() has just filled, for the skin p, n of a body with these joints. */
export function raise(kit, p, n, joints, { aFold: move, aFoldTurn: turn }) {
  const { list, share, faces, known, arm, blade } = (kit.shoulder ??= plan(kit)), J = (name) => joints[kit.boneAt[name]], SI = kit.skinIndex.array, SW = kit.skinWeight.array
  const at = new Float32Array(kit.count * 3), up = new Float32Array(kit.count * 3), sum = new Float32Array(kit.count * 3), turned = new Map()
  const q1 = new T.Quaternion().setFromAxisAngle(Z, LIFT * D), hang = new T.Quaternion().setFromUnitVectors(J('LeftForeArm').clone().sub(J('LeftArm')).normalize(), DOWN)
  const q2 = new T.Quaternion().setFromAxisAngle(Z, OUT * D).multiply(new T.Quaternion().setFromAxisAngle(Y, TWIST * D)).multiply(hang)
  const from = J('LeftShoulder'), joint = J('LeftArm'), there = joint.clone().sub(from).applyQuaternion(q1).add(from), [m1, m2] = [q1, q2].map((q) => new T.Matrix4().makeRotationFromQuaternion(q).elements)
  for (const i of known) {
    let a = 0, b = 0
    for (let k = i * 4; k < i * 4 + 4; k++) if (SW[k]) arm.has(SI[k]) ? (b += SW[k] / 255) : SI[k] === blade && (a += SW[k] / 255)
    // The bones that hold it, as one matrix. Only its own place is turned; how it is turned is what brings a change back.
    const M = new T.Matrix3(), e = M.elements
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) e[c * 3 + r] = m1[c * 4 + r] * a + m2[c * 4 + r] * b + (c === r ? 1 - a - b : 0)
    turned.set(i, M)
    v.fromArray(p, i * 3)
    const s = v.clone().sub(from).applyQuaternion(q1).add(from), t = v.clone().sub(joint).applyQuaternion(q2).add(there)
    v.multiplyScalar(1 - a - b).addScaledVector(s, a).addScaledVector(t, b).toArray(at, i * 3)
  }
  const face = () => {
    for (const i of known) up[i * 3] = up[i * 3 + 1] = up[i * 3 + 2] = 0
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i] * 3, b = faces[i + 1] * 3, c = faces[i + 2] * 3, ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2]
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
      for (const k of [a, b, c]) (up[k] += x), (up[k + 1] += y), (up[k + 2] += z)
    }
    for (const i of known) {
      const l = 1 / (hypot(up[i * 3], up[i * 3 + 1], up[i * 3 + 2]) || 1)
      for (let c = 0; c < 3; c++) up[i * 3 + c] *= l
    }
  }
  const even = (A, rounds, much) => {
    for (let round = 0; round < rounds; round++) {
      for (const i of list) for (let c = 0; c < 3; c++) {
        let s = 0
        for (const j of kit.near[i]) s += A[j * 3 + c]
        sum[i * 3 + c] = s / kit.near[i].length
      }
      for (const i of list) for (let c = 0; c < 3; c++) A[i * 3 + c] += (sum[i * 3 + c] - A[i * 3 + c]) * much * share[i]
    }
  }
  face()
  const was = at.slice(), add = new Float32Array(at.length)
  even(at, ROUNDS, 0.7)
  // It fills hollows, and skin that is crowded at the joint slides apart. Where evening out takes off the round of a muscle, most of that stays.
  for (const i of list) {
    const o = i * 3, d = (at[o] - was[o]) * up[o] + (at[o + 1] - was[o + 1]) * up[o + 1] + (at[o + 2] - was[o + 2]) * up[o + 2], h = (d > 0 ? d : d * KEEP)
    for (let c = 0; c < 3; c++) add[o + c] = at[o + c] - was[o + c] + up[o + c] * (h - d)
  }
  even(add, 3, 0.6)
  // The ridge over the shoulder: how high the skin is at each place on the way to the arm. That becomes one even line, a little fuller near the neck.
  const span = there.x - from.x, way = (o) => (was[o] + add[o] - from.x) / span, high = (o) => was[o + 1] + add[o + 1], below = joints[kit.boneAt.Neck].y + 0.02
  const tops = Array.from({ length: STEPS + 1 }, (_, k) => {
    let all = 0, sum = 0, top = -9
    const near = list.filter((i) => abs(way(i * 3) - place(k)) < 0.1 && high(i * 3) < below)
    for (const i of near) top = max(top, high(i * 3))
    for (const i of near) { const s = Math.exp((high(i * 3) - top) / 0.002); (all += s), (sum += s * high(i * 3)) }
    return all ? sum / all : null
  })
  for (let k = 1; k <= STEPS; k++) tops[k] ??= tops[k - 1]
  for (let k = STEPS - 1; k >= 0; k--) tops[k] ??= tops[k + 1]
  let line = tops.slice()
  for (let round = 0; round < 60; round++) line = line.map((h, k) => (k && k < STEPS ? (line[k - 1] + 2 * h + line[k + 1]) / 4 : h))
  for (const i of list) {
    const o = i * 3, u = way(o), k = min(STEPS - 0.01, max(0, ((u - place(0)) / (place(STEPS) - place(0))) * STEPS)), at = (A) => A[k | 0] + (A[(k | 0) + 1] - A[k | 0]) * (k % 1), top = at(tops)
    add[o + 1] += ((at(line) - top) * ease(0.45, 0.6, u) + FULL * ease(-0.2, 0.25, u) * (1 - ease(0.15, 1.5, u))) * min(1, share[i] * 1.6) * Math.exp(-(((top - high(o)) / DEEP) ** 2))
  }
  even(add, 1, 0.4)
  for (const i of known) for (let c = i * 3; c < i * 3 + 3; c++) at[c] = was[c] + add[c]
  face()
  const left = kit.count - kit.half
  for (const i of list) {
    const o = i * 3, M = turned.get(i).invert(), e = min(1, share[i] * 3)
    v.fromArray(add, o).applyMatrix3(M), w.fromArray(up, o).applyMatrix3(M).normalize()
    const m = [v.x, v.y, v.z], r = [w.x, w.y, w.z].map((x, c) => (x - n[o + c]) * e)
    move.set(m, o), turn.set(r, o)
    if (i >= kit.middle) (m[0] *= -1), (r[0] *= -1), move.set(m, (i + left) * 3), turn.set(r, (i + left) * 3)
  }
  for (const { from, ends } of kit.rounds) for (let k = 0, i = from * 3; k < ends.length; k += 2, i += 3) {
    const a = ends[k], b = ends[k + 1]
    if (p[i + 1] > joint.y - 0.4) for (let c = 0; c < 3; c++) (move[i + c] = (move[a * 3 + c] + move[b * 3 + c]) / 2), (turn[i + c] = (turn[a * 3 + c] + turn[b * 3 + c]) / 2)
  }
}
