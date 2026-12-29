// What went over the snow before. The maps in deform.js only hold the snow close by, so whatever left
// a track is remembered here, and drawn into them again when you come back to it. On the pistes there
// are also the tracks of everyone else who skied there today: more and more of them as the day goes on.
import { min, max, abs, sin, cos, floor, hypot, mix, clamp, smooth, hash, TAU } from './math.js'

const CELL = 8, LONG = 1 // m: squares to look things up in, and how long a straight piece may get
const key = (x, z) => (floor(x / CELL) + 4096) * 8192 + floor(z / CELL) + 4096
// ax, az, bx, bz, half its width, depth, height of its bank, to which side, light snow, when (s), snow fallen by then (m)
const PER = 11

export class Past {
  // The last `room` pieces of track. Older ones are forgotten.
  constructor(room) {
    this.room = room
    this.data = new Float32Array(room * PER)
    this.clear()
  }
  clear() {
    this.next = 0 // counts on for ever; its place in `data` wraps round
    this.cells = new Map()
    this.open = new Map() // pieces that may still go on, by where they end
  }
  add(...piece) {
    const [ax, az, bx, bz, width, depth] = piece, { data, open, room } = this, from = `${ax},${az}`, n = open.get(from), o = (n % room) * PER
    if (open.size > 200) open.clear()
    else open.delete(from)
    // Straight on, and much the same: make that piece longer.
    if (n !== undefined && this.next - n < room) {
      const ux = ax - data[o], uz = az - data[o + 1], vx = bx - ax, vz = bz - az, u = hypot(ux, uz), v = hypot(vx, vz)
      if (u + v < LONG && ux * vx + uz * vz > 0.998 * u * v && abs(width - data[o + 4]) < 0.03 && abs(depth - data[o + 5]) < 0.004 + depth * 0.15 && piece[7] === data[o + 7]) {
        data[o + 2] = bx
        data[o + 3] = bz
        open.set(`${bx},${bz}`, n)
        return
      }
    }
    const i = this.next++
    data.set(piece, (i % room) * PER)
    open.set(`${bx},${bz}`, i)
    const k = key(ax, az), list = this.cells.get(k)
    if (!list) this.cells.set(k, [i])
    else {
      // Now and then throw out what has been overwritten.
      if (list.length % 64 === 0) this.cells.set(k, list.filter((n) => i - n < room).concat(i))
      else list.push(i)
    }
    if (this.cells.size > 20000) for (const [k, l] of this.cells) if (i - l.at(-1) >= room) this.cells.delete(k)
  }
  // Those that touch a rectangle, oldest first: f(data, where it starts in it).
  within(x0, z0, x1, z1, f) {
    const found = [], far = 5 // a piece can reach this far from where it starts (m)
    for (let x = floor((x0 - far) / CELL); x <= (x1 + far) / CELL; x++)
      for (let z = floor((z0 - far) / CELL); z <= (z1 + far) / CELL; z++) {
        const list = this.cells.get(key(x * CELL, z * CELL))
        if (list) for (const n of list) if (this.next - n <= this.room) found.push(n)
      }
    for (const n of found.sort((a, b) => a - b)) {
      const { data } = this, o = (n % this.room) * PER, r = data[o + 4] * 2.6 + 0.12
      if (max(data[o], data[o + 2]) + r > x0 && min(data[o], data[o + 2]) - r < x1 && max(data[o + 1], data[o + 3]) + r > z0 && min(data[o + 1], data[o + 3]) - r < z1) f(data, o)
    }
  }
  // Forget those that start where `gone(x, z)` says so.
  drop(gone) {
    const { data, room } = this
    for (const [k, list] of this.cells) {
      const left = list.filter((n) => this.next - n <= room && !gone(data[(n % room) * PER], data[(n % room) * PER + 1]))
      if (left.length) this.cells.set(k, left)
      else this.cells.delete(k)
    }
    this.open.clear()
  }
}

// How much a kind of snow shows of it. Moguls are ruts already.
const TAKES = { corduroy: 1, ice: 0.3, park: 0.7, mogul: 0 }
const LEADS = 5 // lines that many follow
const BUSY = 26 // skiers' tracks side by side at the end of the day, on a piste 16 m wide

export class Traffic {
  constructor(world) {
    this.world = world
    this.pistes = world.pistes.map((run, n) => {
      const { pts } = run
      return {
        run, n, takes: TAKES[run.snow || 'corduroy'] ?? 1,
        // Which way "across" points at each of its points.
        across: pts.map((_, i) => {
          const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], l = hypot(b.x - a.x, b.z - a.z) || 1
          return [-(b.z - a.z) / l, (b.x - a.x) / l]
        }),
      }
    }).filter((p) => p.takes)
  }
  // Skier k on a piste, s metres from the top: how far to the side, and how hard they turn (-1 to 1).
  // `lead`: one of the lines that others follow.
  #line(n, k, s, w, lead = -1) {
    // Two in five follow a line that others have skied before them, which is what makes the ruts.
    const h = (i) => hash(n * 31 + 7, k, i), shared = lead >= 0 || h(1) < 0.4, g = shared ? (i) => hash(n * 31 + 7, 1000 + (lead < 0 ? k % LEADS : lead), i) : h
    const wave = 21 + 20 * g(2), room = max(0.5, w - 1.3), swing = min(room * 0.75, 1.3 + 3.4 * g(3)), a = (s / wave) * TAU + 1.6 * sin(s / (70 + 50 * g(4)) + 9 * g(5)) + TAU * g(6)
    const middle = (room - swing) * (0.7 * (2 * g(7) - 1) + 0.3 * sin(s / 140 + 9 * g(8))), turn = sin(a)
    return [clamp(middle + swing * turn + (shared && lead < 0 ? (h(9) - 0.5) * 0.9 : 0), -room, room), turn]
  }
  // The tracks in a rectangle after so much of the day (`wear`, 0 to 1), under `cover` metres of new
  // snow: put(ax, az, bx, bz, width, depth, heap, side, light). `coarse`: only every other skier, and
  // both skis in one.
  within(x0, z0, x1, z1, wear, cover, coarse, put) {
    if (wear <= 0) return
    const step = coarse ? 3.2 : 1.6, { world } = this
    for (const { run, n, takes, across } of this.pistes) {
      const { pts } = run
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], r = max(a.w, b.w) + 1
        if (max(a.x, b.x) + r < x0 || min(a.x, b.x) - r > x1 || max(a.z, b.z) + r < z0 || min(a.z, b.z) - r > z1) continue
        // Those on a bridge leave nothing on the ground below.
        const high = world.deck((a.x + b.x) / 2, (a.z + b.z) / 2, 1e4)
        if (high && high.b.over === run.n) continue
        const count = wear * BUSY * clamp(a.w / 8, 0.5, 1.5), [p, q] = [across[i - 1], across[i]]
        const at = (s, c) => {
          const t = (s - a.s) / (b.s - a.s || 1)
          return [mix(a.x, b.x, t) + mix(p[0], q[0], t) * c, mix(a.z, b.z, t) + mix(p[1], q[1], t) * c]
        }
        const pieces = max(1, Math.ceil((b.s - a.s) / step)), ds = (b.s - a.s) / pieces
        for (let k = 0; k < count; k += coarse ? 2 : 1) {
          let [c0] = this.#line(n, k, a.s, a.w), [ux, uz] = at(a.s, c0)
          for (let j = 1; j <= pieces; j++) {
            const s = a.s + j * ds, [c, turn] = this.#line(n, k, s, mix(a.w, b.w, j / pieces)), [vx, vz] = at(s, c), hard = turn * turn
            if (max(ux, vx) + 1 > x0 && min(ux, vx) - 1 < x1 && max(uz, vz) + 1 > z0 && min(uz, vz) - 1 < z1) {
              const l = hypot(vx - ux, vz - uz) || 1, ox = (-(vz - uz) / l) * 0.15, oz = ((vx - ux) / l) * 0.15, side = hard > 0.3 ? (turn > 0 ? 1 : -1) : 0
              const depth = takes * (0.005 + 0.02 * hash(k, n, 11)) * (0.4 + 0.8 * hard) - cover, width = 0.05 + 0.11 * hard * hash(k, n, 12)
              if (depth > 0.001) {
                if (coarse) put(ux, uz, vx, vz, 0.2, depth, 0, 0, 0)
                else for (const f of [-1, 1]) put(ux + ox * f, uz + oz * f, vx + ox * f, vz + oz * f, width, depth, depth * (0.5 + 0.9 * hard), side, 0)
              }
            }
            ux = vx
            uz = vz
          }
        }
        // Where many have turned, a rut wears in, with the snow heaped up outside it.
        const worn = takes * smooth(0.2, 1, wear) * 0.085
        if (worn > cover) for (let lead = 0; lead < LEADS; lead++) {
          let [ux, uz] = at(a.s, this.#line(n, 0, a.s, a.w, lead)[0])
          for (let j = 1; j <= pieces; j++) {
            const s = a.s + j * ds, [c, turn] = this.#line(n, 0, s, mix(a.w, b.w, j / pieces), lead), [vx, vz] = at(s, c), rut = worn * (0.25 + 0.75 * smooth(0.2, 0.9, turn * turn)) - cover
            if (rut > 0.003 && max(ux, vx) + 1 > x0 && min(ux, vx) - 1 < x1 && max(uz, vz) + 1 > z0 && min(uz, vz) - 1 < z1) put(ux, uz, vx, vz, 0.2 + 0.12 * turn * turn, rut, coarse ? 0 : rut * 0.9, turn > 0 ? 1 : -1, 0)
            ux = vx
            uz = vz
          }
        }
      }
    }
  }
}
