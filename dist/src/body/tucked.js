// Pleated shorts: loose, with their fullness folded into pleats at the waistband. See pieces.js for what each entry means.
import { loosen, CUT } from './cut.js'
import { FABRICS, CLOTH } from './fabric.js'

const cut = loosen('tucked')
export const tucked = {
  name: 'tucked', label: 'Pleated shorts', ...cut,
  usual: { colour: '#b9a27c', ...FABRICS.cotton[1], ...CLOTH, ...CUT, inseam: 0.2, many: 4, press: 0.35, style: 'knife', place: 'front' },
  choices: { style: ['Pleat style', { knife: 'Knife', box: 'Box' }], place: ['Where the pleats are', { front: 'In front', around: 'All around' }] },
  sliders: { ...cut.sliders, many: ['Pleats', 24, 2], press: 'Pressed down to' },
}
