"""Rebuild compact tensors from the exact subset listed in the manifest."""
import argparse
from pathlib import Path
import csv
import hashlib
import numpy as np
from .features import prepare


def pack(folder):
    import h5py
    x, y, groups, ids = [], [], [], []
    with open("data/manifest.csv", encoding="utf8") as f:
        for i, row in enumerate(csv.DictReader(f)):
            p = folder / row["path"]
            if not p.exists():
                p = folder / row["path"].replace("/", "-")
            if hashlib.sha256(p.read_bytes()).hexdigest() != row["sha256"]:
                raise ValueError(f"Checksum mismatch for {p}")
            with h5py.File(p) as h:
                raw = h["intermediate"][:]
            try:
                frames = prepare(raw)
            except ValueError:
                if row["status"] != "excluded":
                    raise
                continue
            x.append(frames)
            y.append(row["label"])
            groups.append(int(row["signer"]))
            ids.append(i)
    np.savez_compressed("data/signs.npz", x=np.array(x, dtype=np.float16),
                        label=y, signer=groups, row=ids)
    print(f"Packed {len(y)} clips across {len(set(y))} classes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    pack(parser.parse_args().folder)
