// What the skis should sound like: from the snow, the speed, and how hard you turn. Numbers only, so
// that it can be tested without making a noise. audio.js turns them into sound.
import { clamp, abs, min, max, sin, mix, smooth } from './math.js'

// For each snow: pitch (Hz) and loudness of the base gliding over it, of an edge cutting in, and of a
// ski scraping sideways; how easily the edges chatter, and at what pitch; how much the ground drums
// on the skis; loose grains; how much of the ski's weight is heard below the edge; and a dry, fine
// scratch, which only hard snow gives.
const SNOW = {
  corduroy: { glide: [3000, 0.2], cut: [1500, 1.25], scrape: [1500, 1.6], chatter: [0.3, 1500], drum: 0.4, grains: 0.22, weight: 0.5, dry: 0.05 },
  powder: { glide: [800, 0.08], cut: [420, 0.15], scrape: [620, 0.4], chatter: [0, 900], drum: 0.08, grains: 0, weight: 0.5, dry: 0 },
  ice: { glide: [6400, 0.36], cut: [4300, 1], scrape: [4100, 1.15], chatter: [1, 3900], drum: 0.4, grains: 0.45, weight: 0.08, dry: 1 },
  mogul: { glide: [2200, 0.17], cut: [1300, 1.1], scrape: [1250, 1.1], chatter: [0.3, 1300], drum: 0.8, grains: 0.3, weight: 0.5, dry: 0.05 },
  crust: { glide: [3900, 0.25], cut: [1900, 1.2], scrape: [1900, 1.2], chatter: [1.1, 1900], drum: 0.85, grains: 0.9, weight: 0.4, dry: 0.25 },
  slush: { glide: [1100, 0.24], cut: [650, 0.6], scrape: [800, 0.75], chatter: [0, 900], drum: 0.25, grains: 0.05, weight: 0.5, dry: 0 },
}

// How rough the packed snow is here (0..1): scraped smooth in one place, lumpy in the next.
export const lumps = (x, z) => 0.5 + 0.5 * sin(x / 6.1 + 1.3 * sin(z / 17)) * sin(z / 8.3 + 1.7 * sin(x / 13))

// `turn`: how fast your course changes (radians a second). `wear`: how much the pistes have been
// skied today (0..1).
export function skiSound(p, turn = 0, wear = 0) {
  const { snow } = p, kind = SNOW[snow?.type] || SNOW.corduroy, v = p.speed, q = clamp(v / 32)
  const on = p.air || p.crash || p.rail ? 0 : clamp(v / 9), edge = min(1.2, abs(p.edge)), aslant = abs(sin(p.slip))
  // The sideways force of the turn, in g. This is what presses the edges into the snow.
  const force = min(2.2, (abs(turn) * v) / 9.81), press = clamp(force / 1.5)
  // New snow on a piste takes the hardness out of it.
  const hard = snow?.type === 'corduroy' ? smooth(0.42, 0.7, snow.hard ?? 0.7) : 1
  const dig = smooth(0.15, 0.85, edge) * smooth(2, 9, v) * (0.35 + 0.65 * press)
  const side = clamp(aslant * 1.7 + p.brake * 0.7) * smooth(1.5, 8, v)

  // An edge that can't quite hold lets go and bites again, many times a second.
  const rough = snow?.type === 'ice' ? 0.85 + 0.15 * lumps(p.x, p.z) : (0.35 + 0.65 * lumps(p.x, p.z)) * (0.65 + 2.6 * wear) * hard
  const strain = smooth(0.45, 1.25, edge * 0.45 + press * 0.45 + side * 0.95)
  const chatter = on * clamp(kind.chatter[0] * rough) * strain * smooth(5, 13, v)
  const steady = 1 - 0.4 * chatter // what is left of the even sound while it does

  const [glideHz, glide] = kind.glide, [cutHz, cut] = kind.cut, [scrapeHz, scrape] = kind.scrape
  return {
    on, q, force, dig, side, chatter,
    glide: { loud: on * glide * (0.45 + 0.9 * q) * (1 - 0.35 * dig), hz: glideHz * (0.7 + 0.5 * q) },
    // The harder the turn, the louder the edge, and the higher it sings.
    cut: { loud: on * cut * dig * (0.4 + 0.8 * q) * mix(0.6, 1, hard) * steady, hz: cutHz * (0.55 + 0.75 * q + 0.35 * press) * mix(0.75, 1, hard) },
    scrape: { loud: on * scrape * side * (0.35 + 0.65 * q) * mix(0.7, 1, hard) * steady, hz: scrapeHz * (0.75 + 0.5 * q) },
    // The scraping of the same edge, only that it comes and goes: fine and quick when carving fast,
    // slower and heavier in a skid.
    shudder: { loud: chatter * (0.45 + 0.75 * q) * mix(cut, scrape, clamp(side)) * 1.05, hz: kind.chatter[1] * (0.7 + 0.4 * q + 0.25 * press), rate: mix(19 + v * 0.8, 13 + v * 0.45, clamp(side)) },
    weight: kind.weight,
    scratch: { loud: on * kind.dry * (0.1 + 0.25 * q + dig * (0.5 + 0.6 * q) + side * (0.6 + 0.5 * q)) * steady, hz: 3300 + 1500 * q + 900 * press, rate: 0.85 + 0.4 * q },
    drum: { loud: on * kind.drum * q * (0.7 + 0.6 * wear * hard) * (0.7 + 0.3 * min(2, p.load ?? 1)), hz: 110 + q * 170 },
    grains: { loud: on * (kind.grains * (0.12 + 0.4 * q) + (side * 0.4 + dig * 0.22) * (0.25 + kind.cut[1] * 0.6)) * mix(0.6, 1, hard), rate: 0.7 + q * 0.8 },
    // Snow you push out of the way rather than cut.
    plough: snow?.type === 'powder' ? on * (0.16 + 0.3 * clamp((p.sink || 0) * 2)) * (0.45 + 0.4 * q + 0.35 * edge + 0.45 * press + 0.5 * side) : snow?.type === 'slush' ? on * 0.3 * (0.3 + dig + side) : on * 0.12 * (1 - hard) * (0.4 + dig + side),
    ploughHz: (snow?.type === 'slush' ? 520 : 290 + 160 * (1 - (snow?.light ?? 1))) + q * 420 + max(side, press) * 260,
  }
}
