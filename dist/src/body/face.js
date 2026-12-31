// The face: its sliders, and ready-made faces to start from. Each slider is a pair of shapes in body.bin, made by
// tools/build-face.mjs: one below zero and one above. Lips, brows and lashes are drawn on the skin, so they go along.

/** The sliders of the face, by what they are part of. They go from -1 to 1, like those of the body. */
export const FACE = {
  face: ['faceWidth', 'faceLength', 'faceRound', 'faceFull', 'forehead', 'cheekBones', 'cheeks'],
  eyes: ['eyeSize', 'eyeOpen', 'eyeSpacing', 'eyeTilt', 'eyeLids', 'browHeight', 'browTilt'],
  nose: ['noseSize', 'noseWidth', 'noseLength', 'noseBridge', 'noseCurve', 'noseTip'],
  mouth: ['mouthHeight', 'mouthForward', 'mouthWidth', 'upperLip', 'lowerLip', 'smile'],
  jaw: ['jaw', 'chinLength', 'chinWidth', 'chinForward'],
  ears: ['earSize', 'earsOut'],
}
export const FEATURES = Object.values(FACE).flat()

/** Where the middle of a slider is, on the scale of its shapes: the mouth of the source stands too far out. */
export const MIDDLE = { mouthForward: -0.65 }

/** How much of what a slider does is bone, so that the skull goes along. The others only change skin, fat, lips and cartilage. */
export const BONY = { faceWidth: 1, faceLength: 1, faceRound: 0.7, forehead: 1, cheekBones: 1, eyeSpacing: 0.9, browHeight: 0.3, noseSize: 0.3, noseWidth: 0.45, noseLength: 0.6, noseBridge: 1, noseCurve: 0.9, mouthWidth: 0.2, mouthForward: 0.8, jaw: 1, chinLength: 1, chinWidth: 1, chinForward: 1 }

/** How the bony sliders move each point of the left half of the skin of an average head: x, y and z for each, or null if none does. */
export function skull(kit, settings) {
  let moved = null
  for (const [k, much] of Object.entries(BONY)) {
    const v = settings[k]
    if (!v) continue
    moved ??= new Float32Array(kit.half * 3)
    const from = MIDDLE[k] ?? 0
    for (const [at, by] of from ? [[v + from, much], [from, -much]] : [[v, much]]) {
      const { index, move } = kit.shapes[k + (at < 0 ? '-' : '+')], w = Math.abs(at) * by
      for (let j = 0; j < index.length; j++) if (index[j] < kit.half) for (let c = 0; c < 3; c++) moved[index[j] * 3 + c] += move[j * 3 + c] * w
    }
  }
  return moved
}

/** Faces to start from, at any build: [label, settings]. What a face does not name is in the middle. */
export const FACES = {
  average: ['Average', {}],
  soft: ['Soft', { faceRound: 0.35, faceFull: 0.25, cheeks: 0.35, jaw: -0.5, chinWidth: -0.15, eyeSize: 0.35, eyeOpen: 0.2, noseSize: -0.2, noseTip: 0.25, upperLip: 0.25, lowerLip: 0.25, smile: 0.3 }],
  delicate: ['Delicate', { faceWidth: -0.4, faceFull: -0.3, cheekBones: 0.2, jaw: -0.7, chinWidth: -0.6, chinLength: -0.35, eyeSize: 0.4, eyeTilt: 0.2, browHeight: 0.2, noseSize: -0.5, noseWidth: -0.6, noseTip: 0.3, mouthWidth: -0.2, smile: 0.15 }],
  round: ['Round', { faceLength: -0.45, faceRound: 0.6, faceFull: 0.45, cheeks: 0.5, chinLength: -0.3, chinWidth: 0.15, noseLength: -0.3, noseWidth: 0.35, eyeSpacing: 0.25, smile: 0.35 }],
  long: ['Long', { faceLength: 0.65, faceWidth: -0.3, faceFull: -0.35, cheeks: -0.3, chinLength: 0.35, noseLength: 0.45, noseBridge: 0.4, noseCurve: 0.25, eyeLids: 0.25, upperLip: -0.25 }],
  strong: ['Strong', { faceRound: -0.45, jaw: 0.75, chinWidth: 0.6, chinForward: 0.4, chinLength: 0.2, cheekBones: 0.35, browHeight: -0.45, eyeOpen: -0.25, noseSize: 0.2, noseBridge: 0.5, noseWidth: 0.2, upperLip: -0.2 }],
  broad: ['Broad', { faceWidth: 0.55, faceRound: 0.2, cheekBones: 0.45, jaw: 0.35, noseWidth: 0.75, noseSize: 0.15, noseBridge: -0.4, mouthWidth: 0.4, upperLip: 0.5, lowerLip: 0.45, eyeSpacing: 0.3, smile: 0.15 }],
  sharp: ['Sharp', { faceFull: -0.55, cheeks: -0.5, cheekBones: 0.6, jaw: 0.3, chinWidth: -0.35, chinForward: 0.35, eyeTilt: 0.5, eyeOpen: -0.15, browTilt: 0.35, noseWidth: -0.45, noseBridge: 0.45, noseCurve: 0.3 }],
  glamour: ['Glamour', { faceFull: -0.3, cheekBones: 0.6, cheeks: -0.25, jaw: 0.15, chinWidth: -0.35, eyeSize: 0.5, eyeOpen: 0.15, eyeTilt: 0.5, browHeight: 0.35, browTilt: 0.35, noseSize: -0.4, noseWidth: -0.6, noseTip: 0.3, mouthWidth: 0.25, upperLip: 0.8, lowerLip: 0.7, smile: 0.2 }],
}

// ---- Expressions, see mood.js ----
/** What a face can do, each from 0 to 1. The last two are of the eyes alone, and move no skin around them. */
export const UNITS = ['smile', 'grin', 'cheeks', 'frown', 'press', 'open', 'browsUp', 'browsInner', 'browsDown', 'eyesWide', 'eyesNarrow', 'sneer', 'lidsDown', 'lookDown']
/** Expressions, by name: [label, how much of each movement]. */
export const MOODS = {
  relaxed: ['Relaxed', {}],
  smile: ['Smile', { smile: 0.9, cheeks: 0.5, eyesNarrow: 0.12 }],
  grin: ['Big smile', { grin: 0.95, cheeks: 1, eyesNarrow: 0.3 }],
  laugh: ['Laugh', { grin: 1.05, open: 0.34, cheeks: 1.2, eyesNarrow: 0.62, lidsDown: 0.2 }],
  frown: ['Frown', { frown: 0.72, browsDown: 0.5, eyesNarrow: 0.35 }],
  sad: ['Sad', { frown: 0.62, browsInner: 1, eyesNarrow: 0.12, lidsDown: 0.45, lookDown: 0.7 }],
  surprise: ['Surprise', { open: 0.5, browsUp: 1, browsInner: 0.3, eyesWide: 1 }],
  brows: ['Raised brows', { browsUp: 1, eyesWide: 0.45 }],
  angry: ['Angry', { browsDown: 1, sneer: 0.6, press: 0.5, frown: 0.25, eyesNarrow: 0.75, eyesWide: 0.4 }],
}
