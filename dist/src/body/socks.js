// Thigh-high socks. See pieces.js for what each entry means.
import { mix } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'

function socksEdge(x, y, z, a, l, p, q) {
  return l - p
}
function socksBand(x, y, z, a, l, p, q) {
  return 0.03 - (l - p)
}

export const socks = {
  name: 'socks', label: 'Thigh-high socks', layer: 2, place: 'bottom', edge: socksEdge, band: socksBand,
  limbs: true, elastic: true, legs: true, looseness: 0.0002, covers: [], toes: true,
  sheer: 'over', usual: { colour: '#090a0e', ...FABRICS.cotton[1], ...CLOTH, high: 0.8, bands: 2 }, // high: 0 under the knee, 1 at the top of the thigh. bands: how many stripes, in the colour `ink`
  bands: 'bands', sliders: { high: 'Height', bands: ['Stripes', 8] },
  lengths: ({ socks: { high } }, { leg }) => [leg * mix(0.62, 0.15, high), 0],
  stands: () => 0.0013,
}
