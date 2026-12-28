// People: the skier you play, dressed from a plain description (see OUTFITS), and everyone else.
import * as T from 'three'
import { Solids, solidMaterial, depthMaterial } from './solids.js'
import { clamp, mix, ease, sin, cos, abs, min, max, PI, TAU, atan2, turnTo, hypot, random } from './math.js'

// An outfit is only data, so that players can design their own later on.
export const OUTFITS = {
  classic: { name: 'Classic', jacket: '#ea5a23', panel: '#fffaf2', trim: '#c42712', trousers: '#172b49', boots: '#375679', buckle: '#ffbc2e', helmet: '#264468', band: '#ff5426', goggles: '#ffba38', glove: '#172b49', skis: '#ff4d22', tips: '#ffcf4f', poles: '#172b49', pack: '#395353', scarf: '#ffcf4f', skin: '#c98f6c' },
  glacier: { name: 'Glacier', jacket: '#1fa5b8', panel: '#eafcff', trim: '#0d5a78', trousers: '#20262e', boots: '#2e3a45', buckle: '#8ff0ff', helmet: '#f4f7f8', band: '#1fa5b8', goggles: '#5fd3ff', glove: '#20262e', skis: '#1c8fd0', tips: '#eafcff', poles: '#c9d4da', pack: '#22404e', scarf: '#ff7a59', skin: '#8a5a3c' },
  alpenrose: { name: 'Alpenrose', jacket: '#c2255c', panel: '#ffd8e4', trim: '#7d1138', trousers: '#ece6dc', boots: '#5b3850', buckle: '#ffd43b', helmet: '#2b2130', band: '#ff8fb1', goggles: '#c77dff', glove: '#2b2130', skis: '#e64980', tips: '#ffe066', poles: '#2b2130', pack: '#4a2f45', scarf: '#ffe066', skin: '#e3b08e' },
  retro: { name: 'Retro 86', jacket: '#ffd43b', panel: '#5f3dc4', trim: '#12b886', trousers: '#5f3dc4', boots: '#f03e3e', buckle: '#ffffff', helmet: '#12b886', band: '#ffd43b', goggles: '#ff6bd6', glove: '#f03e3e', skis: '#12b886', tips: '#ff6bd6', poles: '#ffd43b', pack: '#3b2a7a', scarf: '#ff6bd6', skin: '#6b4429' },
}

// Your skier, built like the one in the first version of the game. Faces -z.
export class Skier {
  constructor(stage, outfit) {
    this.stage = stage
    this.root = new T.Group()
    this.material = solidMaterial({ shine: 0.22, cap: 0 })
    this.depth = depthMaterial()
    this.casts = []
    this.p = { knee: 0.3, lean: 0, twist: 0, tuck: 0, arms: 0, spread: 0, bend: 0, air: 0, grab: 0, sit: 0, plant: 0 }
    this.dress(outfit)
    stage.scene.add(this.root)
    this.scarfPoints = Array.from({ length: 7 }, () => new T.Vector3())
    this.#scarf()
  }
  dress(o) {
    this.outfit = o
    for (const m of this.casts) this.stage.casters.splice(this.stage.casters.indexOf(m), 1)
    this.casts = []
    this.root.clear()
    const group = (p, x = 0, y = 0, z = 0) => {
      const g = new T.Group()
      g.position.set(x, y, z)
      p.add(g)
      return g
    }
    const mesh = (s, parent) => {
      const m = new T.Mesh(s.geometry(), this.material)
      this.stage.cast(m, this.depth, null)
      this.casts.push(this.stage.casters.at(-1))
      parent.add(m)
      return m
    }
    const B = () => new Solids()
    this.pivot = group(this.root, 0, 0.9, 0) // flips turn about the hips
    this.skis = group(this.pivot, 0, -0.9, 0)
    this.body = group(this.skis)
    this.chest = group(this.body)
    this.head = group(this.chest, 0, 0.756, -0.032)
    mesh(B().ball(0, 0.035, 0, 1, o.trousers, [0.215, 0.159, 0.178], 14), this.body)
    let b = B()
    b.bar([0, 0.035, 0], [0, 0.47, 0], 0.212, o.trim, 14, 0.262)
    b.ball(0, 0.485, 0, 1, o.jacket, [0.282, 0.177, 0.21], 16)
    b.bar([0, 0.095, 0], [0, 0.325, 0], 0.226, o.jacket, 14, 0.262)
    b.bar([0, 0.3, 0], [0, 0.4, 0], 0.264, o.panel, 14, 0.27)
    b.ball(0, 0.6, 0.0, 1, o.trim, [0.13, 0.08, 0.13], 10)
    b.ball(0, 0.294, 0.244, 1, o.pack, [0.176, 0.229, 0.101], 14).ball(0, 0.18, 0.31, 1, o.pack, [0.15, 0.09, 0.05], 12)
    for (const s of [-1, 1]) b.bar([s * 0.12, 0.146, 0.35], [s * 0.12, 0.453, 0.325], 0.016, o.buckle)
    mesh(b, this.chest)
    b = B()
    b.ball(0, -0.045, -0.03, 1, o.skin, [0.145, 0.165, 0.15], 14)
    b.ball(0, 0.027, 0.01, 1, o.helmet, [0.19, 0.18, 0.205], 18)
    b.bar([0, -0.012, 0.012], [0, 0.02, 0.012], 0.196, o.band, 18)
    b.as = 2
    b.ball(0, -0.012, -0.132, 1, o.goggles, [0.15, 0.066, 0.088], 14)
    b.as = 0
    for (const s of [-1, 1]) b.ball(s * 0.165, -0.06, 0.02, 1, o.trim, [0.045, 0.085, 0.075], 10)
    mesh(b, this.head)
    this.limbs = [-1, 1].map((s) => {
      const ski = group(this.skis, s * 0.17, 0, 0), arm = group(this.chest, 0.24 * s, 0.456, 0), fore = group(arm, s * 0.15, -0.24, 0.03)
      b = B()
      b.box(0, 0.03, 0.04, 0.1, 0.022, 1.72, '#141a22')
      b.box(0, 0.045, 0.04, 0.094, 0.012, 1.7, o.skis)
      for (const z of [0.62, 0.7, -0.74]) b.box(0, 0.053, z, 0.096, 0.008, 0.05, o.tips)
      b.box(0, 0.075, -0.9, 0.096, 0.02, 0.24, o.tips, [0.5, 0, 0])
      b.box(0, 0.1, -0.02, 0.09, 0.1, 0.34, '#1b2129')
      b.box(0, 0.19, 0, 0.13, 0.19, 0.24, o.boots)
      b.bar([0, 0.24, 0.02], [0, 0.4, -0.02], 0.085, o.boots, 10, 0.095)
      for (const y of [0.17, 0.25, 0.32]) b.box(0, y, -0.03, 0.15, 0.022, 0.2, o.buckle)
      mesh(b, ski)
      b = B()
      b.ball(0.02 * s, 0, 0, 1, o.jacket, [0.112, 0.112, 0.118], 12)
      b.bar([s * 0.02, 0, 0], [s * 0.15, -0.238, 0.032], 0.1, o.jacket, 10, 0.084)
      b.bar([s * 0.09, -0.137, 0.019], [s * 0.125, -0.19, 0.026], 0.096, o.panel, 10, 0.092)
      mesh(b, arm)
      b = B()
      b.ball(0, 0, 0, 1, o.trim, [0.088, 0.088, 0.088], 10)
      b.bar([0, 0, 0], [s * 0.04, -0.15, -0.215], 0.082, o.jacket, 10, 0.064)
      b.ball(s * 0.05, -0.165, -0.245, 1, o.glove, [0.07, 0.075, 0.08], 10)
      mesh(b, fore)
      const pole = group(fore, s * 0.05, -0.165, -0.245)
      b = B()
      b.bar([0, 0.1, -0.03], [0, -0.05, 0.015], 0.02, '#15191e', 6)
      b.bar([0, 0, 0], [0, -1.08, 0.3], 0.0095, o.poles, 6, 0.007)
      b.bar([0, -1.0, 0.278], [0, -1.012, 0.281], 0.05, '#1b2129', 8)
      mesh(b, pole)
      const thigh = mesh(B().bar([0, 0, 0], [0, 1, 0], 0.115, o.trousers, 10, 0.09), this.skis), shin = mesh(B().bar([0, 0, 0], [0, 1, 0], 0.088, o.trousers, 10, 0.1), this.skis)
      return { s, ski, arm, fore, pole, thigh, shin }
    })
    if (this.scarf) this.scarf.material.uniforms.uColour.value.set(o.scarf)
  }

  // A scarf that streams behind you.
  #scarf() {
    const n = 7, g = new T.BufferGeometry(), index = []
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 2 * 3), 3))
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 2 * 3).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 2 * 3), 3))
    g.setAttribute('aKind', new T.BufferAttribute(new Float32Array(n * 2), 1))
    for (let i = 1; i < n; i++) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1)
    g.setIndex(index)
    this.scarf = new T.Mesh(g, solidMaterial({ cap: 0, double: true }))
    this.scarf.material.uniforms.uColour = { value: new T.Color(this.outfit.scarf) }
    this.scarf.frustumCulled = false
    this.stage.scene.add(this.scarf)
  }
  #wave(dt, wind, still) {
    const P = this.scarfPoints, tip = new T.Vector3(0, 0.6, 0.12).applyMatrix4(this.chest.matrixWorld)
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
    const pos = this.scarf.geometry.attributes.position, col = this.scarf.geometry.attributes.color, c = this.scarf.material.uniforms.uColour.value
    for (let i = 0; i < P.length; i++) {
      const w = 0.055 - i * 0.003, a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], sx = -(b.z - a.z), sz = b.x - a.x, l = hypot(sx, sz) || 1, k = i % 2 ? 0.82 : 1
      for (const [j, s] of [[0, 1], [1, -1]]) {
        pos.setXYZ(i * 2 + j, P[i].x + (sx / l) * w * s, P[i].y + 0.03 * s, P[i].z + (sz / l) * w * s)
        col.setXYZ(i * 2 + j, c.r * k, c.g * k, c.b * k)
      }
    }
    pos.needsUpdate = col.needsUpdate = true
  }

  // Put the skier where the physics says, in a pose that fits what is going on.
  pose(s, input, dt, wind) {
    const p = this.p, to = (k, v, r = 9) => (p[k] = ease(p[k], v, r, dt)), air = s.air ? 1 : 0, v = s.speed, sit = s.sit || 0
    to('air', air, 8)
    to('sit', sit, 7)
    to('tuck', s.tuck * clamp(v / 9), 7)
    to('knee', clamp((s.sit ? 0.1 : 0.37) + s.crouch * 0.62 + s.landing * 0.6 + p.tuck * 0.42 + air * (s.airTime > 0.25 ? 0.34 : 0) + abs(s.edge) * 0.14, 0, 0.95), s.landing > 0.4 ? 24 : 11)
    const lean = s.air ? 0 : clamp(s.edge * clamp(v / 15) * (input.sharp ? 0.82 : 0.66), -0.85, 0.85)
    to('lean', lean, 8)
    to('twist', s.air ? 0 : clamp(-s.edge * 0.5 - clamp(s.slip, -0.8, 0.8) * 0.3, -0.7, 0.7), 7)
    to('spread', air * clamp(s.airTime * 2.2) * (s.grabbing || abs(s.flip) > 0.3 ? 0.25 : 1) + (s.rail ? 0.8 : 0) + s.brake * 0.3, 8)
    to('grab', s.grabbing ? 1 : 0, 11)
    const skating = s.skate * (v < 5.2 ? 1 : 0), beat = sin(s.time * 5.4) * skating
    this.root.position.set(s.x, s.y, s.z)
    // Skis lie flat on the snow; the body leans over them.
    const n = s.normal, fx = sin(s.yaw), fz = -cos(s.yaw)
    const up = new T.Vector3(n[0], n[1], n[2])
    if (!this.up) this.up = up.clone()
    if (s.air) up.lerp(new T.Vector3(0, 1, 0), 0.55).normalize()
    if (sit || s.rail) up.set(0, 1, 0)
    this.up.lerp(up, 1 - Math.exp(-dt * (s.air ? 3 : 15))).normalize()
    const f = new T.Vector3(fx, 0, fz), side = new T.Vector3().crossVectors(f, this.up).normalize(), ahead = new T.Vector3().crossVectors(this.up, side)
    this.root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side, this.up, ahead.negate()))
    this.pivot.rotation.set(0, 0, 0)
    this.pivot.position.set(0, 0.9, 0)
    if (s.crash > 0) {
      const t = s.tumble
      this.pivot.rotation.set(-t * 1.3, t * 0.35, sin(t * 0.9) * 0.9)
      this.pivot.position.y = 0.55 + 0.25 * abs(sin(t * 1.4))
    } else if (abs(s.flip) > 0.01) this.pivot.rotation.x = -s.flip
    const hipY = mix(0.94, 0.52, p.knee), back = mix(0.02, 0.3, p.knee) + p.tuck * 0.05
    this.skis.position.y = -0.9
    this.body.position.set(p.lean * 0.36 + (s.crash > 0 ? 0 : beat * 0.08), hipY - abs(p.lean) * 0.1, back * 0.72)
    this.body.rotation.set(0, p.twist * 0.5, -p.lean * 0.35)
    this.chest.rotation.set(-(0.3 + p.knee * 0.55 + p.tuck * 0.62 - p.air * 0.1) * (1 - p.sit), p.twist * 0.6, p.lean * 0.3)
    this.head.rotation.set((0.22 + p.knee * 0.4 + p.tuck * 0.5) * (1 - p.sit), -p.twist * 0.7 + s.edge * 0.25, -p.lean * 0.1)
    if (p.sit > 0.01) this.body.position.lerp(new T.Vector3(0, 0.62, 0.12), p.sit)
    const hip = new T.Vector3(), foot = new T.Vector3(), knee = new T.Vector3(), Y = new T.Vector3(0, 1, 0)
    for (const l of this.limbs) {
      const o = l.s, inner = o * p.lean > 0 ? 1 : 0, crashing = s.crash > 0 ? 1 : 0
      l.ski.position.set(o * (0.15 + s.brake * 0.05 + 0.05 * p.air) , (inner * abs(p.lean) * 0.12 + max(0, beat * o) * 0.16) * (1 - p.air) + p.grab * 0.12, inner * -abs(p.lean) * 0.14 - beat * o * 0.22)
      l.ski.rotation.set(-p.air * 0.1 + p.grab * 0.22 * o, (s.snow?.type !== 'x' ? s.brake * -o * 0.12 : 0) - skating * o * 0.3 + p.grab * o * 0.28 + crashing * o * 0.5, -p.lean * 0.85)
      hip.set(o * 0.1, 0, 0).applyEuler(this.body.rotation).add(this.body.position)
      foot.set(0, 0.36, 0).applyEuler(l.ski.rotation).add(l.ski.position)
      // The knee: where thigh and shin of fixed length meet, bent forwards.
      const T1 = 0.46, T2 = 0.42, d = clamp(hip.distanceTo(foot), 0.12, T1 + T2 - 0.01), a = (T1 * T1 - T2 * T2 + d * d) / (2 * d), h = Math.sqrt(max(0, T1 * T1 - a * a)), dir = foot.clone().sub(hip).normalize(), bend = new T.Vector3(o * 0.08 + p.lean * 0.25, 0, -1)
      bend.addScaledVector(dir, -bend.dot(dir)).normalize()
      knee.copy(hip).addScaledVector(dir, a).addScaledVector(bend, h)
      for (const [m, from, to] of [[l.thigh, hip, knee], [l.shin, knee, foot]]) {
        m.position.copy(from)
        const v3 = to.clone().sub(from)
        m.scale.y = v3.length()
        m.quaternion.setFromUnitVectors(Y, v3.normalize())
      }
      // Arms: forward and low when skiing, tucked, spread in the air, or reaching for the ski.
      const plant = max(0, s.edge * o) * clamp(v / 8) * (1 - p.tuck), push = skating * sin(s.time * 5.4 + PI / 2) * 0.8
      const swing = clamp(0.95 - p.tuck * 0.05 + plant * 0.2 + push - p.air * 0.35 + p.grab * (o > 0 ? 0.55 : -0.9) + p.sit * -0.35, -1, 2)
      l.arm.rotation.set(swing, 0, o * (0.1 + p.spread * 1.05 + abs(p.lean) * 0.25 - p.tuck * 0.16 - p.grab * (o > 0 ? 0.35 : -0.7)))
      l.fore.rotation.set(0.55 + p.tuck * 0.65 - p.spread * 0.35 - max(0, -push) * 0.5, -o * (0.25 + p.tuck * 0.35), 0)
      l.pole.rotation.set(-0.72 + p.tuck * -0.55 + plant * -0.35 + p.spread * 0.4, 0, o * 0.12 + p.spread * o * 0.2)
      l.pole.visible = p.sit < 0.5
    }
    this.root.updateMatrixWorld(true)
    this.#wave(min(dt, 0.05), wind, v < 3)
  }
  show(on) {
    this.root.visible = on
    this.scarf.visible = on
    this.root.traverse((o) => o.isMesh && (o.visible = on))
  }
}

// ---- Everyone else (from RC Flight Sim, src/world/skiers.js). White takes the jacket's colour. ----
const jacket = '#ffffff', trousers = '#191d24', boots = '#2c2f33', skin = '#8a6048'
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
export class Crowd {
  constructor(world, stage, count) {
    this.world = world
    const rnd = random(31), runs = world.pistes.filter((r) => r.snow !== 'park')
    this.list = []
    for (let k = 0; k < count; k++) {
      const run = runs[k % runs.length], quick = run.colour === 'black' ? 3 : 0
      this.list.push({ run, d: rnd() * run.length, speed: 6 + quick + rnd() * 7, wave: 26 + rnd() * 26, swing: 0.25 + rnd() * 0.4, off: (rnd() - 0.5) * 0.5, x: 0, z: 0 })
    }
    const g = standing(), tint = new Float32Array(count * 3), c = new T.Color()
    for (let i = 0; i < count; i++) c.setHSL(rnd(), 0.7, 0.36 + rnd() * 0.26).toArray(tint, i * 3)
    this.colours = tint
    this.tint = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
    g.setAttribute('iTint', this.tint)
    this.mesh = new T.InstancedMesh(g, solidMaterial({ tinted: true, cap: 0.3 }), count)
    this.mesh.frustumCulled = false
    stage.scene.add(stage.cast(this.mesh, depthMaterial(), null))
    this.o = new T.Object3D()
    this.o.rotation.order = 'YXZ'
  }
  #place(q, d) {
    const p = this.world.onRun(q.run, clamp(d, 0, q.run.length)), l = hypot(p.dx, p.dz) || 1, a = (q.off + q.swing * sin((d / q.wave) * TAU)) * max(0, p.w - 3)
    return [p.x + (-p.dz / l) * a, p.z + (p.dx / l) * a]
  }
  update(dt, eye, deform) {
    let n = 0
    const { o, world } = this
    for (const [i, q] of this.list.entries()) {
      q.d += q.speed * dt
      if (q.d > q.run.length) q.d = 0
      const near = abs(q.x - eye.x) + abs(q.z - eye.z) < 900 || q.x === 0
      if (!near && Math.random() < 0.93) continue
      const [x, z] = this.#place(q, q.d), was = q.x ? [q.x, q.z] : null
      q.x = x
      q.z = z
      const dist = hypot(x - eye.x, z - eye.z)
      if (dist > 700) continue
      const [x1, z1] = this.#place(q, q.d + 1.2), [x2, z2] = this.#place(q, q.d + 2.4), high = world.deck(x, z, 1e4), y = high && q.run.n === high.b.over ? high.top : world.height(x, z), y1 = high && q.run.n === high.b.over ? high.top : world.height(x1, z1)
      const yaw = atan2(x1 - x, z1 - z), turn = turnTo(yaw, atan2(x2 - x1, z2 - z1))
      o.position.set(x, y, z)
      o.rotation.set(-atan2(y1 - y, max(0.2, hypot(x1 - x, z1 - z))), yaw, -clamp(turn * q.speed * 0.28, -0.5, 0.5))
      o.scale.setScalar(max(0.001, min(1, q.d / 6, (q.run.length - q.d) / 6)))
      o.updateMatrix()
      this.mesh.setMatrixAt(n, o.matrix)
      this.tint.setXYZ(n++, this.colours[i * 3], this.colours[i * 3 + 1], this.colours[i * 3 + 2])
      if (was && dist < 240 && hypot(was[0] - x, was[1] - z) < 6) {
        const rx = cos(yaw) * 0.14, rz = -sin(yaw) * 0.14
        for (const s of [-1, 1]) deform.groove(was[0] + rx * s, was[1] + rz * s, x + rx * s, z + rz * s, 0.05, 0.035, 0.02, 0)
      }
    }
    this.mesh.count = n
    this.mesh.visible = n > 0
    this.mesh.instanceMatrix.needsUpdate = this.tint.needsUpdate = true
  }
}
