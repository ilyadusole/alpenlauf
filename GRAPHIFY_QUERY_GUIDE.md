# Graphify Query Guide for Alpenlauf

This document explains how to query the Graphify code graph for the Alpenlauf skiing game.

## Available Graphs

| Graph | Location | Description |
|-------|----------|-------------|
| **Full** | `graphify-out/` | Complete code graph including vendored Three.js (3,159 nodes, 6,454 links) |
| **Core** | `graphify-core/` | Architecture graph, game code only — `dist/vendor/` excluded (757 nodes, 2,023 links) |
| **Planning** | `.planning/graphs/` | Copy of full graph for GSD graphify skill |

Each graph contains:
- `graph.json` — Machine-readable graph (nodes, links, communities)
- `graph.html` — Interactive visualization (open in browser)
- `GRAPH_REPORT.md` — Summary with commit hash for freshness checking

---

## MCP Tools (via OpenCode Graphify Integration)

Once the Graphify MCP server is configured in `opencode.json`, these tools are available:

### `graphify_find`
Find symbols by name, type, or file.

```json
{
  "query": "sim",
  "graph": "core",
  "limit": 20
}
```

**Examples:**
- Find all functions containing "physics": `graphify_find({ "query": "physics", "graph": "core" })`
- Find the `Sim` class: `graphify_find({ "query": "class Sim", "graph": "core" })`
- Find all exports in `dist/src/sim.js`: `graphify_find({ "query": "dist/src/sim.js", "graph": "core" })`

---

### `graphify_callers`
Find all callers of a specific symbol (function, method, class).

```json
{
  "symbol": "Sim.step",
  "graph": "core",
  "depth": 2
}
```

**Examples:**
- Who calls `Sim.step()`? `graphify_callers({ "symbol": "Sim.step", "graph": "core" })`
- Who calls `Terrain.heightAt()`? `graphify_callers({ "symbol": "Terrain.heightAt", "graph": "core" })`
- Transitive callers of `Save.load()` (2 levels): `graphify_callers({ "symbol": "Save.load", "graph": "core", "depth": 2 })`

---

### `graphify_impact`
Analyze change impact — what would be affected if a symbol/file changes.

```json
{
  "target": "dist/src/sim.js",
  "graph": "core",
  "include_tests": true
}
```

**Examples:**
- Impact of changing `dist/src/sim.js`: `graphify_impact({ "target": "dist/src/sim.js", "graph": "core" })`
- Impact of changing `Terrain` class: `graphify_impact({ "target": "Terrain", "graph": "core" })`
- Impact including test files: `graphify_impact({ "target": "dist/src/save.js", "graph": "core", "include_tests": true })`

---

### `graphify_tests_for`
Find tests related to a symbol or file.

```json
{
  "target": "dist/src/save.js",
  "graph": "core"
}
```

**Examples:**
- Tests for `Save` module: `graphify_tests_for({ "target": "dist/src/save.js", "graph": "core" })`
- Tests for `Sim` class: `graphify_tests_for({ "target": "Sim", "graph": "core" })`
- Tests for `tracks` module: `graphify_tests_for({ "target": "dist/src/tracks.js", "graph": "core" })`

---

### `graphify_file_neighbors`
Find files that import/are imported by a given file (dependency neighbors).

```json
{
  "file": "dist/src/main.js",
  "graph": "core",
  "direction": "both"
}
```

**Examples:**
- What does `main.js` import? `graphify_file_neighbors({ "file": "dist/src/main.js", "graph": "core", "direction": "imports" })`
- What imports `sim.js`? `graphify_file_neighbors({ "file": "dist/src/sim.js", "graph": "core", "direction": "imported_by" })`
- Full dependency neighborhood: `graphify_file_neighbors({ "file": "dist/src/terrain.js", "graph": "core", "direction": "both" })`

---

## CLI Usage (Local Machine)

If you have `graphifyy` installed locally:

```bash
# Install
python3 -m venv /tmp/gvenv && /tmp/gvenv/bin/pip install -q graphifyy

# Patch to include dist/ (one-time)
DETECT_PY=$(/tmp/gvenv/bin/python -c "import graphify.detect, os; print(os.path.dirname(graphify.detect.__file__))")/detect.py
sed -i 's/"dist",//' "$DETECT_PY"

# Query the existing graph (no re-extraction needed)
/tmp/gvenv/bin/graphify query graphify-core --find "Sim"
/tmp/gvenv/bin/graphify query graphify-core --callers "Sim.step"
/tmp/gvenv/bin/graphify query graphify-core --impact "dist/src/sim.js"
/tmp/gvenv/bin/graphify query graphify-core --tests "dist/src/save.js"
/tmp/gvenv/bin/graphify query graphify-core --neighbors "dist/src/main.js"

# Rebuild graphs
node scripts/update-graph.mjs --run
```

---

## Common Query Patterns for Alpenlauf

### Understanding the Simulation Loop
```bash
graphify_find({ "query": "Sim", "graph": "core" })
graphify_callers({ "symbol": "Sim.step", "graph": "core" })
graphify_file_neighbors({ "file": "dist/src/sim.js", "graph": "core" })
```

### Terrain & Physics
```bash
graphify_find({ "query": "Terrain", "graph": "core" })
graphify_callers({ "symbol": "Terrain.heightAt", "graph": "core" })
graphify_impact({ "target": "dist/src/terrain.js", "graph": "core" })
```

### Save/Load System
```bash
graphify_tests_for({ "target": "dist/src/save.js", "graph": "core" })
graphify_callers({ "symbol": "Save.load", "graph": "core" })
```

### Rendering Pipeline
```bash
graphify_find({ "query": "Graphics", "graph": "core" })
graphify_file_neighbors({ "file": "dist/src/graphics.js", "graph": "core", "direction": "both" })
graphify_callers({ "symbol": "Graphics.render", "graph": "core" })
```

### Input & Controls
```bash
graphify_find({ "query": "Input", "graph": "core" })
graphify_callers({ "symbol": "Input.poll", "graph": "core" })
```

### Lift System
```bash
graphify_find({ "query": "Lift", "graph": "core" })
graphify_file_neighbors({ "file": "dist/src/lifts.js", "graph": "core" })
```

---

## Graph Freshness

Check `GRAPH_REPORT.md` in any graph folder for the "built from commit" line. Compare with `git rev-parse HEAD`.

If stale, regenerate:
```bash
node scripts/update-graph.mjs --run
# Commit the updated graph files separately
```

---

## Connecting to Graphify Cloud

For automatic indexing on push:

1. Go to https://app.graphify.com
2. Connect repository `ilyadusole/alpenlauf`
3. Graphs will auto-update on push to main (results reflect last indexed commit)

The GitHub Action in `.github/workflows/graphify.yml` also handles this if cloud connection isn't used.