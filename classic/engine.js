import { snowPixels, orient, drawForest } from './winter.js'
import * as T from '../dist/vendor/three.module.min.js'
import { min, max, clamp, mix } from './art.js'
export { T }
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(63, 1, 0.14, 29000)
scene.fog = new T.Fog(0xe3cfd0, 45, 680)
const view = document.querySelector('#view')
const gl = view.getContext('webgl2', { antialias: true, alpha: true })
const gpu = gl
  ? new T.WebGLRenderer({ canvas: view, context: gl, alpha: true, antialias: true })
  : null
export const lowDetail = !gpu
const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
const distant = material.clone()
distant.fog = false
const lut = new Float32Array(256)
for (let i = 0; i < 256; i++) lut[i] = new T.Color().setRGB(i / 255, 0, 0, T.SRGBColorSpace).r
export function tint(rgb, v) {
  return (
    (min(255, (rgb >> 16) * v) << 16) |
    (min(255, ((rgb >> 8) & 255) * v) << 8) |
    min(255, (rgb & 255) * v)
  )
}
export function blend(col, b, q) {
  return (
    (mix(col >> 16, b >> 16, q) << 16) |
    (mix((col >> 8) & 255, (b >> 8) & 255, q) << 8) |
    mix(col & 255, b & 255, q) |
    0
  )
}
export class Batch {
  pos = []
  colors = []
  tri(color, a, b, c) {
    this.pos.push(...a, ...b, ...c)
    this.colors.push(color)
  }
  quad(color, a, b, c, d) {
    this.tri(color, a, b, c)
    this.tri(color, c, d, a)
  }
  box(col, x, y, z, w, h, d) {
    const a = x - w / 2,
      b = x + w / 2,
      l = y - h / 2,
      u = y + h / 2,
      f = z - d / 2,
      g = z + d / 2
    this.quad(col, [a, l, g], [b, l, g], [b, u, g], [a, u, g])
    this.quad(tint(col, 0.85), [a, l, f], [b, l, f], [b, u, f], [a, u, f])
    for (let i of [a, b])
      this.quad(tint(col, i === b ? 1.06 : 0.75), [i, l, g], [i, l, f], [i, u, f], [i, u, g])
    for (let i of [u, l])
      this.quad(tint(col, i === u ? 1.16 : 0.61), [a, i, f], [b, i, f], [b, i, g], [a, i, g])
  }
  rod(color, a, b, r, s = r, n = 6) {
    let v = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    let u = new T.Vector3()
      .crossVectors(v, Math.abs(v.x) < 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
      .normalize()
    let w = new T.Vector3().crossVectors(u, v)
    let last, top
    for (let i = 0; i <= n; i++) {
      const ang = (i * Math.PI * 2) / n,
        normal = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(w, Math.sin(ang))
      let bot = normal
          .clone()
          .multiplyScalar(r)
          .add(new T.Vector3(...a))
          .toArray(),
        cap = normal
          .clone()
          .multiplyScalar(s)
          .add(new T.Vector3(...b))
          .toArray()
      if (i) {
        let k = 0.87 + 0.14 * normal.x + 0.14 * normal.y + 0.07 * normal.z
        this.quad(tint(color, k), last, bot, cap, top)
        this.tri(tint(color, 1.1), top, cap, b)
        this.tri(tint(color, 0.71), last, bot, a)
      }
      last = bot
      top = cap
    }
  }
  ball(col, x, y, z, w, h, d, n = 10) {
    let last
    for (let i = 0; i <= 6; i++) {
      let v = Math.PI * (i / 6 - 0.5),
        a = []
      for (let j = 0; j <= n; j++) {
        let l = (j * Math.PI * 2) / n
        a.push([
          x + w * Math.cos(v) * Math.sin(l),
          y + h * Math.sin(v),
          z + d * Math.cos(v) * Math.cos(l),
        ])
        if (i && j)
          this.quad(
            tint(
              col,
              0.84 + 0.16 * Math.sin(v) + 0.13 * Math.sin(l) * Math.cos(v) + 0.05 * Math.cos(l),
            ),
            last[j - 1],
            last[j],
            a[j],
            a[j - 1],
          )
      }
      last = a
    }
  }
  mesh(parent = scene, far = false) {
    const geo = new T.BufferGeometry(),
      colors = new Float32Array(this.pos.length)
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    let k = 0
    for (let col of this.colors)
      for (let j = 0; j < 3; j++) {
        colors[k++] = lut[(col >> 16) & 255]
        colors[k++] = lut[(col >> 8) & 255]
        colors[k++] = lut[col & 255]
      }
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    if (!gpu) geo.userData.rgb = new Uint32Array(this.colors)
    geo.computeBoundingSphere()
    let mesh = new T.Mesh(geo, far ? distant : material)
    parent.add(mesh)
    return mesh
  }
}
const software = gpu ? null : softwareRenderer()
export function size(w, h) {
  camera.aspect = w / h
  camera.fov = w / h < 0.8 ? 74 : 63
  camera.updateProjectionMatrix()
  if (gpu) {
    gpu.setPixelRatio(min(1.8, devicePixelRatio, Math.sqrt(2600000 / (w * h))))
    gpu.setSize(w, h, false)
  } else software.resize(w, h)
}
export function draw() {
  if (gpu) {
    orient(camera)
    gpu.render(scene, camera)
  } else software.render()
}
// The same Three.js scene and camera can be used without a graphics driver.
// Rasterise flat shaded triangles after clipping against the near plane.
function softwareRenderer() {
  let ctx = view.getContext('2d'),
    W,
    H,
    img,
    pixels,
    zbuffer,
    f
  const mat = new T.Matrix4(),
    frustum = new T.Frustum()
  function resize(w, h) {
    const ratio = min(1.6, Math.sqrt(630000 / (w * h)))
    W = view.width = Math.round(w * ratio)
    H = view.height = Math.round(h * ratio)
    img = ctx.createImageData(W, H)
    pixels = new Uint32Array(img.data.buffer)
    zbuffer = new Float32Array(W * H)
    f = (H * camera.projectionMatrix.elements[5]) / 2
  }
  function tri(ax, ay, az, bx, by, bz, cx, cy, cz, col) {
    ax = W * 0.5 + (ax * f) / az
    ay = H * 0.5 - (ay * f) / az
    az = 1 / az
    bx = W * 0.5 + (bx * f) / bz
    by = H * 0.5 - (by * f) / bz
    bz = 1 / bz
    cx = W * 0.5 + (cx * f) / cz
    cy = H * 0.5 - (cy * f) / cz
    cz = 1 / cz
    if (min(ax, bx, cx) > W || max(ax, bx, cx) < 0 || min(ay, by, cy) > H || max(ay, by, cy) < 0)
      return
    let t
    if (ay > by) {
      t = ax
      ax = bx
      bx = t
      t = ay
      ay = by
      by = t
      t = az
      az = bz
      bz = t
    }
    if (by > cy) {
      t = cx
      cx = bx
      bx = t
      t = cy
      cy = by
      by = t
      t = cz
      cz = bz
      bz = t
    }
    if (ay > by) {
      t = ax
      ax = bx
      bx = t
      t = ay
      ay = by
      by = t
      t = az
      az = bz
      bz = t
    }
    let start = max(0, Math.ceil(ay)),
      end = min(H, Math.ceil(cy))
    if (start >= end) return
    let dx = (cx - ax) / (cy - ay),
      dz = (cz - az) / (cy - ay)
    let slope = (bz - az - dz * (by - ay)) / (bx - ax - dx * (by - ay))
    for (let y = start; y < end; y++) {
      let x0 = ax + (y - ay) * dx,
        z0 = az + (y - ay) * dz
      let x1 =
        y < by ? ax + ((bx - ax) * (y - ay)) / (by - ay) : bx + ((cx - bx) * (y - by)) / (cy - by)
      let l = max(0, Math.ceil(min(x0, x1))),
        r = min(W, Math.ceil(max(x0, x1)))
      let z = z0 + slope * (l - x0),
        j = l + y * W,
        stop = r + y * W
      for (; j < stop; j++, z += slope)
        if (z > zbuffer[j]) {
          zbuffer[j] = z
          pixels[j] = col
        }
    }
  }
  function clip(points, col) {
    let out = [],
      a = points[2],
      near = camera.near
    for (let b of points) {
      if (a[2] < near != b[2] < near) {
        let u = (near - a[2]) / (b[2] - a[2])
        out.push([mix(a[0], b[0], u), mix(a[1], b[1], u), near])
      }
      if (b[2] >= near) out.push(b)
      a = b
    }
    for (let i = 2; i < out.length; i++) tri(...out[0], ...out[i - 1], ...out[i], col)
  }
  function render() {
    pixels.fill(0)
    zbuffer.fill(0)
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    scene.traverseVisible((m) => {
      if (m.userData.forest || !m.isMesh || (m.frustumCulled && !frustum.intersectsObject(m)))
        return
      const e = mat.multiplyMatrices(camera.matrixWorldInverse, m.matrixWorld).elements
      const geo = m.geometry,
        p = geo.attributes.position.array,
        cols = geo.userData.rgb
      const n = min(p.length, geo.drawRange.count * 3)
      for (let i = 0, j = 0; i < n; i += 9, j++) {
        let x = p[i],
          y = p[i + 1],
          z = p[i + 2],
          x1 = p[i + 3],
          y1 = p[i + 4],
          z1 = p[i + 5],
          x2 = p[i + 6],
          y2 = p[i + 7],
          z2 = p[i + 8]
        let a = -(e[2] * x + e[6] * y + e[10] * z + e[14]),
          b = -(e[2] * x1 + e[6] * y1 + e[10] * z1 + e[14]),
          d = -(e[2] * x2 + e[6] * y2 + e[10] * z2 + e[14])
        if (max(a, b, d) < camera.near) continue
        let ax = e[0] * x + e[4] * y + e[8] * z + e[12],
          bx = e[0] * x1 + e[4] * y1 + e[8] * z1 + e[12],
          cx = e[0] * x2 + e[4] * y2 + e[8] * z2 + e[12]
        const lim = W / (2 * f)
        if (
          (ax > a * lim && bx > b * lim && cx > d * lim) ||
          (ax < -a * lim && bx < -b * lim && cx < -d * lim)
        )
          continue
        let ay = e[1] * x + e[5] * y + e[9] * z + e[13],
          by = e[1] * x1 + e[5] * y1 + e[9] * z1 + e[13],
          cy = e[1] * x2 + e[5] * y2 + e[9] * z2 + e[13]
        let rgb = cols[j],
          u = clamp(((a + b + d) / 3 - 45) / 635, 0, 1)
        if (m.material.fog && u > 0) rgb = blend(rgb, 0xe3cfd0, u * u * (3 - 2 * u))
        let color =
          (m.userData.snow ? 0xfe000000 : 0xff000000) |
          ((rgb & 255) << 16) |
          (rgb & 65280) |
          (rgb >> 16)
        if (min(a, b, d) < camera.near)
          clip(
            [
              [ax, ay, a],
              [bx, by, b],
              [cx, cy, d],
            ],
            color,
          )
        else tri(ax, ay, a, bx, by, b, cx, cy, d, color)
      }
    })
    snowPixels(pixels, zbuffer, W, H, f, camera)
    drawForest(pixels, zbuffer, W, H, f, camera)
    ctx.putImageData(img, 0, 0)
  }
  return { resize, render }
}
