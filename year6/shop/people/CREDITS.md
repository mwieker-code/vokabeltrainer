## People and motion

[Casual People by vinish.dev](https://vinish.dev/free-3d-models/casual-people/) is licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

The game uses Woman in Denim Jacket, Man in Flannel Shirt, Man in Shorts and Cap, Older Man in Cardigan, Woman in Tracksuit, Woman in Summer Dress, Woman in Oversized Sweater and Man in Polo Shirt. The models were repacked with quantised geometry, two skin weights per vertex and colour maps. Facial geometry, expressions, clothing colours, accessories, poses and animations have been adapted for this game.

The renderer subdivides the face meshes, adds a jaw morph target, generates facial expressions and hair, and adds garment folds and stitching in bind space.

The walking animation uses resampled ankle and pelvic motion from [Carnegie Mellon University Motion Capture Database](https://mocap.cs.cmu.edu/) subject 07, trial 01 alongside a procedural two-bone gait and trolley grip solver. The database was created with funding from NSF EIA-0196217.

## Pack format

Each bin file contains gzipped JSON. The vertex and index arrays are Base64-encoded little-endian data. A 16-byte vertex contains XYZ in tenths of a millimetre (3 signed shorts), normal (3 signed bytes divided by 127), two joint indices and first weight (3 unsigned bytes), then UV (2 signed shorts divided by 1024). Indices are unsigned shorts. The material groups refer to embedded colour maps. Joint offsets are local to the parent in metres. See loadActor in render.js.
