// How high the underwear stands on the skin, for clothes that go over it.
const { min, max } = Math
const GAP = 0.0012, CORD = 0.0046 // over cloth, and how thick the cord along its edges is, in metres

/** For each point of the skin, in metres. `g` is the geometry of the underwear, `ways` where its strings run, P and N the skin that it was made on. */
export function beneath(kit, g, ways, P, N) {
  const { made, fitted, runs = {} } = g.userData, { count, half, middle, near, rounds } = kit, high = new Float32Array(P.length / 3), left = count - half
  const on = (x, y, z, by, more) => {
    for (const [v, s] of by) (x -= P[v * 3] * s), (y -= P[v * 3 + 1] * s), (z -= P[v * 3 + 2] * s)
    for (const [v, s] of by) if (s > 0.15) high[v] = max(high[v], min(0.045, x * N[v * 3] + y * N[v * 3 + 1] + z * N[v * 3 + 2] + more))
  }
  for (let i = 0; i < made.count; i++) {
    if (made.contour?.[i] > 0.02) continue // the finest relief stays under what is worn over it
    const by = []
    for (let k = i * 6; k < i * 6 + 6 && made.share[k]; k++) by.push([made.from[k], made.share[k]])
    on(fitted[i * 3], fitted[i * 3 + 1], fitted[i * 3 + 2], by, made.rim[i] ? CORD : GAP)
  }
  for (const name in ways?.found ?? {}) runs[name]?.forEach((p, j) => on(p.x, p.y, p.z, ways.found[name].by[j], CORD))
  // Between points of the coarse mesh are finer ones. What is under those lifts the ones beside them, and those lift their neighbours.
  for (const { from, ends } of [...rounds].reverse()) for (let k = 0; k < ends.length; k++) high[ends[k]] = max(high[ends[k]], high[from + (k >> 1)])
  // `near` is there for the left half and the middle. The right one is the same, as high as the higher of the two.
  const list = Array.from({ length: half }, (_, i) => i).filter((i) => !kit.part[i] && !kit.eye[i])
  for (let i = middle; i < half; i++) high[i] = high[i + left] = max(high[i], high[i + left])
  const pass = (then) => {
    const was = high.slice(0, count)
    for (const i of list) high[i] = then(was, i)
    for (let i = middle; i < half; i++) high[i + left] = high[i]
  }
  const least = high.slice(0, half)
  for (let round = 0; round < 2; round++) pass((was, i) => near[i].reduce((m, j) => max(m, was[j]), was[i]))
  for (let round = 0; round < 2; round++) pass((was, i) => max(least[i], (was[i] + near[i].reduce((s, j) => s + was[j], 0) / (near[i].length || 1)) / 2))
  for (const { from, ends } of rounds) for (let k = 0; k < ends.length; k += 2) high[from + k / 2] = max(high[from + k / 2], (high[ends[k]] + high[ends[k + 1]]) / 2)
  return high
}

/** Clothes lie just as high on both sides of the middle line, where the left and the right half of the skin meet, and between the points that they lie on. */
export function level({ count, half, middle, rounds }, high) {
  const left = count - half
  for (let i = middle; i < half; i++) high[i] = high[i + left] = max(high[i], high[i + left])
  for (const { from, ends } of rounds) for (let k = 0; k < ends.length; k += 2) high[from + k / 2] = max(high[from + k / 2], (high[ends[k]] + high[ends[k + 1]]) / 2)
}
