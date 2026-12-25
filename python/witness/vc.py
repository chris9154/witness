import numpy as np

from . import _devices, _models
from ._speech import REPO_ID, S3_SR, S3GEN_SR, Model
from ._voices import Conditionals, T3Cond, local_file, temporary_folder

MODEL = "convert"
CHECKPOINT = "s3gen.safetensors"
VOICE = "voices/default.cbv"
PACKS = ["voice.cbw", "flow.cbw", "vocoder.cbw", "watermark.cbw", "positions.cbw", VOICE]


class ChatterboxVC(Model):
    def __init__(self, folder, device, ref_dict=None):
        super().__init__(folder, device)
        self.ref_dict = ref_dict

    @classmethod
    def from_local(cls, ckpt_dir, device) -> "ChatterboxVC":
        device = _devices.checked(device)
        folder = _models.open_folder(ckpt_dir, PACKS, MODEL, device, CHECKPOINT)
        return cls(folder, device, Conditionals._read(folder / VOICE).gen)

    @classmethod
    def from_pretrained(cls, device) -> "ChatterboxVC":
        device = _devices.checked(device)
        return cls.from_local(_models.download(PACKS, MODEL, device), device)

    def set_target_voice(self, wav_fpath):
        options = _devices.arguments(self.device)
        self.ref_dict = Conditionals._create(wav_fpath, self._folder, *options).gen

    def generate(
        self,
        audio,
        target_voice_path=None,
    ):
        if target_voice_path:
            self.set_target_voice(target_voice_path)
        if self.ref_dict is None:
            raise AssertionError(
                "Please `prepare_conditionals` first or specify `target_voice_path`"
            )
        voice = Conditionals(_unused_t3_cond(), self.ref_dict)
        with temporary_folder() as folder:
            return self._run("convert", local_file(audio, folder), conds=voice)


def _unused_t3_cond():
    return T3Cond(
        speaker_emb=np.zeros((1, 256), "f4"),
        cond_prompt_speech_tokens=np.zeros((1, 1), "i4"),
    )
