// The skeleton inside a body, and the skin fading away in front of it.
//
// bones.bin holds real bones, laid into the average figure by tools/build-bones.mjs. A body of another build moves
// them along: its joints take the limbs, and the skin of the same body without fat or muscle takes ribs, hips and skull.
// So bones grow with height and shoulders, and not with weight. What would still come through the skin is held under it.
import * as T from 'three'
import { open } from './data.js'
import { folding } from './fold.js'
import { flexing } from './flex.js'
import { sinks, sinking, sinkable } from './sink.js'

const { min, max, sqrt, abs, exp } = Math
const SOFT = 0.03 // metres: how rounded the bend between two grips is
const UNDER = 0.004, REACH = 0.05 // how deep bones stay under the skin, and how close it must be to matter
const KNEECAP = 0.6, SINK = 0.05 // how much of the bend of the knee it turns, and how far it sinks in, in metres
const KINDS = [['#efe3c8', '#8d6b4a'], ['#cfd9d6', '#6f8587'], ['#fbf7ea', '#a88f6c']] // bone, cartilage and teeth: in the open, and in hollows

const flip = ([x, y, z]) => [-x, y, z]
// Solves A x = b for several b at once. Both are changed.
function solve(A, b) {
  const n = A.length
  for (let i = 0; i < n; i++) {
    let p = i
    for (let r = i + 1; r < n; r++) if (abs(A[r][i]) > abs(A[p][i])) p = r
    ;[A[i], A[p]] = [A[p], A[i]]
    ;[b[i], b[p]] = [b[p], b[i]]
    for (let r = 0; r < n; r++) {
      const f = r === i ? 0 : A[r][i] / A[i][i]
      if (!f) continue
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]
      for (let c = 0; c < b[r].length; c++) b[r][c] -= f * b[i][c]
    }
  }
  return b.map((row, i) => row.map((v) => v / A[i][i]))
}
const far = (a, b, soft) => sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 + soft * soft)
const system = (at, soft) => {
  const n = at.length
  return Array.from({ length: n + 4 }, (_, i) => Array.from({ length: n + 4 }, (_, j) => (i < n && j < n ? far(at[i], at[j], soft) : i >= n && j >= n ? 0 : [1, ...at[min(i, j)]][max(i, j) - n])))
}
/** A smooth bend of space that takes each point of `from` to the same one of `to`. */
export function smoothly(from, to, soft = SOFT) {
  const w = solve(system(from, soft), [...to.map((p) => [...p]), ...Array.from({ length: 4 }, () => [0, 0, 0])]), n = from.length
  return (p) => [0, 1, 2].map((c) => from.reduce((s, q, i) => s + w[i][c] * far(p, q, soft), w[n][c] + p[0] * w[n + 1][c] + p[1] * w[n + 2][c] + p[2] * w[n + 3][c]))
}

/** For each of `n` points on the average figure the nearest skin, or -1 if none is close. */
function nearest(kit, at, n) {
  const R = kit.rest.array, cells = new Map(), key = (x, y, z) => `${x},${y},${z}`, cell = (v) => Math.floor(v / REACH), over = new Int32Array(n).fill(-1)
  for (let i = 0; i < kit.count; i++) if (!kit.eye[i]) {
    const k = key(cell(R[i * 3]), cell(R[i * 3 + 1]), cell(R[i * 3 + 2]))
    cells.get(k)?.push(i) ?? cells.set(k, [i])
  }
  for (let i = 0; i < n; i++) {
    const p = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]], [a, b, c] = p.map(cell)
    let best = REACH * REACH
    for (let x = a - 1; x <= a + 1; x++) for (let y = b - 1; y <= b + 1; y++) for (let z = c - 1; z <= c + 1; z++) for (const j of cells.get(key(x, y, z)) ?? []) {
      const d = (R[j * 3] - p[0]) ** 2 + (R[j * 3 + 1] - p[1]) ** 2 + (R[j * 3 + 2] - p[2]) ** 2
      if (d < best) (best = d), (over[i] = j)
    }
  }
  return over
}

/** What all skeletons share. `kit` is what loadBodies() gives. */
export class Bones {
  constructor(buffer, kit) {
    const data = open(buffer), { head, bytes, numbers } = data, n = head.vertices, left = n - head.middle, total = (this.total = n + left)
    this.kit = kit
    this.stored = n
    this.left = left
    const v = numbers(head.at, n * 3), at = (this.at = Float32Array.from({ length: n * 3 }, (_, i) => v[Math.floor(i / 3) + (i % 3) * n] * head.unit)), h = numbers(head.her, n * 3)
    this.her = Float32Array.from({ length: n * 3 }, (_, i) => h[Math.floor(i / 3) + (i % 3) * n] * head.unit) // how a woman's bones differ
    // The right half is the reflection of the left one. Its triangles turn the other way.
    const t = numbers(head.index, head.triangles), more = head.triangles - head.middleTriangles, index = new Uint16Array(head.triangles + more)
    index.set(t)
    for (let i = 0; i < more; i += 3) for (let k = 0; k < 3; k++) index[head.triangles + i + k] = t[head.middleTriangles + i + [0, 2, 1][k]] + left
    this.index = new T.BufferAttribute(index, 1)
    const signed = new Int8Array(bytes.buffer, bytes.byteOffset + head.normal, n * 3), normal = new Int8Array(total * 3), colour = new Uint8Array(total * 3), hold = new Uint8Array(total * 4), much = new Uint8Array(total * 4)
    const cap = kit.bones.length, other = (b) => (b >= cap ? cap + 1 : kit.boneAt[kit.bones[b].name.replace('Left', 'Right')]), shades = KINDS.map((k) => k.map((c) => new T.Color(c))), mixed = new T.Color()
    for (let i = 0; i < total; i++) {
      const j = i < n ? i : i - left, right = i >= n
      for (let c = 0; c < 3; c++) normal[i * 3 + c] = signed[j + c * n] * (right && !c ? -1 : 1)
      const [a, b, w] = [0, 1, 2].map((k) => bytes[head.hold + j + k * n])
      hold.set([right ? other(a) : a, right ? other(b) : b, 0, 0], i * 4)
      much.set([255 - w, w, 0, 0], i * 4)
      // Hollows are dark and brownish: less light gets there.
      const open = bytes[head.open + j] / 255, [light, dark] = shades[bytes[head.kind + j]]
      mixed.copy(dark).lerp(light, min(1, open * 1.15)).multiplyScalar(0.2 + 0.8 * min(1, open * 1.1))
      colour.set([mixed.r, mixed.g, mixed.b].map((q) => Math.round(q * 255)), i * 3)
    }
    this.normal = new T.BufferAttribute(normal, 3, true)
    this.colour = new T.BufferAttribute(colour, 3, true)
    this.skinIndex = new T.BufferAttribute(hold, 4)
    this.skinWeight = new T.BufferAttribute(much, 4, true)
    this.sink = sinks(data, total, left, n - left)
    this.deepest = head.sink?.angles ?? []
    this.#grips(head.grips)
    this.over = nearest(kit, this.at, n)
  }
  // The points that take the bones along: joints, or the mean of the skin close by.
  #grips(list) {
    const { kit } = this, R = kit.rest.array, bust = new Set(), { index, move } = kit.shapes['bust+']
    index.forEach((i, k) => Math.hypot(move[k * 3], move[k * 3 + 1], move[k * 3 + 2]) > 0.002 && bust.add(i))
    this.grips = []
    for (const [at, by] of list) {
      if (by !== 'skin') {
        const tip = by[0] === '>'
        this.grips.push({ at, tip, joint: kit.boneAt[by.slice(+tip)] })
        continue
      }
      let around = []
      for (let i = 0; i < kit.half; i++) {
        if (kit.eye[i] || kit.part[i] === 1 || kit.part[i] === 3 || (bust.has(i) && at[0] > 0.01)) continue
        around.push([i * 3, Math.hypot(R[i * 3] - at[0], R[i * 3 + 1] - at[1], R[i * 3 + 2] - at[2])])
      }
      around = around.sort((a, b) => a[1] - b[1]).slice(0, 12)
      const near = around[0][1], sum = around.reduce((s, q) => s + (q[1] = exp(-(((q[1] - near) / 0.02) ** 2))), 0)
      this.grips.push({ at, skin: around.map(([i, w]) => [i, w / sum]) })
    }
    // Both sides, so that nothing pulls to the left: [grip, 1 for the left, -1 for the right and 0 for the middle].
    this.both = this.grips.flatMap((g, k) => (g.at[0] > 0.004 ? [[k, 1], [k, -1]] : [[k, 0]]))
    this.points = this.both.map(([k, s]) => (s < 0 ? flip(this.grips[k].at) : [s && this.grips[k].at[0], ...this.grips[k].at.slice(1)]))
    this.flat = Float64Array.from(this.points.flat())
    // What each of them does to the bend, found once, with one moved at a time.
    const m = this.points.length + 4
    this.answers = solve(system(this.points, SOFT), Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => +(i === j))))
  }
  /**
   * How space bends from the average figure to one body: `lean` is its skin without fat and muscle, and `joints` and
   * `tips` are its own. For `follow`.
   */
  bend({ lean, joints, tips }) {
    const { grips, both, answers, kit } = this, m = both.length, R = kit.rest.array, by = new Float32Array(grips.length * 3), bend = new Float64Array((m + 4) * 3)
    grips.forEach((grip, k) => {
      if (grip.skin) for (const [i, w] of grip.skin) for (let c = 0; c < 3; c++) by[k * 3 + c] += (lean[i + c] - R[i + c]) * w
      else (grip.tip ? tips : joints)[grip.joint].clone().sub((grip.tip ? kit.tips : kit.joints)[grip.joint]).toArray(by, k * 3)
    })
    for (let i = 0; i < m + 4; i++) both.forEach(([k, way], j) => {
      const w = answers[i][j]
      bend[i * 3] += w * by[k * 3] * way
      bend[i * 3 + 1] += w * by[k * 3 + 1]
      bend[i * 3 + 2] += w * by[k * 3 + 2]
    })
    return bend
  }
  /** Where a point (u, v, w) of the average figure goes, into `to`. */
  follow(bend, u, v, w, to) {
    const { flat: q } = this, soft = SOFT * SOFT, one = q.length
    let a = u + bend[one] + bend[one + 3] * u + bend[one + 6] * v + bend[one + 9] * w, b = v + bend[one + 1] + bend[one + 4] * u + bend[one + 7] * v + bend[one + 10] * w, c = w + bend[one + 2] + bend[one + 5] * u + bend[one + 8] * v + bend[one + 11] * w
    for (let k = 0; k < one; k += 3) {
      const x = u - q[k], y = v - q[k + 1], z = w - q[k + 2], r = sqrt(x * x + y * y + z * z + soft)
      ;(a += bend[k] * r), (b += bend[k + 1] * r), (c += bend[k + 2] * r)
    }
    ;(to[0] = a), (to[1] = b), (to[2] = c)
  }
  /**
   * The bones of one body, into `out`. `bend` is its own, `skin` and `normal` are its real surface, and `female` goes
   * from 0 to 1. `face` is how the bones of the face differ, as skull() in face.js gives it.
   */
  /** Turns the lower jaw and its teeth, once the bones have their shape. */
  jaw(out, turn) {
    const { stored, left, at } = this, p = new T.Vector3()
    // It is the piece of bone at the chin, and the teeth are the small pieces up to where they meet the upper ones.
    this.lower ??= (() => {
      const to = Int32Array.from({ length: stored }, (_, i) => i), top = (i) => {
        while (to[i] !== i) i = to[i] = to[to[i]]
        return i
      }
      const head = (i) => at[i * 3 + 1] > 1.43 && at[i * 3 + 2] > 0, same = new Map()
      for (let i = 0; i < stored; i++) if (head(i)) {
        const k = [0, 1, 2].map((c) => Math.round(at[i * 3 + c] * 1e5)).join()
        same.has(k) ? (to[top(i)] = top(same.get(k))) : same.set(k, i)
      }
      const t = this.index.array
      for (let i = 0; i < t.length; i += 3) if (t[i] < stored && t[i + 1] < stored && t[i + 2] < stored && head(t[i]) && head(t[i + 1]) && head(t[i + 2])) (to[top(t[i])] = top(t[i + 1])), (to[top(t[i + 1])] = top(t[i + 2]))
      const pieces = new Map()
      for (let i = 0; i < stored; i++) if (head(i)) pieces.has(top(i)) ? pieces.get(top(i)).push(i) : pieces.set(top(i), [i])
      const mean = (list, c) => list.reduce((s, i) => s + at[i * 3 + c], 0) / list.length
      return [...pieces.values()].filter((list) => list.some((i) => at[i * 3 + 1] < 1.453 && at[i * 3 + 2] > 0.11) || (mean(list, 2) > 0.09 && mean(list, 1) < 1.489)).flat()
    })()
    for (const i of this.lower) for (const k of i >= stored - left ? [i, i + left] : [i]) p.fromArray(out, k * 3).applyMatrix4(turn).toArray(out, k * 3)
  }
  shape(out, { bend, skin, normal, female = 0, face = null }) {
    const { stored, left, at, her, over } = this, to = [0, 0, 0], by = face && this.#faced(face)
    for (let i = 0; i < stored; i++) {
      const o = i * 3, s = over[i] * 3
      this.follow(bend, at[o], at[o + 1], at[o + 2], to)
      let a = to[0] + her[o] * female, b = to[1] + her[o + 1] * female, c = to[2] + her[o + 2] * female
      if (by) (a += by[o]), (b += by[o + 1]), (c += by[o + 2])
      if (s >= 0) {
        const deep = (skin[s] - a) * normal[s] + (skin[s + 1] - b) * normal[s + 1] + (skin[s + 2] - c) * normal[s + 2], up = deep - UNDER
        if (up < 0) (a += normal[s] * up), (b += normal[s + 1] * up), (c += normal[s + 2] * up)
      }
      out[o] = a
      out[o + 1] = b
      out[o + 2] = c
      if (i >= stored - left) (out[o + left * 3] = -a), (out[o + left * 3 + 1] = b), (out[o + left * 3 + 2] = c)
    }
  }
  // Each point of the skull goes the way of the skin around it: close to it as that does, and deeper as a wider part of it does.
  // Pieces that touch have the same skin around them, so they stay together.
  #faced(face) {
    const { stored, at, kit } = this, R = kit.rest.array, over = kit.count - kit.half, most = 24
    if (!this.skull) {
      const skin = [], points = [], head = kit.boneAt.Head, hold = this.skinIndex.array, much = this.skinWeight.array
      for (let i = 0; i < kit.count; i++) if (!kit.eye[i] && R[i * 3 + 1] > 1.4 && !(abs(R[i * 3]) > 0.074 && R[i * 3 + 1] > 1.49 && R[i * 3 + 1] < 1.6)) skin.push(i) // without the ears
      for (let i = 0; i < stored; i++) {
        const share = ((hold[i * 4] === head ? much[i * 4] : 0) + (hold[i * 4 + 1] === head ? much[i * 4 + 1] : 0)) / 255
        if (!share) continue
        const near = [], [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]]
        let last = Infinity
        for (const j of skin) {
          const d = (R[j * 3] - x) ** 2 + (R[j * 3 + 1] - y) ** 2 + (R[j * 3 + 2] - z) ** 2
          if (d >= last) continue
          let k = near.length < most ? near.length : most - 1
          for (; k && near[k - 1][1] > d; k--) near[k] = near[k - 1]
          near[k] = [j, d]
          if (near.length === most) last = near[most - 1][1]
        }
        const wide = 0.005 + 0.5 * sqrt(near[0][1]), w = near.map(([, d]) => exp((near[0][1] - d) / (2 * wide * wide))), sum = w.reduce((s, v) => s + v, 0)
        points.push([i * 3, near.map(([j], k) => [(j >= kit.half ? j - over : j) * 3, (w[k] / sum) * share, j >= kit.half ? -1 : 1])])
      }
      this.skull = { points, by: new Float32Array(stored * 3) }
    }
    const { points, by } = this.skull
    for (const [o, near] of points) {
      let a = 0, b = 0, c = 0
      for (const [j, w, side] of near) (a += face[j] * w * side), (b += face[j + 1] * w), (c += face[j + 2] * w)
      ;(by[o] = a), (by[o + 1] = b), (by[o + 2] = c)
    }
    return by
  }
  /** A mesh of all bones on the skeleton of `body`. The kneecaps have bones of their own; call `kneel` for them. */
  mesh(body) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.total * 3), 3))
    g.setAttribute('normal', this.normal)
    g.setAttribute('color', this.colour)
    g.setAttribute('skinIndex', this.skinIndex)
    g.setAttribute('skinWeight', this.skinWeight)
    g.setAttribute('aSink', this.sink)
    g.setIndex(this.index)
    const mesh = new T.SkinnedMesh(g, sinking(ivory(body.through), body.sunk)), n = this.kit.bones.length, caps = [new T.Bone(), new T.Bone()]
    mesh.name = 'Bones'
    mesh.boundingSphere = body.mesh.boundingSphere
    mesh.bind(new T.Skeleton([...body.skeleton.bones.slice(0, n), ...caps], [...body.skeleton.boneInverses.slice(0, n), new T.Matrix4(), new T.Matrix4()]), new T.Matrix4())
    sinkable(mesh, body.sunk)
    return mesh
  }
}

// Where skin bends sharply, as on a knee, a bone can come through it by a little. It counts as a bit further away than
// it is, so the skin is still in front.
const BEHIND = 0.025
function ivory(amount) {
  const material = receding(new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, specularIntensity: 0.55, envMapIntensity: 1.25 }), amount)
  material.customProgramCacheKey = () => 'bones'
  return material
}
export function receding(material, amount) {
  material.onBeforeCompile = (s) => {
    s.uniforms.uXray = amount
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uXray;').replace('#include <project_vertex>', `#include <project_vertex>
if (uXray < 1.0) {
  vec4 behind = projectionMatrix * (mvPosition - vec4(0.0, 0.0, ${BEHIND}, 0.0));
  gl_Position.z = behind.z / behind.w * gl_Position.w;
}`)
  }
  return material
}

const thigh = new T.Quaternion(), shin = new T.Quaternion(), at = new T.Vector3(), scale = new T.Vector3(), none = new T.Vector3()
/** Puts the kneecaps in place, after the other bones: each turns part of the way with the shin, around the knee. */
export function kneel(body, mesh) {
  const { bones, boneInverses } = mesh.skeleton
  ;['LeftLeg', 'RightLeg'].forEach((n, k) => {
    const knee = body.bone[n], cap = bones[bones.length - 2 + k], rest = body.joints[body.kit.boneAt[n]]
    knee.parent.matrixWorld.decompose(none, thigh, scale)
    knee.matrixWorld.decompose(at, shin, scale)
    // The front of a bent knee is flatter than that of a straight one, and the kneecap sinks in with it.
    const flat = SINK * (1 - Math.cos(thigh.angleTo(shin) / 2)) * scale.y
    at.addScaledVector(none.set(0, 0, 1).applyQuaternion(thigh.slerp(shin, KNEECAP)), -flat)
    cap.matrixWorld.compose(at, thigh, scale)
    boneInverses[boneInverses.length - 2 + k].makeTranslation(-rest.x, -rest.y, -rest.z)
  })
}

// ---- The skin fades ----
/** Lets a material fade by the uniform `amount`, gone at 1: last at the edges, where one looks along the surface, as through glass. */
export function fading(material, amount) {
  if (material.userData.fades) return material
  const before = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.onBeforeCompile = function (s, ...rest) {
    before.call(this, s, ...rest)
    s.uniforms.uXray = amount
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uXray;').replace('#include <opaque_fragment>', `#include <opaque_fragment>
if (uXray > 0.0) {
  float along = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
  gl_FragColor.a = mix(1.0, 0.05 + 0.75 * along * along * along, smoothstep(0.0, 0.8, uXray)) * (1.0 - smoothstep(0.8, 1.0, uXray));
}`)
  }
  material.customProgramCacheKey = () => key + ' xray'
  material.userData.fades = true
  material.userData.solid = { transparent: material.transparent, blending: material.blending, alphaToCoverage: material.alphaToCoverage }
  material.needsUpdate = true
  return material
}
/** Hair does not fade but gets thinner, strand by strand, until there is none left halfway. */
export function thinning(material, amount) {
  if (material.userData.thins) return material
  const before = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.onBeforeCompile = function (s, ...rest) {
    before.call(this, s, ...rest)
    s.uniforms.uXray = amount
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uXray;').replace('#include <alphatest_fragment>', `if (uXray > 0.0 && strand(vec2(vLock.x * 0.6 + 7.0, vLock.y * 1.5 + vLock.z)) < 0.1 + 1.8 * uXray) discard;
#include <alphatest_fragment>`)
  }
  material.customProgramCacheKey = () => key + ' thin'
  material.userData.thins = true
  material.needsUpdate = true
  return material
}
/** Switches between solid and see-through. */
export function solid(material, yes) {
  const now = yes ? material.userData.solid : { transparent: true, blending: T.NormalBlending, alphaToCoverage: false }
  if (material.transparent === now.transparent) return
  Object.assign(material, now)
  material.needsUpdate = true
}
/**
 * A mesh that is not seen but hides what is behind it. Drawn before a see-through one, only the surface in front is left:
 * no far side, and no skin under clothes.
 */
export function veil(mesh, amount, pulls) {
  const material = Object.assign(flexing(folding(new T.MeshBasicMaterial({ side: mesh.material.side }), amount), pulls), { colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })
  const v = new T.SkinnedMesh(mesh.geometry, material)
  v.name = mesh.name + 'Veil'
  v.boundingSphere = mesh.boundingSphere
  v.renderOrder = 1
  v.raycast = () => {}
  return v
}
