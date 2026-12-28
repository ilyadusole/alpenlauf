// The game: loads the mountain, runs the clock, and joins skier, lifts, weather, scores and screens.
import * as T from 'three'
import { loadWorld, HOME } from './world.js'
import { spawn, step, fall, FIXED } from './sim.js'
import { Stage, U, UnsupportedGraphicsError } from './light.js'
import { Terrain, loadPictures } from './terrain.js'
import { Deform } from './deform.js'
import { Weather, TIMES, WEATHERS } from './weather.js'
import { Forest } from './trees.js'
import { Props } from './props.js'
import { Lifts } from './lifts.js'
import { Skier, Crowd, OUTFITS } from './people.js'
import { Powder, Spindrift, Snowfall, Smoke } from './effects.js'
import { Eye, VIEWS } from './camera.js'
import { Sound } from './audio.js'
import { Input } from './input.js'
import { readSave } from './save.js'
import { advanceAttempt, formatTime as time, projectRun } from './run-progress.js'
import { Meter } from './meter.js'
import { drawMap, toMap, MAP_W, MAP_H, COLOURS } from './map.js'
import { Pace } from './pace.js'
import { Ridges, Fixtures } from './cull.js'
import { cablePoint, carrierAt, loopPoint } from './lift-lines.js'
import { clamp, mix, smooth, turnTo, hypot, sin, cos, atan2, abs, min, max, floor, PI } from './math.js'

const $ = (id) => document.getElementById(id)
const TIERS = {
  low: { lite: true, shadow: 1024, close: [768, 31], ratio: 1.5, pixels: 0.8e6, first: 5.5e5, least: 3e5, samples: 0, grid: 96, cell: 0.22, levels: 11, woods: [700, 1300], dig: 1024, trees: [32, 90, 650, 1700], powder: 2200, drift: 34, flakes: 5000, crowd: 60 },
  medium: { shadow: 2048, close: [2048, 42], ratio: 1.5, pixels: 2.1e6, first: 2.1e6, least: 4.5e5, samples: 2, grid: 160, cell: 0.14, levels: 11, woods: [1100, 2000], dig: 2048, trees: [52, 140, 1300, 3000], powder: 3800, drift: 60, flakes: 11000, crowd: 110 },
  high: { shadow: 2048, close: [2048, 42], ratio: 2, pixels: 4.2e6, first: 4.2e6, least: 9e5, samples: 4, grid: 192, cell: 0.12, levels: 11, woods: [1500, 2600], dig: 2048, trees: [66, 180, 2000, 4500], powder: 5000, drift: 90, flakes: 20000, crowd: 160 },
}

// ---- What is kept between visits ----
const KEY = 'lauftal'
const GRAPHICS_RESUME = 'lauftalGraphicsResume'
let stored = null
try {
  stored = localStorage.getItem(KEY)
} catch {}
const saved = readSave(stored, { view: VIEWS, time: Object.keys(TIMES), weather: Object.keys(WEATHERS), tier: Object.keys(TIERS), outfit: Object.keys(OUTFITS) })
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved))
    return true
  } catch {
    return false
  }
}

const touch = matchMedia('(pointer: coarse)').matches
document.body.classList.toggle('touch', touch)
const asked = new URLSearchParams(location.search)
const tier = Object.hasOwn(TIERS, asked.get('graphics')) ? asked.get('graphics') : saved.tier || (touch || (navigator.hardwareConcurrency || 8) < 5 ? 'low' : 'medium')

const metres = (m) => (m >= 10000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m).toLocaleString('en') + ' m')
const escape = (s) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)

async function start() {
  const bar = $('bar')
  const wait = (f, text) => {
    bar.style.transform = `scaleX(${f})`
    $('loading').textContent = text
    return new Promise((r) => setTimeout(r, 30))
  }
  await wait(0.08, 'Grooming the pistes')
  const [world] = await Promise.all([
    loadWorld(async (name) => {
      const r = await fetch('./world/' + name)
      if (!r.ok) throw new Error(`Could not load ${name}`)
      return r.arrayBuffer()
    }),
    loadPictures(),
    document.fonts.load('600 20px Barlow').catch(() => {}),
    document.fonts.load('italic 800 20px Peak').catch(() => {}),
  ])
  await wait(0.4, 'Planting the forest')
  const quality = { ...TIERS[tier] }
  quality.pixels = min(quality.pixels, innerWidth * innerHeight * min(devicePixelRatio || 1, quality.ratio) ** 2, quality.first)
  const stage = new Stage($('view'), quality), fixtures = new Fixtures(new Ridges(world)), terrain = new Terrain(world, stage, fixtures), deform = new Deform(stage.renderer, quality)
  const weather = new Weather(stage, terrain)
  await wait(0.55, 'Starting the lifts')
  const forest = new Forest(world, stage, fixtures.ridges)
  await wait(0.7, 'Lighting the stoves')
  const props = new Props(world, stage, fixtures), lifts = new Lifts(world, stage, fixtures), crowd = new Crowd(world, stage, quality.crowd)
  const powder = new Powder(stage, quality.powder), drift = new Spindrift(world, stage, quality.drift), flakes = new Snowfall(stage, quality.flakes)
  new Smoke(stage, props.chimneys)
  const skier = new Skier(stage, world, OUTFITS[saved.outfit]), eye = new Eye(stage.camera, world), sound = new Sound()
  stage.lighten()
  await wait(0.9, 'Printing the piste map')
  const chart = drawMap(world)
  sound.on = saved.sound
  eye.view = saved.view
  weather.time = saved.time
  if (saved.weather) weather.set(saved.weather)
  weather.look = null
  weather.hurry()
  for (const b of props.bells) b.got = saved.bells.includes(b.id)

  // ---- State ----
  let mode = 'lobby', paused = false, mapOpen = false, p = spawn(world, HOME.x, HOME.z - 40, 0), left = 0, clock = 0, was = null
  let attempt = null, atHome = false, ride = null, filled = 0, onPiste = null, near = null, lastRail = false, bankedDescent = 0
  const idle = { steer: 0, tuck: 0, brake: 0, jump: false, sharp: false }
  const session = { points: 0, runs: 0 }
  const tour = { run: world.runs[0], s: 300 }
  let peak = world.peaks.find((q) => q.id === 'silber')

  let needsDraw = true
  const gl = stage.renderer.getContext()
  const meter = new Meter()
  let sharp = 1 // how much of the full picture is drawn: see pace()
  const size = () => {
    stage.size(innerWidth, innerHeight)
    sharp = (stage.ratio(innerWidth, innerHeight, quality.pixels) / stage.ratio(innerWidth, innerHeight, TIERS[tier].pixels)) ** 2
    $('mini').width = $('mini').height = 2 * $('mini').clientWidth || 260
    needsDraw = true
  }
  $('view').addEventListener('webglcontextrestored', () => { needsDraw = true })
  addEventListener('resize', size)
  size()

  // ---- Little messages ----
  let toastLeft = 0
  const toast = (text, small = '') => {
    $('toast').innerHTML = `<b>${escape(text)}</b>${small ? `<span>${escape(small)}</span>` : ''}`
    $('toast').classList.add('on')
    toastLeft = 3.4
  }
  let trickLeft = 0
  const trick = (name, points, links) => {
    $('trick').innerHTML = `<b>${escape(name)}</b><span>${links > 1 ? `${links} in a row, ` : ''}+${points}</span>`
    $('trick').className = 'on'
    trickLeft = 2.4
  }
  let blackout = null
  const cut = (then) => {
    if (blackout) return
    $('fade').classList.add('on')
    blackout = setTimeout(() => {
      blackout = null
      then()
      $('fade').classList.remove('on')
    }, 330)
  }

  // ---- Going places ----
  const setMode = (m) => {
    mode = m
    document.body.dataset.mode = m
  }
  function place(x, z, yaw) {
    p = spawn(world, x, z, yaw)
    bankedDescent = 0
    was = null
    attempt = null
    left = 0
    eye.cut()
    skier.reset()
    input.clear()
    powder.age.fill(1e3)
    atHome = hypot(x - HOME.x, z - HOME.z) < 90
    setMode('ski')
  }
  function dropIn(run, s = 26) {
    const q = world.onRun(run, s)
    place(q.x, q.z, atan2(q.dx, -q.dz))
    // A push out of the start.
    p.vx = sin(p.yaw) * 4.5
    p.vz = -cos(p.yaw) * 4.5
    if (s < 100) begin(run, s)
    toast(run.n ? `${run.n}  ${run.name}` : run.name, `${metres(run.length)} long, ${metres(run.drop)} down`)
  }
  const begin = (run, s) => {
    attempt = { run, t: 0, s, furthest: s, done: 0, top: 0, points: session.points, going: false, onRun: true }
  }
  function board(line) {
    const i = lifts.next(line)
    ride = { line, i, t: 0, jumped: false }
    eye.cut()
    setMode('ride')
    toast(line.name, `${metres(line.length)}, up ${metres(line.towers.at(-1).base - line.towers[0].base)}`)
    // Bring that carrier to the platform.
    for (let k = 0; k < 4000 && !between(carrierAt(line, lifts.time, i / line.count), 9, 13); k++) lifts.time += 0.1
  }
  const between = (v, a, b) => v >= a && v < b
  // Go on to the last stretch before the top.
  function skipRide() {
    if (!ride || ride.jumped) return
    ride.jumped = true
    cut(() => {
      if (!ride) return
      const { line, i } = ride, goal = line.length - (line.drag ? 40 : 110)
      for (let k = 0; k < 20000 && !between(carrierAt(line, lifts.time, i / line.count), goal, line.length - 5); k++) lifts.time += 0.1
      eye.cut()
    })
  }
  function getOff() {
    const { line } = ride, end = line.towers.at(-1)
    ride = null
    if (line.top) {
      const run = world.runs.find((r) => r.from === line.top.id), q = world.onRun(run, 12)
      place(q.x, q.z, atan2(q.dx, -q.dz))
      const others = world.runs.filter((r) => r.from === line.top.id)
      toast(line.top.name, others.map((r) => `${r.n} ${r.name}`).join(', '))
    } else if (line.beside) {
      const run = world.runs.find((r) => r.n === line.beside)
      let best = 0, d0 = 1e9
      for (let s = 0; s < run.length; s += 8) {
        const q = world.onRun(run, s), d = hypot(q.x - end.x, q.z - end.z)
        if (d < d0) [best, d0] = [s, d]
      }
      const q = world.onRun(run, best + 14)
      place(q.x, q.z, atan2(q.dx, -q.dz))
      toast(`${run.n}  ${run.name}`, 'Joining further down')
    } else place(end.x - line.dz * 6, end.z + line.dx * 6, atan2(-line.dx, line.dz))
  }
  function home() {
    ride = null
    place(HOME.x, HOME.z - 55, 0)
    p.yaw = PI
    atHome = true
    toast('Lauftal', 'Ski up to a lift station to ride up')
  }

  // ---- What the physics reports ----
  const emit = (what, e) => {
    if (what === 'land') {
      sound.land(e.hit, e.soft)
      eye.shake = max(eye.shake, clamp(e.hit / 9))
      if (e.hit > 2.2) powder.burst(p.x, p.y, p.z, p.vx, p.vz, min(6, 1 + e.hit * 0.42) * (e.soft ? 1.2 : 0.8), floor(10 + e.hit * (e.soft ? 7 : 4)))
    } else if (what === 'air') {
      if (e.jumped) sound.jump()
    } else if (what === 'trick') {
      trick(e.name, e.points, e.links)
      sound.trick(e.links)
    } else if (what === 'bank') {
      session.points += e
      saved.score += e
    } else if (what === 'fall') {
      sound.fall()
      eye.shake = 1.6
      powder.burst(p.x, p.y, p.z, p.vx, p.vz, min(7, 2 + e.hit * 0.4), 80)
    } else if (what === 'hit') {
      if (e.tree && !e.tree.rock) powder.shake(e.tree)
    } else if (what === 'rail') sound.rail()
    else if (what === 'lost') cut(() => {
      const s = onPiste || { run: world.runs[0], s: 40 }, q = world.onRun(s.run, s.s)
      place(q.x, q.z, atan2(q.dx, -q.dz))
      toast('Edge of the ski area', 'Back to the last piste')
    })
  }

  // ---- Runs, trails and bells ----
  const medal = (run, t) => {
    const pace = run.length / t, par = { blue: 19, red: 20.5, black: 17 }[run.colour]
    return pace > par ? 'gold' : pace > par * 0.8 ? 'silver' : pace > par * 0.62 ? 'bronze' : ''
  }
  function progress(dt) {
    const s = p.snow, run = s.run && s.edge < 1.5 ? s.run : null
    if (run) {
      const along = world.along[clamp(Math.round((p.z + 6400) / 8), 0, 1023) * 1024 + clamp(Math.round((p.x + 4096) / 8), 0, 1023)]
      onPiste = { run, s: along }
      if (run.n && along < 110 && attempt?.run !== run && !p.air) {
        // Several runs share a summit: whichever you settle on counts.
        const start = projectRun(run, p.x, p.z, 0, 120)
        if (start !== null) {
          const t = attempt && attempt.t < 25 ? attempt.t : 0
          begin(run, start)
          attempt.t = t
        }
      }
      if (run.link && !saved.links.includes(run.name) && along > run.length * 0.7) {
        saved.links.push(run.name)
        toast(run.name, `Traverse ${saved.links.length} of ${world.links.length}`)
        save()
      }
    }
    if (attempt) advanceAttempt(attempt, p, dt)
    if (s.trail && p.speed > 2) {
      const t = s.trail, q = t.pts.at(-6)
      if (!saved.trails.includes(t.name) && hypot(q.x - p.x, q.z - p.z) < 25) {
        saved.trails.push(t.name)
        toast(t.name, `Forest trail ${saved.trails.length} of ${world.trails.length}`)
        sound.finish()
        save()
      }
    }
    for (const b of props.bells) if (!b.got && hypot(b.x - p.x, b.z - p.z) < 2.6 && abs(b.y + 1 - p.y) < 3.2) {
      b.got = true
      saved.bells.push(b.id)
      sound.cowbell(4)
      powder.burst(b.x, b.y + 1, b.z, p.vx, p.vz, 2, 25)
      toast('Cowbell!', `${saved.bells.length} of ${props.bells.length} found`)
      save()
    }
    // Everything ends at the base.
    const d = hypot(p.x - HOME.x, p.z - HOME.z)
    if (d < 42 && !atHome) {
      atHome = true
      arrive()
    } else if (d > 240) atHome = false
    saved.top = max(saved.top, p.crash ? 0 : p.speed)
  }
  function arrive() {
    const a = attempt
    session.runs++
    if (p.chain) emit('bank', p.chain)
    p.chain = 0
    saved.down += max(0, p.descent - bankedDescent)
    bankedDescent = p.descent
    sound.finish()
    let html
    if (a && a.done > a.run.length * 0.72) {
      const old = saved.best[a.run.n], best = !old || a.t < old, m = medal(a.run, a.t)
      if (best) saved.best[a.run.n] = a.t
      const n = Object.keys(saved.best).length
      let result = old ? `Best ${time(old)}` : 'First time down'
      if (best && old) result = old - a.t < 0.05 ? 'New personal best' : `${time(old - a.t)} faster than before`
      html = `<h2><i class="disc ${a.run.colour}">${a.run.n}</i>${escape(a.run.name)}</h2><p class="big">${time(a.t)}${m ? `<em class="medal ${m}">${m}</em>` : ''}</p><p>${result}</p><p>${Math.round(a.top * 3.6)} km/h top speed, ${session.points - a.points} points</p><p>${n} of ${world.runs.length} runs skied</p>`
    } else html = `<h2>Back at the base</h2><p class="big">${metres(p.descent)} down</p><p>${metres(p.distance)} skied, ${Math.round(p.top * 3.6)} km/h top speed</p><p>Stay on one run from top to bottom to set a time.</p>`
    $('result').innerHTML = html
    $('result').classList.add('on')
    resultLeft = 11
    attempt = null
    save()
  }
  let resultLeft = 0

  // ---- Screens ----
  let pauseOpener, mapOpener
  const focus = (element) => {
    const target = element && element !== document.body ? element : $(mode === 'lobby' ? 'go' : 'view')
    target.focus({ preventScroll: true })
  }
  const playing = () => mode !== 'lobby' && !paused && !mapOpen
  function refresh() {
    needsDraw = true
    document.body.classList.toggle('paused', paused)
    document.body.classList.toggle('mapping', mapOpen)
    const dialog = mapOpen ? $('map') : paused ? $('pause') : null
    for (const panel of [$('map'), $('pause')]) if (panel.open && panel !== dialog) panel.close()
    $('again').hidden = mode !== 'ski'
    if (dialog && !dialog.open) dialog.showModal()
    $('sound').textContent = sound.on ? 'Sound on' : 'Sound off'
    $('sound').setAttribute('aria-pressed', sound.on)
    for (const id of ['when', 'when2']) $(id).textContent = TIMES[weather.time].name
    for (const id of ['sky', 'sky2']) $(id).textContent = weather.fixed ? WEATHERS[weather.kind].name : 'Changing weather'
    $('meter').textContent = saved.meter ? 'Shown' : 'Hidden'
    $('meter').setAttribute('aria-pressed', saved.meter)
    $('frames').hidden = !saved.meter
    if (paused) report()
    $('viewname').textContent = { chase: 'Behind', wide: 'Wide', helmet: 'Helmet' }[eye.view]
    for (const b of document.querySelectorAll('.tiers button')) b.setAttribute('aria-pressed', b.dataset.tier === tier)
    $('outfit').textContent = OUTFITS[saved.outfit].name
    for (const b of document.querySelectorAll('#peaks button')) b.setAttribute('aria-pressed', b.dataset.id === peak.id)
  }
  const cycle = (list, now) => list[(list.indexOf(now) + 1) % list.length]
  const act = {
    pause(opener = document.activeElement) {
      if (mapOpen) return act.map()
      if (mode === 'lobby') return
      paused = !paused
      if (paused) pauseOpener = opener
      input.clear()
      refresh()
      focus(paused ? $('resume') : pauseOpener)
    },
    map(opener = document.activeElement) {
      mapOpen = !mapOpen
      input.clear()
      if (mapOpen) {
        mapOpener = opener
        showMap()
      }
      refresh()
      focus(mapOpen ? $('closemap') : mapOpener)
    },
    view() {
      if (mode !== 'ski' || !playing()) return
      saved.view = eye.view = cycle(VIEWS, eye.view)
      eye.cut()
      save()
      refresh()
    },
    meter() {
      saved.meter = !saved.meter
      $('now').textContent = ''
      save()
      refresh()
    },
    time() {
      saved.time = weather.time = cycle(Object.keys(TIMES), weather.time)
      if (mode === 'lobby') weather.light(1e3)
      save()
      refresh()
    },
    weather() {
      const list = ['', ...Object.keys(WEATHERS)]
      saved.weather = cycle(list, weather.fixed ? weather.kind : '')
      if (saved.weather) weather.set(saved.weather)
      else weather.set(weather.kind, false)
      if (mode === 'lobby') weather.hurry()
      save()
      refresh()
    },
    lift() {
      if (paused || mapOpen) return
      if (mode === 'ride') skipRide()
      else if (mode === 'ski' && near) {
        const line = near
        cut(() => board(line))
      }
    },
    jump() {
      if (mode === 'ride') skipRide()
    },
    reset() {
      if (mode !== 'ski' || paused || mapOpen) return
      const s = p.safe
      cut(() => {
        const keep = attempt, banked = bankedDescent, { descent, distance, top } = p
        place(s.x, s.z, s.yaw)
        Object.assign(p, { descent, distance, top })
        attempt = keep
        bankedDescent = banked
      })
    },
  }
  const input = new Input($('view'), (name) => act[name]?.(), playing)
  for (const id of ['map', 'pause']) $(id).addEventListener('cancel', (event) => {
    event.preventDefault()
    act[id]()
  })

  // The piste map, with every top as a button.
  const ctx = $('chart').getContext('2d')
  $('chart').width = MAP_W
  $('chart').height = MAP_H
  const pins = [...world.peaks.map((q) => ({ name: q.name, x: q.x, z: q.z, go: () => dropIn(world.runs.find((r) => r.from === q.id)) })), { name: 'Lauftal', x: 0, z: 30, go: home }]
  for (const pin of pins) {
    const b = document.createElement('button'), [x, y] = toMap(pin.x, pin.z)
    b.className = 'pin'
    b.style.left = (x / MAP_W) * 100 + '%'
    b.style.top = (y / MAP_H) * 100 + '%'
    b.setAttribute('aria-label', 'Go to ' + pin.name)
    b.title = pin.name
    b.onclick = () => leaveMap(pin.go)
    $('sheet').append(b)
  }
  const leaveMap = (go) => cut(() => {
    mapOpen = paused = false
    ride = null
    go()
    refresh()
    focus($('view'))
  })
  function showMap() {
    ctx.drawImage(chart, 0, 0)
    for (const b of props.bells) if (b.got) {
      const [x, y] = toMap(b.x, b.z)
      ctx.fillStyle = '#f0a51e'
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, 7)
      ctx.fill()
    }
    if (mode !== 'lobby') arrow(ctx, ...toMap(p.x, p.z), p.yaw, 13)
    const row = (r) => {
      const t = saved.best[r.n], m = t && medal(r, t)
      return `<button data-run="${r.n}"><i class="disc ${r.colour}">${r.n}</i><span>${escape(r.name)}<small>${metres(r.length)}, ${metres(r.drop)} down${world.lit.has(r.n) ? ', lit at night' : ''}</small></span><b>${t ? time(t) : ''}${m ? `<em class="medal ${m}">${m}</em>` : ''}</b></button>`
    }
    $('list').innerHTML = world.peaks.slice().sort((a, b) => b.y - a.y).map((q) => `<h3>${escape(q.name)}</h3>` + world.runs.filter((r) => r.from === q.id).map(row).join('')).join('')
    $('tally').textContent = `${Object.keys(saved.best).length}/${world.runs.length} runs, ${saved.trails.length}/${world.trails.length} forest trails, ${saved.links.length}/${world.links.length} traverses, ${saved.bells.length}/${props.bells.length} cowbells`
    for (const b of $('list').querySelectorAll('button')) b.onclick = () => leaveMap(() => dropIn(world.runs.find((r) => r.n === +b.dataset.run)))
  }
  function arrow(g, x, y, yaw, r) {
    g.save()
    g.translate(x, y)
    g.rotate(yaw)
    g.beginPath()
    g.moveTo(0, -r)
    g.lineTo(r * 0.72, r * 0.8)
    g.lineTo(0, r * 0.4)
    g.lineTo(-r * 0.72, r * 0.8)
    g.closePath()
    g.fillStyle = '#ff5a1f'
    g.strokeStyle = '#fff'
    g.lineWidth = r * 0.24
    g.lineJoin = 'round'
    g.stroke()
    g.fill()
    g.restore()
  }
  const mini = $('mini').getContext('2d')
  function drawMini() {
    const n = $('mini').width, zoom = (n / 260) * 1.15, [x, y] = toMap(p.x, p.z)
    mini.fillStyle = '#e8f1f8'
    mini.fillRect(0, 0, n, n)
    mini.save()
    mini.translate(n / 2, n / 2)
    mini.scale(zoom, zoom)
    mini.drawImage(chart, -x, -y)
    mini.restore()
    arrow(mini, n / 2, n / 2, p.yaw, n * 0.055)
  }

  for (const q of world.peaks.slice().sort((a, b) => a.x - b.x)) {
    const b = document.createElement('button')
    b.dataset.id = q.id
    b.innerHTML = `${escape(q.name)}<small>${Math.round(1040 + q.y).toLocaleString('en')} m</small>`
    b.onclick = () => {
      peak = q
      sound.wake()
      sound.click()
      tour.run = world.runs.find((r) => r.from === q.id)
      tour.s = 60
      eye.cut()
      refresh()
    }
    $('peaks').append(b)
  }
  const click = (id, f) => ($(id).onclick = () => {
    sound.wake()
    sound.click()
    f()
  })
  click('go', () => cut(() => {
    dropIn(world.runs.find((r) => r.from === peak.id))
    focus($('view'))
  }))
  click('village', () => cut(() => {
    home()
    focus($('view'))
  }))
  click('openmap', () => act.map($('openmap')))
  click('openmap2', () => act.map($('openmap2')))
  click('closemap', act.map)
  click('resume', act.pause)
  click('again', () => {
    if (mode !== 'ski') return
    act.pause()
    act.reset()
  })
  click('quit', () => cut(() => {
    paused = false
    ride = null
    setMode('lobby')
    tour.s = 60
    eye.cut()
    refresh()
    focus($('go'))
  }))
  click('when', act.time)
  click('when2', act.time)
  click('sky', act.weather)
  click('sky2', act.weather)
  click('viewname', () => {
    saved.view = eye.view = cycle(VIEWS, eye.view)
    eye.cut()
    save()
    refresh()
  })
  click('outfit', () => {
    saved.outfit = cycle(Object.keys(OUTFITS), saved.outfit)
    skier.dress(OUTFITS[saved.outfit])
    save()
    refresh()
  })
  click('sound', () => {
    saved.sound = sound.toggle()
    save()
    refresh()
  })
  click('meter', act.meter)
  click('copy', async () => {
    const lines = meter.summary().map((r) => `${r.name}: ${words(r).join(', ')} (${Math.round(r.seconds)} s)`)
    const text = [`Alpenlauf ${$('build').textContent}, ${tier}, ${innerWidth}x${innerHeight} at ${devicePixelRatio}`, ...lines].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      $('copy').textContent = 'Copied'
    } catch {
      $('copy').textContent = 'Copying is not allowed here'
    }
    setTimeout(() => ($('copy').textContent = 'Copy the numbers'), 2500)
  })
  const packProgress = (progress) => progress && { ...progress, run: progress.run.name }
  const unpackProgress = (progress) => {
    const run = world.pistes.find((piste) => piste.name === progress?.run)
    return run ? { ...progress, run } : null
  }
  // Graphics rebuild the renderer. Keep a one-use checkpoint on this browser history entry.
  function graphicsCheckpoint() {
    const { snow, ...player } = p
    return {
      mode, paused, player, left, atHome, bankedDescent, session, peak: peak.id, liftTime: lifts.time,
      attempt: packProgress(attempt), onPiste: packProgress(onPiste),
      ride: ride && { ...ride, line: ride.line.name },
    }
  }
  function restoreGraphics() {
    const { [GRAPHICS_RESUME]: back, ...state } = history.state || {}
    if (!back) {
      // An older build may have left a position-only checkpoint.
      try {
        const position = JSON.parse(sessionStorage.getItem(KEY))
        sessionStorage.removeItem(KEY)
        if (Array.isArray(position) && position.length === 3 && position.every(Number.isFinite)) place(...position)
      } catch {}
      return null
    }
    history.replaceState(state, '')
    peak = world.peaks.find((q) => q.id === back.peak) || peak
    Object.assign(session, back.session)
    lifts.time = back.liftTime
    if (back.mode === 'lobby') return back
    const line = world.lines.find((candidate) => candidate.name === back.ride?.line)
    if (![back.player?.x, back.player?.z, back.player?.yaw].every(Number.isFinite)) return null
    if (back.mode !== 'ski' && !(back.mode === 'ride' && line)) return null
    place(back.player.x, back.player.z, back.player.yaw)
    Object.assign(p, back.player)
    p.snow = world.surface(p.x, p.z, p.y)
    attempt = unpackProgress(back.attempt)
    onPiste = unpackProgress(back.onPiste)
    left = back.left ?? 0
    atHome = back.atHome
    bankedDescent = back.bankedDescent
    if (line && back.mode === 'ride') {
      ride = { ...back.ride, line }
      setMode('ride')
    }
    return back
  }

  for (const b of document.querySelectorAll('.tiers button')) b.addEventListener('click', () => {
    if (b.dataset.tier === tier || blackout) return
    saved.tier = b.dataset.tier
    const url = new URL(location.href)
    if (save()) url.searchParams.delete('graphics')
    else url.searchParams.set('graphics', saved.tier)
    history.replaceState({ ...history.state, [GRAPHICS_RESUME]: graphicsCheckpoint() }, '', url)
    location.reload()
  })
  click('pausebtn', () => act.pause($('pausebtn')))
  click('mapbtn', () => act.map($('mapbtn')))
  click('viewbtn', act.view)
  click('prompt', act.lift)
  $('full').hidden = !document.fullscreenEnabled
  click('full', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}))
  addEventListener('pointerdown', () => sound.wake(), { once: true })
  addEventListener('keydown', () => sound.wake(), { once: true })
  document.addEventListener('visibilitychange', () => {
    sound.away(document.hidden)
    meter.skip()
    if (document.hidden && mode === 'ski' && !paused && !mapOpen) act.pause()
  })
  addEventListener('pagehide', save)

  // ---- Every frame ----
  const shown = {}, text = (id, v) => shown[id] !== v && ($(id).textContent = shown[id] = v)
  let frame = 0
  function hud(dt) {
    frame++
    toastLeft -= dt
    if (toastLeft < 0) $('toast').classList.remove('on')
    trickLeft -= dt
    if (trickLeft < 0) $('trick').className = ''
    resultLeft -= dt
    if (resultLeft < 0) $('result').classList.remove('on')
    if (mode === 'lobby') return
    if (frame % 3 === 0) {
      text('speed', Math.round(mode === 'ride' ? ride.line.timing && ({ gondola: 7, chair_lift: 5 }[ride.line.kind] || 3.4) * 3.6 : p.speed * 3.6) + '')
      text('height', Math.round(1040 + p.y).toLocaleString('en') + ' m')
      const s = p.snow, run = s.trail || (s.edge < 3 ? s.run : null), name = mode === 'ride' ? ride.line.name : run ? run.name : 'Off piste'
      text('where', name)
      text('disc', mode === 'ski' && run?.n ? run.n + '' : '')
      $('disc').className = 'disc ' + (mode === 'ski' && run ? run.colour : 'none')
      text('snow', mode === 'ride' ? metres(ride.line.length) : s.type !== 'powder' ? s.name : s.light > 0.72 ? 'Light, deep powder' : s.light < 0.3 ? 'Firm powder' : s.name)
      text('clock', mode === 'ski' && attempt?.going ? time(attempt.t) : '')
      const sum = session.points + (p.chain || 0)
      text('points', sum ? sum.toLocaleString('en') + ' points' : '')
      text('note', mode === 'ride' ? `Up ${metres(ride.line.towers.at(-1).base - ride.line.towers[0].base)}` : s.note)
    }
    if (frame % 8 === 0) {
      drawMini()
      near = null
      if (mode === 'ski' && !p.crash) for (const l of world.lines) if (hypot(p.x - l.towers[0].x, p.z - l.towers[0].z) < (l.drag ? 16 : 25) && p.speed < 14) near = l
      const say = mode === 'ride' ? (ride.jumped ? '' : 'Skip the ride') : near ? 'Ride ' + near.name : ''
      if (shown.prompt !== say) {
        $('prompt').innerHTML = say ? (touch ? '' : '<kbd>E</kbd>') + escape(say) : ''
        $('prompt').classList.toggle('on', !!say)
        shown.prompt = say
      }
    }
  }

  // Tracks: one groove for each ski, deeper on the outside ski and in soft snow. On a groomed run
  // they are only scratches, 1 to 3 cm deep.
  function mark(v) {
    const sx = cos(v.yaw), sz = sin(v.yaw), fx = sin(v.yaw), fz = -cos(v.yaw), now = [-1, 1].map((s) => [v.x + sx * s * 0.17 + fx * 0.3, v.z + sz * s * 0.17 + fz * 0.3])
    const deck = world.deck(v.x, v.z, v.y)
    if (!v.air && !v.rail && was && v.speed > 0.15 && !deck && hypot(now[0][0] - was[0][0], now[0][1] - was[0][1]) < 4) {
      const s = v.snow, soft = (1 - s.hard) * (s.type === 'powder' ? 0.6 + 0.4 * s.light : 1), skid = abs(sin(v.slip)), depth = 0.006 + 0.075 * soft * soft + U.uFresh.value * 0.25 + abs(v.edge) * 0.025 * (0.3 + soft), width = v.crash ? 0.34 : 0.055 + 0.05 * soft + skid * 0.42 * clamp(v.speed / 6)
      // In powder the legs plough a trench, and the skis cut two ruts in its floor.
      const light = s.type === 'powder' ? s.light : 1, sink = v.sink || 0, mid = (q) => [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], from = mid(was), to = mid(now)
      if (sink > 0.08) deform.groove(...from, ...to, 0.27 + 0.14 * sink + skid * 0.3, sink * 0.94, 0.05 + sink * 0.2, v.edge > 0.15 ? -1 : v.edge < -0.15 ? 1 : 0, light)
      for (const k of [0, 1]) {
        const outer = (k ? 1 : -1) * v.edge < 0 ? 1 : 0.62
        deform.groove(was[k][0], was[k][1], now[k][0], now[k][1], width, sink + depth * outer * (1 - 0.55 * skid), (sink > 0.08 ? 0 : 1) * depth * (0.35 + 0.8 * abs(v.edge) + skid), v.edge > 0.1 ? -1 : v.edge < -0.1 ? 1 : 0, light)
      }
    }
    was = v.air || v.rail ? null : now
  }

  const view = {}
  let old = null
  function skiing(dt, keys) {
    left = min(left + dt, 0.1)
    while (left >= FIXED) {
      old = { x: p.x, y: p.y, z: p.z, yaw: p.yaw }
      step(p, keys, world, FIXED, emit)
      progress(FIXED)
      left -= FIXED
    }
    const k = left / FIXED, a = old && hypot(old.x - p.x, old.z - p.z) < 3 ? old : p
    Object.assign(view, p, { x: mix(a.x, p.x, k), y: mix(a.y, p.y, k), z: mix(a.z, p.z, k), yaw: a.yaw + turnTo(a.yaw, p.yaw) * k })
    const s = p.snow
    if (!p.air && !p.crash && !p.rail) {
      const v = p.speed, skid = abs(sin(p.slip)) * smooth(3, 10, v), bite = abs(p.edge) * smooth(6, 20, v), soft = s.type === 'powder' ? 0.55 + 0.45 * s.light : s.type === 'ice' ? 0 : 0.35 + min(0.4, U.uFresh.value * 2)
      const amount = clamp(bite * 0.75 + skid * 0.9 + p.brake * smooth(2, 9, v) * 0.8) * (s.type === 'ice' ? 0.35 : 0.65 + 0.35 * soft)
      if (amount > 0.05) powder.spray(p, amount, abs(p.slip) > 0.12 ? -Math.sign(p.slip) : p.edge > 0 ? -1 : 1, soft, dt)
      if (s.type === 'powder') powder.deep(p, dt)
    } else if (p.crash && p.speed > 2) powder.spray(p, 0.7, Math.random() < 0.5 ? 1 : -1, 0.8, dt)
    powder.who.value.set(view.x, view.y + 0.75 - (view.sink || 0) * 0.5, view.z)
    mark(view)
    eye.turn = input.look
    eye.ski(view, dt)
    skier.show(eye.view !== 'helmet' || !!p.crash)
    skier.pose(view, keys, dt, U.uWind.value)
    return view
  }
  const at = new T.Vector3()
  function riding(dt) {
    const { line, i } = ride
    ride.t += dt
    const kind = line.kind, quick = ride.jumped ? 1.6 : 1 + (line.drag ? 1.6 : 3) * smooth(0.4, 3, ride.t), L = line.length
    lifts.time += dt * (quick - 1)
    const d = carrierAt(line, lifts.time, i / line.count), heading = loopPoint(at, line, d)
    if (dt && !blackout && (d > L - 4 || (ride.done && d < L * 0.5))) {
      if (!ride.done) {
        ride.done = true
        cut(getOff)
      }
    } else if (dt && ride.t > 17 && d < L * 0.7) skipRide()
    // Where you are on it.
    const yaw = PI - heading
    Object.assign(p, { x: at.x, z: at.z, yaw, speed: 0, edge: 0, vx: 0, vy: 0, vz: 0, air: false, crash: 0, slip: 0, sink: 0, rail: null, normal: [0, 1, 0] })
    p.y = line.drag ? world.height(at.x, at.z) : at.y - 3.72
    if (line.drag) {
      p.normal = world.normal(at.x, at.z)
      p.speed = 3.4
      mark(p)
    }
    const seated = kind === 'chair_lift'
    skier.show(kind !== 'gondola')
    Object.assign(view, p, { sit: seated ? 1 : 0, snow: world.surface(p.x, p.z) })
    if (seated) {
      view.x += cos(heading) * 0.26
      view.z -= sin(heading) * 0.26
    }
    skier.pose(view, idle, dt, U.uWind.value)
    eye.turn = input.look
    if (line.drag) at.y = p.y + 1.1
    eye.ride(at, heading, dt, kind, ride.t, ride.jumped ? 99 : d)
    return p
  }

  // Keep it smooth: fewer pixels when frames take too long.
  const pace = new Pace(quality.pixels, TIERS[tier].least, TIERS[tier].pixels)

  // ---- Frame times ----
  const words = (r) => [`${Math.round(r.fps)} fps`, `slowest ${r.slowest} ms`, `game ${r.code.toFixed(1)} ms`, `sharpness ${Math.round(r.picture * 100)}%`]
  function report() {
    const rows = meter.summary()
    $('sums').innerHTML = rows.map((r) => `<tr><th>${r.name}</th>${[Math.round(r.fps), r.slowest + ' ms', r.code.toFixed(1) + ' ms', Math.round(r.picture * 100) + '%'].map((w) => `<td>${w}</td>`).join('')}</tr>`).join('')
    $('sums').parentElement.hidden = $('copy').hidden = !rows.length
    $('nosums').hidden = !!rows.length
  }
  function measure(ms, code) {
    if (paused || mapOpen || mode === 'lobby') return meter.skip()
    const names = [mode === 'ride' ? 'Lifts' : p.snow.type === 'powder' ? 'Powder' : 'Pistes']
    if (p.y > 800) names.push('Near the tops')
    if (!meter.frame(ms, code, sharp, names) || !saved.meter) return
    const [fps, slowest, game, picture] = words(meter.now), { triangles, calls } = stage.renderer.info.render
    $('now').textContent = `${fps}, ${slowest}\n${picture}, ${game}\n${(triangles / 1e6).toFixed(2)}M triangles, ${calls} draws`
  }

  let last = 0
  const look = new T.Vector3()
  function tick(dt, draw = true) {
    if (gl.isContextLost()) return
    const keys = input.read(dt, playing())
    clock += dt
    const still = paused || (mapOpen && mode !== 'lobby'), move = still ? 0 : dt
    let who = p
    if (!still) {
      if (mode === 'ski') who = skiing(dt, keys)
      else if (mode === 'ride') who = riding(dt)
      else {
        tour.s += dt * 17
        if (tour.s > tour.run.length - 180) {
          tour.run = world.runs[floor(Math.random() * 11)]
          tour.s = 60
          eye.cut()
        }
        skier.show(false)
        eye.fly(tour.run, tour.s, dt)
        who = world.onRun(tour.run, tour.s)
      }
    }
    const e = stage.camera.position, fallen = !still ? weather.update(move) : 0
    if (!still) {
      deform.centre(who.x, who.z)
      deform.update(fallen, move, who.x, who.z, who.vx || 0, who.vz || 0)
      filled += fallen
      world.fresh = U.uFresh.value
      if (filled > 0.004) {
        world.fill(filled * 5)
        filled = 0
      }
      stage.camera.updateMatrixWorld()
      lifts.update(dt, stage.camera, ride)
      crowd.update(dt, e, deform, lifts.frustum)
      powder.update(dt, p.y - 0.3)
      drift.update(dt, e, stage.camera.getWorldDirection(look))
      flakes.update(dt)
      props.update(dt, e, clock)
      fixtures.update(e, U.uPixel.value)
      forest.update(stage.camera)
      terrain.update(e.x, e.z, lifts.frustum)
      // The torch on the helmet.
      const night = mode === 'ski' ? 1 : 0
      U.uHead.value.set(who.x, (who.y ?? 0) + 1.75, who.z, night)
      U.uHeadDir.value.set(sin(who.yaw || 0), -0.2 + clamp((p.vy || 0) / 24, -0.4, 0.2), -cos(who.yaw || 0)).normalize()
    }
    sound.update(p, still ? 'still' : mode, hypot(U.uWind.value.x, U.uWind.value.z))
    hud(move)
    needsDraw ||= !still
    if (draw && needsDraw) {
      if (still) {
        stage.camera.updateMatrixWorld()
        lifts.update(0, stage.camera, ride)
        crowd.update(0, e, deform, lifts.frustum)
        forest.update(stage.camera)
        terrain.update(e.x, e.z, lifts.frustum)
      }
      const focus = mode === 'lobby' ? eye.aim : at.set(who.x, who.y ?? world.ground(who.x, who.z), who.z)
      stage.draw(focus, mode === 'ski' && !still ? smooth(19, 40, p.speed) * 0.34 : 0)
      needsDraw = false
    }
  }
  function loop(now) {
    requestAnimationFrame(loop)
    const ms = now - last, dt = clamp(ms / 1000, 0.001, 0.05)
    last = now
    if (document.hidden || gl.isContextLost()) return
    const from = performance.now()
    tick(dt)
    measure(ms, performance.now() - from)
    if (!paused && !mapOpen && pace.frame(ms)) {
      quality.pixels = pace.pixels
      size()
    }
  }
  setMode('lobby')
  const back = restoreGraphics()
  tour.run = world.runs.find((r) => r.from === peak.id)
  refresh()
  tick(mode === 'lobby' ? 0.016 : 0)
  await wait(1, 'Ready')
  document.body.classList.add('ready')
  if (mode !== 'lobby') focus($('view'))
  if (back?.paused && mode !== 'lobby' && !paused) act.pause()
  // Handles for the tests and for tinkering in the console.
  window.lauftal = { meter, measure, skier, powder, world, stage, weather, eye, input, sound, saved, session, tick, place, dropIn, board, home, act, lifts, get p() { return p }, get mode() { return mode }, get attempt() { return attempt }, get ride() { return ride }, fall: () => fall(p, emit, 9) }
  if (!asked.has('still')) requestAnimationFrame((t) => {
    last = t
    loop(t)
  })
}

start().catch((e) => {
  console.error(e)
  document.body.classList.add('failed')
  $('loading').textContent = e instanceof UnsupportedGraphicsError ? e.message : 'The mountain did not load. Check your connection and reload.'
})
