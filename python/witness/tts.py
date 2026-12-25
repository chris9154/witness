from . import _devices, _models
from ._speech import REPO_ID, S3_SR, S3GEN_SR, SpeechModel
from ._text import normalize_punctuation
from ._voices import Conditionals, T3Cond

MODEL = "english"
CHECKPOINT = "t3_cfg.safetensors"
VOICE = "voices/default.cbv"
PACKS = ["t3.cbw", "flow.cbw", "vocoder.cbw", "watermark.cbw", VOICE]


def punc_norm(text: str) -> str:
    return normalize_punctuation(text)


class ChatterboxTTS(SpeechModel):
    def __init__(self, folder, device, conds=None):
        super().__init__(folder, device, MODEL, conds)

    @classmethod
    def from_local(cls, ckpt_dir, device) -> "ChatterboxTTS":
        device = _devices.checked(device)
        folder = _models.open_folder(ckpt_dir, PACKS, MODEL, device, CHECKPOINT)
        return cls(folder, device, Conditionals._read(folder / VOICE))

    @classmethod
    def from_pretrained(cls, device) -> "ChatterboxTTS":
        device = _devices.checked(device)
        return cls.from_local(_models.download(PACKS, MODEL, device), device)

    def prepare_conditionals(self, wav_fpath, exaggeration=0.5):
        self._prepare(wav_fpath, exaggeration)

    def generate(
        self,
        text,
        repetition_penalty=1.2,
        min_p=0.05,
        top_p=1.0,
        audio_prompt_path=None,
        exaggeration=0.5,
        cfg_weight=0.5,
        temperature=0.8,
        *,
        exact=None,
        fast=None,
        pace=None,
    ):
        if audio_prompt_path:
            self.prepare_conditionals(audio_prompt_path, exaggeration=exaggeration)
        self._require_conds()
        self.conds._set_exaggeration(exaggeration)
        settings = {
            "--repetition-penalty": float(repetition_penalty),
            "--min-p": float(min_p),
            "--top-p": float(top_p),
            "--exaggeration": float(exaggeration),
            "--cfg-weight": float(cfg_weight),
            "--temperature": float(temperature),
        }
        return self._speak(text, settings, exact, fast, pace)
