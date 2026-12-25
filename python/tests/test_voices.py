import io
import json
import os
import unittest

import numpy as np
from fixture import StandInTest, example_voice, option

from witness import ChatterboxTTS, ChatterboxTurboTTS, Conditionals, tts_turbo
from witness._arrays import to_array, torch
from witness._voice_pack import HEADER, MAGIC, PAGE
from witness._voices import T3Cond


class OneTimeStream(io.RawIOBase):
    def __init__(self, content):
        super().__init__()
        self.content = content

    def readable(self):
        return True

    def readinto(self, buffer):
        count = min(len(buffer), len(self.content))
        buffer[:count] = self.content[:count]
        self.content = self.content[count:]
        return count


class VoiceTest(StandInTest):
    def test_a_pack_keeps_every_value(self):
        voice, expected = Conditionals._read(self.models / "voices/default.cbv"), example_voice()
        for own, other in ((vars(voice.t3), vars(expected.t3)), (voice.gen, expected.gen)):
            self.assertEqual(set(own), set(other))
            for name, value in other.items():
                with self.subTest(name=name):
                    if value is None:
                        self.assertIsNone(own[name])
                    else:
                        np.testing.assert_array_equal(to_array(own[name], value.dtype), value)
        self.assertTrue(str(voice.gen["prompt_token"].dtype).endswith("int64"))

    def test_save_and_load(self):
        path, buffer = self.folder / "v.pt", io.BytesIO()
        example_voice().save(path)
        example_voice().save(buffer)
        self.assertEqual(buffer.getvalue(), path.read_bytes())
        Conditionals.load(path)
        self.assertNotIn("--model", self.calls()[-1]["arguments"])

    def test_load_uses_the_folder_of_the_opened_model(self):
        path = self.folder / "v.pt"
        example_voice().save(path)
        ChatterboxTTS.from_local(self.models, "cpu")
        os.environ["WITNESS_MODELS"] = "/nowhere"
        Conditionals.load(path)
        self.assertEqual(self.calls()[-1]["models"], str(self.models))

    def test_exaggeration(self):
        model = ChatterboxTTS.from_pretrained("cpu")
        model.generate("Hi.", exaggeration=2)
        self.assertEqual(float(model.conds.t3.emotion_adv[0, 0, 0]), 2)

    @unittest.skipIf(torch is None, "PyTorch is not installed")
    def test_load_puts_tensors_on_the_asked_device(self):
        for conditionals, content in ((Conditionals, b"x"), (tts_turbo.Conditionals, b"turbo")):
            with self.subTest(conditionals=conditionals):
                voice = conditionals.load(self.recording("a.pt", content), map_location="meta")
                self.assertEqual(voice.t3.speaker_emb.device.type, "meta")
                self.assertEqual(voice.gen["embedding"].device.type, "meta")

    @unittest.skipIf(torch is None, "PyTorch is not installed")
    def test_a_t3_cond_keeps_every_value(self):
        path, expected = self.folder / "cond.pt", example_voice().t3
        expected.emotion_adv = torch.full((1, 1, 1), 0.75)
        expected.speaker_emb = torch.arange(256.0)[None]
        expected.cond_prompt_speech_tokens = torch.tensor([[6560, 0, 7]])
        expected.save(path)
        loaded = T3Cond.load(path)
        for name, value in vars(expected).items():
            with self.subTest(name=name):
                if value is None:
                    self.assertIsNone(getattr(loaded, name))
                else:
                    self.assertTrue(torch.equal(getattr(loaded, name), value))


class DamagedPackTest(StandInTest):
    def setUp(self):
        super().setUp()
        self.pack = (self.models / "voices/default.cbv").read_bytes()

    def assert_refused(self, content):
        with self.assertRaises(ValueError):
            Conditionals._read(self.recording("damaged.cbv", content))

    def with_entries(self, change):
        pack = self.pack
        _, index_length, _, _ = HEADER.unpack_from(pack)
        index = json.loads(pack[HEADER.size : HEADER.size + index_length])
        change(index["tensors"])
        changed = json.dumps(index).encode().ljust(index_length)
        header = HEADER.pack(MAGIC, len(changed), PAGE, len(pack))
        return (header + changed).ljust(PAGE, b"\0") + pack[PAGE:]

    def test_the_undamaged_pack_is_read(self):
        same = self.with_entries(lambda entries: None)
        Conditionals._read(self.recording("same.cbv", same))

    def test_damaged_headers_are_refused(self):
        _, index_length, data_start, length = HEADER.unpack_from(self.pack)
        for reason, *numbers in (
            ("index in the data", PAGE, data_start, length),
            ("index cut off", index_length - 1, data_start, length),
            ("data in the header", index_length, 0, length),
            ("data between pages", index_length, data_start + 8, length),
            ("data behind the end", index_length, length + PAGE, length),
            ("another length", index_length, data_start, length + PAGE),
        ):
            with self.subTest(reason=reason):
                self.assert_refused(HEADER.pack(MAGIC, *numbers) + self.pack[HEADER.size :])
        for reason, content in (
            ("empty", b""),
            ("only the first word", MAGIC),
            ("cut off", self.pack[:-PAGE]),
            ("another kind", b"RIFF" + self.pack[4:]),
        ):
            with self.subTest(reason=reason):
                self.assert_refused(content)

    def test_header_bytes_are_never_a_tensor(self):
        content = self.with_entries(lambda entries: entries[0].update(offset=8))
        _, index_length, _, length = HEADER.unpack_from(content)
        self.assert_refused(HEADER.pack(MAGIC, index_length, 0, length) + content[HEADER.size :])

    def test_wrong_fields_are_refused(self):
        def set_first(name, value):
            return lambda entries: entries[0].update({name: value})

        for reason, change in (
            ("missing", lambda entries: entries.pop()),
            ("twice", lambda entries: entries.append(dict(entries[0]))),
            ("type", set_first("dtype", "u8")),
            ("shape", set_first("shape", [3, 5])),
            ("another shape of the same size", set_first("shape", [2, 128])),
            ("no shape", set_first("shape", [])),
            ("inferred shape", set_first("shape", [1, -1])),
            ("fraction in the shape", set_first("shape", [1, 256.0])),
            ("truth value in the shape", set_first("shape", [True, 256])),
            ("fraction as the offset", set_first("offset", float(PAGE))),
            ("overlap", lambda entries: entries[1].update(offset=PAGE)),
            ("between pages", lambda entries: entries[1].update(offset=2 * PAGE + 4)),
            ("in the header", set_first("offset", 8)),
            ("behind the end", set_first("offset", 2**40)),
            ("last one behind the end", lambda entries: entries[-1].update(offset=2**40)),
            ("length", set_first("bytes", 6)),
        ):
            with self.subTest(reason=reason):
                self.assert_refused(self.with_entries(change))


class TurboVoiceTest(StandInTest):
    def test_voice_files_belong_to_their_model(self):
        for name, other in (("nano", "turbo"), ("turbo", "nano")):
            with self.subTest(model=name):
                own = self.recording("own.pt", name.encode())
                foreign = self.recording("foreign.pt", other.encode())
                model = ChatterboxTurboTTS.from_local(self.models, "cpu", nano=name == "nano")
                model.prepare_conditionals(own)
                with self.assertRaisesRegex(RuntimeError, "another model"):
                    model.prepare_conditionals(foreign)
                self.calls()
                tts_turbo.Conditionals.load(own)
                self.assertEqual(option(self.calls()[-1], "--model"), name)

    def test_load_with_only_nano_installed(self):
        (self.models / "turbo.cbw").unlink()
        tts_turbo.Conditionals.load(self.recording("a.pt", b"nano"))
        self.assertEqual(option(self.call(), "--model"), "nano")

    def test_load_reads_a_stream_once(self):
        tts_turbo.Conditionals.load(OneTimeStream(b"nano"))
        tried = [option(call, "--model") for call in self.calls()]
        self.assertEqual(tried, ["turbo", "nano"])

    def test_a_short_recording(self):
        model = ChatterboxTurboTTS.from_local(self.models, "cpu")
        with self.assertRaisesRegex(AssertionError, "longer than 5 seconds"):
            model.generate("Hi.", audio_prompt_path=self.recording("short.wav"))
