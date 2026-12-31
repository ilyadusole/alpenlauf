// Graphics settings picked one by one, on top of a level.
import assert from 'node:assert/strict'
import { TIERS, PARTS, levels, usual, tidy, write, read, quality } from '../dist/src/graphics.js'

const used = Object.values(PARTS).flatMap((p) => p.keys)
assert.equal(new Set(used).size, used.length, 'no two settings change the same thing')
for (const tier of Object.keys(TIERS)) for (const touch of [false, true]) {
  // Nothing picked: the level as it is.
  const plain = quality(tier, {}, touch), t = TIERS[tier]
  for (const k of Object.keys(t)) if (k !== 'dig' && k !== 'samples' && k !== 'sway') assert.deepEqual(plain[k], t[k], `${tier} ${k}`)
  assert.equal(plain.most, t.pixels)
  assert.equal(plain.sway, tier === 'high' && !touch ? 'live' : 'recorded')
  assert.equal(plain.dig, touch ? 1024 : t.dig)
  assert.equal(plain.samples, touch ? (tier === 'high' ? 2 : 0) : t.samples)
  for (const part of Object.keys(PARTS)) for (const level of Object.keys(levels(part, touch))) {
    const own = tidy({ [part]: level }, tier, touch), q = quality(tier, { [part]: level }, touch)
    assert.deepEqual(own, level === usual(part, tier, touch) ? {} : { [part]: level })
    assert.deepEqual(read(write(own)), own)
    // Only what belongs to it changes, and what the level is made of stays.
    for (const k of new Set([...Object.keys(q), ...Object.keys(plain)])) if (k !== 'most' && !PARTS[part].keys.includes(k)) assert.deepEqual(q[k], plain[k], `${tier}, ${part} ${level}: ${k}`)
    assert.equal(q.lite, t.lite)
    assert.equal(q.most, q.pixels)
    assert.ok(q.least <= q.first && q.first <= q.most && !(touch && q.samples > 2))
    // On Low, the panorama draws all the trees further off.
    if (t.lite) assert.deepEqual([q.trees.slice(2), q.woods], [t.trees.slice(2), t.woods])
    assert.ok(q.trees.every((r, i) => !i || r > q.trees[i - 1]))
  }
}
assert.equal(quality('high', { shadows: 'low' }, false).casts, undefined)
assert.equal(quality('low', { shadows: 'high' }, true).casts, 'full')
// Whatever was stored or stands in the address, only what exists counts.
for (const bad of [null, undefined, {}, { sharp: 'most' }, { fog: 'high' }, { smooth: 'constructor' }, { constructor: 'low' }, read('x'), read('sharp.high.low'), read('__proto__.high'), read(null)]) assert.deepEqual(tidy(bad, 'low', true), {})
assert.deepEqual(tidy({ smooth: 'high' }, 'low', true), {}, 'too much for a phone')
assert.deepEqual(read('sharp.high,trees.low'), { sharp: 'high', trees: 'low' })
console.log('Graphics: all checks passed')
