// Leggings, from the knee to the ankle. See pieces.js for what each entry means.
import { FABRICS, CLOTH } from './fabric.js'

const { min } = Math

function leggingsEdge(x, y, z, a, l, p, q) {
  return min(min(p - y, q - l), 0.02 - a)
}
function leggingsBand(x, y, z, a, l, p, q) {
  return 0.036 - (p - y)
}

export const leggings = {
  name: 'leggings', label: 'Leggings', layer: 2, place: 'bottom', edge: leggingsEdge, band: leggingsBand,
  limbs: true, elastic: true, legs: true, looseness: 0.0002, covers: ['hips'],
  sheer: 'over', usual: { colour: '#30343d', ...FABRICS.swim[1], ...CLOTH, leg: 0.95, rise: 0.6 }, // leg: 0 over the knee, 1 to the ankle. rise: 0 on the hips, 1 at the waist
  sliders: { leg: 'Leg length', rise: 'Waist height' },
  lengths: ({ leggings: { leg, rise } }, m) => [m.hip + m.up * (0.12 + 0.26 * rise), m.leg * (0.58 + 0.39 * leg)],
  stands: () => 0.0016,
}
