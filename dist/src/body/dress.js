// The fitted dress: a bodice that is cut like the other clothes, and below the waist a skirt that goes around both legs, see skirt.js.
// See pieces.js for what each entry means.
import { ease, mix } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'
import { scoop, armhole } from './tank.js'

const { min } = Math
const SEAM = 1.045 // where the skirt begins, on the average figure

function dressEdge(x, y, z, a, l, p, q) {
  return min(min(scoop(x, y, z, 0.083, p, 0.075), armhole(x, y, a)), y - q)
}
function dressBand(x, y, z, a, l, p, q) {
  return -1
}

export const dress = {
  name: 'dress', label: 'Fitted dress', layer: 2, place: 'top', edge: dressEdge, band: dressBand, needs: [scoop, armhole],
  limbs: true, elastic: true, looseness: 0.0006, sleeveless: true, covers: ['band', 'hips'], clashes: ['skirt'],
  sheer: 'over', usual: { colour: '#6a1f2c', ...FABRICS.swim[1], ...CLOTH, shine: 0.2, length: 0.54, neck: 0.55 }, // length: 0 just covers the bottom, 1 to below the knee. neck: 0 is high, 1 low
  sliders: { length: 'Length', neck: 'Neckline' },
  lengths: ({ dress: { length, neck } }, { leg, hip }) => [mix(0.06, 0.16, neck), hip - leg * mix(0.12, 0.62, length)],
  stands: () => 0.0022,
  // Its cloth ends just under the skirt.
  skirt: () => SEAM, cut: (edge, y) => min(edge, y - SEAM + 0.014),
}
