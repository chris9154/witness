---
license: other
license_name: mit-and-others
license_link: https://huggingface.co/Chrissstopher/witness/blob/main/LICENSES.txt
pipeline_tag: text-to-speech
tags:
- text-to-speech
- tts
- voice-cloning
- chatterbox
- phonon
base_model:
- ResembleAI/chatterbox
- ResembleAI/chatterbox-turbo
- ResembleAI/chatterbox-nano
- ResembleAI/Chatterbox-Multilingual-zh-cmn
- ResembleAI/Chatterbox-Multilingual-pt-br
- ResembleAI/Chatterbox-Multilingual-hi
- ResembleAI/Chatterbox-Multilingual-es-es
- ResembleAI/Chatterbox-Multilingual-es-mx-latam
- ResembleAI/Chatterbox-Multilingual-pt-pt
- gradium/phonon-31m-en
language:
- ar
- da
- de
- el
- en
- es
- fi
- fr
- he
- hi
- it
- ja
- ko
- ms
- nl
- "no"
- pl
- pt
- ru
- sv
- sw
- tr
- zh
---

# Models for Witness

These models are the work of [Resemble AI](https://huggingface.co/ResembleAI), who made Chatterbox, and of [Gradium](https://huggingface.co/gradium), who made Phonon and its voices. This page holds them in the form that the program [Witness](https://github.com/chris9154/witness) reads. It is not affiliated with either of them.

All speech made with Chatterbox in Witness carries Resemble AI's watermark, [Perth](https://github.com/resemble-ai/Perth).

## Use

[Install Witness](https://github.com/chris9154/witness#install). It loads what it needs itself:

```sh
witness get v3
witness "The ferry leaves at seven." -o ferry.wav
```

Chatterbox, Phonon's own programs and others can't read these files. For them, take the originals from Resemble AI and Gradium.

## What the files are

No model was trained for this page. The letters in brackets are explained below.

| File | What it is | Made from | What was changed | License |
|---|---|---|---|---|
| `t3-v3-split.cbw` | language model of v3 for graphics cards with Vulkan | `t3_mtl23ls_v3.safetensors`, `grapheme_mtl_merged_expanded_v1.json` [A] | each number cut into parts that give the same value together | MIT |
| `metal/t3-v3-split.cbw` | language model of v3 for the GPU of a Mac | `t3_mtl23ls_v3.safetensors`, `grapheme_mtl_merged_expanded_v1.json` [A] | each number cut into parts that give the same value together | MIT |
| `t3.cbw` | language model of the English Chatterbox | `t3_cfg.safetensors`, `tokenizer.json` [A] | stored in 16 bits, which loses nothing here | MIT |
| `t3-v2.cbw` | language model of v2, 23 languages | `t3_mtl23ls_v2.safetensors`, `grapheme_mtl_merged_expanded_v1.json` [A] | other order of the numbers, same values | MIT |
| `t3-v3.cbw` | language model of v3, 23 languages | `t3_mtl23ls_v3.safetensors`, `grapheme_mtl_merged_expanded_v1.json` [A] | other order of the numbers, same values | MIT |
| `t3-zh-cmn.cbw` | language model for Mandarin | `t3_zh_cmn.safetensors` [zh-cmn], `grapheme_mtl_merged_expanded_v1.json` [A] | other order of the numbers, same values | MIT |
| `t3-pt-br.cbw` | language model for Brazilian Portuguese | `t3_pt_br.safetensors` [pt-br], `grapheme_mtl_merged_expanded_v1.json` [A] | other order of the numbers, same values | MIT |
| `t3-hi.cbw` | language model for Hindi | `t3_hi.safetensors` [hi], `grapheme_mtl_merged_expanded_v1.json` [A] | other order of the numbers, same values | MIT |
| `t3-es-es.cbw` | language model for Spanish of Spain | `t3_es_es.safetensors` [es-es], `grapheme_mtl_merged_expanded_v1.json` [A] | other order of the numbers, same values | MIT |
| `t3-es-mx-latam.cbw` | language model for Spanish of Latin America | `t3_es_mx_latam.safetensors` [es-mx-latam], `grapheme_mtl_merged_expanded_v1.json` [A] | other order of the numbers, same values | MIT |
| `t3-pt-pt.cbw` | language model for Portuguese of Portugal | `t3_pt_pt.safetensors` [pt-pt], `grapheme_mtl_merged_expanded_v1.json` [A] | other order of the numbers, same values | MIT |
| `turbo.cbw` | language model of Turbo | `t3_turbo_v1.safetensors` [B] | other order of the numbers, same values | MIT |
| `turbo_words.cbw` | vocabulary of Turbo, and what its text tokens mean | `t3_turbo_v1.safetensors` [B]; `vocab.json`, `merges.txt`, `tokenizer_config.json` [B] | tables sorted for reading | MIT; Modified MIT for the vocabulary [E] |
| `nano.cbw` | language model of Nano | `t3_nano_v1.safetensors` [C] | other order of the numbers, same values | MIT |
| `nano_words.cbw` | vocabulary of Nano, and what its text tokens mean | `t3_nano_v1.safetensors` [C]; `vocab.json`, `merges.txt`, `tokenizer_config.json` [B] | tables sorted for reading | MIT; Modified MIT for the vocabulary [E] |
| `flow.cbw` | flow: makes a spectrum from speech tokens | `s3gen.safetensors` [A] | other order of the numbers, same values | MIT; the networks behind it [N] |
| `flow_turbo.cbw` | flow of Turbo and Nano, in two steps | `s3gen_meanflow.safetensors` [B] | other order of the numbers, same values | MIT; the networks behind it [N] |
| `vocoder.cbw` | vocoder: makes sound from the spectrum | `s3gen.safetensors` [A] | weights and their norms multiplied, 1/alpha and two tables calculated and added | MIT; the networks behind it [N] |
| `vocoder-v3.cbw` | vocoder of the models for one language | `s3gen_v3.safetensors` [A] | weights and their norms multiplied, 1/alpha and two tables calculated and added | MIT; the networks behind it [N] |
| `voice.cbw` | reads a voice from a recording: speech tokenizer, speaker encoder, voice encoder | `s3gen.safetensors`, `ve.safetensors` [A] | same values, some matrices turned; windows and filters added [T] | MIT; the networks behind it [N]; BSD and ISC [T] |
| `voice_turbo.cbw` | a window of 400 numbers for Turbo and Nano | `s3gen_meanflow.safetensors` [B] | one table taken out | MIT |
| `watermark.cbw` | Perth's encoder, which puts the watermark in | resemble-perth 1.0.1 [P] | same values, other order; tables for the Fourier transform and the change of the sample rate added | MIT |
| `detector.cbw` | Perth's decoder, which finds the watermark | resemble-perth 1.0.1 [P] | other order of the numbers, same values | MIT |
| `positions.cbw` | sines and cosines that the flow needs for long texts | no file: calculated by a formula | calculated | MIT |
| `zh.cbw` | cuts Chinese into words and gives the codes of its characters | `spacy_ontonotes.zip`, spacy-pkuseg 1.0.2, `Cangjie5_TC.json` [Z] | lists and weights put into sorted tables; the bigram list and what is not needed left out | MIT [Z] |
| `ja.cbw` | dictionary that gives the reading of Japanese | ipadic 1.0.0, which is IPADIC 2.7.0 [J] | words, costs and readings put into other tables | IPADIC [J] |
| `t3-v3-16.cbw` | language model of v3 with 16 bits a weight, for processors | `t3_mtl23ls_v3.safetensors`, `grapheme_mtl_merged_expanded_v1.json` [A] | weights of the layers rounded to 16 bits | MIT |
| `t3-v3-small.cbw` | language model of v3 with fewer bits, for processors | `t3_mtl23ls_v3.safetensors` [A] | weights rounded to 4, 5 or 8 bits and corrected with sentences spoken by the model [F] | MIT; CC BY 4.0 [F] |
| `t3-small.cbw` | the English language model with fewer bits, for processors | `t3_cfg.safetensors` [A] | weights rounded to 4, 5 or 8 bits and corrected with sentences spoken by the model [F] | MIT; CC BY 4.0 [F] |
| `turbo-small.cbw` | Turbo with fewer bits, for processors | `t3_turbo_v1.safetensors` [B] | weights rounded to 4, 5 or 8 bits and corrected with sentences spoken by the model [F] | MIT; CC BY 4.0 [F] |
| `nano-small.cbw` | Nano with fewer bits, for processors | `t3_nano_v1.safetensors` [C] | weights rounded to 4, 5 or 8 bits and corrected with sentences spoken by the model [F] | MIT; CC BY 4.0 [F] |
| `voices/turbo/default.turbo.past` | what Turbo makes of its built-in voice before the first word | calculated from `turbo.cbw`, `turbo_words.cbw` and `voices/turbo/default.cbv` | calculated | MIT |
| `voices/turbo/default.nano.past` | what Nano makes of its built-in voice before the first word | calculated from `nano.cbw`, `nano_words.cbw` and `voices/turbo/default.cbv` | calculated | MIT |
| `voices/default.cbv` | built-in voice | `conds.pt` [A] | other format | MIT |
| `voices/zh-cmn.cbv` | built-in voice of the Mandarin model | `conds.pt` [zh-cmn] | other format | MIT |
| `voices/turbo/default.cbv` | built-in voice of Turbo and Nano | `conds.pt` [B] | other format | MIT |
| `phonon.cbw` | the model Phonon with 42 English voices, for processors | `model.safetensors`, `tokenizer.model` [G]; 42 files of `voices` [H] | other order of the numbers; some weights multiplied, added up or calculated in advance | Apache 2.0 |
| `from/tokenizer.json` | letters of the English model, for fine-tuned ones | `tokenizer.json` [A] | unchanged | MIT |
| `from/grapheme_mtl_merged_expanded_v1.json` | letters of the models with 23 languages, for fine-tuned ones | `grapheme_mtl_merged_expanded_v1.json` [A] | unchanged | MIT |

Weights that speaking doesn't need are left out.

## Where it all comes from

By Resemble AI, MIT License:

- **[A]** [chatterbox](https://huggingface.co/ResembleAI/chatterbox), revision `5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18`
- **[B]** [chatterbox-turbo](https://huggingface.co/ResembleAI/chatterbox-turbo), revision `749d1c1a46eb10492095d68fbcf55691ccf137cd`
- **[C]** [chatterbox-nano](https://huggingface.co/ResembleAI/chatterbox-nano), revision `71ccd1d0081b430592cea481f4307e764e07bc64`
- **[zh-cmn]** [Chatterbox-Multilingual-zh-cmn](https://huggingface.co/ResembleAI/Chatterbox-Multilingual-zh-cmn), revision `2432cb141088d54f666894996d959294a74a13ce`
- **[pt-br]** [Chatterbox-Multilingual-pt-br](https://huggingface.co/ResembleAI/Chatterbox-Multilingual-pt-br), revision `b3952f18bc2eaa72b9bd7c17d2c4653bcad4770d`
- **[hi]** [Chatterbox-Multilingual-hi](https://huggingface.co/ResembleAI/Chatterbox-Multilingual-hi), revision `82ca71273cc2a9ab19efdf8315f865c1a5af0ee7`
- **[es-es]** [Chatterbox-Multilingual-es-es](https://huggingface.co/ResembleAI/Chatterbox-Multilingual-es-es), revision `7262b364e3222ba9446c9289e7485eadc47ed902`
- **[es-mx-latam]** [Chatterbox-Multilingual-es-mx-latam](https://huggingface.co/ResembleAI/Chatterbox-Multilingual-es-mx-latam), revision `27e595bf2fe7be0533ca299d9afafcde08b7cca7`
- **[pt-pt]** [Chatterbox-Multilingual-pt-pt](https://huggingface.co/ResembleAI/Chatterbox-Multilingual-pt-pt), revision `d728f1a01d7d2c634462ae33e8dd16fe56f6d874`
- **[P]** [resemble-perth](https://pypi.org/project/resemble-perth/) 1.0.1, the watermarker

By Gradium, Apache License 2.0:

- **[G]** [phonon-31m-en](https://huggingface.co/gradium/phonon-31m-en), revision `a924866d9e6e2ad91fc3c797d3ef28587f021026`. Phonon builds on [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) and the Mimi codec, developed by Kyutai.
- **[H]** [phonon-voices](https://huggingface.co/gradium/phonon-voices), revision `6eb682034a8b7ddf8b0cc14664975b93f1bcb403`: its 42 English voices

By others:

- **[N]** Resemble AI builds on the networks of others: CosyVoice, WeNet, ESPnet, S3Tokenizer, Transformers and Diffusers (Apache License 2.0), and HiFi-GAN, Matcha-TTS, conformer, CAM++ of 3D-Speaker and FunASR, and Real-Time-Voice-Cloning (MIT). Chatterbox also thanks HiFTNet and Llama 3.
- **[E]** The vocabulary of Turbo and Nano is that of GPT-2 by OpenAI, with Resemble AI's tags added. Modified MIT License.
- **[F]** The small weights were corrected with sentences that Chatterbox had spoken, some of them in the voices of sixteen readers of [LibriSpeech](https://www.openslr.org/31) by Vassil Panayotov, Guoguo Chen, Daniel Povey and Sanjeev Khudanpur, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). No recording is in the files.
- **[T]** Tables calculated as librosa, torchaudio and SciPy do. ISC and BSD licenses.
- **[Z]** The list of words and the segmentation model `spacy_ontonotes` of [spacy-pkuseg](https://github.com/explosion/spacy-pkuseg) by Explosion and the authors of pkuseg, and the character codes of [Cangjie5](https://github.com/Jackchows/Cangjie5), from the copy in [A]. Both projects are under the MIT License. The archive of `spacy_ontonotes` (release v0.0.26) has no license text in it; Explosion publishes its Chinese models trained on the corpus OntoNotes 5 under the MIT License and states that it holds a license for that corpus.
- **[J]** [ipadic](https://pypi.org/project/ipadic/) 1.0.0, packed by Paul O'Leary McCann: the dictionary IPADIC of the Nara Institute of Science and Technology, partly from ICOT Free Software. It has a license of its own, which has to go with every copy.

[LICENSES.txt](LICENSES.txt) has the notices and the full texts.

## Sizes and SHA-256

| File | Bytes | SHA-256 |
|---|---:|---|
| `t3-v3-split.cbw` | 1,977,520,128 | `0c496ad43c334c0c863eb23cf0422ce6507fa6f5cb1788d0849d4d74e9eb855b` |
| `metal/t3-v3-split.cbw` | 1,977,860,096 | `8dc992de051e1592d55af87bd98743145bf38bd189bf02af81d51597661feb2d` |
| `t3.cbw` | 1,055,006,720 | `c73b83ed5d5adc4855586d09138792f76e8dc06ecf24efee7df257bba6ca09e1` |
| `t3-v2.cbw` | 2,117,160,960 | `850a4f963ec73c327d449fab53a23160e771d879650ff1d950de5cfed1ff7ed4` |
| `t3-v3.cbw` | 2,117,160,960 | `57aaef70f968a907bfc8e1fd987d067a4951f3119b4a0fbe6a09618210a7bee5` |
| `t3-zh-cmn.cbw` | 2,117,160,960 | `60a2656e70f3f76dfc40e46a200fc56cd9a4e5ce1c38d647928b09cd890b2714` |
| `t3-pt-br.cbw` | 2,117,160,960 | `98fe8c4d097990f0b4aea87f98150fdddafcd7fb6599050eaa52df2f6a54b62f` |
| `t3-hi.cbw` | 2,117,160,960 | `69f48bbf74d44c96573f5e7617d81041f04a21cf90467631ae2e9a6bf4803321` |
| `t3-es-es.cbw` | 2,117,160,960 | `9df0b248c1e7394142c3632afa907c6066124d482e0757fb543dff2c91de9da6` |
| `t3-es-mx-latam.cbw` | 2,117,160,960 | `0c070d8a662d8c5e705bf8b3cc5fe8fd94faa436f7c2d204d0deb9b464b52d0f` |
| `t3-pt-pt.cbw` | 2,117,160,960 | `ec9917d1caaba0bd859d1f0808c2da87631f86f3c726c64689a7f6aaa374e338` |
| `turbo.cbw` | 1,274,470,400 | `9f17745dd1be0b44652924a85e9ad5a8263da65234ef6e0d9a250fd8f4c0887d` |
| `turbo_words.cbw` | 206,548,992 | `13aa09debb9f0f2a9184407f71d1b38526d34604e87c33ffc7f44f2100119f12` |
| `nano.cbw` | 389,042,176 | `8d9ce747962160666ce12eaa40f2cf9116ad7dfd1d3455d26e8b096786742dcc` |
| `nano_words.cbw` | 155,066,368 | `630ffff10b0e6a48c425c49fe583a466ce6d13376d6949454cea54b5392bb31d` |
| `flow.cbw` | 460,689,408 | `e0a311591af92e893e1d6f1775d82560dd47705e26310e8896e358775195b5ba` |
| `flow_turbo.cbw` | 469,078,016 | `52a54294dd76d239382097f1ada2db3f7063151b76f00879dde5bc64a8070f0e` |
| `vocoder.cbw` | 83,304,448 | `378dd407f7a1141367266f015e3971711dbc22cb67b82c3348e3a77395f2033b` |
| `vocoder-v3.cbw` | 83,304,448 | `c164cc56b272c13554dea1834741d5d348778ed5bb81a0526b4b0036f586a1ab` |
| `voice.cbw` | 531,243,008 | `2324469326093f95b2e5fc8aa1f77e2a6f86fc77c44a4b8d422580b26cd38e17` |
| `voice_turbo.cbw` | 8,192 | `90aa09383bfbbb5096441233ec22d238a1f8dc3c889b10603afb53f0703b9de6` |
| `watermark.cbw` | 9,506,816 | `59e941e6497636a3426b79e43d86a62cc5552fe92db07b819a3d9e4e82406be8` |
| `detector.cbw` | 27,951,104 | `4138e619dd1b39c765a63c3f1d7a61a0aec4491c18ca14a448f4b493a64653f7` |
| `positions.cbw` | 33,034,240 | `5502d40b016e54850bbcde1827d6d46a788caf2efb468ad55b48c16a193f43d5` |
| `zh.cbw` | 50,425,856 | `06507b72a60dd7baede12e1bcfaf651dbb8ce3f82677398ff8cac1975d6ed747` |
| `ja.cbw` | 15,683,584 | `e2cd0146a84a8c1b9443cf85ba1755bf5f7da3f803caa06002f2b9cda2365163` |
| `t3-v3-16.cbw` | 1,109,745,664 | `681b00f3c6183967f31c76fdc25f7d69dfe721b0bad470fe2214b2596ca8cd2f` |
| `t3-v3-small.cbw` | 360,382,464 | `5be7af8715b8d8f02f97ce3c8481cc0c7d8f257a448b3c906b22b8d0b34783e4` |
| `t3-small.cbw` | 420,413,440 | `35b765d2305a4e7b6dbecc9f8f28cba11c131f1fa4a3fe3c9f06f93c0450b0ce` |
| `turbo-small.cbw` | 250,011,648 | `90cc28d7f97461e3d0b8d2839f82c8d6c3d87b692eff61b5e1b2199bdaa882dd` |
| `nano-small.cbw` | 76,046,336 | `a6b2945a0b42628423098d0276a3d83e0b484c94ce8998119197c0e954195be0` |
| `voices/turbo/default.turbo.past` | 75,501,568 | `a9edb7cecffe2e356a9193e0b963369117998342f8c819c7294600a95be9911d` |
| `voices/turbo/default.nano.past` | 28,315,648 | `4d8311c84b34cf43defefe7e00fc43a683f499abd74182ebd9534205191ce691` |
| `voices/default.cbv` | 131,072 | `0667854ee440554dbd92686f6eb964818d915bb0b2dd90f179fb6f88b7ed7a0a` |
| `voices/zh-cmn.cbv` | 98,304 | `62ce437fa4f59b4d66f62a8f92b8b0a35bda72efcdab247e4421c9a4716f2648` |
| `voices/turbo/default.cbv` | 192,512 | `d38c35ae0773e26a7179f2e0314e5bce48b07055fbe810aff5c6cc88b6113c94` |
| `phonon.cbw` | 111,747,072 | `0746833670abdc86a6e8172f792b56db3e73cb0ff5be31e306124ae01ca3958a` |
| `from/tokenizer.json` | 25,470 | `d71e3a44eabb1784df9a68e9f95b251ecbf1a7af6a9f50835856b2ca9d8c14a5` |
| `from/grapheme_mtl_merged_expanded_v1.json` | 69,989 | `69632f47220a788a52ce2661d096453c5655e9bf25289d89a8d832c46ee07dbf` |
