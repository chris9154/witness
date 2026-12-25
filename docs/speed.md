# Speed

Seconds from starting the program to the finished WAV, on an Apple M4 Pro with `v3`, in English and with `--pace 1`:

| Device | Length of the speech | Chatterbox | `--exact` | `--fast` |
|---|---|---:|---:|---:|
| GPU | about 5 s | 17.0 | 1.43 | 1.19 |
| | about 25 s | 83.4 | 8.67 | 3.31 |
| | 61 s | – | 7.46 | 5.43 |
| Processor | about 5 s | 24.5 | 2.12 | 1.30 |
| | about 25 s | not measured | 8.49 | 5.21 |
| | 61 s | – | 17.9 | 9.04 |

These are medians of three runs on 24 December 2026, except for the 83.4, which is a single run. No model file was in memory at the start. The first time Witness uses a GPU, it also runs a check, which isn't included here.

Chatterbox's times include starting Python and loading the model. We used the fastest setup we found for it: PyTorch 2.9.1 on the GPU, and 2.6.0 with 8 threads on the processor. It stops after 40 seconds of speech, so there is no time for 61 seconds.

On the GPU, `--exact` takes longer for 25 seconds than for 61. It speaks the shorter text in one piece, as Chatterbox does, and splits the longer one into sentences, which the GPU computes together.

## With Chatterbox kept loaded

In a Python program that keeps Chatterbox loaded, each further sentence of five seconds takes about 6 s on this GPU. With the [Python package](manual.md#python) of Witness it takes about 1 s, even though the program starts anew each time.
