// Bones and muscles that keep under the skin when a joint bends far.
//
// Skin that turns half with a thigh and half with the pelvis gets flatter where they meet, and the seat bone would come
// out of a deep squat; so would ribs and other ends elsewhere. In a living body everything there gives way a little.
// tools/build-sinks.mjs works out how far, once, for the deepest poses made here. It comes in as the joint gets there.
import * as T from 'three'

const { min, max, acos, abs, asin, atan2 } = Math
/** The bends that press something against the skin. Those in pairs come first on the left, then on the right; `Hips` is the further of both. */
export const BENDS = ['LeftHip', 'RightHip', 'LeftKnee', 'RightKnee', 'LeftArm', 'RightArm', 'LeftElbow', 'RightElbow', 'Hips', 'Back']
const FIRST = 0.35 // the part of the way after which it begins
export const UNIT = 0.03 // metres: the furthest that anything gives way

const v = new T.Vector3(), turned = (q) => 2 * acos(min(1, abs(q.w)))
/** How far each of BENDS is bent, as an angle, into `out`. */
export function angles({ bone, joints, kit }, out = []) {
  const J = (n) => joints[kit.boneAt[n]]
  ;['Left', 'Right'].forEach((s, k) => {
    v.set(0, -1, 0).applyQuaternion(bone[s + 'UpLeg'].quaternion)
    out[k] = max(0, atan2(v.z, -v.y))
    out[2 + k] = turned(bone[s + 'Leg'].quaternion)
    // From hanging down.
    v.copy(J(s + 'ForeArm')).sub(J(s + 'Arm')).normalize().applyQuaternion(bone[s + 'Arm'].quaternion).applyQuaternion(bone[s + 'Shoulder'].quaternion)
    out[4 + k] = acos(min(1, max(-1, -v.y)))
    out[6 + k] = turned(bone[s + 'ForeArm'].quaternion)
  })
  out[8] = max(out[0], out[1])
  out[9] = max(0, ['Spine', 'Spine1', 'Spine2', 'Neck'].reduce((s, n) => s + 2 * asin(min(1, max(-1, bone[n].quaternion.x))), 0))
  return out
}
export const sunk = () => ({ value: new Float32Array(BENDS.length) })
/** Fills in how much of it shows: 0 to 1 for each of BENDS. `full` are the angles it was worked out for. */
export function sink(body, full, { value }) {
  angles(body, value)
  for (let i = 0; i < value.length; i++) {
    const x = min(1, max(0, (value[i] / (full[i] || 1) - FIRST) / (1 - FIRST)))
    value[i] = x * x * (3 - 2 * x)
  }
}

/** The attribute for `total` points, of which the last `right` mirror those from `from` on: which way each gives way, and with which bend. */
export function sinks({ head, numbers, bytes }, total, right, from) {
  const a = new Int8Array(total * 4), { at, many } = head.sink ?? { many: 0 }, which = many ? numbers(at, many) : [], rest = at + many * 3
  for (let k = 0; k < many; k++) {
    const i = which[k], [x, y, z, bend] = [0, 1, 2, 3].map((c) => (bytes[rest + c * many + k] << 24) >> 24)
    a.set([x, y, z, bend], i * 4)
    if (i >= from) a.set([-x, y, z, bend < 8 ? bend + 1 : bend], (i - from + total - right) * 4)
  }
  return new T.BufferAttribute(a, 4, true)
}
/** Adds it to the vertex shader of a material. */
export function sinking(material, amount) {
  const before = material.onBeforeCompile
  material.onBeforeCompile = function (s, ...rest) {
    before.call(this, s, ...rest)
    s.uniforms.uSink = amount
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aSink;\nuniform float uSink[${BENDS.length}];`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += aSink.xyz * ${UNIT.toFixed(4)} * uSink[int(aSink.w * 127.0 + 0.5)];`)
  }
  return material
}
/** The same for `getVertexPosition`. */
export function sinkable(mesh, amount) {
  const { aSink } = mesh.geometry.attributes, before = mesh.applyBoneTransform
  mesh.applyBoneTransform = function (i, target) {
    const much = amount.value[Math.round(aSink.getW(i) * 127)] * UNIT
    if (much) for (let c = 0; c < 3; c++) target.setComponent(c, target.getComponent(c) + aSink.getComponent(i, c) * much)
    return before.call(this, i, target)
  }
}
