// All garments that are cut from the surface of the body. Each has a small file of its own that says what it is, and is listed here. An entry has:
//   name       of its own.
//   layer      1 is underwear, 2 clothes over it.
//   place      'top' or 'bottom': which cloth and colours it has, see fabric.js.
//   edge       (x, y, z, a, l, p, q): how far inside the garment a point of the average figure is, in metres, and negative outside. x is that
//              of the left half; a and l are how far down the arm and the leg it is, and p and q the two lengths below.
//   band       the same for its elastic: how far inside that is.
//   needs      functions that those two use, in the order in which they use each other, and `constants`.
//   lengths    (settings, measurements of the body) => [p, q].
//   stands     (how far from the edge, how far down the arm) => how far it stands off the skin, in metres.
//   looseness  how deep its folds are, in metres.
//   room       a rounded front that gives room: how far `ahead`, and over how much of its `edge` it goes flat.
// And, where they apply:
//   limbs      its lengths go along arms or legs.   legs     its threads go around each leg.
//   rounded    its edges have no corners.
//   elastic    has an elastic band.                 corded   its edges are bound with a cord, and it has strings.
//   fine       is cut on finer triangles.           cups     is cut for the bust of who wears it, see tailor.js.
//   lined      (point) => where it has a lining.
//   bulky      thick cloth with folds of its own, so it faces the way that it lies and not the way the skin does.
//   sleeveless its pattern does not go along arms.
//   toes       goes over the toes, and not between them.
//   skirt      (settings) => how high a skirt begins that goes around both legs, see skirt.js, and `cut` (edge, y, that height) => where the cloth above it ends.
//   waistband  that its hanging cloth begins with a band, which goes straight across hollows.
//   made       ({ the kit, points and normals of the skin and how high clothes stand on it }, its number, its settings) => a shape of its own, see rolled.js.
//              Such clothes keep how far a point is from their edge in y, and where it is on the cloth in place of the two lengths of limbs.
//   whole      is top and bottom in one, so all four lengths are its own: its edge gets (…, p, q, s, t).
//   bands      the setting that says how many stripes it has along its upper edge.
//   hangs      its skirt is wider than the body and hangs down, see drape.js. Its settings have a `flare`.
//   split      it hangs around each leg, see legs.js.
// Clothes have, for the studio and for DRESS in paint.js:
//   label      what it is called.
//   settings   where its settings are, if that is not under its own name; `usual` are those to begin with.
//   sliders    which of them have a slider: { name: label }, or { name: [label, most, least] } for a number of things.
//   sheer      whether its opacity can be set. The others are always solid. 'over' is only as long as the underwear below is solid.
//   sewn       (settings) => for one that hangs, how it is sewn, see sewn.js. spread: (settings) => how much wider it gets, for how long it is. stiff: whether it is padded.
//   choices    settings with a few values to choose from: { name: [label, { value: label }] }.
//   covers     what is hidden under it: ties at the 'hips', behind the back ('band') or behind the 'neck'.
import { triangle, string, pouch } from './bikini.js'
import { shirt } from './shirt.js'
import { shorts } from './shorts.js'
import { leggings } from './leggings.js'
import { tank } from './tank.js'
import { longsleeve } from './longsleeve.js'
import { dress } from './dress.js'
import { flared } from './flared.js'
import { gathered } from './gathered.js'
import { tucked } from './tucked.js'
import { loose } from './loose.js'
import { socks } from './socks.js'
import { warmers } from './warmers.js'
import { bodysuit } from './bodysuit.js'
import { pleated } from './pleated.js'
import { wrapped } from './wrapped.js'
import { puffer } from './puffer.js'
import { hat } from './hat.js'
import { scarf } from './scarf.js'
import { glsl } from './pattern.js'

/** Points of cloth hold the number of their garment, which is its place here. 0 is none. */
export const PIECES = [null, triangle, string, pouch, shirt, shorts, leggings, tank, longsleeve, dress, socks, warmers, flared, loose, hat, scarf, pleated, wrapped, puffer, bodysuit, gathered, tucked]
/** What can be worn over the underwear, from the inside to the outside. */
export const OUTER = [socks, leggings, shorts, tank, longsleeve, shirt, gathered, tucked, flared, pleated, wrapped, puffer, dress, loose, warmers, scarf, hat]
/** Where the settings of a garment are in DRESS. */
export const settingsOf = (g) => g.settings ?? g.name
export const SUIT = PIECES.indexOf(bodysuit), BRA = PIECES.indexOf(triangle), BRIEFS = PIECES.indexOf(string), POUCH = PIECES.indexOf(pouch), SHIRT = PIECES.indexOf(shirt), SHORTS = PIECES.indexOf(shorts)
/** Which of the four lengths of a set are those of a piece: two, or all if it is top and bottom in one. */
export const slots = (piece) => (PIECES[piece].whole ? [0, 1, 2, 3] : PIECES[piece].place === 'top' ? [0, 1] : [2, 3])

const each = (then) => PIECES.map((g, i) => g && then(g, i)).filter(Boolean), number = (x) => (Number.isInteger(x) ? x + '.0' : String(x))
/** For the shader: whether the garment with the number `v` has something, such as 'elastic', or is 'lower': worn below. */
export const has = (what, v = 'vPiece') => `(${each((g, i) => (what === 'lower' ? g.place === 'bottom' : g[what]) && `abs(${v} - ${i}.0) < 0.5`).join(' || ')})`
/** For the shader: a number of the garment `v`. */
export const much = (what, v = 'vPiece') => `(${each((g, i) => `abs(${v} - ${i}.0) < 0.5 ? ${number(g[what])} : `).join('')}0.0)`
const which = (what) => each((g, i) => `  if (piece < ${i}.5) return ${g[what].name}(r.x, r.y, r.z, a, l, ${slots(i).map((k) => 'set.' + 'xyzw'[k]).join(', ')});\n`).join('')
export const EDGES = `
${Object.entries(Object.assign({}, ...each((g) => g.constants))).map(([k, v]) => `const float ${k} = ${v};`).join('\n')}
float ease(float a, float b, float x) { return smoothstep(a, b, x); }
float hypot(float a, float b) { return length(vec2(a, b)); }
${[...new Set(each((g) => [...(g.needs ?? []), g.edge, g.band]).flat())].map(glsl).join('\n')}
float edgeOf(float piece, vec3 r, float a, float l, vec4 set) {
  if (piece < 0.5) return -1.0;
${which('edge')}  return -1.0;
}
float bandOf(float piece, vec3 r, float a, float l, vec4 set) {
  if (piece < 0.5) return -1.0;
${which('band')}  return -1.0;
}`
