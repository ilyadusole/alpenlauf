// The muscles, which lie between the bones and the skin of each body.
//
// muscles.bin holds real muscles, fitted into the average figure by tools/build-muscles.mjs. Each of their points is
// stored with the skin outside of it, and lies some way between bone and skin. On another body it lies as far between
// its own bones and its own skin, less the fat: so muscles grow with the muscle slider, and fat only covers them.
// Those of the trunk are sheets, which lie in a cage: under each point of the skin, from the fat down to the bone, or as
// thick as they are where there is none. A sheet is no thicker than muscle and training make it: the rest is fat.
// They hang on the skeleton as the skin over them does, swell with the same pulls (flex.js), and go along with the skin of a raised shoulder (raise.js).
import * as T from 'three'
import { open } from './data.js'
import { strongest } from './soft.js'
import { receding } from './bones.js'
import { GROUPS } from './flex.js'
import { sinks, sinking, sinkable } from './sink.js'

const { min, max, hypot, floor } = Math
const mix = (a, b, t) => a + (b - a) * t
const COLOURS = [['#a0443a', '#40130f'], ['#e9dcc6', '#94785f']].map((k) => k.map((c) => new T.Color(c))) // flesh and tendon: in the open, and in hollows
const ROOM = 0.0015 // how far they stay under the skin at least, in metres

const MANY = 12
/** For each point that goes with the bones, the skin nearest to it on the average figure. On another body it is one of those. */
function around(kit, at, bone) {
  const R = kit.rest.array, close = new Int32Array(bone.length * MANY).fill(-1), far = new Float64Array(MANY)
  for (let i = 0; i < bone.length; i++) if (bone[i]) {
    const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], o = i * MANY
    far.fill(0.0036) // no further than 6 cm
    for (let v = 0; v < kit.count; v++) {
      const d = (R[v * 3] - x) ** 2 + (R[v * 3 + 1] - y) ** 2 + (R[v * 3 + 2] - z) ** 2
      if (d >= far[MANY - 1] || kit.eye[v]) continue
      let k = MANY - 1
      for (; k && far[k - 1] > d; k--) (far[k] = far[k - 1]), (close[o + k] = close[o + k - 1])
      ;(far[k] = d), (close[o + k] = v)
    }
  }
  return close
}

/** What all bodies share. `kit` is what loadBodies() gives, with its bones loaded. */
export class Muscles {
  constructor(buffer, kit) {
    const data = open(buffer), { head, bytes, numbers } = data, n = (this.stored = head.vertices), total = (this.total = n * 2), R = kit.rest.array, t = kit.coarse
    this.kit = kit
    this.pieces = head.pieces
    const v = numbers(head.at, n * 3), at = (this.at = Float32Array.from({ length: n * 3 }, (_, i) => v[floor(i / 3) + (i % 3) * n] * head.unit)), few = numbers(head.index, head.triangles), index = new Uint16Array(head.triangles * 2)
    index.set(few)
    for (let i = 0; i < few.length; i += 3) for (let k = 0; k < 3; k++) index[few.length + i + k] = few[i + [0, 2, 1][k]] + n
    this.few = few
    this.#cage(head.cage, bytes)
    this.index = new T.BufferAttribute(index, 1)
    // Where on the limb each point is, and the three points of the skin outside of it with their shares.
    const J = (name) => kit.joints[kit.boneAt[name]], limbs = Object.fromEntries([['leg', ['LeftUpLeg', 'LeftLeg', 'LeftFoot'], 'Hips'], ['arm', ['LeftArm', 'LeftForeArm', 'LeftHand'], 'LeftShoulder']].map(([name, bones, above]) => {
      const [a, b, c] = bones.map(J), way = c.clone().sub(a).normalize()
      return [name, { bones: bones.map((b) => kit.boneAt[b]), above: kit.boneAt[above], a, way, half: b.clone().sub(a).dot(way), all: c.clone().sub(a).dot(way) }]
    }))
    this.limb = new Uint8Array(n * 2) // the joints before and after it
    this.on = new Float32Array(n) // how far it is from the one to the other
    this.over = new Uint16Array(n * 3)
    this.shares = new Float32Array(n * 3)
    this.core = new Float32Array(n) // how far out the bone reaches there, in metres
    this.depth = new Float32Array(n) // and how far the point is from there to the skin, from 0 to 1; on the trunk, from the outermost muscle to the bone
    this.trunk = new Uint8Array(n)
    this.bone = Float32Array.from(bytes.subarray(head.bone, head.bone + n), (b) => b / 255) // how much of it goes with the bones at the ends of the limb
    const over = numbers(head.over, n), hold = new Uint8Array(total * 4), much = new Uint8Array(total * 4), colour = new Uint8Array(total * 3), grow = new Int8Array(total * 3), group = new Int8Array(total), fibre = new Float32Array(total * 3)
    const names = [...kit.bones, ...kit.soft].map((b) => b.name), other = names.map((b) => names.indexOf(b.replace('Left', 'Right'))), W = kit.skinWeight.array, S = kit.skinIndex.array, o = new T.Vector3(), q = new T.Vector3(), one = new T.Color(), two = new T.Color(), over1 = new T.Vector3(), chest = names.indexOf('Spine2')
    head.pieces.forEach(({ limb, group: g, from, line }, m) => {
      const sheet = limb === 'trunk', ends = sheet && line.map((p) => new T.Vector3(...p)), l = sheet ? { a: ends[0], way: ends[1].clone().sub(ends[0]).normalize() } : limbs[limb], to = head.pieces[m + 1]?.from ?? n, points = line.map((p) => new T.Vector3(...p)), first = q.copy(points[0]).sub(l.a).dot(l.way), last = q.copy(points.at(-1)).sub(l.a).dot(l.way)
      for (let i = from; i < to; i++) {
        const p = o.fromArray(at, i * 3), level = q.copy(p).sub(l.a).dot(l.way), on = sheet ? 0 : min(2, max(0, level < l.half ? level / l.half : 1 + (level - l.half) / (l.all - l.half))), low = +(on >= 1)
        const [u, w] = [bytes[head.spot + i] / 255, bytes[head.spot + n + i] / 255], three = [0, 1, 2].map((k) => t[over[i] * 3 + k]), share = [1 - u - w, u, w]
        this.over.set(three.map((k) => k * 3), i * 3)
        this.shares.set(share, i * 3)
        this.trunk[i] = +sheet
        if (sheet) this.depth[i] = bytes[head.share + i] / 200
        else {
          this.limb.set([l.bones[low], l.bones[low + 1]], i * 2)
          this.on[i] = on - low
          const axis = q.copy(kit.joints[l.bones[low]]).lerp(kit.joints[l.bones[low + 1]], on - low), skin = hypot(...[0, 1, 2].map((c) => three.reduce((s, k, j) => s + R[k * 3 + c] * share[j], 0) - axis.getComponent(c)))
          const r = p.distanceTo(axis), core = (this.core[i] = min(bytes[head.depth + i] * head.core, r))
          this.depth[i] = min(1, (r - core) / max(0.002, skin - core))
        }
        // It hangs on the bones as the skin outside of it does, and where it starts, on the bone that it starts from. In the
        // armpit the skin goes with the chest, and at the knuckles with the fingers, but no muscle of the arm does.
        const by = new Map(), start = on < 1 ? this.bone[i] : 0
        three.forEach((k, j) => { for (let c = k * 4; c < k * 4 + 4; c++) if (W[c]) {
          const b = sheet ? (/Chest$/.test(names[S[c]]) ? chest : S[c]) : limb === 'leg' || /^Left(Shoulder|Arm|ForeArm|Hand)$/.test(names[S[c]]) ? S[c] : /^LeftHand/.test(names[S[c]]) ? l.bones[2] : l.bones[0]
          by.set(b, (by.get(b) ?? 0) + W[c] * share[j] * (1 - start))
        } })
        if (!sheet) by.set(l.above, (by.get(l.above) ?? 0) + 255 * start)
        strongest(by).forEach(([b, w], c) => {
          ;(hold[i * 4 + c] = b), (much[i * 4 + c] = w)
          ;(hold[(i + n) * 4 + c] = other[b]), (much[(i + n) * 4 + c] = w)
        })
        // Fibres run along the line through the middle of the muscle.
        const f = min(points.length - 1.001, max(0, ((level - first) / (last - first || 1)) * (points.length - 1))), k = floor(f)
        q.copy(points[k]).lerp(points[k + 1], f - k)
        // On a sheet they are seen by how far across it they are.
        if (sheet) q.crossVectors(l.way, over1.set(0, 0, 1)).normalize(), fibre.set([p.dot(q), over1.cross(q).dot(p), level], i * 3)
        else fibre.set([p.x - q.x, p.z - q.z + (p.y - q.y) * 0.5, level], i * 3)
        for (let c = 0; c < 3; c++) {
          const s = (bytes[head.grow + c * n + i] << 24) >> 24
          grow[i * 3 + c] = s
          grow[(i + n) * 3 + c] = c ? s : -s
          fibre[(i + n) * 3 + c] = fibre[i * 3 + c]
        }
        group[i] = group[i + n] = g
        const white = bytes[head.tendon + i] / 255, light = min(1, (bytes[head.open + i] / 255) * 1.2)
        one.copy(COLOURS[0][1]).lerp(COLOURS[0][0], light)
        two.copy(COLOURS[1][1]).lerp(COLOURS[1][0], light)
        one.lerp(two, white).multiplyScalar(0.35 + 0.65 * light)
        for (const k of [i, i + n]) colour.set([one.r, one.g, one.b].map((x) => Math.round(x * 255)), k * 3)
      }
    })
    this.close = around(kit, at, this.bone)
    this.shared = { color: new T.BufferAttribute(colour, 3, true), skinIndex: new T.BufferAttribute(hold, 4), skinWeight: new T.BufferAttribute(much, 4, true), aGrow: new T.BufferAttribute(grow, 3, true), aGroup: new T.BufferAttribute(group, 1), aFibre: new T.BufferAttribute(fibre, 3), aSink: sinks(data, total, n, 0) }
    this.grow = head.swell * 127
  }
  // The skin that sheets lie under, with what is stored of it: how deep under the average figure bone and muscle are, how
  // much there is a bone, and how much of what lies between is of each group.
  #cage({ at, unit, groups }, bytes) {
    const { kit } = this, n = kit.half, R = kit.rest.array, row = (k) => Float32Array.from(bytes.subarray(at + k * n, at + (k + 1) * n), (b) => b * unit), deep = row(0), level = row(1), up = new Float32Array(kit.count * 3), t = kit.coarse
    this.bony = row(2).map((v) => v / unit / 255)
    this.much = deep.map((d, i) => d - level[i])
    const each = (this.each = Array.from({ length: groups }, (_, g) => row(3 + g)))
    for (let i = 0; i < n; i++) {
      const all = max(0.002, min(this.much[i], each.reduce((s, a) => s + a[i], 0)))
      for (const a of each) a[i] = min(1, a[i] / all)
    }
    for (let i = 0; i < t.length; i += 3) {
      const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], ux = R[b] - R[a], uy = R[b + 1] - R[a + 1], uz = R[b + 2] - R[a + 2], vx = R[c] - R[a], vy = R[c + 1] - R[a + 1], vz = R[c + 2] - R[a + 2]
      for (const k of [a, b, c]) (up[k] += uy * vz - uz * vy), (up[k + 1] += uz * vx - ux * vz), (up[k + 2] += ux * vy - uy * vx)
    }
    this.floor = new Float32Array(n * 3) // where the bone is
    for (let i = 0; i < n; i++) {
      const l = deep[i] / (hypot(up[i * 3], up[i * 3 + 1], up[i * 3 + 2]) || 1)
      for (let c = 0; c < 3; c++) this.floor[i * 3 + c] = i < kit.middle && !c ? 0 : R[i * 3 + c] - up[i * 3 + c] * l
    }
  }
  // The cage of one body: above and below each of the points in `this.used`.
  #fill({ skin, normal, fat, bend, manly, settings }) {
    const { kit, floor, bony, much, each, used } = this, high = (this.high ??= new Float32Array(kit.half * 3)), low = (this.low ??= new Float32Array(kit.half * 3)), v = [0, 0, 0]
    const all = (0.88 + 0.24 * manly) * (1 + (settings.muscle > 0 ? 0.4 : 0.3) * settings.muscle), more = GROUPS.map((k) => 0.5 * settings[k])
    for (const i of used) {
      const o = i * 3, under = max(fat[i], ROOM)
      let grown = all
      for (let g = 0; g < more.length; g++) if (more[g]) grown += all * more[g] * each[g][i]
      const thick = much[i] * max(0.35, grown)
      kit.bony.follow(bend, floor[o], floor[o + 1], floor[o + 2], v)
      // Over a bone they lie on it, up to where the fat begins. Elsewhere they hang from the fat.
      const x = skin[o] - v[0], y = skin[o + 1] - v[1], z = skin[o + 2] - v[2], far = hypot(x, y, z) || 1, out = x * normal[o] + y * normal[o + 1] + z * normal[o + 2], room = out > 0 ? far : 0.004, top = min(thick, max(min(0.005, room - ROOM), room - under)), t = bony[i]
      for (let c = 0; c < 3; c++) {
        const way = [x, y, z][c] / far, hung = skin[o + c] - normal[o + c] * under
        high[o + c] = mix(hung, out > 0.003 ? v[c] + way * top : hung, t)
        low[o + c] = mix(hung - normal[o + c] * thick, out > 0.003 ? v[c] : hung - normal[o + c] * 0.002, t)
      }
    }
  }
  /**
   * The muscles of one body, into `out` and the normals `up`. `joints` are its own, `skin` and
   * `normal` its surface, `fat` how thick the fat under that is at each of its points, `bend` what takes its bones along (Bones.bend), and
   * `manly` and `settings` what sort of body it is.
   */
  shape(out, up, body) {
    const { joints, skin, normal, fat, bend } = body, { trunk } = this
    this.used ??= Uint16Array.from(new Set([...this.over].filter((_, k) => trunk[floor(k / 3)]).map((k) => k / 3)))
    this.#fill(body)
    const { high, low } = this
    const { close, at, stored: n, limb, on, over, shares, core, depth, bone, few, kit } = this, v = [0, 0, 0], G = new Float64Array(3)
    for (let i = 0; i < n; i++) {
      if (trunk[i]) {
        const o = i * 3
        for (let c = 0; c < 3; c++) {
          let sum = 0
          for (let k = o; k < o + 3; k++) sum += mix(high[over[k] + c], low[over[k] + c], depth[i]) * shares[k]
          out[o + c] = c ? sum : max(0.0003, sum)
        }
        continue
      }
      const o = i * 3, a = joints[limb[i * 2]], b = joints[limb[i * 2 + 1]], t = on[i], x = mix(a.x, b.x, t), y = mix(a.y, b.y, t), z = mix(a.z, b.z, t)
      let under = 0
      G.fill(0)
      for (let k = o; k < o + 3; k++) {
        under += fat[over[k] / 3] * shares[k]
        for (let c = 0; c < 3; c++) G[c] += skin[over[k] + c] * shares[k]
      }
      const dx = G[0] - x, dy = G[1] - y, dz = G[2] - z, far = hypot(dx, dy, dz) || 1, most = far - ROOM, reach = min(far - under, most), r = min(core[i] + depth[i] * max(0.002, reach - core[i]), most - 0.003 * (1 - depth[i])) / far
      let px = x + dx * r, py = y + dy * r, pz = z + dz * r
      if (bone[i]) {
        kit.bony.follow(bend, at[o], at[o + 1], at[o + 2], v)
        ;(px = mix(px, v[0], bone[i])), (py = mix(py, v[1], bone[i])), (pz = mix(pz, v[2], bone[i]))
        let s = -1, least = 1
        for (let k = i * MANY; k < (i + 1) * MANY && close[k] >= 0; k++) {
          const e = close[k] * 3, d = (skin[e] - px) ** 2 + (skin[e + 1] - py) ** 2 + (skin[e + 2] - pz) ** 2
          if (d < least) (least = d), (s = e)
        }
        const by = s < 0 ? 0 : min(0, (skin[s] - px) * normal[s] + (skin[s + 1] - py) * normal[s + 1] + (skin[s + 2] - pz) * normal[s + 2] - ROOM)
        if (by) (px += normal[s] * by), (py += normal[s + 1] * by), (pz += normal[s + 2] * by)
      }
      ;(out[o] = px), (out[o + 1] = py), (out[o + 2] = pz)
    }
    up.fill(0)
    for (let i = 0; i < few.length; i += 3) {
      const a = few[i] * 3, b = few[i + 1] * 3, c = few[i + 2] * 3, ux = out[b] - out[a], uy = out[b + 1] - out[a + 1], uz = out[b + 2] - out[a + 2], vx = out[c] - out[a], vy = out[c + 1] - out[a + 1], vz = out[c + 2] - out[a + 2]
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
      for (const k of [a, b, c]) (up[k] += x), (up[k + 1] += y), (up[k + 2] += z)
    }
    for (let i = 0; i < n * 3; i += 3) {
      const l = 1 / (hypot(up[i], up[i + 1], up[i + 2]) || 1), k = i + n * 3
      ;(up[k] = -(up[i] *= l)), (up[k + 1] = up[i + 1] *= l), (up[k + 2] = up[i + 2] *= l)
      ;(out[k] = -out[i]), (out[k + 1] = out[i + 1]), (out[k + 2] = out[i + 2])
    }
  }
  /** How far each goes along with the skin over it when the arm is raised, into `out`: `move` is how far that goes. What lies on the bone stays there. */
  raise(out, move) {
    const { stored: n, over, shares, depth, trunk, bone, at, kit } = this, low = kit.joints[kit.boneAt.Spine1].y
    for (let i = 0; i < n; i++) {
      const o = i * 3, much = at[o + 1] < low ? 0 : (trunk[i] ? 1 - 0.6 * depth[i] : depth[i]) * (1 - bone[i])
      for (let c = 0; c < 3; c++) {
        let sum = 0
        if (much) for (let k = o; k < o + 3; k++) sum += move[over[k] + c] * shares[k]
        out[o + c] = sum * much
        out[o + n * 3 + c] = c ? out[o + c] : -out[o]
      }
    }
  }
  /** A mesh of all of them on the skeleton of `body`. */
  mesh(body) {
    const g = new T.BufferGeometry()
    for (const k of ['position', 'normal', 'aRaise']) g.setAttribute(k, new T.BufferAttribute(new Float32Array(this.total * 3), 3))
    for (const [k, a] of Object.entries(this.shared)) g.setAttribute(k, a)
    g.setIndex(this.index)
    const mesh = new T.SkinnedMesh(g, sinking(fleshy(body.through, body.pulls, this.grow, body.bent.raise), body.sunk))
    mesh.name = 'Muscles'
    mesh.boundingSphere = body.mesh.boundingSphere
    mesh.bind(body.skeleton, new T.Matrix4())
    const { shared, grow } = this
    mesh.applyBoneTransform = function (i, target) {
      const g = shared.aGroup.getX(i), p = g < 0 ? 0 : body.pulls.value[g * 2 + (i < shared.aGroup.count / 2 ? 0 : 1)]
      const high = body.bent.raise.value.getComponent(i < shared.aGroup.count / 2 ? 0 : 1)
      for (let c = 0; c < 3; c++) target.setComponent(c, target.getComponent(c) + shared.aGrow.getComponent(i, c) * grow * p + this.geometry.attributes.aRaise.getComponent(i, c) * high)
      return T.SkinnedMesh.prototype.applyBoneTransform.call(this, i, target)
    }
    sinkable(mesh, body.sunk)
    return mesh
  }
}

// Flesh, with fine fibres along it, a little wet.
function fleshy(amount, pulls, grow, raise) {
  const material = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, specularIntensity: 0.6, envMapIntensity: 1.1 })
  receding(material, amount)
  const before = material.onBeforeCompile
  material.onBeforeCompile = function (s, ...rest) {
    before.call(this, s, ...rest)
    s.uniforms.uFlex = pulls
    s.uniforms.uRaise = raise
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aGrow, aFibre, aRaise;\nattribute float aGroup;\nuniform vec3 uRaise;\nuniform float uFlex[${GROUPS.length * 2}];\nvarying vec3 vFibre;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vFibre = aFibre;
transformed += aRaise * (position.x > 0.0 ? uRaise.x : uRaise.y);
if (aGroup > -0.5) transformed += aGrow * ${grow.toFixed(5)} * uFlex[int(aGroup + 0.5) * 2 + (position.x > 0.0 ? 0 : 1)];`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vFibre;
float grain(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float fibres(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  vec4 a = vec4(grain(i), grain(i + vec3(1, 0, 0)), grain(i + vec3(0, 1, 0)), grain(i + vec3(1, 1, 0))), b = vec4(grain(i + vec3(0, 0, 1)), grain(i + vec3(1, 0, 1)), grain(i + vec3(0, 1, 1)), grain(i + vec3(1, 1, 1)));
  vec4 c = mix(a, b, f.z);
  return mix(mix(c.x, c.y, f.x), mix(c.z, c.w, f.x), f.y);
}`).replace('#include <color_fragment>', `#include <color_fragment>
{
  float wide = length(fwidth(vFibre.xy)), coarse = fibres(vFibre * vec3(520.0, 520.0, 16.0)), fine = fibres(vFibre * vec3(1500.0, 1500.0, 45.0) + 9.0);
  diffuseColor.rgb *= 1.0 + 0.5 * (coarse - 0.5) * (1.0 - smoothstep(0.0007, 0.002, wide)) + 0.4 * (fine - 0.5) * (1.0 - smoothstep(0.00025, 0.0007, wide));
}`)
  }
  material.customProgramCacheKey = () => 'muscles'
  return material
}
