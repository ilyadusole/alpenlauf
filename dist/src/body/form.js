// A figure to take to Blender and make clothes on, like a tailor's dummy: the body in plain grey with its skeleton and some movements, and its
// underwear as a mesh of its own. garment.js brings back what was made on it.
import * as T from 'three'
import { write } from './glb.js'
import { strongest } from './soft.js'

export const FORM = 'Body studio figure', UNDER = 'Body studio underwear', KEY = 'bodyStudio'
const RATE = 30

/** The file, as bytes. `moves` are the movements that go with it. With any, Blender opens it in the pose of one, and clothes are to be made in the pose it has without. */
export function form(body, { moves = [] } = {}) {
  const { kit } = body, twin = kit.create({ ...body.settings, clothes: { ...structuredClone(body.dress), underwear: body.dress.underwear || '#090a0e' } }), many = kit.bones.length
  // The bones of soft parts are not in it: what one holds, the two bones that it hangs between hold.
  const hold = (index, weight, n) => {
    const bones = new Uint8Array(n * 4), weights = new Uint8Array(n * 4)
    for (let i = 0; i < n; i++) {
      const by = new Map(), add = (b, w) => w && by.set(b, (by.get(b) ?? 0) + w)
      for (let k = i * 4; k < i * 4 + 4; k++) {
        const soft = kit.soft[index[k] - many], t = soft?.half ? 0.5 : soft?.t
        soft ? (add(soft.a, weight[k] * (1 - t)), add(soft.b, weight[k] * t)) : add(index[k], weight[k])
      }
      strongest(by).forEach(([b, w], k) => ((bones[i * 4 + k] = b), (weights[i * 4 + k] = w)))
    }
    return { bones, weights }
  }
  const meshes = [], n = kit.count, { array: normal } = twin.mesh.geometry.attributes.normal
  meshes.push({ name: FORM, position: twin.shapeAt.slice(0, n * 3), normal: normal.slice(0, n * 3), index: Uint32Array.from(kit.coarse), colour: [0.42, 0.42, 0.44], roughness: 0.85, ...hold(kit.skinIndex.array, kit.skinWeight.array, n) })
  const { position, normal: up, skinIndex, skinWeight } = twin.clothes.geometry.attributes, count = position.count
  meshes.push({ name: UNDER, position: position.array.slice(), normal: up.array.slice(), index: Uint32Array.from(twin.clothes.geometry.index.array), colour: new T.Color(twin.dress.underwear).toArray(), roughness: 0.5, ...hold(skinIndex.array, skinWeight.array, count) })
  const joints = kit.bones.map(({ name, parent }, i) => ({ name, parent, at: twin.joints[i].toArray() })), clips = []
  twin.move(body.moves)
  for (const name of moves) {
    twin.mixer.stopAllAction()
    twin.playing = null
    const long = twin.play(name, { fade: 0 }).getClip().duration, steps = Math.max(2, Math.round(long * RATE)), times = Float32Array.from({ length: steps + 1 }, (_, i) => i / RATE)
    const turns = joints.map(() => new Float32Array((steps + 1) * 4)), hips = new Float32Array((steps + 1) * 3)
    for (let i = 0; i <= steps; i++) {
      twin.playing.time = (i / steps) * long * 0.99999
      twin.update(0)
      joints.forEach(({ name }, j) => {
        const q = twin.bone[name].quaternion.toArray(turns[j], i * 4)
        // The shorter way round from the one before.
        if (i && q.slice(i * 4, i * 4 + 4).reduce((s, v, c) => s + v * turns[j][i * 4 - 4 + c], 0) < 0) for (let c = i * 4; c < i * 4 + 4; c++) turns[j][c] *= -1
      })
      twin.bone.Hips.position.toArray(hips, i * 3)
    }
    const still = (a) => a.every((v, i) => Math.abs(v - (i % 4 === 3 ? 1 : 0)) < 1e-6)
    clips.push({ name, times, tracks: [{ joint: 0, path: 'translation', values: hips }, ...turns.map((values, joint) => ({ joint, path: 'rotation', values })).filter(({ values }) => !still(values))] })
  }
  const settings = { ...body.settings }
  twin.dispose()
  return write({ meshes, joints, clips, name: 'Body studio', extras: { [KEY]: JSON.stringify(settings) } })
}
