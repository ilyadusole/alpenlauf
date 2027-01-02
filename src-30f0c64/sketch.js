// Small drawings of the clothes and the gear for the buttons of the designer, in the colours that are picked.
import { ready, reach, sleeve, hemline } from './look.js'

const svg = (inside, box = '0 0 64 64') => `<svg viewBox="${box}" aria-hidden="true">${inside.replace(/\n\s*/g, '')}</svg>`
const shape = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`
const line = (d, colour, w = 2) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
let made = 0 // every clip needs a name of its own
const within = (d, inside) => `<clipPath id="cut${++made}"><path d="${d}"/></clipPath><g clip-path="url(#cut${made})">${inside}</g>`
const SHADE = '#0f2a4326', LIGHT = '#ffffff40', NOTHING = line('M20 20 44 44M44 20 20 44', '#46627b', 3)

const SLEEVES = 'M16 14 8 21 4 46l8 3 6-20zM48 14l8 7 4 25-8 3-6-20z'
const PATTERN = {
  band: (c) => `<path d="M0 24h64v9H0z" fill="${c}"/>`,
  plain: () => '',
  yoke: (c) => `<path d="M0 0h64v22q-32 5-64 0z" fill="${c}"/>`,
  stripes: (c, t) => `<path d="M0 21h64v5H0zM0 35h64v5H0z" fill="${c}"/><path d="M0 28h64v4H0z" fill="${t}"/>`,
  sash: (c) => `<path d="M0 44 64 6v14L0 58z" fill="${c}"/>`,
  peaks: (c) => `<path d="M0 36l9-9 7 6 9-12 9 11 7-7 10 10 13-9v9l-13 6-10-8-7 7-9-10-9 10-7-5-9 7z" fill="${c}"/>`,
  halves: (c) => `<path d="M32 0h32v64H32z" fill="${c}"/>`,
  check: (c) => `<path d="M10 0h6v64h-6zM26 0h6v64h-6zM42 0h6v64h-6zM58 0h6v64h-6zM0 8h64v6H0zM0 24h64v6H0zM0 40h64v6H0z" fill="${c}" opacity=".55"/>`,
}
const SLEEVE = (far) => { const t = 7 + 26 * Math.min(1, far * 1.05); return `M16 14 8 21 ${(8 - t * 0.14).toFixed(1)} ${(16 + t).toFixed(1)}l8 3 ${(6 - t * 0.02).toFixed(1)}-20zM48 14l8 7 ${(t * 0.14).toFixed(1)} ${(t - 5).toFixed(1)}-8 3-6-20z` }
function jacket(k) {
  if (k.cut === 'tank') return svg(within('M19 8h6q7 14 14 0h6l3 16v32q-16 4-32 0V24z', `<path d="M0 0h64v64H0z" fill="${k.jacket}"/>` + PATTERN[k.pattern](k.panel, k.trim)))
  if (k.cut === 'none') return svg(NOTHING)
  const low = 55 + (0.85 - hemline(k)) * 60, down = k.cut === 'puffer' || k.cut === 'vest', knit = k.cut === 'jumper', light = k.cut === 'tee', wide = 2 * (k.topRoom || 0), body = `M23 9h18l7 5 ${wide.toFixed(1)} ${(low - 14).toFixed(1)}q-${16 + wide} 4-${32 + 2 * wide} 0L16 14z`, all = k.cut === 'vest' ? body : body + (sleeve(k) > 0.9 ? SLEEVES : SLEEVE(sleeve(k)))
  return svg(within(all, `<path d="M0 0h64v64H0z" fill="${k.jacket}"/>${PATTERN[k.pattern](k.panel, k.trim)}
    ${down ? line('M2 19q30 5 60 0M2 27q30 5 60 0M2 35q30 5 60 0M2 43q30 5 60 0M2 51q30 5 60 0', SHADE, 2) : ''}
    ${knit ? line(`M14 ${low - 3}h36`, k.trim, 5) : ''}
    ${shape('M48 14v44H37q8-20 4-49z', SHADE)}`) + (knit || light ? '' : line('M32 10v46', k.trim, 2.5)) + (light ? line('M23 9q9 8 18 0', k.trim, 3) : shape('M22 9q10 8 20 0l1 4q-11 8-22 0z', k.trim)))
}
const FABRIC = {
  shell: () => line('M8 50 50 8M20 58 58 20', LIGHT, 3), down: () => '',
  soft: () => line('M10 18h44M10 28h44M10 38h44M10 48h44', SHADE, 1),
  satin: () => shape('M6 40Q26 20 58 26v10Q30 30 6 52z', '#ffffff80'),
  silk: () => shape('M6 34Q26 14 58 20v6Q30 26 6 44z', '#ffffff80') + shape('M6 52Q30 34 58 38v4Q34 42 10 58z', '#ffffff50'),
  wool: () => line('M8 16l6 5 6-5 6 5 6-5 6 5 6-5 6 5 6-5M8 27l6 5 6-5 6 5 6-5 6 5 6-5 6 5 6-5M8 38l6 5 6-5 6 5 6-5 6 5 6-5 6 5 6-5M8 49l6 5 6-5 6 5 6-5 6 5 6-5 6 5 6-5', SHADE, 2.5),
  denim: () => line('M6 22 22 6M6 34 34 6M6 46 46 6M6 58 58 6M18 58 58 18M30 58 58 30M42 58 58 42', LIGHT, 1.5),
  mesh: () => line('M14 14h.1M24 14h.1M34 14h.1M44 14h.1M19 23h.1M29 23h.1M39 23h.1M14 32h.1M24 32h.1M34 32h.1M44 32h.1M19 41h.1M29 41h.1M39 41h.1M14 50h.1M24 50h.1M34 50h.1M44 50h.1', SHADE, 4.5),
  ripstop: () => line('M18 4v56M30 4v56M42 4v56M6 18h52M6 30h52M6 42h52', LIGHT, 1.2),
  cord: () => line('M12 6v52M19 6v52M26 6v52M33 6v52M40 6v52M47 6v52M54 6v52', SHADE, 3),
}
// The patterns that are printed on underlayers.
const PRINT = {
  plain: () => '', stripes: (c) => line('M16 4v56M28 4v56M40 4v56M52 4v56', c, 5), hoops: (c) => line('M6 14h52M6 27h52M6 40h52M6 53h52', c, 5), pinstripe: (c) => line('M16 4v56M24 4v56M32 4v56M40 4v56M48 4v56', c, 1.2),
  spots: (c) => line('M16 15h.1M32 15h.1M48 15h.1M24 26h.1M40 26h.1M16 37h.1M32 37h.1M48 37h.1M24 48h.1M40 48h.1', c, 6),
  gingham: (c) => line('M16 4v56M30 4v56M44 4v56M6 14h52M6 28h52M6 42h52M6 56h52', c + '80', 7), tartan: (c) => line('M20 4v56M42 4v56M6 20h52M6 42h52', c + '99', 8) + line('M31 4v56M6 31h52', SHADE, 3),
  zigzag: (c) => line('M6 18l8-7 8 7 8-7 8 7 8-7 8 7 8-7M6 32l8-7 8 7 8-7 8 7 8-7 8 7 8-7M6 46l8-7 8 7 8-7 8 7 8-7 8 7 8-7', c, 4),
  flowers: (c) => [[20, 18], [42, 26], [22, 42], [44, 48]].map(([x, y]) => line([0, 72, 144, 216, 288].map((a) => `M${(x + 4.5 * Math.sin(a / 57.3)).toFixed(1)} ${(y - 4.5 * Math.cos(a / 57.3)).toFixed(1)}h.1`).join(''), c, 6)).join(''),
}
const fabric = (name, colour, list = FABRIC, ink) => svg(within('M10 8q22-5 44 0 5 24 0 48-22 5-44 0-5-24 0-48z', `<path d="M0 0h64v64H0z" fill="${colour}"/>${list[name](ink)}`))
const LEGS = (k) => {
  if (k.fit === 'none') return ''
  const y = 8 + 52 * Math.min(1, reach(k) * 1.15), t = (y - 6) / 52, wide = 3 * (k.legRoom || 0) + 3 * (k.legFlare || 0) * t, out = (k.fit === 'leggings' ? 1 : k.fit === 'slim' ? 3 : k.fit === 'fitted' ? 1 : 7) * t + wide, gap = Math.max(1.5, 4 * t - wide * 0.5), n = (v) => v.toFixed(1)
  if (k.fit === 'skirt') return `M20 6h24l${n(8 + 4 * wide)} ${n(y - 6)}q-${n(20 + 4 * wide)} 5-${n(40 + 8 * wide)} 0z`
  return `M20 6h24L${n(44 + out)} ${n(y)}H${n(32 + gap)}L32 ${n(Math.min(y - 2, 26))} ${n(32 - gap)} ${n(y)}H${n(20 - out)}z`
}
const WARMERS = (k) => within('M17 40h11l1 20H15zM36 40h11l2 20H35z', `<path d="M0 0h64v64H0z" fill="${k.warmers}"/>` + line('M10 45h44M10 50h44M10 55h44', SHADE, 2))
function trousers(k) {
  const d = LEGS(k), warm = k.calves === 'warmers' && reach(k) < 0.6 ? WARMERS(k) : ''
  if (!d) return svg(warm || NOTHING)
  return svg(within(d, `<path d="M0 0h64v64H0z" fill="${k.trousers}"/>${k.legs === 'check' ? PATTERN.check(k.stripe) : ''}${k.legs === 'stripe' ? `<path d="M10 0h13l-6 64H4zM54 0H41l6 64h13z" fill="${k.stripe}"/>` : ''}${k.legs === 'sides' ? `<path d="M8 0h15q-5 20-3 36t-5 28H0zM56 0H41q5 20 3 36t5 28h15z" fill="${k.stripe}"/>` : ''}${k.legs === 'knees' ? `<path d="M8 32h20v10H8zM36 32h20v10H36z" fill="${k.stripe}"/>` : ''}${k.fit === 'skirt' ? line('M27 8l-5 54M37 8l5 54M32 8v54', SHADE, 2) : shape('M32 6h20v54H40z', SHADE)}`) + line('M20 9h24', SHADE, 3) + warm)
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
  long: (k) => shape(SLEEVE(1) + 'M24 9h16l8 5v41q-16 4-32 0V14z', k.base) + line('M24 9q8 8 16 0', SHADE, 3),
  short: (k) => shape(SLEEVE(0.25) + 'M24 9h16l8 5v41q-16 4-32 0V14z', k.base) + line('M24 9q8 8 16 0', SHADE, 3),
  bare: (k) => shape('M19 9h7q6 9 12 0h7l3 14v32q-16 4-32 0V23z', k.base),
  suit: (k) => shape('M19 7h5q8 13 16 0h5l2 17-2 12 6 9q-13 2-15 14h-8Q26 47 13 45l6-9-2-12z', k.base),
  swim: (k) => shape('M19 16q6 0 12 8-6 5-14 2zM45 16q-6 0-12 8 6 5 14 2zM16 42h32q-5 10-16 14-11-4-16-14z', k.base),
}
const TIGHTS = { long: 0.87, knee: 0.52, bare: 0.16 }
const TIE = (kind, k) => svg(kind === 'none' ? NOTHING : kind === 'ring' ? line('M4 32h16M44 32h16', k.base, 5) + '<circle cx="32" cy="32" r="11" fill="none" stroke="#9aa6b2" stroke-width="5"/>'
  : line('M4 30h56', k.base, 5) + line(kind === 'bow' ? 'M32 30q-18-16-20-2t20 2q18-16 20-2t-20 2M32 30l-8 18M32 30l8 18' : 'M32 30q-6 14-10 28M32 30q6 14 9 28', k.baseTrim, 4))
// The upper edge of shorts from close by.
const WAIST = (colour, sewn, at) => {
  const places = sewn === 'gathered' ? [12, 17, 22, 27, 32, 37, 42, 47, 52] : at === 'front' ? [20, 27, 37, 44] : [11, 17, 24, 32, 40, 47, 53]
  return svg(shape('M8 12h48l4 44H4z', colour) + line('M8 20h48', SHADE, 2) + line(places.map((x) => { const y = sewn === 'gathered' ? 30 + ((x * 7) % 12) : 52, w = x + (x - 32) * 0.12; return sewn === 'box' ? `M${x - 2} 21L${(w - 3).toFixed(1)} ${y}M${x + 2} 21L${(w + 3).toFixed(1)} ${y}` : `M${x} 21L${w.toFixed(1)} ${y}` }).join(''), SHADE, sewn === 'gathered' ? 2.4 : 2))
}
const DRAW = {
  cut: jacket, pattern: jacket, cloth: (k) => fabric(k.cloth, k.jacket), topPrint: (k) => fabric(k.topPrint, k.jacket, PRINT, k.topInk), legPrint: (k) => fabric(k.legPrint, k.trousers, PRINT, k.legInk),
  sewn: (k) => WAIST(k.trousers, k.sewn, 'front'), sewnAt: (k) => WAIST(k.trousers, k.sewn, k.sewnAt),
  // The lower leg with its boot.
  cuffs: (k) => { const boot = shape('M20 30h22v16l12 6v8H18z', k.boots) + line('M20 38h22', k.buckle, 3); return svg(k.cuffs === 'over' ? boot + shape('M22 4h18l5 42H17z', k.trousers) + line('M18 42h26', SHADE, 2) : shape('M22 4h18l-1 32H23z', k.trousers) + boot) },
  hem: (k) => { const boot = shape('M20 36h22v10l12 6v8H18z', k.boots); return svg(boot + (k.hem === 'open' ? shape('M22 4h18l5 42H17z', k.trousers) + line('M18 42h26', SHADE, 2) : shape('M22 4h18q3 16 6 26 1 8-5 10v5H21v-5q-6-2-5-10 3-10 6-26z', k.trousers) + line('M21 40h20M25 38l-1-8M31 38v-10M37 38l1-8', SHADE, 2))) },
  fit: trousers, legs: trousers, weft: (k) => fabric(k.weft, k.trousers),
  planks: skis, sheet: skis, socks: (k) => svg(k.socks === 'none' ? NOTHING : within('M22 8h20v34l10 8q4 8-6 8H30q-8 0-8-10z', `<path d="M0 0h64v64H0z" fill="${k.sock}"/>` + (k.socks === 'plain' ? '' : k.socks === 'tops' ? line('M20 17h24M20 25h24', k.hoops, 4) : line('M20 14h24M20 22h24M20 30h24M20 38h24M20 46h36M20 54h36', k.hoops, 4)))), calves: (k) => svg(k.calves === 'warmers' ? WARMERS(k) : NOTHING),
  sockHold: (k) => svg(shape('M20 34h24v22H20z', k.sock) + (k.sockHold === 'none' ? line('M20 38h24M20 42h24', SHADE, 2) : shape('M12 8h40v6H12z', k.straps) + line('M24 14v23M40 14v23', k.straps, 2.5) + line('M24 36v4M40 36v4', '#c9d4da', 4))),
  strapCut: (k) => {
    const clasp = (x, y = 48) => line(`M${x} ${y}v5`, '#c9d4da', 4)
    return svg({ two: line('M22 14v34M42 14v34', k.straps, 2.5) + clasp(22) + clasp(42), three: line('M16 14v34M32 14v34M48 14v34', k.straps, 2.5) + clasp(16) + clasp(32) + clasp(48), forked: line('M32 14v16L20 48M32 30l12 18', k.straps, 2.5) + clasp(20) + clasp(44) }[k.strapCut] + shape('M6 8h52v6H6z', k.straps))
  },
  beltCut: (k) => {
    const c = k.straps, i = k.beltInk, hang = line('M18 30v26M46 30v26', c, 2.5), full = (d, more = '') => svg(hang + shape(d, c) + more)
    return {
      plain: () => full('M6 22h52v8H6z'), wide: () => full('M6 14h52v20H6z', line('M22 14v20M42 14v20', SHADE, 1.5)), pointed: () => full('M6 18l26-3 26 3v8L32 44 6 26z', line('M7 25l25 16 25-16', i, 1.5)),
      arched: () => full('M6 14h52v9c-7 0-11 6-12 19-2-22-26-22-28 0-1-13-5-19-12-19z', line('M8 17h48', i, 1.5)),
      double: () => full('M6 14h52v6H6zM6 26h52v6H6z'), scallop: () => full('M6 16h52v10a6.5 6.5 0 0 1-13 0 6.5 6.5 0 0 1-13 0 6.5 6.5 0 0 1-13 0 6.5 6.5 0 0 1-13 0z', line('M7 19h50', i, 1.5)),
      alpine: () => full('M6 14h52v20H6z', line('M17 18v12M12 21l10 6M22 21l-10 6M32 18v12M27 21l10 6M37 21l-10 6M47 18v12M42 21l10 6M52 21l-10 6', i, 2)),
    }[k.beltCut]()
  },
  sleeves: (k) => svg(UNDER[k.sleeves](k)), baseCloth: (k) => fabric({ knit: 'soft', twill: 'denim', swim: 'down' }[k.baseCloth] || k.baseCloth, k.base), basePrint: (k) => fabric(k.basePrint, k.base, PRINT, k.baseInk), swimBack: (k) => svg(shape(k.swimBack === 'full' ? 'M10 18h44q1 14-16 28h-12Q9 32 10 18z' : 'M10 18h44l-20 6-2 24-2-24z', k.base)), hipTies: (k) => TIE(k.hipTies, k), backTies: (k) => TIE(k.backTies, k),
  // Drawn as what they are: slim, and as long as they go.
  tights: (k) => { const e = TIGHTS[k.tights]; return svg(shape(LEGS({ fit: 'loose', legRoom: -0.6, legLong: (e - 0.865) / 0.305 }), k.leggings)) },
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
/** Somebody in all of it, `kit` or a ready-made outfit by its name. */
export function outfit(kit) {
  const k = typeof kit === 'string' ? ready(kit) : kit, put = (s, x, y, w) => s.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${w}" `)
  return svg(put(trousers(k), 14, 49, 36) + put(jacket(k), 7, 16, 50) + put(svg((HEADS[k.head] || (() => ''))(k)), 20, 0, 24) + put(svg((EYES[k.eyewear] || (() => ''))(k)), 24, 8, 16), '0 0 64 88')
}
