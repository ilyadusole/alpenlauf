// Small drawings of the clothes and the gear for the buttons of the designer, in the colours that are picked.
import { ready } from './look.js'

const svg = (inside, box = '0 0 64 64') => `<svg viewBox="${box}" aria-hidden="true">${inside}</svg>`
const shape = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`
const line = (d, colour, w = 2) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
let made = 0 // every clip needs a name of its own
const within = (d, inside) => `<clipPath id="cut${++made}"><path d="${d}"/></clipPath><g clip-path="url(#cut${made})">${inside}</g>`
const SHADE = '#0f2a4326', LIGHT = '#ffffff40', NOTHING = line('M20 20 44 44M44 20 20 44', '#46627b', 3)

const BODY = 'M23 9h18l7 5v41q-16 4-32 0V14z', SLEEVES = 'M16 14 8 21 4 46l8 3 6-20zM48 14l8 7 4 25-8 3-6-20z'
const PATTERN = {
  band: (c) => `<path d="M0 24h64v9H0z" fill="${c}"/>`,
  plain: () => '',
  yoke: (c) => `<path d="M0 0h64v22q-32 5-64 0z" fill="${c}"/>`,
  stripes: (c, t) => `<path d="M0 21h64v5H0zM0 35h64v5H0z" fill="${c}"/><path d="M0 28h64v4H0z" fill="${t}"/>`,
  sash: (c) => `<path d="M0 44 64 6v14L0 58z" fill="${c}"/>`,
  peaks: (c) => `<path d="M0 36l9-9 7 6 9-12 9 11 7-7 10 10 13-9v9l-13 6-10-8-7 7-9-10-9 10-7-5-9 7z" fill="${c}"/>`,
  halves: (c) => `<path d="M32 0h32v64H32z" fill="${c}"/>`,
}
function jacket(k) {
  if (k.cut === 'none') return svg(NOTHING)
  const all = k.cut === 'vest' ? BODY : BODY + SLEEVES, down = k.cut !== 'shell'
  return svg(within(all, `<path d="M0 0h64v64H0z" fill="${k.jacket}"/>${PATTERN[k.pattern](k.panel, k.trim)}
    ${down ? line('M2 19q30 5 60 0M2 27q30 5 60 0M2 35q30 5 60 0M2 43q30 5 60 0M2 51q30 5 60 0', SHADE, 2) : ''}
    ${shape('M48 14v44H37q8-20 4-49z', SHADE)}`) + line('M32 10v46', k.trim, 2.5) + shape('M22 9q10 8 20 0l1 4q-11 8-22 0z', k.trim))
}
const FABRIC = {
  shell: () => line('M8 50 50 8M20 58 58 20', LIGHT, 3), down: () => '',
  soft: () => line('M10 18h44M10 28h44M10 38h44M10 48h44', SHADE, 1),
  satin: () => shape('M6 40Q26 20 58 26v10Q30 30 6 52z', '#ffffff80'),
  wool: () => line('M8 16l6 5 6-5 6 5 6-5 6 5 6-5 6 5 6-5M8 27l6 5 6-5 6 5 6-5 6 5 6-5 6 5 6-5M8 38l6 5 6-5 6 5 6-5 6 5 6-5 6 5 6-5M8 49l6 5 6-5 6 5 6-5 6 5 6-5 6 5 6-5', SHADE, 2.5),
  denim: () => line('M6 22 22 6M6 34 34 6M6 46 46 6M6 58 58 6M18 58 58 18M30 58 58 30M42 58 58 42', LIGHT, 1.5),
  cord: () => line('M12 6v52M19 6v52M26 6v52M33 6v52M40 6v52M47 6v52M54 6v52', SHADE, 3),
}
const fabric = (name, colour) => svg(within('M10 8q22-5 44 0 5 24 0 48-22 5-44 0-5-24 0-48z', `<path d="M0 0h64v64H0z" fill="${colour}"/>${FABRIC[name]()}`))
function trousers(k) {
  if (k.fit === 'none') return svg(NOTHING)
  const d = k.fit === 'slim' ? 'M20 6h24l3 52h-9l-6-34-6 34h-9z' : 'M19 6h26l7 52H36l-4-32-4 32H12z'
  return svg(within(d, `<path d="M0 0h64v64H0z" fill="${k.trousers}"/>${k.legs === 'stripe' ? `<path d="M10 0h13l-6 64H4zM54 0H41l6 64h13z" fill="${k.stripe}"/>` : ''}${k.legs === 'knees' ? `<path d="M8 32h20v10H8zM36 32h20v10H36z" fill="${k.stripe}"/>` : ''}${shape('M32 6h20v54H40z', SHADE)}`) + line('M20 9h24', SHADE, 3))
}
const DOME = 'M9 38Q8 12 32 10t23 28q-1 6-6 7H15q-5-1-6-7z'
const HEADS = {
  helmet: (k) => shape(DOME, k.helmet) + within(DOME, line('M4 30q28-9 56 0', k.band, 5) + shape('M40 8q18 14 12 40h12V8z', SHADE)) + shape('M20 20l5-4M39 16l5 4', 'none', `stroke="${SHADE}" stroke-width="3"`),
  visor: (k) => HEADS.helmet(k) + shape('M14 33h36q3 14-6 19H20q-9-5-6-19z', k.goggles) + shape('M18 36h12l-6 14q-7-4-6-14z', LIGHT),
  beanie: (k) => shape('M12 40Q12 14 32 14t20 26z', k.helmet) + shape('M9 38h46v11H9z', k.band) + `<circle cx="32" cy="11" r="7" fill="${k.band}"/>` + line('M16 40v7M24 40v7M32 40v7M40 40v7M48 40v7', SHADE, 2),
  headband: (k) => shape('M8 26q24-10 48 0v13q-24-9-48 0z', k.helmet) + line('M8 32q24-9 48 0', k.band, 4),
}
const EYES = {
  goggles: (k) => line('M2 30h60', k.band, 7) + shape('M12 20h40q6 0 6 12t-8 14H40q-5 0-8-5-3 5-8 5H14Q6 44 6 32t6-12z', '#1d2430') + shape('M14 24h36q4 0 4 8t-5 10H41q-5 0-9-7-4 7-9 7h-8q-5-2-5-10t4-8z', k.goggles) + shape('M16 26h12l-8 14q-6-1-6-8t2-6z', LIGHT),
  wide: (k) => line('M2 30h60', k.band, 7) + shape('M8 18h48q4 14-3 28H11Q4 32 8 18z', k.goggles) + shape('M12 21h16L18 43h-5q-4-11-1-22z', LIGHT),
  shades: (k) => shape('M6 24h23l-2 14q-9 6-16 0zM35 24h23l-5 14q-7 6-16 0z', k.goggles) + line('M5 24h54', '#1d2430', 3),
}
const NECKS = {
  scarf: (k) => shape('M10 18q22 14 44 0l2 14q-24 14-48 0z', k.scarf) + shape('M36 34l12-3 6 26-12 2z', k.scarf) + shape('M36 34l12-3 1 6-12 3z', SHADE) + line('M14 25q18 10 36 0', SHADE),
  gaiter: (k) => shape('M14 14q18 8 36 0l3 34q-21 12-42 0z', k.scarf) + line('M14 26q18 8 36 0M13 38q19 9 38 0', SHADE),
}
const HANDS = {
  gloves: (k) => shape('M20 58V38l-9-10 5-4 8 7V12q0-4 3.5-4T31 12v14-17q0-4 3.5-4T38 9v17-14q0-4 3.5-4T45 12v18-11q0-3 3-3t3 3v24q0 8-5 15z', k.glove) + shape('M19 48h28v7H19z', LIGHT),
  mittens: (k) => shape('M20 58V40L9 30q-2-5 4-6 5 2 9 8V20Q23 7 35 7t13 13v24l-4 14z', k.glove) + shape('M19 48h27v7H19z', LIGHT),
}
const PACKS = {
  pack: (k) => shape('M16 20Q18 6 32 6t16 14v30q0 8-8 8H24q-8 0-8-8z', k.pack) + shape('M20 34h24v18H20z', SHADE) + line('M25 12v18M39 12v18', k.buckle, 2.5),
  airbag: (k) => shape('M14 16Q16 6 32 6t18 10v34q0 8-8 8H22q-8 0-8-8z', k.pack) + shape('M18 13q14-8 28 0v12q-14-6-28 0z', k.buckle) + line('M24 32v22M40 32v22', SHADE, 3),
}
const PLANKS = { piste: [5, 6.5, 0], race: [4, 5, 0], powder: [7.5, 9, 0], twin: [6, 7.5, 1] }
function skis(k) {
  const [w, t, twin] = PLANKS[k.planks], one = (x) => {
    const d = `M${x - w} 14q0-10 ${w + (t - w) / 2}-11 ${w - (t - w) / 2} 1 ${w} 11l-1 18 1 18q0 ${twin ? '10-' : '3-'}${w} ${twin ? 11 : 11}t-${w}-11l1-18z`
    return within(d, `<path d="M0 0h64v64H0z" fill="${k.skis}"/>${{ tips: `<path d="M0 0h64v16H0zM0 52h64v12H0z" fill="${k.tips}"/>`, stripes: `<path d="M${x - 1.5} 0h3v64h-3z" fill="${k.tips}"/>`, chevrons: line(`M${x - 9} 24l9-7 9 7M${x - 9} 16l9-7 9 7M${x - 9} 56l9-7 9 7`, k.tips, 3.5), plain: '' }[k.sheet]}`) + shape(`M${x - w * 0.7} 30h${w * 1.4}v9h-${w * 1.4}z`, '#1d2430')
  }
  return svg(one(20) + one(44))
}
const UNDER = {
  thermals: (k) => shape('M24 8h16l5 3 8 20-5 2-6-12v14H22V21l-6 12-5-2 8-20z', k.base) + shape('M22 37h20l2 22h-8l-4-14-4 14h-8z', k.leggings),
  swim: (k) => shape('M19 16q6 0 12 8-6 5-14 2zM45 16q-6 0-12 8 6 5 14 2zM16 42h32q-5 10-16 14-11-4-16-14z', k.base),
}
const DRAW = {
  cut: jacket, pattern: jacket, cloth: (k) => fabric(k.cloth, k.jacket),
  fit: trousers, legs: trousers, weft: (k) => fabric(k.weft, k.trousers),
  planks: skis, sheet: skis,
}
const PARTS = { head: HEADS, eyewear: EYES, neck: NECKS, hands: HANDS, back: PACKS, under: UNDER }

/** What `kit` would look like with this choice made. */
export function sketch(choice, name, kit) {
  const k = { ...kit, [choice]: name }
  // A pattern is shown on a jacket even when none is worn.
  if (choice === 'pattern' && k.cut === 'none') k.cut = 'shell'
  if (choice === 'legs' && k.fit === 'none') k.fit = 'loose'
  return DRAW[choice] ? DRAW[choice](k) : svg(PARTS[choice][name] ? PARTS[choice][name](k) : NOTHING)
}
/** Somebody in all of it, for the ready-made outfits. */
export function outfit(name) {
  const k = ready(name), put = (s, x, y, w) => s.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${w}" `)
  return svg(put(trousers(k), 14, 49, 36) + put(jacket(k), 7, 16, 50) + put(svg(HEADS[k.head](k)), 20, 0, 24) + put(svg((EYES[k.eyewear] || (() => ''))(k)), 24, 8, 16), '0 0 64 88')
}
