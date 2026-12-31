// The bikini: a triangle top, and a G-string with a flat front or a pouch. See pieces.js for what each entry means.
import { mix, ease } from './pattern.js'

const { min, max, abs, hypot } = Math

export const UNDERBUST = 1.1405
export const STRING_WIDTH = 0.006 // metres on the reference figure

// The cups and halter are cut on the female reference figure (kit.her). On someone else x, y and z are where her own
// chest lies on that pattern, see tailor.js.
export function braFold(x, z) {
  return 1.146 + 0.014 * ease(0.055, 0.115, x) * ease(-0.015, 0.095, z)
}
// The edges of a cup, from the fold (t is 0) to its tip (1), all but straight; `p` is its size.
export function braInner(t, p) {
  return mix(0.028 - 0.018 * p, 0.083, t) - 0.012 * t * (1 - t)
}
// How far out something is, for the outer edge. It is seen from halfway to the side, where the chest turns back: an edge
// that is straight from there is straight on the body, as cloth pulled tight. At both ends of the edge this is simply x.
export function braRound(x, z, t) {
  return x + 0.8 * (mix(0.078, 0.127, t) - z)
}
export function braOuter(t, p) {
  return mix(0.119, 0.09, t) + 0.008 * t * (1 - t) + 0.017 * p * (1 - t)
}
function triangleEdge(x, y, z, a, l, p, q) {
  const fold = braFold(x, z), t = min(1, max(0, (y - fold) / (1.278 - fold))), inner = braInner(t, p), outer = braOuter(t, p)
  const cup = min(min(x - inner, (outer - braRound(x, z, t)) * 0.8), 1.281 - y) - 0.3 * (1 - ease(0, 0.04, z))
  // The two front straps meet in a continuous string across the nape.
  const path = mix(1.4 - y, x - 0.086 + 0.385 * min(0.085, y - 1.278), ease(-0.008, 0.04, z))
  const strap = min(STRING_WIDTH * 0.5 - abs(path), y - 1.25), k = max(0, 0.008 - abs(cup - strap))
  const band = STRING_WIDTH * 0.5 - abs(y - UNDERBUST)
  return min(min(max(band, min(y - UNDERBUST + STRING_WIDTH * 0.5, max(cup, strap) + k * k / 0.032)), 1.417 - y), 0.012 - a)
}
function braBand(x, y, z, a, l, p, q) {
  return max(max(UNDERBUST + STRING_WIDTH * 0.5 - y, y - 1.292), 0.02 * (0.5 - ease(-0.03, 0.03, z)))
}
// The adjustable front panel joins a single fixed-width string at the back.
export function panelWidth(q) {
  return 0.017 * q + 0.015 * max(0, q)
}
// Along the waist.
function briefWaist(x, y, z, a, l, p, q) {
  // Run straight from the panel to the hip. Round the join over the hip
  // and compensate for the sloping cut so both edges stay parallel.
  // A smaller panel ends closer to the centre. Stretch the entire diagonal
  // from that join to the same hip point, including its width correction.
  const join = 0.05 + min(0, panelWidth(q)), ahead = ease(0.025, 0.075, z)
  const climb = 0.5 * (x - join + hypot(x - join, 0.012)) * 0.09 / (0.14 - join)
  const front = 0.896 + 0.009 * ease(0, join, x) + 1.1 * climb - 0.24 * max(0, climb - 0.037) - 0.185 * max(0, climb - 0.062)
  const behind = 0.962 + 0.217 * x - 0.009 * ease(0.05, 0.125, x)
  const slope = ahead * ease(-0.015, 0.02, x - join)
  return (mix(behind, front, ahead) - y) * mix(0.97, 0.74, slope)
}
function bikiniEdge(x, y, z, a, l, p, q, room) {
  const back = 1 - ease(-0.03, 0.03, z), waist = briefWaist(x, y, z, a, l, p, q), t = max(0, (y - 0.795) / 0.135)
  // Keep the lining between the legs and the side strings the same size.
  const width = panelWidth(q) * ease(0.81, 0.9, y)
  const front = min((width + 0.0115 + room * ease(0.79, 0.83, y) * (1 - ease(0.845, 0.905, y)) + 0.045 * t + 0.014 * t * t - x) * 0.93, y - 0.77)
  // Behind it is a string, or with p a full back, which reaches from between the legs up to the hips.
  const seat = (y - 0.783 - 0.62 * max(0, x - 0.02)) * 0.85
  const cut = mix(front, mix(STRING_WIDTH * 0.5 - x, seat, p), back), low = STRING_WIDTH - waist, k = (1 - back) * max(0, 0.007 - abs(cut - low))
  return min(min(waist, max(cut, low) + k * k / 0.028), 0.02 - a)
}
/** How far out the front panel ends, where only the string goes on. */
export function panelEnd(q) {
  for (let x = 0.03; x < 0.15; x += 0.001) {
    const low = briefWaist(x, 0, 0.1, 0, 0, 0, q), y = low / (low - briefWaist(x, 1, 0.1, 0, 0, 0, q)) - STRING_WIDTH
    if (bikiniEdge(x, y - 0.004, 0.1, 0, 0, 0, q, 0) < 0) return x
  }
  return 0.15
}
function briefBand(x, y, z, a, l, p, q) {
  return STRING_WIDTH - briefWaist(x, y, z, a, l, p, q)
}
function briefEdge(x, y, z, a, l, p, q) {
  return bikiniEdge(x, y, z, a, l, p, q, 0)
}
function pouchEdge(x, y, z, a, l, p, q) {
  return bikiniEdge(x, y, z, a, l, p, q, 0.022)
}

// Elastic presses the skin most at the centre of the band. Fade over several
// rows of the body mesh so the skin rounds back out on either side.
export function waistband(x, y, z, { set }) {
  const band = briefBand(x, y, z, 0, 0, set[2], set[3]), half = STRING_WIDTH * 0.5
  return 1 - ease(half * 0.4, half + 0.026, abs(band - half))
}

// From 0 to 1 in settings, and from -1 to 1 in the pattern.
const size = (v) => min(1, max(-1, 2 * (v ?? 0.5) - 1))
const underwear = { layer: 1, corded: true, fine: true, stands: () => 0.0017, looseness: 0.0002, constants: { UNDERBUST, STRING_WIDTH } }
export const triangle = {
  ...underwear,
  name: 'triangle', place: 'top', edge: triangleEdge, band: braBand, needs: [braFold, braInner, braRound, braOuter],
  cups: true,
  // Narrow both sides of the triangle below midpoint. The band and bridge
  // use the same pattern value, so their ends move with the cup corners.
  // Larger sizes reach further than the pattern alone gives: cups go to 1.25 times larger.
  lengths: (d) => { const cup = size(d.topSize); return [cup < 0 ? 1.8 * cup : 1.25 * cup, 0] },
  // Where a top is lined: in front, and not on its band or straps.
  lined: ([, y, z]) => ease(0.02, 0.07, z) * ease(UNDERBUST + 0.002, UNDERBUST + 0.02, y) * (1 - ease(1.25, 1.285, y)),
}
const bottoms = { ...underwear, place: 'bottom', band: briefBand, needs: [panelWidth, briefWaist, bikiniEdge], lengths: (d) => [d.back || 0, size(d.bottomSize)] }
export const string = { ...bottoms, name: 'string', edge: briefEdge }
export const pouch = { ...bottoms, name: 'pouch', edge: pouchEdge, room: { ahead: 0.03, edge: 0.024 } }
/** The line along the waist of the bottoms, for their strings. */
export const waist = (set) => (x, y, z) => briefWaist(abs(x), y, z, 0, 0, set[2], set[3])
