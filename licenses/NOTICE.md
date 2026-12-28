# Third-party notices

Witness is released under the [MIT License](../LICENSE). This file lists the code, arithmetic, tables and texts in it that come from other projects. They stay under the licenses named here, whose texts are in this folder or linked.

## Chatterbox

The networks, text rules, voice files and Python classes are written after [Chatterbox](https://github.com/resemble-ai/chatterbox) (commit ab55923) and [Perth](https://github.com/resemble-ai/Perth) 1.0.1 by Resemble AI, under the MIT License. [One text](Chatterbox.txt) covers both.

Chatterbox itself uses networks of others. Their authors and licenses are in [networks](networks.txt), with [Apache-2.0](Apache-2.0.txt).

| Part | Comes from | License |
|---|---|---|
| language model, `src/speech/t3/` and `src/speech/turbo/` | Transformers: Llama and GPT-2 | Apache 2.0 |
| sound decoder, `src/speech/flow/` | CosyVoice, WeNet, ESPnet; Matcha-TTS, conformer; Diffusers | Apache 2.0; MIT; Apache 2.0 |
| vocoder, `src/speech/vocoder/` | CosyVoice; HiFi-GAN | Apache 2.0; MIT |
| voice analysis, `src/speech/voice/` | S3Tokenizer; CAMPPlus of 3D-Speaker and FunASR; Real-Time-Voice-Cloning | Apache 2.0; MIT; MIT |

## Code and arithmetic

These parts are written in Blood after the source of the other project, or add and round in its order.

| Project | Used in | License |
|---|---|---|
| Apple Lossless decoder (a port, changed) | `src/sound/alac.blood` | Apache 2.0: [ALAC](ALAC.txt), [Apache-2.0](Apache-2.0.txt) |
| Arm's optimized routines (`sincosf`, `powf`) | `src/speech/watermark/functions.blood`, `src/get/voice.blood` | MIT: [text](ARM-optimized-routines.txt) |
| CORE-MATH (`atan2f`) | `src/speech/watermark/functions.blood` | MIT: [text](CORE-MATH.txt) |
| libopus 1.4 (a port) | `src/sound/opus/`, `src/sound/encode/opus.blood`, `src/sound/encode/range_encoder.blood` | BSD: [text](libopus.txt) |
| librosa 0.11 | `src/speech/voice/cpu.blood`, `src/get/tables_tests.blood` | ISC: [text](librosa.txt) |
| libvorbis 1.3.7 (a port, with the order of sums of libsndfile's build) | `src/sound/vorbis/` | BSD: [text](libvorbis.txt) |
| MeCab | `src/speech/lang/japanese.blood` | BSD: [text](MeCab.txt) |
| minimp3 (a port) | `src/sound/mp3/`, and its tables also in `src/sound/encode/mp3/` | CC0: [text](minimp3.txt) |
| NumPy 1.26 | `src/speech/voice/cpu.blood`, `src/speech/turbo/loudness.blood` | BSD: [text](NumPy.txt) |
| oneDNN | `src/speech/watermark/` | Apache 2.0: [notice](oneDNN.txt), [text](Apache-2.0.txt) |
| OpenBLAS 0.3.23 | `src/speech/voice/cpu.blood`, `src/speech/watermark/` | BSD: [text](OpenBLAS.txt) |
| PocketFFT | `src/speech/voice/cpu.blood` | BSD: [text](PocketFFT.txt) |
| pyloudnorm 0.2.0 | `src/speech/turbo/loudness.blood` | MIT: [text](pyloudnorm.txt) |
| Python 3.11 (`textwrap`) | `src/speech/text/wrap.blood` | PSF 2.0: [text](Python.txt) |
| PyTorch 2.9.1 | the kernels in `src/cpu/` and `src/kernels/`, `src/speech/text/philox.blood`, `src/speech/voice/cpu.blood`, `src/speech/watermark/find.blood`, `src/speech/watermark/spectrum.blood`, `src/speech/watermark/network.blood` | BSD: [text](PyTorch.txt) |
| Random123 | `src/speech/text/philox.blood`, and the same generator in `src/cpu/` and `src/kernels/` | BSD: [text](Random123.txt) |
| rocBLAS | the order of sums in the matrix products in `src/cpu/` and `src/kernels/` | MIT and BSD: [text](rocBLAS.txt) |
| rocFFT 1.0.37 | the Fourier transforms in `src/cpu/` and `src/kernels/` | MIT: [text](rocFFT.txt) |
| ROCm device libraries 7.13 | the mathematical functions in `src/cpu/math/` and `src/kernels/` | NCSA: [text](ROCm-Device-Libs.txt) |
| rocRAND | the random numbers in `src/cpu/` and `src/kernels/` | MIT: [text](rocRAND.txt) |
| SciPy | `src/speech/watermark/find.blood`, a table in `src/get/recorded.blood`, `src/speech/turbo/loudness.blood` | BSD: [text](SciPy.txt) |
| SLEEF | `src/speech/watermark/functions.blood`, `src/speech/watermark/vectors.blood`, `src/speech/watermark/find.blood`, `src/get/flow.blood`, `src/get/tables_tests.blood` | Boost 1.0: [text](SLEEF.txt) |
| spacy-pkuseg 1.0.2 | `src/speech/lang/chinese.blood` | MIT: [text](spacy-pkuseg.txt) |
| torchaudio | `src/cpu/voice/`, tables in `src/get/recorded.blood`, `src/get/tables_tests.blood` | BSD: [text](torchaudio.txt) |
| [xn-ptts](https://github.com/gradium-ai/xn-ptts) by Gradium (commit 9f321ec): how it prepares English text, and how Phonon runs | `src/speech/phonon/` | MIT: [text](xn-ptts.txt) |

## Data

| Source | Used in | License |
|---|---|---|
| Anek Latin by the Anek Project Authors, cut down to the letters of the page | `src/serve/page/fonts/anek-latin.woff2` | OFL 1.1: [text](fonts.txt) |
| Newsreader by the Newsreader Project Authors | `src/serve/page/fonts/newsreader-400.woff2`, `src/serve/page/fonts/newsreader-500.woff2` | OFL 1.1: [text](fonts.txt) |
| [phonon-31m-en](https://huggingface.co/gradium/phonon-31m-en) by Gradium: its tokenizer | `tests/data/phonon_tokenizer.model` | Apache 2.0: [text](Apache-2.0.txt) |
| Unicode character database | `src/speech/lang/tables.blood`, `src/speech/text/pychars.blood`, `src/speech/turbo/letters.blood`, `src/speech/text/text.blood` | [Unicode](Unicode.txt) |
| vo-aacenc 0.1.3 by VisualOn: tables of the AAC standard | `src/sound/aac/tables.blood` | Apache 2.0: [notice](vo-aacenc.txt), [text](Apache-2.0.txt) |
| [LibriSpeech](https://www.openslr.org/12) by Vassil Panayotov, Guoguo Chen, Daniel Povey and Sanjeev Khudanpur, in the subset [`dev-clean-2`](https://www.openslr.org/31), utterances 84-121550-0013, 174-168635-0002, 251-136532-0003, 1272-135031-0024, 1462-170145-0000, 1988-147956-0000, 1993-147964-0010, 2035-147961-0000, 2412-153948-0006, 2428-83699-0000, 2803-154320-0001, 3000-15664-0010, 3536-23268-0001, 3576-138058-0000, 3752-4944-0022 and 6241-61943-0027: speech tokens and voice vectors computed from recordings, not the recordings | `src/get/lines.blood` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

## In the built program

| Project | License |
|---|---|
| Blood's standard library and its package `flac`, Copyright (c) 2026 Anomaly | MIT, with further notices: [Blood](Blood.txt) |

## Downloaded by `witness get`

The files come from [huggingface.co/Chrissstopher/witness](https://huggingface.co/Chrissstopher/witness). That page names for each file whose work it is, what was changed, and the license: the models, voices and watermark are by Resemble AI, the vocabulary of Turbo and Nano is that of GPT-2 by OpenAI, the Chinese word lists are by the authors of spacy-pkuseg and Cangjie5, the Japanese dictionary is [IPADIC](IPADIC.txt), and Phonon and its voices are by [Gradium](https://huggingface.co/gradium), under [Apache 2.0](Apache-2.0.txt). Phonon builds on [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) and the Mimi codec, developed by Kyutai. `witness get` puts all these licenses beside the files, as `LICENSES.txt`.
