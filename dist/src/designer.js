// The changing room: design the skier and what they wear. It has a picture of its own, which is made when the room
// opens and given back when it closes, so the game doesn't have to know anything about it.
import * as T from 'three'
import { loadBodies, DEFAULTS } from './body/body.js'
import { FIGURES } from './body/figures.js'
import { FACES } from './body/face.js'
import { bustOf } from './body/bust.js'
import { sew, skier, standing, tuck } from './tailor.js'
import { suitMaterial } from './suit.js'
import { AREAS, FEATURES, ENDS, range, HAIR, AMOUNTS, SWATCHES, CHOICES, PLACES, COLOURS, OUTFITS, ready, start, surprise, tidy } from './look.js'
import { sketch, outfit } from './sketch.js'
import { clamp } from './math.js'

const PI = Math.PI, FACE_SETTINGS = Object.values(FEATURES).flatMap((f) => Object.keys(f)), BARE = { head: 'none', eyewear: 'none', neck: 'none', back: 'none' }
const ROOMS = {
  outfit: ['Outfit', { sets: ['Ready-made', { at: 0.5, zoom: 1, yaw: 0.45 }], ...Object.fromEntries(Object.entries(PLACES).map(([k, p]) => [k, [p[0], p[3]]])), under: ['Underlayers', { at: 0.5, zoom: 1.05, yaw: 0.45 }] }],
  body: ['Body', { figure: ['Figure', { at: 0.5, zoom: 1.05, yaw: 0.45 }], ...Object.fromEntries(Object.entries(AREAS).map(([k, a]) => [k, [a[0], a[2] || { at: 0.5, zoom: 1.05, yaw: 0.45 }]])) }],
  face: ['Face', { faces: ['Type', { at: 0.93, zoom: 5.4, yaw: 0.35 }], looks: ['Skin and hair', { at: 0.9, zoom: 4.4, yaw: 0.5 }], ...Object.fromEntries(Object.keys(FEATURES).map((k) => [k, [k, { at: 0.93, zoom: k === 'Shape' ? 5.4 : 6.4, yaw: k === 'Ears' ? 1.2 : 0.3 }]])) }],
}

/** How the body in the changing room is dressed underneath. */
const under = ({ face, kit }) => {
  const skin = { skin: face.skin, eyes: face.eyes, lips: face.lips || null, brows: face.brows, freckles: face.freckles, stubble: face.stubble, hair: { colour: face.hair, style: face.style || null } }
  return kit.under === 'swim' ? { ...skin, underwear: kit.base, topSize: 1, bottomSize: 1 } : { ...skin, underwear: false, top: { colour: kit.base, sleeve: 1, hem: 1 }, bottom: { colour: kit.leggings, leg: 1 } }
}
const person = (kit, look) => kit.create({ ...DEFAULTS, ...look.body, clothes: under(look) })

/** The skier for the mountain, without opening the room. */
export async function make(look) {
  const body = person(await loadBodies(), look), made = skier(body, look)
  body.dispose()
  return made
}

const el = (tag, set = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), set)
  e.append(...children)
  return e
}

/** Opens in `room`, an element. `done(look, made)` gets the design; `plain()` is called by who wants the simple skier back. */
export async function design(room, { look: from, outfit: name = 'classic', click = () => {}, done, plain }) {
  const $ = (n) => room.querySelector(`[data-is=${n}]`), kit = await loadBodies()
  let look = tidy(from) || start(name), part = 'outfit', place = 'sets', colour = {}, secret = 0, over = false
  const body = person(kit, look), canvas = $('stage')

  // ---- The picture ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.toneMapping = T.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 0.1, 40), sun = new T.DirectionalLight('#fff1df', 2.7), back = new T.DirectionalLight('#cfe6ff', 1.5)
  // Outside on a clear morning: light from the sky all around, and from the snow below.
  {
    const sky = new T.Scene(), box = new T.BoxGeometry(), lamp = (size, at, light) => {
      const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(...light) }))
      m.scale.set(...size)
      m.position.set(...at)
      sky.add(m)
    }
    sky.background = new T.Color(0.36, 0.42, 0.5)
    lamp([0.2, 5, 4], [6, 2.5, 3], [8.6, 8.1, 7.4])
    lamp([0.2, 5, 3], [-6, 2, 1.5], [2.3, 2.6, 3.1])
    lamp([5, 0.2, 5], [0, 6, 1], [4.6, 5, 5.6])
    lamp([20, 0.2, 20], [0, -3, 0], [0.85, 0.92, 1.02])
    const maker = new T.PMREMGenerator(renderer), made = maker.fromScene(sky, 0.03)
    scene.environment = made.texture
    scene.environmentIntensity = 0.5
    maker.dispose()
    box.dispose()
  }
  sun.position.set(1.6, 3.1, 3.2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 2.5
  sun.shadow.normalBias = 0.014
  Object.assign(sun.shadow.camera, { near: 0.5, far: 9, left: -1.5, right: 1.5, top: 1.6, bottom: -1.3 })
  back.position.set(-2, 2.4, -3)
  sun.target.position.set(0, 0.9, 0)
  const floor = new T.Mesh(new T.CircleGeometry(4, 48).rotateX(-PI / 2), new T.ShadowMaterial({ color: '#1d4f86', opacity: 0.34 }))
  floor.receiveShadow = true
  scene.add(sun, sun.target, back, floor, body)
  const cloth = new T.SkinnedMesh(new T.BufferGeometry(), suitMaterial())
  cloth.frustumCulled = false
  cloth.castShadow = cloth.receiveShadow = true
  cloth.bind(body.skeleton, new T.Matrix4())
  body.add(cloth)
  body.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true))
  body.play('idle', { fade: 0 })

  // ---- Dressing ----
  const shown = () => (part === 'body' || place === 'under' ? null : part === 'face' ? { ...look.kit, ...BARE } : look.kit)
  let worn = ''
  function dress() {
    const k = shown(), skis = place === 'skis', now = JSON.stringify([k, skis])
    if (now === worn) return
    worn = now
    cloth.geometry.dispose()
    cloth.visible = !!k
    if (k) {
      cloth.geometry = sew(body, k, (name) => skis || (name !== 'skis' && name !== 'poles'))
      cloth.material.userData.dye(k)
    }
    tuck(body, k)
    body.position.y = k ? standing(body).up + (skis ? 0.02 : 0) : 0
  }
  // The shape changes with the slider, and the rest follows when it has come to a stop.
  let late = 0, waiting = 0
  const changed = () => {
    body.cutOut = null
    worn = ''
  }
  const settle = () => {
    clearTimeout(late)
    late = 0
    body.set({ ...DEFAULTS, ...look.body })
    changed()
    dress()
    show()
  }
  const undress = () => {
    body.wear(under(look))
    worn = ''
    dress()
  }

  // ---- Going back ----
  const past = []
  const remember = () => {
    const now = JSON.stringify(look)
    if (past.at(-1) !== now) past.push(now)
    if (past.length > 60) past.shift()
    $('undo').disabled = false
  }
  const all = (next) => {
    look = next
    body.wear(under(look), { quick: true })
    settle()
  }
  const undo = () => {
    const last = past.pop()
    $('undo').disabled = !past.length
    if (last) all(JSON.parse(last)), build()
  }

  // ---- The controls ----
  const panel = $('panel'), press = (text, on, act, more = {}) => {
    const b = el('button', { type: 'button', ...more, onclick: () => (click(), act()) })
    if (text) b.append(text)
    b.setAttribute('aria-pressed', on)
    return b
  }
  let fields = []
  // Without a jacket there is nothing to choose a pattern for, and down has a fabric of its own.
  const useful = (k) => (k === 'cloth' ? look.kit.cut === 'shell' : k === 'pattern' ? look.kit.cut !== 'none' : k === 'weft' || k === 'legs' ? look.kit.fit !== 'none' : true)
  // A colour shows up only on something that is worn.
  const WORN = { jacket: 'cut', panel: 'cut', trim: 'cut', trousers: 'fit', stripe: 'fit', helmet: 'head', band: 'head', goggles: 'eyewear', scarf: 'neck', glove: 'hands', pack: 'back' }
  const dyed = (n) => look.kit[WORN[n]] !== 'none' && !(n === 'panel' && look.kit.pattern === 'plain') && !(n === 'stripe' && look.kit.legs === 'plain')
  const title = (text, ...more) => el('h3', {}, text, ...more)
  const choose = (k) => {
    const [name, list] = CHOICES[k], row = el('div', { className: 'things', role: 'group', ariaLabel: name })
    for (const [n, text] of Object.entries(list)) {
      const b = press('', look.kit[k] === n, () => {
        remember()
        look.kit[k] = n
        k === 'under' ? undress() : dress()
        build()
      })
      b.innerHTML = sketch(k, n, look.kit)
      b.append(el('span', { textContent: text }))
      row.append(b)
    }
    return [title(name), row]
  }
  const swatches = (label, list, now, set) => {
    const row = el('div', { className: 'dyes', role: 'group', ariaLabel: label }), pick = el('input', { type: 'color', value: now || '#b5615c', ariaLabel: `${label}: a colour of your own`, onpointerdown: remember, onkeydown: remember, oninput: () => set(pick.value, true), onchange: () => build() })
    for (const c of list) {
      const b = press('', c === now, () => (remember(), set(c), build()), { title: c || 'None', ariaLabel: c ? `${label} ${c}` : `${label}: none` })
      c ? b.style.setProperty('--dye', c) : (b.className = 'bare')
      row.append(b)
    }
    const own = el('label', { className: 'own' }, pick)
    if (now && !list.includes(now)) own.classList.add('on'), own.style.setProperty('--dye', now)
    row.append(own)
    return row
  }
  // One palette for all the parts of a thing: first the part, then its colour.
  const dyes = (where, parts) => {
    const names = Object.keys(parts).filter(dyed)
    if (!names.length) return []
    const now = names.includes(colour[where]) ? colour[where] : names[0]
    const tabs = el('div', { className: 'parts', role: 'group', ariaLabel: 'What to colour' }, ...names.map((n) => {
      const b = press(parts[n], n === now, () => ((colour[where] = n), build()))
      b.prepend(el('i'))
      b.style.setProperty('--dye', look.kit[n])
      return b
    }))
    return [title('Colours'), tabs, swatches(parts[now], COLOURS, look.kit[now], (c) => {
      look.kit[now] = c
      where === 'under' ? undress() : dress()
      tabs.querySelector('[aria-pressed=true]').style.setProperty('--dye', c)
    })]
  }
  const value = (k) => (k === 'fat' ? body.fat : k === 'fatAt' ? body.fatAt : k === 'bust' ? bustOf({ ...DEFAULTS, ...look.body }) : (look.body[k] ?? DEFAULTS[k] ?? 0))
  const says = (k, v) => (k === 'age' ? `${Math.round(v)}` : k === 'fat' ? `${Math.round(v)} %` : k === 'height' ? `${Math.round(body.tall * 100)} cm` : k === 'frame' ? `${Math.round(v * 100)} %` : `${v > 0 ? '+' : ''}${Math.round(v * 100)}`)
  const slider = (label, [least, most, step], read, write, ends, text) => {
    const input = el('input', { type: 'range', min: least, max: most, step, ariaLabel: label }), out = el('output'), field = { input, read: () => {
      const v = read()
      input.value = v
      input.style.setProperty('--at', `${(100 * (v - least)) / (most - least)}%`)
      out.textContent = text(v)
      input.setAttribute('aria-valuetext', out.textContent)
    } }
    input.addEventListener('pointerdown', remember)
    input.addEventListener('keydown', (e) => /^(Arrow|Page|Home|End)/.test(e.key) && !e.repeat && remember())
    input.oninput = () => write(+input.value)
    fields.push(field)
    return el('label', { className: 'slide' }, el('b', { textContent: label }), out, input, ...(ends ? [el('small', { textContent: ends[0] }), el('small', { textContent: ends[1] })] : []))
  }
  const sliders = (list) => Object.entries(list).map(([k, label]) => slider(label, range(k), () => value(k), (v) => {
    look.body[k] = v
    if (!waiting) waiting = requestAnimationFrame(() => {
      waiting = 0
      if (late && !over) body.set({ ...DEFAULTS, ...look.body }, { quick: true }), show()
    })
    clearTimeout(late)
    late = setTimeout(settle, 350)
  }, ENDS[k], (v) => says(k, v)))
  const figure = (frame, set) => ({ frame, ...Object.fromEntries(Object.entries(look.body).filter(([k]) => k === 'age' || k === 'height' || FACE_SETTINGS.includes(k))), ...set })
  const same = (a, b) => Object.keys({ ...a, ...b }).every((k) => Math.abs((a[k] ?? DEFAULTS[k] ?? 0) - (b[k] ?? DEFAULTS[k] ?? 0)) < 0.011)
  const words = (list) => el('div', { className: 'words', role: 'group' }, ...list)
  const pages = {
    sets: () => [
      title('Start with an outfit'),
      el('div', { className: 'sets', role: 'group', ariaLabel: 'Ready-made outfits' }, ...Object.entries(OUTFITS).map(([n, o]) => {
        const b = press('', JSON.stringify(ready(n)) === JSON.stringify({ ...look.kit, under: 'thermals' }), () => (remember(), (look.kit = { ...ready(n), under: look.kit.under }), undress(), build()))
        b.innerHTML = outfit(n)
        b.append(el('span', { textContent: o.name }))
        return b
      })),
      el('div', { className: 'row' }, press('Surprise me', false, () => (remember(), (look.kit = { ...surprise(), under: look.kit.under }), undress(), build()), { className: 'plain' }), press('Start over', false, () => (remember(), all(start(name)), build()), { className: 'plain' }), press('Use the simple skier', false, () => (close(), plain()), { className: 'plain' })),
    ],
    under: () => {
      const tap = title('Underlayers')
      tap.onclick = () => ++secret === 5 && build()
      const both = secret >= 5 || look.kit.under === 'swim'
      return [...(both ? choose('under').slice(1) : []), ...dyes('under', look.kit.under === 'swim' ? { base: 'Bikini' } : { base: 'Top', leggings: 'Leggings' })].concat(el('p', { className: 'fine', textContent: 'What you wear below everything else. It shows without a jacket or trousers.' })).toSpliced(0, 0, tap)
    },
    figure: () => [
      title('Start with a figure'),
      ...['female', 'male'].flatMap((s, frame) => [el('p', { className: 'fine', textContent: frame ? 'Masculine' : 'Feminine' }), words(Object.entries(FIGURES[s]).map(([k, [text, set]]) => press(k === 'instagram' ? 'Model' : text, same(figure(frame, set), look.body), () => (remember(), (look.body = figure(frame, set)), settle(), build()))))]),
      ...sliders({ frame: 'Frame', height: 'Height', age: 'Age' }),
      ...[el('p', { className: 'fine', textContent: 'The other pages change one part of the body at a time.' })],
    ],
    faces: () => [title('Start with a face'), words(Object.values(FACES).map(([text, set]) => {
      const others = Object.fromEntries(Object.entries(look.body).filter(([k]) => !FACE_SETTINGS.includes(k)))
      return press(text, same({ ...others, ...set }, look.body), () => (remember(), (look.body = { ...others, ...set }), settle(), build()))
    })), el('p', { className: 'fine', textContent: 'Then change the eyes, nose, mouth and the rest one by one.' })],
    looks: () => {
      const set = (k) => (c) => ((look.face[k] = c), body.wear(under(look)), tuck(body, shown()))
      return [
        title('Hair'), words(Object.entries({ '': 'Usual', ...HAIR }).map(([k, text]) => press(text, look.face.style === k, () => (remember(), set('style')(k), undress(), build())))),
        ...['hair', 'skin', 'eyes', 'lips'].flatMap((k) => [title(SWATCHES[k][0]), swatches(SWATCHES[k][0], SWATCHES[k][1], look.face[k], set(k))]),
        title('Details'), ...Object.entries(AMOUNTS).map(([k, label]) => slider(label, [0, 1, 0.05], () => look.face[k], (v) => ((look.face[k] = v), body.wear({ [k]: v }, { quick: true }), show()), null, (v) => `${Math.round(v * 100)} %`)),
      ]
    },
  }
  for (const [k, [, choices, colours]] of Object.entries(PLACES)) pages[k] = () => [...choices.filter(useful).flatMap(choose), ...dyes(k, colours)]
  for (const [k, [, list]] of Object.entries(AREAS)) pages[k] = () => sliders(list)
  for (const [k, list] of Object.entries(FEATURES)) pages[k] = () => sliders(list)
  const show = () => fields.forEach((f) => f.read())
  function build() {
    const top = panel.scrollTop, rows = [...panel.querySelectorAll('.dyes, .things')].map((e) => e.scrollLeft), at = panel.contains(document.activeElement) ? [...panel.querySelectorAll('button, input')].indexOf(document.activeElement) : -1
    fields = []
    panel.replaceChildren(...pages[place]())
    show()
    panel.scrollTop = top
    panel.querySelectorAll('.dyes, .things').forEach((e, i) => (e.scrollLeft = rows[i] || 0))
    if (at >= 0) panel.querySelectorAll('button, input')[at]?.focus({ preventScroll: true })
  }
  let view = {}, eye = null
  function go(p, k) {
    if (late) settle()
    part = p
    place = k
    $('rooms').replaceChildren(...Object.entries(ROOMS).map(([n, [text, list]]) => press(text, n === p, () => go(n, Object.keys(list)[0]))))
    $('places').replaceChildren(...Object.entries(ROOMS[p][1]).map(([n, [text]]) => press(text, n === k, () => go(p, n))))
    const [text, look] = ROOMS[p][1][k], on = $('places').querySelector('[aria-pressed=true]')
    $('places').scrollLeft = on.offsetLeft - $('places').clientWidth / 2 + on.clientWidth / 2
    $('word').textContent = text
    $('word').style.setProperty('--long', Math.max(5, text.length))
    view = { at: 0.5, zoom: 1, yaw: 0.45, pitch: 0.04, ...look }
    dress()
    build()
    panel.scrollTop = 0
  }

  // ---- Turning, and coming closer ----
  const fingers = new Map()
  const reach = () => {
    const [a, b] = [...fingers.values()]
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  canvas.onpointermove = (e) => {
    const f = fingers.get(e.pointerId)
    if (!f) return
    const was = reach(), dx = e.clientX - f.x, dy = e.clientY - f.y
    f.x = e.clientX
    f.y = e.clientY
    if (was) view.zoom = clamp((view.zoom * reach()) / was, 0.7, 9)
    else if (eye) {
      view.yaw -= dx * 0.009
      eye.yaw = view.yaw
      // Close by, up and down moves along the body. From far away you look from higher or lower.
      if (view.zoom > 1.3) view.at = clamp(view.at + (dy * 0.0024) / view.zoom, 0.04, 1)
      else view.pitch = clamp(view.pitch + dy * 0.004, -0.1, 0.9)
    }
  }
  canvas.onpointerup = canvas.onpointercancel = (e) => fingers.delete(e.pointerId)
  canvas.onwheel = (e) => {
    e.preventDefault()
    view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.0012), 0.7, 9)
  }
  canvas.onkeydown = (e) => {
    const by = { ArrowLeft: -0.3, ArrowRight: 0.3 }[e.key]
    if (by) view.yaw += by
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') view.zoom = clamp(view.zoom * (e.key === 'ArrowUp' ? 1.15 : 0.87), 0.7, 9)
  }
  let wide = 0, high = 0
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  function draw(dt) {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    if (w !== wide || h !== high) {
      renderer.setSize((wide = w), (high = h), false)
      camera.aspect = w / h
    }
    eye ??= { ...view }
    const soft = still.matches ? 1 : 1 - Math.exp(-dt * 7)
    for (const k in view) eye[k] += (view[k] - eye[k]) * soft
    const all = body.tall + 0.16, tan = Math.tan((camera.fov * PI) / 360), broad = place === 'skis' ? 1.9 : 0.8
    const far = Math.max((all * 1.1) / 2 / tan / eye.zoom, (broad / 2 / tan / camera.aspect / eye.zoom) * (place === 'skis' ? 0.82 : 1)), y = eye.at === 0.5 ? all / 2 : body.position.y + eye.at * body.tall
    camera.position.set(Math.sin(eye.yaw) * Math.cos(eye.pitch) * far, y + Math.sin(eye.pitch) * far, Math.cos(eye.yaw) * Math.cos(eye.pitch) * far)
    camera.lookAt(0, y, 0)
    camera.updateProjectionMatrix()
    body.update(still.matches ? 0 : dt)
    renderer.render(scene, camera)
  }
  let last = 0
  const loop = (now) => {
    if (over) return
    requestAnimationFrame(loop)
    if (document.hidden) return
    draw(clamp((now - last) / 1000, 0, 0.05))
    last = now
  }

  // ---- Leaving ----
  const listen = new AbortController()
  function close() {
    over = true
    clearTimeout(late)
    listen.abort()
    cloth.geometry.dispose()
    cloth.material.dispose()
    body.dispose()
    scene.environment.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    // This canvas can't be drawn on any more: the next visit needs a new one.
    canvas.replaceWith(canvas.cloneNode())
    panel.replaceChildren()
  }
  const finish = () => {
    if (over) return
    if (late) settle()
    look = tidy(look)
    let made = null
    try {
      made = skier(body, look)
    } finally {
      close()
      done(look, made)
    }
  }
  canvas.addEventListener('webglcontextlost', (e) => (e.preventDefault(), over || finish()), listen)
  $('undo').disabled = true
  $('done').textContent = 'Done'
  $('undo').onclick = () => (click(), undo())
  $('done').onclick = () => {
    click()
    $('done').textContent = 'Zipping up'
    setTimeout(finish, 40) // so that the word is seen: it takes a moment
  }
  go('outfit', 'sets')
  requestAnimationFrame((t) => loop((last = t)))
  return { finish, go, draw, body, scene, camera, renderer, get look() { return look }, get view() { return view } }
}
