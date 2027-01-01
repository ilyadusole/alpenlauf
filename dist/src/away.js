// The cloth of net.js on another core, so that it doesn't keep the game waiting. Each picture shows where the cloth was when the last answer
// came, usually for the picture before. That hardly shows, as an answer says how far cloth is from its place on the body, and not where it is.
import { Net } from './net.js'
import { min } from './math.js'

const LONG = 0.05 // no step is longer (s), as in net.js
const PATIENCE = 6 // without an answer for so long (s), the game does it by itself

/** The other core. `start` makes the worker of net-worker.js. Where there are none, or if it fails, `ok` is false. */
export class Core {
  constructor(start) {
    this.asking = new Map()
    this.made = 0
    try {
      this.worker = start()
      this.worker.onmessage = ({ data }) => this.asking.get(data.id)?.(data)
      this.worker.onerror = this.worker.onmessageerror = (e) => (e.preventDefault?.(), this.stop())
      this.ok = true
    } catch {
      this.ok = false
    }
  }
  stop() {
    this.ok = false
    this.worker?.terminate()
    this.asking.clear()
  }
  // Takes on a net, and returns its number. `told` gets the answers.
  take(net, told) {
    const id = ++this.made
    this.asking.set(id, told)
    this.worker.postMessage({ id, net })
    return id
  }
  leave(id) {
    if (this.asking.delete(id) && this.ok) this.worker.postMessage({ id })
  }
}

/** Used like a `Net`: `step` and then `way`, which here is as new as it can be without waiting for it. */
export class Away {
  constructor(net, core) {
    Object.assign(this, { net, core, n: net.n, way: new Float32Array(net.n * 6), spare: new Float32Array(net.n * 6), ask: null, here: null, due: 0, still: false, took: 0, waited: 0 })
    if (core.ok) this.id = core.take(net, ({ ask, way, took }) => {
      // The one shown until now goes along with the next question, so nothing new is needed.
      Object.assign(this, { ask, spare: this.way, way, took, waited: 0 })
    })
  }
  step(dt, bones, below, push, blow, air) {
    if (!this.here && (!this.core.ok || this.waited > PATIENCE)) this.#home()
    if (this.here) return this.here.step(dt, bones, below, push, blow, air)
    // While it is at work, time adds up. No time at all puts the cloth in its place.
    this.due = min(LONG, this.due + dt)
    this.still ||= !dt
    if (!this.spare) return void (this.waited += dt)
    const ask = this.ask || new Float32Array(11 + bones.length), way = this.spare
    ask[0] = this.still ? 0 : this.due
    ask.set(below, 1), ask.set(push, 4), (ask[7] = blow), ask.set(air, 8), ask.set(bones, 11)
    Object.assign(this, { ask: null, spare: null, due: 0, still: false })
    this.core.worker.postMessage({ id: this.id, ask, way }, [ask.buffer, way.buffer])
  }
  // Without the other core.
  #home() {
    this.core.stop()
    this.here = new Net(this.net)
    this.way = this.here.way
  }
  dispose() {
    if (this.id) this.core.leave(this.id)
  }
}
