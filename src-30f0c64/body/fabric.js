// What clothes are made of, the same for all of them: a colour, a weave, and a trim along the edges. Each setting goes from
// 0 to 1. Those of a fabric are how it looks and feels compared with the others here, judged by eye and not measured.
const { min, max } = Math, clamp = (x) => min(1, max(0, x))

/** `weave` is the pattern of the threads: 'satin' is smooth with fine slanting threads, 'knit' has rows of small loops, 'wool' has thick
 * ribs of large ones, 'mesh' has
 * small holes, with a lining behind them, 'twill' has clear slanting lines, and 'ripstop' is thin and has a grid of thicker threads. `texture` is how much of that shows, `softness`
 * how closely it follows the body and gathers, `stretch` how far it gives, `shine` from matt to gloss, and `weight` how heavy it is, which
 * shows in cloth that hangs: light cloth floats and heavy cloth falls straight. */
export const FABRICS = {
  satin: ['Satin', { weave: 'satin', texture: 0.2, softness: 0.5, stretch: 0.3, shine: 0.5, weight: 0.45 }],
  silk: ['Silk', { weave: 'satin', texture: 0.08, softness: 0.95, stretch: 0.1, shine: 0.62, weight: 0.2 }],
  cotton: ['Cotton', { weave: 'knit', texture: 0.6, softness: 0.65, stretch: 0.4, shine: 0, weight: 0.45 }],
  mesh: ['Mesh', { weave: 'mesh', texture: 0.7, softness: 0.75, stretch: 0.85, shine: 0.25, weight: 0.1 }],
  swim: ['Swimwear', { weave: 'knit', texture: 0.12, softness: 0.25, stretch: 0.7, shine: 0.4, weight: 0.5 }],
  twill: ['Twill', { weave: 'twill', texture: 0.55, softness: 0.6, stretch: 0.15, shine: 0.02, weight: 0.65 }],
  wool: ['Wool', { weave: 'wool', texture: 0.8, softness: 0.8, stretch: 0.6, shine: 0, weight: 0.8 }],
  denim: ['Denim', { weave: 'twill', texture: 1, softness: 0.15, stretch: 0.12, shine: 0.04, weight: 0.95 }],
  ripstop: ['Ripstop nylon', { weave: 'ripstop', texture: 0.6, softness: 0.3, stretch: 0.05, shine: 0.38, weight: 0.2 }],
}
export const WEAVES = ['satin', 'knit', 'mesh', 'twill', 'wool', 'ripstop']
/** Colours to choose from for cloth and trims. Any other one is fine too. */
export const COLOURS = {
  White: '#f4f5f6', 'Light grey': '#e4e7ea', Grey: '#a9abb0', Charcoal: '#30343d', Black: '#090a0e', Navy: '#1d2433', Brown: '#6b4226',
  Red: '#d8202a', Coral: '#ff6f5e', Orange: '#ff7a1a', Yellow: '#ffd21f', Lemon: '#fff06a', Cream: '#f3e6cc', Beige: '#cfae8a',
  'Baby pink': '#ffc9dc', Pink: '#ff8fc4', 'Hot pink': '#e8218c', Burgundy: '#6a1f2c', Purple: '#7b3fe4', Lilac: '#c9b1ff', 'Baby blue': '#a5d8ff',
  'Bright blue': '#2f8cff', Blue: '#3d5a99', Turquoise: '#19c5c9', Mint: '#a6efcf', Lime: '#a6e22e', Green: '#1fa64a', 'Dark green': '#174f47',
}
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

/** Patterns to print on cloth: their name, and how much of it has the second colour, for where they are too small to see. */
export const PRINTS = {
  plain: ['Plain', 0], spots: ['Spots', 0.23], stripes: ['Stripes', 0.5], hoops: ['Hoops', 0.4], pinstripe: ['Pinstripe', 0.1],
  gingham: ['Gingham', 0.5], tartan: ['Tartan', 0.4], zigzag: ['Zigzag', 0.5], flowers: ['Flowers', 0.2],
}
const kinds = Object.keys(PRINTS), hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
/** What the shader needs to know of a print: which one, and how many times its usual size. */
export const printOf = (c) => [max(0, kinds.indexOf(c.print)), 0.4 * 6.25 ** clamp(c.printSize)]
/** The colour of a cloth from far away, with its print. */
export const tone = (c) => {
  const share = PRINTS[c.print]?.[1]
  if (!share || !/^#[\da-f]{6}$/i.test(c.colour) || !/^#[\da-f]{6}$/i.test(c.ink)) return c.colour
  const a = hex(c.colour), b = hex(c.ink)
  return '#' + a.map((v, i) => Math.round(Math.sqrt(v * v * (1 - share) + b[i] * b[i] * share)).toString(16).padStart(2, '0')).join('')
}
// `at` is a place on the cloth in metres, and `round` how far it is all around it there, or 0: a whole number of repeats goes into that.
// px is how much cloth one pixel shows.
export const PRINTED = `
float band(float x, float share, float soft) { return smoothstep(-soft, soft, share * 0.5 - abs(fract(x) - 0.5)); }
float repeats(float size, float round_) { return round_ > 0.0 ? round_ / max(1.0, floor(round_ / size + 0.5)) : size; }
float bloom(vec2 q, float turn) {
  float a = atan(q.y, q.x) + turn;
  return length(q) / (0.62 + 0.38 * abs(cos(2.5 * a)));
}
vec3 printed(vec3 base, vec3 ink, vec2 at, float round_, vec2 kind, float px) {
  if (kind.x < 0.5) return base;
  float size = kind.y * (kind.x < 1.5 ? 0.026 : kind.x < 2.5 ? 0.03 : kind.x < 3.5 ? 0.032 : kind.x < 4.5 ? 0.013 : kind.x < 5.5 ? 0.015 : kind.x < 6.5 ? 0.085 : kind.x < 7.5 ? 0.034 : 0.05);
  vec2 p = vec2(repeats(size, round_), size), g = at / p;
  float soft = 0.6 * px / size + 0.004, on = 0.0;
  if (kind.x < 1.5) {
    float r = min(length((fract(g) - 0.5) * p), length((fract(g + 0.5) - 0.5) * p));
    on = 1.0 - smoothstep(-soft, soft, r / size - 0.19);
    on = mix(on, 0.23, smoothstep(0.25, 0.6, px / size));
  } else if (kind.x < 2.5) on = mix(band(g.x, 0.5, soft), 0.5, smoothstep(0.4, 0.9, px / size));
  else if (kind.x < 3.5) on = mix(band(g.y, 0.4, soft), 0.4, smoothstep(0.4, 0.9, px / size));
  else if (kind.x < 4.5) on = mix(band(g.x, 0.1, soft), 0.1, smoothstep(0.3, 0.7, px / size));
  else if (kind.x < 5.5) on = mix(0.5 * (band(g.x, 0.5, soft) + band(g.y, 0.5, soft)), 0.5, smoothstep(0.4, 0.9, px / size));
  else if (kind.x < 6.5) {
    // Each thread has one colour along its whole length: where bands cross, half of the threads that show are of each.
    vec3 dark = base * 0.18, light = mix(vec3(0.9, 0.88, 0.8), ink, 0.15), way[2];
    for (int i = 0; i < 2; i++) {
      float t = i == 0 ? g.x : g.y;
      vec3 c = mix(base, ink, band(t, 0.42, soft));
      c = mix(c, dark, max(band(t + 0.29, 0.07, soft), band(t - 0.29, 0.07, soft)));
      c = mix(c, dark, band(t + 0.5, 0.05, soft));
      way[i] = mix(c, light, band(t, 0.028, soft));
    }
    float twill = 0.5 + 0.22 * (1.0 - smoothstep(0.25, 0.7, px / 0.0024)) * cos(6.283 * (at.x + at.y) / 0.0024);
    return mix(way[0], way[1], twill);
  } else if (kind.x < 7.5) {
    float w = repeats(size * 1.2, round_);
    on = mix(band((at.y + abs(fract(at.x / w) - 0.5) * w * 0.9) / size, 0.5, soft), 0.5, smoothstep(0.3, 0.8, px / size));
  } else {
    vec2 a = g, b = g + 0.5;
    vec2 u = floor(a), v = floor(b);
    // A large and a small flower take turns, each turned another way.
    float one = bloom((fract(a) - 0.5) * p / size, 5.0 * fract(sin(dot(u, vec2(12.9, 78.2))) * 437.5)), two = bloom((fract(b) - 0.5) * p / size, 5.0 * fract(sin(dot(v, vec2(39.3, 11.1))) * 437.5)) * 1.7;
    float r = min(one, two);
    on = (1.0 - smoothstep(-soft, soft, r - 0.27)) * smoothstep(-soft, soft, r - 0.075);
    on = mix(on, 0.2, smoothstep(0.2, 0.5, px / size));
  }
  return mix(base, ink, on);
}`
/** What each piece of clothing is made of. A trim that is false is like the cloth itself. `print` is one of PRINTS, in the colour `ink`, and `fluff` how fluffy it is if it is wool. */
export const CLOTH = { opacity: 1, print: 'plain', ink: '#f4f5f6', printSize: 0.5, fluff: 0.45, trim: false, trimWidth: 0, trimShine: false }
/** Cloth with nothing left open: its trim is like the cloth itself unless it says otherwise. */
export const whole = (c) => ({ ...CLOTH, ...c, trim: c.trim || c.colour, trimShine: Number.isFinite(c.trimShine) ? c.trimShine : c.shine })
/** The cloth of the top and of the bottoms that someone wears, with nothing left open. The bottoms of underwear are like the top unless `bottoms` says otherwise. Opacity is each piece's own. */
export function cloths(d) {
  if (!d.underwear) return [whole(d.top), whole(d.bottom)]
  const one = { colour: d.underwear }, other = {}
  for (const k in d.bottoms) {
    one[k] ??= d[k]
    other[k] = k === 'opacity' ? d.bottoms.opacity ?? 1 : d.bottoms[k] ?? one[k]
  }
  // A bodysuit is one piece, and always solid.
  if (d.style === 'bodysuit') return [whole({ ...one, opacity: 1 }), whole({ ...one, opacity: 1 })]
  return [whole(one), whole(other)]
}
/** How cloth takes the light: roughness, specular, roughness of the sheen and how much sheen, from matt by way of satin to gloss. */
export const finish = (shine) => ((shine = clamp(shine)), [[0.92, 0.36, 0.1], [0.25, 0.85, 1], [0.6, 0.32, 0.3], [0.32, 0.6, 0.25]].map(([a, b, c]) => (shine < 0.5 ? a + (b - a) * shine * 2 : b + (c - b) * (shine * 2 - 1))))
/** How firmly a top holds the bust, from 0 to 1: a tight one more than a loose one, and cloth that hardly gives more than cloth that does. */
export const support = ({ tightness, stretch }) => clamp(1.5 * clamp(tightness) ** 2 * (1.25 - 0.9 * clamp(stretch)))
