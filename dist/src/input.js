// Keyboard, touch and gamepad, all turned into the same few numbers.
import { clamp, max, abs } from './math.js'

const BINDINGS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], tuck: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], jump: ['Space'], sharp: ['ShiftLeft', 'ShiftRight'] }
const KEYS = new Set(Object.values(BINDINGS).flat())
const PAD_ACTIONS = [[0, 'jump'], [1, 'lift'], [2, 'view'], [3, 'reset'], [8, 'map'], [9, 'pause']]
const menuAction = (name) => name === 'map' || name === 'pause'
export class Input {
  // `press(name)` is called for everything that happens once.
  constructor(surface, press, playing) {
    this.held = new Set()
    this.state = { steer: 0, tuck: 0, brake: 0, jump: false, sharp: false }
    this.touch = { steer: 0 }
    this.look = { x: 0, y: 0, on: false }
    this.pad = {}
    this.press = press
    const once = { KeyR: 'reset', KeyE: 'lift', Enter: 'lift', KeyM: 'map', KeyV: 'view', KeyP: 'pause', Escape: 'pause', KeyN: 'weather', KeyT: 'time', KeyF: 'meter' }
    addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return
      if (KEYS.has(e.code)) {
        // Space and Enter still work the buttons of the menus.
        if (!playing() || (e.target.tagName === 'BUTTON' && e.code === 'Space')) return
        this.held.add(e.code)
        e.preventDefault()
        if (!e.repeat && e.code === 'Space') press('jump')
      } else if (once[e.code] && !e.repeat && !(e.code === 'Enter' && e.target.tagName === 'BUTTON')) {
        if (e.code === 'Escape') e.preventDefault()
        press(once[e.code])
      }
    })
    addEventListener('keyup', (e) => this.held.delete(e.code))
    addEventListener('blur', () => this.clear())
    // Left thumb steers anywhere on the left half. A mouse drag looks round.
    this.drag = { id: null, from: 0, mouse: null }
    const d = this.drag
    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        d.mouse = [e.clientX, e.clientY]
        surface.setPointerCapture(e.pointerId)
      } else if (d.id === null) {
        d.id = e.pointerId
        d.from = e.clientX
      }
    })
    addEventListener('pointermove', (e) => {
      if (e.pointerId === d.id) this.touch.steer = clamp((e.clientX - d.from) / 58, -1, 1)
      else if (d.mouse) {
        this.look.on = true
        this.look.x += (e.clientX - d.mouse[0]) * 0.005
        this.look.y = clamp(this.look.y + (e.clientY - d.mouse[1]) * 0.003, -0.4, 1.2)
        d.mouse = [e.clientX, e.clientY]
      }
    })
    const end = (e) => {
      if (e.pointerId === d.id) {
        d.id = null
        this.touch.steer = 0
      }
      d.mouse = null
      this.look.on = false
    }
    addEventListener('pointerup', end)
    addEventListener('pointercancel', end)
    for (const b of document.querySelectorAll('[data-hold]')) {
      const name = b.dataset.hold
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        b.setPointerCapture(e.pointerId)
        b.classList.add('down')
        this.held.add('t-' + name)
        if (name === 'jump') press('jump')
      })
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => {
        b.classList.remove('down')
        this.held.delete('t-' + name)
      })
      b.addEventListener('contextmenu', (e) => e.preventDefault())
    }
  }
  // Let go of everything: keys, thumb and mouse.
  clear() {
    this.held.clear()
    this.touch.steer = 0
    this.drag.id = this.drag.mouse = null
    this.look.on = false
  }
  read(dt, playing = true) {
    const h = (name) => Number(this.held.has('t-' + name) || BINDINGS[name].some((code) => this.held.has(code))), s = this.state
    let steer = h('right') - h('left') || this.touch.steer, tuck = h('tuck'), brake = h('brake'), jump = !!h('jump'), sharp = !!h('sharp')
    const pad = navigator.getGamepads?.().find?.((p) => p?.connected && p.mapping === 'standard')
    const b = (i) => pad?.buttons[i]?.value || 0
    if (pad && playing) {
      const x = pad.axes[0]
      if (abs(x) > 0.14) steer = clamp(x * 1.1, -1, 1)
      tuck = max(tuck, b(7))
      brake = max(brake, b(6))
      jump ||= b(0) > 0.5
      sharp ||= b(5) > 0.5
      if (abs(pad.axes[2]) > 0.18) this.look.x += pad.axes[2] * dt * 2
    }
    for (const [i, name] of PAD_ACTIONS) {
      const on = b(i) > 0.5
      if (on && !this.pad[i] && (playing || menuAction(name))) this.press(name)
      this.pad[i] = on
    }
    if (!this.look.on) {
      const k = Math.exp(-dt * 2.2)
      this.look.x *= k
      this.look.y *= k
    }
    return Object.assign(s, { steer, tuck, brake, jump, sharp })
  }
}
