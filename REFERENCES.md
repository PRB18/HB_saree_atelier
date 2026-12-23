# HB fabric and fitting study

The default fabric remains Banarasi. Kanjeevaram is the primary heavy silk study. No reference media or traced designs are included in the viewer.

## What I inspected

- [G3 Fashion Nivi video](https://www.youtube.com/watch?v=6BGmKBTc1w8) — I viewed selected moving frames of the shoulder adjustment, pleating and finished front and oblique views. The cloth draws into a tight central tuck before widening below it. The broad outer border stays relatively flat. This is a handling reference, not a measurement of wind response.
- [RmKV revival silk](https://rmkv.com/products/indigo-handloom-kanchipuram-natural-dyed-tanjore-revival-silk-saree-with-seer-border-copy-1) — The front photograph shows an interrupted highlight across the fan and a weighted end that dips between supports.
- [Vijayalakshmi grey silk](https://www.vijayalakshmisilks.com/products/green-kanchivaram-silk-saree-9) and [Tilfi Banarasi silk](https://tilfi.com/products/red-pure-katan-silk-banarasi-handloom-saree-219?variant=42991905538210) — In the rear photographs the shoulder stack opens into a broader fall, close to the hips. The end panel is more densely patterned than the body.
- [Kanakavalli Drape Diaries](https://kanakavalli.com/blogs/kanakavalli-varna-sutra/drape-diaries) — The alternative drape shows the thickness of layered silk edge-on. I used this for the stacked edge only. I did not find a matched, true side photograph of the same Nivi outfit.
- [Singhania’s detail photograph](https://www.singhanias.in/blogs/singhanias-saree-journal/10-traditional-kanjivaram-saree-motifs-and-patterns) — Individual bright and dark threads interrupt the gold shape. The shader separates directional silk highlights from narrower metal reflections.
- [Indian handloom publication, page 39](https://handlooms.nic.in/assets/img/EBOOK/Sustainability%20in%20the%20Handloom%20Traditions%20of%20India.pdf#page=39) and [TTD procurement specification, page 2](https://www.tirumala.org/Documents/8d24d412-e3db-43af-8b05-7dadfa3c6ae3.pdf#page=2) — Text references for dense multi-ply silk and a broad-border example with an eight-inch border and a 27-inch pallu. These are examples, not a universal specification.

## Interpretation and checks

Fine, classic and grand borders target 4.7, 11.2 and 17.6 cm on the body. The end panel is about 67 cm. A typical default buti occupies roughly 5–6 cm of visible width before folding. Motif size is a visual estimate. Folded edges use a return of about 1.7 mm in depth. This is a modeling choice, not a measured single-layer gauge.

Each pass used front, profile, rear and detail renders from tools/study.cjs. The original showed a detached train and oversized motifs. The structural pass exposed projection stretch, the weave pass exposed a neck seam, and the rolled-edge pass exposed sleeve penetration and detached pleats on a shorter, fuller form. The final pass checks both the 164 cm reference and a 151 cm fitting. The camera menu beside Detail provides full drape, pallu, border and close-up views.

In the follow-up review, the profile exposed a raised wrist, a repeated bump across the hips and a protruding lining. The revised form checks the palm against the fitted wrap, pleats and outer sash on each measurement change. The fabric close-ups use separate silk and metallic reflections, an etched selvedge and filtered thread grain. Browser checks with motion enabled are in `tools/motion.cjs`.

The posed mannequin remains stylised. The floating cloth uses a tension-relaxed Blender mesh and a damped wind field sampled between solver ticks. The fitted garment uses measurement-driven surfaces without full cloth collision simulation. Extreme measurements can still produce intersections or pattern distortion. Compare actual colour, scale and fall with a physical swatch and fitting.
