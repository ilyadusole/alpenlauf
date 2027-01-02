/** What a worker for cloth does, see away.js. `make` turns what is sent into something with `step`, as in net.js, that afterwards has its shape in `way`. */
export function serve(make) {
  const all = new Map()
  onmessage = ({ data: { id, cloth, ask, way } }) => {
    if (cloth) all.set(id, make(cloth))
    else if (!ask) all.delete(id)
    else {
      const t = performance.now(), mine = all.get(id), three = (i) => [ask[i], ask[i + 1], ask[i + 2]]
      mine.step(ask[0], ask.subarray(11), three(1), three(4), ask[7], three(8))
      way.set(mine.way)
      postMessage({ id, ask, way, took: performance.now() - t }, [ask.buffer, way.buffer])
    }
  }
  postMessage({}) // here it is
}
