# Alpenlauf

An original, single-player Three.js ski game. The playable run follows a 1,200 m section of the Gasselhöhe World Cup piste at Reiteralm. Its 424 m drop uses 1.3× vertical relief. The skier follows the bends in the piste, with assisted edge recovery. Lifts and chalets are scenery. A fictional gondola crosses the run near the start. Other skiers have no collision penalty.

## Play locally

Serve the `dist` directory over HTTP. No bundler, npm install, CDN or API key is needed.

```sh
python -m http.server 8000 --directory dist
```

On Windows you can use `py` in place of `python`. Open [localhost](http://localhost:8000/) with hardware acceleration enabled. A lower-detail software renderer is included for browsers without WebGL 2. To host the game elsewhere, serve the contents of `dist` together. Keep the map data and credits alongside the game.

## Skiing

Start in **Free ski** for a relaxed descent with other skiers. Gravity starts you gliding. Release the steering to ease back downhill. Try linking two carves, landing a jump and tucking to reach 60 km/h. Pause to see the stamps earned on the current run. In **Slalom**, steer between each pair of matching flags. A miss adds three seconds. The best time is saved in the browser.

| Move | Keyboard | Gamepad |
| --- | --- | --- |
| Start or jump | Space | A |
| Carve | A / D or left / right | Left stick |
| Tight turn | Hold Shift while turning | Right bumper |
| Brake | S or down | Left trigger |
| Tuck | W or up | Right trigger |
| Chase, wide or helmet view | V | X |
| Pause | P or Esc | Start |
| Restart | R | Y |

Touch controls appear on touch devices. Drag sideways on the slope to steer proportionally with a finger or mouse. Brake to slow down or stop. The current prototype has no Wii Remote integration.

## Development

Run `node tests/run.mjs` with Node 22 or newer. Tests cover the course profile, linked turns, jumps, braking, edge recovery, complete descents and passing all 16 gates.

- `dist/ski.js` contains the simulation, gate checks and mountain stamps.
- `dist/game.js` handles input, audio effects, menus and scoring.
- `dist/course.js` samples route and terrain data.
- `dist/engine.js` owns the Three.js scene, mesh helpers, WebGL renderer and software fallback.
- `dist/light.js` and `dist/winter.js` create the sky, conifers and world-space snow textures.
- `dist/mountain.js` builds terrain, scenery, lifts and course markers.
- `dist/world.js` animates the skier, follow camera, snow effects and other skiers.

### Rebuilding the map

The ready-to-play map files are committed. The optional converter needs Python 3, NumPy, SciPy and a local copy of [reiteralm.json from rc-flight-sim](https://github.com/jonsole/rc-flight-sim/blob/dev/src/locations/reiteralm.json). From the repository root, run the following command to regenerate the data in `dist/map`.

```sh
python tools/course.py /path/to/reiteralm.json
```

The converter smooths the route and resamples from 60 m before the start to 60 m after the finish. Each JSON route point stores x, z, half-width, heading in radians and scaled height. Binary grids are row-major little-endian signed 16-bit integers. The local grid uses 4 m cells, the valley uses 32 m cells and distant peaks use 192 m cells. See [map credits](dist/map/credits.html) for BEV, Mapzen and OpenStreetMap attribution and data licences.

The repository includes [Three.js r180](dist/THREE-LICENSE.txt) and [Barlow fonts](dist/Barlow-LICENSE.txt).
