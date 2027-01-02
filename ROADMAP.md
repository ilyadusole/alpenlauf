# Alpenlauf Development Roadmap

**Generated:** 2026-12-29 (Coordinator Agent)
**Base:** ilyadusole/alpenlauf @ upstream HEAD (jonsole/alpenlauf 98b213f+)
**Status:** Phase 0 complete (fork sync, Graphify integration)

---

## Phase 0: Foundation ✅ COMPLETE

| Task | Owner | Status | Acceptance |
|------|-------|--------|------------|
| Fork sync to upstream | User | ✅ Done | ilyadusole/alpenlauf == jonsole/alpenlauf |
| Graphify integration | Graphify Agent | ✅ Done | .graphify.yml, .graphifyignore, workflow, query guide pushed |
| Coordinator synthesis | Coordinator | ✅ Done | COORDINATOR_LOG.md, ROADMAP.md created |

---

## Phase 1: Baseline Audits (P0 — Blocking)

| Task | Owner | Status | Dependencies | Acceptance |
|------|-------|--------|--------------|------------|
| Re-run graphics/LOD/resource audit | Audit Agent | 🔄 Running | Fork sync | AUDIT_GRAPHICS.md, AUDIT_LOD.md, AUDIT_RESOURCES.md |
| Gameplay baseline audit | Gameplay Agent | 🔄 Running | Fork sync | GAME_RUNDOWN.md (physics, progression, world, lifts, body) |

**Gate:** Phase 2 cannot start until both audits complete.

---

## Phase 2: Critical Fixes — Wave 1 (P0 — Resource Leaks & Crashes)

| ID | Task | Files | Owner | Acceptance |
|----|------|-------|-------|------------|
| R-01 | Add webglcontextlost/ context-restored handlers | dist/src/main.js, dist/index.html | Optimization | No crash on tab background/foreground; session restores |
| R-02 | Fix shaft.dispose() leak (only 3 dispose() calls in game) | dist/src/shaft.js | Optimization | Zero geometry/texture growth over 10 min run |
| R-03 | Debounce resize handler; resize only render targets | dist/src/main.js, dist/src/graphics.js | Optimization | No render-target leak on rapid resize; <5ms overhead |

**Tests:** meter.mjs, settle.mjs, perf-probe.mjs must pass after each.

---

## Phase 3: Render & Texture Optimization — Waves 2-3 (P1 — Frame Budget)

| ID | Task | Files | Owner | Acceptance |
|----|------|-------|-------|------------|
| R-04 | Remove MSAA on Low tier; remove dig-map render target | dist/src/graphics.js, dist/src/main.js | Optimization | Low tier: 0 MSAA samples, no dig-map RT |
| R-05 | Tier-aware terrain texture resolution (256→512→1024) | dist/src/terrain.js, dist/src/graphics.js | Optimization | Low: 256px, Med: 512px, High: 1024px; no visual pop |
| R-06 | Shrink sign atlas (1024→512 on Low/Med) | dist/src/props.js | Optimization | Sign atlas 512px on Low/Med; readable at 3m |
| R-07 | Merge bell meshes (instanced) | dist/src/props.js, dist/src/main.js | Optimization | Bell draw calls: 200+ → 1 (instanced) |
| R-08 | Indexed box geometry for far-ring chunks | dist/src/chunks.js, dist/src/terrain.js | Optimization | Far-ring geometry: 41 parts → 1 shared BufferGeometry |

**Tests:** graphics.mjs, cull.mjs, chunks.mjs, perf-probe.mjs must pass.

---

## Phase 4: Upload & CPU Optimization — Waves 4-5 (P1 — Frame Time)

| ID | Task | Files | Owner | Acceptance |
|----|------|-------|-------|------------|
| R-09 | Conditional uniform/uploads (dirty flags) | dist/src/light.js, dist/src/graphics.js, dist/src/terrain.js | Optimization | <5% redundant uploads/frame (measure via meter.mjs) |
| R-10 | CPU allocation cleanup (reuse vectors, temp objects) | dist/src/sim.js, dist/src/terrain.js, dist/src/body/*.js | Optimization | GC pressure <10 MB/min on Low tier |
| R-11 | Audio context throttle on background tabs | dist/src/main.js, dist/src/audio.js | Optimization | AudioContext suspends on visibilitychange |
| R-12 | Cone shadow slot compaction (16k→3k used) | dist/src/light.js, dist/src/lifts.js | Optimization | Shadow buffer 3k slots; no visual regression |
| R-13 | Share terrain grid geometry across parts | dist/src/terrain.js | Optimization | Terrain parts: 41 geometries → 1 shared |
| R-14 | Cap far-ring at 32 chunks (configurable) | dist/src/chunks.js | Optimization | Far-ring chunks ≤ 32; LOD transition smooth |

**Tests:** Full test suite + perf-probe.mjs low/high --check must pass.

---

## Phase 5: Body System & Gameplay Polish (P2 — Feature Complete)

| ID | Task | Files | Owner | Acceptance |
|----|------|-------|-------|------------|
| B-01 | Body system integration test | dist/src/body/*.js, tests/body.mjs (new) | Optimization | Body animates correctly; no console errors |
| B-02 | Cloth/drape physics validation | dist/src/body/cloth.js, dist/src/body/drape.js | Gameplay | Cloth responds to wind/speed; no NaN |
| B-03 | Skier progression curve audit | dist/src/progress.js, dist/src/save.js | Gameplay | 0→max level in ~20 hrs; no dead ends |
| B-04 | Lift queue/boarding UX | dist/src/lifts.js, dist/src/input.js | Gameplay | Board/exit <2s; no stuck states |
| B-05 | Mobile touch controls audit | dist/src/input.js, dist/index.html | Gameplay | Touch steering works; no desktop regression |

---

## Phase 6: Graphify-Enhanced Development (P3 — Ongoing)

| Task | Trigger | Owner | Acceptance |
|------|---------|-------|------------|
| Auto-reindex on push | CI workflow | Graphify Agent | Graphs updated within 5 min of push |
| Impact analysis for PRs | PR opened | Developer | graphify_impact run on changed files |
| Test gap detection | Weekly | Developer | graphify_tests_for finds untested exports |
| Architecture review | Monthly | Developer | graphify_find + callers for major refactors |

---

## Dependencies Graph

```mermaid
graph TD
    P0[Phase 0: Foundation] --> P1[Phase 1: Baseline Audits]
    P1 --> P2[Phase 2: Wave 1 Critical]
    P2 --> P3[Phase 3: Waves 2-3 Render]
    P3 --> P4[Phase 4: Waves 4-5 CPU]
    P1 --> P5[Phase 5: Body/Gameplay]
    P4 --> P5
    P5 --> P6[Phase 6: Graphify Ops]
```

---

## Success Metrics

| Metric | Current (est.) | Target | Measurement |
|--------|----------------|--------|-------------|
| Low tier FPS (390×844, DPR 2, SwiftShader) | ~15 FPS | ≥30 FPS | perf-probe.mjs low --check |
| High tier FPS (desktop) | ~55 FPS | ≥60 FPS | perf-probe.mjs high --check |
| GPU memory (Low tier, 10 min) | ~180 MB | <100 MB | Chrome DevTools |
| Geometry growth/10 min | +200% | <5% | meter.mjs |
| Shader compiles mid-run | ~50 | 0 | meter.mjs |
| Test suite pass rate | 100% | 100% | npm test |
| Graph freshness | N/A | <1 commit | GRAPH_REPORT.md vs HEAD |

---

## Rollback Plan

If any wave regresses gameplay or breaks tests:
1. Revert commit via GitHub UI or `git revert`
2. Graphify auto-reindexes on revert push
3. Re-run full test suite
4. Coordinator re-assesses wave priority
