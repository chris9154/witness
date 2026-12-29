# Installation

The [README](../README.md#install) has the short way. This page has the rest:
[what you need](#what-you-need) · [update](#update) · [remove](#remove) · [install by hand](#install-by-hand) · [if something goes wrong](#if-something-goes-wrong)

## What you need

| System | Needs |
|---|---|
| macOS 15 or later | Apple silicon (M1 or later) |
| Linux x86-64 | glibc 2.34 or later (Ubuntu 22.04, Debian 12, Fedora 35), an x86-64-v3 processor (most since 2015), and `curl` |
| Windows x86-64 | Windows 10 version 1803 or later, and an x86-64-v3 processor. Tested on Windows Server 2025, without a graphics card |

A graphics card is optional. Witness uses a Mac's GPU, and on Linux and Windows a graphics card with Vulkan 1.2. `witness devices` shows what it found.

The installer downloads less than 10 MB, verifies it, and puts everything in your home folder. It needs no password or administrator rights.

The voice model is Phonon. It comes with the Download button on the page, or with `witness get` in a terminal. It is 112 MB, speaks English in 42 voices, and needs no graphics card.

For another language or for the voice of a recording you also need Chatterbox's model `v3`. Choose Multilingual V3 on the page and press Download, or run `witness get v3`. That is 3.2 GB if Witness can use your GPU, or 4.8 GB if it runs on the processor. At 100 Mbit/s it takes about four or seven minutes. On a processor, `witness get v3 --device cpu --fast` makes it 2.7 GB, and then only the fast way is there, which is for English.

The disk needs 200 MB more room than the download. The files come from [huggingface.co/Chrissstopher/witness](https://huggingface.co/Chrissstopher/witness). Phonon is by Gradium, Chatterbox is by Resemble AI, and that page has the credits. If a download is interrupted, press Download or run the command again, and it picks up where it left off.

## Update

Run the line from the [README](../README.md#install) again. Your models and voices stay.

Since version 0.3.0, Phonon speaks if you don't name a model. If you come from an older version, load it once with `witness get`, or add `--model v3` to keep the model you had.

## Remove

This also deletes the models, your saved voices, and all speech made on the page.

Mac and Linux:

```sh
rm -rf ~/.local/share/witness ~/.cache/witness ~/.local/bin/witness ~/.local/share/man/man1/witness.1
```

The line that the installer added to your PATH stays in your shell's start file, such as `~/.zshrc` or `~/.bashrc`. It does no harm, and you can delete it.

Windows:

```powershell
Remove-Item -Recurse $env:LOCALAPPDATA\witness
```

## Install by hand

Download the archive for your system and `SHA256SUMS` from [Releases](https://github.com/chris9154/witness/releases), or [build it](https://github.com/chris9154/witness/blob/main/CONTRIBUTING.md#build-and-check).

| System | Archive |
|---|---|
| macOS | `witness-0.2.0-macos-arm64.tar.gz` |
| Linux | `witness-0.2.0-linux-x86_64.tar.gz` |
| Windows | `witness-0.2.0-windows-x86_64.zip` |

On a Mac, run this in the folder you downloaded them to:

```sh
shasum -a 256 --ignore-missing -c SHA256SUMS
tar -xzf witness-0.2.0-macos-arm64.tar.gz
cd witness-0.2.0-macos-arm64
xattr -d com.apple.quarantine witness
./witness get
./witness serve
```

macOS blocks programs downloaded with a browser unless they are notarized, and this one isn't. The `xattr` line lifts that block. If it prints `No such xattr`, there was nothing to lift. Keep the `kernels` folder next to the program, because the GPU needs it.

On Linux, use the Linux archive, replace `shasum -a 256` with `sha256sum`, and skip the `xattr` line. On Windows, compare the output of `Get-FileHash witness-0.2.0-windows-x86_64.zip` with `SHA256SUMS`, unpack the archive, and run `.\witness get` in its folder. The program isn't signed, so Windows may say "Windows protected your PC". In that case, select **More info** and then **Run anyway**.

`./witness` only works in that folder. To type just `witness` anywhere, add the folder to your `PATH`.

To install a specific version with the script: `curl -fsSL --retry 5 --retry-all-errors https://raw.githubusercontent.com/chris9154/witness/main/install.sh | WITNESS_VERSION=0.2.0 sh`.

## If something goes wrong

- **`witness` is not found.** Open a new terminal window. If that doesn't help, use the full path: `~/.local/bin/witness`, or on Windows `& "$env:LOCALAPPDATA\witness\program\witness.exe"`.
- **`curl` is not found.** Install it first: `sudo apt install curl` on Debian and Ubuntu, `sudo dnf install curl` on Fedora.
- **There isn't enough disk space.** `witness get` says how much it needs before it downloads anything. `phonon` is the smallest model. Of those that copy a voice, `nano` takes up the least space: see [the models](manual.md#models).
- **The graphics card fails, or you'd rather not use it.** Phonon never uses it. For `v3`, get the files for the processor with `witness get v3 --device cpu`, then add `--model v3 --device cpu` to a command that speaks, or start the page with `witness serve --device cpu`.
- **The page doesn't open.** Copy the address that `witness serve` prints, such as `http://127.0.0.1:7860/`, into your browser. The page is only there while that command is running.
- **Somebody else uses this computer.** The page has no password. It only accepts connections from this computer, but anyone else who is logged in to it can open the page while it runs.
- **The speech has a wrong word or an odd sound.** Try again. Unless you set a seed, every run comes out a little differently. If your own voice sounds wrong, use a clearer recording with no music or other people in it.
- **You're looking for your files.** Models, saved voices and speech made on the page are in `~/.local/share/witness`, on Windows in `%LOCALAPPDATA%\witness`.

Still stuck? [Open an issue](https://github.com/chris9154/witness/issues) with the command you ran, what it printed, and the output of `witness --version` and `witness devices`. Issues are public, so leave out private text and recordings.
