// What a player looks like, as plain data: { body, face, kit }. Only what differs from the usual is kept.
// It is checked here before anything is made from it, because it may come from an older or a damaged save.
import { clamp } from './math.js'
import { loosen } from './body/cut.js'

// The sliders of the body, one part at a time: [title, { setting: label }, where to look: how high (1 is the top of the head), how close, from which side].
export const FIGURE = { frame: 'Frame', height: 'Height', age: 'Age' }
export const AREAS = {
  body: ['Build', { fat: 'Body fat', fatAt: 'Fat sits', muscle: 'Muscle', viscosity: 'Fat firmness', skin: 'Skin tightness' }],
  chest: ['Chest', { neck: 'Neck', shoulders: 'Shoulders', chest: 'Ribs', bust: 'Bust', bustWide: 'Bust width', bustGel: 'Bust firmness', bustSkin: 'Bust skin', bustSet: 'Bust spacing', uneven: 'Left and right', pecs: 'Chest muscle', delts: 'Shoulder muscle', traps: 'Upper back muscle', back: 'Back muscle', fatChest: 'Chest fat', fatBack: 'Back fat' }, { at: 0.75, zoom: 2.4 }],
  waist: ['Waist', { waist: 'Waist', belly: 'Belly', torso: 'Torso length', abs: 'Stomach muscle', fatBelly: 'Belly fat', fatFlanks: 'Side fat' }, { at: 0.62, zoom: 2.6 }],
  hips: ['Hips', { hips: 'Hips', seatWide: 'Seat width', glutes: 'Seat muscle', fatSeat: 'Seat fat', fatHips: 'Hip fat', seatGel: 'Seat firmness', seatSkin: 'Seat skin' }, { at: 0.52, zoom: 2.4, yaw: 1.2 }],
  arms: ['Arms', { armLength: 'Length', upperArm: 'Upper arm', foreArm: 'Forearm', hands: 'Hands', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearm muscle', fatArms: 'Upper arm fat', fatForearms: 'Forearm fat' }, { at: 0.66, zoom: 1.8 }],
  legs: ['Legs', { legLength: 'Length', thigh: 'Thigh', calf: 'Calf', feet: 'Feet', quads: 'Front of thigh', hamstrings: 'Back of thigh', calves: 'Calf muscle', fatThighs: 'Thigh fat', fatCalves: 'Calf fat' }, { at: 0.27, zoom: 1.6 }],
}
const FACE = {
  Shape: { faceWidth: 'Width', faceLength: 'Length', faceRound: 'Outline', faceFull: 'Fullness', forehead: 'Forehead', cheekBones: 'Cheekbones', cheeks: 'Cheeks' },
  Eyes: { eyeSize: 'Size', eyeOpen: 'Openness', eyeSpacing: 'Spacing', eyeTilt: 'Tilt', eyeLids: 'Upper lids', browHeight: 'Brow height', browTilt: 'Brow tilt' },
  Nose: { noseSize: 'Size', noseWidth: 'Width', noseLength: 'Length', noseBridge: 'Bridge', noseCurve: 'Profile', noseTip: 'Tip' },
  Mouth: { mouthHeight: 'Position', mouthForward: 'Depth', mouthWidth: 'Width', upperLip: 'Upper lip', lowerLip: 'Lower lip', smile: 'Corners' },
  Jaw: { jaw: 'Jaw', chinLength: 'Chin length', chinWidth: 'Chin width', chinForward: 'Chin forward' },
  Ears: { earSize: 'Size', earsOut: 'Stand out' },
}
export const FEATURES = FACE
// What either end of a slider means, where the name doesn't tell.
export const ENDS = { frame: ['feminine', 'masculine'], fatAt: ['hips', 'belly'], viscosity: ['soft', 'firm'], skin: ['loose', 'tight'], bustGel: ['soft', 'firm'], bustSkin: ['loose', 'tight'], bustSet: ['close', 'wide'], seatGel: ['soft', 'firm'], seatSkin: ['loose', 'tight'], faceRound: ['square', 'round'], eyeTilt: ['down', 'up'], noseCurve: ['scooped', 'arched'], noseTip: ['down', 'up'], smile: ['down', 'up'], mouthHeight: ['lower', 'higher'], mouthForward: ['back', 'forward'] }

// Everyone is an adult.
export const range = (k) => (k === 'age' ? [18, 80, 1] : k === 'fat' ? [4, 54, 0.5] : k === 'frame' ? [0, 1, 0.01] : k === 'bust' ? [-2, 2.4, 0.02] : k === 'fatSeat' ? [-1.2, 2.4, 0.02] : [-1.2, 1.2, 0.02])
export const SLIDERS = [['', FIGURE], ...Object.values(AREAS), ...Object.values(FACE).map((f) => ['', f])].flatMap(([, list]) => Object.keys(list))

export const HAIR = { none: 'None', short: 'Short', bob: 'Bob', long: 'Long', ponytail: 'Ponytail', bun: 'Bun' }
export const AMOUNTS = { brows: 'Eyebrows', stubble: 'Stubble' }
export const COMPLEXION = { sheen: 'Shine', pores: 'Texture', rosy: 'Rosiness', patchy: 'Unevenness', freckles: 'Freckles' }
export const SWATCHES = {
  skin: ['Skin colour', ['#f7dfcf', '#f0cdb4', '#e2b592', '#d3a087', '#c4937a', '#ad7a5c', '#94664f', '#7c5240', '#6a4534', '#452d23', '#2f1d17']],
  hair: ['Hair colour', ['#17120f', '#2e1f17', '#6b4226', '#a8763e', '#d9b77a', '#b9b4ae', '#9c3a1c', '#c2255c', '#3f6fd0']],
  eyes: ['Eyes', ['#2f1f17', '#5b4030', '#7d5a2c', '#5f6340', '#526a7e', '#7d868c']],
  lips: ['Lipstick', ['', '#b5615c', '#a3423f', '#9c1626', '#c23a63', '#d9808a']],
}

// The clothes and the gear: what there is to choose from, and which colours each part has.
// What is printed on cloth, as in body/fabric.js.
const PRINTS = { plain: 'Plain', spots: 'Spots', stripes: 'Stripes', hoops: 'Hoops', pinstripe: 'Pinstripe', gingham: 'Gingham', tartan: 'Tartan', zigzag: 'Zigzag', flowers: 'Flowers' }
export const CHOICES = {
  cut: ['Top', { shell: 'Jacket', puffer: 'Down jacket', vest: 'Down vest', jumper: 'Jumper', tee: 'T-shirt', tank: 'Tank top', none: 'Nothing' }],
  cloth: ['Fabric', { shell: 'Hardshell', soft: 'Softshell', satin: 'Satin', silk: 'Silk', wool: 'Wool', denim: 'Denim', cord: 'Corduroy', mesh: 'Mesh', ripstop: 'Ripstop nylon' }],
  pattern: ['Pattern', { band: 'Chest band', plain: 'Plain', yoke: 'Shoulders', stripes: 'Stripes', sash: 'Sash', peaks: 'Peaks', halves: 'Halves', check: 'Tartan' }],
  fit: ['Bottoms', { loose: 'Loose', slim: 'Slim', fitted: 'Fitted', shorts: 'Shorts', skirt: 'Skirt', leggings: 'Leggings', none: 'Nothing' }],
  cuffs: ['At the boots', { over: 'Over them', into: 'Into them' }],
  hem: ['Hem', { open: 'Open', gathered: 'Gathered' }],
  sewn: ['Waistband', { gathered: 'Gathered', pleats: 'Pleats', box: 'Box pleats' }],
  sewnAt: ['Where the pleats are', { front: 'In front', around: 'All around' }],
  weft: ['Fabric', { shell: 'Hardshell', soft: 'Softshell', satin: 'Satin', silk: 'Silk', wool: 'Wool', denim: 'Denim', cord: 'Corduroy', mesh: 'Mesh', ripstop: 'Ripstop nylon' }],
  legs: ['Pattern', { plain: 'Plain', stripe: 'Side stripe', knees: 'Knee panels', check: 'Tartan', sides: 'Side panels' }],
  socks: ['Socks', { none: 'None', plain: 'Plain', tops: 'Striped tops', rings: 'Striped' }],
  sockHold: ['Held up by', { none: 'Themselves', straps: 'Belt and straps' }],
  strapCut: ['Straps on each leg', { two: 'Two', three: 'Three', forked: 'Forked' }],
  beltCut: ['Belt', { plain: 'Simple', wide: 'Panelled', pointed: 'Pointed', arched: 'Arched', double: 'Double', scallop: 'Scalloped', alpine: 'Embroidered' }],
  calves: ['Over them', { none: 'Nothing', warmers: 'Leg warmers' }],
  head: ['Headwear', { helmet: 'Helmet', visor: 'Visor helmet', beanie: 'Bobble hat', headband: 'Headband', none: 'Bare head' }],
  eyewear: ['Eyes', { goggles: 'Goggles', wide: 'Wide lens', shades: 'Sunglasses', none: 'Nothing' }],
  neck: ['Neck', { scarf: 'Scarf', gaiter: 'Neck warmer', none: 'Nothing' }],
  hands: ['Hands', { gloves: 'Gloves', mittens: 'Mittens', none: 'Bare hands' }],
  back: ['Back', { pack: 'Day pack', airbag: 'Airbag pack', none: 'Nothing' }],
  planks: ['Skis', { piste: 'Piste', race: 'Race', powder: 'Powder', twin: 'Twin tip' }],
  sheet: ['Top sheet', { tips: 'Colour tips', stripes: 'Stripes', chevrons: 'Chevrons', plain: 'Plain' }],
  topPrint: ['Print', PRINTS],
  legPrint: ['Print', PRINTS],
  under: ['Underlayers', { thermals: 'Thermals', suit: 'Bodysuit', swim: 'Bikini' }],
  sleeves: ['Base layer', { long: 'Long sleeves', short: 'Short sleeves', bare: 'Sleeveless' }],
  tights: ['Legs', { long: 'Long tights', knee: 'To the knee', bare: 'Bare legs' }],
  baseCloth: ['Fabric', { knit: 'Cotton', satin: 'Satin', twill: 'Twill', silk: 'Silk', swim: 'Swimwear', mesh: 'Mesh', wool: 'Wool', denim: 'Denim', ripstop: 'Ripstop nylon' }],
  basePrint: ['Pattern', PRINTS],
  swimBack: ['Back', { string: 'String', full: 'Full' }],
  hipTies: ['Ties at the hips', { none: 'None', bow: 'Bows', long: 'Long ties', ring: 'Rings' }],
  backTies: ['Ties at the back', { none: 'None', bow: 'Bows', long: 'Long ties', ring: 'Rings' }],
}
// How a top and bottoms are cut and what their cloth is like: each from -1 to 1, and 0 is how that piece usually is.
export const TAILORING = {
  top: ['Cut', { topRoom: ['Fit', 'tight', 'baggy'], topLong: ['Length', 'cropped', 'long'], topArms: ['Sleeves', 'short', 'long'] }, 'Cloth', { topSoft: ['Softness', 'stiff', 'soft'], topShine: ['Sheen', 'matt', 'glossy'], topFolds: ['Creases', 'smooth', 'crumpled'] }],
  legs: ['Cut', { legRoom: ['Fit', 'tight', 'baggy'], legLong: ['Length', 'short', 'long'], legWaist: ['Waist', 'low', 'high'], legFlare: ['Hem', 'narrow', 'wide'], legCrotch: ['Crotch', 'high', 'low'], legGather: ['Gathering', 'little', 'a lot'], legPleats: ['Number of pleats', 'few', 'many'], legPress: ['Pressed', 'at the waist', 'all the way'] }, 'Cloth', { legSoft: ['Softness', 'stiff', 'soft'], legShine: ['Sheen', 'matt', 'glossy'], legFolds: ['Creases', 'smooth', 'crumpled'] }],
  lens: ['', {}, 'Lens', { lensSolid: ['Opacity', 'clear', 'solid'], lensMirror: ['Reflection', 'tinted', 'mirror'] }],
  calf: ['', { sockHigh: ['Height', 'ankle', 'thigh'] }, '', { warmHigh: ['Height', 'low', 'over the knee'], warmFluff: ['Fluff', 'smooth', 'very fluffy'] }],
}
// What underlayers are made of, and how a bikini and a bodysuit are cut: [name, least, usual, most, what that is called].
export const UNDERLAYER = {
  thermals: { baseLong: ['Top length', 0, 0.5, 1, 'cropped', 'long'], baseArms: ['Sleeve length', 0, 0.5, 1, 'shorter', 'longer'], baseLegs: ['Leg length', 0, 0.5, 1, 'shorter', 'longer'] },
  swim: { swimTop: ['Top size', 0.6, 0.9, 1, 'smaller', 'larger'], swimLow: ['Bottom size', 0.6, 0.9, 1, 'smaller', 'larger'], swimLining: ['Cup lining', 0.4, 0.7, 1, 'light', 'padded'], swimHold: ['Strap tension', 0.1, 0.5, 1, 'loose', 'tight'], swimEdge: ['Trim width', 0, 0.35, 1, 'cord', 'wide'], swimBow: ['Tie size', 0, 0.5, 1, 'small', 'large'] },
  suit: { suitNeck: ['Front depth', 0, 0.4, 1, 'high', 'deep'], suitBack: ['Back depth', 0, 0.3, 1, 'high', 'deep'], suitWide: ['Back width', 0, 0.5, 1, 'narrow', 'wide'], suitLeg: ['Leg height', 0, 0.55, 1, 'low', 'high'], suitFront: ['Front coverage', 0, 0.4, 1, 'less', 'more'], suitSeat: ['Back coverage', 0, 0.75, 1, 'less', 'more'], suitEdge: ['Trim width', 0, 0.35, 1, 'fine', 'wide'] },
  print: { basePrintSize: ['Pattern size', 0, 0.5, 1, 'small', 'large'] },
  cloth: { baseSoft: ['Softness', 0, 0.6, 1, 'smooth', 'soft'], baseGive: ['Stretch', 0, 0.5, 1, 'firm', 'stretchy'], baseShine: ['Sheen', 0, 0.15, 1, 'matt', 'glossy'], baseWeave: ['Weave', 0, 0.4, 1, 'fine', 'coarse'] },
}
// The fabrics of underlayers are those of body/fabric.js: how each is woven, and what the settings of `cloth` above usually are for it.
export const STUFF = {
  knit: { weave: 'knit', baseSoft: 0.65, baseGive: 0.4, baseShine: 0, baseWeave: 0.6 },
  satin: { weave: 'satin', baseSoft: 0.5, baseGive: 0.3, baseShine: 0.5, baseWeave: 0.2 },
  twill: { weave: 'twill', baseSoft: 0.6, baseGive: 0.15, baseShine: 0.02, baseWeave: 0.55 },
  silk: { weave: 'satin', baseSoft: 0.95, baseGive: 0.1, baseShine: 0.62, baseWeave: 0.08 },
  swim: { weave: 'knit', baseSoft: 0.25, baseGive: 0.7, baseShine: 0.4, baseWeave: 0.12 },
  mesh: { weave: 'mesh', baseSoft: 0.75, baseGive: 0.85, baseShine: 0.25, baseWeave: 0.7 },
  wool: { weave: 'wool', baseSoft: 0.8, baseGive: 0.6, baseShine: 0, baseWeave: 0.8 },
  denim: { weave: 'twill', baseSoft: 0.15, baseGive: 0.12, baseShine: 0.04, baseWeave: 1 },
  ripstop: { weave: 'ripstop', baseSoft: 0.3, baseGive: 0.05, baseShine: 0.38, baseWeave: 0.6 },
}
/** How large those prints are, each from -1 to 1 just as in `TAILORING`. */
export const PRINT_SIZE = { topPrint: { topPrintSize: ['Print size', 'small', 'large'] }, legPrint: { legPrintSize: ['Print size', 'small', 'large'] } }
export const AMOUNT = [...Object.values(PRINT_SIZE).flatMap((l) => Object.keys(l)), ...Object.values(TAILORING).flatMap(([, a, , b]) => [...Object.keys(a), ...Object.keys(b)]), ...Object.values(UNDERLAYER).flatMap((l) => Object.keys(l))]
/** What such a setting of an underlayer stands for. */
export function meant(kit, k) {
  const [, least, middle, most] = Object.values(UNDERLAYER).find((l) => k in l)[k], v = kit[k] || 0, usual = STUFF[kit.baseCloth]?.[k] ?? middle
  return v < 0 ? usual + (usual - least) * v : usual + (most - usual) * v
}
/** The shortest top ends here, so that it covers the chest of everyone. `measured` in tailor.js finds how short it can be on one body. */
export const COVER = 1.02
/** Below a cropped top the waistband usually sits a little lower. */
export const BELT = 1.01
// Without sleeves a top ends at the shoulder. Any shorter, and the cut would go through the chest.
const BARE = -0.1
/** How far thermals go: `sleeve` and `leg` from 0 to 1 along the limb, and `hem` is how high the top ends on the average body (m). */
export function thermals(kit) {
  const by = (v, k, low, high) => ((m) => (m < 0.5 ? low + (v - low) * m * 2 : v + (high - v) * (m * 2 - 1)))(meant(kit, k))
  return { sleeve: by({ long: 1, short: 0.2, bare: BARE }[kit.sleeves], 'baseArms', BARE, 1), leg: by({ long: 1, knee: 0.52, bare: 0.12 }[kit.tights], 'baseLegs', 0.12, 1), hem: by(0.911, 'baseLong', kit.cover ?? COVER, 0.86) }
}
/** How solid the lens of goggles or glasses is, and how much of a mirror: both from 0 to 1. */
export const lens = ({ lensSolid: a = 0, lensMirror: b = 0 }) => [a < 0 ? 0.86 + 0.78 * a : 0.86 + 0.14 * a, b < 0 ? 0.6 + 0.57 * b : 0.6 + 0.4 * b]
/** Bottoms that hang from the waist: see hang.js. */
export const hangs = (kit) => kit.fit === 'skirt' || kit.fit === 'shorts'
const loose = loosen('kit'), between = (v = 0, low, usual, high) => (v < 0 ? usual + (usual - low) * v : usual + (high - usual) * v)
/** How shorts are cut, as body/legs.js wants it: `to` is where they end on the outside on the average body (m), and `spread` how much wider they get. */
export function shorts(kit) {
  const { legLong, legCrotch, legRoom, legGather, legPleats, legPress, sewn = 'gathered', sewnAt = 'front' } = kit, d = { kit: {
    inseam: between(legLong, 0, 0.16, 0.86), crotch: between(legCrotch, 0, 0.4, 1), flare: between(legRoom, 0, sewn === 'gathered' ? 0.27 : 0.2, 1), waist: 0,
    ...(sewn === 'gathered' ? { gather: between(legGather, 0, 0.5, 1) } : { many: 2 * Math.round(between(legPleats, 1, 3, 12)), press: between(legPress, 0, 0.35, 1), style: sewn, place: sewnAt }),
  } }
  return { to: loose.lengths(d, { leg: 0, hip: 0 })[1], spread: loose.spread(d), how: loose.sewn(d) }
}
const HIP = 0.875, KNEE = 0.486, FOOT = 0.068 // how high those joints are on the average body (m)
/** Whether bottoms that reach the boots go into them. */
export const intoBoots = (kit) => kit.fit === 'fitted' && kit.cuffs === 'into'
/** How much the hem of trousers is gathered around the boot, or the leg, from 0 to 1. Without that it is null. */
export const gathered = (kit) => (kit.hem === 'gathered' && (kit.fit === 'loose' || kit.fit === 'slim') ? 0.5 + 0.5 * (kit.legGather || 0) : null)
/** How far down the leg bottoms go: 0 is the hip, 0.5 the knee, 1 the ankle. */
export function reach(kit) {
  const { fit, legLong = 0 } = kit
  if (fit === 'shorts') {
    const { to } = shorts(kit)
    return to > KNEE ? (0.5 * (HIP - to)) / (HIP - KNEE) : 0.5 + (0.5 * (KNEE - to)) / (KNEE - FOOT)
  }
  const by = (short, usual, long) => (legLong < 0 ? usual + (usual - short) * legLong : usual + (long - usual) * legLong)
  return fit === 'none' ? 0 : fit === 'skirt' ? by(0.13, 0.34, 0.7) : fit === 'leggings' ? by(0.15, 0.93, 0.95) : intoBoots(kit) ? by(0.4, 0.93, 0.95) : fit === 'loose' ? by(0.4, gathered(kit) === null ? 0.885 : 0.86, 0.925) : by(0.4, gathered(kit) === null ? 0.865 : 0.85, 0.9)
}
/** Where socks and leg warmers begin, just as `reach`. Usually socks go up to the knee. */
const from = (by, low, usual, high) => (by < 0 ? usual + (usual - low) * by : usual + (high - usual) * by)
export const sockTop = ({ sockHigh = 0 }) => from(sockHigh, 0.76, 0.53, 0.19)
export const warmTop = (kit) => Math.max(from(kit.warmHigh || 0, 0.72, 0.57, 0.3), kit.fit === 'leggings' ? 0 : reach(kit) + 0.03)
/** Whether a belt with straps holds up the socks. They have to go over the knee for that. It is worn on top of leggings or thermals, or under shorts or a skirt. */
export const strapped = (kit) => kit.sockHold === 'straps' && offers('sockHold', kit) && sockTop(kit) < 0.45
/** How high the middle of that belt is (m), and whether it can be seen: not under shorts, a skirt or a longer top. */
export const beltLine = (kit) => Math.min(waistline(kit), 1) - 0.03
export const belted = (kit) => strapped(kit) && !hangs(kit) && (kit.cut === 'none' || hemline(kit) > beltLine(kit) + 0.012)
/** The same clothes, changed as little as it takes for that belt to be seen. */
export function bareBelt(kit) {
  const now = { ...kit, fit: 'leggings' }
  if (!belted(now)) now.topLong = Math.min(now.topLong || 0, -0.8)
  if (!belted(now)) now.legWaist = 0
  return belted(now) ? now : { ...now, cut: 'tee' }
}
/** Whether socks and leg warmers show with these bottoms. */
export const bare = (kit) => hangs(kit) || kit.fit === 'leggings' || reach(kit) < 0.62
/** How far down the arm a top goes: 0 is the shoulder, 0.5 the elbow, 1 the wrist. */
export function sleeve({ cut, topArms = 0, topRoom = 0 }) {
  if (cut === 'none') return 0
  if (cut === 'vest') return 0.045
  if (cut === 'tank') return 0.02
  const [short, usual, long] = cut === 'tee' ? [0.045, 0.3 + 0.11 * Math.max(0, topRoom), 0.7] : [0.12, 0.985, 0.995]
  return topArms < 0 ? usual + (usual - short) * topArms : usual + (long - usual) * topArms
}
/** How high the hem of a top is on the average body (m). */
export const hemline = ({ cut, topLong = 0, topRoom = 0, cover = COVER }) => {
  // A wide T-shirt is something to throw over: it comes down further, to the middle of the thigh at most.
  const usual = cut === 'tee' ? 0.855 - 0.05 * Math.max(0, topRoom) : cut === 'tank' ? 0.855 : cut === 'jumper' ? 0.862 : 0.838
  return topLong < 0 ? usual + (usual - cover) * topLong : usual + ((cut === 'tee' ? 0.7 : 0.8) - usual) * topLong
}
/** Whether a top leaves the waist free. */
export const cropped = (kit) => kit.cut !== 'none' && hemline(kit) > 0.985
/** What someone who stands still can take off, one after the other: [what it is called, the clothes that are left]. The underlayer stays on. */
export function layers(kit) {
  const out = []
  let left = kit
  for (const k of ['cut', 'fit']) if (left[k] !== 'none') {
    const [name, list] = CHOICES[k]
    left = { ...left, [k]: 'none' }
    out.push([k === 'fit' && !['shorts', 'skirt', 'leggings'].includes(kit.fit) ? 'Trousers' : list[kit[k]] || name, left])
  }
  return out
}
/** The waist of bottoms (m). Between the legs they always end at the same place, so the lower it is, the shorter is the seam from there up to
 * it. Under a top they go up no further than they have to, so that they can't come through that. */
export const waistline = (kit) => {
  const short = cropped(kit), { legWaist: v = 0 } = kit, usual = short ? BELT : 1.035
  if (kit.cut !== 'none' && !short) return Math.min(1.035, Math.max(0.93, hemline(kit) + 0.06 + 0.05 * Math.max(0, kit.topRoom || 0)))
  return v < 0 ? usual + (usual - 0.905) * v : usual + (Math.max(usual, short ? Math.min(1.1, hemline(kit) - 0.008) : 1.1) - usual) * v
}
/** Whether there is a shirt in the bottoms. */
export const tucked = (kit) => (kit.cut === 'none' || cropped(kit)) && kit.under === 'thermals' && thermals(kit).hem < waistline(kit) - 0.02
/** Whether choice `n` of `k` can be seen with the rest of what is worn. */
export function offers(k, kit, n) {
  const down = kit.cut === 'puffer' || kit.cut === 'vest', end = reach(kit)
  if (n === 'knees') return end > 0.6 && !hangs(kit)
  if (n === 'sides') return kit.fit === 'fitted'
  if (k === 'cuffs') return kit.fit === 'fitted' && !bare(kit)
  if (k === 'hem') return kit.fit === 'loose' || kit.fit === 'slim'
  if (gathered(kit) !== null && (k === 'legFlare' || k === 'legGather')) return k === 'legGather'
  if (kit.fit === 'fitted' && (k === 'legSoft' || (k === 'legFlare' && (bare(kit) || intoBoots(kit))))) return false
  if (kit.fit === 'leggings' && /^(weft|legRoom|legFlare|legSoft|legFolds)$/.test(k)) return false
  if (k === 'cloth') return kit.cut !== 'none' && !down
  if (k === 'pattern') return kit.cut !== 'none'
  if (k === 'weft' || k === 'legs') return kit.fit !== 'none'
  if (k === 'calves' || k === 'socks') return bare(kit)
  if (k === 'sockHold') return bare(kit) && kit.socks !== 'none' && (kit.fit !== 'none' || kit.under === 'thermals')
  if (k === 'strapCut' || k === 'beltCut') return strapped(kit)
  if (k === 'sockHigh') return bare(kit) && kit.socks !== 'none'
  if (k.startsWith('warm')) return bare(kit) && kit.calves === 'warmers'
  if (k.startsWith('lens')) return kit.eyewear !== 'none' || kit.head === 'visor'
  if (k === 'sewn' || k === 'legCrotch') return kit.fit === 'shorts'
  if (k === 'legGather') return kit.fit === 'shorts' && kit.sewn === 'gathered'
  if (k === 'sewnAt' || k === 'legPleats' || k === 'legPress') return kit.fit === 'shorts' && kit.sewn !== 'gathered'
  if (k === 'legFlare' && kit.fit === 'shorts') return false
  if (k === 'legWaist') return kit.fit !== 'none' && (kit.cut === 'none' || cropped(kit))
  if (k === 'topArms') return kit.cut !== 'vest' && kit.cut !== 'tank' && kit.cut !== 'none'
  if (k.startsWith('top')) return kit.cut !== 'none' && !(down && (k === 'topSoft' || k === 'topFolds'))
  if (/^leg[A-Z]/.test(k)) return kit.fit !== 'none'
  return true
}
// The places of the wardrobe: [title, choices, colours, where to look].
export const PLACES = {
  jacket: ['Top', ['cut', 'cloth', 'pattern', 'topPrint'], { jacket: 'Main', panel: 'Pattern', topInk: 'Print', trim: 'Edges' }, { at: 0.72, zoom: 1.75 }, 'top'],
  trousers: ['Bottoms', ['fit', 'cuffs', 'hem', 'sewn', 'sewnAt', 'weft', 'legs', 'legPrint'], { trousers: 'Main', stripe: 'Pattern', legInk: 'Print' }, { at: 0.36, zoom: 1.6, yaw: 0.9 }, 'legs'],
  socks: ['Socks', ['socks', 'sockHold', 'strapCut', 'beltCut', 'calves'], { sock: 'Socks', hoops: 'Stripes', straps: 'Straps', beltInk: 'Belt trim', warmers: 'Leg warmers' }, { at: 0.27, zoom: 1.9, yaw: 0.6 }, 'calf'],
  head: ['Head', ['head', 'eyewear', 'neck'], { helmet: 'Headwear', band: 'Band', goggles: 'Lens', scarf: 'Neck' }, { at: 0.9, zoom: 4 }, 'lens'],
  gear: ['Gear', ['hands', 'back'], { glove: 'Hands', boots: 'Boots', buckle: 'Buckles', pack: 'Pack' }, { at: 0.5, zoom: 1.1, yaw: 2.4 }],
  skis: ['Skis', ['planks', 'sheet'], { skis: 'Skis', tips: 'Pattern', poles: 'Poles' }, { at: 0.5, zoom: 0.86, yaw: 0.95 }],
}
// What hardly anyone skis in. The designer hides it until five taps on the light and five on its place, or until it is worn: the choices, and how far sliders
// go before that, as [least, most, what both ends are called].
const FANCY = ['satin', 'silk', 'denim', 'cord', 'mesh']
export const UNUSUAL = {
  jacket: { cut: ['tank', 'none'], cloth: FANCY, topLong: [-0.6, 1, 'shorter', 'longer'] },
  trousers: { fit: ['shorts', 'skirt', 'leggings', 'none'], weft: FANCY, legLong: [-0.4, 1, 'shorter', 'longer'] },
  socks: { sockHold: ['straps'], calves: ['warmers'], sockHigh: [-1, 0, 'ankle', 'knee'] },
}
const RARE = Object.assign({}, ...Object.values(UNUSUAL)), odd = (k, v) => (AMOUNT.includes(k) ? v < RARE[k][0] || v > RARE[k][1] : RARE[k].includes(v))
/** Whether choice or amount `v` of `k` is one of those. */
export const unusual = (k, v) => k in RARE && odd(k, v)
/** The places of which something unusual is worn. */
export const daring = (kit) => Object.keys(UNUSUAL).filter((p) => Object.keys(UNUSUAL[p]).some((k) => odd(k, kit[k])))
export const COLOURS = ['#fffaf2', '#c9d4da', '#6b7780', '#20262e', '#172b49', '#23456f', '#1c8fd0', '#1fa5b8', '#12b886', '#2f7d4a', '#395353', '#ffcf4f', '#ff9f1c', '#ea5a23', '#c42712', '#c2255c', '#ff8fb1', '#5f3dc4', '#6b4226', '#ece6dc']

export const OUTFITS = {
  classic: { name: 'Classic', jacket: '#ea5a23', panel: '#fffaf2', trim: '#c42712', trousers: '#23456f', boots: '#3f6289', buckle: '#ffbc2e', helmet: '#264468', band: '#ff5426', goggles: '#ffba38', glove: '#172b49', skis: '#ff4d22', tips: '#ffcf4f', poles: '#172b49', pack: '#395353', scarf: '#ffcf4f', skin: '#c98f6c' },
  glacier: { name: 'Glacier', jacket: '#1fa5b8', panel: '#eafcff', trim: '#0d5a78', trousers: '#20262e', boots: '#2e3a45', buckle: '#8ff0ff', helmet: '#f4f7f8', band: '#1fa5b8', goggles: '#5fd3ff', glove: '#20262e', skis: '#1c8fd0', tips: '#eafcff', poles: '#c9d4da', pack: '#22404e', scarf: '#ff7a59', skin: '#8a5a3c' },
  alpenrose: { name: 'Alpenrose', jacket: '#c2255c', panel: '#ffd8e4', trim: '#7d1138', trousers: '#ece6dc', boots: '#5b3850', buckle: '#ffd43b', helmet: '#2b2130', band: '#ff8fb1', goggles: '#c77dff', glove: '#2b2130', skis: '#e64980', tips: '#ffe066', poles: '#2b2130', pack: '#4a2f45', scarf: '#ffe066', skin: '#e3b08e' },
  retro: { name: 'Retro 86', jacket: '#ffd43b', panel: '#5f3dc4', trim: '#12b886', trousers: '#5f3dc4', boots: '#f03e3e', buckle: '#ffffff', helmet: '#12b886', band: '#ffd43b', goggles: '#ff6bd6', glove: '#f03e3e', skis: '#12b886', tips: '#ff6bd6', poles: '#ffd43b', pack: '#3b2a7a', scarf: '#ff6bd6', skin: '#6b4429' },
  spring: { name: 'Late spring', jacket: '#ff8fb1', panel: '#fffaf2', trim: '#c2255c', trousers: '#3f78b5', stripe: '#fffaf2', warmers: '#ffcf4f', boots: '#fffaf2', buckle: '#ff8fb1', helmet: '#ffcf4f', band: '#c2255c', goggles: '#ff7a59', glove: '#c2255c', skis: '#ffcf4f', tips: '#1fa5b8', poles: '#fffaf2', pack: '#1fa5b8', scarf: '#1fa5b8', skin: '#d3a087' },
}
const STYLES = { classic: {}, glacier: { pattern: 'yoke', legs: 'stripe', eyewear: 'wide', planks: 'race', sheet: 'chevrons' }, alpenrose: { cut: 'puffer', pattern: 'peaks', head: 'beanie', planks: 'powder' }, retro: { pattern: 'stripes', legs: 'stripe', head: 'headband', eyewear: 'shades', neck: 'gaiter', planks: 'twin', sheet: 'stripes' }, spring: { cut: 'tee', cloth: 'soft', pattern: 'stripes', fit: 'shorts', weft: 'denim', socks: 'tops', sockHigh: 0.55, legLong: -0.75, calves: 'warmers', head: 'headband', eyewear: 'shades', neck: 'none', hands: 'none', back: 'none', planks: 'twin', sheet: 'stripes', sleeves: 'bare', tights: 'bare' } }
/** All of the clothes of a ready-made outfit. */
export function ready(name) {
  const { name: _, skin, ...colours } = OUTFITS[name]
  return { ...Object.fromEntries(AMOUNT.map((k) => [k, 0])), ...Object.fromEntries(Object.entries(CHOICES).map(([k, [, list]]) => [k, Object.keys(list)[0]])), stripe: colours.panel, warmers: colours.scarf, sock: colours.panel, hoops: colours.jacket, straps: '#20262e', beltInk: '#fffaf2', base: '#30343d', leggings: '#20262e', baseTrim: '#30343d', baseInk: '#fffaf2', topInk: '#fffaf2', legInk: '#fffaf2', ...colours, ...STYLES[name] }
}
const KIT = ready('classic')
export const FRESH_FACE = { skin: '#d3a087', eyes: '#5b4030', lips: '', brows: 0.5, sheen: 0.6, pores: 0.5, rosy: 0.5, patchy: 0.5, freckles: 0.1, stubble: 0.4, hair: '#2e1f17', style: '' }

const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v), colour = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const pick = (from, names, check) => Object.fromEntries(names.filter((k) => Object.hasOwn(from, k)).map((k) => [k, check(k, from[k])]).filter(([, v]) => v !== undefined))

/** A design that is safe to use, or null when there is none. */
export function tidy(look) {
  if (!plain(look) || !['body', 'face', 'kit'].every((k) => plain(look[k]))) return null
  return {
    body: pick(look.body, SLIDERS, (k, v) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, ...range(k)) : undefined)),
    face: { ...FRESH_FACE, ...pick(look.face, Object.keys(FRESH_FACE), (k, v) => (k in AMOUNTS || k in COMPLEXION ? (typeof v === 'number' && Number.isFinite(v) ? clamp(v) : undefined) : k === 'style' ? (v === '' || Object.hasOwn(HAIR, v) ? v : undefined) : colour(v) || (k === 'lips' && v === '') ? v : undefined)) },
    kit: { ...KIT, ...pick(look.kit, Object.keys(KIT), (k, v) => ((AMOUNT.includes(k) ? typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1 : k in CHOICES ? typeof v === 'string' && Object.hasOwn(CHOICES[k][1], v) : colour(v)) ? v : undefined)) },
  }
}
/** Someone to start from, in a ready-made outfit. */
export const start = (outfit) => ({ body: {}, face: { ...FRESH_FACE, skin: OUTFITS[outfit].skin }, kit: ready(outfit) })

/** Another outfit by chance, with colours that go together: it takes those of two that somebody chose. `open` are the places where it may be unusual. */
export function surprise(rnd = Math.random, open = Object.keys(UNUSUAL)) {
  const shut = Object.keys(UNUSUAL).filter((p) => !open.includes(p)).flatMap((p) => Object.keys(UNUSUAL[p]))
  const any = (list) => list[Math.floor(rnd() * list.length)], names = Object.keys(OUTFITS).filter((n) => daring(ready(n)).every((p) => open.includes(p))), out = ready(any(names)), other = ready(any(names))
  for (const k of ['cut', 'cloth', 'pattern', 'fit', 'hem', 'sewn', 'sewnAt', 'socks', 'calves', 'weft', 'legs', 'head', 'eyewear', 'neck', 'hands', 'planks', 'sheet']) out[k] = any(Object.keys(CHOICES[k][1]).filter((n) => n !== 'none' && !(shut.includes(k) && odd(k, n)))) || 'none'
  // Bare legs and arms go with shorts and a skirt, now and then.
  const warm = hangs(out) || out.cut === 'tee' || out.cut === 'tank'
  Object.assign(out, { tights: warm && rnd() < 0.6 ? 'bare' : 'long', sleeves: out.cut === 'tee' || out.cut === 'tank' ? 'bare' : 'long', topRoom: rnd() - 0.4, legRoom: rnd() - 0.4, sockHigh: shut.includes('sockHigh') ? -rnd() : rnd() * 2 - 1, warmFluff: rnd(), lensMirror: rnd() * 2 - 1 })
  // Now and then something is printed, and then there is no other pattern.
  const print = () => any(Object.keys(PRINTS).slice(1))
  if (rnd() < 0.25) out.topPrint = print(), out.pattern = 'plain'
  if (rnd() < 0.2) out.legPrint = print(), out.legs = 'plain'
  if (!offers('legs', out, out.legs)) out.legs = 'plain'
  const [main, second, third] = [any(COLOURS), any(COLOURS), any(COLOURS)]
  return { ...out, jacket: main, panel: second === main ? '#fffaf2' : second, stripe: second, trousers: rnd() < 0.5 ? other.trousers : third, helmet: other.helmet, band: main, skis: second, tips: third, glove: other.glove, scarf: third, warmers: second, sock: rnd() < 0.5 ? '#fffaf2' : third, hoops: main }
}
