// What a player looks like, as plain data: { body, face, kit }. Only what differs from the usual is kept.
// It is checked here before anything is made from it, because it may come from an older or a damaged save.
import { clamp } from './math.js'

// The sliders of the body, one part at a time: [title, { setting: label }, where to look: how high (1 is the top of the head), how close, from which side].
export const AREAS = {
  body: ['Build', { frame: 'Frame', height: 'Height', age: 'Age', fat: 'Body fat', fatAt: 'Fat sits', muscle: 'Muscle', viscosity: 'Fat firmness', skin: 'Skin' }],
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
export const SLIDERS = [...Object.values(AREAS), ...Object.values(FACE).map((f) => ['', f])].flatMap(([, list]) => Object.keys(list))

export const HAIR = { none: 'None', short: 'Short', bob: 'Bob', long: 'Long', ponytail: 'Ponytail', bun: 'Bun' }
export const AMOUNTS = { brows: 'Eyebrows', freckles: 'Freckles', stubble: 'Stubble' }
export const SWATCHES = {
  skin: ['Skin', ['#f0cdb4', '#d3a087', '#c4937a', '#94664f', '#6a4534', '#452d23']],
  hair: ['Hair colour', ['#17120f', '#2e1f17', '#6b4226', '#a8763e', '#d9b77a', '#b9b4ae', '#9c3a1c', '#c2255c', '#3f6fd0']],
  eyes: ['Eyes', ['#2f1f17', '#5b4030', '#7d5a2c', '#5f6340', '#526a7e', '#7d868c']],
  lips: ['Lipstick', ['', '#b5615c', '#a3423f', '#9c1626', '#c23a63', '#d9808a']],
}

// The clothes and the gear: what there is to choose from, and which colours each part has.
export const CHOICES = {
  cut: ['Jacket', { shell: 'Shell', puffer: 'Down jacket', vest: 'Down vest', none: 'No jacket' }],
  cloth: ['Fabric', { shell: 'Hardshell', soft: 'Softshell', satin: 'Satin', wool: 'Wool' }],
  pattern: ['Pattern', { band: 'Chest band', plain: 'Plain', yoke: 'Shoulders', stripes: 'Stripes', sash: 'Sash', peaks: 'Peaks', halves: 'Halves' }],
  fit: ['Trousers', { loose: 'Loose', slim: 'Slim', none: 'No trousers' }],
  weft: ['Fabric', { shell: 'Hardshell', soft: 'Softshell', denim: 'Denim', cord: 'Corduroy' }],
  legs: ['Pattern', { plain: 'Plain', stripe: 'Side stripe', knees: 'Knee panels' }],
  head: ['Headwear', { helmet: 'Helmet', visor: 'Visor helmet', beanie: 'Bobble hat', headband: 'Headband', none: 'Bare head' }],
  eyewear: ['Eyes', { goggles: 'Goggles', wide: 'Wide lens', shades: 'Sunglasses', none: 'Nothing' }],
  neck: ['Neck', { scarf: 'Scarf', gaiter: 'Neck warmer', none: 'Nothing' }],
  hands: ['Hands', { gloves: 'Gloves', mittens: 'Mittens', none: 'Bare hands' }],
  back: ['Back', { pack: 'Day pack', airbag: 'Airbag pack', none: 'Nothing' }],
  planks: ['Skis', { piste: 'Piste', race: 'Race', powder: 'Powder', twin: 'Twin tip' }],
  sheet: ['Top sheet', { tips: 'Colour tips', stripes: 'Stripes', chevrons: 'Chevrons', plain: 'Plain' }],
  under: ['Underlayers', { thermals: 'Thermals', swim: 'Bikini' }],
}
// The places of the wardrobe: [title, choices, colours, where to look].
export const PLACES = {
  jacket: ['Jacket', ['cut', 'cloth', 'pattern'], { jacket: 'Main', panel: 'Pattern', trim: 'Zip and edges' }, { at: 0.72, zoom: 1.75 }],
  trousers: ['Trousers', ['fit', 'weft', 'legs'], { trousers: 'Main', stripe: 'Pattern' }, { at: 0.36, zoom: 1.6, yaw: 0.9 }],
  head: ['Head', ['head', 'eyewear', 'neck'], { helmet: 'Headwear', band: 'Band', goggles: 'Lens', scarf: 'Neck' }, { at: 0.9, zoom: 4 }],
  gear: ['Gear', ['hands', 'back'], { glove: 'Hands', boots: 'Boots', buckle: 'Buckles', pack: 'Pack' }, { at: 0.5, zoom: 1.1, yaw: 2.4 }],
  skis: ['Skis', ['planks', 'sheet'], { skis: 'Skis', tips: 'Pattern', poles: 'Poles' }, { at: 0.5, zoom: 0.86, yaw: 0.95 }],
}
export const COLOURS = ['#fffaf2', '#c9d4da', '#6b7780', '#20262e', '#172b49', '#23456f', '#1c8fd0', '#1fa5b8', '#12b886', '#2f7d4a', '#395353', '#ffcf4f', '#ff9f1c', '#ea5a23', '#c42712', '#c2255c', '#ff8fb1', '#5f3dc4', '#6b4226', '#ece6dc']

export const OUTFITS = {
  classic: { name: 'Classic', jacket: '#ea5a23', panel: '#fffaf2', trim: '#c42712', trousers: '#23456f', boots: '#3f6289', buckle: '#ffbc2e', helmet: '#264468', band: '#ff5426', goggles: '#ffba38', glove: '#172b49', skis: '#ff4d22', tips: '#ffcf4f', poles: '#172b49', pack: '#395353', scarf: '#ffcf4f', skin: '#c98f6c' },
  glacier: { name: 'Glacier', jacket: '#1fa5b8', panel: '#eafcff', trim: '#0d5a78', trousers: '#20262e', boots: '#2e3a45', buckle: '#8ff0ff', helmet: '#f4f7f8', band: '#1fa5b8', goggles: '#5fd3ff', glove: '#20262e', skis: '#1c8fd0', tips: '#eafcff', poles: '#c9d4da', pack: '#22404e', scarf: '#ff7a59', skin: '#8a5a3c' },
  alpenrose: { name: 'Alpenrose', jacket: '#c2255c', panel: '#ffd8e4', trim: '#7d1138', trousers: '#ece6dc', boots: '#5b3850', buckle: '#ffd43b', helmet: '#2b2130', band: '#ff8fb1', goggles: '#c77dff', glove: '#2b2130', skis: '#e64980', tips: '#ffe066', poles: '#2b2130', pack: '#4a2f45', scarf: '#ffe066', skin: '#e3b08e' },
  retro: { name: 'Retro 86', jacket: '#ffd43b', panel: '#5f3dc4', trim: '#12b886', trousers: '#5f3dc4', boots: '#f03e3e', buckle: '#ffffff', helmet: '#12b886', band: '#ffd43b', goggles: '#ff6bd6', glove: '#f03e3e', skis: '#12b886', tips: '#ff6bd6', poles: '#ffd43b', pack: '#3b2a7a', scarf: '#ff6bd6', skin: '#6b4429' },
}
const STYLES = { classic: {}, glacier: { pattern: 'yoke', legs: 'stripe', eyewear: 'wide', planks: 'race', sheet: 'chevrons' }, alpenrose: { cut: 'puffer', pattern: 'peaks', head: 'beanie', planks: 'powder' }, retro: { pattern: 'stripes', legs: 'stripe', head: 'headband', eyewear: 'shades', neck: 'gaiter', planks: 'twin', sheet: 'stripes' } }
/** All of the clothes of a ready-made outfit. */
export function ready(name) {
  const { name: _, skin, ...colours } = OUTFITS[name]
  return { ...Object.fromEntries(Object.entries(CHOICES).map(([k, [, list]]) => [k, Object.keys(list)[0]])), stripe: colours.panel, base: '#30343d', leggings: '#20262e', ...colours, ...STYLES[name] }
}
const KIT = ready('classic')
export const FRESH_FACE = { skin: '#d3a087', eyes: '#5b4030', lips: '', brows: 0.5, freckles: 0.1, stubble: 0.4, hair: '#2e1f17', style: '' }

const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v), colour = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const pick = (from, names, check) => Object.fromEntries(names.filter((k) => Object.hasOwn(from, k)).map((k) => [k, check(k, from[k])]).filter(([, v]) => v !== undefined))

/** A design that is safe to use, or null when there is none. */
export function tidy(look) {
  if (!plain(look) || !['body', 'face', 'kit'].every((k) => plain(look[k]))) return null
  return {
    body: pick(look.body, SLIDERS, (k, v) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, ...range(k)) : undefined)),
    face: { ...FRESH_FACE, ...pick(look.face, Object.keys(FRESH_FACE), (k, v) => (k in AMOUNTS ? (typeof v === 'number' && Number.isFinite(v) ? clamp(v) : undefined) : k === 'style' ? (v === '' || Object.hasOwn(HAIR, v) ? v : undefined) : colour(v) || (k === 'lips' && v === '') ? v : undefined)) },
    kit: { ...KIT, ...pick(look.kit, Object.keys(KIT), (k, v) => ((k in CHOICES ? typeof v === 'string' && Object.hasOwn(CHOICES[k][1], v) : colour(v)) ? v : undefined)) },
  }
}
/** Someone to start from, in a ready-made outfit. */
export const start = (outfit) => ({ body: {}, face: { ...FRESH_FACE, skin: OUTFITS[outfit].skin }, kit: ready(outfit) })

/** Another outfit by chance, with colours that go together: it takes those of two that somebody chose. */
export function surprise(rnd = Math.random) {
  const any = (list) => list[Math.floor(rnd() * list.length)], names = Object.keys(OUTFITS), out = ready(any(names)), other = ready(any(names))
  for (const k of ['cut', 'cloth', 'pattern', 'fit', 'weft', 'legs', 'head', 'eyewear', 'neck', 'hands', 'planks', 'sheet']) out[k] = any(Object.keys(CHOICES[k][1]).filter((n) => n !== 'none'))
  const [main, second, third] = [any(COLOURS), any(COLOURS), any(COLOURS)]
  return { ...out, jacket: main, panel: second === main ? '#fffaf2' : second, stripe: second, trousers: rnd() < 0.5 ? other.trousers : third, helmet: other.helmet, band: main, skis: second, tips: third, glove: other.glove, scarf: third }
}
