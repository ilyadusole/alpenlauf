// Cloth on another core: the same as without one, only later. And if there is none, or it gives up, the game does it by itself.
import assert from 'node:assert/strict'
import { sewn, Net } from '../dist/src/net.js'
import { readFileSync } from 'node:fs'
import { Away, Core, together } from '../dist/src/away.js'
import { packed } from '../dist/src/packed.js'
import { resolveObjectURL } from 'node:buffer'

// A strip of cloth that is held at the top.
const g = { position: [], normal: [], bone: [], hold: [], index: [], free: [], room: [], down: [], over: [], give: 0.5 }
for (let r = 0; r < 8; r++) for (let a = 0; a < 6; a++) {
  g.position.push(a * 0.05, 1 - r * 0.06, 0), g.normal.push(0, 0, 1), g.bone.push(0, 0, 0, 0), g.hold.push(255, 0, 0, 0), g.free.push(r * 0.01), g.room.push(0.005), g.down.push(0, -1, 0), g.over.push(0)
  if (r && a) { const i = r * 6 + a; g.index.push(i - 7, i, i - 1, i - 7, i - 6, i) }
}
const cloth = sewn([g]), SIZE = cloth.n * 6, STEP = 1 / 60, how = (i) => [Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, Math.sin(i / 6) * 0.2, 0, 0, 1), [0, -1, 0], [0.5, 0, -1], 4, [1, 0, -12]]

// Questions are written down a little less exactly.
const same = (a, b, what) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-5), what)

// The real worker, run here: what is sent waits until `work` is called. Like between two cores, things are copied or given away.
globalThis.onmessage = null
globalThis.postMessage = () => {}
await import('../dist/src/net-worker.js')
const answer = globalThis.onmessage
function other(hello = true) {
  const sent = [], worker = { ended: false, sent, postMessage: (data, give) => sent.push(structuredClone(data, { transfer: give || [] })), terminate: () => (worker.ended = true) }
  if (hello) setTimeout(() => worker.onmessage({ data: {} }))
  worker.work = () => {
    globalThis.postMessage = (data, give) => worker.onmessage({ data: structuredClone(data, { transfer: give }) })
    while (sent.length) answer({ data: sent.shift() })
  }
  return worker
}

{
  const worker = other(), core = new Core([() => worker]), away = new Away(cloth, SIZE, core), here = new Net(cloth)
  // Nothing is asked before it is there.
  assert.ok(!core.worker && !worker.sent.length)
  await core.ready
  let moved = 0
  for (let i = 0; i < 200; i++) {
    const before = here.way.slice()
    away.step(STEP, ...how(i))
    same(away.way, before, `at ${i} it is as it was one picture ago`)
    here.step(STEP, ...how(i))
    worker.work()
    moved = Math.max(moved, ...away.way)
  }
  same(away.way, here.way, 'the same as here')
  assert.ok(moved > 0.01 && core.ok, 'it moves, and the other core does it')

  // Busy for three pictures: the last shape stays, nothing piles up, and then it makes up for the time.
  const last = away.way
  for (let i = 200; i < 203; i++) away.step(STEP, ...how(i))
  assert.equal(worker.sent.length, 1)
  assert.equal(away.way, last)
  worker.work()
  away.step(0, ...how(203))
  assert.equal(worker.sent[0].ask[0], 0, 'no time at all is passed on')
  worker.work()
  for (let i = 204; i < 207; i++) away.step(STEP, ...how(i))
  worker.work()
  away.step(STEP, ...how(207))
  assert.ok(Math.abs(worker.sent[0].ask[0] - 0.05) < 1e-6, 'never more than it may be at once')

  // Another one takes its place while an answer is on its way.
  away.dispose()
  const next = new Away(cloth, SIZE, core), was = away.way
  next.step(STEP, ...how(0))
  worker.work()
  assert.equal(away.way, was)
  assert.ok(next.ask && !worker.ended)
}

// None at all, one that fails, and one that never answers.
const none = () => { throw new Error('not allowed') }
for (const [name, start, fail] of [['none', none], ['fails', other, (w) => w.onerror({ message: 'broken' })], ['silent', other]]) {
  let worker
  const core = new Core([() => (worker = start())]), away = new Away(cloth, SIZE, core)
  await core.ready
  let since = -1
  for (let i = 0; i < 600; i++) {
    if (i === 20) fail?.(worker)
    const done = away.step(STEP, ...how(i))
    if (!done && since < 0) since = i
    assert.ok(done || since >= 0 && i >= since)
  }
  assert.ok(name === 'none' ? since === 0 : name === 'fails' ? since === 20 : since > 450 && since < 500, `${name}: not there from ${since} on`)
  assert.ok(!core.ok && !away.known && (!worker || worker.ended))
  assert.deepEqual(core.why, [{ none: 'not allowed', fails: 'broken', silent: 'no answer' }[name]])
  away.dispose()
}

// The first way doesn't work, the second one does.
{
  let good
  const bad = other(false), core = new Core([none, () => (setTimeout(() => bad.onerror({})), bad), async () => (good = other())]), away = new Away(cloth, SIZE, core)
  for (let i = 0; i < 3; i++) away.step(STEP, ...how(i))
  await core.ready
  away.step(STEP, ...how(3))
  good.work()
  assert.ok(core.ok && bad.ended && away.known && away.ask && away.way.some((v) => v))
  assert.deepEqual(core.why, ['not allowed', 'did not load'])
}

// All in one piece, it does the same.
{
  const text = together(['math', 'net', 'serve', 'net-worker'].map((name) => readFileSync(new URL(`../dist/src/${name}.js`, import.meta.url), 'utf8'))), got = [], here = new Net(cloth)
  const ask = new Function('postMessage', `let onmessage\n${text}\nreturn onmessage`)((data) => got.push(data))
  assert.deepEqual(got, [{}])
  ask({ data: { id: 1, cloth } })
  for (let i = 0; i < 30; i++) {
    const [bones, below, push, blow, air] = how(i), way = new Float32Array(cloth.n * 6)
    ask({ data: { id: 1, way, ask: Float32Array.of(STEP, ...below, ...push, blow, ...air, ...bones) } })
    here.step(STEP, ...how(i))
    same(way, here.way, 'in one piece')
  }
}
// Modules with all they import, each at an address in memory.
{
  const files = {
    'https://a/src/one.js': "import * as T from 'three'\nimport {\n  b,\n} from './two.js'\nimport './body/three.js'\nexport { c } from \"./body/three.js\"\nconst words = 'made from \"wool\"'",
    'https://a/src/two.js': "import{b as c}from'./body/three.js'", 'https://a/src/body/three.js': "import { x } from '../../lib/t.js'", 'https://a/lib/t.js': 'export const x = 1',
    'https://a/src/ring.js': "import './ring2.js'", 'https://a/src/ring2.js': "import './ring.js'",
  }, asked = [], load = async (at) => (asked.push(at), files[at] ?? assert.fail(at))
  const { url, free } = await packed('https://a/src/one.js', { three: 'https://a/lib/t.js' }, load), one = await resolveObjectURL(url).text()
  assert.deepEqual(asked.sort(), Object.keys(files).slice(0, 4).sort(), 'each is loaded once')
  assert.ok((one.match(/blob:/g) || []).length === 4 && /^import \* as T from "blob:/.test(one) && one.includes('made from "wool"'), one)
  free()
  assert.equal(resolveObjectURL(url), undefined)
  await assert.rejects(packed('https://a/src/ring.js', {}, load), /import each other/)
}
console.log('Away: all checks passed')
