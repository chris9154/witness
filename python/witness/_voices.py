import shutil
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np

from . import _models, _voice_pack
from ._arrays import is_tensor, to_array, to_tensor, torch, torch_device
from ._program import run


@dataclass
class T3Cond:
    speaker_emb: Any
    clap_emb: Any = None
    cond_prompt_speech_tokens: Any = None
    cond_prompt_speech_emb: Any = None
    emotion_adv: Any = 0.5

    def to(self, *, device=None, dtype=None):
        for name, value in vars(self).items():
            if is_tensor(value):
                own_dtype = dtype if value.is_floating_point() else None
                setattr(self, name, value.to(device=torch_device(device), dtype=own_dtype))
        return self

    def save(self, fpath):
        _require_torch()
        torch.save(vars(self), fpath)

    @staticmethod
    def load(fpath, map_location="cpu"):
        _require_torch()
        return T3Cond(**torch.load(fpath, map_location=map_location, weights_only=True))


@dataclass
class Conditionals:
    t3: T3Cond
    gen: dict

    def to(self, device):
        self.t3 = self.t3.to(device=device)
        for name, value in self.gen.items():
            if is_tensor(value):
                self.gen[name] = value.to(device=torch_device(device))
        return self

    def save(self, fpath):
        with temporary_folder() as folder:
            pack, converted = folder / "voice.cbv", folder / "voice.pt"
            self._write(pack)
            run("voice", pack, "-o", converted, *self._model_options(), models=_opened_folder())
            if hasattr(fpath, "write"):
                fpath.write(converted.read_bytes())
            else:
                shutil.copyfile(converted, fpath)

    @classmethod
    def load(cls, fpath, map_location="cpu"):
        return cls._create(fpath, _opened_folder(), *cls._model_options()).to(map_location)

    @classmethod
    def _model_options(cls):
        return []

    @classmethod
    def _create(cls, source, models, *options):
        with temporary_folder() as folder:
            pack = folder / "voice.cbv"
            run("voice", local_file(source, folder), "-o", pack, *options, models=models)
            return cls._read(pack)

    @classmethod
    def _read(cls, path):
        parts = _voice_pack.read(path)
        return cls(T3Cond(**parts["t3"]), {"prompt_feat_len": None, **parts["gen"]})

    def _write(self, path):
        _voice_pack.write(path, {"t3": vars(self.t3), "gen": self.gen})

    def _set_exaggeration(self, exaggeration):
        if to_array(self.t3.emotion_adv, "f4").ravel()[0] != np.float32(exaggeration):
            self.t3 = T3Cond(
                speaker_emb=self.t3.speaker_emb,
                cond_prompt_speech_tokens=self.t3.cond_prompt_speech_tokens,
                emotion_adv=to_tensor(np.full((1, 1, 1), exaggeration, "f4")),
            )


class temporary_folder(tempfile.TemporaryDirectory):
    def __init__(self):
        super().__init__(prefix="witness-")

    def __enter__(self):
        return Path(super().__enter__())


def local_file(recording, folder):
    if hasattr(recording, "read"):
        copy = folder / "recording"
        copy.write_bytes(recording.read())
        return copy
    path = Path(recording).absolute()
    if not path.exists():
        raise FileNotFoundError(2, "No such file or directory", str(recording))
    return path


def _require_torch():
    if torch is None:
        raise RuntimeError("T3Cond.save and T3Cond.load need PyTorch")


def _opened_folder():
    return _models.last_opened or _models.default_folder()
