// A worker knows nothing of the page's import map, so it can't load a module that imports 'three'. And some apps don't let it load files at all.
// This loads a module and all that it imports, and gives each an address in memory that works in a worker too.

/**
 * Returns such an address for the module at `url`, and `free`, which lets go of all of them. `named` says where modules are that are imported by
 * name, and `load` gets the text at an address.
 */
export async function packed(url, named = {}, load = text) {
  const made = new Map()
  // One after the other, so that modules that import each other are noticed.
  const visit = async (at, above) => {
    if (above.includes(at)) throw new Error('modules import each other: ' + at)
    if (made.has(at)) return made.get(at)
    let code = await load(at)
    const where = (name) => named[name] ?? (/^\.\.?\//.test(name) ? new URL(name, at).href : null), to = new Map()
    for (const [, , name] of code.matchAll(IMPORT)) if (!to.has(name) && where(name)) to.set(name, await visit(where(name), [...above, at]))
    code = code.replace(IMPORT, (all, begin, name) => (to.has(name) ? begin + JSON.stringify(to.get(name)) : all))
    made.set(at, URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))
    return made.get(at)
  }
  return { url: await visit(String(url), []), free: () => made.forEach((u) => URL.revokeObjectURL(u)) }
}
const IMPORT = /(^import\s*|\bfrom\s*)["']([^"'\n]+)["']/gm
export async function text(at) {
  const r = await fetch(at)
  if (!r.ok) throw new Error(`${at.split('/').at(-1)} ${r.status}`)
  return r.text()
}
