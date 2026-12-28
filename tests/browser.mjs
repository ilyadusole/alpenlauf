// The game in a real browser: does it start, can you ski, pause and come back, and does it survive
// damaged saves? It needs Playwright, which is not part of the repository:
//   npm install --no-save playwright@1.63.0 && npx playwright install chromium
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')
const root = fileURLToPath(new URL('../dist/', import.meta.url))
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer(async (q, r) => {
  try {
    const pathname = decodeURIComponent(new URL(q.url, 'http://x').pathname)
    const file = resolve(root, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname))
    const within = relative(root, file)
    if (within === '..' || within.startsWith('..' + sep) || isAbsolute(within)) {
      r.writeHead(404).end()
      return
    }
    const body = await readFile(file)
    r.writeHead(200, { 'content-type': types[extname(file) || '.html'] || 'application/octet-stream' }).end(body)
  } catch {
    r.writeHead(404).end()
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const home = `http://127.0.0.1:${server.address().port}/?still&graphics=low`
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })

// `still` stops the game's own clock, so a test moves it on with tick() and always sees the same.
async function visit(name, test, { save, ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 480, height: 270 }, ...options }), page = await context.newPage(), wrong = []
  page.on('pageerror', (e) => wrong.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.location().url) && wrong.push(m.text()))
  if (save !== undefined) await page.addInitScript((s) => sessionStorage.seen || ((sessionStorage.seen = 1), localStorage.setItem('lauftal', s)), save)
  const ready = async () => {
    await page.waitForFunction(() => window.lauftal || document.body.classList.contains('failed'), null, { timeout: 60000 })
    assert.ok(await page.evaluate(() => !!window.lauftal), 'the game does not start: ' + wrong.join('; '))
  }
  try {
    assert.equal((await page.goto(home)).status(), 200, 'the test page is served')
    await ready()
    await test(page, ready)
    assert.deepEqual(wrong, [], 'errors in the console')
    console.log('ok  ', name)
  } catch (e) {
    process.exitCode = 1
    console.log('FAIL', name, '\n', e.message)
  }
  await context.close()
}
// The picture fades out and in again before you stand on the snow.
const dropIn = async (page, press = 'click') => {
  await page[press]('#go')
  await page.waitForFunction(() => lauftal.mode === 'ski', null, { timeout: 10000 })
}
const run = (page, frames) => page.evaluate((n) => {
  for (let i = 0; i < n; i++) lauftal.tick(1 / 60, i === n - 1)
}, frames)

const tests = [
  () => visit('start, ski, pause, go on', async (page) => {
    assert.equal(await page.evaluate(() => lauftal.mode), 'lobby')
    await dropIn(page)
    await page.keyboard.down('KeyW')
    await run(page, 180)
    await page.keyboard.up('KeyW')
    const before = await page.evaluate(() => [lauftal.p.speed, lauftal.p.x, lauftal.p.z])
    assert.ok(before[0] > 3, 'the skier moves')
    await page.keyboard.press('KeyP')
    assert.ok(await page.isVisible('#pause'))
    await run(page, 30)
    assert.deepEqual(await page.evaluate(() => [lauftal.p.speed, lauftal.p.x, lauftal.p.z]), before, 'nothing moves while paused')
    await page.click('#resume')
    assert.ok(!(await page.isVisible('#pause')))
    await run(page, 30)
    assert.notDeepEqual(await page.evaluate(() => [lauftal.p.speed, lauftal.p.x, lauftal.p.z]), before)
    await page.keyboard.press('KeyM')
    assert.ok(await page.isVisible('#map'))
    await page.keyboard.press('Escape')
    assert.ok(!(await page.isVisible('#map')))
  }),
  () => visit('leaving the page', async (page) => {
    await dropIn(page)
    await run(page, 30)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    assert.ok(await page.isVisible('#pause'), 'the game pauses')
    await page.waitForFunction(() => lauftal.sound.ac.state === 'suspended', null, { timeout: 5000 })
    await page.evaluate(() => {
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForFunction(() => lauftal.sound.ac.state === 'running', null, { timeout: 5000 })
  }),
  () => visit('fixed-step clock, descent accounting, and precise best times', async (page) => {
    const totals = await page.evaluate(() => {
      const g = lauftal
      const run = g.world.runs.find((r) => r.name === 'Falkensturz')
      g.dropIn(run)
      g.tick(1 / 240, false)
      const beforeStep = g.attempt.t
      g.tick(1 / 240, false)
      const afterStep = g.attempt.t
      const pose = (s) => {
        const { x, z } = g.world.onRun(run, s)
        Object.assign(g.p, { x, z, y: g.world.height(x, z), vx: 0, vy: 0, vz: 0 })
        g.tick(1 / 60, false)
      }
      const finish = (seconds, descent) => {
        g.dropIn(run)
        Object.assign(g.attempt, { done: run.length * 0.8, t: seconds })
        g.p.descent = descent
        pose(run.length)
        return g.saved.best[run.n]
      }
      const firstTime = finish(59.94, 100)
      const firstDown = g.saved.down
      pose(run.length - 400)
      g.p.descent = 120
      pose(run.length)
      const secondDown = g.saved.down
      const improvedTime = finish(59.92, 100)
      return { beforeStep, afterStep, firstTime, improvedTime, firstDown, secondDown }
    })
    assert.equal(totals.beforeStep, 0)
    assert.equal(totals.afterStep, 1 / 120)
    assert.equal(totals.firstTime, 59.94)
    assert.equal(totals.improvedTime, 59.92)
    assert.ok(Math.abs(totals.firstDown - 100) < 0.1, JSON.stringify(totals))
    assert.ok(Math.abs(totals.secondDown - 120) < 0.1, JSON.stringify(totals))
  }),
  () => visit('losing the focus lets go of keys and mouse', async (page) => {
    await dropIn(page)
    // A spot with nothing over the picture.
    const [x, y] = await page.evaluate(() => {
      for (let y = 250; y > 60; y -= 10) for (let x = 60; x < 380; x += 10) if ([0, 40].every((d) => document.elementFromPoint(x + d, y)?.id === 'view')) return [x, y]
    })
    const look = () => page.evaluate(() => lauftal.input.look.x)
    await page.keyboard.down('KeyA')
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 20, y)
    const turned = await look()
    assert.ok(turned > 0, 'dragging looks round')
    await page.evaluate(() => dispatchEvent(new Event('blur')))
    await page.mouse.move(x + 40, y)
    assert.equal(await look(), turned)
    assert.equal(await page.evaluate(() => lauftal.input.held.size), 0)
    await page.mouse.up()
    await page.mouse.down()
    await page.mouse.move(x, y)
    assert.ok((await look()) < turned, 'and the mouse works again')
  }),
  () => visit('controller menus, modal focus, and overlapping keys', async (page) => {
    await dropIn(page)
    const toggles = await page.evaluate(() => {
      const buttons = Array.from({ length: 10 }, () => ({ value: 0 }))
      navigator.getGamepads = () => [{ connected: true, mapping: 'standard', buttons, axes: [0, 0, 0, 0] }]
      const toggle = (i, menu) => [1, 0, 1, 0].map((value) => {
        buttons[i].value = value
        lauftal.tick(1 / 60, false)
        return document.getElementById(menu).open
      })
      return [toggle(9, 'pause'), toggle(8, 'map')]
    })
    assert.deepEqual(toggles, [[true, true, false, false], [true, true, false, false]])

    const focused = () => page.evaluate(() => document.activeElement.id)
    await page.click('#pausebtn')
    assert.equal(await focused(), 'resume')
    await page.click('#openmap2')
    assert.equal(await focused(), 'closemap')
    await page.keyboard.press('Tab')
    assert.ok(await page.evaluate(() => document.activeElement.closest('#map')))
    const scrollKey = await page.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown', bubbles: true, cancelable: true })))
    assert.ok(scrollKey, 'the browser can scroll the map with arrow keys')
    await page.keyboard.press('Escape')
    assert.equal(await focused(), 'openmap2')
    await page.keyboard.press('Escape')
    assert.equal(await focused(), 'pausebtn')

    await page.keyboard.down('KeyA')
    await page.keyboard.down('ArrowLeft')
    await page.keyboard.up('ArrowLeft')
    assert.equal(await page.evaluate(() => lauftal.input.read(0).steer), -1)
    await page.keyboard.up('KeyA')
    assert.equal(await page.evaluate(() => lauftal.input.read(0).steer), 0)

    await page.evaluate(() => lauftal.board(lauftal.world.lines[0]))
    await page.keyboard.press('KeyP')
    assert.ok(await page.isHidden('#again'), 'safe-spot reset is unavailable on the lift')
  }),
  () => visit('graphics changes preserve an active run and lift ride', async (page, ready) => {
    const changeGraphics = async (tier) => {
      await Promise.all([page.waitForEvent('domcontentloaded'), page.click(`#pause [data-tier=${tier}]`)])
      await ready()
      assert.equal(await page.getAttribute(`#pause [data-tier=${tier}]`, 'aria-pressed'), 'true')
      assert.ok(await page.isVisible('#pause'))
    }
    const skier = () => page.evaluate(() => {
      const { p, attempt, session, mode } = lauftal
      return { mode, x: p.x, z: p.z, yaw: p.yaw, speed: p.speed, descent: p.descent, distance: p.distance, run: attempt.run.name, time: attempt.t, points: session.points }
    })
    await dropIn(page)
    await run(page, 60)
    await page.evaluate(() => { lauftal.session.points = 200 })
    await page.keyboard.press('KeyP')
    const before = await skier()
    assert.ok(before.time > 0)
    await changeGraphics('medium')
    assert.deepEqual(await skier(), before)

    await page.click('#resume')
    await page.evaluate(() => lauftal.board(lauftal.world.lines[0]))
    await run(page, 60)
    await page.keyboard.press('KeyP')
    const lift = () => page.evaluate(() => {
      const { ride, lifts, mode } = lauftal
      return { mode, line: ride.line.name, carrier: ride.i, rideTime: ride.t, liftTime: lifts.time }
    })
    const beforeRide = await lift()
    await changeGraphics('low')
    assert.deepEqual(await lift(), beforeRide)
  }),
  () => visit('touch', async (page) => {
    await dropIn(page, 'tap')
    const touch = (type, x, pointerId = 9) => page.evaluate(([type, x, pointerId]) => document.getElementById('view').dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId, clientX: x, clientY: 150 })), [type, x, pointerId])
    const steer = () => page.evaluate(() => lauftal.input.touch.steer)
    await touch('pointerdown', 100)
    await touch('pointermove', 200)
    assert.equal(await steer(), 1)
    await touch('pointerup', 200, 10)
    assert.equal(await steer(), 1, 'another finger does not stop the steering')
    await touch('pointercancel', 200)
    assert.equal(await steer(), 0)
    await touch('pointerdown', 100)
    await page.evaluate(() => dispatchEvent(new Event('blur')))
    await touch('pointermove', 200)
    assert.equal(await steer(), 0, 'a lost finger does not steer')
    await touch('pointerdown', 200, 11)
    await touch('pointermove', 100, 11)
    assert.equal(await steer(), -1)
  }, { hasTouch: true, isMobile: true }),
  () => visit('a saved game comes back', async (page, ready) => {
    assert.deepEqual(await page.evaluate(() => [lauftal.saved.score, lauftal.saved.bells, lauftal.eye.view]), [700, [2], 'wide'])
    await dropIn(page)
    await page.keyboard.press('KeyV')
    const view = await page.evaluate(() => lauftal.eye.view)
    assert.notEqual(view, 'wide')
    await page.reload()
    await ready()
    assert.deepEqual(await page.evaluate(() => [lauftal.saved.score, lauftal.eye.view]), [700, view])
  }, { save: '{"score":700,"bells":[2],"view":"wide"}' }),
  () => visit('paused rendering, resize and WebGL recovery', async (page) => {
    await dropIn(page)
    const paused = await page.evaluate(() => {
      const { act, stage, tick } = window.lauftal, draw = stage.draw.bind(stage)
      const targets = [stage.main, stage.shaft].filter(Boolean)
      const stats = (window.renderingStats = { draws: 0, remaining: targets.length, scale: stage.camera.projectionMatrix.elements[0] })
      stage.draw = (...args) => { stats.draws++; draw(...args) }
      for (const target of targets) target.addEventListener('dispose', () => { stats.remaining-- })
      act.pause()
      for (let i = 0; i < 3; i++) tick(0.016)
      return stats.draws
    })
    assert.equal(paused, 1, 'a paused scene draws once')
    await page.setViewportSize({ width: 320, height: 270 })
    await page.waitForFunction(() => window.renderingStats.remaining === 0)
    const resized = await page.evaluate(() => {
      const { stage, tick } = window.lauftal, { draws, scale } = window.renderingStats
      tick(0.016)
      return { draws: window.renderingStats.draws - draws, scaleRatio: stage.camera.projectionMatrix.elements[0] / scale }
    })
    assert.equal(resized.draws, 1, 'resize invalidates the paused frame')
    assert.ok(Math.abs(resized.scaleRatio - 1.5) < 1e-6, 'resize immediately updates the projection')

    const restored = await page.evaluate(async () => {
      const { stage, tick } = window.lauftal, { renderer, scene } = stage, canvas = renderer.domElement
      const atlas = scene.children.map((mesh) => mesh.material?.uniforms?.uColour?.value).find((texture) => texture?.isRenderTargetTexture).renderTarget
      const countPixels = () => {
        const pixels = new Uint8Array(atlas.width * atlas.height * 4)
        renderer.readRenderTargetPixels(atlas, 0, 0, atlas.width, atlas.height, pixels)
        let opaque = 0
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) opaque++
        return opaque
      }
      const event = (name) => new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Missing ' + name)), 15000)
        canvas.addEventListener(name, () => { clearTimeout(timeout); resolve() }, { once: true })
      })
      const before = countPixels(), lost = event('webglcontextlost')
      renderer.forceContextLoss()
      await lost
      const recovered = event('webglcontextrestored')
      setTimeout(() => renderer.forceContextRestore(), 0)
      await recovered
      const { draws } = window.renderingStats
      tick(0.016)
      return { before, after: countPixels(), draws: window.renderingStats.draws - draws }
    })
    assert.ok(restored.before > 0)
    assert.equal(restored.after, restored.before, 'the forest atlas is rendered again')
    assert.equal(restored.draws, 1, 'recovery redraws the paused view')

    const unsupported = await page.context().newPage()
    await unsupported.addInitScript(() => {
      const get = WebGL2RenderingContext.prototype.getExtension
      WebGL2RenderingContext.prototype.getExtension = function (name) {
        return name === 'EXT_color_buffer_float' ? null : get.call(this, name)
      }
    })
    await unsupported.goto(page.url())
    await unsupported.waitForFunction(() => window.lauftal || document.body.classList.contains('failed'))
    assert.match(await unsupported.locator('#loading').textContent(), /floating-point rendering/)
    assert.equal(await unsupported.evaluate(() => !!window.lauftal), false)
    await unsupported.close()
  }),
  () => visit('frame times', async (page, ready) => {
    await dropIn(page)
    // Three seconds at 50 frames a second, with the picture as it is.
    const second = (ms) => page.evaluate((ms) => {
      for (let i = 0; i < 151; i++) {
        lauftal.tick(1 / 60, i === 150)
        lauftal.measure(ms, 4)
      }
    }, ms)
    await second(20)
    assert.equal(await page.textContent('#now'), '', 'hidden until you ask for it')
    await page.keyboard.press('KeyF')
    await second(20)
    assert.match(await page.textContent('#now'), /^50 fps, slowest 20 ms\nsharpness 100%, game 4\.0 ms\n[\d.]+M triangles, \d+ draws$/)
    await page.keyboard.press('KeyP')
    assert.match(await page.textContent('#sums'), /5020 ms4\.0 ms100%/)
    const before = await page.evaluate(() => lauftal.meter.summary())
    await second(200)
    assert.deepEqual(await page.evaluate(() => lauftal.meter.summary()), before, 'a pause does not count')
    await page.reload()
    await ready()
    assert.equal(await page.evaluate(() => lauftal.saved.meter), true)
  }),
  ...['{"bells":null,"best":null,"score":"abc","outfit":"constructor"}', '{oops'].map((save) => () => visit('damaged save ' + save, async (page) => {
    await page.click('#openmap')
    assert.ok(await page.isVisible('#map'))
    assert.equal(await page.evaluate(() => lauftal.saved.score), 0)
  }, { save })),
]
// Two at a time: each of them draws the mountain without a graphics card.
await Promise.all([0, 1].map(async () => {
  while (tests.length) await tests.shift()()
}))
await browser.close()
server.close()
if (!process.exitCode) console.log('Browser: all checks passed')
