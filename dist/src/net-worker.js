// Cloth on another core of the processor: see away.js, which talks to this.
import { Net } from './net.js'

const nets = new Map()
onmessage = ({ data: { id, net, ask, way } }) => {
  if (net) nets.set(id, new Net(net))
  else if (!ask) nets.delete(id)
  else {
    const t = performance.now(), mine = nets.get(id), three = (i) => [ask[i], ask[i + 1], ask[i + 2]]
    mine.step(ask[0], ask.subarray(11), three(1), three(4), ask[7], three(8))
    way.set(mine.way)
    postMessage({ id, ask, way, took: performance.now() - t }, [ask.buffer, way.buffer])
  }
}
postMessage({}) // here it is
