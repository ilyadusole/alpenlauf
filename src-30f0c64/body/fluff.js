// Fluff on wool: the cloth is drawn some more times, each further out, and of each only the fibres that are that long. So it has a soft
// outline, against the light too, and takes no memory. The cloth keeps its colour, pattern and light, see cloth.js.
import * as T from 'three'

const { min, max, round } = Math
const LONG = 0.0125, POM = 0.02, SHELLS = 11, LEAST = 5, MOST = 170000 // how long fibres are at most, those of a bobble, in metres; how often cloth is drawn, and up to how many triangles
/** How long the fibres of a cloth are, in metres. Only wool has any. */
export const fluffy = (c) => (c.weave === 'wool' ? LONG * min(1, max(0, c.fluff)) ** 1.3 : 0)

/** For the shaders of cloth.js. How far out this one is goes from 0 to 1. The first number of aRest says how much of a bobble it is, for clothes with a cut of their own. */
export const FLUFF = {
  vertex: `
uniform float uFluff, uShells;
varying float vOut, vLong;`,
  move: `
vOut = (float(gl_InstanceID) + 1.0) / uShells;
vLong = uFluff + BOBBLE * ${POM};
{
  // Fibres stand up, and their ends hang down a little.
  vec3 out_ = normalize(objectNormal);
  transformed += (out_ - vec3(0.0, 0.42 * vOut, 0.0)) * vLong * vOut;
}`,
  fragment: `
varying float vOut, vLong;
// Whether a fibre comes this far out here, at w on the cloth. Where a pixel shows several, coarser ones stand for them.
float fibre(vec2 w, float px) {
  float size = 0.00085 * exp2(max(0.0, ceil(log2(px / 0.0006))));
  // They are curled, each tuft another way.
  vec2 curl = vec2(strand(w * 310.0), strand(w.yx * 290.0 + 7.0)) - 0.5, tuft = vec2(strand(w * 95.0 + 3.0), strand(w.yx * 88.0)) - 0.5;
  vec2 g = (w + vLong * vOut * (0.9 * curl * vOut + 1.1 * tuft)) / size, cell = floor(g), to = fract(g) - 0.5;
  float high = dice(cell), thick = 1.0 - 0.75 * vOut;
  // Few reach all the way.
  high = 0.3 + 0.85 * high * (0.6 + 0.8 * strand(w * 60.0 + 11.0));
  return step(vOut, high) * step(length(to + 0.25 * (vec2(dice(cell + 3.1), dice(cell + 7.7)) - 0.5)), 0.62 * thick);
}`,
}

/** The fluff of a piece of clothing, as a mesh of its own beside it. */
export class Fluff {
  constructor(mesh, material) {
    this.of = mesh
    const g = new T.InstancedBufferGeometry()
    this.mesh = Object.assign(mesh.isSkinnedMesh ? new T.SkinnedMesh(g, material) : new T.Mesh(g, material), { name: mesh.name + ' fluff', receiveShadow: true, frustumCulled: false })
    this.mesh.raycast = () => {}
  }
  /** Goes on what the cloth has become. */
  fit(long, bobble = false, few = false) {
    const { of, mesh } = this, { geometry: g } = mesh, from = of.geometry, { uFluff, uShells } = mesh.material.userData.uniforms
    this.on = long > 0.0003 || bobble
    if (!this.on) return
    if (this.from !== from) (this.from = from), (g.attributes = from.attributes), g.setIndex(from.index)
    g.instanceCount = max(LEAST, min(round(mix(6, SHELLS, max(long / LONG, bobble ? 1 : 0))), Math.floor((MOST * 3) / (from.index?.count ?? 1))))
    // Further away fewer do.
    if (few) g.instanceCount = 4
    uFluff.value = long
    uShells.value = g.instanceCount
    if (mesh.isSkinnedMesh && !mesh.skeleton) mesh.bind(of.skeleton, of.bindMatrix)
    mesh.boundingSphere = of.boundingSphere
  }
  dispose() {
    // What it shares belongs to the cloth.
    this.mesh.geometry.attributes = {}
    this.mesh.geometry.index = null
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
const mix = (a, b, t) => a + (b - a) * t
