// Body fat: how much someone has, and where it sits.
//
// `fat` is a percentage of the body's weight. Muscle, bone and organs weigh what goes with sex, build and `muscle`, so
// the percentage says how heavy someone is, and from that follows how far to go towards the thin or the heavy shapes.
// Women carry most of it on hips, seat, thighs and bust; men on and in the belly; and with age it moves to the belly.
// These are estimates from a surface, as from a tape measure, and not medical.
import { ease } from './fold.js'

const { abs, min, max, exp } = Math
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => min(b, max(a, x))
/** How masculine a frame is, from 0 to 1: a number, or 'female' or 'male' for the two ends. */
export const manly = (sex) => (sex === 'male' ? 1 : sex === 'female' ? 0 : clamp(+sex || 0, 0, 1))
/** What is possible, in percent. */
export const fattest = (frame) => mix(54, 49, manly(frame)), leanest = (frame) => mix(10, 4, manly(frame))
/** The fat of the average figure of that frame and age, which is slim: in percent, and where, from -1 (hips and thighs) to 1 (belly). */
export const usual = ({ sex, frame = sex, age }) => ({
  fat: mix(21, 15, manly(frame)) + 0.16 * max(0, age - 25),
  fatAt: mix(-0.4, 0.4, manly(frame)) + mix(0.5, 0.2, manly(frame)) * ease(42, 80, age),
})
/** The fat of someone: what was set, or else what is usual. */
export const fatness = (s) => {
  const u = usual(s)
  return { fat: clamp(s.fat ?? u.fat, leanest(s.frame), fattest(s.frame)), fatAt: clamp(s.fatAt ?? u.fatAt, -1.2, 1.2) }
}
/** One step on the slider that there was before, `weight` from -1 to 1, in percent of fat. Shapes and movement still count in it. */
export const STEP = 10.5
export const load = (s) => (fatness(s).fat - usual(s).fat) / STEP

// What the shapes stand for: first how much muscle, then how much weight, from 0 to 2. Of the heavy ones the first is
// mostly fuller, the second is really fat. What weak people carry as well is taken off it again.
const STRONG = {
  female: [['neck-', 0.3], ['thigh+', 0.16], ['seat+', 0.3], ['calf+', 0.12], ['upperArm+', 0.08]],
  male: [['neck-', 0.9], ['chest+', 0.16], ['thigh+', 0.22], ['seat+', 0.2], ['calf+', 0.22], ['upperArm+', 0.15], ['foreArm+', 0.1]],
}
function build(sex, muscle, x) {
  const m = abs(muscle), list = muscle > 0 ? [['21', m], ['22', 0.24 * m]] : [['01', 0.55 * m], ['00', 0.22 * m]]
  if (x < 0) list.push(['10', -x])
  else {
    const f = (0.42 * x * x) / (1 + x)
    list.push(['12', 1 - exp(-1.2 * x)], ['02', f], ['01', -f])
  }
  return [...list.map(([k, a]) => [`${sex}.${k}`, a]), ...(muscle > 0 ? STRONG[sex].map(([k, a]) => [k, a * m]) : [])]
}
/** The volume inside a surface, in litres. */
export function volume(t, P) {
  let sum = 0
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3
    sum += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c])
  }
  return (sum / 6) * 1000
}
/** What a body of that volume and height weighs, in kilograms: fat floats, lungs weigh nothing. */
export const weigh = (litres, tall, fat) => ((litres - 0.53 * tall ** 3) * 495) / (fat + 450)

/** Finds the shapes that go with an amount of muscle and fat, for all bodies of a kit. */
export class Fatness {
  constructor(kit) {
    const v = () => kit.joints.map((j) => j.clone())
    this.kit = kit
    this.scratch = { at: new Float32Array(kit.count * 3), joints: v(), tips: v() }
    this.known = new Map()
    this.own = Object.fromEntries(['female', 'male'].map((sex) => {
      const fat = usual({ frame: sex, age: 25 }).fat, all = this.weight(sex, 0, 0, fat)
      return [sex, { fat: (all * fat) / 100, lean: all * (1 - fat / 100) }]
    }))
  }
  weight(sex, muscle, x, fat) {
    const { at, joints, tips } = this.scratch
    this.kit.shape([[sex, 1], ...build(sex, muscle, x)], at, joints, tips)
    let tall = 0
    for (let i = 1; i < at.length; i += 3) tall = max(tall, at[i])
    return weigh(volume(this.kit.coarse, at), tall, fat)
  }
  /** What someone of average height weighs. Whoever gains fat has to carry it: a fifth of what is gained is muscle. */
  wanted(sex, muscle, fat) {
    const own = this.own[sex], lean = own.lean * (1 + muscle * (sex === 'male' ? (muscle > 0 ? 0.17 : 0.14) : 0.13)), gain = 0.25
    return (lean - gain * own.fat) / (1 - (1 + gain) * (fat / 100))
  }
  /** The shapes, as a list of names and amounts, for a woman or a man of 25. */
  shapes(sex, muscle, fat) {
    if (!muscle && abs(fat - usual({ frame: sex, age: 25 }).fat) < 1e-6) return []
    const key = `${sex} ${muscle.toFixed(4)} ${fat.toFixed(3)}`
    let x = this.known.get(key)
    if (x === undefined) {
      const to = this.wanted(sex, muscle, fat)
      let a = -2.2, b = 6, fa = this.weight(sex, muscle, a, fat) - to, fb = this.weight(sex, muscle, b, fat) - to
      // Between a too light and a too heavy one, until it is right to 20 grams.
      x = fa > 0 ? a : fb < 0 ? b : 0
      if (fa < 0 && fb > 0) for (let k = 0; k < 40; k++) {
        x = k % 3 === 2 ? (a + b) / 2 : a - (fa * (b - a)) / (fb - fa)
        const f = this.weight(sex, muscle, x, fat) - to
        if (abs(f) < 0.02) break
        if (f < 0) (a = x), (fa = f)
        else (b = x), (fb = f)
      }
      if (this.known.size > 400) this.known.clear()
      this.known.set(key, x)
    }
    return build(sex, muscle, x)
  }
  /** The same for any settings, with where the fat sits. */
  of(s) {
    const { fat, fatAt } = fatness(s), u = usual(s), male = manly(s.frame), old = u.fat - usual({ ...s, age: 25 }).fat, list = []
    for (const [sex, share] of [['female', 1 - male], ['male', male]]) if (share) {
      const own = usual({ frame: sex, age: s.age }).fat - usual({ frame: sex, age: 25 }).fat
      for (const [k, a] of this.shapes(sex, s.muscle, clamp(fat - own, 3, 56))) list.push([k, a * share])
    }
    // More of it in one place is less in another. The more there is, the more that shows.
    const to = (fatAt - u.fatAt) * clamp(0.15 + (0.45 * (fat - old)) / mix(21, 15, male), 0.25, 1.2), m = abs(to)
    if (m) list.push(...(to < 0 ? [['hips+', 0.55], ['thigh+', 0.36], ['seat+', 0.5], ['upperArm+', 0.1], ['calf+', 0.12], ['waist-', 0.6], ['belly-', 0.7], ['chest-', 0.12]] : [['waist+', 0.82], ['belly+', 0.6], ['chest+', 0.12], ['neck+', 0.12], ['hips-', 0.45], ['thigh-', 0.42], ['seat-', 0.5], ['calf-', 0.12]]).map(([k, a]) => [k, a * m]))
    return list
  }
}

// ---- The layer ----
// How much of all fat lies under the skin: the rest is in the belly, around the organs, and in the muscles.
const under = (male, fatAt) => mix(0.86, 0.8, male) - 0.06 * max(0, fatAt)
// Where it is thin on everyone. Joints, hands, feet and the head have little; the seat has more to sit on.
function pads(kit) {
  const R = kit.rest.array, J = (n) => kit.joints[kit.boneAt[n]], pad = new Float32Array(kit.count).fill(1), neck = J('Neck').y, bell = (x, at, wide) => exp(-(((x - at) / wide) ** 2))
  const part = (a, b, c) => J(b).distanceTo(J(a)) / J(c).distanceTo(J(a)), elbow = part('LeftArm', 'LeftForeArm', 'LeftHand'), knee = part('LeftUpLeg', 'LeftLeg', 'LeftFoot')
  for (let i = 0; i < pad.length; i++) {
    const arm = kit.limb.array[i * 3], leg = kit.limb.array[i * 3 + 1], y = R[i * 3 + 1]
    if (kit.part[i] === 3) pad[i] = 0.18
    else if (kit.part[i] === 1) pad[i] = 0.85 * (1 - 0.6 * bell(arm, elbow, 0.1)) * (1 - 0.75 * ease(elbow + 0.1, 1, arm))
    else if (kit.part[i] === 2) pad[i] = (1 - 0.6 * bell(leg, knee, 0.09)) * (1 - 0.75 * ease(knee + 0.2, 0.98, leg)) * (leg > knee ? 0.7 : 1)
    else pad[i] = 1 - 0.8 * ease(neck - 0.02, neck + 0.09, y)
    if (kit.eye[i]) pad[i] = 0
  }
  // How much of each point goes with the trunk and not with an arm or a leg.
  const mid = new Float32Array(kit.count), names = [...kit.bones, ...kit.soft].map((b) => /Hips|Spine|Neck|Head|Shoulder|Chest|Belly|Seat/.test(b.name))
  for (let i = 0; i < mid.length; i++) for (let k = i * 4; k < i * 4 + 4; k++) if (names[kit.skinIndex.array[k]]) mid[i] += kit.skinWeight.array[k] / 255
  return [pad, mid]
}
/**
 * How thick the fat under the skin is at each point of a body, in metres, into `out`. `skin` is the body, `lean` the same
 * one with as little fat as can be, whose bones may be elsewhere. It holds as many kilograms as go with the percentage.
 */
export function layer(kit, out, { skin, normal, joints, lean, from, kilos, male, fat, fatAt }) {
  const [pad, mid] = (kit.pads ??= pads(kit)), S = kit.skinIndex.array, W = kit.skinWeight.array, t = kit.coarse, n = kit.joints.length, area = new Float32Array(kit.count), at = (kit.moved ??= new Float32Array(n * 3))
  joints.forEach((j, b) => ((at[b * 3] = j.x - from[b].x), (at[b * 3 + 1] = j.y - from[b].y), (at[b * 3 + 2] = j.z - from[b].z)))
  for (let i = 0; i < kit.count; i++) {
    let deep = 0
    for (let c = 0; c < 3; c++) {
      let by = 0
      for (let k = i * 4; k < i * 4 + 4; k++) if (S[k] < n) by += (at[S[k] * 3 + c] * W[k]) / 255
      deep += (skin[i * 3 + c] - lean[i * 3 + c] - by) * normal[i * 3 + c]
    }
    out[i] = kit.eye[i] ? 0 : max(0, deep)
  }
  // Fat has no sharp edges.
  for (let round = 0; round < 4; round++) for (let i = 0; i < kit.half; i++) {
    const near = kit.near[i]
    if (near?.length) out[i] = (out[i] + near.reduce((s, j) => s + out[j], 0) / near.length) / 2
  }
  for (let i = kit.middle; i < kit.half; i++) out[i + kit.count - kit.half] = out[i]
  // Women have more of it on arms and legs, men less.
  const limb = mix(1.6, 0.8, male), thin = (i) => pad[i] * mix(limb, 1, mid[i])
  let limbs = 0, trunk = 0, more = 0
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], ux = skin[b] - skin[a], uy = skin[b + 1] - skin[a + 1], uz = skin[b + 2] - skin[a + 2], vx = skin[c] - skin[a], vy = skin[c + 1] - skin[a + 1], vz = skin[c + 2] - skin[a + 2]
    const size = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 6
    for (const k of [t[i], t[i + 1], t[i + 2]]) area[k] += size
  }
  for (let i = 0; i < kit.count; i++) (trunk += out[i] * area[i] * mid[i]), (limbs += out[i] * area[i] * (1 - mid[i])), (more += thin(i) * area[i])
  // The shapes say how much more there is than on the leanest, whose thin layer is spread over all of it. On the limbs a
  // part of that is muscle: most of it on a lean man, less on a heavy one. On the trunk a part is inside, around the organs: what makes the sum right.
  const litres = (kilos * under(male, fatAt)) / 0.92, least = 0.0008, part = mix(1, 0.48 + 0.27 * ease(15, 38, fat), male), all = litres / 1000 - least * more, mine = min(1, max(0, all) / (part * limbs + 0.4 * trunk || 1)) * part
  const its = trunk ? clamp((all - mine * limbs) / trunk, 0, 1) : 0, base = least + max(0, all - mine * limbs - its * trunk) / more
  for (let i = 0; i < kit.count; i++) out[i] = out[i] * mix(mine, its, mid[i]) + base * thin(i)
  return out
}
