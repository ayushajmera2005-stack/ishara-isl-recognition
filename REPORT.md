# Ishara Live • recognition and latency

## What improved

The updated 50-sign model classified **1,512 of 1,575 isolated clips correctly (96.00%)**, up from 1,494 (94.86%). On replay, automatic transcription returned exactly one correct word for **1,455 of 1,575 clips (92.38%)** in default mode. The previous replay produced 1,421 correct entries and 95 omissions. Omissions fell to 44, while multiple entries rose from 16 to 28. The earlier replay used 0.5-second separators. This replay explicitly feeds empty frames for 0.6 seconds.

## Accuracy and coverage

Each replayed clip counts as one attempt. Rejections, multiple words and incorrect single words all count as misses in the all-attempts metric. Results are from recorded hand landmarks with artificial pauses. A camera in a real room can perform differently.

| Replay outcome | Default | High precision |
| --- | ---: | ---: |
| Exactly one correct entry | 1,455 | 1,318 |
| Exactly one wrong entry | 48 | 14 |
| More than one entry | 28 | 12 |
| No automatic entry | 44 | 231 |
| One correct entry across all 1,575 attempts | 92.38% | 83.68% |
| One correct entry among attempts with output | 95.04% | 98.07% |

The last row uses the 1,531 and 1,344 attempts with output, respectively. The high precision option accepts scores of at least 98%. It is useful for reviewing a transcript when wrong automatic entries are especially distracting. It cannot provide 98% accuracy on every movement. Default mode is better when missing responses are the larger concern.

## What was measured

The 7,140-file ISL-Connect manifest yielded 7,134 usable sequences. The previous version and this version use identical signer partitions. Signers 1–10 supplied 4,522 training clips, 11–12 supplied 1,037 validation clips, and 13–15 supplied 1,575 test clips. No test signers were used to fit the network. Earlier errors on this same benchmark informed development and timing adjustments. This is a repeated evaluation, not an independent field study.

Two networks use 96 and 128 channels. Each uses hand shape, fine finger direction, position and temporal motion. During training some sequences are deliberately thinned to mimic slow cameras. The best validation losses came from epochs 34 and 33. Both orientations are scored and logits averaged. The validation temperature was 0.76. Combined validation accuracy reached 97.30%.

| Isolated clip metric | Result |
| --- | ---: |
| Top-1 before rejection | 96.00% |
| Top-3 | 99.11% |
| Macro F1 | 0.9602 |
| Nearest training centroid | 65.65% |
| Signer 13 | 92.23% |
| Signer 14 | 96.67% |
| Signer 15 | 98.57% |

The most frequent confusions included Drink predicted as Water 12 times and Bus predicted as Car 11 times. The model cannot use facial expression or body contact. It assumes that the input belongs to one of 50 classes and may assign a high score to unrelated movements.

## Responsiveness checks

A headless Chromium comparison used a looping recording of Hello as a simulated camera. The time from entering tracking to the first displayed estimate was 673 and 613 ms in the prior build, with another attempt too short to predict. The new build took 353, 299, 405 and 338 ms. The respective medians were 643 and 346 ms. Three estimates in the new build were automatically confirmed and one required review. These are short smoke tests, not general device latency guarantees. Camera startup and the interval before the detector first sees a hand are excluded.

On a separate simulated feed, Good morning, Flower, Wait and Book were confirmed in sequence. One partial Book movement during startup showed an incorrect suggestion and was not entered. A blank feed produced no words. A browser upload of Hello was recognized. The interface also passed manual suggestion selection and undo tests.

Python tests cover disjoint signers, feature dimensions, malformed input, reflection invariance and the combined model. Browser scores on the 50 examples and their reflections agreed with Python to within 0.000001. JavaScript tests cover brief occlusion, short signs, slow frame arrivals, repeated and held poses and uncertain scores. Future checks should include prospective testing with consenting signers, different cameras, regional variants, natural transitions and unknown gestures.
