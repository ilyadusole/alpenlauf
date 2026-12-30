// Muscles that get shorter get thicker, and lift the skin over them. How far each one lifts it was found from real
// muscles by tools/build-muscles.mjs and is part of body.bin. How short they are follows from how the joints are bent,
// and a movement can tense them on top of that. It is worked out where the skin is drawn, so it costs next to nothing.
//
// There are fourteen groups on either side. A point of the skin keeps the three that lift it most.
import * as T from 'three'
import { DEPTH } from './fold.js'

const { min, max, hypot, atan2, sqrt, round, acos, asin } = Math
const clamp = (x, a, b) => min(b, max(a, x))
/** The muscles that have a slider, from -1 to 1, on top of `muscle` for all of them. */
export const MUSCLES = ['pecs', 'delts', 'traps', 'back', 'abs', 'glutes', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'calves']
/** The groups, by the slider each belongs to: the forearm in front (palm side) and behind, and calf and shin, are two each. */
export const GROUPS = ['biceps', 'triceps', 'forearms', 'forearms', 'quads', 'hamstrings', 'calves', 'calves', 'pecs', 'delts', 'back', 'traps', 'abs', 'glutes']
const MANY = GROUPS.length
/** The names of the attributes on a geometry. Each has a group, how far it lifts the skin there, and how steep that is, two ways. */
export const FLEX = ['aFlexA', 'aFlexB', 'aFlexC']
const MOST = 0.05, STEEP = 2, WHICH = 256 // what 1 stands for in them: metres, and metres for each metre. A group is a whole number of these.
// A line that no skin that a muscle lifts faces along, to measure steepness from.
const LINE = [0.38, -0.925, 0]
const VARS = `#include <common>
attribute vec4 ${FLEX.join(', ')};
uniform float uFlex[${MANY * 2}];
vec3 pulled(vec4 f) { return f.yzw * uFlex[int(f.x * ${(32767 / WHICH).toFixed(5)} + 0.5) * 2 + (position.x > 0.0 ? 0 : 1)]; }`

/** What all bodies share. `stored` holds the lifts of the left half, one group after the other. */
export function lifted(kit, stored, unit) {
  const n = kit.total, left = kit.count - kit.half, t = kit.lods[0].array, R = kit.rest.array, best = new Float32Array(n * 9), which = new Uint8Array(n * 3), up = new Float32Array(n * 3), across1 = new Float32Array(n * 6)
  // Which way the skin faces, and two directions along it.
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = R[b] - R[a], uy = R[b + 1] - R[a + 1], uz = R[b + 2] - R[a + 2], vx = R[c] - R[a], vy = R[c + 1] - R[a + 1], vz = R[c + 2] - R[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const k of [a, b, c]) (up[k] += x), (up[k + 1] += y), (up[k + 2] += z)
  }
  for (let i = 0; i < n; i++) across1.set(across(up[i * 3], up[i * 3 + 1], up[i * 3 + 2], R[i * 3]).flat(), i * 6)
  const h = new Float32Array(n), sum = new Float32Array(n), many = new Uint8Array(n), rise = new Float32Array(n * 3), size = new Float32Array(n)
  for (let g = 0; g < MANY && stored; g++) {
    for (let i = 0; i < kit.count; i++) h[i] = stored[(i < kit.half ? i : i - left) + g * kit.half] * unit
    for (const { from, ends } of kit.rounds) for (let k = 0, i = from; k < ends.length; k += 2, i++) h[i] = (h[ends[k]] + h[ends[k + 1]]) / 2
    // Only triangles that it lifts matter. The fine mesh is a curve again after a little evening out.
    const some = []
    for (let i = 0; i < t.length; i += 3) if (h[t[i]] || h[t[i + 1]] || h[t[i + 2]]) some.push(t[i], t[i + 1], t[i + 2])
    for (let round = 0; round < 4; round++) {
      sum.fill(0), many.fill(0)
      for (let i = 0; i < some.length; i += 3) {
        const a = some[i], b = some[i + 1], c = some[i + 2], all = h[a] + h[b] + h[c]
        ;(sum[a] += all - h[a]), (sum[b] += all - h[b]), (sum[c] += all - h[c]), (many[a] += 2), (many[b] += 2), (many[c] += 2)
      }
      for (let i = 0; i < n; i++) if (many[i]) h[i] = (h[i] + sum[i] / many[i]) / 2
    }
    // How it rises over each triangle, and then around each point.
    rise.fill(0), size.fill(0)
    for (let i = 0; i < some.length; i += 3) {
      const a = some[i], b = some[i + 1], c = some[i + 2], ex = R[b * 3] - R[a * 3], ey = R[b * 3 + 1] - R[a * 3 + 1], ez = R[b * 3 + 2] - R[a * 3 + 2], fx = R[c * 3] - R[a * 3], fy = R[c * 3 + 1] - R[a * 3 + 1], fz = R[c * 3 + 2] - R[a * 3 + 2]
      const area = hypot(ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx), ee = ex * ex + ey * ey + ez * ez, ff = fx * fx + fy * fy + fz * fz, ef = ex * fx + ey * fy + ez * fz
      if (area < 1e-12) continue
      const p = h[b] - h[a], q = h[c] - h[a], s = (p * ff - q * ef) / area, r = (q * ee - p * ef) / area, x = ex * s + fx * r, y = ey * s + fy * r, z = ez * s + fz * r
      for (const v of [a, b, c]) (size[v] += area), (rise[v * 3] += x), (rise[v * 3 + 1] += y), (rise[v * 3 + 2] += z)
    }
    for (let i = 0; i < n; i++) if (h[i] > 2e-5 && size[i]) {
      const d = i * 3, o = i * 6, k = [0, 1, 2].find((k) => h[i] > best[i * 9 + k * 3])
      if (k === undefined) continue
      best.copyWithin(i * 9 + k * 3 + 3, i * 9 + k * 3, i * 9 + 6)
      which.copyWithin(i * 3 + k + 1, i * 3 + k, i * 3 + 2)
      which[i * 3 + k] = g
      best.set([h[i], (rise[d] * across1[o] + rise[d + 1] * across1[o + 1] + rise[d + 2] * across1[o + 2]) / size[i], (rise[d] * across1[o + 3] + rise[d + 1] * across1[o + 4] + rise[d + 2] * across1[o + 5]) / size[i]], i * 9 + k * 3)
    }
  }
  return packed(which, best, n)
}
// Three groups for each of `n` points, and for each of those how far and how steep, as attributes.
function packed(which, best, n) {
  return Object.fromEntries(FLEX.map((name, k) => {
    const a = new Int16Array(n * 4)
    for (let i = 0; i < n; i++) {
      const b = i * 9 + k * 3
      a[i * 4] = which[i * 3 + k] * WHICH
      a[i * 4 + 1] = round(clamp(best[b] / MOST, -1, 1) * 32767)
      a[i * 4 + 2] = round(clamp(best[b + 1] / STEEP, -1, 1) * 32767)
      a[i * 4 + 3] = round(clamp(best[b + 2] / STEEP, -1, 1) * 32767)
    }
    return [name, new T.BufferAttribute(a, 4, true)]
  }))
}
/** How far the groups lift point `i` of a geometry, in metres for a pull of 1: `[group, metres]` for each of three. */
export const lifts = (attributes, i) => FLEX.map((k) => [round(attributes[k].array[i * 4] / WHICH), attributes[k].getY(i) * MOST])
// Two directions along a surface that faces (x, y, z), on this side of the body.
function across(x, y, z, side) {
  const l = 1 / hypot(x, y, z), n = [x * l, y * l, z * l], a = [side > 0 ? LINE[0] : -LINE[0], LINE[1], 0]
  const u = [a[1] * n[2], -a[0] * n[2], a[0] * n[1] - a[1] * n[0]], m = 1 / (hypot(...u) || 1)
  for (let k = 0; k < 3; k++) u[k] *= m
  return [u, [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]]
}

/** The same for points that each are a mean of some of the skin's: `from` and `share` hold six for each. */
export function blended(flex, from, share, n) {
  const best = new Float32Array(n * 9), which = new Uint8Array(n * 3), sum = new Float32Array(MANY * 3), arrays = FLEX.map((k) => flex[k].array)
  for (let i = 0; i < n; i++) {
    const seen = new Set()
    for (let k = i * 6; k < i * 6 + 6; k++) if (share[k]) for (const a of arrays) {
      const o = from[k] * 4, g = a[o] / WHICH
      if (!a[o + 1]) continue
      if (!seen.has(g)) seen.add(g), sum.fill(0, g * 3, g * 3 + 3)
      ;(sum[g * 3] += (a[o + 1] / 32767) * MOST * share[k]), (sum[g * 3 + 1] += (a[o + 2] / 32767) * STEEP * share[k]), (sum[g * 3 + 2] += (a[o + 3] / 32767) * STEEP * share[k])
    }
    ;[...seen].sort((a, b) => sum[b * 3] - sum[a * 3]).slice(0, 3).forEach((g, k) => ((which[i * 3 + k] = g), best.set(sum.subarray(g * 3, g * 3 + 3), i * 9 + k * 3)))
  }
  return packed(which, best, n)
}

/** An attribute for a mesh whose points do not all face out of the body, such as cloth with an inside: which way that is. */
export const along = 'aOut'
/** Adds it to the vertex shader of a material. `pulls` is the uniform that `pull` fills in, and `out` the attribute that says which way is out. */
export function flexing(material, pulls, out = 'normal') {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.onBeforeCompile = function (s, ...rest) {
    before.call(this, s, ...rest)
    s.uniforms.uFlex = pulls
    const own = out !== 'normal'
    s.vertexShader = s.vertexShader.replace('#include <common>', own ? VARS + `\nattribute vec3 ${out};` : VARS)
      .replace('#include <beginnormal_vertex>', own ? '#include <beginnormal_vertex>' : `#include <beginnormal_vertex>
{
  vec3 pull = (pulled(aFlexA) + pulled(aFlexB) + pulled(aFlexC)) * ${STEEP.toFixed(1)};
  vec3 u = cross(vec3(position.x > 0.0 ? ${LINE[0]} : -${LINE[0]}, ${LINE[1]}, 0.0), objectNormal);
  u /= max(length(u), 1e-4);
  objectNormal = normalize(objectNormal - u * pull.y - cross(objectNormal, u) * pull.z);
}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += ${out} * (pulled(aFlexA).x + pulled(aFlexB).x + pulled(aFlexC).x) * ${MOST};`)
  }
  material.customProgramCacheKey = () => key + ' flex ' + out
  return material
}
/** Lets a mesh that already folds (see fold.js) flex as well: what is seen, its shadow, and `getVertexPosition`. */
export function flexes(mesh, pulls) {
  for (const m of [mesh.material, ...DEPTH.map((k) => mesh[k])]) flexing(m, pulls)
  const before = mesh.applyBoneTransform
  mesh.applyBoneTransform = function (i, target) {
    const { attributes } = this.geometry, { normal } = attributes
    if (attributes.aFlexA) {
      // As lifts() has it, but this runs thousands of times for each picture.
      const side = target.x > 0 ? 0 : 1
      let by = 0
      for (const k of FLEX) {
        const a = attributes[k].array
        if (a[i * 4 + 1]) by += (a[i * 4 + 1] / 32767) * MOST * pulls.value[round(a[i * 4] / WHICH) * 2 + side]
      }
      if (by) (target.x += normal.getX(i) * by), (target.y += normal.getY(i) * by), (target.z += normal.getZ(i) * by)
    }
    return before.call(this, i, target)
  }
}

// ---- How short the muscles are ----
const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), d = new T.Vector3(), HELD = 0.25
/** The pulls of a body: a number for each of GROUPS, first on the left and then on the right. */
export const pulls = () => ({ value: new Float32Array(MANY * 2) })
/**
 * Fills in `body.pulls` from how the bones are turned. 0 is a muscle as long as on someone who stands with the arms
 * hanging; 1 is one that is much thicker. `body.strain` tenses arms and legs, 0 to 1, whatever their joints do: with an
 * arm the muscles around its shoulder, with a leg the buttock, and with both arms the stomach.
 */
export function pull(body) {
  const { bone, joints, kit, strain, brawny } = body, J = (n) => joints[kit.boneAt[n]], out = body.pulls.value, S = strain.toArray()
  // The angle between two parts that meet at a joint, with the second one turned by its bone.
  const bend = (x, y, z) => a.copy(J(y)).sub(J(x)).angleTo(b.copy(J(z)).sub(J(y)).applyQuaternion(bone[y].quaternion))
  // A muscle that is shorter by a part of its length is thicker by the root of that, for it holds as much as before.
  const thick = (short) => 2 * (1 / sqrt(1 - clamp(short, -0.2, 0.45)) - 1)
  // How far the trunk bends forward.
  const bow = ['Spine', 'Spine1', 'Spine2'].reduce((s, n) => s + 2 * asin(clamp(bone[n].quaternion.x, -1, 1)), 0)
  ;['Left', 'Right'].forEach((s, k) => {
    const set = (g, short) => (out[g * 2 + k] = thick(short) * brawny[GROUPS[g]])
    const elbow = bend(s + 'Arm', s + 'ForeArm', s + 'Hand') - HELD, hand = c.copy(J(s + 'HandMiddle1')).sub(J(s + 'Hand')), back = d.copy(J(s + 'HandIndex1')).sub(J(s + 'Hand')).cross(b.copy(J(s + 'HandPinky1')).sub(J(s + 'Hand'))).multiplyScalar(k ? -1 : 1).normalize()
    const long = hand.length(), wrist = -asin(clamp(b.copy(hand).applyQuaternion(bone[s + 'Hand'].quaternion).dot(back) / long, -1, 1)), fist = min(1, (2 * acos(min(1, Math.abs(bone[s + 'HandMiddle2'].quaternion.w)))) / 1.4)
    set(0, 0.18 * elbow + 0.15 * S[k])
    set(1, -0.1 * elbow + 0.15 * S[k])
    set(2, 0.05 * elbow + 0.1 * fist + 0.12 * wrist + 0.1 * S[k])
    set(3, 0.08 * elbow + 0.05 * fist - 0.12 * wrist + 0.1 * S[k])
    const knee = bend(s + 'UpLeg', s + 'Leg', s + 'Foot') - 0.08, way = b.set(0, -1, 0).applyQuaternion(bone[s + 'UpLeg'].quaternion), hip = clamp(atan2(way.z, -way.y), -0.4, 2)
    const shin = c.copy(J(s + 'Foot')).sub(J(s + 'Leg')), foot = d.copy(J(s + 'ToeBase')).sub(J(s + 'Foot')), point = shin.angleTo(foot) - shin.angleTo(b.copy(foot).applyQuaternion(bone[s + 'Foot'].quaternion)), T0 = S[k + 2]
    set(4, -0.06 * knee + 0.2 * T0)
    set(5, 0.09 * knee - 0.1 * hip + 0.12 * T0)
    set(6, 0.17 * point + 0.03 * knee + 0.06 * T0)
    set(7, -0.2 * point + 0.1 * T0)
    // Where the upper arm points, as the chest sees it: how far up, ahead, and out to its side.
    const arm = c.copy(J(s + 'ForeArm')).sub(J(s + 'Arm')).normalize().applyQuaternion(bone[s + 'Arm'].quaternion).applyQuaternion(bone[s + 'Shoulder'].quaternion), up = acos(clamp(-arm.y, -1, 1)) - 0.2, ahead = arm.z, aside = k ? -arm.x : arm.x
    set(8, 0.16 * ahead - 0.1 * (aside - 0.2) - 0.05 * max(0, up - 1.2) + 0.2 * S[k])
    set(9, 0.12 * up + 0.12 * S[k])
    set(10, -0.05 * up - 0.12 * ahead + 0.16 * S[k])
    set(11, 0.09 * max(0, up) + 0.12 * S[k])
    set(12, 0.16 * bow + 0.2 * min(S[0], S[1]))
    set(13, -0.1 * hip + 0.22 * T0)
  })
}
