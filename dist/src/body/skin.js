// The skin: an elastic layer over the muscles and the fat that the sliders add. What is under it is worked out first, each
// muscle and each place where fat sits, as how far it stands out at each point of the skin. Then the skin is laid over
// that. Tight skin runs straight from one muscle to the next and presses the fat flat; loose skin goes into every hollow
// between them, and lets fat hang. Muscle never comes through it: it only ever goes further out.
import { MUSCLES, GROUPS } from './flex.js'
import { smooth, mix } from './mound.js'
import { load } from './fat.js'

const { max, min, abs, exp, hypot } = Math
/** Where fat sits, each with a slider from -1 to 1 on top of `fat` for all of it. */
export const FATS = ['fatChest', 'fatBack', 'fatBelly', 'fatFlanks', 'fatHips', 'fatSeat', 'fatArms', 'fatForearms', 'fatThighs', 'fatCalves']
/** The fat that lies over each muscle, and hides it. */
export const OVER = { pecs: 'fatChest', delts: 'fatArms', traps: 'fatBack', back: 'fatBack', abs: 'fatBelly', glutes: 'fatSeat', biceps: 'fatArms', triceps: 'fatArms', forearms: 'fatForearms', quads: 'fatThighs', hamstrings: 'fatThighs', calves: 'fatCalves' }
const bell = (x, at, wide) => exp(-(((x - at) / wide) ** 2))
// How thick each is at 1, in metres, at a point of the average figure: `x`, `y`, `z` with `ahead` for how much it faces the
// front, and `a` and `l` for how far down the arm or the leg it is, from 0 to 1. `h` holds how high some joints are.
const PADS = {
  fatChest: ({ x, y, ahead, h }) => 0.016 * smooth(-0.1, 0.5, ahead) * bell(y, mix(h.hip, h.neck, 0.68), 0.085) * (1 - smooth(0.12, 0.17, x)),
  fatBack: ({ y, ahead, h }) => 0.018 * smooth(0, 0.5, -ahead) * smooth(h.hip + 0.12, h.hip + 0.22, y) * (1 - smooth(h.neck - 0.12, h.neck - 0.01, y)),
  fatBelly: ({ x, y, ahead, h }) => 0.036 * smooth(-0.15, 0.55, ahead) * bell(y, h.hip + 0.07, 0.085) * (1 - smooth(0.06, 0.16, x)),
  fatFlanks: ({ x, y, ahead, h }) => 0.028 * bell(y, h.hip + 0.12, 0.06) * smooth(0.045, 0.11, x) * (1 - 0.6 * smooth(0.5, 1, ahead)),
  fatHips: ({ x, y, ahead, h }) => 0.03 * bell(y, h.hip - 0.045, 0.085) * smooth(0.07, 0.14, x) * (1 - 0.75 * smooth(0.2, 0.9, ahead)),
  // Only for its weight: its shape comes from seat.js, with that of the muscle under it, and from AROUND.
  fatSeat: ({ x, y, ahead, h }) => 0.026 * smooth(0, 0.4, -ahead) * smooth(1, 0, hypot(x - 0.075, y - h.hip + 0.05) / 0.08),
  fatArms: ({ a, y0 }) => 0.013 * smooth(0.02, 0.14, a) * (1 - smooth(0.36, 0.5, a)) * (1 + 0.6 * y0),
  fatForearms: ({ a }) => 0.009 * smooth(0.46, 0.58, a) * (1 - smooth(0.72, 0.95, a)),
  fatThighs: ({ l, inner }) => 0.019 * smooth(0, 0.08, l) * (1 - smooth(0.32, 0.47, l)) * (1 - 0.35 * inner),
  fatCalves: ({ l }) => 0.012 * smooth(0.5, 0.62, l) * (1 - smooth(0.72, 0.92, l)),
}
// The fat of the buttocks goes on past them: over the outside of the hips, up to the waist and down to the top of the thighs.
const AROUND = ({ x, y, ahead, h }) => 0.01 * smooth(0.45, -0.25, ahead) * bell(y, h.hip - 0.035, 0.115) * smooth(0, 0.07, x)
// Where it hangs down when the skin is loose, and how much that is for how tight the skin is, from 0 to 1, and how thick the fat, from -1 to 1.
const HANGS = ['fatBelly', 'fatFlanks', 'fatChest', 'fatBack', 'fatHips'], drop = (tight, thick) => 2.6 * max(0, 0.35 - tight - 0.25 * thick)
const tightness = (skin, old) => min(1, max(0, 0.42 + 0.36 * skin - 0.3 * old))

export class Skin {
  /** `stored` is how far training lifts the skin over each muscle, from body.bin after the lists for tensing, and `up` how each point faces. */
  constructor(kit, stored, unit, up) {
    const { half, middle, part, eye } = kit, R = kit.rest.array, L = kit.limb.array, J = (n) => kit.joints[kit.boneAt[n]], h = { hip: J('LeftUpLeg').y, neck: J('Neck').y }
    Object.assign(this, { kit, known: new Map(), up: new Float32Array(half * 3) })
    for (let i = 0; i < half; i++) {
      const l = 1 / (hypot(up[i * 3], up[i * 3 + 1], up[i * 3 + 2]) || 1)
      for (let c = 0; c < 3; c++) this.up[i * 3 + c] = i < middle && !c ? 0 : up[i * 3 + c] * l
    }
    this.flesh = Object.fromEntries(MUSCLES.map((k, m) => [k, Float32Array.from({ length: half }, (_, i) => (stored[(GROUPS.length + m) * half + i] ?? 0) * unit)]))
    this.pads = Object.fromEntries(FATS.map((k) => [k, new Float32Array(half)]))
    for (let i = 0; i < half; i++) {
      if (eye[i] || part[i] === 3) continue
      const x = R[i * 3], y = R[i * 3 + 1], a = L[i * 3], l = L[i * 3 + 1], ahead = this.up[i * 3 + 2]
      // What hangs under an arm that is held out, and the inside of a thigh.
      const at = { x, y, a, l, h, ahead, y0: max(0, -this.up[i * 3 + 1]), inner: max(0, -this.up[i * 3]) }
      for (const k of FATS) {
        const limb = /Arms|Forearms/.test(k) ? part[i] === 1 : /Thighs|Calves/.test(k) ? part[i] === 2 : part[i] !== 1
        if (limb) this.pads[k][i] = PADS[k](at)
      }
    }
    this.around = Float32Array.from({ length: half }, (_, i) => (eye[i] || part[i] === 1 || part[i] === 3 ? 0 : AROUND({ x: R[i * 3], y: R[i * 3 + 1], h, ahead: this.up[i * 3 + 2] })))
    // Fat has no edges: it thins out into what is around it.
    for (const pad of [...Object.values(this.pads), this.around]) for (let round = 0; round < 10; round++) this.#even(pad, 0.5)
  }
  // Moves each value towards the mean of those around it. Over the middle are the same ones again.
  #even(v, much, most) {
    const { half, count, near } = this.kit, left = count - half, was = (this.was ??= new Float32Array(half))
    was.set(v)
    for (let i = 0; i < half; i++) {
      const list = near[i]
      if (!list.length) continue
      let sum = 0
      for (let k = 0; k < list.length; k++) sum += was[list[k] >= half ? list[k] - left : list[k]]
      v[i] = was[i] + (sum / list.length - was[i]) * much
      if (most) v[i] = max(v[i], most[i])
    }
  }
  /** How far the sliders move the skin, as a shape for Bodies.shape. `male` is the frame, and `old` 0 at 25 and 1 at 80. */
  shape(s, male, old) {
    const { half, middle } = this.kit, sets = [...MUSCLES, ...FATS].filter((k) => s[k])
    if (!sets.length && !s.skin && !s.viscosity) return null
    const key = [...sets.flatMap((k) => [k, s[k].toFixed(4)]), s.skin.toFixed(3), s.viscosity.toFixed(3), load(s).toFixed(3), male.toFixed(4), old.toFixed(3)].join()
    if (this.known.has(key)) return this.known.get(key)
    if (this.known.size > 40) this.known.clear()
    // Most of what the buttocks gain is in seat.js. Without training a muscle loses less than it can gain, and there is less fat to lose than to gain. Men gain more muscle.
    const flesh = new Float32Array(half), fat = new Float32Array(half), hang = new Float32Array(half), tight = tightness(s.skin, old), much = max(0, 0.35 + 0.5 * load(s)) * (drop(tight, s.viscosity) - drop(tightness(0, old), 0))
    for (const k of sets) {
      const isFat = k in this.pads, from = k === 'fatSeat' ? this.around : isFat ? this.pads[k] : this.flesh[k], much = s[k] * (isFat ? (s[k] < 0 ? 0.3 : 1) : (s[k] < 0 ? 0.6 : 1) * (0.75 + 0.35 * male) * (k === 'glutes' ? 0.35 : 1)), to = isFat ? fat : flesh
      for (let i = 0; i < half; i++) to[i] += from[i] * much
      if (HANGS.includes(k) && much > 0) for (let i = 0; i < half; i++) hang[i] += from[i] * much * drop(tight, s.viscosity)
    }
    // The fat that is there anyway hangs too, more or less than on others of that age.
    if (much) for (const k of HANGS) for (let i = 0; i < half; i++) hang[i] += this.pads[k][i] * much
    // Pulled tight it presses the fat, but not the muscle: that is as far in as it goes.
    const out = Float32Array.from(flesh, (v, i) => v + fat[i]), least = Float32Array.from(flesh, (v, i) => v + min(fat[i], fat[i] * (1 - 0.35 * tight * (1 - 0.6 * s.viscosity))))
    for (let round = 0; round < 2 + 14 * tight; round++) this.#even(out, 0.55, least)
    const index = [], move = []
    for (let i = 0; i < half; i++) {
      const down = hang[i]
      if (abs(out[i]) + abs(down) < 1e-6) continue
      index.push(i), move.push(i < middle ? 0 : this.up[i * 3] * out[i], this.up[i * 3 + 1] * out[i] - down, this.up[i * 3 + 2] * out[i])
    }
    const made = { index: Uint16Array.from(index), move: Float32Array.from(move) }
    this.known.set(key, made)
    return made
  }
  /** The fat that the sliders for one place add to a body with the surface `P`, in litres on both sides. Less than nothing if they take some away. */
  litres(s, P) {
    const sets = FATS.filter((k) => s[k]), { half, coarse: t } = this.kit
    let sum = 0
    if (sets.length) for (let i = 0; i < t.length; i += 3) {
      if (t[i] >= half || t[i + 1] >= half || t[i + 2] >= half) continue
      const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]
      const size = hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 6
      for (const k of sets) sum += size * (this.pads[k][t[i]] + this.pads[k][t[i + 1]] + this.pads[k][t[i + 2]]) * s[k] * (s[k] < 0 ? 0.3 : 1)
    }
    return sum * 2000
  }
}
