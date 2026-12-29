"""Embed trained weights, example sequences and MediaPipe into one offline file."""
import base64
import gzip
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
import torch
from torch.nn.utils.fusion import fuse_conv_bn_eval
from .archive import dataset_path
from .model import load
from .train import dataset, split, logits


def encoded(b):
    return base64.b64encode(b).decode("ascii")


def layer(op):
    w = op.weight.detach().numpy()
    # Output channel, kernel tap, input channel
    if w.ndim == 3:
        w = w.transpose(0, 2, 1)
    b = op.bias.detach().numpy()
    return dict(w=encoded(w.astype("<f4").tobytes()), b=encoded(b.astype("<f4").tobytes()),
                d=op.dilation[0] if w.ndim==3 else 1)


def export():
    torch.set_num_threads(2)
    net, labels, temp = load()
    def branch(member):
        layers = [layer(fuse_conv_bn_eval(block[0], block[1])) for block in [member.stem, *member.blocks]]
        return dict(layers=layers,gate=layer(member.attention),head=layer(member.head))
    weights = dict(members=[branch(member) for member in net.members],temperature=temp)
    raw, y, names, groups = dataset()
    assert labels == names
    # Pick one clean, confidently classified validation example per label for playback.
    # These selected examples are never used to calculate reported test metrics.
    _, val, _ = split(groups)
    scores = (logits(net, raw[val])/temp).softmax(1).numpy()
    samples = []
    rows = np.load(dataset_path())["row"]
    for i, label in enumerate(names):
        ids = np.flatnonzero(y[val].numpy()==i)
        hands = (raw[val[ids], :, :, 0, 0]!=0).sum(2)
        penalty = (hands[:, 1:] != hands[:, :-1]).mean(1)
        k = ids[np.argmax(scores[ids, i] - .45 * penalty)]
        data = raw[val[k]]
        samples.append(dict(row=int(rows[val[k]]), data=encoded(data.astype("<f4").tobytes()),
                            expected=scores[k].tolist()))
    stats = json.loads(Path("models/metrics.json").read_text())
    hist = json.loads(Path("models/history.json").read_text())
    replay_path = Path("models/replay.json")
    if replay_path.exists():
        replay = json.loads(replay_path.read_text())
        if replay.get("weights_sha256") == hashlib.sha256(Path("models/ishara.pt").read_bytes()).hexdigest():
            stats["replay"] = replay
    return dict(weights=weights, samples=samples, metrics=stats, training=hist,
                repeat=hist["combined_val_accuracy"])


def build(out):
    root = Path("studio")
    html = (root/"index.html").read_text(encoding="utf8")
    payload = export()
    payload['runtime'] = {p.suffix[1:]:encoded(gzip.compress(p.read_bytes(), mtime=0))
                          for p in sorted((root/"vendor").iterdir()) if p.is_file()}
    for key, value in [('STYLE', (root/'studio.css').read_text(encoding='utf8')),
                       ('NETWORK', (root/'inference.js').read_text(encoding='utf8')),
                       ('LIVE', (root/'live.js').read_text(encoding='utf8')+'\n'+(root/'tracker.js').read_text(encoding='utf8')),
                       ('FONT', encoded((root/'fonts/dm-sans.woff2').read_bytes())),
                       ('FONTNOTICE', (root/'fonts/OFL.txt').read_text(encoding='utf8')),
                       ('APP', (root/'app.js').read_text(encoding='utf8')),
                       ('NOTICE', Path('Apache-2.0.txt').read_text()),
                       ('PAYLOAD', json.dumps(payload, separators=(',',':')))]:
        html = html.replace('<!--'+key+'-->', value)
    Path(out).write_text(html, encoding="utf8")


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv)>1 else "Ishara.html")
