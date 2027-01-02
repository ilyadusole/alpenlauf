# Graph Report - gcore  (2027-01-02)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 2504 nodes · 6596 edges · 106 communities (89 shown, 17 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 276 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `10bc7cab`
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

## God Nodes (most connected - your core abstractions)
1. `clamp()` - 117 edges
2. `hypot()` - 109 edges
3. `mix()` - 89 edges
4. `smooth()` - 78 edges
5. `Body` - 62 edges
6. `design()` - 49 edges
7. `ease()` - 38 edges
8. `World` - 36 edges
9. `mix()` - 36 edges
10. `skier()` - 35 edges

## Surprising Connections (you probably didn't know these)
- `hollow()` --calls--> `hypot()`  [EXTRACTED]
  tools/build-world.mjs → dist/src/math.js
- `resample()` --calls--> `hypot()`  [EXTRACTED]
  tools/build-world.mjs → dist/src/math.js
- `field()` --calls--> `hypot()`  [EXTRACTED]
  tests/run.mjs → dist/src/math.js
- `over()` --calls--> `strung()`  [EXTRACTED]
  tests/taut.mjs → dist/src/taut.js
- `visit()` --calls--> `ready()`  [EXTRACTED]
  tests/browser.mjs → dist/src/look.js

## Import Cycles
- 2-file cycle: `dist/src/body/cloth.js -> dist/src/body/cords.js -> dist/src/body/cloth.js`
- 3-file cycle: `dist/src/body/cloth.js -> dist/src/body/hems.js -> dist/src/body/cords.js -> dist/src/body/cloth.js`
- 4-file cycle: `dist/src/body/cloth.js -> dist/src/body/strings.js -> dist/src/body/hems.js -> dist/src/body/cords.js -> dist/src/body/cloth.js`

## Communities (106 total, 17 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (53): BEYOND, EDGE, FAR_OFF, LIVE, CELLS, ends, WIDE, NEAR (+45 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (54): DOWN, finish(), bump(), facing(), fittedFolds(), legFolds(), much, on (+46 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (61): BUSTS, FIGURES, SEATS, BARE, early(), FACE_SETTINGS, LIGHTS, loadBodies() (+53 more)

### Community 3 - "Community 3"
Cohesion: 0.05
Nodes (12): Picture, Still, Worn, Skier, Stance, rebuild(), COLS, Taut (+4 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (31): Away, Afar, baked(), blend(), blowOn(), face(), flip(), mixture() (+23 more)

### Community 5 - "Community 5"
Cohesion: 0.07
Nodes (10): Body, clamp(), felt(), normals(), ride(), chains(), hairMaterial(), under() (+2 more)

### Community 6 - "Community 6"
Cohesion: 0.06
Nodes (44): a, ARM, axis, b, basis, clamp(), E, face() (+36 more)

### Community 7 - "Community 7"
Cohesion: 0.05
Nodes (43): level(), BARE, DEFAULTS, ends(), hull(), LEAN, lean(), PART (+35 more)

### Community 8 - "Community 8"
Cohesion: 0.07
Nodes (35): at, Bones, fading(), far(), flip(), ivory(), KINDS, kneel() (+27 more)

### Community 9 - "Community 9"
Cohesion: 0.10
Nodes (44): waistband(), outer(), outfit(), trimmed(), cloths(), hex(), tone(), whole() (+36 more)

### Community 10 - "Community 10"
Cohesion: 0.05
Nodes (36): VIEW_NAMES, VIEWS, Smoke, Snowfall, VILLAGE_ALTITUDE, asked, base, bounds() (+28 more)

### Community 11 - "Community 11"
Cohesion: 0.11
Nodes (5): hypot(), Scarf, sweep(), World, make()

### Community 12 - "Community 12"
Cohesion: 0.09
Nodes (44): beneath(), settle(), blur(), down(), refine(), share(), BELT, between() (+36 more)

### Community 13 - "Community 13"
Cohesion: 0.08
Nodes (38): waist(), bodysuit, cut(), cutPiece(), drawers, edgeAt(), figure(), inside() (+30 more)

### Community 14 - "Community 14"
Cohesion: 0.09
Nodes (24): BINDINGS, KEYS, SHAPES, GX, GY, TAU, ROUND, ENDS (+16 more)

### Community 15 - "Community 15"
Cohesion: 0.10
Nodes (35): clamp(), ease(), minutes(), turnTo(), Crowd, add(), catchRail(), collide() (+27 more)

### Community 16 - "Community 16"
Cohesion: 0.07
Nodes (26): cabins, cable(), chunks, cull(), light(), badges, center(), finish (+18 more)

### Community 17 - "Community 17"
Cohesion: 0.09
Nodes (23): d, FORM, form(), KEY, UNDER, at, bary, ease() (+15 more)

### Community 18 - "Community 18"
Cohesion: 0.11
Nodes (24): Bust, busty(), dome(), far(), filling(), FLAT, ON, at() (+16 more)

### Community 19 - "Community 19"
Cohesion: 0.11
Nodes (21): back, clamp(), edge(), HINGE, Mood, mouth(), parts(), shared (+13 more)

### Community 20 - "Community 20"
Cohesion: 0.14
Nodes (19): CUT, loosen(), CLOTH, COLOURS, FABRICS, INSERTS, kinds, PRINTED (+11 more)

### Community 21 - "Community 21"
Cohesion: 0.14
Nodes (33): size(), action(), audio(), bell(), cameraView(), clearKeys(), controls(), end() (+25 more)

### Community 22 - "Community 22"
Cohesion: 0.13
Nodes (16): Backdrop, Dome, light(), apart(), BEYOND, drift(), inView(), JUMP (+8 more)

### Community 23 - "Community 23"
Cohesion: 0.10
Nodes (28): bikiniEdge(), bottoms, braBand(), braFold(), braInner(), braOuter(), braRound(), briefBand() (+20 more)

### Community 24 - "Community 24"
Cohesion: 0.09
Nodes (25): a, across(), along, b, blended(), c, clamp(), FLEX (+17 more)

### Community 25 - "Community 25"
Cohesion: 0.10
Nodes (13): Chunks, from(), pass(), area(), around(), fewer(), outline(), room() (+5 more)

### Community 26 - "Community 26"
Cohesion: 0.10
Nodes (14): shades(), random(), release(), FAR_SUN(), texture(), boughs(), buildTree(), pad() (+6 more)

### Community 27 - "Community 27"
Cohesion: 0.09
Nodes (25): canvas(), rnd(), at(), clouds, ctx, data, light(), noise() (+17 more)

### Community 28 - "Community 28"
Cohesion: 0.11
Nodes (26): a, above(), alignBand(), along, around(), b, c, close (+18 more)

### Community 29 - "Community 29"
Cohesion: 0.13
Nodes (29): DRAW, EYES, FABRIC, fabric(), HANDS, HEADS, jacket(), LEGS() (+21 more)

### Community 30 - "Community 30"
Cohesion: 0.19
Nodes (19): firm(), recipe(), bustOf(), build(), clamp(), fatness(), Fatness, fattest() (+11 more)

### Community 31 - "Community 31"
Cohesion: 0.12
Nodes (27): both(), a, b, best, both(), by1, c, calm() (+19 more)

### Community 32 - "Community 32"
Cohesion: 0.14
Nodes (4): ease(), Legs, mix(), level()

### Community 33 - "Community 33"
Cohesion: 0.14
Nodes (19): all, creased(), ease(), filled(), fold(), hold(), letGo(), plan() (+11 more)

### Community 34 - "Community 34"
Cohesion: 0.25
Nodes (25): plan(), bare(), belted(), beltLine(), cropped(), from(), gathered(), hangs() (+17 more)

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
Cohesion: 0.08
Nodes (20): { chromium }, only, [part, parts], root, server, tests, types, visit() (+12 more)

### Community 39 - "Community 39"
Cohesion: 0.21
Nodes (21): clamp(), ground(), nearY(), pitch(), point(), route(), sample(), width() (+13 more)

### Community 40 - "Community 40"
Cohesion: 0.09
Nodes (19): MAP_H, MAP_W, spoil(), checkPlan(), COLOURS, LIFTS, REACH, SNOWS (+11 more)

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
Cohesion: 0.13
Nodes (5): Nearby, Blankets, Props, Signs, solidMaterial()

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
Cohesion: 0.17
Nodes (7): Bodies, domesOf(), front(), loadBodies(), readBodies(), unpack(), hollow()

### Community 53 - "Community 53"
Cohesion: 0.19
Nodes (13): shaping(), veil(), fabric(), ahead(), cords(), flexes(), flexing(), folding() (+5 more)

### Community 55 - "Community 55"
Cohesion: 0.17
Nodes (14): dressEdge(), longsleeve, longsleeveBand(), longsleeveEdge(), loose, looseEdge(), shirt, shirtBand() (+6 more)

### Community 56 - "Community 56"
Cohesion: 0.28
Nodes (13): bubble(), cabin(), cabinFar(), chair(), chairFar(), drag(), LIVERY, rounded() (+5 more)

### Community 57 - "Community 57"
Cohesion: 0.16
Nodes (17): design(), build(), draw(), dress(), go(), tell(), el(), bareBelt() (+9 more)

### Community 58 - "Community 58"
Cohesion: 0.16
Nodes (16): caughtUp(), save(), amount(), FRESH, keepKnown(), merge(), number(), plain() (+8 more)

### Community 59 - "Community 59"
Cohesion: 0.35
Nodes (12): Batch, tint(), build(), chalet(), course(), mountains(), objects(), sign() (+4 more)

### Community 60 - "Community 60"
Cohesion: 0.12
Nodes (15): enough(), patches(), LOOSE, _c, _e, _m, _p, _q (+7 more)

### Community 61 - "Community 61"
Cohesion: 0.18
Nodes (9): forHanging(), forNets(), together(), packed(), text(), cloth, g, other() (+1 more)

### Community 62 - "Community 62"
Cohesion: 0.24
Nodes (15): backWidth(), legLine(), lowBack(), sleeveless(), stringy(), suitEdge(), calm(), cup() (+7 more)

### Community 63 - "Community 63"
Cohesion: 0.12
Nodes (9): crown(), Fixtures, Ridges, touches(), a, b, fixtures, parts (+1 more)

### Community 65 - "Community 65"
Cohesion: 0.20
Nodes (8): DEEP, ease(), LENGTH, mix(), PLEATS, QUILTS, Sewn, SHAPES

### Community 66 - "Community 66"
Cohesion: 0.17
Nodes (16): steps, steps, steps, GH_TOKEN, SHARD, steps, env, id (+8 more)

### Community 67 - "Community 67"
Cohesion: 0.27
Nodes (13): printOf(), stuffs(), WEAVE, intoBoots(), lens(), sleeve(), looseUniforms(), dye() (+5 more)

### Community 68 - "Community 68"
Cohesion: 0.25
Nodes (10): cablePoint(), carrierAt(), LIFT_KINDS, liftLines(), loopPoint(), raise(), spread(), timing() (+2 more)

### Community 69 - "Community 69"
Cohesion: 0.27
Nodes (6): tower(), wheel(), bridge(), house(), parkRail(), Solids

### Community 70 - "Community 70"
Cohesion: 0.14
Nodes (13): engines, node, license, name, private, scripts, start, test (+5 more)

### Community 71 - "Community 71"
Cohesion: 0.22
Nodes (11): BUMP, blur(), BOTTOM, CAP, even(), full(), LOOPS, ROUND (+3 more)

### Community 72 - "Community 72"
Cohesion: 0.17
Nodes (9): battery, fresh(), interrupted, low, marginal, p, phone(), r (+1 more)

### Community 73 - "Community 73"
Cohesion: 0.21
Nodes (4): key(), Past, all(), traffic

### Community 74 - "Community 74"
Cohesion: 0.19
Nodes (10): at(), checks, half(), inside(), kinds, long(), position, s (+2 more)

### Community 75 - "Community 75"
Cohesion: 0.17
Nodes (8): p, COUNT, LEVELS, chunks, exact, out, sizes, t

### Community 76 - "Community 76"
Cohesion: 0.24
Nodes (3): Powder, R(), Spindrift

### Community 79 - "Community 79"
Cohesion: 0.40
Nodes (9): levels(), PARTS, quality(), read(), tidy(), TIERS, usual(), write() (+1 more)

### Community 83 - "Community 83"
Cohesion: 0.24
Nodes (9): lumps(), SNOW, glides, hard, on(), soft, spot(), stop (+1 more)

### Community 85 - "Community 85"
Cohesion: 0.36
Nodes (9): hash(), arc(), bowl(), buildBridge(), buildPark(), COLOURS, halfpipe(), kicker() (+1 more)

### Community 86 - "Community 86"
Cohesion: 0.20
Nodes (10): environment, if, needs, permissions, runs-on, timeout-minutes, name, url (+2 more)

### Community 88 - "Community 88"
Cohesion: 0.28
Nodes (6): bring(), asked, body(), fast, from(), get

### Community 90 - "Community 90"
Cohesion: 0.22
Nodes (9): if, needs, runs-on, strategy, timeout-minutes, browser, part, fail-fast (+1 more)

### Community 91 - "Community 91"
Cohesion: 0.22
Nodes (9): if, needs, permissions, runs-on, timeout-minutes, build, permissions, contents (+1 more)

### Community 93 - "Community 93"
Cohesion: 0.25
Nodes (8): passed, before, if, outputs, permissions, runs-on, timeout-minutes, actions

### Community 94 - "Community 94"
Cohesion: 0.57
Nodes (6): ask(), build(), keep(), key(), shelf(), take()

### Community 96 - "Community 96"
Cohesion: 0.38
Nodes (3): Passages, loadWorld(), go()

### Community 97 - "Community 97"
Cohesion: 0.40
Nodes (6): aim(), between(), pull(), settle(), soften(), trim()

### Community 101 - "Community 101"
Cohesion: 0.33
Nodes (5): concurrency, cancel-in-progress, group, jobs, name

### Community 102 - "Community 102"
Cohesion: 0.33
Nodes (6): on, pull_request, push, workflow_dispatch, branches, branches

### Community 103 - "Community 103"
Cohesion: 0.40
Nodes (5): test, if, needs, runs-on, timeout-minutes

## Knowledge Gaps
- **18 isolated node(s):** `{ min, max, abs, cos, sin, PI, pow, sqrt }`, `{ min, max, abs, cos, sin, PI, sqrt, floor, ceil, exp, atan2 }`, `./src/body/body.js`, `./src/look.js`, `./src/skeleton.js` (+13 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 687 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `clamp()` connect `Community 15` to `Community 0`, `Community 1`, `Community 2`, `Community 3`, `Community 4`, `Community 10`, `Community 11`, `Community 12`, `Community 14`, `Community 25`, `Community 26`, `Community 34`, `Community 56`, `Community 57`, `Community 64`, `Community 68`, `Community 69`, `Community 76`, `Community 77`, `Community 81`, `Community 82`, `Community 92`, `Community 99`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **What connects `{ min, max, abs, cos, sin, PI, pow, sqrt }`, `{ min, max, abs, cos, sin, PI, sqrt, floor, ceil, exp, atan2 }`, `./src/body/body.js` to the rest of the system?**
  _18 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.06493506493506493 - nodes in this community are weakly interconnected._
- **Why does `pose()` connect `Community 16` to `Community 10`, `Community 39`?**
  _High betweenness centrality (0.101) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05594679186228482 - nodes in this community are weakly interconnected._
- **Why does `hypot()` connect `Community 11` to `Community 0`, `Community 1`, `Community 3`, `Community 4`, `Community 10`, `Community 12`, `Community 14`, `Community 15`, `Community 22`, `Community 25`, `Community 26`, `Community 34`, `Community 35`, `Community 48`, `Community 56`, `Community 63`, `Community 68`, `Community 73`, `Community 77`, `Community 81`, `Community 85`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.05834464043419267 - nodes in this community are weakly interconnected._