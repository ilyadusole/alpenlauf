// What is kept between visits. The stored text may come from an older version, or be damaged, so
// every field is checked by itself: a bad one goes back to its default and the rest is kept.
const FRESH = { best: {}, bells: [], trails: [], links: [], score: 0, top: 0, down: 0, view: 'chase', time: 'morning', weather: '', sound: true, meter: false, spare: false, tier: '', outfit: 'classic' }

const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const amount = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0
const yes = (v) => (typeof v === 'boolean' ? v : undefined)
const list = (type) => (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === type))] : undefined)
const number = (most) => (v) => (amount(v) ? Math.min(v, most) : undefined)

// Only what exists on this mountain counts: `ids` holds the known run numbers, bells, trails and traverses.
export function keepKnown(saved, ids) {
  saved.best = Object.fromEntries(Object.entries(saved.best).filter(([n]) => ids.runs.includes(+n)))
  for (const k of ['bells', 'trails', 'links']) saved[k] = saved[k].filter((id) => ids[k].includes(id))
}

// `choices`: the names allowed for view, time, weather, tier and outfit.
export function readSave(text, choices) {
  const out = structuredClone(FRESH)
  let from
  try {
    from = JSON.parse(text || '{}')
  } catch {}
  if (!plain(from)) return out
  const checks = {
    // Best times (s) by the number of the run.
    best: (v) => (plain(v) ? Object.fromEntries(Object.entries(v).filter(([, t]) => amount(t) && t > 0)) : undefined),
    bells: list('number'),
    trails: list('string'),
    links: list('string'),
    score: number(1e12),
    top: number(150),
    down: number(1e9),
    sound: yes,
    meter: yes,
    spare: yes,
  }
  for (const [k, names] of Object.entries(choices)) checks[k] = (v) => (names.includes(v) ? v : undefined)
  for (const [k, check] of Object.entries(checks)) out[k] = check(from[k]) ?? out[k]
  return out
}
