"""Repeat the same experiment with signers 1–3 held out in an isolated folder."""
import os
from pathlib import Path
import shutil
import numpy as np
import torch
from .archive import dataset_path
from . import train


def alternate(groups):
    return [np.flatnonzero(np.isin(groups, ids)) for ids in
            ([4,5,6,7,8,9,10,13,14,15], [11,12], [1,2,3])]


if __name__ == '__main__':
    torch.set_num_threads(2)
    location = Path('replication')
    (location/'data').mkdir(parents=True, exist_ok=True)
    shutil.copyfile(dataset_path(), location/'data/signs.npz')
    os.chdir(location)
    train.fit(45,47,alternate)
    train.fit(38,81,alternate,wide=True)
    train.combine(alternate)
    train.evaluate(alternate)
