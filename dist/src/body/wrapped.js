// The wrap skirt: one side goes over the other and is tied with a bow at the hip, and below that it opens, see sewn.js. See pieces.js for what
// each entry means.
import { mix } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'
import { hanging } from './flared.js'

export const wrapped = {
  name: 'wrapped', label: 'Wrap skirt', ...hanging('wrapped'),
  usual: { colour: '#b5482f', ...FABRICS.satin[1], ...CLOTH, length: 0.5, flare: 0.25, waist: 0.73, opens: 0.4 }, // opens: 0 only at the hem, 1 to the top of the thigh
  sliders: { length: 'Length', flare: 'Flare', waist: 'Waistband height', opens: 'Opening' },
  sewn: ({ wrapped: { opens } }) => ({ wrap: opens }),
  spread: ({ wrapped: { flare } }) => mix(0.12, 0.8, flare),
}
