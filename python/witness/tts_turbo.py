from . import _devices, _models, _voices
from ._program import ProgramError, logger
from ._speech import S3_SR, S3GEN_SR, SpeechModel
from ._text import REPLACEMENTS, normalize_punctuation
from ._voices import T3Cond
from .models.s3gen.const import S3GEN_SIL

REPO_ID = "ResembleAI/chatterbox-turbo"
NANO_REPO_ID = "ResembleAI/chatterbox-nano"

CHECKPOINTS = {"turbo": "t3_turbo_v1.safetensors", "nano": "t3_nano_v1.safetensors"}
VOICE = "voices/turbo/default.cbv"
KEPT_PUNCTUATION = ("...", " - ", ";")


class Conditionals(_voices.Conditionals):
    @classmethod
    def load(cls, fpath, map_location="cpu"):
        folder = _voices._opened_folder()
        installed = [model for model in CHECKPOINTS if (folder / f"{model}.cbw").exists()]
        first, *others = installed or ["turbo"]
        with _voices.temporary_folder() as copies:
            source = _voices.local_file(fpath, copies)
            try:
                voice = cls._create(source, folder, *cls._model_options(first))
            except ProgramError as error:
                if error.code != "other-model" or not others:
                    raise
                voice = cls._create(source, folder, *cls._model_options(others[0]))
        return voice.to(map_location)

    @classmethod
    def _model_options(cls, model="turbo"):
        return ["--model", model]


def punc_norm(text: str) -> str:
    replaced = [pair for pair in REPLACEMENTS if pair[0] not in KEPT_PUNCTUATION]
    return normalize_punctuation(text, replaced)


class ChatterboxTurboTTS(SpeechModel):
    ENC_COND_LEN = 15 * S3_SR
    _conditionals = Conditionals

    def __init__(self, folder, device, conds=None, model_label="Turbo"):
        super().__init__(folder, device, model_label.lower(), conds)
        self.model_label = model_label

    @classmethod
    def from_local(cls, ckpt_dir, device, nano=False) -> "ChatterboxTurboTTS":
        device = _devices.checked(device)
        model = _model(nano)
        folder = _models.open_folder(ckpt_dir, _packs(model), model, device, CHECKPOINTS[model])
        return cls(folder, device, Conditionals._read(folder / VOICE), model.capitalize())

    @classmethod
    def from_pretrained(cls, device, nano=False) -> "ChatterboxTurboTTS":
        device = _devices.checked(device)
        model = _model(nano)
        folder = _models.download(_packs(model), model, device)
        return cls.from_local(folder, device, nano=nano)

    def prepare_conditionals(self, wav_fpath, exaggeration=0.5, norm_loudness=True):
        options = Conditionals._model_options(self._name)
        if not norm_loudness:
            options.append("--no-norm-loudness")
        try:
            self._prepare(wav_fpath, exaggeration, *options)
        except ProgramError as error:
            if error.code != "short-recording":
                raise
            raise AssertionError("Audio prompt must be longer than 5 seconds!") from None

    def generate(
        self,
        text,
        repetition_penalty=1.2,
        min_p=0.00,
        top_p=0.95,
        audio_prompt_path=None,
        exaggeration=0.0,
        cfg_weight=0.0,
        temperature=0.8,
        top_k=1000,
        norm_loudness=True,
        *,
        exact=None,
        fast=None,
        pace=None,
    ):
        if audio_prompt_path:
            self.prepare_conditionals(
                audio_prompt_path, exaggeration=exaggeration, norm_loudness=norm_loudness
            )
        self._require_conds()
        if cfg_weight > 0.0 or exaggeration > 0.0 or min_p > 0.0:
            logger.warning(
                "CFG, min_p and exaggeration are not supported by the "
                f"{self.model_label} version and will be ignored."
            )
        settings = {
            "--repetition-penalty": float(repetition_penalty),
            "--top-p": float(top_p),
            "--temperature": float(temperature),
            "--top-k": int(top_k),
        }
        return self._speak(text, settings, exact, fast, pace)


def _model(nano):
    return "nano" if nano else "turbo"


def _packs(model):
    return [
        f"{model}.cbw",
        f"{model}_words.cbw",
        "flow_turbo.cbw",
        "vocoder.cbw",
        "watermark.cbw",
        VOICE,
    ]
