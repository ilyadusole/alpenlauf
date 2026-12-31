// Woollen leg warmers: thick, and pushed down into folds. See pieces.js for what each entry means.
import { ease, mix } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'

const { min, max, sin, atan2, PI } = Math

function warmersEdge(x, y, z, a, l, p, q) {
  return min(l - p, q - l)
}
function warmersBand(x, y, z, a, l, p, q) {
  return -1
}
// How far out a fold is, from 0 to 1. They run around the leg and slant into each other, more and deeper ones at the ankle.
function slouch([x, , z], l, p, q) {
  const side = x < 0 ? 2.1 : 0, turn = atan2(Math.abs(x) - 0.165, z - 0.01), far = q - l, s = far / 0.042 + 1.2 * far
  const wave = sin(2 * PI * s + 1.5 * sin(turn + side) + 0.8 * sin(2 * turn + 1 + side)) + 0.35 * sin(2 * PI * s * 0.53 + 1.9 * sin(turn * 2 - side) + 2)
  return ease(-1.15, 1.25, wave) * mix(1, 0.35, ease(0.05, 0.26, far)) * ease(0, 0.02, far) * ease(0, 0.045, l - p)
}

export const warmers = {
  name: 'warmers', label: 'Leg warmers', layer: 2, place: 'bottom', edge: warmersEdge, band: warmersBand,
  limbs: true, elastic: true, legs: true, looseness: 0.0004, covers: [], bulky: true,
  sheer: 'over', usual: { colour: '#e4e7ea', ...FABRICS.wool[1], ...CLOTH, high: 0.35 }, // high: 0 half-way up the calf, 1 over the knee
  sliders: { high: 'Height' },
  lengths: ({ warmers: { high } }, { leg }) => [leg * mix(0.76, 0.34, high), leg * 1.0],
  stands: (d, arm, at, l, p, q) => 0.005 + 0.013 * slouch(at, l, p, q) + 0.0012 * ease(0, 0.02, d),
}
