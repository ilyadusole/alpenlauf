// The flared skirt: a waistband that lies on the body, and below it cloth that hangs from there, see drape.js.
// See pieces.js for what each entry means.
import { mix } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'

const { min } = Math
const BAND = 0.033 // how far under its upper edge it begins to hang
function flaredEdge(x, y, z, a, l, p, q) {
  return min(min(p - y, y - q), 0.2 - a)
}
function flaredBand(x, y, z, a, l, p, q) {
  return y - (p - 0.03)
}

/** What all skirts with a waistband have in common, whose settings are called `name`: how long they are and where the band is. */
export const hanging = (name) => {
  const top = (d) => mix(0.94, 1.115, d[name].waist) // the upper edge of its band, on the average figure
  return {
    layer: 2, place: 'bottom', edge: flaredEdge, band: flaredBand, limbs: true, elastic: true, looseness: 0, covers: ['hips'], sheer: 'over',
    lengths: (d, { leg, hip }) => [top(d), hip - leg * mix(0.12, 0.76, d[name].length)],
    stands: () => 0.0024,
    skirt: (d) => top(d) - BAND, hangs: true, waistband: true, cut: (edge, y, seam) => min(edge, y - seam + 0.012),
  }
}

export const flared = {
  name: 'skirt', label: 'Flared skirt', ...hanging('skirt'),
  usual: { colour: '#3f6fb0', ...FABRICS.cotton[1], ...CLOTH, length: 0.51, flare: 0.3, waist: 0.73 }, // length: 0 just covers the bottom, 1 to the calf. waist: 0 is on the hips, 1 high. flare: 0 hangs nearly straight, 1 is a full circle
  sliders: { length: 'Length', flare: 'Flare', waist: 'Waistband height' },
}
