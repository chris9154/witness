<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
  <img src="docs/banner-light.svg" alt="Witness" width="436">
</picture>

*And they overcame him by the blood of the Lamb, and by the word of their testimony.*<br>
Revelation 12:11

</div>

Witness turns text into speech on your own computer. It is [Chatterbox](https://github.com/resemble-ai/chatterbox), rewritten in [Blood](https://github.com/anomalyco/blood). It runs Resemble AI's models as one program, without Python or PyTorch.

```text
$ witness "The ferry leaves at seven." -o ferry.wav
seed 665727
Way: fast. For Chatterbox's own result: --exact
Speaking 1/1
1.92 seconds of speech in 0.7 s
/Users/you/ferry.wav
```

Five seconds of speech take 1.2 s on an Apple M4 Pro. Chatterbox takes 17 s there ([Speed](#speed)).

It speaks 23 languages, in a built-in voice or in the voice of a short recording. Python scripts written for Chatterbox can [use it instead](#from-python-in-place-of-chatterbox), and so can programs that send [OpenAI's speech request](#as-a-page-and-a-speech-endpoint). `witness serve` opens a page in the browser:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/page-dark.png">
  <img src="docs/page.png" alt="The Witness page with a text, the voice and model settings, and a player">
</picture>

[Listen to the speech in this picture](docs/ferry.mp3)

## Install

| System | Needs |
|---|---|
| macOS 15 or later | Apple silicon (M1 or later) |
| Linux x86-64 | glibc 2.34 or later (Ubuntu 22.04, Debian 12, Fedora 35), an x86-64-v3 processor (most since 2015), and `curl` |
| Windows x86-64 | Windows 10 version 1803 or later, an x86-64-v3 processor. Not yet tested on Windows itself |

**1. Open a terminal**, a window where you type commands.

- Mac: press Command and Space, type `Terminal`, press Return.
- Linux: open `Terminal` from your applications.
- Windows: open the Start menu, type `PowerShell`, press Enter.

**2. Paste in the line for your system** and press Return.

Mac and Linux:

```sh
curl -fsSL https://raw.githubusercontent.com/chris9154/witness/main/install.sh | sh
```

Windows:

```powershell
irm https://raw.githubusercontent.com/chris9154/witness/main/install.ps1 | iex
```

The script downloads less than 10 MB, verifies it, and installs everything in your home folder. You don't need a password or administrator rights. If it tells you to open a new window, do that before you go on.

If Linux says that `curl` was not found, install it first: `sudo apt install curl` on Debian and Ubuntu, `sudo dnf install curl` on Fedora.

**3. Download the voice model.** You only do this once:

```sh
witness get v3
```

This downloads 3.3 GB, which takes about five minutes at 100 Mbit/s, and then converts the model for your computer. Have about 6 GB of disk space free. When it's done, the model takes up 3.2 GB if you have a GPU that Witness can use, or 4.8 GB if it runs on the processor. If the download is interrupted, run the same command again and it picks up where it left off.

**4. Speak.** This opens a page in your browser. Type something, press Speak and listen:

```sh
witness serve
```

Keep the terminal window open while you use the page. If you share the computer, anyone else who is logged in to it can open the page too.

You can also create a sound file directly:

```sh
witness "The ferry leaves at seven." -o ferry.wav
```

The last line it prints is the location of the file.

To update, repeat step 2. To remove Witness along with its models, your saved voices and all speech made on the page, run this on a Mac or Linux: `rm -rf ~/.local/share/witness ~/.cache/witness ~/.local/bin/witness ~/.local/share/man/man1/witness.1`. On Windows, run `Remove-Item -Recurse $env:LOCALAPPDATA\witness`.

<details>
<summary>Install by hand</summary>

Download the archive for your system and `SHA256SUMS` from [Releases](https://github.com/chris9154/witness/releases), or [build it](#build).

| System | Archive |
|---|---|
| macOS | `witness-0.1.0-macos-arm64.tar.gz` |
| Linux | `witness-0.1.0-linux-x86_64.tar.gz` |
| Windows | `witness-0.1.0-windows-x86_64.zip` |

On a Mac, run this in the folder you downloaded them to:

```sh
shasum -a 256 --ignore-missing -c SHA256SUMS
tar -xzf witness-0.1.0-macos-arm64.tar.gz
cd witness-0.1.0-macos-arm64
xattr -d com.apple.quarantine witness
./witness get v3
./witness serve
```

macOS blocks programs downloaded with a browser unless they are notarized, and this one isn't. The `xattr` line lifts that block. If it prints `No such xattr`, there was nothing to lift. Keep the `kernels` folder next to the program, because the GPU needs it.

On Linux, use the Linux archive, replace `shasum -a 256` with `sha256sum`, and skip the `xattr` line. On Windows, compare the output of `Get-FileHash witness-0.1.0-windows-x86_64.zip` with `SHA256SUMS`, unpack the archive, and run `.\witness get v3` in its folder.

`./witness` only works in that folder. To type just `witness` anywhere, add the folder to your `PATH`.

To install a specific version with the script: `curl -fsSL https://raw.githubusercontent.com/chris9154/witness/main/install.sh | WITNESS_VERSION=0.1.0 sh`.

</details>

### If something goes wrong

- **`witness` is not found.** Open a new terminal window. If that doesn't help, use the full path: `~/.local/bin/witness`, or on Windows `& "$env:LOCALAPPDATA\witness\program\witness.exe"`.
- **There isn't enough disk space.** `witness get` says how much it needs before it downloads anything. `english` and `nano` take up less space than `v3`: see [Models and languages](#models-and-languages).
- **The graphics card fails, or you'd rather not use it.** Get the files for the processor with `witness get v3 --device cpu`, then add `--device cpu` to any command, as in `witness serve --device cpu`.
- **The page doesn't open.** Copy the address that `witness serve` prints, such as `http://127.0.0.1:7860/`, into your browser. The page is only there while that command is running.
- **The speech has a wrong word or an odd sound.** Try again. Unless you set a seed, every run comes out a little differently. If your own voice sounds wrong, use a clearer recording with no music or other people in it.
- **You're looking for your files.** Models, saved voices and speech made on the page are in `~/.local/share/witness`, on Windows in `%LOCALAPPDATA%\witness`.

`witness --help` lists the options, and the [manual](docs/manual.md) explains them. After installing on a Mac or Linux, you can also read it with `man witness`.

Still stuck? [Open an issue](https://github.com/chris9154/witness/issues) with the command you ran, what it printed, and the output of `witness --version` and `witness devices`. Issues are public, so leave out private text and recordings.

## Use

### On the command line

```sh
witness --file book.txt -o book.wav
witness --language de "Die Fähre fährt um sieben." -o faehre.wav
witness --voice me.wav "Good to see you again." -o greeting.wav
witness convert ferry.wav --voice me.wav -o converted.wav
```

`--voice` takes about ten seconds of clear speech by one person, as WAV, MP3, FLAC, M4A, Opus and [other formats](docs/manual.md#recordings). `convert` puts another voice on an existing recording. Only use someone's voice with their consent.

Long texts are spoken sentence by sentence. `--exact --seed 42` gives you the same speech every time, and `--pace` ranges from 0.6 (slow) to 1.5 (fast). Existing files are never overwritten. The [manual](docs/manual.md) covers every option.

### As a page and a speech endpoint

`witness serve` opens the page in your browser and runs until you press Ctrl-C. You can record a voice there, and the speech starts playing while the rest is still being made. Your texts, voices and speech stay on your computer. The server has no password, but it only accepts connections from the computer it runs on.

Programs that support OpenAI's speech API can use it too. Set the base URL to `http://127.0.0.1:7860/v1`, with the port that `serve` prints, and enter any API key. To try it with `curl`, open a second terminal:

```sh
curl --fail http://127.0.0.1:7860/v1/audio/speech \
  -H 'Content-Type: application/json' \
  -d '{"input": "The ferry leaves at seven.", "voice": "alloy", "response_format": "mp3"}' \
  -o ferry.mp3
```

OpenAI's voice names all give you the built-in voice, unless you've saved a voice under that name. You can ask for WAV, MP3, Opus, AAC, FLAC or PCM. If you leave out `response_format`, you get WAV, whereas OpenAI sends MP3.

### From Python, in place of Chatterbox

The Python package has the same classes as Chatterbox and runs the `witness` program for each call. You need Python 3.10 or later, and `witness` in your `PATH`.

```sh
pip install "git+https://github.com/chris9154/witness#subdirectory=python" soundfile
```

```python
import soundfile
from witness.mtl_tts import ChatterboxMultilingualTTS

model = ChatterboxMultilingualTTS.from_pretrained(device="auto", t3_model="v3")
wav = model.generate("The ferry leaves at seven.", language_id="en")
soundfile.write("python.wav", wav[0], model.sr)
```

If you already have a script for Chatterbox, `python -m witness script.py` runs it with its imports unchanged. The networks inside Chatterbox's classes, such as `model.t3`, are not available.

## Speed

How many seconds it takes from starting the program to having the finished WAV, on an Apple M4 Pro with `v3`, English and `--pace 1`:

| Device | Length of the speech | Chatterbox | `--exact` | `--fast` |
|---|---|---:|---:|---:|
| GPU | about 5 s | 17.0 | 1.43 | 1.19 |
| | about 25 s | 83.4 | 8.67 | 3.31 |
| | 61 s | – | 7.46 | 5.43 |
| Processor | about 5 s | 24.5 | 2.12 | 1.30 |
| | about 25 s | not measured | 8.49 | 5.21 |
| | 61 s | – | 17.9 | 9.04 |

These are medians of three runs on 24 December 2026, except for the 83.4, which is a single run. No model file was in memory at the start. The first time Witness uses a GPU, it also runs a check, which isn't included here. It adds about a second to the example at the top.

Chatterbox's times include starting Python and loading the model. We used the fastest setup we found for it: PyTorch 2.9.1 on the GPU, and 2.6.0 with 8 threads on the processor. It stops after 40 seconds of speech, so there is no time for 61 seconds. On the GPU, `--exact` takes longer for 25 seconds than for 61 because it speaks the shorter text in one piece, as Chatterbox does. It splits the longer one into sentences, which the GPU computes together.

If you keep Chatterbox loaded in a Python program, each further five-second sentence takes about 6 s on this GPU. With the Python package here it takes about 1 s, even though the program starts anew each time.

## Models and languages

Download a model with `witness get NAME`, then speak with it by adding `--model NAME`. If you have a fine-tuned Chatterbox model, `--weights` takes its folder or `.safetensors` file.

| Name | Speaks | Download | On disk (GPU) | On disk (processor) |
|---|---|---:|---:|---:|
| `v3` (default) | 23 languages | 3.3 GB | 3.2 GB | 4.8 GB |
| `v2` | 23 languages | 3.3 GB | 3.3 GB | 3.3 GB |
| `english` | English | 3.2 GB | 2.2 GB | 2.6 GB |
| `turbo` | English, with tags such as `[laugh]` | 3.0 GB | 2.6 GB | 3.0 GB |
| `nano` | English with tags, the smallest model | 2.0 GB | 1.7 GB | 1.8 GB |
| `zh-cmn`, `hi`, `es-es`, `es-mx-latam`, `pt-br`, `pt-pt` | one language each | 3.2 to 3.3 GB | 3.3 GB | 3.3 GB |

`v3` and `v2` speak Arabic (`ar`), Chinese (`zh`), Danish (`da`), Dutch (`nl`), English (`en`), Finnish (`fi`), French (`fr`), German (`de`), Greek (`el`), Hebrew (`he`), Hindi (`hi`), Italian (`it`), Japanese (`ja`), Korean (`ko`), Malay (`ms`), Norwegian (`no`), Polish (`pl`), Portuguese (`pt`), Russian (`ru`), Spanish (`es`), Swahili (`sw`), Swedish (`sv`) and Turkish (`tr`).

## Devices

Witness runs on a graphics card with Vulkan 1.2 (Linux and Windows), on a Mac's GPU, or on the processor. It picks one for you, and `witness devices` shows which. To choose yourself, use `--device vulkan`, `metal` or `cpu`. If your computer has a GPU but you want `v3` to run on the processor, run `witness get v3 --device cpu` first.

We've tested it on Macs with Apple silicon and on Linux, but not on cards from NVIDIA or Intel. Before Witness uses a card for `--exact`, it speaks a known sentence on it and compares the bytes. If you try a card, [tell us how it went](https://github.com/chris9154/witness/issues) and include the output of `witness devices`.

## Compared with Chatterbox

- English is spoken with `--fast` unless you ask for `--exact`. It takes less computation, and the bytes differ from Chatterbox's. Other languages are always spoken the exact way.
- The default pace is 0.9, a little slower than Chatterbox. With `--exact` it is 1, the same as Chatterbox.
- With a built-in voice and at pace 1, `--exact` gives you the same bytes as our reference run of Chatterbox in PyTorch 2.9.1, for the same text, seed and settings. Texts of more than 40 seconds are spoken in parts, and this is true of each part. PyTorch rounds differently on different hardware, so Chatterbox on your own computer may give slightly different bytes.
- You can check this with `v3`: `witness --exact --seed 42 "Hello." -o hello.wav` makes a file with the SHA-256 `eb1a2d920f22b3f8dfba0cf52aefb676aa73a65c9088d5edff8a79d6313586d4`.
- We don't promise the same bytes for a voice from a recording, for `convert`, or for Japanese, which is read with a different dictionary.
- As in Chatterbox, all speech carries Resemble AI's inaudible watermark. `witness watermark FILE` looks for it.

## Build

You need macOS or Linux and [Blood](https://github.com/anomalyco/blood) 0.0.19, on Linux with Clang 16 or later. A Mac needs Xcode for the GPU, and from Xcode 26 on also `xcodebuild -downloadComponent MetalToolchain`. Without them, the program is built for the processor only, and `witness get v3 --device cpu` downloads the files it needs.

```sh
git clone https://github.com/chris9154/witness
cd witness
tools/build.sh
export PATH="$PWD/build:$PATH"
```

These tests need neither the models nor a graphics card:

```sh
blood test --skip-tag models --skip-tag gpu --skip-tag slow
```

[CONTRIBUTING](https://github.com/chris9154/witness/blob/main/CONTRIBUTING.md) shows how to install Blood, explains the other tests and has a map of the source. The [change log](CHANGELOG.md) says what is new. Please report a security problem [privately](https://github.com/chris9154/witness/security/policy).

## License and thanks

Witness is under the [MIT License](LICENSE). The models, the method and the watermark are the work of [Resemble AI](https://www.resemble.ai), who published [Chatterbox](https://github.com/resemble-ai/chatterbox) and [Perth](https://github.com/resemble-ai/Perth) under the same license. This project is not affiliated with them. [licenses/NOTICE.md](licenses/NOTICE.md) names the other projects whose work is used here.
