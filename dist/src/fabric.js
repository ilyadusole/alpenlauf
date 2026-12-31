// What ski clothes are made of: how each fabric looks from close by, and how it falls. The weaves and the way cloth settles are
// adapted from the author's own Clothes Simulator.
import { min, max, hypot, clamp, mix } from './math.js'

// `weave`: 0 plain, 1 twill, 2 satin, 3 knit, 4 felt, 5 corduroy, 6 mesh, 7 ripstop. `size`: of a thread (m). `depth`: how much of it shows. `crease`: how
// crumpled it is. `shine` and `fuzz`: how it takes the light. `stiff`: how well it keeps its shape. `ease`: how much longer it is
// cut than the body, which gathers in folds.
export const FABRICS = {
  shell: { weave: 0, size: 0.0019, depth: 0.45, crease: 1, shine: 0.35, fuzz: 0, stiff: 0.5, ease: 0.035 },
  soft: { weave: 3, size: 0.0026, depth: 0.7, crease: 0.45, shine: 0.08, fuzz: 0.25, stiff: 0.75, ease: 0.015 },
  satin: { weave: 2, size: 0.0016, depth: 0.3, crease: 0.7, shine: 0.95, fuzz: 0, stiff: 0.2, ease: 0.045 },
  silk: { weave: 2, size: 0.0011, depth: 0.2, crease: 0.8, shine: 0.75, fuzz: 0, stiff: 0.08, ease: 0.055 },
  wool: { weave: 4, size: 0.0042, depth: 1, crease: 0.3, shine: 0, fuzz: 1, stiff: 0.85, ease: 0.01 },
  denim: { weave: 1, size: 0.0027, depth: 1, crease: 0.7, shine: 0.02, fuzz: 0.1, stiff: 0.9, ease: 0.02 },
  cord: { weave: 5, size: 0.0065, depth: 1, crease: 0.35, shine: 0.05, fuzz: 0.7, stiff: 0.8, ease: 0.015 },
  mesh: { weave: 6, size: 0.0046, depth: 1, crease: 0.3, shine: 0.15, fuzz: 0.05, stiff: 0.4, ease: 0.02 },
  ripstop: { weave: 7, size: 0.0056, depth: 0.55, crease: 1, shine: 0.45, fuzz: 0, stiff: 0.45, ease: 0.04 },
}
export const DOWN = { ...FABRICS.shell, crease: 0.4, shine: 0.55, stiff: 1, ease: 0 }
// The same cloth, softer or stiffer, glossier or more matt, and more or less creased: each from -1 to 1.
const finish = (f, soft = 0, shine = 0, folds = 0) => ({
  ...f, stiff: clamp(f.stiff - 0.45 * soft, 0.05, 1), ease: max(0, f.ease * (1 + 0.8 * soft) + 0.012 * soft),
  shine: shine < 0 ? f.shine * (1 + shine) : mix(f.shine, 1, shine), fuzz: f.fuzz * (1 - max(0, shine)), depth: f.depth * (1 - 0.5 * max(0, shine)),
  crease: folds < 0 ? f.crease * (1 + folds) : f.crease + 0.9 * folds + 0.25 * max(0, soft),
})
/** What the clothes of a kit are made of: [top, bottoms]. */
export const stuffs = (kit) => [
  finish(kit.cut === 'puffer' || kit.cut === 'vest' ? DOWN : FABRICS[kit.cloth] || FABRICS.shell, kit.topSoft, kit.topShine, kit.topFolds),
  finish(kit.fit === 'leggings' ? { ...FABRICS.soft, size: 0.0016, shine: 0.2, fuzz: 0.05 } : FABRICS[kit.weft] || FABRICS.shell, kit.legSoft, kit.legShine, kit.legFolds),
]

// The height of the threads at `p`, counted in threads, from 0 to 1.
export const WEAVE = /* glsl */ `
float wh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
float weave(vec2 p, float kind) {
  if (kind < 0.5) { vec2 c = floor(p), f = fract(p) - 0.5; return mod(c.x + c.y, 2.0) < 1.0 ? (1.0 - 4.0 * f.x * f.x) * (0.5 + 0.5 * cos(3.1416 * f.y)) : (1.0 - 4.0 * f.y * f.y) * (0.5 + 0.5 * cos(3.1416 * f.x)); }
  if (kind < 1.5) { float d = fract((p.x + p.y) * 0.5) - 0.5; return (1.0 - 3.8 * d * d) * (0.9 + 0.1 * cos(6.2832 * (p.x - p.y) * 1.5)); }
  if (kind < 2.5) return 0.5 + 0.32 * sin(6.2832 * p.x) + 0.12 * sin(6.2832 * (p.y * 0.25 + floor(p.x) * 0.4));
  if (kind < 3.5) { float x = fract(p.x) - 0.5, y = p.y * 1.15 + abs(x) * 1.5; return (0.5 + 0.5 * cos(6.2832 * y)) * (1.0 - 3.2 * x * x) * (0.35 + 0.65 * smoothstep(0.0, 0.12, abs(x))); }
  if (kind < 4.5) { float d = fract((p.x + p.y) * 0.5) - 0.5; return (1.0 - 3.0 * d * d) * 0.35 + wn(p * 1.7) * 0.35 + wn(p * 4.1 + 9.0) * 0.3; }
  // Mesh has rows of holes, with a lining behind them. Ripstop has a grid of thicker threads.
  if (kind > 6.5) { vec2 q = abs(fract(p) - 0.5); return 0.45 + 0.55 * smoothstep(0.4, 0.46, max(q.x, q.y)); }
  if (kind > 5.5) return smoothstep(0.2, 0.34, length(fract(vec2(p.x + 0.5 * mod(floor(p.y), 2.0), p.y)) - 0.5));
  float d = fract(p.x) - 0.5; return (1.0 - 3.9 * d * d) * (0.86 + 0.14 * wn(p * vec2(1.0, 5.0)));
}`

// Lets cloth hang until it is at rest: threads keep their length, folds go back to how they were sewn, and nothing goes into the skin.
// `Q`: where its points are, which changes. `points` and `triangles` of it. `size(a, b)`: how much longer a thread is than now.
// `pull(i)`: which way it hangs, [x, y, z] (1 is its full weight). `held(i)`: from 0, free, to 1, sewn fast.
// `floor(i)`: how far the point has to stay off `P` along `N`.
export function settle(Q, { P, N, points, triangles, size, pull, held, floor, stiff, steps = 45 }) {
  const seen = new Map(), ends = [], long = [], fold = [], open = []
  const length = (a, b) => hypot(Q[a * 3] - Q[b * 3], Q[a * 3 + 1] - Q[b * 3 + 1], Q[a * 3 + 2] - Q[b * 3 + 2])
  for (let t = 0; t < triangles.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = triangles[t + e], b = triangles[t + ((e + 1) % 3)], far = triangles[t + ((e + 2) % 3)], key = min(a, b) * 65536 + max(a, b), other = seen.get(key)
      if (other === undefined) {
        seen.set(key, far)
        ends.push(a * 3, b * 3), long.push(length(a, b) * size(a, b))
      } else if (other !== far) fold.push(other * 3, far * 3), open.push(length(other, far) * (1 + (size(other, far) - 1) * stiff))
    }
  const start = Q.slice(), was = Q.slice(), n = points.length, way = points.map(pull), fast = points.map(held), rise = points.map(floor), dt = 1 / 60
  const link = (I, L, hard) => {
    for (let i = 0, j = 0; i < L.length; i++, j += 2) {
      const a = I[j], b = I[j + 1], x = Q[b] - Q[a], y = Q[b + 1] - Q[a + 1], z = Q[b + 2] - Q[a + 2], l = Math.sqrt(x * x + y * y + z * z) + 1e-9, g = ((l - L[i]) / l) * hard
      Q[a] += x * g, Q[a + 1] += y * g, Q[a + 2] += z * g, Q[b] -= x * g, Q[b + 1] -= y * g, Q[b + 2] -= z * g
    }
  }
  for (let step = 0; step < steps; step++) {
    for (let i = 0; i < n; i++) {
      const k = points[i] * 3
      for (let c = 0; c < 3; c++) {
        const v = (Q[k + c] - was[k + c]) * 0.9
        was[k + c] = Q[k + c]
        Q[k + c] += v + way[i][c] * 9.81 * dt * dt
      }
    }
    for (let round = 0; round < 3; round++) {
      link(ends, long, 0.48)
      link(fold, open, 0.04 + 0.3 * stiff)
      for (let i = 0; i < n; i++) {
        const k = points[i] * 3, h = fast[i]
        if (h) for (let c = 0; c < 3; c++) Q[k + c] += (start[k + c] - Q[k + c]) * h
        const more = rise[i] - ((Q[k] - P[k]) * N[k] + (Q[k + 1] - P[k + 1]) * N[k + 1] + (Q[k + 2] - P[k + 2]) * N[k + 2])
        if (more > 0) {
          for (let c = 0; c < 3; c++) Q[k + c] += N[k + c] * more, was[k + c] += (Q[k + c] - was[k + c]) * 0.3 // it rubs on what is under it
        }
      }
    }
  }
}
