# Alpenlauf Gameplay Audit — Baseline

**Date:** 2026-12-29 (simulated)
**Base:** ilyadusole/alpenlauf @ upstream HEAD (jonsole/alpenlauf 98b213f+)
**Agent:** Gameplay Audit (ses_d2c21c9f0ffeW7A6c7EOSFXCrY)

---

## Core Systems — Verified Complete

| System | Key Files | Status |
|--------|-----------|--------|
| **Ski Physics (sim.js)** | Fixed 120Hz step, 6 snow types (corduroy/powder/ice/mogul/crust/slush), edge control, slip angle, jump pop, air control, landing impact, rail catch | ✅ Complete |
| **Input** | WASD/arrows + gamepad + touch unified → steer/tuck/brake/jump/sharp | ✅ Complete |
| **World** | 4 peaks, 12 runs, 7 forest trails, 9 lifts, dynamic snow surface priority | ✅ Complete |
| **Lifts** | 3 gondolas (8-seat), 4 chairlifts (4-6 seat), 2 button lifts — carrier physics shared with sim | ✅ Complete |
| **Character Body** | 28-bone skeleton, procedural anim, cloth (scarf/coat), fat jiggle, IK, seated variant for lifts | ✅ Complete |
| **Wardrobe** | 6 outfits, material variations, body morph targets | ✅ Complete |
| **Run Progress** | Bells, trails, links (combo chains), score, best times, persistence | ✅ Complete |
| **Save/Load** | localStorage schema with version migration (FRESH schema) | ✅ Complete |
| **Adaptive Quality** | Pace/Meter — dynamic resolution scaling, 60/30fps frame pacing | ✅ Complete |
| **Audio** | SkiSound — wind/skid layers, snow-type audio, Doppler | ✅ Complete |
| **Race Mode** | Passage — gate timing, ghost replay, 16 gates on one course | ✅ Complete |
| **Legacy Ref** | classic/ski.js, classic/course.js, classic/mountain.js, classic/game.js | Reference |

---

## Critical Gaps (HIGH Priority)

### 1. Accessibility — **None Implemented**
- ❌ No colorblind mode (snow/ice/UI colors)
- ❌ No motion sickness reduction (FOV slider, horizon lock, vignette)
- ❌ No difficulty sliders (grip multiplier, fall threshold, speed cap)
- ❌ No screen reader support for UI
- ❌ No remappable controls beyond current bindings

### 2. Lift Boarding/Alighting — **Zero Player Feedback**
- ❌ No queue UI at lift stations
- ❌ No "press E to board" prompt
- ❌ No visual indicator of next carrier arrival time
- ❌ No boarding animation transition (standing → seated)
- ❌ No alighting animation (seated → standing with momentum)

### 3. Trail System (7 Forest Trails) — **No Progression Tracking**
- ❌ `trails[]` in save but no completion rewards
- ❌ No trail map markers on world map
- ❌ No trail difficulty rating (green/blue/red/black)
- ❌ No trail-specific challenges or collectibles

---

## Significant Gaps (MEDIUM Priority)

### 4. Race Mode — **Single Course Only**
- Only 1 course (16 gates) has race mode
- No time trials on other 11 runs
- No ghost replay for free skiing
- No leaderboard structure (local or remote)

### 5. Trick System — **Discoverable Only, No Tutorial**
- Trick scoring exists (rails, air combos)
- No trick list/encyclopedia in UI
- No tutorial for rail/air tricks
- Players discover combos by accident

### 6. Body System — **Purely Visual, No Gameplay Effect**
- Cloth (scarf/coat tails) — no drag effect
- Fat jiggle — no momentum/impact effect
- No clothing catching on branches/brush
- Wardrobe/outfits — no stats (warmth, aerodynamics, durability), no unlock progression

### 7. Snow Conditions — **6 Types But No Forecast UI**
- 6 snow types with distinct physics params
- Conditions change silently — no weather forecast UI
- Players can't plan for ice/powder/slush
- No visual indicator of current snow type on HUD

### 8. Village (Lauftal) — **Visual Only**
- No NPCs, shops, mission givers
- No lodge to rest/save (save is menu-only)
- No fast-travel map at village
- No social features (other skiers are crowd only)

---

## Minor Gaps (LOW Priority)

### 9. Signage — **Minimal**
- Sign system exists (classic/mountain.js) but unused in dist/
- No run names on piste signs
- No difficulty markers on piste edges
- No direction arrows at 6 crossings

### 10. Traverses/Crossings — **No Gameplay Goals**
- 9 traverses/crossings connect runs
- No "link X runs in one descent" challenges
- No traverse-specific rewards

### 11. Terrain Park — **Park Lift Serves Run 12 Only**
- No dedicated park features (jumps, rails, halfpipe) in resort.json
- Button lift (Zwergerllift) goes to run 12 but no park content

### 12. Audio — **No Spatial Audio**
- Wind/skid only
- No spatial audio for lifts, trees, other skiers, avalanches
- No ambient village sounds

---

## Architecture & Data Issues

| Issue | Location | Risk |
|-------|----------|------|
| Physics duplication | sim.js + classic/ski.js | Drift risk, consolidate to single source |
| Lift physics disconnect | lift-lines.js shared but carrierAt/loopPoint unused by sim | Boarding physics not unified |
| Seated skier transition | people.js seatedSkier only for lifts, no stand↔sit anim | Visual pop on board/alight |
| resort.json monolith | Single 69KB line | Hard to diff, consider split files (runs, lifts, trails, peaks) |

---

## Acceptance Criteria for "Gameplay Complete"

### P0 — Accessibility & Onboarding (Blocker for Release)
- [ ] Colorblind mode (3 palettes)
- [ ] Motion sickness: FOV slider (60-100°), horizon lock toggle, vignette intensity
- [ ] Difficulty: grip multiplier (0.5-2.0), fall threshold (5-30 m/s), speed cap (10-60 m/s)
- [ ] Remappable controls (keyboard/gamepad/touch)
- [ ] Lift queue UI + boarding prompt + carrier ETA indicator
- [ ] Boarding/alighting animation transitions

### P1 — Trail & Race Depth
- [ ] Trail completion rewards + map markers + difficulty ratings
- [ ] Time trials on all 12 runs + ghost replay + local leaderboard
- [ ] Trick encyclopedia + tutorial mode

### P2 — Body & Snow Gameplay Integration
- [ ] Cloth drag / fat momentum effects
- [ ] Wardrobe stats + unlock progression
- [ ] Weather forecast UI + snow type HUD indicator

### P3 — Village & Social
- [ ] NPCs + lodge save point + fast-travel map
- [ ] Spatial audio for lifts/trees/crowd

### P4 — Polish
- [ ] Piste signage (names, difficulty, direction at crossings)
- [ ] Traverse link challenges
- [ ] Terrain park features on run 12

---

## Files to Create / Update

1. `GAME_RUNDOWN.md` — this document
2. `dist/src/input.js` — add remappable controls, accessibility settings
3. `dist/src/lifts.js` — add queue UI, boarding prompts, carrier ETA, anim transitions
4. `dist/src/run-progress.js` — add trail rewards, map markers, difficulty ratings
5. `dist/src/passage.js` — add time trials for all runs, ghost replay, leaderboard
6. `dist/src/people.js` — add cloth drag, fat momentum, trick tutorial hooks
6. `dist/src/wardrobe.js` — add outfit stats, unlock progression
7. `dist/src/world.js` — add weather forecast, snow type HUD
8. `dist/src/main.js` — add village NPCs, lodge, fast-travel, spatial audio init
9. `dist/src/save.js` — extend schema for accessibility settings, trick progress
10. `dist/src/ski-sound.js` — add spatial audio sources
11. `resort.json` — split into runs.json, lifts.json, trails.json, peaks.json