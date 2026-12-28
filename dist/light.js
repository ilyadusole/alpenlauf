import { canvas, rnd, clamp, mix } from './art.js'
const sky = document.getElementById('sky')
const clouds = canvas(1400, 380),
  ctx = clouds.getContext('2d')
const data = ctx.createImageData(1400, 380),
  seed = Float32Array.from({ length: 65536 }, rnd)
const at = (i, j) => seed[(i & 255) + (j & 255) * 256]
function noise(x, y) {
  let i = Math.floor(x),
    j = Math.floor(y)
  let a = x - i,
    b = y - j
  a *= a * (3 - 2 * a)
  b *= b * (3 - 2 * b)
  return mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b)
}
for (let i = 0; i < 1400; i++)
  for (let j = 0; j < 380; j++) {
    let sum = 0,
      amp = 0.5
    for (let k = 1; k <= 64; k *= 2) {
      sum += amp * noise((i * k) / 175, ((j + 0.024 * i + 7 * Math.sin(i * 0.008)) * k) / 28)
      amp *= 0.57
    }
    let a = clamp((sum - 0.415) * 1.9, 0, 0.74)
    const offset = (i + j * 1400) * 4
    data.data[offset] = 255
    data.data[offset + 1] = 226
    data.data[offset + 2] = 204
    data.data[offset + 3] = a * 240
  }
ctx.putImageData(data, 0, 0)
clouds.id = 'cirrus'
sky.appendChild(clouds)
const sun = document.createElement('div')
sun.id = 'dawn'
sky.appendChild(sun)
export function light(camera, angle, tilt) {
  const f = innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360))
  const delta = 0.68 - angle
  const az = Math.min(1.22, Math.max(-1.22, delta))
  const y = innerHeight / 2 - f * Math.tan(tilt + 0.119 / Math.cos(az))
  const x = innerWidth / 2 + (f * Math.tan(az)) / Math.cos(tilt)
  const horizon = innerHeight / 2 - f * Math.tan(tilt)
  sky.style.setProperty('--line', Math.round(horizon) + 'px')
  clouds.style.transform =
    'translate3d(' +
    (-innerWidth * 0.82 - angle * innerWidth * 0.44) +
    'px,' +
    (horizon - innerHeight * 0.57) +
    'px,0)'
  sun.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
}
