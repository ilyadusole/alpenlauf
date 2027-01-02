# Graph Report - graphify-out  (2027-01-02)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 2556 nodes · 6842 edges · 111 communities (93 shown, 18 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 311 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9221e342`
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
- Community 102
- Community 103
- Community 104
- Community 105
- Community 106
- Community 108
- Community 109
- Community 110

## God Nodes (most connected - your core abstractions)
1. `clamp()` - 125 edges
2. `hypot()` - 117 edges
3. `start()` - 114 edges
4. `mix()` - 92 edges
5. `smooth()` - 82 edges
6. `Body` - 62 edges
7. `design()` - 49 edges
8. `ease()` - 38 edges
9. `World` - 36 edges
10. `mix()` - 36 edges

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

## Communities (111 total, 18 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (52): CUT, loosen(), dress, dressEdge(), CLOTH, COLOURS, FABRICS, hex() (+44 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (56): readBodies(), BUSTS, FIGURES, SEATS, BARE, early(), FACE_SETTINGS, LIGHTS (+48 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (32): Afar, face(), layout(), Recorded, restated(), WEIGHT, Felt, Mix (+24 more)

### Community 3 - "Community 3"
Cohesion: 0.09
Nodes (28): VIEW_NAMES, VIEWS, NEAR, BINDINGS, KEYS, SHAPES, asked, base (+20 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (44): a, ARM, axis, b, basis, clamp(), E, face() (+36 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (10): Body, shaping(), fading(), solid(), thinning(), support(), pulls(), hairMaterial() (+2 more)

### Community 6 - "Community 6"
Cohesion: 0.07
Nodes (33): at, Bones, far(), flip(), ivory(), KINDS, kneel(), nearest() (+25 more)

### Community 7 - "Community 7"
Cohesion: 0.07
Nodes (32): back, clamp(), edge(), HINGE, hollow(), Mood, mouth(), parts() (+24 more)

### Community 8 - "Community 8"
Cohesion: 0.08
Nodes (31): veil(), a, across(), along, b, blended(), c, clamp() (+23 more)

### Community 9 - "Community 9"
Cohesion: 0.08
Nodes (32): cut(), cutPiece(), drawers, edgeAt(), fabric(), figure(), inside(), kept() (+24 more)

### Community 10 - "Community 10"
Cohesion: 0.05
Nodes (39): spoil(), apronAt(), before, coarse(), crossings, far, farAt(), gauss() (+31 more)

### Community 11 - "Community 11"
Cohesion: 0.11
Nodes (44): panelEnd(), waistband(), outer(), outfit(), trimmed(), cloths(), whole(), COMB (+36 more)

### Community 12 - "Community 12"
Cohesion: 0.11
Nodes (37): bikiniEdge(), bottoms, braBand(), braFold(), braInner(), braOuter(), braRound(), briefBand() (+29 more)

### Community 13 - "Community 13"
Cohesion: 0.07
Nodes (26): cabins, cable(), chunks, cull(), light(), badges, center(), finish (+18 more)

### Community 14 - "Community 14"
Cohesion: 0.11
Nodes (32): bump(), down(), fittedFolds(), legFolds(), much, on, pulls(), refine() (+24 more)

### Community 15 - "Community 15"
Cohesion: 0.07
Nodes (33): FORM, form(), KEY, UNDER, KINDS, placed(), read(), times() (+25 more)

### Community 16 - "Community 16"
Cohesion: 0.11
Nodes (24): Bust, busty(), dome(), far(), filling(), FLAT, ON, at() (+16 more)

### Community 17 - "Community 17"
Cohesion: 0.15
Nodes (34): beneath(), plan(), bare(), bareBelt(), belted(), beltLine(), between(), cropped() (+26 more)

### Community 18 - "Community 18"
Cohesion: 0.07
Nodes (33): level(), BARE, DEFAULTS, hull(), LEAN, lean(), PART, REACH (+25 more)

### Community 19 - "Community 19"
Cohesion: 0.12
Nodes (37): settle(), blur(), facing(), raise(), measure(), about(), ACROSS, between() (+29 more)

### Community 20 - "Community 20"
Cohesion: 0.14
Nodes (25): clamp(), domesOf(), ends(), felt(), firm(), recipe(), solve(), bustOf() (+17 more)

### Community 22 - "Community 22"
Cohesion: 0.13
Nodes (34): whenAt(), cameBack(), escape(), leave(), metres(), start(), arrive(), arrow() (+26 more)

### Community 23 - "Community 23"
Cohesion: 0.14
Nodes (33): size(), action(), audio(), bell(), cameraView(), clearKeys(), controls(), end() (+25 more)

### Community 24 - "Community 24"
Cohesion: 0.11
Nodes (26): BEYOND, EDGE, FAR_OFF, LIVE, _a, _b, COMMON, CRYSTALS (+18 more)

### Community 25 - "Community 25"
Cohesion: 0.12
Nodes (29): ease(), turnTo(), add(), catchRail(), collide(), fall(), fly(), forward() (+21 more)

### Community 26 - "Community 26"
Cohesion: 0.14
Nodes (27): CELLS, ends, WIDE, CELL, FAR0, FAR_CELL, FAR_GRID, FAR_UNIT (+19 more)

### Community 27 - "Community 27"
Cohesion: 0.09
Nodes (25): canvas(), rnd(), at(), clouds, ctx, data, light(), noise() (+17 more)

### Community 28 - "Community 28"
Cohesion: 0.10
Nodes (11): Away, Core, forHanging(), forNets(), together(), packed(), text(), cloth (+3 more)

### Community 29 - "Community 29"
Cohesion: 0.13
Nodes (16): Backdrop, Dome, light(), apart(), BEYOND, drift(), inView(), JUMP (+8 more)

### Community 30 - "Community 30"
Cohesion: 0.11
Nodes (26): FLEX, a, above(), alignBand(), along, around(), b, c (+18 more)

### Community 31 - "Community 31"
Cohesion: 0.13
Nodes (29): distant(), DRAW, EYES, FABRIC, fabric(), HANDS, HEADS, jacket() (+21 more)

### Community 32 - "Community 32"
Cohesion: 0.08
Nodes (24): CORNER_SHADOW, HIDE, Smoke, Snowfall, SHADOW, U, LOOSE, PISTE (+16 more)

### Community 33 - "Community 33"
Cohesion: 0.11
Nodes (5): Deform, faint(), Map2, Slump, Unsettled

### Community 34 - "Community 34"
Cohesion: 0.14
Nodes (19): all, creased(), ease(), filled(), fold(), hold(), letGo(), plan() (+11 more)

### Community 35 - "Community 35"
Cohesion: 0.14
Nodes (13): hypot(), random(), boughPicture(), boughs(), buildTree(), pad(), byDistance(), byte() (+5 more)

### Community 36 - "Community 36"
Cohesion: 0.13
Nodes (24): a, aim(), b, best, between(), by1, c, calm() (+16 more)

### Community 37 - "Community 37"
Cohesion: 0.14
Nodes (21): sewn(), [a, b], [bare, lifted], blown(), bones(), both, calm, close (+13 more)

### Community 38 - "Community 38"
Cohesion: 0.08
Nodes (24): GITHUB_PERSONAL_ACCESS_TOKEN, GRAPHIFY_PROJECT_ROOT, args, command, env, type, args, command (+16 more)

### Community 39 - "Community 39"
Cohesion: 0.09
Nodes (17): args, check, { chromium }, LIMITS, result, server, tiers, types (+9 more)

### Community 40 - "Community 40"
Cohesion: 0.16
Nodes (4): ease(), Legs, mix(), level()

### Community 41 - "Community 41"
Cohesion: 0.08
Nodes (20): { chromium }, only, [part, parts], root, server, tests, types, visit() (+12 more)

### Community 42 - "Community 42"
Cohesion: 0.21
Nodes (21): clamp(), ground(), nearY(), pitch(), point(), route(), sample(), width() (+13 more)

### Community 43 - "Community 43"
Cohesion: 0.13
Nodes (13): crown(), enough(), Fixtures, Nearby, patches(), Ridges, shades(), touches() (+5 more)

### Community 44 - "Community 44"
Cohesion: 0.26
Nodes (14): bubble(), cabin(), cabinFar(), chair(), chairFar(), drag(), LIVERY, rounded() (+6 more)

### Community 45 - "Community 45"
Cohesion: 0.13
Nodes (4): binding(), dress(), Fitting, shade()

### Community 46 - "Community 46"
Cohesion: 0.09
Nodes (22): GITHUB_TOKEN, jobs, update-graph, name, on, push, workflow_dispatch, permissions (+14 more)

### Community 47 - "Community 47"
Cohesion: 0.13
Nodes (20): away, cord(), DOWN, drape(), field, frame, ground(), hang() (+12 more)

### Community 48 - "Community 48"
Cohesion: 0.13
Nodes (15): CROTCH, OFF, AROUND, faces, facing(), felt, HEM, net() (+7 more)

### Community 49 - "Community 49"
Cohesion: 0.15
Nodes (11): crown(), hat, head(), kits, make(), under(), Shape, kits (+3 more)

### Community 50 - "Community 50"
Cohesion: 0.09
Nodes (21): cluster, label_communities, min_community_size, exclude, git, record_head_commit, include, extensions (+13 more)

### Community 51 - "Community 51"
Cohesion: 0.16
Nodes (18): mix(), blend(), camera, distant, draw(), gl, lowDetail, lut (+10 more)

### Community 52 - "Community 52"
Cohesion: 0.15
Nodes (5): Chunks, FAR_SUN(), gridGeometry(), once(), Terrain

### Community 53 - "Community 53"
Cohesion: 0.16
Nodes (9): Meter, Tally, big, get(), m, odd(), [piste, powder], run() (+1 more)

### Community 54 - "Community 54"
Cohesion: 0.15
Nodes (5): lag(), study(), error(), told(), waves()

### Community 56 - "Community 56"
Cohesion: 0.17
Nodes (18): printOf(), DOWN, FABRICS, finish(), stuffs(), WEAVE, CHOICES, lens() (+10 more)

### Community 57 - "Community 57"
Cohesion: 0.14
Nodes (5): Blankets, Props, Signs, depthMaterial(), solidMaterial()

### Community 59 - "Community 59"
Cohesion: 0.16
Nodes (16): caughtUp(), save(), amount(), FRESH, keepKnown(), merge(), number(), plain() (+8 more)

### Community 60 - "Community 60"
Cohesion: 0.19
Nodes (6): clamp(), Crowd, Scarf, Traffic, subdivide(), make()

### Community 61 - "Community 61"
Cohesion: 0.35
Nodes (12): Batch, tint(), build(), chalet(), course(), mountains(), objects(), sign() (+4 more)

### Community 63 - "Community 63"
Cohesion: 0.21
Nodes (5): Bodies, front(), loadBodies(), normals(), unpack()

### Community 64 - "Community 64"
Cohesion: 0.23
Nodes (7): baked(), blend(), flip(), mixture(), recorded(), Swaying, thinned()

### Community 65 - "Community 65"
Cohesion: 0.19
Nodes (8): COLS, FAR, strung(), Taut, checks, over(), settle(), still

### Community 66 - "Community 66"
Cohesion: 0.20
Nodes (14): design(), build(), draw(), dress(), go(), tell(), el(), range() (+6 more)

### Community 68 - "Community 68"
Cohesion: 0.17
Nodes (16): steps, steps, steps, GH_TOKEN, SHARD, steps, env, id (+8 more)

### Community 69 - "Community 69"
Cohesion: 0.12
Nodes (15): GITHUB_TOKEN, jobs, push-files, name, on, workflow_dispatch, runs-on, steps (+7 more)

### Community 70 - "Community 70"
Cohesion: 0.19
Nodes (10): MUSCLES, AROUND(), bell(), drop(), FATS, HANGS, OVER, PADS (+2 more)

### Community 71 - "Community 71"
Cohesion: 0.27
Nodes (5): blowOn(), gale(), Net, pressure(), ruffle()

### Community 72 - "Community 72"
Cohesion: 0.21
Nodes (13): BUMP, ahead(), blur(), BOTTOM, CAP, cords(), even(), full() (+5 more)

### Community 73 - "Community 73"
Cohesion: 0.20
Nodes (3): Picture, Still, Worn

### Community 74 - "Community 74"
Cohesion: 0.16
Nodes (9): battery, fresh(), interrupted, low, marginal, p, phone(), r (+1 more)

### Community 75 - "Community 75"
Cohesion: 0.14
Nodes (13): engines, node, license, name, private, scripts, start, test (+5 more)

### Community 76 - "Community 76"
Cohesion: 0.33
Nodes (11): levels(), PARTS, quality(), read(), tidy(), TIERS, usual(), write() (+3 more)

### Community 77 - "Community 77"
Cohesion: 0.27
Nodes (9): cablePoint(), carrierAt(), LIFT_KINDS, liftLines(), loopPoint(), raise(), spread(), timing() (+1 more)

### Community 78 - "Community 78"
Cohesion: 0.21
Nodes (5): key(), Past, loadWorld(), all(), traffic

### Community 79 - "Community 79"
Cohesion: 0.19
Nodes (10): at(), checks, half(), inside(), kinds, long(), position, s (+2 more)

### Community 80 - "Community 80"
Cohesion: 0.24
Nodes (3): Powder, R(), Spindrift

### Community 85 - "Community 85"
Cohesion: 0.18
Nodes (9): FIXED, expected, farDown, from, rejoin, replay, run, skier (+1 more)

### Community 86 - "Community 86"
Cohesion: 0.24
Nodes (3): p, Passages, go()

### Community 87 - "Community 87"
Cohesion: 0.36
Nodes (3): ease(), mix(), Sewn

### Community 89 - "Community 89"
Cohesion: 0.31
Nodes (4): bridge(), house(), parkRail(), Solids

### Community 90 - "Community 90"
Cohesion: 0.20
Nodes (10): environment, if, needs, permissions, runs-on, timeout-minutes, name, url (+2 more)

### Community 91 - "Community 91"
Cohesion: 0.31
Nodes (9): both(), both(), corners(), ease(), edging(), hems(), join(), loops() (+1 more)

### Community 92 - "Community 92"
Cohesion: 0.33
Nodes (8): ease(), lay(), measured, mix(), most(), NIPPLE_X, NIPPLE_Y, places()

### Community 93 - "Community 93"
Cohesion: 0.28
Nodes (6): bring(), asked, body(), fast, from(), get

### Community 94 - "Community 94"
Cohesion: 0.42
Nodes (8): hash(), arc(), bowl(), buildPark(), COLOURS, halfpipe(), kicker(), sideJumps()

### Community 95 - "Community 95"
Cohesion: 0.22
Nodes (9): if, needs, runs-on, strategy, timeout-minutes, browser, part, fail-fast (+1 more)

### Community 96 - "Community 96"
Cohesion: 0.22
Nodes (9): if, needs, permissions, runs-on, timeout-minutes, build, permissions, contents (+1 more)

### Community 97 - "Community 97"
Cohesion: 0.25
Nodes (7): COUNT, LEVELS, chunks, exact, out, sizes, t

### Community 99 - "Community 99"
Cohesion: 0.25
Nodes (8): passed, before, if, outputs, permissions, runs-on, timeout-minutes, actions

### Community 100 - "Community 100"
Cohesion: 0.57
Nodes (6): ask(), build(), keep(), key(), shelf(), take()

### Community 104 - "Community 104"
Cohesion: 0.33
Nodes (5): concurrency, cancel-in-progress, group, jobs, name

### Community 105 - "Community 105"
Cohesion: 0.33
Nodes (6): on, pull_request, push, workflow_dispatch, branches, branches

### Community 106 - "Community 106"
Cohesion: 0.40
Nodes (5): test, if, needs, runs-on, timeout-minutes

## Knowledge Gaps
- **18 isolated node(s):** `{ min, max, abs, cos, sin, PI, pow, sqrt }`, `{ min, max, abs, cos, sin, PI, sqrt, floor, ceil, exp, atan2 }`, `./src/body/body.js`, `./src/look.js`, `./src/skeleton.js` (+13 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 678 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `clamp()` connect `Community 60` to `Community 1`, `Community 2`, `Community 3`, `Community 7`, `Community 10`, `Community 14`, `Community 17`, `Community 19`, `Community 21`, `Community 22`, `Community 24`, `Community 25`, `Community 26`, `Community 32`, `Community 35`, `Community 44`, `Community 45`, `Community 52`, `Community 56`, `Community 62`, `Community 65`, `Community 66`, `Community 67`, `Community 71`, `Community 76`, `Community 77`, `Community 80`, `Community 82`, `Community 84`, `Community 85`, `Community 89`, `Community 98`, `Community 101`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Are the 34 inferred relationships involving `start()` (e.g. with `.away()` and `.click()`) actually correct?**
  _`start()` has 34 INFERRED edges - model-reasoned connections that need verification._
- **What connects `{ min, max, abs, cos, sin, PI, pow, sqrt }`, `{ min, max, abs, cos, sin, PI, sqrt, floor, ceil, exp, atan2 }`, `./src/body/body.js` to the rest of the system?**
  _18 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05553923009109609 - nodes in this community are weakly interconnected._
- **Why does `pose()` connect `Community 13` to `Community 42`, `Community 85`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.059322033898305086 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 22` to `Community 1`, `Community 3`, `Community 14`, `Community 25`, `Community 26`, `Community 29`, `Community 32`, `Community 33`, `Community 35`, `Community 43`, `Community 44`, `Community 52`, `Community 53`, `Community 57`, `Community 58`, `Community 59`, `Community 60`, `Community 62`, `Community 74`, `Community 76`, `Community 77`, `Community 78`, `Community 80`, `Community 81`, `Community 82`, `Community 83`, `Community 84`, `Community 86`, `Community 93`, `Community 98`, `Community 100`, `Community 101`, `Community 102`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._