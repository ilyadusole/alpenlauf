// The sound of the skis follows the snow, the speed and the turn.
import assert from 'node:assert/strict'
import { skiSound, lumps } from '../dist/src/ski-sound.js'
import { SNOW } from '../dist/src/world.js'

const on = (type, o = {}) => ({ x: 3, z: 8, speed: 18, edge: 0, slip: 0, brake: 0, load: 1, sink: type === 'powder' ? 0.5 : 0, air: false, crash: 0, rail: null, snow: { type, ...SNOW[type], light: 0.7 }, ...o })
const every = (s) => Object.values(s).flatMap((v) => (typeof v === 'object' ? Object.values(v) : v))
const hard = ['corduroy', 'ice', 'mogul', 'crust']

for (const type of Object.keys(SNOW)) {
  // Always sensible numbers, standing still, at full speed, or in a wild turn.
  for (const speed of [0, 3, 18, 60]) for (const edge of [-1.3, 0, 1.3]) for (const brake of [0, 1]) for (const turn of [0, 4])
    for (const v of every(skiSound(on(type, { speed, edge, brake, slip: edge }), turn, 1))) assert.ok(Number.isFinite(v) && v >= 0, type)
  // Nothing to hear from the skis while they are not moving over snow.
  for (const o of [{ speed: 0 }, { air: true }, { crash: 1 }, { rail: {} }]) {
    const s = skiSound(on(type, { edge: 1, brake: 1, ...o }), 1)
    for (const k of ['glide', 'cut', 'scrape', 'shudder', 'drum', 'grains', 'scratch']) assert.equal(s[k].loud, 0, type + ' ' + k)
    assert.equal(s.plough, 0)
  }
  // Faster is louder and higher.
  const slow = skiSound(on(type, { speed: 6 })), fast = skiSound(on(type, { speed: 26 }))
  assert.ok(fast.glide.loud > slow.glide.loud * 1.5 && fast.glide.hz > slow.glide.hz * 1.15, type)
  // Going straight no edge is to be heard; the harder the turn, the more, and the higher.
  const [none, some, lots] = [[0, 0], [0.45, 0.3], [0.95, 0.9]].map(([edge, turn]) => skiSound(on(type, { edge }), turn))
  assert.ok(none.cut.loud === 0 && none.shudder.loud === 0 && some.cut.loud > 0 && lots.cut.loud + lots.shudder.loud > some.cut.loud * 2 && lots.cut.hz > some.cut.hz, type)
  // It is the turning that counts, not only the angle of the ski, and left is like right.
  const held = on(type, { edge: 0.7 })
  assert.ok(skiSound(held, 0.9).cut.loud > skiSound(held, 0.1).cut.loud, type)
  assert.deepEqual(skiSound(on(type, { edge: -0.7 }), -0.9), skiSound(held, 0.9))
}
// Each snow has a sound of its own: ice the highest and hardest, powder the softest.
const glides = Object.keys(SNOW).map((t) => skiSound(on(t)).glide.hz)
for (const a of glides) assert.equal(glides.filter((b) => Math.abs(b / a - 1) < 0.15).length, 1, 'too much alike')
const turn = (type, wear = 0, o = {}) => skiSound(on(type, { edge: 0.95, ...o }), 0.8, wear)
for (const t of hard) assert.ok(turn('ice').shudder.loud >= turn(t).shudder.loud && turn(t).shudder.loud > 0, t)
for (const t of ['powder', 'slush']) assert.equal(turn(t, 1).shudder.loud, 0, t)
assert.ok(turn('powder').plough > turn('corduroy').plough + 0.2)
// Packed snow chatters where it is rough: more so once the piste has been skied all day, and hardly under new snow.
const spot = (goal) => { for (let x = 0; ; x += 0.7) if (Math.abs(lumps(x, 5) - goal) < 0.04) return { x, z: 5 } }
const smooth = turn('corduroy', 0, spot(0.05)).shudder.loud, rough = turn('corduroy', 0, spot(0.95)).shudder.loud, worn = turn('corduroy', 0.9, spot(0.95)).shudder.loud
assert.ok(rough > smooth * 2 && worn > rough * 1.8, [smooth, rough, worn].join())
const soft = { ...on('corduroy').snow, hard: 0.45 }
assert.ok(turn('corduroy', 0, { snow: soft }).shudder.loud < turn('corduroy').shudder.loud * 0.2)
// Ice is dry: steel scratching, next to nothing of the low rush that wet or loose snow makes.
for (const t of Object.keys(SNOW)) if (t !== 'ice') assert.ok(turn('ice').scratch.loud > turn(t).scratch.loud * 3 && turn('ice').weight < turn(t).weight / 3, t)
for (const t of ['powder', 'slush']) assert.equal(turn(t).scratch.loud, 0, t)
assert.equal(turn('ice').plough, 0)
// Quicker with speed; a skid judders more slowly than a carve; not at all at a walk.
assert.ok(turn('ice', 0, { speed: 26 }).shudder.rate > turn('ice', 0, { speed: 12 }).shudder.rate + 4)
const stop = skiSound(on('ice', { brake: 1, slip: 1 }))
assert.ok(stop.shudder.loud > 0.3 && stop.shudder.rate < turn('ice').shudder.rate)
assert.equal(turn('ice', 0, { speed: 4 }).shudder.loud, 0)
console.log('Sound of the skis: all checks passed')
