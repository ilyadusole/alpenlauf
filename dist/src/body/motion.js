// How the bodies move. The movements are worked out here, not recorded: joint angles over a cycle,
// after measurements of people walking and running. They are ordinary three.js clips.
//
// All bones are unturned at rest (arms held out and down), so a turn reads the same on every bone:
// +x across to the left hand, +y up, +z ahead.
import * as T from 'three'
import { ease } from './fold.js'

const { PI, sin, cos, max, min, abs, floor } = Math, D = PI / 180, TAU = PI * 2
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), DOWN = new T.Vector3(0, -1, 0)
const turn = (x = 0, y = 0, z = 0) => new T.Quaternion().setFromEuler(new T.Euler(x * D, y * D, z * D, 'YXZ'))

// A smooth closed curve through [phase, degrees] points.
const cycle = (points) => {
  const n = points.length, at = (i) => [points[((i % n) + n) % n][0] + floor(i / n), points[((i % n) + n) % n][1]]
  return (phase) => {
    const p = phase - floor(phase)
    let i = n - 1
    while (i >= 0 && points[i][0] > p) i--
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], h = c[0] - b[0], t = (p - b[0]) / h
    const m0 = ((c[1] - a[1]) / (c[0] - a[0])) * h, m1 = ((d[1] - b[1]) / (d[0] - b[0])) * h
    return (2 * t ** 3 - 3 * t ** 2 + 1) * b[1] + (t ** 3 - 2 * t ** 2 + t) * m0 + (3 * t ** 2 - 2 * t ** 3) * c[1] + (t ** 3 - t ** 2) * m1
  }
}
// One leg from the moment its heel lands. Hip: leg ahead is positive. Ankle: toes up is positive.
const GAIT = {
  walk: {
    hip: cycle([[0, 27], [0.1, 23], [0.2, 14], [0.3, 4], [0.4, -5], [0.5, -11], [0.58, -8], [0.7, 12], [0.8, 25], [0.88, 30], [0.95, 29]]),
    knee: cycle([[0, 4], [0.07, 12], [0.14, 17], [0.25, 13], [0.4, 5], [0.5, 11], [0.6, 37], [0.72, 61], [0.84, 38], [0.94, 7]]),
    ankle: cycle([[0, 1], [0.06, -6], [0.15, 1], [0.3, 6], [0.44, 11], [0.53, 3], [0.62, -18], [0.72, -6], [0.82, 1], [0.92, 3]]),
    toes: cycle([[0, 4], [0.1, 0], [0.38, 0], [0.55, 26], [0.64, 8], [0.75, 0], [0.9, 4]]),
  },
  run: {
    hip: cycle([[0, 40], [0.1, 32], [0.2, 14], [0.3, -4], [0.37, -13], [0.46, -8], [0.6, 20], [0.74, 48], [0.84, 54], [0.94, 46]]),
    knee: cycle([[0, 18], [0.08, 34], [0.15, 43], [0.25, 34], [0.35, 18], [0.45, 45], [0.6, 98], [0.7, 106], [0.82, 76], [0.93, 26]]),
    ankle: cycle([[0, 4], [0.14, 24], [0.24, 14], [0.36, -22], [0.46, -18], [0.6, -5], [0.8, 4]]),
    toes: cycle([[0, 2], [0.15, 0], [0.24, 10], [0.35, 28], [0.45, 6], [0.6, 0], [0.9, 3]]),
  },
}

/** How someone moves, each from -1 to 1 where 0 is usual. `speed` and `soft` work with any clip, the others with those made here. */
export const MOVES = { speed: 0, stride: 0, hips: 0, arms: 0, twist: 0, bounce: 0, posture: 0, soft: 0 }

/** The clips, shared by all bodies that move in the usual way. `only` makes a single one. */
export function motions(kit, moves = MOVES, only) {
  // Hips, arms and twist go from nothing to twice as much.
  const hips = 1 + moves.hips, arms = 1 + moves.arms, twist = 1 + moves.twist, bounce = 1 + moves.bounce, stride = 1 + moves.stride * 0.4, tall = moves.posture
  // Longer steps swing the thighs further; a bouncy step gives more at the knee when it lands.
  const manner = (g, middle, lands, less = 1) => {
    const give = (p) => (bounce < 1 ? less : 1) * (bounce - 1) * Math.exp(-((((((p + 0.5) % 1) + 1) % 1) - 0.5 - lands) ** 2) / 0.01)
    return { hip: (p) => middle + (g.hip(p) - middle) * stride + give(p) * 6, knee: (p) => g.knee(p) * (0.6 + 0.4 * stride) + give(p) * 13, ankle: (p) => g.ankle(p) + give(p) * 7, toes: g.toes }
  }
  const WALK = manner(GAIT.walk, 8, 0.16), RUN = manner(GAIT.run, 14, 0.16, 0)
  const J = (n) => kit.joints[kit.boneAt[n]], aim = (a, b) => new T.Quaternion().setFromUnitVectors(J(b).clone().sub(J(a)).normalize(), DOWN)
  // What turns each part of the arms and legs from its rest until it hangs straight down.
  const hang = Object.fromEntries(['Left', 'Right'].map((s) => [s, { arm: aim(s + 'Arm', s + 'ForeArm'), fore: aim(s + 'ForeArm', s + 'Hand'), thigh: aim(s + 'UpLeg', s + 'Leg'), shin: aim(s + 'Leg', s + 'Foot') }]))

  // A pose is described in degrees, for the figure standing with its arms hanging:
  //   arms: ahead, out, twist, elbow, wrist, curl (fingers), and lift of the shoulder
  //   legs: hip, out, turn, knee, ankle, toes
  //   sway: how far the hips are to the left, in metres. The legs make up for it and for the turning of the hips.
  const bones = (pose, name) => {
    const q = {}, [, yaw = 0, roll = 0] = pose.Hips ?? [], lean = roll + (pose.sway ?? 0) * 66
    for (const [k, v] of Object.entries(pose)) if (Array.isArray(v) && k !== 'strain') q[k] = turn(...v)
    // Upright with the chest out, or slouching with the head forward.
    const stand = name === 'rest' ? 0 : tall
    if (stand) for (const [k, x] of [['Spine', -3.5], ['Spine1', -5], ['Spine2', -8], ['Neck', stand < 0 ? -7 : 5], ['Head', stand < 0 ? 21 : 9]]) q[k] = (q[k] ?? turn()).multiply(turn(x * stand))
    for (const [s, f] of [['Left', 1], ['Right', -1]]) {
      const a = { ahead: 0, out: 7, twist: 0, elbow: 12, wrist: 0, curl: 18, lift: 0, reach: 0, ...pose.arms, ...pose['arm' + s] }, h = hang[s]
      // The shoulder blade and collarbone go up with an arm that is raised to the side, once it is well out.
      const rise = name === 'rest' ? 0 : max(0, abs(a.out) - 25) / 5
      const lift = turn(0, -f * (a.reach - stand * 13), f * (a.lift + rise)), upper = turn(-a.ahead, 0, f * a.out).multiply(new T.Quaternion().setFromAxisAngle(Y, -f * a.twist * D)), arm = upper.clone().multiply(h.arm)
      q[s + 'Shoulder'] = lift
      q[s + 'Arm'] = lift.clone().invert().multiply(arm)
      const fore = upper.clone().multiply(turn(-a.elbow)).multiply(h.fore)
      q[s + 'ForeArm'] = arm.clone().invert().multiply(fore)
      q[s + 'Hand'] = turn(0, 0, -f * a.wrist)
      for (const [i, finger] of ['Index', 'Middle', 'Ring', 'Pinky'].entries()) for (let k = 1; k < 4; k++) q[`${s}Hand${finger}${k}`] = turn(0, 0, -f * a.curl * (0.75 + i * 0.12) * [0, 0.85, 1.25, 0.8][k])
      // The thumb hangs closer to the first finger than it is at rest.
      const [w, th, ix] = ['', 'Thumb2', 'Index1'].map((n) => J(s + 'Hand' + n)), thumb = th.clone().sub(J(s + 'HandThumb1')).normalize(), point = ix.clone().sub(w).normalize()
      q[s + 'HandThumb1'] = new T.Quaternion().setFromAxisAngle(thumb.clone().cross(point).normalize(), (a.thumb ?? 20) * D)
      const l = { hip: 0, out: 2, turn: 6, knee: 3, ankle: 0, toes: 0, ...pose.legs, ...pose['leg' + s] }
      const over = turn(-l.hip, f * l.turn - yaw, f * l.out - lean), under = over.clone().multiply(turn(l.knee)), thigh = over.clone().multiply(h.thigh), shin = under.clone().multiply(h.shin)
      q[s + 'UpLeg'] = thigh
      q[s + 'Leg'] = thigh.clone().invert().multiply(shin)
      q[s + 'Foot'] = shin.clone().invert().multiply(under).multiply(turn(-l.ankle, 0, lean - roll - f * l.out))
      q[s + 'ToeBase'] = turn(-l.toes)
    }
    return q
  }
  const bake = (name, length, frames, at, extra) => {
    if (only && only !== name) return null
    const times = Float32Array.from({ length: frames + 1 }, (_, i) => (i / frames) * length), all = Array.from(times, (_, i) => at(i / frames)), turned = all.map((pose) => bones(pose, name)), names = [...new Set(turned.flatMap((q) => Object.keys(q)))]
    const tracks = names.map((n) => new T.QuaternionKeyframeTrack(n + '.quaternion', times, turned.flatMap((q, i) => {
      const a = q[n] || new T.Quaternion(), b = turned[i - 1]?.[n]
      if (b && a.dot(b) < 0) a.set(-a.x, -a.y, -a.z, -a.w)
      return a.toArray()
    })))
    tracks.push(new T.NumberKeyframeTrack('.air', times, all.map((p) => p.air || 0)), new T.NumberKeyframeTrack('.sway', times, all.map((p) => p.sway || 0)))
    // How hard left arm, right arm, left leg and right leg work: 0 to 1.
    tracks.push(new T.VectorKeyframeTrack('.strain', times, all.flatMap((p) => p.strain ?? [0, 0, 0, 0])))
    const clip = new T.AnimationClip(name, length, tracks)
    clip.userData = { ...extra }
    return clip
  }
  const leg = (g, p) => ({ hip: g.hip(p), knee: g.knee(p), ankle: g.ankle(p), toes: g.toes(p) })
  // Ground speed: how fast the foot goes back under the hips while it stands.
  const pace = (g, from, to, length, lean, yaw, late) => (b) => {
    const at = (n) => b.joints[b.kit.boneAt[n]], thigh = at('LeftUpLeg').distanceTo(at('LeftLeg')), shin = at('LeftLeg').distanceTo(at('LeftFoot')), z = (p) => at('LeftUpLeg').x * sin(yaw * D * cos((p - late) * TAU)) + thigh * sin((g.hip(p) - lean) * D) + shin * sin((g.hip(p) - lean - g.knee(p)) * D)
    return (z(from) - z(to)) / ((to - from) * length)
  }

  const breath = (p, n) => sin(p * TAU * n)
  // A leg works hardest just after it lands, and again when it pushes off, up to `off` in the cycle.
  const works = (p, off) => ((p = ((p % 1) + 1) % 1) < off ? 0.35 + 0.65 * sin((min(p / off, 1)) * TAU - 0.6) ** 2 : 0) * min(1, 12 * max(0, off - p), 0.3 + 12 * p)
  const clips = [
    bake('idle', 8, 64, (p) => {
      // The weight goes from one leg to the other, and the free knee gives. The back curves against the hips.
      const w = (breath(p, 1) + 0.25 * breath(p, 3)) * hips, late = (d) => breath(p - d, 1) * (hips + twist) / 2, free = (x) => max(0, x) ** 1.5
      return {
        sway: w * 0.036,
        Hips: [0, late(0.03) * 3, w * 3],
        Spine: [breath(p, 2) * 0.5, -late(0.05) * 1.5, -w * 2.6],
        Spine1: [0, 0, -late(0.03) * 1.8],
        Spine2: [-1 - breath(p, 2) * 1, -late(0.08) * 2.2, -late(0.05) * 0.6],
        Neck: [1, late(0.12) * 3, late(0.06) * 1.6],
        Head: [breath(p, 2) * -1.2, late(0.16) * 5, late(0.1) * 1.8],
        arms: { ahead: 1 + late(0.1) * 1.5, out: 8 + breath(p, 2) * 0.6, elbow: 15 + breath(p - 0.05, 2) * 1.5, curl: 20 + late(0.2) * 3 },
        armLeft: { lift: -w * 0.8 },
        armRight: { ahead: 3 - late(0.1) * 1.5, elbow: 19, lift: w * 0.8 },
        legLeft: { out: 3, turn: 9, hip: 1 + free(-w) * 9, knee: 3 + free(-w) * 18, ankle: 2 + free(-w) * 9 },
        legRight: { out: 3, turn: 11, hip: 1 + free(w) * 9, knee: 3 + free(w) * 18, ankle: 2 + free(w) * 9 },
      }
    }),
    bake('walk', 1.06, 32, (p) => {
      // The hips lead. Back, arms and hands follow, each a little after the one before.
      const g = WALK, s = (late) => cos((p - late) * TAU) * twist, a = (late) => cos((p - late) * TAU) * arms, c = (late) => sin((p - late) * TAU) * hips, step = (late) => cos((p - late) * 2 * TAU) * bounce
      return {
        sway: c(0.03) * 0.022,
        Hips: [2 + step(0.05) * 1, -cos(p * TAU) * 6 * hips, c(0) * 3.8],
        Spine: [1, s(0.02) * 3.5, -c(0.02) * 2.6],
        Spine1: [step(0.07) * 0.8, s(0.04) * 4, -c(0.04) * 1.7],
        Spine2: [step(0.1) * 1.2, s(0.06) * 4.5, -c(0.06) * 0.8],
        Neck: [-1 - step(0.1) * 1, -s(0.07) * 3, c(0.06) * 0.6],
        Head: [-1 - step(0.13) * 1.2, -s(0.08) * 2.6, c(0.08) * 0.8],
        armLeft: { ahead: 1 - a(0.03) * 22, out: 7 + step(0.1) * 0.8, elbow: 21 - a(0.1) * 13, reach: -a(0.03) * 4, lift: step(0.1) * 0.8, wrist: a(0.16) * 6, curl: 24 - a(0.2) * 6 },
        armRight: { ahead: 1 + a(0.03) * 22, out: 7 + step(0.1) * 0.8, elbow: 21 + a(0.1) * 13, reach: a(0.03) * 4, lift: step(0.1) * 0.8, wrist: -a(0.16) * 6, curl: 24 + a(0.2) * 6 },
        legs: { out: -1, turn: 4 },
        legLeft: leg(g, p),
        legRight: leg(g, p + 0.5),
        strain: [0, 0, 0.4 * works(p, 0.6), 0.4 * works(p + 0.5, 0.6)],
      }
    }, { pace: pace(WALK, 0.12, 0.42, 1.06, 2, 6 * hips, 0) }),
    bake('run', 0.7, 32, (p) => {
      const g = RUN, s = (late) => cos((p - 0.03 - late) * TAU) * twist, a = (late) => cos((p - 0.03 - late) * TAU) * arms, c = (late) => sin((p + 0.02 - late) * TAU) * hips, step = (late) => cos((p - 0.15 - late) * 2 * TAU) * bounce, f = ((p * 2 + 0.3) % 1) / 0.3
      return {
        sway: c(0.02) * 0.014,
        Hips: [7 + step(0) * 1.5, -cos((p - 0.03) * TAU) * 9 * hips, c(0) * 3.5],
        Spine: [3 + step(0.03) * 1, s(0.01) * 6, -c(0.02) * 2.4],
        Spine1: [2 + step(0.05) * 1.2, s(0.03) * 7, -c(0.03) * 1.5],
        Spine2: [1 + step(0.07) * 1.2, s(0.05) * 8, -c(0.05) * 0.6],
        Neck: [-4 - step(0.07) * 1.6, -s(0.05) * 6, c(0.05) * 0.5],
        Head: [-5 - step(0.1) * 1.6, -s(0.06) * 6, c(0.06) * 0.5],
        armLeft: { ahead: -6 - a(0.02) * 38, out: 15 + step(0.05) * 1.5, twist: 14, elbow: 88 - a(0.08) * 17, reach: -a(0.02) * 6, lift: 2 + step(0.06) * 2, wrist: a(0.12) * 7, curl: 45 },
        armRight: { ahead: -6 + a(0.02) * 38, out: 15 + step(0.05) * 1.5, twist: 14, elbow: 88 + a(0.08) * 17, reach: a(0.02) * 6, lift: 2 + step(0.06) * 2, wrist: -a(0.12) * 7, curl: 45 },
        legs: { out: -2, turn: 2 },
        legLeft: leg(g, p),
        legRight: leg(g, p + 0.5),
        strain: [0.25, 0.25, works(p, 0.36), works(p + 0.5, 0.36)],
        air: f < 1 ? 0.05 * (bounce < 1 ? 0.6 + 0.4 * bounce : bounce) * sin(f * PI) : 0,
      }
    }, { pace: pace(RUN, 0.06, 0.32, 0.7, 7, 9 * hips, 0.03) }),
    bake('jump', 1.5, 45, (p) => {
      // Crouch, push off, fly, land and stand up again.
      const k = (points) => {
        for (let i = 1; i < points.length; i++) if (p <= points[i][0]) {
          const [a, u] = points[i - 1], [b, v] = points[i], t = (p - a) / (b - a)
          return u + (v - u) * t * t * (3 - 2 * t)
        }
        return points.at(-1)[1]
      }
      const crouch = k([[0, 0], [0.24, 1], [0.36, 0], [0.62, 0.12], [0.74, 0.8], [1, 0]]), push = k([[0, 0], [0.26, 0], [0.37, 1], [0.5, 0.3], [0.63, 0.35], [0.7, 0], [1, 0]]), t = (p - 0.36) / 0.28
      return {
        Hips: [crouch * 34, 0, 0],
        Spine: [crouch * 12, 0, 0],
        Spine2: [crouch * 4 - push * 4, 0, 0],
        Neck: [-crouch * 14, 0, 0],
        Head: [-crouch * 16, 0, 0],
        arms: { ahead: k([[0, 0], [0.2, -45], [0.4, 135], [0.6, 60], [0.74, 30], [1, 0]]), out: 10, elbow: 16 + crouch * 14, curl: 20 },
        legs: { hip: crouch * 92 + push * 2, out: 5, turn: 9, knee: 3 + crouch * 98, ankle: crouch * 28 - push * 34, toes: push * (t > 0 ? 0 : 20) },
        strain: [0, 0, ...[0, 1].map(() => min(1, crouch + push))],
        air: t > 0 && t < 1 ? 1.5 * t * (1 - t) : 0,
      }
    }),
    bake('wave', 2.4, 48, (p) => ({
      sway: 0.02,
      Hips: [0, 0, 2 + breath(p, 2) * 0.4],
      Spine: [0, 0, -1],
      Spine1: [0, 2, 0.5 + breath(p - 0.04, 2) * 0.6],
      Spine2: [0, 3, 1 + breath(p - 0.06, 2) * 0.8],
      Neck: [0, -2, -2],
      Head: [breath(p, 2) * 1, -6, -4 + breath(p, 2) * 1.2],
      arms: { elbow: 15 },
      armRight: { ahead: 52, out: 46, twist: -26 + breath(p, 4) * 13, elbow: 118 + breath(p, 4) * 5, wrist: breath(p - 0.03, 4) * 9, curl: 4, lift: 6 },
      legLeft: { out: 3, turn: 9 },
      legRight: { out: 3, turn: 11, hip: 6, knee: 14, ankle: 8 },
    })),
    bake('squat', 2.6, 52, (p) => {
      const d = (1 - cos(p * TAU)) / 2, s = d * d * (3 - 2 * d)
      return {
        Hips: [s * 38, 0, 0],
        Spine: [s * 6, 0, 0],
        Neck: [-s * 14, 0, 0],
        Head: [-s * 14, 0, 0],
        arms: { ahead: 4 + s * 108, out: 6, elbow: 12 - s * 6, curl: 12 },
        legs: { hip: s * 128, out: 4 + s * 7, turn: 10 + s * 9, knee: 3 + s * 118, ankle: s * 27 },
        strain: [0, 0, s, s],
      }
    }),
    // Arms out to the sides: they bend and tense, and stretch again. One heel lifts, which tenses that calf.
    bake('flex', 3.6, 54, (p) => {
      const c = (1 - cos(p * TAU)) / 2, s = ease(0.08, 0.72, c), hard = ease(0.5, 0.95, c)
      return {
        sway: -0.02,
        Hips: [0, 0, -2],
        Spine: [-1, 0, 1],
        Spine1: [-2 * s, 0, 0.6],
        Spine2: [-3 * s, 0, 0.4],
        Head: [2 * s, 16 * s, 0],
        arms: { ahead: 0, out: 84 + 5 * s, twist: -84, elbow: 14 + 106 * s, wrist: 12 * hard, curl: 22 + 82 * s, thumb: 20 + 30 * s, lift: 4 + 3 * s },
        legLeft: { out: 4, turn: 10, hip: 9, knee: 20, ankle: -24 * hard - 1, toes: 14 * hard },
        legRight: { out: 3, turn: 10 },
        strain: [hard, hard, hard, 0.5 * hard],
      }
    }),
    bake('sit', 5, 30, (p) => ({
      Hips: [-4, 0, 0],
      Spine: [3 + breath(p, 1) * 0.5, 0, 0],
      Spine2: [2 - breath(p, 1), 0, 0],
      Neck: [2, 0, 0],
      Head: [0, breath(p, 1) * 3, 0],
      arms: { ahead: 20, out: 7, elbow: 48, twist: 12, curl: 14, wrist: 4 },
      legs: { hip: 82, out: 5, turn: 8, knee: 86, ankle: 0 },
    })),
    // On the floor with the knees pulled up. How the head rests on them and the hands meet depends on the build:
    // `nestle` in reach.js sees to that. Body.ground() moves the feet until they stand on the same floor.
    bake('hug', 6, 36, (p) => ({
      Hips: [-35, 0, 0],
      Spine: [15 + breath(p, 1) * 0.5, 0, 0],
      Spine1: [25, 0, 0],
      Spine2: [30 - breath(p, 1), 0, 0],
      Neck: [25, 26, 0],
      Head: [2, 40, 4],
      arms: { ahead: 70, out: 14, elbow: 30, twist: 30, curl: 26, lift: 2, reach: 12 },
      legs: { hip: 121, out: 0, turn: 0, knee: 125, ankle: -10 },
    }), { seated: true }),
    bake('rest', 1, 1, () => ({ arms: { out: 45, elbow: 0, curl: 0 }, legs: { turn: 0, out: 6, knee: 0 } })),
  ]
  return Object.fromEntries(clips.filter(Boolean).map((c) => [c.name, c]))
}

/** For one body: a function that finds how far below the hips the lowest point of the feet is. */
export function soles(body) {
  const at = (n) => body.joints[body.kit.boneAt[n]], q = new T.Quaternion(), p = new T.Vector3(), v = new T.Vector3()
  const legs = ['Left', 'Right'].map((s) => {
    const ankle = at(s + 'Foot'), ball = at(s + 'ToeBase'), tip = body.tips[body.kit.boneAt[s + 'ToeBase']]
    return {
      chain: [s + 'UpLeg', s + 'Leg', s + 'Foot'].map((n) => body.bone[n]),
      toes: body.bone[s + 'ToeBase'],
      heel: new T.Vector3(0, -ankle.y, -0.045),
      ball: new T.Vector3(ball.x - ankle.x, -ankle.y, ball.z - ankle.z),
      tip: new T.Vector3(tip.x - ball.x, -ball.y, tip.z - ball.z),
    }
  })
  return () => {
    let low = Infinity
    for (const l of legs) {
      q.copy(body.bone.Hips.quaternion)
      p.set(0, 0, 0)
      for (const b of l.chain) {
        p.add(v.copy(b.position).applyQuaternion(q))
        q.multiply(b.quaternion)
      }
      low = min(low, p.y + v.copy(l.heel).applyQuaternion(q).y, p.y + v.copy(l.ball).applyQuaternion(q).y)
      p.add(v.copy(l.toes.position).applyQuaternion(q))
      q.multiply(l.toes.quaternion)
      low = min(low, p.y + v.copy(l.tip).applyQuaternion(q).y)
    }
    return low
  }
}

/** For one body: a function that finds how far below the hips the lowest point of the seat is. */
export function seat(body) {
  const { kit } = body, R = kit.rest.array, S = kit.skinIndex.array, W = kit.skinWeight.array, hip = kit.joints[kit.boneAt.LeftUpLeg], root = body.joints[0], J = body.joints[kit.boneAt.LeftUpLeg]
  // Skin that someone could sit on, and how much of each point the leg carries along.
  kit.sitting ??= (() => {
    const names = [...kit.bones, ...kit.soft].map((b) => b.name), all = []
    for (let i = 0; i < kit.half; i += 3) {
      const y = R[i * 3 + 1] - hip.y
      if (y > 0.06 || y < -0.16 || R[i * 3 + 2] > -0.01 || R[i * 3] < 0.02 || kit.part[i] === 1 || kit.part[i] === 3) continue
      let leg = 0
      for (let k = i * 4; k < i * 4 + 4; k++) leg += (W[k] / 255) * (/UpLeg|Thigh/.test(names[S[k]]) ? 1 : /Seat/.test(names[S[k]]) ? 0.48 : /Fold/.test(names[S[k]]) ? 0.5 : 0)
      all.push([i * 3, leg])
    }
    return all
  })()
  const a = new T.Vector3(), b = new T.Vector3(), q = new T.Quaternion(), P = body.shapeAt
  return () => {
    const hips = body.bone.Hips.quaternion, joint = a.copy(J).sub(root).applyQuaternion(hips).y
    q.copy(hips).multiply(body.bone.LeftUpLeg.quaternion)
    let low = Infinity
    for (const [i, leg] of kit.sitting) low = min(low, (1 - leg) * a.fromArray(P, i).sub(root).applyQuaternion(hips).y + leg * (joint + b.fromArray(P, i).sub(J).applyQuaternion(q).y))
    return low
  }
}

const ALIGNED = /Arm$|Hand|Leg$/ // parts that point somewhere else at rest than in the other skeleton

/**
 * Makes a recorded clip fit these bodies: Mixamo downloads, and other skeletons with Mixamo's bone
 * names. `source` is the loaded model that the clip belongs to. The movement stays in place.
 *   const { scene, animations } = await new GLTFLoader().loadAsync('dance.glb')
 *   anna.play(retarget(bodies, scene, animations[0]))
 */
export function retarget(kit, source, clip, { fps = 30, names = {} } = {}) {
  let skeleton
  source.traverse((o) => o.isSkinnedMesh && (skeleton ??= o.skeleton))
  if (!skeleton) throw new Error('The model has no skeleton')
  const plain = (n) => names[n] ?? n.replace(/^.*mixamorig\d*[:_]?/i, '')
  const map = {}
  skeleton.bones.forEach((b, i) => {
    const k = kit.boneAt[plain(b.name)]
    if (k !== undefined && !map[k]) map[k] = { bone: b, bind: new T.Matrix4().copy(skeleton.boneInverses[i]).invert() }
  })
  if (!map[0] || !map[kit.boneAt.LeftUpLeg] || !map[kit.boneAt.RightUpLeg] || !map[kit.boneAt.Head] || !map[kit.boneAt.LeftLeg] || !map[kit.boneAt.LeftFoot]) throw new Error("The skeleton's bones are not named like Mixamo's. Pass { names: { theirs: 'ours' } }")
  const place = (k) => new T.Vector3().setFromMatrixPosition(map[k].bind)
  // Which way the other model stands and faces, from its hips and head at rest.
  const left = place(kit.boneAt.LeftUpLeg).sub(place(kit.boneAt.RightUpLeg)).normalize(), up = place(kit.boneAt.Head).sub(place(0)), ahead = left.clone().cross(up).normalize()
  up.copy(ahead).cross(left)
  const toOurs = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(left, up, ahead)).invert()
  const child = kit.bones.map((_, i) => kit.bones.findIndex((b) => b.parent === i))
  for (const k in map) {
    const m = map[k], c = child[k]
    m.unbind = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m.bind)).invert()
    m.align = new T.Quaternion()
    if (c >= 0 && map[c] && ALIGNED.test(kit.bones[k].name)) m.align.setFromUnitVectors(kit.joints[c].clone().sub(kit.joints[k]).normalize(), place(c).sub(place(k)).applyQuaternion(toOurs).normalize())
  }
  const mixer = new T.AnimationMixer(source), frames = max(1, Math.round(clip.duration * fps)), times = Float32Array.from({ length: frames + 1 }, (_, i) => (i / frames) * clip.duration), values = {}, feet = []
  const before = skeleton.bones.map((b) => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()])
  source.updateMatrixWorld(true)
  // Models are often turned as a whole after the bind pose was taken, in steps of 90 degrees. The hips tell.
  const still = new T.Quaternion(), hips = new T.Matrix4().makeRotationFromQuaternion(map[0].bone.getWorldQuaternion(new T.Quaternion()).multiply(map[0].unbind)), square = hips.clone()
  square.elements.forEach((x, i, e) => (e[i] = Math.round(x)))
  still.setFromRotationMatrix(abs(square.determinant() - 1) < 0.01 ? square : hips).invert()
  // They also come in other units: compare the legs.
  const leg = (at) => at('LeftUpLeg').distanceTo(at('LeftLeg')) + at('LeftLeg').distanceTo(at('LeftFoot')), scale = leg((n) => kit.joints[kit.boneAt[n]]) / leg((n) => map[kit.boneAt[n]].bone.getWorldPosition(new T.Vector3()))
  mixer.clipAction(clip).play()
  const q = new T.Quaternion(), p = new T.Vector3(), world = []
  for (let f = 0; f <= frames; f++) {
    mixer.setTime(min(times[f], clip.duration - 1e-4))
    source.updateMatrixWorld(true)
    let low = Infinity
    kit.bones.forEach(({ name, parent }, k) => {
      const m = map[k], w = (world[k] ??= new T.Quaternion())
      if (m) {
        m.bone.getWorldQuaternion(q)
        w.copy(toOurs).multiply(still).multiply(q).multiply(m.unbind).multiply(toOurs.clone().invert()).multiply(m.align)
        if (/ToeBase|Foot/.test(name)) low = min(low, m.bone.getWorldPosition(p).applyQuaternion(still).applyQuaternion(toOurs).y)
      } else w.copy(world[parent])
      const local = parent < 0 ? w.clone() : world[parent].clone().invert().multiply(w), list = (values[name] ??= []), l = list.length
      if (l && local.x * list[l - 4] + local.y * list[l - 3] + local.z * list[l - 2] + local.w * list[l - 1] < 0) local.set(-local.x, -local.y, -local.z, -local.w)
      list.push(local.x, local.y, local.z, local.w)
    })
    feet.push(low)
  }
  mixer.stopAllAction()
  mixer.uncacheRoot(source)
  for (const [b, x, r, s] of before) b.position.copy(x), b.quaternion.copy(r), b.scale.copy(s)
  source.updateMatrixWorld(true)
  const tracks = Object.entries(values).map(([n, v]) => new T.QuaternionKeyframeTrack(n + '.quaternion', times, v)), floorAt = min(...feet)
  // Feet that leave the ground in the recording leave it here.
  tracks.push(new T.NumberKeyframeTrack('.air', times, feet.map((y) => max(0, (y - floorAt) * scale - 0.02))))
  const made = new T.AnimationClip(clip.name, clip.duration, tracks)
  made.userData = {}
  return made
}
