// Skin, face and hair close to the head, and what the bodies wear until a game dresses them. Nothing is a texture.
// All is worked out for every pixel on the average figure, so it stays sharp and fits every body.
import * as T from 'three'
import { scalp, COMB, combing, STRANDS, DIRECT, LID, LID_DOWN } from './hair.js'
import { NIPPLE_X, NIPPLE_Y, nippleProfile } from './tailor.js'
import { outfit, outer, inside, trimmed, BUMP } from './cloth.js'
import { OUTER, slots, has, EDGES, BRIEFS, POUCH } from './pieces.js'
import { waistband, panelEnd } from './bikini.js'
import { glsl } from './pattern.js'
import { cloths, FABRICS, CLOTH, tone as seen, INSERTS } from './fabric.js'
import { MUSCLES } from './flex.js'

/** Colours are anything three.js reads. Lengths go from 0 to 1. */
export const DRESS = {
  skin: '#d3a087',
  sheen: 0.6, // 0 is matt, 1 is oiled or sweaty
  freckles: 0.1,
  pores: 0.5, rosy: 0.5, patchy: 0.5, // how rough the skin is from close by, how much blood shows through, and how uneven its colour is
  nippleSize: 0.5, nippleProjection: 0.5, areolaSize: 0.5, // independent scales from 0 to 1
  stubble: 0.4, // on a masculine face
  bodyHair: 0, // on chest, belly, arms and legs, more so on a masculine frame, and under the arms
  eyes: '#5b4030',
  lips: null, // lipstick of this colour; null is bare lips, which have their colour from the skin
  brows: 0.5, // from thin to thick
  hair: { colour: '#2e1f17', style: null, volume: 0.35 }, // one of STYLES in hair.js; null is long on a feminine frame, short on a masculine one
  underwear: '#090a0e', // a triangle top and a G-string: their colour. false is without them, in T-shirt and shorts
  over: [], // what goes over the underwear, any of OUTER in pieces.js: 'socks', 'leggings', 'shorts', 'tank', 'longsleeve', 'shirt', 'gathered', 'tucked', 'skirt', 'pleated', 'wrapped', 'puffer', 'dress', 'loose', 'warmers', 'scarf' and 'hat'.
  // The settings of each are under its name, but for the shirt, which has `top`, and the shorts, which have `bottom`.
  front: null, // of the bikini bottoms: 'flat' or 'pouch'; null is what goes with the frame
  back: 0, // of the bikini bottoms: 0 is a string, 1 covers the seat
  style: 'bikini', // what the underwear is: 'bikini' or 'bodysuit', which is one piece. suitNeck and suitBack: how deep it is cut in front and behind; suitWide: how wide behind; suitLeg: how high at the side; suitFront and suitSeat: how much of the front and of the bottom it covers
  suitNeck: 0.4, suitBack: 0.3, suitWide: 0.5, suitLeg: 0.55, suitFront: 0.4, suitSeat: 0.75,
  halter: false, // true wears the bikini top on a flat masculine chest too; everyone else always does
  topOn: true, bottomsOn: true, // false takes that piece of the bikini off
  topSize: 0.5, bottomSize: 0.5, // how much the cups and the front panel cover, from 0 to 1
  lining: 0.15, // of the cups, from thin to padded
  ties: 'none', // at the hips: 'bow', 'long' or 'ring'
  backTies: 'none', // of the top, behind the back and the neck: the same kinds
  bow: 0.5, // how large those are
  // The fabric of underwear, see fabric.js, which has ready-made ones and colours. A T-shirt and shorts have the same settings.
  weave: 'satin', // 'satin', 'knit', 'mesh', 'twill' or 'wool'
  fabricMannequin: false, // grey fitting model with garments on
  opacity: 1, // how opaque the top fabric is, excluding trim and cords; the bottoms have their own
  texture: 0.2, // how much of the weave shows
  softness: 0.5, // 0 stands off the body in smooth lines, 1 follows it and gathers
  stretch: 0.3, // how far it gives: one that hardly does holds the bust more firmly
  weight: 0.45, // how heavy it is, which shows where it hangs
  print: 'plain', ink: '#f4f5f6', printSize: 0.5, fluff: 0, // a pattern, one of PRINTS in fabric.js, its colour and how large it is
  tightness: 0.5, // of straps and band: tight ones lift the bust and press into the skin
  shine: 0.5, // 0 is matt, 0.5 satin, 1 like wet vinyl
  trim: false, // the colour of edges, strings and ties; false is that of the cloth
  trimWidth: 0, // 0 is a cord, 1 a wide binding
  trimShine: false, // false is that of the cloth
  // What is different about the bottoms. null is as on the top, except opacity, which each piece has of its own.
  bottoms: { colour: null, weave: null, opacity: 1, texture: null, softness: null, stretch: null, weight: null, print: null, ink: null, printSize: null, shine: null, trim: null, trimWidth: null, trimShine: null },
  top: { colour: '#e4e7ea', ...FABRICS.cotton[1], ...CLOTH, sleeve: 0.06, hem: 0.75 }, // sleeve: 0 is cut at the shoulder, 1 goes to the wrist. hem: 0 under the bust, 1 on the hips
  bottom: { colour: '#1d2433', ...FABRICS.twill[1], ...CLOTH, leg: 0.22 }, // leg: 0 briefs, 1 to the ankle
  ...Object.fromEntries(OUTER.filter((g) => g.usual).map((g) => [g.name, g.usual])),
}
const { abs, min, max, pow, sin, cos, exp } = Math, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x)), ease = smooth

const shapes = (kit) => {
  const J = (n) => kit.joints[kit.boneAt[n]], hip = J('LeftUpLeg').y, shoulder = J('LeftArm').y, arm = J('LeftArm').distanceTo(J('LeftForeArm')) + J('LeftForeArm').distanceTo(J('LeftHand')), leg = hip - J('LeftFoot').y
  return { hip, shoulder, arm, leg, neck: J('Neck').y }
}
export function cover(d, kit, sort, laid) {
  const R = kit.rest.array, thick = new Float32Array(kit.count), ends = new Float32Array(kit.half), cloth = [], wear = outfit(d, kit, sort, laid)
  const over = outer(d, kit, sort), upper = (i) => over.reduce((m, o) => max(m, inside(kit, o, o.top, i)), inside(kit, wear, wear.top, i)), lower = (i) => over.reduce((m, o) => max(m, inside(kit, o, o.bottom, i)), inside(kit, wear, wear.bottom, i))
  const pressure = [], belt = [], join = panelEnd(wear.set[3]) - 0.003
  for (let i = 0; i < kit.count; i++) {
    if (kit.eye[i]) continue
    const x = Math.abs(R[i * 3]), y = R[i * 3 + 1], z = R[i * 3 + 2]
    thick[i] = (0.004 + d.hair.volume * (0.018 + 0.03 * smooth(1.58, 1.65, y))) * (d.hair.style !== 'none') * smooth(-0.004, 0.045, scalp(x, y, z))
    if (d.underwear && kit.limb.array[i * 3] <= 0) {
      // Beside the front panel the strings press in, wherever they run on this body: see `#cover` in body.js.
      const briefs = wear.bottom === BRIEFS || wear.bottom === POUCH
      const panel = briefs ? smooth(-0.02, 0.02, z) * (1 - smooth(join, join + 0.02, x)) : 0, band = briefs ? waistband(x, y, z, wear) * panel : 0
      if (y > 0.84 && y < 1.09 && briefs || wear.top && wear.laid[i * 3 + 1] > 1.27) belt.push(i)
      // The narrow back strip already sits in a fold. Leave the surrounding skin alone.
      const hem = max(smooth(-0.03, 0.03, z), smooth(0.9, 0.94, y))
      const edge = !briefs ? 0 : hem * (1 - smooth(0, 0.019, abs(inside(kit, wear, wear.bottom, i)))) * (z < 0 || y > 0.88 ? panel : 1)
      const topEdge = !wear.top ? 0 : (1 - smooth(1.265, 1.285, wear.laid[i * 3 + 1])) * (1 - smooth(0, 0.022, abs(inside(kit, wear, wear.top, i))))
      const depth = max((0.005 - 0.0035 * smooth(0.03, 0.07, z) * (1 - smooth(0.05, 0.09, x))) * band, 0.0018 * edge, 0.0018 * topEdge)
      if (depth) pressure.push(i * 3, depth)
    }
    // Cloth spans hollows, less so near its edges.
    if (i < kit.half && (ends[i] = smooth(0, 0.05, max(upper(i), lower(i)))) > 0) cloth.push(i)
  }
  // Muscles show less through cloth, as in the shader. Next to an edge the cloth follows them.
  const bare = new Float32Array(kit.total)
  for (let i = 0; i < kit.total; i++) bare[i] = 1 - max(0.78 * smooth(0, 0.03, upper(i)), 0.45 * smooth(0, 0.03, lower(i)))
  return { thick, ends, bare, pressure, belt, cloth: Uint16Array.from(cloth) }
}
export function paint(dress, kit) {
  const m = shapes(kit), u = { uFabricOpacity: { value: new T.Vector2() }, uProfile: { value: new T.Vector2() }, uChestSize: { value: new T.Vector2() }, uFur: { value: 0 }, uPanel: { value: 0 }, uSkin: { value: new T.Color() }, uIris: { value: new T.Color() }, uLips: { value: new T.Vector4() }, uMirth: { value: new T.Vector2() }, uBrow: { value: new T.Vector3() }, uGaze: { value: new T.Vector3(0, 0, 1) }, uBrows: { value: 1 }, uHair: { value: new T.Color() }, uTop: { value: new T.Color() }, uBottom: { value: new T.Color() }, uTopTrim: { value: new T.Color() }, uBottomTrim: { value: new T.Color() }, uTrims: { value: new T.Vector2() }, uOver: { value: OUTER.map(() => new T.Vector4()) }, uOverDye: { value: OUTER.map(() => new T.Color()) }, uOverTrim: { value: OUTER.map(() => new T.Color()) }, uOverCut: { value: OUTER.map(() => -9) }, uOverOpacity: { value: OUTER.map(() => 1) }, uEdge: { value: new T.Vector4() }, uLong: { value: 0 }, uMale: { value: 0 }, uPlain: { value: 0 }, uTone: { value: new Float32Array(MUSCLES.length) }, uFat: { value: 0 }, uLid: { value: 0 }, uBend: { value: new T.Vector2() }, uWear: { value: new T.Vector2() }, uWorn: { value: 0 }, uFine: { value: 1 }, uSheen: { value: 0 }, uComb: { value: new T.Vector4() }, uFreckles: { value: 0 }, uComplexion: { value: new T.Vector3(1, 1, 1) }, uStubble: { value: 0 }, uTape: { value: new T.Vector4() }, uTapeOn: { value: 0 }, uTapeColour: { value: new T.Color() } }
  const material = new T.MeshStandardMaterial({ roughness: 0.56 }), f = (x) => x.toFixed(5)
  material.userData.uniforms = u
  material.userData.dress = (d, sort) => {
    u.uSkin.value.set(d.skin)
    u.uIris.value.set(d.eyes)
    const lips = new T.Color(d.lips || '#000')
    u.uLips.value.set(lips.r, lips.g, lips.b, d.lips ? 1 : 0)
    u.uBrows.value = 0.55 + 0.9 * d.brows
    u.uSheen.value = d.sheen
    u.uFreckles.value = d.freckles
    u.uComplexion.value.set((2 * d.pores) ** 2, (2 * d.rosy) ** 1.4, (2 * d.patchy) ** 1.6)
    u.uStubble.value = d.stubble
    u.uFur.value = d.bodyHair
    const { width, height } = nippleProfile(d.nippleSize, d.nippleProjection)
    u.uProfile.value.set(width, height)
    u.uChestSize.value.set(d.nippleSize, d.areolaSize).clampScalar(0, 1)
    u.uHair.value.set(d.hair.colour)
    const [upper, lower] = cloths(d)
    u.uTop.value.set(seen(upper))
    u.uBottom.value.set(seen(lower))
    u.uFabricOpacity.value.set(upper.opacity, lower.opacity).clampScalar(0, 1)
    u.uTopTrim.value.set(upper.trim)
    u.uBottomTrim.value.set(lower.trim)
    u.uTrims.value.set(...[upper, lower].map((c) => trimmed(c, d.underwear)))
    const wear = outfit(d, kit, sort)
    u.uWear.value.set(wear.top, wear.bottom)
    u.uPanel.value = panelEnd(wear.set[3])
    const way = combing(d.hair.style ?? (sort?.short ? 'short' : 'long'))
    u.uComb.value.set(...COMB[way], +(way === 'parted'))
    u.uLong.value = d.hair.style === 'none' ? 0 : 1
    u.uEdge.value.set(...wear.set)
    const over = outer(d, kit, sort).filter((o) => !o.garment.made)
    u.uOver.value.forEach((to, i) => {
      if (!over[i]) return to.set(0, 0, 0, 0)
      const { piece, garment, set, cloth } = over[i]
      to.set(piece, ...slots(piece).map((k) => set[k]), trimmed(cloth, false))
      // The cloth of a skirt is painted on the hips, where it folds, and only from far away on the legs.
      u.uOverCut.value[i] = garment.split ? Math.max(0.77, set[3] + 0.055) : garment.skirt ? 0.77 : -9
      u.uOverOpacity.value[i] = max(0, min(1, cloth.opacity))
      u.uOverDye.value[i].set(seen(cloth))
      u.uOverTrim.value[i].set(cloth.trim)
    })
  }
  material.userData.dress(dress)
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest, aHer, aLimb;\nattribute vec2 aTaut;\nvarying vec2 vTaut;\nuniform vec4 uComb;\nvarying vec3 vRest, vHer, vLimb, vShape, vFlow, vLook;').replace('#include <project_vertex>', `#include <project_vertex>
{
  // Which way the hair here is combed, and from where the camera sees this, both as if the body stood at rest.
  mat3 turn = mat3(modelViewMatrix);
#ifdef USE_SKINNING
  turn = turn * mat3(skinMatrix);
#endif
  vec3 out1 = normalize(aRest - vec3(0.0, 1.575, 0.048)), pole = uComb.xyz * vec3(uComb.w > 0.5 && aRest.x < 0.0 ? -1.0 : 1.0, 1.0, 1.0);
  vFlow = turn * (pole - out1 * dot(out1, pole));
  vLook = normalize(-mvPosition.xyz) * turn;
}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvShape = position;\nvRest = aRest;\nvHer = aHer;\nvLimb = aLimb;\nvTaut = aTaut;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest, vHer, vLimb, vShape, vFlow, vLook;
varying vec2 vTaut;
uniform vec4 uLips;
uniform vec3 uSkin, uComplexion, uIris, uHair, uTop, uBottom, uTopTrim, uBottomTrim, uTapeColour;
uniform vec2 uTrims, uFabricOpacity;
${INSERTS}
uniform vec4 uEdge, uTape, uOver[${OUTER.length}]; // what goes over the underwear: the piece, its two lengths, and how wide its trim is
uniform vec3 uOverDye[${OUTER.length}], uOverTrim[${OUTER.length}];
uniform float uOverCut[${OUTER.length}], uOverOpacity[${OUTER.length}];
uniform float uBrows, uFur, uPanel, uLong, uTapeOn, uMale, uLid, uWorn, uFine, uFreckles, uStubble, uSheen, uFat, uPlain;
uniform vec2 uBend, uMirth;
uniform vec3 uBrow, uGaze;
uniform float uTone[${MUSCLES.length}];
uniform vec4 uComb;
uniform vec2 uWear, uChestSize, uProfile;
// For the lighting below: how much of this is skin, how thin it is, and its normal without pores and muscles.
float flesh = 0.0, thin = 0.0, shine = 0.0, mane = 0.0, shift = 0.0;
vec3 calm;
// What light leaves of the colour in the shade: it has gone further through the skin, so it is deeper and redder.
#define SHADE vec3(1.0, 0.84, 0.71)
${STRANDS}
${EDGES}
${muscles(kit)}
${skin(kit, m)}
float inside(float d) { return clamp(d / max(fwidth(d), 1e-5) + 0.5, 0.0, 1.0); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 r = vec3(abs(vRest.x), vRest.yz);
float arm = vLimb.x * ${f(m.arm)}, leg = vLimb.y * ${f(m.leg)}, gloss = 0.0, cloth = 0.0, relief = 0.0;
vec2 slope = vec2(0.0);
vec3 dRx = dFdx(vRest) * vec3(vRest.x < 0.0 ? -1.0 : 1.0, 1.0, 1.0), dRy = dFdy(vRest) * vec3(vRest.x < 0.0 ? -1.0 : 1.0, 1.0, 1.0);
float dArmX = dFdx(arm), dArmY = dFdy(arm), dLegX = dFdx(leg), dLegY = dFdy(leg);
diffuseColor.rgb = uSkin;
if (vLimb.z < 1.5) {
  float top = edgeOf(uWear.x, ${has('cups', 'uWear.x')} ? vec3(abs(vHer.x), vHer.yz) : r, arm, leg, uEdge), bottom = edgeOf(uWear.y, r, arm, leg, uEdge);
  if (uFine > 0.5) {
    // Strings run their own way over each body, see strings.js, so nothing is drawn where the pattern has them.
    if (${has('cups', 'uWear.x')}) top = min(top, 1.287 - vHer.y);
    if (${has('corded', 'uWear.y')}) bottom = min(bottom, (r.z > 0.0 ? uPanel : 0.004) - r.x);
  }
  if (uFine > 0.5) diffuseColor.rgb = complexion(r, arm, leg, uSkin);
  float maw = r.y > 1.4 && r.z > 0.03 && vLimb.z < 0.4 ? 1.0 - smoothstep(0.12, 0.38, vLimb.z) : 0.0;
  if (r.y > 1.4 && r.z > 0.06) {
    // The face. Lips, brows and lashes are drawn where the average face has them.
    vec2 q = r.xy;
    float up = q.y - 1.4884, lips = LIPS(r);
    if (lips > -0.004) {
      // Bare lips: redder than skin and a little uneven, the lower one lighter where it is full, and their colour ends softly in the skin.
      float body = strand(vec2(q.x * 260.0 + 7.0, q.y * 190.0)), lines = strand(vec2(vRest.x * (1.0 - 14.0 * abs(up)) * 1700.0 + 0.7 * sin(up * 900.0), up * 420.0));
      vec3 bare = uSkin * mix(vec3(0.86, 0.5, 0.5), vec3(0.84, 0.64, 0.61), uMale) * (0.88 + 0.16 * body) * (up > 0.0 ? 0.9 : 0.96 + 0.14 * exp(-dot((q - vec2(0.0, 1.4815)) / vec2(0.012, 0.004), (q - vec2(0.0, 1.4815)) / vec2(0.012, 0.004))));
      diffuseColor.rgb = mix(diffuseColor.rgb, bare, smoothstep(-0.0014, 0.0022, lips + (body - 0.5) * 0.001) * 0.85);
      // Put on by hand: it fades out at the edge, which is a little uneven and runs into the fine lines there, and lies thinner here and there and where the lips meet.
      float uneven = (strand(vec2(q.x * 420.0 + 3.0, q.y * 90.0)) - 0.5) * 0.0013 + (lines - 0.5) * 0.0005;
      float worn = smoothstep(-0.0009, 0.0021, lips + uneven) * (0.82 + 0.18 * strand(vec2(q.x * 700.0, q.y * 260.0))) * (1.0 - 0.25 * exp(-up * up / 0.0000016));
      diffuseColor.rgb = mix(diffuseColor.rgb, uLips.rgb, worn * 0.82 * uLips.a);
      float on = smoothstep(-0.0004, 0.0016, lips);
      diffuseColor.rgb *= 1.0 - 0.09 * on * smoothstep(0.55, 0.1, lines);
      shine -= mix(0.03, 0.12, uLips.a) * on - 0.1 * on * lines;
    }
    // Little light and no shine where the lips meet, and in the corners, where they turn in.
    vec2 tuck = (q - vec2(0.0236, 1.4881)) / vec2(0.0034, 0.0026);
    float meet = max(exp(-abs(up) / 0.0008) * (1.0 - smoothstep(0.02, 0.0245, q.x)), 0.75 * exp(-dot(tuck, tuck)));
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.3, 0.28), meet);
    shine += 0.45 * meet;
    vec2 e = (q - vec2(0.0301, 1.5521)) / vec2(0.0118, 0.0044);
    float rim = length(e);
    diffuseColor.rgb *= 1.0 - (e.y > -0.1 ? mix(0.7, 0.55, uMale) : 0.3) * smoothstep(mix(1.45, 1.35, uMale), 1.05, rim);
    // Brows, hair by hair: upright near the nose, and lying down towards the temples.
    float bx = (q.x - 0.0125) / 0.0405;
    if (bx > -0.12 && bx < 1.14 && abs(q.y - 1.57) < 0.02) {
      #define BROW(t) (mix(1.569, 1.5652, uMale) + mix(0.0056, 0.0042, uMale) * sin(clamp(t, -0.1, 1.1) * 2.3))
      #define BUSH(t) (uBrows * mix(0.0023, 0.0033, uMale) * (0.6 + 0.4 * smoothstep(0.0, 0.3, t)) * (1.0 - 0.72 * smoothstep(0.5, 1.0, t)))
      float far = smoothstep(0.00012, 0.0005, max(length(dRx.xy), length(dRy.xy))), first = floor(q.x / 0.00036), hairs = 0.0;
      if (far < 1.0) for (float k = -13.0; k < 4.0; k++) {
        float id = first + k, l = dice(vec2(id, 9.0)), at = (id + dice(vec2(id, 3.0))) * 0.00036, t = (at - 0.0125) / 0.0405;
        if (t < -0.02 + 0.05 * l || t > 0.97) continue;
        // Lower ones grow up, and upper ones over towards them.
        float up = dice(vec2(id, 5.0)) * 1.75 - 1.0, turn = mix(1.35, 0.2, smoothstep(0.0, 0.6, t)) - 0.28 * up + 0.3 * (l - 0.5);
        vec2 d = vec2(cos(turn), sin(turn)), from = q.xy - vec2(at, BROW(t) + up * BUSH(t));
        float along = dot(from, d), tall = mix(0.0027, 0.0046, smoothstep(0.0, 0.5, t)) * (0.75 + 0.5 * l) * (1.0 - 0.4 * smoothstep(0.7, 1.0, t)), over = along / tall;
        // Each bends a little and ends thin.
        float off = abs(dot(from, vec2(-d.y, d.x)) + 0.00045 * over * over);
        hairs = max(hairs, (1.0 - smoothstep(0.35, 1.0, off / (0.00017 * (1.0 - 0.65 * clamp(over, 0.0, 1.0))))) * step(0.0, along) * (1.0 - smoothstep(0.75, 1.0, over)));
      }
      float brow = (1.0 - smoothstep(0.35, 1.25, abs(q.y - BROW(bx) - 0.0005) / BUSH(bx))) * smoothstep(-0.03, 0.2, bx) * (1.0 - smoothstep(0.82, 1.05, bx));
      brow = mix(max(0.3 * brow, 0.88 * hairs), 0.68 * brow, far);
      diffuseColor.rgb = mix(diffuseColor.rgb, uHair * 0.8, brow);
      shine += 0.2 * brow;
    }
  }
  float t0 = atan(r.x, r.z - 0.03), g0 = (t0 - 1.62) / 0.2;
  float hair = r.y - 1.608 + 0.004 * exp(-t0 * t0 / 0.1225) + 0.056 * smoothstep(0.4, 1.36, t0) - 0.02 * exp(-g0 * g0) + 0.05 * smoothstep(1.7, 2.2, t0);
  // Strands run between the poles of the combing, and the hairline is where each of them starts.
  float h = 0.0;
  if (uLong > 0.5 && hair > -0.02) {
    vec3 o = normalize(vec3(uComb.w > 0.5 ? r.x : vRest.x, vRest.yz) - vec3(0.0, 1.575, 0.048)), e1 = normalize(cross(uComb.xyz, vec3(0.0, 0.28, 0.96))), e2 = cross(uComb.xyz, e1);
    float around = atan(dot(o, e1), dot(o, e2)) * 230.0, along = dot(o, uComb.xyz) * 3.0, fine = strand(vec2(around, along * 2.0)), some = strand(vec2(around * 0.25, along)), wide = strand(vec2(around * 0.05, along));
    float many = max(length(dRx), length(dRy)) / 0.0004;
    fine = mix(fine, 0.5, smoothstep(1.1, 2.8, many));
    some = mix(some, 0.5, smoothstep(4.0, 9.0, many));
    float start = hair + (0.6 * fine + 0.4 * some - 0.72) * 0.02;
    h = smoothstep(-0.0016, 0.0016, start);
    // The parting, where a little of the skin shows.
    if (uComb.w > 0.5) h *= 1.0 - 0.75 * (1.0 - smoothstep(0.0006, 0.0019, r.x + 0.0008 * fine)) * step(-0.02, r.z);
    diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(-0.008, 0.006, hair) * (1.0 - h);
    diffuseColor.rgb = mix(diffuseColor.rgb, uHair * (0.42 + 0.4 * fine + 0.3 * some + 0.25 * wide), h);
    shift = (fine - 0.5) * 0.16 + (some - 0.5) * 0.12 + (wide - 0.5) * 0.12;
    mane = h;
  }
  // Under the clothes (cloth.js) the skin has their colour; from far away that is all there is of them.
  float under = 0.012 * uWorn, b = inside(bottom - under), t = inside(top - under), beside = max(top, bottom);
  // Do not paint a second layer of fabric underneath a see-through piece.
  b *= uWorn > 0.5 ? 1.0 - step(uFabricOpacity.y, 0.9999) : uFabricOpacity.y;
  t *= uWorn > 0.5 ? 1.0 - step(uFabricOpacity.x, 0.9999) : uFabricOpacity.x;
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(uBottomTrim, uBottom, smoothstep(uTrims.y - 0.0008, uTrims.y + 0.0006, bottom)) * (1.0 - 0.5 * uWorn), b);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(uTopTrim, uTop, smoothstep(uTrims.x - 0.0008, uTrims.x + 0.0006, top)) * (1.0 - 0.5 * uWorn), t);
  // And those over the underwear.
  for (int i = 0; i < ${OUTER.length}; i++) {
    vec4 o = uOver[i];
    if (o.x < 0.5) break;
    float q = uWorn > 0.5 ? max(o.z, uOverCut[i]) : o.z, d = edgeOf(o.x, r, arm, leg, vec4(o.y, q, o.y, q)), on = inside(d - under) * (uWorn > 0.5 ? 1.0 - step(uOverOpacity[i], 0.9999) : uOverOpacity[i]);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(uOverTrim[i], uOverDye[i], smoothstep(o.w - 0.0008, o.w + 0.0006, d)) * (1.0 - 0.5 * uWorn), on);
    if (${has('lower', 'o.x')}) b = max(b, on);
    else t = max(t, on);
    beside = max(beside, d);
  }
  // Next to an edge the skin is a little in its shadow, and pressed in.
  float press = uWorn * exp(-max(0.0, -beside) / 0.0032);
  diffuseColor.rgb *= 1.0 - 0.3 * press * (1.0 - max(b, t));
  cloth = max(max(b, t), h);
  // Inside the mouth the cheeks are wet and pink, and it is dark further in.
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.16, 0.04, 0.036), vec3(0.88, 0.36, 0.3), smoothstep(0.06, 0.125, r.z)) * (0.94 + 0.12 * grain(r * 260.0)), maw);
  shine -= 0.12 * maw;
  flesh = (1.0 - cloth) * (1.0 - 0.85 * maw);
  thin = flesh * smoothstep(0.077, 0.085, r.x) * span(1.505, 1.6, 0.008, r.y);
  // Muscles, on the skin and less through cloth. Skin is a little darker in the hollows between them.
  if (r.y < 1.42) {
    float show = 1.0 - max(0.78 * smoothstep(0.0, 0.03, top), 0.45 * smoothstep(0.0, 0.03, bottom)), lean = 1.0 - 0.45 * clamp(uFat, 0.0, 1.0);
    float bent = vRest.x > 0.0 ? uBend.x : uBend.y;
    #define RELIEF(p, a, l) ((muscles(p, a, l) + landmarks(p, a, l) * lean + bent * groin((p).x, (p).y) * smoothstep(0.0, 0.04, (p).z)) * show)
    relief = RELIEF(r, arm, leg);
    // One step to the side is as long as on this body, not on the average one, which is stretched differently in each triangle.
    float sx = clamp(length(dFdx(vViewPosition)) / max(length(dRx), 1e-7), 0.3, 3.0), sy = clamp(length(dFdy(vViewPosition)) / max(length(dRy), 1e-7), 0.3, 3.0);
    slope = vec2(RELIEF(r + dRx * sx, arm + dArmX * sx, leg + dLegX * sx), RELIEF(r + dRy * sy, arm + dArmY * sy, leg + dLegY * sy)) - relief;
    diffuseColor.rgb *= 1.0 + clamp((muscles(r, arm, leg) * 20.0 + landmarks(r, arm, leg) * 22.0 + bent * groin(r.x, r.y) * smoothstep(0.0, 0.04, r.z) * 26.0) * show, -0.2, 0.05);
    // The navel is deeper than light reaches.
    diffuseColor.rgb *= 1.0 - 0.6 * show * smoothstep(0.02, 0.05, r.z) * dip(length((r.xy - vec2(0.0, 1.0355)) / vec2(0.7, 1.35)), 0.0052);
  }
  // Nipples show on every body, also under a see-through top. The landmark is the same as the cup fitting.
  if (uPlain < 0.5 && r.z > 0.10 && arm < 0.01) {
    vec2 q = r.xy - vec2(${NIPPLE_X}, ${NIPPLE_Y});
    float radius = length(q);
    if (radius < 0.075) {
      float pixel = max(length(dRx.xy), length(dRy.xy));
      float edge = 0.0016 + 0.5 * min(pixel, 0.009);
      float areola = mix(0.006, 0.032, uChestSize.y);
      float width = uProfile.x;
      float ring = 1.0 - smoothstep(areola - edge, areola + edge, radius);
      float tip = dip(radius, width);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.68, 0.42, 0.39), ring) * (1.0 - 0.24 * tip);
      // The slope of the small dome, faded out when it is smaller than a pixel.
      float rise = uProfile.y * tip / (width * width);
      slope -= 2.0 * rise * vec2(dot(q, dRx.xy), dot(q, dRy.xy)) * (1.0 - smoothstep(0.002, 0.008, pixel));
    }
  }
  if (uPlain > 0.5) {
    // Only the shape, in grey. The bodysuit is a little darker than the rest.
    float suit = min(min(1.308 + 0.75 * sqrt(r.x * r.x + 0.0016) - r.y, r.y - 0.68), 0.03 - arm);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(mix(0.42, 0.33, inside(suit))), 1.0 - h);
    if (uPlain > 1.5) {
      // Slack skin is blue, then green and yellow, and taut skin is red.
      float t = clamp(vTaut.x, 0.0, 1.0) * 3.0;
      vec3 tint = mix(mix(mix(vec3(0.03, 0.12, 0.6), vec3(0.05, 0.45, 0.3), clamp(t, 0.0, 1.0)), vec3(0.85, 0.6, 0.05), clamp(t - 1.0, 0.0, 1.0)), vec3(0.7, 0.03, 0.03), clamp(t - 2.0, 0.0, 1.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, tint, smoothstep(0.0, 0.9, vTaut.y) * (1.0 - h));
    }
    slope = vec2(0.0);
    cloth = 1.0;
    flesh = thin = shine = relief = 0.0;
  }
  // Skin folds where a smile gathers it: from the nose past the mouth, under the eyes, and beside them.
  if (r.y > 1.47 && r.z > 0.08 && uPlain < 0.5 && uMirth.x + uMirth.y + uBrow.x + uBrow.y + uBrow.z > 0.01) {
    float g0 = GATHERS(r);
    slope += vec2(GATHERS(r + dRx) - g0, GATHERS(r + dRy) - g0);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.6, 0.47, 0.43), clamp(-g0 * 950.0, 0.0, 0.42));
  }
  // Lips have fine lines from top to bottom.
  if (r.z > 0.1 && uPlain < 0.5 && abs(r.y - 1.488) < 0.016) {
    float c0 = CREASES(r), far = 1.0 - smoothstep(0.0002, 0.0007, max(length(dRx), length(dRy)));
    slope += vec2(CREASES(r + dRx) - c0, CREASES(r + dRy) - c0) * far;
  }
  // Pores and fine creases, only as close as the screen can show them.
  float near = uFine * flesh * (1.0 - smoothstep(0.25, 0.9, max(length(dRx), length(dRy)) * 480.0));
  if (near > 0.0) {
    float deep = near * (r.y > 1.42 ? 1.0 : 0.75) * uComplexion.x, p0 = pores(r);
    slope += vec2(pores(r + dRx) - p0, pores(r + dRy) - p0) * 0.00019 * deep;
    diffuseColor.rgb *= 1.0 + (p0 - 0.5) * 0.12 * deep;
    shine += (0.5 - p0) * 0.16 * deep;
  }
  // The tape, 1 cm wide: around the trunk, the left arm or the left leg.
  if (uTapeOn > 0.5 && (uTapeOn < 1.5 ? arm < 0.02 : vRest.x > 0.0 && (uTapeOn < 2.5 ? arm > 0.0 : arm < 0.02)))
    diffuseColor.rgb = mix(diffuseColor.rgb, uTapeColour, inside(0.006 - abs(dot(vShape, uTape.xyz) - uTape.w)));
} else EYE`.replace('FACE', '').replace('EYE', `{
  // The iris lies under the clear cornea, so it is seen shifted when looked at from the side.
  vec2 c = vec2(0.0296 + (vRest.x < 0.0 ? -uGaze.x : uGaze.x), 1.5539 + uGaze.y), look = vLook.xy * vec2(vRest.x < 0.0 ? -1.0 : 1.0, 1.0) / max(vLook.z, 0.35);
  float over = length(r.xy - c);
  vec2 p = r.xy - c - look * 0.0016 * (1.0 - smoothstep(0.003, 0.0065, over));
  float i = length(p), turn = atan(p.y, p.x), rays = strand(vec2(turn * 14.0, i * 500.0)) * 0.6 + strand(vec2(turn * 34.0 + 9.0, i * 900.0)) * 0.4, ring = smoothstep(0.0021, 0.0033, i / uGaze.z + 0.0007 * rays);
  // Lighter around the pupil and where light that came in from above falls, dark at the rim.
  vec3 iris = uIris * mix(2.1, 1.35, ring) * (0.5 + 0.95 * rays) * (1.0 - 0.75 * smoothstep(0.0043, 0.0059, i)) * (1.15 - 90.0 * p.y);
  vec2 corner = r.xy - vec2(0.0182, 1.5506);
  float inner = exp(-dot(corner, corner) / 0.0000085), side = abs(r.x - 0.0296) / 0.013, veins = smoothstep(0.62, 0.8, strand(vec2(r.y * 1500.0 + 2.0 * sin(r.x * 900.0), r.x * 260.0))) * smoothstep(0.55, 1.0, side);
  vec3 white = mix(vec3(0.6, 0.56, 0.53), vec3(0.55, 0.33, 0.28), clamp(0.3 * side * side + 0.25 * veins, 0.0, 1.0)) * (1.0 - 0.3 * side * side);
  white = mix(white, vec3(0.5, 0.2, 0.17), inner);
  diffuseColor.rgb = mix(vec3(0.004), mix(iris, white, smoothstep(0.0054, 0.0063, i)), smoothstep(0.0019, 0.0024, i / uGaze.z));
  // The cornea stands out a little, and catches the light.
  #define DOME(d) (0.0012 * (1.0 - smoothstep(0.0, 0.0068, length(d - c))))
  slope = vec2(DOME(r.xy + dRx.xy), DOME(r.xy + dRy.xy)) - DOME(r.xy);
  // The upper lid, which also blinks: at rest it covers the top of the iris.
  float lid = r.y - 1.5526 - ${f(LID)} + ${f(LID_DOWN)} * uLid + 9.0 * (r.x - 0.0296) * (r.x - 0.0296);
  float shut = inside(lid);
  gloss = 1.0 - shut;
  diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.62 * smoothstep(-0.0042, 0.0, lid)) * (1.0 - 0.3 * smoothstep(-0.0032, -0.0048, r.y - 1.5526)), uSkin * mix(0.2, 0.86, smoothstep(0.0002, 0.0012, lid)), shut);
}`))
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
calm = normal;
{
  // Light on the relief, as three.js does for bump maps.
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), across = cross(py, normal), over = cross(normal, px);
  float area = dot(px, across) * faceDirection;
  normal = normalize(abs(area) * normal - sign(area) * (slope.x * across + slope.y * over));
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor + 0.08 - 0.2 * uSheen + shine, 0.9, cloth), 0.06, gloss);')
      // Skin mirrors less than most things, and light goes into it: past the edge of a shadow, red the furthest.
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(vec3(mix(0.014, 0.045, gloss)), vec3(mix(0.026, 0.042, uSheen)), flesh);')
      .replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace(DIRECT[0], `
	vec3 mirror = irradiance * BRDF_GGX(directLight.direction, geometryViewDir, geometryNormal, material);
	if (flesh > 0.0) {
		// Skin shines twice: broadly by itself, and more sharply by the film of oil on it. Fine down catches light at the edges.
		PhysicalMaterial film = material;
		film.roughness = clamp(material.roughness * 0.74, 0.2, 1.0);
		float rim = pow(1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0), 3.5);
		mirror = mix(mirror, mirror * (0.8 + 1.2 * uSheen) + irradiance * BRDF_GGX(directLight.direction, geometryViewDir, geometryNormal, film) * 0.5 * uSheen + irradiance * rim * 0.09 * uSheen * (0.3 + material.diffuseColor), flesh);
	}
	vec3 soft = vec3(0.0), shiny = vec3(0.0);
	if (mane > 0.0) onHair(normalize(vFlow), geometryNormal, geometryViewDir, directLight.direction, directLight.color, material.diffuseColor, shift, soft, shiny);
	reflectedLight.directSpecular += mix(mirror, shiny, mane);`).replace(DIRECT[1], `
	if (flesh > 0.0) {
		vec3 lit = mix(vec3(dot(geometryNormal, directLight.direction)), vec3(dot(calm, directLight.direction)), vec3(0.75, 0.4, 0.3)), reach = vec3(0.36, 0.2, 0.14), over = max(reach - abs(lit), 0.0);
		irradiance = mix(irradiance, (max(lit, 0.0) + over * over / (4.0 * reach)) * directLight.color * mix(SHADE, vec3(1.0), smoothstep(0.0, 0.75, lit)), flesh);
		// Through an ear, from behind.
		float through = max(0.0, dot(geometryViewDir, -directLight.direction));
		irradiance += thin * through * through * vec3(0.85, 0.16, 0.07) * directLight.color;
	}
	reflectedLight.directDiffuse += mix(irradiance * BRDF_Lambert(material.diffuseColor), soft, mane);`))
      .replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replace(/\? (get(?:Point)?Shadow\(.*\)) : 1\.0;/g, '? bleed($1) : vec3(1.0);'))
      // Less light from around gets into creases; what does is reddened by the skin on both sides.
      .replace('#include <aomap_fragment>', `
float open = vLimb.z > 1.5 ? vLimb.z - 2.0 : vLimb.z;
reflectedLight.indirectDiffuse *= mix(vec3(1.0), sqrt(SHADE), flesh) * mix(vec3(mix(1.0, open, 0.5)), pow(vec3(open), vec3(0.6, 0.95, 1.05)), flesh);
reflectedLight.indirectSpecular *= open;
// Next to no lamp reaches into the narrowest places.
reflectedLight.directDiffuse *= smoothstep(0.0, 0.3, open);
reflectedLight.directSpecular *= smoothstep(0.0, 0.3, open);`)
  }
  material.customProgramCacheKey = () => 'body'
  return material
}

// How far the muscles stand out, in metres on the average figure. The body is really shaped by this (`#cover` in
// body.js) and the shader follows it with the light, so both read these functions. `x` is on the left half.
export function torso(x, y, male) {
  // The stomach is one broad, low plate. A soft gutter runs down each outer edge and a wide channel down the
  // middle, which fades below the navel. It ends under the arch of the ribs. Three faint creases cross it without reaching either side.
  const edge = mix(0.05, 0.074, ease(0.92, 1.08, y)), v = y - 0.1 * x + 0.9 * x * x, high = ease(1.0, 1.07, y), tall = ease(0.93, 1.0, y) * (1 - ease(1.15, 1.21, y + 0.55 * x))
  const g = (x - edge - 0.011) / 0.017, m = x / 0.0135, c1 = (v - 1.152) / 0.0125, c2 = (v - 1.1) / 0.0125, c3 = (v - 1.05) / 0.0135, w = (x - edge * 0.52) / 0.027
  const plate = 0.004 * (1 - ease(edge - 0.018, edge + 0.012, x)) - 0.006 * mix(0.5, 1, high) * exp(0 - g * g)
  const middle = 0.0026 * exp(0 - w * w) * high - 0.0064 * mix(0.2, 1, high) * exp(0 - m * m)
  const creases = 0.0042 * (0.85 * exp(0 - c1 * c1) + exp(0 - c2 * c2) + 0.6 * exp(0 - c3 * c3)) * ease(0, 0.022, x) * (1 - ease(edge - 0.026, edge + 0.004, x))
  return (plate + middle - creases) * tall * mix(0.9, 1, male)
}
const dip = (d, w) => exp((0 - d * d) / (w * w)), span = (a, b, s, x) => smooth(a - s, a + s, x) * (1 - smooth(b - s, b + s, x))
// A soft line between two points, thinner towards its ends.
function seam(x, y, ax, ay, bx, by, w) {
  const dx = bx - ax, dy = by - ay, t = min(1, max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), ox = x - ax - dx * t, oy = y - ay - dy * t
  return exp((0 - ox * ox - oy * oy) / (w * w)) * ease(0, 0.2, t) * (1 - ease(0.8, 1, t))
}
function flank(x, y, male, pecs, sides) {
  // The line down from the hip bone, the muscles over the ribs at the side, the breastbone, and the edge to the shoulder.
  const rib = y - 1.13 - (x - 0.115) * 0.8
  return 0 - (0.0034 * seam(x, y, 0.135, 1.03, 0.045, 0.9, 0.019) + 0.0014 * dip(x - 0.118, 0.022) * span(0 - 0.05, 0.05, 0.012, rib) * (0.5 - 0.5 * cos(rib * 210))) * sides - (0.0032 * dip(x, 0.02) * span(1.2, 1.33, 0.03, y) * mix(0.35, 1, male) + 0.0028 * seam(x, y, 0.105, 1.375, 0.155, 1.26, 0.02)) * pecs
}
function rear(x, y, back, traps) {
  // A long ridge on either side of the spine, the flat kite of the trapezius from the neck to the middle of the back,
  // the muscle on the shoulder blade, and the broad ones that narrow from the armpit to the waist.
  const kite = x - 0.012 - (y - 1.13) * 0.5, wing = (x - 0.108) - (y - 1.17) * 0.5, up = (y - 1.17) + (x - 0.108) * 0.5
  const ridge = 0.0044 * dip(x - 0.034, 0.023) * span(0.99, 1.12, 0.05, y) - 0.0034 * dip(x, 0.017) * span(0.99, 1.33, 0.035, y)
  const plate = 0.0032 * (1 - ease(0 - 0.026, 0.02, kite)) * ease(1.12, 1.2, y) * (1 - ease(1.28, 1.38, y))
  const blade = 0.0042 * dip(x - 0.118, 0.03) * dip(y - 1.268, 0.03) - 0.0026 * seam(x, y, 0.07, 1.222, 0.17, 1.24, 0.014)
  return (ridge + blade + 0.0074 * dip(wing, 0.04) * dip(up, 0.066) - 0.0026 * seam(x, y, 0.035, 1.02, 0.14, 1.1, 0.02)) * back + plate * traps
}
// On arms and legs `a` is how far along (0 at the shoulder or hip, 1 at the wrist or ankle), and `t` how far around:
// 0 is the front, 0.25 the inside, 0.5 the back, -0.25 the outside.
function armed(a, t, delts, biceps, triceps, forearms) {
  const far = abs(t + 0.25), o = min(far, 1 - far), k = 0.5 - abs(t), cap = a - 0.235 + 1.6 * o * o
  // The shoulder's point on the outside, biceps in front, and the two heads of the triceps with their flat tendon.
  const shoulder = (0.0034 * dip(a - 0.13, 0.075) - 0.0036 * dip(cap, 0.036)) * (1 - ease(0.12, 0.27, o))
  const before = 0.0068 * dip(t - 0.01, 0.12) * dip(a - 0.325, 0.095) - 0.0027 * dip(t + 0.2, 0.045) * span(0.25, 0.42, 0.05, a) - 0.003 * dip(t - 0.23, 0.045) * span(0.15, 0.41, 0.06, a)
  const behind = 0.0052 * dip(k - 0.115, 0.07) * dip(a - 0.235, 0.09) - 0.0032 * dip(k, 0.045) * span(0.26, 0.42, 0.04, a)
  // The forearm: one bundle over the outside of the elbow, one inside, and the lines between them.
  const lower = 0.0042 * dip(t + 0.2, 0.09) * dip(a - 0.6, 0.075) + 0.0038 * dip(t - 0.17, 0.1) * dip(a - 0.6, 0.085) - 0.0026 * dip(t + 0.05 + (a - 0.6) * 0.3, 0.045) * span(0.55, 0.8, 0.05, a) - 0.0026 * dip(k - 0.1, 0.045) * span(0.56, 0.78, 0.05, a)
  // Around the elbow, and the knee below, `t` changes its axis: nothing there.
  return (shoulder * delts + before * biceps + behind * triceps + lower * forearms) * ease(0.07, 0.19, a) * ease(0, 0.055, abs(a - 0.501))
}
function legged(a, t, quads, hamstrings, calves) {
  const k = 0.5 - abs(t), hem = a - 0.745 + 5 * (k - 0.07) * (k - 0.07)
  // The thigh in front: the drop above the knee inside, the longer one outside, the straight one between them.
  const front = 0.0066 * dip(t - 0.11, 0.052) * dip(a - 0.395, 0.052) + 0.0052 * dip(t + 0.12, 0.06) * dip(a - 0.32, 0.09) + 0.0042 * dip(t + 0.005, 0.05) * dip(a - 0.22, 0.12)
  const lines = 0.0028 * dip(t + 0.06, 0.021) * span(0.16, 0.4, 0.06, a) + 0.003 * dip(t - 0.052, 0.021) * span(0.25, 0.42, 0.045, a) + 0.0026 * dip(t - 0.02 - a * 0.5, 0.027) * span(0.1, 0.34, 0.06, a) + 0.0032 * dip(t + 0.215, 0.028) * span(0.12, 0.42, 0.06, a)
  // Behind: two long bellies. The calf: two heads, the inner one lower, which end in an arch over the tendon.
  const hams = 0.0042 * dip(k - 0.085, 0.06) * dip(a - 0.29, 0.1) - 0.002 * dip(k, 0.045) * span(0.17, 0.43, 0.06, a)
  const calf = 0.0062 * dip(k - 0.095, 0.06) * dip(a - 0.65 - 0.03 * sin(t * 6.28318), 0.07) - 0.0034 * dip(k, 0.038) * span(0.57, 0.72, 0.04, a) - 0.003 * dip(hem, 0.024) * (1 - ease(0.12, 0.2, k))
  const shin = 0.0026 * dip(t + 0.075, 0.05) * dip(a - 0.66, 0.1) - 0.0018 * dip(t - 0.06, 0.035) * span(0.57, 0.85, 0.08, a)
  return ((front - lines) * quads + hams * hamstrings + (calf + shin) * calves) * ease(0, 0.055, abs(a - 0.483))
}
// The crease where the front of the thigh begins, from between the legs up to the hip: deep below, gone near the top.
// The body folds there by itself when a leg bends; this is only its light, as far as `uBend` says for either leg.
// Whoever stands has none.
function groin(x, y) {
  const v = y - 0.795, d = (x - 0.036 - 0.3 * v - 1.35 * v * v) * 0.88
  return (0 - 0.0026 * dip(d, 0.007) - 0.0014 * dip(d, 0.016)) * ease(0.735, 0.81, y) * (1 - ease(0.83, 0.95, y))
}
/** How far the muscles lift the points of the average figure, on a woman and on a man: `{ muscle, index, her, his }` for each that shows. */
export function muscled(kit) {
  const J = (n) => kit.joints[kit.boneAt[n]], q = new T.Vector3(), R = kit.rest.array, L = kit.limb.array
  const part = (a, b) => {
    const d = J(b).clone().sub(J(a)).normalize(), f = new T.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize(), side = d.clone().cross(f)
    return () => (q.sub(J(a)), Math.atan2(q.dot(side), q.dot(f)) / (2 * Math.PI))
  }
  const limb = (a, b, c) => {
    const all = J(a).distanceTo(J(b)) + J(b).distanceTo(J(c)), bend = J(a).distanceTo(J(b)) / all, upper = part(a, b), lower = part(b, c)
    return { long: J(a).distanceTo(J(c)), at: (a) => (a < bend ? upper() : lower()) }
  }
  const arm = limb('LeftArm', 'LeftForeArm', 'LeftHand'), leg = limb('LeftUpLeg', 'LeftLeg', 'LeftFoot'), { arm: armLong, leg: legLong } = shapes(kit)
  const lift = Object.fromEntries(['pecs', 'delts', 'traps', 'back', 'abs', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'calves'].map((muscle) => [muscle, { muscle, index: [], her: [], his: [] }]))
  const put = (muscle, i, her, his = her) => (Math.abs(her) > 1e-6 || Math.abs(his) > 1e-6) && (lift[muscle].index.push(i), lift[muscle].her.push(her), lift[muscle].his.push(his))
  for (let i = 0; i < kit.total; i++) {
    const x = abs(R[i * 3]), y = R[i * 3 + 1], z = R[i * 3 + 2], al = L[i * 3] * armLong, ll = L[i * 3 + 1] * legLong
    if (kit.eye[i] || y > 1.42) continue
    const limbA = smooth(0.012, 0.07, al), limbL = smooth(0.02, 0.1, ll), trunk = (1 - smooth(0.145, 0.18, x)) * (1 - limbL), front = trunk * smooth(0.02, 0.05, z), back = trunk * (1 - smooth(-0.03, 0, z))
    if (front > 0) put('abs', i, ...[0, 1].map((male) => front * (torso(x, y, male) + flank(x, y, male, 0, 1)))), put('pecs', i, ...[0, 1].map((male) => front * flank(x, y, male, 1, 0)))
    if (back > 0) put('back', i, back * rear(x, y, 1, 0)), put('traps', i, back * rear(x, y, 0, 1))
    if (limbA > 0) {
      q.set(x, y, z)
      const a = al / arm.long, t = arm.at(a)
      ;['delts', 'biceps', 'triceps', 'forearms'].forEach((k, n, all) => put(k, i, armed(a, t, ...all.map((_, m) => +(m === n))) * limbA * (1 - limbL)))
    }
    if (limbL > 0) {
      q.set(x, y, z)
      const a = ll / leg.long, t = leg.at(a)
      ;['quads', 'hamstrings', 'calves'].forEach((k, n, all) => put(k, i, legged(a, t, ...all.map((_, m) => +(m === n))) * limbL))
    }
  }
  return Object.values(lift).map(({ muscle, index, her, his }) => ({ muscle, index: Uint16Array.from(index), her: Float32Array.from(her), his: Float32Array.from(his) }))
}

const tone = (k) => `uTone[${MUSCLES.indexOf(k)}]`
// The relief of the muscles in metres, on the average figure: hollows between them, and where they swell.
// `r` is a point on the left half; on arms and legs it is read as how far along, and how far around
// (0 is the front, 0.25 the inside, 0.5 the back, -0.25 the outside).
function muscles(kit) {
  const J = (n) => kit.joints[kit.boneAt[n]], v = (p) => `vec3(${p.toArray().map((x) => x.toFixed(5))})`
  // Around the upper or the lower half, whichever the point is on: an elbow and a knee are not on a straight line.
  const part = (a, b) => `around(r - ${v(J(a))}, ${v(J(b).clone().sub(J(a)).normalize())})`
  const limb = (a, b, c) => `(a < ${(J(a).distanceTo(J(b)) / (J(a).distanceTo(J(b)) + J(b).distanceTo(J(c)))).toFixed(4)} ? ${part(a, b)} : ${part(b, c)})`
  // The hand: which way its back faces, tendons to each finger, and its joints.
  const hand = J('LeftHand'), fingers = ['Index', 'Middle', 'Ring', 'Pinky'], first = (f, k = 1) => J(`LeftHand${f}${k}`), back = first('Index').clone().sub(hand).cross(first('Pinky').clone().sub(hand)).normalize()
  const over = (p, d) => p.clone().addScaledVector(back, d)
  const hands = fingers.map((f) => `h += side * (ridge(r, ${v(over(hand.clone().lerp(first(f), 0.35), 0.012))}, ${v(over(first(f), 0.01))}, 0.0045) * 0.0011 + lump(r, ${v(over(first(f), 0.011))}, 0.0085) * 0.002);
      h -= side * (${[2, 3].map((k) => { const p = first(f, k), d = p.clone().sub(first(f, k - 1)).normalize(); return `lump(r, ${v(over(p, 0.007))}, 0.0045) * (0.4 + 0.6 * cos(dot(r - ${v(p)}, ${v(d)}) * 2100.0)) * 0.00035` }).join(' + ')});`).join('\n      ')
  const foot = J('LeftFoot'), toes = J('LeftToeBase'), feet = [-0.02, -0.007, 0.006, 0.019].map((x) => `h += ridge(r, ${v(foot.clone().lerp(toes, 0.35).add(new T.Vector3(x * 0.5, 0.03, 0)))}, ${v(toes.clone().add(new T.Vector3(x * 1.35, 0.018, 0)))}, 0.0055) * 0.0012;`).join('\n    ')
  return `
#define ELBOW ${v(J('LeftForeArm').clone().add(new T.Vector3(0.004, 0.004, -0.036)))}
#define KNEE ${v(J('LeftLeg').clone().add(new T.Vector3(0, 0.012, 0)))}
#define ANKLE ${v(foot)}
#define HAND ${v(hand)}
#define BACK ${v(back)}
#define WRIST ${J('LeftArm').distanceTo(hand).toFixed(4)}
#define HANDS ${hands.replace(/\n\s*/g, ' ')}
#define FEET ${feet.replace(/\n\s*/g, ' ')}
float dip(float d, float w) { return exp(-d * d / (w * w)); }
float span(float a, float b, float s, float x) { return smoothstep(a - s, a + s, x) * (1.0 - smoothstep(b - s, b + s, x)); }
float around(vec3 q, vec3 d) {
  vec3 f = normalize(vec3(0.0, 0.0, 1.0) - d * d.z);
  return atan(dot(q, cross(d, f)), dot(q, f)) / 6.28318;
}
float line(vec2 p, vec2 a, vec2 b, float w) {
  vec2 d = b - a;
  float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0);
  return dip(length(p - a - d * t), w) * smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.8, 1.0, t));
}
// Ridges along bones and tendons, given by their ends.
float ridge(vec3 r, vec3 a, vec3 b, float w) {
  vec3 d = b - a, q = r - a;
  float t = clamp(dot(q, d) / dot(d, d), 0.0, 1.0);
  return exp(-dot(q - d * t, q - d * t) / (w * w));
}
float lump(vec3 r, vec3 c, float w) { return exp(-dot(r - c, r - c) / (w * w)); }
// The bones under the skin, which show on everyone: collarbones, shoulder blades, elbows, hips, knees, ankles, hands.
float landmarks(vec3 r, float arm, float leg) {
  float h = 0.0, front = smoothstep(0.02, 0.05, r.z), rear = smoothstep(0.0, -0.03, r.z);
  if (r.y > 0.88 && arm < 0.08) {
    float bar = r.y - mix(1.352, 1.386, smoothstep(0.015, 0.15, r.x)) - 0.007 * sin(r.x * 42.0), on = span(0.018, 0.145, 0.014, r.x) * smoothstep(-0.02, 0.02, r.z);
    h += on * (dip(bar, 0.0095) * 0.0026 - dip(bar - 0.02, 0.013) * 0.0022);
    h -= front * dip(length((r.xy - vec2(0.0, 1.349)) / vec2(1.0, 1.2)), 0.011) * 0.0034;
    h -= front * dip(length((r.xy - vec2(0.0, 1.034)) / vec2(0.75, 1.35)), 0.0072) * 0.0078 - front * dip(length((r.xy - vec2(0.0, 1.045)) / vec2(1.4, 0.7)), 0.007) * 0.001;
    h += front * dip(length((r.xy - vec2(0.118, 0.975)) / vec2(1.0, 1.5)), 0.017) * 0.0024;
    h += rear * (line(r.xy, vec2(0.066, 1.33), vec2(0.082, 1.2), 0.017) * 0.002 - line(r.xy, vec2(0.048, 1.32), vec2(0.06, 1.19), 0.018) * 0.0014 - dip(r.x, 0.016) * span(1.0, 1.32, 0.05, r.y) * 0.0014);
    h -= rear * dip(length(r.xy - vec2(0.034, 0.985)), 0.011) * 0.0026;
  }
  if (arm > 0.08) {
    h += lump(r, ELBOW, 0.02) * 0.0022;
    if (arm > WRIST - 0.05) {
      // The backs of the hands: tendons, knuckles, and creases over the joints.
      vec3 back = BACK;
      float side = smoothstep(-0.002, 0.006, dot(r - HAND, back));
      HANDS
    }
  }
  if (leg > 0.2) {
    vec3 k = r - KNEE, q = k / vec3(0.021, 0.026, 0.05);
    float cap = length(q), knee = smoothstep(0.0, 0.03, k.z);
    h += knee * ((1.0 - smoothstep(0.35, 1.35, cap)) * 0.0024 - dip(cap - 1.5, 0.42) * 0.0013 + dip(length((k.xy - vec2(0.0, -0.053)) / vec2(1.0, 1.4)), 0.016) * 0.0014);
    h += smoothstep(0.0, -0.02, k.z) * (dip(k.x - 0.026, 0.009) + dip(k.x + 0.028, 0.009)) * dip(k.y, 0.05) * 0.0026;
    vec3 a = r - ANKLE;
    h += lump(a, vec3(-0.03, 0.008, 0.006), 0.015) * 0.0042 + lump(a, vec3(0.032, -0.004, -0.004), 0.014) * 0.0042;
    h -= smoothstep(-0.012, -0.03, a.z) * (dip(a.x - 0.018, 0.009) + dip(a.x + 0.018, 0.009)) * span(-0.01, 0.075, 0.025, a.y) * 0.0024;
    h += ridge(r, KNEE + vec3(-0.006, -0.08, 0.05), ANKLE + vec3(-0.008, 0.06, 0.04), 0.012) * 0.0012;
    FEET
  }
  return h;
}
${[torso, seam, flank, rear, armed, legged, groin].map(glsl).join('\n')}
float muscles(vec3 r, float arm, float leg) {
  float h = 0.0, limbA = smoothstep(0.012, 0.07, arm), limbL = smoothstep(0.02, 0.1, leg), trunk = (1.0 - smoothstep(0.145, 0.18, r.x)) * (1.0 - limbL), before = smoothstep(0.02, 0.05, r.z), behind = 1.0 - smoothstep(-0.03, 0.0, r.z);
  if (trunk > 0.0 && before > 0.0) h += (torso(r.x, r.y, uMale) * ${tone('abs')} + flank(r.x, r.y, uMale, ${tone('pecs')}, ${tone('abs')})) * before * trunk;
  if (trunk > 0.0 && behind > 0.0) h += rear(r.x, r.y, ${tone('back')}, ${tone('traps')}) * behind * trunk;
  if (limbA > 0.0) {
    float a = arm / ${kit.joints[kit.boneAt.LeftArm].distanceTo(kit.joints[kit.boneAt.LeftHand]).toFixed(5)};
    h += armed(a, ${limb('LeftArm', 'LeftForeArm', 'LeftHand')}, ${['delts', 'biceps', 'triceps', 'forearms'].map(tone).join(', ')}) * limbA;
  }
  if (limbL > 0.0) {
    float a = leg / ${kit.joints[kit.boneAt.LeftUpLeg].distanceTo(kit.joints[kit.boneAt.LeftFoot]).toFixed(5)};
    h = mix(h, legged(a, ${limb('LeftUpLeg', 'LeftLeg', 'LeftFoot')}, ${['quads', 'hamstrings', 'calves'].map(tone).join(', ')}), limbL);
  }
  return h;
}`
}

// Where the nails are, on the left hand and foot.
function nails(kit) {
  const J = (n) => kit.joints[kit.boneAt[n]].clone(), v = (p) => `vec3(${p.toArray().map((x) => x.toFixed(5))})`, square = (n, d) => n.addScaledVector(d, -n.dot(d)).normalize()
  const plate = (c, d, n, w, l) => `on = nail(r, ${v(c)}, ${v(d)}, ${v(n)}, vec2(${w}, ${l})); if (on.x > plate.x) plate = on;`
  const wrist = J('LeftHand'), index = J('LeftHandIndex1'), back = index.sub(wrist).cross(J('LeftHandPinky1').sub(wrist)).normalize()
  const hand = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].map((f, i) => {
    const a = J(`LeftHand${f}3`), tip = kit.tips[kit.boneAt[`LeftHand${f}3`]].clone(), d = tip.clone().sub(a).normalize()
    // The thumb is turned: at rest its nail faces up and ahead.
    const n = square(i ? back.clone() : new T.Vector3(0, 1, 0.8), d)
    return plate(a.lerp(tip, i ? 0.52 : 0.72), d, n, ...[[0.0062, 0.0075], [0.0052, 0.0066], [0.0054, 0.0068], [0.0051, 0.0066], [0.0043, 0.0056]][i])
  })
  // The toes have no bones: their tips are where the foot reaches furthest forward.
  const R = kit.rest.array, tips = []
  for (let i = 0; i < kit.half; i++) {
    const [x, y, z] = R.subarray(i * 3, i * 3 + 3)
    if (y < 0.05 && z > J('LeftToeBase').z && Array.from(kit.near[i]).every((k) => R[k * 3 + 2] <= z)) tips.push([x, y, z])
  }
  tips.sort((a, b) => b[2] - a[2])
  const toes = []
  for (const t of tips) if (toes.length < 5 && toes.every((o) => abs(o[0] - t[0]) > 0.008)) toes.push(t)
  toes.sort((a, b) => a[0] - b[0])
  const foot = toes.map(([x, y, z], i) => plate(new T.Vector3(x, y + 0.004, z - (i ? 0.007 : 0.0095)), new T.Vector3(0, -0.35, 0.94).normalize(), new T.Vector3(0, 0.94, 0.35).normalize(), ...(i ? [0.0042, 0.0045] : [0.0078, 0.0072])))
  return { hand: hand.join(' '), foot: foot.join(' '), toes }
}

// The colour of skin: blood shows more where it is thin, and nothing on it is quite even.
function skin(kit, m) {
  const at = (n, x = 0, y = 0, z = 0) => {
    const p = kit.joints[kit.boneAt[n]]
    return `vec3(${[p.x + x, p.y + y, p.z + z].map((v) => v.toFixed(5))})`
  }
  return `
float chance(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float grain(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(chance(i), chance(i + vec3(1, 0, 0)), f.x), mix(chance(i + vec3(0, 1, 0)), chance(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(chance(i + vec3(0, 0, 1)), chance(i + vec3(1, 0, 1)), f.x), mix(chance(i + vec3(0, 1, 1)), chance(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float pores(vec3 r) { return grain(r * 330.0 + 3.0) * 0.4 + grain(r * 560.0 + 7.0) * 0.35 + grain(r * vec3(900.0, 1100.0, 900.0)) * 0.25; }
// Round spots, one in each cell of a grid; the skin cuts them larger or smaller.
float spots(vec3 p, float size) {
  // The grid is turned and bent, and most cells are empty, so that no rows show.
  p = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * p;
  p += 1.6 * vec3(grain(p * 0.43), grain(p * 0.43 + 17.0), grain(p * 0.43 + 31.0));
  vec3 i = floor(p), c = 0.35 + 0.3 * vec3(chance(i + 3.0), chance(i + 11.0), chance(i + 23.0));
  float s = size * (0.35 + 0.9 * chance(i + 41.0)) * step(0.45, chance(i + 59.0));
  return 1.0 - smoothstep(s * 0.55, s, length(p - i - c));
}
float blob(vec3 d, float size) { return exp(-dot(d, d) / (size * size)); }
// Shadow edges on skin are red. An ear does not keep the light behind it from shining through.
vec3 bleed(float s) { return max(mix(vec3(s), vec3(pow(s, 0.6), s, s), flesh), vec3(0.7 * thin)); }
// How far a point is on a nail: its middle, the way it points, the way it faces, and half its width and length.
vec2 nail(vec3 r, vec3 c, vec3 d, vec3 n, vec2 size) {
  vec3 q = r - c;
  float a = dot(q, d) / size.y, b = dot(q, cross(d, n)) / size.x;
  return vec2(smoothstep(-0.001, 0.001, dot(q, n)) * (1.0 - smoothstep(0.86, 1.06, pow(a * a * a * a + b * b * b * b, 0.25))), a);
}
// Folds of a smile, in metres: uMirth says how much of it there is around the mouth and around the eyes.
float GATHERS(vec3 r) {
  vec2 q = r.xy;
  // From the side of the nose down past the corner of the mouth, in three straight parts that run into each other.
  float a = line(q, vec2(0.0205, 1.5185), vec2(0.0305, 1.5095), 0.0016), b = line(q, vec2(0.0268, 1.5135), vec2(0.0378, 1.4985), 0.0018), h = -0.00034 * uMirth.x * max(a, b);
  // Under the eye, along the lid, and laugh lines that fan out from its corner.
  float lid = q.y - 1.5405 - 5.5 * (q.x - 0.031) * (q.x - 0.031);
  h -= 0.00016 * uMirth.y * dip(lid, 0.0013) * span(0.021, 0.041, 0.004, q.x);
  vec2 e = q - vec2(0.0465, 1.5525);
  float far = length(e), turn = atan(e.y, e.x);
  if (e.x > 0.0) h -= uMirth.y * span(0.0055, 0.0135, 0.0025, far) * 0.00013 * (dip(turn - 0.34, 0.09) + dip(turn + 0.08, 0.09) + dip(turn + 0.5, 0.09));
  // Raised brows fold the forehead from side to side, or only its middle, and lowered ones upright between them.
  if (q.y > 1.553) {
    float x = vRest.x, wave = 0.0012 * strand(vec2(x * 42.0, 3.0)) + 1.6 * x * x;
    for (int k = 0; k < 3; k++) {
      float n = float(k), y = q.y - 1.5895 - 0.0072 * n + wave - 0.0016 * uBrow.y * exp(-x * x / 0.00004) - 0.0006 * sin(x * 95.0 + n * 2.1);
      h -= 0.0002 * dip(y, 0.00125) * (uBrow.x * (1.0 - smoothstep(0.026, 0.044 - 0.004 * n, q.x)) + 0.85 * uBrow.y * (1.0 - smoothstep(0.008, 0.02, q.x)));
    }
    float up = q.y - 1.5665, at = 0.0052 + 0.12 * up + (x < 0.0 ? 0.0006 : 0.0);
    h -= 0.0003 * uBrow.z * dip(q.x - at, 0.0013) * span(-0.0065, 0.0095, 0.005, up);
  }
  return h;
}
// How far a point is inside the edge of the lips, on the average face: the upper one with its bow, and a lower one that ends before the corners.
float LIPS(vec3 r) {
  float x = r.x, up = r.y - 1.4884, a = min(1.0, x / 0.0232), b = min(1.0, x / 0.0212), bow = (x - 0.0052) / 0.0036, dent = x / 0.0027;
  float high = 0.0104 * (1.0 - pow(a, 1.7)) + 0.0011 * exp(-bow * bow) - 0.0004 * exp(-dent * dent), low = 0.0118 * pow(max(0.0, 1.0 - pow(b, 2.3)), 0.85);
  return up > 0.0 ? min(high - up, (0.0232 - x) * 0.6) : min(low + up, (0.0212 - x) * 0.6);
}
float CREASES(vec3 r) {
  // They fan out from where the lips meet, and none is as long as a lip is high.
  float up = r.y - 1.4884, x = vRest.x * (1.0 - 14.0 * abs(up));
  return (strand(vec2(x * 1700.0 + 0.7 * sin(up * 900.0), up * 420.0)) * 0.00006 + strand(vec2(x * 800.0 + 0.6 * sin(up * 500.0 + 2.0), up * 260.0)) * 0.00008) * smoothstep(-0.0002, 0.002, LIPS(r));
}
vec3 complexion(vec3 r, float arm, float leg, vec3 tone) {
  // The two sides of a body are not the same, so this looks at the point itself.
  vec3 p = vRest;
  float wide = grain(p * 16.0) * 0.6 + grain(p * 37.0 + 5.0) * 0.4 - 0.5, small = grain(p * 95.0) - 0.5, red = 0.1 + wide * 0.35, face = 0.0;
  if (r.y > 1.42) {
    face = smoothstep(0.03, 0.07, r.z);
    vec2 q = r.xy;
    red += face * (0.45 * exp(-dot((q - vec2(0.041, 1.519)) / vec2(0.023, 0.02), (q - vec2(0.041, 1.519)) / vec2(0.023, 0.02))) + 0.65 * exp(-dot((q - vec2(0.004, 1.516)) / vec2(0.014, 0.012), (q - vec2(0.004, 1.516)) / vec2(0.014, 0.012))) + 0.2 * exp(-dot((q - vec2(0.0, 1.494)) / vec2(0.04, 0.022), (q - vec2(0.0, 1.494)) / vec2(0.04, 0.022))) + 0.3 * exp(-dot((q - vec2(0.0, 1.462)) / vec2(0.02, 0.012), (q - vec2(0.0, 1.462)) / vec2(0.02, 0.012))));
    red += 0.9 * smoothstep(0.076, 0.084, r.x) * span(1.505, 1.6, 0.01, r.y);
    // Forehead, nose and chin are oily.
    shine -= face * (0.05 * exp(-pow(r.x / 0.026, 2.0)) - 0.05);
  }
  if (arm > 0.0) {
    red += 0.55 * blob(r - ${at('LeftForeArm', 0, 0, -0.045)}, 0.04) + 0.22 * smoothstep(${(m.arm - 0.01).toFixed(4)}, ${(m.arm + 0.05).toFixed(4)}, arm) + 0.35 * smoothstep(${(m.arm + 0.1).toFixed(4)}, ${(m.arm + 0.17).toFixed(4)}, arm);
    red += 0.45 * (blob(r - ${at('LeftHandIndex1')}, 0.016) + blob(r - ${at('LeftHandMiddle1')}, 0.016) + blob(r - ${at('LeftHandRing1')}, 0.016) + blob(r - ${at('LeftHandPinky1')}, 0.016));
  } else if (leg > 0.2) red += 0.5 * blob(r - ${at('LeftLeg', 0, 0, 0.055)}, 0.055) + 0.4 * (1.0 - smoothstep(0.02, 0.06, r.y)) * max(smoothstep(0.1, 0.16, r.z), (1.0 - smoothstep(-0.06, -0.03, r.z)));
  red *= uComplexion.y; wide *= uComplexion.z; small *= uComplexion.z;
  // Red hardly shows on dark skin.
  float pale = smoothstep(0.02, 0.4, dot(tone, vec3(0.3, 0.6, 0.1)));
  vec3 c = tone * mix(vec3(1.0), vec3(1.03, 0.76, 0.71), clamp(red, 0.0, 1.6) * mix(0.5, 1.0, pale));
  c *= 1.0 + wide * vec3(0.1, 0.13, 0.12) + small * vec3(0.05, 0.08, 0.09);
  shine += wide * 0.1 + small * 0.08;
  vec2 plate = vec2(0.0), on;
  if (arm > ${(m.arm - 0.02).toFixed(4)}) {
    ${nails(kit).hand}
  } else if (leg > 0.2 && r.y < 0.05 && r.z > 0.1) {
    ${nails(kit).foot}
  }
  if (plate.x > 0.0) {
    c = mix(c, mix(tone * vec3(1.02, 0.84, 0.82) + 0.02, tone * 0.6 + vec3(0.3, 0.27, 0.24), smoothstep(0.62, 0.8, plate.y)), plate.x * 0.8);
    shine -= 0.26 * plate.x;
  }
  // Tired eyes, a shaved beard, freckles where the sun gets, and a few moles.
  if (face > 0.0) {
    vec2 e = (r.xy - vec2(0.03, 1.5415)) / vec2(0.014, 0.0055);
    c *= mix(vec3(1.0), vec3(0.9, 0.82, 0.84), exp(-dot(e, e)) * 0.6 * face);
  }
  if (r.y > 1.4 && uMale * uStubble > 0.0) {
    float beard = smoothstep(-0.005, 0.03, r.z) * smoothstep(1.415, 1.445, r.y) * (1.0 - smoothstep(-0.006, 0.008, r.y - 1.494 - 0.35 * max(0.0, r.x - 0.03) - 0.008 * dip(r.x, 0.018)));
    c *= mix(vec3(1.0), vec3(0.66, 0.7, 0.75), beard * uMale * uStubble * (0.6 + 0.8 * grain(p * vec3(900.0, 500.0, 900.0))));
  }
  if (uFur > 0.0 && r.y < 1.36) {
    // Single hairs that lie downwards. From further away they run together into a shade.
    float front = smoothstep(0.02, 0.07, r.z), much;
    vec3 elbow = ${at('LeftForeArm')}, wrist = ${at('LeftHand')}, axis = mix(elbow, wrist, (r.x - elbow.x) / (wrist.x - elbow.x));
    vec2 w = arm > 0.0 ? vec2(atan(r.y - axis.y, r.z - axis.z) * 0.04, arm) : leg > 0.0 ? vec2(atan(r.x - 0.09, r.z) * 0.06, -r.y) : vec2(r.x, -r.y);
    if (arm > 0.0) much = mix(0.35, 1.0, uMale) * smoothstep(${(m.arm * 0.3).toFixed(4)}, ${(m.arm * 0.6).toFixed(4)}, arm) * (1.0 - smoothstep(${(m.arm - 0.03).toFixed(4)}, ${(m.arm + 0.02).toFixed(4)}, arm));
    else if (r.y < 0.76) much = mix(0.55 * smoothstep(0.5, 0.4, r.y), smoothstep(0.76, 0.6, r.y), uMale) * smoothstep(0.07, 0.14, r.y);
    else {
      float chest = span(1.19, 1.32, 0.035, r.y) * (1.0 - smoothstep(0.05, 0.14, r.x)), belly = span(1.0, 1.24, 0.03, r.y) * exp(-pow(r.x / (0.016 + 0.05 * exp(-pow((r.y - 1.0) / 0.05, 2.0))), 2.0));
      much = uMale * front * max(chest, 0.9 * belly);
    }
    much = max(much, 0.9 * blob(r - ${at('LeftArm', -0.012, -0.075, 0)}, 0.03)) * uFur;
    if (much > 0.01) {
      // Two layers, thin and thick, which do not lie quite the same way.
      float px = length(fwidth(p)), far = smoothstep(0.0003, 0.0011, px), all = 0.0;
      for (float k = 0.0; k < 2.0; k++) {
        vec2 s = vec2(w.x + (0.16 + 0.3 * k) * w.y + 0.006 * grain(p * (24.0 + 13.0 * k)), w.y) * vec2(900.0 - 280.0 * k, 90.0 - 28.0 * k);
        float line = floor(s.x), y = s.y + 7.0 * dice(vec2(line, 3.0 + k)), id = floor(y), t = fract(y);
        float here = step(dice(vec2(line, id + 7.0 + 31.0 * k)), much * 0.8);
        all = max(all, here * (1.0 - smoothstep(0.05, 0.26, abs(s.x - line - 0.3 - 0.4 * dice(vec2(line, id)) - 0.16 * t))) * smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.45, t));
      }
      // Tufts of them still show from some way off.
      float tufts = grain(vec3(w * vec2(700.0, 95.0), 3.0)) * 0.7 + grain(vec3(w * vec2(380.0, 60.0), 9.0)) * 0.5;
      c = mix(c, uHair * 0.6, mix(all * 0.85, much * mix(0.14 + 0.36 * smoothstep(0.2, 1.0, tufts), 0.2 + 0.18 * smoothstep(0.2, 1.0, tufts), step(0.001, arm + leg)), far));
    }
  }
  float sun = max(face * (0.35 + 0.65 * exp(-pow((r.y - 1.53) / 0.028, 2.0))), 0.3 * smoothstep(1.24, 1.36, r.y) + 0.25 * smoothstep(0.05, 0.3, arm)), few = uFreckles * sun * (0.4 + 1.2 * grain(p * 30.0 + 9.0));
  if (few > 0.01) c *= mix(vec3(1.0), vec3(0.72, 0.56, 0.47), max(spots(p * 260.0, 0.5), 0.8 * spots(p * 390.0 + 5.0, 0.5)) * min(0.85, few * 1.5));
  return c * mix(vec3(1.0), vec3(0.45, 0.34, 0.3), spots(p * 21.0, 0.062) * 0.75);
}`
}
