// What clothes are made of, the same for all of them: a colour, a weave, and a trim along the edges. Each setting goes from
// 0 to 1. Those of a fabric are how it looks and feels compared with the others here, judged by eye and not measured.
const { min, max } = Math, clamp = (x) => min(1, max(0, x))

/** `weave` is the pattern of the threads: 'satin' is smooth with fine slanting threads, 'knit' has rows of small loops, 'mesh' has
 * small holes, with a lining behind them, and 'twill' has clear slanting lines. `texture` is how much of that shows, `softness`
 * how closely it follows the body and gathers, `stretch` how far it gives and `shine` from matt to gloss. */
export const FABRICS = {
  satin: ['Satin', { weave: 'satin', texture: 0.2, softness: 0.5, stretch: 0.3, shine: 0.5 }],
  silk: ['Silk', { weave: 'satin', texture: 0.08, softness: 0.95, stretch: 0.1, shine: 0.62 }],
  cotton: ['Cotton', { weave: 'knit', texture: 0.6, softness: 0.65, stretch: 0.4, shine: 0 }],
  mesh: ['Mesh', { weave: 'mesh', texture: 0.7, softness: 0.75, stretch: 0.85, shine: 0.25 }],
  swim: ['Swimwear', { weave: 'knit', texture: 0.12, softness: 0.25, stretch: 0.7, shine: 0.4 }],
  twill: ['Twill', { weave: 'twill', texture: 0.55, softness: 0.6, stretch: 0.15, shine: 0.02 }],
  denim: ['Denim', { weave: 'twill', texture: 1, softness: 0.15, stretch: 0.12, shine: 0.04 }],
}
export const WEAVES = ['satin', 'knit', 'mesh', 'twill']
/** Colours to choose from for cloth and trims. Any other one is fine too. */
export const COLOURS = {
  White: '#f4f5f6', 'Light grey': '#e4e7ea', Grey: '#a9abb0', Charcoal: '#30343d', Black: '#090a0e', Navy: '#1d2433', Brown: '#6b4226',
  Red: '#d8202a', Coral: '#ff6f5e', Orange: '#ff7a1a', Yellow: '#ffd21f', Lemon: '#fff06a', Cream: '#f3e6cc', Beige: '#cfae8a',
  'Baby pink': '#ffc9dc', Pink: '#ff8fc4', 'Hot pink': '#e8218c', Burgundy: '#6a1f2c', Purple: '#7b3fe4', Lilac: '#c9b1ff', 'Baby blue': '#a5d8ff',
  'Bright blue': '#2f8cff', Blue: '#3d5a99', Turquoise: '#19c5c9', Mint: '#a6efcf', Lime: '#a6e22e', Green: '#1fa64a', 'Dark green': '#174f47',
}
/** What each piece of clothing is made of. A trim that is false is like the cloth itself. */
// Sheer inserts are anchored to the body reference mesh, independent of cup size and pose.
// The same mask is used when distant figures have clothes painted onto their surface.
export const INSERTS = `
float sheerPanel(vec3 r, bool upper) {
  if (upper) {
    vec2 q = (vec2(abs(r.x), r.y) - vec2(0.099, 1.204)) / vec2(0.052, 0.050);
    return r.z < 0.0 ? 1.0 : smoothstep(1.0, 1.07, length(q));
  }
  // Leave a continuous central panel from the waist through the seat.
  float side = smoothstep(0.055, 0.061, abs(r.x));
  return max(side, 1.0 - smoothstep(0.65, 0.67, r.y));
}`

export const CLOTH = { opacity: 1, trim: false, trimWidth: 0, trimShine: false }
const whole = (c) => ({ ...CLOTH, ...c, trim: c.trim || c.colour, trimShine: Number.isFinite(c.trimShine) ? c.trimShine : c.shine })
/** The cloth of the top and of the bottoms that someone wears, with nothing left open. The bottoms of underwear are like the top unless `bottoms` says otherwise. */
export function cloths(d) {
  if (!d.underwear) return [whole(d.top), whole(d.bottom)]
  const one = { colour: d.underwear }, other = {}
  for (const k in d.bottoms) {
    one[k] ??= d[k]
    other[k] = d.bottoms[k] ?? one[k]
  }
  return [whole(one), whole(other)]
}
/** How cloth takes the light: roughness, specular, roughness of the sheen and how much sheen, from matt by way of satin to gloss. */
export const finish = (shine) => ((shine = clamp(shine)), [[0.92, 0.36, 0.1], [0.25, 0.85, 1], [0.6, 0.32, 0.3], [0.32, 0.6, 0.25]].map(([a, b, c]) => (shine < 0.5 ? a + (b - a) * shine * 2 : b + (c - b) * (shine * 2 - 1))))
/** How firmly a top holds the bust, from 0 to 1: a tight one more than a loose one, and cloth that hardly gives more than cloth that does. */
export const support = ({ tightness, stretch }) => clamp(1.5 * clamp(tightness) ** 2 * (1.25 - 0.9 * clamp(stretch)))
