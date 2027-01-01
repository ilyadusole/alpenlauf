// Cloth on another core of the processor, so that it doesn't keep the game waiting. Each picture shows where the cloth was when the last answer
// came, usually for the picture before. That hardly shows, as an answer says how far cloth is from its place on the body, and not where it is.
import { packed, text } from './packed.js'
import { min } from './math.js'

const LONG = 0.05 // no step is longer (s), as in net.js
const PATIENCE = 8 // without an answer for so long (s), the game does it by itself
const HELLO = 3000 // and a worker that hasn't said hello by then (ms) isn't coming

/** Some apps don't let a worker load a file, though the page can. This makes one piece of several modules, in which the later ones use the earlier ones. */
export const together = (texts) => "'use strict'\n" + texts.map((t) => t.replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n')

/** The ways to start the worker for cloth that is worn, the first one that works counts. `base` is where these files are. */
export const forNets = (base) => [
  () => new Worker(new URL('./net-worker.js', base), { type: 'module' }),
  async () => new Worker(URL.createObjectURL(new Blob([together(await Promise.all(['math', 'net', 'serve', 'net-worker'].map((name) => text(new URL(`./${name}.js`, base).href))))], { type: 'text/javascript' }))),
]
/** And the one for what hangs, which needs three. */
export const forHanging = (base) => [
  async () => {
    const { url, free } = await packed(new URL('./hang-worker.js', base), { three: new URL('../vendor/three.module.min.js', base).href })
    return Object.assign(new Worker(url, { type: 'module' }), { free })
  },
]

/** Another core. `starts` are ways to get a worker that does `serve` of serve.js. `ok` is false once none of them works, and `why` says what went wrong. */
export class Core {
  constructor(starts) {
    Object.assign(this, { users: new Map(), made: 0, ok: true, worker: null, why: [] })
    this.ready = this.#begin([...starts])
  }
  async #begin(starts) {
    for (const start of starts) {
      let worker = null
      try {
        worker = await start()
        await new Promise((yes, no) => {
          // If the game itself was busy for so long, its hello may be next in line.
          let late = setTimeout(() => (late = setTimeout(() => no(new Error('silent')), 500)), HELLO)
          worker.onmessage = () => (clearTimeout(late), yes())
          worker.onerror = (e) => (clearTimeout(late), e.preventDefault?.(), no(new Error(e.message || 'did not load')))
        })
      } catch (e) {
        this.why.push(e.message)
        worker?.terminate()
        continue
      } finally {
        worker?.free?.()
      }
      if (!this.ok) return worker.terminate()
      worker.onmessage = ({ data }) => this.users.get(data.id)?.told(data)
      worker.onerror = worker.onmessageerror = (e) => (e.preventDefault?.(), this.stop(e.message || 'failed'))
      this.worker = worker
      for (const [id, { cloth }] of this.users) worker.postMessage({ id, cloth })
      return
    }
    this.ok = false
  }
  stop(why) {
    if (this.ok) this.why.push(why)
    this.ok = false
    this.worker?.terminate()
    this.users.clear()
  }
  // Takes on someone with `cloth`, and returns their number. Their `told` gets the answers.
  take(user) {
    const id = ++this.made
    this.users.set(id, user)
    this.worker?.postMessage({ id, cloth: user.cloth })
    return id
  }
  leave(id) {
    if (this.users.delete(id)) this.worker?.postMessage({ id })
  }
}

/**
 * Cloth that `core` works out. `cloth` is all that is needed to make it there, and `size` how many numbers say what shape it has. That is in `way`, as new as
 * it can be without waiting for it, once it is `known`.
 */
export class Away {
  constructor(cloth, size, core) {
    Object.assign(this, { cloth, core, way: new Float32Array(size), spare: new Float32Array(size), ask: null, known: false, due: 0, still: false, took: 0, waited: 0 })
    if (core.ok) this.id = core.take(this)
  }
  // The one shown until now goes along with the next question, so nothing new is needed.
  told({ ask, way, took }) {
    Object.assign(this, { ask, spare: this.way, way, took, known: true, waited: 0 })
  }
  /** Asks for the next one, with the same as for a `Net`. False if the other core doesn't do it: then the game has to. */
  step(dt, bones, below, push, blow, air) {
    if (this.waited > PATIENCE) this.core.stop('no answer')
    if (!this.core.ok) return false
    // While it is at work, time adds up. No time at all puts the cloth in its place.
    this.due = min(LONG, this.due + dt)
    this.still ||= !dt
    if (!this.spare || !this.core.worker) {
      this.waited += dt
      return true
    }
    const ask = this.ask || new Float32Array(11 + bones.length), way = this.spare
    ask[0] = this.still ? 0 : this.due
    ask.set(below, 1), ask.set(push, 4), (ask[7] = blow), ask.set(air, 8), ask.set(bones, 11)
    Object.assign(this, { ask: null, spare: null, due: 0, still: false })
    this.core.worker.postMessage({ id: this.id, ask, way }, [ask.buffer, way.buffer])
    return true
  }
  dispose() {
    if (this.id) this.core.leave(this.id)
  }
}
