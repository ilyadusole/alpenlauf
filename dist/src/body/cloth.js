// Clothes: pieces of cloth cut from the body's own surface, so they fit everyone and move along. Each has thickness,
// a rolled edge, elastic and a fabric. What a garment is, and where it ends, is in a file of its own: see pieces.js.
import { bodysuit } from './bodysuit.js'
import { PIECES, SUIT, BRA, BRIEFS, POUCH, SHIRT, SHORTS, OUTER, settingsOf, slots, has, much, EDGES } from './pieces.js'
import { UNDERBUST, STRING_WIDTH, waist, panelEnd } from './bikini.js'
import { mix, ease } from './pattern.js'
import { strings, reroute } from './strings.js'
import { ahead } from './cords.js'
import { hems, trim, inward, bindings, both as join } from './hems.js'
import { FLUFF } from './fluff.js'
import { WEAVES, PRINTED, printOf, cloths, whole, finish, INSERTS } from './fabric.js'
import { FOLDS } from './fold.js'
import { FLEX, blended } from './flex.js'
import * as T from 'three'
import { NIPPLE_X, NIPPLE_Y, nippleProfile } from './tailor.js'
import { STRANDS, DIRECT } from './hair.js'
import { strongest } from './soft.js'

const { min, max, abs, hypot, exp, pow } = Math

/** What someone wears: the top and the bottom piece (0 is none), and the lengths of both. */
export function outfit(d, kit, { pouch = false, top = true } = {}, laid = kit.her.array) {
  const J = (n) => kit.joints[kit.boneAt[n]], hip = J('LeftUpLeg').y, up = J('LeftArm').y - hip
  const arm = J('LeftArm').distanceTo(J('LeftForeArm')) + J('LeftForeArm').distanceTo(J('LeftHand')), leg = hip - J('LeftFoot').y
  const sizes = { arm, leg, hip, up }
  // A bodysuit is a top that goes on down to between the legs.
  const wearTop = d.underwear ? (top || d.halter) && d.topOn !== false : true, wearBottom = !d.underwear || d.bottomsOn !== false
  const on = d.underwear && d.style === 'bodysuit' ? { top: SUIT, bottom: 0 } : { top: wearTop ? (d.underwear ? BRA : SHIRT) : 0, bottom: d.underwear ? (!wearBottom ? 0 : (d.front ? d.front === 'pouch' : pouch) ? POUCH : BRIEFS) : SHORTS }
  // The cut and both shaders share the same four lengths: two of the top, two of the bottom.
  return { ...on, set: on.top === SUIT ? bodysuit.lengths(d, sizes) : [on.top, on.bottom].flatMap((piece) => (piece ? PIECES[piece].lengths(d, sizes) : [0, 0])), ...sizes, laid }
}
/** What someone wears over the underwear, from the inside to the outside: each garment in the same way, by itself, with its `cloth`. Of skirts and dresses, only one. */
export function outer(d, kit, sort) {
  if (!d.underwear || !d.over.length) return []
  const { arm, leg, hip, up, laid } = outfit(d, kit, sort), covered = cloths(d).every((c) => c.opacity >= 1)
  return OUTER.filter((g, i, all) => d.over.includes(g.name) && !(g.skirt && all.some((o, k) => k > i && o.skirt && d.over.includes(o.name)))).map((g) => {
    const piece = PIECES.indexOf(g), set = [0, 0, 0, 0], long = g.lengths(d, { arm, leg, hip, up })
    slots(piece).forEach((k, i) => (set[k] = long[i]))
    return { garment: g, piece, top: g.place === 'top' ? piece : 0, bottom: g.place === 'top' ? 0 : piece, set, arm, leg, laid, seam: g.skirt?.(d), cloth: whole({ ...d[settingsOf(g)], ...((!g.sheer || (g.sheer === 'over' && !covered)) && { opacity: 1 }) }) }
  })
}
// The figure that a piece is cut on.
const figure = (kit, piece, wear) => (PIECES[piece].cups ? wear.laid : kit.rest.array)
// Where its cloth ends, which for a dress is not where the garment does.
const edgeAt = ({ edge, cut }, seam) => (cut ? (x, y, z, a, l, p, q) => cut(edge(x, y, z, a, l, p, q), y, seam) : edge)
/** How far inside a piece a vertex of the body is. */
export const inside = (kit, wear, piece, i) => {
  if (!piece) return -1
  const R = figure(kit, piece, wear), L = kit.limb.array, set = slots(piece).map((k) => wear.set[k])
  return edgeAt(PIECES[piece], wear.seam)(abs(R[i * 3]), R[i * 3 + 1], R[i * 3 + 2], L[i * 3] * wear.arm, L[i * 3 + 1] * wear.leg, ...set)
}

const drawers = new WeakMap()
const kept = (kit, key, make) => {
  if (!drawers.has(kit)) drawers.set(kit, new Map())
  const drawer = drawers.get(kit)
  if (drawer.has(key)) return drawer.get(key)
  const made = make()
  if (drawer.size > 23) drawer.delete(drawer.keys().next().value)
  drawer.set(key, made)
  return made
}
/** Cuts what someone wears out of the triangles of the body. A top that is cut to size does not need its bottom piece cut again. */
export function cut(kit, index, wear) {
  const sizes = (piece) => [index.length, ...slots(piece).map((k) => wear.set[k].toFixed(4)), !!PIECES[piece].limbs && [wear.arm, wear.leg], ...(PIECES[piece].cut ? [wear.seam.toFixed(4)] : [])], cut = PIECES[wear.top]?.cups ? Array.from({ length: Math.floor((kit.half * 3) / 211) }, (_, i) => Math.round(wear.laid[i * 211 + 1] * 1e4)) : []
  const keys = [[wear.bottom, ...(wear.bottom ? sizes(wear.bottom) : [])].join(), [wear.top, ...(wear.top ? sizes(wear.top) : []), ...cut].join()]
  return kept(kit, keys.join('+'), () => {
    const [a, b] = [wear.bottom, wear.top].map((piece, i) => piece && kept(kit, keys[i], () => cutPiece(kit, index, wear, piece))).filter(Boolean)
    const made = a && b ? both(a, b) : { ...(a ?? b) }
    if (PIECES[wear.top]?.corded || PIECES[wear.bottom]?.corded) made.strings = strings(made, wear.set[0], wear.set[3], panelEnd(wear.set[3]), waist(wear.set), wear.set[2] > 0.5), made.bind = bindings(made, (piece) => !!PIECES[piece]?.cups)
    return made
  })
}
// Two pieces as one mesh.
function both(a, b) {
  const made = { count: a.count + b.count, hems: join(a.hems, b.hems, a.count) }, m = a.edge.length / 5
  for (const [k, u] of Object.entries(a)) if (!['count', 'flat', 'strings', 'cup', 'tight', 'drawn', 'hems', 'calm'].includes(k)) {
    const v = b[k], add = k === 'index' ? () => a.count : k === 'edge' ? (i) => (i % 5 < 3 ? a.count : m) : null, x = u.array ?? u, y = v.array ?? v
    const all = new x.constructor(x.length + y.length)
    all.set(x)
    if (add) for (let i = 0; i < y.length; i++) all[x.length + i] = y[i] + add(i)
    else all.set(y, x.length)
    made[k] = u.array ? new T.BufferAttribute(all, u.itemSize, u.normalized) : all
  }
  return made
}
const longest = (R, a, b, c) => Math.sqrt(max((R[a] - R[b]) ** 2 + (R[a + 1] - R[b + 1]) ** 2 + (R[a + 2] - R[b + 2]) ** 2, (R[b] - R[c]) ** 2 + (R[b + 1] - R[c + 1]) ** 2 + (R[b + 2] - R[c + 2]) ** 2, (R[c] - R[a]) ** 2 + (R[c + 1] - R[a + 1]) ** 2 + (R[c + 2] - R[a + 2]) ** 2))
// Each point of a piece lies between up to six vertices of the body, in fixed shares.
function cutPiece(kit, index, wear, piece) {
  const L = kit.limb.array, SI = kit.skinIndex.array, SW = kit.skinWeight.array
  const points = [], faces = [], rims = [], links = []
  // What stays the same about a point however the piece is cut: a top is cut anew whenever the bust changes.
  const garment = PIECES[piece], stock = garment.cups ? kept(kit, `stock${index.length}`, () => new Map()) : new Map()
  {
    const R = figure(kit, piece, wear), own = new Map(), depth = new Float32Array(kit.total).map((_, i) => (kit.eye[i] ? -1 : inside(kit, wear, piece, i))), set = slots(piece).map((k) => wear.set[k])
    // A point has a number: that of its vertex, or one for the pair of points that it lies between.
    const blank = (lists) => {
      const from = new Map(), limb = [0, 0, 0]
      for (const [list, w] of lists) for (const [i, s] of list) from.set(i, (from.get(i) ?? 0) + s * w)
      for (const [i, s] of from) for (let c = 0; c < 3; c++) limb[c] += L[i * 3 + c] * s
      return { from: [...from], limb, id: stock.size }
    }
    const point = (key, same) => {
      const at = [0, 0, 0], { from, limb } = same
      for (const [i, s] of from) for (let c = 0, k = i * 3; c < 3; c++) at[c] += R[k + c] * s
      own.set(key, points.length)
      points.push({ from, at, limb, same, piece, d: edge(abs(at[0]), at[1], at[2], limb[0] * wear.arm, limb[1] * wear.leg, ...set), rim: 0 })
      return points.length - 1
    }
    const edge = edgeAt(garment, wear.seam), stocked = (key, lists) => {
      if (own.has(key)) return own.get(key)
      let same = stock.get(key)
      if (!same) stock.set(key, (same = blank(lists())))
      return point(key, same)
    }
    const corner = (i) => stocked(-1 - i, () => [[[[i, 1]], 1]])
    const half = (a, b) => {
      const u = points[a].same.id, v = points[b].same.id
      return stocked(min(u, v) * 2 ** 22 + max(u, v), () => [[points[a].from, 0.5], [points[b].from, 0.5]])
    }
    const copy = (i, rim) => {
      const k = i + 'r' + rim
      if (!own.has(k)) own.set(k, points.length), points.push({ ...points[i], rim })
      return own.get(k)
    }
    const clip = (tri) => {
      const list = [], edge = []
      for (let k = 0; k < 3; k++) {
        const a = tri[k], b = tri[(k + 1) % 3], da = points[a].d, db = points[b].d
        if (da > 0) list.push(a), edge.push(false)
        if (da > 0 !== db > 0) {
          const [u, v] = a < b ? [a, b] : [b, a], t = points[u].d / (points[u].d - points[v].d), name = `c${u}_${v}`, i = own.get(name) ?? point(name, blank([[points[u].from, 1 - t], [points[v].from, t]]))
          points[i].d = 0
          list.push(i), edge.push(true)
        }
      }
      for (let k = 2; k < list.length; k++) faces.push(list[0], list[k - 1], list[k])
      for (let k = 0; k < list.length; k++) {
        const m = (k + 1) % list.length
        if (edge[k] && edge[m] && (list.length > 2)) rims.push([list[k], list[m]])
      }
      return
    }
    const start = rims.length, whole = []
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]]
      const deep = max(depth[a], depth[b], depth[c])
      // An edge is only as far from a triangle as `depth` says, so most need no closer look.
      if (deep < -0.02 || deep < -longest(R, a * 3, b * 3, c * 3)) continue
      const [x, y, z] = [corner(a), corner(b), corner(c)]
      // Fine triangles only where the edges are.
      if (min(depth[a], depth[b], depth[c]) > 0.022) {
        whole.push([x, y, z])
        continue
      }
      const split = (x, y, z, more) => {
        const u = half(x, y), v = half(y, z), w = half(z, x)
        for (const t of [[x, u, w], [u, y, v], [w, v, z], [u, v, w]]) {
          const d = t.map((k) => points[k].d)
          // Cut the narrow strings and back strip on finer triangles.
          if (more && max(...d) > -0.004 && min(...d) < 0.006) split(...t, false)
          else if (max(...d) > 0) whole.push(t)
        }
      }
      if (garment.fine) split(x, y, z, R[a * 3 + 1] > 0.9 || (R[a * 3 + 2] < 0 && abs(R[a * 3]) < 0.02))
      else whole.push([x, y, z])
    }
    // Where a large triangle lies beside small ones it is cut to match, or the cloth would have slits there.
    const between = (a, b) => own.get(min(points[a].same.id, points[b].same.id) * 2 ** 22 + max(points[a].same.id, points[b].same.id))
    while (whole.length) {
      const [x, y, z] = whole.pop(), [u, v, w] = [between(x, y), between(y, z), between(z, x)]
      if (u === undefined && v === undefined && w === undefined) clip([x, y, z])
      else if (u !== undefined && v !== undefined && w !== undefined) whole.push([x, u, w], [u, y, v], [w, v, z], [u, v, w])
      else if (u !== undefined) whole.push([x, u, z], [u, y, z])
      else if (v !== undefined) whole.push([y, v, x], [v, z, x])
      else whole.push([z, w, y], [w, x, y])
    }
    for (const [a, b] of rims.slice(start)) {
      const [a1, b1, a2, b2] = [copy(a, 1), copy(b, 1), copy(a, 2), copy(b, 2)]
      faces.push(b1, a1, a2, b1, a2, b2)
      links.push([a, b, { [a]: [a, a1, a2], [b]: [b, b1, b2] }])
    }
  }
  // Only the points in use, as arrays.
  const used = new Int32Array(points.length).fill(-1), list = []
  const order = faces.map((i) => (used[i] < 0 && ((used[i] = list.length), list.push(points[i])), used[i])), n = list.length
  const made = { count: n, index: new T.BufferAttribute(new Uint32Array(order), 1), from: new Uint32Array(n * 6), share: new Float32Array(n * 6), lift: new Float32Array(n), bodyRest: new Float32Array(n * 3), pad: new Float32Array(n), contour: new Float32Array(n), depth: new Float32Array(n), rim: new Uint8Array(n), front: new Float32Array(n), near: new Float32Array(n), rest: new Float32Array(n * 3), limb: new Float32Array(n * 3), piece: new Float32Array(n), skin: new Uint8Array(n * 4), weight: new Uint8Array(n * 4) }
  const holds = []
  list.forEach((p, i) => {
    const { lined, room } = PIECES[p.piece]
    p.from.forEach(([v, s], k) => ((made.from[i * 6 + k] = v), (made.share[i * 6 + k] = s)))
    made.depth[i] = p.d
    made.lift[i] = p.rim === 2 ? -0.0004 : PIECES[p.piece].stands(p.d, p.limb[0] * wear.arm, p.at, p.limb[1] * wear.leg, ...slots(p.piece).map((k) => wear.set[k]))
    made.rim[i] = p.rim
    if (lined && !p.rim) made.pad[i] = lined(p.at)
    // Follow the same chest landmark as the tailor, even when the cup pattern changes.
    // The pressure tapers to zero before the binding, leaving the seams and cords alone.
    const j = i * 3
    for (const [v, share] of p.from) for (let c = 0; c < 3; c++) made.bodyRest[j + c] += kit.rest.array[v * 3 + c] * share
    if (made.pad[i] && p.d > 0.004) {
      const x = made.bodyRest[j], y = made.bodyRest[j + 1], z = made.bodyRest[j + 2]
      const r2 = (abs(x) - NIPPLE_X) ** 2 + (y - NIPPLE_Y) ** 2
      if (z > 0.1 && r2 < 0.055 ** 2) made.contour[i] = exp(-r2 / 0.007 ** 2)
    }
    // A man's bikini and shorts have a rounded panel in front, which gives room: `front` is how far it stands forward.
    if (room) {
      const far = hypot(p.at[0] / 0.062, (p.at[1] - 0.834) / (p.at[1] > 0.834 ? 0.075 : 0.058)), ahead = ease(0, 0.05, p.at[2])
      made.front[i] = room.ahead * (1 - ease(0, 1, far)) * ahead * (room.edge ? ease(0, room.edge, p.d) : 1)
      made.near[i] = (1 - ease(0.9, 1.25, far)) * ahead
    }
    made.piece[i] = p.piece
    made.rest.set(p.at, i * 3)
    made.limb.set(p.limb, i * 3)
    const sum = p.same.hold ?? (p.same.hold = new Map())
    if (!sum.size) for (const [v, s] of p.from) for (let k = 0; k < 4; k++) if (SW[v * 4 + k]) sum.set(SI[v * 4 + k], (sum.get(SI[v * 4 + k]) ?? 0) + s * SW[v * 4 + k])
    holds.push(sum)
  })
  for (const [name, a, size] of [['rest', 'aRest', 3], ['limb', 'aLimb', 3], ['piece', 'aPiece', 1]]) made[name] = new T.BufferAttribute(made[name], size)
  // The edges, as chains: each entry has its three points (cloth, rim, inner rim) and the entries before and after it.
  const chain = new Map()
  for (const [a, b, own] of links) {
    const [x, y] = [a, b].map((k) => (chain.has(k) || chain.set(k, { at: own[k].map((i) => used[i]), next: [] }), chain.get(k)))
    x.next.push(y), y.next.push(x)
  }
  const ends = [...chain.values()].filter((e) => e.next.length === 2)
  ends.forEach((e, i) => (e.i = i))
  made.edge = Int32Array.from(ends.flatMap((e) => (e.next.every((n) => n.i !== undefined) ? [...e.at, e.next[0].i, e.next[1].i] : [...e.at, e.i, e.i])))
  // Along its edges the bones hold cloth more evenly than skin, so elastic and hems do not ripple when the body bends.
  const names = [...new Set(ends.flatMap((e) => [...holds[e.at[0]].keys()]))], many = names.length
  let hold = Float32Array.from(ends.flatMap((e) => names.map((b) => holds[e.at[0]].get(b) ?? 0))), next = new Float32Array(hold.length)
  // An open end has a neighbour without a place in the chain, which keeps its own.
  const beside = ends.map((e) => e.next.map((x) => x.i ?? -1))
  for (let round = 0; round < 8; round++) {
    for (let e = 0; e < ends.length; e++) {
      const p = beside[e][0] < 0 ? e : beside[e][0], q = beside[e][1] < 0 ? e : beside[e][1]
      for (let b = 0; b < many; b++) next[e * many + b] = hold[e * many + b] / 2 + (hold[p * many + b] + hold[q * many + b]) / 4
    }
    ;[hold, next] = [next, hold]
  }
  ends.forEach((e, k) => {
    const to = new Map(names.map((b, j) => [b, hold[k * many + j]]).filter(([, w]) => w > 0))
    for (const i of e.at) holds[i] = to
  })
  holds.forEach((sum, i) => {
    const same = list[i].same, best = sum === same.hold ? (same.best ??= strongest(sum)) : strongest(sum)
    for (let k = 0; k < best.length; k++) (made.skin[i * 4 + k] = best[k][0]), (made.weight[i * 4 + k] = best[k][1])
  })
  if (kit.flex) {
    const fresh = [...new Set(list.map((p) => p.same))].filter((s) => !s.flex), from = new Uint32Array(fresh.length * 6), share = new Float32Array(fresh.length * 6)
    fresh.forEach((s, i) => s.from.forEach(([v, w], k) => ((from[i * 6 + k] = v), (share[i * 6 + k] = w))))
    const flex = blended(kit.flex, from, share, fresh.length)
    fresh.forEach((s, i) => (s.flex = FLEX.map((k) => flex[k].array.subarray(i * 4, i * 4 + 4))))
    FLEX.forEach((name, k) => {
      const all = new Int16Array(n * 4)
      list.forEach((p, i) => all.set(p.same.flex[k], i * 4))
      made[name] = new T.BufferAttribute(all, 4, true)
    })
  }
  made.skin = new T.BufferAttribute(made.skin, 4)
  made.weight = new T.BufferAttribute(made.weight, 4, true)
  made.hems = hems(made, PIECES[piece].rounded)
  return made
}

// The triangles that are no rim, by where the numbers of their corners start.
function even(t, rim) {
  const flat = new Uint32Array(t.length)
  let m = 0
  for (let i = 0; i < t.length; i += 3) if (!rim[t[i]]) (flat[m++] = t[i] * 3), (flat[m++] = t[i + 1] * 3), (flat[m++] = t[i + 2] * 3)
  return flat.subarray(0, m)
}

/** Puts the pieces on a body: P and N are the points and normals of its surface. */
// Evens out which way cloth faces.
function smooth(up, flat, rim, rounds) {
  const sum = new Float32Array(up.length), n = rim.length
  for (let round = 0; round < rounds; round++) {
    sum.set(up)
    for (let i = 0; i < flat.length; i += 3) {
      const a = flat[i], b = flat[i + 1], c = flat[i + 2], x = up[a] + up[b] + up[c], y = up[a + 1] + up[b + 1] + up[c + 1], z = up[a + 2] + up[b + 2] + up[c + 2]
      ;(sum[a] += x), (sum[b] += x), (sum[c] += x), (sum[a + 1] += y), (sum[b + 1] += y), (sum[c + 1] += y), (sum[a + 2] += z), (sum[b + 2] += z), (sum[c + 2] += z)
    }
    for (let i = 0, k = 0; i < n; i++, k += 3) if (!rim[i]) {
      const x = sum[k], y = sum[k + 1], z = sum[k + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1)
      ;(up[k] = x * l), (up[k + 1] = y * l), (up[k + 2] = z * l)
    }
  }
}
// The points of the cups, which are free to stand off the skin: not the band, nor the strap.
function cup(made) {
  const free = new Float32Array(made.count), r = made.rest.array
  let any = false
  for (let i = 0; i < made.count; i++) if (PIECES[made.piece.array[i]].cups && !made.rim[i]) {
    const y = r[i * 3 + 1]
    if ((free[i] = ease(UNDERBUST + STRING_WIDTH * 0.5, UNDERBUST + 0.012, y) * (1 - ease(1.25, 1.28, y)))) any = true
  }
  return any && free
}
// The cups are pulled tight over the bust: where it folds against the ribs they run straight across, edges and all.
function stretch(made, at, up, flat, soft, relief, contour, padding) {
  const span = mix(0.003, 0.03, padding) * (1.5 - soft)
  const free = made.cup, n = made.count, list = [], faces = (made.tight ??= flat.filter((_, i) => { const f = i - (i % 3); return free[flat[f] / 3] || free[flat[f + 1] / 3] || free[flat[f + 2] / 3] }))
  for (let i = 0; i < n; i++) if (free[i]) list.push(i)
  const skin = at.slice(), sum = new Float32Array(n * 3), many = new Uint8Array(n), high = new Float32Array(n), rise = new Float32Array(n).fill(1)
  for (let i = 0; i < faces.length; i++) many[faces[i] / 3] += 2
  // Most of a cup simply lies on the skin. Only where it does not, and close by, is there anything to work out.
  let busy = list, about = faces
  const look = () => {
    const near = new Uint8Array(n), lifts = (k) => high[k / 3] > 0 || rise[k / 3] > 0
    for (let i = 0; i < faces.length; i += 3) if (lifts(faces[i]) || lifts(faces[i + 1]) || lifts(faces[i + 2])) near[faces[i] / 3] = near[faces[i + 1] / 3] = near[faces[i + 2] / 3] = 1
    busy = list.filter((i) => near[i])
    about = faces.filter((_, i) => { const f = i - (i % 3); return near[faces[f] / 3] || near[faces[f + 1] / 3] || near[faces[f + 2] / 3] })
  }
  for (let round = 0; round < 60; round++) {
    if (round === 2 || round === 12) look()
    sum.fill(0)
    for (let i = 0; i < about.length; i += 3) {
      const a = about[i], b = about[i + 1], c = about[i + 2]
      const ax = at[a], ay = at[a + 1], az = at[a + 2], bx = at[b], by = at[b + 1], bz = at[b + 2], cx = at[c], cy = at[c + 1], cz = at[c + 2]
      ;(sum[a] += bx + cx), (sum[a + 1] += by + cy), (sum[a + 2] += bz + cz), (sum[b] += ax + cx), (sum[b + 1] += ay + cy), (sum[b + 2] += az + cz), (sum[c] += ax + bx), (sum[c + 1] += ay + by), (sum[c + 2] += az + bz)
    }
    for (const i of busy) {
      const k = i * 3, m = 1 / many[i], x = up[k], y = up[k + 1], z = up[k + 2]
      const r = (rise[i] = (sum[k] * m - at[k]) * x + (sum[k + 1] * m - at[k + 1]) * y + (sum[k + 2] * m - at[k + 2]) * z), h = (high[i] = max(0, min(span * free[i], high[i] + r * 1.3)))
      ;(at[k] = skin[k] + x * h), (at[k + 1] = skin[k + 1] + y * h), (at[k + 2] = skin[k + 2] + z * h)
    }
  }
  // It faces the way it lies now.
  const own = new Float32Array(n * 3)
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i], b = faces[i + 1], c = faces[i + 2]
    const ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const k of [a, b, c]) (own[k] += x), (own[k + 1] += y), (own[k + 2] += z)
  }
  for (const i of list) {
    const k = i * 3, w = ease(0, 0.0015, high[i] + relief * contour[i]), l = w / (hypot(own[k], own[k + 1], own[k + 2]) || 1)
    for (let c = k; c < k + 3; c++) up[c] = up[c] * (1 - w) + own[c] * l
  }
  smooth(up, faces, made.rim, 4)
  const e = made.edge
  for (let i = 0; i < e.length; i += 5) for (let c = 0; c < 3; c++) {
    const d = at[e[i] * 3 + c] - skin[e[i] * 3 + c]
    ;(at[e[i + 1] * 3 + c] += d), (at[e[i + 2] * 3 + c] += d)
  }
}

// Along its edges cloth is stretched evenly, and not as unevenly as the skin under it, so that the seam runs along the edge. It slides
// along the skin to where the points around it say.
const SEAM = 0.018
function calm(made, at, up) {
  const { rest: { array: R }, depth, rim, index: { array: t }, count: n } = made
  if (!made.calm) {
    const near = [], pairs = []
    for (let i = 0; i < n; i++) if (!rim[i] && depth[i] < SEAM) near.push(i)
    for (let i = 0; i < t.length; i += 3) for (let c = 0; c < 3; c++) {
      const a = t[i + c], b = t[i + ((c + 1) % 3)]
      if (depth[a] < SEAM || depth[b] < SEAM) pairs.push(a, b)
    }
    made.calm = { near: Uint32Array.from(near), pairs: Uint32Array.from(pairs) }
  }
  const { near, pairs } = made.calm, by = new Float32Array(n * 3), sum = new Float32Array(n * 3), many = new Uint8Array(n)
  for (let i = 0; i < by.length; i++) by[i] = at[i] - R[i]
  const was = by.slice()
  for (let k = 0; k < pairs.length; k++) many[pairs[k]]++
  for (let round = 0; round < 8; round++) {
    sum.fill(0)
    for (let k = 0; k < pairs.length; k += 2) {
      const a = pairs[k] * 3, b = pairs[k + 1] * 3
      for (let c = 0; c < 3; c++) (sum[a + c] += by[b + c]), (sum[b + c] += by[a + c])
    }
    for (const i of near) for (let c = i * 3; c < i * 3 + 3; c++) by[c] = 0.4 * by[c] + (0.6 * sum[c]) / many[i]
  }
  for (const i of near) {
    const k = i * 3, x = by[k] - was[k], y = by[k + 1] - was[k + 1], z = by[k + 2] - was[k + 2], w = 1 - ease(SEAM / 2, SEAM, depth[i]), d = x * up[k] + y * up[k + 1] + z * up[k + 2], far = min(1, 0.004 / (hypot(x, y, z) || 1)) * w
    // Where the body is hollow, what slides straight on would sink in.
    const u = (x - d * up[k]) * far, v = (y - d * up[k + 1]) * far, h = (z - d * up[k + 2]) * far, lift = 10 * (u * u + v * v + h * h)
    ;(at[k] += u + lift * up[k]), (at[k + 1] += v + lift * up[k + 1]), (at[k + 2] += h + lift * up[k + 2])
  }
}

export function sew(made, P, N, was, pouch = 0, skin, way, { raise, softness: soft = 0.5, tightness: tight = 0.5, lining = 0, nippleSize = 0.5, nippleProjection = 0.5 } = {}) {
  const n = made.count, g = was?.userData.made === made ? was : new T.BufferGeometry(), { toes, bulky } = PIECES[made.piece.array[0]] ?? {}
  if (g !== was) {
    was?.dispose()
    g.userData.made = made
    for (const [k, a] of [['position', new T.BufferAttribute(new Float32Array(n * 3), 3)], ['normal', new T.BufferAttribute(new Float32Array(n * 3), 3)], ['aRest', made.rest], ['aBodyRest', new T.BufferAttribute(made.bodyRest, 3)], ['aLimb', made.limb], ['aPiece', made.piece], ...FOLDS.map((k) => [k, new T.BufferAttribute(new Float32Array(n * 3), 3)]), ['skinIndex', made.skin], ['skinWeight', made.weight], ...FLEX.map((k) => [k, made[k]])]) if (a) g.setAttribute(k, a)
    g.setIndex(made.drawn ?? made.index)
  }
  const at = g.attributes.position.array, up = g.attributes.normal.array, t = made.index.array
  up.fill(0)
  // Cups have a lining, which is thicker inside their edge, and soft cloth that is not pulled tight lies loosely on it.
  // Thicker lining spreads the load until the outer fabric looks smooth.
  // Keep the shared pattern immutable when different figures wear the same cut.
  // Widen the pressure area with the tip, but keep the seam taper and height independent.
  const { width, height } = nippleProfile(nippleSize, nippleProjection), scale = width / 0.0035
  const relief = PIECES[made.piece.array[0]]?.whole ? 0 : height * (1 - ease(0, 1, lining))
  const contour = relief ? made.contour.map((h, i) =>
    h ? pow(h, 1 / (scale * scale)) * made.pad[i] * ease(0.004, 0.012, made.depth[i]) : 0
  ) : made.contour
  // Thin cloth sits close to the skin. Keep the original allowance at the binding.
  const padding = lining * lining, thick = 0.0052 * padding
  const loose = 0.003 * soft * (1 - tight) * mix(0.08, 1, padding)
  for (let i = 0; i < n; i++) {
    let x = 0, y = 0, z = 0, a = 0, b = 0, c = 0
    for (let k = i * 6; k < i * 6 + 6 && made.share[k]; k++) {
      const v = made.from[k] * 3, s = made.share[k]
      ;(x += P[v] * s), (y += P[v + 1] * s), (z += P[v + 2] * s), (a += N[v] * s), (b += N[v + 1] * s), (c += N[v + 2] * s)
    }
    const interior = made.pad[i] * ease(0.001, 0.006, made.depth[i])
    const liningLift = thick * ease(0.004, 0.019, made.depth[i]) + loose * ease(0.004, 0.012, made.depth[i])
    const l = 1 / (hypot(a, b, c) || 1)
    const h = (made.lift[i] - 0.00115 * (1 - padding) * interior + relief * contour[i] + made.pad[i] * liningLift) * l
    ;(at[i * 3] = x + a * h), (at[i * 3 + 1] = y + b * h - made.front[i] * pouch * 0.12), (at[i * 3 + 2] = z + c * h + made.front[i] * pouch)
    if (made.rim[i] < 2) (up[i * 3] = a * l), (up[i * 3 + 1] = b * l), (up[i * 3 + 2] = c * l)
  }
  // Over other clothes it lies on those: `raise` is how high they stand on each point of the skin. What comes next lies on this too.
  if (raise) {
    const list = [], own = (i) => made.lift[i] + made.front[i] * pouch, each = (i, then) => { for (let j = i * 6; j < i * 6 + 6 && made.share[j]; j++) then(made.from[j], made.share[j]) }
    for (let i = 0; i < n; i++) list.push(i)
    // How much further it has to stand off than it does. No point is left behind by those beside it.
    let more = new Float32Array(n)
    for (const i of list) {
      let high = 0
      each(i, (v, s) => (high += raise[v] * s))
      more[i] = max(0, high - own(i))
    }
    const most = more.slice()
    for (let k = 0; k < t.length; k += 3) {
      const m = max(more[t[k]], more[t[k + 1]], more[t[k + 2]])
      for (let c = k; c < k + 3; c++) most[t[c]] = max(most[t[c]], m)
    }
    more = most
    for (const i of list) {
      if (!more[i]) continue
      let x = 0, y = 0, z = 0
      each(i, (v, s) => ((x += N[v * 3] * s), (y += N[v * 3 + 1] * s), (z += N[v * 3 + 2] * s)))
      const k = i * 3, l = more[i] / (hypot(x, y, z) || 1)
      ;(at[k] += x * l), (at[k + 1] += y * l), (at[k + 2] += z * l)
    }
    for (const i of list) each(i, (v, s) => { if (s > 0.05) raise[v] = max(raise[v], own(i) + more[i] + 0.0022) })
  }
  if (skin) for (const name of FOLDS) {
    const all = skin[name].array, to = g.attributes[name].array, { from, share } = made
    for (let i = 0, o = 0; i < n; i++, o += 3) {
      let x = 0, y = 0, z = 0
      for (let k = i * 6, end = k + 6; k < end; k++) {
        const s = share[k], v = from[k] * 3
        if (!s) break
        ;(x += all[v] * s), (y += all[v + 1] * s), (z += all[v + 2] * s)
      }
      ;(to[o] = x), (to[o + 1] = y), (to[o + 2] = z)
    }
    g.attributes[name].needsUpdate = true
  }
  // Where the cloth is cut wider than the skin, it faces another way.
  if (toes) toecap(made, at, up)
  if (pouch || bulky) {
    const own = new Float32Array(up.length), near = bulky ? (made.bulk ??= new Float32Array(n).fill(1)) : made.near
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3
      if (!near[t[i]] || made.rim[t[i]]) continue
      const ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2]
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
      for (const k of [a, b, c]) (own[k] += x), (own[k + 1] += y), (own[k + 2] += z)
    }
    for (let i = 0; i < n; i++) if (near[i] && !made.rim[i]) {
      const l = near[i] / (hypot(own[i * 3], own[i * 3 + 1], own[i * 3 + 2]) || 1)
      for (let c = 0; c < 3; c++) up[i * 3 + c] = up[i * 3 + c] * (1 - near[i]) + own[i * 3 + c] * l
    }
  }
  // Cloth is tighter than skin, so it does not turn into every hollow: even out which way it faces.
  const flat = (made.flat ??= even(t, made.rim))
  smooth(up, flat, made.rim, bulky ? 1 : 8)
  if (made.cup ??= cup(made)) stretch(made, at, up, flat, soft, relief, contour, padding)
  for (let i = 0; i < made.edge.length; i += 5) for (let c = 0; c < 3; c++) up[made.edge[i + 1] * 3 + c] = up[made.edge[i] * 3 + c]
  // Cut through large triangles the edges are a little crooked: pull them straight, along the skin.
  const e = made.edge, m = e.length / 5, line = new Float32Array(m * 3), next = new Float32Array(m * 3)
  for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) line[i * 3 + c] = at[e[i * 5] * 3 + c]
  const first = line.slice()
  for (let round = 0; round < 14; round++) {
    for (let i = 0; i < m; i++) {
      const p = e[i * 5 + 3] * 3, q = e[i * 5 + 4] * 3, v = e[i * 5] * 3, k = i * 3
      const x = (line[p] + line[q]) / 2 - line[k], y = (line[p + 1] + line[q + 1]) / 2 - line[k + 1], z = (line[p + 2] + line[q + 2]) / 2 - line[k + 2], s = x * up[v] + y * up[v + 1] + z * up[v + 2]
      ;(next[k] = line[k] + (x - s * up[v]) * 0.6), (next[k + 1] = line[k + 1] + (y - s * up[v + 1]) * 0.6), (next[k + 2] = line[k + 2] + (z - s * up[v + 2]) * 0.6)
    }
    line.set(next)
  }
  for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) at[e[i * 5 + k] * 3 + c] += line[i * 3 + c] - first[i * 3 + c]
  trim(made.hems, at, up)
  if (made.hems.edges) calm(made, at, up)
  if (made.hems.beside) inward(made.hems, made.edge, at, g.attributes.aLimb.array), (g.attributes.aLimb.needsUpdate = true)
  // The edge turns from facing out to facing sideways, so it looks rolled.
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [t[i], t[i + 1], t[i + 2]]
    if (!made.rim[a]) continue
    const ax = at[a * 3], ay = at[a * 3 + 1], az = at[a * 3 + 2], ux = at[b * 3] - ax, uy = at[b * 3 + 1] - ay, uz = at[b * 3 + 2] - az, vx = at[c * 3] - ax, vy = at[c * 3 + 1] - ay, vz = at[c * 3 + 2] - az
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = 1 / (hypot(x, y, z) || 1)
    for (const v of [a, b, c]) (up[v * 3] += x * l), (up[v * 3 + 1] += y * l), (up[v * 3 + 2] += z * l)
  }
  for (let i = 0; i < n; i++) if (made.rim[i]) {
    const l = 1 / (hypot(up[i * 3], up[i * 3 + 1], up[i * 3 + 2]) || 1)
    for (let c = i * 3; c < i * 3 + 3; c++) up[c] *= l
  }
  delete g.userData.skin
  if (way) reroute(way.kit, g, way.routes, P, N, Object.fromEntries(['skinIndex', 'skinWeight', ...FOLDS].map((k) => [k, skin[k]])))
  ;(g.userData.fitted ??= new Float32Array(at.length)).set(at)
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true
  return g
}

// A sock goes over all toes together: its front lies on the smallest rounded shape around them.
const ROUND = Array.from({ length: 320 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 320, r = Math.sqrt(1 - y * y), a = i * 2.39996
  return [r * Math.cos(a), y, r * Math.sin(a)]
})
function toecap(made, at, up) {
  const r = made.rest.array
  for (const side of [1, -1]) {
    const list = [], c = [0, 0, 0], high = new Float32Array(ROUND.length).fill(-9)
    for (let i = 0; i < made.count; i++) if (r[i * 3] * side > 0 && r[i * 3 + 2] > 0.1 && r[i * 3 + 1] < 0.2 && !made.rim[i]) list.push(i)
    if (list.length < 9) continue
    // The middle of the ball of the foot: in front of it is every toe, whole.
    for (let k = 0; k < 3; k++) {
      let lo = 9, hi = -9
      for (const i of list) if (r[i * 3 + 2] > 0.105 && r[i * 3 + 2] < 0.125) (lo = min(lo, at[i * 3 + k])), (hi = max(hi, at[i * 3 + k]))
      c[k] = (lo + hi) / 2
    }
    for (const i of list) for (let d = 0; d < ROUND.length; d++) high[d] = max(high[d], (at[i * 3] - c[0]) * ROUND[d][0] + (at[i * 3 + 1] - c[1]) * ROUND[d][1] + (at[i * 3 + 2] - c[2]) * ROUND[d][2])
    for (const i of list) {
      const k = i * 3, x = at[k] - c[0], y = at[k + 1] - c[1], z = at[k + 2] - c[2]
      let far = 9, best = 0
      for (let d = 0; d < ROUND.length; d++) {
        const s = x * ROUND[d][0] + y * ROUND[d][1] + z * ROUND[d][2]
        if (s > 1e-5 && high[d] / s < far) (far = high[d] / s), (best = d)
      }
      const w = ease(0.105, 0.15, r[k + 2]), s = 1 + (far - 1) * w
      ;(at[k] = c[0] + x * s), (at[k + 1] = c[1] + y * s), (at[k + 2] = c[2] + z * s)
      for (let j = 0; j < 3; j++) up[k + j] += (ROUND[best][j] - up[k + j]) * w
    }
  }
}

/** Moves cloth that was sewn as `base` along with the skin, whose points went `by` and whose normals turned by `turn`. */
export function ride({ count, from, share }, base, by, turn, fitted, { position, normal }) {
  const { at, up } = base, to = position.array, out = normal.array
  for (let i = 0, k = 0; i < count; i++, k += 3) {
    let x = 0, y = 0, z = 0, a = up[k], b = up[k + 1], c = up[k + 2]
    for (let j = i * 6, end = j + 6; j < end; j++) {
      const s = share[j]
      if (!s) break
      const v = from[j] * 3
      ;(x += by[v] * s), (y += by[v + 1] * s), (z += by[v + 2] * s), (a += turn[v] * s), (b += turn[v + 1] * s), (c += turn[v + 2] * s)
    }
    const l = 1 / (Math.sqrt(a * a + b * b + c * c) || 1)
    ;(to[k] = fitted[k] = at[k] + x), (to[k + 1] = fitted[k + 1] = at[k + 1] + y), (to[k + 2] = fitted[k + 2] = at[k + 2] + z)
    ;(out[k] = a * l), (out[k + 1] = b * l), (out[k + 2] = c * l)
  }
  position.needsUpdate = normal.needsUpdate = true
}

// Light on small relief, as three.js does for bump maps. `slope` is how much higher the next pixel lies.
export const BUMP = `
{
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), across = cross(py, normal), over = cross(normal, px);
  float area = dot(px, across) * faceDirection;
  normal = normalize(abs(area) * normal - sign(area) * (slope.x * across + slope.y * over));
}`

// The finish of each piece takes the place of the one for the whole material.
const PHYSICAL = [['= specularIntensity;', '= gloss.y;'], ['material.sheenColor = sheenColor;', 'material.sheenColor = glow;'], ['clamp( sheenRoughness,', 'clamp( gloss.z,']].reduce((s, [a, b]) => {
  if (!s.includes(a)) throw new Error(`three.js has no "${a}" any more`)
  return s.replace(a, b)
}, T.ShaderChunk.lights_physical_fragment)
/** How wide the trim along the edges is, in metres. The edges of tops count no further than 12 mm inwards, those of shorts 20. */
export const trimmed = (c, underwear) => (underwear ? 0.006 + 0.0048 * c.trimWidth : 0.0068 + 0.012 * c.trimWidth)
/** The cloth of any piece: its colour, weave, finish and trim are those of fabric.js, one set for the top and one for the bottom. */
export function fabric({ over = 0, fluff = false } = {}) {
  const pair = (Kind) => [new Kind(), new Kind()]
  const material = new T.MeshPhysicalMaterial({ roughness: 0.88, specularIntensity: 0.5, sheen: 0.6, sheenRoughness: 0.55, side: T.DoubleSide }), u = { uMannequin: { value: false }, uBands: { value: 0 }, uQuilt: { value: new T.Vector3() }, uFluff: { value: 0 }, uShells: { value: 1 }, uFabricOpacity: { value: new T.Vector2() }, uPrint: { value: pair(T.Vector2) }, uInk: { value: pair(T.Color) }, uDye: { value: pair(T.Color) }, uTrim: { value: pair(T.Color) }, uGlow: { value: pair(T.Color) }, uWeave: { value: pair(T.Vector4) }, uFinish: { value: pair(T.Vector4) }, uTrimFinish: { value: pair(T.Vector3) }, uSet: { value: new T.Vector4() }, uSize: { value: new T.Vector2() }, uPull: { value: new T.Vector2() } }
  material.userData.uniforms = u
  // Along the edges of underwear is a real cord instead, see hems.js.
  const bound = (wide, on) => (on ? -0.01 : wide)
  material.userData.dress = (d, wear, own) => {
    u.uMannequin.value = !!d.fabricMannequin
    u.uSet.value.set(...wear.set)
    u.uSize.value.set(wear.arm, wear.leg)
    // How strongly straps and band pull the cups into lines, and how thick their lining is, which hides those.
    u.uPull.value.set(max(0, d.tightness) * (1.15 - 0.8 * d.stretch) * (1 - 0.6 * d.lining), d.lining)
    const { garment } = wear
    u.uBands.value = garment?.bands ? d[settingsOf(garment)][garment.bands] : 0
    ;(own ? [own, own] : cloths(d)).forEach((c, i) => {
      const [rough, specular, sheenRough, sheen] = finish(c.shine)
      u.uFabricOpacity.value.setComponent(i, max(0, min(1, c.opacity)))
      u.uPrint.value[i].set(...printOf(c))
      u.uInk.value[i].set(c.ink)
      u.uDye.value[i].set(c.colour)
      u.uTrim.value[i].set(c.trim)
      u.uGlow.value[i].set(c.colour).lerp(new T.Color('#d8ddff'), 0.22).multiplyScalar(sheen)
      u.uWeave.value[i].set(c.texture, c.softness, WEAVES.indexOf(c.weave), bound(trimmed(c, !own && d.underwear), !own && d.underwear && d.style !== 'bodysuit'))
      u.uFinish.value[i].set(rough, specular, sheenRough, c.shine)
      u.uTrimFinish.value[i].set(...finish(c.trimShine))
      if (!i) Object.assign(material, { roughness: rough, specularIntensity: specular, sheenRoughness: sheenRough })
    })
    const sheer = u.uFabricOpacity.value.x < 1 || u.uFabricOpacity.value.y < 1
    material.userData.sheer = sheer
    if (material.userData.solid) material.userData.solid.transparent = sheer
    if (material.transparent !== sheer) {
      material.transparent = sheer
      material.needsUpdate = true
    }
  }
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    // Only cloth that hangs has a cut. That on the skeleton has as many attributes as a phone can take.
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', ahead(over ? 'uAhead' : '0.0025')).replace('#include <common>', '#include <common>\nuniform float uAhead;\nattribute vec3 aRest, aLimb, aBodyRest;\n#ifndef USE_SKINNING\nattribute vec3 aCut;\n#endif\nattribute float aPiece;\nvarying vec3 vRest, vLimb, vCut, vBodyRest;\nvarying float vPiece;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest; vBodyRest = aBodyRest;\nvLimb = aLimb;\nvPiece = aPiece;\n#ifdef USE_SKINNING\nvCut = vec3(0.0);\n#else\nvCut = aCut;\n#endif')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest, vLimb, vCut, vBodyRest;
varying float vPiece;
uniform bool uMannequin;
${INSERTS}
uniform vec2 uFabricOpacity, uPrint[2];
uniform float uBands;
uniform vec3 uQuilt;
uniform vec3 uInk[2], uDye[2], uTrim[2], uGlow[2], uTrimFinish[2];
uniform vec4 uWeave[2], uFinish[2];
uniform vec4 uSet;
uniform vec2 uSize;
vec4 cloth, gloss; // of this piece: texture, softness, weave and how wide its trim is; roughness, specular, roughness of the sheen, and shine
vec3 glow;
uniform vec2 uPull;
vec2 slope = vec2(0.0);
float elastic = 0.0, uneven = 1.0;
${STRANDS}
${EDGES}
${PRINTED}
// Where on the cloth: around the body, arm or leg, and along it. The pattern of a leg goes around that leg.
vec2 weave(vec3 r, float a) { return a > 0.0 ? vec2(r.z, a) : vec2(atan(r.x, r.z - 0.02) * 0.14, r.y); }
vec2 weaveLeg(vec3 r) {
  // Along the foot it goes on towards the toes.
  float down = clamp((0.8 - r.y) / 0.73, 0.0, 1.0), along = r.y - (1.0 - smoothstep(0.04, 0.13, r.y)) * max(0.0, r.z - 0.03);
  return vec2(atan(abs(r.x) - 0.1 - 0.075 * down, r.z - 0.01 - 0.01 * down) * 0.09 * sign(r.x) + 2.0 * sign(r.x), along);
}
// Where on its pattern a point is, in metres, and in z how far it is all around the cloth there, or 0.
vec3 placed(vec3 r, float a, float leg) {
  if (${has('made')}) return vec3(vLimb.xy, 0.0);
  if (${has('hangs')} && vCut.z < -0.5) return vec3(vCut.xy, 0.0);
  if (${has('hangs')} && vCut.z > 0.0) {
    // A skirt is cut from eight panels, each part of a ring: so a print keeps its size where it gets wider. x is the way around, y how
    // far it is to the middle of the ring, and z how much of a full one all the panels are.
    float panel = 0.7854, way = (mod(vCut.x, panel) - panel * 0.5) * vCut.z;
    return vec3(vCut.y * sin(way) + 0.31 * floor(vCut.x / panel), -vCut.y * cos(way), 0.0);
  }
  if (leg > 0.5) return vec3(weaveLeg(r), 0.5655);
  // A sleeve begins a little down the arm, as if it were sewn on there.
  if (a > 0.05) {
    // Around the arm, whose lower half goes forwards.
    bool fore = a > 0.24;
    vec3 along = fore ? vec3(0.508, -0.525, 0.683) : vec3(0.664, -0.747, 0.0), up = normalize(vec3(0.747, 0.664, 0.0) - along * dot(vec3(0.747, 0.664, 0.0), along));
    vec3 from = vec3(abs(r.x), r.yz) - (fore ? vec3(0.339, 1.14, 0.02) : vec3(0.179, 1.32, 0.02));
    return vec3(atan(dot(from, cross(along, up)), dot(from, up)) * 0.048 * sign(r.x), a, 0.3016);
  }
  return vec3(weave(r, -1.0), 0.8796);
}
// From one pixel to the next, without the jump where the cloth has come all the way around.
vec2 pace(vec2 d, float round) { return vec2(d.x - round * floor(d.x / round + 0.5), d.y); }
// Light and dark fibres spun together, which run along the rows. What is finer than a pixel is left out, and
// coarser flecks then show more, so cloth that turns away or is far off does not go flat.
float fleck(vec2 w, vec2 size, vec2 dx, vec2 dy) {
  vec2 p = max(abs(dx), abs(dy)) * size;
  return (strand(w.yx * size.yx + size.x * 0.013) - 0.5) * (1.0 - smoothstep(0.5, 1.4, max(p.x, p.y)));
}
float marls(vec2 w, vec2 dx, vec2 dy) {
  return fleck(w, vec2(520.0, 2100.0), dx, dy) * 0.8 + fleck(w, vec2(330.0, 1150.0), dx, dy) * 0.7 + fleck(w, vec2(150.0, 520.0), dx, dy) * 0.3 + fleck(w, vec2(90.0, 230.0), dx, dy) * 0.14;
}
// The holes of a mesh, in rows that are shifted by half: 1 in a hole and 0 on the threads around it.
float hole(vec2 w) {
  vec2 g = w / vec2(0.0015, 0.0013);
  g.x += 0.5 * mod(floor(g.y), 2.0);
  return 1.0 - smoothstep(0.24, 0.4, length(fract(g) - 0.5));
}
// Fine creases that fan out from where a strap or the band pulls, at p.
float fan(vec2 at, vec2 p, float reach) {
  vec2 v = at - p;
  float r = length(v), turn = atan(v.x, abs(v.y) + 0.004);
  return (strand(vec2(turn * 5.5 + p.x * 90.0, r * 9.0)) + 0.5 * strand(vec2(turn * 12.0 + p.y * 70.0, r * 16.0)) - 0.75) * exp(-r / reach) * smoothstep(0.006, 0.022, r);
}
// A cup slides on its band, so there it lies in small pleats, which run up towards its tip.
float pleats(vec3 r) {
  float up = r.y - UNDERBUST - 0.004, t = clamp(up / 0.137, 0.0, 0.85), x = (r.x - mix(0.07, 0.086, t)) / (1.0 - t);
  return (strand(vec2(x * 170.0, up * 14.0)) + 0.55 * strand(vec2(x * 390.0 + 5.0, up * 22.0)) - 0.77) * exp(-max(up, 0.0) / 0.017) * smoothstep(-0.001, 0.002, up);
}
// How wide the ribs of wool are, so that a whole number of them goes around a leg, and how fine the threads are, in metres.
const float WALE = 0.5655 / 38.0;
// Nylon with a thicker thread every few millimetres, both ways, so that a hole cannot run on. The threads between them are too fine to see.
float ripstop(vec2 w, float px) {
  vec2 g = abs(fract(w / 0.0045) - 0.5) * 0.0045;
  float soft = max(0.00028, 0.7 * px);
  return 5.0 * (0.00028 / soft) * max(1.0 - smoothstep(0.0, 2.0 * soft, g.x), 1.0 - smoothstep(0.0, 2.0 * soft, g.y)) + 0.3 * cos(6.283 * w.x / 0.0006) * cos(6.283 * w.y / 0.0006) * (1.0 - smoothstep(0.2, 0.6, px / 0.0006));
}
float fine() { return cloth.z > 4.5 ? 0.0006 : cloth.z > 3.5 ? 0.006 : cloth.z > 2.5 ? 0.0011 : cloth.z > 1.5 ? 0.0015 : cloth.z > 0.5 ? 0.00075 : 0.00045; }
// Elastic shows on shirts and shorts. The cord along the edges of underwear covers it.
float elasticAt(vec3 r, float a, float l) { return ${has('elastic')} ? bandOf(vPiece, r, a, l, uSet) : -1.0; }
// How far inside the edges it is. What has round edges knows that from how it lies on the body, so its trim is as wide all along.
float within = 0.0;
float edging(vec3 r, float a, float l) { return ${has('rounded')} ? within : edgeOf(vPiece, r, a, l, uSet); }
// Its relief in metres. px is how much of the cloth one pixel shows; what is finer than that is left out.
float relief(vec3 at, vec2 w, float a, float l, float px) {
  vec3 r = vec3(abs(at.x), at.yz);
  float d = edging(r, a, l), b = elasticAt(r, a, l), e = smoothstep(-0.0004, 0.0004, b), loose = ${much('looseness')};
  float c = fract(w.x / 0.0012) - 0.5, near = 1.0 - smoothstep(0.25, 0.7, px / 0.0012), knit;
  if (${has('corded')}) {
    // The edges are bound with a round cord, see hems.js, and the cloth is gathered where it is sewn to it.
    float flat_ = smoothstep(cloth.w - 0.0008, cloth.w + 0.0006, d);
    float size = fine(), threads = 0.7 * cos(6.283 * (w.x + 0.4 * w.y) / size);
    if (cloth.z > 4.5) threads = 1.6 * ripstop(w, px);
    else if (cloth.z > 2.5 && cloth.z < 3.5) threads = 1.5 * cos(6.283 * (w.x + w.y) / size);
    else if (cloth.z > 1.5) threads = -2.2 * hole(w);
    else if (cloth.z > 0.5) threads = 1.4 * cos(6.283 * (w.y / size + abs(fract(w.x / size) - 0.5) * 1.1)) * (0.4 + 0.6 * cos(6.283 * (fract(w.x / size) - 0.5)));
    threads *= size / 0.0012;
    near = 1.0 - smoothstep(0.25, 0.7, px / size);
    float soft = cloth.y * cloth.y, gather = ${has('cups')} && at.z > 0.0 ? 0.0019 * (0.45 + cloth.y) * (1.0 - 0.55 * uPull.y) * pleats(r) : 0.0;
    float cups = 0.0;
    if (${has('cups')} && at.z > 0.0) {
      float ahead = smoothstep(0.02, 0.06, at.z);
      vec2 p = vec2(r.x, r.y);
      float pulls = fan(p, vec2(0.084, 1.284), 0.03) + 0.8 * fan(p, vec2(0.124, 1.146), 0.026) + 0.7 * fan(p, vec2(0.022, 1.146), 0.022);
      cups += ahead * 0.0023 * uPull.x * pulls;
    }
    // Soft cloth is never quite even.
    float waves = cups + 0.0011 * soft * (strand(vec2((w.y + w.x * 0.5) * 34.0, w.x * 14.0)) - 0.5);
    return flat_ * (0.00006 * cloth.x * near * threads + gather + waves) + (1.0 - flat_) * 0.00005 * cloth.x * near * cos(6.283 * (w.x + w.y) / 0.0015);
  }
  // Rows of small v shapes, or slanting lines for twill. Elastic has upright ribs.
  if (cloth.z > 3.5 && cloth.z < 4.5) {
    // Thick ribs of large stitches, with loose hairs.
    vec2 s = vec2(w.x / WALE, w.y / 0.006);
    float rib = cos(6.283 * s.x), v = abs(fract(s.x * 2.0) - 0.5);
    return cloth.x * (0.0017 * rib + (0.00028 * cos(6.283 * (s.y + v * 0.9)) * (0.6 + 0.4 * rib) + 0.0001 * strand(w * vec2(900.0, 1300.0))) * (1.0 - smoothstep(0.3, 0.8, px / 0.003))) * (1.0 - smoothstep(0.3, 0.9, px / WALE))
      + loose * (0.35 + cloth.y) * strand(vec2(w.y * 26.0, w.x * 9.0)) - 0.0016 * exp(-max(d, 0.0) / 0.0018);
  }
  if (cloth.z > 4.5) knit = ripstop(w, px);
  else if (cloth.z > 2.5) knit = cos(6.283 * (w.x + w.y) / 0.0016);
  else if (cloth.z > 1.5) knit = -2.0 * hole(w);
  else if (cloth.z < 0.5) knit = 0.6 * cos(6.283 * (w.x + w.y) / 0.0012);
  else knit = cos(6.283 * (w.y / 0.0011 + abs(c) * 1.1)) * (0.4 + 0.6 * cos(6.283 * c));
  loose *= 0.35 + cloth.y;
  float puckers = 0.0;
  if (uQuilt.x > 0.0) {
    // Thin cloth puckers along the seams of padding.
    vec2 c = vec2(w.x / uQuilt.x, -w.y / uQuilt.y);
    if (uQuilt.z > 1.5) c = vec2(c.x + c.y, c.x - c.y);
    vec2 to = (0.5 - abs(fract(c) - 0.5)) * uQuilt.xy;
    float along = uQuilt.z > 1.5 ? c.x * uQuilt.x : w.x, row = floor(c.y + 0.5), seam = to.y;
    puckers = strand(vec2(along * 150.0 + row * 7.0, seam * 40.0)) * exp(-seam / 0.011) + 0.5 * strand(vec2(along * 330.0 + row * 3.0, seam * 60.0)) * exp(-seam / 0.006);
    if (uQuilt.z > 0.5) puckers += strand(vec2(w.y * 150.0 + floor(c.x + 0.5) * 7.0, to.x * 40.0)) * exp(-to.x / 0.011);
    puckers = 0.0024 * puckers - 0.0012 * exp(-min(seam, uQuilt.z > 0.5 ? to.x : 1.0) / 0.0011) + 0.0016 * strand(vec2(w.x * 26.0 + w.y * 14.0, w.y * 34.0));
  }
  float h = mix(knit * 0.00015 * cloth.x, cos(6.283 * w.x / 0.0017) * 0.00011, e) * near;
  h += mix(0.0, 0.0005 + 0.00016 * cos(6.283 * b / 0.0048), e);
  h += (1.0 - e) * loose * (strand(vec2((w.y + w.x * 0.45) * 26.0, w.x * 9.0)) + 0.4 * strand(vec2((w.y - w.x * 0.8) * 60.0, w.x * 22.0 + 5.0)));
  h += (1.0 - e) * puckers;
  // The edge is rolled, and a hem is sewn beside it.
  h -= 0.0011 * exp(-max(d, 0.0) / 0.0013) + 0.00035 * (1.0 - e) * exp(-pow((d - cloth.w) / 0.0007, 2.0));
  return h;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  int which = ${has('lower')} ? 1 : 0;
  cloth = uWeave[which];
  gloss = uFinish[which];
  glow = uGlow[which];
  vec3 r = vec3(abs(vRest.x), vRest.yz), dx = dFdx(vRest), dy = dFdy(vRest);
  vec2 limb = max(vec2(-1.0), vLimb.xy) * uSize, lx = dFdx(vLimb.xy) * uSize, ly = dFdy(vLimb.xy) * uSize;
  // Where a piece is only a strip, its trims leave room for the cloth between them, unless it is to be edging only.
  if (${has('whole')}) cloth.w = min(cloth.w, mix(3.0, 0.36, min(1.0, 6.0 * fract(uSet.w))) * max(0.004, legLine(0.0, r.y, r.z, uSet.y, uSet.w, uSet.z)));
  // A string is edging only, also where two of them meet.
  if (${has('whole')}) cloth.w = max(cloth.w, 0.0092 * (1.0 - smoothstep(-0.03, 0.0, r.z)) * max(stringy(uSet.z, uSet.w), (1.0 - min(1.0, 6.0 * fract(uSet.w))) * (1.0 - smoothstep(0.008, 0.02, r.x))));
  float px = max(length(dx), length(dy)), leg = ${has('legs')} ? 1.0 - smoothstep(0.79, 0.85, r.y) : 0.0;
  // What has no sleeves has one pattern all over.
  float arm = ${has('sleeveless')} ? -9.0 : limb.x;
  vec2 w = weave(vRest, arm), wx = pace(weave(vRest + dx, arm + lx.x) - w, 0.8796), wy = pace(weave(vRest + dy, arm + ly.x) - w, 0.8796);
  if (${has('made')}) (w = vLimb.xy), (wx = dFdx(vLimb.xy)), (wy = dFdy(vLimb.xy));
  if (${has('hangs')} && vCut.z < -0.5) (w = vCut.xy), (wx = dFdx(vCut.xy)), (wy = dFdy(vCut.xy)), (px = max(px, max(length(wx), length(wy))));
  vec2 q = weaveLeg(vRest), qx = pace(weaveLeg(vRest + dx) - q, 0.5655), qy = pace(weaveLeg(vRest + dy) - q, 0.5655);
  float h = 0.0, marled = 0.0;
  within = vLimb.z;
  slope = vec2(0.0);
  if (leg < 1.0) {
    h = relief(vRest, w, limb.x, limb.y, px);
    vec2 beside = vec2(0.0);
    within = vLimb.z + dFdx(vLimb.z);
    beside.x = relief(vRest + dx, w + wx, limb.x + lx.x, limb.y + lx.y, px);
    within = vLimb.z + dFdy(vLimb.z);
    beside.y = relief(vRest + dy, w + wy, limb.x + ly.x, limb.y + ly.y, px);
    within = vLimb.z;
    slope += (1.0 - leg) * (beside - h);
    marled += (1.0 - leg) * marls(w, wx, wy);
  }
  if (leg > 0.0) {
    h = relief(vRest, q, limb.x, limb.y, px);
    slope += leg * (vec2(relief(vRest + dx, q + qx, limb.x + lx.x, limb.y + lx.y, px), relief(vRest + dy, q + qy, limb.x + ly.x, limb.y + ly.y, px)) - h);
    marled += leg * marls(q, qx, qy);
  }
  if (leg > 0.5) w = q;
  float d = edging(r, limb.x, limb.y), b = elasticAt(r, limb.x, limb.y);
  elastic = smoothstep(-0.0004, 0.0004, b);
  // No cloth shines evenly all over.
  uneven = 0.75 + 0.7 * strand(vec2((w.y - w.x * 0.4) * 55.0, w.x * 21.0)) * (1.0 - smoothstep(0.008, 0.03, px)) + 0.25 * strand(vec2(w.y * 260.0, w.x * 90.0)) * (1.0 - smoothstep(0.002, 0.006, px));
  if (${has('elastic')}) uneven = mix(1.0, uneven, smoothstep(0.1, 0.4, gloss.w));
  float c = fract(w.x / 0.0012) - 0.5, near = 1.0 - smoothstep(0.25, 0.7, px / 0.0012);
  // Along the edges, and on elastic, is the trim.
  float inner = min(smoothstep(cloth.w - 0.0008, cloth.w + 0.0006, d), 1.0 - elastic), far = 1.0 - smoothstep(0.25, 0.8, px / 0.0018), spun = cloth.z > 0.5 && (cloth.z < 1.5 || cloth.z > 2.5) && cloth.z < 4.5 ? cloth.x : 0.0;
  bool wool = cloth.z > 3.5 && cloth.z < 4.5;
  vec3 plain = uDye[which];
  if (uPrint[which].x > 0.5) {
    vec3 at = placed(vRest, arm, leg);
    plain = printed(plain, uInk[which], at.xy, at.z, uPrint[which], max(length(dFdx(vViewPosition)), length(dFdy(vViewPosition))));
  }
  // Stripes along the upper edge, below its elastic.
  if (uBands > 0.5 && ${has('bands')}) {
    float s = (d - 0.036) / 0.026, soft = 0.6 * px / 0.026 + 0.004;
    plain = mix(plain, uInk[which], step(-0.2, s) * step(s, uBands - 0.3) * smoothstep(-soft, soft, 0.23 - abs(fract(s) - 0.25)));
  }
  diffuseColor.rgb = mix(uTrim[which], plain, inner);
  vec3 own = uTrimFinish[which];
  gloss.xyz = mix(own, gloss.xyz, inner);
  // Behind the holes of a mesh is a darker lining. Knitted cloth is a little mottled. From far away only the mean is left.
  if (cloth.z > 1.5 && cloth.z < 2.5) diffuseColor.rgb *= 1.0 - inner * (0.25 + 0.6 * cloth.x) * mix(0.33, hole(w), far);
  else if (${has('corded')}) diffuseColor.rgb *= 1.0 + inner * spun * 0.3 * marled;
  // Less light comes in beside the binding, and between the pleats.
  if (${has('corded')}) diffuseColor.rgb *= 1.0 - 0.3 * exp(-max(d - 0.0015, 0.0) / 0.0012);
  if (${has('cups')} && vRest.z > 0.0) diffuseColor.rgb *= 1.0 + 0.45 * min(0.2, pleats(r)) * (1.0 - 0.55 * uPull.y);
  if (${has('elastic')}) {
    diffuseColor.rgb *= mix(1.0 + 0.26 * spun * marled, 0.88 + 0.06 * cos(6.283 * w.x / 0.0017) * near, elastic);
    if (wool) {
      // Dark between the ribs and between the stitches.
      float rib = cos(6.283 * w.x / WALE), v = abs(fract(w.x * 2.0 / WALE) - 0.5), broad = 1.0 - smoothstep(0.3, 0.9, px / WALE), clear = 1.0 - smoothstep(0.3, 0.8, px / 0.003);
      diffuseColor.rgb *= 1.0 - inner * cloth.x * (0.2 + broad * (0.24 - 0.34 * rib) + clear * (0.05 - 0.07 * cos(6.283 * (w.y / 0.006 + v * 0.9))));
    } else
    diffuseColor.rgb *= 1.0 - (1.0 - elastic) * min(0.35, 0.36 * spun) * mix(0.2, smoothstep(0.3, 0.5, abs(c)), near);
    // Darker where elastic meets jersey, at the seam and at the edge.
    diffuseColor.rgb *= (1.0 - 0.3 * exp(-pow(b / 0.0009, 2.0))) * (1.0 - 0.2 * (1.0 - elastic) * exp(-pow((d - cloth.w) / 0.0006, 2.0)) * (0.6 + 0.4 * step(0.35, fract((w.x + w.y) / 0.0032))));
  }
  // Blend the outer surface directly over the figure. Bindings and elastic stay solid.
  diffuseColor.a *= mix(1.0, uFabricOpacity[which], inner);
  diffuseColor.rgb *= gl_FrontFacing || ${has('corded')} || ${has('toes')} ? 1.0 : 0.45;
}`)
      // Light goes a little way through and around threads, so shade begins softly.
      .replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace(DIRECT[1], `
	float turned = max(0.0, (dot(geometryNormal, directLight.direction) + 0.35) / 1.35);
	reflectedLight.directDiffuse += turned * directLight.color * BRDF_Lambert(material.diffuseColor);`))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min(1.0, gloss.x * mix(1.0, 0.86, elastic) * uneven);')
      .replace('#include <lights_physical_fragment>', PHYSICAL)
      // Underwear is never seen from inside, nor are socks, whose folds between the toes lie flat on each other. Where it is gathered a sliver of it may be folded over, which looks like the cloth beside it.
      .replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ?', `gl_FrontFacing || ${has('corded')} || ${has('toes')} ?`))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= mix(1.0, ${has('rounded')} ? 1.0 : vLimb.z, 0.5);\nreflectedLight.indirectSpecular *= ${has('rounded')} ? 1.0 : vLimb.z;`)
  }
  if (fluff) {
    const before = material.onBeforeCompile
    material.onBeforeCompile = (s) => {
      before(s)
      const change = (k, a, b) => {
        if (!s[k].includes(a)) throw new Error(`The cloth has no "${a}" any more`)
        s[k] = s[k].replace(a, b)
      }
      change('vertexShader', 'uniform float uAhead;', 'uniform float uAhead;' + FLUFF.vertex)
      change('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>' + FLUFF.move.replace('BOBBLE', `(${has('made', 'aPiece')} ? aRest.x : 0.0)`))
      change('fragmentShader', '// Where on the cloth: around the body', FLUFF.fragment + '\n// Where on the cloth: around the body')
      // Most of it is the gaps between fibres, which are found first: then the rest need not be worked out. Fibres are dark at the root, where
      // little light gets, and too fine to have ribs.
      change('fragmentShader', '  float h = 0.0, marled = 0.0;', '  float d0 = edgeOf(vPiece, r, limb.x, limb.y, uSet);\n  if (vLong < 0.0003 || (d0 < 0.002 && vCut.z == 0.0) || fibre(leg > 0.5 ? q : w, px) < 0.5) discard;\n  float h = 0.0, marled = 0.0;')
      change('fragmentShader', '  if (leg < 1.0) {', '  if (false) {')
      change('fragmentShader', '  if (leg > 0.0) {', '  if (false) {')
      change('fragmentShader', '  diffuseColor.a *= mix(1.0, uFabricOpacity[which], inner);', '  diffuseColor.rgb *= mix(0.8, 1.06, vOut);\n  diffuseColor.a *= mix(1.0, uFabricOpacity[which], inner);')
    }
  }
  // What lies further out is drawn a little nearer, see ahead() in cords.js.
  u.uAhead = { value: 0.0095 + 0.0015 * max(0, over - 1) }
  material.customProgramCacheKey = () => (over ? 'cloth over' : 'cloth') + (fluff ? ' fluff' : '')
  return material
}
