"""Deterministic signer split, model selection, temperature scaling and evaluation."""
import argparse
import copy
import json
from pathlib import Path
import numpy as np
import torch
from torch.nn import functional as F
from .features import features, STEPS, mirror
from .archive import dataset_path
from .model import TemporalNet, Pair, load


def split(groups):
    return [np.flatnonzero(np.isin(groups, ids)) for ids in
            (range(1, 11), [11, 12], [13, 14, 15])]


def augment(raw, rng, wide=False):
    n = len(raw)
    # Vary the start, end and tempo while preserving temporal order.
    t = np.linspace(0, 1, STEPS)[None, :] ** rng.uniform(.8, 1.25, (n, 1))
    ids = np.rint(rng.uniform(0, 3, (n, 1)) + t * rng.uniform(26, 31, (n, 1)))
    x = raw[np.arange(n)[:, None], ids.astype(int).clip(0, STEPS-1)]
    # Mimic cameras that return only a few detections during a quick sign.
    thin = rng.random(n) < (.14 if wide else .28)
    rates = rng.integers(5, 20, (n,1))
    step = np.linspace(0,1,STEPS)[None,:]
    idx = np.rint(np.rint(step*rates)/rates*(STEPS-1)).astype(int)
    x[thin] = x[np.arange(n)[:,None],idx][thin]
    flip = rng.random(n) < 0.5
    x[flip] = mirror(x[flip])
    mask = np.any(x, axis=(-2, -1), keepdims=True)
    shape = (n, 1, 1, 1, 1)
    xy = x[..., :2] - .5
    angle = rng.normal(0, .075, shape)
    a, b = np.cos(angle), np.sin(angle)
    u, v = xy[..., :1], xy[..., 1:]
    xy = np.concatenate([a*u-b*v, b*u+a*v], -1)
    xy *= rng.uniform(.82, 1.18, shape) * rng.uniform(.88, 1.12, (n,1,1,1,2))
    x[..., :2] = xy + .5 + rng.normal(0, .035 if wide else .048, (n,1,1,1,2))
    x[..., 2:] *= rng.uniform(.75, 1.25, shape)
    x += rng.normal(0, .0015, x.shape).astype(np.float32)
    x *= mask
    return features(x)


def dataset():
    with np.load(dataset_path()) as data:
        labels, y = np.unique(data["label"], return_inverse=True)
        return data["x"].astype("f"), torch.tensor(y).long(), labels.tolist(), data["signer"]


@torch.no_grad()
def single(net, x):
    net.eval()
    return torch.cat([net(batch) for batch in torch.from_numpy(features(x)).split(128)])


def logits(net, x):
    """Average logit scores from both orientations for reflection invariance."""
    return (single(net, x) + single(net, mirror(x))) * .5


def fit(epochs, seed, partition=split, wide=False):
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    raw, y, labels, groups = dataset()
    tr, val, _ = partition(groups)
    net = TemporalNet(len(labels), 128 if wide else 96)
    opt = torch.optim.AdamW(net.parameters(), lr=.002, weight_decay=.015)
    lr = torch.optim.lr_scheduler.CosineAnnealingLR(opt, epochs, eta_min=.00008)
    history, best = [], float('inf')
    Path("models").mkdir(exist_ok=True)
    validation = torch.tensor(features(np.concatenate([raw[val], mirror(raw[val])])))
    for epoch in range(epochs):
        net.train()
        losses = []
        for ids in np.array_split(rng.permutation(tr), int(np.ceil(len(tr)/64))):
            x = torch.from_numpy(augment(raw[ids], rng, wide))
            out = net(x)
            loss = F.cross_entropy(out, y[ids], label_smoothing=.018)
            opt.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), 3.)
            opt.step()
            losses.append(loss.item())
        lr.step()
        net.eval()
        with torch.no_grad():
            scores = torch.cat([net(b) for b in validation.split(128)]).reshape(2,len(val),-1).mean(0)
        ce = F.cross_entropy(scores, y[val]).item()
        acc = (scores.argmax(1) == y[val]).float().mean().item()
        history.append(dict(epoch=epoch+1, train_loss=np.mean(losses), val_loss=ce, val_accuracy=acc))
        if ce < best:
            best, state, chosen = ce, copy.deepcopy(net.state_dict()), epoch+1
        print(f"Epoch {epoch+1:02}  loss {np.mean(losses):.3f}  val {ce:.3f}  accuracy {acc:.2%}", flush=True)
    net.load_state_dict(state)
    z = logits(net, raw[val])
    temp = min(np.arange(40, 251)/100, key=lambda t: F.cross_entropy(z/t, y[val]).item())
    tag = "wide" if wide else "compact"
    torch.save(dict(state=state, labels=labels, temperature=float(temp)), f"models/{tag}.pt")
    Path(f"models/{tag}_history.json").write_text(json.dumps(dict(seed=seed, best_epoch=chosen, history=history), indent=2))


def combine(partition=split):
    raw, y, labels, groups = dataset()
    _, val, _ = partition(groups)
    net = Pair(len(labels))
    for i, name in enumerate(["compact","wide"]):
        member, names, _ = load(f"models/{name}.pt")
        assert names == labels
        net.members[i].load_state_dict(member.state_dict())
    z = logits(net,raw[val])
    temp = min(np.arange(40,251)/100,key=lambda t:F.cross_entropy(z/t, y[val]).item())
    torch.save(dict(state=net.state_dict(),labels=labels,temperature=float(temp)), "models/ishara.pt")
    history = json.loads(Path("models/compact_history.json").read_text())
    history["wide"] = json.loads(Path("models/wide_history.json").read_text())
    history["combined_val_accuracy"] = (z.argmax(1)==y[val]).float().mean().item()
    print("Combined validation accuracy", history["combined_val_accuracy"])
    Path("models/history.json").write_text(json.dumps(history,indent=2))


def evaluate(partition=split):
    x, y, names, groups = dataset()
    net, labels, temp = load()
    assert names == labels
    tr, val, test = partition(groups)
    prob = (logits(net, x[test])/temp).softmax(1).numpy()
    target, pred = y[test].numpy(), prob.argmax(1)
    cm = np.zeros((len(names), len(names)), dtype=int)
    np.add.at(cm, (target, pred), 1)
    accepted = prob.max(1) >= .55
    ok = pred == target
    # Order-free reference. Fit one centroid per class using training clips only.
    mean = np.concatenate([features(b).mean(axis=1) for b in np.array_split(x,16)])
    centers = np.stack([mean[tr][y[tr].numpy()==i].mean(axis=0) for i in range(len(labels))])
    nearest = np.square(mean[test, None] - centers[None]).sum(-1).argmin(1)
    stats = dict(baseline_accuracy=float(np.mean(nearest == target)), labels=names, train=len(tr), validation=len(val), test=len(test),
                 temperature=temp, correct=int(ok.sum()), accuracy=ok.mean(),
                 macro_f1=np.mean(2*cm.diagonal()/np.maximum(1, cm.sum(0)+cm.sum(1))),
                 top3=(np.argsort(-prob)[:, :3] == target[:, None]).any(1).mean(),
                 threshold=.55, coverage=accepted.mean(),
                 accepted_accuracy=ok[accepted].mean() if accepted.any() else None,
                 per_signer={str(i):ok[groups[test]==i].mean() for i in np.unique(groups[test])},
                 confusion=cm.tolist())
    print({k:v for k,v in stats.items() if k not in ('confusion','labels')})
    Path("models/metrics.json").write_text(json.dumps(stats, indent=2))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--epochs", type=int, default=45)
    p.add_argument("--threads", type=int, default=3)
    p.add_argument("--seed", type=int, default=47)
    p.add_argument("--evaluate", action="store_true")
    p.add_argument("--fit-only", action="store_true")
    args = p.parse_args()
    torch.set_num_threads(args.threads)
    if not args.evaluate:
        fit(args.epochs, args.seed)
        fit(38, 81, wide=True)
        combine()
    if not args.fit_only:
        evaluate()
