# Speed and size

## Phonon

Phonon is the default model and speaks on the processor only. Seconds from starting the program to the finished WAV, on an Apple M4 Pro, in English:

| Length of the speech | Model file not in memory | Model file in memory |
|---|---:|---:|
| 6 s | 0.10 | 0.06 |
| 22 s | 0.20 | 0.16 |
| 61 s | 0.32 | 0.30 |
| 101 s | 0.46 | 0.44 |

These are medians of seven runs on 28 December 2026.

An M4 has a unit for matrices that Phonon uses and that the M1, M2 and M3 don't have. We haven't measured on those. With the unit switched off, the M4 Pro takes about 0.10 s for 6 seconds of speech and 1.2 s for 101.

## Chatterbox's models

Seconds from starting the program to the finished WAV, on an Apple M4 Pro with `v3`, in English:

| Device | Length of the speech | Chatterbox | `--exact` | `--fast` |
|---|---|---:|---:|---:|
| GPU | about 5 s | 17.0 | 1.47 | 1.20 |
| | about 25 s | 83.4 | 8.87 | 3.35 |
| | 61 s | – | 7.66 | 5.52 |
| Processor | about 5 s | 24.5 | 2.16 | 1.32 |
| | about 25 s | not measured | 8.80 | 5.34 |
| | 61 s | – | 18.1 | 9.23 |

These are medians of three runs, except for the 83.4, which is a single run. We measured Witness on 25 December 2026 and Chatterbox the day before. No model file was in memory at the start. The first time Witness uses a GPU, it also runs a check, which isn't included here.

Chatterbox's times include starting Python and loading the model. We used the fastest setup we found for it: PyTorch 2.9.1 on the GPU, and 2.6.0 with 8 threads on the processor. It stops after 40 seconds of speech, so there is no time for 61 seconds.

On the GPU, `--exact` takes longer for 25 seconds than for 61. It speaks the shorter text in one piece, as Chatterbox does, and splits the longer one into sentences, which the GPU computes together.

### On a PC

The two shorter texts again, with `v3`, on a PC with Linux:

| Device | Length of the speech | Chatterbox | `--exact` | `--fast` |
|---|---|---:|---:|---:|
| AMD graphics card, with Vulkan | about 5 s | 24.9 | 1.65 | 1.43 |
| | about 25 s | 43.6 | 5.86 | 3.83 |
| x86-64 processor | about 5 s | 32.7 | 6.93 | 3.91 |
| | about 25 s | 104.8 | 25.2 | 13.9 |

These too are medians of three runs, except for Chatterbox's 25 seconds, which are single runs. We measured Witness on 25 December 2026 and Chatterbox the day before. No model file was in memory at the start. The graphics driver had already compiled Witness's kernels, which it does once.

Chatterbox ran in PyTorch 2.9.1 with ROCm on the graphics card, where we replaced two of PyTorch's calls with equivalent, faster ones. On the processor it ran in PyTorch 2.6.0, with the number of threads it chooses itself.

### With Chatterbox kept loaded

In a Python program that keeps Chatterbox loaded, each further sentence of five seconds takes about 6 s on the GPU of the M4 Pro. With the [Python package](manual.md#python) of Witness it takes about 1 s, even though the program starts anew each time.

## Size

What you download before the voice model, which both need:

| System | Chatterbox | Witness |
|---|---:|---:|
| Linux | 3,325 MB | 5 MB |
| Windows | 442 MB | 6 MB |
| Mac | 285 MB | 8 MB |

Chatterbox is `pip install chatterbox-tts` on 25 December 2026, with the 123 packages it asks for. Python itself isn't counted. On Linux, PyTorch is 767 MB of this, and NVIDIA's libraries for it are about 2,031 MB. On Windows, pip gets a PyTorch without them.
