// The buttocks: on each side a dome behind the hips with skin over it, see mound.js. The cleft is where the two meet. The dome
// is muscle with fat over it. Muscle is firm and sits high; fat is soft, and gravity pulls it down.
import { Mound, SKIN, smooth, mix } from './mound.js'
import { manly } from './fat.js'

const { max, min, hypot, exp } = Math
// For either end of the frame: how high and how wide the dome of the average body is, in centimetres, where the fold under it is, in metres, and its gel and skin.
const OWN = {
  female: { height: 3.5, width: 14.8, fold: 0.795, gel: 0.03, skin: 1.7 },
  male: { height: 2.8, width: 14.6, fold: 0.872, gel: 0.05, skin: 2.2 },
}
const own = (k, frame) => mix(OWN.female[k], OWN.male[k], manly(frame))
// How much higher than usual the muscle `glutes` and the fat `fatSeat` make it, in centimetres. There is less fat to lose than to gain.
// Fat lies over all of the buttock and past its edge, so it makes it wider and fuller too, not just higher in the middle.
const FLESH = 1.2, FAT = 0.8, LESS = 0.9, SPREAD = 0.75, LEAST = -1.2, MOST = 2.4
const rise = (s) => FLESH * s.glutes + (s.fatSeat < 0 ? LESS : FAT) * s.fatSeat
const spread = (s) => 0.25 * FLESH * s.glutes + (s.fatSeat < 0 ? 0.25 * LESS : SPREAD) * s.fatSeat
/** The muscle and the fat that make it `more` centimetres higher than usual: fat on top of the muscle that is there, and more or less muscle only where that is not enough. */
export const padding = (more, glutes = 0) => {
  const rest = more - FLESH * glutes, fatSeat = min(MOST, max(LEAST, rest / (rest < 0 ? LESS : FAT)))
  return { fatSeat, glutes: min(-LEAST, max(LEAST, (more - rise({ glutes: 0, fatSeat })) / FLESH)) }
}
/** The dome under the skin, in centimetres: how high and how wide it is. */
export const cheek = (s, frame = s.frame) => ({ height: max(0.6, own('height', frame) + rise(s)), width: own('width', frame) + spread(s) + 2 * s.seatWide })
/** And back: the sliders for a dome that high and wide on someone with that much muscle there. */
export const cheeked = ({ height, width }, frame, glutes) => {
  const more = padding(height - own('height', frame), glutes)
  return { ...more, seatWide: (width - own('width', frame) - spread(more)) / 2 }
}
export class Seat extends Mound {
  constructor(kit, sex) {
    const { fold, gel, skin } = OWN[sex], far = (x, y) => hypot((x - 0.074) / 0.075, (y - fold - 0.075) / 0.085)
    super(kit, {
      on: [sex], side: -1, legs: true, area: [-0.06, fold - 0.09],
      filling: (s, old) => {
        const { height, width } = cheek(s, sex), radius = width / 200, plump = max(0, s.fatSeat)
        return {
          radius, height: height / 100, x: max(0.072, 0.97 * radius), y: fold - 0.3 * (radius - 0.074) + radius + 0.004 * s.glutes - 0.01 * plump, out: 0.12 + 0.08 * plump, sides: 1, full: 2 + 0.9 * plump + 0.4 * max(0, s.glutes),
          gel: gel * exp(3 * s.seatGel - 0.9 * old + 0.9 * s.glutes - 0.35 * s.fatSeat), skin: max(SKIN * skin * exp(1.5 * s.seatSkin - 0.8 * old), (0.37 * radius * height) / 100),
        }
      },
      // The floor of the cleft stays where it is.
      flat: (x, y, z) => x > 0.012 && z > 0.02 && far(x, y) < 1,
      lets: (x, y, z) => smooth(0.002, 0.024, x) * (1 - smooth(0.135, 0.17, x)) * smooth(fold - 0.09, fold - 0.03, y) * (1 - smooth(fold + 0.12, fold + 0.22, y)) * smooth(0, 0.03, z),
      even: (x, y, z) => (z > 0.01 ? smooth(0.012, 0.035, x) * (1 - smooth(0.75, 1.1, hypot((x - 0.08) / 0.11, (y - fold - 0.08) / 0.13))) : 0),
      // The fold below stays, most of all towards the middle.
      keeps: (u, v) => 0.8 * smooth(0.2, 0.8, -v) * (1 - 0.6 * smooth(0.2, 0.8, u)),
    })
  }
}
