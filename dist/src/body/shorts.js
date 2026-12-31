// The shorts, from briefs to long trousers. See pieces.js for what each entry means.
import { ease } from './pattern.js'

const { min } = Math

function shortsEdge(x, y, z, a, l, p, q) {
  return min(min(p - y, q - l), 0.02 - a)
}
function shortsBand(x, y, z, a, l, p, q) {
  return 0.03 - (p - y)
}

export const shorts = {
  name: 'shorts', layer: 2, place: 'bottom', edge: shortsEdge, band: shortsBand,
  limbs: true, elastic: true, legs: true, looseness: 0.0016, room: { ahead: 0.024 }, covers: ['hips'],
  sheer: true, label: 'Fitted shorts', settings: 'bottom', sliders: { leg: 'Leg length' },
  lengths: (d, { leg, hip, up }) => [hip + up * 0.24, 0.09 + d.bottom.leg * (leg - 0.12)],
  stands: (d) => 0.0018 + 0.0018 * ease(0, 0.05, d),
}
