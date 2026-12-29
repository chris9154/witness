<div align="center">

<img src="docs/banner.png" alt="Witness" width="436">

*And they overcame him by the blood of the Lamb, and by the word of their testimony.*<br>
Revelation 12:11

**Text to speech that runs on your own computer.**<br>
[Phonon](https://huggingface.co/gradium/phonon-31m-en) and [Chatterbox](https://github.com/resemble-ai/chatterbox), rewritten in [Blood](https://github.com/anomalyco/blood). One small program. No Python needed.

[Install](#install) · [Hear it](docs/ferry.mp3) · [Manual](docs/manual.md)

</div>

## Install

**1. Open a terminal,** paste the line for your system and press Enter.

Mac (the app is called Terminal) and Linux:

```sh
curl -fsSL --retry 5 --retry-all-errors https://raw.githubusercontent.com/chris9154/witness/main/install.sh | sh
```

Windows (open PowerShell from the Start menu):

```powershell
irm https://raw.githubusercontent.com/chris9154/witness/main/install.ps1 | iex
```

**2. Start Witness.** Leave the terminal open.

```sh
witness serve
```

If the terminal doesn't know `witness` yet, open a new window and try again.

**3. Press Download** on the page that opens in your browser. You do this once. The voice model is 112 MB. It is Phonon, made by Gradium, and comes from [our page on Hugging Face](https://huggingface.co/Chrissstopher/witness).

Then type something and press Speak.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/page-dark.jpg">
  <img src="docs/page-light.jpg" alt="The Witness page. The text fills with red as it is read, and the voice rises out of a red pool.">
</picture>

You need a Mac with Apple silicon and macOS 15 or later, or an Intel or AMD PC from about 2015 or later with Windows 10 or later, or a recent Linux. You don't need a graphics card. [Exact requirements, updating, removing and troubleshooting](docs/install.md)

## Why Witness

- **Fast.** A minute of speech takes 0.3 seconds on an M4 Pro, without the GPU.
- **Private.** Your text, your voice and your recordings stay on your computer. No account, no key.
- **Small.** The program is under 10 MB and the voice model 112 MB. You don't need Python, PyTorch or CUDA.
- **More when you want it.** Add one of Chatterbox's models, and Witness copies a voice from a recording and speaks 23 languages.

## Use

```sh
# Speak
witness "The ferry leaves at seven." -o ferry.wav

# Read a whole file
witness --file book.txt -o book.wav

# Show all 42 voices, and take another one
witness voices
witness --voice Maeve "Good morning." -o maeve.wav
```

The [manual](docs/manual.md) explains every option.

### Your own voice, and other languages

Phonon speaks English in voices of its own. For the rest there is `v3`, the newest model of Chatterbox, made by Resemble AI. It is 3.2 GB if Witness can use your GPU, or 4.8 GB if it runs on the processor.

```sh
witness get v3

# Speak in the voice of a recording
witness --voice me.wav "Good to see you." -o hello.wav

# Change the voice in a recording
witness convert talk.wav --voice me.wav -o converted.wav

# Speak another language
witness --language fr "Bonjour." -o bonjour.wav
```

Witness takes `v3` by itself when a command needs it. For everything else, add `--model v3`. With `--exact`, its built-in voice gives you the same bytes as our run of Chatterbox in PyTorch. [Check it yourself](docs/manual.md#examples).

Only use someone's voice with their consent.

### From Python

Scripts that call Chatterbox's `generate` run with their imports unchanged:

```sh
pip install "git+https://github.com/chris9154/witness#subdirectory=python"
python -m witness your_script.py
```

The networks inside, such as `model.t3`, are not available. [What works and what doesn't](docs/manual.md#python)

### With OpenAI's speech API

Run `witness serve`. As the base URL, use the address it prints followed by `/v1`, such as `http://127.0.0.1:7860/v1`. Any API key will do. You get WAV unless you ask for another `response_format`. [More about the server](docs/manual.md#server)

## Speed

Seconds from starting the program to the finished file, on an Apple M4 Pro, in English:

| Speech | Witness, `phonon` | Witness, `v3` | Chatterbox |
|---|---:|---:|---:|
| About 5 s | **0.1** | 1.2 | 17.0 |
| About 25 s | **0.2** | 3.4 | 83.4 |
| About a minute | **0.3** | 5.5 | – |

`phonon` runs on the processor, the other two on the GPU. Chatterbox's times include loading its model. Once it's loaded, five seconds of speech take it about 6 s. It stops after 40 seconds of speech. [How we measured](docs/speed.md)

## Models

`phonon` is the default. `v3` copies voices and speaks 23 languages. `turbo` and `nano` are smaller than `v3` and understand tags such as `[laugh]`. To try one, run `witness get turbo` and add `--model turbo`. The manual lists [all models](docs/manual.md#models) and shows how to use one you've fine-tuned.

## Good to know

- Witness is new. We've tested it on Macs with Apple silicon, on Linux and on Windows. We haven't tested NVIDIA graphics cards, or any graphics card on Windows. Of Intel's graphics, we've only tried the chip in one laptop, on Linux. It worked, but the laptop's processor was about three times faster. Witness uses such a chip only if you ask for it. [Tell us](https://github.com/chris9154/witness/issues) how yours does.
- Phonon's speech has no watermark. Speech made with Chatterbox's models carries Resemble AI's inaudible one, as in Chatterbox.
- To build it yourself or change something, start with [CONTRIBUTING](https://github.com/chris9154/witness/blob/main/CONTRIBUTING.md).

[MIT License](LICENSE). The models are the work of [Gradium](https://huggingface.co/gradium), who made Phonon, and [Resemble AI](https://www.resemble.ai), who made Chatterbox. This project is not affiliated with either. [Thanks to everyone else](licenses/NOTICE.md) whose work is used here.
