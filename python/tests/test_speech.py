import io
import os
import signal
import sys
import threading
import time
import unittest
import warnings
from contextlib import redirect_stdout
from unittest import mock

import numpy as np
from fixture import StandInTest, option

import witness
from witness import (
    ChatterboxMultilingualTTS,
    ChatterboxTTS,
    ChatterboxTurboTTS,
    ChatterboxVC,
    _devices,
)
from witness._arrays import torch


class SpeechTest(StandInTest):
    def test_settings_arrive_as_given(self):
        model = ChatterboxTTS.from_pretrained("cpu")
        text = "Zwei\nZeilen, größer"
        speech = model.generate(text, 0.9, 0.01, 0.8, None, 0.7, 0.3, 1.1)
        call = self.call()
        self.assertEqual((model.sr, model.device), (24000, "cpu"))
        self.assertEqual(np.asarray(speech).tolist(), [[0.0, 0.5]])
        self.assertEqual(np.asarray(speech).dtype, np.float32)
        self.assertEqual((call["text"], call["models"]), (text, str(self.models)))
        self.assertIn("--whole", call["arguments"])
        expected = {
            "--model": "english",
            "--file": "-",
            "--repetition-penalty": "0.9",
            "--min-p": "0.01",
            "--top-p": "0.8",
            "--exaggeration": "0.7",
            "--cfg-weight": "0.3",
            "--temperature": "1.1",
            "--device": "cpu",
        }
        self.assertEqual({name: option(call, name) for name in expected}, expected)

    def test_nano(self):
        model = ChatterboxTurboTTS.from_local(self.models, "cuda:0", nano=True)
        model.generate("Hi.", top_k=5)
        call = self.call()
        self.assertEqual((option(call, "--model"), option(call, "--top-k")), ("nano", "5"))
        self.assertNotIn("--device", call["arguments"])

    def test_multilingual_models(self):
        for given, name in ((None, "v2"), ("v3", "v3"), ("t3_mtl23ls_v3.safetensors", "v3")):
            with self.subTest(t3_model=given):
                model = ChatterboxMultilingualTTS.from_local(self.models, "cpu", given)
                model.generate("Hallo.", "DE")
                call = self.call()
                self.assertEqual(option(call, "--model"), name)
                self.assertEqual(option(call, "--language"), "de")
        model.generate("Hallo.", language_id=None)
        self.assertEqual(option(self.call(), "--language"), "none")

    def test_conversion(self):
        model = ChatterboxVC.from_pretrained("cpu")
        recording = str(self.recording())
        model.generate(recording, target_voice_path=recording)
        made, converted = self.calls()
        self.assertEqual(made["arguments"][:2], ["voice", recording])
        self.assertEqual(converted["arguments"][:2], ["convert", recording])
        options = {a for a in converted["arguments"] if a.startswith("-")}
        self.assertEqual(options, {"--device", "--voice", "--seed", "-o"})
        model.generate(io.BytesIO(b"x"))
        self.assertEqual(self.call()["arguments"][0], "convert")

    def test_pace(self):
        model = ChatterboxTTS.from_pretrained("cpu")
        model.generate("Hi.", pace=1)
        self.assertEqual(option(self.call(), "--pace"), "1.0")
        model.generate("Hi.")
        self.assertNotIn("--pace", self.call()["arguments"])


class WayTest(StandInTest):
    def way(self, **arguments):
        self.model.generate("Hi.", **arguments)
        call = self.call()
        return call["exact"], "--fast" in call["arguments"]

    def setUp(self):
        super().setUp()
        self.model = ChatterboxTTS.from_pretrained("cpu")

    def test_one_speech(self):
        self.assertEqual(self.way(), (None, False))
        self.assertEqual(self.way(exact=True), ("1", False))
        self.assertEqual(self.way(fast=False), ("1", False))
        self.assertEqual(self.way(fast=True), ("0", True))
        self.assertEqual(self.way(exact=False), ("0", True))
        with self.assertRaises(ValueError):
            self.way(exact=True, fast=True)

    def test_the_environment_is_only_passed_on(self):
        self.model = ChatterboxMultilingualTTS.from_pretrained("cpu", "v3")
        german = {"language_id": "de"}
        os.environ["WITNESS_EXACT"] = "0"
        self.assertEqual(self.way(**german), ("0", False))
        self.assertEqual(self.way(fast=True, **german), ("0", True))
        self.assertEqual(self.way(exact=False, **german), ("0", True))
        witness.exact(False)
        self.addCleanup(witness.exact, None)
        self.assertEqual(self.way(**german), ("0", True))

    def test_all_further_speeches(self):
        witness.exact()
        self.assertEqual(self.way(), ("1", False))
        self.assertEqual(self.way(fast=True), ("0", True))
        witness.exact(False)
        self.assertEqual(self.way(), ("0", True))
        witness.exact(None)
        self.assertEqual(self.way(), (None, False))


class SeedTest(StandInTest):
    def seeds(self, speeches):
        for _ in range(speeches):
            self.model.generate("Hi.")
        return [int(option(call, "--seed")) for call in self.calls()]

    def setUp(self):
        super().setUp()
        self.model = ChatterboxTTS.from_pretrained("cpu")

    def test_speeches_count_on_from_the_seed(self):
        for seed in (42, 42, 0, 2**64 - 1, -1):
            with self.subTest(seed=seed):
                witness.manual_seed(seed)
                self.assertEqual(self.seeds(2), [seed % 2**64, (seed + 1) % 2**64])

    @unittest.skipIf(torch is None, "PyTorch is not installed")
    def test_random_numbers_drawn_by_others_change_nothing(self):
        torch.manual_seed(7)
        torch.rand(3)
        self.assertEqual(self.seeds(1), [7])
        torch.rand(3)
        self.assertEqual(self.seeds(1), [8])
        torch.manual_seed(7)
        self.assertEqual(self.seeds(1), [7])


class DeviceTest(StandInTest):
    def options(self, device):
        ChatterboxTTS.from_pretrained(device).generate("Hi.")
        return "--device" in self.call()["arguments"]

    def test_names(self):
        with self.assertRaisesRegex(RuntimeError, "device string: tpu"):
            ChatterboxTTS.from_pretrained("tpu")
        self.assertEqual([self.options(d) for d in ("cuda:1", "cpu", None)], [False, True, False])

    def test_mps_without_a_mac_is_the_processor(self):
        with mock.patch.object(sys, "platform", "linux"), redirect_stdout(io.StringIO()) as said:
            model = ChatterboxTTS.from_pretrained("mps")
        self.assertEqual(model.device, "cpu")
        self.assertIn("MPS not available", said.getvalue())

    def test_processor_beside_a_graphics_card_is_mentioned_once(self):
        os.environ["STAND_IN_CARD"] = "vulkan"
        with self.assertLogs("witness", "WARNING") as logs:
            self.assertTrue(self.options("cpu"))
            self.assertTrue(self.options("cpu"))
        self.assertEqual(len(logs.output), 1)
        os.environ["WITNESS_DEVICE"] = "vulkan"
        self.assertFalse(self.options("cpu"))

    def test_a_program_that_hangs_is_asked_once(self):
        model = ChatterboxTTS.from_pretrained("cpu")
        os.environ["STAND_IN_HANGS"] = "1"
        with mock.patch.object(_devices, "SECONDS_TO_ANSWER", 2):
            model.generate("Hi.")
            model.generate("Hi.")
            self.assertEqual(self.log.read_text().count("asked for the device"), 1)
            with self.assertRaisesRegex(TimeoutError, "no answer"):
                _devices.uses_processor("auto")


class MessageTest(StandInTest):
    def setUp(self):
        super().setUp()
        self.model = ChatterboxTTS.from_pretrained("cpu")

    def test_errors(self):
        for text, kind, message in (
            ("break", RuntimeError, "The GPU is gone"),
            ("no card", RuntimeError, 'No graphics card here. Or speak without it: device="cpu"'),
            ("no pack", RuntimeError, "This makes it: witness get v3 --device cpu"),
            ("option", ValueError, "min_p has to be from 0 to 1"),
        ):
            with self.subTest(text=text), self.assertRaises(kind) as caught:
                self.model.generate(text)
            self.assertEqual(str(caught.exception), message)

    def test_a_different_sound_is_a_warning_at_the_call(self):
        with warnings.catch_warnings(record=True) as caught:
            warnings.simplefilter("always")
            self.model.generate("differs")
        self.assertEqual([w.filename for w in caught], [__file__])

    def test_other_notices_are_logged_once(self):
        with self.assertLogs("witness", "WARNING") as logs:
            self.model.generate("elsewhere")
            self.model.generate("elsewhere")
        self.assertEqual(len(logs.output), 1)

    def test_mistakes_found_before_the_program_starts(self):
        multilingual = ChatterboxMultilingualTTS.from_pretrained("cpu")
        with self.assertRaisesRegex(ValueError, "Unsupported language_id 'xx'"):
            multilingual.generate("Hi.", "xx")
        with self.assertRaises(TypeError):
            self.model.generate(None)
        with self.assertRaises(FileNotFoundError):
            self.model.generate("Hi.", audio_prompt_path="nowhere.wav")
        with self.assertRaisesRegex(AttributeError, "inside the program"):
            self.model.t3
        self.model.conds = None
        with self.assertRaisesRegex(AssertionError, "prepare_conditionals"):
            self.model.generate("Hi.")
        self.assertEqual(self.calls(), [])

    @unittest.skipIf(sys.platform == "win32", "Windows has no SIGTERM")
    def test_interruption_lets_the_program_end_in_order(self):
        def interrupt():
            while "at work" not in self.log.read_text():
                time.sleep(0.02)
            os.kill(os.getpid(), signal.SIGINT)

        previous = signal.signal(signal.SIGINT, signal.default_int_handler)
        self.addCleanup(signal.signal, signal.SIGINT, previous)
        threading.Thread(target=interrupt, daemon=True).start()
        with self.assertRaises(KeyboardInterrupt):
            self.model.generate("wait")
        self.assertIn("ended in good order", self.log.read_text())
