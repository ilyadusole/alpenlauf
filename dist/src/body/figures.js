// Ready-made figures to start from: real everyday ones, and the kind that is made for photos. Each is a set of sliders;
// what a figure does not name is in the middle. Height and age are not part of it.
/** kit.create({ sex: 'female', ...FIGURES.female.everyday[1] }) */
export const FIGURES = {
  female: {
    everyday: ['Everyday', { fat: 36, fatAt: -0.15, bust: 0.1, bustGel: -0.3, bustSkin: -0.35, belly: 0.25, waist: 0.1, hips: -0.1, seatGel: -0.4, seatSkin: -0.4, glutes: -0.5, fatSeat: -0.65 }],
    slim: ['Slim', { fat: 26, bust: -0.2, glutes: -0.4, fatSeat: -0.5 }],
    athletic: ['Athletic', { fat: 20, muscle: 0.75, bust: -0.3, bustSkin: 0.3, shoulders: 0.25, chest: 0.2, seatGel: 0.2, seatSkin: 0.5, glutes: 0.4, fatSeat: -1.1, quads: 0.3 }],
    curvy: ['Curvy', { fat: 36, fatAt: -0.7, bust: 0.5, bustWide: 0.2, bustSkin: -0.15, waist: -0.3, hips: 0.25, seatWide: 0.2, seatSkin: -0.2, glutes: -0.35 }],
    full: ['Plus size', { fat: 46, bust: 0.3, bustWide: 0.3, bustGel: -0.3, bustSkin: -0.4, belly: 0.15, seatWide: 0.3, seatGel: -0.4, seatSkin: -0.5, glutes: -0.45 }],
    instagram: ['Instagram', { fat: 21, fatAt: -0.8, muscle: 0.1, bust: 1.2, bustWide: 0.2, bustGel: 1, bustSkin: 0.5, chest: -0.2, waist: -0.85, belly: -0.4, hips: 0.4, seatGel: 0.6, seatSkin: 0.6, glutes: 0.8, fatSeat: 0.8, thigh: 0.25, legLength: 0.4, neck: -0.2, upperArm: -0.2 }],
  },
  male: {
    everyday: ['Everyday', { fat: 26, muscle: -0.1, belly: 0.15 }],
    slim: ['Slim', { fat: 14, muscle: -0.35, shoulders: -0.1 }],
    athletic: ['Athletic', { fat: 13, muscle: 0.45, shoulders: 0.15 }],
    solid: ['Solid', { fat: 31, muscle: 0.3, belly: 0.25, shoulders: 0.2, chest: 0.2 }],
    full: ['Heavy', { fat: 38, belly: 0.4 }],
    instagram: ['Instagram', { fat: 9, muscle: 0.8, shoulders: 0.45, waist: -0.35, belly: -0.2, delts: 0.6, pecs: 0.5, abs: 0.4, back: 0.4, biceps: 0.4, triceps: 0.3, legLength: 0.2 }],
  },
}

/** Kinds of bust, at any size: [label, settings]. */
export const BUSTS = {
  natural: ['Natural', { bustGel: 0, bustSkin: 0, bustSet: 0 }],
  round: ['Round', { bustGel: 1, bustSkin: 0.5, bustSet: 0 }],
  teardrop: ['Teardrop', { bustGel: 0.2, bustSkin: -0.45, bustSet: 0 }],
  relaxed: ['Relaxed', { bustGel: -1, bustSkin: -1, bustSet: 0.1 }],
  wide: ['Wide-set', { bustGel: 0, bustSkin: 0, bustSet: 1 }],
  close: ['Close-set', { bustGel: 0.3, bustSkin: 0.2, bustSet: -1 }],
}

/** Kinds of buttocks, at any height: [label, settings]. */
export const SEATS = {
  natural: ['Natural', { seatWide: 0, seatGel: 0, seatSkin: 0 }],
  round: ['Round', { seatWide: -0.2, seatGel: 1, seatSkin: 0.6 }],
  firm: ['Firm', { seatWide: -0.4, seatGel: 0.6, seatSkin: 1 }],
  broad: ['Broad', { seatWide: 0.8, seatGel: 0, seatSkin: -0.2 }],
  relaxed: ['Relaxed', { seatWide: 0.1, seatGel: -1, seatSkin: -1 }],
}
