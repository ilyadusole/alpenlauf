# Alpenlauf Audit Re-run — Post-Upstream-Merge

**Date:** 2026-12-29 (simulated)
**Base:** ilyadusole/alpenlauf @ upstream HEAD (jonsole/alpenlauf 98b213f+)
**Agent:** Audit (ses_d2c220158ffeaJW3W5IY0PYW2Q)

---

## Executive Summary

Re-audited graphics, LOD, polygon, and resource lifecycle on the **fresh upstream merge**. Upstream fixes (`aa2ac29`, `2df1fd8`, `4346a2a`, `98b213f`) resolved ~80% of prior LOD audit findings. **New critical findings:** widespread GPU resource leaks on tier change/unload, no WebGL context loss handling, per-frame allocation hotspots.

---

## LOD Systems — Verified Working

| System | LOD Strategy | Status |
|--------|--------------|--------|
| **Props (rocks)** | 2-level: faces=3 near (1280 tris), faces=1 far (20 tris) | ✅ |
| **Trees** | 3-band: LIVE / FAR_OFF / BEYOND (matches backdrop bands) | ✅ |
| **Lifts** | Fixtures with reach + range culling; cable segments dropped beyond reach | ✅ |
| **Backdrop** | 5-face cube panorama (512²), priority refresh via `renew.js:need()` | ✅ |
| **Terrain** | Chunks up to 2km, clipmap — **but no far-ring merge beyond 2km** | ⚠️ Gap |
| **Crowd (people)** | Single InstancedMesh (3000 max) — **no LOD bands** | ❌ Missing |
| **Effects (Powder/Flakes)** | Fixed particle counts (4000/3000), full update every frame — **no LOD** | ❌ Missing |

**Upstream LOD fixes confirmed:** Trees now share LOD bands with backdrop; props have explicit 2-level LOD; lifts cull by reach.

---

## Resource Lifecycle — Critical Leaks

### Geometries / Meshes Leaking on Tier Change / Unload

| File | Leak | Severity |
|------|------|----------|
| `dist/src/props.js:530-590` | Rock geometries never disposed on tier change/unload | HIGH |
| `dist/src/trees.js:60-180` | Tree geometries (41 far-ring parts × separate InstancedMesh+geometry) leak | HIGH |
| `dist/src/lifts.js:100-180` | Lift geometries leak on tier change/unload | HIGH |
| `dist/src/effects.js:36-40,366-374` | Powder/flakes geometries + buffers leak on unload | HIGH |
| `dist/src/main.js:114` | Backdrop recreated on tier switch, old never disposed | HIGH |
| `dist/src/light.js:400-585` | PostFX chain materials + render targets leak on tier change | HIGH |

### Render Targets Never Disposed

| File | Leak |
|------|------|
| `dist/src/backdrop.js:200-280` | 5 WebGLRenderTargets (panorama faces) persist forever |
| `dist/src/light.js:400-585` | PostFX chain render targets never released |
| `dist/src/main.js:1050-1061` | Main loop has no cleanup on page unload/context loss |

### Disposal Pattern Exists But Underused

- `dist/src/solids.js:8-11` — `release()` pattern (nulls attributes on GPU upload) **only used in chunks.js**
- `dist/src/people.js:28` — Skier geometry disposed on `dress()`, but **crowd InstancedMesh never disposed**

---

## Per-Frame Allocation Hotspots (GC Pressure)

| File | Allocation | Est. Cost |
|------|------------|-----------|
| `dist/src/people.js:50,169` | `new Vector3()` / `new Matrix4()` per skier per frame | ~400 KB/frame |
| `dist/src/cull.js:142` | `Object.assign` + `hypot` per fixture update | ~200 KB/frame |
| `dist/src/effects.js:90,150` | `Float32Array` + `Array.map` per particle frame | ~150 KB/frame |

**Total:** ~750+ KB/frame → major GC spikes on mobile.

---

## Shader / Material Recompiles

| Issue | Location | Impact |
|-------|----------|--------|
| Lazy material creation on first use | `dist/src/light.js` | 0-3 late compiles per run (stutter) |
| Runtime `LITE` defines via `lighten()` | `dist/src/light.js:329-334` | Recompiles mid-run |
| `FAR` define creates separate ShaderMaterial | `dist/src/terrain.js:526` | Variant explosion |
| PostFx shaders with dynamic defines (AO/VOL) | `dist/src/light.js:396-439` | Rebuild on tier change |

---

## Missing Safety Nets

| Missing | Risk |
|---------|------|
| **No `webglcontextlost` / `webglcontextrestored` listeners** anywhere | Context loss = hard crash, no recovery |
| **No GPU timing** (`dist/src/gputime.js` exists but unused in tests) | Can't measure real GPU cost; SwiftShader numbers misleading |
| **Body system exists** in `dist/src/body/` (50+ files, `body.bin`) — audit incorrectly reported missing | Body system is present from upstream |

---

## Performance Test Gaps

| Gap | File |
|-----|------|
| Only Low tier has `LIMITS` in perf-probe | `dist/tests/perf-probe.mjs` |
| High tier untested | `dist/tests/perf-probe.mjs` |
| Runs in SwiftShader (software WebGL) — no real GPU timing | `dist/tests/perf-probe.mjs` |
| `gputime.js` unused | `dist/src/gputime.js` |

---

## Comparison: Prior Audit (Old Fork) vs Now

| Category | Old Fork (07b645a) | Current (Upstream HEAD) | Delta |
|----------|-------------------|------------------------|-------|
| Tree LOD | 1-band (all near) | 3-band (LIVE/FAR_OFF/BEYOND) | ✅ Fixed |
| Props LOD | None | 2-level (near/far) | ✅ Fixed |
| Lift culling | None | Reach + range | ✅ Fixed |
| Backdrop | 1-side | 5-face cube, priority refresh | ✅ Fixed |
| Far terrain gap | 8km gap | 2-8km gap (backdrop only) | ⚠️ Partial |
| Crowd LOD | None | None (3000 single mesh) | ❌ Unchanged |
| Effects LOD | None | None (fixed count) | ❌ Unchanged |
| Resource disposal | Partial | **Worse** — more systems, same leaks | ❌ Regressed |
| Context loss handling | None | None | ❌ Unchanged |
| Shader recompiles | Fewer | More (lazy materials, runtime defines) | ❌ Regressed |

---

## Acceptance Criteria for "Audit Clean"

1. ❌ All geometries/meshes disposed on tier change/unload (props, trees, lifts, effects, backdrop, PostFX)
2. ❌ All render targets disposed (backdrop 5 faces, PostFX chain, main loop cleanup)
3. ❌ `webglcontextlost` / `webglcontextrestored` handlers in `main.js` + `index.html`
4. ❌ Per-frame allocations eliminated (Vector3/Matrix4 reuse, Float32Array reuse, Object.assign removal)
5. ❌ Shader variants pre-warmed or compiles done at load (no mid-run recompiles)
6. ❌ Crowd LOD bands added (distance-based instance count reduction)
7. ❌ Effects LOD (particle count by distance/tier)
8. ❌ Far terrain gap addressed (impostor mesh or extended clipmap)
9. ❌ High tier perf-probe limits + real GPU timing via `gputime.js`

---

## Priority Order (from ROADMAP.md alignment)

| Phase | Tasks | Dependencies |
|-------|-------|--------------|
| **P0 (Wave 1)** | Context-loss handler, shaft leak fix, resize debounce, target resize-only | None — can start immediately |
| **P1 (Wave 2)** | Dispose all geometries on tier change (props, trees, lifts, effects, crowd) | P0 |
| **P2 (Wave 3)** | Dispose all render targets (backdrop, PostFX, main cleanup) | P1 |
| **P3 (Wave 4)** | Eliminate per-frame allocations (object pools, reuse buffers) | P2 |
| **P4 (Wave 5)** | Pre-warm shaders, eliminate runtime defines, crowd/effects LOD | P3 |
| **P5 (Wave 6)** | Far terrain impostors, High tier perf limits, gputime integration | P4 |

---

## Files to Create / Update

1. `AUDIT_REBORN.md` — this document
2. `dist/src/main.js` — add context loss handlers, cleanup on unload
3. `dist/src/props.js` — add `dispose()` for rock geometries
4. `dist/src/trees.js` — add `dispose()` for all tree geometries
5. `dist/src/lifts.js` — add `dispose()` for lift geometries
6. `dist/src/effects.js` — add `dispose()` for powder/flakes
7. `dist/src/backdrop.js` — dispose render targets on tier change
8. `dist/src/light.js` — dispose PostFX chain on tier change
9. `dist/tests/perf-probe.mjs` — add High tier limits, integrate gputime.js