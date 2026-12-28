// The weather and the time of day. Everything is a number that glides towards its goal,
// so sunshine turns to snowfall over a minute or so instead of at a stroke.
import * as T from 'three'
import { U } from './light.js'
import { SNOW_DATA } from './terrain.js'
import { clamp, mix, ease, smooth, PI, sin, cos, min, max, random } from './math.js'

// Colours are linear light. `sun` lights the snow, `fill` is the skylight in the shadows.
export const TIMES = {
  morning: { name: 'Morning', sunAt: [118, 19], sun: [2.75, 1.93, 1.24], top: [0.075, 0.2, 0.52], low: [0.62, 0.66, 0.74], glow: [1.5, 0.86, 0.42], fill: [0.21, 0.37, 0.74], bounce: [0.34, 0.33, 0.36], fog: 0.000105, stars: 0, warm: [1.02, 1, 0.985], exposure: 1.02 },
  midday: { name: 'Midday', sunAt: [165, 38], sun: [2.45, 2.22, 1.92], top: [0.045, 0.16, 0.5], low: [0.46, 0.62, 0.84], glow: [0.7, 0.62, 0.5], fill: [0.22, 0.38, 0.7], bounce: [0.36, 0.38, 0.42], fog: 0.00007, stars: 0, warm: [1, 1, 1], exposure: 0.92 },
  golden: { name: 'Golden hour', sunAt: [236, 11], sun: [3.1, 1.6, 0.74], top: [0.09, 0.17, 0.42], low: [0.95, 0.62, 0.5], glow: [2.1, 0.9, 0.32], fill: [0.23, 0.31, 0.66], bounce: [0.42, 0.29, 0.27], fog: 0.00013, stars: 0.06, warm: [1.04, 0.99, 0.95], exposure: 1.06 },
  moon: { name: 'Moonlight', sunAt: [150, 34], sun: [0.4, 0.52, 0.78], top: [0.006, 0.014, 0.04], low: [0.03, 0.052, 0.105], glow: [0.1, 0.13, 0.2], fill: [0.03, 0.058, 0.14], bounce: [0.024, 0.036, 0.07], fog: 0.00008, stars: 1.1, warm: [0.97, 1, 1.05], exposure: 1.75 },
}
// cloud, snowfall, wind (m/s), spindrift, haze
export const WEATHERS = {
  blue: { name: 'Bluebird', cloud: 0, snow: 0, wind: 4, spin: 0.24, haze: 1 },
  wind: { name: 'Windy', cloud: 0.08, snow: 0, wind: 13, spin: 1, haze: 1.3 },
  cloud: { name: 'High cloud', cloud: 0.62, snow: 0, wind: 5, spin: 0.2, haze: 1.5 },
  snow: { name: 'Snowfall', cloud: 0.94, snow: 0.55, wind: 3.4, spin: 0.15, haze: 3 },
  storm: { name: 'Snowstorm', cloud: 1, snow: 1, wind: 14, spin: 0.9, haze: 4.5 },
}
const NEXT = { blue: ['cloud', 'wind', 'cloud'], wind: ['blue', 'cloud', 'storm'], cloud: ['snow', 'blue', 'snow'], snow: ['cloud', 'storm', 'blue'], storm: ['snow', 'wind'] }

export class Weather {
  constructor(stage, terrain) {
    this.stage = stage
    this.terrain = terrain
    this.time = 'morning'
    this.kind = 'blue'
    this.fixed = false // chosen by the player, so it stays
    this.left = 150
    this.now = { cloud: 0, snow: 0, wind: 4, spin: 0.24, haze: 1 }
    this.gust = 0
    this.fresh = 0.05
    this.clock = 0
    this.rnd = random(Date.now() % 1e6)
    this.look = null
    this.lastSun = new T.Vector3()
    this.light(1e3)
  }
  set(kind, fixed = true) {
    this.kind = kind
    this.fixed = fixed
    this.left = 110 + this.rnd() * 110
  }
  hurry() {
    Object.assign(this.now, WEATHERS[this.kind])
    if (this.now.snow) this.fresh = max(this.fresh, 0.16)
    this.light(1e3)
  }

  // Returns the depth of snow that has fallen in this step (m).
  update(dt) {
    this.clock += dt
    this.left -= dt
    if (this.left < 0 && !this.fixed) {
      const list = NEXT[this.kind]
      this.set(list[Math.floor(this.rnd() * list.length)], false)
    }
    const goal = WEATHERS[this.kind]
    for (const k in this.now) this.now[k] = ease(this.now[k], goal[k], 0.055, dt)
    // Snow follows the cloud in, and stops before the sky clears.
    const falling = this.now.snow * smooth(0.45, 0.85, this.now.cloud)
    this.gust = 0.5 + 0.5 * sin(this.clock * 0.21) * sin(this.clock * 0.083 + 1.7)
    const wind = this.now.wind * (0.65 + 0.7 * this.gust), a = 0.6435 + 0.16 * sin(this.clock * 0.05)
    U.uWind.value.set(wind * cos(PI / 2 - a), 0, wind * sin(PI / 2 - a))
    U.uSnowfall.value = falling
    SNOW_DATA.uSpin.value = this.now.spin * (0.35 + 0.65 * this.gust)
    const deeper = falling * 0.0011 * dt
    this.fresh = clamp(this.fresh + deeper - (falling < 0.05 ? 0.00022 * dt : 0), 0, 0.5)
    U.uFresh.value = this.fresh
    U.uTime.value = this.clock
    this.light(dt)
    return deeper + 0.00001 * wind * dt * this.now.spin
  }

  light(dt) {
    const goal = TIMES[this.time], first = !this.look
    if (first) this.look = structuredClone(goal)
    const L = this.look, to = (a, b) => (Array.isArray(b) ? b.map((v, i) => ease(a[i], v, 0.5, dt)) : typeof b === 'number' ? ease(a, b, 0.5, dt) : b)
    for (const k in goal) L[k] = to(L[k], goal[k])
    const c = this.now.cloud, dim = L.sun[1] / 2.1, set = (u, a, b, k) => u.value.set(...a.map((v, i) => mix(v, b[i], k)))
    // Under cloud all the light comes softly from the whole sky, still a little blue.
    const grey = [0.56 * dim, 0.66 * dim, 0.82 * dim]
    set(U.uSunColor, L.sun, [1.2 * dim, 1.2 * dim, 1.2 * dim], c * 0.6)
    set(U.uSkyTop, L.top, [0.36 * dim, 0.45 * dim, 0.58 * dim], c)
    set(U.uSkyLow, L.low, [0.68 * dim, 0.75 * dim, 0.86 * dim], c)
    set(U.uGlow, L.glow, [0.1, 0.1, 0.1], c)
    set(U.uFill, L.fill, grey, c)
    set(U.uBounce, L.bounce, [0.4 * dim, 0.45 * dim, 0.54 * dim], c)
    U.uCloud.value = c
    U.uFog.value = L.fog * this.now.haze
    this.stage.stars.value = L.stars
    this.stage.scenePass.uExposure.value = mix(L.exposure, L.exposure * 1.12, c)
    this.stage.scenePass.uTint.value.set(...L.warm)
    const az = (L.sunAt[0] * PI) / 180, el = (L.sunAt[1] * PI) / 180
    U.uSunDir.value.set(sin(az) * cos(el), sin(el), -cos(az) * cos(el))
    if (this.lastSun.angleTo(U.uSunDir.value) > 0.012 || first) {
      this.lastSun.copy(U.uSunDir.value)
      this.terrain.sun()
      this.stage.staleSun = true
    }
  }
}
