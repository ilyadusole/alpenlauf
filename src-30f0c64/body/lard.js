// The fat under the skin, as the X-ray shows it: yellow, and more solid the thicker it is, so one sees where it sits.
import * as T from 'three'
import { FOLDS, folds } from './fold.js'
import { FLEX, flexes } from './flex.js'
import { veil } from './bones.js'

/** A group with the layer and what hides its far side. `geometry` is that of both. */
export function lard(body) {
  const { kit, mesh } = body, g = new T.BufferGeometry(), group = new T.Group(), skin = mesh.geometry.attributes
  for (const k of ['position', 'normal']) g.setAttribute(k, new T.BufferAttribute(new Float32Array(kit.count * 3), 3))
  g.setAttribute('aThick', new T.BufferAttribute(new Float32Array(kit.count), 1))
  // The rest is the same as for the skin, whose first points these are.
  for (const k of [...FOLDS, ...FLEX, 'aRest', 'aLimb', 'skinIndex', 'skinWeight']) if (skin[k]) g.setAttribute(k, skin[k])
  g.setIndex(new T.BufferAttribute(kit.coarse, 1))
  const layer = new T.SkinnedMesh(g, yellow(body.through))
  layer.name = 'Fat'
  layer.boundingSphere = mesh.boundingSphere
  layer.raycast = () => {}
  folds(layer, body.bent)
  flexes(layer, body.pulls)
  layer.bind(mesh.skeleton, mesh.bindMatrix)
  const cover = veil(layer, body.bent, body.pulls)
  cover.bind(mesh.skeleton, mesh.bindMatrix)
  // It only hides its own far side: in a tight fold it may lie before the skin, which still has to be seen.
  cover.material.polygonOffsetUnits = 4000
  layer.material.depthWrite = false
  // Before the skin and what hides behind that.
  cover.renderOrder = 0.3
  layer.renderOrder = 0.6
  group.add(cover, layer)
  group.name = 'Fat'
  group.geometry = g
  return group
}
function yellow(amount) {
  const material = new T.MeshPhysicalMaterial({ color: '#e9b93f', roughness: 0.42, specularIntensity: 0.7, transparent: true })
  material.onBeforeCompile = (s) => {
    s.uniforms.uXray = amount
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aThick;\nattribute vec3 aRest;\nvarying float vThick;\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvThick = aThick;\nvRest = aRest;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vThick;
varying vec3 vRest;
uniform float uXray;
vec3 spot(vec3 p) { return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453); }
// Fat comes in lobes with thin walls between them: 1 in the middle of one, 0 at a wall.
float lobes(vec3 p) {
  vec3 i = floor(p), f = p - i;
  float a = 9.0, b = 9.0;
  for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) {
    vec3 o = vec3(x, y, z);
    float d = length(o + spot(i + o) - f);
    if (d < a) b = a, a = d;
    else b = min(b, d);
  }
  return smoothstep(0.0, 0.35, b - a);
}`).replace('#include <color_fragment>', `#include <color_fragment>
float lobe = 1.0;
{
  float wide = length(fwidth(vRest));
  if (wide < 0.004) lobe = mix(lobes(vRest * 150.0), 0.75, smoothstep(0.0015, 0.004, wide));
  diffuseColor.rgb *= mix(vec3(1.1, 1.02, 0.95), vec3(0.96, 1.0, 1.0), lobe);
}`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
{
  // Light goes a longer way through it where one looks along it.
  float way = vThick / max(0.3, abs(dot(normalize(vNormal), normalize(vViewPosition))));
  gl_FragColor.a = min(0.93, 1.0 - exp(-max(0.0, way - 0.0015) / 0.014)) * mix(0.82, 1.0, lobe) * smoothstep(0.0, 0.15, uXray);
}`)
  }
  material.customProgramCacheKey = () => 'lard'
  return material
}
