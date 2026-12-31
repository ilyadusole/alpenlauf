// What each level of graphics means, and the settings that can be picked by themselves on top of it.
// (By an idea of ilyadusole's.)
import { min } from './math.js'

export const TIERS = {
  low: { lite: true, sway: '', shadow: 1024, close: [512, 26], ratio: 1.5, pixels: 0.8e6, first: 5.5e5, least: 3e5, samples: 0, panorama: [768, 512], grid: 64, cell: 0.155, levels: 12, woods: [700, 1300], dig: 1024, trees: [19, 45, 440, 1400], powder: 2200, drift: 34, flakes: 5000, crowd: 60 },
  medium: { sway: 'recorded', shadow: 2048, close: [2048, 42], ratio: 1.5, pixels: 2.1e6, first: 2.1e6, least: 4.5e5, samples: 2, grid: 160, cell: 0.14, levels: 11, woods: [1100, 2000], dig: 2048, trees: [52, 140, 1300, 3000], powder: 3800, drift: 60, flakes: 11000, crowd: 110 },
  high: { sway: 'live', casts: 'full', shadow: 2048, close: [2048, 42], ratio: 2, pixels: 4.2e6, first: 4.2e6, least: 9e5, samples: 4, grid: 192, cell: 0.12, levels: 11, woods: [1500, 2600], dig: 2048, trees: [66, 180, 2000, 4500], powder: 5000, drift: 90, flakes: 20000, crowd: 160 },
}

// `keys`: what a setting takes from the level that was picked for it.
export const PARTS = {
  sharp: { name: 'Sharpness', keys: ['ratio', 'pixels', 'first', 'least'] },
  smooth: { name: 'Smooth edges', keys: ['samples'] },
  shadows: { name: 'Shadows', keys: ['shadow', 'close', 'casts'] },
  ground: { name: 'Snow surface', keys: ['grid', 'cell', 'levels'] },
  trees: { name: 'Trees and people', keys: ['trees', 'woods', 'crowd'] },
  air: { name: 'Powder and snowfall', keys: ['powder', 'drift', 'flakes'] },
  cloth: { name: 'Skirts', keys: ['sway'] },
}

// The levels a setting has. More than 2 samples to a pixel are too much for a phone. A skirt keeps its shape, is a blend
// of recorded ones, or really hangs.
export const levels = (part, touch) => (part === 'cloth' ? { low: 'Baked in', medium: 'Recorded', high: 'Live' } : part === 'smooth' && touch ? { low: 'Off', medium: 'On' } : { low: part === 'smooth' ? 'Off' : 'Low', medium: 'Medium', high: 'High' })

// The level a setting has by itself. A skirt that really hangs takes some
// milliseconds, which a phone has to spare on Medium. One that was recorded costs next to nothing. Phones smooth edges only on High: their pixels are too small for it to matter much.
export const usual = (part, tier, touch) => (part === 'cloth' ? (tier === 'low' ? 'medium' : 'high') : part === 'smooth' && touch ? (tier === 'high' ? 'medium' : 'low') : tier)

// Only what exists, and differs from the level as it is.
export function tidy(own, tier, touch) {
  return Object.fromEntries(Object.keys(PARTS).filter((k) => Object.hasOwn(own || {}, k) && Object.hasOwn(levels(k, touch), own[k]) && own[k] !== usual(k, tier, touch)).map((k) => [k, own[k]]))
}

// For the address, where nothing can be stored: "sharp.high,trees.low", and back.
export const write = (own) => Object.entries(own).map((e) => e.join('.')).join()
export const read = (text) => Object.fromEntries((text || '').split(',').map((s) => s.split('.')).filter((e) => e.length === 2))

export function quality(tier, own, touch) {
  const base = TIERS[tier], q = { ...base }, picked = tidy(own, tier, touch)
  for (const k of Object.keys(PARTS)) {
    const from = TIERS[picked[k] || usual(k, tier, touch)]
    for (const key of PARTS[k].keys) q[key] = from[key]
  }
  // On Low all that is far away comes out of a panorama, so there only the trees close by can change.
  if (base.lite) {
    q.trees = [...q.trees.slice(0, 2), ...base.trees.slice(2)]
    q.woods = base.woods
  }
  // Phones and tablets have less memory to spare.
  if (touch) q.dig = min(q.dig, 1024)
  q.most = q.pixels
  return q
}
