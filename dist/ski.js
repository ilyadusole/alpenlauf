import { min, max, abs, clamp, mix, cos, sin, PI } from './art.js'
export const finish = 1200
import { width, pitch, yaw } from './course.js'
const center = (d) => 0
export const gates = Array.from({ length: 16 }, (_, i) => {
  const d = 36 + i * 74
  return {
    d,
    x: center(d) + (i === 0 ? 0 : (i % 2 ? -1 : 1) * (6 + 2 * sin(i * 1.3))),
    half: 5.7,
    red: i % 2 === 0,
  }
})
export const badges = [
  ['Linked turns', 'Carve left and right in succession'],
  ['Air time', 'Land a jump'],
  ['Glide', 'Tuck to reach 60 km/h'],
]
export function fresh() {
  return {
    x: 0,
    d: 0,
    t: 0,
    v: 0,
    turn: 0,
    a: 0,
    heading: 0,
    h: 0,
    vy: 0,
    brake: 0,
    tuck: 0,
    top: 0,
    hits: 0,
    passed: 0,
    land: 0,
    previousTurn: 0,
    lastCarve: 0,
    stamps: 0,
  }
}
export function step(p, input, dt, notify) {
  const ease = (v, t, f) => mix(v, t, 1 - Math.exp(-dt * f))
  p.t += dt
  p.brake = ease(p.brake, input.brake, 10)
  p.tuck = ease(p.tuck, input.tuck * (1 - p.brake), 7)
  const slope = pitch(p.d),
    side = p.x - center(p.d),
    sign = Math.sign(side) || 1
  const calm = !p.race
  const edgeZone = clamp((abs(side) - width(p.d) + (calm ? 10 : 7)) / (calm ? 9 : 6), 0, 1)
  const edgeLimit = mix(1.4, -0.62, edgeZone)
  const steering = clamp(input.steer, -1, 1) * (input.edge ? 1.26 : calm ? 0.97 : 1.1)
  const desired =
    abs(steering) > 0.001
      ? steering
      : p.heading * (p.tuck > 0.5 || p.brake > 0.25 ? 0.6 : calm ? 0.81 : 0.94)
  let target = sign * min(sign * desired, edgeLimit)
  // Free skiing has a gentle terminal speed that still responds to slope and tuck.
  let accel = 9.81 * sin(slope) * cos(p.a)
  if (calm) accel *= 0.68
  if (p.h <= 0) {
    // Rotate the skis first. Momentum follows once the new edge bites.
    p.heading = ease(p.heading, target, edgeZone > 0 ? 7 : input.edge ? 6.8 : calm ? 3.6 : 4.8)
    p.a = ease(p.a, p.heading, edgeZone > 0 ? 8 : input.edge ? 7 : calm ? 4.4 : 5.5)
    p.turn = ease(
      p.turn,
      p.heading * 0.53 + clamp(p.heading - p.a, -0.5, 0.5) * 0.9 + 0.24 * steering,
      7.5,
    )
    const skid = abs(p.heading - p.a)
    const drag = calm ? 0.018 - 0.0115 * p.tuck : 0.0065 - 0.0031 * p.tuck
    accel -= 0.22 + drag * p.v * p.v + (calm ? 7 : 10) * p.brake
    accel -=
      (calm ? 0.58 : 1) *
      (skid * 3.8 + abs(p.a) * (input.edge ? 2.7 : 1.25) + edgeZone * 4.8) *
      min(1, p.v / 13)
  }
  p.v = clamp(p.v + dt * accel, 0, 36)
  p.top = max(p.top, p.v)
  p.x += p.v * sin(p.a) * dt
  const curvature = (yaw(p.d + 1) - yaw(p.d - 1)) * 0.5
  p.d = min(finish, p.d + (p.v * cos(p.a) * dt) / clamp(1 - curvature * p.x, 0.72, 1.3))
  let diff = p.x - center(p.d),
    edge = width(p.d) - 0.8
  if (abs(diff) > edge) {
    p.x = center(p.d) + Math.sign(diff) * edge
    p.heading = p.a = -0.65 * Math.sign(diff)
    p.v *= 0.86
  }
  p.h += p.vy * dt
  p.vy -= 9.81 * dt
  p.land = max(0, p.land - dt)
  if (p.h <= 0) {
    if (p.vy < -1) {
      p.land = 0.32
      notify('land')
    }
    p.h = p.vy = 0
  }
  if (!p.race) {
    const award = (i) => {
      if (!(p.stamps & (1 << i))) {
        p.stamps |= 1 << i
        notify(badges[i][0])
      }
    }
    if (!p.h && p.v > 4 && abs(p.a) > 0.49) {
      let s = Math.sign(p.a)
      if (p.previousTurn === -s && p.t - p.lastCarve < 4 && s * input.steer > 0.1) award(0)
      if (s * input.steer > 0.1) {
        p.previousTurn = s
        p.lastCarve = p.t
      }
    }
    if (p.land > 0) award(1)
    if (p.v * 3.6 >= 60 && p.tuck > 0.5) award(2)
    return
  }
  const g = gates[p.passed]
  if (g && p.d >= g.d) {
    p.passed++
    if (abs(p.x - g.x) < g.half) {
      p.hits++
      notify('hit')
    } else notify('miss')
  }
}
