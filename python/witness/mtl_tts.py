from typing import NamedTuple

from . import _devices, _models
from ._speech import REPO_ID, S3_SR, S3GEN_SR, SpeechModel
from ._text import SENTENCE_ENDS, normalize_punctuation
from ._voices import Conditionals, T3Cond
from .models.s3tokenizer import S3_TOKEN_RATE

DEFAULT_MULTILINGUAL_T3_MODEL = "t3_mtl23ls_v2.safetensors"
MULTILINGUAL_T3_MODELS = {
    "v2": "t3_mtl23ls_v2.safetensors",
    "t3_mtl23ls_v2": "t3_mtl23ls_v2.safetensors",
    "v3": "t3_mtl23ls_v3.safetensors",
    "t3_mtl23ls_v3": "t3_mtl23ls_v3.safetensors",
}


class Checkpoint(NamedTuple):
    model: str
    pack: str
    graphics_card_pack: str | None = None
    sixteen_bit_pack: str | None = None
    vocoder: str = "vocoder-v3.cbw"
    voice: str = "voices/default.cbv"

    def packs(self, device):
        return [self._t3_packs(device), "flow.cbw", self.vocoder, "watermark.cbw", self.voice]

    def _t3_packs(self, device):
        if self.graphics_card_pack is None:
            return self.pack
        if _devices.uses_processor(device):
            return (self.pack, self.sixteen_bit_pack)
        return (self.graphics_card_pack, self.pack)


V3 = Checkpoint("v3", "t3-v3.cbw", "t3-v3-split.cbw", "t3-v3-16.cbw", "vocoder.cbw")
PUBLISHED_CHECKPOINTS = {
    "t3_mtl23ls_v2.safetensors": Checkpoint("v2", "t3-v2.cbw", vocoder="vocoder.cbw"),
    "t3_mtl23ls_v3.safetensors": V3,
    "t3_zh_cmn.safetensors": Checkpoint("zh-cmn", "t3-zh-cmn.cbw", voice="voices/zh-cmn.cbv"),
    "t3_hi.safetensors": Checkpoint("hi", "t3-hi.cbw"),
    "t3_es_es.safetensors": Checkpoint("es-es", "t3-es-es.cbw"),
    "t3_es_mx_latam.safetensors": Checkpoint("es-mx-latam", "t3-es-mx-latam.cbw"),
    "t3_pt_br.safetensors": Checkpoint("pt-br", "t3-pt-br.cbw"),
    "t3_pt_pt.safetensors": Checkpoint("pt-pt", "t3-pt-pt.cbw"),
}

SUPPORTED_LANGUAGES = {
    "ar": "Arabic",
    "da": "Danish",
    "de": "German",
    "el": "Greek",
    "en": "English",
    "es": "Spanish",
    "fi": "Finnish",
    "fr": "French",
    "he": "Hebrew",
    "hi": "Hindi",
    "it": "Italian",
    "ja": "Japanese",
    "ko": "Korean",
    "ms": "Malay",
    "nl": "Dutch",
    "no": "Norwegian",
    "pl": "Polish",
    "pt": "Portuguese",
    "ru": "Russian",
    "sv": "Swedish",
    "sw": "Swahili",
    "tr": "Turkish",
    "zh": "Chinese",
}


def _resolve_multilingual_t3_model(t3_model: str | None) -> str:
    if t3_model is None:
        return DEFAULT_MULTILINGUAL_T3_MODEL
    if t3_model in MULTILINGUAL_T3_MODELS:
        return MULTILINGUAL_T3_MODELS[t3_model]
    if t3_model.endswith(".safetensors"):
        return t3_model
    raise ValueError(
        f"Unknown multilingual T3 model '{t3_model}'. "
        f"Expected one of {sorted(MULTILINGUAL_T3_MODELS)} or a .safetensors filename."
    )


def punc_norm(text: str) -> str:
    return normalize_punctuation(text, sentence_ends=(*SENTENCE_ENDS, "、", "，", "。", "？", "！"))


class ChatterboxMultilingualTTS(SpeechModel):
    def __init__(self, folder, device, conds=None, model="v2"):
        super().__init__(folder, device, model, conds)

    @classmethod
    def get_supported_languages(cls):
        return SUPPORTED_LANGUAGES.copy()

    @classmethod
    def from_local(
        cls,
        ckpt_dir,
        device,
        t3_model: str | None = None,
    ) -> "ChatterboxMultilingualTTS":
        device = _devices.checked(device)
        file = _resolve_multilingual_t3_model(t3_model)
        checkpoint = PUBLISHED_CHECKPOINTS.get(file, V3)
        folder = _models.open_folder(
            ckpt_dir,
            checkpoint.packs(device),
            checkpoint.model,
            device,
            file,
            is_custom=file not in PUBLISHED_CHECKPOINTS,
        )
        conds = Conditionals._read(folder / checkpoint.voice)
        return cls(folder, device, conds, checkpoint.model)

    @classmethod
    def from_pretrained(
        cls,
        device: "torch.device",
        t3_model: str | None = None,
    ) -> "ChatterboxMultilingualTTS":
        device = _devices.checked(device)
        file = _resolve_multilingual_t3_model(t3_model)
        if file not in PUBLISHED_CHECKPOINTS:
            raise FileNotFoundError(
                f"{file} is not one of the published checkpoints: "
                f"{', '.join(PUBLISHED_CHECKPOINTS)}. from_local reads other files from a folder"
            )
        checkpoint = PUBLISHED_CHECKPOINTS[file]
        folder = _models.download(checkpoint.packs(device), checkpoint.model, device)
        return cls.from_local(folder, device, t3_model=t3_model)

    def prepare_conditionals(self, wav_fpath, exaggeration=0.5):
        self._prepare(wav_fpath, exaggeration)

    def generate(
        self,
        text,
        language_id,
        audio_prompt_path=None,
        exaggeration=0.5,
        cfg_weight=0.5,
        temperature=0.8,
        repetition_penalty=1.2,
        min_p=0.05,
        top_p=1.0,
        *,
        exact=None,
        fast=None,
        pace=None,
    ):
        if language_id and language_id.lower() not in SUPPORTED_LANGUAGES:
            supported_langs = ", ".join(SUPPORTED_LANGUAGES.keys())
            raise ValueError(
                f"Unsupported language_id '{language_id}'. Supported languages: {supported_langs}"
            )
        if audio_prompt_path:
            self.prepare_conditionals(audio_prompt_path, exaggeration=exaggeration)
        self._require_conds()
        self.conds._set_exaggeration(exaggeration)
        settings = {
            "--language": language_id.lower() if language_id else "none",
            "--repetition-penalty": float(repetition_penalty),
            "--min-p": float(min_p),
            "--top-p": float(top_p),
            "--exaggeration": float(exaggeration),
            "--cfg-weight": float(cfg_weight),
            "--temperature": float(temperature),
        }
        return self._speak(text, settings, exact, fast, pace)
