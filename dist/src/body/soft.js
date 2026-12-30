// What makes a body look alive between its bones: soft parts that lag behind and settle, breathing, and
// hair that swings. Each soft part and each piece of hair is a weight on a spring. It is carried along by
// one or two bones, and what moves it is how these speed up, slow down and tilt.
import * as T from 'three'
import { busty } from './bust.js'

const { PI, max, min, hypot, ceil, sin, abs } = Math
const clamp = (x, a, b) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x))

// The parts of the body. What a slider fills out is what is soft, so its shape says which skin moves with it.
// `beat` is how often it would swing in a second, `give` how far it gives (1: as if nothing held it),
// `most` where it stops, in metres, and `breath` how far breathing in moves it.
export const PARTS = [
  { name: 'Chest', shape: 'bust+', from: ['Spine1', 'Spine2', 0.55], pair: true, beat: 3.7, damp: 0.24, most: 0.022, breath: [0, 0.0018, 0.0022], give: (s) => mix(0.08 + 0.35 * max(0, s.weight), clamp(0.42 + 0.3 * s.bust + 0.18 * s.weight, 0.12, 0.9) * (s.bustGel > 0 ? 1 - 0.7 * s.bustGel : 1 - 0.35 * s.bustGel) * (1 - 0.3 * s.bustSkin), busty(s.bust)) - 0.08 * s.muscle },
  { name: 'Belly', shape: 'belly+', from: ['Hips', 'Spine', 0.35], beat: 3.3, damp: 0.24, most: 0.03, breath: [0, 0, 0.0035], give: (s) => 0.14 + 0.5 * s.weight + 0.35 * s.belly - 0.15 * s.muscle },
  { name: 'Seat', shape: 'seat+', from: ['Hips', 'UpLeg', 0.48], pair: true, beat: 4.4, damp: 0.22, most: 0.026, whole: [0.03, 0.65], give: (s) => (mix(0.36, 0.24, s.frame) + 0.3 * s.weight + 0.25 * s.fatSeat - 0.15 * s.glutes - 0.12 * s.muscle) * (s.seatGel > 0 ? 1 - 0.6 * s.seatGel : 1 - 0.35 * s.seatGel) * (1 - 0.3 * s.seatSkin) },
  { name: 'Thigh', shape: 'thigh+', from: ['UpLeg', 'Leg', 0], pair: true, beat: 5.2, damp: 0.26, most: 0.015, give: (s) => mix(0.26, 0.16, s.frame) + 0.35 * s.weight + 0.2 * s.thigh - 0.1 * s.muscle },
]

/** A vertex can hold on to four bones: of `by` (a Map of bone to weight) the strongest, as [bone, 0 to 255], 255 in all. */
export function strongest(by) {
  // The fifth bone's hold is taken off the others, so none lets go all at once from one vertex to the next.
  const list = [...by].sort((a, b) => b[1] - a[1]), fifth = 0.98 * (list[4]?.[1] ?? 0), top = list.slice(0, 4).map(([b, w]) => [b, w - fifth])
  const all = top.reduce((s, [, w]) => s + w, 0)
  for (const t of top) t[1] = Math.round((t[1] / all) * 255)
  top[0][1] += 255 - top.reduce((s, [, w]) => s + w, 0)
  return top
}

/**
 * On top of the shoulder the source lets the arm hold skin almost up to the neck, which rises when the arm hangs down.
 * There it stays with the collarbone, and next to the neck with the chest. The arm only takes what lies over its joint and beyond.
 */
export function shoulders(kit) {
  const S = kit.skinIndex.array, W = kit.skinWeight.array, R = kit.rest.array, off = new T.Vector3(), z = new T.Vector3(0, 0, 1)
  for (const side of ['Left', 'Right']) {
    const [arm, blade, elbow] = ['Arm', 'Shoulder', 'ForeArm'].map((n) => kit.boneAt[side + n]), chest = kit.boneAt.Spine2, at = kit.joints[arm]
    const along = kit.joints[elbow].clone().sub(at).normalize(), over = z.clone().cross(along).multiplyScalar(side === 'Left' ? 1 : -1)
    for (let v = 0; v < kit.count; v++) {
      off.fromArray(R, v * 3).sub(at)
      const far = off.dot(along)
      if (far > 0.07 || off.length() > 0.3) continue
      const by = new Map()
      for (let k = v * 4; k < v * 4 + 4; k++) if (W[k]) by.set(S[k], (by.get(S[k]) ?? 0) + W[k])
      const inner = abs(R[v * 3]) - abs(at.x), has = by.get(arm) ?? 0, most = 255 * min(smooth(-0.11, -0.02, inner), 1 - smooth(-0.08, 0.05, max(off.y, off.dot(over))) * (1 - smooth(-0.1, 0.06, far)))
      if (has <= most) continue
      by.set(arm, most)
      const out = smooth(-0.14, -0.05, inner)
      for (const [b, w] of [[blade, out], [chest, 1 - out]]) by.set(b, (by.get(b) ?? 0) + (has - most) * w)
      const top = strongest(by)
      for (let k = 0; k < 4; k++) (S[v * 4 + k] = top[k]?.[0] ?? 0), (W[v * 4 + k] = top[k]?.[1] ?? 0)
    }
  }
}

/** Hands part of the skin's weights to the soft parts. Returns them; their bones come after the body's own. */
export function softParts(kit) {
  const S = kit.skinIndex.array, W = kit.skinWeight.array, R = kit.rest.array, left = kit.count - kit.half, parts = []
  for (const p of PARTS) {
    const { index, move } = kit.shapes[p.shape], size = Array.from(index, (_, k) => hypot(move[k * 3], move[k * 3 + 1], move[k * 3 + 2])), most = max(...size.filter((_, k) => index[k] < kit.half))
    // All of a breast and all of a buttock moves, less towards where it is held, and not only the end of it.
    const [from, to] = p.whole ?? [0.08, 0.95], share = p.name === 'Chest' ? kit.busts.female.hold : Array.from(index, (i, k) => [i, smooth(from, to, size[k] / most)])
    for (const side of p.pair ? ['Left', 'Right'] : ['']) {
      const [a, b] = p.from.map((n) => kit.boneAt[/Leg/.test(n) ? side + n : n]), node = kit.bones.length + parts.length, list = [], sum = [0, 0, 0, 0]
      share.forEach(([i, part]) => {
        if (i >= kit.half) return
        // The upper seat blends into the pelvis. Letting it rotate with the thigh
        // pulls the waist down on both sides of the spine when sitting.
        const hold = p.name === 'Seat' ? 1 - smooth(0.855, 0.96, R[i * 3 + 1]) : 1
        const w = hold * part * (p.pair ? smooth(0, 0.03, R[i * 3]) : 1), twin = i >= kit.middle ? i + left : -1
        for (const v of p.pair ? [side === 'Left' ? i : twin] : [i, twin]) if (v >= 0 && w > 0.01) list.push([v, w])
      })
      for (const [v, w] of list) {
        for (let k = 0; k < 3; k++) sum[k] += R[v * 3 + k] * w
        sum[3] += w
        // The bones that carry this part give up a share of the skin, and the soft part takes it.
        const by = new Map()
        let taken = 0
        for (let k = v * 4; k < v * 4 + 4; k++) {
          const share = S[k] === a || S[k] === b ? W[k] * w : 0
          taken += share
          if (W[k] - share > 0) by.set(S[k], (by.get(S[k]) || 0) + W[k] - share)
        }
        by.set(node, taken)
        const top = strongest(by)
        for (let k = 0; k < 4; k++) (S[v * 4 + k] = top[k]?.[0] ?? 0), (W[v * 4 + k] = top[k]?.[1] ?? 0)
      }
      parts.push({ ...p, name: side + p.name, a, b, t: p.from[2], at: new T.Vector3(...sum.slice(0, 3)).divideScalar(sum[3]) })
    }
  }
  // In front of the hip the skin is held half by the pelvis and half by the leg. The mean of the two would sink towards
  // the joint when the leg bends: a notch below the waist. A bone that turns half as far keeps it at its distance.
  for (const side of ['Left', 'Right']) {
    const [a, b] = ['Hips', side + 'UpLeg'].map((n) => kit.boneAt[n]), thigh = kit.bones.length + parts.findIndex((p) => p.name === side + 'Thigh'), node = kit.bones.length + parts.length
    for (let v = 0; v < kit.count; v++) {
      const by = new Map()
      for (let k = v * 4; k < v * 4 + 4; k++) if (W[k]) by.set(S[k], W[k])
      const trunk = by.get(a) ?? 0, leg = (by.get(b) ?? 0) + (by.get(thigh) ?? 0), take = min(trunk, leg) * smooth(-0.05, 0.03, R[v * 3 + 2]) * smooth(0.045, 0.1, abs(R[v * 3]))
      if (take < 1) continue
      by.set(a, trunk - take)
      for (const n of [b, thigh]) if (by.has(n)) by.set(n, by.get(n) * (1 - take / leg))
      by.set(node, take * 2)
      const top = strongest(by)
      for (let k = 0; k < 4; k++) (S[v * 4 + k] = top[k]?.[0] ?? 0), (W[v * 4 + k] = top[k]?.[1] ?? 0)
    }
    parts.push({ name: side + 'Fold', a, b, half: true })
  }
  return parts
}

const skin = [new T.Matrix4(), new T.Matrix4()], v = new T.Vector3(), n = new T.Vector3(), up = new T.Vector3(), pull = new T.Vector3(), here = new T.Vector3(), lies = new T.Vector3(), out = new T.Vector3()
const turn = [new T.Quaternion(), new T.Quaternion()], joint = new T.Vector3(), scale = new T.Vector3()
const bend = new T.Quaternion(), none = new T.Quaternion(), held = new T.Matrix4(), swung = new T.Matrix4()

/**
 * Weights on springs. Each spring is { bone, a, b, t, at, ... }: `bone` gets the matrix that takes skin from
 * its rest to where bones a and b hold it (t between them), moved by how far the weight is out of place.
 */
export class Springs {
  constructor(body, list) {
    this.body = body
    this.list = list.map((s) => ({ ...s, off: new T.Vector3(), speed: new T.Vector3(), was: new T.Vector3(), pace: new T.Vector3(), push: new T.Vector3(), here: new T.Vector3(), known: 0 }))
  }
  still() {
    for (const s of this.list) s.off.set(0, 0, 0), s.speed.set(0, 0, 0), (s.known = 0)
  }
  /** After the bones are in place. `dt` is the time since the last call, 0 if only the bones were moved. */
  follow(dt, amount, air = 0) {
    const { skeleton } = this.body, size = this.body.getWorldScale(v).y || 1
    for (const s of this.list) {
      const m = s.bone.matrixWorld.elements, A = skin[0].multiplyMatrices(skeleton.bones[s.a].matrixWorld, skeleton.boneInverses[s.a]).elements
      if (s.half) {
        // Turned half as far as b, around the joint of b.
        skin[0].decompose(v, turn[0], scale)
        skin[1].multiplyMatrices(skeleton.bones[s.b].matrixWorld, skeleton.boneInverses[s.b]).decompose(v, turn[1], n)
        joint.setFromMatrixPosition(skeleton.bones[s.b].matrixWorld)
        v.copy(joint).applyMatrix4(held.copy(skin[0]).invert())
        s.bone.matrixWorld.compose(n.set(0, 0, 0), bend.copy(turn[0]).slerp(turn[1], 0.5), scale)
        v.applyMatrix4(s.bone.matrixWorld)
        s.bone.matrixWorld.setPosition(joint.sub(v))
        // What is squeezed between belly and thigh gives way to the front.
        const front = n.set(0, 0, 1).applyQuaternion(turn[0]), far = max(0, 1 - pull.set(0, 0, 1).applyQuaternion(turn[1]).dot(front)) * max(0, Math.sign(pull.dot(up.set(0, 1, 0).applyQuaternion(turn[0]))))
        v.set(0, 0, 1).applyQuaternion(bend).lerp(front, 0.5).normalize().multiplyScalar(min(1.2, far) * 0.033 * size)
        m[12] += v.x
        m[13] += v.y
        m[14] += v.z
        continue
      }
      if (s.t) {
        const B = skin[1].multiplyMatrices(skeleton.bones[s.b].matrixWorld, skeleton.boneInverses[s.b]).elements
        for (let k = 0; k < 16; k++) m[k] = A[k] + (B[k] - A[k]) * s.t
        // Where the back itself would hold it: hair may not go deeper than that, however head and back bend.
        // The more they bend, the more room it needs to get around the bend.
        if (s.out) {
          lies.copy(s.at).applyMatrix4(skin[1])
          s.bend = 0.085 * v.set(A[4], A[5], A[6]).cross(n.set(B[4], B[5], B[6])).length() / (size * size)
        }
      } else for (let k = 0; k < 16; k++) m[k] = A[k]
      if (s.fixed) continue
      here.copy(s.at).applyMatrix4(s.bone.matrixWorld)
      s.here.copy(here)
      up.set(m[4], m[5], m[6]).normalize()
      if (s.out) out.fromArray(s.out).transformDirection(s.bone.matrixWorld)
      if (dt > 0) this.#step(s, min(dt, 0.1), size, m)
      // Hair keeps its length, and each piece turns the way it hangs from the one above.
      const top = s.above === undefined ? null : this.list[s.above]
      if (top) {
        const root = v.copy(top.fixed ? s.root : top.at).applyMatrix4(top.fixed ? s.bone.matrixWorld : held.fromArray(top.held)), length = n.copy(here).sub(root).length()
        const hang = pull.copy(here).add(s.off).sub(root)
        if (!top.fixed) hang.sub(top.off)
        const long = hang.length()
        if (long > 1e-6 && length > 1e-6) {
          hang.multiplyScalar(length / long)
          s.off.copy(root).add(hang).sub(here)
          if (!top.fixed) s.off.add(top.off)
          this.#keep(s, size)
          s.held = s.held ?? new Float32Array(16)
          s.held.set(m)
          bend.setFromUnitVectors(n.multiplyScalar(1 / length), hang.multiplyScalar(1 / length))
          if (amount !== 1) bend.slerp(none, 1 - min(1, amount))
          swung.makeRotationFromQuaternion(bend).multiply(held.makeTranslation(-here.x, -here.y, -here.z).multiply(s.bone.matrixWorld))
          s.bone.matrixWorld.copy(swung)
          m[12] += here.x
          m[13] += here.y
          m[14] += here.z
        }
      }
      m[12] += s.off.x * amount
      m[13] += s.off.y * amount
      m[14] += s.off.z * amount
      if (s.breath) {
        n.fromArray(s.breath).multiplyScalar(air).transformDirection(s.bone.matrixWorld).multiplyScalar(hypot(...s.breath) * air * size)
        m[12] += n.x
        m[13] += n.y
        m[14] += n.z
      }
    }
  }
  #step(s, dt, size, m) {
    v.copy(here).sub(s.was).divideScalar(dt)
    s.was.copy(here)
    // A body that was put somewhere else is not thrown there.
    const jump = n.copy(v).sub(s.pace).length()
    if (s.known < 2 || jump > 12 * size) s.push.set(0, 0, 0), s.known++
    else s.push.lerp(n.divideScalar(dt), 1 - Math.exp(-dt * 45)).clampLength(0, 45 * size)
    s.pace.copy(v)
    // Its own weight counts only as far as the body leans: standing, it already hangs as it should.
    pull.copy(up)
    pull.y -= 1
    pull.multiplyScalar(9.8 * size).sub(s.push).multiplyScalar(s.give)
    const steps = ceil(dt * 120), h = dt / steps, k = (2 * PI * s.beat) ** 2, c = 2 * s.damp * Math.sqrt(k), most = s.most * size
    for (let i = 0; i < steps; i++) {
      // The further out, the harder it is held.
      const far = s.off.length() / most, hold = k * (1 + far * far), along = s.stiff ? s.off.dot(up) * k * s.stiff : 0
      v.copy(pull).addScaledVector(s.off, -hold).addScaledVector(s.speed, -c).addScaledVector(up, -along)
      s.speed.addScaledVector(v, h)
      s.off.addScaledVector(s.speed, h)
      if (far > 1.5) s.off.multiplyScalar((most * 1.5) / s.off.length()), s.speed.multiplyScalar(0.6)
      this.#keep(s, size)
    }
  }
  // Hair cannot go into the head or the back.
  #keep(s, size) {
    if (!s.out) return
    const into = min(s.off.dot(out), s.t > 0.01 ? v.copy(here).add(s.off).sub(lies).dot(out) - s.bend * size : 0) + s.room * size
    if (into < 0) s.off.addScaledVector(out, -into), s.speed.addScaledVector(out, -min(0, s.speed.dot(out)))
  }
}
