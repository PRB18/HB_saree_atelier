# Nivi fitting

The neutral static asset and review sheets live in `studies/hbfall`. Use `Nivi.glb` for delivery and keep `Nivi-uncompressed.glb` as the backup with raw geometry and the original PNG maps. The editable `Nivi.blend` also contains both packed 2K PNGs. White is the default tint. The eight material controls are checked by `smoke.cjs`. The Three.js configurator supplies the live silk, metallic picks, paisley embroidery and dyes. Generic GLB viewers show the base materials.

The shared Three.js loader in `src/model-loader.ts` accepts either embedded bytes and decoder files or a URL and decoder directory. For example, serve Three's `examples/jsm/libs/draco/gltf/` at `/draco/gltf/` and call `await loadModel('/models/Nivi.glb', {path:'/draco/gltf/'})`. GLTFLoader uses native browser WebP decoding for EXT_texture_webp. The backup works with viewers lacking these extensions.

The configurator embeds the compressed Nivi file directly. In On form and Fitting, `src/fitted-cloth.ts` joins the three silk primitives in memory. It retains the fitted atlas for motifs and decodes the four AO strips into continuous cloth coordinates for the adjustable borders, pallu and kuchus. The original GLB stays unchanged. Run `node tools/pallu.cjs` after building to check both models with the same designs.

For the black and maroon look, load `Nivi-Thread.png` as a linear, repeating Three.js texture with `flipY=false`. Pass it to `setWovenMotif(material, tile, threadHex)` from the same module for each saree slot. Its red, green and blue channels control the field, border and pallu yarns. The live colour remains on `material.color`. Use `setWovenMotif(material, null)` to switch back to plain silk before assigning a conventional colour map. The optional swatch is separate from the neutral GLB. The viewer applies the finish only to models marked `nivi-silk`.

## Levelled back and side tuck

The current fitting uses the scoop blouse below. The return sits 75–83 mm below its 1.318 m hem at stations 150–184. Only the upper outer wrap changes, with the correction easing out under the arm. To reproduce it, take `Nivi.blend` and `Nivi.glb` from `b5af544` as `Before.blend` and `Before.glb` in an empty FIG directory. Use the environment described below and run these steps from the repository root.

```powershell
blender -b --factory-startup "$env:FIG/Before.blend" --python-exit-code 1 -P tools/hbfall/waist.py
blender -b --factory-startup "$env:FIG/Fitting.blend" --python-exit-code 1 -P tools/hbfall/occlusion.py
python tools/hbfall/denoise.py
blender -b --factory-startup "$env:FIG/Fitting.blend" --python-exit-code 1 -P tools/hbfall/package_blouse.py -- --waist-only
```

The last command replaces the three Nivi assets after comparing all five non-saree meshes byte for byte and retesting the concealed edge on the decoded model.

## Scoop blouse and dori

This fitting starts at `b9b58bb` and keeps all three saree Draco buffers unchanged. The hidden upper border is masked only on the fitted chart. The lower hem and the open Fabric view still use the full border. The fitted shell has a level 1.318 m hem, a 1.65 mm facing and independent binding coordinates. The four blouse slots are `blouse_body`, `blouse_trim`, `blouse_embroidery` and `blouse_tassels`. The trim slot also dyes the tie and the tassel caps. Existing Nivi images outside this review document earlier cuts.

Run from the repo root with Blender 5.3.1 on PATH, a new scratch directory in FIG, system Python with NumPy, SciPy and Pillow, and Node with Chrome and Playwright. The packaging step replaces the three Nivi assets in this worktree after checking the decoded file. Run the commands individually and stop on any error.

```powershell
$env:PYTHON_BIN=(Get-Command python).Source
python -c "import os,pathlib,subprocess; root=pathlib.Path(os.environ['FIG']); [(root/('Before.'+ext)).write_bytes(subprocess.check_output(['git','show','b9b58bb:studies/hbfall/Nivi.'+ext])) for ext in ('blend','glb')]"
blender -b --factory-startup --python-exit-code 1 "$env:FIG/Before.blend" -P tools/hbfall/fit_blouse.py
blender -b --factory-startup --python-exit-code 1 "$env:FIG/Fitting.blend" -P tools/hbfall/occlusion.py
python tools/hbfall/denoise.py
blender -b --factory-startup --python-exit-code 1 "$env:FIG/Fitting.blend" -P tools/hbfall/package_blouse.py
blender -b --factory-startup --python-exit-code 1 studies/hbfall/Nivi.blend -P tools/hbfall/blouse_only.py
npm run build
node tools/hbfall/fitting.cjs after
node tools/hbfall/blouse-review.cjs
```

The blouse-only sample is written to `FIG/Blouse.glb`. For a paired capture, copy the built offline HTML from the unmodified `b9b58bb` worktree into `FIG/before.html` and run `node tools/hbfall/fitting.cjs before`. Both capture paths compare the embedded compressed model with the file on disk. The review-only camera can isolate the blouse or show it on the same form without changing the shipped viewer.

## Earlier shoulder fitting

The earlier Nivi files use the closed waist and collar from `3d9c924`. The shoulder pass edits positions on the existing sleeve heads, shoulder seam and the pallu at stations 252 through 284. It keeps both UV sets, all material assignments, the six live slots and both packed maps. The shoulder, pin and silhouette comparisons use the compressed files at matched camera positions. The pin sheet also hides the saree for a direct view of the two sleeve heads.

Use an empty FIG directory, Blender 5.3.1 on PATH, system Python with NumPy, SciPy and Pillow, and the same Chrome, Playwright and Three.js setup as below. Read the original files straight from Git to avoid fitting the shoulders twice.

```powershell
$env:PYTHON_BIN=(Get-Command python).Source
python -c "import os,pathlib,subprocess; root=pathlib.Path(os.environ['FIG']); [(root/('Before.'+ext)).write_bytes(subprocess.check_output(['git','show','3d9c924:studies/hbfall/Nivi.'+ext])) for ext in ('blend','glb')]"
blender -b --factory-startup --python-exit-code 1 "$env:FIG/Before.blend" -P tools/hbfall/shoulder.py
if ($LASTEXITCODE) { throw 'Shoulder fitting failed' }
$env:ANGLES="capFront capSide capBack capAbove pin bare front side back"
$env:SCALE="1.25"
$env:STUDY="restored"
node tools/hbfall/smoke.cjs
$env:STUDY="after"
node tools/hbfall/smoke.cjs
$env:STUDY="shoulders"
python tools/hbfall/compare.py
$env:STUDY=$null
$env:ANGLES=$null
```

The export checks the two shoulder outlines, compares the blouse intersections to the original, and reopens the compressed GLB to test the continuous cloth, the concealed waist edge and the original WebP data. The five earlier comparison sheets and browser screenshots below document the pre-shoulder fitting.

## Rebuild the earlier closed-waist fitting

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
blender -b "$env:FIG/Pressed.blend" --python-exit-code 1 -P tools/hbfall/refine.py
blender -b "$env:FIG/Fitted.blend" --python-exit-code 1 -P tools/hbfall/occlusion.py
python tools/hbfall/denoise.py
python tools/hbfall/weave.py
$env:PYTHON_BIN=(Get-Command python).Source
blender -b "$env:FIG/Fitted.blend" --python-exit-code 1 -P tools/hbfall/package.py
python tools/hbfall/distortion.py
Copy-Item "$env:FIG/swatch.png" studies/hbfall/Nivi-Thread.png
node tools/hbfall/smoke.cjs
python -c "import os,pathlib,subprocess; (pathlib.Path(os.environ['FIG'])/'Before.glb').write_bytes(subprocess.check_output(['git','show','9dfa665:studies/hbfall/Nivi.glb']))"
$env:SCALE="1.25"
$env:STUDY="before"
node tools/hbfall/smoke.cjs
$env:STUDY="after"
node tools/hbfall/smoke.cjs
$env:STUDY=$null
python tools/hbfall/compare.py
```

To work from the pre-export Base.blend already in FIG, start at measure_form.py. The first set_cut.py call records the fitted triangle diagonals. The second one applies the new loom. On systems without Segoe UI, set HB_FONT to a TrueType font. Chrome, Playwright and Three.js are needed for the loopback test. THREE_ROOT can point to an existing Three.js installation.

## Checks

The original textile measures 5.5 × 1.15 m, with 368 × 78 quads. The visible edge starts under the arm. The tucked section shares the body material. The sleeve pass smooths the two elbow regions using a local bi-Laplacian, checks for new surface intersections and retains the original topology. The final pass seats the top row just inside the bodice, separates the hidden lining, laps the collar and rounds the cuffs. Only the front hem gains new samples. The 4,080 extra triangles use linear interpolation in the original two UV layouts. Back seams share the blouse body dye.

UV0 now packs metric charts. The body has two relief cuts in the inner wrap and a pleat return. The five straight rectangular trims and end panel have independent axis-aligned boundaries. Arc length determines the trim spans. The rectangular solve allows interior coordinates to relax with the weave. For a 50 mm square checker use 110 × 44 cells across the atlas, or 55 × 22 repeats for a 2 × 2 tile. That ratio describes the packed UV space. Physical fabric dimensions have not changed. UV1 is reserved for baked AO. The fresh 2K Cycles bake is filtered on the small garment islands. The periodic 2K thread normal is stored losslessly in WebP.

The package script reads the Draco mesh back, checks the six material slots, UV winding, floor contact, budget and non-adjacent cloth intersections. The tuck check casts rays to the concealed edge from 72 azimuths at five elevations. Exposure tests a centroid and three interior points per face from six review directions. A hit on any ray counts the whole triangle as visible. Distortion is the larger absolute departure from 1 of the two principal length scales, weighted by world-space triangle area for percentile reporting. Independent rectangular charts can interrupt continuous artwork at their joins.

The five Nivi-Compare sheets use paired Chrome captures of the 9dfa665 and revised compressed files at fixed camera positions. The browser checks load only the Draco and WebP asset, verify both UV channels, map dimensions and live swaps for all six material slots, then capture Nivi-WebGL, Nivi-Elbows and Nivi-Left-Shoulder. The Cycles sheets Nivi-Black-Maroon, Nivi-Shoulder, Nivi-Ivory-Gold and Nivi-UV show the preceding 82eae78 fitting. Nivi-Clay and Nivi-Silk are the earlier 3bcb229 reviews.
