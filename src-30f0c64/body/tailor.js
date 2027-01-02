// A triangle top is cut for the woman who wears it. Its pattern (see braEdge in cloth.js) is drawn on the average woman,
// `kit.her`. Here every point of someone's chest gets its place on that pattern, so that on her too the band is level and
// lies in the fold under the bust, and the cups are as wide as the bust and have smooth edges, also around the side.
const { max, min, abs } = Math, mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x))
// Shared landmark on the reference mesh, mirrored across the chest.
export const NIPPLE_X = 0.099, NIPPLE_Y = 1.204
// Radius and height in metres. Use the same dome for the silhouette and the lighting.
export function nippleProfile(size, projection = 0.5) {
  const t = min(1, max(0, size)), p = min(1, max(0, projection))
  return { width: 0.00175 + 0.00875 * t, height: 0.004 * p + 0.0065 * p * p }
}
const TOP = 1.278 // where a cup ends in its strap
const most = (a, b, r) => max(a, b) + max(0, r - abs(a - b)) ** 2 / (4 * r) // the larger of two, without a kink

// The places on the chest that she is measured at: lists of vertices, on the left half.
function places(kit, fold) {
  const H = kit.her.array, near = (x, y, rx, ry) => Array.from({ length: kit.half }, (_, i) => i).filter((i) => !kit.part[i] && H[i * 3 + 2] > 0.05 && abs(H[i * 3] - x) < rx && abs(H[i * 3 + 1] - y) < ry)
  return { folds: [0.05, 0.065, 0.08, 0.095].map((x) => near(x, fold(x, 0.1), 0.012, 0.008)), top: near(0.073, TOP, 0.014, 0.012), back: Array.from({ length: kit.half }, (_, i) => i).filter((i) => !kit.part[i] && abs(H[i * 3 + 1] - 1.146) < 0.008 && H[i * 3 + 2] < 0), side: near(0.1, 1.175, 0.009, 0.02), front: near(0.066, 1.205, 0.014, 0.014), middle: near(0, 1.205, 0.008, 0.02), chest: near(0.08, 1.205, 0.05, 0.075), nipple: Array.from({ length: kit.half }, (_, i) => i).filter((i) => kit.rest.getZ(i) > 0.1 && Math.hypot(kit.rest.getX(i) - NIPPLE_X, kit.rest.getY(i) - NIPPLE_Y) < 0.009) }
}
const measured = new WeakMap()

/** Where each vertex of the surface `P` lies on the pattern, into `out`. `fold`, `inner` and `outer` are lines of the pattern: the
 * fold under the bust, and the edges of a cup of middle size. `round` measures how far out a point is, on around the side. */
export function lay(kit, P, { fold, inner, outer, round: about }, out) {
  if (!measured.has(kit)) measured.set(kit, places(kit, fold))
  const H = kit.her.array, at = measured.get(kit)
  const moved = (list, c) => list.reduce((s, i) => s + P[i * 3 + c] - H[i * 3 + c], 0) / list.length, wider = (list) => list.reduce((s, i) => s + P[i * 3] / H[i * 3], 0) / list.length
  // How much lower the fold is than on the average woman, how much higher the top of a cup, and how much fuller the bust.
  // The fuller it is, the wider are the cups. Their edges turn in under it to meet the band.
  const down = min(...at.folds.map((l) => moved(l, 1))), up = moved(at.top, 1), full = moved(at.front, 2) - moved(at.middle, 2)
  // On a masculine frame the fold is much higher than on hers, but the back is not: there the band runs down a little.
  const lag = moved(at.back, 1) - down, sag = 1.7 * min(0, lag + 0.012), broad = min(1, max(0, -lag - 0.012) / 0.005)
  const high = wider(at.top), low = wider(at.side), tall = (TOP - 1.146) / (TOP + up - 1.146 - down), more = max(-0.005, 0.35 * full)
  // How far out a point of her is, for the outer edge, from how far forward she is at both its ends.
  const base = moved(at.folds.at(-1), 2), tip = moved(at.top, 2), beside = (k, t) => about(abs(P[k]), P[k + 2] - mix(base, tip, t), t)
  // Where the bust stands out furthest: the cups cover that and plenty around it.
  let z = 0, all = 0, px = 0, py = 0
  for (const i of at.chest) z = max(z, P[i * 3 + 2])
  for (const i of at.chest) {
    const w = Math.exp((P[i * 3 + 2] - z) / 0.0009)
    ;(all += w), (px += P[i * 3] * w), (py += P[i * 3 + 1] * w)
  }
  px /= all
  const mid = max(0.2, min(0.7, ((py / all - 1.146 - down) * tall) / (TOP - 1.146))), swell = (t) => 1 - (abs(t - mid) / (t < mid ? mid : 1 - mid)) ** (t < mid ? 1.15 : 2)
  const into = max(0, inner(mid, 0) * mix(low, high, mid) - px + 0.037 - 0.9 * max(0, 0.067 - px)), side = max(...at.nipple.map((i) => beside(i * 3, mid))), onto = max(0, side + 0.019 - (outer(mid, 0) * mix(low, high, mid) + more * (1 - mid)))
  // For more cover the triangle grows wider at the band, so its edges stay straight, as far as there is room between the cups.
  const tilt = min(into, max(0, inner(0, 0) * low - 0.012 + 0.6 * max(0, 0.067 - px)) * (1 - mid))
  for (let i = 0; i < kit.count; i++) {
    const k = i * 3, hx = abs(H[k]), hy = H[k + 1], hz = H[k + 2], own = kit.part[i] === 1 ? 0 : 1 - ease(1.285, 1.36, hy)
    out[k] = H[k], out[k + 1] = hy, out[k + 2] = hz
    if (!own || hy < 0.95) continue
    const start = fold(hx, hz), over = hy - start, y = P[k + 1] - 1.146 - down - sag * (1 - ease(-0.02, 0.09, hz))
    // Up from the fold. The underside of the bust belongs to the cup, however flat it lies.
    let v = 1.146 + (y > 0 ? y * tall : y)
    // On a broad chest what was beside the bust is beside the ribs, and may be under the band.
    if (over > 0 && hz > 0.04) v = mix(most(v, start + min(over * 0.7, 0.012), 0.004), v, broad * ease(0.1, 0.12, hx))
    const t = min(1, max(0, (v - start) / (TOP - start))), from = inner(t, 0), to = outer(t, 0), wide = mix(low, high, t)
    const bow = swell(t), slant = (1 - t) / (1 - mid), x = abs(P[k])
    const a = max(0.006, from * wide - tilt * slant - (into - tilt) * bow), b = to * wide + more * (1 - t) + onto * slant
    let u = x < a ? (x * from) / a : x < b ? from + ((x - a) * (to - from)) / (b - a) : to + x - b
    // The ribs behind the bust, seen from the front, are not part of the cup.
    if (hx > 0.09) u = mix(most(u, hx, 0.004), u, ease(0.15, 0.4, t))
    const part = own * ease(-0.01, 0.05, hz)
    let nx = mix(hx, u, part), nz = hz
    // The outer edge, on around the side: there it is mostly further back that a point has to move on the pattern.
    const s = beside(k, t), far = ease(a, b, s) * part * (1 - ease(1.25, TOP, v))
    if (far > 0) {
      const goal = s < b ? from + ((s - a) * (to - from)) / (b - a) : to + s - b
      const rest = (goal - about(nx, nz, t)) * far, turn = 1 - ease(0.06, 0.1, nz)
      nx += rest * (1 - turn), nz -= (rest * turn) / 0.8
    }
    out[k] = Math.sign(H[k]) * nx
    out[k + 1] = mix(hy, v, own)
    out[k + 2] = nz
  }
  // The points between.
  for (const { from, ends } of kit.rounds) for (let e = 0, k = from * 3; e < ends.length; e += 2, k += 3) for (let c = 0; c < 3; c++) out[k + c] = (out[ends[e] * 3 + c] + out[ends[e + 1] * 3 + c]) / 2
  return out
}
