// The design of the fictional ski area. Positions are metres east and south of the village square.
export const peaks = [
  { id: 'falken', name: 'Falkenkogel', x: -2750, z: -3450, lift: 380 },
  { id: 'silber', name: 'Silberspitze', x: 60, z: -4680, lift: 560 },
  { id: 'wild', name: 'Wildhorn', x: 2720, z: -3560, lift: 470 },
  { id: 'alm', name: 'Sonnalm', x: 120, z: -2060, lift: 0 },
]
const home = [0, -95]
// `bends`: roughly how far a run swings and how long its turns are (m). `rolls`: height of
// the steps that make flat benches and steep pitches. `cliff`: depth of the drops beside the run.
const blue = { colour: 'blue', grade: 0.18, limits: [0.1, 0.34], width: 21, bends: [58, 640], rolls: [4, 520], cliff: 0 }
const red = { colour: 'red', grade: 0.28, limits: [0.15, 0.64], width: 17, bends: [118, 480], rolls: [15, 440], cliff: 30 }
const black = { colour: 'black', grade: 0.44, limits: [0.2, 0.98], width: 14, bends: [128, 420], rolls: [27, 480], cliff: 46 }
// Snow is the prepared surface: corduroy, mogul, ice or park.
// Runs cross each other on the way down, and Panorama takes a bridge over Hexenkessel.
export const bridges = [{ over: 2, under: 4 }]
// `wide` opens part of a run out into a freestyle area: from, to (fractions of its length), half width.
export const runs = [
  { ...red, n: 1, name: 'Kaiserabfahrt', from: 'silber', width: 22, via: [[1000, -3650], [820, -2750], [330, -1950], [330, -1150], home] },
  { ...blue, n: 2, name: 'Panorama', from: 'silber', via: [[-1050, -3900], [-1000, -2850], [-430, -2000], [-560, -1150], home] },
  { ...black, n: 3, name: 'Silberrinne', from: 'silber', snow: 'mogul', via: [[300, -3500], [480, -2600], [720, -1800], [520, -1050], home] },
  { ...red, n: 4, name: 'Hexenkessel', from: 'silber', via: [[-420, -3500], [-520, -2700], [-960, -1950], [-820, -1150], home] },
  { ...blue, n: 5, name: 'Sonnenweg', from: 'falken', via: [[-3350, -2550], [-2550, -1600], [-1500, -1500], [-1040, -1000], [-600, -640], home] },
  { ...red, n: 6, name: 'Adlerhorst', from: 'falken', via: [[-1850, -2750], [-1330, -1900], [-1230, -1420], [-1500, -1000], [-880, -680], home] },
  { ...black, n: 7, name: 'Falkensturz', from: 'falken', snow: 'mogul', via: [[-2500, -2500], [-1950, -1850], [-1720, -1250], [-1560, -800], [-760, -330], home] },
  { ...black, n: 8, name: 'Gasselhöhe Weltcup', from: 'wild', snow: 'ice', width: 18, via: [[2050, -2650], [1750, -1800], [1250, -1000], home] },
  { ...red, n: 9, name: 'Gamsgraben', from: 'wild', via: [[2700, -2400], [2300, -1550], [1880, -1000], [1080, -520], [480, -240], home] },
  { ...blue, n: 10, name: 'Murmeltier', from: 'wild', via: [[1700, -3350], [1520, -2500], [1480, -1750], [1600, -1180], [880, -600], [420, -310], home] },
  { ...blue, n: 11, name: 'Dorfwiese', from: 'alm', width: 27, via: [[-170, -1250], [-160, -700], home] },
  { ...red, n: 12, name: 'Snowpark', from: 'alm', snow: 'park', width: 24, bends: [20, 700], rolls: [0, 400], cliff: 0, limits: [0.12, 0.32], wide: [0.26, 0.86, 42], via: [[150, -1300], [120, -700], home] },
]

// Narrow, ungroomed trails through the forest. They leave one run and join another
// (run number, fraction of its length), by way of the points in between.
export const trails = [
  { name: 'Wichtelweg', from: [2, 0.66], to: [4, 0.86], via: [[-600, -1500]] },
  { name: 'Hexensteig', from: [4, 0.6], to: [6, 0.8], via: [[-1080, -1350]] },
  { name: 'Eulenpfad', from: [1, 0.68], to: [3, 0.86], via: [[560, -1330]] },
  { name: 'Fuchsbau', from: [3, 0.62], to: [8, 0.82], via: [[900, -1400]] },
  { name: 'Luchspfad', from: [10, 0.62], to: [8, 0.72], via: [[1430, -1650]] },
  { name: 'Hirschgraben', from: [6, 0.5], to: [5, 0.66], via: [[-1450, -1900]] },
  { name: 'Zwergenschuss', from: [11, 0.2], to: [1, 0.86], via: [[250, -1300]] },
]
// Groomed traverses that join neighbouring runs, and so the three mountains.
export const links = [
  { name: 'Adlerquerung', from: [7, 0.2], to: [6, 0.3] },
  { name: 'Sonnenquerung', from: [5, 0.35], to: [7, 0.35] },
  { name: 'Hoher Ziehweg', from: [2, 0.3], to: [6, 0.31] },
  { name: 'Kesselweg', from: [6, 0.4], to: [4, 0.5] },
  { name: 'Wildwechsel', from: [1, 0.3], to: [10, 0.3] },
  { name: 'Silberquerung', from: [10, 0.35], to: [1, 0.5] },
  { name: 'Hornquerung', from: [9, 0.4], to: [8, 0.5] },
  { name: 'Gamssteig', from: [8, 0.4], to: [10, 0.5] },
  { name: 'Almweg', from: [2, 0.6], to: [12, 0.24] },
]
// Lifts. An end is a point beside the village ([x, z]), a summit, or a place beside a run:
// { run, at: fraction of its length, side: 1 or -1, off: metres from its edge }.
export const lifts = [
  { id: 'falken', name: 'Falkenbahn', kind: 'gondola', from: [-44, 16], to: 'falken' },
  { id: 'silber', name: 'Silberbahn', kind: 'gondola', from: [0, 16], to: 'silber' },
  { id: 'wild', name: 'Wildhornbahn', kind: 'gondola', from: [44, 16], to: 'wild' },
  { id: 'alm', name: 'Sonnalmbahn', kind: 'chair_lift', seats: 6, from: [210, -60], to: 'alm' },
  { id: 'kessel', name: 'Kesselbahn', kind: 'chair_lift', seats: 4, from: { run: 4, at: 0.47, side: 1, off: 22 }, to: { run: 2, at: 0.17, side: -1, off: 20 } },
  { id: 'adler', name: 'Adlersessel', kind: 'chair_lift', seats: 4, from: { run: 7, at: 0.52, side: -1, off: 22 }, to: { run: 6, at: 0.2, side: 1, off: 20 } },
  { id: 'horn', name: 'Hornsessel', kind: 'chair_lift', seats: 4, from: { run: 8, at: 0.6, side: 1, off: 24 }, to: { run: 10, at: 0.24, side: -1, off: 20 } },
  { id: 'park', name: 'Parklift', kind: 'button', from: { run: 12, at: 0.88, side: -1, off: 16 }, to: { run: 12, at: 0.24, side: -1, off: 16 } },
  { id: 'baby', name: 'Zwergerllift', kind: 'button', from: [-190, -60], to: [-330, -420] },
]
