// The game: loads the mountain, runs the clock, and joins skier, lifts, weather, scores and screens.
import * as T from 'three'
import { loadWorld, bytes, HOME } from './world.js'

const $ = (id) => document.getElementById(id)

// ---- WebGL context loss handling ----
let contextLost = false
let contextRestored = false
let lastResizeTime = 0
const RESIZE_DEBOUNCE_MS = 200

function handleContextLost(e) {
  e.preventDefault()
  contextLost = true
  contextRestored = false
  console.warn('[WebGL] Context lost - will attempt restore')
}

function handleContextRestored() {
  if (contextLost) {
    contextLost = false
    contextRestored = true
    console.log('[WebGL] Context restored - will reinitialize')
  }
}

const canvas = $('view')
canvas.addEventListener('webglcontextlost', handleContextLost)
canvas.addEventListener('webglcontextrestored', handleContextRestored)

// ---- What is kept between visits ----
const KEY = 'lauftal'

// ... (truncated for size test)