"""Classify one local video or a raw hand landmark array."""
import argparse
import json
from pathlib import Path
import numpy as np
import torch
from .features import prepare, features, mirror
from .model import load


def extract(path):
    import cv2
    import mediapipe as mp
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise ValueError("Video could not be opened")
    frames = []
    try:
        with mp.solutions.hands.Hands(max_num_hands=2, min_detection_confidence=.45,
                                      min_tracking_confidence=.5) as detector:
            while True:
                ok, img = cap.read()
                if not ok:
                    break
                if img.shape[1] > 960:
                    img = cv2.resize(img, (960, round(img.shape[0]*960/img.shape[1])))
                result = detector.process(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
                hands = np.zeros((2, 21, 3), np.float32)
                for i, hand in enumerate(result.multi_hand_landmarks or []):
                    hands[i] = [[p.x, p.y, p.z] for p in hand.landmark]
                frames.append(hands)
    finally:
        cap.release()
    if not frames:
        raise ValueError("Video had no decodable frames")
    return np.stack(frames)


@torch.no_grad()
def predict(raw):
    model, labels, temperature = load()
    x = prepare(raw)[None]
    batch = torch.from_numpy(features(np.concatenate([x, mirror(x)])))
    scores = (model(batch).mean(0) / temperature).softmax(0)
    values, ids = scores.topk(3)
    return {"result": labels[ids[0]] if values[0] >= .55 else None,
            "top3": {labels[i]: v.item() for i, v in zip(ids, values)}}


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("input", type=Path)
    args = p.parse_args()
    torch.set_num_threads(2)
    raw = np.load(args.input, allow_pickle=False) if args.input.suffix == ".npy" else extract(args.input)
    print(json.dumps(predict(raw), indent=2))
