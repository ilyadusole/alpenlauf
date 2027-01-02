// What can't be seen isn't drawn. Three.js leaves out what lies outside the picture; this finds
// what is hidden behind a mountain, and which details are too small to show from here.
import { X0, Z0, SIZE } from './grid.js'
import { N } from './world.js'
import { min, max, abs, ceil, floor, hypot } from './math.js'

const SQUARES = 256, STEP = SIZE / SQUARES

export class Ridges {
  // The lowest ground in each 32 m square: what is certain to block the view.
  constructor(world) {
    const low = (this.low = new Float32Array(SQUARES * SQUARES).fill(1e9)), per = (N / SQUARES) | 0
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = min(SQUARES - 1, floor(j / per)) * SQUARES + min(SQUARES - 1, floor(i / per))
      low[k] = min(low[k], world.H[j * N + i])
    }
  }
  // Is there a mountain between the eye and all of these points? They are looked at `room` metres
  // too high, as it takes a few frames to get round to everything.
  hide(eye, points, room = 12) {
    const { low } = this
    for (let k = 0; k < points.length; k++) {
      const p = points[k], x = p[0], y = p[1], z = p[2], dx = x - eye.x, dy = y + room - eye.y, dz = z - eye.z, far = hypot(dx, dz)
      if (far < 260) return false
      let clear = true
      for (let d = 64; d < far - 100; d += STEP) {
        const t = d / far, i = floor((eye.x + dx * t - X0) / STEP), j = floor((eye.z + dz * t - Z0) / STEP)
        if (i < 0 || j < 0 || i >= SQUARES || j >= SQUARES) break
        if (low[j * SQUARES + i] > eye.y + dy * t) {
          clear = false
          break
        }
      }
      if (clear) return false
    }
    return true
  }
}

// The top of a ball and of its sides: if none of these shows, nothing in it does.
export const crown = ({ x, y, z }, r) => [[x, y + r, z], [x - r, y + r, z], [x + r, y + r, z], [x, y + r, z - r], [x, y + r, z + r]]

// Does the shadow of a tree at (x, y, z), `h` high, fall within `half` metres of a place, seen from
// the sun? All from that place. A low sun throws shadows a long way, so how far off the tree stands
// says little.
export function shades(sun, half, x, y, z, h) {
  const flat = hypot(sun.x, sun.z) || 1e-6, wide = h * 0.2
  if (abs((x * sun.z - z * sun.x) / flat) > half + wide) return false
  const low = y * flat - ((x * sun.x + z * sun.z) / flat) * sun.y
  return low < half + wide && low + h * flat > -half - wide
}

// Poles and towers of a wide area share one mesh, most of which is empty. These boxes tell where in it
// there is something: for each square of `size` metres the middle of a box and half its size.
export function patches(pos, index, size = 32) {
  const found = new Map()
  for (let i = 0; i < index.length; i += 3) {
    const at = index[i] * 3, key = floor(pos[at] / size) * 65536 + floor(pos[at + 2] / size)
    let b = found.get(key)
    if (!b) found.set(key, (b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]))
    for (let j = i; j < i + 3; j++) for (let k = 0; k < 3; k++) {
      const v = pos[index[j] * 3 + k]
      b[k] = min(b[k], v)
      b[k + 3] = max(b[k + 3], v)
    }
  }
  return Float32Array.from([...found.values()].flatMap((b) => [0, 1, 2, 3, 4, 5].map((k) => (k < 3 ? (b[k] + b[k + 3]) / 2 : (b[k] - b[k - 3]) / 2 + 0.05))))
}
// Is any of those boxes within `half` metres of the middle of the picture of a camera without
// perspective? `m`: its matrixWorldInverse. The depth is left out: a shadow can come from far off.
export function touches(boxes, m, half) {
  for (let i = 0; i < boxes.length; i += 6) {
    const x = boxes[i], y = boxes[i + 1], z = boxes[i + 2], a = boxes[i + 3], b = boxes[i + 4], c = boxes[i + 5]
    if (abs(m[0] * x + m[4] * y + m[8] * z + m[12]) < half + abs(m[0]) * a + abs(m[4]) * b + abs(m[8]) * c && abs(m[1] * x + m[5] * y + m[9] * z + m[13]) < half + abs(m[1]) * a + abs(m[5]) * b + abs(m[9]) * c) return true
  }
  return false
}

// Which of many points are close enough to show? They are gone through again only after a move of
// `slack` metres, so each list holds a few that are further off, and never misses one.
export class Nearby {
  constructor(at, slack = 20) {
    this.at = at
    this.slack = slack
    this.x = 0
    this.y = 0
    this.z = 0
    this.reach = -1
    this.n = 0
    this.list = new Uint16Array(at.length / 3)
  }
  // All those within `reach` of the eye, first in `list`, `n` of them. True if the list has changed.
  look(eye, reach) {
    const { at, list, slack } = this
    if (reach <= this.reach && (this.reach === Infinity ? reach === Infinity : hypot(eye.x - this.x, eye.y - this.y, eye.z - this.z) <= slack)) return false
    // In bands, as the view keeps getting a little wider and narrower with the speed.
    this.reach = ceil(reach / 16) * 16
    this.x = eye.x
    this.y = eye.y
    this.z = eye.z
    const far = (this.reach + slack) ** 2
    let n = 0, changed = false
    for (let i = 0, k = 0; k < at.length; i++, k += 3) {
      if ((at[k] - eye.x) ** 2 + (at[k + 1] - eye.y) ** 2 + (at[k + 2] - eye.z) ** 2 > far) continue
      if (list[n] !== i) list[n] = i, changed = true
      n++
    }
    changed ||= n !== this.n
    this.n = n
    return changed
  }
}

// Parts sorted from big to small, as [size (m), corners so far]. How many corners to draw when
// everything smaller than `least` metres would be lost anyway?
export function enough(parts, least) {
  let a = 0, b = parts.length
  while (a < b) {
    const m = (a + b) >> 1
    if (parts[m][0] >= least) a = m + 1
    else b = m
  }
  return a ? parts[a - 1][1] : 0
}

// Things that stay where they are. Every frame a few of them are looked at again.
export class Fixtures {
  // `edge`: from here on (m) a panorama shows it all: see backdrop.js. `fine`: leave out parts
  // smaller than so many pixels.
  constructor(ridges, edge = 0, fine = 1) {
    this.edge = edge
    this.fine = fine
    this.ridges = ridges
    this.list = []
    this.turn = 0
    this.fromX = 1e9
    this.fromY = 0
    this.fromZ = 0
  }
  // `reach`: not drawn beyond this (m). `range(least, d)`: which corners to draw, [first, how many],
  // when nothing smaller than `least` metres shows, d metres away. Left out: all of them.
  // `change(d)`: may swap the shape for a simpler one.
  add(mesh, reach, range, change) {
    const { center, radius } = mesh.boundingSphere || mesh.geometry.boundingSphere
    this.list.push({ mesh, reach, range, change, x: center.x, y: center.y, z: center.z, r: radius, tops: crown(center, radius) })
    return mesh
  }
  // `pixel`: the size of a pixel (m), one metre away.
  update(eye, pixel) {
    const { list, fromX, fromY, fromZ } = this
    const jump = hypot(eye.x - fromX, eye.y - fromY, eye.z - fromZ) > 60
    this.fromX = eye.x
    this.fromY = eye.y
    this.fromZ = eye.z
    for (let k = jump ? list.length : ceil(list.length / 16); k > 0; k--) {
      const f = list[(this.turn = (this.turn + 1) % list.length)], away = max(0, hypot(f.x - eye.x, f.y - eye.y, f.z - eye.z) - f.r)
      f.mesh.visible = away < f.reach && !this.ridges.hide(eye, f.tops)
      if (!f.mesh.visible) continue
      if (this.edge) {
        f.mesh.layers[away < this.edge ? 'enable' : 'disable'](0)
        f.mesh.layers[away + 2 * f.r > 400 ? 'enable' : 'disable'](1)
      }
      f.change?.(away)
      if (!f.range) continue
      const [first, count] = f.range(away * pixel * this.fine, away)
      f.mesh.geometry.setDrawRange(first, count)
      f.mesh.visible = count > 0
    }
  }
}
