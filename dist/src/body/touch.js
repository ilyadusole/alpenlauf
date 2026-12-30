// Pulling and pushing a body with a mouse, a finger or anything else that can point: a ray in the game's world.
// The part that is held goes along, the rest of the body follows as far as it must, and let go it swings back
// into the movement that plays. Feet stay where they are. Nothing here changes the shape of the body.
import * as T from 'three'
import { reach, spot, facing, turn, face, ARM, LEG } from './reach.js'

const { min, max, PI } = Math
const ray = new T.Ray(), inverse = new T.Matrix4(), v = new T.Vector3(), w = new T.Vector3(), here = new T.Vector3(), to = new T.Vector3(), pivot = new T.Vector3(), q = new T.Quaternion(), none = new T.Quaternion(), plane = new T.Plane()
const TRUNK = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'], MOST = { Spine: 0.35, Spine1: 0.3, Spine2: 0.3, Neck: 0.5, Head: 0.45 }
const BEAT = 1.5, DAMP = 0.3 // how often it swings in a second after it is let go, and how soon that ends

export class Touch {
  constructor(body) {
    this.body = body
    this.grips = []
    this.at = body.kit.lods.at(-1).array
    this.points = new Map()
  }
  /** What a ray (three.js Ray or Raycaster.ray) meets first: { point, bone, distance }, or null. */
  hit(world) {
    const { body } = this, { kit, mesh } = body, t = this.at
    ray.copy(world).applyMatrix4(inverse.copy(mesh.matrixWorld).invert())
    if (!ray.intersectsBox(mesh.boundingBox)) return null
    const seen = new Map(), at = (i) => {
      if (!seen.has(i)) {
        if (!this.points.has(i)) this.points.set(i, new T.Vector3())
        seen.set(i, mesh.getVertexPosition(i, this.points.get(i)))
      }
      return seen.get(i)
    }
    let first = Infinity, face = -1
    const point = new T.Vector3()
    for (let i = 0; i < t.length; i += 3) {
      if (!ray.intersectTriangle(at(t[i]), at(t[i + 1]), at(t[i + 2]), true, v)) continue
      const d = v.distanceToSquared(ray.origin)
      if (d < first) (first = d), (face = i), point.copy(v)
    }
    if (face < 0) return null
    // The bone that carries most of the skin there. Soft parts count for the bone that they hang on.
    const share = new Map(), I = kit.skinIndex.array, W = kit.skinWeight.array
    for (let k = 0; k < 3; k++) for (let j = t[face + k] * 4, e = j + 4; j < e; j++) {
      const soft = kit.soft[I[j] - kit.bones.length], n = soft ? soft.a : I[j]
      share.set(n, (share.get(n) ?? 0) + W[j])
    }
    const bone = kit.bones[[...share].reduce((a, b) => (b[1] > a[1] ? b : a))[0]].name
    return { point: point.applyMatrix4(mesh.matrixWorld), bone, distance: point.distanceTo(world.origin) }
  }
  #grip(world) {
    const hit = this.hit(world)
    if (!hit) return null
    // Fingers and toes are held by the hand and the foot, the shoulder by the chest.
    const name = hit.bone.replace(/(Hand).+/, '$1').replace('ToeBase', 'Foot').replace(/.*Shoulder/, 'Spine2'), { body } = this
    const local = body.mesh.worldToLocal(hit.point.clone()).sub(spot(body, name, w)).applyQuaternion(facing(body.bone[name], q).invert())
    const grip = { name, local, held: true, off: new T.Vector3(), speed: new T.Vector3(), goal: hit.point.clone(), from: hit.point.clone(), look: world.direction.clone() }
    this.grips = [...this.grips.filter((g) => g.name !== name), grip].slice(-4)
    return grip
  }
  /** Takes hold of the body where the ray meets it. Returns { bone, move(ray), release() }, or null beside the body. */
  grab(world) {
    const grip = this.#grip(world)
    return grip && {
      bone: grip.name,
      move: (next) => {
        // It stays as far away as it was.
        plane.setFromNormalAndCoplanarPoint(grip.look, grip.from)
        if (next.intersectPlane(plane, v)) grip.goal.copy(v), (grip.eye = next.direction.clone())
      },
      release: () => (grip.held = false),
    }
  }
  /** Gives the body a push in the ray's direction, where the ray meets it. `strength` in metres per second. */
  push(world, strength = 1.6) {
    const grip = this.#grip(world)
    if (!grip) return null
    grip.held = false
    // The push is in the body's own space, and scaled with it.
    grip.speed.copy(world.direction).transformDirection(inverse.copy(this.body.mesh.matrixWorld).invert()).multiplyScalar(strength)
    return grip.name
  }
  get busy() {
    return this.grips.length > 0
  }
  /** Called by the body when the movement has put its bones in place. */
  follow(dt) {
    const { body } = this, size = body.tall / 1.7
    if (!this.grips.length) return
    body.mesh.updateWorldMatrix(true, false)
    inverse.copy(body.mesh.matrixWorld).invert()
    for (const g of this.grips) {
      const start = spot(body, g.name, here, g.local.x, g.local.y, g.local.z).clone()
      if (g.held) {
        to.copy(g.goal).applyMatrix4(inverse)
        if (/Hand|ForeArm/.test(g.name)) this.#outside(to, g, size)
        if (/Foot|Leg$/.test(g.name)) to.y = max(to.y, min(start.y, 0.06 * size))
        to.sub(start)
        v.copy(g.off)
        g.off.lerp(to, 1 - Math.exp(-dt * 16))
        if (dt > 0) g.speed.lerp(v.subVectors(g.off, v).divideScalar(dt), 0.4).clampLength(0, 3 * size)
      } else {
        const k = (2 * PI * BEAT) ** 2, c = 2 * DAMP * 2 * PI * BEAT, steps = Math.ceil(min(dt, 0.1) * 240), h = min(dt, 0.1) / (steps || 1)
        for (let i = 0; i < steps; i++) g.speed.addScaledVector(g.off, -k * h).multiplyScalar(1 - c * h), g.off.addScaledVector(g.speed, h)
      }
      to.copy(start).add(g.off)
      this.#lead(g, to.clone())
      // What cannot be reached is not kept, or it would swing back late.
      g.off.lerp(spot(body, g.name, v, g.local.x, g.local.y, g.local.z).sub(start), 0.8)
    }
    this.grips = this.grips.filter((g) => g.held || g.off.length() > 0.0008 * size || g.speed.length() > 0.01)
    // Nothing goes through the floor.
    body.bone.Hips.position.y = max(body.bone.Hips.position.y, -body.soles())
  }
  // A hand slides over the front of the body, not through it.
  #outside(at, g, size) {
    const { body } = this, low = spot(body, 'Hips', v).y - 0.1 * size, high = spot(body, 'Neck', w).y, dir = pivot.copy(g.eye ?? g.look).transformDirection(inverse)
    if (at.y < low || at.y > high) return
    const x = v.x + (w.x - v.x) * ((at.y - low) / (high - low)), z = v.z + (w.z - v.z) * ((at.y - low) / (high - low))
    for (let k = 0; k < 40 && ((at.x - x) / (0.2 * size)) ** 2 + ((at.z - z) / (0.19 * size)) ** 2 < 1; k++) at.addScaledVector(dir, -0.012 * size)
  }
  // Brings the held point to `at`: first the limb, then the back, then the hips.
  #lead(g, at) {
    const { body } = this, side = g.name.match(/^(Left|Right)/)?.[1], now = () => spot(body, g.name, here, g.local.x, g.local.y, g.local.z)
    const swing = (name, share = 1) => {
      spot(body, name, pivot)
      v.copy(now()).sub(pivot), w.copy(at).sub(pivot)
      if (v.length() < 0.02 || w.length() < 0.02) return
      turn(body, name, q.setFromUnitVectors(v.normalize(), w.normalize()).slerp(none, 1 - share))
    }
    const limb = () => {
      if (!side) return
      const chain = (/Leg|Foot/.test(g.name) ? LEG : ARM)[side]
      // Held above the elbow or knee, only the shoulder or hip can help.
      if (chain[0] === g.name) swing(chain[0])
      else reach(body, chain, at, null, g)
    }
    limb()
    if (now().distanceTo(at) < 0.003) return
    if (!/Leg|Foot|Hips/.test(g.name)) {
      const from = side ? 2 : TRUNK.indexOf(g.name), before = TRUNK.map((n) => body.bone[n].quaternion.clone())
      for (let i = 0; i < 4; i++) {
        for (let k = from; k >= 0; k--) {
          swing(TRUNK[k], 0.45)
          // No joint of the back bends further than a real one.
          const n = body.bone[TRUNK[k]].quaternion, far = n.angleTo(before[k])
          if (far > MOST[TRUNK[k]]) n.slerpQuaternions(before[k], n.clone(), MOST[TRUNK[k]] / far)
        }
      }
      limb()
    }
    const left = new T.Vector3().copy(at).sub(now())
    if (left.length() > 0.004) this.#shift(left), limb()
  }
  // Moves the hips. Knees and ankles give, so that the feet stay.
  #shift(by) {
    const { body } = this, hips = body.bone.Hips, size = body.tall / 1.7
    const feet = ['Left', 'Right'].map((s) => [LEG[s], spot(body, LEG[s][2], new T.Vector3()), facing(body.bone[LEG[s][2]], new T.Quaternion())])
    by.y = min(by.y, 0.015 * size)
    by.clampLength(0, 0.32 * size)
    // Sideways the legs must reach: a little lower gives them room.
    by.y -= 0.22 * (by.x * by.x + by.z * by.z) / size
    body.keepAt()
    hips.position.add(by)
    for (const [leg, at, faces] of feet) reach(body, leg, at), face(body, leg, faces, 0)
  }
}
