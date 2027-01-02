// Layout of the binary height maps in dist/world. North is -z, east is +x, the village is at 0, 0.
export const GRID = 1024,
  CELL = 8,
  X0 = -4096,
  Z0 = -6400,
  UNIT = 0.05
export const SIZE = GRID * CELL
export const FAR_GRID = 512,
  FAR_CELL = 96,
  FAR0 = -24576,
  FAR_UNIT = 0.1
// Real-world altitude of the village square.
export const VILLAGE_ALTITUDE = 1040
