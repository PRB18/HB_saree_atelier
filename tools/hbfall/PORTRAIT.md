# HB Saree Atelier fitting

The offline website contains the full design. The Blender and GLB files contain the satin display form, a neutral textile, the two UV sets and the occlusion and thread maps. The browser applies the selected dye, zari, binding, motif, tassels, wrist joints, studio lighting and background. Rotation and fabric movement run in Three.js.

## Build the website

From the root of the project with Node 24, run `npm ci`, `npm test` and `npm run build`. Open `dist/index.html` locally in Chrome or Edge. The Blender asset is already exported. The optional browser checks need Playwright and Chrome.

## Rebuild the display form

Run the following commands in PowerShell from the project root with Blender 5.3, Python, NumPy, Pillow and SciPy available. Use a fresh output directory. The original fitting is at commit `6a7494b` and is also included in the source archive under `reference/Nivi.blend`. The sculpt expects that file's vertex order and original pose.

```powershell
$env:FIG = Join-Path (Get-Location) 'qa-output/portrait'
$env:HB_BAKE_DEVICE = 'CPU'
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
$base = 'reference/Nivi.blend'
& $blender --background --factory-startup $base --python-exit-code 1 -P tools/hbfall/portrait.py
& $blender --background --factory-startup "$env:FIG/Nivi.blend" --python-exit-code 1 -P tools/hbfall/occlusion.py
python tools/hbfall/denoise.py
& $blender --background --factory-startup $base --python-exit-code 1 -P tools/hbfall/portrait.py
python tools/hbfall/webp.py "$env:FIG/geometry.glb" studies/hbfall/Nivi.glb
Copy-Item -LiteralPath "$env:FIG/Nivi.blend" -Destination studies/hbfall/Nivi.blend
& $blender --background --factory-startup --python-exit-code 1 -P tools/hbfall/check_portrait.py
```

The first pass fits the surfaces. The second pass embeds the new occlusion bake. The geometry checks reject self-intersections and contact outside the waist tuck. The reimport check samples the tuck from 360 viewpoints and renders a neutral proof. Keep the hand joint planes and neck lip in `src/silk.ts` and `src/handloom.ts` aligned with the model when changing the pose.

The arm check samples cross-sections of the reimported mannequin every 10 mm and fits a line through their centres. It covers the forearm between the bent elbow and wrist, and the transition from the hanging wrist into the palm. The thresholds allow the wrist to widen naturally. The finger curl is outside the measured sections.

The comparison images are Chrome captures with the controls hidden. The arm comparison uses matching close-ups from the previous fitting and the corrected version.
