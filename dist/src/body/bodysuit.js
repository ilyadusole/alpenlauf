// The bodysuit: one piece from the neckline to between the legs, worn as underwear in place of the bikini. See pieces.js for what each entry
// means.
import { ease, mix } from './pattern.js'

const { min, max, hypot, floor, round, sqrt, abs } = Math

/** Half the width of the cut behind, in `back`: in whole hundredths how wide it is, and after the point how deep. */
export function backWidth(back) {
  return mix(0.053, 0.107, floor(back) / 100)
}
/**
 * How far over the edge around a leg a point is: from a strip between the legs it goes up in front, and then around to `high` at the side.
 * `both` holds how much is covered: in front, in whole hundredths, and behind, in what is left after the point. `back` is how the
 * back is cut, which leaves cloth between the two, or only its edging if nothing is to be covered there: see `lowBack`.
 */
export function legLine(x, y, z, high, both, back) {
  const wide = floor(both) / 100, seat = both - floor(both), strip = mix(0.021, 0.04, wide * wide), bend = mix(0.28, 3, wide * wide * wide), full = 1 - (1 - seat) * (1 - seat)
  // Behind, the strip goes down to that of a thong, and then to a string: no more than the edging.
  const ahead = ease(-0.03, 0.045, z), from = mix(mix(0.0038, strip, min(1, 1.6 * seat)), strip, ease(mix(-0.1, -0.075, ease(0.83, 0.87, y)), 0.035, z)), t = max(0, x - from) / (0.152 - from)
  // If only strings are left behind, the edge goes on from in front in one curve to the string across the back, over the hip.
  const u = min(1, max(0, (z + 0.03) / 0.15)), rise = stringy(back, both) * (1.06 - high), tall = high - 0.8 + rise * (1 - u * (0.6 + 0.4 * u)), deep = back - floor(back), left = mix(0.011, 0.035, min(1, 4 * seat)), low = min(tall, 0.605 - left - deep), turn = mix(0.004, 0.045, min(1, 5 * seat))
  const front = tall * min(1.08, (1 + bend) * t / (t + bend)), cover = low * mix((1 + turn) * t / (t + turn), 0.3 * t * t + 0.7 * t * t * t, full), way = min(1, x / backWidth(back)), under = 0.605 - left - deep + min(0.08, deep) * (1 - sqrt(1 - way * way)) + 20 * max(0, x - backWidth(back))
  const behind = min(mix(cover, front, ease(mix(0.25, 0.8, seat), 1, t)), under)
  // The steeper it is, the nearer is the edge beside a point.
  const slope = mix(low * mix((1 + turn) * turn / ((t + turn) * (t + turn)), 0.6 * t + 2.1 * t * t + 0.3, full), tall * (1 + bend) * bend / ((t + bend) * (t + bend)), ahead) / (0.152 - from)
  // Above where the string begins, the edge is below a point and no longer beside it.
  const d = max((y - 0.8 - mix(behind, front, ahead)) / hypot(hypot(1, slope), rise * (4 + 5.3 * u)), min(0.03, y - 0.8 - low) - ahead - ease(0.05, 0.2, t)), over = max(0, from - x)
  // The strip goes all the way under, and has an edge only at its sides.
  return min(mix(d, max(0, d) + over, ease(0, 0.0002, over)), y - 0.782)
}
/** How far outside the neckline a point is: round in front, and behind a U, with straight sides and a round end. A wide one leaves a strap over the shoulder. */
export function lowBack(x, y, z, front, back) {
  const ahead = ease(mix(-0.03, 0, floor(back) / 100), 0.05, z), deep = mix(back - floor(back), front, ahead), end = mix(min(0.08, deep), deep, ahead), wide = mix(min(backWidth(back), 0.091 + 0.09 * (1 - ease(1.2, 1.36, y))), 0.085, ahead)
  return min((hypot(x / wide, min(y - 1.405 + deep - end, 0) / end) - 1) * wide, 1.46 - y)
}
/** How far inside the armholes a point is: in front they are cut in further than behind. */
export function sleeveless(x, y, z, a) {
  return min(0.113 + 0.09 * (1 - mix(ease(1.2, 1.36, y), ease(1.17, 1.31, y), ease(-0.03, 0.05, z))) - x, 0.024 - a)
}
/**
 * How much of the cloth behind is gone, but for a string along the opening: all of it, or 1, where it is cut as deep and wide as can be and
 * covers as little as can be.
 */
export function stringy(back, both) {
  return ease(0.5, 1, floor(back) / 100) * ease(0.5, 1, (back - floor(back) - 0.04) / 0.36) * (1 - min(1, 4 * (both - floor(both))))
}
function suitEdge(x, y, z, a, l, p, q, s, t) {
  const low = lowBack(x, y, z, p, s), leg = legLine(x, y, z, q, t, s), bare = stringy(s, t), string = 0.0085 / max(0.001, bare) - low
  // From under the arm the edge then goes down and back in a curve, and up again along the string over the shoulder: a round end, and no corner.
  const v = max(0, (z + 0.012) / 0.052), turn = 1 - min(1, max(0, -string) / 0.024), side = sqrt(max(0.0004, 1 - turn * turn))
  const under = 1.1 + 0.19 * v * v - y, front = max(under / hypot(1, 7 * v), (under + 0.05 * (1 - side)) / hypot(1, 7 * v + 2.1 * turn / side)), arm = sleeveless(x, y, z, a)
  // Over the shoulder the string widens little by little into the front.
  const flare = mix(0.012, 0.05, ease(1.24, 1.34, y)), near = max(0, flare - abs(string - front))
  const kept = max(max(string, front) + near * near / (4 * flare), mix(0.03, 0.007, bare * ease(0.86, 0.9, y)) - x), wider = mix(0.03, 0.07, ease(-0.03, 0.03, z)), beside = max(0, wider - abs(kept - arm))
  return min(min(low, min(kept, arm) - beside * beside / (4 * wider) * bare), leg)
}
function suitBand(x, y, z, a, l, p, q, s, t) {
  return -1
}

export const bodysuit = {
  name: 'bodysuit', layer: 1, place: 'top', edge: suitEdge, band: suitBand, needs: [stringy, backWidth, lowBack, sleeveless, legLine],
  whole: true, limbs: true, fine: true, elastic: true, looseness: 0.0003, sleeveless: true, rounded: true,
  lengths: ({ suitNeck, suitBack, suitWide, suitLeg, suitFront, suitSeat }) => [mix(0.045, 0.23, suitNeck), mix(0.87, 1.115, suitLeg), round(suitWide * 100) + mix(0.04, 0.4, suitBack), round(suitFront * 100) + 0.99 * suitSeat],
  // A narrow strip behind is taut in the hollow that it lies in.
  stands: (d, a, at, l, p, q, s, t) => 0.0019 + 0.0004 * ease(0, 0.03, d) + 0.0022 * (1 - ease(0.009, 0.03, legLine(0, at[1], at[2], q, t, s))) * (1 - ease(-0.03, 0.03, at[2])),
}
