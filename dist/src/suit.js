// What is on the cloth that tailor.js cuts: colours, patterns, zips, seams and quilting. It is drawn where the cloth was cut
// from the average body, so it sits in the same place on everyone, and stays sharp however few points the cloth has.
// The designer and the mountain use the same.
import * as T from 'three'
import { CHOICES } from './look.js'
import { WEAVE, stuffs } from './fabric.js'

const which = (k, name) => Math.max(0, Object.keys(CHOICES[k][1]).indexOf(name))
export const suitUniforms = () => ({ uDye: { value: Array.from({ length: 8 }, () => new T.Color()) }, uCut: { value: new T.Vector4() }, uStuff: { value: [0, 1].map(() => new T.Vector4()) }, uTouch: { value: [0, 1].map(() => new T.Vector2()) } })
export function dye(u, kit) {
  ;['jacket', 'panel', 'trim', 'trousers', 'stripe', 'glove', 'scarf', 'pack'].forEach((k, i) => u.uDye.value[i].set(kit[k]))
  u.uCut.value.set(which('pattern', kit.pattern), which('legs', kit.legs), kit.cut === 'puffer' || kit.cut === 'vest' ? 1 : 0, 0)
  stuffs(kit).forEach((s, i) => (u.uStuff.value[i].set(s.weave, s.size, s.depth, s.crease), u.uTouch.value[i].set(s.shine, s.fuzz)))
}

export const SUIT = /* glsl */ `
uniform vec3 uDye[8]; uniform vec4 uCut, uStuff[2]; uniform vec2 uTouch[2];
varying vec3 vRest; varying vec2 vWear;
float suitNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(0.0, 57.0, 113.0, 170.0) + dot(i, vec3(1.0, 57.0, 113.0))) * 43758.5453), k = fract(sin(vec4(1.0, 58.0, 114.0, 171.0) + dot(i, vec3(1.0, 57.0, 113.0))) * 43758.5453);
  vec4 a = mix(h, k, f.x); vec2 b = mix(a.xz, a.yw, f.y); return mix(b.x, b.y, f.z);
}
// 1 where x is between a and b, with an edge as wide as a pixel.
float within(float a, float b, float x) { float w = max(fwidth(x), 1e-5) * 0.7; return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
// The colour at this place, and in \`high\` how far the cloth bulges out there (m).
vec3 suitColour(out float high) {
  vec3 r = vRest; float far = vWear.y, x = abs(r.x); high = 0.0;
  if (vWear.x > 4.5) return uDye[7];
  if (vWear.x > 3.5) { high = 0.002 * abs(sin(r.y * 210.0)); return uDye[6]; }
  if (vWear.x > 2.5) { high = 0.0012 * suitNoise(r * 90.0); return uDye[5]; }
  if (vWear.x > 1.5) {
    float axis = mix(0.1, 0.179, far), depth = 0.004 + 0.033 * smoothstep(0.0, 0.48, far) - 0.016 * smoothstep(0.5, 1.0, far), side = step(axis, x);
    vec3 c = uDye[3];
    if (uCut.y > 0.5 && uCut.y < 1.5) c = mix(c, uDye[4], within(-0.021, 0.021, r.z - depth) * side * step(r.y, 1.0));
    if (uCut.y > 1.5) c = mix(c, uDye[4], within(0.36, 0.66, far + 0.06 * abs(x - axis) / 0.06) * step(depth, r.z));
    c = mix(c, c * 0.62, within(0.79, 0.80, far));
    c = mix(c, c * 0.55, within(-0.0016, 0.0016, r.z - depth - 0.03) * side * step(r.y, 1.0) * 0.6);
    c = mix(c, uDye[3] * 0.5, step(1.008, r.y));
    float knee = exp(-pow((far - 0.5) / 0.13, 2.0)) + 0.9 * smoothstep(0.62, 0.85, far);
    high = 0.006 * uStuff[1].w * suitNoise(vec3(r.x * 16.0, r.y * 26.0, r.z * 16.0)) * (0.45 + knee);
    return c;
  }
  float arm = step(0.95, r.y) * step(0.0, far) * step(0.13, x), y = r.y, down = far * 0.42;
  vec3 c = uDye[0], panel = uDye[1], trim = uDye[2]; float p = uCut.x;
  if (p < 0.5) {
    c = mix(c, trim, mix(within(1.158, 1.262, y), within(0.30, 0.54, far), arm));
    c = mix(c, panel, mix(within(1.168, 1.252, y), within(0.32, 0.52, far), arm));
  } else if (p < 1.5) {
  } else if (p < 2.5) {
    c = mix(c, trim, mix(step(1.262, y), 1.0 - step(0.345, far), arm));
    c = mix(c, panel, mix(step(1.272, y), 1.0 - step(0.32, far), arm));
  } else if (p < 3.5) {
    float s = mix((y - 1.15) / 0.105, (far - 0.24) / 0.24, arm);
    c = mix(c, panel, within(0.0, 0.26, s)); c = mix(c, trim, within(0.37, 0.63, s)); c = mix(c, panel, within(0.74, 1.0, s));
  } else if (p < 4.5) {
    float d = (y - 1.16 - r.x * 0.95) * mix(1.0, 9.0, arm);
    c = mix(c, trim, within(-0.062, 0.062, d)); c = mix(c, panel, within(-0.05, 0.05, d));
  } else if (p < 5.5) {
    float at = atan(r.x, r.z + 0.02) * 0.17 + 7.0, peak = 1.07 + 0.1 * abs(fract(at * 5.0) - 0.5) + 0.11 * abs(fract(at * 2.3 + 0.2) - 0.5), top = mix(peak - y, (far - 0.62 - 0.1 * abs(fract(at * 7.0) - 0.5)) * 0.42, arm);
    c = mix(c, trim, step(0.0, top)); c = mix(c, panel, within(0.0, 0.028 + 0.012 * sin(at * 60.0), top));
  } else c = mix(c, panel, mix(step(r.x, 0.0), step(0.0, r.x), arm));
  float front = step(0.02, r.z) * (1.0 - arm);
  c = mix(c, trim, max(max(1.0 - step(0.852, y), step(1.424, y) * (1.0 - arm)), step(0.945, far) * arm));
  c = mix(c, trim * 0.75, within(-0.0065, 0.0065, r.x) * front);
  c = mix(c, trim * 0.45, within(-0.0014, 0.0014, r.x) * front);
  c = mix(c, trim * 0.55, within(-0.0028, 0.0028, x - 0.108 + (y - 0.96) * 0.3) * within(0.905, 1.02, y) * front);
  float baffle = mix(y, down, arm) / 0.062;
  if (uCut.z > 0.5) {
    float s = abs(sin(baffle * 3.14159)), open = step(0.86, y);
    high = (0.014 * sqrt(s) + 0.003 * suitNoise(r * 42.0)) * open;
    c *= mix(1.0, 0.72 + 0.28 * smoothstep(0.0, 0.3, s), open);
  } else {
    float elbow = exp(-pow((far - 0.52) / 0.16, 2.0)) * arm + 0.7 * (1.0 - smoothstep(0.86, 1.0, y));
    high = 0.006 * uStuff[0].w * suitNoise(vec3(r.x * 17.0, r.y * 24.0, r.z * 17.0)) * (0.5 + elbow);
  }
  return c;
}
vec3 suitBump(vec3 n, vec3 p, float high) {
  vec3 dx = dFdx(p), dy = dFdy(p), a = cross(dy, n), b = cross(n, dx); float d = dot(dx, a);
  vec3 g = sign(d) * (dFdx(high) * a + dFdy(high) * b);
  // Where a sleeve is sewn on, one pattern ends and the next begins: that is no edge.
  float jump = step(abs(dFdx(high)) + abs(dFdy(high)), 0.8 * (length(dx) + length(dy)));
  return normalize(max(abs(d), 1e-12) * n - g * jump);
}`

// For the designer, under ordinary lamps and close enough to see the threads.
export function suitMaterial() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: T.DoubleSide }), u = suitUniforms()
  m.userData.dye = (kit) => dye(u, kit)
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute vec2 aWear; varying vec3 vRest; varying vec2 vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest; vWear = aWear;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + SUIT + WEAVE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float high = 0.0, near = 0.0, threads = 0.5; bool worn = vWear.x > 0.5; vec2 touch = vec2(0.0), at = vec2(0.0); vec4 stuff = vec4(3.0, 0.004, 1.0, 0.0);
        if (worn) {
          diffuseColor.rgb = suitColour(high);
          if (vWear.x < 1.5) stuff = uStuff[0], touch = uTouch[0]; else if (vWear.x < 2.5) stuff = uStuff[1], touch = uTouch[1]; else if (vWear.x < 3.5) stuff = vec4(1.0, 0.0022, 0.6, 0.0);
          else touch = vec2(0.0, 0.8);
          // Along the body and around it, or along the sleeve.
          bool sleeve = vWear.x < 1.5 && vWear.y > 0.0 && abs(vRest.x) > 0.17; vec3 side = abs(cross(dFdx(vRest), dFdy(vRest)));
          at = vec2(side.x > side.z ? vRest.z : vRest.x, sleeve ? vWear.y * 0.42 : vRest.y) / stuff.y;
          near = 1.0 - smoothstep(0.25, 0.7, max(length(dFdx(at)), length(dFdy(at))));
          threads = weave(at, stuff.x);
          diffuseColor.rgb *= 1.0 + (wn(vec2(at.x * 0.9, at.y * 0.04)) * 0.5 + wn(vec2(at.x * 0.04, at.y * 0.9)) * 0.5 - 0.5) * 0.18 * stuff.z;
          diffuseColor.rgb *= mix(1.0, 0.7 + 0.38 * threads, near * stuff.z);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = worn ? mix(0.95, 0.34, touch.x) : vWear.y > 0.5 ? 0.12 : 0.42;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (worn) normal = suitBump(normal, -vViewPosition, high + threads * near * stuff.z * stuff.y * 0.35);')
      // Fibres that stand off the cloth catch the light around its edges.
      .replace('#include <opaque_fragment>', 'if (worn) outgoingLight += (diffuseColor.rgb * 0.9 + 0.08) * pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.6) * touch.y * 0.5;\n#include <opaque_fragment>')
  }
  return m
}
