"""Feature contract shared with studio/inference.js."""
import numpy as np

STEPS = 32
MIN_FRAMES = 6
TIPS = [4, 8, 12, 16, 20]
WIDTH = 312


def prepare(raw):
    """Drop frames with no hands, order by x, and resample in active time."""
    x = np.asarray(raw, np.float32)
    if x.ndim != 4 or x.shape[1:] != (2, 21, 3) or not np.isfinite(x).all():
        raise ValueError("Expected finite [frames, 2, 21, 3] coordinates")
    valid = np.any(x != 0, axis=(2, 3))
    active = np.flatnonzero(valid.any(axis=1))
    if len(active) < MIN_FRAMES:
        raise ValueError("Too few visible hand frames. Keep hands in view for the sign.")
    ids = active[np.floor(np.linspace(0, len(active)-1, STEPS)+.5).astype(int)]
    order = np.argsort(np.where(valid, x[:, :, 0, 0], np.inf), axis=1, kind="stable")
    return x[ids[:, None], order[ids]]


def features(x):
    """Vectorized for [batch, time, hand, joint, xyz]."""
    x = np.asarray(x, np.float32)
    wrist = x[..., :1, :]
    local = x - wrist
    scale = np.linalg.norm(local[..., [5, 9, 13, 17], :], axis=-1).mean(-1)
    local = (local / np.maximum(scale[..., None, None], .025)).clip(-4, 4)
    tips = local[..., TIPS, :]
    lengths = np.linalg.norm(tips, axis=-1)
    spread = np.linalg.norm(tips - tips[..., [1, 2, 3, 4, 0], :], axis=-1)
    present = np.any(x != 0, axis=(-1, -2))[..., None].astype(np.float32)
    location = (wrist[..., 0, :2] - .5) * 4 * present
    # Bone directions retain the detail of short finger segments. The second
    # stream gives more weight to movement relative to the clip and its speed.
    parents = [0,1,2,3,0,5,6,7,0,9,10,11,0,13,14,15,0,17,18,19]
    bones = local[...,1:,:] - local[...,parents,:]
    bones = bones / np.maximum(.045, np.linalg.norm(bones, axis=-1, keepdims=True))
    path = x[..., [0,4,8,12,16,20], :2].reshape(*scale.shape,12)
    p = np.pad(path, ((0,0),(1,1),(0,0),(0,0)), mode='edge')
    valid = np.pad(present, ((0,0),(1,1),(0,0),(0,0)), mode='edge')
    speed = np.clip((p[:,2:] - p[:,:-2])*9, -2, 2)*valid[:,2:]*valid[:,:-2]*present
    center = location.sum(1,keepdims=True)/np.maximum(present.sum(1,keepdims=True),1)
    delta = ((location-center)*2).clip(-3,3)*present
    together = (location - location[:,:,::-1]) * present * present[:,:,::-1]
    size = (scale[...,None] - .15)*4*present
    # Time encodes whether a hand shape is opening or closing the sequence.
    time = np.linspace(-1,1,x.shape[1],dtype=np.float32)[None,:,None,None]*present
    palm = (x[...,9,:2] - wrist[...,0,:2])*6
    return np.concatenate([local.reshape(*scale.shape, 63), lengths, spread,
                           location, present, bones.reshape(*scale.shape,60),
                           speed, delta, together, size, time, palm], -1).reshape(*x.shape[:-3], WIDTH)


def mirror(x):
    """Reflect non-empty hands, then restore left-to-right order per frame."""
    out = x.copy()
    valid = np.any(x != 0, axis=(-1, -2))
    out[..., 0] = np.where(valid[..., None], 1.0 - x[..., 0], 0.0)
    both = valid.all(axis=-1)
    out[both] = out[both][:, ::-1]
    return out
