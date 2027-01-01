# Cloth lab

How can clothes move in the game without costing a phone much? These scripts measure it. Run them again when clothes change.

```
node tools/cloth-lab/ride.mjs /tmp/lab tee '{"cut":"tee","topRoom":1,"fit":"leggings","neck":"none"}'
python3 tools/cloth-lab/fit.py /tmp/lab tee
```

`ride.mjs` skis six runs with the real cloth and writes down its shape 20 times a second, next to how the skier stands. It also times the cloth. `fit.py` then sees how well that shape can be told from the skier's pose: it learns on four of the runs and is tried on the other two.

## What came out (1 January 2027)

Milliseconds for each picture on the test machine, and how far off the cloth is in mm: the mean / what 95 of 100 points stay below.

| Clothes | Simulated | One fixed shape | 16 shapes, told from the pose | The best 16 shapes could do |
| --- | --- | --- | --- | --- |
| Jumper, slim trousers | 2.0 ms | 2.9 / 10 | 1.6 / 6 | 0.9 / 3 |
| Jacket, loose trousers | 2.1 ms | 4.7 / 14 | 3.3 / 11 | 1.7 / 5 |
| Cover-up T-shirt, leggings | 1.3 ms | 10 / 35 | 7 / 25 | 2.3 / 7 |
| Shorts | 5.9 ms | 24 / 67 | 15 / 46 | 8 / 25 |
| Skirt | 5.3 ms | 47 / 133 | 33 / 101 | 15 / 43 |

- **Shapes for each pose** suit what fits snugly. They cost 0.1 ms or so, and nobody sees 2 mm. What flaps depends on more than the pose: the same pose comes with many shapes. Knowing what the pose was a moment ago and the beat of the flutter hardly helps, and neither does a curved instead of a straight fit.
- **They have to be learnt from real runs.** Learnt from a made-up series of movements they were no better than one fixed shape.
- **Another core** takes the work off the game altogether, whatever the clothes: in a worker, the cloth took the game's own thread 0.1 ms at most, and came back in time for the next picture even when it was four times as dear (8 to 9 ms). Nothing is lost, as it is the real simulation. Worn clothes are stored as how far they are from their place on the body, so being one picture late does not show. Skirts and shorts would have to be sent like that as well, and `hang.js` needs an import of three that works in a worker, which knows no import map.

So: simulate in a worker. Tops and trousers do since then: see `dist/src/away.js`. Shapes for each pose are for the lower graphics settings, and to save battery with snug clothes.
