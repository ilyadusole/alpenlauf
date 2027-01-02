// Sound, made on the spot: wind, skis on different kinds of snow, bells and thumps.
import { clamp, abs, max, min, sin, cos, atan2, PI, floor, smooth, turnTo } from './math.js'
import { skiSound } from './ski-sound.js'

const LOUD = 0.55, OPEN = 17000
const BITES = 28 // a second in the loop that makes an edge chatter

export class Sound {
  constructor() {
    this.on = true
  }
  // Browsers allow sound only after a click or a key press.
  wake() {
    if (!this.on) return
    if (this.ac) return void (this.ac.state !== 'running' && this.ac.resume().catch(() => {}))
    try {
      this.build(new AudioContext())
    } catch {
      this.ac = null // half built is no use
      this.on = false
    }
  }
  build(ac) {
    this.ac = ac
    // Two kinds of noise: a soft rush, as wind and snow make, and a crackle of single grains.
    const noise = (seconds, next) => {
      const n = floor(seconds * ac.sampleRate), buffer = ac.createBuffer(1, n, ac.sampleRate), d = buffer.getChannelData(0), blend = floor(0.05 * ac.sampleRate)
      for (let i = 0; i < n; i++) d[i] = next()
      // The end runs into the start, so that the loop can't be heard.
      for (let i = 0; i < blend; i++) d[n - blend + i] = d[n - blend + i] * (1 - i / blend) + d[i] * (i / blend)
      return buffer
    }
    let a = 0, b = 0, c = 0, grain = 0
    this.noise = noise(3.1, () => {
      const w = Math.random() * 2 - 1
      a = 0.997 * a + 0.03 * w
      b = 0.96 * b + 0.08 * w
      c = 0.6 * c + 0.2 * w
      return a * 0.22 + b * 0.5 + c * 0.75 + w * 0.12
    })
    this.grains = noise(2.3, () => {
      if (Math.random() < 0.004) grain = (Math.random() * 2 - 1) * (0.3 + 0.7 * Math.random() ** 3)
      grain *= 0.86
      return grain * (Math.random() * 1.4 - 0.4)
    })
    // Finer and far denser than those grains, or it would crackle: a hard edge scratching over ice.
    this.grit = noise(2.7, () => {
      if (Math.random() < 0.035) grain = (Math.random() * 2 - 1) * (0.35 + 0.65 * Math.random())
      grain *= 0.7
      return grain * (Math.random() * 1.6 - 0.6)
    })
    // Everything passes a filter that closes when your head is in the snow, then a limiter.
    this.ears = ac.createBiquadFilter()
    this.ears.type = 'lowpass'
    this.ears.frequency.value = OPEN
    const limit = ac.createDynamicsCompressor()
    limit.threshold.value = -10
    limit.ratio.value = 6
    limit.attack.value = 0.004
    this.out = ac.createGain()
    this.out.gain.value = LOUD
    this.ears.connect(limit).connect(this.out).connect(ac.destination)
    // What the skis do comes a little more from the side of the ski that carries you.
    this.feet = ac.createStereoPanner?.() || ac.createGain()
    this.feet.connect(this.ears)
    const layer = (buffer, rate, to, ...filters) => {
      const s = ac.createBufferSource(), g = ac.createGain()
      s.buffer = buffer
      s.loop = true
      s.playbackRate.value = rate
      const made = filters.map(([type, hz, q]) => {
        const f = ac.createBiquadFilter()
        f.type = type
        f.frequency.value = hz
        f.Q.value = q
        return f
      })
      g.gain.value = 0
      ;[...made, g].reduce((from, next) => from.connect(next), s).connect(to)
      s.start(0, Math.random() * 2)
      return { f: made[0]?.frequency, g: g.gain, rate: s.playbackRate }
    }
    // An edge that bites and lets go shudders: this loop makes what goes into `teeth` swell and fade.
    // Each bite grows out of the one before. Short sharp ones, with silence between, are a rattle.
    const length = floor(4 * ac.sampleRate), beat = ac.createBuffer(1, length, ac.sampleRate), bites = beat.getChannelData(0), many = 4 * BITES
    const at = Array.from({ length: many }, (_, k) => floor(((k + (k ? 0.36 * (Math.random() - 0.5) : 0)) / many) * length)), high = at.map(() => 0.55 + 0.45 * Math.random())
    for (let k = 0; k < many; k++) {
      const from = at[k], to = at[k + 1] ?? length, next = high[(k + 1) % many]
      // Quick to let go, slower to take hold again.
      for (let i = from; i < to; i++) {
        const u = (i - from) / (to - from), low = 0.12
        bites[i] = u < 0.4 ? low + (high[k] - low) * (0.5 + 0.5 * cos((PI * u) / 0.4)) : low + (next - low) * (0.5 - 0.5 * cos((PI * (u - 0.4)) / 0.6))
      }
    }
    const teeth = ac.createGain()
    teeth.gain.value = 0
    teeth.connect(this.feet)
    const bite = ac.createBufferSource()
    bite.buffer = beat
    bite.loop = true
    bite.connect(teeth.gain)
    bite.start()
    this.bite = bite.playbackRate
    const { noise: rush, grains } = this
    this.wind = layer(rush, 1, this.ears, ['lowpass', 380, 0.4])
    this.whistle = layer(rush, 1.1, this.ears, ['bandpass', 900, 5])
    this.glide = layer(rush, 1, this.feet, ['bandpass', 3200, 0.5]) // the base over the snow
    this.drum = layer(rush, 0.5, this.feet, ['lowpass', 170, 0.8]) // the ground drumming on the skis
    this.cut = layer(rush, 0.9, this.feet, ['bandpass', 1500, 0.8]) // an edge cutting in
    this.groan = layer(rush, 0.42, this.feet, ['bandpass', 520, 1.1]) // and the ski bending above it
    this.scrape = layer(rush, 0.9, this.feet, ['bandpass', 1500, 0.55]) // skis pushed sideways
    this.shudder = layer(rush, 0.95, teeth, ['bandpass', 2000, 0.55]) // the same edge, when it can't quite hold
    this.shake = layer(rush, 0.5, teeth, ['lowpass', 260, 0.5]) // and the ski shaking with it
    this.crumbs = layer(grains, 1, this.feet, ['highpass', 900, 0.5]) // grains flying off
    this.scratch = layer(this.grit, 1, this.feet, ['bandpass', 4000, 0.8]) // steel over ice
    this.plough = layer(rush, 0.6, this.feet, ['lowpass', 480, 0.6]) // pushing through soft snow
    this.steel = layer(rush, 1, this.feet, ['bandpass', 2100, 22])
    this.hum = layer(rush, 1, this.ears, ['bandpass', 110, 9])
    return this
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
      this.out.gain.setTargetAtTime(this.on ? LOUD : 0, this.ac.currentTime, 0.05)
      // Once it has faded out there is nothing left to work on.
      if (!this.on) setTimeout(() => this.on || this.away(true), 300)
    }
    return this.on
  }
  // `gale`: the wind (m/s). `wear`: how much the pistes have been skied today (0..1).
  update(p, state, gale, wear = 0) {
    if (!this.ac || !this.on) return
    // The ear can't follow more than about 14 changes a second, and a silent game needs none.
    const quiet = state !== 'ski' && state !== 'ride', t = this.ac.currentTime, gone = t - this.last
    if (state === this.state && gone < (quiet ? 1 : 0.07)) return
    this.state = state
    this.last = t
    const set = (a, v, k = 0.08) => a.setTargetAtTime(v, t, k), ski = state === 'ski', v = ski ? p.speed : 0, q = clamp(v / 32)
    // How fast you are really turning, whatever the skis do.
    const course = v > 1 ? atan2(p.vx, -p.vz) : undefined, turn = ski && gone < 0.3 && course !== undefined && this.course !== undefined ? clamp(turnTo(this.course, course) / gone, -4, 4) : 0
    this.course = course
    this.turn = (this.turn || 0) * 0.45 + turn * 0.55
    // Gusts, and snow that is never quite the same: without them noise sounds like a machine.
    const gust = 1 + 0.22 * sin(t * 0.9) * sin(t * 0.37 + 2), uneven = 0.8 + 0.4 * Math.random(), fall = ski && p.air ? smooth(4, 14, -p.vy) : 0
    set(this.wind.g, (0.04 + gale * 0.014 + q * q * 0.42 * (ski && p.air ? 1.35 : 1) + fall * 0.25) * gust, 0.12)
    set(this.wind.f, 240 + q * 950 + gale * 14 + fall * 350, 0.15)
    set(this.whistle.g, (max(0, gale - 7) * 0.004 + max(0, q - 0.5) * 0.12 + fall * 0.05) * gust, 0.15)
    set(this.whistle.f, 680 + gale * 25 + q * 520, 0.3)
    const s = skiSound(ski ? p : { ...p, speed: 0 }, this.turn, wear)
    set(this.glide.g, s.glide.loud, 0.05)
    set(this.glide.f, s.glide.hz, 0.06)
    set(this.drum.g, s.drum.loud * uneven, 0.05)
    set(this.drum.f, s.drum.hz)
    set(this.cut.g, s.cut.loud * (0.9 + 0.2 * uneven), 0.04)
    set(this.cut.f, s.cut.hz, 0.05)
    set(this.groan.g, s.cut.loud * s.weight, 0.05)
    set(this.groan.f, 300 + s.cut.hz * 0.14, 0.06)
    set(this.scrape.g, s.scrape.loud * uneven, 0.04)
    set(this.scrape.f, s.scrape.hz, 0.06)
    set(this.shudder.g, s.shudder.loud, 0.06)
    set(this.shudder.f, s.shudder.hz, 0.06)
    set(this.shake.g, s.shudder.loud * s.weight, 0.06)
    set(this.bite, (s.shudder.rate / BITES) * (0.92 + 0.16 * Math.random()), 0.12)
    set(this.crumbs.g, s.grains.loud * uneven, 0.04)
    set(this.crumbs.rate, s.grains.rate)
    set(this.scratch.g, s.scratch.loud * 3.2, 0.04)
    set(this.scratch.f, s.scratch.hz, 0.06)
    set(this.scratch.rate, s.scratch.rate, 0.1)
    set(this.plough.g, s.plough * uneven, 0.06)
    set(this.plough.f, s.ploughHz)
    if (this.feet.pan) set(this.feet.pan, clamp(-p.edge * 0.3, -0.35, 0.35), 0.1)
    // The moment an edge goes in: a short crunch, harder the faster you are.
    const way = p.edge > 0 ? 1 : -1
    if (s.on && abs(p.edge) > 0.5 && v > 5 && this.set !== way) {
      this.set = way
      const hz = s.cut.hz, k = smooth(5, 20, v), soft = p.snow?.type === 'powder'
      this.#puff(soft ? 700 : hz * 2.4, soft ? 0.3 : 0.13 + 0.05 * k, (soft ? 0.35 : 0.45) * (0.5 + k))
      if (!soft) this.#puff(7500, 0.12, 0.3 + 0.4 * k, this.grains)
    } else if (abs(p.edge) < 0.2 || !s.on) this.set = 0
    const steel = ski && p.rail ? clamp(v / 8) : 0
    set(this.steel.g, steel * 0.9, 0.03)
    set(this.steel.f, 1400 + q * 1500, 0.05)
    if (t > (this.deaf || 0)) set(this.ears.frequency, ski && p.crash ? 2600 : OPEN, 0.25)
    set(this.hum.g, state === 'ride' ? 0.6 : 0, 0.4)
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
    o.connect(g).connect(this.ears)
    o.start(t)
    o.stop(t + length + 0.02)
    o.onended = () => [o, g].forEach((n) => n.disconnect())
  }
  #puff(hz, length, loud, what = this.noise) {
    if (!this.ac || !this.on) return
    const { ac } = this, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime
    s.buffer = what
    f.type = 'lowpass'
    f.frequency.setValueAtTime(hz, t)
    f.frequency.exponentialRampToValueAtTime(hz * 0.3, t + length)
    g.gain.setValueAtTime(loud, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    s.connect(f).connect(g).connect(this.ears)
    s.start(t, Math.random() * 2, length + 0.05)
    s.onended = () => [s, f, g].forEach((n) => n.disconnect())
  }
  // A landing: a deep knock, and snow thrown out or squeezed.
  land(hit, soft) {
    const k = clamp(hit / 11)
    this.#tone(soft ? 78 : 104, 0.2 + 0.08 * k, (soft ? 0.12 : 0.2) + 0.5 * k, 'sine', 0, 0.4)
    this.#puff(soft ? 620 : 1300, soft ? 0.35 + 0.4 * k : 0.16 + 0.14 * k, (soft ? 0.9 : 0.8) + 2.2 * k)
    if (!soft) this.#puff(6000, 0.1 + 0.15 * k, 0.5 + 1.2 * k, this.grains)
  }
  jump() {
    this.#puff(2600, 0.14, 0.3)
    this.#puff(7000, 0.12, 0.25, this.grains)
  }
  fall() {
    this.#puff(900, 0.8, 2.6)
    this.#puff(5000, 0.5, 0.5, this.grains)
    this.#tone(78, 0.32, 0.45, 'sine', 0, 0.45)
    if (!this.ac || !this.on) return
    // For a moment your ears are full of snow.
    const t = this.ac.currentTime
    this.deaf = t + 0.5
    this.ears.frequency.setTargetAtTime(520, t + 0.05, 0.04)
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
