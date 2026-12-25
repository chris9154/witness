import os
import sys
from unittest import mock

from fixture import StandInTest, option

from witness import (
    ChatterboxMultilingualTTS,
    ChatterboxTTS,
    ChatterboxTurboTTS,
    ChatterboxVC,
)


class DownloadTest(StandInTest):
    def test_only_what_is_missing_is_downloaded(self):
        ChatterboxTTS.from_pretrained("cpu")
        self.assertEqual(self.calls(), [])
        for model, pack, arguments, command in (
            (ChatterboxTTS, "t3", ["cpu"], ["get", "english", "--device", "cpu"]),
            (ChatterboxTTS, "t3", ["cuda"], ["get", "english"]),
            (ChatterboxVC, "voice", ["cuda"], ["get", "convert"]),
            (ChatterboxMultilingualTTS, "t3-v3", ["cpu", "v3"], ["get", "v3", "--device", "cpu"]),
        ):
            with self.subTest(command=command):
                (self.models / f"{pack}.cbw").unlink()
                model.from_pretrained(*arguments)
                self.assertEqual(self.call()["arguments"], command)
                self.assertIn("Loading a file", self.stderr.getvalue())

    def test_offline(self):
        os.environ["HF_HUB_OFFLINE"] = "1"
        (self.models / "t3.cbw").unlink()
        with self.assertRaisesRegex(FileNotFoundError, "lacks t3.cbw.*witness get english"):
            ChatterboxTTS.from_pretrained("cpu")
        self.assertEqual(self.calls(), [])

    def test_failure(self):
        (self.models / "turbo.cbw").unlink()
        with self.assertRaisesRegex(RuntimeError, "Cannot reach huggingface.co"):
            ChatterboxTurboTTS.from_pretrained("cpu")

    def test_unknown_checkpoints(self):
        with self.assertRaisesRegex(ValueError, "Unknown multilingual T3 model 'v4'"):
            ChatterboxMultilingualTTS.from_pretrained("cpu", "v4")
        with self.assertRaisesRegex(FileNotFoundError, "not one of the published"):
            ChatterboxMultilingualTTS.from_pretrained("cpu", "mine.safetensors")


class PackChoiceTest(StandInTest):
    def setUp(self):
        super().setUp()
        (self.models / "t3-v3.cbw").rename(self.models / "t3-v3-split.cbw")

    def test_a_graphics_card_reads_the_split_pack(self):
        os.environ["STAND_IN_CARD"] = "vulkan"
        ChatterboxMultilingualTTS.from_local(self.models, "cuda", "v3")
        os.environ["WITNESS_DEVICE"] = "cpu"
        self.assert_refused("cuda")

    def test_the_processor_does_not(self):
        self.assert_refused("cpu")
        self.assert_refused("cuda")

    def test_mps_means_the_processor_where_there_is_no_mac(self):
        os.environ["STAND_IN_CARD"] = "vulkan"
        with mock.patch.object(sys, "platform", "linux"):
            self.assert_refused("mps")

    def test_unknown_devices_are_refused_before_a_download(self):
        (self.models / "t3-v3-split.cbw").unlink()
        with self.assertRaisesRegex(RuntimeError, "device type"):
            ChatterboxMultilingualTTS.from_pretrained("toaster", "v3")
        self.assertEqual(self.calls(), [])

    def test_weights_of_16_bits_are_enough_for_the_processor(self):
        (self.models / "t3-v3-split.cbw").rename(self.models / "t3-v3-16.cbw")
        ChatterboxMultilingualTTS.from_local(self.models, "cpu", "v3")

    def assert_refused(self, device):
        with self.assertRaisesRegex(FileNotFoundError, "lacks t3-v3.cbw"):
            ChatterboxMultilingualTTS.from_local(self.models, device, "v3")


class CheckpointTest(StandInTest):
    def test_checkpoints_are_converted(self):
        theirs = self.folder / "theirs"
        theirs.mkdir()
        multilingual = ChatterboxMultilingualTTS
        for model, arguments, file, name in (
            (ChatterboxTTS, [], "t3_cfg", "english"),
            (ChatterboxVC, [], "s3gen", "convert"),
            (multilingual, [], "t3_mtl23ls_v2", "v2"),
            (multilingual, ["bangla.safetensors"], "bangla", "v3"),
            (ChatterboxTurboTTS, [True], "t3_nano_v1", "nano"),
        ):
            with self.subTest(file=file):
                path = theirs / f"{file}.safetensors"
                path.touch()
                opened = model.from_local(theirs, "cuda", *arguments)
                self.assertEqual(self.call()["arguments"], ["get", name, "--from", str(path)])
                self.assertEqual(opened._folder, self.models)

    def test_published_packs_never_stand_in_for_a_custom_checkpoint(self):
        with self.assertRaisesRegex(FileNotFoundError, "bangla.safetensors"):
            ChatterboxMultilingualTTS.from_local(self.models, "cpu", "bangla.safetensors")
        self.assertEqual(self.calls(), [])
        (self.models / "bangla.safetensors").touch()
        ChatterboxMultilingualTTS.from_local(self.models, "cpu", "bangla.safetensors")
        self.assertIn("--from", self.call()["arguments"])

    def test_an_incomplete_conversion_is_refused(self):
        (self.models / "t3_cfg.safetensors").touch()
        os.environ["STAND_IN_CONVERTED"] = str(self.folder)
        with self.assertRaisesRegex(FileNotFoundError, "lacks t3.cbw"):
            ChatterboxTTS.from_local(self.models, "cpu")

    def test_speaks_with_the_converted_model(self):
        (self.models / "bangla.safetensors").touch()
        model = ChatterboxMultilingualTTS.from_local(self.models, "cpu", "bangla.safetensors")
        self.calls()
        model.generate("Hi.", "en")
        self.assertEqual(option(self.call(), "--model"), "v3")
