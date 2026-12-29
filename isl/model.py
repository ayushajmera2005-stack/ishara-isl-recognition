"""Residual temporal classifier, also implemented in plain JS for offline inference."""
import torch
from torch import nn
from .features import WIDTH

CHANNELS = 96
DILATIONS = (1, 2, 4, 8)


class TemporalNet(nn.Module):
    def __init__(self, classes, channels=CHANNELS):
        super().__init__()
        self.stem = nn.Sequential(nn.Conv1d(WIDTH, channels, 1, bias=False),
                                  nn.BatchNorm1d(channels), nn.ReLU())
        self.blocks = nn.ModuleList(
            nn.Sequential(nn.Conv1d(channels, channels, 3, padding=d, dilation=d, bias=False),
                          nn.BatchNorm1d(channels), nn.ReLU(), nn.Dropout1d(.15))
            for d in DILATIONS)
        self.attention = nn.Conv1d(channels, 1, 1)
        self.dropout = nn.Dropout(.3)
        self.head = nn.Linear(2 * channels, classes)

    def forward(self, x):
        x = self.stem(x.transpose(1, 2))
        for block in self.blocks:
            x = x + block(x)
        gates = self.attention(x).softmax(-1)
        summary = torch.cat([(x * gates).sum(-1), x.amax(-1)], dim=1)
        return self.head(self.dropout(summary))


class Pair(nn.Module):
    def __init__(self, classes):
        super().__init__()
        self.members = nn.ModuleList([TemporalNet(classes, 96), TemporalNet(classes, 128)])

    def forward(self, x):
        return (self.members[0](x) + self.members[1](x)) * .5


def load(path="models/ishara.pt"):
    bundle = torch.load(path, map_location="cpu", weights_only=True)
    n = len(bundle["labels"])
    if "stem.0.weight" in bundle["state"]:
        model = TemporalNet(n, bundle["state"]["stem.0.weight"].shape[0])
    else:
        model = Pair(n)
    model.load_state_dict(bundle["state"])
    return model.eval(), bundle["labels"], bundle["temperature"]
