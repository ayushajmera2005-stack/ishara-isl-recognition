# Data and software credits

## ISL-Connect

Sudhamsu Mouli, Nithin Raj K, Ananay Gupta, Tejal Dahake, Anushka Pandit, Riya Gandhi, Sahir Shahryar, Anuja Pinge, Muskan Shaikh, William C. Neubauer, Celeste Mason, Ken Takaki, Swaroop Joshi, Sravan Danda, Surjya Ghosh, Thad Starner and Sougata Sen (2026). [ISL-Connect, a large-scale real-world Indian Sign Language dataset collected from Deaf signers](https://arxiv.org/abs/2612.32802).

- [Dataset card and licensing](https://huggingface.co/spaces/bsenselab/ISL-Connect-DataCard)
- [Hand landmarks](https://huggingface.co/datasets/bsenselab/ISL-Connect-landmarks/tree/8cd8b9c35ddd249130d5b6f60b362d0b1dbadfae)
- [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)

The compact dataset and example visualizations are adaptations under CC BY 4.0. The original creators have not endorsed this project. Credit the authors, link the license and identify modifications when redistributing them. Use the data respectfully and do not attempt to identify participants.

Ishara uses a custom 50-word subset, with up to 14 recordings per word and signer. The project manifest fixes the exact selected files. Selection was capped and limited by download availability. This is not the official full benchmark. Each input is an HDF5 hand sequence from the Mediapipe directory. The project drops empty frames, sorts hands by wrist x, resamples, converts to float16, adds spaces to the labels Thank you, Wash hands, Good morning and Good night and assigns signer-disjoint partitions. Example playback interpolates the resampled coordinates. No source RGB recordings are bundled.

To repack from a local copy of the upstream HDF5 files, keep the Mediapipe directory inside the supplied root and run `python -m isl.pack path/to/root`. The packer verifies each checksum against the manifest before writing the training data. This step is unnecessary for normal use.

## Browser hand tracker

[MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.22-rc.20250304) version 0.10.22-rc.20250304, copyright The MediaPipe Authors, distributed under the [Apache License 2.0](Apache-2.0.txt). The package includes the original ES module, SIMD WebAssembly module, and its loader.

[Google Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) uses the [float16 task bundle, version 1](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task). This pretrained component locates hand joints. The trained Ishara network assigns the ISL class. Runtime files are compressed and embedded in the local build.

Python dependencies are installed separately under their respective licenses.

## Typography

[DM Sans](https://github.com/googlefonts/dm-fonts) is copyright 2014 The DM Sans Project Authors. The Latin variable font was obtained from [Fontsource](https://www.npmjs.com/package/@fontsource-variable/dm-sans) and is embedded with the [SIL Open Font License 1.1](studio/fonts/OFL.txt).
