import json
import math
import os
import unittest
import wave

import numpy as np
from fixture import HERE, StandInTest, example_voice

from witness import (
    ChatterboxMultilingualTTS,
    ChatterboxTTS,
    ChatterboxTurboTTS,
    ChatterboxVC,
    Conditionals,
    _devices,
    _program,
)
from witness._arrays import to_array, torch
from witness._voices import T3Cond

PROGRAM = HERE.parents[1] / "build/witness"


@unittest.skipUnless(PROGRAM.exists(), "tools/build.sh has not made build/witness")
class ProgramTest(StandInTest):
    def setUp(self):
        super().setUp()
        os.environ["WITNESS"] = str(PROGRAM)
        os.environ["WITNESS_DEVICE"] = "cpu"

    def tone(self):
        path = self.folder / "tone.wav"
        samples = np.sin(np.arange(24000) / 9) * 8000
        with wave.open(str(path), "wb") as file:
            file.setnchannels(1)
            file.setsampwidth(2)
            file.setframerate(24000)
            file.writeframes(samples.astype("<i2").tobytes())
        return path

    def test_the_device_has_the_fields_the_classes_read(self):
        device = json.loads(_program.run("devices", "--device", "cpu"))
        self.assertEqual(device["kind"], "cpu")
        self.assertTrue(device["title"])
        self.assertTrue(_devices.uses_processor("cpu"))

    def test_a_voice_file_keeps_every_value(self):
        path, expected = self.folder / "voice.pt", example_voice()
        expected.save(path)
        self.assert_same_voice(Conditionals.load(path), expected)
        if torch is not None:
            saved = torch.load(path, weights_only=True)
            self.assert_same_voice(Conditionals(T3Cond(**saved["t3"]), saved["gen"]), expected)

    def assert_same_voice(self, voice, expected):
        for own, other in ((vars(voice.t3), vars(expected.t3)), (voice.gen, expected.gen)):
            for name, value in other.items():
                if value is not None:
                    with self.subTest(name=name):
                        np.testing.assert_array_equal(to_array(own[name], value.dtype), value)

    def test_wrong_settings_are_named_as_in_python(self):
        english = ChatterboxTTS.from_pretrained("cpu")
        turbo = ChatterboxTurboTTS.from_pretrained("cpu")
        for model, name, value in (
            (english, "temperature", 0),
            (english, "temperature", math.nan),
            (english, "min_p", 1.5),
            (english, "top_p", -1),
            (english, "repetition_penalty", 0),
            (english, "cfg_weight", -1),
            (english, "exaggeration", math.inf),
            (english, "pace", 2),
            (turbo, "repetition_penalty", 0),
        ):
            with self.subTest(model=type(model).__name__, name=name, value=value):
                with self.assertRaisesRegex(ValueError, name):
                    model.generate("Hi.", **{name: value})

    def test_what_the_classes_send_is_understood(self):
        for model, arguments in (
            (ChatterboxTTS.from_pretrained("cpu"), ["Hi."]),
            (ChatterboxMultilingualTTS.from_pretrained("cpu", "v3"), ["Hi.", "de"]),
            (ChatterboxTurboTTS.from_pretrained("cpu"), ["Hi."]),
            (ChatterboxVC.from_pretrained("cpu"), [self.tone()]),
        ):
            with self.subTest(model=type(model).__name__):
                with self.assertRaisesRegex(RuntimeError, r"\.cbw"):
                    model.generate(*arguments)
