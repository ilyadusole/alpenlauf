// Tracks are remembered, and the pistes get more of them through the day.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Past, Traffic } from '../dist/src/tracks.js'
import { loadWorld } from '../dist/src/world.js'

const all = (past, ...box) => {
  const list = []
  past.within(...box, (d, o) => list.push([...d.subarray(o, o + 11)]))
  return list
}
{
  // Short straight steps become longer pieces, without a gap.
  const past = new Past(1000)
  for (let i = 0; i < 400; i++) past.add(i / 4, 3, (i + 1) / 4, 3, 0.1, 0.02, 0, 0, 1, i, 0)
  const list = all(past, -10, -10, 110, 10).sort((a, b) => a[0] - b[0])
  assert.ok(list.length <= 134, `${list.length} pieces for 100 m`)
  assert.equal(list[0][0], 0)
  assert.equal(list.at(-1)[2], 100)
  for (let i = 1; i < list.length; i++) assert.equal(list[i][0], list[i - 1][2])
  // Only what touches the rectangle.
  assert.ok(all(past, 40, 0, 42, 8).every((p) => p[2] > 39 && p[0] < 43))
  assert.equal(all(past, 40, 5, 42, 8).length, 0)
  // A corner is kept.
  past.add(100, 3, 100, 3.25, 0.1, 0.02, 0, 0, 1, 400, 0)
  assert.equal(all(past, 99, 3.2, 101, 4).filter((p) => p[3] === 3.25).length, 1)
  past.drop((x) => x < 50)
  assert.equal(all(past, -10, -10, 45, 10).length, 0)
  assert.ok(all(past, 60, -10, 110, 10).length > 40)
}
{
  // The oldest are forgotten, and what is found is never one that was overwritten.
  const past = new Past(100)
  for (let i = 0; i < 5000; i++) past.add(i * 2, 0, i * 2 + 2, 0, 0.1, 0.02, 0, 0, 1, i, 0)
  assert.equal(all(past, -10, -5, 9000, 5).length, 0)
  assert.equal(all(past, 9000, -5, 11000, 5).length, 100)
}

const world = await loadWorld(async (f) => {
  const b = await readFile(new URL('../dist/world/' + f, import.meta.url))
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length)
})
const traffic = new Traffic(world)
const tracks = (box, wear, cover = 0, coarse = false) => {
  const list = []
  traffic.within(...box, wear, cover, coarse, (...p) => list.push(p))
  return list
}
const around = (p, r) => [p.x - r, p.z - r, p.x + r, p.z + r]
for (const run of world.runs) {
  const p = world.onRun(run, run.length / 2), box = around(p, 14), [none, noon, night] = [0, 0.45, 1].map((w) => tracks(box, w)), deepest = (l) => Math.max(0, ...l.map((t) => t[5]))
  assert.equal(none.length, 0, 'groomed overnight')
  if (run.snow === 'mogul') continue
  assert.ok(noon.length > 20 && night.length > noon.length * 1.5, `${run.name}: ${noon.length} tracks at midday, ${night.length} at night`)
  assert.ok(deepest(night) < 0.11, `${run.name}: ruts ${deepest(night)} m deep`) // deeper ones would close again, as powder does
  if (!run.snow) assert.ok(deepest(night) > deepest(noon), `${run.name}: deeper ruts by the evening`)
  // On the piste, and nowhere else.
  for (const [ax, az] of night) if (ax > box[0] && ax < box[2] && az > box[1] && az < box[3]) assert.ok(world.sample(world.edge, ax, az) < 1.5, `${run.name}: a track ${world.sample(world.edge, ax, az)} m outside`)
  // New snow covers them.
  assert.ok(tracks(box, 1, 0.02).length < night.length * 0.5)
  assert.equal(tracks(box, 1, 0.12).length, 0)
}
{
  // Drawn strip by strip, they are the same tracks as drawn all at once.
  const p = world.onRun(world.runs[0], 900), [x0, z0, x1, z1] = around(p, 16), key = (t) => t.join()
  const whole = new Set(tracks([x0, z0, x1, z1], 0.8).map(key)), parts = new Set()
  for (let x = x0; x < x1; x += 2) for (const t of tracks([x, z0, x + 2, z1], 0.8)) parts.add(key(t))
  assert.deepEqual([...parts].sort(), [...whole].sort())
}
console.log('Tracks: remembered, forgotten in order, and more of them through the day')
