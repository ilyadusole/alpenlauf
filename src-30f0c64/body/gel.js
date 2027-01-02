// A dome of gel on the ribs with skin over it, as gravity leaves it. The gel presses outwards, more so lower down because
// of what stands on top of it, and its amount stays the same. The skin pulls together, more so the further it is
// stretched, and thick gel wants to be a dome again.
const { max, min, hypot, cos, sin, atan2, floor, abs, PI } = Math, smooth = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x))
const RINGS = 16, EDGE = 9, ROUND = 32, COUNT = 1 + RINGS * ROUND // the skin goes on for some rings past the edge of the dome
const at = (ring, s) => (ring ? 1 + (ring - 1) * ROUND + ((s + ROUND) % ROUND) : 0), TURN = (2 * PI) / ROUND

/**
 * Where the skin over a dome comes to lie. In metres: `radius` and `height` of the dome, and its middle `x`, `y` on the ribs.
 * `full` is 2 for a round dome, and more for one that is evenly full and steeper at its edge.
 * `out` is how much it looks to the side, `gel` how much the gel keeps its shape and `skin` how tight the skin is. The last
 * two are compared with the weight of the gel. At the outer side the skin is tighter across, by `sides` times as
 * much: it holds the gel in there, which then goes forward. Up and down it gives as everywhere else. `ribs(x, y)` is how far forward the ribs are.
 * Returns a function (x, y, to): how far the skin of that spot on the ribs moves, or false outside of it. Its `tension(x, y)`
 * is how hard the skin pulls there, where 1 is what this skin does when nothing stretches it, times `skin`.
 */
export function settle({ radius, height, x: mx, y: my, out, gel, skin, sides = 0, full = 2, ribs }, tries = 6) {
  const base = new Float64Array(COUNT * 3), dome = new Float64Array(COUNT * 3), hold = new Float64Array(COUNT), l = 1 / hypot(out, 1)
  for (let ring = 0; ring <= RINGS; ring++) for (let s = 0; s < (ring ? ROUND : 1); s++) {
    const i = at(ring, s), k = i * 3, r = ring / EDGE, u = cos(s * TURN), v = sin(s * TURN), h = r < 1 ? height * (1 - r ** full) ** 0.5 : 0
    ;(base[k] = mx + u * r * radius), (base[k + 1] = my + v * r * radius), (base[k + 2] = ribs(base[k], base[k + 1]))
    ;(dome[k] = base[k] + h * out * l), (dome[k + 1] = base[k + 1]), (dome[k + 2] = base[k + 2] + h * l)
    // Past the edge the skin lies on the ribs. In the fold below and at the breastbone it is held; above and towards the
    // arm it gives, so there the dome has no edge.
    const free = max(smooth(-0.2, 0.7, v) * (1 - 0.9 * smooth(0, 0.7, -u)), 0.35 * smooth(0.2, 0.9, u))
    hold[i] = ring < EDGE ? 0 : 400 * (1 - free) + 2.5 * free + 400 * smooth(1.12, RINGS / EDGE, r) ** 2
  }
  const P = dome.slice()
  // How much gel there is under it.
  const amount = () => {
    let all = 0
    const add = (a, b, c) => { all += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]) }
    for (let ring = 0; ring < RINGS; ring++) for (let s = 0; s < ROUND; s++) {
      const a = at(ring, s) * 3, b = at(ring + 1, s) * 3, c = at(ring + 1, s + 1) * 3
      add(a, b, c)
      if (ring) add(a, c, at(ring, s + 1) * 3)
    }
    return all / 6
  }
  // The pull of the skin, outwards from each point and on around.
  const along = new Float64Array(COUNT * 2).fill(1), across = new Float64Array(COUNT).fill(1), first = new Float64Array(ROUND).fill(1)
  const long = (S, i, j) => hypot(S[i * 3] - S[j * 3], S[i * 3 + 1] - S[j * 3 + 1], S[i * 3 + 2] - S[j * 3 + 2])
  const side = Float64Array.from({ length: COUNT }, (_, i) => {
    const ring = i ? 1 + floor((i - 1) / ROUND) : 0, u = i ? cos(((i - 1) % ROUND) * TURN) : 0
    return 1 + sides * smooth(0, 0.9, (u * ring) / EDGE)
  })
  const tight = (i, j) => 0.75 + 0.2 * min(16, (long(P, i, j) / long(base, i, j)) ** 2)
  const stretch = () => {
    for (let s = 0; s < ROUND; s++) first[s] += (tight(0, at(1, s)) - first[s]) * 0.4
    for (let ring = 1; ring <= RINGS; ring++) for (let s = 0; s < ROUND; s++) {
      const i = at(ring, s)
      if (ring < RINGS) along[i] += (tight(i, at(ring + 1, s)) - along[i]) * 0.4
      across[i] += (tight(i, at(ring, s + 1)) - across[i]) * 0.4
    }
  }
  const goal = amount(), top = my + radius, stiff = ((6 * skin + gel) * height) / (radius * radius), G = [0, 0, 0], N = [0, 0, 0]
  let press = 0, sum = 0, over = 0, here = 0 // `over` and `sum` are how much skin pulls sideways, and the other ways
  const pull = (j, w) => {
    const more = (w * (side[here] + side[j])) / 2
    ;(sum += w), (over += more), (G[0] += more * (P[j * 3] - base[j * 3]))
    for (let c = 1; c < 3; c++) G[c] += w * (P[j * 3 + c] - base[j * 3 + c])
  }
  for (let step = 0; step < 280; step++) {
    if (step % 10 === 5) stretch()
    for (let ring = 0; ring < RINGS; ring++) for (let s = 0; s < (ring ? ROUND : 1); s++) {
      const i = at(ring, s), k = i * 3, size = ring ? (ring * TURN) / EDGE ** 2 : PI / 4 / EDGE ** 2
      G[0] = G[1] = G[2] = N[0] = N[1] = N[2] = sum = over = 0
      here = i
      if (!ring) {
        for (let t = 0; t < ROUND; t++) pull(at(1, t), 0.5 * TURN * first[t])
        // It faces the way of the ring around it, and has a quarter of the skin in there.
        for (let t = 0; t < ROUND; t++) {
          const a = at(1, t) * 3, b = at(1, t + 1) * 3, ax = P[a] - P[k], ay = P[a + 1] - P[k + 1], az = P[a + 2] - P[k + 2], bx = P[b] - P[k], by = P[b + 1] - P[k + 1], bz = P[b + 2] - P[k + 2]
          ;(N[0] += (ay * bz - az * by) / 8), (N[1] += (az * bx - ax * bz) / 8), (N[2] += (ax * by - ay * bx) / 8)
        }
      } else {
        const inner = at(ring - 1, s), outer = at(ring + 1, s), left = at(ring, s + 1), right = at(ring, s - 1), e = outer * 3, f = inner * 3, g = left * 3, h = right * 3
        pull(inner, (ring - 0.5) * TURN * (ring > 1 ? along[inner] : first[s]))
        pull(outer, (ring + 0.5) * TURN * along[i])
        pull(left, across[i] / (ring * TURN))
        pull(right, across[right] / (ring * TURN))
        const ax = P[e] - P[f], ay = P[e + 1] - P[f + 1], az = P[e + 2] - P[f + 2], bx = P[g] - P[h], by = P[g + 1] - P[h + 1], bz = P[g + 2] - P[h + 2]
        ;(N[0] = (ay * bz - az * by) / 4), (N[1] = (az * bx - ax * bz) / 4), (N[2] = (ax * by - ay * bx) / 4)
      }
      // Where the pull of the skin, the pressure and the gel are in balance.
      const loose = hold[i] ? 0 : gel * size, p = ring < EDGE ? press + max(0, top - P[k + 1]) : 0
      for (let c = 0; c < 3; c++) P[k + c] += (base[k + c] + (skin * G[c] + N[c] * p + (dome[k + c] - base[k + c]) * loose) / (skin * ((c ? sum : over) + hold[i] * size) + loose) - P[k + c]) * 1.2
      // It rests on the ribs and does not go into them.
      if (ring < EDGE) P[k + 2] = max(P[k + 2], ribs(P[k], P[k + 1]) + 0.0005)
    }
    press += (1 - amount() / goal) * stiff * 0.5
  }
  const move = P.map((v, i) => v - base[i])
  // The pull at each point, as the mean of all around it.
  const pulled = new Float64Array(COUNT)
  for (let s = 0; s < ROUND; s++) pulled[0] += first[s] / ROUND
  for (let ring = 1; ring <= RINGS; ring++) for (let s = 0; s < ROUND; s++) {
    const i = at(ring, s), inner = ring > 1 ? along[at(ring - 1, s)] : first[s]
    pulled[i] = ((ring < RINGS ? (inner + along[i]) / 2 : inner) + (across[i] + across[at(ring, s - 1)]) / 2) / 2
    pulled[i] *= (3 + side[i]) / 4
  }
  // The value of a spot on the ribs, from the four points around it. `of` has `by` numbers for each point.
  const spot = (x, y, of, by, to) => {
    const u = (x - mx) / radius, v = (y - my) / radius, r = hypot(u, v) * EDGE
    if (r >= RINGS) return false
    const ring = floor(r), f = r - ring, a = (atan2(v, u) / TURN + ROUND) % ROUND, s = floor(a), g = a - s
    const i = at(ring, s) * by, j = at(ring, s + 1) * by, m = at(ring + 1, s) * by, n = at(ring + 1, s + 1) * by
    for (let c = 0; c < by; c++) to[c] = (of[i + c] * (1 - g) + of[j + c] * g) * (1 - f) + (of[m + c] * (1 - g) + of[n + c] * g) * f
    return true
  }
  const find = (x, y, to) => spot(x, y, move, 3, to), one = [0]
  // Skin that is too loose for what it holds would never come to rest.
  if (tries && !(abs(amount() / goal - 1) < 0.02)) return settle({ radius, height, x: mx, y: my, out, gel, skin: skin * 1.4, sides, full, ribs }, tries - 1)
  return Object.assign(find, { P, tension: (x, y) => (spot(x, y, pulled, 1, one) ? (skin * one[0]) / 0.95 : skin) })
}
