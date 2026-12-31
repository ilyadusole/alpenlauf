// Gathered shorts: loose, with their fullness drawn together in many small folds at the waistband. See pieces.js for what each entry means.
import { loosen, CUT } from './cut.js'
import { FABRICS, CLOTH } from './fabric.js'

const cut = loosen('gathered')
export const gathered = {
  name: 'gathered', label: 'Gathered shorts', ...cut,
  usual: { colour: '#3f6fb0', ...FABRICS.silk[1], shine: 0.3, weight: 0.1, ...CLOTH, ...CUT, flare: 0.4, gather: 0.5 }, // very light, so that they flutter,
  sliders: { ...cut.sliders, gather: 'Gathering' },
}
