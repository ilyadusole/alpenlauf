// Skis real runs in the game and writes down how the clothes hang, 20 times a second, next to how the skier stands then.
//   node tools/cloth-lab/ride.mjs <folder> <name> '<kit>'      e.g. ride.mjs /tmp/lab tee '{"cut":"tee","topRoom":1,"fit":"leggings","neck":"none"}'
// fit.py reads what it writes. It also measures what the cloth costs, and what it would cost the game if a worker did it.
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { extname, join } from 'node:path'

const { chromium } = createRequire(import.meta.url)('playwright')
const [folder, name, kit = '{}'] = process.argv.slice(2), dist = new URL('../../dist', import.meta.url).pathname
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' }
// Cloth on another core: it gets how the skier stands, and sends back where the cloth is.
const WORKER = `import { Net } from './net.js'
let net
onmessage = ({ data: d }) => {
  if (d.net) return void (net = new Net(d.net))
  for (let i = 0; i < d.times; i++) net.step(1 / 60, d.bones, d.below, d.force, 5, d.air)
  const way = net.way.slice()
  postMessage(way, [way.buffer])
}`
const server = createServer(async (q, a) => {
  const path = new URL(q.url, 'http://x').pathname
  try {
    a.writeHead(200, { 'content-type': TYPES[extname(path)] || (path === '/' ? 'text/html' : 'application/octet-stream') })
    a.end(path === '/src/lab-worker.js' ? WORKER : await readFile(join(dist, path === '/' ? 'index.html' : path)))
  } catch { a.end() }
}).listen(0)
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 200, height: 120 } })
page.on('pageerror', (e) => console.log('error', e.message))
await page.goto(`http://localhost:${server.address().port}/?still&graphics=low`)
await page.waitForFunction(() => window.lauftal && document.body.classList.contains('ready'), null, { timeout: 60000 })

const cost = await page.evaluate(async (more) => {
  window.requestAnimationFrame = () => 0
  const T = await import('three'), { loadBodies } = await import('./src/body/body.js'), { skier: tailor } = await import('./src/tailor.js'), { start } = await import('./src/look.js'), { Skeleton, BONES, boneIndex } = await import('./src/skeleton.js')
  const look = start('classic'), game = lauftal, { skier, world, p: me, input: { held } } = game
  Object.assign(look.kit, more)
  const made = tailor((await loadBodies()).create({ ...look.body, clothes: { skin: look.face.skin } }), look)
  // Here the cloth may not be a picture late, so it has to stay on this core.
  const Other = window.Worker
  window.Worker = undefined
  game.stage.quality.sway = 'live'
  skier.become(made, look.kit)
  const few = made.skirt?.few, m = new T.Matrix4(), v = new T.Vector3(), [H, L, R] = ['hips', 'thighL', 'thighR'].map((n) => boneIndex[n]), parents = BONES.map((b) => (b.parent ? boneIndex[b.parent] : -1))
  // Everything as on the standing body: how far worn clothes are from their place, and where hanging ones are.
  const shape = () => {
    const out = [], net = skier.loose?.here, all = skier.felt.bones
    if (net) for (let i = 0; i < net.way.length; i += 6) out.push(net.way[i], net.way[i + 1], net.way[i + 2])
    if (few) for (let i = 0; i < few.at.length; i++) {
      const t = few.share[i * 2], r = few.share[i * 2 + 1] * t
      for (let c = 0; c < 16; c++) m.elements[c] = all[H].elements[c] * (1 - t) + all[L].elements[c] * (t - r) + all[R].elements[c] * r
      v.fromBufferAttribute(skier.sway.geometry.attributes.position, few.at[i])
      v.set(-v.x, v.y, -v.z).applyMatrix4(m.invert())
      out.push(v.x, v.y, v.z)
    }
    return out
  }
  // How each bone is turned against its parent, which way is down, what pulls, how fast it goes | the air, gusts, two clocks, bumps.
  const q = new T.Quaternion(), pose = () => {
    const { felt } = skier, out = []
    parents.forEach((p, i) => {
      q.setFromRotationMatrix(p < 0 ? felt.bones[i] : m.copy(felt.bones[p]).invert().multiply(felt.bones[i]))
      const s = q.w < 0 ? -1 : 1
      out.push(q.x * s, q.y * s, q.z * s)
    })
    return [...out, ...felt.below.toArray(), ...felt.force.toArray(), me.speed / 20, ...felt.air, felt.gust, skier.loose?.here?.time || 0, skier.sway?.here.time || 0, me.vy]
  }
  // Down the middle of a run, weaving, with tucks, brakes and jumps. `each` is called for every picture.
  window.ski = (runs, seed, each) => {
    const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    game.weather.time = 'morning'
    game.weather.set('blue')
    for (const run of runs.map((r) => world.runs[r])) {
      let at = 60, left = 0, swing = 1, key = ''
      const o = world.onRun(run, at), fast = 10 / Math.hypot(o.dx, o.dz)
      game.place(o.x, o.z, Math.atan2(o.dx, -o.dz))
      Object.assign(me, { vx: o.dx * fast, vz: o.dz * fast })
      for (let i = 0; i < 900; i++) {
        if (left-- <= 0) {
          const mood = any()
          left = Math.round((1 + any() * 2) * 60), swing = 0.25 + any() * 0.5, key = mood < 0.2 ? 'ArrowUp' : mood > 0.9 ? 'ArrowDown' : ''
        }
        held.clear()
        if (key) held.add(key)
        if (i % 170 > 160) held.add('Space')
        let best = 1e9
        for (let s = at; s < at + 6; s++) {
          const a = world.onRun(run, s), d = (a.x - me.x) ** 2 + (a.z - me.z) ** 2
          if (d < best) (best = d), (at = s)
        }
        const to = world.onRun(run, at + 22), turn = Math.atan2(to.x - me.x, -(to.z - me.z)) + swing * Math.sin((i / 60) * 2.1) * (key === 'ArrowUp' ? 0.2 : 1) - me.yaw, d = Math.atan2(Math.sin(turn), Math.cos(turn))
        if (Math.abs(d) > 0.06) held.add(d > 0 ? 'ArrowRight' : 'ArrowLeft')
        game.tick(1 / 60, false)
        each(i)
      }
    }
    held.clear()
  }
  window.record = (runs, seed) => {
    const X = [], F = []
    window.ski(runs, seed, (i) => i > 30 && i % 3 === 0 && (X.push(shape()), F.push(pose())))
    return [X, F].map((rows) => {
      const all = new Uint8Array(Float32Array.from(rows.flat()).buffer)
      let text = ''
      for (let i = 0; i < all.length; i += 32768) text += String.fromCharCode(...all.subarray(i, i + 32768))
      return [btoa(text), rows[0].length]
    })
  }
  // What it costs, in milliseconds for each picture.
  const middle = (list) => +list.sort((a, b) => a - b)[list.length >> 1].toFixed(2), took = { worn: [], hanging: [] }
  const states = []
  for (const [k, o] of [['worn', skier.loose], ['hanging', skier.sway]]) if (o) {
    const real = o.follow.bind(o)
    o.follow = (...how) => { const t = performance.now(); real(...how); took[k].push(performance.now() - t) }
  }
  window.ski([3], 5, (i) => { const { felt } = skier; if (i % 4 === 0) states.push({ bones: felt.list.slice(), below: felt.below.toArray(), force: felt.force.toArray(), air: [...felt.air] }) })
  const out = { points: made.net.n + (few ? few.at.length : 0), ...Object.fromEntries(Object.entries(took).filter(([, l]) => l.length).map(([k, l]) => [k, middle(l)])) }
  if (made.net.n) {
    // `times` 4 is for something four times as dear.
    const worker = new Other(new URL('./src/lab-worker.js', document.baseURI), { type: 'module' }), now = new Float32Array(made.net.n * 6)
    worker.postMessage({ net: made.net })
    for (const times of [1, 4]) {
      const game = [], trip = []
      for (const s of states) {
        const t = performance.now()
        let mine
        const back = new Promise((yes) => (worker.onmessage = ({ data }) => { const a = performance.now(); now.set(data); game.push(mine + performance.now() - a), trip.push(performance.now() - t); yes() }))
        worker.postMessage({ times, ...s })
        mine = performance.now() - t
        await back
      }
      out[`worker${times}`] = { game: middle(game), back: middle(trip) }
    }
    worker.terminate()
  }
  return out
}, JSON.parse(kit))
console.log(name, JSON.stringify(cost))
for (const [part, runs, seed] of [['train', [1, 2, 6, 7], 7919], ['test', [4, 9], 71271]]) {
  const [x, f] = await page.evaluate(([runs, seed]) => window.record(runs, seed), [runs, seed])
  await writeFile(join(folder, `${name}.${part}.x`), Buffer.from(x[0], 'base64'))
  await writeFile(join(folder, `${name}.${part}.f`), Buffer.from(f[0], 'base64'))
  await writeFile(join(folder, `${name}.json`), JSON.stringify({ values: x[1], pose: f[1], hangs: 'hanging' in cost }))
}
await browser.close()
server.close()
