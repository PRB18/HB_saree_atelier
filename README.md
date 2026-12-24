# HB Saree Atelier

A single-page design and consultation site for HB. The production project is **hb-saree-atelier** on Vercel, linked to **PRB18/HB_saree_atelier** on GitHub. The website is accessible to anyone with the URL. The source repository is private. Use the site on an authorised device and keep personal client material out of this repository.

Run the build instructions below or use the standalone release. The ready-to-open site is in `dist/index.html`. Open that file directly in a recent desktop Chrome or Edge browser with graphics acceleration enabled. The file includes its own fonts, 3D models, and application code. No login, network connection, or Blender installation is needed for appointments.

## Running a consultation

1. Select a fabric, colour, motif, border width and zari finish. The plus sign beside the colour palette opens the system colour picker. Drag the model to inspect the other side. Use the controls to zoom, rotate continuously, pause motion, or expand.
2. Choose **Details** to record blouse and sleeve lengths, then saree length and width in centimetres or inches. The reference cloth is 550 × 115 cm. Client information is optional.
3. Open **Fitting** to rotate the fixed clay form. Return to Design and choose the floating fabric for live colours and motifs. The plus sign in the header starts a new consultation.
4. Use Print / PDF on the fitting page for a sheet with the front view, choices, measurements and client notes. If the print dialog includes browser headers and footers, turn them off to omit the local file path. Long notes can flow onto a second sheet.

Keyboard controls when the preview has focus are Left and Right to rotate, + and − to zoom, Space for continuous rotation, and Home to reset. Escape exits expanded view. Reduced motion preferences disable the initial fabric movement. When WebGL 2 is unavailable the site shows a flat study and preserves data entry. Retry 3D preview after restoring graphics support.

## Motif studio

Select **Browse all 20 motifs** in Design to explore the collection. Choose an artwork and select **Edit selected motif**, or start with **New motif** on the main screen. The pen, eraser, mirrored drawing and stamps work with mouse, touch or pen input. Focus the tile and use the arrow keys plus Space to place keyboard marks. A stamp uses the design selected in the stamp menu. Adjust the repeat layout, size, rotation and spacing while viewing the fabric. Apply motif keeps the work in the current consultation. Save to library keeps a separate named copy for future consultations. Cancel restores the previous consultation motif.

Use **Detail** to inspect the garment. Drag to pan, or focus the viewer and use the arrow keys. The zoom buttons go up to 500%. Full view returns to normal rotation. Select **On form** to check the clay silhouette without leaving the design screen.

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

The fabric studies, palette and motifs are illustrative starting points. Select actual textiles and confirm colours with physical swatches. The mannequin is a single posed MPFB figure, with a fitted high-collar blouse and one continuous sheet of cloth. The Blender simulation is frozen at export. The blouse and sleeve lengths are order details. Imported consultations retain design and garment fields and ignore legacy body fields. Confirm final fit and lengths in person.

The rectangular UV chart has its pallu at U = 0. Its four sides are constrained to a 5.50 × 1.15 m material domain. The grid is relaxed against measured edge lengths and checked for flipped cells. Local compression remains, especially at the shoulder and in the train. Motif scale still needs visual validation after clay approval. This branch is for local shape review.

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
- `src/view.ts` loads the GLBs in Three.js, generates shader materials, loads the fixed clay form, and handles camera movement and wind.
- `src/drape.ts` centres the fixed model without changing vertices.
- `src/editor.ts` implements the drawing tile and local library.
- `src/weave.ts` draws the swatches and repeating pattern textures procedurally.
- `src/index.html` and `src/app.css` provide the layout. Use the built HTML for viewing.
- `build.mjs` inlines the models, fonts and bundled script. Third-party licence notices are included in the generated HTML.
- `tools/domain.test.mjs` tests units, defaults, validation and summaries. For optional end-to-end testing, install Playwright locally with `npm install --no-save --package-lock=false playwright` and use an installed Chrome browser. Run `node tools/browser.cjs` and `node tools/editor.cjs` after building. It uses synthetic data in isolated contexts and writes screenshots and a test PDF to `qa-output`.

## Release

Push reviewed changes to main to trigger the connected Vercel build. The build uses the committed GLBs. Blender and browser testing tools are not required on Vercel. Only the generated dist folder is served. Inspect the production deployment and check the public URL after publishing. If a release needs to be undone, promote the last known good production deployment on Vercel and revert the affected commit in Git.

## Blender source

The floating model remains in `assets/silk.glb`. The old `tools/loom.py`, `assets/Atelier.blend` and `assets/fitting.glb` are legacy files. The fitting uses `assets/atelier-clay.glb`. The build embeds the Three.js Draco decoder for offline use.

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

