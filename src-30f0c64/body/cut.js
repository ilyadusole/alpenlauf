// Loose shorts, which hang around each leg: the flared skirt made into shorts, with the same lengths. What gathered.js and tucked.js have in common.
import { hanging } from './flared.js'
import { mix, ease } from './pattern.js'

/** Where the lowest skin between the legs is on the average figure, and how far cloth stays below it. */
export const CROTCH = 0.799, OFF = 0.004
/** The settings that all have, from 0 to 1. `crotch`: up to 0.3 the seam between the legs lies on the skin, tighter the lower it is, and above that it hangs lower and lower. */
export const CUT = { inseam: 0.12, crotch: 0.4, flare: 0.2, waist: 0.73 }
export const loosen = (name) => {
  const drop = (d) => Math.max(0, d[name].crotch - 0.3) * 0.19, inseam = (d) => mix(0.02, 0.52, d[name].inseam), all = hanging(name)
  return {
    ...all, split: true,
    // Very short ones go up at the side.
    lengths: (d, sizes) => [all.lengths({ [name]: { ...d[name], length: 0 } }, sizes)[0], CROTCH - OFF - drop(d) - inseam(d) + 0.045 * (1 - ease(0.02, 0.11, inseam(d)))],
    spread: (d) => mix(0.03, 1.2, d[name].flare) * (0.15 + 0.85 * Math.min(1, d[name].crotch / 0.3)), // legs are not as wide as a skirt, and tight ones less so
    sewn: (d) => ({ inseam: inseam(d), drop: drop(d), tight: Math.max(0, 1 - d[name].crotch / 0.3), ...(d[name].gather !== undefined ? { gather: d[name].gather } : { tucks: { many: d[name].many, box: d[name].style === 'box', front: d[name].place === 'front', press: d[name].press } }) }),
    sliders: { inseam: 'Inseam', crotch: 'Crotch length', flare: 'Leg width', waist: 'Waistband height' },
  }
}
