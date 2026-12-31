// People: the skier you play, and everyone else.
import * as T from 'three'
import { Solids, solidMaterial, depthMaterial } from './solids.js'
import { Skeleton, boneIndex } from './skeleton.js'
import { dress, LENS } from './wardrobe.js'
import { rebuild } from './tailor.js'
import { Swaying, Recorded } from './hang.js'
import { Felt, Moving, Replayed, Still } from './loose.js'
import { suitUniforms, dye } from './suit.js'
import { clamp, mix, ease, sin, cos, abs, min, max, PI, TAU, atan2, turnTo, hypot, random } from './math.js'

const ROUND = new T.Matrix4().makeRotationY(PI) // the cloth faces the other way
// Your skier: one mesh, dressed from an outfit, that follows the bones of a skeleton.
export class Skier {
  constructor(stage, world, outfit) {
    this.stage = stage
    this.world = world
    this.skeleton = new Skeleton()
    this.suit = suitUniforms()
    // The bones as you see them. Through your own eyes you see no head, though your shadow has one.
    this.seen = { value: [...this.skeleton.uniform.value] }
    this.gone = new T.Matrix4()
    this.inside = new T.Vector3()
    this.eyes = new T.Vector3()
    this.mesh = new T.Mesh(new T.BufferGeometry(), solidMaterial({ shine: 0.22, cap: 0, bones: this.seen, suit: this.suit }))
    this.mesh.frustumCulled = false
    this.mesh.matrixAutoUpdate = false
    // Goggles and glasses, which one can see through.
    this.lens = new T.Mesh(new T.BufferGeometry(), solidMaterial({ cap: 0, bones: this.seen, suit: this.suit, lens: true }))
    this.lens.frustumCulled = false
    this.lens.matrixAutoUpdate = false
    this.lens.renderOrder = 6
    // A skirt that moves, if that is wanted: it is a mesh of its own.
    this.skirt = new T.Mesh(new T.BufferGeometry(), solidMaterial({ shine: 0.22, cap: 0, suit: this.suit, double: true }))
    this.skirt.frustumCulled = this.skirt.matrixAutoUpdate = false
    this.outfit = outfit
    this.dress(outfit)
    stage.scene.add(this.mesh, this.lens, this.skirt)
    stage.cast(this.skirt, depthMaterial(), null)
    stage.cast(this.mesh, depthMaterial(this.skeleton.uniform, { uNet: this.suit.uNet, uLoose: this.suit.uLoose }), null)
    this.felt = new Felt(this.skeleton)
    this.scarfPoints = Array.from({ length: 7 }, () => new T.Vector3())
    this.#scarf()
  }
  dress(o) {
    this.worn = null
    this.outfit = o
    this.#wear(dress(o))
    this.#sway(null)
    this.skeleton.fit()
    this.scarfless = false
    if (this.scarf) this.scarf.material.uniforms.uColour.value.set(o.scarf)
  }
  // Someone from the designer: `made` is what tailor.js made of them, and `kit` their clothes.
  become(made, kit) {
    this.worn = { all: [{ made, kit }, ...(made.less || [])], off: 0 }
    this.#put(made, kit)
  }
  /** Takes off the outermost layer, and after the last one puts all of them on again. Returns what came off, or '' if all is on again. */
  strip() {
    const { worn } = this, next = (worn.off = (worn.off + 1) % worn.all.length), { made, kit, name = '' } = worn.all[next]
    this.#put(made, kit)
    return name
  }
  /** What `strip` takes off next, '' if it puts all on again, and null if there is nothing to take off. */
  get next() {
    const { worn } = this
    return worn?.all.length > 1 ? (worn.all[worn.off + 1]?.name ?? '') : null
  }
  #put(made, kit) {
    const sways = !!made.skirt && this.stage.quality.sway
    this.#wear(rebuild(made), sways)
    this.skeleton.fit(made.joints)
    this.#sway(sways ? made.skirt : null, made)
    dye(this.suit, { ...kit, cover: made.cover })
    this.scarfless = kit.neck !== 'scarf'
    this.scarf.material.uniforms.uColour.value.set(kit.scarf)
    this.show(this.mesh.visible)
  }
  #sway(live, made) {
    const { sway } = this.stage.quality, { suit } = this
    this.sway?.dispose()
    this.sway = live && new (sway === 'live' ? Swaying : Recorded)(live, this.skeleton)
    // The other clothes.
    this.loose?.dispose()
    this.loose = made?.net.n && sway ? (sway === 'live' ? new Moving(made.net, suit, made.taut) : new Replayed(made.net, suit, made.joints, made.taut)) : made?.taut ? new Still(made.net, suit, made.taut) : null
    this.skirt.visible = !!live && this.mesh.visible
    if (live) this.skirt.geometry = this.sway.geometry
  }
  // `sways`: without the skirt that is baked in.
  #wear(g, sways) {
    const wear = g.attributes.aWear?.array, paint = g.attributes.aPaint.array, all = g.index.array, plain = [], lenses = []
    for (let i = 0; i < all.length; i += 3) if (!sways || wear[all[i] * 4] !== 7) (paint[all[i] * 4 + 3] === LENS * 85 ? lenses : plain).push(all[i], all[i + 1], all[i + 2])
    const pane = new T.BufferGeometry()
    for (const [name, a] of Object.entries(g.attributes)) pane.setAttribute(name, a)
    pane.setIndex(lenses)
    g.setIndex(plain)
    this.mesh.geometry.dispose()
    this.lens.geometry.dispose()
    this.mesh.geometry = g
    this.lens.geometry = pane
  }
  reset() {
    this.skeleton.reset()
  }

  // A scarf that streams behind you.
  #scarf() {
    const n = 7, g = new T.BufferGeometry(), index = []
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 2 * 3), 3))
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 2 * 3).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    g.setAttribute('aPaint', new T.BufferAttribute(new Float32Array(n * 2 * 4), 4))
    for (let i = 1; i < n; i++) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1)
    g.setIndex(index)
    this.scarf = new T.Mesh(g, solidMaterial({ cap: 0, double: true }))
    this.scarf.material.uniforms.uColour = { value: new T.Color(this.outfit.scarf) }
    this.scarf.frustumCulled = false
    this.stage.scene.add(this.scarf)
  }
  #wave(dt, wind, still) {
    const P = this.scarfPoints, tip = new T.Vector3(0, 0.06, 0.1).applyMatrix4(this.skeleton.bone.neck.matrixWorld)
    if (P[0].distanceTo(tip) > 4) for (const p of P) p.copy(tip)
    P[0].copy(tip)
    const t = (this.clock = (this.clock || 0) + dt)
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i]
      b.y -= 2.4 * dt * (still ? 1 : 0.35)
      b.x += (wind.x * 0.3 + sin(t * 9 + i * 1.3) * 0.5) * dt * i * 0.4
      b.z += (wind.z * 0.3 + cos(t * 8 + i) * 0.5) * dt * i * 0.4
      b.y += sin(t * 11 + i * 1.7) * 0.4 * dt * i * (still ? 0.1 : 0.5)
      const d = b.clone().sub(a)
      b.copy(a).addScaledVector(d.normalize(), 0.12)
    }
    const pos = this.scarf.geometry.attributes.position, col = this.scarf.geometry.attributes.aPaint, c = this.scarf.material.uniforms.uColour.value
    for (let i = 0; i < P.length; i++) {
      const w = 0.055 - i * 0.003, a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], sx = -(b.z - a.z), sz = b.x - a.x, l = hypot(sx, sz) || 1, k = i % 2 ? 0.82 : 1
      for (const [j, s] of [[0, 1], [1, -1]]) {
        pos.setXYZ(i * 2 + j, P[i].x + (sx / l) * w * s, P[i].y + 0.03 * s, P[i].z + (sz / l) * w * s)
        col.setXYZ(i * 2 + j, ...[c.r, c.g, c.b].map((v) => Math.sqrt(v * k)))
      }
    }
    pos.needsUpdate = col.needsUpdate = true
  }

  pose(s, input, dt, wind) {
    this.skeleton.pose(s, input, dt, this.world)
    // The eyes stay above the neck: the head nods too much to look through.
    const { neck, chest } = this.skeleton.bone
    this.eyes.set(0, 0.22, 0).transformDirection(this.skeleton.root.matrixWorld).multiplyScalar(0.22).add(this.inside.setFromMatrixPosition(neck.matrixWorld))
    // All of the head in one point, inside the chest.
    this.gone.makeScale(0, 0, 0).setPosition(this.inside.setFromMatrixPosition(chest.matrixWorld))
    this.#wave(min(dt, 0.05), wind, s.speed < 3)
    if (this.sway || this.loose) {
      const { felt } = this, how = [s.vy || 0, this.skeleton.p, s.speed]
      felt.follow(dt, [s.vx || 0, s.vy || 0, s.vz || 0], [wind.x, 0, wind.z])
      this.sway?.follow(dt, felt, ...how)
      this.loose?.follow(dt, felt, ...how)
    }
    if (this.sway) {
      this.skirt.matrix.copy(this.skeleton.root.matrixWorld).multiply(ROUND)
      this.skirt.matrixWorld.copy(this.skirt.matrix)
    }
  }
  // `own`: seen through their own eyes.
  show(on, own = false) {
    this.skeleton.own = own
    for (const name of ['neck', 'head']) this.seen.value[boneIndex[name]] = own ? this.gone : this.skeleton.uniform.value[boneIndex[name]]
    this.mesh.visible = on
    this.lens.visible = on && !own
    this.skirt.visible = on && !!this.sway
    this.scarf.visible = on && !own && !this.scarfless
  }
}

// ---- Everyone else (from RC Flight Sim, src/world/skiers.js). White takes the jacket's colour. ----
const jacket = '#ffffff', trousers = '#191d24', boots = '#2c2f33', skin = '#8a6048'
// The same from so far off that only its colours show.
function distant() {
  const s = new Solids()
  s.box(0, 0.05, 0.1, 0.32, 0.05, 1.6, '#3b6ea8').box(0, 0.5, 0.04, 0.3, 0.76, 0.2, trousers, [0.08, 0, 0]).box(0, 1.12, 0.02, 0.38, 0.58, 0.28, jacket, [0.2, 0, 0]).box(0, 1.58, 0.18, 0.23, 0.27, 0.24, '#22262b')
  return s.geometry()
}
function standing() {
  const s = new Solids()
  for (const x of [-0.13, 0.13]) {
    s.box(x, 0.03, 0.08, 0.075, 0.025, 1.6, '#3b6ea8').box(x, 0.08, 0.93, 0.075, 0.025, 0.24, '#3b6ea8', [-0.45, 0, 0]).box(x, 0.14, 0, 0.11, 0.2, 0.28, boots)
    s.bar([x, 0.2, 0], [x, 0.52, 0.17], 0.075, trousers, 6).bar([x, 0.52, 0.17], [x * 0.9, 0.86, -0.1], 0.09, trousers, 6)
  }
  s.bar([0, 0.84, -0.1], [0, 1.34, 0.12], 0.16, jacket, 8, 0.19).ball(0, 1.36, 0.12, 0.19, jacket, [1.1, 0.7, 0.9], 8)
  s.ball(0, 1.58, 0.19, 0.12, skin, [1, 1.1, 1], 8).ball(0, 1.62, 0.17, 0.142, '#22262b', [1, 0.95, 1.05], 8).box(0, 1.59, 0.3, 0.2, 0.08, 0.04, '#d58a2a')
  for (const x of [-1, 1]) {
    s.bar([x * 0.2, 1.36, 0.12], [x * 0.33, 1.12, 0.2], 0.06, jacket, 6).bar([x * 0.33, 1.12, 0.2], [x * 0.32, 1.05, 0.46], 0.05, jacket, 6)
    s.ball(x * 0.32, 1.05, 0.5, 0.06, boots, [1, 1, 1], 6).bar([x * 0.33, 1.12, 0.5], [x * 0.46, 0.3, -0.42], 0.012, '#8d9499', 4)
  }
  return s.geometry()
}
export function seatedSkier() {
  const s = new Solids()
  s.bar([0, 0.12, -0.02], [0, 0.62, -0.1], 0.17, jacket, 8, 0.18).ball(0, 0.62, -0.1, 0.18, jacket, [1.1, 0.6, 0.9], 8)
  s.ball(0, 0.84, -0.06, 0.12, skin, [1, 1.1, 1], 8).ball(0, 0.88, -0.08, 0.142, '#22262b', [1, 0.95, 1.05], 8).box(0, 0.85, 0.05, 0.2, 0.08, 0.04, '#d58a2a')
  for (const x of [-0.1, 0.1]) {
    s.bar([x, 0.1, 0], [x, 0.12, 0.46], 0.085, trousers, 6).bar([x, 0.12, 0.46], [x, -0.32, 0.54], 0.07, trousers, 6)
    s.box(x, -0.38, 0.56, 0.11, 0.2, 0.28, boots).box(x, -0.49, 0.66, 0.075, 0.03, 1.5, '#a83b3b', [0.12, 0, 0]).bar([x * 1.9, 0.56, -0.08], [x * 2.1, 0.3, 0.24], 0.055, jacket, 6)
  }
  return s.geometry()
}

// Skiers coming down the pistes in linked turns. They leave tracks too.
// Skiers too far off to be drawn are only moved this often (s), taking turns.
const FAR_STEP = 0.25
const FEW = 60 // m, from here on they are drawn in a few boxes
export class Crowd {
  constructor(world, stage, count) {
    this.world = world
    const rnd = random(31), runs = world.pistes.filter((r) => r.snow !== 'park')
    this.list = []
    for (let k = 0; k < count; k++) {
      const run = runs[k % runs.length], quick = run.colour === 'black' ? 3 : 0
      this.list.push({ run, d: rnd() * run.length, wait: (k / count) * FAR_STEP, speed: 6 + quick + rnd() * 7, wave: 26 + rnd() * 26, swing: 0.25 + rnd() * 0.4, off: (rnd() - 0.5) * 0.5, x: 0, z: 0 })
    }
    const g = standing(), tint = new Float32Array(count * 3), c = new T.Color()
    for (let i = 0; i < count; i++) c.setHSL(rnd(), 0.7, 0.36 + rnd() * 0.26).toArray(tint, i * 3)
    this.colours = tint
    // Close by, and beyond FEW metres.
    const material = solidMaterial({ tinted: true, cap: 0.3 })
    this.sets = [g, distant()].map((g) => {
      const tint = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3), mesh = new T.InstancedMesh(g, material, count)
      g.setAttribute('iTint', tint)
      mesh.frustumCulled = false
      stage.scene.add(mesh)
      return { mesh, tint, n: 0 }
    })
    stage.cast(this.sets[0].mesh, depthMaterial(), null)
    this.o = new T.Object3D()
    this.o.rotation.order = 'YXZ'
  }
  #place(q, d) {
    const p = this.world.onRun(q.run, clamp(d, 0, q.run.length)), l = hypot(p.dx, p.dz) || 1, a = (q.off + q.swing * sin((d / q.wave) * TAU)) * max(0, p.w - 3)
    return [p.x + (-p.dz / l) * a, p.z + (p.dx / l) * a]
  }
  // The snow under this skier, which on a bridge is the deck.
  #ground(q, x, z) {
    const high = this.world.deck(x, z, 1e4)
    return high && q.run.n === high.b.over ? high.top : this.world.height(x, z)
  }
  update(dt, eye, deform, frustum) {
    const { o, sets } = this, ball = (this.ball ||= new T.Sphere(new T.Vector3(), 4))
    for (let i = 0; i < this.list.length; i++) {
      const q = this.list[i]
      q.d += q.speed * dt
      if (q.d > q.run.length) q.d %= q.run.length
      const near = hypot(q.x - eye.x, q.z - eye.z) < 720 || q.x === 0
      q.wait -= dt
      if (!near && q.wait > 0) continue
      q.wait = FAR_STEP
      const [x, z] = this.#place(q, q.d), was = q.x ? [q.x, q.z] : null
      q.x = x
      q.z = z
      const dist = hypot(x - eye.x, z - eye.z)
      if (dist > 700) continue
      const [x1, z1] = this.#place(q, q.d + 1.2), [x2, z2] = this.#place(q, q.d + 2.4), y = this.#ground(q, x, z), y1 = this.#ground(q, x1, z1)
      const yaw = atan2(x1 - x, z1 - z), turn = turnTo(yaw, atan2(x2 - x1, z2 - z1))
      o.position.set(x, y, z)
      o.rotation.set(-atan2(y1 - y, max(0.2, hypot(x1 - x, z1 - z))), yaw, -clamp(turn * q.speed * 0.28, -0.5, 0.5))
      o.scale.setScalar(max(0.001, min(1, q.d / 6, (q.run.length - q.d) / 6)))
      // Those close behind you still cast a shadow.
      ball.center.copy(o.position)
      if (dist < 45 || frustum.intersectsSphere(ball)) {
        o.updateMatrix()
        const s = sets[dist < FEW ? 0 : 1]
        s.mesh.setMatrixAt(s.n, o.matrix)
        s.tint.setXYZ(s.n++, this.colours[i * 3], this.colours[i * 3 + 1], this.colours[i * 3 + 2])
      }
      if (dt > 0 && was && dist < 240 && hypot(was[0] - x, was[1] - z) < 6) {
        const rx = cos(yaw) * 0.14, rz = -sin(yaw) * 0.14
        for (const s of [-1, 1]) deform.groove(was[0] + rx * s, was[1] + rz * s, x + rx * s, z + rz * s, 0.05, 0.012, 0.008, 0, 1, deform.theirs)
      }
    }
    for (const s of sets) {
      s.mesh.visible = s.n > 0
      if (s.n) for (const a of [s.mesh.instanceMatrix, s.tint]) {
        a.clearUpdateRanges()
        a.addUpdateRange(0, s.n * a.itemSize)
        a.needsUpdate = true
      }
      s.mesh.count = s.n
      s.n = 0
    }
  }
}
