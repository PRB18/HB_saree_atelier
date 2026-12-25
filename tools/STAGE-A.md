# Fabric · Round 3 · Stage A

The website still uses the Round 2 asset. This experiment outputs a separate physics study. Use fresh paths for further tests. In Blender coordinates the hanging height is Z and the depth offset is along Y.

Run with Blender 5.3.1 from the repository root. The simulation records raw evaluated coordinates every third frame.

```sh
blender -b --factory-startup -t 10 --python-exit-code 1 -P tools/suspend.py -- StageA 5.30 0 342 108 .04 .0015 5 1 0 --stage-a --wind .15 --crossflow --stagger .24 --compression 7 --close 84 --yaw -10 --gust .0006
blender -b --factory-startup -t 10 --python-exit-code 1 -P tools/stage_a.py -- StageA 342 qa-output/ReviewA3
```

The initial test used a 5.29 m span, 0.28 m stagger, 12° pitch, tension 120, compression 10, shear 7, air damping 0.0025 and bending 0.0015. At frame 180 the upper edge dropped 47.5 cm and the centre billowed into one large fold. The measured warp lengths ranged from 5.49995 to 5.50003 m. No length guard was needed.

The review uses R3A11, a flat 109 × 24 vertex cut turned −10° before release. Two level grips close until frame 84. The cross draft and turbulence both end at frame 72. Air damping was increased to 0.04 to reduce swing after release. Both the chosen frame and the editable source are in the study folder as f342.npy and Two pins.blend. That blend starts at frame one and has a live simulation. The render script uses the saved coordinates directly. Drape.blend preserves the selected snapshot and cameras. The camera aspect ratios are specified in stage_a.py. Only the inspection render has a 0.32 mm solidify modifier.

The snapshot is a candidate for the visual resting pose. Mean displacement between frames 312 and 342 was 9.0 mm, with a local peak of 56.1 mm. The simulation is still settling. No geometry filtering, secondary solve, reduction or cloth export was used.
