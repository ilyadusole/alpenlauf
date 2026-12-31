// What is on the cloth that tailor.js cuts: colours, patterns, zips, seams and quilting. It is drawn where the cloth was cut
// from the average body, so it sits in the same place on everyone, and stays sharp however few points the cloth has.
// The designer and the mountain use the same.
import * as T from 'three'
import { CHOICES, meant, reach, gathered, intoBoots, sleeve, hemline, sockTop, lens, waistline } from './look.js'
import { WEAVE, stuffs } from './fabric.js'
import { PRINTED, printOf } from './body/fabric.js'
import { LOOSE, looseUniforms } from './loose.js'

// Which layer is over which. Cloth is not exact to the millimetre, so what is worn under something else is drawn as if it were further away:
// so far (m), by what suit.js calls it. Skin and underlayers have -3 in the third number.
export const LAYERS = /* glsl */ `
uniform float uUnder; uniform vec4 uCut, uEnds;
float layer(vec4 wear, float y) {
  if (wear.x < 0.5) return wear.z < -2.5 ? 0.03 : 0.0;
  if (wear.x < 1.5) return 0.0;
  if (wear.x < 2.5) return uUnder;
  if (wear.x < 3.5) return 0.0;
  if (wear.x < 5.5) return -0.005;
  if (wear.x < 6.5) return 0.005;
  // The belt lies on top of leggings, also where they bulge as the hip bends.
  if (wear.x > 8.5 && uUnder > 0.02) return wear.y > 0.5 ? 0.004 : 0.011;
  // A skirt goes deeper under a top that hangs over it, but never as deep as the legs.
  return wear.x < 7.5 ? 0.018 + 0.011 * step(0.5, uCut.w) * smoothstep(uEnds.x, uEnds.x + 0.025, y) : 0.024;
}
vec4 recede(vec4 seen, float far) {
  vec4 p = projectionMatrix * seen, q = projectionMatrix * (seen - vec4(0.0, 0.0, far, 0.0));
  p.z = q.z / q.w * p.w; return p;
}`
/** The same for a body in the changing room, in what it wears itself: `u` has how far, where its neck is, and its left hand. */
export const depths = () => ({ uFar: { value: 0 }, uNeck: { value: 1.4 }, uHand: { value: new T.Vector3() } })
export function receding(material, u, share = 1) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.onBeforeCompile = function (s, ...rest) {
    before.call(this, s, ...rest)
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFar, uNeck; uniform vec3 uHand;').replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
{
  float far = uFar * ${share.toFixed(2)} * smoothstep(0.0, 0.05, uNeck - position.y) * smoothstep(0.02, 0.08, distance(vec3(abs(position.x), position.yz), uHand) - 0.09);
  vec4 p = projectionMatrix * mvPosition, q = projectionMatrix * (mvPosition - vec4(0.0, 0.0, far, 0.0));
  gl_Position.z += (q.z / q.w - p.z / p.w) * gl_Position.w;
}`)
  }
  material.customProgramCacheKey = () => key + ' recedes ' + share
  material.needsUpdate = true
}

const which = (k, name) => Math.max(0, Object.keys(CHOICES[k][1]).indexOf(name))
export const suitUniforms = () => ({ ...looseUniforms(), uPrint: { value: Array.from({ length: 3 }, () => new T.Vector2()) }, uInk: { value: Array.from({ length: 3 }, () => new T.Color()) }, uUnder: { value: 0.012 }, uFitted: { value: 0 }, uDye: { value: Array.from({ length: 13 }, () => new T.Color()) }, uCut: { value: new T.Vector4() }, uEnds: { value: new T.Vector4() }, uSock: { value: new T.Vector2() }, uBelt: { value: 0 }, uLens: { value: new T.Vector2(...lens({})) }, uStuff: { value: [0, 1].map(() => new T.Vector4()) }, uTouch: { value: [0, 1].map(() => new T.Vector2()) } })
export function dye(u, kit) {
  ;['jacket', 'panel', 'trim', 'trousers', 'stripe', 'glove', 'scarf', 'pack', 'warmers', 'sock', 'hoops', 'straps', 'beltInk'].forEach((k, i) => u.uDye.value[i].set(kit[k]))
  u.uCut.value.set(which('pattern', kit.pattern), which('legs', kit.legs), { puffer: 1, vest: 1, jumper: 2, tee: 3, tank: 5 }[kit.cut] ?? 0, kit.cut === 'none' ? 0 : 1)
  u.uEnds.value.set(hemline(kit), sleeve(kit), reach(kit), waistline(kit))
  u.uUnder.value = kit.fit === 'leggings' ? 0.027 : 0.012 // socks go over leggings
  u.uFitted.value = gathered(kit) !== null ? -1 : kit.fit !== 'fitted' ? 0 : intoBoots(kit) ? 2 : 1
  // What is printed on the top, on the bottoms and on the underlayers.
  ;[[kit.topPrint, 0.5 + 0.5 * (kit.topPrintSize || 0), kit.topInk], [kit.legPrint, 0.5 + 0.5 * (kit.legPrintSize || 0), kit.legInk], [kit.basePrint, meant(kit, 'basePrintSize'), kit.baseInk]].forEach(([print, printSize, ink], i) => (u.uPrint.value[i].set(...printOf({ print, printSize })), u.uInk.value[i].set(ink)))
  u.uBelt.value = which('beltCut', kit.beltCut)
  u.uSock.value.set(which('socks', kit.socks), sockTop(kit))
  u.uLens.value.set(...lens(kit))
  stuffs(kit).forEach((s, i) => (u.uStuff.value[i].set(s.weave, s.size, s.depth, s.crease), u.uTouch.value[i].set(s.shine, s.fuzz)))
}

// The pattern on the underlayers of a skier on the slope: those have 1 in the last number of `aWear`, and how far down the arm they are in the second (m).
export const BENEATH = /* glsl */ `
vec3 beneath(vec3 c) {
  vec3 r = vRest;
  vec3 at = vWear.y > 0.05 ? onArm(r, vWear.y) : r.y < 0.8 ? vec3(atan(abs(r.x) - 0.1, r.z) * 0.09, r.y, 0.5655) : vec3(atan(r.x, r.z - 0.02) * 0.14, r.y, 0.8796);
  return mix(c, inked(c, 2, at), smoothstep(0.4, 0.6, vWear.w));
}`
export const SUIT = PRINTED + /* glsl */ `
uniform vec2 uPrint[3]; uniform vec3 uInk[3]; uniform float uFitted;
uniform vec3 uDye[13]; uniform float uBelt; uniform vec4 uEnds; uniform vec2 uSock; uniform vec4 uCut, uStuff[2]; uniform vec2 uTouch[2];
varying vec3 vRest; varying vec4 vWear;
float suitNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(0.0, 57.0, 113.0, 170.0) + dot(i, vec3(1.0, 57.0, 113.0))) * 43758.5453), k = fract(sin(vec4(1.0, 58.0, 114.0, 171.0) + dot(i, vec3(1.0, 57.0, 113.0))) * 43758.5453);
  vec4 a = mix(h, k, f.x); vec2 b = mix(a.xz, a.yw, f.y); return mix(b.x, b.y, f.z);
}
// 1 where x is between a and b, with an edge as wide as a pixel.
float within(float a, float b, float x) { float w = max(fwidth(x), 1e-5) * 0.7; return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
// Folds, from 0 in the hollow between them to 1 on their backs. They run across \`p\`, bend, and end somewhere.
float suitFolds(vec2 p, float seed) {
  vec2 bend = vec2(suitNoise(vec3(p * 0.6, seed)), suitNoise(vec3(p * 0.6 + 7.0, seed))) - 0.5;
  float a = suitNoise(vec3(p * vec2(0.55, 1.5) + bend * 1.7, seed + 3.0)), b = suitNoise(vec3(p.x * 0.9 + p.y * 0.9, p.y * 2.3 - p.x * 1.2, seed + 9.0) + bend.xyx);
  a = 1.0 - abs(2.0 * a - 1.0); b = 1.0 - abs(2.0 * b - 1.0);
  return a * a * 0.62 + b * b * 0.38;
}
// Cloth with its print. \`at\`: where on the cloth (m), and in z how far it is all around it there, or 0.
vec3 inked(vec3 c, int which, vec3 at) {
  vec2 kind = which == 0 ? uPrint[0] : which == 1 ? uPrint[1] : uPrint[2];
  if (kind.x < 0.5) return c;
  return printed(c, which == 0 ? uInk[0] : which == 1 ? uInk[1] : uInk[2], at.xy, at.z, kind, max(length(dFdx(vRest)), length(dFdy(vRest))));
}
// Around the arm, of which it is \`down\` metres to the shoulder, and along it.
vec3 onArm(vec3 r, float down) {
  bool fore = down > 0.24;
  vec3 along = fore ? vec3(0.508, -0.525, 0.683) : vec3(0.664, -0.747, 0.0), up = vec3(0.747, 0.664, 0.0); up = normalize(up - along * dot(up, along));
  vec3 from = vec3(abs(r.x), r.yz) - (fore ? vec3(0.339, 1.14, 0.02) : vec3(0.179, 1.32, 0.02));
  return vec3(atan(dot(from, cross(along, up)), dot(from, up)) * 0.05 * (r.x < 0.0 ? -1.0 : 1.0), down, 0.3142);
}
vec3 tartan(vec3 a, vec3 b, vec2 p) {
  vec2 q = abs(fract(p / 0.095) - 0.5), w = max(fwidth(p) / 0.095, vec2(1e-4)), band = 1.0 - smoothstep(vec2(0.2) - w, vec2(0.2) + w, q), thin = 1.0 - smoothstep(vec2(0.018), vec2(0.018) + w * 1.5, abs(q - 0.36));
  vec3 c = mix(a, b, (band.x + band.y) * 0.42);
  return mix(c, mix(a, vec3(1.0), 0.75), (thin.x + thin.y) * 0.36);
}
// The colour at this place, and in \`high\` how far the cloth bulges out there (m).
float suitMetal = 0.0; // 1 where that is of metal
vec3 suitColour(out float high) {
  vec3 r = vRest; float far = vWear.y, x = abs(r.x), end = uEnds.z; high = 0.0;
  if (vWear.x > 8.5) {
    if (far > 0.5) {
      // The belt: around it, 24 times as long as a flower is wide, and up from its middle, as a share.
      float s = atan(r.x, r.z - 0.01) * 0.14, up = -vWear.z, side = abs(up), knit = 0.5 + 0.5 * sin(r.y * 3400.0); vec3 c = uDye[11] * (0.9 + 0.1 * knit), ink = uDye[12];
      high = 0.0002 * knit;
      // It closes behind, with small hooks one above the other.
      float back = 0.4398 - abs(s), hook = 1.0 - smoothstep(0.0012, 0.0016, length(vec2(back - 0.004, (fract(r.y / 0.008) - 0.5) * 0.008)));
      c *= 1.0 - 0.4 * within(-1.0, 0.0008, back);
      if (hook * step(side, 0.8) > 0.5) { suitMetal = 1.0; high += 0.0006; return vec3(0.95, 0.95, 0.96); }
      if (uBelt < 0.5 || (uBelt > 2.5 && uBelt < 3.5)) return c * (1.0 - 0.22 * within(0.74, 0.84, side));
      if (uBelt < 1.5) {
        // Shaped panels with seams between them, and an elastic edge.
        float seam = abs(fract(s / 0.10996 + 0.5) - 0.5) * 0.10996; high -= 0.0006 * exp(-pow(seam / 0.0018, 2.0));
        return c * (1.0 - 0.4 * (1.0 - smoothstep(0.0006, 0.0012, seam)) * step(side, 0.84)) * (1.0 - 0.3 * within(0.83, 0.87, side));
      }
      if (uBelt < 2.5) return mix(c, ink, within(0.86, 0.95, side));
      if (uBelt < 4.5) {
        float down = (1.0 - up) * 0.018, edge = 0.0275 + 0.0075 * abs(cos(s / 0.01833 * 3.14159));
        if (down > edge) discard;
        return mix(mix(c, ink, within(edge - 0.0026, edge - 0.0008, down)), ink, within(0.86, 0.94, up));
      }
      // Edelweiss with leaves in between, and a zigzag along both edges.
      vec2 q = vec2((fract(s / 0.03665) - 0.5) * 0.03665, up * 0.02); float l = length(q), a = atan(q.y, q.x), leaf = length(vec2(abs(abs(q.x) - 0.0147) , q.y - 0.35 * (abs(q.x) - 0.0147)) / vec2(0.0032, 0.0062));
      float star = 1.0 - smoothstep(-0.0004, 0.0004, l - 0.0092 * (0.58 + 0.42 * pow(abs(cos(a * 3.0)), 0.8))), zig = within(-0.0006, 0.0006, abs(q.y) - 0.0152 - 0.0022 * abs(fract(s / 0.0061086) - 0.5));
      c = mix(c, mix(ink, vec3(0.2, 0.5, 0.3), 0.75), 1.0 - smoothstep(0.85, 1.05, leaf));
      c = mix(c, ink * (0.82 + 0.18 * abs(cos(a * 3.0))), max(star, zig)); c = mix(c, vec3(1.0, 0.76, 0.2), 1.0 - smoothstep(0.0021, 0.0026, l));
      high += 0.0005 * max(star, zig);
      return c;
    }
    // Fine elastic. At its end is a clasp, a loop of wire around a button, and further up a slim frame that sets how long it is.
    float across = abs(vWear.z), loop = length(vec2((far - 0.009) / 0.0088, vWear.z)), rib = 0.5 + 0.5 * sin(far * 3400.0);
    if (far < 0.009 && loop > 1.0) discard;
    float wire = within(0.7, 1.0, loop) * step(far, 0.0182), slide = within(0.064, 0.0715, far) * max(1.0 - within(0.0657, 0.0698, far), step(0.78, across));
    suitMetal = max(wire, slide);
    // Wire is round, so it has a bright side and a dark one.
    float off = wire > slide ? abs(loop - 0.85) / 0.15 : min(min(abs(far - 0.06485), abs(far - 0.07065)) / 0.00085, abs(across - 0.89) / 0.11);
    high = mix(0.0002 * rib, 0.0009 * sqrt(max(0.0, 1.0 - off * off)), suitMetal);
    return mix(uDye[11] * (0.88 + 0.12 * rib) * (1.0 - 0.2 * within(0.72, 0.82, across)) * (1.0 - 0.45 * within(-1.0, 0.7, loop) * (1.0 - within(-1.0, 0.42, loop))), vec3(0.95, 0.95, 0.96), suitMetal);
  }
  if (vWear.x > 7.5) {
    // Socks: three stripes below the elastic, or hoops all the way down.
    float d = (far - uSock.y) * 0.8; vec3 c = uDye[9];
    if (uSock.x > 1.5 && uSock.x < 2.5) c = mix(c, uDye[10], within(0.026, 0.044, d) + within(0.054, 0.072, d) + within(0.082, 0.1, d));
    if (uSock.x > 2.5) { float w = fwidth(d) / 0.044, t = abs(fract(d / 0.044 - 0.25) - 0.5); c = mix(c, uDye[10], smoothstep(0.25 + w, 0.25 - w, t)); }
    float rib = 0.5 + 0.5 * cos(atan(r.z - 0.01, x - mix(0.1, 0.179, far)) * 64.0), top = 1.0 - smoothstep(0.018, 0.022, d);
    high = 0.0006 * rib * (0.35 + 0.65 * top);
    return c * (0.8 + 0.2 * mix(1.0, rib, 0.35 + 0.5 * top)) * (1.0 - 0.3 * within(0.0205, 0.0225, d));
  }
  if (vWear.x > 6.5) {
    // The waistband is well under a top that hangs over it, where it could only poke out.
    if (uCut.w > 0.5 && r.y > uEnds.x + 0.06) discard;
    vec3 c = inked(uDye[3], 1, vec3(r.xy, 1.0053));
    if (uCut.y > 0.5 && uCut.y < 1.5) c = mix(c, uDye[4], within(-0.021, 0.021, x - 0.251));
    if (uCut.y > 2.5 && uCut.y < 3.5) c = tartan(c, uDye[4], r.xy);
    // It really hangs in folds: see hang.js.
    float f = suitFolds(vec2(r.x * 44.0, r.y * 38.0), 4.0) * uStuff[1].w;
    high = 0.0008 * f;
    c *= 1.0 - 0.5 * smoothstep(uEnds.x - 0.075, uEnds.x - 0.005, r.y) * step(0.5, uCut.w);
    return c * (1.0 - 0.35 * within(0.075, 0.09, far) - 0.25 * within(0.955, 0.965, far));
  }
  if (vWear.x > 5.5) {
    float turn = atan(r.z - 0.01, x - mix(0.1, 0.179, far)), rib = abs(sin(turn * 17.0));
    if (vWear.z > 0.01) {
      // Fibres: thin at the tip, darker at the root, and bent every which way.
      vec2 p = vec2(turn * 0.075, far * 0.8) / 0.0021; p += vWear.z * 1.6 * (vec2(suitNoise(vec3(p * 0.21, 1.0)), suitNoise(vec3(p * 0.21, 7.0))) - 0.5) * 2.0;
      vec2 cell = floor(p), q = fract(p) - 0.5; float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453), k = fract(h * 57.3);
      if (vWear.z > 0.35 + 0.65 * h || length(q + (k - 0.5) * 0.4) > 0.62 * (1.0 - vWear.z * 0.72)) discard;
      return uDye[8] * mix(0.62, 1.18, vWear.z) * (0.88 + 0.24 * k) * (0.8 + 0.2 * rib);
    }
    high = 0.002 * rib;
    return uDye[8] * (0.5 + 0.4 * rib);
  }
  if (vWear.x > 4.5) return uDye[7] * (1.0 - 0.35 * within(0.68, 0.76, x));
  if (vWear.x > 3.5) { float rib = abs(sin((r.y + 0.3 * r.x) * 420.0)); high = 0.0009 * rib; return uDye[6] * (0.82 + 0.2 * rib); }
  if (vWear.x > 2.5) { high = 0.0012 * suitNoise(r * 90.0); return uDye[5]; }
  if (vWear.x > 1.5) {
    float axis = mix(0.1, 0.179, far), depth = 0.004 + 0.033 * smoothstep(0.0, 0.48, far) - 0.016 * smoothstep(0.5, 1.0, far), side = step(axis, x), around = atan(x - axis, r.z - depth) * 0.085;
    vec3 c = inked(uDye[3], 1, vec3(around, r.y, 0.5341));
    if (uCut.y > 0.5 && uCut.y < 1.5) c = mix(c, uDye[4], within(-0.021, 0.021, r.z - depth) * side * step(r.y, 1.0));
    if (uCut.y > 1.5 && uCut.y < 2.5) c = mix(c, uDye[4], within(0.36, 0.66, far + 0.06 * abs(x - axis) / 0.06) * step(depth, r.z));
    if (uCut.y > 2.5 && uCut.y < 3.5) c = tartan(c, uDye[4], vec2(around, r.y));
    if (uFitted < -0.5) {
      // Elastic in the hem: a band full of small ribs, and gathers that rise from it.
      float up = (end - far) * 0.8, rib = 0.5 + 0.5 * sin(around * 900.0 + 2.0 * suitNoise(vec3(around * 40.0, up * 30.0, 3.0))), band = 1.0 - smoothstep(0.022, 0.024, up);
      c *= 1.0 - 0.3 * band * (1.0 - rib) - 0.34 * within(0.0225, 0.0255, up);
      c *= 1.0 - 0.3 * exp(-pow((up - 0.028) / 0.012, 2.0)) * suitFolds(vec2(around * 30.0, up * 6.0), 4.0);
      high += 0.0009 * rib * band;
    } else c = mix(c, c * 0.62, within(0.0, uFitted > 0.5 ? 0.003 : 0.008, far - end + (uFitted > 0.5 ? 0.03 : 0.055)));
    if (uFitted > 0.5) {
      // Shaped panels: one seam curves from the hip pocket over the outside of the knee, one runs behind, and one inside the leg.
      float turn = atan(x - axis, r.z - depth), knee = (far - 0.5) / 0.16, wide = 0.085, line = 0.0011;
      float fore = 0.95 + 0.42 * smoothstep(0.3, 0.0, far) - 0.24 * exp(-knee * knee) , hind = 2.25 + 0.2 * exp(-knee * knee), inside = -1.35 + 0.3 * exp(-knee * knee);
      float on = step(r.y, uEnds.w - 0.036);
      if (uCut.y > 3.5) c = mix(c, uDye[4], within(fore, hind, turn) * on);
      float a = (turn - fore) * wide, b = (turn - hind) * wide, d = (turn - inside) * wide, sewn = max(within(-line, line, a), max(within(-line, line, b), within(-line, line, d) * step(0.04, far)));
      // Above and below the knee a seam bends around the front.
      float bend = 0.018 * turn * turn, front = within(inside, fore, turn);
      sewn = max(sewn, front * max(within(-line, line, (far - 0.425) * 0.8 + bend), within(-line, line, (far - 0.575) * 0.8 - bend)));
      // Stitches on both sides of the seams.
      float beside = max(within(0.0042, 0.0054, abs(a)), within(0.0042, 0.0054, abs(b))), stitch = step(0.35, fract(r.y / 0.0042)) * (1.0 - smoothstep(0.0012, 0.003, fwidth(r.y)));
      // A pocket on the thigh with a zip.
      float zip = within(-0.0024, 0.0024, (turn - 1.55) * wide - (far - 0.2) * 0.12) * within(0.12, 0.27, far), teeth = within(-0.0009, 0.0009, (turn - 1.55) * wide - (far - 0.2) * 0.12) * within(0.125, 0.265, far);
      c = mix(c, c * 0.5, sewn * on * 0.8); c = mix(c, c * 1.35 + 0.03, beside * stitch * on * 0.5);
      c = mix(c, uDye[3] * 0.45, zip * on); c = mix(c, vec3(0.62), teeth * on * 0.6);
      high -= 0.0009 * on * exp(-pow(min(min(abs(a), abs(b)), abs(d)) / 0.0022, 2.0));
    } else c = mix(c, c * 0.55, within(-0.0016, 0.0016, r.z - depth - 0.03) * side * step(r.y, 1.0) * 0.6);
    c = mix(c, uDye[3] * 0.5, step(uEnds.w - 0.027, r.y));
    // The folds are in the shape: see folds.js. Here are only the finest creases.
    float fine = suitFolds(vec2(around * 60.0, r.y * 42.0), 6.0);
    high += uStuff[1].w * 0.0009 * fine * (uFitted > 0.5 ? 0.45 : 1.0);
    // Less light gets under the edge of a top, and in between the legs.
    c *= (1.0 - 0.5 * smoothstep(uEnds.x - 0.075, uEnds.x - 0.005, r.y) * step(0.5, uCut.w)) * (1.0 - 0.42 * exp(-pow((x - 0.02) / 0.045, 2.0)) * smoothstep(0.6, 0.85, r.y));
    return c;
  }
  float arm = within(0.0, 9.0, vWear.z), y = r.y, down = far * 0.42;
  vec3 c = inked(uDye[0], 0, arm > 0.5 ? onArm(r, down) : vec3(atan(r.x, r.z - 0.02) * 0.14, y, 0.8796)), panel = uDye[1], trim = uDye[2]; float p = uCut.x;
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
  } else if (p < 6.5) c = mix(c, panel, mix(step(r.x, 0.0), step(0.0, r.x), arm));
  else c = tartan(c, panel, mix(vec2(r.x + step(r.z, 0.0) * 0.03, y), vec2(r.z, down), arm));
  float front = step(0.02, r.z) * (1.0 - arm);
  c = mix(c, trim, max(max(1.0 - step(uEnds.x + 0.014, y), step(uCut.z > 4.5 ? 9.0 : uCut.z > 2.5 ? 1.409 - max(0.0, r.z) * 0.24 : 1.424, y) * (1.0 - arm)), step(uEnds.y - 0.04, far) * arm));
  // Zips are for jackets.
  if (uCut.z < 1.5) {
    c = mix(c, trim * 0.75, within(-0.0065, 0.0065, r.x) * front);
    c = mix(c, trim * 0.45, within(-0.0014, 0.0014, r.x) * front);
    c = mix(c, trim * 0.55, within(-0.0028, 0.0028, x - 0.108 + (y - 0.96) * 0.3) * within(max(0.905, uEnds.x + 0.06), 1.02, y) * front);
  }
  float baffle = mix(y, down, arm) / 0.062;
  if (uCut.z > 0.5 && uCut.z < 1.5) {
    float s = abs(sin(baffle * 3.14159)), open = step(0.86, y);
    c *= mix(1.0, 0.62 + 0.4 * smoothstep(0.0, 0.4, s), open);
  } else {
    high = uStuff[0].w * 0.0009 * suitFolds(mix(r.xy * vec2(44.0, 38.0), vec2(r.z * 44.0, down * 44.0), arm), 8.0);
    // A knitted hem and cuffs, in ribs.
    if (uCut.z > 1.5 && uCut.z < 2.5) { float rib = max(1.0 - step(uEnds.x + 0.055, y), step(uEnds.y - 0.11, far) * arm), u = mix(atan(r.x, r.z + 0.015) * 0.155, atan(r.z + 0.012, x - 0.36 + y - 1.05) * 0.045, arm) / 0.0072, wave = mix(0.6, abs(sin(u * 3.14159)), smoothstep(0.9, 0.35, fwidth(u))); high += 0.0009 * rib * wave; c *= 1.0 - 0.3 * rib * (1.0 - wave); }
  }
  high *= smoothstep(0.0, 0.3, abs(vWear.z));
  // Under the arms, and under the chin.
  c *= 1.0 - 0.34 * smoothstep(0.1, 0.17, x) * smoothstep(1.31, 1.2, y) * smoothstep(0.86, 1.05, y) * (1.0 - arm) - 0.35 * smoothstep(1.4, 1.45, y) * (1.0 - arm);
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
// A coloured lens. However clear it is, what it reflects stays as bright.
function lensMaterial(u) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, transparent: true, depthWrite: false, envMapIntensity: 1 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uLens = u.uLens
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uLens;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        // A mirror takes on some of the colour of the lens, and more light at the edges.
        material.specularColor = mix(vec3(0.05), mix(vec3(0.8), diffuseColor.rgb * 1.15 + 0.05, 0.8), uLens.y);`)
      .replace('#include <opaque_fragment>', `vec3 mirrored = reflectedLight.directSpecular + reflectedLight.indirectSpecular * 2.6; float thick = uLens.x * mix(1.0, 0.9, uLens.y);
        float cover = thick + (1.0 - thick) * min(1.0, max(mirrored.r, max(mirrored.g, mirrored.b)));
        gl_FragColor = vec4(((reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * thick * mix(1.0, 0.6, uLens.y) + mirrored) / max(cover, 0.001), cover);`)
  }
  return m
}
/** The shadow of clothes that move. */
export function suitShadow(u) {
  const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNet: u.uNet, uLoose: u.uLoose })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LOOSE).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 way, turn; loosen(way, turn); transformed += way;')
  }
  return m
}
/** For `sew` in tailor.js: clothes and gear, and lenses. */
export function suitMaterials() {
  const m = suitMaterial()
  return [m, lensMaterial(m.userData.uniforms)]
}
function suitMaterial() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: T.DoubleSide }), u = suitUniforms()
  m.userData.dye = (kit) => dye(u, kit)
  m.userData.uniforms = u
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute vec4 aWear; varying vec3 vRest; varying vec4 vWear;' + LOOSE + LAYERS)
      .replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position = recede(mvPosition, layer(aWear, aRest.y));')
      .replace('#include <beginnormal_vertex>', 'vec3 way, turn; loosen(way, turn);\n#include <beginnormal_vertex>\nobjectNormal += turn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += way; vRest = aRest; vWear = aWear;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + SUIT + WEAVE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float high = 0.0, near = 0.0, threads = 0.5; bool worn = vWear.x > 0.5; vec2 touch = vec2(0.0), at = vec2(0.0); vec4 stuff = vec4(3.0, 0.004, 1.0, 0.0);
        if (worn) {
          float shade = diffuseColor.r; diffuseColor.rgb = suitColour(high) * shade;
          if (vWear.x < 1.5) stuff = uStuff[0], touch = uTouch[0]; else if (vWear.x < 2.5 || (vWear.x > 6.5 && vWear.x < 7.5)) stuff = uStuff[1], touch = uTouch[1]; else if (vWear.x < 3.5) stuff = vec4(1.0, 0.0022, 0.6, 0.0);
          else touch = vec2(0.0, 0.8), stuff.z = 0.5;
          if (vWear.x > 8.5) touch = vec2(0.45, 0.25) * (1.0 - suitMetal), stuff.z = 0.0;
          // Along the body and around it, or along the sleeve.
          bool sleeve = vWear.x < 1.5 && vWear.z > 0.0; vec3 side = abs(cross(dFdx(vRest), dFdy(vRest)));
          at = vec2(side.x > side.z ? vRest.z : vRest.x, sleeve ? vWear.y * 0.42 : vRest.y) / stuff.y;
          near = 1.0 - smoothstep(0.05, 0.16, max(length(dFdx(at)), length(dFdy(at))));
          threads = weave(at, stuff.x);
          diffuseColor.rgb *= 1.0 + (wn(vec2(at.x * 0.9, at.y * 0.04)) * 0.5 + wn(vec2(at.x * 0.04, at.y * 0.9)) * 0.5 - 0.5) * 0.18 * stuff.z;
          diffuseColor.rgb *= mix(1.0, 0.7 + 0.38 * threads, near * stuff.z);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = worn ? mix(0.95, 0.34, touch.x) : vWear.y > 0.5 ? 0.12 : vWear.z < -1.5 ? 0.85 : 0.42;\nroughnessFactor = mix(roughnessFactor, 0.14, suitMetal);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = max(metalnessFactor, suitMetal);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (worn) normal = suitBump(normal, -vViewPosition, high + threads * near * stuff.z * stuff.y * 0.35);')
      // Fibres that stand off the cloth catch the light around its edges.
      .replace('#include <opaque_fragment>', 'outgoingLight *= 1.0 + 0.9 * suitMetal;\nif (worn) outgoingLight += (diffuseColor.rgb * 0.9 + 0.08) * pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.6) * touch.y * 0.5;\n#include <opaque_fragment>')
  }
  return m
}
