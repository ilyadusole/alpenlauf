// The changing room: design the skier and what they wear. It has a picture of its own, which is made when the room
// opens and given back when it closes, so the game doesn't have to know anything about it.
import * as T from 'three'
import { readBodies, DEFAULTS } from './body/body.js'
import { FIGURES } from './body/figures.js'
import { FACES } from './body/face.js'
import { bustOf } from './body/bust.js'
import { Hang } from './hang.js'
import { Worn, flutter, freshen, scarfGeometry } from './loose.js'
import { sew, skier, standing, frame, sticks, tuck, measured, padding, wrap } from './tailor.js'
import { scrollBar } from './scroll-bar.js'
import { Stance, POSES } from './stance.js'
import { suitMaterials, suitShadow, depths, receding } from './suit.js'
import { strapped, belted, bareBelt, AREAS, FEATURES, ENDS, range, HAIR, AMOUNTS, COMPLEXION, FIGURE, SWATCHES, CHOICES, STUFF, PLACES, COLOURS, OUTFITS, TAILORING, PRINT_SIZE, UNDERLAYER, UNUSUAL, unusual, daring, hangs, meant, thermals, offers, ready, start, surprise, tidy, waistline, layers } from './look.js'
import { sketch, outfit } from './sketch.js'
import { clamp } from './math.js'

const PI = Math.PI, FACE_SETTINGS = Object.values(FEATURES).flatMap((f) => Object.keys(f)), BARE = { head: 'none', eyewear: 'none', neck: 'none', back: 'none' }
// The light in the room: what it is called, the lamps and how bright they are, and how light the sky and the snow are.
const LIGHTS = {
  day: ['Sun', { sun: ['#ffeed8', 4.1, 2.9, 3, 1.9], rim: ['#bfe0ff', 3.4, -2.6, 2.2, -2.6], glow: ['#fff4e4', 1.5, 2.4, 1.2, -3], sky: [0.2, 0.3, 0.46], key: [7, 6.4, 5.6], side: [1.2, 1.7, 2.6], top: [2.2, 2.7, 3.4], snow: [0.62, 0.72, 0.86], around: 0.46 }],
  dusk: ['Sunset', { sun: ['#ffb070', 4.4, 3.4, 1.5, 1.5], rim: ['#8f9bff', 3.2, -2.6, 1.9, -2.4], glow: ['#ff8f6b', 2.4, 2.2, 1, -3], sky: [0.24, 0.2, 0.38], key: [9, 4.6, 2.2], side: [0.9, 0.9, 2.2], top: [1.5, 1.2, 2.2], snow: [0.62, 0.45, 0.56], around: 0.42 }],
  night: ['Floodlight', { sun: ['#fff3d6', 4.6, 1.7, 4, 1.5], rim: ['#6fb1ff', 4.4, -2.8, 2.4, -2.2], glow: ['#7fd0ff', 2.6, 2.8, 2, -2.6], sky: [0.03, 0.05, 0.11], key: [6, 5.6, 4.6], side: [0.5, 1, 2.2], top: [0.8, 1, 1.6], snow: [0.2, 0.25, 0.36], around: 0.42 }],
}
const ROOMS = {
  outfit: ['Outfit', { sets: ['Ready-made', { at: 0.5, zoom: 1, yaw: 0.45 }], ...Object.fromEntries(Object.entries(PLACES).map(([k, p]) => [k, [p[0], p[3]]])), under: ['Underlayers', { at: 0.5, zoom: 1.05, yaw: 0.45 }] }],
  body: ['Body', { figure: ['Figure', { at: 0.5, zoom: 1.05, yaw: 0.45 }], complexion: ['Skin', { at: 0.86, zoom: 3.6, yaw: 0.5 }], ...Object.fromEntries(Object.entries(AREAS).map(([k, a]) => [k, [a[0], a[2] || { at: 0.5, zoom: 1.05, yaw: 0.45 }]])) }],
  face: ['Face', { faces: ['Type', { at: 0.93, zoom: 5.4, yaw: 0.35 }], looks: ['Hair and colours', { at: 0.9, zoom: 4.4, yaw: 0.5 }], ...Object.fromEntries(Object.keys(FEATURES).map((k) => [k, [k, { at: 0.93, zoom: k === 'Shape' ? 5.4 : 6.4, yaw: k === 'Ears' ? 1.2 : 0.3 }]])) }],
}

/** How the body in the changing room is dressed underneath. */
export const under = ({ face, kit }) => {
  const skin = { skin: face.skin, eyes: face.eyes, lips: face.lips || null, brows: face.brows, stubble: face.stubble, ...Object.fromEntries(Object.keys(COMPLEXION).map((k) => [k, face[k]])), hair: { colour: face.hair, style: face.style || null } }
  const is = (k) => meant(kit, k), stuff = { weave: STUFF[kit.baseCloth].weave, print: kit.basePrint, ink: kit.baseInk, printSize: is('basePrintSize'), texture: is('baseWeave'), softness: is('baseSoft'), stretch: is('baseGive'), shine: is('baseShine') }, base = thermals(kit)
  if (kit.under === 'suit') return { ...skin, ...stuff, underwear: kit.base, style: 'bodysuit', trim: kit.baseTrim, trimWidth: is('suitEdge'), nippleProjection: 0, ...Object.fromEntries(['suitNeck', 'suitBack', 'suitWide', 'suitLeg', 'suitFront', 'suitSeat'].map((k) => [k, is(k)])) }
  return kit.under === 'swim'
    ? { ...skin, ...stuff, underwear: kit.base, style: 'bikini', back: kit.swimBack === 'full' ? 1 : 0, trim: kit.baseTrim, trimWidth: is('swimEdge'), topSize: is('swimTop'), bottomSize: is('swimLow'), lining: is('swimLining'), tightness: is('swimHold'), ties: kit.hipTies, backTies: kit.backTies, bow: is('swimBow'), nippleProjection: 0 }
    : { ...skin, underwear: false, nippleProjection: 0, top: { ...stuff, colour: kit.base, sleeve: base.sleeve, hem: (0.5 - (base.hem - 0.875) / 0.445) / 0.42 }, bottom: { ...stuff, colour: kit.leggings, leg: base.leg } }
}
const person = (kit, look) => kit.create({ ...DEFAULTS, ...look.body, clothes: under(look) })

// What every body is made from. It is downloaded ahead, see `early`, and stays for the next visit unless its memory is needed.
let data = null, stock = null
/** Downloads the body, so that the room opens sooner later on. */
export const early = () => (data ??= fetch(new URL('./body/body.bin', import.meta.url)).then((r) => {
  if (!r.ok) throw new Error(`The body did not load: ${r.status}`)
  return r.arrayBuffer()
}))
async function loadBodies() {
  const old = stock?.deref()
  if (old) return old
  try {
    const kit = await readBodies(await early())
    stock = new WeakRef(kit)
    return kit
  } finally {
    data = null // it is used up, or has to be tried again
  }
}

// The skier for the mountain, and the same one with less on: see `layers`.
const packed = (body, look) => ({ ...skier(body, look), less: layers(look.kit).map(([name, kit]) => ({ name, kit, made: skier(body, { ...look, kit }) })) })
/** The skier for the mountain, without opening the room. */
export async function make(look) {
  const body = person(await loadBodies(), look), made = packed(body, look)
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
  let look = tidy(from) || start(name), part = 'outfit', place = 'sets', colour = {}, over = false
  const open = new Set() // the places that show all there is: see UNUSUAL in look.js
  const body = person(kit, look), canvas = $('stage')

  const still = matchMedia('(prefers-reduced-motion: reduce)')

  // ---- The picture ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.toneMapping = T.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 0.1, 40), sun = new T.DirectionalLight(), rim = new T.DirectionalLight(), glow = new T.DirectionalLight()
  // The light: a low sun from one side, and from behind the light that the snow throws back, so that everything has a bright side,
  // a dark side and an edge. What comes from all around is only as much as the shadows need.
  const maker = new T.PMREMGenerator(renderer), box = new T.BoxGeometry()
  const light = (name) => {
    const [, l] = LIGHTS[name], sky = new T.Scene(), mats = [], lamp = (size, at, light) => {
      const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(...light) }))
      mats.push(m.material)
      m.scale.set(...size)
      m.position.set(...at)
      sky.add(m)
    }
    sky.background = new T.Color(...l.sky)
    lamp([0.2, 4, 3], [6, 2.5, 2.5], l.key)
    lamp([0.2, 5, 2], [-6, 2, -2], l.side)
    lamp([5, 0.2, 4], [0, 6, -1], l.top)
    lamp([20, 0.2, 20], [0, -3, 0], l.snow)
    // Mountains all around, which show in lenses.
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * 2 * PI, high = 1.4 + 1.1 * Math.sin(i * 2.3) + 0.8 * Math.sin(i * 5.1 + 1), white = 0.75 + 0.25 * Math.sin(i * 3.7)
      lamp([1.5, 1.5, 0.1], [Math.sin(a) * 9, high - 1.6, Math.cos(a) * 9], l.snow.map((v, c) => v * white * 0.7 + l.sky[c] * 0.3))
      const m = sky.children.at(-1)
      m.rotation.set(0, a, PI / 4, 'YXZ')
      m.scale.set(2.6, 2.6, 0.1)
    }
    scene.environment?.dispose()
    scene.environment = maker.fromScene(sky, 0.02).texture
    scene.environmentIntensity = l.around
    for (const [lamp, [colour, much, ...at]] of [[sun, l.sun], [rim, l.rim], [glow, l.glow]]) lamp.color.set(colour), (lamp.intensity = much), lamp.position.set(...at)
    room.dataset.light = name
    mats.forEach((m) => m.dispose())
  }
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 2.5
  sun.shadow.normalBias = 0.012
  Object.assign(sun.shadow.camera, { near: 0.5, far: 9, left: -1.6, right: 1.6, top: 1.7, bottom: -1.5 })
  sun.target.position.set(0, 0.9, 0)
  const floor = new T.Mesh(new T.CircleGeometry(4, 48).rotateX(-PI / 2), new T.ShadowMaterial({ color: '#1d4f86', opacity: 0.34 }))
  floor.receiveShadow = true
  scene.add(sun, sun.target, rim, glow, floor, body)
  const cloth = new T.SkinnedMesh(new T.BufferGeometry(), suitMaterials()), dye = cloth.material[0].userData.dye
  cloth.frustumCulled = false
  cloth.castShadow = cloth.receiveShadow = true
  cloth.bind(body.skeleton, new T.Matrix4())
  body.add(cloth)
  body.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true))
  body.play('idle', { fade: 0 })

  // ---- Dressing ----
  const shown = () => (part === 'body' || place === 'under' ? null : part === 'face' ? { ...look.kit, ...BARE } : look.kit)
  const beneath = () => under({ ...look, kit: measured(body, look.kit) })
  let worn = '', hang = null
  // What is worn over the body is drawn over it.
  const depth = depths()
  receding(body.mesh.material, depth)
  let loose = null // what moves the other clothes
  cloth.customDepthMaterial = suitShadow(cloth.material[0].userData.uniforms)
  const skirt = new T.Mesh(new T.BufferGeometry(), cloth.material[0])
  skirt.frustumCulled = false
  skirt.castShadow = skirt.receiveShadow = true
  body.add(skirt)
  // So do the ends of a scarf.
  const scarf = new T.Mesh(new T.BufferGeometry(), cloth.material[0])
  scarf.frustumCulled = scarf.visible = false
  scarf.castShadow = scarf.receiveShadow = true
  body.add(scarf)
  let ends = null
  light('day')
  const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2 }), stance = new Stance(body, frame)
  scene.add(stance.poles)
  let up = 0
  const plank = () => place === 'skis' || stance.skiing
  function dress() {
    const k = measured(body, shown()), skis = plank(), now = JSON.stringify([k, skis, stance.skiing])
    if (now === worn) return
    worn = now
    cloth.geometry.dispose()
    cloth.visible = !!k
    if (k) {
      // While skiing the poles are held in another way: see stance.js.
      cloth.geometry = sew(body, k, (name) => (name === 'skis' ? skis : name === 'poles' ? skis && !stance.skiing : true))
      loose?.dispose()
      const { net, taut } = cloth.geometry.userData
      loose = net.n || taut ? new Worn(net, body, cloth.material[0].userData.uniforms, taut) : null
      dye(k)
      if (stance.skiing) stance.hold(sticks(body, k), metal)
    }
    // The skirt really hangs.
    const old = hang
    hang = k && hangs(k) ? new Hang(body, k, waistline(k), old, padding(body, k)) : null
    if (hang) skirt.geometry = hang.geometry
    skirt.visible = !!hang
    ends = k?.neck === 'scarf' && cloth.geometry.index.count ? wrap(body, cloth.geometry) : null
    scarf.visible = !!ends
    scarf.geometry.dispose()
    if (ends) scarf.geometry = scarfGeometry(ends)
    old?.dispose()
    tuck(body, k)
    depth.uFar.value = k ? 0.034 : 0
    depth.uNeck.value = body.joints[body.kit.boneAt.Neck].y - 0.02
    depth.uHand.value.copy(body.joints[body.kit.boneAt.LeftHand])
    for (const m of [body.clothes, ...(body.cords || [])]) if (m?.material && !m.material.userData.recedes) (m.material.userData.recedes = true), receding(m.material, depth, 0.95)
    up = k ? standing(body).up + (skis ? 0.02 : 0) : 0
    stance.straight = Boolean(k && skis)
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
    stance.fit()
    changed()
    // How short thermals can be depends on the body.
    if (look.kit.baseLong < 0) body.wear(beneath(), { quick: true })
    dress()
    show()
  }
  const undress = () => {
    body.wear(beneath())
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
    body.wear(beneath(), { quick: true })
    settle()
  }
  const undo = () => {
    const last = past.pop()
    $('undo').disabled = !past.length
    if (last) all(JSON.parse(last)), build()
  }

  // ---- The controls ----
  const panel = $('panel'), bar = scrollBar(panel, $('bar')), press = (text, on, act, more = {}) => {
    const b = el('button', { type: 'button', ...more, onclick: () => (click(), act()) })
    if (text) b.append(text)
    b.setAttribute('aria-pressed', on)
    return b
  }
  let fields = []
  // A colour shows up only on something that is worn.
  const WORN = { topInk: 'cut', legInk: 'fit', jacket: 'cut', panel: 'cut', trim: 'cut', trousers: 'fit', stripe: 'fit', warmers: 'calves', sock: 'socks', hoops: 'socks', straps: 'socks', beltInk: 'socks', helmet: 'head', band: 'head', goggles: 'eyewear', scarf: 'neck', glove: 'hands', pack: 'back' }
  const dyed = (n) => look.kit[WORN[n]] !== 'none' && !(n === 'panel' && look.kit.pattern === 'plain') && !(n === 'topInk' && look.kit.topPrint === 'plain') && !(n === 'legInk' && look.kit.legPrint === 'plain') && !(n === 'stripe' && look.kit.legs === 'plain') && !(n === 'hoops' && look.kit.socks === 'plain') && !(n === 'straps' && !strapped(look.kit)) && !(n === 'beltInk' && !(strapped(look.kit) && /pointed|arched|scallop|alpine/.test(look.kit.beltCut))) && !(/^(warmers|sock|hoops)$/.test(n) && !offers('socks', look.kit))
  const title = (text, ...more) => el('h3', {}, text, ...more)
  const BASE = ['under', 'sleeves', 'tights', 'baseCloth', 'basePrint', 'swimBack', 'hipTies', 'backTies'] // choices that the body wears itself
  const choose = (k) => {
    const [name, list] = CHOICES[k], row = el('div', { className: 'things', role: 'group', ariaLabel: name })
    for (const [n, text] of Object.entries(list)) {
      if (!offers(k, look.kit, n) || (!open.has(place) && unusual(k, n))) continue
      const b = press('', look.kit[k] === n, () => {
        remember()
        look.kit[k] = n
        // Straps are for socks that go over the knee.
        if (k === 'sockHold' && n === 'straps' && !strapped(look.kit)) look.kit.sockHigh = 0.7
        BASE.includes(k) ? undress() : dress()
        build()
      })
      b.innerHTML = sketch(k, n, look.kit)
      b.append(el('span', { textContent: text }))
      row.append(b)
    }
    // One thing alone is no choice.
    return row.children.length > 1 ? [title(name), row] : []
  }
  // A belt that other clothes cover can be chosen too, and shown with one tap.
  const hidden = () => [
    el('p', { className: 'fine', textContent: 'Your clothes cover the belt.' }),
    el('div', { className: 'row' }, press('Wear leggings and a short top', false, () => (remember(), Object.assign(look.kit, bareBelt(look.kit)), dress(), build()), { className: 'plain' })),
  ]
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
    // A finger that scrolls lands on sliders all the time. So with touch a slider only moves along with a finger that goes sideways,
    // by as much as the finger, wherever in its row that is. See `.slide input` in style.css, which takes the finger off the slider itself.
    let grip = null
    return el('label', {
      className: 'slide',
      onpointerdown: (e) => (grip = e.pointerType === 'touch' && e.target !== input ? { x: e.clientX, y: e.clientY, at: null } : null),
      onpointermove(e) {
        if (!grip) return
        const dx = e.clientX - grip.x
        if (grip.at === null) {
          if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - grip.y)) return
          remember()
          grip = { x: e.clientX, y: e.clientY, at: +input.value }
          e.currentTarget.setPointerCapture(e.pointerId)
          return
        }
        const was = input.value
        input.value = grip.at + (dx / (input.getBoundingClientRect().width - 26)) * (most - least)
        if (input.value !== was) input.oninput()
      },
      onpointerup: () => (grip = null), onpointercancel: () => (grip = null),
    }, el('b', { textContent: label }), out, input, ...(ends ? [el('small', { textContent: ends[0] }), el('small', { textContent: ends[1] })] : []))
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
  // How a piece is cut, and what its cloth is like. Sheen and lenses are only painted; for the rest it is sewn again.
  let needle = 0
  const amounts = (list) => Object.entries(list).filter(([k]) => offers(k, look.kit)).map(([k, l]) => {
    const base = l.length > 3, some = !open.has(place) && UNUSUAL[place]?.[k], [least, most, low, high] = some || [-1, 1, ...l.slice(-2)]
    return slider(l[0], [least, most, 0.05], () => look.kit[k], (v) => {
      look.kit[k] = v
      show()
      clearTimeout(needle)
      if (/^lens|(Shine|PrintSize)$/.test(k) && !base && !needle) {
        dye(measured(body, look.kit))
        worn = JSON.stringify([shown(), plank(), stance.skiing])
      } else needle = setTimeout(stitch, base ? 60 : 130, base)
    }, [low, high], (v) => (v ? `${v > 0 ? '+' : ''}${Math.round(v * 100)}` : 'Usual'))
  })
  const stitch = (base) => {
    clearTimeout(needle)
    needle = 0
    if (over) return
    base ? undress() : dress()
  }
  const cuts = (list) => {
    const rows = amounts(list)
    return rows.length ? [el('div', { className: 'cuts' }, ...rows)] : []
  }
  const words = (list) => el('div', { className: 'words', role: 'group' }, ...list)
  // Colours and amounts of the skin and the face.
  const paint = (k) => (c) => ((look.face[k] = c), body.wear(beneath()), tuck(body, measured(body, shown())))
  const shades = (k) => [title(SWATCHES[k][0]), swatches(SWATCHES[k][0], SWATCHES[k][1], look.face[k], paint(k))]
  const shares = (list) => Object.entries(list).map(([k, label]) => slider(label, [0, 1, 0.05], () => look.face[k], (v) => ((look.face[k] = v), body.wear({ [k]: v }, { quick: true }), show()), null, (v) => `${Math.round(v * 100)} %`))
  const pages = {
    sets: () => [
      title('Start with an outfit'),
      el('div', { className: 'sets', role: 'group', ariaLabel: 'Ready-made outfits' }, ...Object.entries(OUTFITS).filter(([n]) => usual(ready(n))).map(([n, o]) => {
        const b = press('', JSON.stringify(ready(n)) === JSON.stringify({ ...look.kit, under: 'thermals' }), () => (remember(), (look.kit = { ...ready(n), under: look.kit.under }), undress(), build()))
        b.innerHTML = outfit(n)
        b.append(el('span', { textContent: o.name }))
        return b
      })),
      el('div', { className: 'row' }, press('Surprise me', false, () => (remember(), (look.kit = { ...surprise(Math.random, [...open]), under: look.kit.under }), undress(), build()), { className: 'plain' }), press('Start over', false, () => (remember(), all(start(name)), build()), { className: 'plain' }), press('Use the simple skier', false, () => (close(), plain()), { className: 'plain' })),
    ],
    under: () => {
      const swim = look.kit.under === 'swim', suit = look.kit.under === 'suit', all = open.has('under') || swim || suit
      return [
        ...(all ? choose('under') : []),
        ...(swim ? [title('Cut'), ...cuts(UNDERLAYER.swim), ...choose('swimBack'), ...choose('hipTies'), ...choose('backTies')] : suit ? [title('Cut'), ...cuts(UNDERLAYER.suit)] : [...choose('sleeves'), ...choose('tights'), ...cuts(UNDERLAYER.thermals)]),
        ...(all ? [...choose('baseCloth'), ...cuts(UNDERLAYER.cloth), ...choose('basePrint'), ...(look.kit.basePrint === 'plain' ? [] : cuts(UNDERLAYER.print))] : []),
        ...dyes('under', { ...(swim || suit ? { base: suit ? 'Bodysuit' : 'Bikini', baseTrim: 'Trim' } : { base: 'Top', leggings: 'Leggings' }), ...(look.kit.basePrint !== 'plain' && { baseInk: 'Pattern' }) }),
        el('p', { className: 'fine', textContent: 'What you wear below everything else. It shows wherever the clothes end.' }),
      ]
    },
    figure: () => [
      title('Start with a figure'),
      ...['female', 'male'].flatMap((s, frame) => [el('p', { className: 'fine', textContent: frame ? 'Masculine' : 'Feminine' }), words(Object.entries(FIGURES[s]).map(([k, [text, set]]) => press(k === 'instagram' ? 'Model' : text, same(figure(frame, set), look.body), () => (remember(), (look.body = figure(frame, set)), settle(), build()))))]),
      ...sliders(FIGURE),
      ...[el('p', { className: 'fine', textContent: 'The other pages change one part of the body at a time.' })],
    ],
    faces: () => [title('Start with a face'), words(Object.values(FACES).map(([text, set]) => {
      const others = Object.fromEntries(Object.entries(look.body).filter(([k]) => !FACE_SETTINGS.includes(k)))
      return press(text, same({ ...others, ...set }, look.body), () => (remember(), (look.body = { ...others, ...set }), settle(), build()))
    })), el('p', { className: 'fine', textContent: 'Then change the eyes, nose, mouth and the rest one by one.' })],
    looks: () => [
      title('Hair'), words(Object.entries({ '': 'Usual', ...HAIR }).map(([k, text]) => press(text, look.face.style === k, () => (remember(), paint('style')(k), undress(), build())))),
      ...['hair', 'eyes', 'lips'].flatMap(shades),
      title('Details'), ...shares(AMOUNTS),
    ],
    complexion: () => [...shades('skin'), title('Texture'), ...shares(COMPLEXION)],
  }
  for (const [k, [, choices, colours, , cut]] of Object.entries(PLACES)) pages[k] = () => {
    const [, shape, , stuff] = TAILORING[cut] || [], bared = open.has('trousers') || open.has('socks')
    return [...choices.flatMap((c, i) => [...(offers(c, look.kit) ? choose(c) : []), ...(c === 'beltCut' && strapped(look.kit) && !belted(look.kit) ? hidden() : []), ...(!cut ? [] : c === (k === 'trousers' ? 'sewnAt' : choices[0]) ? cuts(shape) : c === 'cloth' || c === 'weft' || c === 'calves' || c === 'eyewear' ? cuts(stuff) : PRINT_SIZE[c] && look.kit[c] !== 'plain' ? cuts(PRINT_SIZE[c]) : [])]), ...dyes(k, colours), ...(k === 'socks' && !offers(k, look.kit) ? [el('p', { className: 'fine', textContent: bared ? 'Your trousers cover socks and leg warmers.' : 'Your trousers cover your socks.' }), !bared ? '' : el('div', { className: 'row' }, ...['shorts', 'skirt', 'leggings'].map((fit) => press(`Wear ${fit === 'skirt' ? 'a skirt' : fit}`, false, () => (remember(), (look.kit.fit = fit), dress(), build()), { className: 'plain' })))] : [])]
  }
  for (const [k, [, list]] of Object.entries(AREAS)) pages[k] = () => sliders(list)
  for (const [k, list] of Object.entries(FEATURES)) pages[k] = () => sliders(list)
  const show = () => fields.forEach((f) => f.read())
  // Each part of the outfit has a picture of what is worn there, and the name of it stands large in the sky.
  // [what is drawn, the first of them that is worn, and otherwise this one, faintly]
  const DRAWN = { jacket: [['cut'], 'shell'], trousers: [['fit'], 'loose'], socks: [['socks', 'calves'], 'plain'], head: [['head', 'eyewear', 'neck'], 'helmet'], gear: [['hands', 'back'], 'gloves'], skis: [['planks']], under: [['under']] }
  const picture = (n) => {
    if (n === 'sets') return [outfit(look.kit), true]
    const [list, spare] = DRAWN[n], k = list.find((c) => look.kit[c] !== 'none')
    return k ? [sketch(k, look.kit[k], look.kit), true] : [sketch(list[0], spare, { ...look.kit, sock: '#46627b' }), false]
  }
  const called = () => {
    if (part !== 'outfit') return ''
    if (place === 'sets') return Object.entries(OUTFITS).find(([n]) => JSON.stringify(ready(n)) === JSON.stringify({ ...look.kit, under: 'thermals' }))?.[1].name || 'Your mix'
    const k = DRAWN[place][0].find((c) => look.kit[c] !== 'none')
    return k ? CHOICES[k][1][look.kit[k]] + (k === 'fit' && /loose|slim|fitted/.test(look.kit.fit) ? ' trousers' : k === 'planks' ? ' skis' : '') : ROOMS.outfit[1][place][0]
  }
  function tell() {
    for (const b of $('places').children) if (b.dataset.of) {
      const [now, worn] = picture(b.dataset.of), like = now.replace(/cut\d+/g, '')
      if (b.like !== like) b.firstChild.innerHTML = now, b.firstChild.className = worn ? '' : 'off', b.like = like
    }
    const word = $('word'), text = called()
    if (word.textContent === text) return
    word.textContent = text
    word.classList.remove('in')
    void word.offsetWidth
    word.classList.add('in')
  }
  // What is worn already is no secret, nor is the rest of its place from then on.
  const known = () => daring(look.kit).forEach((p) => open.add(p))
  const usual = (kit) => daring(kit).every((p) => open.has(p))
  function build() {
    const top = panel.scrollTop, rows = [...panel.querySelectorAll('.dyes, .things')].map((e) => e.scrollLeft), at = panel.contains(document.activeElement) ? [...panel.querySelectorAll('button, input')].indexOf(document.activeElement) : -1
    fields = []
    known()
    panel.replaceChildren(...pages[place]())
    // The name of the page stands above it already.
    const first = panel.querySelector('h3')
    if (first === panel.firstChild && first?.textContent === ROOMS[part][1][place][0]) first.remove()
    tell()
    show()
    panel.scrollTop = top
    bar.update()
    panel.querySelectorAll('.dyes, .things').forEach((e, i) => (e.scrollLeft = rows[i] || 0))
    if (at >= 0) panel.querySelectorAll('button, input')[at]?.focus({ preventScroll: true })
  }
  // Five taps on the light, and five on a place, open what is hidden there. The light stays coloured from then on. How long the taps
  // take does not matter: a phone that is busy with the clothes is late with everything.
  const TAPS = 5
  let tapping = '', taps = 0
  const tapped = (what) => {
    taps = what === tapping ? taps + 1 : 1
    tapping = what
    return taps === TAPS
  }
  const visit = (n) => {
    // The buttons stay as they are for whoever is there already. New ones would swallow quick taps.
    if (n !== place) go('outfit', n)
    else panel.scrollTop = 0
    if (!tapped(n) || !$('light').classList.contains('armed') || open.has(n)) return
    open.add(n)
    navigator.vibrate?.(40)
    build()
    $('places').querySelector('[aria-pressed=true]').classList.add('opened')
  }
  // ---- Skiing on the spot ----
  const strike = (name) => {
    stance.pose(name, still.matches)
    dress()
    poses()
  }
  const lit = () => $('light').setAttribute('aria-label', `Light: ${LIGHTS[room.dataset.light][0]}`)
  $('light').onclick = () => {
    const all = Object.keys(LIGHTS)
    click()
    light(all[(all.indexOf(room.dataset.light) + 1) % all.length])
    lit()
    if (tapped('light')) $('light').classList.add('armed'), navigator.vibrate?.(40)
  }
  lit()
  $('light').classList.remove('armed')
  const poses = () => $('poses').replaceChildren(...Object.entries(POSES).map(([n, [text]]) => press(text, n === stance.name, () => strike(n))))
  let view = {}, eye = null
  function go(p, k) {
    if (late) settle()
    if (needle) stitch(place === 'under')
    const moved = p !== part
    part = p
    place = k
    $('rooms').replaceChildren(...Object.entries(ROOMS).map(([n, [text, list]]) => press(text, n === p, () => go(n, Object.keys(list)[0]))))
    $('places').replaceChildren(...Object.entries(ROOMS[p][1]).map(([n, [text]]) => {
      const b = press('', n === k, () => (n === 'under' || n in UNUSUAL ? visit(n) : go(p, n)))
      b.append(el('span', { textContent: text }))
      if (p === 'outfit') b.prepend(el('i')), b.dataset.of = n
      return b
    }))
    const [, look] = ROOMS[p][1][k], on = $('places').querySelector('[aria-pressed=true]')
    // Only as far as it takes, so that the button stays under the finger for the next tap.
    if (moved) $('places').scrollLeft = on.offsetLeft - $('places').clientWidth / 2 + on.clientWidth / 2
    else on.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    view = { at: 0.5, zoom: 1, yaw: 0.45, pitch: 0.04, ...look }
    dress()
    build()
    panel.scrollTop = 0
    bar.update()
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
  // How high the top of the head is now.
  const crown = new T.Vector3(), tallest = () => body.bone.Head.getWorldPosition(crown).y - body.position.y + 0.2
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
    const all = body.tall + 0.16, tan = Math.tan((camera.fov * PI) / 360), broad = plank() ? 1.9 : 0.8
    // The buttons for the poses lie over the lower end of the picture, so it is moved up from there.
    const under = $('poses').getBoundingClientRect().height, free = h / (h - under)
    camera.setViewOffset(w, h, 0, under / 2, w, h)
    const far = Math.max(((all * 1.1) / 2 / tan / eye.zoom) * free, (broad / 2 / tan / camera.aspect / eye.zoom) * (plank() ? 0.82 : 1)), y = eye.at === 0.5 ? all / 2 : body.position.y + eye.at * (body.tall + (tallest() - body.tall) * stance.much)
    // It follows the hips in a turn, but not all the way.
    const { x, z } = body.bone.Hips.position, X = x * stance.much * 0.7, Z = z * stance.much * 0.7
    camera.position.set(X + Math.sin(eye.yaw) * Math.cos(eye.pitch) * far, y + Math.sin(eye.pitch) * far, Z + Math.cos(eye.yaw) * Math.cos(eye.pitch) * far)
    camera.lookAt(X, y, Z)
    camera.updateProjectionMatrix()
    stance.update(still.matches ? 0 : dt, up)
    hang?.follow(still.matches ? 0 : dt, stance.air)
    if (cloth.visible) loose?.follow(still.matches ? 0 : dt, stance.air)
    if (ends) flutter(ends, body, still.matches ? 0 : dt, stance.air), freshen(scarf.geometry)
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
    clearTimeout(needle)
    listen.abort()
    for (const m of stance.poles.children) m.geometry.dispose()
    metal.dispose()
    loose?.dispose()
    cloth.customDepthMaterial.dispose()
    cloth.geometry.dispose()
    cloth.material.forEach((m) => m.dispose())
    body.dispose()
    scene.environment.dispose()
    maker.dispose()
    box.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    // This canvas can't be drawn on any more: the next visit needs a new one.
    canvas.replaceWith(canvas.cloneNode())
    panel.replaceChildren()
    bar.end()
  }
  const finish = () => {
    if (over) return
    if (late) settle()
    if (needle) stitch(place === 'under')
    look = tidy(look)
    let made = null
    try {
      made = packed(body, look)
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
  poses()
  go('outfit', 'sets')
  requestAnimationFrame((t) => loop((last = t)))
  // For the tests: shows what was changed from outside.
  const wear = () => (undress(), build())
  return { finish, go, draw, wear, ready, strike, stance, get up() { return up }, get sewn() { return cloth }, get hang() { return hang }, get loose() { return loose }, get ends() { return ends }, skirt, body, scene, camera, renderer, get look() { return look }, get view() { return view } }
}
