# HB Saree Atelier

A single-page design and consultation site for HB. The production project is **hb-saree-atelier** on Vercel, linked to **PRB18/HB_saree_atelier** on GitHub. The website is accessible to anyone with the URL. This repository is public. Use the site on an authorised device and keep personal client material out of this repository.

Run the build instructions below or use the standalone release. The ready-to-open site is in `dist/index.html`. Open that file directly in a recent desktop Chrome or Edge browser with graphics acceleration enabled. The file includes its own fonts, 3D models, and application code. No login, network connection, or Blender installation is needed for appointments.

See the [current design, artwork, and verification guide](COUTURE.md) for the latest controls and the rebuild steps for the editable Blender scene.

## Running a consultation

Design opens with a front view. Use **Draped** for the mannequin or **Floating** for the suspended saree. Both wait for you to start a turn. Select **360°** for a continuous turn and tap the preview to stop. The separate play and pause control adjusts the breeze.

The sliders icon opens the sunlit studio, green velvet and ivory backdrops. On the mannequin, you can also choose matte black or bronze. These viewing preferences stay separate from the saved design. Select **Border**, **Weave** or **Pallu** for a close-up. Select the same thumbnail again to return.

1. Choose a weave and colour in **Fabric**. The eyedropper opens the system colour picker. Use **Motifs**, **Pallu & border** and **Blouse** in any order. Select **Edges & tassels** for detailed finishing. Undo and redo cover the last 40 design changes. On a phone, the menu includes those actions and the arrow beside the tabs expands the editor.
2. Use **Measurements** to record blouse and sleeve lengths, then the saree length and width in centimetres or inches. The reference cloth is 550 × 115 cm. Client information is optional.
3. Open **Fitting** for a summary and printable consultation sheet. The display form stays the same size. **Save** stores a design in the current browser. In **Saved designs**, use **Download current file** and **Import file** to transfer a consultation between locations.
4. Use Print / PDF on the fitting page for a sheet with the front view, choices, measurements and client notes. If the print dialog includes browser headers and footers, turn them off to omit the local file path. Long notes can flow onto a second sheet.

Drag sideways or swipe horizontally on a trackpad to rotate at any zoom. Drag vertically to shift the garment. Scroll or pinch over a detail, use the **+** and **−** buttons or drag the desktop zoom slider. Double-click or double-tap the cloth to inspect that spot at 300%. Repeat to fit the whole piece. Use **Pan** to move around the fabric or **Rotate** to turn at the same magnification. Two fingers together pan while zoomed in. Press the percentage to recentre the whole drape at its current angle. Choose **Reset view** to return to the front.

With the preview focused, use + and − to zoom from 60% to 1200%. The arrow keys rotate and tilt in full view. When zoomed in, they follow the selected Pan or Rotate control. Space toggles continuous rotation, Home resets the view and Escape exits expanded view. Reduced motion preferences disable the initial fabric movement. When WebGL 2 is unavailable the site shows a flat study and preserves data entry. Retry 3D preview after restoring graphics support.

### Blouse colours

Select **Blouse** in Design. The raw silk defaults to a deeper shade of the saree. Its border follows the zari choice. Change **Blouse**, **Border**, **Embroidery** and **Tassels** individually. **Match saree** returns the blouse to automatic matching and restores the garnet accents. Saved designs, HB-1 files and print summaries retain custom colours. Earlier blouse choices use the same three indices and now select raw silk, matte silk and velvet.

## Motif studio

Select **Motifs** in Design to explore the collection. Open **Motif library** for filters and saved motifs. Choose an artwork and select **Edit selected motif**, or start with **New motif** on the main screen. The pen, eraser, mirrored drawing and stamps work with mouse, touch or pen input. Focus the tile and use the arrow keys plus Space to place keyboard marks. A stamp uses the design selected in the stamp menu. Adjust the repeat layout, size, rotation and spacing while viewing the fabric. Apply motif keeps the work in the current consultation. Save to library keeps a separate named copy for future consultations. Cancel restores the previous consultation motif.

In **Floating**, open the detail menu to inspect the fabric. When zoomed in, select **Pan** to move the fabric horizontally and vertically. Select **Draped** to check the fitted silhouette without leaving the design screen.

### Research behind the collection

The 19 original line drawings and plain option form a starter collection. The drawings are interpretations. They do not certify the regional origin of a textile or reproduce museum images.

- The [District Varanasi account of Banaras brocades](https://varanasi.nic.in/district-produce/banarasi-saree/) describes the floral forms and lattice patterns that informed the vine and trellis studies.
- The [CSMVS Paithani sari](https://artsandculture.google.com/asset/paithani-sari/9QEatI4A1nRY3Q?hl=en) informed the flowering vine, bird, coin and bangle motifs.
- [Dastkari Haat Samiti’s Kanchipuram study](https://artsandculture.google.com/story/kanchipuram-the-city-of-temples-and-silk/GwURg_BDf2ZpLw) informed the temple, bead and peacock-eye drawings.
- The [CSMVS Patola sari](https://artsandculture.google.com/asset/patola-sari/KAEYO2dt01FNUQ?hl=en) and [MAP’s Vagh Haathi Bhat sari](https://artsandculture.google.com/asset/patola-vagh-haathi-bhat-sari-unknown-maker-s/-AFGgVruxAg-Gw) informed the animal studies and geometric setting.

## Client information

Save design stores a copy only in the current browser profile. Use the bookmark menu to save a draft, open or delete a saved design, download a JSON file, or import a previously downloaded consultation. Downloading a file is independent of saving a design in the browser. Offline files and the production domain use separate storage. To move between them, download a consultation file on one and import it on the other. Artwork is included in that file. The app stores dimensions in centimetres internally and records the preferred display unit.

Keep the site in a stable location. Local file storage can vary between browsers and paths, and clearing browser data or ending private browsing can erase saved designs. Keep an authorised backup using Download consultation file. This site has no server-side client database or automatic syncing. Saved designs and downloaded files are unencrypted. Anyone using the profile or holding the exported file can read the client information. Obtain consent and use a protected device. Deleting a saved design leaves exported copies untouched.

## Scope of the 3D preview

The fabric studies, palette and motifs are illustrative starting points. Select actual textiles and confirm colours with physical swatches. The mannequin is a single posed MPFB figure, with a scoop-neck blouse, a deep U back, a tied dori and one continuous sheet of cloth. The exported Blender models supply the folds at rest. Browser motion is layered on those folds. The blouse and sleeve lengths are order details. Imported consultations retain design and garment fields and ignore legacy body fields. Confirm final fit and lengths in person.

The rectangular UV chart runs from the tucked end at U = 1 to the pallu at U = 0. Its bounds correspond to 5.50 × 1.15 m. The browser generates colour, motifs and zari at runtime. On form and Fitting use the [compressed Nivi model](tools/hbfall/README.md) with a separate fitted atlas for the body motifs. The live colour and edge controls apply to both the hanging fabric and the mannequin.

### Floating view

In full view, hold Shift while dragging vertically with a mouse to tilt the fabric. With the canvas focused, use four up or down arrow presses for the top or underside and four right arrow presses for the pallu end. Press Home to reset. Reduced motion starts with the fabric at rest. Press Play to enable movement.

Round 3 uses the approved Blender coordinates from frame 126 of A2study28, stored in `tools/stage-a2-f126.npy`. The 109 × 24 grid hangs from two grips separated by 4.96 m horizontally, 0.18 m in depth and 0.082 m in height. All four fabrics share this rest shape. The export keeps the original triangulation and adds a 0.32 mm closed skin. It skips mesh filtering, subdivision and secondary solvers. See [the Stage A2 study](tools/STAGE-A2.md) for the simulation.

The second UV channel stores contact visibility and side metadata. In `src/suspension.ts`, coupled pendulum angles respond to turns and settle back to a low-amplitude travelling wave. The derivative of the combined rotation updates the normals. Pause freezes the pose. Reset clears the turn response. Each of the 29 bundles in `src/knots.ts` has three anchors on the pallu edge, a binding, a bead and 30 free strands. The strands mix two lag responses and use the selected zari and dye. Fabric uses RGBA4 design masks and a shared yarn map. Directional studio reflections and the woven return are scoped to the open sheet.

To reproduce the asset with Blender 5.3.1, run this command from the repository root with a fresh directory name. It checks the source hash, reimports the compressed GLB and verifies UV bounds, all 2,616 neutral points and self-intersections. Outputs stay in `qa-output/Result` for inspection.

```sh
blender -b --factory-startup -t 10 --python-exit-code 1 -P tools/hanging_export.py -- Result --stage-a2
```

After building the app, use Playwright and installed Chrome to run `node tools/flight-review.cjs qa-output/Orbit` for a local gallery and `node tools/flight-motion.cjs` for a drag, settle and frame submission check. Mobile emulation uses the host GPU.

## Development

Use Node.js 24 and npm in the project root.

```sh
npm ci
npm test
npm run build
npm start
```

The optional local server listens on 127.0.0.1 port 4173. It serves the site at http://127.0.0.1:4173/ and responds to /health. Stop it with Ctrl+C. A page opened via the local server has its own browser storage, separate from the directly opened file.

- `src/domain.ts` contains the options, measurement definitions, conversions and validation rules.
- `src/main.ts` handles navigation, form entry, browser storage, JSON and printing.
- `src/view.ts` loads the GLBs in Three.js, generates shader materials, loads the fixed form, and handles camera movement and wind.
- `src/drape.ts` centres the fixed model without changing vertices.
- `src/editor.ts` implements the drawing tile and local library.
- `src/weave.ts` draws the swatches and repeating pattern textures procedurally.
- `src/index.html` and `src/app.css` provide the layout. Use the built HTML for viewing.
- `src/studio.ts` prepares the HDR environment and switches lighting between the fitting and the hanging fabric. `src/closeups.ts` renders the detail buttons from the live materials using the same WebGL context.
- `build.mjs` inlines the models, both WebP backdrops, fonts and bundled script. Third-party licence notices are included in the generated HTML.
- Run `node tools/workspace.cjs` for the desktop and mobile editor, tab navigation, undo and redo, trackpad rotation, stable zoom controls and layout checks.
- Run `node tools/atelier.cjs` after building to test both finishes, backdrop colour isolation, close-up updates and full-turn clearance. Use `node tools/flight-motion.cjs` for user-initiated turns, touch stop and fabric motion. Run `node tools/camera.cjs` for interrupting transitions, zoom limits, pinch, mode switches and a complete turn at maximum zoom.
- `tools/domain.test.mjs` tests units, defaults, validation and summaries. For optional end-to-end testing, install Playwright locally with `npm install --no-save --package-lock=false playwright` and use an installed Chrome browser. Run `node tools/browser.cjs` and `node tools/editor.cjs` after building. It uses synthetic data in isolated contexts and writes screenshots and a test PDF to `qa-output`.

## Release

Push reviewed changes to main to trigger the connected Vercel build. The build uses the committed GLBs. Blender and browser testing tools are not required on Vercel. Only the generated dist folder is served. Inspect the production deployment and check the public URL after publishing. If a release needs to be undone, promote the last known good production deployment on Vercel and revert the affected commit in Git.

## Blender source

The floating model uses the settled chart in `assets/flight.npy` and the interactive surface in `src/cascade.ts`. The old `tools/loom.py`, `assets/Atelier.blend` and `assets/fitting.glb` are legacy files. The fitting uses `assets/atelier-clay.glb`. The build embeds the Three.js Draco decoder for offline use.

[MPFB 2.0.18](https://extensions.blender.org/add-ons/mpfb/) is a build-time tool only. The anatomical base, morph targets and game rig are from the [CC0 core](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md). No external asset packs were used. Verify the extension archive SHA-256 against `c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad`. Extract the extension contents under `qa-output/mpfb/` so that the manifest is directly inside it. Create the `qa-output/anatomy` directory.

Reproduce in Blender 5.3.1 from the project root. Use fresh output directories for new studies. Blender Cloth results can vary slightly between runs.

```sh
blender -b --factory-startup -t 10 --python-exit-code 1 -P tools/anatomy.py -- anatomy
blender -b --factory-startup -t 10 --python-exit-code 1 -P tools/study.py -- silk03 22 500
blender -b qa-output/silk03/Clay.blend --python-exit-code 1 -P tools/settle.py -- form10
blender -b qa-output/form10/Clay.blend --python-exit-code 1 -P tools/relax_uv.py -- Atelier
blender -b qa-output/Atelier/Clay.blend --python-exit-code 1 -P tools/inspect_clay.py
blender -b qa-output/Atelier/Clay.blend --python-exit-code 1 -P tools/render_clay.py -- Atelier 1220
blender -b qa-output/Atelier/Clay.blend --python-exit-code 1 -P tools/export_clay.py
node tools/board.cjs Atelier/review
```

The study uses a pre-folded initial condition, gravity, collision and pinning. The finishing step adjusts the tuck, shoulder returns and hem directly on the same grid. Reimporting the compressed export verifies UV bounds, excludes textures and animations, and checks intersections on the triangulated mesh. Review the five frames before copying the new GLB to `assets/atelier-clay.glb`.

### Heavy handloom clay review

Start with the previous study in `qa-output/Atelier/Clay.blend`. Keep the solver output folders separate from the original. Use Blender 5.3.1 for the cloth solve and system Python with NumPy and SciPy for the two numerical steps. Use the same project root as above.

```sh
blender -b qa-output/Atelier/Clay.blend -t 10 --python-exit-code 1 -P tools/resim_upper.py -- heavy01 20
blender -b qa-output/Atelier/Clay.blend --python-exit-code 1 -P tools/finish_upper.py -- fall12 heavy01 20
blender -b qa-output/fall12/Clay.blend --python-exit-code 1 -P tools/uv_stage.py -- LoomE
python tools/silk_faces.py LoomE
python tools/metric_uv.py LoomE 50
blender -b qa-output/fall12/Clay.blend --python-exit-code 1 -P tools/assemble_clay.py -- HBFall LoomE
blender -b qa-output/HBFall/Clay.blend --python-exit-code 1 -P tools/inspect_clay.py
blender -b qa-output/HBFall/Clay.blend --python-exit-code 1 -P tools/measure_silk.py -- FallAudit
blender -b qa-output/HBFall/Clay.blend --python-exit-code 1 -P tools/export_clay.py
blender -b qa-output/HBFall/Clay.blend --python-exit-code 1 -P tools/render_clay.py -- HBFall 1240
blender -b qa-output/HBFall/Clay.blend --python-exit-code 1 -P tools/checker_review.py -- HBFall 1240
node tools/board.cjs HBFall/review
node tools/board.cjs HBFall/review checker
```

The 840 g whole-saree mass is a working estimate for a heavy silk. A [Kanchipuram handloom listing](https://sriharidevsilks.com/en-us/products/shs11219-kanchipuram-pure-handloom-silk-sari) quotes 950 g with an attached 80 cm blouse piece. We distribute the estimate across the original vertices. The selected solve uses gravity of 9.81 m/s², 15 quality steps, seven collision steps, self-contact and angular bending stiffness of 0.0015. These parameters are artistic approximations. The final pose transfers solver motion to the pre-pleated surface and corrects contact under the shoulder tack. The front fan and the section on the floor retain their original control points. The final blouse includes further cuff and sleeve-seam finishing.

The stretch check divides the 3D length of each unique edge on the triangulated centre surface by its UV length in metres. It counts each edge once and omits the reverse and rim. A value below 1 means compression. The constrained numerical pass follows Blender's stretch minimizer and rejects flipped triangles. The UV solve uses the centre surface after thickening, and both sides share the same chart. The upper and lower bounds of the whole rectangular chart do not guarantee uniform local scale.
