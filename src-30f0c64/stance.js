// The skier in the changing room, skiing on the spot. The movements are the ones of the slope, see skeleton.js: that skeleton
// moves, and the bones of the detailed body follow it.
import * as T from 'three'
import { Skeleton, boneIndex } from './skeleton.js'
import { sin, ease, smooth, PI } from './math.js'

const EVEN = { speed: 0, air: false, airTime: 0, sit: 0, crash: 0, time: 0, back: 0, side: 0, edge: 0, tuck: 0, grabbing: false, sink: 0, slip: 0, spin: 0, spinRate: 0, flip: 0, landing: 0, load: 1, rail: null, normal: [0, 1, 0], vy: 0, yaw: 0, skate: 0, crouch: 0, brake: 0, snow: { hard: 0.7, type: 'corduroy' }, x: 0, y: 0, z: 0, tumble: 0 }
const jump = (t) => 0.3 + 0.07 * sin(t * 1.6)
/** By name: what it is called, and how the physics would describe it at time `t`. The first is no pose of skiing. */
export const POSES = {
  stand: ['Stand'],
  glide: ['Glide', () => ({ speed: 9 })],
  turns: ['Turns', (t) => ({ speed: 17, edge: 0.95 * Math.tanh(2.2 * sin(t * 1.5)) })],
  tuck: ['Tuck', () => ({ speed: 26, tuck: 1 })],
  brake: ['Brake', () => ({ speed: 9, brake: 1 })],
  jump: ['Jump', (t) => ({ speed: 14, air: true, airTime: 0.55, y: jump(t) })],
  grab: ['Grab', (t) => ({ speed: 14, air: true, airTime: 0.55, grabbing: true, y: jump(t) + 0.05 })],
  back: ['Backwards', (t) => ({ speed: 11, back: 1, side: 1, edge: 0.45 * sin(t * 1.2) })],
}
const ROUND = new T.Matrix4().makeRotationY(PI) // the game's skier faces the other way

/** Moves a skeleton on by `dt`, for someone on even snow whose skiing `state` describes. */
export const move = (skeleton, state, time, dt) => skeleton.pose({ ...EVEN, time, ...state }, { sharp: false }, dt, null)
/** Puts a skeleton into the pose of gliding. */
export function glide(skeleton) {
  for (let i = 0; i < 120; i++) move(skeleton, POSES.glide[1](0), i / 60, 1 / 60)
}

export class Stance {
  /** `frame(body)` tells how it stands: see tailor.js. */
  constructor(body, frame) {
    this.body = body
    this.frame = frame
    this.skeleton = new Skeleton()
    this.name = 'stand'
    this.much = this.time = 0 // how far it is from standing around to the pose
    this.straight = false // whether there are skis on its feet
    this.poles = new T.Group()
    this.poles.applyMatrix4(ROUND)
    this.poles.visible = false
  }
  /** How fast the air comes, and how hard they turn: see loose.js. */
  get air() { return this.skiing && this.state ? this.state : {} }
  get skiing() { return this.name !== 'stand' }
  /** After the body has changed. */
  fit() {
    const { stand, joints, role } = (this.now = this.frame(this.body))
    this.skeleton.fit(joints)
    this.turned = stand.matrix.map((m, i) => ({ role: role[i], rest: ROUND.clone().multiply(m).multiply(new T.Matrix4().makeTranslation(this.body.joints[i])) }))
  }
  pose(name, still) {
    if (!this.now) this.fit()
    if (this.name === 'stand') this.skeleton.reset()
    this.name = name
    // Without movement it is there at once.
    if (still) for (let i = 0; i < 90; i++) this.#step(1 / 60)
  }
  #step(dt) {
    this.time += dt
    this.much = ease(this.much, this.skiing ? 1 : 0, 9, dt)
    if (this.skiing) this.state = { ...EVEN, time: this.time, ...POSES[this.name][1](this.time) }
    if (this.state) this.skeleton.pose(this.state, { sharp: false }, dt, null)
  }
  /** Moves the body on by `dt`. `up` is how high it stands on its boots. */
  update(dt, up) {
    const { body } = this, hips = body.bone.Hips
    if (this.z !== undefined) hips.position.z = this.z
    body.update(dt)
    this.z = hips.position.z
    if (this.straight) this.#feet()
    this.#step(dt)
    const much = this.much < 0.004 ? 0 : this.much > 0.996 ? 1 : smooth(0, 1, this.much)
    body.position.y = up * (1 - much)
    this.poles.visible = this.skiing && much > 0.7
    if (!much) return
    const { kit } = body, world = [], local = new T.Matrix4(), at = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3()
    kit.bones.forEach(({ name, parent }, i) => {
      const { role, rest } = this.turned[i], bone = body.bone[name]
      world[i] = new T.Matrix4().multiplyMatrices(ROUND, this.skeleton.uniform.value[role]).multiply(rest)
      if (parent < 0) local.copy(world[i])
      else local.copy(world[parent]).invert().multiply(world[i])
      local.decompose(at, q, s)
      body.keep(bone)
      bone.quaternion.slerp(q, much)
      if (parent < 0) bone.position.lerp(at, much)
    })
    for (const m of this.poles.children) m.matrix.copy(this.skeleton.uniform.value[m.userData.bone])
  }
  // On skis the feet are flat and point straight ahead, or the tails would cross.
  #feet() {
    const { body } = this, q = new T.Quaternion()
    for (const side of ['Left', 'Right']) {
      const foot = body.bone[side + 'Foot']
      body.keep(foot)
      foot.quaternion.identity()
      for (let b = foot.parent; b?.isBone; b = b.parent) foot.quaternion.multiply(q.copy(b.quaternion).invert())
    }
  }
  /** Puts poles in both hands: see `sticks` in tailor.js. */
  hold({ position, normal, color, bones, index }, material) {
    for (const m of this.poles.children) m.geometry.dispose()
    this.poles.clear()
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    for (const k of ['L', 'R']) {
      const own = g.clone(), bone = boneIndex['pole' + k]
      own.setIndex(index.filter((_, i) => bones[index[i - (i % 3)] * 2] === bone))
      const m = new T.Mesh(own, material)
      m.matrixAutoUpdate = false
      m.userData.bone = bone
      m.castShadow = true
      this.poles.add(m)
    }
    g.dispose()
  }
}
