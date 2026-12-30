// Keeps the skier from the designer between visits, ready to be drawn: to make one again takes seconds.
const NAME = 'alpenlauf-closet'
const ask = (r) => new Promise((yes, no) => ((r.onsuccess = () => yes(r.result)), (r.onerror = r.onblocked = () => no(r.error || new Error('blocked')))))
async function shelf(mode, use) {
  const opening = indexedDB.open(NAME, 1)
  opening.onupgradeneeded = () => opening.result.createObjectStore('skier')
  const db = await ask(opening)
  try {
    return await ask(use(db.transaction('skier', mode).objectStore('skier')))
  } finally {
    db.close()
  }
}
// Another version of the game may make something else of the same design.
const build = () => document.querySelector('meta[name=build]').content
const key = (look) => build() + JSON.stringify(look)
/** What was kept for this design, or null. A browser may allow no storage at all. */
export const take = (look) => shelf('readonly', (s) => s.get('last')).then((v) => (v?.key === key(look) ? v.made : null)).catch(() => null)
export const keep = (look, made) => shelf('readwrite', (s) => s.put({ key: key(look), made }, 'last')).then(() => true, () => false)
