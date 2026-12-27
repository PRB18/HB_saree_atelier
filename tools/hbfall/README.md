# Nivi fitting

The neutral static asset and review sheets live in `studies/hbfall`. Use `Nivi.glb` for delivery and keep `Nivi-uncompressed.glb` as the backup with raw geometry and the original PNG maps. The editable `Nivi.blend` also contains both packed 2K PNGs. White is the default tint. The six names in `smoke.cjs` are the material controls.

The shared Three.js loader in `src/model-loader.ts` accepts either embedded bytes and decoder files or a URL and decoder directory. For example, serve Three's `examples/jsm/libs/draco/gltf/` at `/draco/gltf/` and call `await loadModel('/models/Nivi.glb', {path:'/draco/gltf/'})`. GLTFLoader uses native browser WebP decoding for EXT_texture_webp. The backup works with viewers lacking these extensions. This study does not replace the configurator's embedded model.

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
$env:PREPARE_SLEEVES="1"
blender -b "$env:FIG/Runtime.blend" --python-exit-code 1 -P tools/hbfall/sleeves.py
$env:PREPARE_SLEEVES=$null
python tools/hbfall/sleeves.py
blender -b "$env:FIG/Runtime.blend" --python-exit-code 1 -P tools/hbfall/sleeves.py
blender -b "$env:FIG/Pressed.blend" --python-exit-code 1 -P tools/hbfall/occlusion.py
python tools/hbfall/weave.py
$env:PYTHON_BIN=(Get-Command python).Source
blender -b "$env:FIG/Pressed.blend" --python-exit-code 1 -P tools/hbfall/package.py
python tools/hbfall/distortion.py
$env:SIZE="1680"
$env:MODES="noir check ivory"
blender -b studies/hbfall/Nivi.blend --python-exit-code 1 -P tools/hbfall/proofs.py
python tools/hbfall/boards.py
node tools/hbfall/smoke.cjs
```

To work from the pre-export Base.blend already in FIG, start at measure_form.py. The first set_cut.py call records the fitted triangle diagonals. The second one applies the new loom. On systems without Segoe UI, set HB_FONT to a TrueType font. Chrome, Playwright and Three.js are needed for the loopback test. THREE_ROOT can point to an existing Three.js installation.

## Checks

The original textile measures 5.5 × 1.15 m, with 368 × 78 quads. The visible edge starts under the arm. The tucked section shares the body material. The sleeve pass smooths the two elbow regions using a local bi-Laplacian, checks for new surface intersections and retains the original topology. The front fan, mannequin and rest of the blouse keep their geometry.

UV0 now packs metric charts. The body has two relief cuts in the inner wrap and a pleat return. The five straight rectangular trims and end panel have independent axis-aligned boundaries. Arc length determines the trim spans. The rectangular solve allows interior coordinates to relax with the weave. For a 50 mm square checker use 110 × 44 cells across the atlas, or 55 × 22 repeats for a 2 × 2 tile. That ratio describes the packed UV space. Physical fabric dimensions have not changed. UV1 is reserved for baked AO. The preview thread mask in FIG is temporary and the export has no colour texture.

The package script reads the Draco mesh back, checks the six material slots, UV winding, floor contact, budget and non-adjacent cloth intersections. Exposure tests a centroid and three interior points per face from six review directions. A hit on any ray counts the whole triangle as visible. Distortion is the larger absolute departure from 1 of the two principal length scales, weighted by world-space triangle area for percentile reporting. The side hem transition is the largest remaining local error. Independent rectangular charts can interrupt continuous artwork at their joins.

The browser checks load only the Draco and WebP asset, verify both UV channels, map dimensions and live swaps for all six material slots, then capture Nivi-WebGL, Nivi-Elbows and Nivi-Left-Shoulder. The Cycles sheets Nivi-Black-Maroon, Nivi-Shoulder, Nivi-Ivory-Gold and Nivi-UV show the preceding 82eae78 fitting. Nivi-Clay and Nivi-Silk are the earlier 3bcb229 reviews.
