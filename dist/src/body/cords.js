// The straps of a bikini: narrow tubes of cloth, pressed flat, that lie half sunk in the skin. The same goes along its edges, sewn on as a binding. strings.js works out where each runs on the body as it is posed now;
// a cord follows one even line along those points, so it has the same thickness everywhere and no waves.
import * as T from 'three'
import { BUMP } from './cloth.js'
import { STRANDS } from './hair.js'

// Cloth and skin all but touch, and skin that bends would show through here and there. So for what hides what, cloth counts as this much closer
// to the eye, in metres. Where it is seen stays the same.
export const ahead = (much) => `#include <project_vertex>
{ vec4 ahead = projectionMatrix * (mvPosition + vec4(0.0, 0.0, ${much}, 0.0)); gl_Position.z = ahead.z / ahead.w * gl_Position.w; }`

const { min, max, cos, sin, PI, sqrt } = Math
const THICK = 0.0029, FLAT = 0.52, SIDES = 14, STEPS = 4 // half the width, how flat it is pressed, and into how many pieces it is cut
// Its cross section, between an oval and a flat strip: across, up, and which way that faces.
const full = (x) => Math.sign(x) * Math.abs(x) ** 0.8, ROUND = Array.from({ length: SIDES }, (_, i) => {
  const a = (i / SIDES) * 2 * PI, c = full(cos(a)), s = full(sin(a)), x = full(cos(a)) * Math.abs(cos(a)) ** 0.4 * FLAT, y = full(sin(a)) * Math.abs(sin(a)) ** 0.4, m = 1 / sqrt(x * x + y * y)
  return [c, s * FLAT, x * m, y * m, i / SIDES]
})
const CAP = [0, 0.75, 1] // it ends rounded

// Which strings make a cord, one after the other: a minus runs it backwards.
// The band goes all the way round, under the cups, and that of the hips through the upper edge of the front.
const TOP = [['halter1', 'neck', '-halter-1'], ['band', 'under']], BOTTOM = [['-hip-1', 'front', 'hip1'], ['back']]
// Which of them go all the way round, and which come out from under the tip of a cup.
const LOOPS = new Set(['band', '-hip-1']), TUCKED = 0.004
/** The cords of the top and the bottom that are made of these strings. */
export const chains = (names) => [TOP, BOTTOM].map((all) => all.filter((c) => c.every((n) => names.has(n.replace(/^-(?=h)/, '')))))

// Evens out a line and keeps its ends. What that took off is evened out too and put back, or the cord would sink into every round part.
const N = 3
function blur(a, n, rounds, closed) {
  let from = a, to = new Float32Array(a.length)
  for (let round = 0; round < rounds; round++) {
    to.set(from)
    for (let k = N; k < (n - 1) * N; k++) to[k] = from[k] / 2 + (from[k - N] + from[k + N]) / 4
    // In a loop the last point is the first.
    if (closed) for (let c = 0; c < N; c++) to[c] = to[(n - 1) * N + c] = from[c] / 2 + (from[N + c] + from[(n - 2) * N + c]) / 4
    ;[from, to] = [to, from === a ? new Float32Array(a.length) : from]
  }
  return from
}
export function even(line, n, rounds = 6, closed = false) {
  const s = blur(line, n, rounds, closed), rest = line.map((v, k) => v - s[k]), back = blur(rest, n, rounds, closed)
  return s.map((v, k) => v + back[k])
}
const spline = (a, k, n, c, t, closed) => {
  const p = a[(closed && !k ? n - 2 : max(0, k - 1)) * N + c], q = a[k * N + c], r = a[(k + 1) * N + c], s = a[(closed && k > n - 3 ? 1 : min(n - 1, k + 2)) * N + c]
  return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)))
}

/** An empty mesh for cords. */
export function cords() {
  const mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshPhysicalMaterial())
  mesh.material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCord;\nvarying vec3 vCord;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCord = aCord;').replace('#include <project_vertex>', ahead(0.0045))
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCord; // how far along it in metres, across from -1 to 1, and whether it is sewn along an edge
vec2 slope = vec2(0.0);
${STRANDS}
// A row of stitches, along the inner side of a binding.
float stitch(vec3 c) { return c.z * exp(-pow((c.y + 0.3) / 0.13, 2.0)); }
float tube(vec3 c, float px) {
  // Threads that run slanting, as in all narrow strips of cloth, and small creases where it is pulled.
  float threads = cos(6.283 * (c.x + c.y * 0.0021) / 0.0005) * (1.0 - smoothstep(0.25, 0.7, px / 0.0005));
  float creases = strand(vec2(c.y * 2.2 + c.x * 95.0, c.x * 210.0)) + 0.6 * strand(vec2(c.y * 3.5 - c.x * 60.0 + 9.0, c.x * 460.0)) * (1.0 - smoothstep(0.0003, 0.001, px));
  float dash = smoothstep(0.12, 0.3, abs(fract(c.x / 0.0026) - 0.5));
  return 0.000014 * threads + 0.0003 * creases * (1.0 - smoothstep(0.0012, 0.004, px)) + stitch(c) * (-0.00016 + 0.00014 * dash) * (1.0 - smoothstep(0.0002, 0.0005, px));
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 dx = dFdx(vCord), dy = dFdy(vCord);
  float px = max(length(dx.xy * vec2(1.0, 0.0025)), length(dy.xy * vec2(1.0, 0.0025))), h = tube(vCord, px);
  slope = vec2(tube(vCord + dx, px), tube(vCord + dy, px)) - h;
  // It is darker at its sides, where little light comes, and in the row of stitches.
  diffuseColor.rgb *= (1.0 - 0.3 * smoothstep(0.7, 1.0, abs(vCord.y))) * (1.0 - 0.22 * stitch(vCord) * (1.0 - smoothstep(0.0006, 0.002, px)));
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (0.95 + 0.5 * strand(vec2(vCord.x * 330.0, vCord.y * 1.5))), 0.42, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
  }
  mesh.material.customProgramCacheKey = () => 'cords2'
  mesh.name = 'Cords'
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
/** Lays the cords of `list` (see chains) along `lines`: { name: [{ at, normal }] }. Those along the edges of cloth are `hem` thick. */
export function string(mesh, list, lines, hem) {
  const runs = list.map((names) => {
    const all = []
    for (const name of names) {
      const back = name.startsWith('-h'), line = lines[back ? name.slice(1) : name], own = back ? [...line].reverse() : line
      if (line.hem) return Object.assign([...line], { closed: line.closed, hem: true, thick: hem, rounds: 2 })
      for (const p of own) if (!all.length || all.at(-1).at.distanceToSquared(p.at) > 4e-6) all.push(p)
    }
    all.closed = LOOPS.has(names[0])
    if (all.closed) {
      while (all.length > 3 && all.at(-1).at.distanceTo(all[0].at) < 0.004) all.pop()
      all.push(all[0])
    }
    // Where it comes out of cloth it starts a little inside.
    else if (all.length > 2) for (const [end, next, put] of [[all[0], all[1], 'unshift'], [all.at(-1), all.at(-2), 'push']])
      all[put]({ at: end.at.clone().addScaledVector(end.at.clone().sub(next.at).normalize(), end.met ? 0.002 : 0.006).addScaledVector(end.normal, end.met ? 0 : -TUCKED), normal: end.normal })
    return all
  }).filter((all) => all.length > 2)
  const key = runs.map((r) => r.length).join()
  let g = mesh.geometry
  if (g.userData.key !== key) {
    g.dispose()
    g = mesh.geometry = new T.BufferGeometry()
    g.userData.key = key
    const index = []
    let from = 0
    for (const { length } of runs) {
      const rings = (length - 1) * STEPS + 1
      for (let r = 0; r < rings - 1; r++) for (let i = 0; i < SIDES; i++) {
        const a = from + r * SIDES + i, b = from + r * SIDES + ((i + 1) % SIDES)
        index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES)
      }
      from += rings * SIDES
    }
    g.setIndex(index)
    for (const k of ['position', 'normal', 'aCord']) g.setAttribute(k, new T.BufferAttribute(new Float32Array(from * 3), 3).setUsage(T.DynamicDrawUsage))
  }
  const P = g.attributes.position.array, U = g.attributes.normal.array, C = g.attributes.aCord.array
  let o = 0
  // The middle of each cord, which the edge of the cloth is sewn to: see join() in hems.js.
  g.userData.middles = []
  for (const run of runs) {
    const n = run.length, line = new Float32Array(n * 3), up = new Float32Array(n * 3)
    run.forEach((p, i) => (p.at.toArray(line, i * 3), p.normal.toArray(up, i * 3)))
    const { closed, thick: wide = THICK, rounds = 6 } = run, at = even(line, n, rounds, closed), out = blur(up, n, 4, closed), rings = (n - 1) * STEPS + 1
    const way = new Float32Array(rings * 3), side = new Float32Array(rings * 3)
    for (let r = 0; r < rings; r++) {
      const k = min(n - 2, Math.floor(r / STEPS)), t = r / STEPS - k
      for (let c = 0; c < 3; c++) (way[r * 3 + c] = spline(at, k, n, c, t, closed)), (side[r * 3 + c] = spline(out, k, n, c, t, closed))
    }
    // Not where it goes under the cloth.
    const cut = closed || run.hem ? 0 : STEPS * 3, own = (a) => a.subarray(cut, a.length - cut)
    g.userData.middles.push({ way: own(way), side: own(side), wide })
    let long = 0
    for (let r = 0; r < rings; r++) {
      if (r) long += Math.hypot(way[r * 3] - way[r * 3 - 3], way[r * 3 + 1] - way[r * 3 - 2], way[r * 3 + 2] - way[r * 3 - 1])
      const x = way[r * 3], y = way[r * 3 + 1], z = way[r * 3 + 2], a = (r ? r - 1 : closed ? rings - 2 : 0) * 3, b = (r < rings - 1 ? r + 1 : closed ? 1 : r) * 3, thick = min(wide, (rounds > 2 ? wide : 0.0022) + (closed ? 1 : min(r, rings - 1 - r) / (3 * STEPS)) * 0.003) * ((!closed && CAP[min(r, rings - 1 - r)]) || (closed || min(r, rings - 1 - r) ? 1 : 0))
      let tx = way[b] - way[a], ty = way[b + 1] - way[a + 1], tz = way[b + 2] - way[a + 2], l = 1 / (sqrt(tx * tx + ty * ty + tz * tz) || 1)
      ;(tx *= l), (ty *= l), (tz *= l)
      let ux = side[r * 3], uy = side[r * 3 + 1], uz = side[r * 3 + 2]
      const d = ux * tx + uy * ty + uz * tz
      ;(ux -= d * tx), (uy -= d * ty), (uz -= d * tz)
      l = 1 / (sqrt(ux * ux + uy * uy + uz * uz) || 1)
      ;(ux *= l), (uy *= l), (uz *= l)
      const sx = uy * tz - uz * ty, sy = uz * tx - ux * tz, sz = ux * ty - uy * tx
      for (const [c, h, i, k] of ROUND) {
        ;(P[o] = x + (sx * c + ux * h) * thick), (P[o + 1] = y + (sy * c + uy * h) * thick), (P[o + 2] = z + (sz * c + uz * h) * thick)
        ;(U[o] = sx * i + ux * k), (U[o + 1] = sy * i + uy * k), (U[o + 2] = sz * i + uz * k)
        ;(C[o] = long), (C[o + 1] = c), (C[o + 2] = run.hem ? 1 : 0)
        o += 3
      }
    }
  }
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.aCord.needsUpdate = true
  return runs.length
}
