// Clothes that were made in another program, such as Blender, on the figure of form.js. Each point of such a garment holds on to the skin near it as it
// was on that figure: one point of the skin where the cloth is tight, and a wide patch of it where the cloth hangs free, as a skirt does between
// the legs. So it fits other figures as well, and moves along.
import * as T from 'three'
import { read } from './glb.js'
import { FORM, UNDER, KEY } from './form.js'
import { FOLDS, folding, folds } from './fold.js'
import { FLEX, blended, flexing, along } from './flex.js'
import { ahead } from './cords.js'
import { fading, solid } from './bones.js'
import { strongest } from './soft.js'

const { min, max, hypot, sqrt, floor, exp } = Math, ease = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x))
const CELL = 0.03, TIGHT = 0.012, FREE = 0.05 // up to how far off the skin cloth is tight, and from where on it is free, in metres
const MANY = 24, ROUNDS = 14, MOST = 60000 // points of the skin that one of the cloth holds on to, rounds of evening that out, and points of a garment
const LEAST = 0.002, CLEAR = 0.005 // cloth stays at least so far off the skin, and what was that far off when it was made stays so
const THICK = 0.01 // how far apart the two sides of cloth can be
const CLOSER = 0.0095 // over underwear, see ahead() in cords.js

// ---- The closest point of the skin ----
const tri = new T.Triangle(), at = new T.Vector3(), hit = new T.Vector3(), bary = new T.Vector3(), up = new T.Vector3()
class Skin {
  constructor(kit, P) {
    this.P = P
    this.t = kit.coarse
    const n = kit.count
    // The triangles around each point, which are the same on everyone.
    if (!kit.around) {
      const first = new Uint32Array(n + 1), t = this.t
      for (const v of t) first[v + 1]++
      for (let i = 0; i < n; i++) first[i + 1] += first[i]
      const list = new Uint32Array(t.length), next = first.slice()
      for (let i = 0; i < t.length; i++) list[next[t[i]]++] = floor(i / 3) * 3
      const inner = new Set(kit.maw)
      kit.around = { first, list, skip: Uint8Array.from({ length: n }, (_, i) => +(!!kit.eye[i] || inner.has(i))) }
    }
    Object.assign(this, kit.around)
    this.cells = new Map()
    for (let i = 0; i < n; i++) if (!this.skip[i]) {
      const k = this.key(floor(P[i * 3] / CELL), floor(P[i * 3 + 1] / CELL), floor(P[i * 3 + 2] / CELL)), c = this.cells.get(k)
      c ? c.push(i) : this.cells.set(k, [i])
    }
  }
  key(x, y, z) {
    return (x + 512) * 1048576 + (y + 512) * 1024 + z + 512
  }
  /** The point of the skin nearest to (x, y, z), or -1 when there is none within `most`. */
  point(x, y, z, most = 0.6) {
    const { P, cells } = this, a = floor(x / CELL), b = floor(y / CELL), c = floor(z / CELL)
    let best = -1, least = most * most
    for (let r = 0; (r - 1) * CELL < sqrt(least); r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      const edge = max(Math.abs(i), Math.abs(j)) === r
      for (let k = -r; k <= r; k += edge ? 1 : 2 * r) for (const v of cells.get(this.key(a + i, b + j, c + k)) ?? []) {
        const d = (P[v * 3] - x) ** 2 + (P[v * 3 + 1] - y) ** 2 + (P[v * 3 + 2] - z) ** 2
        if (d < least) (least = d), (best = v)
      }
    }
    return best
  }
  /** The closest place on the skin: { from: [a, b, c], share, x, y, z, nx, ny, nz, high }, where `high` is how far (x, y, z) is out of it. */
  place(x, y, z, start = this.point(x, y, z)) {
    if (start < 0) return null
    const { P, t, first, list } = this, near = new Set([start])
    for (let k = first[start]; k < first[start + 1]; k++) for (let c = 0; c < 3; c++) near.add(t[list[k] + c])
    const seen = new Set()
    let least = 9, best = 0
    const out = {}
    at.set(x, y, z)
    for (const v of near) for (let k = first[v]; k < first[v + 1]; k++) {
      const i = list[k]
      if (seen.has(i)) continue
      seen.add(i)
      tri.a.fromArray(P, t[i] * 3), tri.b.fromArray(P, t[i + 1] * 3), tri.c.fromArray(P, t[i + 2] * 3)
      const d = tri.closestPointToPoint(at, hit).distanceToSquared(at)
      if (d < least) (least = d), (best = i), (out.x = hit.x), (out.y = hit.y), (out.z = hit.z)
    }
    tri.a.fromArray(P, t[best] * 3), tri.b.fromArray(P, t[best + 1] * 3), tri.c.fromArray(P, t[best + 2] * 3)
    tri.getNormal(up)
    hit.set(out.x, out.y, out.z)
    tri.getBarycoord(hit, bary)
    out.from = [t[best], t[best + 1], t[best + 2]]
    out.share = bary ? [max(0, bary.x), max(0, bary.y), max(0, bary.z)] : [1, 0, 0]
    ;(out.nx = up.x), (out.ny = up.y), (out.nz = up.z)
    out.high = sqrt(least) * ((x - out.x) * up.x + (y - out.y) * up.y + (z - out.z) * up.z < 0 ? -1 : 1)
    return out
  }
}

const picture = async ({ data, type }, colour) => {
  // Blender has v going up, and glTF down, as pictures are stored.
  const t = new T.Texture(await createImageBitmap(new Blob([data], { type }), { colorSpaceConversion: 'none' }))
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.flipY = false
  if (colour) t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

/** Something to wear, for any body: bodies.loadGarment() makes it, and anna.putOn(it) wears it. */
export class Garment {
  /** From the bytes of a .glb file. `on` is the figure that it was made on, as settings of a body, unless the file says so itself. */
  static async from(kit, buffer, { on, name } = {}) {
    const { meshes, extras } = read(buffer)
    let figure = on
    try {
      if (extras[KEY]) figure = JSON.parse(extras[KEY])
    } catch {}
    // The figure and its underwear may have come along. A garment cut from a piece of the figure has its name too, but not all of its points.
    const cloth = meshes.filter((m) => !(m.name.startsWith(UNDER) || (m.name.startsWith(FORM) && m.index.length > kit.coarse.length * 0.9)))
    if (!cloth.length) throw new Error(meshes.length ? 'This file only holds the figure. Select the garment in Blender, and export with "Selected Objects" on' : 'There are no meshes in this file')
    const g = new Garment(kit, cloth, figure ?? {}, name)
    g.materials = await Promise.all(cloth.map(async ({ material: m }) => {
      const [map, bumps] = await Promise.all([m.picture && picture(m.picture, true), m.bumps && picture(m.bumps)]).catch(() => [])
      return { name: m.name, color: new T.Color(...m.colour), roughness: m.roughness, metalness: m.metalness, emissive: new T.Color(...m.emissive), map: map || null, normalMap: bumps || null, alphaTest: m.cutout }
    }))
    return g
  }
  constructor(kit, meshes, figure, name) {
    this.kit = kit
    this.figure = figure
    this.name = name ?? meshes[0].name.replace(/\.\d+$/, '')
    // All meshes in one, and points at the same place as one: a file has several where a seam or an edge is.
    const count = meshes.reduce((s, m) => s + m.position.length / 3, 0)
    if (count > MOST * 3) throw new Error(`This garment has ${count} points, which is too fine to move along. Make it simpler in Blender, for example with the Decimate modifier`)
    this.count = count
    this.position = new Float32Array(count * 3), this.normal = new Float32Array(count * 3), this.uv = new Float32Array(count * 2)
    this.groups = []
    const index = []
    let from = 0
    for (const m of meshes) {
      this.position.set(m.position, from * 3)
      if (m.normal) this.normal.set(m.normal, from * 3)
      if (m.uv) this.uv.set(m.uv, from * 2)
      this.groups.push([index.length, m.index.length])
      for (const v of m.index) index.push(v + from)
      if (!m.normal) facing(this.position, m.index, this.normal, from)
      from += m.position.length / 3
    }
    this.index = Uint32Array.from(index)
    const same = new Map(), P = this.position, one = this.one = new Uint32Array(count), points = []
    for (let i = 0; i < count; i++) {
      const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`
      if (!same.has(k)) same.set(k, points.length), points.push(i)
      one[i] = same.get(k)
    }
    const n = (this.points = points).length, near = Array.from({ length: n }, () => new Set())
    if (n > MOST) throw new Error(`This garment has ${n} points, which is too fine to move along. Make it simpler in Blender, for example with the Decimate modifier`)
    for (let i = 0; i < this.index.length; i += 3) for (let e = 0; e < 3; e++) {
      const a = one[index[i + e]], b = one[index[i + ((e + 1) % 3)]]
      if (a !== b) near[a].add(b), near[b].add(a)
    }
    this.near = near.map((s) => Uint32Array.from(s))
    this.#hold()
  }
  // What each point holds on to.
  #hold() {
    const { kit, points, position: P, near } = this, n = points.length, body = kit.create(this.figure), skin = new Skin(kit, body.shapeAt.slice(0, kit.count * 3))
    this.made = { P: skin.P, N: body.mesh.geometry.attributes.normal.array.slice(0, kit.count * 3) }
    body.dispose()
    this.from = new Uint16Array(n * MANY), this.share = new Float32Array(n * MANY), this.high = new Float32Array(n), this.loose = new Float32Array(n)
    // Patches are made of some of the skin's points, spread evenly. Hands and what is over the neck hold nothing that hangs free.
    const spread = (kit.spread ??= [...new Set(kit.lods[2].array)].filter((i) => !kit.around.skip[i] && kit.part[i] !== 3 && kit.rest.array[i * 3 + 1] < 1.5))
    let far = 0
    for (let i = 0; i < n; i++) {
      const v = points[i] * 3, [x, y, z] = [P[v], P[v + 1], P[v + 2]], spot = skin.place(x, y, z)
      if (!spot) { far++; continue }
      const high = (this.high[i] = spot.high), t = (this.loose[i] = ease(TIGHT, FREE, high)), by = new Map()
      if (t < 1) spot.from.forEach((a, k) => by.set(a, spot.share[k] * (1 - t)))
      if (t > 0) {
        const wide = 0.02 + 0.6 * high, list = []
        for (const a of spread) {
          const d = (skin.P[a * 3] - x) ** 2 + (skin.P[a * 3 + 1] - y) ** 2 + (skin.P[a * 3 + 2] - z) ** 2
          if (d < (high + 2.2 * wide) ** 2) list.push([a, exp(-(d - high * high) / (2 * wide * wide))])
        }
        list.sort((a, b) => b[1] - a[1]).length = min(list.length, MANY - 3)
        const all = list.reduce((s, [, w]) => s + w, 0)
        if (all) for (const [a, w] of list) by.set(a, (by.get(a) ?? 0) + (t * w) / all)
        else spot.from.forEach((a, k) => by.set(a, spot.share[k]))
      }
      ;[...by].sort((a, b) => b[1] - a[1]).forEach(([a, w], k) => ((this.from[i * MANY + k] = a), (this.share[i * MANY + k] = w)))
    }
    if (far > n * 0.05) throw new Error('This garment is not where the figure is, or has another size. In Blender, leave the figure where it is, and use Object > Apply > All Transforms on the garment before you export it')
    // Which bones move it. Where it hangs free this changes gradually along the cloth.
    this.#pair()
    const { lead } = this, free = [...this.outer].filter((i) => this.loose[i] > 0 && near[i].length), { array: B } = kit.skinIndex, { array: W } = kit.skinWeight, wide = kit.bones.length + kit.soft.length
    const bones = new Float32Array(n * wide)
    for (let i = 0; i < n; i++) this.#each(i, (a, w) => { for (let k = a * 4; k < a * 4 + 4; k++) bones[i * wide + B[k]] += (W[k] / 255) * w })
    // Not those that hold nothing of it.
    const used = Array.from({ length: wide }, (_, b) => b).filter((b) => free.some((i) => bones[i * wide + b])), next = new Float32Array(free.length * used.length)
    for (let round = 0; round < ROUNDS; round++) {
      free.forEach((i, f) => {
        const t = 0.6 * this.loose[i], by = t / near[i].length
        for (let u = 0; u < used.length; u++) {
          let s = bones[i * wide + used[u]] * (1 - t)
          for (const j of near[i]) s += bones[j * wide + used[u]] * by
          next[f * used.length + u] = s
        }
      })
      free.forEach((i, f) => { for (let u = 0; u < used.length; u++) bones[i * wide + used[u]] = next[f * used.length + u] })
    }
    this.skinIndex = new Uint8Array(this.count * 4), this.skinWeight = new Uint8Array(this.count * 4)
    const held = Array.from({ length: n }, (_, i) => {
      const by = []
      for (let b = 0, p = lead[i] * wide; b < wide; b++) if (bones[p + b] > 1e-3) by.push([b, bones[p + b]])
      return by.length ? strongest(by) : [[0, 255]]
    })
    // For folds of the skin and muscles, only the six strongest count.
    const six = { from: new Uint16Array(this.count * 6), share: new Float32Array(this.count * 6) }
    for (let i = 0; i < this.count; i++) {
      const p = lead[this.one[i]], all = this.share.subarray(p * MANY, p * MANY + 6).reduce((s, w) => s + w, 0) || 1
      held[this.one[i]].forEach(([b, w], k) => ((this.skinIndex[i * 4 + k] = b), (this.skinWeight[i * 4 + k] = w)))
      for (let k = 0; k < 6; k++) (six.from[i * 6 + k] = this.from[p * MANY + k]), (six.share[i * 6 + k] = this.share[p * MANY + k] / all)
    }
    this.six = six
    this.free = free
  }
  // Of cloth with two sides only the outer one is fitted, and the inner one goes along at its distance, or they would come through one another.
  // `lead` is the point that each goes along with, itself on the outer side.
  #pair() {
    const { points, position: P, normal: M, near, high } = this, n = points.length, cells = new Map(), key = (v, x = 0, y = 0, z = 0) => (floor(P[v] / THICK) + x + 512) * 1048576 + (floor(P[v + 1] / THICK) + y + 512) * 1024 + floor(P[v + 2] / THICK) + z + 512
    for (let i = 0; i < n; i++) {
      const k = key(points[i] * 3), c = cells.get(k)
      c ? c.push(i) : cells.set(k, [i])
    }
    const lead = (this.lead = Uint32Array.from({ length: n }, (_, i) => i))
    for (let i = 0; i < n; i++) {
      const v = points[i] * 3
      let least = THICK * THICK
      for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const j of cells.get(key(v, x, y, z)) ?? []) {
        const w = points[j] * 3, d = (P[v] - P[w]) ** 2 + (P[v + 1] - P[w + 1]) ** 2 + (P[v + 2] - P[w + 2]) ** 2
        if (d < least && high[j] > high[i] && M[v] * M[w] + M[v + 1] * M[w + 1] + M[v + 2] * M[w + 2] < -0.5) (least = d), (lead[i] = j)
      }
    }
    for (let i = 0; i < n; i++) if (lead[lead[i]] !== lead[i]) lead[i] = lead[lead[lead[i]]] === lead[lead[i]] ? lead[lead[i]] : i
    for (let i = 0; i < n; i++) if (lead[i] === i) near[i] = Uint32Array.from(new Set(Array.from(near[i], (j) => lead[j]).filter((j) => j !== i)))
    this.thick = new Float32Array(n)
    for (let i = 0; i < n; i++) if (lead[i] !== i) this.thick[lead[i]] = max(this.thick[lead[i]], high[lead[i]] - high[i])
    this.outer = Uint32Array.from({ length: n }, (_, i) => i).filter((i) => lead[i] === i)
  }
  #each(i, then) {
    for (let k = i * MANY; k < i * MANY + MANY && this.share[k]; k++) then(this.from[k], this.share[k])
  }
  /** Where its points are on a body with the skin `P`, and which way they face; `quick` leaves out what keeps skin from coming through. */
  shape(P, N, position, normal, out, quick) {
    const { points, near, made, free, high, loose, one, count, position: A, normal: M, lead, outer } = this, n = points.length, by = new Float32Array(n * 3), turn = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) this.#each(i, (a, w) => {
      for (let c = 0; c < 3; c++) (by[i * 3 + c] += (P[a * 3 + c] - made.P[a * 3 + c]) * w), (turn[i * 3 + c] += (N[a * 3 + c] - made.N[a * 3 + c]) * w)
    })
    // Tight cloth keeps its distance in the direction that the skin faces now.
    for (const i of outer) if (loose[i] < 1) for (let c = i * 3; c < i * 3 + 3; c++) by[c] += turn[c] * max(0, high[i]) * (1 - loose[i])
    const even = (all, list, much) => {
      const next = all.slice()
      for (const i of list) {
        const t = much(i) / near[i].length
        for (let c = 0; c < 3; c++) {
          let s = 0
          for (const j of near[i]) s += all[j * 3 + c] - all[i * 3 + c]
          next[i * 3 + c] = all[i * 3 + c] + s * t
        }
      }
      all.set(next)
    }
    for (let round = 0; round < ROUNDS; round++) even(by, free, (i) => 0.6 * loose[i])
    // In a fold, such as under a bust, neighbours may hold on to either side of it. On a figure without it those part: even that out, or cloth would turn over.
    let torn = new Set()
    for (const i of outer) for (const j of near[i]) {
      const v = points[i] * 3, w = points[j] * 3, d = (P, a, b) => hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2])
      if (d(by, i * 3, j * 3) > 0.6 * d(A, v, w) + 0.0005) torn.add(i)
    }
    for (let k = 0; k < 2; k++) for (const i of [...torn]) for (const j of near[i]) torn.add(j)
    torn = [...torn].filter((i) => near[i].length)
    for (let round = 0; round < 30; round++) even(by, torn, () => 0.6), round < 10 && even(turn, torn, () => 0.6)
    if (!quick) {
      // Out of the skin again where it came into it.
      const skin = new Skin(this.kit, P), push = new Float32Array(n * 3), { thick } = this
      const clear = () => {
        for (const i of outer) {
          const v = points[i] * 3, x = A[v] + by[i * 3] + push[i * 3], y = A[v + 1] + by[i * 3 + 1] + push[i * 3 + 1], z = A[v + 2] + by[i * 3 + 2] + push[i * 3 + 2], start = skin.point(x, y, z, 0.05)
          if (start < 0) continue
          const s = skin.place(x, y, z, start), want = thick[i] + (high[i] - thick[i] >= CLEAR ? CLEAR : LEAST + (CLEAR - LEAST) * ease(-0.012, CLEAR, high[i])), more = want - s.high
          if (more > 0 && more < 0.05) (push[i * 3] += s.nx * more), (push[i * 3 + 1] += s.ny * more), (push[i * 3 + 2] += s.nz * more)
        }
      }
      clear()
      const pushed = [...outer].filter((i) => near[i].length && (push[i * 3] || push[i * 3 + 1] || push[i * 3 + 2] || near[i].some((j) => push[j * 3] || push[j * 3 + 1] || push[j * 3 + 2])))
      if (pushed.length) {
        for (let round = 0; round < 3; round++) even(push, pushed, () => 0.5)
        clear()
      }
      for (let i = 0; i < by.length; i++) by[i] += push[i]
    }
    // The inner side goes along with the outer one, and turns with it.
    for (let i = 0; i < n; i++) if (lead[i] !== i) {
      const p = lead[i], deep = high[i] - high[p]
      for (let c = 0; c < 3; c++) (by[i * 3 + c] = by[p * 3 + c] + turn[p * 3 + c] * deep), (turn[i * 3 + c] = turn[p * 3 + c])
    }
    const skinward = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) this.#each(i, (a, w) => { for (let c = 0; c < 3; c++) skinward[i * 3 + c] += N[a * 3 + c] * w })
    for (let i = 0; i < count; i++) {
      const p = one[i] * 3, v = i * 3
      // Of cloth with an inside, that turns the other way.
      const side = M[v] * (skinward[p] - turn[p]) + M[v + 1] * (skinward[p + 1] - turn[p + 1]) + M[v + 2] * (skinward[p + 2] - turn[p + 2]) < 0 ? -1 : 1
      const x = M[v] + side * turn[p], y = M[v + 1] + side * turn[p + 1], z = M[v + 2] + side * turn[p + 2], l = 1 / (hypot(x, y, z) || 1), k = 1 / (hypot(skinward[p], skinward[p + 1], skinward[p + 2]) || 1)
      ;(normal[v] = x * l), (normal[v + 1] = y * l), (normal[v + 2] = z * l)
      for (let c = 0; c < 3; c++) (position[v + c] = A[v + c] + by[p + c]), (out[v + c] = skinward[p + c] * k)
    }
  }
  /** A mesh of it for one body. */
  mesh(body) {
    const g = new T.BufferGeometry(), n = this.count
    for (const k of ['position', 'normal', along, ...FOLDS]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('uv', new T.BufferAttribute(this.uv, 2))
    g.setAttribute('skinIndex', new T.BufferAttribute(this.skinIndex, 4))
    g.setAttribute('skinWeight', new T.BufferAttribute(this.skinWeight, 4, true))
    for (const [k, a] of Object.entries(blended(this.kit.flex, this.six.from, this.six.share, n))) g.setAttribute(k, a)
    g.setIndex(new T.BufferAttribute(this.index, 1))
    this.groups.forEach(([from, many], i) => g.addGroup(from, many, i))
    const materials = this.materials.map((m) => {
      const one = new T.MeshStandardMaterial({ ...m, side: T.DoubleSide }), before = one.onBeforeCompile
      one.onBeforeCompile = function (s, ...rest) {
        before.call(this, s, ...rest)
        s.vertexShader = s.vertexShader.replace('#include <project_vertex>', ahead(CLOSER))
      }
      one.customProgramCacheKey = () => 'garment'
      return flexing(folding(one, body.bent), body.pulls, along)
    })
    const mesh = new T.SkinnedMesh(g, materials.length > 1 ? materials : materials[0])
    if (materials.length === 1) g.clearGroups()
    mesh.name = this.name
    mesh.castShadow = mesh.receiveShadow = true
    mesh.boundingSphere = body.mesh.boundingSphere
    mesh.userData.garment = this
    const list = [mesh.material].flat()
    // folds() gives it its shadow and its place for rays. What is seen already folds.
    const seen = mesh.material
    mesh.material = new T.MeshBasicMaterial()
    folds(mesh, body.bent)
    mesh.material.dispose()
    mesh.material = seen
    for (const k of ['customDepthMaterial', 'customDistanceMaterial']) flexing(mesh[k], body.pulls, along)
    mesh.userData.fade = (amount) => {
      for (const m of list) {
        if (amount) fading(m, body.through)
        if (m.userData.fades) solid(m, !amount)
      }
      mesh.visible = amount < 1 && !body.plain
    }
    mesh.bind(body.skeleton, new T.Matrix4())
    return mesh
  }
  /** Fits a mesh of it to the shape that its body has now. */
  fit(mesh, body, quick) {
    const { position, normal, [along]: out, ...others } = mesh.geometry.attributes, skin = body.mesh.geometry.attributes, { from, share } = this.six
    this.shape(body.shapeAt, skin.normal.array, position.array, normal.array, out.array, quick)
    for (const k of quick ? [] : FOLDS) {
      const all = skin[k].array, to = others[k].array
      to.fill(0)
      for (let i = 0; i < this.count; i++) for (let j = i * 6; j < i * 6 + 6; j++) if (share[j]) for (let c = 0; c < 3; c++) to[i * 3 + c] += all[from[j] * 3 + c] * share[j]
      others[k].needsUpdate = true
    }
    position.needsUpdate = normal.needsUpdate = out.needsUpdate = true
  }
}
// Normals for a mesh that has none.
function facing(P, t, N, from) {
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [t[i], t[i + 1], t[i + 2]].map((v) => (v + from) * 3)
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]
    for (const v of [a, b, c]) (N[v] += uy * vz - uz * vy), (N[v + 1] += uz * vx - ux * vz), (N[v + 2] += ux * vy - uy * vx)
  }
}
