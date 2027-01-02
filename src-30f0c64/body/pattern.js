// What the patterns of clothes are written with. Their edges are functions that run here and, turned into its language by `glsl`, in the shader.
// So they use only these two, `min`, `max`, `abs` and `hypot` of two numbers, and constants and functions that the garment names.
const { min, max } = Math
export const mix = (a, b, t) => a + (b - a) * t
export const ease = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x))

export const glsl = (f) => f.toString().replace(/^function (\w+)\(([^)]*)\)/, (_, name, list) => `float ${name}(${list.split(', ').map((v) => 'float ' + v).join(', ')})`).replace(/\bconst /g, 'float ').replace(/(?<![\w.])(\d+)(?![\w.])/g, '$1.0').replace(/([)\w])\n/g, '$1;\n')
