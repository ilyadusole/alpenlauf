// Lets the clothes of tailor.js move: the net of net.js, and how what is seen hangs on it. The shaders move each point along with the
// three of the net that it hangs on, and turn it a little. On the mountain it really hangs, or is a blend of recorded movements, just
// like the skirt in hang.js: the setting for both is in graphics.js.
import * as T from 'three'
import { Net } from './net.js'
import { Away, Core, forNets } from './away.js'
import { Taut } from './taut.js'
import { Skeleton } from './skeleton.js'
import { glide, move } from './stance.js'
import { clamp, min, abs, sin } from './math.js'

const WIDE = 256 // of the picture that the shaders read: two dots for each point, how far it moves and how much it turns
export const looseUniforms = () => ({ uNet: { value: null }, uLoose: { value: 0 } })
export const LOOSE = /* glsl */ `
attribute vec4 aHung; uniform highp sampler2D uNet; uniform float uLoose;
void loosen(out vec3 way, out vec3 turn) {
  way = turn = vec3(0.0);
  if (uLoose < 0.5 || aHung.x < 0.5) return;
  vec3 much = vec3(floor(aHung.w / 256.0), mod(aHung.w, 256.0), 0.0) / 255.0; much.z = 1.0 - much.x - much.y;
  for (int k = 0; k < 3; k++) {
    float at = k == 0 ? aHung.x : k == 1 ? aHung.y : aHung.z, m = k == 0 ? much.x : k == 1 ? much.y : much.z;
    if (at < 0.5) continue;
    int i = int(at + 0.5) * 2; ivec2 p = ivec2(i % ${WIDE}, i / ${WIDE});
    way += m * texelFetch(uNet, p, 0).xyz; turn += m * texelFetch(uNet, p + ivec2(1, 0), 0).xyz;
  }
}`

// The picture for `n` points of a net, and for elastic straps if there are any: see taut.js. The first one is for what hangs on nothing.
class Picture {
  constructor(n, uniforms, taut) {
    this.taut = taut && new Taut(taut)
    this.n = n
    const high = Math.ceil((2 * (n + (taut ? taut.edges : 0) + 1)) / WIDE)
    this.uniforms = uniforms
    this.dots = new Float32Array(WIDE * high * 4)
    this.texture = new T.DataTexture(this.dots, WIDE, high, T.RGBAFormat, T.FloatType)
    this.texture.needsUpdate = true
    uniforms.uNet.value = this.texture
    uniforms.uLoose.value = 1
  }
  // `way`: how far the net moves, if it does. `bones`: the matrices of the bones, one after the other.
  show(way, bones) {
    if (way) this.#put(way, 8)
    if (this.taut) this.taut.step(bones), this.#put(this.taut.way, (this.n + 1) * 8)
    this.texture.needsUpdate = true
  }
  #put(way, o) {
    const { dots } = this
    for (let i = 0; i < way.length; i += 3, o += 4) (dots[o] = way[i]), (dots[o + 1] = way[i + 1]), (dots[o + 2] = way[i + 2])
  }
  dispose() {
    this.texture.dispose()
    if (this.uniforms.uNet.value === this.texture) this.uniforms.uLoose.value = 0
  }
}

/** The clothes in the changing room. `net` is from `sewn`, and `body` has the skeleton that they are on. */
export class Worn {
  constructor(net, body, uniforms, taut) {
    this.body = body
    this.net = new Net(net)
    this.picture = new Picture(net.n, uniforms, taut)
  }
  follow(dt, air = {}) {
    const { skeleton } = this.body
    this.body.updateMatrixWorld(true)
    skeleton.update()
    // As if there were wind from the front, as fast as they ski.
    const { speed = 0, edge = 0 } = air, gust = min(1, speed / 24)
    if (this.net.n) this.net.step(dt, skeleton.boneMatrices, [0, -1, 0], [-edge * SWING * 0.6, 0, -min(PUSH, speed * 0.25)], 11 * gust, [0, 0, -speed])
    this.picture.show(this.net.way, skeleton.boneMatrices)
  }
  dispose() {
    this.picture.dispose()
  }
}

const PUSH = 2.6, SWING = 5 // the most that the air and that a turn may do to cloth (m/s²)
/** What the skier's clothes feel on the mountain, seen from the skier: how the bones stand, which way is down, what pulls, and in `air` how the air comes at them (m/s). */
export class Felt {
  constructor(skeleton) {
    Object.assign(this, { skeleton, bones: skeleton.uniform.value.map(() => new T.Matrix4()), list: new Float32Array(skeleton.uniform.value.length * 16), back: new T.Matrix4(), turned: new T.Matrix3(), below: new T.Vector3(0, -1, 0), force: new T.Vector3(), air: [0, 0, 0], v: new T.Vector3(), a: new T.Vector3(), was: null, gust: 0 })
  }
  /** `speed` and `wind` are [x, y, z] of the skier and the air (m/s). */
  follow(dt, speed, wind) {
    const { skeleton, bones, list, back, turned, below, force, v, a } = this
    back.copy(skeleton.root.matrixWorld).invert()
    skeleton.uniform.value.forEach((m, i) => bones[i].multiplyMatrices(back, m).toArray(list, i * 16))
    if (!dt) return
    turned.setFromMatrix4(back)
    // The air blows it back, though no more than looks good. In a turn it swings outwards.
    force.fromArray(wind).sub(v.fromArray(speed)).applyMatrix3(turned).toArray(this.air)
    force.fromArray(wind).sub(v).multiplyScalar(0.25).clampLength(0, PUSH)
    if (this.was) force.add(a.copy(this.was).sub(v).divideScalar(dt).multiplyScalar(0.5).clampLength(0, SWING))
    this.was = (this.was || new T.Vector3()).copy(v)
    this.gust = min(1, v.length() / 24)
    force.applyMatrix3(turned)
    below.set(0, -1, 0).applyMatrix3(turned)
  }
  /** All of it for `step` of net.js. */
  told(dt) {
    return [dt, this.list, this.below.toArray(), this.force.toArray(), 11 * this.gust, this.air]
  }
}

/** The same for the ends of a scarf there. */
export function flutter(ends, body, dt, { speed = 0, edge = 0 } = {}) {
  body.updateMatrixWorld(true)
  body.skeleton.update()
  ends.step(dt, body.skeleton.boneMatrices, [0, -1, 0], [-edge * SWING * 0.6, 0, -min(PUSH, speed * 0.25)], [0, 0, -speed])
}
let core = null // one for all clothes, from the first ones on
/** Clothes that really hang on the mountain: on another core of the processor, or else `here`. */
export class Moving {
  constructor(net, uniforms, taut) {
    this.net = net
    this.away = new Away(net, net.n * 6, (core ||= new Core(forNets(import.meta.url))))
    this.here = null
    this.picture = new Picture(net.n, uniforms, taut)
  }
  follow(dt, felt) {
    const how = felt.told(min(dt, 0.05))
    if (!this.away.step(...how)) (this.here ||= new Net(this.net)).step(...how)
    this.picture.show((this.here || this.away).way, felt.list)
  }
  dispose() {
    this.away.dispose()
    this.picture.dispose()
  }
}

/** Clothes that only go with the body, but for the elastic straps. */
export class Still {
  constructor(net, uniforms, taut) {
    this.picture = new Picture(net.n, uniforms, taut)
  }
  follow(dt, felt) {
    this.picture.show(null, felt.list)
  }
  dispose() {
    this.picture.dispose()
  }
}

// ---- Recorded ----
const BEAT = 0.5, FRAMES = 6 // how long one flutter in the wind takes (s), and in how many pictures
// The movements that are recorded: how the skier does them, how hard they are pulled to the side (m/s²), and what tells how much of it there is.
const MOVES = [
  [{ speed: 17, edge: -0.95 }, -9, (p) => p.lean],
  [{ speed: 17, edge: 0.95 }, 9, (p) => p.lean],
  [{ speed: 24, tuck: 1 }, 0, (p) => p.tuck],
  [{ speed: 14, air: true, airTime: 0.55, vy: -5 }, 0, (p) => p.air],
  [{ sit: 1 }, 0, (p) => p.sit],
]
/**
 * Goes through all of the movements. `follow(dt, speed, wind)` moves the cloth on, and `take()` tells its shape. What comes back is the shape
 * while gliding, the way there from it for each movement and each picture of the flutter, and how much of each movement there was.
 */
export function record(skeleton, follow, take) {
  const out = [], much = [], even = { speed: 13 }
  let time = 0
  glide(skeleton)
  const go = (state, side, seconds, dt = 1 / 30) => {
    for (let k = Math.round(seconds / dt); k > 0; k--) {
      time += dt
      move(skeleton, state, time, dt)
      follow(dt, [side * time, state.vy || 0, -(state.speed || 0)], [side * time, 0, 0])
    }
  }
  go(even, 0, 0.6)
  const waves = Array.from({ length: FRAMES }, () => (go(even, 0, BEAT / FRAMES, BEAT / FRAMES / 3), take())), base = waves[0].map((_, i) => waves.reduce((sum, w) => sum + w[i], 0) / FRAMES)
  for (const [state, side, of] of MOVES) {
    go(state, side, 0.55)
    out.push(take())
    much.push(of(skeleton.p))
  }
  return { base, much, moves: [...out, ...waves].map((w) => w.map((v, i) => v - base[i])) }
}
/** Tells how much of each recorded movement there is now. */
export class Mix {
  constructor({ much, moves }) {
    Object.assign(this, { much, moves, time: 0, last: null, springs: ['lean', 'tuck', 'air', 'sit'].map((name) => ({ name, x: 0, v: 0 })) })
  }
  /** `vy`: how fast the skier goes up. `p`: how the skeleton stands. What comes back are [amount, way]. */
  step(dt, vy, p, speed) {
    const { springs, much, moves } = this, [lean, tuck, air, sit] = springs
    dt = min(dt, 0.05)
    this.time += dt
    // It lags behind, and swings on a little. Every bump throws it up.
    if (this.last !== null) air.v -= clamp(vy - this.last, -5, 5) * 0.35 * (1 - p.sit)
    this.last = vy
    for (const s of springs) for (let k = 0, many = Math.ceil(dt / 0.01); k < many; k++) {
      s.v += ((p[s.name] - s.x) * 170 - s.v * 11) * (dt / many)
      s.x += s.v * (dt / many)
    }
    const side = lean.x + clamp(speed / 24) * (1 - p.sit) * abs(much[1]) * (0.5 * sin(this.time * 2.6) + 0.27 * sin(this.time * 6.1 + 1))
    const amount = [clamp(side / much[0], 0, 1.25), clamp(side / much[1], 0, 1.25), clamp(tuck.x / much[2], -0.15, 1.15), clamp(air.x / much[3], -0.3, 1.15), clamp(sit.x / much[4], -0.1, 1.1)]
    // The flutter goes round and round, from one picture to the next.
    const at = ((this.time / BEAT) * FRAMES) % FRAMES, k = Math.floor(at), blow = clamp(speed / 13, 0, 1.4) * (1 - clamp(p.sit))
    return [...amount.map((a, i) => [a, moves[i]]), [blow * (1 - at + k), moves[MOVES.length + k]], [blow * (at - k), moves[MOVES.length + ((k + 1) % FRAMES)]]].filter(([a]) => abs(a) > 0.002)
  }
  blend(base, now, ...how) {
    const parts = this.step(...how)
    now.set(base)
    for (const [a, way] of parts) for (let i = 0; i < now.length; i++) now[i] += way[i] * a
    return now
  }
}
/** Clothes as a blend of what is recorded here, on `joints` like those of the skier. */
export class Replayed {
  constructor(net, uniforms, joints, taut) {
    const skeleton = new Skeleton(), cloth = (this.cloth = new Net(net))
    cloth.gusts = false // `Mix` has them
    skeleton.fit(joints)
    const felt = new Felt(skeleton)
    this.shapes = record(skeleton, (dt, ...air) => (felt.follow(dt, ...air), cloth.step(...felt.told(dt))), () => cloth.way.slice())
    this.mix = new Mix(this.shapes)
    this.now = new Float32Array(net.n * 6)
    this.picture = new Picture(net.n, uniforms, taut)
  }
  follow(dt, felt, vy, p, speed) {
    this.picture.show(this.cloth.within(this.mix.blend(this.shapes.base, this.now, dt, vy, p, speed)), felt.list)
  }
  dispose() {
    this.picture.dispose()
  }
}

// ---- The ends of a scarf ----
/** A mesh for `ends`, a `Scarf` of scarf.js, painted like what is around the neck: see suit.js. `freshen` shows how it hangs now. */
export function scarfGeometry(ends) {
  const g = new T.BufferGeometry(), set = (name, array, size) => g.setAttribute(name, new T.BufferAttribute(array, size)), { count } = ends, all = (...v) => Float32Array.from({ length: count * v.length }, (_, i) => v[i % v.length])
  set('position', ends.position, 3), set('normal', ends.normal, 3), set('aRest', ends.rest, 3), set('aWear', all(4, 0, -1, 0), 4), set('aPaint', all(1, 1, 1, 0), 4), set('color', all(1, 1, 1), 3), set('aHung', all(0, 0, 0, 0), 4)
  g.setIndex(new T.BufferAttribute(ends.index, 1))
  return g
}
export const freshen = (g) => (g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true)
