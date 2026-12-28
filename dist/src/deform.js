// Snow that keeps the shape of whatever went through it. Skis, falls and landings are stamped into
// two maps: a fine one around the player (3 cm) that really moves the surface, and a wide one for the
// tracks you see from the lift. Both wrap round, so nothing has to be copied as you move.
import * as T from 'three'
import { SNOW_DATA } from './terrain.js'
import { min, max, floor } from './math.js'

const LIMIT = 400
class Map2 {
  constructor(renderer, size, pixels) {
    this.renderer = renderer
    this.size = size
    this.pixels = pixels
    this.x = this.z = null
    this.target = new T.WebGLRenderTarget(pixels, pixels, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearFilter, magFilter: T.LinearFilter })
    this.ends = new T.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4)
    this.shape = new T.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4)
    const g = new T.InstancedBufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    g.setAttribute('aEnds', this.ends)
    g.setAttribute('aShape', this.shape)
    const common = { depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, side: T.DoubleSide }
    this.stamps = new T.Mesh(g, new T.ShaderMaterial({
      ...common,
      blendEquation: T.MaxEquation,
      uniforms: { uSize: { value: size } },
      vertexShader: /* glsl */ `
        attribute vec4 aEnds, aShape; uniform float uSize; varying vec2 vP; varying vec4 vShape; varying float vLen;
        void main() {
          vec2 a = aEnds.xy, d = aEnds.zw - a; float l = length(d); vec2 u = l > 1e-4 ? d / l : vec2(1.0, 0.0), n = vec2(-u.y, u.x);
          float r = aShape.x * 2.6 + 0.12;
          vP = vec2(position.x < 0.0 ? -r : l + r, position.y * r); vShape = aShape; vLen = l;
          gl_Position = vec4((a + u * vP.x + n * vP.y) / uSize * 2.0 - 1.0, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        precision highp float; varying vec2 vP; varying vec4 vShape; varying float vLen;
        void main() {
          float w = vShape.x, along = clamp(vP.x, 0.0, vLen), d = length(vec2(vP.x - along, vP.y)), side = sign(vP.y) * sign(vShape.w + 1e-6);
          float dug = vShape.y * (1.0 - smoothstep(w * 0.62, w * 1.15, d));
          float on = step(0.0, vP.x) * step(vP.x, vLen);
          float heap = abs(vShape.z) * on * smoothstep(w * 0.9, w * 1.35, d) * (1.0 - smoothstep(w * 1.4, w * 2.5 + 0.1, d)) * (abs(vShape.w) > 0.01 ? 0.3 + 0.7 * step(0.0, side) : 1.0);
          gl_FragColor = vec4(dug, heap, (1.0 - smoothstep(w * 0.7, w * 1.3, d)) * min(1.0, 0.35 + abs(vShape.w)), 1.0);
        }`,
    }))
    this.stamps.frustumCulled = false
    this.wash = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      ...common,
      blendEquation: T.ReverseSubtractEquation,
      uniforms: { uLess: { value: new T.Vector3() } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'precision highp float; uniform vec3 uLess; void main() { gl_FragColor = vec4(uLess, 0.0); }',
    }))
    this.wash.frustumCulled = false
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.count = 0
    renderer.setRenderTarget(this.target)
    renderer.setClearColor(0, 0)
    renderer.clear(true, false, false)
    renderer.setRenderTarget(null)
  }

  // Forget the strips that have just come round to the other side.
  centre(x, z) {
    const step = this.size / 16, cx = Math.round(x / step) * step, cz = Math.round(z / step) * step
    if (cx === this.x && cz === this.z) return
    const r = this.renderer, S = this.size, P = this.pixels
    r.setClearColor(0, 0)
    const wipe = (x0, z0, w, h) => {
      for (let i = floor(x0 / S); i * S < x0 + w; i++)
        for (let j = floor(z0 / S); j * S < z0 + h; j++) {
          const a = max(x0, i * S) - i * S, b = min(x0 + w, (i + 1) * S) - i * S, c = max(z0, j * S) - j * S, d = min(z0 + h, (j + 1) * S) - j * S
          if (b <= a || d <= c) continue
          this.target.scissor.set((a / S) * P, (c / S) * P, ((b - a) / S) * P, ((d - c) / S) * P)
          r.setRenderTarget(this.target)
          r.clear(true, false, false)
        }
    }
    this.target.scissorTest = true
    const dx = cx - this.x, dz = cz - this.z, h = S / 2
    if (this.x === null || Math.abs(dx) >= S || Math.abs(dz) >= S) wipe(cx - h, cz - h, S, S)
    else {
      if (dx) wipe(dx > 0 ? this.x + h : cx - h, cz - h, Math.abs(dx), S)
      if (dz) wipe(cx - h, dz > 0 ? this.z + h : cz - h, S, Math.abs(dz))
    }
    this.target.scissorTest = false
    this.x = cx
    this.z = cz
  }

  add(ax, az, bx, bz, width, depth, heap, side) {
    const S = this.size, r = width * 2.6 + 0.12, h = S / 2 - r
    if (Math.abs(ax - this.x) > h || Math.abs(az - this.z) > h) return
    const ox = floor(min(ax, bx) / S) * S, oz = floor(min(az, bz) / S) * S
    // Near a border of the map, the other side gets a copy.
    const xs = [0], zs = [0]
    if (min(ax, bx) - r < ox) xs.push(S)
    if (max(ax, bx) + r > ox + S) xs.push(-S)
    if (min(az, bz) - r < oz) zs.push(S)
    if (max(az, bz) + r > oz + S) zs.push(-S)
    for (const x of xs)
      for (const z of zs) {
        if (this.count >= LIMIT) return
        this.ends.setXYZW(this.count, ax - ox + x, az - oz + z, bx - ox + x, bz - oz + z)
        this.shape.setXYZW(this.count++, width, depth, heap, side)
      }
  }

  draw(less) {
    const r = this.renderer
    if (less) {
      this.wash.material.uniforms.uLess.value.set(less, less, less * 5)
      r.setRenderTarget(this.target)
      r.render(this.wash, this.camera)
    }
    if (!this.count) return
    this.ends.needsUpdate = this.shape.needsUpdate = true
    this.stamps.geometry.instanceCount = this.count
    r.setRenderTarget(this.target)
    r.render(this.stamps, this.camera)
    this.count = 0
  }
}

export class Deform {
  constructor(renderer, quality) {
    this.near = new Map2(renderer, 64, quality.dig)
    this.far = new Map2(renderer, 512, quality.dig)
    SNOW_DATA.uNearDig.value = this.near.target.texture
    SNOW_DATA.uFarDig.value = this.far.target.texture
    this.fallen = 0
  }
  centre(x, z) {
    this.near.centre(x, z)
    this.far.centre(x, z)
    SNOW_DATA.uDigAt.value.set(this.near.x, this.near.z, this.far.x, this.far.z)
  }
  // A groove from a to b: half its width, its depth, the height of the snow thrown up, and to which side.
  groove(ax, az, bx, bz, width, depth, heap = 0, side = 0) {
    this.near.add(ax, az, bx, bz, width, depth, heap, side)
    this.far.add(ax, az, bx, bz, max(width, 0.16), min(1, 0.25 + depth * 2.2), 0, 0)
  }
  // `snow` metres of new snow have fallen: hollows fill, banks soften.
  update(snow) {
    this.fallen += snow
    const less = this.fallen > 0.002 ? this.fallen : 0
    if (less) this.fallen = 0
    this.near.draw(less)
    this.far.draw(less * 3)
  }
}
