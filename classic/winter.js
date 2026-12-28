import * as T from '../dist/vendor/three.module.min.js'
import { canvas, clamp, mix, rnd, cos, sin } from './art.js'
import { point, width, ground, map } from './course.js'

// A world-space light map. Snow, compressed tracks and tree shade stay put as the camera moves.
const scale = 3,
  W = 2688,
  H = 3648,
  x0 = -300,
  z0 = 300
const sheet = canvas(W, H),
  ctx = sheet.getContext('2d', { willReadFrequently: true })
ctx.fillStyle = '#fff5e4'
ctx.fillRect(0, 0, W, H)
ctx.setTransform(scale, 0, 0, scale, -x0 * scale, -z0 * scale)
export const forest = map.trees.slice()
for (let side of [-1, 1]) {
  for (let d = -12; d < 1230; d += 3 + rnd() * 5) {
    let w = width(d)
    if (sin(d * 0.036 + side * 3) < -0.77 && d > 45) continue
    for (let j = 0; j < 3; j++) {
      const [x, , z] = point(d + rnd() * 4, side * (w + 2 + j * 9 + 6 * rnd()))
      const h = 8 + rnd() * 11
      forest.push([x, z, h, h * (0.14 + rnd() * 0.085)])
    }
  }
}
// Project each spruce crown down the slope, including its individual branch tips.
for (let [x, z, h, r] of forest) {
  ctx.save()
  ctx.translate(x, z)
  ctx.rotate(2.42)
  ctx.scale(h * 2.53, r * 1.2)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  for (let s of [1, -1])
    for (let i = 0; i <= 48; i++) {
      let t = s === 1 ? i / 48 : 1 - i / 48
      ctx.lineTo(0.04 + 0.96 * t, s * (0.55 + rnd() * 0.67) * (1 - t ** 1.28))
    }
  ctx.closePath()
  ctx.fillStyle = 'rgba(115,136,182,.49)'
  ctx.fill()
  ctx.restore()
}
for (let j = -10; j <= 10; j++) {
  ctx.beginPath()
  for (let d = -30; d <= 1240; d++) {
    const [x, , z] = point(d, j * 2.5 + 0.35 * sin(0.041 * d))
    ctx.lineTo(x, z)
  }
  ctx.lineWidth = 0.18
  ctx.strokeStyle = '#53699245'
  ctx.stroke()
}
for (let j = 0; j < 26; j++) {
  let k = rnd() * 46 - 23,
    phase = rnd() * 6.28,
    wave = rnd() * 0.03 + 0.04
  for (let ski of [-0.17, 0.17]) {
    ctx.beginPath()
    for (let d = -30; d <= 1240; d++) {
      let [x, , z] = point(d, k + ski + 3.6 * sin(phase + d * wave) + 2 * sin(phase + d * 0.105))
      ctx.lineTo(x, z)
    }
    ctx.lineWidth = 0.078
    ctx.strokeStyle = 'rgba(60,67,127,.19)'
    ctx.stroke()
  }
}
const fine = canvas(512, 512),
  fc = fine.getContext('2d'),
  noise = fc.createImageData(512, 512)
for (let y = 0; y < 512; y++)
  for (let x = 0; x < 512; x++) {
    const f = x + y * 512,
      t = f * 4
    const c = clamp(
      207 +
        50 * (rnd() - 0.5) +
        12 * sin(x * 0.392699) +
        9 * sin(y * 0.06136 + 2 * cos(x * 0.02454)) +
        7 * sin(0.14726 * (x + y)),
      0,
      255,
    )
    noise.data.set([c, c, c, 255], t)
  }
fc.putImageData(noise, 0, 0)
const tex = new T.CanvasTexture(sheet)
tex.flipY = false
tex.colorSpace = T.SRGBColorSpace
tex.anisotropy = 4
const speckle = new T.CanvasTexture(fine)
speckle.wrapS = speckle.wrapT = T.RepeatWrapping
speckle.channel = 1
speckle.anisotropy = 4
const snowMaterial = new T.MeshBasicMaterial({
  map: tex,
  vertexColors: true,
  aoMap: speckle,
  aoMapIntensity: 0.24,
  side: T.DoubleSide,
})
export function groom(m) {
  const p = m.geometry.attributes.position
  const a = new Float32Array(2 * p.count),
    b = new Float32Array(a.length)
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      z = p.getZ(i)
    a[i * 2] = ((x - x0) * scale) / W
    a[i * 2 + 1] = ((z - z0) * scale) / H
    b[i * 2] = x / 7
    b[i * 2 + 1] = z / 7
  }
  m.geometry.setAttribute('uv', new T.BufferAttribute(a, 2))
  m.geometry.setAttribute('uv1', new T.BufferAttribute(b, 2))
  m.material = snowMaterial
  m.userData.snow = true
  return m
}

let light
export function snowPixels(pixels, zbuffer, w, h, f, camera) {
  light ??= ctx.getImageData(0, 0, W, H).data
  const b = camera.matrixWorld.elements
  for (let v = 0; v < h; v++) {
    const y = (h * 0.5 - v) / f,
      rx = b[4] * y - b[8],
      rz = b[6] * y - b[10]
    for (let u = 0, i = v * w; u < w; u++, i++) {
      const rgb = pixels[i]
      if (rgb >>> 24 !== 254) continue
      const d = 1 / zbuffer[i]
      if (d > 350) {
        pixels[i] = rgb | 0xff000000
        continue
      }
      const dx = (u - w * 0.5) / f,
        x = b[12] + (rx + dx * b[0]) * d,
        z = b[14] + (rz + dx * b[2]) * d
      const a = clamp((x - x0) * scale - 0.5, 0, W - 1.01),
        b2 = clamp((z - z0) * scale - 0.5, 0, H - 1.01)
      const k = 4 * ((a | 0) + (b2 | 0) * W),
        fx = a - (a | 0),
        fy = b2 - (b2 | 0)
      const dark = mix(
        mix(light[k], light[k + 4], fx),
        mix(light[k + 4 * W], light[k + 4 * W + 4], fx),
        fy,
      )
      const shade = 255 - dark
      const grain = noise.data[4 * (((x * 72) & 511) + ((z * 72) & 511) * 512)]
      const mul = (1 + (grain - 255) * 0.00065 * Math.min(1, 18 / d)) / 255
      const r = (rgb & 255) * dark * mul,
        g = ((rgb >> 8) & 255) * (245 - 0.78 * shade) * mul,
        bl = ((rgb >> 16) & 255) * (228 - 0.29 * shade) * mul
      pixels[i] = 0xff000000 | (bl << 16) | (g << 8) | r
    }
  }
}

// Build a small atlas of individual layered, snow-laden conifers.
function spruce(index) {
  const c = canvas(256, 512),
    g = c.getContext('2d')
  g.lineCap = 'round'
  function line(x, y, u, v, color, size) {
    g.lineWidth = size
    g.strokeStyle = color
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(u, v)
    g.stroke()
  }
  line(128, 508, 128, 80, '#463e43', 9)
  for (let j = 0; j < 34; j++) {
    let t = j / 34,
      y = 440 - 425 * t,
      w = (1 - t) ** 0.79 * 100 + 4
    for (let i = 0; i < 6; i++) {
      let s = i % 2 ? 1 : -1,
        d = s * w * (0.24 + rnd() * 0.85),
        l = (1 - t) * 34 + 6,
        x = 128 + rnd() * 6 - 3
      const shadow = ['#233745', '#314350', '#374e5c'][index % 3]
      const col =
        s > 0 ? (rnd() > 0.36 ? '#ffdfb8' : '#e2d3ce') : rnd() > 0.5 ? '#aebbd0' : '#cbcad5'
      for (let k = 0; k < 14; k++) {
        const a = k / 14,
          u = x + a * d,
          v = y + l * a * (1.6 - a)
        const tip = u + s * (rnd() * 0.11 + 0.025) * w,
          drop = v + l * (rnd() * 0.44 + 0.18)
        line(u, v, tip, drop, shadow, l * 0.33 + 2)
        line(u, v - 2, tip, drop - l * 0.25, '#607080', l * 0.21)
        if (rnd() > 0.14) line(u, v - 3, tip, drop - l * 0.39 - 3, col, l * 0.24 + 1)
      }
      // Backlit snow on the top of each bough.
      for (let k = 0; k < 8; k++) {
        const a = k / 8,
          off = l * (0.04 + rnd() * 0.14),
          u = x + a * d,
          v = y + l * a * (1.6 - a)
        line(u, v - off, u + d * 0.15, v - off + 3, col, l * (0.11 + rnd() * 0.16) + 0.85)
      }
    }
  }
  return c
}
const atlas = Array.from({ length: 4 }, (_, i) => spruce(i))
const groups = atlas.map((c, i) => {
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return {
    rows: forest
      .filter((_, j) => j % 4 === i)
      .map(([x, z, h, r]) => [x, ground(x, z) - 0.4, z, h, Math.max(h * 0.28, r * 2.6)]),
    tex,
  }
})
export function plant(scene) {
  for (const group of groups) {
    const m = new T.InstancedMesh(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({ map: group.tex, alphaTest: 0.32, side: T.DoubleSide }),
      group.rows.length,
    )
    scene.add(m)
    m.frustumCulled = false
    m.userData.forest = true
    group.m = m
  }
}
const model = new T.Object3D()
export function orient(camera) {
  for (let { m, rows } of groups) {
    let i = 0
    model.rotation.y = camera.rotation.y
    for (let [x, y, z, h, w] of rows) {
      if ((camera.position.x - x) ** 2 + (camera.position.z - z) ** 2 > 480 ** 2) continue
      model.position.set(x, y + h / 2, z)
      model.scale.set(w, h, 1)
      model.updateMatrix()
      m.setMatrixAt(i++, model.matrix)
    }
    m.count = i
    m.instanceMatrix.needsUpdate = true
  }
}
export function drawForest(pixels, depth, W, H, f, camera) {
  let e = camera.matrixWorldInverse.elements
  for (let group of groups) {
    group.rgba ??= group.tex.image.getContext('2d').getImageData(0, 0, 256, 512).data
    const data = group.rgba
    for (let [x, y, z, h, w] of group.rows) {
      const ax = e[0] * x + e[4] * y + e[8] * z + e[12],
        ay = e[1] * x + e[5] * y + e[9] * z + e[13]
      const d = -(e[2] * x + e[6] * y + e[10] * z + e[14]),
        top = d - e[6] * h
      if (d < 1 || top < 1 || d > 465 || Math.abs(ax) > w / 2 + (W * 0.5 * Math.max(top, d)) / f)
        continue
      const botY = H * 0.5 - (ay * f) / d,
        topY = H * 0.5 - ((ay + e[5] * h) * f) / top
      const fog = clamp((d - 65) / 510, 0, 1)
      for (let v = Math.max(0, Math.ceil(topY)); v < Math.min(H, botY); v++) {
        const t = (v - topY) / (botY - topY),
          iz = mix(1 / top, 1 / d, t)
        const row = (((512 * t) / d / iz) | 0) * 1024
        const left = W * 0.5 + (ax - w * 0.5) * f * iz,
          span = w * f * iz
        for (let u = Math.max(0, Math.ceil(left)); u < Math.min(W, left + span); u++) {
          const idx = v * W + u
          if (depth[idx] > iz) continue
          const k = row + 4 * (((256 * (u - left)) / span) | 0)
          if (data[k + 3] < 94) continue
          depth[idx] = iz
          pixels[idx] =
            0xff000000 |
            (mix(data[k + 2], 212, fog) << 16) |
            (mix(data[k + 1], 197, fog) << 8) |
            mix(data[k], 217, fog)
        }
      }
    }
  }
}
