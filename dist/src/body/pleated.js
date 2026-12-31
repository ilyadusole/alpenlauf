// The pleated skirt: a waistband, and below it cloth that hangs in pressed pleats, see sewn.js. See pieces.js for what each entry means.
import { mix } from './pattern.js'
import { FABRICS, CLOTH } from './fabric.js'
import { PLEATS } from './sewn.js'
import { hanging } from './flared.js'

export const pleated = {
  name: 'pleated', label: 'Pleated skirt', ...hanging('pleated'),
  usual: { colour: '#1d2433', ...FABRICS.twill[1], ...CLOTH, length: 0.42, flare: 0.45, waist: 0.73, style: 'knife', many: 24 }, // style: one of PLEATS. many: how many pleats
  sliders: { length: 'Length', flare: 'Flare', waist: 'Waistband height', many: ['Pleats', 60, 8] }, choices: { style: ['Pleat style', PLEATS] },
  sewn: ({ pleated: { style, many } }) => ({ pleats: style, many: style === 'accordion' ? many * 2 : many }),
  spread: ({ pleated: { flare } }) => mix(0.16, 0.8, flare),
}
