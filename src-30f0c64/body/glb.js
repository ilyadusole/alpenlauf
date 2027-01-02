// Reads and writes .glb files, the 3D format that Blender and most other programs know (glTF 2.0). Only what bodies and clothes
// need: meshes with their colours and pictures, one skeleton, and movements.

const JSON_PART = 0x4e4f534a, DATA_PART = 0x004e4942, MAGIC = 0x46546c67
const KINDS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }
const TOP = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }

/**
 * Makes a file of `meshes`, each { name, position, normal, uv, index, colour: [r, g, b] (linear), roughness, bones, weights }, where all but
 * position and index may be left out. `joints` are the bones, each { name, parent, at: [x, y, z] } in the pose of the meshes, and `clips` are
 * movements, each { name, times, tracks: [{ joint, path: 'rotation' | 'translation', values }] }. Everything is in metres with y up. `extras` is kept as it is.
 */
export function write({ meshes, joints = [], clips = [], name = 'Figure', extras }) {
  const parts = [], views = [], accessors = []
  let size = 0
  const put = (array, type, { target, bounds, normalized } = {}) => {
    const n = KINDS[type], code = +Object.keys(TYPES).find((k) => TYPES[k] === array.constructor), a = { bufferView: views.length, componentType: code, count: array.length / n, type }
    if (normalized) a.normalized = true
    if (bounds) {
      ;(a.min = Array(n).fill(Infinity)), (a.max = Array(n).fill(-Infinity))
      for (let i = 0; i < array.length; i++) (a.min[i % n] = Math.min(a.min[i % n], array[i])), (a.max[i % n] = Math.max(a.max[i % n], array[i]))
    }
    views.push({ buffer: 0, byteOffset: size, byteLength: array.byteLength, ...(target && { target }) })
    parts.push(new Uint8Array(array.buffer, array.byteOffset, array.byteLength), new Uint8Array(-array.byteLength & 3))
    size += array.byteLength + (-array.byteLength & 3)
    return accessors.push(a) - 1
  }
  const first = 1, skinned = joints.length > 0, nodes = [{ name, children: [], ...(extras && { extras }) }]
  joints.forEach(({ name, parent, at }, i) => {
    const from = joints[parent]?.at ?? [0, 0, 0], children = joints.map((j, k) => (j.parent === i ? first + k : -1)).filter((k) => k >= 0)
    nodes.push({ name, translation: at.map((v, c) => v - from[c]), ...(children.length && { children }) })
    if (!(parent >= 0)) nodes[0].children.push(first + i)
  })
  const file = { asset: { version: '2.0', generator: 'Body studio' }, scene: 0, scenes: [{ nodes: [0] }], nodes, meshes: [], materials: [], accessors, bufferViews: views }
  for (const m of meshes) {
    const attributes = { POSITION: put(m.position, 'VEC3', { target: 34962, bounds: true }) }
    if (m.normal) attributes.NORMAL = put(m.normal, 'VEC3', { target: 34962 })
    if (m.uv) attributes.TEXCOORD_0 = put(m.uv, 'VEC2', { target: 34962 })
    if (m.bones && skinned) (attributes.JOINTS_0 = put(m.bones, 'VEC4', { target: 34962 })), (attributes.WEIGHTS_0 = put(m.weights, 'VEC4', { target: 34962, normalized: !(m.weights instanceof Float32Array) }))
    file.materials.push({ name: m.name, doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...(m.colour ?? [0.5, 0.5, 0.5]), 1], metallicFactor: 0, roughnessFactor: m.roughness ?? 0.8 } })
    file.meshes.push({ name: m.name, primitives: [{ attributes, indices: put(m.index, 'SCALAR', { target: 34963 }), material: file.materials.length - 1 }] })
    nodes[0].children.push(nodes.push({ name: m.name, mesh: file.meshes.length - 1, ...(m.bones && skinned && { skin: 0 }) }) - 1)
  }
  if (skinned) {
    const inverse = new Float32Array(joints.length * 16)
    joints.forEach(({ at }, i) => inverse.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at[0], -at[1], -at[2], 1], i * 16))
    file.skins = [{ name: 'Skeleton', joints: joints.map((_, i) => first + i), inverseBindMatrices: put(inverse, 'MAT4'), skeleton: first + joints.findIndex((j) => !(j.parent >= 0)) }]
  }
  if (clips.length) file.animations = clips.map(({ name, times, tracks }) => {
    const input = put(times, 'SCALAR', { bounds: true })
    return {
      name, samplers: tracks.map(({ path, values }) => ({ input, output: put(values, path === 'rotation' ? 'VEC4' : 'VEC3'), interpolation: 'LINEAR' })),
      channels: tracks.map(({ joint, path }, sampler) => ({ sampler, target: { node: first + joint, path } })),
    }
  })
  file.buffers = [{ byteLength: size }]
  const text = new TextEncoder().encode(JSON.stringify(file)), long = text.length + (-text.length & 3), out = new Uint8Array(12 + 8 + long + 8 + size), view = new DataView(out.buffer)
  ;[MAGIC, 2, out.length, long, JSON_PART].forEach((v, i) => view.setUint32(i * 4, v, true))
  out.fill(32, 20, 20 + long).set(text, 20)
  view.setUint32(20 + long, size, true), view.setUint32(24 + long, DATA_PART, true)
  let at = 28 + long
  for (const p of parts) out.set(p, at), (at += p.length)
  return out
}

// ---- Matrices, column by column ----
const times = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0))
const placed = ({ matrix, translation: [x, y, z] = [0, 0, 0], rotation: [a, b, c, d] = [0, 0, 0, 1], scale: [u, v, w] = [1, 1, 1] }) => matrix ?? [
  (1 - 2 * (b * b + c * c)) * u, 2 * (a * b + c * d) * u, 2 * (a * c - b * d) * u, 0, 2 * (a * b - c * d) * v, (1 - 2 * (a * a + c * c)) * v, 2 * (b * c + a * d) * v, 0,
  2 * (a * c + b * d) * w, 2 * (b * c - a * d) * w, (1 - 2 * (a * a + b * b)) * w, 0, x, y, z, 1,
]

/**
 * What is in a file: { meshes, extras }. Each mesh is { name, position, normal, uv, index, material }, as it stands in the scene. A material is
 * { name, colour: [r, g, b, a], metalness, roughness, emissive, picture, bumps, cutout }, where pictures are { data, type }.
 */
export function read(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length < 28 || view.getUint32(0, true) !== MAGIC) throw new Error('This is not a .glb file. In Blender, use File > Export > glTF 2.0 with the format "glTF Binary (.glb)"')
  let file, data
  for (let at = 12; at + 8 <= bytes.length; ) {
    const long = view.getUint32(at, true), kind = view.getUint32(at + 4, true), part = bytes.subarray(at + 8, at + 8 + long)
    if (kind === JSON_PART) file = JSON.parse(new TextDecoder().decode(part))
    else if (kind === DATA_PART) data ??= part
    at += 8 + long
  }
  if (file?.extensionsRequired?.some((e) => /draco|meshopt/i.test(e))) throw new Error('This file is compressed. Export it again from Blender with "Compression" off')
  if (!file || !data) throw new Error('There is nothing in this file')
  const slice = (i) => { const { byteOffset = 0, byteLength } = file.bufferViews[i]; return data.subarray(byteOffset, byteOffset + byteLength) }
  // The numbers of an accessor, with whole ones that stand for fractions turned into those.
  const numbers = (i, plain) => {
    const { bufferView, byteOffset = 0, componentType, count, type, normalized } = file.accessors[i], n = KINDS[type], Type = TYPES[componentType], out = new (plain ? Uint32Array : Float32Array)(count * n)
    if (file.accessors[i].sparse) throw new Error('This file stores its points in a way that is not understood here (sparse)')
    if (bufferView === undefined) return out
    const part = slice(bufferView), wide = Type.BYTES_PER_ELEMENT, step = file.bufferViews[bufferView].byteStride ?? n * wide, by = normalized ? 1 / TOP[componentType] : 1
    const one = new DataView(part.buffer, part.byteOffset + byteOffset), get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[componentType]
    for (let k = 0; k < count; k++) for (let c = 0; c < n; c++) out[k * n + c] = one[get](k * step + c * wide, true) * by
    return out
  }
  const picture = (t) => {
    const image = t && file.images?.[file.textures[t.index].source]
    return image?.bufferView === undefined ? null : { data: slice(image.bufferView).slice(), type: image.mimeType }
  }
  const material = (i) => {
    const { name = '', pbrMetallicRoughness: p = {}, normalTexture, emissiveFactor = [0, 0, 0], alphaMode, alphaCutoff = 0.5 } = file.materials?.[i] ?? {}
    return { name, colour: p.baseColorFactor ?? [1, 1, 1, 1], metalness: p.metallicFactor ?? 1, roughness: p.roughnessFactor ?? 1, emissive: emissiveFactor, picture: picture(p.baseColorTexture), bumps: picture(normalTexture), cutout: alphaMode === 'MASK' ? alphaCutoff : 0 }
  }
  const meshes = [], found = {}
  const visit = (i, above) => {
    const node = file.nodes[i], own = times(above, placed(node))
    Object.assign(found, node.extras)
    if (node.mesh !== undefined) {
      // What hangs on a skeleton stands where the skeleton puts it, which in its rest pose is where it was made.
      const m = node.skin === undefined ? own : null
      file.meshes[node.mesh].primitives.forEach(({ attributes: a, indices, material: k, mode = 4, extensions }) => {
        if (mode !== 4 || a.POSITION === undefined || extensions) return
        const position = numbers(a.POSITION), normal = a.NORMAL === undefined ? null : numbers(a.NORMAL), index = indices === undefined ? Uint32Array.from({ length: position.length / 3 }, (_, i) => i) : numbers(indices, true)
        if (m) {
          // Light falls on it from the same side when it is stretched or mirrored: normals turn by the cofactors.
          const f = (r, c) => m[((c + 1) % 3) * 4 + ((r + 1) % 3)] * m[((c + 2) % 3) * 4 + ((r + 2) % 3)] - m[((c + 2) % 3) * 4 + ((r + 1) % 3)] * m[((c + 1) % 3) * 4 + ((r + 2) % 3)]
          const mirrored = m[0] * f(0, 0) + m[1] * f(1, 0) + m[2] * f(2, 0) < 0
          for (let v = 0; v < position.length; v += 3) {
            const [x, y, z] = position.subarray(v, v + 3)
            for (let c = 0; c < 3; c++) position[v + c] = m[c] * x + m[4 + c] * y + m[8 + c] * z + m[12 + c]
            if (!normal) continue
            const [p, q, r] = normal.subarray(v, v + 3), t = [0, 1, 2].map((c) => (f(c, 0) * p + f(c, 1) * q + f(c, 2) * r) * (mirrored ? -1 : 1)), l = Math.hypot(...t) || 1
            for (let c = 0; c < 3; c++) normal[v + c] = t[c] / l
          }
          if (mirrored) for (let v = 0; v < index.length; v += 3) [index[v], index[v + 1]] = [index[v + 1], index[v]]
        }
        meshes.push({ name: node.name ?? file.meshes[node.mesh].name ?? '', position, normal, uv: a.TEXCOORD_0 === undefined ? null : numbers(a.TEXCOORD_0), index, material: material(k) })
      })
    }
    for (const c of node.children ?? []) visit(c, own)
  }
  for (const i of file.scenes?.[file.scene ?? 0]?.nodes ?? file.nodes.map((_, i) => i)) visit(i, placed({}))
  return { meshes, extras: found }
}

/** One file in a .zip, not made smaller: for places that let a page save a .zip and not a .glb. */
export function zip(name, bytes) {
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 }), title = new TextEncoder().encode(name)
  let sum = 0xffffffff
  for (const b of bytes) sum = table[(sum ^ b) & 255] ^ (sum >>> 8)
  sum = ~sum >>> 0
  const out = new Uint8Array(30 + 46 + 22 + title.length * 2 + bytes.length), view = new DataView(out.buffer), date = 0x5a21 // a zip needs one; this is not the real one
  const about = (at) => ([[2048, 2], [0, 2], [0, 2], [date, 2], [sum, 4], [bytes.length, 4], [bytes.length, 4], [title.length, 2], [0, 2]].forEach(([v, n]) => (n === 2 ? view.setUint16(at, v, true) : view.setUint32(at, v, true), (at += n))), at)
  view.setUint32(0, 0x04034b50, true), view.setUint16(4, 20, true)
  about(6)
  out.set(title, 30), out.set(bytes, 30 + title.length)
  const list = 30 + title.length + bytes.length, end = list + 46 + title.length
  view.setUint32(list, 0x02014b50, true), view.setUint16(list + 4, 20, true), view.setUint16(list + 6, 20, true)
  about(list + 8)
  out.set(title, list + 46)
  view.setUint32(end, 0x06054b50, true), view.setUint16(end + 8, 1, true), view.setUint16(end + 10, 1, true), view.setUint32(end + 12, end - list, true), view.setUint32(end + 16, list, true)
  return out
}
