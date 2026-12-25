import os

import numpy as np

from . import _devices
from ._arrays import to_tensor
from ._program import run
from ._seeds import next_seed
from ._voices import Conditionals, temporary_folder

S3_SR = 16_000
S3GEN_SR = 24_000
REPO_ID = "ResembleAI/chatterbox"

NETWORKS = ("t3", "s3gen", "ve", "tokenizer", "watermarker")


_prefers_fast = False


def exact(on=True):
    global _prefers_fast
    _prefers_fast = on is not None and not on
    if on is None:
        os.environ.pop("WITNESS_EXACT", None)
    else:
        os.environ["WITNESS_EXACT"] = "1" if on else "0"


class Model:
    ENC_COND_LEN = 6 * S3_SR
    DEC_COND_LEN = 10 * S3GEN_SR

    def __init__(self, folder, device):
        self.sr = S3GEN_SR
        self.device = _devices.checked(device)
        self._folder = folder

    def __getattr__(self, name):
        owner = type(self).__name__
        if name in NETWORKS:
            raise AttributeError(
                f"{owner} has no {name}: the networks run inside the program witness. "
                f"{owner}.from_local(FOLDER, device) reads fine-tuned weights of T3, "
                "with any LoRA merged into them"
            )
        raise AttributeError(f"{owner!r} object has no attribute {name!r}")

    def _run(self, *arguments, conds, text="", environment=None):
        with temporary_folder() as folder:
            voice, samples = folder / "voice.cbv", folder / "speech.f32"
            conds._write(voice)
            run(
                *arguments,
                *_devices.arguments(self.device),
                "--voice",
                voice,
                "--seed",
                next_seed(),
                "-o",
                samples,
                models=self._folder,
                text=text,
                environment=environment,
            )
            return to_tensor(np.fromfile(samples, "<f4")[None])


class SpeechModel(Model):
    _conditionals = Conditionals

    def __init__(self, folder, device, name, conds=None):
        super().__init__(folder, device)
        self.conds = conds
        self._name = name

    def _prepare(self, recording, exaggeration, *options):
        self.conds = self._conditionals._create(
            recording,
            self._folder,
            *_devices.arguments(self.device),
            "--exaggeration",
            float(exaggeration),
            *options,
        )

    def _require_conds(self):
        if self.conds is None:
            raise AssertionError(
                "Please `prepare_conditionals` first or specify `audio_prompt_path`"
            )

    def _speak(self, text, settings, exact, fast, pace):
        if not isinstance(text, str):
            raise TypeError(f"The text has to be a str, not {type(text).__name__}")
        options = ["--model", self._name, "--file", "-", "--whole"]
        for option, value in settings.items():
            options += [option, value]
        if pace is not None:
            options += ["--pace", float(pace)]
        environment = {}
        chosen = _chosen_way(exact, fast)
        if chosen is not None:
            environment["WITNESS_EXACT"] = "1" if chosen else "0"
        if chosen is False or chosen is None and _still_prefers_fast():
            options.append("--fast")
        return self._run(*options, conds=self.conds, text=text, environment=environment)


def _chosen_way(exact, fast):
    if exact is not None and fast is not None and bool(exact) == bool(fast):
        raise ValueError("exact and fast exclude each other")
    if fast is not None:
        return not fast
    return None if exact is None else bool(exact)


def _still_prefers_fast():
    return _prefers_fast and os.environ.get("WITNESS_EXACT") == "0"
