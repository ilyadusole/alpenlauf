export const { min, max, abs, cos, sin, PI, pow, sqrt } = Math
export const clamp = (x, a, b) => max(a, min(x, b)),
  mix = (a, b, t) => a + (b - a) * t
let seed = 33632
export const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
export const canvas = (w, h) =>
  Object.assign(document.createElement('canvas'), { width: w, height: h })
