import { scene, camera, T, Batch, size, draw } from './engine.js'
import { cull, build } from './mountain.js'
import { point, pitch, yaw, ground } from './course.js'
import { sin, cos, clamp, mix, min, max, abs, rnd } from './art.js'
import { gates } from './ski.js'
export { size }
build()
function group(p, x = 0, y = 0, z = 0) {
  let g = new T.Group()
  p.add(g)
  g.position.set(x, y, z)
  return g
}
const root = group(scene),
  skis = group(root),
  body = group(skis),
  chest = group(body),
  head = group(chest, 0, 0.756, -0.032)
const navy = 0x172b49,
  dark = 0x0a1729,
  red = 0xf03619,
  orange = 0xff5621,
  white = 0xfffaf2
let b = new Batch()
b.ball(navy, 0, 0.035, 0, 0.229, 0.159, 0.178)
b.mesh(body)
b = new Batch()
b.rod(red, [0, 0.035, 0], [0, 0.47, 0], 0.228, 0.286, 12)
b.ball(orange, 0, 0.485, 0, 0.302, 0.177, 0.22)
b.rod(orange, [0, 0.095, 0], [0, 0.325, 0], 0.244, 0.28, 12)
for (let s of [-1, 1]) {
  b.quad(
    white,
    [s * 0.248, 0.44, 0.148],
    [0, 0.33, 0.298],
    [0, 0.26, 0.289],
    [s * 0.248, 0.37, 0.148],
  )
  b.quad(
    0xff6629,
    [s * 0.248, 0.36, 0.145],
    [0, 0.252, 0.282],
    [0, 0.172, 0.265],
    [s * 0.235, 0.3, 0.151],
  )
}
b.ball(0xc92c18, 0, 0.52, 0.12, 0.26, 0.127, 0.235)
b.ball(0xff632b, 0, 0.572, 0.12, 0.245, 0.095, 0.23)
b.rod(0xc42712, [0, 0.027, 0], [0, 0.085, 0], 0.241, 0.244, 12)
b.mesh(chest)
b = new Batch()
b.ball(dark, 0, -0.02, 0, 0.206, 0.215, 0.207, 14)
b.ball(0x264468, 0, 0.027, 0, 0.22, 0.197, 0.224, 14)
b.rod(white, [0, -0.027, 0], [0, 0.037, 0], 0.224, 0.224, 18)
b.rod(0xff5426, [0, -0.013, 0], [0, 0.012, 0], 0.226, 0.226, 18)
b.ball(0xffba38, 0, -0.006, -0.167, 0.235, 0.088, 0.111)
b.ball(white, 0, 0.122, 0, 0.044, 0.106, 0.196)
b.box(navy, 0, 0.004, 0.227, 0.126, 0.074, 0.03)
for (let s of [-1, 1]) b.ball(dark, s * 0.18, -0.067, 0, 0.053, 0.1, 0.085)
b.mesh(head)
const limbs = []
for (let s of [-1, 1]) {
  let ski = group(skis, s * 0.184, 0, 0),
    arm = group(chest, 0.24 * s, 0.456, 0)
  b = new Batch()
  b.box(dark, 0, 0.037, 0.04, 0.132, 0.047, 1.82)
  b.box(s < 0 ? 0xff4d22 : 0xff5b25, 0, 0.065, 0.04, 0.127, 0.017, 1.81)
  for (let z of [0.67, 0.75, -0.78])
    b.box(z === 0.75 ? navy : 0xffcf4f, 0, 0.078, z, 0.131, 0.01, 0.055)
  b.rod(orange, [0, 0.043, -0.85], [0, 0.147, -1.07], 0.066, 0.047)
  b.box(dark, 0, 0.128, -0.03, 0.15, 0.146, 0.37)
  b.box(0x375679, 0, 0.205, 0, 0.168, 0.214, 0.217)
  for (let y of [0.135, 0.223, 0.288])
    b.box(y === 0.223 ? 0xffbc2e : dark, 0, y, 0, 0.179, 0.037, 0.237)
  b.mesh(ski)
  b = new Batch()
  b.ball(orange, 0.029 * s, 0, 0, 0.124, 0.123, 0.132)
  b.rod(orange, [s * 0.025, 0, 0], [s * 0.156, -0.238, 0.032], 0.119, 0.1)
  b.rod(white, [s * 0.103, -0.137, 0.019], [s * 0.134, -0.194, 0.026], 0.115, 0.11)
  b.ball(red, s * 0.155, -0.242, 0.033, 0.105, 0.105, 0.1)
  b.rod(red, [s * 0.155, -0.236, 0.032], [s * 0.212, -0.381, -0.201], 0.1, 0.081)
  b.ball(navy, s * 0.221, -0.387, -0.207, 0.093, 0.103, 0.1)
  b.rod(dark, [s * 0.22, -0.28, -0.23], [s * 0.237, -0.48, -0.16], 0.029)
  b.mesh(arm)
  let pole = group(arm, s * 0.22, -0.39, -0.207)
  b = new Batch()
  b.rod(navy, [0, 0, 0], [s * 0.23, -1.025, 0.81], 0.015, 0.012)
  b.rod(dark, [s * 0.213, -0.956, 0.763], [s * 0.213, -0.973, 0.775], 0.067)
  b.mesh(pole)
  b = new Batch()
  b.rod(navy, [0, 0, 0], [0, 1, 0], 0.124, 0.095, 9)
  let thigh = b.mesh(skis)
  b = new Batch()
  b.rod(0x203c60, [0, 0, 0], [0, 1, 0], 0.093, 0.11, 9)
  let shin = b.mesh(skis)
  limbs.push({ s, ski, thigh, shin, arm, pole })
}
let shadow = new Batch()
for (let j = 0; j < 20; j++) {
  let v = (i) => [cos(i * 0.314159) * 0.57 - 0.24, 0, sin(i * 0.314159) * 0.31 + 0.03]
  shadow.tri(0x809fc0, [-0.24, 0, 0.03], v(j), v(j + 1))
}
const shade = shadow.mesh(scene)
function connect(m, a, b) {
  const axis = b.clone().sub(a)
  m.position.copy(a)
  m.scale.y = axis.length()
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize())
}
function pose(p, time, loc) {
  let a = p.heading,
    t = p.turn,
    u = p.tuck,
    air = min(1, p.h * 2.8),
    br = p.brake
  let squat = 0.17 * u + 0.135 * air + 0.07 * br + 0.1 * sin(p.land * 9.81) + 0.009 * sin(time * 5)
  const course = yaw(p.d)
  const height = (i, j) =>
    ground(loc[0] + i * cos(course) + j * sin(course), loc[2] + i * sin(course) - j * cos(course))
  const slope = Math.atan((height(0, -0.83) - height(0, 0.83)) / 1.66)
  const bank = Math.atan(((height(0.45, 0) - height(-0.45, 0)) * cos(slope)) / 0.9)
  root.position.set(loc[0], loc[1] + p.h + 0.034, loc[2])
  root.rotation.set(-slope, -course, bank, 'YXZ')
  shade.position.set(loc[0], loc[1] + 0.045, loc[2])
  shade.rotation.copy(root.rotation)
  skis.rotation.y = -a
  body.position.set(t * 0.264, 0.874 - squat, 0.108 + squat * 0.38)
  body.rotation.z = -t * 0.36
  chest.rotation.set(-0.238 - 0.68 * u - 0.14 * air, 0.21 * t, 0.113 * t)
  head.rotation.set(0.18 + 0.46 * u, 0.2 * t, 0.144 * t)
  for (let { s, ski, thigh, shin, arm, pole } of limbs) {
    ski.position.x = s * (0.171 + 0.106 * br + 0.05 * air)
    ski.rotation.set(0.1 * air, s * (0.22 * br - 0.025), -0.14 * t)
    let knee = new T.Vector3(s * 0.155 + t * 0.15, 0.53 - squat * 0.49, -0.119 - squat * 0.69)
    let hip = new T.Vector3(
      body.position.x + s * 0.121,
      body.position.y + s * 0.04 * t,
      body.position.z,
    )
    connect(thigh, hip, knee)
    connect(shin, new T.Vector3(ski.position.x, 0.216, 0), knee)
    arm.rotation.set(
      0.16 - 0.15 * s * t + 0.04 * sin(time * 4) - 0.46 * u,
      0,
      s * (0.12 + air * 0.8 + 0.14 * s * t),
    )
    pole.rotation.x = 0.13 + 0.98 * u + 0.15 * br
  }
}
// Dynamic ribbons and spray are also depth-tested geometry.
const trail = [],
  flakes = []
function dynamic(count, color) {
  let b = new Batch()
  for (let i = 0; i < count; i++) b.tri(color, [0, 0, 0], [0, 0, 0], [0, 0, 0])
  let m = b.mesh()
  m.frustumCulled = false
  m.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  return m.geometry
}
const traces = dynamic(680, 0x9bb8d9),
  snow = dynamic(190, 0xffffff)
function effects(p, dt) {
  if (!trail.length || p.d - trail.at(-1).d > 0.19 || Math.abs(p.x - trail.at(-1).x) > 0.21) {
    trail.push({
      d: p.d,
      x: p.x,
      h: p.h,
      points: [-1, 1].flatMap((s) =>
        [-0.027, 0.027].map((w) => point(p.d, p.x + s * (0.175 + p.brake * 0.1) + w, 0.027)),
      ),
    })
    if (trail.length > 166) trail.shift()
  }
  let pos = traces.attributes.position,
    k = 0
  for (let i = 1; i < trail.length; i++) {
    let a = trail[i - 1],
      b = trail[i]
    if (a.h || b.h) continue
    for (let j of [0, 2]) {
      let A = a.points[j],
        B = a.points[j + 1],
        C = b.points[j],
        D = b.points[j + 1]
      for (let v of [A, B, C, B, C, D]) pos.setXYZ(k++, ...v)
    }
  }
  pos.needsUpdate = true
  traces.setDrawRange(0, k)
  let power = (abs(p.turn) + p.brake + p.land * 3 + 0.075) * min(1, p.v / 10)
  if (!p.h)
    for (let j = 0; j < power * dt * 270 && flakes.length < 190; j++) {
      let s = rnd() < 0.5 ? -1 : 1
      flakes.push({
        x: p.x + 0.17 * s,
        d: p.d,
        h: 0.08,
        dx: s * (rnd() * 3 + 1) - p.turn * 1.8,
        dy: rnd() * 2.8 + 0.44,
        r: 0.014 + 0.042 * rnd(),
      })
    }
  pos = snow.attributes.position
  k = 0
  for (let j = flakes.length - 1; j >= 0; j--) {
    const q = flakes[j]
    q.x += q.dx * dt
    q.h += q.dy * dt
    q.dy -= 9.8 * dt
    if (q.h < 0 || p.d - q.d > 8) {
      flakes.splice(j, 1)
      continue
    }
    let [x, y, z] = point(q.d, q.x, q.h),
      r = q.r
    pos.setXYZ(k++, x - r, y, z)
    pos.setXYZ(k++, x + r, y + r * 0.25, z)
    pos.setXYZ(k++, x, y + 1.6 * r, z + r * 0.24)
  }
  pos.needsUpdate = true
  snow.setDrawRange(0, k)
}
let last = null,
  angle = 0,
  grade = 0
export function resetSnow() {
  trail.length = 0
  flakes.length = 0
  last = null
}
const sky = document.getElementById('sky'),
  cue = document.getElementById('cue')
export function render(p, now) {
  let dt = last === null ? 0 : clamp(now - last, 0, 0.1)
  let loc = point(p.d, p.x),
    q = yaw(p.d),
    slope = pitch(p.d)
  pose(p, now, loc)
  effects(p, dt)
  cull(loc[0], loc[2], p.race)
  crowd(p)
  let desired = q + 0.22 * p.a + 0.22 * (yaw(p.d + 21) - q)
  angle = last === null ? desired : mix(angle, desired, 1 - Math.exp(-5 * dt))
  grade = last === null ? slope : mix(grade, slope, 1 - Math.exp(-6 * dt))
  last = now
  const dist = 5.58 + 0.034 * p.v,
    portrait = camera.aspect < 0.86
  const above = 1.49 + 0.35 * p.h + (p.t > 0 ? 0.6 : 0)
  const back = dist * cos(grade) - above * sin(grade)
  const cx = loc[0] - sin(angle) * back,
    cz = loc[2] + cos(angle) * back
  const cy = max(ground(cx, cz) + 1.16, loc[1] + dist * sin(grade) + above * cos(grade))
  camera.position.set(cx, cy, cz)
  const drop = Math.atan2(cy - loc[1] - 0.46 * p.h, back)
  const tilt =
    drop - Math.atan((portrait ? 0.21 : 0.238) * 2 * Math.tan((camera.fov * Math.PI) / 360))
  camera.rotation.set(-tilt, -angle, 0, 'YXZ')
  sky.style.backgroundPosition = 72 - 47 * angle + '% ' + (16 + 92 * (tilt - 0.42)) + '%'
  draw()
  let g = gates[p.passed]
  cue.hidden = !p.race || !g || !p.t || g.d - p.d < 6 || p.d >= 1200
  if (!cue.hidden) {
    const pt = new T.Vector3(...point(g.d, g.x, 3.14)).project(camera)
    cue.style.left = clamp(50 + pt.x * 50, 3, 97) + '%'
    cue.style.top = clamp(50 - pt.y * 50, 24, 55) + '%'
    cue.style.borderTopColor = g.red ? '#ff482b' : '#0a71ef'
  }
}
const locals = Array.from({ length: 29 }, (_, i) => {
  let b = new Batch(),
    coat = [0x046cae, 0xf9ab13, 0x27c1a2, 0xb744a3, 0x2787fa][i % 5]
  for (let s of [-1, 1]) {
    b.box(navy, s * 0.165, 0.042, 0, 0.115, 0.07, 1.76)
    b.rod(navy, [s * 0.16, 0.08, 0], [s * 0.15, 0.47, -0.14], 0.082, 0.106)
    b.rod(navy, [s * 0.15, 0.47, -0.14], [s * 0.11, 0.86, 0.09], 0.108, 0.114)
    b.rod(coat, [s * 0.19, 1.3, -0.07], [s * 0.39, 0.94, -0.18], 0.115, 0.074)
    b.rod(0x293a52, [s * 0.39, 0.99, -0.18], [s * 0.57, 0.04, 0.56], 0.018)
  }
  b.rod(coat, [0, 0.75, 0.106], [0, 1.36, -0.11], 0.23, 0.267, 8)
  b.rod(white, [0, 1.14, -0.04], [0, 1.23, -0.065], 0.272, 0.275, 8)
  b.ball(navy, 0, 1.532, -0.11, 0.197, 0.203, 0.198, 8)
  b.rod(white, [0, 1.52, -0.11], [0, 1.57, -0.11], 0.202, 0.202, 10)
  return b.mesh()
})
function crowd(p) {
  locals.forEach((m, i) => {
    let v = 8 + 3 * sin(3 * i),
      d = ((i * 45 + 24 + v * p.t) % 1315) - 8
    m.visible = !p.race && d > p.d - 2 && d < p.d + 240
    if (!m.visible) return
    const phase = d * 0.053 + i * 7,
      s = i % 2 ? 1 : -1
    let x = s * 7 + 4.5 * sin(phase)
    x += clamp((d - p.d) / -16 + 1, 0, 1) * clamp(3 - abs(p.x - x), 0, 3) * (x > p.x ? 1 : -1)
    m.position.set(...point(d, x, 0.04))
    m.rotation.set(-pitch(d), -yaw(d), 0, 'YXZ')
    m.rotateY(-0.245 * cos(phase))
    m.rotateZ(0.12 * sin(phase))
  })
}
