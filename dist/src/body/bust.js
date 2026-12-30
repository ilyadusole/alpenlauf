// The bust: a dome of gel on the ribs with skin over it, see mound.js. Any frame can have one.
import { Mound, SKIN, smooth, mix } from './mound.js'
import { manly } from './fat.js'

const { max, hypot, exp } = Math
/** The setting `bust` of a flat chest: no dome at all. */
export const FLAT = -2
/** How much bust someone has: what was set, or else what is usual for the frame. */
export const bustOf = (s) => s.bust ?? mix(0, FLAT, manly(s.frame))
/** From 0 on a flat chest to 1 with a bust. */
export const busty = (bust) => smooth(FLAT + 0.1, -1.2, bust)
/** The dome under the skin, in centimetres: how high and how wide it is. Below -1 it goes down to nothing. */
export const dome = (s) => ({ height: s.bust < -1 ? 3.3 * max(0, s.bust - FLAT) : 6 + 2.7 * s.bust, width: 13 + 0.9 * s.bust + 3 * s.bustWide })
/** And back: the sliders for a dome that high and wide. */
export const domed = ({ height, width }) => {
  const bust = height < 3.3 ? height / 3.3 + FLAT : (height - 6) / 2.7
  return { bust, bustWide: (width - 13 - 0.9 * bust) / 3 }
}
const SIDES = 5 // how much tighter the skin is towards the arm, so that the bust goes forward and not out
// The two frames: a masculine chest is wider and longer, so there the bust sits higher and further out.
const ON = {
  female: { x: 0.072, y: 1.078, chest: [0.075, 1.165], top: 1.3, side: 0.13 },
  male: { x: 0.084, y: 1.19, chest: [0.087, 1.28], top: 1.37, side: 0.145 },
}
// What the settings of someone come to for gel.js. `old` is 0 at 25 and 1 at 80: skin gets looser with age and gel thinner.
const filling = (on) => (s, old) => {
  // A top that is tight holds it higher and closer, and works like firmer skin.
  const { hold = 0 } = s, { height, width } = dome(s), radius = width / 200, wide = max(0, s.bustSet), close = max(0, -s.bustSet)
  return {
    press: 0.08 * hold,
    sides: SIDES + 3 * max(0, s.bust), // more so for a large one
    radius, height: max(0.002, height / 100), y: on.y - 0.2 * (radius - 0.065) + radius + 0.012 * hold,
    x: max(on.x + 0.35 * (radius - 0.065) + 0.012 * wide - 0.008 * close - 0.006 * hold, (0.97 - 0.05 * hold) * radius), out: 0.1 + 0.25 * wide - 0.1 * close,
    gel: 0.008 * exp(3 * s.bustGel - 1.5 * old + 2.4 * hold), skin: max(SKIN * exp(1.1 * s.bustSkin - 0.9 * old + 1.1 * hold), (0.37 * radius * height) / 100),
  }
}

const far = (x, y, a, b, c, d) => hypot((x - a) / c, (y - b) / d)
export class Bust extends Mound {
  constructor(kit, frame = 'female') {
    const on = ON[frame], her = frame === 'female', [cx, cy] = on.chest
    super(kit, {
      // Her ribs: the smallest bust there is, with only itself flattened. Over all of the chest they would get hollow, as they are round.
      // His chest is flat as it is.
      on: her ? ['female', 'bust-'] : ['male'], side: 1, area: [-0.06, on.y - 0.088], filling: filling(on),
      flat: (x, y, z) => her && z > 0.02 && far(x, y, 0.07, 1.146, 0.056, 0.062) < 1,
      // The skin over it goes on up to the collarbone and towards the arm, less and less.
      lets: (x, y, z) => (y > on.y - 0.078 ? (1 - smooth(on.side, on.side + 0.035, x)) * (1 - smooth(on.top, on.top + 0.06, y)) * smooth(0, 0.03, z) : 0),
      // All of the bust, and less and less around it.
      even: (x, y, z) => (z > 0 ? 1 - smooth(0.7, 1, far(x, y, cx, cy, 0.125, 0.125)) : 0),
      // Its edge stays below and in the middle most of all.
      keeps: (u, v) => 0.9 * (1 - 0.55 * smooth(0.2, 0.9, v)) * (1 - 0.6 * smooth(0.3, 0.8, u)),
    })
  }
  /** How much of a large bust's movement each point there goes along with, from 0 on the ribs to 1 in front: all of it moves. */
  get hold() {
    const middle = 0.07, wide = 0.063, low = 1.074, top = 1.245, peak = 0.32, ya = mix(low, top, peak), W = this.ribs
    return this.spread.map((i) => {
      const y = W[i * 3 + 1], far = hypot((W[i * 3] - middle) / wide, (y - ya) / (y > ya ? top - ya : ya - low))
      return [i, 1 - smooth(0.1, 1.05, far) * 0.55 - 0.45 * smooth(0.55, 1.05, far)]
    }).filter(([, w]) => w > 0.01)
  }
}
