import { render, resetSnow, size, nextView } from './world.js'
import { fresh, step, finish, gates, badges } from './ski.js'
const $ = (id) => document.getElementById(id),
  show = (id, visible) => ($(id).hidden = !visible)
import { pitch, route } from './course.js'
let race = false
function switchMode(on) {
  race = on
  document.body.classList.toggle('racing', race)
  p.race = on
  for (let id of ['free', 'race']) {
    const selected = (id === 'race') === race
    $(id).classList.toggle('chosen', selected)
    $(id).setAttribute('aria-pressed', selected)
  }
  $('hint').innerHTML = race ? '16 gates · Best ' + (best ? time(best) : '--:--.--') : ''
}
$('free').onclick = () => {
  switchMode(false)
  $('free').blur()
  render(p, now)
}
$('race').onclick = () => {
  switchMode(true)
  $('race').blur()
  render(p, now)
}
let W,
  H,
  p = fresh(),
  state = 'lobby',
  mobile = matchMedia('(pointer:coarse)').matches,
  sound = true,
  ac,
  wind,
  low,
  skid,
  filter,
  keys = {},
  best = 0,
  oldPad = {},
  msgUntil = 0,
  last = 0,
  previousRender = 0,
  now = 0
try {
  best = +localStorage.getItem('alpenlauf-v2') || 0
} catch {}
function time(s) {
  return [Math.floor(s / 60), Math.floor(s) % 60, Math.floor(s * 100) % 100]
    .map((v) => ('0' + v).slice(-2))
    .join(':')
    .replace(/:(\d\d)$/, '.$1')
}
function resize() {
  W = innerWidth
  H = innerHeight
  size(W, H)
  render(p, now)
}
function audio() {
  if (!sound) return
  try {
    if (ac) {
      ac.resume()
      return
    }
    ac = new AudioContext()
    const buf = ac.createBuffer(1, 2 * ac.sampleRate, ac.sampleRate),
      data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    let src = ac.createBufferSource()
    src.buffer = buf
    src.loop = true
    wind = ac.createGain()
    wind.gain.value = 0
    low = ac.createBiquadFilter()
    low.type = 'lowpass'
    src.connect(low).connect(wind).connect(ac.destination)
    filter = ac.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 2600
    skid = ac.createGain()
    skid.gain.value = 0
    src.connect(filter).connect(skid).connect(ac.destination)
    src.start()
  } catch {}
}
function bell(hz, l = 0.25) {
  if (!ac || !sound) return
  const a = ac.createOscillator(),
    v = ac.createGain()
  a.frequency.value = hz
  a.connect(v).connect(ac.destination)
  v.gain.setValueAtTime(0.08, ac.currentTime)
  v.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + l)
  a.start()
  a.stop(ac.currentTime + l)
}
function noise() {
  if (!wind) return
  let v = state === 'run' && sound ? p.v / 29 : 0
  low.frequency.setTargetAtTime(410 + v * 560, ac.currentTime, 0.15)
  wind.gain.setTargetAtTime(v * 0.2, ac.currentTime, 0.07)
  skid.gain.setTargetAtTime(
    p.h ? 0 : v * (0.024 + 0.13 * p.brake + 0.092 * Math.abs(p.turn) + p.land * 0.3),
    ac.currentTime,
    0.04,
  )
}
$('sound').onclick = () => {
  sound = !sound
  if (sound) {
    audio()
    bell(790)
  }
  $('sound').title = sound ? 'Mute' : 'Enable sound'
  $('sound').setAttribute('aria-label', $('sound').title)
  $('waves').setAttribute('d', sound ? 'M16 8q4 4 0 8M19 5q7 7 0 14' : 'M16 9l6 6m0-6-6 6')
}
show('full', document.fullscreenEnabled)
$('full').onclick = async () => {
  try {
    await (document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen())
  } catch {
    toast('Full screen unavailable')
  }
}
document.onfullscreenchange = () => {
  $('full').title = document.fullscreenElement ? 'Exit full screen' : 'Full screen'
  $('full').setAttribute('aria-label', $('full').title)
}
// Measure a drag relative to the press point. Lifting the finger releases the edge.
let dragId = null,
  dragOrigin = 0,
  analog = 0
const snowSurface = $('view')
snowSurface.onpointerdown = (e) => {
  if (state !== 'run' || dragId !== null || e.button !== 0) return
  snowSurface.setPointerCapture(e.pointerId)
  dragId = e.pointerId
  dragOrigin = e.clientX
}
snowSurface.onpointermove = (e) => {
  if (e.pointerId !== dragId) return
  const dx = e.clientX - dragOrigin
  analog = Math.sign(dx) * Math.min(1, Math.max(0, Math.abs(dx) - 5) / Math.min(134, W * 0.19))
}
snowSurface.onpointerup =
  snowSurface.onlostpointercapture =
  snowSurface.onpointercancel =
    (e) => {
      if (e.pointerId === dragId) {
        dragId = null
        analog = 0
      }
    }
function clearKeys() {
  dragId = null
  analog = 0
  keys = {}
  document.querySelectorAll('.down').forEach((e) => e.classList.remove('down'))
}
function ui() {
  clearKeys()
  document.body.dataset.mode = state
  show('camera', state === 'run' || state === 'lobby')
  document.activeElement?.blur()
  document.body.classList.toggle('mobile', mobile)
  for (let id of ['lobby', 'startPane']) show(id, state === 'lobby')
  for (let id of ['hud', 'pause']) show(id, state === 'run')
  show('touch', state === 'run' && mobile)
  show('overlay', !['run', 'lobby'].includes(state))
  show('help', state === 'lobby' || state === 'run')
  show('full', document.fullscreenEnabled && state === 'lobby')
  switchMode(race)
  $('message').textContent = ''
}
function stats() {
  $('speed').textContent = Math.round(p.v * 3.6)
  $('clock').textContent = race ? time(p.t) : '↓ ' + Math.round(route(0, 4) - route(p.d, 4)) + ' m'
  $('left').textContent = Math.ceil(finish - p.d) + ' m left'
  $('fill').style.width = p.d / 12 + '%'
  $('gates').textContent = race
    ? p.hits + '/16 gates'
    : Math.round((pitch(p.d) * 180) / Math.PI) + '° slope'
}
function reset(next) {
  p = fresh()
  resetSnow()
  state = next
  ui()
  stats()
  if (state === 'run') {
    audio()
    p.v = 3.8
    if (race) bell(630)
  }
  render(p, now)
}
function start() {
  reset('run')
}
function resume() {
  state = 'run'
  ui()
  audio()
}
function lobby() {
  reset('lobby')
}
function panel(title, html, primary, action, alt, action2, back) {
  ui()
  $('headline').textContent = title
  $('content').innerHTML = html
  $('main').textContent = primary
  $('main').onclick = action
  show('other', !!alt)
  $('other').textContent = alt
  $('other').onclick = action2
  show('home', !!back)
}
const item = (a, b) => '<div class="item"><span>' + a + '</span><span>' + b + '</span></div>'
function stamps() {
  return (
    '<h3>Mountain stamps</h3>' +
    badges.map(([name, task], i) => item((p.stamps & (1 << i) ? '★ ' : '☆ ') + name, task)).join('')
  )
}
function pause() {
  if (state !== 'run') return
  state = 'pause'
  panel(
    'Paused',
    (race ? item('Time', time(p.t)) : '') +
      (race ? item('Gates cleared', p.hits + ' / 16') : '') +
      item('Distance left', Math.ceil(finish - p.d) + ' m') +
      (race ? '' : stamps()) +
      '<button class="secondary" id="guide">Controls</button>',
    'Resume',
    resume,
    'Restart run',
    start,
    true,
  )
  $('guide').onclick = guide
}
function guide() {
  let from = state
  state = 'help'
  panel(
    'Controls',
    (race
      ? '<p>Pass between each pair of flags. Each missed gate adds three seconds.</p>'
      : '<p>Glide downhill automatically. Hold left or right to carve, then release to ease back downhill. Hold the brake to stop and take in the view.</p>') +
      '<div id="tabs"></div><div id="rows"></div><details><summary>Reiteralm map credits</summary><p>Adapted from <a href="https://github.com/jonsole/rc-flight-sim/blob/dev/src/locations/reiteralm.json" target="_blank">jonsole/rc-flight-sim</a>. Smoothed terrain with 1.3× vertical scale. Heights © BEV, CC BY 4.0. Distant mountains from Mapzen Terrain Tiles. Pistes, lifts and buildings © OpenStreetMap contributors. <a href="map/credits.html" target="_blank">Data and licences</a></p></details>',
    'Got it',
    () => {
      if (from === 'lobby') lobby()
      else if (from === 'pause') {
        state = 'run'
        pause()
      } else resume()
    },
  )
  let types = ['Keyboard', 'Touch', 'Gamepad']
  let rows = [
    ['Carve', 'A / D or ← / →', 'Drag or tap arrows', 'Left stick'],
    ['Tuck for speed', 'W or ↑', 'Tuck', 'Right trigger'],
    ['Brake', 'S or ↓', 'Brake', 'Left trigger'],
    ['Camera', 'V', 'Camera icon', 'X'],
    ['Jump', 'Space', 'Jump', 'A'],
    ['Pause', 'Esc or P', 'Pause icon', 'Start'],
    ['Restart', 'R', 'Pause menu', 'Y'],
  ]
  function tab(n) {
    $('tabs').innerHTML = types
      .map((t, i) => '<button class="' + (i === n ? 'on' : '') + '">' + t + '</button>')
      .join('')
    $('rows').innerHTML =
      rows.map((r) => item(r[0], r[n + 1])).join('') +
      (n === 1 ? '' : item('Tight turn', n === 0 ? 'Hold Shift' : 'Right bumper'))
    ;[...$('tabs').children].forEach((b, i) => (b.onclick = () => tab(i)))
  }
  tab(mobile ? 1 : 0)
}
function end() {
  state = 'end'
  if (!race) {
    panel(
      'Down in the valley',
      item('Distance', '1,200 m') +
        item('Top speed', Math.round(p.top * 3.6) + ' km/h') +
        item('Vertical drop', '424 m') +
        stamps(),
      'Ski again',
      start,
      'Back to start',
      lobby,
    )
    return
  }
  const missed = gates.length - p.hits,
    total = p.t + 3 * missed,
    record = !best || total < best
  if (record) {
    best = total
    try {
      localStorage.setItem('alpenlauf-v2', best)
    } catch {}
  }
  bell(990, 0.6)
  panel(
    record ? 'Personal best!' : 'Run complete',
    '<div class="stat">' +
      time(total) +
      '</div>' +
      item('Run time', time(p.t)) +
      item('Gates cleared', p.hits + ' / 16') +
      item('Missed gates', '+' + missed * 3 + ' s') +
      item('Top speed', Math.round(p.top * 3.6) + ' km/h') +
      item('Best time', time(best)),
    'Ski again',
    start,
    'Back to start',
    lobby,
  )
}
function jump() {
  if (state === 'run' && !p.h && !p.land && p.v > 1) {
    p.vy = 4.65
    p.h = 0.001
  }
}
$('start').onclick = start
$('pause').onclick = pause
$('home').onclick = lobby
$('help').onclick = guide
function cameraView() {
  const name = nextView()
  $('camera').setAttribute('title', name + ' view · V')
  $('camera').blur()
  toast(name)
  render(p, now)
}
$('camera').onclick = cameraView
function action(k) {
  if (k === 'KeyV' && (state === 'run' || state === 'lobby')) cameraView()
  if (k === 'Escape' || k === 'KeyP') {
    if (state === 'run') pause()
    else if (state === 'pause') resume()
    else if (state === 'help') $('main').click()
  }
  if (k === 'Space' || k === 'Enter') {
    if (state === 'run') jump()
    else if (state === 'lobby') start()
    else $('main').click()
  }
  if (k === 'KeyR' && state !== 'help') start()
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (e.target.tagName === 'BUTTON' && ['Enter', 'Space'].includes(e.code)) return
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault()
  if (!e.repeat) action(e.code)
  keys[e.code] = true
})
addEventListener('keyup', (e) => (keys[e.code] = false))
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' && !mobile) {
    mobile = true
    document.body.classList.add('mobile')
    show('touch', state === 'run')
  }
})
for (let b of document.querySelectorAll('[data-k]')) {
  const key = b.dataset.k
  b.onpointerdown = (e) => {
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    b.classList.add('down')
    keys[key] = true
    if (key === 'Space') jump()
  }
  b.onlostpointercapture =
    b.onpointercancel =
    b.onpointerup =
      () => {
        keys[key] = false
        b.classList.remove('down')
      }
}
addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause()
    ac?.suspend()
  } else ac?.resume()
})
function controls() {
  let game
  try {
    game = Array.from(navigator.getGamepads?.() || []).find(Boolean)
  } catch {}
  let press = (i) => !!game?.buttons[i]?.pressed
  for (let [i, k] of [
    [0, 'Space'],
    [9, 'Escape'],
    [3, 'KeyR'],
    [2, 'KeyV'],
  ]) {
    if (press(i) && !oldPad[i]) action(k)
    oldPad[i] = press(i)
  }
  let stick = game?.axes[0] || 0
  return {
    steer:
      +(keys.KeyD || keys.ArrowRight || false) - +(keys.KeyA || keys.ArrowLeft || false) ||
      analog ||
      (Math.sign(stick) * Math.max(0, Math.abs(stick) - 0.11)) / 0.89,
    brake: keys.KeyS || keys.ArrowDown ? 1 : game?.buttons[6]?.value || 0,
    tuck: keys.KeyW || keys.ArrowUp ? 1 : game?.buttons[7]?.value || 0,
    edge: keys.ShiftLeft || keys.ShiftRight || press(5),
  }
}
function toast(msg) {
  $('message').textContent = msg
  msgUntil = now + 1.12
}
function notify(what) {
  if (!race) return
  if (what === 'miss') toast('Missed  +3 s')
  if (what === 'hit') {
    toast('Gate ' + p.passed + '  ✓')
    bell(1120)
  }
}
function frame(ms) {
  now = ms / 1000
  let dt = Math.min(0.25, now - last)
  last = now
  let input = controls()
  if (state === 'run') {
    while (dt > 0 && p.d < finish) {
      let t = Math.min(1 / 120, dt)
      step(p, input, t, notify)
      dt -= t
    }
    stats()
    if (p.d >= finish) end()
  }
  if (state === 'run' || (state === 'lobby' && now - previousRender > 0.15)) {
    render(p, now)
    previousRender = now
  }
  if (now > msgUntil && $('message').textContent) $('message').textContent = ''
  noise()
  requestAnimationFrame(frame)
}
addEventListener('resize', resize)
resize()
ui()
requestAnimationFrame(frame)
