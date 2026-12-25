import contextlib
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

from witness import Conditionals, _devices, _models, _program
from witness._voices import T3Cond

HERE = Path(__file__).resolve().parent

PACKS = (
    "t3 t3-v2 t3-v3 flow vocoder watermark voice positions "
    "turbo turbo_words nano nano_words flow_turbo"
).split()


def example_voice():
    return Conditionals(
        T3Cond(
            speaker_emb=np.arange(256, dtype="f4")[None] / 4,
            cond_prompt_speech_tokens=np.array([[6560, 0, 7]]),
            emotion_adv=np.full((1, 1, 1), 0.75, "f4"),
        ),
        {
            "prompt_token": np.array([[1, 2]]),
            "prompt_token_len": np.array([2]),
            "prompt_feat": -np.arange(320, dtype="f4").reshape(1, 4, 80),
            "prompt_feat_len": None,
            "embedding": np.arange(192, dtype="f4")[None],
        },
    )


class StandInTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.models = self.folder / "models"
        self.log = self.folder / "log"
        self.log.touch()
        (self.models / "voices/turbo").mkdir(parents=True)
        for pack in PACKS:
            (self.models / f"{pack}.cbw").touch()
        for voice in ("voices/default.cbv", "voices/turbo/default.cbv"):
            example_voice()._write(self.models / voice)

        program = self.folder / "program"
        program.write_text(f"#!{sys.executable}\n{(HERE / 'stand_in.py').read_text()}")
        program.chmod(0o755)
        environment = {
            name: value
            for name, value in os.environ.items()
            if not name.startswith(("WITNESS", "HF_"))
        }
        environment |= {
            "WITNESS": str(program),
            "WITNESS_MODELS": str(self.models),
            "STAND_IN": str(self.folder),
        }
        self.enterContext(mock.patch.dict(os.environ, environment, clear=True))
        self.enterContext(mock.patch.object(_models, "last_opened", None))
        self.enterContext(mock.patch.object(_program, "_logged_once", set()))
        _devices._chosen.cache_clear()
        _devices._card.cache_clear()
        self.stderr = self.enterContext(contextlib.redirect_stderr(io.StringIO()))

    def enterContext(self, context):
        result = context.__enter__()
        self.addCleanup(context.__exit__, None, None, None)
        return result

    def calls(self):
        lines = self.log.read_text(encoding="utf-8").splitlines()
        self.log.write_text("")
        return [json.loads(line) for line in lines if line.startswith("{")]

    def call(self):
        (call,) = self.calls()
        return call

    def recording(self, name="a.wav", content=b"x"):
        path = self.folder / name
        path.write_bytes(content)
        return path


def option(call, name):
    arguments = call["arguments"]
    return arguments[arguments.index(name) + 1]
