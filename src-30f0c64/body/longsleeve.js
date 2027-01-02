// A close-fitting top with long sleeves. See pieces.js for what each entry means.
import { ease, mix } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'
import { scoop } from './tank.js'

const { min } = Math

function longsleeveEdge(x, y, z, a, l, p, q) {
  return min(min(p - a, scoop(x, y, z, 0.085, 0.062, 0.026)), a > 0 ? 1 : y - q)
}
function longsleeveBand(x, y, z, a, l, p, q) {
  return 0.012 - scoop(x, y, z, 0.085, 0.062, 0.026)
}

export const longsleeve = {
  name: 'longsleeve', label: 'Long sleeves', layer: 2, place: 'top', edge: longsleeveEdge, band: longsleeveBand, needs: [scoop],
  limbs: true, elastic: true, looseness: 0.0012, covers: ['band', 'neck'],
  sheer: 'over', usual: { colour: '#174f47', ...FABRICS.cotton[1], ...CLOTH, sleeve: 1, hem: 1 }, // sleeve: 0 over the elbow, 1 to the wrist. hem: 0 under the bust, 1 on the hips
  sliders: { sleeve: 'Sleeves', hem: 'Length' },
  lengths: ({ longsleeve: { sleeve, hem } }, { arm, hip, up }) => [arm * mix(0.56, 1.0, sleeve), hip + up * (0.5 - 0.42 * hem)],
  stands: (d, arm) => 0.0022 + 0.0016 * ease(0, 0.05, d) * (1 - 0.6 * ease(-0.02, 0.05, arm)),
}
