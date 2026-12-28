# Changelog

The form is that of [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.2.0] - 2026-12-28

### Added

- Phonon by Gradium: English in 42 voices, from one file of 0.11 GB. Speak with `--model phonon`. It runs on the processor and gives the same bytes on Apple silicon and on x86-64, with any number of threads.
- `voices` shows Phonon's voices, and `--voice` takes one by its name. Phonon cannot copy a recording.
- Phonon's speech has no watermark.
- If Phonon's model does not find the end of a text, Witness speaks that part again with other random numbers. The original keeps the broken take.

### Changed

- Times under a second are shown with two decimals.

### Verified

The 61 reference cases of Phonon passed on the processor of an Apple M4 Pro and on an x86-64 processor with Linux.

### Known limits

- Phonon hasn't been measured on an M1, M2 or M3.
- On Windows, Phonon hasn't been tested yet.

## [0.1.0] - 2026-12-26

The first version.

### Added

- Speech in 23 languages with Chatterbox's models: Multilingual V3 and V2, English, Turbo, Nano, and six models for a single language.
- `--exact`, which gives Chatterbox's own bytes with the built-in voices, and `--fast`, which speaks English with less computation.
- With `--fast`, V3 says "AI" as two letters. Chatterbox reads it as one word, and so does `--exact`.
- Voices from a short recording, `convert` for the words of a recording in another voice, and `voice` for a file that Chatterbox reads too.
- Fine-tuned models with `--weights` and `get --from`.
- Graphics cards through Vulkan, the GPU of a Mac through Metal, and processors: Apple silicon and x86-64-v3.
- `serve`: a page in the browser, in light and in dark, that also downloads the models, and a server for programs that use OpenAI's speech request.
- A Python package with Chatterbox's classes.
- Resemble AI's watermark in all speech, and `watermark` to look for it.

### Verified

The [reference cases](https://github.com/chris9154/witness/tree/main/tests/golden) compare whole WAV files by their SHA-256. For this version they passed on:

| Device | Passed |
|---|---:|
| Apple M4 Pro, processor | 196 of 196 |
| Apple M4 Pro, GPU with Metal | 195 of 195 |
| x86-64 processor, Linux | 196 of 196 |
| AMD graphics card with Vulkan, Linux | 196 of 196 |

Metal has fewer cases because it does not run `convert`.

### Known limits

- On Windows, the program has only been tested on the processor, under Windows Server 2025.
- No NVIDIA graphics card has been tested.
- Of Intel's graphics, only the chip in one laptop has been tested, with Linux and five cases with `--exact`. They passed, but the laptop's processor was about three times faster.

[0.2.0]: https://github.com/chris9154/witness/releases/tag/v0.2.0
[0.1.0]: https://github.com/chris9154/witness/releases/tag/v0.1.0
