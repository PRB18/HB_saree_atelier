# Stage A2 · plain S-wave review

Candidate frame 126 from A2study28 awaits approval. This is a local Blender study on `fabric/round3-stage-a`. It has no effect on either viewer. See [the revised plan](../FABRIC-PLAN.md) for what follows approval.

The approved Stage A material settings and 109 × 24 grid are retained. Air damping is 0.036. The original planar cut starts at −16° pitch and −5° yaw. Two upper grips close to 4.96 m by frame 82 with 18 cm in depth and 8.2 cm in height between them. A Blender texture force field describes a 2.96 m wavelength draft, with lift concentrated near the crest and air returning at the right end. Effective gravity is 32% of standard gravity to approximate distributed buoyancy. The varying draft dies away by frame 124. Frame 126 is a mid-float snapshot, two frames after that draft ends.

The field acts on Blender Cloth during integration. No vertex target is applied beyond the two grip trajectories. No SciPy, mesh fairing, decimation or length correction runs. The packed field belongs to the physics scene only. All five neutral renders use the same coordinates and a centred 0.32 mm inspection shell.

## Reproduce

Use Blender 5.3.1 from the project root with fresh destination folders.

```sh
blender -b --factory-startup -t 7 --python-exit-code 1 -P tools/suspend.py -- FloatCheck 4.96 -16 141 108 .036 .0015 5 1 .041 --stage-a --stagger .18 --compression 7 --close 82 --yaw -5 --float-field .142 .085 .32 124 --return-flow .55 --updraft .73 --crest 2.85
blender -b --factory-startup -t 11 --python-exit-code 1 -P tools/stage_a.py -- FloatCheck 126 qa-output/FloatViews --a2
```

The exact candidate is saved as `tools/stage-a2-f126.npy` (SHA-256 `19e503c00af5e8f8155e9a3205088b792b7dbe1836f4e24f3c3b6310b60bf8e4`). Keep `stage-a-f342.npy` and the shipped GLB separate. The two-pin source opens at frame one. Play sequentially to the candidate frame. The five-camera scene opens at the static snapshot.

## Checks

- The top edge peaks 39.8% along the cut, drops 38.1 cm to the trough at 71.3%, then rises 29.5 cm. Centreline depth changes by 70.9 cm between the two bends.
- Reopening the two-pin scene and simulating all 126 frames reproduced the saved coordinates exactly on the study machine. Every one of the 24 lengthwise paths stayed within 0.00079% extension. No individual lengthwise segment exceeded 0.00554% extension.
- Both the raw surface and the closed inspection shell passed triangle intersection checks. Front and 45° projections retained positive face orientation throughout the selected frame.
- The right corner is more open than in Image 2. The Edge view shows a wider, tilted fan where the sheet bends in depth.
