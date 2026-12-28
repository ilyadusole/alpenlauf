// The forest. Spruces and larches are built from whole boughs, as in RC Flight Sim
// (src/world/fluffy.js), whose bough painting and branching this is adapted from.
// Close trees are full models, those further off have fewer sprays, and distant ones are pictures of
// the same models, taken when the game starts and lit afresh every frame.
import * as T from 'three'
import { U, COMMON, SHADOW } from './light.js'
import { SIZE, X0, Z0 } from './grid.js'
import { random, clamp, mix, min, max, floor, hypot, sin, cos, abs, PI } from './math.js'

const LEAF_K = 0.72
const byte = (v) => clamp(Math.round(v), 0, 255)

// One bough seen from above, tip up: a stem with side shoots, and shoots of their own, each a brush
// of short needles; dark inside, bright at the tips. A larch's are airier.
function boughPicture(g, S, rnd, airy) {
  const shoots = [], wander = (rnd() - 0.5) * 0.12
  const stem = (t) => [S * (0.5 + wander * sin(t * PI) + 0.03 * sin(t * 7 + wander * 40)), S * (0.99 - 0.95 * t)]
  const grow = (x, y, a, l, bend, t, order) => {
    const pts = [[x, y]], n = order ? 3 : 5
    for (let k = 1; k <= n; k++) {
      const h = a + bend * (k / n)
      x += (sin(h) * l) / n
      y -= (cos(h) * l) / n
      pts.push([x, y])
    }
    shoots.push({ pts, l, t, order })
    return pts
  }
  shoots.push({ pts: Array.from({ length: 9 }, (_, k) => stem(k / 8)), l: S * 0.95, t: 0.5, order: 0 })
  let side = rnd() < 0.5 ? -1 : 1
  for (let t = 0.05; t < 0.94; t += (airy ? 0.07 : 0.044) * (0.6 + rnd() * 0.8)) {
    side = rnd() < 0.8 ? -side : side
    if (rnd() < 0.07) continue
    const wide = min(1, (t + 0.12) / 0.45) ** 0.8 * (1 - t) ** 0.62, l = S * (0.06 + 0.5 * wide * (0.55 + rnd() * 0.6)), [x, y] = stem(t)
    const pts = grow(x, y, side * (1.02 - 0.42 * t + (rnd() - 0.5) * 0.4), l, -side * (0.15 + rnd() * 0.45), t, 0)
    const n = floor(l / (S * (airy ? 0.09 : 0.066)))
    for (let k = 1; k <= n; k++) {
      const u = (k - 0.3 + (rnd() - 0.5) * 0.5) / (n + 0.4), i = min(pts.length - 2, floor(u * (pts.length - 1))), f = u * (pts.length - 1) - i
      const px = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, py = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f
      const along = Math.atan2(pts[i + 1][0] - pts[i][0], pts[i][1] - pts[i + 1][1]), s2 = (k % 2 ? 1 : -1) * (rnd() < 0.85 ? 1 : -1)
      grow(px, py, along + s2 * (0.6 + rnd() * 0.35), l * (0.42 - 0.24 * u) * (0.7 + rnd() * 0.6), -s2 * 0.3, t, 1)
    }
  }
  for (const { pts, l, t, order } of shoots.sort((p, q) => p.order - q.order)) {
    const tint = byte(70 + rnd() * 120), bright = 0.78 + rnd() * 0.36, needle = S * (airy ? 0.018 : 0.03) * (order ? 0.9 : 1), wide = max(0.8, S * 0.0075), n = max(4, Math.round(l / (S * (airy ? 0.02 : 0.0095))))
    for (let layer = 0; layer < 3; layer++) {
      const from = layer / 3
      g.fillStyle = `rgb(${byte((118 + 96 * from + 24 * order + 18 * t + rnd() * 18) * bright * LEAF_K)},${byte(255 * t)},${tint})`
      g.beginPath()
      for (let k = floor(from * n); k < ((layer + 1) / 3) * n; k++) {
        const u = (k / n) * (pts.length - 1), i = min(pts.length - 2, floor(u)), [x0, y0] = pts[i], [x1, y1] = pts[i + 1], d = hypot(x1 - x0, y1 - y0) || 1
        const ux = (x1 - x0) / d, uy = (y1 - y0) / d, x = x0 + (x1 - x0) * (u - i), y = y0 + (y1 - y0) * (u - i), len = needle * (0.75 + rnd() * 0.5) * (1 - 0.35 * (k / n))
        for (const a of [-(0.75 + rnd() * 0.3), 0.75 + rnd() * 0.3, (rnd() - 0.5) * 0.5]) {
          const c = cos(a), s = sin(a), nx = ux * c - uy * s, ny = ux * s + uy * c
          g.moveTo(x - ny * wide, y + nx * wide)
          g.lineTo(x + nx * len, y + ny * len)
          g.lineTo(x + ny * wide, y - nx * wide)
        }
      }
      g.fill()
    }
  }
}

// Shapes. `wide`: crown radius for a tree 1 m tall; `profile`: its outline from bottom to top.
const SPRUCE = { base: 0.04, wide: 0.21, profile: (y) => (1 - y) ** 0.82 * min(1, 0.8 + 2.4 * y), tiers: 25, rise: 0.75, droop: 0.5, ragged: 1 }
const KINDS = [
  SPRUCE,
  { ...SPRUCE, wide: 0.23, profile: (y) => 1.08 * (1 - y) ** 1.02, droop: 0.35, rise: 0.7, ragged: 1.7 },
  { ...SPRUCE, wide: 0.17, profile: (y) => 0.82 * (1 - y) ** 0.68 * min(1, 0.75 + 2 * y), droop: 0.95, rise: 0.45, ragged: 0.8 },
  { base: 0.12, wide: 0.2, profile: (y) => (1 - y) ** 0.9, tiers: 19, rise: 0.5, droop: 0.25, ragged: 1.3, larch: true },
  { ...SPRUCE, base: 0, wide: 0.25, profile: (y) => 0.95 * (1 - y) ** 0.75, tiers: 17, droop: 1.05, rise: 0.1, ragged: 1.2 },
]

function boughs(c, seed) {
  const rnd = random(seed), n = Math.round(c.tiers * 5.9), lean = rnd() * PI * 2, out = []
  for (let i = 0; i < n; i++) {
    const y = clamp(1 - (1 - (i + 0.5) / n) ** 1.4 + ((rnd() - 0.5) * 0.8) / c.tiers, 0.004, 0.985), a = i * 2.39996 + (rnd() - 0.5) * 0.9
    let long = 0.86 + c.ragged * ((rnd() - 0.5) * 0.36 + 0.07 * cos(a - lean) + 0.09 * sin(y * 23 + seed))
    if (rnd() < 0.1 * c.ragged) long *= 0.68
    out.push({ y, a, len: max(0.07, c.profile(y) * long), slope: -c.droop + (c.rise + c.droop) * y ** 1.5 + (rnd() - 0.5) * 0.24 })
  }
  return out
}
const rise = ({ len, slope }, t) => len * ((slope - 0.22) * t + 0.22 * t * t * t)

function buildTree(kind, few) {
  const c = KINDS[kind], rnd = random(11 + kind * 24), tall = (1 - c.base) / c.wide
  const pos = [], nor = [], uv = [], over = [], tone = [], index = []
  const vertex = (x, y, z, n, u, v, o, k) => {
    // Crown radii to metres for a tree 1 m tall.
    pos.push(x * c.wide, c.base + (1 - c.base) * y, z * c.wide)
    nor.push(...n)
    uv.push(u, v)
    over.push(...o)
    tone.push(k)
  }
  const A = new T.Vector3(), B = new T.Vector3(), up = new T.Vector3(0, 1, 0), O = new T.Vector3()
  const card = (px, py, pz, wx, wz, slope, size, roll, n, shade, foot) => {
    const f = 1 / hypot(1, slope), base = pos.length / 3
    A.set(wx * f, slope * f, wz * f)
    B.crossVectors(up, A).add(new T.Vector3(1e-4, 0, 0)).normalize()
    const C = new T.Vector3().crossVectors(A, B)
    B.multiplyScalar(cos(roll)).addScaledVector(C, sin(roll))
    O.crossVectors(A, B)
    if (O.y < 0) O.negate()
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const a = j * size * 1.2, b = i * size * 0.85
      // The sides hang a little, so that a bough isn't a flat board.
      vertex(px + A.x * a + B.x * b, py + (A.y * a + B.y * b) / tall, pz + A.z * a + B.z * b, n, i * 0.5 + 0.5, j * 0.5 + 0.5, [O.x, O.y, O.z], shade * (j < 0 ? foot : 1))
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  for (const b of boughs(c, 11 + kind * 24)) {
    const bx = cos(b.a), bz = sin(b.a)
    const spray = (t, half, turn, roll, foot) => {
      const t0 = max(0, t - half), t1 = min(1, t + half), slope = (rise(b, t1) - rise(b, t0)) / (b.len * (t1 - t0)), size = (b.len * half * hypot(1, slope)) / 1.2
      const wx = cos(b.a + turn), wz = sin(b.a + turn), at = turn ? t - half * 0.6 : t, out = turn ? half * 0.6 : 0, side = sin(roll) * 0.7
      const l = 1 / hypot(bx - bz * side, 0.45, bz + bx * side)
      card(b.len * (bx * at + wx * out), b.y + (rise(b, t) - abs(roll) * size * 0.35) / tall, b.len * (bz * at + wz * out), wx, wz, slope, size, roll, [(bx - bz * side) * l, 0.45 * l, (bz + bx * side) * l], (0.86 + 0.2 * b.y) * (0.86 + rnd() * 0.26) * (0.8 + 0.25 * t), foot)
    }
    const lean = (rnd() - 0.5) * 0.7, s = rnd() < 0.5 ? -1 : 1
    if (few) {
      spray(0.52, 0.53, 0, lean, 0.55)
      if (rnd() < 0.8) spray(0.62, 0.42, s * 0.42, s * (0.6 + rnd() * 0.4), 0.7)
    } else {
      spray(0.4, 0.42, 0, lean, 0.5)
      spray(0.72, 0.33, (rnd() - 0.5) * 0.2, -lean, 0.85)
      spray(0.56, 0.36, s * (0.45 + rnd() * 0.25), s * (0.55 + rnd() * 0.5), 0.7)
      spray(0.66, 0.34, -s * (0.4 + rnd() * 0.25), -s * (0.55 + rnd() * 0.5), 0.7)
    }
    if (c.larch) bar([0, b.y, 0], [bx * b.len * 0.9, b.y + rise(b, 0.9) / tall, bz * b.len * 0.9], 0.02, 0.004, 3)
  }
  for (const roll of [0, 1.57]) card(0, 1 - 0.085 / tall, 0, 0.001, 0, 900, 0.085, roll, [0, 1, 0], 1, 1)
  // Wood: marked by a texture coordinate beyond the picture.
  function bar(a, b, r0, r1, sides) {
    const base = pos.length / 3
    for (const [p, r] of [[a, r0], [b, r1]])
      for (let k = 0; k <= sides; k++) {
        const q = (k / sides) * PI * 2
        vertex(p[0] + cos(q) * r, p[1], p[2] + sin(q) * r, [cos(q), 0.1, sin(q)], 5 + k / sides, p[1], [0, 1, 0], 0.8)
      }
    for (let k = 0; k < sides; k++) index.push(base + k, base + k + sides + 1, base + k + 1, base + k + 1, base + k + sides + 1, base + k + sides + 2)
  }
  bar([0, -c.base - 0.05, 0], [0, 0.96, 0], 0.052, 0.005, few ? 4 : 7)
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('aOver', new T.Float32BufferAttribute(over, 3))
  g.setAttribute('aTone', new T.Float32BufferAttribute(tone, 1))
  g.setIndex(index)
  return g
}

const PLACE = /* glsl */ `
attribute vec4 iAt;   // where, and how tall
attribute vec4 iLook; // turn, tone, snow, kind
uniform vec3 uTreeEye;
vec3 standing(vec3 p, out mat2 turn) {
  float a = iLook.x; turn = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec3 q = p * iAt.w; q.xz = turn * q.xz * (0.88 + 0.3 * fract(iLook.y * 7.0));
  // The tops give way to the wind.
  float w = length(uWind.xz), sway = p.y * p.y * iAt.w * 0.0011 * w * (1.0 + 0.7 * sin(uTime * (1.1 + iLook.y) + iAt.x * 0.4 + iAt.z * 0.3));
  q.xz += normalize(uWind.xz + 1e-3) * sway;
  return q + iAt.xyz;
}
`
const TREE_VERTEX = COMMON + PLACE + /* glsl */ `
attribute vec3 aOver; attribute float aTone;
uniform vec2 uFade;
varying vec2 vUv; varying vec3 vPos, vN, vOver; varying float vTone, vSnow, vUp; flat varying vec2 vShow; flat varying float vKind;
void main() {
  mat2 turn; vec3 p = standing(position, turn);
  vPos = p; vN = normal; vN.xz = turn * vN.xz; vOver = aOver; vOver.xz = turn * vOver.xz;
  vUv = uv; vTone = aTone * (0.8 + 0.4 * iLook.y); vSnow = iLook.z; vUp = position.y; vKind = iLook.w;
  float d = distance(iAt.xz, uTreeEye.xz);
  // x: how much shows here (dithered), y: which way round the dither runs.
  vShow = vec2(uFade.x > 0.0 ? smoothstep(uFade.x, uFade.x + 14.0, d) : 1.0, (1.0 - smoothstep(uFade.y - 14.0, uFade.y, d)));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`
const DITHER = /* glsl */ `
float dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
void fadeBetween(vec2 show) { float h = dither(); if (h > show.x || 1.0 - h > show.y) discard; }
`
const BOUGH = /* glsl */ `
uniform sampler2D uBough;
// Snow lies on the upper side, deepest along the middle, with the tips poking out.
float boughSnow(float side, vec2 uv) {
  float e = abs(uv.x - 0.5) * 2.0;
  return max(side * (1.0 - 0.75 * e), 0.62 * smoothstep(0.1, 0.55, e)) * (1.0 - smoothstep(0.8, 1.0, uv.y));
}
// Colour and coverage of a spot on the tree; "snow" is how much of it is hidden under snow.
vec4 treeColour(vec2 uv, float kind, float tone, float up, vec3 over, vec3 view, float load, out float snow) {
  bool larch = kind > 2.5 && kind < 3.5;
  if (uv.x > 2.0) {
    snow = load * smoothstep(0.2, 0.8, over.y) * 0.0;
    return vec4(mix(vec3(0.075, 0.058, 0.047), vec3(0.13, 0.105, 0.085), hash21(floor(uv * vec2(9.0, 60.0)))) * tone, 1.0);
  }
  vec4 t = texture2D(uBough, vec2((uv.x + (larch ? 1.0 : 0.0)) * 0.5, uv.y));
  float cover = max(t.a, 0.01), k = pow(t.r / cov(cover) / ${LEAF_K}, 2.2), tint = t.b / cover - 0.5;
  vec3 c = larch ? vec3(0.23, 0.15, 0.075) : vec3(0.052, 0.094, 0.06);
  c *= k * tone * mix(0.8, 1.12, up) * 1.5;
  c *= vec3(1.0 + tint * 0.4, 1.0 + tint * 0.07, 1.0 - tint * 0.45);
  float side = smoothstep(-0.45, 0.22, dot(view, over));
  snow = smoothstep(0.52 - load * 0.62, 0.78 - load * 0.5, boughSnow(side, uv) + (k - 0.6) * 0.22) * min(1.0, load * 2.0);
  return vec4(c, t.a);
}
`.replace('t.r / cov(cover)', 't.r / cover')
const TREE_FRAGMENT = COMMON + SHADOW + DITHER + BOUGH + /* glsl */ `
varying vec2 vUv; varying vec3 vPos, vN, vOver; varying float vTone, vSnow, vUp; flat varying vec2 vShow; flat varying float vKind;
void main() {
  fadeBetween(vShow);
  vec3 toEye = cameraPosition - vPos, view = normalize(toEye);
  float dist = length(toEye);
  // Never a branch right in front of the lens.
  if (dither() > smoothstep(0.7, 3.2, dist)) discard;
  float snow, load = clamp(vSnow + uFresh * 1.5, 0.0, 1.0);
  vec4 c = treeColour(vUv, vKind, vTone, vUp, vOver, view, load, snow);
  float a = (c.a - 0.42) / max(fwidth(c.a), 0.0001) + 0.5;
  if (a < 0.5) discard;
  vec3 n = normalize(vN + vec3(0.0, 0.15, 0.0));
  float sun = sunlight(vPos, n), ao = (0.45 + 0.5 * vUp) * (0.62 + 0.38 * vTone);
  vec3 lamps = lampLight(vPos, n);
  // Needles let some light through from behind.
  float through = pow(sat(dot(-view, uSunDir)), 3.0) * 0.8 * sun;
  vec3 col = solidLight(c.rgb, n, sun, ao) + c.rgb * (uSunColor * vec3(1.3, 1.25, 0.6) * through + lamps);
  vec3 ns = normalize(mix(n, vOver, 0.55) + vec3(0.0, 0.35, 0.0));
  vec3 white = vec3(0.9, 0.925, 0.95);
  col = mix(col, snowLight(white, ns, view, sun, ao * 1.12, 0.75, 0.0) + white * lamps, snow);
  gl_FragColor = vec4(haze(col, vPos), 1.0);
}`

// ---- Pictures of the models, for the distance ----
const CELLS = KINDS.length, VIEW = 256
function photograph(renderer, geometries, bough) {
  const w = CELLS * VIEW, h = 2 * VIEW, target = () => new T.WebGLRenderTarget(w, h, { type: T.UnsignedByteType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter })
  const colour = target(), shape = target(), scene = new T.Scene(), camera = new T.OrthographicCamera(-0.56, 0.56, 0.56, -0.56, 0.1, 10)
  const material = (what) => new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...U, uBough: { value: bough }, uKind: { value: 0 } },
    vertexShader: COMMON + 'attribute vec3 aOver; attribute float aTone; varying vec2 vUv; varying vec3 vPos, vN, vOver; varying float vTone; void main() { vUv = uv; vPos = position; vN = normal; vOver = aOver; vTone = aTone; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: COMMON + BOUGH + `uniform float uKind; varying vec2 vUv; varying vec3 vPos, vN, vOver; varying float vTone;
      void main() { vec3 view = normalize(cameraPosition - vec3(0.0, 0.5, 0.0)); float snow; vec4 c = treeColour(vUv, uKind, vTone, vPos.y, vOver, view, 0.62, snow); if (c.a < 0.4) discard;
        ${what ? 'vec3 n = normalize(normalize(vN + vec3(0.0, 0.15, 0.0)) + snow * vec3(0.0, 0.5, 0.0)); gl_FragColor = vec4((viewMatrix * vec4(n, 0.0)).xyz * 0.5 + 0.5, 0.02 + 0.98 * snow);' : 'gl_FragColor = vec4(sqrt(c.rgb), 1.0);'} }`,
  })
  const mats = [material(0), material(1)], clear = new T.Color()
  renderer.getClearColor(clear)
  for (const [what, t] of [colour, shape].entries()) {
    renderer.setRenderTarget(t)
    renderer.setClearColor(what ? 0x8080ff : 0x1c2b22, 0)
    renderer.clear()
    for (let k = 0; k < CELLS; k++)
      for (let v = 0; v < 2; v++) {
        const el = v * 0.7
        camera.position.set(0, 0.5 + 3 * sin(el), 3 * cos(el))
        camera.lookAt(0, 0.5, 0)
        // Plain copies: the pictures show one tree each.
        const g = new T.BufferGeometry()
        g.index = geometries[k].index
        for (const n of ['position', 'normal', 'uv', 'aOver', 'aTone']) g.setAttribute(n, geometries[k].getAttribute(n))
        const m = new T.Mesh(g, mats[what])
        mats[what].uniforms.uKind.value = k
        m.frustumCulled = false
        scene.add(m)
        t.viewport.set(k * VIEW, v * VIEW, VIEW, VIEW)
        renderer.setRenderTarget(t)
        renderer.render(scene, camera)
        scene.remove(m)
      }
    t.viewport.set(0, 0, w, h)
  }
  renderer.setRenderTarget(null)
  return [colour.texture, shape.texture]
}
const CARD_VERTEX = COMMON + PLACE + /* glsl */ `
uniform vec2 uFade;
varying vec2 vUv; varying vec3 vPos, vRight, vUp3, vFront; varying float vSnow, vTone, vH, vTilt; flat varying vec2 vShow; flat varying float vKind;
void main() {
  vec3 mid = iAt.xyz + vec3(0.0, iAt.w * 0.5, 0.0), f = normalize(cameraPosition - mid);
  vRight = normalize(vec3(f.z, 0.0, -f.x));
  // Turns up towards you when seen from above.
  float lift = clamp(asin(clamp(f.y, -1.0, 1.0)), 0.0, 1.1);
  vTilt = smoothstep(0.12, 0.62, lift);
  float el = min(lift, 0.7) * 0.8;
  vec3 flatF = normalize(vec3(f.x, 0.0, f.z));
  vFront = flatF * cos(el) + vec3(0.0, sin(el), 0.0);
  vUp3 = cross(vFront, vRight);
  float mirror = fract(iLook.y * 13.0) < 0.5 ? -1.0 : 1.0;
  vPos = mid + (vRight * position.x * (0.88 + 0.3 * fract(iLook.y * 7.0)) + vUp3 * position.y) * iAt.w * 1.12;
  vUv = vec2(position.x * mirror + 0.5, position.y + 0.5); vH = position.y + 0.5; vRight *= mirror;
  vSnow = iLook.z; vTone = 0.8 + 0.4 * iLook.y; vKind = iLook.w;
  float d = distance(iAt.xz, uTreeEye.xz);
  vShow = vec2(smoothstep(uFade.x, uFade.x + 14.0, d), (1.0 - smoothstep(uFade.y * 0.72, uFade.y, d + (iLook.y - 0.5) * uFade.y * 0.12)));
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
  if (d < uFade.x || d > uFade.y) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`
const CARD_FRAGMENT = COMMON + SHADOW + DITHER + /* glsl */ `
uniform sampler2D uColour, uShape;
varying vec2 vUv; varying vec3 vPos, vRight, vUp3, vFront; varying float vSnow, vTone, vH, vTilt; flat varying vec2 vShow; flat varying float vKind;
void main() {
  fadeBetween(vShow);
  float row = dither() < vTilt ? 0.5 : 0.0;
  vec2 uv = vec2((vKind + clamp(vUv.x, 0.02, 0.98)) / ${CELLS}.0, clamp(vUv.y, 0.02, 0.98) * 0.5 + row);
  vec4 c = texture2D(uColour, uv), s = texture2D(uShape, uv);
  if (c.a < 0.36) discard;
  vec3 m = s.xyz / max(s.a > 0.0 ? 1.0 : 1.0, 0.01) * 2.0 - 1.0, n = normalize(vRight * m.x + vUp3 * m.y + vFront * m.z);
  vec3 green = c.rgb / max(c.a, 0.4); green *= green * vTone;
  float load = clamp(vSnow + uFresh * 1.5, 0.0, 1.0), snow = clamp((s.a / c.a - 0.02) * (0.35 + load * 1.35), 0.0, 1.0);
  vec3 view = normalize(cameraPosition - vPos);
  // Neighbours shade the lower half of a tree in the forest.
  float wood = texture2D(uShade, worldUv(vPos.xz)).b, ao = mix(1.0, 0.35 + 0.65 * vH, 0.5 + 0.5 * wood);
  float sun = sunlight(vPos, n) * mix(1.0, smoothstep(0.0, 0.75, vH + 0.25), wood);
  vec3 lamps = lampLight(vPos, n);
  float through = pow(sat(dot(-view, uSunDir)), 3.0) * 0.6 * sun;
  vec3 col = solidLight(green, n, sun, ao) + green * (uSunColor * vec3(1.3, 1.25, 0.6) * through + lamps);
  vec3 white = vec3(0.88, 0.91, 0.94);
  col = mix(col, snowLight(white, normalize(n + vec3(0.0, 0.25, 0.0)), view, sun, ao, 0.7, 0.0) + white * lamps, snow);
  gl_FragColor = vec4(haze(col, vPos), 1.0);
}`

const DEPTH_VERTEX = COMMON + PLACE + 'varying vec2 vUv; flat varying float vKind; void main() { mat2 t; vUv = uv; vKind = iLook.w; gl_Position = projectionMatrix * viewMatrix * vec4(standing(position, t), 1.0); }'

export class Forest {
  constructor(world, stage) {
    this.world = world
    const q = stage.quality
    this.reach = q.trees // [full models, simple models, pictures]
    const S = 512, canvas = document.createElement('canvas')
    canvas.width = S * 2
    canvas.height = S
    const g = canvas.getContext('2d')
    for (const [i, airy] of [false, true].entries()) {
      g.save()
      g.translate(i * S, 0)
      g.beginPath()
      g.rect(2, 0, S - 4, S)
      g.clip()
      boughPicture(g, S, random(5 + i), airy)
      g.restore()
    }
    const bough = new T.CanvasTexture(canvas)
    bough.premultiplyAlpha = true
    bough.generateMipmaps = true
    bough.minFilter = T.LinearMipmapLinearFilter
    bough.anisotropy = 4
    this.eye = { value: new T.Vector3() }
    const base = { ...U, uBough: { value: bough }, uTreeEye: this.eye }
    const full = KINDS.map((_, k) => buildTree(k, false)), simple = KINDS.map((_, k) => buildTree(k, true))
    const [near, middle, far] = this.reach
    this.models = [full, simple].flatMap((set, few) => {
      const uniforms = { ...base, uFade: { value: few ? new T.Vector2(near - 14, middle) : new T.Vector2(0, near) } }
      const material = new T.ShaderMaterial({ uniforms, vertexShader: TREE_VERTEX, fragmentShader: TREE_FRAGMENT, side: T.DoubleSide })
      const depth = few ? null : new T.ShaderMaterial({ uniforms, vertexShader: DEPTH_VERTEX, fragmentShader: COMMON + 'uniform sampler2D uBough; varying vec2 vUv; flat varying float vKind; void main() { bool l = vKind > 2.5 && vKind < 3.5; if (vUv.x < 2.0 && texture2D(uBough, vec2((vUv.x + (l ? 1.0 : 0.0)) * 0.5, vUv.y)).a < 0.4) discard; gl_FragColor = vec4(1.0); }', side: T.DoubleSide })
      return set.map((geometry, kind) => {
        const room = few ? 2200 : 700, at = new T.InstancedBufferAttribute(new Float32Array(room * 4), 4), look = new T.InstancedBufferAttribute(new Float32Array(room * 4), 4)
        geometry.setAttribute('iAt', at)
        geometry.setAttribute('iLook', look)
        geometry.instanceCount = 0
        const mesh = new T.Mesh(geometry, material)
        mesh.frustumCulled = false
        stage.scene.add(mesh)
        if (depth) stage.cast(mesh, depth, null)
        return { mesh, at, look, room, few, kind, count: 0 }
      })
    })
    // Plain cones cast the shadows further away.
    const cone = new T.InstancedBufferGeometry().copy(new T.ConeGeometry(0.135, 0.95, 6, 1).translate(0, 0.52, 0))
    this.coneAt = new T.InstancedBufferAttribute(new Float32Array(16000 * 4), 4)
    this.coneLook = new T.InstancedBufferAttribute(new Float32Array(16000 * 4), 4)
    cone.setAttribute('iAt', this.coneAt)
    cone.setAttribute('iLook', this.coneLook)
    this.cones = new T.Mesh(cone, new T.ShaderMaterial({ uniforms: base, vertexShader: DEPTH_VERTEX, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' }))
    this.cones.frustumCulled = false
    this.cones.visible = false
    stage.scene.add(this.cones)
    stage.casters.push({ mesh: this.cones, near: null, far: this.cones.material, shadowOnly: true })

    const [colour, shape] = photograph(stage.renderer, full, bough)
    const cards = new T.ShaderMaterial({ uniforms: { ...base, uColour: { value: colour }, uShape: { value: shape }, uFade: { value: new T.Vector2(middle - 14, far) } }, vertexShader: CARD_VERTEX, fragmentShader: CARD_FRAGMENT })
    // The pictures stand in tiles, so that only those in view are drawn.
    const tile = 256, n = SIZE / tile, across = SIZE / world.blockSize, per = tile / world.blockSize
    this.tiles = []
    const plane = new T.PlaneGeometry(1, 1)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const list = []
        for (let b = 0; b < per; b++) for (let a = 0; a < per; a++) for (const t of world.blocks[(j * per + b) * across + i * per + a]) if (!t.rock) list.push(t)
        if (!list.length) continue
        const at = new Float32Array(list.length * 4), look = new Float32Array(list.length * 4)
        let lo = 1e9, hi = -1e9
        list.forEach((t, k) => {
          this.#write(at, look, k, t)
          lo = min(lo, t.y)
          hi = max(hi, t.y + t.h)
        })
        const g = new T.InstancedBufferGeometry()
        g.index = plane.index
        g.setAttribute('position', plane.attributes.position)
        g.setAttribute('iAt', new T.InstancedBufferAttribute(at, 4))
        g.setAttribute('iLook', new T.InstancedBufferAttribute(look, 4))
        g.instanceCount = list.length
        const x = X0 + (i + 0.5) * tile, z = Z0 + (j + 0.5) * tile
        g.boundingSphere = new T.Sphere(new T.Vector3(x, (lo + hi) / 2, z), hypot(tile * 0.72, (hi - lo) / 2))
        const mesh = new T.Mesh(g, cards)
        stage.scene.add(mesh)
        this.tiles.push({ mesh, x, z })
      }
    this.last = { x: 1e9, z: 0 }
  }
  #write(at, look, k, t) {
    at[k * 4] = t.x
    at[k * 4 + 1] = t.y - 0.12
    at[k * 4 + 2] = t.z
    at[k * 4 + 3] = t.h
    look[k * 4] = t.spin
    look[k * 4 + 1] = t.tone
    // More snow stays on them higher up.
    look[k * 4 + 2] = t.kind === 4 ? 0.95 : clamp(0.26 + t.y / 1500 + (t.tone - 0.5) * 0.3)
    look[k * 4 + 3] = t.kind
  }
  update(eye) {
    this.eye.value.copy(eye)
    const [near, middle, far] = this.reach
    for (const t of this.tiles) t.mesh.visible = hypot(t.x - eye.x, t.z - eye.z) < far + 180
    if (hypot(eye.x - this.last.x, eye.z - this.last.z) < 6) return
    this.last = { x: eye.x, z: eye.z }
    for (const m of this.models) m.count = 0
    let cones = 0
    const wide = 345
    for (const t of this.world.near(eye.x, eye.z, wide)) {
      if (t.rock) continue
      const d = hypot(t.x - eye.x, t.z - eye.z)
      for (const few of [0, 1]) {
        if (few ? d < near - 21 || d > middle + 7 : d > near + 7) continue
        const m = this.models[few * KINDS.length + t.kind]
        if (m.count < m.room) this.#write(m.at.array, m.look.array, m.count++, t)
      }
      if (d < wide && cones < 16000) this.#write(this.coneAt.array, this.coneLook.array, cones++, t)
    }
    for (const m of this.models) {
      m.mesh.geometry.instanceCount = m.count
      m.mesh.visible = m.count > 0
      m.at.needsUpdate = m.look.needsUpdate = true
    }
    this.cones.geometry.instanceCount = cones
    this.coneAt.needsUpdate = this.coneLook.needsUpdate = true
  }
}
