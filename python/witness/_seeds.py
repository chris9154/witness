import os
import threading

from ._arrays import torch

SEEDS = 2**64

_lock = threading.Lock()
_seed = None
_speeches = 0


def manual_seed(seed):
    global _seed, _speeches
    if torch is not None:
        return torch.manual_seed(seed)
    seed = int(seed)
    if not -(2**63) <= seed < SEEDS:
        raise RuntimeError("Overflow when unpacking long long")
    with _lock:
        _seed, _speeches = seed % SEEDS, 0


def next_seed():
    global _seed, _speeches
    with _lock:
        if torch is not None:
            seed = torch.initial_seed() % SEEDS
            if seed != _seed or _torch_was_seeded_again(seed):
                _seed, _speeches = seed, 0
            torch.rand(1, device="cpu")
        elif _seed is None:
            _seed = int.from_bytes(os.urandom(8), "little")
        seed = (_seed + _speeches) % SEEDS
        _speeches += 1
        return seed


def _torch_was_seeded_again(seed):
    untouched = torch.Generator().manual_seed(seed).get_state()
    return torch.equal(torch.get_rng_state(), untouched)
