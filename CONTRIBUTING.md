# Contributing

A bug report is most useful with the seed and the command that reproduce it. Open an [issue](https://github.com/chris9154/witness/issues), or send a pull request if the change is small. For anything larger, open an issue first so we can talk about it. Please report security problems [privately](.github/SECURITY.md).

## Build and check

You need macOS or Linux and [Blood](https://github.com/anomalyco/blood), on Linux with Clang 16 or later. A Mac needs Xcode for the GPU, and from Xcode 26 on also `xcodebuild -downloadComponent MetalToolchain`. Without them, the program is built for the processor only, and `witness get v3 --device cpu` downloads the files it needs.

It has to be exactly Blood 0.0.19, which this installs:

```sh
curl -fsSL https://github.com/anomalyco/blood/raw/v0.0.19/tools/install/install.sh | sh -s -- --version 0.0.19
export PATH="$HOME/.blood/bin:$PATH"
```

Then build the program and try it:

```sh
git clone https://github.com/chris9154/witness
cd witness
tools/build.sh
build/witness --version
```

Before you open a pull request, run these. They need neither the models nor a graphics card:

```sh
blood check
blood lint
blood test --skip-tag models --skip-tag gpu --skip-tag slow
```

A test fails if it takes longer than 30 seconds, and the first ones also wait until the program is built. If that is too short on your computer, put `BLOOD_TEST_TIMEOUT_MS=180000` before `blood test`.

`blood test -k TEXT` runs the tests with TEXT in their names. A tag says what a test needs:

| Tag | Needs |
|---|---|
| `models` | the real models in the usual folder, or in the one that `WITNESS_MODELS` names |
| `gpu` | a graphics card and `WITNESS_TEST_GPU=1`. Without the variable these tests say `SKIPPED` |
| `slow` | time, because some of them try every number there is |

On a Mac, the `gpu` tests need the built kernels, so they run in the copy that the build made:

```sh
tools/build.sh
cd build/source
WITNESS_TEST_GPU=1 WITNESS_KERNELS=../kernels blood test --tag gpu --skip-tag models
```

## Where the tests are

- `src/**/*_tests.blood` stand beside the code they test. Their longer inputs and expected values are in `tests/data`.
- `src/cpu/phonon/plain_tests.blood` and `src/speech/phonon/plain_tests.blood` hold Phonon's arithmetic in simple loops, one number after the other. The fast code has to give the same bits.
- `tests/program` starts the whole program with tiny made-up models. It needs neither a graphics card nor a download, because the packages in `tests/standins` play the part of Vulkan, Metal and the system's signals.
- `tests/program/work.txt` holds the work of each way to speak: launches, operations, and bytes read and written. The test fails if a change makes it more or less, and writes a new list. Put that in place only if the change is meant.
- `tools/packs` has the tests that compare the program's list of models with the text of their page in `tools/packs/page`, without the network. Run `blood test` in the root of the repository, not in that folder.
- `tests/golden` compares whole WAV files by their SHA-256. Run `tools/build.sh`, then `blood test` in that folder, with `models` and `gpu` as above.
- `tests/standins/vulkan` and `python/tests` have tests of their own, and `tests/install` tries the installers without the network, and with `stop.py` whether Stop on the page ends the download on Windows. [checks.yml](.github/workflows/checks.yml) shows how all of them are started.

The sums in `tests/golden/cases` for `--exact` at the usual pace come from Chatterbox itself, run in PyTorch 2.9.1. Those with `--pace` or `--sound`, those of `phonon`, and the one for `convert`, come from this program itself, because Chatterbox has no such thing or its bytes are not promised. Never change an expected value just to make a test pass. If it has to change, say where the new one comes from.

## House rules

- The program is written in Blood, except for its web page and a few lines of assembly that start it. The Python package and the scripts in `tools` stand beside it.
- There are no comments. Use a better name or a smaller function instead.
- `--exact` keeps its bytes. A change that is faster but alters the bytes belongs in `--fast`.
- `src/serve/page.blood` is made from the files in `src/serve/page` by `tools/page.sh`, and `docs/manual.md` from `man/witness.1` by `tools/manual.sh`. Commit both sides.
- Code that follows another project is named in [licenses/NOTICE.md](licenses/NOTICE.md).

## The model files

`witness get` loads finished files from [one page](https://huggingface.co/Chrissstopher/witness), at the revision that `src/get/list/packs.blood` names. `tools/packs` makes them from the originals of Resemble AI and the others, so anyone can check where they come from:

```sh
blood build packs.main --release -o build/packs
build/packs originals | while read -r sum bytes url place; do
  curl --fail --location --create-dirs --output "originals/$place" "$url"
done
build/packs make originals made
```

`make` compares each file with the SHA-256 in the list, and takes names of files if you only want some. All originals together are about 25 GB. `build/packs check made` compares a whole folder with what belongs on the page. `tools/packs/packs.txt` is that list, written by `build/packs list`, and the text of the page is in `tools/packs/page`.

If a file changes, upload it first. Then set its size and SHA-256 and the page's new revision in `src/get/list/packs.blood`, and write `packs.txt` and the table of the page again.

## Releases

1. Set the new version in `package.blood`, `src/cli/version.blood`, `python/witness/__init__.py` and the file names in `docs/install.md`. In `CHANGELOG.md`, replace "unreleased" with the date. Commit.
2. Run `tests/golden` on the processor and on a graphics card. Update the table of results in the change log.
3. On a Mac with Xcode, LLVM and `lld`, run `tools/release.sh`. It builds the last commit, checks it, and writes three archives and `SHA256SUMS` to `build/release`.
4. Publish a release on GitHub with the tag `v` and the version, and attach those four files. Don't mark it as a pre-release, because the installers only look at the latest full release.

## The map

T3 is Chatterbox's language model. It turns text into speech tokens, 25 for each second. The flow turns tokens into a spectrum, and the vocoder turns that into samples.

| Folder in `src` | What it does |
|---|---|
| `cli` | reads the command line, plans the work, and writes the file |
| `serve` | the page and the speech endpoint. Each speech is a run of the program itself |
| `get` | downloads the models, and makes files of the same form from fine-tuned ones |
| `speech` | the networks, step by step, the same for every device: `text` and `lang` (sentences and tokens), `voice`, `t3`, `draft`, `turbo` (Turbo and Nano), `phonon`, `flow`, `vocoder`, `watermark`, and `long` for several sentences at once |
| `sound` | reads and writes sound files |
| `device` | one interface for the three backends, the choice between them, and the checks before a file or a card is used |
| `cpu`, `metal`, `vulkan` | the backends |
| `kernels` | the programs for graphics cards. `builder` makes SPIR-V, `net` holds the kernels, and `metal` turns them into Metal's language |
| `pack` | the format of the model files |
| `os`, `base` | the operating system, and events and timing |

Two names occur often:

- **t3**: `speech/t3` runs the model, `cpu/t3` and `kernels/net/t3` are its arithmetic for processors and graphics cards. `t3_first_pass` takes in the text and the voice, and `t3_many` speaks several sentences at once. `get/t3.blood` writes its files. `speech/draft` lets small weights write the tokens and the exact ones check them.
- **proof**: a graphics card has to show that it calculates like the original before `--exact` uses it. `device/proof.blood` compares sums of its arithmetic, `speech/t3/proof.blood` and `speech/flow/proof.blood` compute some of them, and `cli/proof` speaks a sample sentence, decides, and keeps the answer.

### From the command line to the WAV file

1. `cli/start.blood` and `cli/run.blood` read the arguments and find the command. `cli/speak/run.blood` takes over for speech.
2. `cli/plan/script.blood` has `speech/text` cut the text into sentences.
3. `device/choice.blood` picks the device, and `cli/plan/plan.blood` the files and the way that fit its memory.
4. `cli/speak/work.blood` loads the voice and goes from sentence to sentence: T3 in `cli/speak/speech.blood`, then flow and vocoder in `cli/speak/sound.blood`.
5. `cli/output/writer.blood` receives the samples, adds the watermark and the pauses, and writes a file with a temporary name.
6. `cli/output/file.blood` gives it the name you asked for when all is there.
