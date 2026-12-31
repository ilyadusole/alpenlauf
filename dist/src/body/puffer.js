// The puffer skirt: padded between seams, see sewn.js. See pieces.js for what each entry means.
import { mix } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'
import { QUILTS } from './sewn.js'
import { hanging } from './flared.js'

export const puffer = {
  name: 'puffer', label: 'Puffer skirt', ...hanging('puffer'),
  usual: { colour: '#30343d', ...FABRICS.ripstop[1], ...CLOTH, length: 0.4, flare: 0.25, waist: 0.73, style: 'rows', size: 0.45, puff: 0.6 }, // style: one of QUILTS. size: how far its seams are apart. puff: how much down is in it
  sliders: { length: 'Length', flare: 'Flare', waist: 'Waistband height', puff: 'Puffiness', size: 'Seams apart' }, choices: { style: ['Quilting', QUILTS] },
  sewn: ({ puffer: { style, size, puff } }) => ({ quilt: style, size: mix(0.035, 0.1, size), puff }),
  spread: ({ puffer: { flare } }) => mix(0.12, 0.7, flare), stiff: true,
}
