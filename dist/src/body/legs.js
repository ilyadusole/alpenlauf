// Cloth that hangs around each leg: loose shorts. Down to where the legs begin it is a net like that of a skirt, see drape.js. There a seam goes
// from the middle of the front, between the legs, to the middle of the back, and below that each leg has a net of its own. The seam on the
// inside of a leg goes along with the skin there, so that the cloth between the legs never comes out on the wrong side.
// `how` they are cut, see loosen() in cut.js, says how long the inside is (`inseam`) and how low the seam hangs between the legs (`drop`), or how
// `tight` it is: then the seam at the back goes into the cleft of the bottom. The fullness at the waist is gathered (`gather`) or folded into
// pleats (`tucks`). Both are smaller than the net is fine, so they are only in the mesh.
import * as T from 'three'
import { Drape, net, AROUND, HEM } from './drape.js'
import { level, around } from './skirt.js'
import { CROTCH, OFF } from './cut.js'

const { min, max, abs, hypot, cos, sin, sqrt, ceil, round, PI } = Math
const HALF = AROUND / 2, INNER = 9, MID = 4, LOOP = HALF + 1 + INNER // points around half the body, and between the legs from front to back, of which the middle one is held
const BACK = 30 // how far around from its middle the back reaches
const APART = 0.006, FLAT = 6, EVEN = 4, TURN = 0.84, FINE = 3 // how far apart both sides are between the legs, how far from its middle the back is flat, how far around the corners cloth is kept even, how far out the seam still is where the legs begin, and how many points of the mesh there are for each of the net
const mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x)), v = new T.Vector3()

// Moves the point at `p` to the middle between those at `a` and `b`. The nearer these are to `long` apart, the less it goes along the line between them.
function even(at, p, a, b, long, by) {
  const x = at[b] - at[a], y = at[b + 1] - at[a + 1], z = at[b + 2] - at[a + 2], X = (at[a] + at[b]) / 2 - at[p], Y = (at[a + 1] + at[b + 1]) / 2 - at[p + 1], Z = (at[a + 2] + at[b + 2]) / 2 - at[p + 2]
  const all = x * x + y * y + z * z, along = ((X * x + Y * y + Z * z) / (all || 1)) * min(1, all / (long * long))
  at[p] += (X - x * along) * by, at[p + 1] += (Y - y * along) * by, at[p + 2] += (Z - z * along) * by
}
export class Legs extends Drape {
  get fewest() {
    return 17
  }
  // The points in order: those that are held, which are the waist, the one between the legs and where the inner seams begin; then all others.
  knit() {
    const { rows, from, to, kit, how } = this, long = (from - to) / rows, split = max(2, min(rows - 4, round((from - CROTCH - 0.045 + how.drop) / long))), down = rows - split
    let n = AROUND
    const seam = Array.from({ length: INNER }, () => -1), sides = [0, 1].map(() => Array.from({ length: down + 1 }, () => new Int32Array(LOOP).fill(-1))), ring = [Array.from({ length: AROUND }, (_, k) => k)]
    // The seam between the legs is held where it lies on the skin, with where the inner ones begin. One that is lower hangs.
    this.holds = how.drop < 0.012 ? max(1, min(3, Math.floor((0.02 * down) / how.inseam))) : 0
    if (this.holds) seam[MID] = n++
    for (const leg of sides) for (let k = 1; k <= this.holds; k++) leg[k][HALF + 1 + MID] = n++
    // Two kinds of points go where the body does without being part of the cloth: the middle between both legs, and where tight cloth is drawn to.
    const middle = Array.from({ length: down }, () => n++), tacks = []
    if (how.tight > 0) for (let r = 2; r <= split; r++) {
      const y = from - r * long
      if (y < 0.99 && y > CROTCH + 0.012) tacks.push({ r, y, p: n++, share: how.tight * ease(0.99, 0.94, y) })
    }
    const all = [], still = n, tie = (i, o) => (all[i] = o)
    for (let r = 1; r <= split; r++) ring.push(Array.from({ length: AROUND }, () => n++))
    for (let j = 0; j < INNER; j++) if (seam[j] < 0) seam[j] = n++
    // Around a leg: half of the ring, from the back by way of the right to the front or the other way, and then what is between the legs.
    sides.forEach((leg, s) => leg.forEach((row, k) => {
      for (let c = 0; c < LOOP; c++) if (row[c] < 0) row[c] = k ? n++ : c <= HALF ? ring[split][(c + s * HALF) % AROUND] : seam[s ? INNER - 1 - (c - HALF - 1) : c - HALF - 1]
    }))
    const links = net(n, still), set = (i, o) => { for (const k in o) if (o[k] !== undefined) links[k][i] = o[k] }
    for (let r = 0; r <= split; r++) for (let c = 0; c < AROUND; c++) set(ring[r][c], { root: c, deep: r, ...(r && { up: ring[r - 1][c], up2: ring[r - 2]?.[c], on: ring[r][(c + 1) % AROUND], on2: ring[r][(c + 2) % AROUND] }) })
    seam.forEach((i, j) => set(i, { on: seam[j + 1] ?? ring[split][0], on2: seam[j + 2] ?? (j === INNER - 2 ? ring[split][0] : undefined) }))
    links.extra = [[ring[split][HALF], seam[0]]]
    // Where in the net each point is, see beside().
    this.where = { side: new Int8Array(n).fill(-1), row: new Int16Array(n).fill(split), place: new Int16Array(n).fill(-1) }
    for (let r = 0; r <= split; r++) ring[r].forEach((i, c) => ((this.where.row[i] = r), (this.where.place[i] = c)))
    sides.forEach((leg, s) => leg.forEach((row, k) => k && row.forEach((i, c) => {
      const outer = c <= HALF, col = (c + s * HALF) % AROUND
      set(i, { up: leg[k - 1][c], up2: k > 1 ? leg[k - 2][c] : outer ? ring[split - 1][col] : undefined, on: row[(c + 1) % LOOP], on2: row[(c + 2) % LOOP], root: outer ? col : leg[0][c], deep: outer ? split + k : k })
      ;(this.where.side[i] = s), (this.where.row[i] = split + k), (this.where.place[i] = c)
    })))
    Object.assign(this, { split, down, ring_: ring, seam, sides, middle, tacks })
    for (const t of tacks) t.i = ring[t.r][0]
    // The lowest skin between the legs.
    const R = kit.rest.array
    let crotch = -1
    for (let i = 0; i < kit.count; i++) if (abs(R[i * 3]) < 0.004 && R[i * 3 + 1] > 0.7 && !(crotch >= 0 && R[i * 3 + 1] >= R[crotch * 3 + 1]) && kit.limb.array[i * 3] <= 0) crotch = i
    this.fork = { crotch, high: R[crotch * 3 + 1] }
    // In the cleft: its deepest skin, that right in front of it, and how far the bottom is out on both sides.
    for (const t of tacks) {
      const all = level(kit, t.y), at = ([i, j, s], c) => R[i * 3 + c] * (1 - s) + R[j * 3 + c] * s, mid = all.filter((p) => abs(at(p, 0)) < 0.012), z = (p) => at(p, 2)
      t.back = mid.reduce((a, b) => (z(b) < z(a) ? b : a)), t.front = mid.reduce((a, b) => (z(b) > z(a) ? b : a)), t.out = all.reduce((a, b) => (z(b) < z(a) ? b : a))
    }
    // Skin that is always close to other skin, between the legs, does not hold what is between.
    this.never = Uint8Array.from(this.points, (i) => abs(R[i * 3]) < 0.075 && R[i * 3 + 1] > 0.68 && R[i * 3 + 1] < 1)
    return links
  }
  beside(i, k) {
    const { side, row, place } = this.where, a = side[i], b = side[k]
    // Both sides of the seam between the legs belong together, and what is between the legs may touch.
    if (place[i] < 0 || place[k] < 0) return true
    if (a >= 0 && b >= 0 && a !== b) return (place[i] > HALF && place[k] > HALF) || min(row[i], row[k]) < this.split + 4
    if (abs(row[i] - row[k]) >= 3) return false
    const round = a < 0 && b < 0 ? AROUND : LOOP, at = (p, s) => (s >= 0 || a === b ? p : (p - max(a, b) * HALF + AROUND) % AROUND), d = abs(at(place[i], a) - at(place[k], b))
    return min(d, round - d) < 3
  }
  over(raise, own) {
    this.between = OFF + raise[this.fork.crotch] + this.how.drop + 0.003
    this.beneath = OFF + raise[this.fork.crotch] + 0.003
    return super.over(raise, own)
  }
  // Where the held points between the legs are: `get` puts where a point of the skin is into a vector.
  seams(get, to) {
    const { fork, between, beneath, holds } = this, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), low = new T.Vector3(), spot = ([i, j, s], to) => get(i, to).lerp(get(j, v), s)
    get(fork.crotch, low)
    // Down is away from the middle of the waist.
    c.set(0, 0, 0)
    for (let n = 0; n < AROUND; n++) c.add(v.fromArray(to, n * 3))
    low.addScaledVector(c.divideScalar(-AROUND).add(low).normalize(), between)
    // Where the middle of the seam hangs, and which way is down there.
    this.lowest = { spot: low.toArray(), way: c.toArray() }
    if (holds) low.toArray(to, this.seam[MID] * 3)
    this.thighs ??= [[], []]
    fork.legs.forEach((rows, s) => rows.forEach(({ near, far, behind, share }, k) => {
      this.thighs[s][k] = spot(behind, a).toArray()
      spot(near, a), spot(far, b)
      b.subVectors(a, b).normalize()
      a.addScaledVector(b, beneath)
      if (share < 1) a.lerp(low, 1 - share)
      if (k < holds) a.toArray(to, this.sides[s][k + 1][HALF + 1 + MID] * 3)
      const p = this.middle[k] * 3
      if (!s) a.toArray(to, p)
      else to[p] = (to[p] + a.x) / 2, to[p + 1] = (to[p + 1] + a.y) / 2, to[p + 2] = (to[p + 2] + a.z) / 2
    }))
  }
  // Where tight cloth is drawn to: most of the way into the cleft.
  drawnTo(get, to) {
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), spot = ([i, j, s], to) => get(i, to).lerp(get(j, v), s)
    for (const { p, back, front, out } of this.tacks) {
      spot(back, a), b.subVectors(a, spot(front, b)).normalize()
      a.addScaledVector(b, max(0, spot(out, c).sub(a).dot(b)) * 0.12 + this.beneath).toArray(to, p * 3)
    }
  }
  pins(mesh) {
    super.pins(mesh)
    const get = (i, to) => mesh.getVertexPosition(i, to)
    this.seams(get, this.pin), this.drawnTo(get, this.pin)
  }
  // The skirt that it would be is in `at`, row by row: from there each point goes to its own place.
  begin(pin) {
    const { at, laid, split, down, seam, sides, ring_: ring, long } = this, as = at.slice(0, (split + down + 1) * AROUND * 3), put = (i, x, y, z) => ((at[i * 3] = x), (at[i * 3 + 1] = y), (at[i * 3 + 2] = z))
    const get = (i, to) => to.fromArray(laid, i * 3)
    this.seams(get, pin), this.drawnTo(get, pin)
    const from = (r, c) => as.subarray((r * AROUND + c) * 3, (r * AROUND + c) * 3 + 3)
    ring.forEach((row, r) => row.forEach((i, c) => put(i, ...from(r, c))))
    const front = from(split, HALF), back = from(split, 0), low = [0, laid[this.fork.crotch * 3 + 1] - this.between, laid[this.fork.crotch * 3 + 2]]
    seam.forEach((i, j) => {
      const t = ((j + 1) / (MID + 1)) * (PI / 2), end = j <= MID ? front : back
      put(i, 0, low[1] + (end[1] - low[1]) * (1 - (j <= MID ? sin(t) : sin(PI - t))), low[2] + (end[2] - low[2]) * abs(cos(t)))
    })
    sides.forEach((leg, s) => leg.forEach((row, k) => k && row.forEach((i, c) => {
      const x = (s ? 1 : -1) * APART
      if (c > HALF) put(i, x, at[leg[0][c] * 3 + 1] - k * this.drop[i], at[leg[0][c] * 3 + 2])
      else {
        const p = from(split + k, (c + s * HALF) % AROUND)
        put(i, c && c < HALF ? p[0] : x, p[1] - k * (this.drop[i] - long), p[2])
      }
    })))
    for (let i = AROUND * 3; i < pin.length; i++) at[i] = pin[i]
  }
  // How long the threads are below the seam. The legs end level with the outside, but on the inside, and towards it, not before a leg has begun:
  // very short ones go up at the side.
  lengths() {
    const { drop, laid, kit, split, down, long, ring_: ring, seam, sides, from, to, rows, fork, how } = this, all = level(kit, from + ((to - from) * split) / rows)
    const y = all.reduce((sum, [i, j, s]) => sum + laid[i * 3 + 1] * (1 - s) + laid[j * 3 + 1] * s, 0) / all.length, low = laid[fork.crotch * 3 + 1] - OFF - how.drop, hem = low - (how.inseam * long * rows) / (from - to)
    drop.fill(long)
    this.fall ??= new Float64Array(drop.length)
    // The way down behind is longer than that at the side, as it goes out over the bottom first and then in under it.
    const middle = laid[fork.crotch * 3 + 2], outs = ring.map((_, r) => middle - level(kit, from + ((to - from) * r) / rows).reduce((z, [i, j, s]) => min(z, laid[i * 3 + 2] * (1 - s) + laid[j * 3 + 2] * s), 9)), most = max(...outs)
    this.full = max(1, min(split - 3, outs.findIndex((out) => out > most * 0.94)))
    const path = outs.map((out, r) => (r > this.full ? most * (1 - (1 - TURN) * ((r - this.full) / (split - this.full)) ** 2) : out))
    ring.forEach((row, r) => row.forEach((i, c) => {
      const by = (1 - ease(3, 13, min(c, AROUND - c))) * (1 - 0.5 * how.tight)
      if (r) drop[i] = mix(long, hypot(long, path[r] - path[r - 1]), by)
      this.fall[i] = r ? this.fall[ring[r - 1][c]] + drop[i] : 0
    }))
    // How high each point of the seam is.
    const high = (this.high_ = seam.map((_, j) => { const t = ((j + 1) / (MID + 1)) * (PI / 2); return low + (y - low) * (1 - sin(j <= MID ? t : PI - t)) }))
    // The skin that the inner seams go along: on the inside and the outside of each leg, at the level of each row.
    this.inside = (low - hem) / down
    const R = kit.rest.array, x = ([i, j, s]) => R[i * 3] * (1 - s) + R[j * 3] * s, z = ([i, j, s]) => R[i * 3 + 2] * (1 - s) + R[j * 3 + 2] * s, each = ((low - hem) / down) * (((from - to) / rows) / long)
    fork.legs = [-1, 1].map((side) => Array.from({ length: down }, (_, k) => {
      const y = fork.high - OFF - how.drop - (k + 1) * each, all = level(kit, max(0.36, min(y, fork.high - 0.024))).filter((p) => x(p) * side > 0)
      return { near: all.reduce((a, b) => (abs(x(b)) < abs(x(a)) ? b : a)), far: all.reduce((a, b) => (abs(x(b)) > abs(x(a)) ? b : a)), behind: all.reduce((a, b) => (z(b) < z(a) ? b : a)), share: min(1, (fork.high - y) / 0.024) }
    }))
    sides.forEach((leg, s) => { for (let c = 0; c < LOOP; c++) {
      const outer = c <= HALF, side = ease(0, 13, min(c, HALF - c)), each = outer ? mix((y - hem) / down, long, side) : (high[s ? INNER - 1 - (c - HALF - 1) : c - HALF - 1] - hem) / down
      for (let k = 1; k <= down; k++) (drop[leg[k][c]] = each), (this.fall[leg[k][c]] = (outer ? this.fall[leg[0][c]] : 0) + k * each)
    } })
  }
  // How far it stands out at most when it is hung, for how far down: what is wider than that begins in folds.
  get steep() {
    return 0.5
  }
  get carried() {
    return true
  }
  // How much room there is over the hips.
  get ease() {
    return 1 - 0.8 * this.how.tight
  }
  // Fullness at the waist, `down` metres below it.
  fuller(down, waist) {
    const { gather, tucks, tight } = this.how
    return (1 - 0.85 * tight) * waist * (tucks ? 0.1 + 0.012 * min(12, tucks.many) : 0.65 * gather) * ease(0, 0.1, down)
  }
  // The cloth of each leg stays on its own side of the middle between them.
  aside() {
    const { at, sides, split, down, middle, gap, drop, net: { pinned } } = this, q = (HALF / 2) * 3, w = q * 3
    let x = at[w] - at[q], y = at[w + 1] - at[q + 1], z = at[w + 2] - at[q + 2]
    const l = 1 / (hypot(x, y, z) || 1)
    ;(x *= l), (y *= l), (z *= l)
    // With bent legs, and on a seat or about to be on one, loose cloth goes as it likes. `stands`: how much it is below the waist that the legs go.
    const { tight } = this.how, f = HALF * 3, { spot, way } = this.lowest, { now } = this
    const reach = this.reach(now)
    const stands = this.seat ?? this.sits ? 0 : ease(0.25, 0.42, reach), loose = (1 - tight) * stands
    {
      // Across from the waist in front to that behind is out.
      let X = at[0] - at[f], Y = at[1] - at[f + 1], Z = at[2] - at[f + 2]
      const d = X * x + Y * y + Z * z, m = 1 / (hypot(X -= x * d, Y -= y * d, Z -= z * d) || 1)
      ;(X *= m), (Y *= m), (Z *= m)
      // Loose cloth goes straight across the hollow in the middle of the back, down to where the bottom is furthest out. From there the seam turns
      // in under it, to where the legs begin, in a curve that goes on between them.
      if (loose > 0) {
        const { full } = this, base = spot[0] * X + spot[1] * Y + spot[2] * Z, out = (i) => at[i * 3] * X + at[i * 3 + 1] * Y + at[i * 3 + 2] * Z, most = out(this.ring_[full][0]) - base
        for (let r = 1; r <= split; r++) {
          const row = this.ring_[r], a = row[AROUND - FLAT] * 3, b = row[FLAT] * 3, p = out(row[AROUND - FLAT]), q = out(row[FLAT])
          const t = max(0, (r - full) / (split - full)), curve = base + most * (1 - (1 - TURN) * t * t)
          for (let c = 1 - FLAT; c < FLAT; c++) {
            const i = row[(c + AROUND) % AROUND] * 3, s = (c + FLAT) / (2 * FLAT), near = 1 - (c / FLAT) ** 2, now = out(i / 3)
            const off = r <= full ? max(0, p + (q - p) * s - now) * 0.6 * loose : (curve - now) * 0.5 * near * loose
            at[i] += X * off, at[i + 1] += Y * off, at[i + 2] += Z * off
            // Evenly, so that none of it lies over the rest.
            const by = 0.6 * loose * min(1, (split + 1 - r) / 3), aside = ((at[a] * (1 - s) + at[b] * s - at[i]) * x + (at[a + 1] * (1 - s) + at[b + 1] * s - at[i + 1]) * y + (at[a + 2] * (1 - s) + at[b + 2] * s - at[i + 2]) * z) * by
            at[i] += x * aside, at[i + 1] += y * aside, at[i + 2] += z * aside
          }
        }
        // The inner corners of a leg, behind and in front, hang down from there: they neither stand out nor turn in. In front that is so on
        // straight legs only: with bent knees, as on skis, cloth there goes forward with the thighs, unless wind blows against it (`blown`).
        for (let s = 0; s < 2; s++) for (let c = 0; c < 5; c++) {
          for (const front of this.blown || reach > 0.5 ? [0, 1] : [0]) for (let k = 1, col = s ^ front ? HALF - c : c, from = out(sides[s][0][col]); k <= down; k++) {
            const i = sides[s][k][col] * 3, off = (from + (front ? 0.1 : -0.15) * k * this.long - out(i / 3)) * 0.4 * loose * (1 - c / 5)
            at[i] += X * off, at[i + 1] += Y * off, at[i + 2] += Z * off
          }
        }
        // All of the back falls from where the bottom is furthest out, a little in, and never blows out behind like a sail. What is wider than that
        // is in folds, or at the sides. A leg that goes back takes its cloth along.
        const room = max(0, this.wide[this.rows] * AROUND - this.body) / (2 * PI)
        for (let r = this.full + 1; r <= split + down; r++) for (let c = -BACK; c <= BACK; c++) {
          const k = r - split, s = c < 0 ? 1 : 0, i = (k > 0 ? sides[s][k][s ? HALF + c : c] : this.ring_[r][(c + AROUND) % AROUND]) * 3
          const leg = k > 0 && this.thighs[s][k - 1], skin = leg ? leg[0] * X + leg[1] * Y + leg[2] * Z + 0.015 : -9
          const limit = max(base + most - 0.12 * max(0, k) * this.long, skin) + 0.004 + room * room * ease(FLAT, 16, abs(c)), off = min(0, limit - out(i / 3)) * mix(0.5, 0.2, min(1, room * 4)) * loose
          at[i] += X * off, at[i + 1] += Y * off, at[i + 2] += Z * off
        }
      }
      // Tight cloth goes into the cleft and to the middle of it, but free to go up and down along it.
      for (const { i, p, share } of this.tacks) {
        const a = i * 3, b = p * 3, u = at[b] - at[a], v = at[b + 1] - at[a + 1], w = at[b + 2] - at[a + 2], s = (u * x + v * y + w * z) * 0.5 * share, t = (u * X + v * Y + w * Z) * 0.5 * share
        at[a] += x * s + X * t, at[a + 1] += y * s + Y * t, at[a + 2] += z * s + Z * t
      }
    }
    // What is between the legs does not crumple: each point stays near the middle of those around it, also at the corners behind and in front.
    if (loose > 0) for (const leg of sides) for (let k = 1; k <= down; k++) {
      const row = leg[k], above = leg[k - 1], under = leg[k + 1]
      for (let n = -EVEN; n <= INNER + 1 + EVEN; n++) {
        const c = (HALF + n + LOOP) % LOOP, i = row[c], p = i * 3
        if (i < pinned) continue
        const a = row[(c + LOOP - 1) % LOOP] * 3, b = row[(c + 1) % LOOP] * 3, by = 0.45 * loose * min(1, (EVEN + 1 - max(-n, n - INNER - 1, 0)) / EVEN)
        even(at, p, a, b, gap[i] + gap[row[(c + LOOP - 1) % LOOP]], by * 0.5)
        if (under) even(at, p, above[c] * 3, under[c] * 3, drop[i] + drop[under[c]], by * 0.5)
      }
    }
    // Nor does the seam, which is one curve from front to back.
    if (loose > 0) for (let j = 0; j < INNER; j++) if (this.seam[j] >= pinned) {
      const i = this.seam[j], a = this.seam[j - 1] ?? this.ring_[split][HALF], b = this.seam[j + 1] ?? this.ring_[split][0]
      even(at, i * 3, a * 3, b * 3, gap[i] * 2, 0.5 * loose)
    }
    // The seam between the legs does not get caught on one of them.
    const o = middle[0] * 3, near = at[o] * x + at[o + 1] * y + at[o + 2] * z
    for (const i of this.seam) if (i >= pinned) {
      const p = i * 3, off = at[p] * x + at[p + 1] * y + at[p + 2] * z - near, by = -(off - max(-0.008, min(0.008, off))) * 0.5
      at[p] += x * by, at[p + 1] += y * by, at[p + 2] += z * by
    }
    // And its middle stays about as high as it is cut, also where the cloth is wide.
    if (stands > 0) for (let j = MID - 2; j <= MID + 2; j++) if (this.seam[j] >= pinned) {
      const p = this.seam[j] * 3, off = (spot[0] - at[p]) * way[0] + (spot[1] - at[p + 1]) * way[1] + (spot[2] - at[p + 2]) * way[2] - this.high_[j] + this.high_[MID], by = (off < 0 ? min(0, off + 0.008) : off) * (0.4 - 0.1 * abs(j - MID)) * stands
      for (let q = 0; q < 3; q++) at[p + q] += way[q] * by
    }
    for (let k = 1; k <= down; k++) {
      const a = middle[k - 1] * 3, m = at[a] * x + at[a + 1] * y + at[a + 2] * z
      for (let s = 0; s < 2; s++) for (const i of sides[s][k]) {
        if (i < pinned) continue
        const p = i * 3, to = s ? 1 : -1, off = APART / 2 - (at[p] * x + at[p + 1] * y + at[p + 2] * z - m) * to
        if (off > 0) (at[p] += x * off * to), (at[p + 1] += y * off * to), (at[p + 2] += z * off * to)
      }
    }
  }
  // Around each leg there is room for that leg, and a little of what it gets wider goes between them.
  gaps(more) {
    if (this.hungAs && this.wider(this.hungAs)) this.hung = false
    this.lengths()
    const { gap, wide, kit, laid, split, down, long, ring_: ring, seam, sides, from, to, rows, fork, how } = this, R = kit.rest.array
    // The fullness is at the sides. In the middle of the back and of the front cloth goes straight across, so that no fold falls into the cleft.
    this.flat = (r) => {
      const snug = min(wide[r], max(wide[0], (min(this.body, wide[0] * AROUND + 2.5 * r * long) / AROUND) * 0.97)), share = (c) => max(1 - ease(6, 19, min(c, AROUND - c)), 0.9 * (1 - ease(4, 11, abs(c - HALF)))) * (1 - how.tight), all = Array.from({ length: AROUND }, (_, c) => share(c)), sum = all.reduce((a, b) => a + b, 0)
      return all.map((s) => mix(wide[r] + ((wide[r] - snug) * sum) / (AROUND - sum), snug, s))
    }
    ring.forEach((row, r) => {
      const flat = this.flat(r)
      row.forEach((i, c) => (gap[i] = flat[c]))
    })
    // What goes into the cleft takes more cloth.
    for (const { r, share } of this.tacks) for (let c = -6; c < 6; c++) gap[ring[r][(c + AROUND) % AROUND]] *= 1 + 0.5 * share
    // From front to back, all along under the body.
    const at = fork.crotch * 3, height = from + ((to - from) * split) / rows, deep = (y) => {
      let zf = -9, zb = 9, high = 0, n = 0
      for (const [i, j, s] of level(kit, y)) {
        const z = laid[i * 3 + 2] * (1 - s) + laid[j * 3 + 2] * s
        ;(zf = max(zf, z)), (zb = min(zb, z)), (high += laid[i * 3 + 1]), n++
      }
      return [zf - laid[at + 2] + 0.01, laid[at + 2] - zb + 0.01, high / n]
    }
    const h = deep(height)[2] - laid[at + 1] + OFF + how.drop, quarter = (w, h) => (PI / 4) * (w + h) * (1 + 0.27 * ((w - h) / (w + h)) ** 2)
    // The seam goes up to the front and to the back, and what is below it is the straighter the nearer to a level hem it is.
    // Loose cloth hangs straight down from where the body is furthest out above, or further out where it is wide. Tight cloth follows the body.
    const hem = max(0.4, min(0.775, height - 0.02)), above = [0.96, 0.92, 0.88, 0.84].filter((y) => y > height).map(deep), loose = 1 - how.tight
    const ends = (up) => {
      const y = mix(hem, height, up), own = deep(y)
      return [0, 1].map((c) => {
        const w = mix(own[c], (c ? max(own[c], ...above.map((e) => e[c] * TURN)) : own[c]) + 0.004 + min(0.02, (more / (2 * PI)) * max(0, 0.8 - y) * 0.2), loose)
        return (max(w, quarter(w, h * up)) * mix(1.005, 0.85, loose)) / (MID + 1)
      })
    }, first = ends(1)
    seam.forEach((i, j) => (gap[i] = first[j < MID ? 0 : 1]))
    const girth = (y) => {
      const flat = []
      for (const [i, j, s] of level(kit, y)) if (R[i * 3] < 0) flat.push(laid[i * 3] * (1 - s) + laid[j * 3] * s, laid[i * 3 + 2] * (1 - s) + laid[j * 3 + 2] * s, 0)
      const line = around(flat)
      return line.reduce((sum, p, k) => sum + hypot(flat[p] - flat[line[(k + 1) % line.length]], flat[p + 1] - flat[line[(k + 1) % line.length] + 1]), 0)
    }
    for (let k = 1; k <= down; k++) {
      const outer = wide[split + k] * HALF, all = max(girth(max(0.37, min(0.77, from + ((to - from) * (split + k)) / rows))) * 1.05 + 0.03 - outer, 0.14) + 0.06 * more * k * long, t = ease(0, 0.14, k * long), now = ends(1 - k / down), flat = this.flat(split + k)
      sides.forEach((leg, s) => leg[k].forEach((i, c) => (gap[i] = c < HALF ? flat[(c + s * HALF) % AROUND] : now[c - HALF < MID + 1 === !s ? 0 : 1] * (1 - t) + (all / (INNER + 1)) * t)))
    }
  }
  take(other) {
    // Cut much lower or higher between the legs, or much longer, shorter, wider or narrower, than when it was last hung, it is hung anew.
    const { drop, tight, inseam } = this.how, as = other.hungAs
    if (!as || abs(as.drop - drop) > 0.012 || abs(as.inseam - inseam) > 0.04 || abs(as.tight - tight) > 0.25 || this.wider(as)) return this
    this.hungAs = as
    return super.take(other)
  }
  // Whether it is much wider or narrower than it was then.
  wider({ wide }) {
    return max(wide / this.wide[this.rows], this.wide[this.rows] / wide) > 1.15
  }
  // How far below the middle of the seam the calves are.
  reach(now) {
    const { calf, lowest: { spot, way } } = this
    return calf.reduce((all, k) => all + (now[k * 3] - spot[0]) * way[0] + (now[k * 3 + 1] - spot[1]) * way[1] + (now[k * 3 + 2] - spot[2]) * way[2], 0) / calf.length
  }
  settle(quick) {
    this.hungAs = { ...this.how, wide: this.wide[this.rows] }
    // On bent legs, what keeps cloth smooth on straight ones would fold it up while they bend.
    const { lowest } = this
    this.bent = this.reach(this.now) < 0.5
    super.settle(quick)
    this.lowest = lowest
  }
  along(other, lower) {
    const strands = (o) => (o.strands ??= [
      ...Array.from({ length: AROUND + 2 }, (_, n) => {
        // The middle of the front and of the back go on in both legs.
        const col = n < AROUND ? n : n === AROUND ? HALF : 0, s = n < AROUND ? (n > HALF ? 1 : 0) : 1
        return [...o.ring_.map((row) => row[col]), ...o.sides[s].slice(1).map((row) => row[n < AROUND ? col - s * HALF : n === AROUND ? 0 : HALF])]
      }),
      ...o.sides.flatMap((leg) => Array.from({ length: INNER }, (_, j) => leg.map((row) => row[HALF + 1 + j]))),
    ])
    // What is between the legs is higher or lower with the seam there.
    const theirs = strands(other), up = other.how.drop - this.how.drop
    strands(this).forEach((list, n) => {
      const line = theirs[n]
      list.forEach((i, r) => {
        const down = r * this.long + (n < AROUND + 2 ? lower : 0), at = max(0, down / other.long), above = max(0, -down), a = min(line.length - 2, Math.floor(at)), s = min(1, at - a)
        // What is longer than it was goes on the way that the cloth above it goes, and not that of the hem, which may be turned up.
        const past = max(0, at - line.length + 1) * other.long, e = line[line.length - 1] * 3, o = line[max(0, line.length - 6)] * 3, way = past ? past / (hypot(other.at[e] - other.at[o], other.at[e + 1] - other.at[o + 1], other.at[e + 2] - other.at[o + 2]) || 1) : 0
        for (let c = 0; c < 3; c++) {
          const p = other.at[line[a] * 3 + c], q = other.at[line[a + 1] * 3 + c]
          this.at[i * 3 + c] = p + (q - p) * s + (past ? (other.at[e + c] - other.at[o + c]) * way : 0) + (c === 1 ? (n < AROUND + 2 ? above : up) : 0)
        }
      })
    })
    this.middle.forEach((i, r) => { for (let c = 0, o = other.middle[min(other.down - 1, round(((r + 1) * this.inside) / other.inside) - 1)] ?? other.middle[0]; c < 3; c++) this.at[i * 3 + c] = other.at[o * 3 + c] })
    for (const { i, p } of this.tacks) this.at.copyWithin(p * 3, i * 3, i * 3 + 3)
    for (let i = AROUND * 3; i < this.pin.length; i++) this.pin[i] = this.pinned[i] = this.at[i]
  }
  // Its mesh: down to the seam as that of a skirt, and then each leg, which ends in a row that is turned in. It is finer than the net: each of its
  // points is on a curve through four of those, or between two such curves, one of which is the row above.
  drawn() {
    const { split, down, rows, ring_: ring, sides, from, to, top } = this, index = [], rest = [], cut = [], ids = [], known = new Map(), curves = [], blend = []
    const curve = (list, k, f) => {
      const n = list.length, a = list[k % n], b = list[(k + 1) % n], key = f ? a + ' ' + b + ' ' + f : '' + a, back = b + ' ' + a + ' ' + (FINE - f)
      // The seam between the legs is the same for both, but the other way around for one of them.
      if (f && known.has(back)) return known.get(back)
      if (!known.has(key)) known.set(key, curves.length), curves.push(f ? [list[(k + n - 1) % n], a, b, list[(k + 2) % n], f / FINE] : [a, a, a, a, 0])
      return known.get(key)
    }
    // Folds end before the seams in the middle of the front and of the back, and there are none between the legs.
    const plain = (c, r) => 1 - ease(split - 5, split, r) * (1 - ease(0.5, 3, min(c % HALF, HALF - (c % HALF))))
    const row = (list, r, turn, above, side = -1) => {
      const start = ids.length
      for (let m = 0; m <= list.length * FINE; m++) {
        const k = Math.floor(m / FINE) % list.length, f = m % FINE, t = turn(m / FINE), y = r < 0 && top ? top : from + ((to - from) * min(rows, max(0, r))) / rows
        const id = r < 0 ? -1 : r > rows ? -2 : curve(list, k, f)
        ids.push(id), rest.push(-0.14 * sin(t), y, -0.14 * cos(t)), cut.push([t, min(rows, max(0, r)), side < 0 ? plain(m / FINE, r) : m / FINE <= HALF ? plain(m / FINE, r) : 0])
        blend.push(above ? curve(above, k, f) : id)
      }
      return start
    }
    const join = (a, b, n) => { for (let k = 0; k < n * FINE; k++) index.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1) }
    this.rowsAt = {}
    const turn = (c) => (c / AROUND) * 2 * PI
    // Folds begin right below the waistband, so there are more rows there, and it has a lower edge of its own, which stays flat.
    let last = -1
    for (const r of [-1, 0, 0, 0.25, 0.6, ...Array.from({ length: split }, (_, k) => k + 1)]) {
      const now = row(ring[max(0, ceil(r))], r, turn, r % 1 > 0 && ring[Math.floor(r)])
      if (!r) this.rowsAt.cloth = now
      if (r < 0) this.rowsAt.top = now
      else join(last, now, AROUND)
      last = now
    }
    this.rowsAt.hems = sides.map((leg, s) => {
      let last = -1, hem = -1
      for (let k = 0; k <= down + 1; k++) {
        const now = row(leg[min(down, k)], split + k, (c) => turn(c + s * HALF), null, s)
        if (k) join(last, now, LOOP)
        if (k === down) hem = now
        last = now
      }
      return { hem, inner: last, above: hem - (LOOP * FINE + 1) }
    })
    this.drawnAt = Int32Array.from(ids), this.blend = Int32Array.from(blend), this.cutAs = cut, this.curves = curves, this.curved = new Float32Array(curves.length * 3), this.facing = new Float32Array(ids.length * 3)
    // Points of the mesh in the same place face the same way.
    const same = new Map()
    this.alike = Int32Array.from(ids, (id, i) => {
      const key = id < 0 ? 'x' + i : (i < this.rowsAt.cloth ? 'b' : '') + id + ' ' + blend[i] + ' ' + (cut[i][1] % 1)
      return same.has(key) ? same.get(key) : (same.set(key, i), i)
    })
    const n = ids.length
    this.geometry = new T.BufferGeometry().setIndex(index)
    for (const [k, size] of [['position', 3], ['normal', 3], ['aRest', 3], ['aLimb', 3], ['aCut', 3], ['aPiece', 1]]) this.geometry.setAttribute(k, new T.BufferAttribute(new Float32Array(n * size), size))
    this.geometry.attributes.aRest.array.set(rest)
    for (let i = 0; i < n; i++) this.geometry.attributes.aLimb.setXYZ(i, -1, -1, 1)
  }
  // How far each point of the mesh stands out for the folds below the waistband.
  folds() {
    const { how: { gather, tucks }, cutAs, long, rowsAt } = this, fine = (2 * PI) / (AROUND * FINE)
    return Float32Array.from(cutAs, ([turn, r, share], i) => {
      const y = r * long, u = turn % (2 * PI)
      if (i < rowsAt.cloth) return 0
      if (!tucks) {
        // Many small folds, of which each second one goes on further down.
        const wave = 1.3 * sin(3 * u + 1) + 0.9 * sin(5 * u) + 0.6 * sin(11 * u + 2), one = (0.5 + 0.5 * cos(44 * u + 2 * wave)) ** 1.4, two = 0.5 + 0.5 * cos(22 * u + wave), uneven = 0.7 + 0.3 * sin(7 * u + 1)
        return share * min(1, 2 * gather) * uneven * mix(one, two, ease(0.02, 0.09, y)) * mix(0.0012, 0.006 + 0.004 * gather, ease(0, 0.03, y)) * (1 - ease(0.05, 0.12 + 0.2 * gather, y))
      }
      // Pleats: cloth folded over, which stands out most at its edge, and opens further down.
      const { many, box, front, press } = tucks, open = ease(0.03, mix(0.16, 0.75, press), y), pairs = ceil(many / 2), space = front ? min(0.24, 0.85 / pairs) : PI / pairs, wide = min(mix(0.016, 0.034, open), space * 0.13), half = max(1, min(5, Math.floor((space / fine) * 0.3))), high = mix(0.005, 0.011, ease(0, 0.12, y)) * (1 - open)
      let out = 0
      for (let k = 0; k < many; k++) {
        // On both sides alike. Those in front only are where the front of the hips is.
        const side = k % 2 ? 1 : -1, pair = Math.floor(k / 2), at = PI + side * (front ? 0.36 + pair * space : (pair + 0.5) * space), edge = round(at / fine) * fine
        const d = ((((u - edge + PI) % (2 * PI)) + 2 * PI) % (2 * PI) - PI) * 0.14, s = box ? abs(d) - fine * 0.14 * half : -d * side
        // Up to the edge it rises, and there it drops.
        out = max(out, s > 0 ? 1 - ease(0, 0.0028 + 0.012 * open, s) : box ? 1 : 1 - ease(0, wide, -s))
      }
      return share * out * high
    })
  }
  cuts(off, share) {
    const { aCut } = this.geometry.attributes
    this.cutAs.forEach(([turn, r], i) => aCut.setXYZ(i, turn, off + r * this.long, share))
    aCut.needsUpdate = true
    this.stand = this.folds()
  }
  sew() {
    const { at, geometry, drawnAt, blend, alike, cutAs, rowsAt, curves, curved: C, facing, stand } = this, { position, normal } = geometry.attributes, P = position.array, N = normal.array, many = drawnAt.length
    for (let k = 0, o = 0; k < curves.length; k++) {
      const [p, a, b, q, f] = curves[k]
      for (let c = 0; c < 3; c++, o++) {
        const x = at[a * 3 + c]
        if (!f) { C[o] = x; continue }
        const y = at[b * 3 + c], m = (y - at[p * 3 + c]) / 2, n = (at[q * 3 + c] - x) / 2
        C[o] = x + f * (m + f * (3 * (y - x) - 2 * m - n + f * (2 * (x - y) + m + n)))
      }
    }
    for (let i = 0; i < many; i++) if (drawnAt[i] >= 0) for (let c = 0, a = blend[i] * 3, b = drawnAt[i] * 3, t = cutAs[i][1] % 1 || 1; c < 3; c++) P[i * 3 + c] = C[a + c] + (C[b + c] - C[a + c]) * t
    const wide = AROUND * FINE + 1, loop = LOOP * FINE + 1
    for (let n = 0; n < wide; n++) for (let c = 0; c < 3; c++) {
      const k = Math.floor(n / FINE) % AROUND, f = (n % FINE) / FINE
      P[(rowsAt.top + n) * 3 + c] = this.upper ? mix(this.band[k * 3 + c], this.band[((k + 1) % AROUND) * 3 + c], f) : P[(rowsAt.top + wide + n) * 3 + c]
    }
    for (const { hem, inner } of rowsAt.hems) P.copyWithin(inner * 3, hem * 3, (hem + loop) * 3)
    const face = () => {
      geometry.computeVertexNormals()
      facing.fill(0)
      for (let i = 0; i < many; i++) for (let c = 0, o = alike[i] * 3; c < 3; c++) facing[o + c] += N[i * 3 + c]
      for (let i = 0; i < many; i++) {
        const o = alike[i] * 3, l = 1 / (hypot(facing[o], facing[o + 1], facing[o + 2]) || 1)
        for (let c = 0; c < 3; c++) N[i * 3 + c] = facing[o + c] * l
      }
    }
    face()
    for (let i = 0; i < many; i++) if (stand[i]) for (let c = 0; c < 3; c++) P[i * 3 + c] += N[i * 3 + c] * stand[i]
    for (const { hem, inner, above } of rowsAt.hems) for (let k = 0; k < loop; k++) {
      const a = (hem + k) * 3, b = (above + k) * 3, l = HEM / (hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]) || 1)
      for (let c = 0; c < 3; c++) P[(inner + k) * 3 + c] = P[a + c] - 0.002 * N[a + c] + (P[b + c] - P[a + c]) * l
    }
    if (!this.upper) for (let n = 0; n < wide; n++) for (let c = 0; c < 3; c++) P[(rowsAt.top + n) * 3 + c] -= 0.0026 * N[(rowsAt.top + wide + n) * 3 + c]
    face()
    position.needsUpdate = normal.needsUpdate = true
  }
}
