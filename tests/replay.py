"""Optional stream simulation. Pass the root of the original landmark files."""
import csv
import json
from pathlib import Path
import sys
import h5py
import numpy as np

folder = Path(sys.argv[1])
with open('data/manifest.csv') as f:
    for row in csv.DictReader(f):
        if int(row['signer']) < 13 or row['status'] != 'included':
            continue
        path = folder / row['path']
        if not path.exists():
            path = folder / row['path'].replace('/', '-')
        with h5py.File(path) as h:
            x = h['intermediate'][:]
            fps = float(h.attrs.get('target_fps', 30))
        hands = [[h.ravel().tolist() for h in frame if np.any(h)] for frame in x]
        print(json.dumps([row['label'], fps, hands]))
