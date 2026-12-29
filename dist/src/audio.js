// Sound, made on the spot: wind, skis on different kinds of snow, bells and thumps.
import { clamp, abs, max, min } from './math.js'

export class Sound {
  constructor() {
    this.on = true
  }
  // Browsers allow sound only after a click or a key press.
  wake() {
    if (!this.on) return
    if (this.ac) return void (this.ac.state !== 'running' && this.ac.resume().catch(() => {}))
    try {
      const ac = (this.ac = new AudioContext()), n = 3 * ac.sampleRate, buffer = ac.createBuffer(1, n, ac.sampleRate), d = buffer.getChannelData(0)
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
      this.noise = buffer
      this.out = ac.createGain()
      this.out.gain.value = 0.75
      this.out.connect(ac.destination)
      const layer = (type, hz, q) => {
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain()
        s.buffer = buffer
        s.loop = true
        s.playbackRate.value = 0.9 + Math.random() * 0.2
        f.type = type
        f.frequency.value = hz
        f.Q.value = q
        g.gain.value = 0
        s.connect(f).connect(g).connect(this.out)
        s.start(0, Math.random() * 2)
        return { f: f.frequency, g: g.gain }
      }
      this.wind = layer('lowpass', 380, 0.4)
      this.whistle = layer('bandpass', 900, 5)
      this.glide = layer('bandpass', 1500, 0.7)
      this.edge = layer('bandpass', 2600, 1)
      this.hum = layer('bandpass', 110, 9)
    } catch {
      this.on = false
    }
  }
  // Nobody wants to hear the wind from a game they can't see.
  away(gone) {
    if (gone) this.ac?.suspend?.().catch(() => {})
    else if (this.on) this.ac?.resume?.().catch(() => {})
  }
  toggle() {
    this.on = !this.on
    if (this.on) this.wake()
    if (this.ac) {
      this.out.gain.setTargetAtTime(this.on ? 0.75 : 0, this.ac.currentTime, 0.05)
      // Once it has faded out there is nothing left to work on.
      if (!this.on) setTimeout(() => this.on || this.away(true), 300)
    }
    return this.on
  }
  update(p, state, gale) {
    if (!this.ac || !this.on) return
    // The ear can't follow more than about 14 changes a second, and a silent game needs none.
    const quiet = state !== 'ski' && state !== 'ride', t = this.ac.currentTime
    if (state === this.state && t - this.last < (quiet ? 1 : 0.07)) return
    this.state = state
    this.last = t
    const set = (a, v, k = 0.08) => a.setTargetAtTime(v, t, k), ski = state === 'ski', v = ski ? p.speed : 0, down = ski && !p.air && !p.crash
    const q = clamp(v / 32), type = p.snow?.type
    set(this.wind.g, 0.035 + gale * 0.012 + q * q * 0.42)
    set(this.wind.f, 260 + q * 900 + gale * 14)
    set(this.whistle.g, max(0, gale - 7) * 0.0022 + max(0, q - 0.55) * 0.05)
    set(this.whistle.f, 700 + gale * 25 + q * 500, 0.3)
    const tone = { corduroy: [1700, 0.05], powder: [520, 0.09], ice: [3600, 0.045], mogul: [1200, 0.07], crust: [2400, 0.08], slush: [700, 0.09] }[type] || [1500, 0.05]
    set(this.glide.f, tone[0] * (0.7 + q * 0.7))
    set(this.glide.g, down ? tone[1] * clamp(v / 14) : 0, 0.04)
    set(this.edge.f, type === 'ice' ? 4300 : type === 'powder' ? 800 : 2300)
    set(this.edge.g, p.rail ? 0.14 : down ? clamp(v / 12) * (abs(p.edge) * 0.09 + abs(Math.sin(p.slip)) * 0.2 + p.brake * 0.16) * (type === 'powder' ? 0.7 : 1) : 0, 0.04)
    set(this.hum.g, state === 'ride' ? 0.24 : 0, 0.4)
  }
  #tone(hz, length, loud, type = 'sine', when = 0, slide = 1) {
    if (!this.ac || !this.on) return
    const { ac } = this, o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when
    o.type = type
    o.frequency.setValueAtTime(hz, t)
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(hz * slide, t + length)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(loud, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    o.connect(g).connect(this.out)
    o.start(t)
    o.stop(t + length + 0.02)
    o.onended = () => [o, g].forEach((n) => n.disconnect())
  }
  #puff(hz, length, loud) {
    if (!this.ac || !this.on) return
    const { ac } = this, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime
    s.buffer = this.noise
    f.type = 'lowpass'
    f.frequency.setValueAtTime(hz, t)
    f.frequency.exponentialRampToValueAtTime(hz * 0.3, t + length)
    g.gain.setValueAtTime(loud, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    s.connect(f).connect(g).connect(this.out)
    s.start(t, Math.random() * 2, length + 0.05)
    s.onended = () => [s, f, g].forEach((n) => n.disconnect())
  }
  land(hit, soft) {
    const k = min(1, hit / 11)
    this.#puff(soft ? 500 : 1100, 0.2 + 0.3 * k, 0.15 + 0.5 * k)
    this.#tone(92, 0.16, 0.12 + 0.3 * k, 'sine', 0, 0.5)
  }
  jump() {
    this.#puff(2200, 0.12, 0.12)
  }
  fall() {
    this.#puff(900, 0.7, 0.6)
    this.#tone(70, 0.3, 0.3, 'sine', 0, 0.5)
  }
  rail() {
    this.#tone(520, 0.25, 0.1, 'triangle')
    this.#tone(1310, 0.18, 0.05, 'triangle')
  }
  trick(n) {
    for (let k = 0; k <= min(3, n); k++) this.#tone([587, 740, 880, 1175][k], 0.24, 0.07, 'triangle', k * 0.06)
  }
  // A cowbell: two hard, slightly sour tones.
  cowbell(times = 2) {
    for (let k = 0; k < times; k++) {
      this.#tone(562, 0.34, 0.09, 'square', k * 0.19)
      this.#tone(845, 0.28, 0.07, 'square', k * 0.19)
    }
  }
  finish() {
    ;[392, 523, 659, 784, 659, 784].forEach((hz, k) => this.#tone(hz, 0.42, 0.1, 'triangle', k * 0.13))
    this.cowbell(4)
  }
  click() {
    this.#tone(660, 0.07, 0.05, 'triangle')
  }
}
