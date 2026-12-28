// The distance, for phones. Mountains and forests far off hardly change from one frame to the next,
// so they are drawn into two panoramas, a piece at a time, and the game only draws what lies within
// EDGE metres. One holds the mountains beyond the map, which you never come close to: it is hardly
// ever renewed. The other holds the rest, in front of it. Both remember how far away everything in
// them is, so they can be shifted to fit as you move on.
import * as T from 'three'
import { U, COMMON, SKY } from './light.js'
import { max, floor, abs } from './math.js'

export const EDGE = 1000 // m, where the panorama takes over
export const LIVE = 0, FAR_OFF = 1, BEYOND = 2 // layers: drawn every frame, and what goes into which panorama
const SIZE = 768, PARTS = 2, WIDE = 1.06 // a little more than a quarter turn, to have some to spare
// Which way each picture faces, and which way is up in it.
const SIDES = [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1]]]

// What the light is like, as a list of numbers.
const light = () => [...U.uSunColor.value, ...U.uSkyTop.value, ...U.uSkyLow.value, U.uCloud.value, U.uNight.value, Math.log(U.uFog.value) * 0.3, ...U.uSunDir.value]
const drift = (a, b) => a.reduce((m, v, i) => max(m, abs(v - b[i])), 0)

class Dome {
  // `layer`: what it shows. `sky`: draw the sky afresh wherever nothing else is.
  constructor(stage, layer, near, prepare, sky) {
    Object.assign(this, { stage, prepare })
    // Six places: one for each side, and one for the side that is being renewed.
    this.target = new T.WebGLRenderTarget(SIZE * 3, SIZE * 2, { type: T.HalfFloatType, generateMipmaps: false })
    this.target.scissorTest = true
    this.camera = new T.PerspectiveCamera((Math.atan(WIDE) * 360) / Math.PI, 1, near, 42000)
    this.camera.layers.set(layer)
    this.frustum = new T.Frustum()
    this.m = new T.Matrix4()
    this.spare = 5
    this.sides = SIDES.map(([to, up], slot) => ({ to: new T.Vector3(...to), up: new T.Vector3(...up), slot, from: new T.Vector3(1e9, 0, 0), at: -1e9, light: null }))
    this.uSlot = { value: this.sides.map((s) => this.#place(s.slot)) }
    this.mesh = new T.Mesh(stage.sky.geometry, new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      uniforms: { ...U, uStars: stage.stars, uPano: { value: this.target.texture }, uFrom: { value: this.sides.map((s) => s.from) }, uSlot: this.uSlot },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader: (sky ? SKY : COMMON) + /* glsl */ `
        ${sky ? '' : 'varying vec3 vDir;'} uniform sampler2D uPano; uniform vec3 uFrom[5]; uniform vec2 uSlot[5];
        void main() {
          vec3 d = normalize(vDir), a = abs(d), f, r, u = vec3(0.0, 1.0, 0.0); int k;
          if (d.y > max(a.x, a.z)) { k = 4; f = u; u = vec3(0.0, 0.0, 1.0); }
          else if (a.x > a.z) { k = d.x > 0.0 ? 0 : 1; f = vec3(sign(d.x), 0.0, 0.0); }
          else { k = d.z > 0.0 ? 2 : 3; f = vec3(0.0, 0.0, sign(d.z)); }
          r = cross(f, u);
          vec3 moved = cameraPosition - uFrom[k], p = d; vec4 c; const float RIM = ${(0.5 / SIZE).toFixed(6)};
          // Where was this seen from there? That depends on how far off it is, so look three times.
          for (int i = 0; i < 3; i++) {
            vec2 uv = 0.5 + vec2(dot(p, r), dot(p, u)) * ${(0.5 / WIDE).toFixed(6)} / max(dot(p, f), 0.001);
            c = textureLod(uPano, uSlot[k] + clamp(uv, RIM, 1.0 - RIM) * vec2(1.0 / 3.0, 0.5), 0.0);
            p = moved + d * max(c.a, 0.3) * 1000.0;
          }
          ${sky ? 'if (c.a > 50.0) c.rgb = sky(d);' : ''}
          gl_FragColor = c;
        }`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 30
    stage.scene.add(this.mesh)
  }
  #place(slot) {
    return new T.Vector2((slot % 3) / 3, floor(slot / 3) / 2)
  }
  // One quarter of a side, seen from `from`.
  part(side, slot, from, part) {
    const { camera, target, frustum, stage } = this, r = stage.renderer, n = SIZE / PARTS, i = part % PARTS, j = floor(part / PARTS)
    camera.position.copy(from)
    camera.up.copy(side.up)
    camera.lookAt(from.x + side.to.x, from.y + side.to.y, from.z + side.to.z)
    camera.setViewOffset(SIZE, SIZE, i * n, (PARTS - 1 - j) * n, n, n)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const x = (slot % 3) * SIZE + i * n, y = floor(slot / 3) * SIZE + j * n, pixel = U.uPixel.value
    target.viewport.set(x, y, n, n)
    target.scissor.set(x, y, n, n)
    U.uPixel.value = (2 * WIDE) / SIZE
    this.prepare(from, frustum)
    r.setRenderTarget(target)
    r.clear()
    r.render(stage.scene, camera)
    this.prepare(null)
    U.uPixel.value = pixel
  }
  // All of it at once, after a jump.
  fill(eye, clock, now) {
    for (const s of this.sides) {
      s.from.copy(eye)
      s.at = clock
      s.light = now
      for (let k = 0; k < PARTS * PARTS; k++) this.part(s, s.slot, s.from, k)
    }
  }
  // Show the new picture of this side.
  swap(side, from, clock, now) {
    ;[side.slot, this.spare] = [this.spare, side.slot]
    this.uSlot.value[this.sides.indexOf(side)].copy(this.#place(side.slot))
    side.from.copy(from)
    side.at = clock
    side.light = now
  }
  // Has it all changed too much to renew it bit by bit?
  jumped(eye, far, now) {
    return this.sides.some((s) => !s.light || s.from.distanceTo(eye) > far || drift(s.light, now) > 0.3)
  }
}

export class Backdrop {
  constructor(stage, terrain, forest) {
    Object.assign(this, { stage, job: null, wait: 0, clock: 0 })
    const trees = (from) => forest.panorama(from)
    this.beyond = new Dome(stage, BEYOND, 100, trees, true)
    this.beyond.mesh.layers.set(FAR_OFF) // the background of the other
    this.near = new Dome(stage, FAR_OFF, 450, (from, frustum) => {
      trees(from)
      if (from) terrain.distant(from.x, from.z, frustum)
    })
    stage.sky.layers.set(BEYOND)
  }
  // All of it at once, after a jump. What lies beyond the map only if it must be.
  fill(eye, now = light()) {
    this.job = null
    if (this.beyond.jumped(eye, 900, now)) this.beyond.fill(eye, this.clock, now)
    this.near.fill(eye, this.clock, now)
  }
  update(dt, view) {
    const eye = view.position, now = light(), { near, beyond } = this
    this.clock += dt
    if (near.jumped(eye, 220, now) || beyond.jumped(eye, 900, now)) return this.fill(eye, now)
    if (!this.job) {
      // The side that is most out of date, above all those in view.
      const look = view.getWorldDirection(this.look ||= new T.Vector3())
      let best = null, dome = null, most = 1
      for (const [d, far] of [[beyond, 7], [near, 1]])
        for (const s of d.sides) {
          const seen = s.to.dot(look) > -0.2, need = max(s.from.distanceTo(eye) / (far * (seen ? 22 : 90)), d === near ? (this.clock - s.at) / (seen ? 2.5 : 12) : 0, drift(s.light, now) / (seen ? 0.012 : 0.06))
          if (need > most) [best, dome, most] = [s, d, need]
        }
      if (!best) return
      this.job = { dome, side: best, from: eye.clone(), light: now, part: 0 }
      this.wait = 0
    }
    // A piece every other frame, or every frame while the light changes.
    if (this.wait-- > 0) return
    const { job } = this
    this.wait = drift(job.side.light, now) > 0.012 ? 0 : 1
    job.dome.part(job.side, job.dome.spare, job.from, job.part++)
    if (job.part < PARTS * PARTS) return
    job.dome.swap(job.side, job.from, this.clock, job.light)
    this.job = null
  }
}
