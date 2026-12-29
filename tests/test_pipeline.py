import unittest
import numpy as np
import torch
from isl.features import prepare, features, WIDTH, mirror
from isl.model import load
from isl.train import split, dataset


class TestPipeline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.x, cls.y, cls.names, cls.groups = dataset()

    def test_split(self):
        partitions = split(self.groups)
        self.assertEqual(len(np.unique(np.concatenate(partitions))), len(self.groups))
        for a, ids in enumerate(partitions):
            self.assertEqual(len(np.unique(self.y[ids])), len(self.names))
            for other in partitions[:a]:
                self.assertFalse(set(self.groups[ids]) & set(self.groups[other]))

    def test_rejected(self):
        for x in [np.zeros((20,2,21,3)), np.ones((5,2,21,3)),
                  np.zeros((20,1,21,3)), np.full((20,2,21,3), np.nan)]:
            with self.assertRaises(ValueError):
                prepare(x)

    def test_contract(self):
        x = self.x[:24]
        f = features(x)
        self.assertEqual(f.shape, (24, 32, WIDTH))
        self.assertTrue(np.isfinite(f).all())
        for row in x:
            np.testing.assert_allclose(prepare(row[:, ::-1]), row, atol=1e-3)

    def test_reflection(self):
        from isl.train import logits
        net, _, _ = load()
        x = self.x[::137]
        reflected = mirror(x)
        np.testing.assert_allclose(mirror(reflected), x, atol=1e-6)
        self.assertTrue(np.array_equal(np.any(x, (-2, -1)), np.any(reflected, (-2, -1))))
        torch.set_num_threads(2)
        torch.testing.assert_close(logits(net, x), logits(net, reflected), atol=1e-4, rtol=1e-4)

    def test_model(self):
        net, names, temp = load()
        self.assertEqual(self.names, names)
        with torch.no_grad():
            out = (net(torch.from_numpy(features(self.x[:4]))) / temp).softmax(1)
        self.assertEqual(tuple(out.shape), (4, len(names)))
        self.assertTrue(torch.allclose(out.sum(1), torch.ones(4)))


if __name__ == '__main__':
    unittest.main()
