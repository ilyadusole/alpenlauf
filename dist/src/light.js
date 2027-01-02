// The light everything shares: sun, blue skylight, haze, shadows and the way snow scatters light.
import * as T from 'three'
import { touches } from './cull.js'

const v3 = () => ({ value: new T.Vector3() })
// Every material points at these same objects, so changing one changes the whole scene.
export const U = {
  uSunDir: { value: new T.Vector3(0.5, 0.4, 0.6).normalize() },
  uSunColor: v3(),
  uSkyTop: v3(),
  uSkyLow: v3(),
  uGlow: v3(),
  uFill: v3(),
  uBounce: v3(),
  uFog: { value: 0.00012 },
  uCloud: { value: 0 },
  uTime: { value: 0 },
  uFresh: { value: 0 },
  uSnowfall: { value: 0 },
  uWind: { value: new T.Vector3(4, 0, 5) },
  uBlown: { value: 0 },
  uPlayer: v3(),
  uShade: { value: null },
  uShadowNear: { value: null },
  uShadowFar: { value: null },
  uNear: { value: new T.Matrix4() },
  uFar: { value: new T.Matrix4() },
  uGrain: { value: null },
  uLampMap: { value: null },
  uNight: { value: 0 },
  uHead: { value: new T.Vector4(0, 0, 0, 0) },
  uHeadDir: { value: new T.Vector3(0, 0, 1) },
  uPixel: { value: 0.001 },
}

export const COMMON = `/* glsl */ `
precision highp float;
precision highp sampler2DShadow;
uniform vec3 uSunDir, uSunColor, uSkyTop, uSkyLow, uGlow, uFill, uBounce, uWind, uPlayer;
uniform float uBlown;
const vec2 WIND_DIR = vec2(0.6, 0.8);
uniform float uFog, uCloud, uTime, uFresh, uSnowfall, uPixel;
uniform sampler2D uShade, uLampMap;
uniform float uNight;
uniform vec4 uHead;
uniform vec3 uHeadDir;
uniform sampler2DShadow uShadowNear, uShadowFar;
uniform mat4 uNear, uFar;
float sat(float x) { return clamp(x, 0.0, 1.0); }
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 hash23(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float vnoise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + 1.0), f.x), f.y); }
vec3 skyColor(vec3 d) {
  float up = max(d.y, 0.0), s = max(dot(d, uSunDir), 0.0);
  vec3 c = mix(uSkyLow, uSkyTop, 1.0 - exp(-up * 3.4));
  float low = exp(-up * 5.0);
  return c + uGlow * (pow(s, 4.0) * 0.34 * low + pow(s, 24.0) * 0.4 + pow(s, 220.0) * 0.7) * (1.0 - 0.85 * uCloud);
}
`

export class ShadowMap {
  constructor(size, right, distance) {
    this.right = right
    this.distance = distance
    this.target = new T.WebGLRenderTarget(size, size, { type: T.HalfFloatType, depthBuffer: true })
    this.target.depthTexture.compareFunction = T.LessEqualCompare
    this.camera = new T.OrthographicCamera(-right, right, right, -right, 0.1, distance)
    this.matrix = new T.Matrix4()
  }
  aim(focus) {
    this.camera.position.copy(focus).addScaledVector(U.uSunDir.value, -this.distance)
    this.camera.lookAt(focus)
    this.camera.updateMatrixWorld()
    this.matrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
  }
}

function screenMaterial(shader, uniforms, options = {}) {
  return new T.ShaderMaterial({
    uniforms,
    fragmentShader: shader,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    depthWrite: false,
    depthTest: false,
    ...options,
  })
}

const SKY_FRAGMENT = `precision highp float;
varying vec3 vDir;
uniform vec3 uSunDir, uSunColor, uSkyTop, uSkyLow, uGlow;
uniform float uFog, uCloud, uTime, uFresh;
uniform sampler2D uShade;
float hash21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + 1.0), f.x), f.y); }
void main() {
  float up = max(vDir.y, 0.0), s = max(dot(vDir, uSunDir), 0.0);
  vec3 c = mix(uSkyLow, uSkyTop, 1.0 - exp(-up * 3.4));
  float low = exp(-up * 5.0);
  c += uGlow * (pow(s, 4.0) * 0.34 * low + pow(s, 24.0) * 0.4 + pow(s, 220.0) * 0.7) * (1.0 - 0.85 * uCloud);
  gl_FragColor = vec4(c, 1.0);
}`

const _a = new T.Vector3(), _b = new T.Vector3()

export class Stage {
  constructor(canvas, quality) {
    const ask = { antialias: false, alpha: false, depth: false, stencil: false }, gl = canvas.getContext('webgl2', { ...ask, powerPreference: 'high-performance' }) || canvas.getContext('webgl2', ask)
    if (!gl) throw new Error('WebGL 2 is unavailable')
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('WebGL cannot draw into float pictures here')
    this.quality = quality
    this.level = 0
    this.renderer = new T.WebGLRenderer({ canvas, context: gl })
    this.renderer.info.autoReset = false
    this.renderer.autoClear = false
    this.scene = new T.Scene()
    this.scene.matrixWorldAutoUpdate = false
    this.camera = new T.PerspectiveCamera(62, 1, 0.12, 42000)
    this.near = new ShadowMap(quality.close[0], quality.close[1], 700)
    this.far = new ShadowMap(quality.shadow, 330, 2600)
    U.uShadowNear.value = this.near.target.depthTexture
    U.uShadowFar.value = this.far.target.depthTexture
    U.uNear.value = this.near.matrix
    U.uFar.value = this.far.matrix
    this.stars = { value: 0 }
    this.sky = new T.Mesh(
      new T.SphereGeometry(30000, 32, 24),
      new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { ...U, uStars: this.stars }, fragmentShader: SKY_FRAGMENT, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position.z = gl_Position.w; }' }),
    )
    this.sky.frustumCulled = false
    this.sky.renderOrder = 30
    this.scene.add(this.sky)
    this.distant = new T.Scene()
    this.distant.matrixWorldAutoUpdate = false
    this.lists = [[], [], []]
    this.view = new T.Scene()
    this.view.matrixWorldAutoUpdate = false
    this.moving = []
    this.known = 0
    this.casters = []
    this.casting = []
    this.before = []
    this.farAt = new T.Vector3(1e9, 0, 0)
    this.sized = ''
    this.rtWidth = 0
    this.rtHeight = 0
    this.#post()
  }

  dispose() {
    for (const t of [this.main, this.shaft, ...(this.chain || [])]) t?.dispose()
    this.near.target.dispose()
    this.far.target.dispose()
    this.bright?.dispose()
    this.down?.dispose()
    this.up?.dispose()
    this.rays?.dispose()
    this.final?.dispose()
    this.scenePass = null
    this.chain = null
    this.main = null
    this.shaft = null
    this.sky.geometry.dispose()
    this.sky.material.dispose()
    this.renderer.dispose()
  }

  lighten() {
    if (!this.quality.lite) return
    const all = new Set(this.casters.flatMap((c) => [c.near, c.far]))
    this.scene.traverse((o) => all.add(o.material))
    for (const m of all) if (m) m.defines = { ...m.defines, LITE: 1 }
  }

  warm() {
    const { scene, distant, renderer } = this, back = []
    this.warming = true
    this.camera.layers.enableAll()
    const apart = this.casters.map((c) => c.mesh).filter((m) => !m.parent)
    for (const s of [scene, distant, ...apart]) s.traverse((o) => {
      if (!o.isMesh && !o.isPoints) return
      const g = o.geometry, was = [o.visible, o.frustumCulled, o.count, g.instanceCount, g.drawRange.count]
      back.push(() => ([o.visible, o.frustumCulled] = was, o.isInstancedMesh && (o.count = was[2]), g.isInstancedBufferGeometry && (g.instanceCount = was[3]), (g.drawRange.count = was[4])))
      o.visible = true
      o.frustumCulled = false
      if (o.isInstancedMesh) o.count = Math.max(1, o.count)
      if (g.isInstancedBufferGeometry) g.instanceCount = Math.max(1, g.instanceCount)
      if (!g.drawRange.count) g.drawRange.count = 3
    })
    this.staleSun = true
    this.draw(this.camera.position.clone(), 0.2)
    renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4))
    for (const f of back) f()
    this.camera.layers.set(0)
    this.staleSun = true
    this.warming = false
  }

  #sift() {
    const { scene, lists, warming } = this, all = scene.children
    if (all.length !== this.known) scene.updateMatrixWorld(true)
    else for (const o of this.moving) if (o.visible) o.updateMatrixWorld()
    this.known = all.length
    for (const l of lists) l.length = 0
    for (const o of all) {
      if (!o.visible) continue
      const { mask } = o.layers
      if (mask & 1 || warming) lists[0].push(o)
      if (mask & 2) lists[1].push(o)
      if (mask & 4) lists[2].push(o)
    }
  }

  render(list, camera) {
    this.view.children = list
    this.renderer.render(this.view, camera)
  }

  cast(mesh, near, far, broad = Infinity) {
    this.casters.push({ mesh, near, far, broad })
    for (const m of [near, far]) if (m) m.colorWrite = false
    return mesh
  }

  #post() {
    this.scenePass = { tScene: { value: null }, tBloom: { value: null }, tRays: { value: null }, uSun: { value: new T.Vector3() }, uSpeed: { value: 0 }, uExposure: { value: 1 }, uPart: { value: new T.Vector2(1, 1) }, uGlow: { value: new T.Vector2(1, 1) }, uShaft: { value: new T.Vector2(1, 1) }, uTime: U.uTime, uFlash: { value: 0 }, uWarm: { value: new T.Vector3(1, 1, 1) }, uTint: { value: new T.Vector3(1, 1, 1) } }
    const SOUND = 'vec3 sound(vec3 c) { return vec3(c.r >= 0.0 ? min(c.r, 14.0) : 0.0, c.g >= 0.0 ? min(c.g, 14.0) : 0.0, c.b >= 0.0 ? min(c.b, 14.0) : 0.0); }\n'
    this.bright = screenMaterial(SOUND + `uniform sampler2D tScene; uniform float uExposure; uniform vec2 uPart;
      void main() { vec2 e = 1.0 / vec2(textureSize(tScene, 0)), at = min(vUv * uPart, uPart - 1.5 * e); vec3 c = vec3(0.0);
        for (int i = 0; i < 4; i++) { vec3 s = sound(texture2D(tScene, at + e * (vec2(i % 2, i / 2) * 2.0 - 1.0)).rgb * uExposure); c += s / (1.0 + 0.22 * max(s.r, max(s.g, s.b))); }
        c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.92, 1.9, l), 1.0); }`, { tScene: this.scenePass.tScene, uExposure: this.scenePass.uExposure, uPart: this.scenePass.uPart })
    const READ = 'uniform sampler2D tIn; uniform vec2 uIn; vec2 e; vec3 at(vec2 p) { return texture2D(tIn, min(p, uIn - 0.5 * e)).rgb; } '
    this.down = screenMaterial(READ + `void main() { e = 1.0 / vec2(textureSize(tIn, 0)); vec2 p = vUv * uIn; vec3 c = at(p) * 4.0;
        c += at(p + e) + at(p - e) + at(p + vec2(e.x, -e.y)) + at(p + vec2(-e.x, e.y)); gl_FragColor = vec4(c / 8.0, 1.0); }`, { tIn: { value: null }, uIn: { value: null } })
    this.up = screenMaterial(READ + `void main() { e = 1.0 / vec2(textureSize(tIn, 0)); vec2 p = vUv * uIn; vec3 c = vec3(0.0);
        c += at(p + vec2(-2.0, 0.0) * e) + at(p + vec2(2.0, 0.0) * e) + at(p + vec2(0.0, 2.0) * e) + at(p + vec2(0.0, -2.0) * e);
        c += 2.0 * (at(p + e) + at(p - e) + at(p + vec2(e.x, -e.y)) + at(p + vec2(-e.x, e.y))); gl_FragColor = vec4(c / 12.0, 1.0); }`, { tIn: { value: null }, uIn: { value: null } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true })
    this.rays = screenMaterial(READ + `uniform vec3 uSun; void main() { vec3 c = vec3(0.0); vec2 p = vUv, s = (uSun.xy - vUv) / 26.0; float w = 1.0; e = 1.0 / vec2(textureSize(tIn, 0));
        for (int i = 0; i < 26; i++) { p += s; c += at(p * uIn) * w; w *= 0.945; } gl_FragColor = vec4(c / 16.0 * uSun.z, 1.0); }`, { tIn: { value: null }, uIn: { value: null }, uSun: this.scenePass.uSun })
    this.final = screenMaterial(SOUND + `uniform sampler2D tScene, tBloom, tRays; uniform float uSpeed, uExposure, uTime, uFlash; uniform vec3 uSun, uTint; uniform vec2 uPart, uGlow, uShaft;
      vec3 soft(sampler2D t, vec2 part) { return texture2D(t, min(vUv * part, part - 0.5 / vec2(textureSize(t, 0)))).rgb; }
      vec3 scene(vec2 uv) { return sound(texture2D(tScene, min(uv * uPart, uPart - 0.5 / vec2(textureSize(tScene, 0)))).rgb); }
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float film(float x) { x = max(x, 0.0); float a = x * (x * 2.35 + 0.08), b = x * (x * 2.18 + 0.62) + 0.16; return clamp(a / b, 0.0, 1.0); }
      vec3 film(vec3 x) { x = max(x, 0.0); vec3 a = x * (x * 2.35 + 0.08), b = x * (x * 2.18 + 0.62) + 0.16; return clamp(a / b, 0.0, 1.0); }
      void main() {
        vec2 c = vUv - 0.5; vec3 col;
        #ifdef LITE
        col = scene(vUv) * uExposure;
        if (uGlow.x > 0.0) col += soft(tBloom, uGlow) * 0.11;
        #else
        float blur = uSpeed * dot(c, c);
        if (blur > 0.0004) { col = vec3(0.0); for (int i = 0; i < 6; i++) col += scene(vUv - c * blur * (float(i) + h(gl_FragCoord.xy)) / 6.0); col /= 6.0; }
        else col = scene(vUv);
        col = col * uExposure + soft(tBloom, uGlow) * 0.11 + soft(tRays, uShaft) * 0.26;
        #endif
        col *= uTint;
        float peak = mix(dot(col, vec3(0.2126, 0.7152, 0.0722)), max(col.r, max(col.g, col.b)), 0.5) + 1e-5, y = film(peak);
        vec3 hue = mix(col / peak, vec3(1.006, 0.995, 0.975), smoothstep(0.62, 0.98, y) * 0.72);
        col = mix(hue * y, film(col), 0.5);
        float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = max(mix(vec3(l), col, 1.12) + vec3(-0.004, 0.0, 0.013) * (1.0 - l) * (1.0 - l), 0.0);
        col *= 1.0 - 0.42 * dot(c, c);
        col = mix(col, vec3(0.96, 0.98, 1.0), uFlash);
        col = mix(col * 12.92, 1.055 * pow(max(col, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
        gl_FragColor = vec4(col + (h(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0, 1.0);
      }`, this.scenePass, this.quality.lite ? { defines: { LITE: 1 } } : {})
  }

  ratio(w, h, pixels) {
    return Math.min(devicePixelRatio || 1, this.quality.ratio, Math.sqrt(pixels / (w * h)))
  }

  size(w, h) {
    w = Math.max(16, w || 0)
    h = Math.max(16, h || 0)
    const q = this.quality, ratio = this.ratio(w, h, q.most), now = [w, h, ratio].join()
    if (now === this.sized) return
    this.sized = now
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()

    const W = Math.round(w * ratio), H = Math.round(h * ratio)
    const rtSizeChanged = W !== this.rtWidth || H !== this.rtHeight
    this.rtWidth = W
    this.rtHeight = H

    const half = { type: T.HalfFloatType, depthBuffer: false }
    if (rtSizeChanged) {
      for (const t of [this.main, this.shaft, ...(this.chain || [])]) t?.dispose()
      this.main = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: q.samples })
      const from = q.lite ? 2 : 1
      this.chain = Array.from({ length: q.lite ? 3 : 6 }, (_, i) => new T.WebGLRenderTarget(Math.max(2, W >> (i + from)), Math.max(2, H >> (i + from)), half))
      this.shaft = q.lite ? null : new T.WebGLRenderTarget(Math.max(2, W >> 2), Math.max(2, H >> 2), half)
    }
    this.sharpen(w, h, q.pixels)
  }

  sharpen(w, h, pixels) {
    const { width, height } = this.main, k = Math.min(1, this.ratio(w, h, pixels) / this.ratio(w, h, this.quality.most)), W = Math.round(width * k), H = Math.round(height * k)
    this.main.viewport.set(0, 0, W, H)
    this.scenePass.uPart.value.set(W / width, H / height)
    for (const t of [this.shaft, ...this.chain]) {
      if (!t) continue
      const a = Math.max(1, Math.round(t.width * k)), b = Math.max(1, Math.round(t.height * k))
      t.viewport.set(0, 0, a, b)
      t.used = new T.Vector2(a / t.width, b / t.height)
    }
    if (this.shaft) this.scenePass.uShaft.value = this.shaft.used
    this.pixels = H
    this.drawn = [W, H]
    return (W * H) / (width * height)
  }

  #forget() {
    const gl = this.renderer.getContext()
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0])
  }

  #within({ geometry: { boundingSphere: s }, userData }, { right, matrixWorldInverse: { elements: m } }) {
    const { x, y, z } = s.center
    if (Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]) > right + s.radius || Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) > right + s.radius) return false
    return touches(userData.patches, m, right)
  }

  #shadows(focus) {
    const r = this.renderer, move = this.farAt.distanceTo(focus) > (this.quality.lite ? 60 : 30) || this.staleSun
    this.busy = move
    const maps = [[this.near, 'near']]
    this.near.aim(focus)
    if (move) {
      this.far.aim(focus)
      this.farAt.copy(focus)
      this.staleSun = false
      maps.push([this.far, 'far'])
    }
    for (const [map, key] of maps) {
      const list = this.casting, back = this.before, wide = map.camera.right * 1.5
      list.length = back.length = 0
      for (let k = 0; k < this.casters.length; k++) {
        const c = this.casters[k], { mesh } = c
        if (!c[key] || !mesh.visible || (key === 'near' && mesh.userData.aside && !this.warming)) continue
        if (key === 'near' && mesh.userData.patches && !this.warming && !this.#within(mesh, map.camera)) continue
        list.push(mesh)
        back.push(mesh.material, mesh.geometry.drawRange.count)
        mesh.material = c[key]
        if (mesh.geometry.drawRange.count > c.broad) mesh.geometry.drawRange.count = c.broad
      }
      if (key === 'far')
        for (const m of this.distant.children) {
          const { center, radius } = m.geometry.boundingSphere
          if (this.warming || Math.hypot(center.x - focus.x, center.z - focus.z) < radius + wide) list.push(m)
        }
      r.setRenderTarget(map.target)
      this.#forget()
      r.clear(false, true, false)
      this.render(list, map.camera)
      this.#forget()
      for (let k = 0; k < back.length; k += 2) {
        list[k / 2].material = back[k]
        list[k / 2].geometry.drawRange.count = back[k + 1]
      }
    }
  }

  draw(focus, speed) {
    const r = this.renderer, cam = this.camera
    cam.updateMatrixWorld()
    this.#sift()
    U.uPixel.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / this.pixels
    this.#shadows(focus)
    this.panorama?.()
    r.setRenderTarget(this.main)
    r.clear()
    this.render(this.lists[0], cam)
    if (!this.quality.samples) forgetDepth(r)
    const sun = _a.copy(U.uSunDir.value).multiplyScalar(1000).add(cam.position).project(cam), facing = cam.getWorldDirection(_b).dot(U.uSunDir.value)
    const s = this.scenePass
    s.uSun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, Math.max(0, Math.min(1, facing * 2 - 0.5)) * (1 - U.uCloud.value))
    s.tScene.value = this.main.texture
    s.uSpeed.value = speed
    if (this.level >= 2) {
      s.tBloom.value = null
      s.uGlow.value.set(0, 0)
      const pass = (r, m, t, f) => { if (f) r.setRenderTarget(t); r.render(this.view, cam); if (f) r.setRenderTarget(null); }
      pass(r, this.final, null)
      return
    }
    const { chain } = this, last = chain.length - 1
    s.uGlow.value.copy(chain[0].used)
    const from = (material, source, target, fresh) => {
      material.uniforms.tIn.value = source.texture
      material.uniforms.uIn.value = source.used
      const pass = (r, m, t, f) => { if (f) r.setRenderTarget(t); r.render(this.view, cam); if (f) r.setRenderTarget(null); }
      pass(r, material, target, fresh)
    }
    const pass = (r, m, t, f) => { if (f) r.setRenderTarget(t); r.render(this.view, cam); if (f) r.setRenderTarget(null); }
    pass(r, this.bright, chain[0], true)
    for (let i = 1; i <= last; i++) from(this.down, chain[i - 1], chain[i], true)
    if (this.shaft) from(this.rays, chain[2], this.shaft, true)
    for (let i = last; i > 0; i--) from(this.up, chain[i], chain[i - 1], false)
    s.tBloom.value = chain[0].texture
    if (this.shaft) s.tRays.value = this.shaft.texture
    pass(r, this.final, null)
  }
}

export function forgetDepth(renderer) {
  const gl = renderer.getContext()
  gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT])
}
