// The T-shirt. See pieces.js for what each entry means.
import { ease } from './pattern.js'

const { min } = Math

function shirtCollar(x, y, z, a, l, p, q) {
  return 1.4028 - y + (z > 0 ? -0.55 * z : -0.2 * z) + x * 0.32
}
function shirtEdge(x, y, z, a, l, p, q) {
  return min(min(p - a, shirtCollar(x, y, z, a, l, p, q)), a > 0 ? 1 : y - q)
}
function shirtBand(x, y, z, a, l, p, q) {
  return 0.017 - shirtCollar(x, y, z, a, l, p, q)
}

export const shirt = {
  name: 'shirt', layer: 2, place: 'top', edge: shirtEdge, band: shirtBand, needs: [shirtCollar],
  limbs: true, elastic: true, looseness: 0.0034, covers: ['band', 'neck'],
  sheer: true, label: 'T-shirt', settings: 'top', sliders: { sleeve: 'Sleeves', hem: 'Length' },
  lengths: (d, { arm, hip, up }) => [0.07 + d.top.sleeve * (arm - 0.08), hip + up * (0.5 - 0.42 * d.top.hem)],
  // It hangs looser than underwear, and over the shorts. Its sleeves lie on shoulder and arm as closely as they end, or they would look puffed up.
  stands: (d, arm) => 0.0044 + 0.006 * ease(0, 0.07, d) * (1 - 0.85 * ease(-0.02, 0.05, arm)),
}
