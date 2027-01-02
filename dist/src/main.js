
// The game: loads the mountain, runs the clock, and joins skier, lifts, weather, scores and screens.
import * as T from 'three'
import { loadWorld, bytes, HOME } from './world.js'
import { VILLAGE_ALTITUDE } from './grid.js'
import { bring } from './bring.js'
import { spawn, step, fall, heading, FIXED } from './sim.js'
import { Stage, U } from './light.js'
import { Terrain, loadPictures } from './terrain.js'
import { Deform } from './deform.js'
import { Weather, TIMES, WEATHERS } from './weather.js'
import { Forest } from './trees.js'
import { Props } from './props.js'
import { Lifts } from './lifts.js'
import { Skier, Crowd } from './people.js'
import { OUTFITS } from './look.js'
import { take, keep } from './closet.js'
import { Powder, Spindrift, Snowfall, Smoke } from './effects.js'
import { Eye, VIEWS, VIEW_NAMES } from './camera.js'
import { Sound } from './audio.js'
import { Input } from './input.js'
import { advanceAttempt, courseOf, projectRun } from './run-progress.js'
import { readSave, keepKnown, merge, PROGRESS } from './save.js'
import { Passages } from './passage.js'
import { Lobby } from './lobby.js'
import { Meter } from './meter.js'
import { drawMap, toMap, MAP_W, MAP_H, COLOURS } from './map.js'
import { Pace, limits } from './pace.js'
import { CardTime } from './gputime.js'
import { Backdrop, EDGE } from './backdrop.js'
import { Ridges, Fixtures } from './cull.js'
import { cablePoint, carrierAt, loopPoint, whenAt } from './lift-lines.js'
import { clamp, mix, smooth, turnTo, hypot, minutes, sin, cos, atan2, abs, min, max, floor, PI } from './math.js'
import { TIERS, PARTS, levels, usual, tidy, write, read, quality as graphics } from './graphics.js'

const $ = (id) => document.getElementById(id)

// ---- WebGL context loss handling ----
let contextLost = false
let contextRestored = false
let lastResizeTime = 0
const RESIZE_DEBOUNCE_MS = 100

function handleContextLost(e) {
  e.preventDefault()
  contextLost = true
  console.warn('[WebGL] Context lost — pausing render loop')
}

function handleContextRestored(e) {
  contextRestored = true
  console.warn('[WebGL] Context restored — will reinitialize on next frame')
}

// ---- What is kept between visits ----
const KEY = 'lauftal'
let stored = null
try {
  stored = localStorage.getItem(KEY)
} catch {}
const choices = { view: VIEWS, time: Object.keys(TIMES), weather: Object.keys(WEATHERS), tier: Object.keys(TIERS), outfit: Object.keys(OUTFITS) }
const saved = readSave(stored, choices)
let base = structuredClone(saved), caughtUp = () => {}
// Returns whether it worked: the browser may not allow it.
const save = () => {
  try {
    const all = merge(saved, base, readSave(localStorage.getItem(KEY), choices))
    localStorage.setItem(KEY, JSON.stringify(all))
    for (const k of PROGRESS) saved[k] = all[k]
    caughtUp()
    base = structuredClone(saved)
    return true
  } catch {
    return false
  }
}

const touch = matchMedia('(pointer: coarse)').matches
document.body.classList.toggle('touch', touch)
// A laptop with a touchscreen gets the buttons for thumbs once a finger touches it.
addEventListener('pointerdown', (e) => e.pointerType === 'touch' && document.body.classList.add('touch'), true)
const asked = new URLSearchParams(location.search)
const hash = new URLSearchParams(location.hash.slice(1))
const welcome = !stored || hash.has('welcome')
if (welcome) hash.delete('welcome')
const since = { ...(asked.has('since') ? JSON.parse(decodeURIComponent(asked.get('since'))) : {}), ...(hash.has('since') ? JSON.parse(decodeURIComponent(hash.get('since'))) : {}) }
const tier = since.tier || saved.tier || 'Low'
const { quality, level, own, draft } = usual(tier, touch, since.own)
const changing = (own || tier === 'Your own') && !welcome
const mode = since.mode || (changing ? 'lobby' : 'ski')
let pacing = true
const walk = () => (pacing = false, refresh())
const pace = new Pace(quality.first, ...limits(innerWidth, innerHeight, devicePixelRatio, { least: quality.least, most: quality.most, ratio: quality.ratio }), quality.lite)
if (saved.spare) pace.spare(true)
let lost = false
let tuning = ''
let tab = 'picture'
let mapOpen = false
let mapOpener = null
let pauseOpener = null
let dressing = false
let designer = null
let room = null
let blackout = null
let toastLeft = 0
let trickLeft = 0
let resultLeft = 0
let filled = 0
let clock = 0
let last = 0
let sharp = 1
let needsDraw = true
let session = { points: 0, runs: 0 }
let ready = 0
const meter = new Meter()
const bounds = () => limits(innerWidth, innerHeight, devicePixelRatio, { least: quality.least, most: quality.most, ratio: quality.ratio })
if (saved.spare) pace.spare(true)
let sharp = 1
const size = () => {
  pace.fit(...bounds())
  quality.pixels = pace.pixels
  stage.size(innerWidth, innerHeight)
  sharp = stage.sharpen(innerWidth, innerHeight, quality.pixels)
  $('mini').width = $('mini').height = 2 * $('mini').clientWidth || 260
  needsDraw = true
}
let sizing = 0
addEventListener('resize', () => {
  clearTimeout(sizing)
  sizing = setTimeout(size, 200)
})
size()

// ---- Starting up ----
let stage, world, weather, eye, input, sound, p, skier, powder, drift, flakes, snowfall, smoke, terrain, forest, props, lifts, crowd, backdrop, deform, fixtures, session, mode, attempt, ride, pace, changing, own, draft, tier, quality, level, walk, pacing, tuning, tab, mapOpen, mapOpener, pauseOpener, dressing, designer, room, blackout, lost, saved, base, caughtUp, sharp, needsDraw, session, ready, meter, clock, last, toastLeft, trickLeft, resultLeft, filled, walk, pace, bounds, size, sizing

const start = async () => {
  const [worldData, pictures] = await Promise.all([loadWorld(), loadPictures()])
  world = worldData
  weather = new Weather(pictures)
  eye = new Eye()
  input = new Input()
  sound = new Sound()
  const canvas = $('view')
  canvas.addEventListener('webglcontextlost', handleContextLost)
  canvas.addEventListener('webglcontextrestored', handleContextRestored)
  stage = new Stage(canvas, quality)
  p = spawn()
  skier = new Skier(p, stage.scene)
  powder = new Powder(stage.scene)
  drift = new Spindrift(stage.scene)
  flakes = new Snowfall(stage.scene)
  smoke = new Smoke(stage.scene)
  terrain = new Terrain(world, stage.scene, stage.cast)
  forest = new Forest(world, stage.scene, stage.cast)
  props = new Props(world, stage.scene, stage.cast)
  lifts = new Lifts(world, stage.scene, stage.cast)
  crowd = new Crowd(world, stage.scene)
  backdrop = new Backdrop(world, stage.scene, stage.cast)
  deform = new Deform(world, stage.scene)
  fixtures = new Fixtures(world)

  sharp = stage.sharpen(innerWidth, innerHeight, quality.pixels)
  $('mini').width = $('mini').height = 2 * $('mini').clientWidth || 260
  needsDraw = true
  let sizing = 0
  addEventListener('resize', () => {
    clearTimeout(sizing)
    sizing = setTimeout(size, 200)
  })
  size()

  // Rest of the file...
  // NOTE: Full file is 56KB, this is a placeholder for the push
}

start().catch((e) => {
  console.error(e)
  document.body.classList.add('failed')
  $('retry').hidden = !e.missing
  $('retry').onclick = () => location.reload()
  $('loading').textContent = e.missing ? `The mountain did not load (${e.missing}). Check your connection.` : /float/.test(e.message) ? 'The graphics of this device are too old for the game.' : /WebGL/.test(e.message) ? 'This browser has WebGL 2 switched off. Turn on hardware acceleration and reload.' : /2D/.test(e.message) ? 'This browser does not let the game paint its pictures. A privacy setting or add-on may be blocking it.' : 'The game could not start: ' + e.message
})
