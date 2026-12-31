// The loose dress: a bodice with wide straps that is cut like the other clothes, a seam at the waist, and from there cloth that hangs, see drape.js.
// See pieces.js for what each entry means.
import { ease, mix } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'
import { scoop, armhole } from './tank.js'

const { min, max } = Math

function looseEdge(x, y, z, a, l, p, q) {
  return min(min(scoop(x, y, z, 0.092, p, 0.09), max(armhole(x, y, a), min(1.12 - y, 0.2 - a))), y - q)
}
function looseBand(x, y, z, a, l, p, q) {
  return -1
}

export const loose = {
  name: 'loose', label: 'Loose dress', layer: 2, place: 'top', edge: looseEdge, band: looseBand, needs: [scoop, armhole],
  limbs: true, elastic: true, looseness: 0.0012, sleeveless: true, covers: ['band', 'hips'], clashes: ['skirt', 'dress'],
  sheer: 'over', usual: { colour: '#7f9c6e', ...FABRICS.cotton[1], ...CLOTH, length: 0.55, flare: 0.35, neck: 0.4, waist: 0.53 }, // length: 0 just covers the bottom, 1 to the ankle. waist: how high its seam is, 0 on the hips and 1 above the waist. flare: 0 hangs nearly straight, 1 is a full circle. neck: 0 is high, 1 low
  sliders: { length: 'Length', flare: 'Flare', neck: 'Neckline', waist: 'Waist height' },
  lengths: ({ loose: { length, neck } }, { leg, hip }) => [mix(0.06, 0.15, neck), hip - leg * mix(0.12, 0.92, length)],
  stands: (d) => 0.0024 + 0.0012 * ease(0, 0.05, d),
  skirt: ({ loose: { waist } }) => mix(0.95, 1.12, waist), hangs: true, cut: (edge, y, seam) => min(edge, y - seam + 0.012),
}
