// The tank top. Its neckline and armholes are those of the dress too. See pieces.js for what each entry means.
import { ease, mix } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'

const { min, max, hypot } = Math

/** How far outside a round neckline a point is: `wide` to each side, and `front` and `back` how deep. */
export function scoop(x, y, z, wide, front, back) {
  const deep = back + (front - back) * ease(-0.03, 0.05, z)
  return min((hypot(x / wide, min(y - 1.405, 0) / deep) - 1) * wide, 1.46 - y)
}
/** How far inside the armholes a point is: they come down from the shoulder, and end under the arm. */
export function armhole(x, y, a) {
  return min(0.119 + 0.09 * (1 - ease(1.2, 1.36, y)) - x, 0.03 - a)
}
function tankEdge(x, y, z, a, l, p, q) {
  return min(min(scoop(x, y, z, 0.079, p, 0.06), armhole(x, y, a)), y - q)
}
function tankBand(x, y, z, a, l, p, q) {
  return -1
}

export const tank = {
  name: 'tank', label: 'Tank top', layer: 2, place: 'top', edge: tankEdge, band: tankBand, needs: [scoop, armhole],
  limbs: true, elastic: true, looseness: 0.0014, sleeveless: true, covers: ['band'],
  sheer: 'over', usual: { colour: '#f4f5f6', ...FABRICS.cotton[1], ...CLOTH, hem: 0.8, neck: 0.5 }, // hem: 0 under the bust, 1 on the hips. neck: 0 is high, 1 low
  sliders: { hem: 'Length', neck: 'Neckline' },
  lengths: ({ tank: { hem, neck } }, { hip, up }) => [mix(0.06, 0.16, neck), hip + up * (0.5 - 0.42 * hem)],
  stands: (d) => 0.0024 + 0.0016 * ease(0, 0.05, d),
}
