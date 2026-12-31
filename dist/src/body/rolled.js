// Clothes that are not cut from the surface of the body but have a shape of their own, around part of it: a hat and a scarf. Each is made
// for whoever wears it, from their skin and what they wear on it, and moves with the bones there.
import * as T from 'three'
import { strongest } from './soft.js'

/** Collects the points and faces of such a shape. A point has a place, where it is on the cloth in metres, how far that is from an edge, how light it is and how much of a bobble. */
export class Shape {
  constructor() {
    Object.assign(this, { at: [], cut: [], rest: [], index: [] })
  }
  put(x, y, z, u, v, { edge = 1, light = 1, bobble = 0 } = {}) {
    this.at.push(x, y, z)
    this.cut.push(u, v, light)
    this.rest.push(bobble, edge, 0)
    return this.at.length / 3 - 1
  }
  /** Joins rows of points, each as long as the next. `turned` turns the faces over. */
  net(rows, turned = false) {
    for (let r = 1; r < rows.length; r++) for (let k = 1; k < rows[r].length; k++) {
      const a = rows[r - 1][k - 1], b = rows[r - 1][k], c = rows[r][k - 1], d = rows[r][k]
      this.index.push(...(turned ? [a, b, c, b, d, c] : [a, c, b, b, c, d]))
    }
  }
  /** `hold` gives the bones that hold a point and how firmly, as [[bone, weight]]. */
  geometry(piece, hold) {
    const n = this.at.length / 3, g = new T.BufferGeometry(), add = (k, A, size) => g.setAttribute(k, new T.BufferAttribute(A, size))
    add('position', new Float32Array(this.at), 3), add('normal', new Float32Array(n * 3), 3)
    add('aRest', new Float32Array(this.rest), 3), add('aLimb', new Float32Array(this.cut), 3), add('aPiece', new Float32Array(n).fill(piece), 1)
    for (const k of ['aFold', 'aFoldTurn', 'aTuck', 'aTuckTurn']) add(k, new Float32Array(n * 3), 3)
    for (const k of ['aFlexA', 'aFlexB', 'aFlexC']) add(k, new Float32Array(n * 4), 4)
    const bone = new Uint8Array(n * 4), by = new Uint8Array(n * 4)
    for (let i = 0; i < n; i++) strongest(new Map(hold(this.at[i * 3], this.at[i * 3 + 1], this.at[i * 3 + 2], i))).forEach(([b, w], k) => ((bone[i * 4 + k] = b), (by[i * 4 + k] = w)))
    g.setAttribute('skinIndex', new T.BufferAttribute(bone, 4))
    g.setAttribute('skinWeight', new T.BufferAttribute(by, 4, true))
    g.setIndex(this.index)
    g.computeVertexNormals()
    // Points that are in the same place, as where it comes all the way around, face the same way.
    const same = new Map(), N = g.attributes.normal.array
    for (let i = 0; i < n; i++) {
      const key = [0, 1, 2].map((c) => Math.round(this.at[i * 3 + c] * 2e5)).join()
      same.has(key) ? same.get(key).push(i) : same.set(key, [i])
    }
    const v = new T.Vector3(), w = new T.Vector3()
    for (const list of same.values()) if (list.length > 1) {
      v.set(0, 0, 0)
      for (const i of list) v.add(w.fromArray(N, i * 3))
      v.normalize()
      for (const i of list) v.toArray(N, i * 3)
    }
    return g
  }
}
