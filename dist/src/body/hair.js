// Hair, combed around each head and back, and the lashes. The hair closest to the skull is painted on the skin
// mesh (paint.js). On it lie narrow cards, each a lock of strands with frayed ends, and hair that falls or is
// tied also has a solid body under its cards. Cards and strands are drawn without textures.
import * as T from 'three'

const { PI, sin, cos, max, min, abs, atan2, hypot, floor, round } = Math
const mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x))

/** How far the upper lid is above the middle of the eye, and how far it goes down to shut it. */
export const LID = 0.0046, LID_DOWN = 0.0102
export const STYLES = ['none', 'short', 'bob', 'long', 'ponytail', 'bun']

// Where strands on the skull run to or from, on the average head: the crown, the ears, or the knot.
const SKULL = [0, 1.575, 0.048], unit = (v) => {
  const l = 1 / (Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1)
  return [v[0] * l, v[1] * l, v[2] * l]
}
export const COMB = { short: unit([0.22, 0.9, -0.36]), parted: unit([1, -0.25, -0.2]), tied: unit([0, 0.3, -0.95]) }
export const combing = (style) => (style === 'bob' || style === 'long' ? 'parted' : style === 'ponytail' || style === 'bun' ? 'tied' : 'short')
// The hairline: across the forehead, down before the ears, around them and down to the neck.
export const scalp = (x, y, z) => {
  const t = atan2(x, z - 0.03)
  return y - 1.608 + 0.004 * Math.exp(-((t / 0.35) ** 2)) + 0.056 * smooth(0.4, 1.36, t) - 0.02 * Math.exp(-(((t - 1.62) / 0.2) ** 2)) + 0.05 * smooth(1.7, 2.2, t)
}

const RINGS = 24, RAYS = 48, REACH = 2.6, kits = new WeakMap()
// What is the same for every head: which points of the mesh lie in which direction from the middle of the
// skull, and where on the edge of the lid each lash grows.
function once(kit) {
  if (kits.has(kit)) return kits.get(kit)
  const R = kit.rest.array, points = [], cells = []
  for (let i = 0; i < kit.count; i++) {
    const [x, y, z] = [R[i * 3], R[i * 3 + 1], R[i * 3 + 2]], d = [x - SKULL[0], y - SKULL[1], z - SKULL[2]], l = hypot(...d)
    if (kit.eye[i] || kit.part[i] || y < 1.47 || l < 0.065 || (abs(x) > 0.076 && y > 1.5 && y < 1.607)) continue
    points.push([i, d.map((v) => v / l)])
  }
  const Q = Float64Array.from(points.flatMap(([, q]) => q))
  for (let a = 0; a <= RINGS; a++) for (let b = 0; b < RAYS; b++) {
    const t = (a / RINGS) * REACH, p = (b / RAYS) * 2 * PI, d = [sin(t) * sin(p), cos(t), sin(t) * cos(p)]
    // The four nearest.
    const near = [[0, 9], [0, 9], [0, 9], [0, 9]]
    let worst = 9
    for (let j = 0, m = 0; j < points.length; j++, m += 3) {
      const x = Q[m] - d[0], y = Q[m + 1] - d[1], z = Q[m + 2] - d[2], r = x * x + y * y + z * z
      if (r >= worst) continue
      let k = 3
      for (; k && near[k - 1][1] > r; k--) near[k] = near[k - 1]
      near[k] = [points[j][0], r]
      worst = near[3][1]
    }
    const best = near.map(([i, r]) => [i, 1 / (r + 0.0004)])
    const sum = best.reduce((s, [, w]) => s + w, 0)
    cells.push(best.map(([i, w]) => [i, w / sum]))
  }
  const T = kit.lods[0].array, near = [], lashes = []
  for (let i = 0; i < T.length; i += 3) if ([0, 1, 2].every((k) => hypot(abs(R[T[i + k] * 3]) - 0.03, R[T[i + k] * 3 + 1] - 1.552) < 0.03 && R[T[i + k] * 3 + 2] > 0.09)) near.push(i)
  for (const side of [1, -1]) for (let k = 0; k < 44; k++) {
    // Along the upper lid, of which the middle is drawn on the eye, see paint.js.
    const a = mix(0.05, 0.86, k / 43) * PI, dx = cos(a) * 0.0122, x = side * (0.0299 + dx), y = min(1.552 + sin(a) * 0.0049, 1.5526 + LID - 9 * dx * dx)
    let best = null
    for (const i of near) {
      const [p, q, r] = [0, 1, 2].map((k) => T[i + k] * 3), d = (R[q + 1] - R[r + 1]) * (R[p] - R[r]) + (R[r] - R[q]) * (R[p + 1] - R[r + 1])
      const u = ((R[q + 1] - R[r + 1]) * (x - R[r]) + (R[r] - R[q]) * (y - R[r + 1])) / d, v = ((R[r + 1] - R[p + 1]) * (x - R[r]) + (R[p] - R[r]) * (y - R[r + 1])) / d, w = 1 - u - v, z = u * R[p + 2] + v * R[q + 2] + w * R[r + 2]
      if (u >= 0 && v >= 0 && w >= 0 && (!best || z > best.z)) best = { z, on: [[p, u], [q, v], [r, w]], fan: side * cos(a), up: sin(a) }
    }
    if (best) lashes.push(best)
  }
  const made = { cells, lashes }
  kits.set(kit, made)
  return made
}

const TURNS = 72, STEP = 0.012 // the outline of head and back: every 5 degrees, every 12 mm

export function hair(body, style, male) {
  if (!STYLES.includes(style)) throw new Error(`No hair style "${style}". Choose from ${STYLES.join(', ')}`)
  const { kit } = body, R = kit.rest.array, P = body.mesh.geometry.attributes.position.array
  const head = body.joints[kit.boneAt.Head], neck = body.joints[kit.boneAt.Neck], rest = kit.joints[kit.boneAt.Head]
  let top = 0, crown = 0
  for (let i = 1; i < kit.count * 3; i += 3) (top = max(top, R[i])), (crown = max(crown, body.shapeAt[i]))
  // Heights and depths on the average head, carried over to this one.
  const size = (crown - head.y) / (top - rest.y), Y = (y) => head.y + (y - rest.y) * size, mid = head.z + (0.03 - rest.z) * size

  // How far out the head, neck and back reach, by direction and height.
  const low = neck.y - 0.42, rows = Math.ceil((crown - low) / STEP) + 2, out = new Float32Array(rows * TURNS)
  for (let i = 0; i < kit.count; i++) {
    if (kit.part[i] || kit.eye[i] || P[i * 3 + 1] < low) continue
    const x = P[i * 3], z = P[i * 3 + 2] - mid, r = hypot(x, z), h = round((P[i * 3 + 1] - low) / STEP), a = round((atan2(x, z) / (2 * PI)) * TURNS)
    for (let j = max(0, h - 1); j <= min(rows - 1, h + 1); j++) for (let b = a - 1; b <= a + 1; b++) {
      const k = j * TURNS + ((b + TURNS) % TURNS)
      out[k] = max(out[k], r)
    }
  }
  const reach = (turn, y) => {
    const h = min(rows - 1, max(0, round((y - low) / STEP))), t = (((turn / (2 * PI)) * TURNS) % TURNS + TURNS) % TURNS, a = floor(t)
    return mix(out[h * TURNS + (a % TURNS)], out[h * TURNS + ((a + 1) % TURNS)], t - a)
  }

  // The same from the middle of the skull, for hair that lies on it.
  const { cells, lashes } = once(kit), C = [0, Y(SKULL[1]), head.z + (SKULL[2] - rest.z) * size]
  const far = (from, c) => cells.map((cell) => cell.reduce((s, [i, w]) => s + w * hypot(from[i * 3] - c[0], from[i * 3 + 1] - c[1], from[i * 3 + 2] - c[2]), 0))
  const here = far(P, C), usual = far(R, SKULL)
  const rad = (map, d) => {
    const a = min(RINGS - 0.001, (Math.acos(max(-1, min(1, d[1]))) / REACH) * RINGS), b = ((atan2(d[0], d[2]) / (2 * PI) + 1) % 1) * RAYS, i = floor(a), j = floor(b) % RAYS, s = a - i, t = b - floor(b), k = (j + 1) % RAYS
    return mix(mix(map[i * RAYS + j], map[i * RAYS + k], t), mix(map[(i + 1) * RAYS + j], map[(i + 1) * RAYS + k], t), s)
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const on = (d, h) => {
    const r = rad(here, d) + h
    return [C[0] + d[0] * r, C[1] + d[1] * r, C[2] + d[2] * r]
  }
  // From one direction to another, the shortest way over the skull.
  const over = (a, b, t) => {
    const w = Math.acos(max(-1, min(1, dot(a, b)))) || 1e-6, p = sin((1 - t) * w) / sin(w), q = sin(t * w) / sin(w)
    return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q]
  }
  let seed = 7 // the same every time, so that hair does not jump while a slider moves
  const chance = () => ((seed = (seed * 16807) % 2147483647), seed / 2147483647)

  const position = [], colour = [], index = [], skin = [], weight = [], flow = [], lock = [], normals = []
  // The hair hangs in pieces, in `across` columns and `down` rows, each of them a spring (soft.js). Near the head
  // they turn with the head; what lies on the back moves with the back. The first holds the roots.
  const spring = { a: kit.boneAt.Head, b: kit.boneAt.Spine2 }, pieces = [{ ...spring, t: 0, fixed: true, at: head.clone() }]
  let across = 1, down = 1
  const hangs = (columns, rows, length, at) => {
    ;(across = columns), (down = rows)
    for (let c = 0; c < columns; c++) for (let r = 1; r <= rows; r++) {
      const p = at(c / max(1, columns - 1), r / rows)
      // Hair swings like a pendulum: the lower, the slower. It hardly gets longer.
      pieces.push({ ...spring, t: smooth(neck.y + 0.03, neck.y - 0.14, p.at.y), beat: Math.sqrt(9.8 / ((length * r) / rows) + 12) / (2 * PI), give: 1, stiff: 4, ...p, above: r === 1 ? 0 : pieces.length - 1, root: at(c / max(1, columns - 1), 0).at })
    }
  }
  // `strand` says where across the hair a point is, counted in strands, and how far along; `edge` goes from -1 to 1
  // over a card, and is 2 on what is solid.
  const put = (x, y, z, shade, u = 0, v = 0, along = [0, -1, 0], strand = [0, 0, 0, 2], normal = null) => {
    position.push(x, y, z)
    colour.push(shade, shade, shade)
    flow.push(along[0], along[1], along[2])
    lock.push(strand[0], strand[1], strand[2], strand[3])
    if (normal) normals.push([position.length - 3, normal])
    if (pieces.length === 1) {
      skin.push(0, 0, 0, 0)
      weight.push(255, 0, 0, 0)
      return position.length / 3 - 1
    }
    const c = min(across - 1, floor(u * (across - 1))), r = min(down - 1, floor(v * down)), s = u * (across - 1) - c, t = v * down - r
    const share = [(1 - s) * (1 - t), (1 - s) * t, s * (1 - t), s * t].map((k) => round(k * 255)), piece = (c, r) => (r ? 1 + min(across - 1, c) * down + r - 1 : 0)
    share[share.indexOf(max(...share))] += 255 - share.reduce((a, b) => a + b)
    skin.push(piece(c, r), piece(c, r + 1), piece(c + 1, r), piece(c + 1, r + 1))
    weight.push(...share)
    return position.length / 3 - 1
  }
  // A card: `at(t, s)` gives a point at t (0 to 1) along it and s (-1 to 1) across, the way out, and its place in the swing.
  const card = (n, strands, shade, at) => {
    const first = position.length / 3, own = chance() * 100
    const spots = [-1, 1].map((s) => Array.from({ length: n + 1 }, (_, k) => at(k / n, s)))
    for (let k = 0; k <= n; k++) for (const s of [-1, 1]) {
      const line = spots[s < 0 ? 0 : 1], t = k / n, [p, out, u = 0, v = 0] = line[k], a = line[max(0, k - 1)][0], b = line[min(n, k + 1)][0]
      put(p[0], p[1], p[2], shade, u, v, unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), [((s + 1) / 2) * strands, t, own, s], out)
    }
    for (let k = first; k < first + n * 2; k += 2) index.push(k, k + 1, k + 3, k, k + 3, k + 2)
  }
  // Cards on the skull: from places all over it, `run(d)` says how far along the combing (in metres), how wide and how high.
  const comb = COMB[combing(style)], lay = (count, run) => {
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count, a = i * 2.39996 + chance() * 0.3, l = Math.sqrt(1 - y * y), d = [l * sin(a), y, l * cos(a)], r = rad(usual, d), x = d[0] * r
      const inside = scalp(abs(x), SKULL[1] + y * r, SKULL[2] + d[2] * r), c = dot(d, comb)
      if (y < -0.75 || inside < 0.002 || c > 0.985) continue
      const { length, width, base, lift, to } = run(d, inside), t = unit([comb[0] - d[0] * c, comb[1] - d[1] * c, comb[2] - d[2] * c]).map((v) => v * to), side = cross(d, t), turn = length / r
      card(3, width / 0.0004, 0.8 + 0.35 * chance(), (k, s) => {
        const c = cos(turn * k), q = sin(turn * k), w = (s * width) / 2 / r
        const p = unit([d[0] * c + t[0] * q + side[0] * w, d[1] * c + t[1] * q + side[1] * w, d[2] * c + t[2] * q + side[2] * w])
        return [on(p, base + lift * k * (1.6 - 0.6 * k)), p]
      })
    }
  }
  const strands = (t) => 0.5 + 0.5 * sin(t * 41 + 1.7 * sin(t * 13)) * cos(t * 17)

  let outer = 0
  const loose = [] // cards come last, so that people far away can do without
  if (style === 'bob' || style === 'long') {
    const n = 64, m = style === 'bob' ? 16 : 26, from = Y(1.612), to = style === 'bob' ? Y(1.452) : neck.y - 0.17, side = 0.98, grid = [[], []], K = 9
    // Each lock hangs from the widest part of the head above it, and lies on whatever is below.
    const hang = [], end = [], turn = (i) => mix(side, 2 * PI - side, i / n)
    for (let i = 0; i <= n; i++) {
      const t = turn(i), back = smooth(1.7, 2.6, min(t, 2 * PI - t)), line = []
      let wide = 0, low = from
      // It ends where it would have to go into the shoulder.
      for (let y = from; y > to; y -= STEP / 2) {
        if (y > Y(1.52)) wide = max(wide, reach(t, y))
        if (reach(t, y) + 0.012 > wide + 0.022 + back * 0.08) break
        low = y
      }
      end.push(max(to, low + 0.004))
      wide = 0
      for (let j = 0; j <= m; j++) {
        const y = mix(from, end[i], j / m), body = reach(t, y)
        if (y > Y(1.52)) wide = max(wide, body)
        const free = wide + 0.004 + 0.005 * smooth(0, 0.14, min(i, n - i) / n) - (style === 'bob' ? 0.016 : 0.03) * smooth(0.35, 1, j / m)
        line.push(min(max(free, body + 0.01), wide + 0.022 + back * 0.08))
      }
      hang.push(line)
    }
    for (let k = 0; k < 6; k++) {
      const was = [...end]
      for (let i = 0; i <= n; i++) end[i] = max(was[i], (was[i] * 2 + was[max(0, i - 1)] + was[min(n, i + 1)]) / 4)
    }
    for (let k = 0; k < 5; k++) {
      const was = hang.map((l) => [...l])
      for (let i = 0; i <= n; i++) for (let j = 1; j <= m; j++) hang[i][j] = (was[i][j] * 2 + was[max(0, i - 1)][j] + was[min(n, i + 1)][j] + was[i][j - 1] + was[i][min(m, j + 1)]) / 6
    }
    hangs(7, style === 'bob' ? 2 : 4, from - to, (u, v) => {
      const i = round(u * n), j = round(v * m), t = turn(i), r = hang[i][j], y = mix(from, end[i], v)
      return { at: new T.Vector3(sin(t) * r, y, mid + cos(t) * r), out: [sin(t), 0, cos(t)], room: max(0.002, (r - reach(t, y) - 0.012) * 0.6), damp: 0.3, most: 0.015 + 0.055 * v }
    })
    // The way of each lock: from the parting over the skull, K steps, and then down. A point on it, and how far down it hangs.
    const way = Array.from({ length: n + 1 }, (_, i) => {
      const t = turn(i), one = min(t, 2 * PI - t), x = t < PI ? 1 : -1, tilt = mix(0.4, 2.15, ((one - side) / (PI - side)) ** 0.8), root = unit([x * 0.02 * (1 - smooth(2.7, PI, one)), sin(tilt), cos(tilt)])
      const r = hang[i][0], first = [sin(t) * r - C[0], from - C[1], mid + cos(t) * r - C[2]], d = unit(first), more = hypot(...first) - rad(here, d)
      const line = Array.from({ length: K }, (_, k) => {
        const q = k / K, p = over(root, d, q)
        return [...on(p, mix(0.001 + 0.008 * smooth(0, 0.35, q) * (0.3 + 0.7 * smooth(0, 0.14, min(i, n - i) / n)), more, q ** 2)), 0]
      })
      for (let j = 0; j <= m; j++) {
        const v = j / m, y = mix(from, end[i], v)
        line.push([sin(t) * hang[i][j], y, mid + cos(t) * hang[i][j], v])
      }
      return line
    })
    const rows = K + m, spot = (u, w, h) => {
      const i = min(n - 1e-4, max(0, u * n)), j = min(rows - 1e-4, max(0, w * rows)), a = floor(i), b = floor(j), s = i - a, t = j - b
      const p = [0, 1, 2, 3].map((k) => mix(mix(way[a][b][k], way[a + 1][b][k], s), mix(way[a][b + 1][k], way[a + 1][b + 1][k], s), t)), low = smooth(K / rows, 0.8, w), out = unit([p[0] - C[0], (p[1] - C[1]) * (1 - low), p[2] - mix(C[2], mid, low)])
      return [[p[0] + out[0] * h, p[1] + out[1] * h, p[2] + out[2] * h], out, u, p[3]]
    }
    for (const inside of [0, 1]) for (let i = 0; i <= n; i++) for (let j = 0; j <= rows; j++) {
      const v = max(0, j - K) / m, s = strands(turn(i)), tip = smooth(0.75, 1, v), edge = smooth(0, 0.09, min(i, n - i) / n), [p, out] = spot(i / n, j / rows, (s - 0.5) * 0.004 * smooth(0.1, 0.5, j / rows) - (1 - edge) * 0.004 * smooth(0.2, 0.5, j / rows) - inside * mix(0.004, 0.02, edge * (1 - tip * 0.7)) * smooth(0.3, 0.6, j / rows) - inside * 0.001 - tip * 0.006)
      p[1] += (1 - edge) * tip * 0.035 - s * 0.007 * tip
      const a = way[i][max(0, j - 1)], b = way[i][min(rows, j + 1)]
      grid[inside].push(put(...p, inside ? 0.4 : 0.92, i / n, v, unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), [(i / n) * 1150, j / rows, inside, 2]))
    }
    outer = grid[0].length
    const at = (g, i, j) => grid[g][i * (rows + 1) + j], quad = (a, b, c, d) => index.push(a, b, c, a, c, d)
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      quad(at(0, i, j), at(0, i, j + 1), at(0, i + 1, j + 1), at(0, i + 1, j))
      quad(at(1, i, j), at(1, i + 1, j), at(1, i + 1, j + 1), at(1, i, j + 1))
    }
    for (let j = 0; j < rows; j++) {
      quad(at(0, 0, j), at(1, 0, j), at(1, 0, j + 1), at(0, 0, j + 1))
      quad(at(0, n, j), at(0, n, j + 1), at(1, n, j + 1), at(1, n, j))
    }
    for (let i = 0; i < n; i++) quad(at(0, i, rows), at(1, i, rows), at(1, i + 1, rows), at(0, i + 1, rows))
    loose.push(() => {
      for (let i = 0; i < 170; i++) {
        // More of them where the hair ends at the face.
        const u = i < 44 ? (i % 2 ? 0.985 - 0.09 * chance() ** 2 : 0.015 + 0.09 * chance() ** 2) : chance(), w0 = i % 3 ? 0.02 + 0.5 * chance() : 0.004, w1 = min(1, w0 + 0.35 + 0.5 * chance()), wide = 0.011 + 0.011 * chance(), h = 0.0012 + 0.0035 * chance(), drop = w1 > 0.97 ? 0.012 * chance() : 0
        card(9, 34, 0.78 + 0.4 * chance(), (t, s) => {
          const q = spot(u + s * wide * (1 - 0.5 * t), mix(w0, w1, t), mix(h * 0.3, h, smooth(0, 0.25, t)))
          q[0][1] -= drop * smooth(0.8, 1, t)
          return q
        })
      }
    })
  } else if (style === 'ponytail' || style === 'bun') {
    // Tied high on the back of the head: a knot, and for a ponytail the hair that falls from it.
    const y = Y(1.605), back = mid - reach(PI, y), tail = style === 'ponytail', path = []
    // It starts inside the head, and further down lies on the neck and back.
    const lie = (y, z, v) => min(z, mid - reach(PI, y) - mix(-0.02, 0.022, smooth(0, 0.2, v)))
    if (tail) for (let k = 0; k <= 22; k++) {
      const v = k / 22, down = v * v * 0.1 + v * 0.27, py = y + 0.02 * sin(min(1, v * 4) * PI) - down
      path.push([py, lie(py, back + 0.02 - 0.065 * sin(min(1, v * 2.4) * PI * 0.5) + v * 0.03, v), (0.017 + 0.016 * sin(min(1, v * 1.7) * PI * 0.62)) * (1 - 0.75 * smooth(0.7, 1, v))])
    }
    else for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * PI
      path.push([y + 0.008, back + 0.012 - (1 - cos(a)) * 0.029, max(0.0005, sin(a) * 0.037)])
    }
    if (tail) hangs(1, 6, path[0][0] - path.at(-1)[0], (_, v) => {
      const [py, pz] = path[round(v * 22)]
      return { at: new T.Vector3(0, py, pz), out: [0, 0, -1], room: max(0.004, mid - reach(PI, py) - 0.02 - pz), damp: 0.16, most: 0.02 + 0.15 * v }
    })
    const n = 18, rings = path.map(([py, pz, r], k) => {
      const a = path[max(0, k - 1)], b = path[min(path.length - 1, k + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, ny = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l
      return Array.from({ length: n }, (_, i) => {
        const t = (i / n) * 2 * PI, s = strands(t + (tail ? 0 : k * 0.35)), q = r * (0.94 + 0.12 * s)
        // The strands of a knot are wound around it.
        const along = tail ? [0, (b[0] - a[0]) / l, (b[1] - a[1]) / l] : unit([-sin(t), cos(t) * ny, cos(t) * nz + 0.2])
        return put(cos(t) * q * (tail ? 1.15 : 1), py + sin(t) * q * ny, pz + sin(t) * q * nz, 0.9, 0, tail ? k / 22 : 0, along, tail ? [(i / n) * 260, k / 22, 3, 2] : [k * 14 + 5 * sin(t), i / n * 0.7, 3, 2])
      })
    })
    for (let k = 1; k < rings.length; k++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      index.push(rings[k - 1][i], rings[k][j], rings[k - 1][j], rings[k - 1][i], rings[k][i], rings[k][j])
    }
    loose.push(() => {
      // Combed back to the knot, and close to the head.
      lay(620, (d) => ({ length: min(0.085, Math.acos(dot(d, comb)) * 0.09), width: 0.012 + 0.006 * chance(), base: -0.0005, lift: 0.0012 + 0.0022 * chance(), to: 1 }))
      const spot = (a, v, h) => {
        const k = min(path.length - 1.001, v * (path.length - 1)), i = floor(k), t = k - i, [py, pz, r] = [0, 1, 2].map((c) => mix(path[i][c], path[i + 1][c], t)), p = path[i], q = path[i + 1], l = hypot(q[0] - p[0], q[1] - p[1]) || 1, ny = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l
        return [[cos(a) * (r * h) * (tail ? 1.15 : 1), py + sin(a) * r * h * ny, pz + sin(a) * r * h * nz], unit([cos(a), sin(a) * ny, sin(a) * nz]), 0, tail ? v : 0]
      }
      for (let i = 0; i < (tail ? 46 : 26); i++) {
        const a = chance() * 2 * PI, h = 1.02 + 0.14 * chance(), v = tail ? 0.05 + 0.5 * chance() : 0.2 + 0.6 * chance()
        if (tail) card(9, 30, 0.78 + 0.4 * chance(), (t, s) => spot(a + s * 0.35, mix(v, min(1, v + 0.55), t), h + 0.1 * t))
        else card(6, 24, 0.78 + 0.4 * chance(), (t, s) => spot(a + t * 1.9, min(0.97, max(0.03, v + s * 0.07 + (t - 0.5) * 0.15)), h - 0.03))
      }
    })
  }
  if (style === 'short') loose.push(() => lay(1900, (d, inside) => {
    // Longer on top, short at the sides; at the hairline it only just comes over it.
    const top = smooth(0.25, 0.75, d[1])
    // There the locks are fine, and start on the skin instead of under it.
    const edge = 1 - smooth(0.006, 0.03, inside)
    return { length: min(mix(0.013, 0.036, top) * (0.75 + 0.5 * chance()), 0.007 + 0.009 * chance() + inside * 0.9), width: mix(mix(0.007, 0.01, top), 0.0026, edge), base: mix(-0.0015, 0.0002, edge), lift: mix(0.0015, 0.0065, top) * (0.4 + chance()), to: -1 }
  }))

  // Lashes: thin and curved, from the edge of the upper lid, which they follow down when it shuts.
  const lids = []
  for (const { on, fan, up } of lashes) {
    lids.push({ first: position.length / 3, on })
    const p = [0, 1, 2].map((c) => on.reduce((s, [i, w]) => s + w * P[i + c], 0)), l = (male ? 0.0048 : 0.0074) * (0.8 + 0.3 * chance()) * (0.75 + 0.25 * up), x = (fan + 0.25 * Math.sign(p[0])) * 0.55 + (chance() - 0.5) * 0.25, first = position.length / 3
    for (let k = 0; k <= 3; k++) for (const s of [-1, 1]) {
      const t = k / 3
      put(p[0] + x * l * t + s * 0.0002 * (1 - 0.8 * t), p[1] + l * (0.62 * t * t - 0.02 * t), p[2] - 0.0004 + l * (1.05 * t - 0.2 * t * t), 0.3, 0, 0, [0, 0.5, 0.8], [up * LID_DOWN, 0, 0, 3], [0, 0.4, 0.9])
    }
    for (let k = first; k < first + 6; k += 2) index.push(k, k + 1, k + 3, k, k + 3, k + 2)
  }
  const solid = index.length
  for (const f of loose) f()
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
  g.setAttribute('skinIndex', new T.Uint8BufferAttribute(skin, 4))
  g.setAttribute('skinWeight', new T.Uint8BufferAttribute(weight, 4, true))
  g.setAttribute('aFlow', new T.Float32BufferAttribute(flow, 3))
  g.setAttribute('aLock', new T.Float32BufferAttribute(lock, 4))
  g.setIndex(index)
  g.computeVertexNormals()
  for (const [i, n] of normals) g.attributes.normal.array.set(n, i)
  Object.assign(g.userData, { pieces, outer, solid, lashes: lids })
  return g
}

// Light on hair. Each strand is a thin cylinder, so highlights run across the hair: one the colour of the light, and
// below it a wider one that went through the hair and has its colour. Used here and for the hair painted on the skin.
export const STRANDS = `
float dice(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// Noise that is fine across the hair and long along it.
float strand(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + vec2(1, 1)), f.x), f.y);
}
vec2 comb(vec3 along, vec3 n, vec3 view, vec3 light, float shift) {
  vec3 h = normalize(light + view), a = normalize(along + n * (0.05 + shift)), b = normalize(along - n * (0.17 - shift));
  float ha = dot(a, h), hb = dot(b, h);
  return vec2(pow(max(0.0, 1.0 - ha * ha), 70.0), pow(max(0.0, 1.0 - hb * hb), 11.0)) * clamp(dot(n, light) * 1.4 + 0.2, 0.0, 1.0);
}
void onHair(vec3 along, vec3 n, vec3 view, vec3 light, vec3 bright, vec3 tone, float shift, out vec3 soft, out vec3 shiny) {
  float across = dot(along, light);
  vec2 s = comb(along, n, view, light, shift);
  soft = bright * tone * 0.3183 * clamp(dot(n, light) * 0.75 + 0.25, 0.0, 1.0) * mix(1.0, sqrt(max(0.0, 1.0 - across * across)), 0.6);
  shiny = bright * (s.x * (0.012 + 0.05 * tone) + s.y * 0.1 * sqrt(tone) * (0.35 + tone));
}`

export function hairMaterial() {
  const material = new T.MeshPhysicalMaterial({ roughness: 0.6, specularIntensity: 0.4, vertexColors: true, side: T.DoubleSide, alphaTest: 0.42, alphaToCoverage: true,
    // The canvas stays opaque where only part of a pixel is hair.
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor })
  material.userData.uLid = { value: 0 }
  material.onBeforeCompile = (s) => {
    s.uniforms.uLid = material.userData.uLid
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif (aLock.w > 2.5) transformed.y -= uLid * aLock.x;').replace('#include <common>', '#include <common>\nuniform float uLid;\nattribute vec3 aFlow;\nattribute vec4 aLock;\nvarying vec3 vFlow;\nvarying vec4 vLock;')
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
vLock = aLock;
vFlow = aFlow;
#ifdef USE_SKINNING
vFlow = (skinMatrix * vec4(vFlow, 0.0)).xyz;
#endif
vFlow = (modelViewMatrix * vec4(vFlow, 0.0)).xyz;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vFlow;
varying vec4 vLock;
float shift = 0.0;
${STRANDS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float fine = strand(vec2(vLock.x, vLock.y * 6.0 + vLock.z)), some = strand(vec2(vLock.x * 0.27, vLock.y * 4.0 + vLock.z)), wide = strand(vec2(vLock.x * 0.045, vLock.y * 2.0 + vLock.z)), many = fwidth(vLock.x);
  // Strands too fine for the screen blend together.
  fine = mix(fine, 0.5, smoothstep(1.1, 2.8, many));
  some = mix(some, 0.5, smoothstep(4.0, 9.0, many));
  shift = (fine - 0.5) * 0.16 + (some - 0.5) * 0.12 + (wide - 0.5) * 0.12 + (vLock.w < 1.5 ? 0.14 * (dice(vec2(vLock.z, 1.0)) - 0.5) : 0.0);
  diffuseColor.rgb *= (0.5 + 0.45 * fine + 0.35 * some + 0.3 * wide) * mix(0.78, 1.12, vLock.y);
  // Strands end one by one. A card also has gaps, more towards its sides.
  float ends = smoothstep(-0.3, 0.0, vLock.y - 0.88 - 0.12 * fine) * 0.7;
  diffuseColor.a = vLock.w > 1.5 ? 1.0 - smoothstep(0.0, 0.02, vLock.y - 0.93 - 0.07 * (0.5 * fine + 0.5 * some)) : 0.5 * fine + 0.45 * some + 0.55 * (1.0 - vLock.w * vLock.w) - 0.22 - ends - 0.75 * smoothstep(0.4, 0.0, vLock.y + 0.25 * (some - 0.5));
}`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vLock.w < 1.5) normal = normalize(vNormal);')
      .replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace(DIRECT[0], '').replace(DIRECT[1], `
	vec3 soft, shiny;
	onHair(normalize(vFlow), geometryNormal, geometryViewDir, directLight.direction, directLight.color, material.diffuseColor, shift, soft, shiny);
	reflectedLight.directDiffuse += soft;
	reflectedLight.directSpecular += shiny;`))
  }
  material.customProgramCacheKey = () => 'hair'
  return material
}
// The two lines of three.js that light a surface directly.
export const DIRECT = ['reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );']
