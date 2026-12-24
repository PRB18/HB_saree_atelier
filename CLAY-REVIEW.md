# HB fitting study

The approval checkpoint covers the shape at the sample measurements. The live app is unchanged. The study uses a headless display form, a separate stand-collar blouse with full sleeves and a six-pleat Nivi drape. This is a single posed sample. Physical tailoring accuracy, other sizes, textile registration, runtime shading and phone performance still require validation.

## Current website

The baseline was run from 7e1967a. The visible controls are in `src/main.ts`, `src/editor.ts` and `src/index.html`. The choices and ranges come from `src/domain.ts`.

| Selection | Effect in the baseline |
| --- | --- |
| Banarasi, Kanjivaram, Chanderi, Organza | Adjusts weight, stiffness, moving folds, transparency and sheen. Chanderi and Organza have partial transparency. |
| Peacock teal, Sindoor red, Rosewater, Saffron, Champagne, Sage, Midnight blue, Aubergine, custom colour | Changes the dye. Tonal thread also follows the dye. |
| Buti, Paisley, Lotus, Plain, Jaal, Asavali, Peacock, Temple, Ashrafi, Mayilkan, Parrot, Gaj, Poppy, Jali, Rudraksha, Hamsa, Gulab, Chinar, Patola, Kalka bel | Selects the motif on the body and ornamental pallu. Plain leaves the border. |
| New or existing tile, saved motifs, pen, eraser, stamp, mirror, undo, redo, clear | Modifies the repeating artwork. Brush and eraser widths run from 3 to 50 and stamp size from 18 to 185 on a 512-unit tile. |
| Offset, Grid, Trellis, motif size 40–155%, spacing 60–180%, rotation −180° to 180° | Changes the repeat arrangement, dimensions and angle. |
| Fine, Classic, Grand | Sets nominal body border widths of 4.7, 11.2 and 17.6 cm. |
| Gold, Silver, Copper, Tonal | Changes the zari colour. |
| Height, bust, waist, hips, shoulder width, waist to hem | Rescales the display form, drop and garment. |
| Blouse length, sleeve length | Changes the blouse hem and cuff position. There is no neckline selector. The existing sleeve range ends at 40 cm, so wrist length will need an explicit default when integrating the model. |
| Saree length 450–700 cm and width 90–155 cm | Changes estimated pleat allowance, pallu length, spread and pattern scaling. |
| Centimetres, inches, sample measurements, clear sizes | Changes the input units or values. |
| Fabric or On form, Full drape, Pallu, Border, Fabric close-up, Detail, pan, zoom, drag rotation, auto-rotate, reset, full screen, breeze play or pause | Changes framing, motion and display mode. |
| Name, phone or email, occasion, notes, save, load, print or PDF, download consultation file | Records a consultation. These fields don't change the geometry. |

## Construction issues

The original Blender export separates Wrap, Pleats, Sash and Train. Their independent deformation in `src/view.ts` and `src/drape.ts` produces a closed skirt and a short diagonal band. Mesh-specific grain mapping in `src/grain.ts` and `src/silk.ts` changes motif scale at transitions. The shader blends a metal colour through the design mask without corresponding thread height. Analytical highlights, a single depth pass and a CSS floor shadow make contact hard to read. The suspended silk folds back on itself.

## Approval scope

The new Blender experiment uses an initially dressed sheet, tucks, soft fold constraints, a pinned shoulder, gravity, collision surfaces, self-contact and a floor. The hem clearance is reduced after simulating. The loom coordinates are attached before simulation. They mark a nominal 5.5 × 1.15 m textile. The solver takes the initial pleated geometry as its rest shape, so exact flat-pattern strain has not been certified. No reference artwork, client records or pattern colours are baked into the study.

## Reproduce the clay checkpoint

Blender 5.3.1, local background runs. Run from the project root with a fresh output folder for each run. The base simulation was evaluated at frame 19. The settle step lays the inner edge over the seat, aligns the compressed tuck and shapes the hand against the cloth. The geometry check tests the evaluated saree against the visible meshes and non-adjacent faces in this pose. It is not a guarantee for future measurement changes.

```powershell
blender -b --factory-startup -t 10 --python-exit-code 1 -P tools/study.py -- base 19 680
blender -b qa-output/base/Clay.blend --python-exit-code 1 -P tools/settle.py -- finished
blender -b qa-output/finished/Clay.blend --python-exit-code 1 -P tools/inspect_clay.py
blender -b qa-output/finished/Clay.blend --python-exit-code 1 -P tools/render_clay.py
blender -b qa-output/finished/Clay.blend --python-exit-code 1 -P tools/export_clay.py
node tools/board.cjs finished/review
```

The board uses the same Playwright and local Chrome setup as the existing viewer tests. The grey GLB in `studies/nivi` is a compressed, static reference. It hasn't been wired into the active viewer. It has no animation clips or baked artwork. Its size says nothing about a device's frame rate.
