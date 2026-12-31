// The design of a skier: only what is safe gets through, everything on offer exists, and cloth stays on the body.
import assert from 'node:assert/strict'
import { strapped, belted, bareBelt, intoBoots, shorts, tidy, start, ready, surprise, range, offers, meant, reach, sleeve, hemline, thermals, sockTop, warmTop, lens, COVER, AMOUNT, UNUSUAL, unusual, daring, UNDERLAYER, SLIDERS, STUFF, CHOICES, PLACES, OUTFITS, waistline, cropped, tucked, layers, gathered } from '../dist/src/look.js'
import { settle, stuffs, FABRICS } from '../dist/src/fabric.js'
import { sketch, outfit } from '../dist/src/sketch.js'

for (const bad of [null, undefined, 1, 'x', [], {}, { body: {}, face: {} }, { body: [], face: {}, kit: {} }]) assert.equal(tidy(bad), null)
const odd = tidy({ body: { age: 5, height: NaN, waist: 99, constructor: 1, bust: '1' }, face: { skin: 'red', hair: '#ABCDEF', brows: 9, style: 'mohawk' }, kit: { cut: 'constructor', cloth: 'wool', jacket: '#123', panel: '#012345', under: 'nothing', extra: 1 } })
assert.deepEqual(odd.body, { age: 18, waist: range('waist')[1] }, 'everyone is an adult, and no slider goes past its end')
assert.equal(tidy({ body: {}, face: { pores: 7, rosy: 'x' }, kit: {} }).face.pores, 1)
assert.equal(tidy({ body: {}, face: { pores: 7, rosy: 'x' }, kit: {} }).face.rosy, 0.5)
assert.deepEqual([odd.face.skin, odd.face.hair, odd.face.brows, odd.face.style], ['#d3a087', '#ABCDEF', 1, ''])
const usual = ready('classic')
assert.deepEqual([odd.kit.cut, odd.kit.cloth, odd.kit.jacket, odd.kit.panel, odd.kit.under], [usual.cut, 'wool', usual.jacket, '#012345', 'thermals'])
assert.deepEqual(Object.keys(odd.kit).sort(), Object.keys(usual).sort())
assert.deepEqual(tidy(JSON.parse(JSON.stringify(odd))), odd, 'nothing changes the second time')
assert.equal(new Set(SLIDERS).size, SLIDERS.length)

const whole = (kit, name) => {
  for (const [k, [, list]] of Object.entries(CHOICES)) assert.ok(Object.hasOwn(list, kit[k]), `${name}: ${k} is ${kit[k]}`)
  for (const [, , colours] of Object.values(PLACES)) for (const c in colours) assert.match(kit[c], /^#[0-9a-f]{6}$/i, `${name}: ${c}`)
}
for (const name in OUTFITS) {
  whole(ready(name), name)
  assert.equal(ready(name).under, 'thermals')
  assert.deepEqual(tidy(start(name)), start(name))
  assert.match(outfit(name), /^<svg/)
}
// How clothes are cut: from -1 to 1, and usual in between.
assert.equal(new Set(AMOUNT).size, AMOUNT.length)
for (const k of AMOUNT) {
  assert.equal(usual[k], 0, k)
  assert.equal(tidy({ ...start('classic'), kit: { [k]: 0.4 } }).kit[k], 0.4)
  for (const v of [2, NaN, '1', null]) assert.equal(tidy({ ...start('classic'), kit: { [k]: v } }).kit[k], 0, k)
}
for (const list of Object.values(UNDERLAYER)) for (const [k, [, least, middle, most]] of Object.entries(list)) {
  assert.ok(least <= middle && middle <= most, k)
  assert.deepEqual([-1, 0, 1].map((v) => +meant({ [k]: v }, k).toFixed(6)), [least, middle, most], k)
}
for (const fit of Object.keys(CHOICES.fit[1])) if (fit !== 'none') assert.ok(reach({ ...usual, fit, legLong: 1 }) > reach({ ...usual, fit, legLong: -1 }), fit)
for (const v of [-1, -0.5, 0, 1]) for (const cover of [undefined, 1.06]) {
  // However short they are, tops and thermals cover the chest.
  for (const cut of Object.keys(CHOICES.cut[1])) assert.ok(hemline({ ...usual, cut, topLong: v, cover }) <= (cover ?? COVER) + 1e-9, cut + ' ends too high')
  for (const sleeves of ['long', 'short', 'bare']) assert.ok(thermals({ ...usual, sleeves, baseArms: v }).sleeve > -0.11, 'thermals end before the shoulder')
  assert.ok(thermals({ ...usual, baseLong: v, cover }).hem <= (cover ?? COVER) + 1e-9, 'thermals end too high')
}
// Layers come off from the outside in, and the underlayer stays on.
assert.deepEqual(layers(ready('classic')).map(([name, kit]) => [name, kit.cut, kit.fit, kit.under]), [['Jacket', 'none', 'loose', 'thermals'], ['Trousers', 'none', 'none', 'thermals']])
assert.deepEqual(layers({ ...usual, cut: 'none', fit: 'skirt' }).map(([name]) => name), ['Skirt'])
assert.deepEqual(layers({ ...usual, cut: 'none', fit: 'none' }), [])
// Fitted trousers go over the boots or into them. Cut short they show socks, and then there is nothing to choose there.
const fitted = { ...usual, fit: 'fitted' }, into = { ...fitted, cuffs: 'into' }
assert.ok(reach(into) > reach(fitted) && intoBoots(into) && !intoBoots(fitted) && !intoBoots({ ...usual, cuffs: 'into' }))
assert.ok(offers('cuffs', fitted) && !offers('cuffs', usual) && !offers('cuffs', { ...into, legLong: -1 }) && offers('socks', { ...into, legLong: -1 }))
assert.ok(offers('legFlare', fitted) && !offers('legFlare', into) && offers('legs', fitted, 'sides') && !offers('legs', usual, 'sides'))
assert.deepEqual(layers(fitted).map(([name]) => name).at(-1), 'Trousers')
// Loose and slim trousers can be gathered at the hem, a little or a lot. That is no wide hem then.
for (const fit of Object.keys(CHOICES.fit[1])) {
  const kit = { ...usual, fit, hem: 'gathered' }, can = fit === 'loose' || fit === 'slim'
  assert.deepEqual([offers('hem', kit), gathered(kit)], [can, can ? 0.5 : null], fit)
  if (can) assert.ok(offers('legGather', kit) && !offers('legFlare', kit) && offers('legFlare', { ...kit, hem: 'open' }) && !offers('legGather', { ...kit, hem: 'open' }) && gathered({ ...kit, legGather: -1 }) === 0 && gathered({ ...kit, legGather: 1 }) === 1)
}
// The waist: lower or higher where it is seen, and under a top never so high that it comes through.
for (const cut of Object.keys(CHOICES.cut[1])) for (const topLong of [-1, 0, 1]) {
  const at = [-1, -0.5, 0, 0.5, 1].map((legWaist) => waistline({ ...usual, cut, topLong, legWaist })), seen = cut === 'none' || cropped({ ...usual, cut, topLong })
  for (let i = 1; i < 5; i++) assert.ok(seen ? at[i] > at[i - 1] - 1e-9 : at[i] === at[0], cut)
  assert.ok((!seen || at[0] > 0.9) && at[4] < 1.11 && (cut === 'none' || at[4] < Math.max(0.931, hemline({ ...usual, cut, topLong }) + 0.061)), cut + ' waist')
  assert.equal(offers('legWaist', { ...usual, cut, topLong }), seen, cut)
}
assert.ok(waistline({ ...usual, cut: 'none', legWaist: 1 }) - waistline({ ...usual, cut: 'none', legWaist: -1 }) > 0.16, 'a low waist is much lower than a high one')
// Shorts: from very short to below the knee, wider and lower as wanted, and always with a leg, however they are set.
assert.ok(reach({ ...usual, fit: 'shorts', legLong: -1 }) < 0.12 && reach({ ...usual, fit: 'shorts', legLong: 1 }) > 0.55)
for (const sewn of Object.keys(CHOICES.sewn[1])) for (const legLong of [-1, 0, 1]) for (const legCrotch of [-1, 0, 1]) {
  const at = [-1, 0, 1].map((legRoom) => shorts({ ...usual, fit: 'shorts', sewn, legLong, legCrotch, legRoom })), { to, how } = at[1]
  assert.ok(at[0].spread < at[1].spread && at[1].spread < at[2].spread && at[2].spread > 2 * at[0].spread, 'the width of shorts')
  assert.ok(to < 0.83 && to > 0.2 && how.inseam >= 0.02 && how.drop >= 0 && (how.tight > 0) === (legCrotch < 0), 'the cut of shorts')
}
for (const [k, sewn] of [['legGather', 'gathered'], ['legPleats', 'pleats'], ['legPress', 'box'], ['sewnAt', 'box']]) {
  assert.ok(offers(k, { ...usual, fit: 'shorts', sewn }) && !offers(k, { ...usual, fit: 'shorts', sewn: sewn === 'gathered' ? 'box' : 'gathered' }) && !offers(k, { ...usual, fit: 'skirt', sewn }), k)
}
// The wider a T-shirt, the longer it is and its sleeves, up to something to throw over. Shorts and trousers still reach well up under it.
for (const topLong of [0, 1]) {
  const worn = [-1, 0, 1].map((topRoom) => ({ ...usual, cut: 'tee', topLong, topRoom }))
  assert.ok(hemline(worn[2]) <= hemline(worn[1]) && hemline(worn[1]) === hemline(worn[0]) && hemline(worn[2]) > 0.69, 'the hem of a T-shirt')
  assert.ok(sleeve(worn[2]) > sleeve(worn[1]), 'the sleeves of a T-shirt')
  for (const kit of worn) assert.ok(waistline(kit) > Math.max(0.929, hemline(kit) + 0.059), 'bottoms under a T-shirt')
}
assert.ok(sockTop({ sockHigh: 1 }) < 0.2 && sockTop({ sockHigh: -1 }) > 0.7 && sockTop({}) > 0.5, 'socks go from the ankle to the thigh')
assert.ok(warmTop({ ...usual, fit: 'shorts', warmHigh: 1 }) < warmTop({ ...usual, fit: 'shorts', warmHigh: -1 }), 'leg warmers have a height')
assert.ok(warmTop({ ...usual, fit: 'shorts', legLong: 1, warmHigh: 1 }) > reach({ fit: 'shorts', legLong: 1 }), 'leg warmers begin below the shorts')
assert.ok(lens({ lensSolid: -1 })[0] < 0.1 && lens({ lensSolid: 1 })[0] === 1 && lens({ lensMirror: 1 })[1] === 1, 'lenses can be clear, solid and mirrors')
// Straps hold up socks that go over the knee, on somebody who wears more than swimwear.
const tall = { ...usual, fit: 'shorts', socks: 'plain', sockHigh: 0.7, sockHold: 'straps' }
assert.ok(strapped(tall) && strapped({ ...tall, fit: 'none', under: 'thermals' }) && daring(tall).includes('socks'), 'straps')
for (const less of [{ sockHold: 'none' }, { socks: 'none' }, { sockHigh: 0 }, { fit: 'loose' }, { fit: 'none', under: 'swim' }, { fit: 'none', under: 'suit' }]) assert.ok(!strapped({ ...tall, ...less }), JSON.stringify(less))
assert.ok(!offers('calves', usual) && offers('calves', { ...usual, fit: 'shorts' }), 'leg warmers are for bare calves')
assert.ok(belted({ ...tall, fit: 'leggings', cut: 'none' }) && !belted({ ...tall, cut: 'none' }) && !belted({ ...tall, fit: 'leggings', cut: 'jumper' }) && offers('beltCut', tall) && offers('strapCut', tall) && !offers('beltCut', usual), 'the belt shows over leggings, and not under a long top')
for (const cut of ['shell', 'jumper', 'tee', 'tank', 'none']) for (const legWaist of [-1, 0, 1]) assert.ok(belted(bareBelt({ ...tall, cut, legWaist, topLong: 1 })), `the belt can be shown with ${cut}`)
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
for (let i = 0; i < 300; i++) {
  const kit = surprise(rnd)
  whole(kit, 'by chance')
  assert.equal(kit.under, 'thermals')
}
// What is unusual to ski in is hidden at first, place by place. The rest has enough to choose from, and chance keeps to it.
for (const [place, all] of Object.entries(UNUSUAL)) for (const [k, l] of Object.entries(all)) {
  if (!AMOUNT.includes(k)) assert.ok(l.every((n) => n in CHOICES[k][1] && unusual(k, n)) && Object.keys(CHOICES[k][1]).some((n) => !unusual(k, n)), k)
  else assert.ok(l[0] >= -1 && l[1] <= 1 && !unusual(k, 0) && unusual(k, l[0] > -1 ? -1 : 1), k)
  assert.ok(!unusual(k, usual[k]) && place in PLACES)
}
assert.deepEqual(Object.keys(OUTFITS).map((n) => daring(ready(n)).join()), ['', '', '', '', 'trousers,socks'])
for (const fit of ['loose', 'slim', 'fitted']) assert.ok(offers('cuffs', { ...usual, fit: 'fitted', legLong: UNUSUAL.trousers.legLong[0] }) && reach({ ...usual, fit, legLong: UNUSUAL.trousers.legLong[0] }) > 0.62, `${fit} trousers reach the boots`)
for (const cut of ['shell', 'jumper', 'tee']) assert.ok(!cropped({ ...usual, cut, topLong: UNUSUAL.jacket.topLong[0] }), `a ${cut} reaches the waist`)
for (let i = 0; i < 300; i++) {
  const open = [[], ['jacket'], ['trousers', 'socks']][i % 3], kit = surprise(rnd, open)
  whole(kit, 'by chance')
  assert.ok(daring(kit).every((p) => open.includes(p)), `${daring(kit)} with ${open} open`)
}
// Every choice has a drawing, whatever else is picked.
for (const [k, [, list]] of Object.entries(CHOICES)) for (const n in list) for (const cut of Object.keys(CHOICES.cut[1])) {
  const s = sketch(k, n, { ...usual, cut })
  assert.ok(s.startsWith('<svg') && !/undefined|NaN/.test(s), `${k} ${n}`)
}
for (const cut of Object.keys(CHOICES.cut[1])) for (const cloth of Object.keys(CHOICES.cloth[1])) assert.ok(stuffs({ ...usual, cut, cloth }).every((f) => f && f.stiff > 0))

// A sheet of cloth around a post: it hangs down in folds, and never goes into the post.
for (const [name, stuff] of Object.entries(FABRICS)) {
  const around = 24, down = 12, R = 0.1, P = new Float32Array(around * down * 3), N = P.slice(), Q = P.slice(), triangles = [], points = []
  for (let r = 0; r < down; r++) for (let a = 0; a < around; a++) {
    const i = r * around + a, t = (a / around) * 2 * Math.PI, x = Math.cos(t), z = Math.sin(t)
    points.push(i)
    P.set([x * R, 1 - r * 0.03, z * R], i * 3), N.set([x, 0, z], i * 3), Q.set([x * (R + 0.02), 1 - r * 0.03, z * (R + 0.02)], i * 3)
    if (r) for (const v of [i, i - around, r * around + ((a + 1) % around), i - around, i - around - a + ((a + 1) % around), r * around + ((a + 1) % around)]) triangles.push(v)
  }
  const was = Q.slice()
  settle(Q, { P, N, points, triangles, stiff: stuff.stiff, size: () => 1 + stuff.ease, pull: () => [0, -1, 0], held: (i) => (i < around ? 1 : 0), floor: () => 0.005 })
  let moved = 0
  for (const i of points) {
    const off = Math.hypot(Q[i * 3], Q[i * 3 + 2])
    assert.ok(off > R + 0.0035 && off < R + 0.12, `${name}: ${off.toFixed(3)} m from the middle`)
    const by = Math.hypot(...[0, 1, 2].map((c) => Q[i * 3 + c] - was[i * 3 + c]))
    if (i < around) assert.ok(by < 0.012, `${name} is held at the top, but moved ${by}`)
    moved = Math.max(moved, by)
  }
  assert.ok(moved > 0.002, `${name} hangs`)
}
assert.ok(['cloth', 'weft'].every((k) => Object.keys(CHOICES[k][1]).every((n) => n in FABRICS)) && ['topPrint', 'legPrint'].every((k) => CHOICES[k][1] === CHOICES.basePrint[1]))
// Underlayers can be made of every fabric and have every pattern of the body designer, as they are there.
{
  const { FABRICS, PRINTS } = await import('../dist/src/body/fabric.js')
  assert.deepEqual(Object.fromEntries(Object.entries(STUFF).map(([k, { weave, baseSoft: softness, baseGive: stretch, baseShine: shine, baseWeave: texture }]) => [k === 'knit' ? 'cotton' : k, [CHOICES.baseCloth[1][k], { weave, texture, softness, stretch, shine }]])), Object.fromEntries(Object.entries(FABRICS).map(([k, [name, { weight: _, ...f }]]) => [k, [name, f]])))
  assert.deepEqual(CHOICES.basePrint[1], Object.fromEntries(Object.entries(PRINTS).map(([k, [name]]) => [k, name])))
}
// A bodysuit covers the chest and all of the front, however it is cut.
{
  const { bodysuit } = await import('../dist/src/body/bodysuit.js'), { suitEdge, ...cuts } = UNDERLAYER.suit, names = Object.keys(cuts)
  for (let n = 0; n < 2 ** names.length; n++) {
    const set = bodysuit.lengths(Object.fromEntries(names.map((k, i) => [k, cuts[k][n >> i & 1 ? 3 : 1]])))
    for (let a = 0; a < 6.3; a += 0.3) assert.ok(bodysuit.edge(0.099 + 0.02 * Math.cos(a), 1.204 + 0.02 * Math.sin(a), 0.13, -1, -1, ...set) > 0.015, `the chest, cut ${n}`)
    for (const [y, half] of [[0.8, 0.019], [0.84, 0.024], [0.88, 0.028]]) assert.ok(bodysuit.edge(half, y, 0.08, -1, -1, ...set) > 0, `the front at ${y}, cut ${n}`)
  }
}
console.log('Designs and cloth: all checks passed')
