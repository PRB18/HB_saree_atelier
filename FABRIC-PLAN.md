# HB Saree Atelier · five-phase plan

Phase 1 Stage B at `fdeaae2` was provisionally approved. Phase 2 is under local review on `fabric/phase2-pallu-zari`. The last published version includes the earlier drape and the auto-rotate default at `5310a9b`. The S-wave build stays local pending review. These decisions supersede older handoff notes about fixed proportions or a locked fitted mesh.

## 1 · Floating fabric

The owner approved frame 126 of the [A2 study](tools/STAGE-A2.md) at `79d70f4`. Stage B uses that exact S-wave as its neutral surface. Keep the appearance open to refinement. Pause before Phase 3.

- Review one unpatterned ivory Blender frame from Front, 45°, 90° Edge, Top and Underside. Use Image 2 for the left-centre rise, right-centre dip and gently lifted end. Keep the front and oblique views readable, the raw cloth solve, low compression and less than 1% longitudinal extension. Stop for approval.
- After A2 approval, use the selected frame for Stage B. Restore the live motifs, borders and pallu on both faces with a softer woven reverse. Image 2's blank reverse is not the design specification. Restore directional silk, metallic thread relief and full, independently moving tassels matched to the selected zari.
- Keep Option C with subtle breathing, drag inertia, changing normals, unrestricted orbit and the existing controls. Review nine angles, Top, Underside, Edge, pallu details, Round 2 comparison, five seconds of motion and measured performance and sizes. Distinguish phone hardware from emulation.

## 2 · Zari and live pallu editor

Measure the open cloth now. Defer chest, waist and pallu measurements on the fitted mesh until the Phase 3 rebuild. Use Image 1 for an editor with endpiece layout, medallions and other motifs, vertical zari stripe count and width, framed end border, transition strip and tassels or kuchus. Update both views immediately. Preserve camera position and motif proportions without reloading either GLB.

## 2–3 · Mannequin realism and studio lighting review

Compare with Images 3–5 during look development and again on the finished drape. Check directional key, soft grazing rim, a neutral to moody gradient, floor contact and natural occlusion in the pleats. Use `THREE.NeutralToneMapping` and `aoMapIntensity <= 1`. Check woven grain, silk or velvet sheen, raised metallic zari and a matte alabaster or charcoal mannequin. Establish this look before motion work.

## 3 · Figure, Nivi drape and live blouse editor

The MPFB2 figure and fitted cloth are unlocked for this phase. Aim for narrower shoulders, fine arms and hands, a smaller ribcage, defined waist, sculpted bust, rounded hips and natural contrapposto. Re-simulate a snug tuck and diagonal hip folds. Follow the hips, taper toward thighs and knees, then fan deep front pleats out to a light floor break. Soften chest folds, keep the wrap close from shoulder to back, and let the floor-length pallu settle naturally.

Keep the thin-strap V or sweetheart blouse as default. Include sleeveless, elbow and full sleeve choices, a high mandarin collar with full sleeves as in Images 3–5, neckline and sleeve style, matching or contrasting colour, fabric, border, cuffs and patterns. Each option needs a separate garment shell, fine thickness, seams and clipping checks from every angle.

## 4 · Fitted motion

Give the pallu gentle lift and the lower flare a weighted sway with gravity settling, turn inertia, seamless looping and play/pause. Check collisions around the hands, shoulders, waist and floor.

## 5 · Fabric presets and release checks

Tune physical and material behaviour separately for Banarasi, Kanjivaram, Chanderi, Organza and other fabrics. Keep combined compressed models below 10 MB. Verify sustained 30+ FPS on a mid-range phone and run the full customisation regression suite. Any deployment or publication needs separate explicit approval.

## Realism follow-up

1. Phase 2 adds raised zari shading and uneven metallic glints. Individual yarns still use shader relief.
2. Phase 2/3 lighting review remains pending. Sculpt folds with stronger direction, deeper shadows and grazing silk light in both views.
3. Phase 5 should soften the regular hem and introduce diagonal tension ripples.
4. Phase 5 should refine the molded-looking knots and separate the silk filaments.
