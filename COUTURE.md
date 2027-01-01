# HB Saree Atelier

Open **HB-Atelier.html** directly in Chrome or Edge with graphics acceleration enabled. The complete site runs locally. The release includes its models, typography, background plates, shaders and decoder. The server and Blender are optional.

## During a consultation

- In Design, select **Draped** or **Floating** directly on the preview. In the expanded phone view, the switch sits below the fabric. **Floating** opens the full saree horizontally in a shallow wave. Expand the preview on a portrait phone to turn the same length of fabric upright. Choose **Pallu**, **Corner**, **Border** or **Weave** to inspect that area. Choose **Threads** for a close look at its metallic yarn and embroidery. From **Full saree**, **Threads** starts on the pallu. On short screens or in the expanded phone view, pick the same close-ups from the **Full saree** menu. Choose **Draped** to see the blouse. Changing views keeps your fabric, colours and artwork.
- Choose **Lift** and drag a fold with a mouse or finger. Release it to let the cloth settle. Select **Rotate** to turn the saree again. In the expanded phone view tap **Lift** again to return to rotation. For keyboard access, focus the preview and hold an arrow key in **Lift** mode.
- **View** includes a pause button for fabric motion. With the device’s reduced-motion preference enabled, the fabric opens immediately and returns to rest when you release it. Zoom and rotation remain available.
- On a phone, tap **Customise**. Tap the garment itself, or open **Fabric**, **Motifs**, **Pallu & border** or **Blouse** and choose **Add your own design**. The **Apply to** list includes areas hidden by the drape.
- Upload a transparent PNG, JPG or WebP, draw on the pad, or reuse artwork in **My designs**. Try a high-contrast transparent flower on the blouse back. Choose **Use on another part**, select **Border** and press **Copy to selected part**. Set the border finish to **Zari**. **Apply** stores both placements together in the current design. **Cancel** restores everything from before the edit.
- Use **Crop & remove background** for photographs of artwork on a plain background. The slider removes colours similar to the upper-left corner of the crop. Detailed photographs usually work best with a transparent background supplied separately.
- **Repeat pattern** tiles a sample. Turn it off to place a single emblem. Adjust the size, position and angle. For body artwork, tap the cloth to shift the anchor. The fitted view uses a separate UV chart to reduce stretching on folds. Use **Floating** to see the uninterrupted design. Some artwork disappears inside pleats or underneath another layer.
- Under **Blouse**, choose **Cut & sleeves**. Choose a cut and use the shape slider or drag the point on the outline. Turn the form to check the back. A tailoring reference is saved with the fitting notes. Uploaded artwork goes on the cloth through **Add your own design**. A new garment construction beyond the fitted shape controls requires a new pattern.
- In **Fabric**, open **All colours** to use the colour picker or sample an image. Choose a light preset and use **Adjust** to change the direction. Check the actual fabric in person before confirming colour or fit.
- Drag sideways to rotate. Select **360°** to turn continuously and **Stop** to pause. Zoom with **+** and **−**, the desktop slider, the wheel or a pinch. Magnification reaches 48× in Floating and 12× in Draped. Double-click or double-tap to inspect a detail. While zoomed, **Pan** lets you move the view. In the expanded phone view, slide two fingers together to pan. Tap the percentage to fit the garment at its current angle, or the circular arrow to return to the front. With the preview focused, use the arrow keys, plus, minus, Home and Space.
- **View** (the sliders icon on phones) reveals the backdrop, mannequin finishes, fabric motion and draped close-ups. **Lens** follows a pointer or finger. **Reveal** tours the texture, border and pallu. Interact to stop.
- Open **Saved designs** for the local lookbook, comparison, a new consultation, or file transfer. The local collection belongs to this browser profile and site address. Download the consultation JSON to move between computers, different HTML files and the published site. The file contains artwork, notes and any client details. Share it only with permission. Use **Fitting** for printing.
- **Measurements** records the tailoring brief. The on-screen display form stays fixed. There is no cloud account or automatic upload. If browser storage is unavailable or full, download a consultation file.

## Build and verify

Use Node 24. Run the following commands from the source root.

    npm ci --no-audit --no-fund
    npm test
    npm run build
    npm start

The server binds to 127.0.0.1 on port 4173, with a health endpoint at /health. The single HTML release is in dist/index.html. TypeScript checking runs before bundling. No extra lint tool is configured.

For browser checks, make Playwright available to Node and install Chrome. Run the suites sequentially from the source root. The tests use isolated profiles and synthetic designs.

    node tools/personal.cjs
    node tools/placement.cjs
    node tools/delivery.cjs
    node tools/camera.cjs
    node tools/orbit.cjs
    node tools/floating.cjs
    node tools/cascade.cjs
    node tools/mobile.cjs

The floating tests track an uploaded pallu mark during a lift, after release and through a full turn, and exercise the phone touch controls and 48× zoom limit. The artwork tests check colour changes on the actual Three.js canvas, independent of the HTML thumbnails. Screenshots and temporary test files go to qa-output. The phone tests emulate touch input on desktop Chrome. They do not certify battery life, display colour or frame rates on physical phones.

## Three.js and Blender

The steps below generate studies/hbfall/Couture.blend from the original Nivi.blend. The production build uses the committed Couture.glb. Its neutral geometry contains shape keys for the four drapes and six relative blouse adjustments. The browser evaluates those keys when a cut changes so the geometry used by shadows and picking stays consistent. The fabric profiles are sculpted variations over the existing settled Nivi drape. Runtime motion uses the pinned train and the separate Floating cloth simulation. The GLB has no baked animation. Lighting, brass cap finish, real-time woven effects, tassels and personal artwork are applied by Three.js.

The floating model uses the original Flight cloth simulation stored in assets/flight.npy. This is the settled 109 × 24 grid from the Blender study before adding thickness. src/cascade.ts smoothly subdivides it and rotates the same surface for a tall fullscreen preview. The 5.5 × 1.15 metre fabric chart stays fixed. A damped spring lattice, coupled pendulums and a light draft deform the surface. Attached tassels, picking, shading and the focus point use that surface. The movement and thread highlights are visual approximations for design review. They do not predict the exact fall, fit or thread count of the finished garment.

The fitted model uses a low-distortion pattern chart and an occlusion atlas. src/fitted-cloth.ts recovers the continuous cutting coordinates. src/inlay.ts keeps a padded texture atlas and per-region placement uniforms. Artwork is composited in the material shader before lighting. The editor processes files locally at a maximum of 768 pixels on the long edge and uses a 500-pixel interior per shader tile. Retain the original artwork for production.

To regenerate the supplied shape variants from the original Nivi model, work in a copy. Use Blender 5.3 in the project root. Create qa-output first. This replaces Couture.blend and Couture.glb in that copy.

    blender --background --factory-startup studies/hbfall/Nivi.blend --python-exit-code 1 -P tools/couture.py
    python tools/pack-couture.py
    blender --background --factory-startup --python-exit-code 1 -P tools/verify-couture.py
    npm run build

The packer reuses the two original WebP maps and preserves the vertex order of the morphs. For manual Blender edits, export the six selected meshes with UVs, custom properties, normals and shape keys to qa-output/raw.glb, retaining the original material and map names. Run the packer and verifier before rebuilding.

The room background is a generated empty studio plate. The live garment, material detail and mannequin are WebGL renders. Use the original reference imagery only to guide colour and composition.
