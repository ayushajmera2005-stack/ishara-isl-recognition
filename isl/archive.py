"""Locate a local landmark archive or restore the version shipped in Git."""
import hashlib
import os
from pathlib import Path
from tempfile import NamedTemporaryFile

CHECKSUM = '4a7d36dda7f42a4e3792727791f4673613c0c311eb41820afa494685a0ecb984'


def dataset_path():
    """Prefer a local dataset, including one built with isl.pack."""
    target = Path('data/signs.npz')
    if target.is_file():
        return target
    digest = hashlib.sha256()
    with NamedTemporaryFile(dir=target.parent, delete=False) as out:
        temporary = Path(out.name)
    try:
        with temporary.open('wb') as out:
            for index in range(4):
                part = Path(f'{target}.part{index:02d}').read_bytes()
                out.write(part)
                digest.update(part)
        if digest.hexdigest() != CHECKSUM:
            raise ValueError('Landmark archive checksum mismatch. Restore all four data parts from Git.')
        os.replace(temporary, target)
    finally:
        temporary.unlink(missing_ok=True)
    return target


if __name__ == '__main__':
    print(dataset_path())
