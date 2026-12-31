// The skirt: a flared one from body-studio, cloth that hangs from the waist and falls in folds, see body/drape.js. In the changing
// room it really hangs and moves. On the mountain that would cost too much, so there it keeps the shape in which it hangs on
// someone who is gliding, and goes along with the hips and the thighs.
import * as T from 'three'
import { Drape } from './body/drape.js'
import { Skeleton, boneIndex } from './skeleton.js'
import { glide } from './stance.js'
import { reach, hemline, cropped } from './look.js'
import { clamp, mix, smooth, min, max, sin, cos, PI } from './math.js'

const KIND = 7, BAND = 0.033, OFF = 0.0085 // what suit.js paints on it; how high the waistband is, and how far the cloth is off the skin (m)

/** Where it begins, where it hangs from and where it ends, on the average body (m); and how it is cut. */
export function plan(kit, joints, waist) {
  // Below a top it is as wide as the body down to the hem of that, so that it can't come through.
  const free = kit.cut === 'none' || cropped(kit), from = max(0.87, free ? waist - BAND : min(waist - BAND, hemline(kit) + 0.012))
  const end = reach(kit), [hip, knee, foot] = joints, to = end < 0.5 ? mix(hip, knee, end * 2) : mix(knee, foot, end * 2 - 1)
  const { legFlare = 0, legRoom = 0, legSoft = 0, weft } = kit
  return { top: waist, from, to: min(to, from - 0.1), flare: clamp(0.34 + (legFlare < 0 ? 0.3 : 0.6) * legFlare + 0.15 * legRoom), soft: clamp(0.55 + 0.4 * legSoft), weight: weft === 'denim' ? 0.75 : 0.5 }
}

export class Hang {
  /** Cuts it for `body`. The one before is `old`: it goes on from how that hangs. */
  constructor(body, kit, waist, old) {
    const J = (name) => body.kit.boneAt[name], mean = body.kit.joints, own = body.joints, names = ['LeftUpLeg', 'LeftLeg', 'LeftFoot'], p = plan(kit, names.map((n) => mean[J(n)].y), waist)
    this.body = body
    this.drape = new Drape(body.kit, p.from, p.to, p.top)
    this.drape.over(new Float32Array(body.kit.count), OFF).fit({ at: body.shapeAt, long: own[J('LeftUpLeg')].y / mean[J('LeftUpLeg')].y }, p)
    if (old) this.drape.take(old.drape)
    const { geometry } = this.drape, n = geometry.attributes.position.count, around = this.around = this.drape.pin?.length / 3 || this.drape.ring.length, wear = new Float32Array(n * 4), rest = geometry.attributes.aRest
    // For suit.js: around and down, with the waistband above.
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / (around + 1)), down = clamp((r - 1) / this.drape.rows)
      rest.setX(i, ((i % (around + 1)) / around - 0.5) * 2 * PI * 0.16), rest.setZ(i, 0)
      wear.set([KIND, r ? 0.085 + 0.915 * down : 0, 0, 0], i * 4)
    }
    geometry.setAttribute('aWear', new T.BufferAttribute(wear, 4))
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3))
    for (const k of ['aLimb', 'aCut', 'aPiece']) geometry.deleteAttribute(k)
  }
  get geometry() { return this.drape.geometry }
  /** Moves on by `dt` with the body. */
  follow(dt) {
    this.body.updateMatrixWorld(true)
    this.drape.follow(this.body.mesh, dt, false)
  }
  dispose() {
    this.drape.dispose()
  }
}

/**
 * How it hangs on someone who is gliding, on the standing figure of the mountain. `joints` are those of its bones, and `skin(i, to)` is
 * where a point of the skin is on it, as [bone, bone, share of the second]. Each point goes with the hips, with `thigh` its share for both thighs and `right` that of the right one.
 */
export function baked(body, kit, waist, joints, skin) {
  const skeleton = new Skeleton()
  skeleton.fit(joints)
  glide(skeleton)
  const bones = skeleton.uniform.value, at = new Map(), v = new T.Vector3(), a = new T.Vector3()
  const mesh = {
    getVertexPosition(i, to) {
      if (!at.has(i)) {
        const [b, c, w] = skin(i, v), p = v.clone().applyMatrix4(bones[b]).lerp(a.copy(v).applyMatrix4(bones[c]), w)
        at.set(i, p.set(-p.x, p.y, -p.z)) // cloth and body face the other way
      }
      return to.copy(at.get(i))
    },
  }
  const hang = new Hang(body, kit, waist), { drape, around } = hang
  drape.follow(mesh, 1 / 60, false)
  const { position, normal, aRest, aWear } = drape.geometry.attributes, wide = around + 1, lines = drape.rows + 3, out = { position: [], normal: [], rest: [], wear: [], thigh: [], index: [] }
  // Fewer points: every other one around, and every other row.
  const rows = [0, 1]
  for (let r = 3; r < lines - 2; r += 2) rows.push(r)
  rows.push(lines - 2)
  const hip = joints.thighL[1], knee = joints.shinL[1], [hips, L, R] = ['hips', 'thighL', 'thighR'].map((k) => bones[boneIndex[k]]), m = new T.Matrix4(), n = new T.Matrix3(), p = new T.Vector3()
  const begin = drape.ring.reduce((sum, { a: { i, j, s } }) => sum + mix(body.shapeAt[i * 3 + 1], body.shapeAt[j * 3 + 1], s), 0) / around + (hip - body.joints[body.kit.boneAt.LeftUpLeg].y)
  for (const side of [1, -1]) {
    const base = out.position.length / 3, many = around / 2 + 1
    rows.forEach((r, row) => {
      for (let k = 0; k < many; k++) {
        const i = r * wide + k * 2, turn = ((k * 2) / around) * 2 * PI, y = begin - max(0, r - 1) * drape.long
        const thigh = smooth(-0.22, 0.4, (hip - y) / (hip - knee)) * mix(0.8, 0.97, smooth(0.5, -0.5, cos(turn))), right = smooth(-0.55, 0.55, sin(turn)) // the skier's right is +x there and -x here
        m.elements.forEach((_, e) => (m.elements[e] = hips.elements[e] * (1 - thigh) + thigh * (L.elements[e] * (1 - right) + R.elements[e] * right)))
        n.setFromMatrix4(m.invert())
        p.fromBufferAttribute(normal, i).multiplyScalar(side), p.set(-p.x, p.y, -p.z).applyMatrix3(n).normalize()
        out.normal.push(p.x, p.y, p.z)
        p.fromBufferAttribute(position, i).addScaledVector(v.fromBufferAttribute(normal, i), side < 0 ? -0.003 : 0), p.set(-p.x, p.y, -p.z).applyMatrix4(m)
        out.position.push(p.x, p.y, p.z), out.rest.push(aRest.getX(i), aRest.getY(i), 0), out.wear.push(KIND, aWear.getY(i), right, 0), out.thigh.push(thigh)
        if (!row || !k) continue
        const [A, B, C, D] = [base + (row - 1) * many + k - 1, base + row * many + k - 1, base + (row - 1) * many + k, base + row * many + k]
        side > 0 ? out.index.push(A, B, C, B, D, C) : out.index.push(A, C, B, B, C, D)
      }
    })
  }
  hang.dispose()
  return out
}
