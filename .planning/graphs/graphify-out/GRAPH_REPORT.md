# Graph Report - graphify-out  (2027-01-02)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 2504 nodes · 6485 edges · 102 communities (89 shown, 13 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 277 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0859fa84`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 61
- Community 62
- Community 63
- Community 64
- Community 65
- Community 66
- Community 67
- Community 68
- Community 69
- Community 70
- Community 71
- Community 72
- Community 73
- Community 74
- Community 75
- Community 76
- Community 77
- Community 78
- Community 79
- Community 80
- Community 81
- Community 82
- Community 83
- Community 84
- Community 85
- Community 86
- Community 87
- Community 88
- Community 89
- Community 90
- Community 91
- Community 92
- Community 93
- Community 94
- Community 95
- Community 96
- Community 97
- Community 98
- Community 99
- Community 100
- Community 101

## God Nodes (most connected - your core abstractions)
1. `clamp()` - 116 edges
2. `hypot()` - 108 edges
3. `mix()` - 88 edges
4. `smooth()` - 77 edges
5. `Body` - 62 edges
6. `design()` - 49 edges
7. `ease()` - 38 edges
8. `World` - 36 edges
9. `mix()` - 36 edges
10. `skier()` - 35 edges

## Surprising Connections (you probably didn't know these)
- `visit()` --calls--> `ready()`  [EXTRACTED]
  tests/browser.mjs → dist/src/look.js
- `farAt()` --calls--> `mix()`  [EXTRACTED]
  tools/build-world.mjs → dist/src/math.js
- `hollow()` --calls--> `hypot()`  [EXTRACTED]
  tools/build-world.mjs → dist/src/math.js
- `resample()` --calls--> `hypot()`  [EXTRACTED]
  tools/build-world.mjs → dist/src/math.js
- `field()` --calls--> `hypot()`  [EXTRACTED]
  tests/run.mjs → dist/src/math.js

## Import Cycles
- 2-file cycle: `dist/src/body/cloth.js -> dist/src/body/cords.js -> dist/src/body/cloth.js`
- 3-file cycle: `dist/src/body/cloth.js -> dist/src/body/hems.js -> dist/src/body/cords.js -> dist/src/body/cloth.js`
- 4-file cycle: `dist/src/body/cloth.js -> dist/src/body/strings.js -> dist/src/body/hems.js -> dist/src/body/cords.js -> dist/src/body/cloth.js`

## Communities (102 total, 13 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (20): Body, clamp(), ends(), felt(), front(), shaping(), fabric(), ride() (+12 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (64): DEFAULTS, readBodies(), BUSTS, FIGURES, SEATS, BARE, early(), FACE_SETTINGS (+56 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (36): VIEW_NAMES, VIEWS, NEAR, BINDINGS, KEYS, SHAPES, MOVES, Moving (+28 more)

### Community 3 - "Community 3"
Cohesion: 0.04
Nodes (54): FAR0, FAR_CELL, drawMap(), MAP_H, MAP_W, toMap(), fbm(), noise() (+46 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (46): BEYOND, EDGE, FAR_OFF, LIVE, CELLS, COUNT, ends, LEVELS (+38 more)

### Community 5 - "Community 5"
Cohesion: 0.12
Nodes (56): beneath(), stuffs(), blur(), down(), slouch(), plan(), bare(), belted() (+48 more)

### Community 6 - "Community 6"
Cohesion: 0.06
Nodes (41): enough(), patches(), CORNER_SHADOW, HIDE, Smoke, Snowfall, cablePoint(), carrierAt() (+33 more)

### Community 7 - "Community 7"
Cohesion: 0.06
Nodes (44): a, ARM, axis, b, basis, clamp(), E, face() (+36 more)

### Community 8 - "Community 8"
Cohesion: 0.08
Nodes (46): clamp(), ease(), minutes(), turnTo(), advanceAttempt(), courseOf(), formatTime(), projectRun() (+38 more)

### Community 9 - "Community 9"
Cohesion: 0.07
Nodes (22): Nearby, shades(), hypot(), area(), around(), fewer(), outline(), room() (+14 more)

### Community 10 - "Community 10"
Cohesion: 0.09
Nodes (30): Eye, finish(), bump(), fittedFolds(), legFolds(), much, on, pulls() (+22 more)

### Community 11 - "Community 11"
Cohesion: 0.07
Nodes (31): at, Bones, far(), flip(), ivory(), KINDS, nearest(), none (+23 more)

### Community 12 - "Community 12"
Cohesion: 0.10
Nodes (44): waistband(), outer(), outfit(), trimmed(), cloths(), hex(), tone(), whole() (+36 more)

### Community 13 - "Community 13"
Cohesion: 0.06
Nodes (37): level(), BARE, hull(), LEAN, lean(), PART, REACH, SLIDERS (+29 more)

### Community 14 - "Community 14"
Cohesion: 0.08
Nodes (38): waist(), bodysuit, cut(), cutPiece(), drawers, edgeAt(), figure(), inside() (+30 more)

### Community 15 - "Community 15"
Cohesion: 0.08
Nodes (27): fading(), solid(), ahead(), cords(), d, FORM, form(), KEY (+19 more)

### Community 16 - "Community 16"
Cohesion: 0.10
Nodes (19): baked(), blend(), face(), flip(), Hang, Hung, layout(), mixture() (+11 more)

### Community 17 - "Community 17"
Cohesion: 0.07
Nodes (26): cabins, cable(), chunks, cull(), light(), badges, center(), finish (+18 more)

### Community 18 - "Community 18"
Cohesion: 0.08
Nodes (31): veil(), a, across(), along, b, blended(), c, clamp() (+23 more)

### Community 19 - "Community 19"
Cohesion: 0.11
Nodes (24): Bust, busty(), dome(), far(), filling(), FLAT, ON, at() (+16 more)

### Community 20 - "Community 20"
Cohesion: 0.11
Nodes (21): back, clamp(), edge(), HINGE, Mood, mouth(), parts(), shared (+13 more)

### Community 21 - "Community 21"
Cohesion: 0.14
Nodes (19): CUT, loosen(), CLOTH, COLOURS, FABRICS, INSERTS, kinds, PRINTED (+11 more)

### Community 22 - "Community 22"
Cohesion: 0.13
Nodes (4): random(), grove(), subdivide(), World

### Community 23 - "Community 23"
Cohesion: 0.14
Nodes (33): size(), action(), audio(), bell(), cameraView(), clearKeys(), controls(), end() (+25 more)

### Community 24 - "Community 24"
Cohesion: 0.10
Nodes (28): bikiniEdge(), bottoms, braBand(), braFold(), braInner(), braOuter(), braRound(), briefBand() (+20 more)

### Community 25 - "Community 25"
Cohesion: 0.09
Nodes (25): canvas(), rnd(), at(), clouds, ctx, data, light(), noise() (+17 more)

### Community 26 - "Community 26"
Cohesion: 0.13
Nodes (16): Backdrop, Dome, light(), apart(), BEYOND, drift(), inView(), JUMP (+8 more)

### Community 27 - "Community 27"
Cohesion: 0.11
Nodes (26): a, above(), alignBand(), along, around(), b, c, close (+18 more)

### Community 28 - "Community 28"
Cohesion: 0.12
Nodes (11): Sound, lumps(), skiSound(), SNOW, glides, hard, on(), soft (+3 more)

### Community 29 - "Community 29"
Cohesion: 0.18
Nodes (19): firm(), recipe(), bustOf(), build(), clamp(), fatness(), Fatness, fattest() (+11 more)

### Community 30 - "Community 30"
Cohesion: 0.13
Nodes (21): kneel(), all, creased(), ease(), filled(), fold(), FOLDS, hold() (+13 more)

### Community 31 - "Community 31"
Cohesion: 0.12
Nodes (27): both(), a, b, best, both(), by1, c, calm() (+19 more)

### Community 32 - "Community 32"
Cohesion: 0.14
Nodes (4): ease(), Legs, mix(), level()

### Community 33 - "Community 33"
Cohesion: 0.13
Nodes (27): DRAW, EYES, FABRIC, fabric(), HANDS, HEADS, jacket(), LEGS() (+19 more)

### Community 34 - "Community 34"
Cohesion: 0.11
Nodes (5): Deform, faint(), Map2, Slump, Unsettled

### Community 35 - "Community 35"
Cohesion: 0.14
Nodes (21): sewn(), [a, b], [bare, lifted], blown(), bones(), both, calm, close (+13 more)

### Community 36 - "Community 36"
Cohesion: 0.08
Nodes (24): GITHUB_PERSONAL_ACCESS_TOKEN, GRAPHIFY_PROJECT_ROOT, args, command, env, type, args, command (+16 more)

### Community 37 - "Community 37"
Cohesion: 0.09
Nodes (17): args, check, { chromium }, LIMITS, result, server, tiers, types (+9 more)

### Community 38 - "Community 38"
Cohesion: 0.13
Nodes (7): Chunks, from(), pass(), gridGeometry(), once(), Terrain, texture()

### Community 39 - "Community 39"
Cohesion: 0.08
Nodes (20): { chromium }, only, [part, parts], root, server, tests, types, visit() (+12 more)

### Community 40 - "Community 40"
Cohesion: 0.21
Nodes (21): clamp(), ground(), nearY(), pitch(), point(), route(), sample(), width() (+13 more)

### Community 41 - "Community 41"
Cohesion: 0.09
Nodes (22): GITHUB_TOKEN, jobs, update-graph, name, on, push, workflow_dispatch, permissions (+14 more)

### Community 42 - "Community 42"
Cohesion: 0.14
Nodes (20): away, cord(), DOWN, drape(), field, frame, ground(), hang() (+12 more)

### Community 43 - "Community 43"
Cohesion: 0.13
Nodes (15): CROTCH, OFF, AROUND, faces, facing(), felt, HEM, net() (+7 more)

### Community 44 - "Community 44"
Cohesion: 0.10
Nodes (20): bend, clamp(), held, here, joint, lies, n, none (+12 more)

### Community 45 - "Community 45"
Cohesion: 0.09
Nodes (21): cluster, label_communities, min_community_size, exclude, git, record_head_commit, include, extensions (+13 more)

### Community 46 - "Community 46"
Cohesion: 0.16
Nodes (18): mix(), blend(), camera, distant, draw(), gl, lowDetail, lut (+10 more)

### Community 47 - "Community 47"
Cohesion: 0.16
Nodes (10): crown(), hat, head(), kits, make(), Shape, kits, make() (+2 more)

### Community 48 - "Community 48"
Cohesion: 0.22
Nodes (13): bubble(), cabin(), cabinFar(), chair(), chairFar(), drag(), rounded(), station() (+5 more)

### Community 49 - "Community 49"
Cohesion: 0.16
Nodes (9): Meter, Tally, big, get(), m, odd(), [piste, powder], run() (+1 more)

### Community 50 - "Community 50"
Cohesion: 0.15
Nodes (3): binding(), dress(), Fitting

### Community 51 - "Community 51"
Cohesion: 0.15
Nodes (5): lag(), study(), error(), told(), waves()

### Community 52 - "Community 52"
Cohesion: 0.15
Nodes (10): forHanging(), forNets(), together(), packed(), text(), serve(), cloth, g (+2 more)

### Community 54 - "Community 54"
Cohesion: 0.17
Nodes (14): dressEdge(), longsleeve, longsleeveBand(), longsleeveEdge(), loose, looseEdge(), shirt, shirtBand() (+6 more)

### Community 55 - "Community 55"
Cohesion: 0.13
Nodes (18): printOf(), DOWN, FABRICS, settle(), WEAVE, CHOICES, lens(), looseUniforms() (+10 more)

### Community 56 - "Community 56"
Cohesion: 0.16
Nodes (19): design(), build(), draw(), dress(), go(), tell(), el(), bareBelt() (+11 more)

### Community 57 - "Community 57"
Cohesion: 0.20
Nodes (5): bridge(), house(), parkRail(), Props, Solids

### Community 58 - "Community 58"
Cohesion: 0.35
Nodes (12): Batch, tint(), build(), chalet(), course(), mountains(), objects(), sign() (+4 more)

### Community 59 - "Community 59"
Cohesion: 0.14
Nodes (3): Away, Core, Afar

### Community 60 - "Community 60"
Cohesion: 0.20
Nodes (6): Bodies, domesOf(), loadBodies(), normals(), unpack(), hollow()

### Community 61 - "Community 61"
Cohesion: 0.24
Nodes (15): backWidth(), legLine(), lowBack(), sleeveless(), stringy(), suitEdge(), calm(), cup() (+7 more)

### Community 62 - "Community 62"
Cohesion: 0.12
Nodes (9): crown(), Fixtures, Ridges, touches(), a, b, fixtures, parts (+1 more)

### Community 63 - "Community 63"
Cohesion: 0.18
Nodes (14): amount(), FRESH, keepKnown(), merge(), number(), plain(), PROGRESS, readSave() (+6 more)

### Community 64 - "Community 64"
Cohesion: 0.19
Nodes (8): COLS, FAR, strung(), Taut, checks, over(), settle(), still

### Community 65 - "Community 65"
Cohesion: 0.20
Nodes (8): DEEP, ease(), LENGTH, mix(), PLEATS, QUILTS, Sewn, SHAPES

### Community 66 - "Community 66"
Cohesion: 0.17
Nodes (16): steps, steps, steps, GH_TOKEN, SHARD, steps, env, id (+8 more)

### Community 67 - "Community 67"
Cohesion: 0.12
Nodes (15): GITHUB_TOKEN, jobs, push-files, name, on, workflow_dispatch, runs-on, steps (+7 more)

### Community 68 - "Community 68"
Cohesion: 0.27
Nodes (5): blowOn(), gale(), Net, pressure(), ruffle()

### Community 69 - "Community 69"
Cohesion: 0.23
Nodes (5): scarfGeometry(), Skier, measure(), rebuild(), wrap()

### Community 70 - "Community 70"
Cohesion: 0.16
Nodes (11): trace(), at(), checks, half(), inside(), kinds, long(), position (+3 more)

### Community 71 - "Community 71"
Cohesion: 0.20
Nodes (3): Picture, Still, Worn

### Community 72 - "Community 72"
Cohesion: 0.14
Nodes (13): engines, node, license, name, private, scripts, start, test (+5 more)

### Community 73 - "Community 73"
Cohesion: 0.22
Nodes (11): BUMP, blur(), BOTTOM, CAP, even(), full(), LOOPS, ROUND (+3 more)

### Community 74 - "Community 74"
Cohesion: 0.21
Nodes (5): key(), Past, loadWorld(), all(), traffic

### Community 75 - "Community 75"
Cohesion: 0.24
Nodes (3): Powder, R(), Spindrift

### Community 76 - "Community 76"
Cohesion: 0.18
Nodes (9): limits(), battery, fresh(), interrupted, low, marginal, p, phone() (+1 more)

### Community 78 - "Community 78"
Cohesion: 0.24
Nodes (3): p, Passages, go()

### Community 79 - "Community 79"
Cohesion: 0.40
Nodes (9): levels(), PARTS, quality(), read(), tidy(), TIERS, usual(), write() (+1 more)

### Community 83 - "Community 83"
Cohesion: 0.20
Nodes (10): environment, if, needs, permissions, runs-on, timeout-minutes, name, url (+2 more)

### Community 84 - "Community 84"
Cohesion: 0.28
Nodes (6): bring(), asked, body(), fast, from(), get

### Community 85 - "Community 85"
Cohesion: 0.25
Nodes (9): facing(), raise(), refine(), share(), between(), garment(), halfway(), knit() (+1 more)

### Community 86 - "Community 86"
Cohesion: 0.22
Nodes (9): if, needs, runs-on, strategy, timeout-minutes, browser, part, fail-fast (+1 more)

### Community 87 - "Community 87"
Cohesion: 0.22
Nodes (9): if, needs, permissions, runs-on, timeout-minutes, build, permissions, contents (+1 more)

### Community 89 - "Community 89"
Cohesion: 0.25
Nodes (8): passed, before, if, outputs, permissions, runs-on, timeout-minutes, actions

### Community 90 - "Community 90"
Cohesion: 0.57
Nodes (6): ask(), build(), keep(), key(), shelf(), take()

### Community 93 - "Community 93"
Cohesion: 0.40
Nodes (6): aim(), between(), pull(), settle(), soften(), trim()

### Community 95 - "Community 95"
Cohesion: 0.33
Nodes (5): concurrency, cancel-in-progress, group, jobs, name

### Community 96 - "Community 96"
Cohesion: 0.33
Nodes (6): on, pull_request, push, workflow_dispatch, branches, branches

### Community 98 - "Community 98"
Cohesion: 0.40
Nodes (5): test, if, needs, runs-on, timeout-minutes

## Knowledge Gaps
- **18 isolated node(s):** `{ min, max, abs, cos, sin, PI, pow, sqrt }`, `{ min, max, abs, cos, sin, PI, sqrt, floor, ceil, exp, atan2 }`, `./src/body/body.js`, `./src/look.js`, `./src/skeleton.js` (+13 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 692 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `clamp()` connect `Community 8` to `Community 1`, `Community 2`, `Community 3`, `Community 4`, `Community 5`, `Community 6`, `Community 9`, `Community 10`, `Community 16`, `Community 22`, `Community 28`, `Community 38`, `Community 55`, `Community 56`, `Community 57`, `Community 64`, `Community 68`, `Community 69`, `Community 75`, `Community 81`, `Community 85`, `Community 88`, `Community 91`, `Community 92`?**
  _High betweenness centrality (0.089) - this node is a cross-community bridge._
- **What connects `{ min, max, abs, cos, sin, PI, pow, sqrt }`, `{ min, max, abs, cos, sin, PI, sqrt, floor, ceil, exp, atan2 }`, `./src/body/body.js` to the rest of the system?**
  _18 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.057511737089201875 - nodes in this community are weakly interconnected._
- **Why does `pose()` connect `Community 17` to `Community 8`, `Community 40`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05432595573440644 - nodes in this community are weakly interconnected._
- **Why does `hypot()` connect `Community 9` to `Community 2`, `Community 3`, `Community 4`, `Community 5`, `Community 6`, `Community 8`, `Community 10`, `Community 22`, `Community 26`, `Community 35`, `Community 38`, `Community 55`, `Community 57`, `Community 62`, `Community 64`, `Community 68`, `Community 69`, `Community 74`, `Community 85`, `Community 91`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.0733162830349531 - nodes in this community are weakly interconnected._