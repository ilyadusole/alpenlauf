import { mix, clamp, cos, sin } from './art.js'
const binary = async (name) =>
  new Int16Array(
    await (await fetch(new URL('map/' + name + '.bin', import.meta.url))).arrayBuffer(),
  )
export const [map, heights, edges, near, peaks] = await Promise.all([
  fetch(new URL('map/piste.json', import.meta.url)).then((r) => r.json()),
  ...['heights', 'edge', 'near', 'peaks'].map(binary),
])
function sample(x, z, arr, n, cell, x0, z0) {
  const u = clamp((x - x0) / cell, 0, n - 1.001),
    v = clamp((z - z0) / cell, 0, arr.length / n - 1.001)
  const i = Math.floor(u),
    j = Math.floor(v),
    k = j * n + i
  // Interpolate on the same diagonal as the two triangles in each rendered cell.
  const a = u - i,
    b = v - j
  return (
    arr[k] * (1 - Math.max(a, b)) +
    arr[k + n + 1] * Math.min(a, b) +
    (a > b ? arr[k + 1] : arr[k + n]) * Math.abs(a - b)
  )
}
export const nearY = (x, z) => (sample(x, z, near, 101, 32, -1600, -1600) * 1.3) / 40
export function ground(x, z) {
  const fade = clamp(Math.min(x + 416, 736 - x, z - 224, 1600 - z) / 52, 0, 1)
  return mix(nearY(x, z), sample(x, z, heights, 289, 4, -416, 224) / 40, fade)
}
export function route(d, i) {
  const t = clamp(d + 60, 0, 1319.999),
    j = Math.floor(t)
  return mix(map.route[j][i], map.route[j + 1][i], t - j)
}
export const yaw = (d) => route(d, 3),
  width = (d) => route(d, 2)
export function point(d, lateral = 0, rise = 0) {
  const a = yaw(d),
    x = route(d, 0) + lateral * cos(a),
    z = route(d, 1) + lateral * sin(a)
  return [x, ground(x, z) + rise, z]
}
export const pitch = (d) => Math.asin(clamp((route(d - 4, 4) - route(d + 4, 4)) / 8, 0.05, 0.78))
