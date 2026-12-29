# Ishara · Indian Sign Language Recognition

Ishara recognizes 50 isolated Indian Sign Language signs from a webcam or a short video. It shows live predictions in English and Hindi and can speak confirmed words. Video processing runs locally in the browser.

**[Offline demo](Ishara.html)**  ·  [Evaluation report](REPORT.md)  ·  [Dataset and credits](SOURCES.md)

## Quick start

Download **Ishara.html** and open it in Chrome or Edge. Select **Vocabulary** to explore the available signs without a camera. For automatic recognition, press **Start camera** and pause briefly between signs.

## Results

The project combines MediaPipe hand tracking and two temporal convolutional networks trained in PyTorch. It uses a custom ISL-Connect subset with 7,134 clips from 15 signers. Three signers were held out for testing.

| Test on 1,575 held-out clips | Result |
| --- | ---: |
| Top-1 accuracy for isolated signs | 96.00% |
| Exactly one correct transcript entry in default replay | 92.38% |
| Exactly one correct entry among high precision replays with output | 98.07% |

High precision skipped 231 of 1,575 attempts. These tests used recorded landmarks. Live performance depends on camera quality, lighting and signing style. Ishara is a research prototype for individual signs and does not interpret full conversations.

## Try the model

1. Click **Start camera** once and grant permission. Frame your head, torso and hands in landscape view. Wait for **Ready**, then raise your hands and sign. The live caption and three ranked predictions update while you move. An estimate can change as the model sees more of a sign.
2. Pause for about a second or move your hands out of view briefly between signs. The app finalizes its prediction and immediately prepares for the next one. Auto-transcribe adds accepted signs once. Turn it off if you prefer to add them manually. Use Undo to correct the last word.
3. Enable **Speak results** to hear each confirmed word. Open the sliders icon to select English or Hindi, mirror the camera or hide the hand overlay. Speech requires a compatible browser voice. Install a Hindi voice if it is missing.
4. Choose **Vocabulary** to browse examples, filter **New signs**, or search in English or Hindi. Each example replays 32 frames of hand movement. To classify a local clip, choose **Upload video** and select an MP4 or WebM file of one sign, up to 20 seconds. Sample playback and file uploads use manual transcript entry.
5. Open **Evaluation** for isolated clip scores, per-sign recall, training history and downloadable metrics. The confusion matrix rows are true labels and columns are predictions in the order of the labels array.

### Faster recognition and tracking recovery

Keep the default mode for more frequent responses. A preview can appear after three active frames. The displayed delay starts with the first detected frame, so it excludes startup and the time before the tracker finds a hand.

- If **No hands** appears, make sure your entire hand is inside the frame. Move closer and try **Light boost** in dim light. Strong backlighting or blurred fingers can still cause misses.
- If you see **Too brief**, keep your hand visible for slightly longer. If the camera stops providing frames, the app attempts to reconnect. Close other camera applications if that fails.
- If **Check sign** appears, choose any of the three suggestions and use the button below the scores. Undo removes the last added word.
- If you prefer fewer automatic errors, open the sliders and switch on **High precision**. This raises the threshold to 98% and leaves more signs for manual review. It also applies to uploaded files. The threshold is a model score, not a performance guarantee.

### What the live labels mean

| Label | How to use it |
| --- | --- |
| Tracking | The camera sees your hands and is gathering enough frames. |
| Live estimate | The leading class is provisional. Complete your sign. |
| Confirmed | In default mode the score reached 62% with support from an earlier preview, or 82% on the final pass alone. Automatic entry requires at least 145 ms of visible movement. You can start the next sign. |
| Check sign | Choose the correct word manually or repeat the sign with both hands in view. |

The live detector can split a long sign or merge movements if you sign without a pause. A repeated pose needs a distinct release before the next repetition. Use **Stop camera** when done. Leaving the studio or hiding the tab also ends camera capture.

Camera access is optional. If the browser blocks local camera access, run the command below from the extracted folder, then open [the local studio](http://127.0.0.1:8000/Ishara.html). Close the server with Ctrl+C.

```bash
python -m http.server 8000 --bind 127.0.0.1
```

**Privacy.** The studio processes frames in memory. Video stays on the device. The in-memory transcript clears when you reload unless you download a copy. Browser speech synthesis may send the selected word to a voice provider. Close the camera or leave Studio to stop capture.

**Scope.** The classifier assumes one known sign per clip. Unknown movements can receive a high score. The animations are deliberately high-scoring validation examples for demonstrating the interface. They are not a performance sample or an instructional dictionary. The Hindi words are approximate glosses. Adding predictions to a list does not capture ISL grammar. Do not rely on the prototype for interpretation or high-stakes communication.

## Reproduce the experiment

Use 64-bit Python 3.11 or 3.12 from this directory. The compact dataset, weights and browser runtime are included. Dependency installation needs internet access. A CPU suffices.

The dataset is stored in four parts under `data/`. The first Python test, evaluation or training run automatically joins them into `data/signs.npz` and checks the SHA-256 digest. You can also run `python -m isl.archive` to restore it separately. The standalone HTML demo needs no Python setup.

```bash
python -m venv .venv
```

On Windows PowerShell, activate with `.\.venv\Scripts\Activate.ps1`. On macOS or Linux use `source .venv/bin/activate`. If Windows uses the Python launcher, start with `py -3.12 -m venv .venv`.

```bash
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
python -m isl.train --evaluate
```

For video inference from a terminal, install the additional video packages. The Python path uses MediaPipe Hands, while the studio uses MediaPipe Tasks Vision. They may differ slightly in detection.

```bash
python -m pip install -r requirements-video.txt
python -m isl.predict path/to/one-sign.mp4
```

You can also run `python -m isl.predict path/to/landmarks.npy` with a float array of shape (frames, 2, 21, 3). Supply normalized image x and y plus MediaPipe hand z, with absent hands filled with zeros.

## Train and export

Keep a copy of the original archive. Training replaces the main weights, evaluation files and history. The build command replaces the interactive demo. The compact branch uses 45 epochs and seed 47. The wide branch uses 38 epochs and seed 81. The default uses three CPU threads. A different platform may produce slightly different scores.

```bash
python -m isl.train
python -m isl.build
```

Run the optional browser parity check using Node 18 or later.

```bash
node tests/parity.cjs
node tests/live.cjs
node tests/latency.cjs
```

If you have the original HDF5 files, run the following from the project root in a shell with UTF-8 pipes. This replays the held-out landmark sequences with 0.6-second gaps. It exercises the live controller with the trained network and requires no camera.

```bash
python tests/replay.py path/to/root | node tests/replay.cjs
python tests/replay.py path/to/root | node tests/replay.cjs Ishara.html --strict
```

To run an optional robustness experiment with a different group of three people held out, run `python -m isl.check_split`. It writes the alternate checkpoint and scores in a separate replication folder. The supplied studio uses only the main checkpoint.

## How the classifier works

| Stage | Implementation |
| --- | --- |
| Hand tracking | Up to 21 points per hand, two hands per frame. Frames without detections are removed. Training data and Python inference require six active frames. The browser accepts three. |
| Representation | Sort visible hands by horizontal wrist position and resample 32 frames in active time. Each hand contributes 63 wrist-relative coordinates normalized by palm scale, five fingertip distances to the wrist, five distances between tips, two wrist coordinates and a presence flag. Motion features add bone directions, velocities of the wrist and five tips, centered wrist motion, relative wrist position, palm size, normalized time and a palm vector. |
| Training | Random reflection, temporal warping, cropping and sparse-frame simulation, scale and aspect jitter, shifts, rotation, depth variation and landmark noise. AdamW, cosine learning rate, label smoothing, dropout and gradient clipping. |
| Temporal network | Project 312 features into either 96 or 128 channels in two independent models. Four residual 1-D convolution blocks use dilation 1, 2, 4 and 8. Attention-weighted pooling and max pooling feed a 50-way linear head. |
| Decision | Average both models’ logits on the original and horizontally reflected sequence. Apply a temperature fitted on validation clips, then softmax. Display the top three scores. Sample and uploaded clips default to a 55% threshold. Live mode has separate acceptance rules. |
| Automatic segmentation | The live buffer starts with hand visibility. After three detected frames over at least 65 ms, new frames can trigger an estimate every 95 ms. Repeated missing detections over 280 ms, 620 ms of relative stillness or a 4.2 s limit closes the segment. The last held pose is suppressed until movement resumes. |
| Browser export | Fold batch normalization into convolution weights and embed them in a single HTML file with the JS inference implementation and MediaPipe runtime. Example labels are used for navigation only. |

## Files to explore

| Location | Contents |
| --- | --- |
| REPORT.md | Study design, observed performance, failure analysis and limitations |
| `data/signs.npz.part00` through `part03` | Resampled hand coordinates, English labels, signer numbers and manifest row indices |
| data/manifest.csv | Upstream paths, file checksums, signer numbers, labels and inclusion status |
| isl/ | Data packing, features, model, training, evaluation, command-line prediction and export |
| models/ | Weights, full metrics, replay counts and training curves |
| studio/ | Browser UI, JS inference and locally bundled vision runtime. Open the built HTML at the project root to run it. |
| tests/ | Python data and model tests, JS parity and live state tests and the optional stream replay harness |
| SOURCES.md | Data provenance, original publication, licenses and changes |

To add classes, collect consented clips from multiple signers and have fluent ISL users validate the signs. Keep whole signers separate between splits. Extend the manifest and gloss table and adjust the fixed vocabulary counts. Refit the model and evaluate every class before rebuilding the demo.

### Browser performance

A worker handles hand tracking where available. The app processes the latest frame without building a queue. Compatibility mode runs the tracker on the main thread. The small matrix kernel in studio/dense.wat is compiled to dense.wasm and embedded as base64 in inference.js. The portable JavaScript fallback works without SIMD. To change the kernel, compile it with WABT wat2wasm, replace the kernel bytes in inference.js and rebuild. The optional replay JSON is included by the builder only when its recorded weights checksum matches.
