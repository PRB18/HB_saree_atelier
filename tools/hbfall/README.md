# Nivi fitting

The neutral static asset and review sheets live in `studies/hbfall`. The web viewer is unchanged. For a standalone viewer, load the GLB with Draco support, use white as the default tint, and keep AO on UV1. The six names in `smoke.cjs` are the material controls. The gold and maroon proofs use temporary thread colours.

## Rebuild

Use Blender 5.3, system Python with NumPy, SciPy and Pillow, and an empty scratch directory in the FIG environment variable. Run the following from the repository root. Blender must be on PATH. The fitted starting form is included so regenerating the cloth does not require the original HBFall project. The optional sculpt script records how that form was derived from the original Clay.blend.

```powershell
python tools/hbfall/pattern.py
blender -b studies/hbfall/source/Form.blend --python-exit-code 1 -P tools/hbfall/dress.py
blender -b "$env:FIG/Dressed.blend" --python-exit-code 1 -P tools/hbfall/simulate.py
blender -b "$env:FIG/Dressed.blend" --python-exit-code 1 -P tools/hbfall/finish.py
blender -b "$env:FIG/Static.blend" --python-exit-code 1 -P tools/hbfall/runtime.py
Copy-Item -LiteralPath "$env:FIG/Runtime.blend" -Destination "$env:FIG/Base.blend"
blender -b "$env:FIG/Base.blend" --python-exit-code 1 -P tools/hbfall/measure_form.py
python tools/hbfall/tailor.py
blender -b "$env:FIG/Base.blend" --python-exit-code 1 -P tools/hbfall/set_cut.py
python tools/hbfall/loom.py
blender -b "$env:FIG/Base.blend" --python-exit-code 1 -P tools/hbfall/set_cut.py
blender -b "$env:FIG/Runtime.blend" --python-exit-code 1 -P tools/hbfall/exposure.py
blender -b "$env:FIG/Runtime.blend" --python-exit-code 1 -P tools/hbfall/occlusion.py
python tools/hbfall/weave.py
blender -b "$env:FIG/Runtime.blend" --python-exit-code 1 -P tools/hbfall/package.py
python tools/hbfall/distortion.py
$env:SIZE="1680"
$env:MODES="noir check ivory"
blender -b studies/hbfall/Nivi.blend --python-exit-code 1 -P tools/hbfall/proofs.py
python tools/hbfall/boards.py
node tools/hbfall/smoke.cjs
```

To work from the pre-export Base.blend already in FIG, start at measure_form.py. The first set_cut.py call records the fitted triangle diagonals. The second one applies the new loom. On systems without Segoe UI, set HB_FONT to a TrueType font. Chrome, Playwright and Three.js are needed for the loopback test. THREE_ROOT can point to an existing Three.js installation.

## Checks

The original textile measures 5.5 × 1.15 m, with 368 × 78 quads. The visible edge starts under the arm. The tucked section shares the body material. The approved front fan, blouse and mannequin keep their geometry.

UV0 now packs metric charts. The body has two relief cuts in the inner wrap and a pleat return. The five straight rectangular trims and end panel have independent axis-aligned boundaries. Arc length determines the trim spans. The rectangular solve allows interior coordinates to relax with the weave. For a 50 mm square checker use 110 × 44 cells across the atlas, or 55 × 22 repeats for a 2 × 2 tile. That ratio describes the packed UV space. Physical fabric dimensions have not changed. UV1 is reserved for baked AO. The preview thread mask in FIG is temporary and the export has no colour texture.

The package script reads the Draco mesh back, checks the six material slots, UV winding, floor contact, budget and non-adjacent cloth intersections. Exposure tests a centroid and three interior points per face from six review directions. A hit on any ray counts the whole triangle as visible. Distortion is the larger absolute departure from 1 of the two principal length scales, weighted by world-space triangle area for percentile reporting. The side hem transition is the largest remaining local error. Independent rectangular charts can interrupt continuous artwork at their joins.

The current reviews are Nivi-Black-Maroon, Nivi-Shoulder, Nivi-Ivory-Gold, Nivi-UV and Nivi-WebGL. Nivi-Clay and Nivi-Silk are the earlier 3bcb229 reviews.
