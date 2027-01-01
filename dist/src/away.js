// The cloth of net.js on another core, so that it doesn't keep the game waiting. Each picture shows where the cloth was when the last answer
// came, usually for the picture before. That hardly shows, as an answer says how far cloth is from its place on the body, and not where it is.
import { Net } from './net.js'
import { min } from './math.js'

const LONG = 0.05 // no step is longer (s), as in net.js
const PATIENCE = 8 // without an answer for so long (s), the game does it by itself
const HELLO = 3000 // and a worker that hasn't said hello by then (ms) isn't coming

/** Some apps don't let a worker load a file, though the page can. This makes one piece of several modules, in which the later ones use the earlier ones. */
export const together = (texts) => "'use strict'\n" + texts.map((t) => t.replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n')

/** The ways to start the worker, the first one that works counts. `base` is where these files are. */
export const ways = (base) => [
  () => new Worker(new URL('./net-worker.js', base), { type: 'module' }),
  async () => {
    const texts = await Promise.all(['math', 'net', 'net-worker'].map(async (name) => {
      const r = await fetch(new URL(`./${name}.js`, base))
      if (!r.ok) throw new Error(`${name} ${r.status}`)
      return r.text()
    })), url = URL.createObjectURL(new Blob([together(texts)], { type: 'text/javascript' }))
    return new Worker(url)
  },
]

/** The other core. `starts` are ways to get the worker of net-worker.js. `ok` is false once none of them works, and `why` says what went wrong. */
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
      }
      if (!this.ok) return worker.terminate()
      worker.onmessage = ({ data }) => this.users.get(data.id)?.told(data)
      worker.onerror = worker.onmessageerror = (e) => (e.preventDefault?.(), this.stop(e.message || 'failed'))
      this.worker = worker
      for (const [id, { net }] of this.users) worker.postMessage({ id, net })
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
  // Takes on someone with a `net`, and returns their number. Their `told` gets the answers.
  take(user) {
    const id = ++this.made
    this.users.set(id, user)
    this.worker?.postMessage({ id, net: user.net })
    return id
  }
  leave(id) {
    if (this.users.delete(id)) this.worker?.postMessage({ id })
  }
}

/** Used like a `Net`: `step` and then `way`, which here is as new as it can be without waiting for it. */
export class Away {
  constructor(net, core) {
    Object.assign(this, { net, core, n: net.n, way: new Float32Array(net.n * 6), spare: new Float32Array(net.n * 6), ask: null, here: null, due: 0, still: false, took: 0, waited: 0 })
    if (core.ok) this.id = core.take(this)
  }
  // The one shown until now goes along with the next question, so nothing new is needed.
  told({ ask, way, took }) {
    Object.assign(this, { ask, spare: this.way, way, took, waited: 0 })
  }
  step(dt, bones, below, push, blow, air) {
    if (!this.here && (!this.core.ok || this.waited > PATIENCE)) this.#home()
    if (this.here) return this.here.step(dt, bones, below, push, blow, air)
    // While it is at work, time adds up. No time at all puts the cloth in its place.
    this.due = min(LONG, this.due + dt)
    this.still ||= !dt
    if (!this.spare || !this.core.worker) return void (this.waited += dt)
    const ask = this.ask || new Float32Array(11 + bones.length), way = this.spare
    ask[0] = this.still ? 0 : this.due
    ask.set(below, 1), ask.set(push, 4), (ask[7] = blow), ask.set(air, 8), ask.set(bones, 11)
    Object.assign(this, { ask: null, spare: null, due: 0, still: false })
    this.core.worker.postMessage({ id: this.id, ask, way }, [ask.buffer, way.buffer])
  }
  // Without the other core.
  #home() {
    this.core.stop('no answer')
    this.here = new Net(this.net)
    this.way = this.here.way
  }
  dispose() {
    if (this.id) this.core.leave(this.id)
  }
}
