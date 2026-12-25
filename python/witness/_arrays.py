import numpy as np

try:
    import torch
except ImportError:
    torch = None


def to_tensor(array):
    return array if torch is None else torch.from_numpy(array)


def to_array(value, dtype):
    if is_tensor(value):
        value = value.detach().cpu().numpy()
    return np.ascontiguousarray(value, dtype)


def is_tensor(value):
    return torch is not None and torch.is_tensor(value)


def torch_device(device):
    name = str(device).split(":")[0]
    if name == "auto" or name == "cuda" and not torch.cuda.is_available():
        return "cpu"
    if name == "mps" and not torch.backends.mps.is_available():
        return "cpu"
    return device
