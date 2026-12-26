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
blender -b "$env:FIG/Runtime.blend" --python-exit-code 1 -P tools/hbfall/occlusion.py
python tools/hbfall/weave.py
blender -b "$env:FIG/Runtime.blend" --python-exit-code 1 -P tools/hbfall/package.py
blender -b studies/hbfall/Nivi.blend --python-exit-code 1 -P tools/hbfall/proofs.py
python tools/hbfall/boards.py
node tools/hbfall/smoke.cjs
```

Set SIZE to 1680 for the original proof resolution. On systems without Segoe UI, set HB_FONT to a TrueType font. Chrome, Playwright and Three.js are needed for the loopback test. THREE_ROOT can point to an existing Three.js installation.

## Checks

The loom measures 5.5 × 1.15 m. Its 368 × 78 quads include two 80 mm selvedges and a 420 mm end panel. The first UV set is assigned before posing and stays fixed. Construction.blend in FIG retains the simulation setup. The final fit slides vertices along the settled warp, retaining the original topology. The second UV set is for ambient occlusion.

The export test reads the Draco mesh back, checks the triangle budget, UV winding, floor contact and collisions, then prints the principal length scales relative to the flat panel. A value of 1 means unchanged length. The cloth is compressed across the shoulder and train, with some stretch along the bias. The UV checks do not certify uniform physical motif size. Review the checker sheet before using a print where registration is critical.
