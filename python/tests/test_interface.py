import dataclasses
import importlib
import inspect
import json
import os
import subprocess
import sys

from fixture import HERE, StandInTest

import witness
from witness import mtl_tts
from witness.models.t3.modules.cond_enc import T3Cond

ORIGINAL = json.loads((HERE / "original_api.json").read_text(encoding="utf-8"))
ADDED_TO_GENERATE = {"exact": None, "fast": None, "pace": None}


class InterfaceTest(StandInTest):
    def test_methods_take_the_arguments_of_the_original(self):
        for module, classes in ORIGINAL["classes"].items():
            for owner, methods in classes.items():
                own = getattr(importlib.import_module(f"witness.{module}"), owner)
                for name, expected in methods.items():
                    with self.subTest(module=module, method=f"{owner}.{name}"):
                        self.check_method(own, name, expected)

    def check_method(self, own, name, expected):
        is_classmethod = isinstance(inspect.getattr_static(own, name), classmethod)
        self.assertEqual(is_classmethod, expected["classmethod"])
        method = getattr(own, name)
        parameters = inspect.signature(method.__func__ if is_classmethod else method).parameters
        arguments = dict(parameters)
        if name == "generate" and own is not witness.ChatterboxVC:
            added = {argument: arguments.pop(argument) for argument in ADDED_TO_GENERATE}
            self.assertTrue(all(p.kind is p.KEYWORD_ONLY for p in added.values()))
            self.assertEqual({k: p.default for k, p in added.items()}, ADDED_TO_GENERATE)
        self.assertEqual(list(arguments), expected["arguments"])
        keyword_only = [key for key, p in arguments.items() if p.kind is p.KEYWORD_ONLY]
        self.assertEqual(keyword_only, expected.get("keyword_only", []))
        defaults = [p.default for p in arguments.values() if p.default is not p.empty]
        self.assertEqual(defaults, expected["defaults"])

    def test_fields(self):
        for own in (T3Cond, witness.Conditionals):
            fields = {
                field.name: "needed" if field.default is dataclasses.MISSING else field.default
                for field in dataclasses.fields(own)
            }
            with self.subTest(own=own):
                self.assertEqual(fields, ORIGINAL["fields"][own.__name__])

    def test_seconds_of_a_voice(self):
        for place, (encoder, decoder) in ORIGINAL["seconds_of_a_voice"].items():
            module, _, name = place.partition(".")
            own = getattr(importlib.import_module(f"witness.{module}"), name)
            with self.subTest(own=place):
                self.assertEqual(own.ENC_COND_LEN, encoder * 16000)
                self.assertEqual(own.DEC_COND_LEN, decoder * 24000)

    def test_constants(self):
        for module, constants in ORIGINAL["constants"].items():
            own = importlib.import_module(f"witness.{module}")
            for name, value in constants.items():
                with self.subTest(module=module, name=name):
                    self.assertEqual(getattr(own, name), value)

    def test_languages_and_checkpoints(self):
        for name, value in ORIGINAL["tables"].items():
            with self.subTest(name=name):
                self.assertEqual(getattr(mtl_tts, name), value)
        languages = witness.ChatterboxMultilingualTTS.get_supported_languages()
        self.assertEqual(languages, mtl_tts.SUPPORTED_LANGUAGES)

    def test_punc_norm(self):
        for module, examples in ORIGINAL["punc_norm"].items():
            punc_norm = importlib.import_module(f"witness.{module}").punc_norm
            for text, expected in examples:
                with self.subTest(module=module, text=text):
                    self.assertEqual(punc_norm(text), expected)

    def test_one_t3_cond(self):
        self.assertIs(T3Cond, witness.tts.T3Cond)


class UnchangedProgramTest(StandInTest):
    PROGRAM = """
import sys, chatterbox.vc, neighbour
from chatterbox.tts import ChatterboxTTS, punc_norm
from chatterbox.models.s3gen.const import S3GEN_SR
assert neighbour.ChatterboxTTS is ChatterboxTTS is chatterbox.ChatterboxTTS
if __name__ == "__main__":
    speech = ChatterboxTTS.from_pretrained("cpu").generate(sys.argv[1])
    print(tuple(speech.shape), S3GEN_SR, sys.argv[1:])
"""

    def setUp(self):
        super().setUp()
        (self.folder / "neighbour.py").write_text("from chatterbox import ChatterboxTTS\n")
        (self.folder / "speaks.py").write_text(self.PROGRAM)

    def run_python(self, *arguments, **environment):
        return subprocess.run(
            [sys.executable, "-m", "witness", *arguments],
            cwd=self.folder,
            env={**os.environ, "PYTHONPATH": str(HERE.parent), **environment},
            capture_output=True,
            text=True,
            timeout=60,
        )

    def test_script_and_module(self):
        for program in (["speaks.py"], [str(self.folder / "speaks.py")], ["-m", "speaks"]):
            with self.subTest(program=program):
                done = self.run_python(*program, "Hi.", "--fast")
                self.assertEqual(done.stdout, "(1, 2) 24000 ['Hi.', '--fast']\n", done.stderr)
                self.assertEqual(self.call()["text"], "Hi.")

    def test_unchanged_program_gets_the_graphics_card(self):
        done = self.run_python("speaks.py", "Hi.", STAND_IN_CARD="vulkan")
        self.assertNotIn("--device", self.call()["arguments"])
        self.assertIn("speaking on the test card", done.stderr)

    def test_usage(self):
        self.assertIn("usage:", self.run_python().stderr)
        self.assertEqual(self.run_python().returncode, 2)
        missing = self.run_python("nowhere.py")
        self.assertEqual((missing.returncode, missing.stderr), (1, "There is no nowhere.py\n"))
