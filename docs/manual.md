# Manual

The manual page of `witness`, for reading here. In a terminal: `man ./man/witness.1`.

- [Synopsis](#synopsis)
- [Description](#description)
- [Options](#options)
  - [Input and output](#input-and-output)
  - [Model and language](#model-and-language)
  - [Exact or fast](#exact-or-fast)
  - [Speech](#speech)
  - [Device](#device)
  - [Diagnostics](#diagnostics)
  - [Options of get](#options-of-get)
  - [Options of serve](#options-of-serve)
- [Models](#models)
- [Languages](#languages)
- [Text](#text)
- [Recordings](#recordings)
- [Server](#server)
- [Python](#python)
- [Environment](#environment)
- [Files](#files)
- [Exit status](#exit-status)
- [Examples](#examples)
- [See also](#see-also)
- [Authors](#authors)
- [Caveats](#caveats)

## Synopsis

```text
witness [options] -o out.wav text
witness [options] -o out.wav --file text.txt
witness convert [--voice voice] [--seed n] [--device device] [--card name]
        [--threads n] [--timeline] [--events] -o out.wav recording
witness voice [--model model] [--exaggeration x] [--no-norm-loudness]
        [--device device] [--card name] [--threads n] [--events] -o out.pt
        recording
witness watermark recording
witness get [--device device] [--fast] [--events] [model ...]
witness get --from path [--device device] [--events] model
witness serve [--port n] [--device device] [--card name] [--no-open]
witness voices
witness devices [--device device] [--card name] [--events]
witness --check [options]
witness --load-only [options]
witness --version
witness --help
```

## Description

`witness`
turns text into speech with the models of Chatterbox by Resemble AI, and with
Phonon by Gradium.
It needs neither Python nor PyTorch.
The speech is written to a WAV file with 24000 samples per second, 16 bits and
one channel.

The commands are:

- *text*<br>
  Speak
  *text*,
  or the contents of the UTF-8 file named by
  `--file`.

- `convert`<br>
  Repeat the speech in
  *recording*
  in another voice.
  It takes only the options shown above, so
  `--exact`
  and
  `--fast`
  are refused.
  So is a recording that is too long to convert in one piece, and the message says
  how long it can be.

- `voice`<br>
  Save the voice of
  *recording*
  in a file that
  `--voice`
  takes.
  Chatterbox reads files that end in
  `.pt`;
  `.cbv`,
  short for Chatterbox voice, is this program's own format.

- `watermark`<br>
  Look for Resemble AI's watermark in
  *recording*.
  Prints 1.0 if the detector's score is above 0.5, 0.0 if not, and nan for
  silence.
  The detector can also print 1.0 for a recording without the watermark.
  A recording shorter than about 33 milliseconds is refused.

- `get`<br>
  Download a model, or
  `phonon`
  if none is named.
  See
  [Models](#models).

- `serve`<br>
  Open a page in the browser, and answer requests from other programs.
  See
  [Server](#server).

- `voices`<br>
  Show the voices of Phonon, with the accent of each one and whether it is a
  woman, a man or a character.

- `devices`<br>
  Show the devices in this computer, what each one lacks, and which one would be
  used.

- `--check`<br>
  Show which models are installed, and check what the same command without
  `--check`
  would open for the same text and voice, without speaking.
  The files of the model are compared with their known size and SHA-256, and the
  built-in voice too if it would speak.
  For a voice of your own, and what the program keeps of it, only the format is
  checked.

- `--version`<br>
  Print the version, the commit and the identifier of the GPU kernels.

- `--help`, `-h`<br>
  Print a summary of the options.

A long option that takes a value can be written as
`--option` *value*
or
`--option=`*value*.
Anything after
`--`
is text, not an option.
The text has to be a single argument, so put it in quotes.
To speak a single word that is also a command, put it after
`-o` *out.wav*.

## Options

### Input and output

- `-o`, `--output` *file*<br>
  Write the speech to
  *file*.
  The folder is created if necessary, and an existing file is never overwritten.
  The name has to end in
  `.wav`
  or
  `.f32`.
  A
  `.f32`
  file holds the samples as 32-bit floating point numbers, little-endian and
  without a header.

- `--file` *file*<br>
  Speak the text in
  *file*.
  With
  `--file -`
  the text is read from standard input.

- `--voice` *voice*<br>
  Speak in this voice.
  Without this option you hear the model's own voice.

  With
  `phonon`
  it is the name of one of its voices, in capitals or not.
  The default is Preston, and
  `witness voices`
  shows the others.
  Phonon cannot copy a recording.

  With the other models it is
  a recording, a voice file, or the name of a recording in the folder of voices,
  so that
  *narrator*
  means
  `narrator.wav`
  there.
  Use about ten seconds of clear speech by one person.
  Turbo and Nano need more than 5 seconds and use up to 15.
  The rest of a longer recording still has a small influence on the voice.

  Without
  `--model`,
  a name that both a voice of Phonon and a recording have means the voice of
  Phonon.
  Give the path of the recording to hear that.

- `--seed` *n*<br>
  Start the random numbers from
  *n*,
  a whole number from -9223372036854775808 to 18446744073709551615.
  The same seed gives the same speech on the same device with the same settings.
  In the fast way, the result can change if much less memory is free.
  Each further sentence uses the next number.
  Without this option the program picks a seed and prints it.

### Model and language

- `--model` *model*<br>
  Speak with
  *model*.
  Without this option
  `phonon`
  speaks, unless the command asks for something that it cannot do.
  Then
  `v3`
  speaks.
  That is so for a
  `--voice`
  that is not one of Phonon's, for a
  `--language`
  other than
  `en`,
  for a
  `--device`
  other than
  `cpu`,
  for a folder of models with fine-tuned weights, and for the options that Phonon
  does not take, such as
  `--exact`,
  `--fast`
  and
  `--pace`.
  See
  [Models](#models).

- `--language` *code*<br>
  The language of the text, for
  `v3`
  and
  `v2`.
  The default is
  `en`.
  `none`
  leaves the model without a hint about the language.
  See
  [Languages](#languages).

- `--weights` *path*<br>
  Speak with a fine-tuned model.
  *path*
  is the
  `.safetensors`
  file of the language model (T3), or a folder that holds it under Chatterbox's
  name, such as
  `t3_cfg.safetensors`
  for
  `english`.
  Its weights have to be float32, with any LoRA merged into them.
  If the folder has other files under Chatterbox's names, they are used too.
  Whatever is missing comes from the published
  `--model`,
  which can start a download.

- `--vocoder v1` | `v3`<br>
  Use the older or the newer of Chatterbox's vocoders, the network that turns
  spectra into sound.
  The default is the one the model was published with.
  Turbo and Nano do not have this option.

### Exact or fast

- `--exact`<br>
  Give Chatterbox's own result, byte for byte, with the built-in voices and on
  every device.
  The reference is a run of Chatterbox in PyTorch 2.9.1 with the same model, text,
  settings and seed.
  PyTorch rounds differently on different hardware, so Chatterbox on another
  computer can give slightly different bytes.
  See
  [Caveats](#caveats)
  for what is not covered.
  The text is spoken in one piece.
  A text that takes longer than 40 seconds is spoken in parts, and a message says
  so.
  Each part then takes the next seed and is what Chatterbox makes of it.
  Turbo and Nano can skip much of a text of several sentences and more than 500
  characters, as Chatterbox does, and a message says so.

- `--fast`<br>
  Speak the same text in the same voice with less computation.
  `--fast`
  nearly always speaks the same take as
  `--exact`;
  it does not check every token.
  With V3 it also says
  `AI`
  as two letters, which Chatterbox does not.
  The bytes differ.
  If a processor has too little free memory to check the words, a message says so.
  This is for English.
  Text in another language is spoken the exact way.

- `--sound` *way*<br>
  Choose only how the sound is made, for comparisons:
  `original`,
  `fast`,
  `two-steps`,
  `two-steps-kept`
  or
  `turbo`.
  The last three need
  `witness get flow_turbo`.
  Not for Turbo and Nano.

Without
`--exact`
and
`--fast`,
English is spoken the fast way and every other language the exact way.
Phonon has only one way.

### Speech

- `--pace` *x*<br>
  How fast to speak, from 0.6 (slow) to 1.5 (fast).
  Pitch and voice stay the same.
  1 is Chatterbox's own pace.
  The default is 1.

- `--exaggeration` *x*<br>
  How expressive the speech is.
  0.25 is calm, 1 and more is dramatic.
  The default is 0.5.

- `--cfg-weight` *x*<br>
  The strength of the guidance, which keeps the speech close to the text and the
  voice.
  0 switches it off, and negative values are refused.
  The default is 0.5.

- `--temperature` *x*<br>
  How much varies from seed to seed.
  The default is 0.8.
  0 is refused, except by Turbo and Nano, which ignore it, and by Phonon.
  Phonon takes 0 to 5, and
  `--help`
  names its default.
  For the likeliest sound each time use
  `--top-p 0`.

- `--repetition-penalty` *x*<br>
  How much to avoid repetition.
  It has to be above 0, and 1 is no penalty.
  The default is 1.2.

- `--min-p` *x*<br>
  Leave out sounds that are less likely than this share of the likeliest one, from
  0 (off) to 1.
  The default is 0.05.

- `--top-p` *x*<br>
  Keep only the likeliest sounds that make up this share, from 0 to 1 (off).
  The default is 1, and 0.95 for Turbo and Nano.

- `--top-k` *n*<br>
  Keep only the
  *n*
  likeliest sounds.
  Only for Turbo and Nano.
  The default is 1000.

- `--no-norm-loudness`<br>
  Leave the loudness of a new voice as it is.
  Only for Turbo and Nano.

- `--whole`<br>
  Speak the text in one piece instead of sentence by sentence.
  A text that could take longer than 40 seconds is spoken in sentences all the
  same, unless
  `--exact`
  is given.
  The limit is 300 text tokens, or 500 characters for Turbo and Nano.
  With
  `--exact`,
  more than 500 text tokens are an error.
  Turbo and Nano speak the first 1024 tokens, as Chatterbox does, and a message
  says that the rest is left out.
  The exit status is 0 then.
  A single piece ends after 40 seconds of speech at pace 1, even in the middle of
  a word.

Turbo and Nano ignore
`--exaggeration`,
`--cfg-weight`
and
`--min-p`,
as in Chatterbox.

### Device

- `--device` *device*<br>
  Use this device or fail:

  - `vulkan`<br>
    a graphics card, on Linux and Windows

  - `metal`<br>
    the GPU of a Mac

  - `cpu`<br>
    the processor

  Without this option the program takes the first of these that works.
  If a graphics card or a Mac's GPU then cannot do the work, the processor takes
  over where it can, and a message says so.
  For
  `v3`
  it needs its own files:
  `witness get v3 --device cpu`.
  `--device`,
  `--card`
  and their environment variables switch this off.

  `vulkan`
  needs Vulkan 1.2 with 64-bit integers, 8-bit and 16-bit storage buffers,
  timeline semaphores and buffer device addresses, and workgroups of 512
  invocations with 32 KiB of shared memory.
  `witness devices`
  names what a card lacks.

  `metal`
  only speaks.
  For
  `convert`
  and
  `voice`
  a Mac uses the processor, and
  `--device metal`
  is refused.

- `--card` *name*<br>
  Use the graphics card with
  *name*
  in its name.
  Without this option the program takes a separate card before other kinds, and of
  several the one with the most memory.
  A graphics chip inside a processor is used only with this option or with
  `--device vulkan`.

- `--threads` *n*<br>
  Use this many threads of the processor, from 1 to 256.
  The default is one for each core, and on a Mac one for each performance core
  except one.

### Diagnostics

- `--timeline`<br>
  Print how long each part of the work took.

- `--events`<br>
  Write JSON to standard error instead of messages, one object on each line.
  Only
  `event`
  is in every object; ignore events and fields you do not know.
  `message`
  is the sentence for people.
  `starts`
  gives a sentence, counted from 1, as
  `line`
  and its first sample in the file as
  `at`.
  A run that fails ends with
  `error`,
  which has a
  `code`.
  `devices`
  writes one object to standard output instead, with the device as
  `kind`
  and
  `title`.

- `--first-soon`<br>
  Give the first sentence priority, so that it can be heard sooner.
  The whole text can take longer.

- `--load-only`<br>
  Do everything up to the first sentence and stop.
  Needs neither a text nor
  `-o`.

### Options of get

- `--device` *device*<br>
  Download the files for this device instead of the one that would speak.
  `v3`
  needs different files for the processor and for a GPU.

- `--fast`<br>
  With
  `--device cpu`,
  leave out the weights of
  `v3`
  that only the exact way needs.
  After that you can only speak the fast way, which only English uses by default.

- `--from` *path*<br>
  Make the model from files you already have, as described at
  `--weights`,
  and print the folder with the result.

### Options of serve

- `--port` *n*<br>
  Listen on this port, or on one of the next 19 if it is taken.
  0 takes any free port.
  The default is 7860.

- `--no-open`<br>
  Do not open the browser.

- `--device`, `--card`<br>
  The device to use unless the page or a request names another.

## Models

| Name | Speaks | For a GPU | For the processor |
|---|---|---|---|
| phonon | English, 42 voices, the default | 0.11 GB | 0.11 GB |
| v3 | 23 languages, copies a voice | 3.19 GB | 4.80 GB |
| v2 | 23 languages | 3.33 GB | 3.33 GB |
| english | English | 2.20 GB | 2.62 GB |
| turbo | English, with tags | 2.64 GB | 2.96 GB |
| nano | English, with tags | 1.70 GB | 1.80 GB |
| zh-cmn | Mandarin Chinese | 3.31 GB | 3.31 GB |
| hi | Hindi | 3.26 GB | 3.26 GB |
| es-es | Spanish of Spain | 3.26 GB | 3.26 GB |
| es-mx-latam | Spanish of Latin America | 3.26 GB | 3.26 GB |
| pt-br | Portuguese of Brazil | 3.26 GB | 3.26 GB |
| pt-pt | Portuguese of Portugal | 3.26 GB | 3.26 GB |

`phonon`
always speaks on the processor.
It has no exact and no fast way, and of the options for speech it takes only
`--temperature`.
`--from`
needs its files
`model.safetensors`
and
`tokenizer.model`
in one folder, and all its 42 voices beside them or in the folder
`voices`.

`--model`
also takes Chatterbox's names
`multilingual-v3`,
`multilingual-v2`
and
`multilingual`,
which is
`v2`.
`get`
also takes
`convert`,
which downloads only what
`witness convert`
needs, and the name of a single file.

`get`
downloads the finished files from
<https://huggingface.co/Chrissstopher/witness>
with
`curl`.
They are made from the models of Resemble AI and Gradium, and that page says how.
Nothing is converted on this computer: the download is as large as the files are
on the disk.
`get`
says first how much it will download, stops if the disk has not that much and
200 MB more free, and compares every file with a known SHA-256.
For the processor,
`witness get v3 --device cpu --fast`
makes it 2.68 GB instead of 4.80 GB, and then only the fast way is there.
A Mac that lacks the GPU kernels, or whose GPU fails the check at the end, gets
the files for the processor as well, 3.59 GB more.
`witness get v3 --device cpu`
loads only those.
After an interruption the same command continues.
`HF_HUB_OFFLINE`
forbids downloads.
On a Mac it also tries the GPU at the end.

Turbo and Nano turn these tags in the text into sounds:
`[laugh]`,
`[chuckle]`,
`[sigh]`,
`[gasp]`,
`[cough]`,
`[clear throat]`,
`[sniff]`,
`[groan]`,
`[shush]`.
These change how the text is spoken:
`[angry]`,
`[fear]`,
`[surprised]`,
`[whispering]`,
`[advertisement]`,
`[dramatic]`,
`[narration]`,
`[crying]`,
`[happy]`,
`[sarcastic]`.
Write them in lowercase.

On a graphics card,
`v3`
in the exact way needs about 5.6 GB of free memory, or 4.1 GB if it may take
longer.
`witness --check`
prints the number for the model, the options and the Vulkan card in use.
On the processor,
`v3`
in the exact way uses about 3.1 GB of memory for a short sentence and up to
4.3 GB for a long one.

## Languages

`v3`
and
`v2`
speak
Arabic (ar), Chinese (zh), Danish (da), Dutch (nl), English (en), Finnish (fi),
French (fr), German (de), Greek (el), Hebrew (he), Hindi (hi), Italian (it),
Japanese (ja), Korean (ko), Malay (ms), Norwegian (no), Polish (pl),
Portuguese (pt), Russian (ru), Spanish (es), Swahili (sw), Swedish (sv) and
Turkish (tr).

Japanese is read with the dictionary IPADIC, not with the one that Chatterbox
uses, so words with several readings can be read differently.

## Text

A text is spoken sentence by sentence.
In English and with a voice of your own, neighboring sentences are spoken
together, up to 235 characters, but never across a line break.
That makes fewer mistakes, and the first sound comes later.
Turbo, Nano and
`--exact`
do not do this.
Such a group counts as one sentence for the seed, for
`--events`
and for a repetition.
One WAV file can hold about 24.8 hours of speech.

- A line break ends a sentence, except in a paragraph whose lines are all wrapped
  at the same width.
- At pace 1 there is a pause of 0.19 seconds between two sentences, or between two
  groups of sentences that are spoken together, and 0.4
  seconds more where an empty line ends a paragraph.
  Another pace makes the pauses longer or shorter.
- A long sentence is divided near a pause.
  The limit is 235 characters, fewer in Chinese, Japanese and Korean.
- A very short line is spoken together with its neighbor.
- A line without letters and digits is left out.
- In a WAV file of several sentences, one that comes out silent is spoken again
  with other seeds, up to three times.
  If it stays silent, there is a pause in its place and the exit status is 3.
  If no sentence can be heard, that is an error and there is no file.

Ctrl-C stops the program and leaves no file.
While files for the processor are made because a GPU has failed with
`--weights`,
it takes effect when they are done.

## Recordings

These formats are recognized by their contents, not by their names:
WAV with 8, 16, 24 or 32 bits, 32-bit or 64-bit floating point, A-law, mu-law or
IMA ADPCM;
FLAC with one or two channels of 16 or 24 bits;
MP3;
Ogg with Vorbis or Opus;
MP4, m4a and MOV with AAC-LC or Apple Lossless;
AAC;
WebM and Matroska with Opus or AAC;
AIFF, CAF, AU, W64 and RF64.

HE-AAC is read without the upper half of its frequencies, so a voice from it can
sound duller.
WMA, WavPack, MP2 and WebM with Vorbis are not read.

A new recording is analyzed once, and the result is kept with the models.

## Server

`witness serve`
prints its address, opens the page and runs until Ctrl-C.
It accepts connections only from the same computer and has no password.

Other programs can send OpenAI's request
`POST /v1/audio/speech`
with a JSON object:

- `input`<br>
  The text.
  Required.

- `model`<br>
  A model as for
  `--model`.
  `tts-1`,
  `tts-1-hd`
  and
  `gpt-4o-mini-tts`,
  also with a date behind them, mean the same as no
  `model`:
  `phonon`,
  or
  `v3`
  if the request asks for something that Phonon cannot do, as without
  `--model`.

- `voice`<br>
  One of the voices of Phonon, which
  `witness voices`
  shows, or for the other models the name of a recording in the folder of voices
  or of one that was added on the page.
  Without it, or with
  `default`,
  the built-in voice speaks.
  That of Phonon is Preston.
  OpenAI's names, such as
  `alloy`,
  mean the built-in voice too, unless a recording has that name.
  An object with the name in
  `id`
  is also accepted.

- `response_format`<br>
  `wav`
  (the default, where OpenAI's is mp3),
  `pcm`,
  `mp3`,
  `opus`,
  `aac`
  or
  `flac`.
  `pcm`
  is 16 bits, little-endian, 24000 samples per second, without a header.

- `speed`<br>
  The pace, from 0.6 to 1.5.
  The default is 1.
  Phonon has no other.

- `language`<br>
  A language code.

- `seed`<br>
  A whole number, or a string with one.

- `device`<br>
  As for
  `--device`,
  or
  `card:NAME`.

- `exact`<br>
  `true`
  for
  `--exact`,
  `false`
  for
  `--fast`.

Other fields and the API key are ignored, but
`stream_format`
`sse`
is refused.
The request needs a
`Content-Length`
and can have up to 2 MiB.
A text of several sentences is sent while it is made, if the request is
HTTP/1.1.
If the speech fails after that has begun, the answer breaks off.
A sentence that stays silent becomes a pause, and the answer is still a success.
The header
`X-Witness-Model`
of the answer names the model, and
`X-Witness-Voice`
is there if the built-in voice speaks.

One speech is made at a time.
Up to 40 requests can be in progress, including those that wait.
An error is a JSON object as OpenAI sends it, with one of these statuses:

- 400<br>
  a field is wrong
- 429<br>
  too many requests are waiting
- 500<br>
  the speech could not be made

A request that is refused before its body is read gets plain text: 400 if it is
malformed, 403 if it comes from another web page or names another host, 408 if
it comes too slowly, 411 without a length, 413 or 431 if its body or its head is
too large.

`GET /`
is the page.
The paths below
`/api/`
belong to the page, and may change with every version.
The page can download a missing model.
A download goes on when the page is closed, and stops when the server ends.
Recordings can have up to 64 MiB there, and one that is added as a voice can
last up to ten minutes.
An added voice cannot be deleted there while unfinished speech needs it.
The page keeps its texts and speech in the folder
`page/takes`
and added voices in
`page/voices`.
When the speech exceeds 1 GiB, the oldest is deleted.
Speech for other programs is deleted once it is sent.

## Python

The package in the folder
`python`
of the repository has the classes of Chatterbox that speak and convert, with the
same arguments and defaults for
`generate`.
It needs Python 3.10 or later.
It runs the program that
`WITNESS`
names, else the one in the
`build`
folder of its repository, else the one in
`PATH`.
`from_pretrained`
downloads a model that is missing.

- `witness.tts.ChatterboxTTS`<br>
  English

- `witness.tts_turbo.ChatterboxTurboTTS`<br>
  Turbo, and Nano with
  `nano=True`

- `witness.mtl_tts.ChatterboxMultilingualTTS`<br>
  23 languages.
  As in Chatterbox,
  `v2`
  speaks unless
  `t3_model="v3"`
  is given.
  A model for one language has the name of its file, such as
  `t3_model="t3_hi.safetensors"`.

- `witness.vc.ChatterboxVC`<br>
  A recording in another voice

`python -m witness` *program.py*
runs a program that imports these classes from
`chatterbox`,
and
`python -m witness -m` *module*
runs a module.

Differences from Chatterbox:

- `generate`
  of the classes that speak also takes
  `exact=`,
  `fast=`
  and
  `pace=`.
  `witness.exact()`
  chooses the exact way for all further calls,
  `witness.exact(False)`
  the fast one, and
  `witness.exact(None)`
  the default.
  An argument counts more than this function, and
  `fast=False`
  is the same as
  `exact=True`.
- The result is a PyTorch tensor if PyTorch is installed, else a NumPy array, in
  both cases float32 with the shape
  `(1, samples)`.
- Each call starts the program, so no model stays in memory between two calls.
- The devices
  `cuda`,
  `mps`
  and
  `auto`
  mean the best device of the computer, but
  `mps`
  means the processor where there is no Mac.
  `cpu`
  means the processor, but under
  `python -m witness`
  the best device.
  `WITNESS_DEVICE`
  counts more than either.
- `torch.manual_seed`
  counts, and without PyTorch
  `witness.manual_seed`.
  The first speech after it is the same as in Chatterbox with
  `exact=True`,
  except where
  [Caveats](#caveats)
  says otherwise.
  Each further one uses the next seed, so it is another reading.
  `torch.cuda.manual_seed`
  alone has no effect.
- The text is spoken as with
  `--whole`,
  with the same limits.
  A long text is divided into sentences, but not with
  `exact=True`:
  divide it yourself then.
- `cfg_weight=0`
  works in English, where Chatterbox fails.
- `from_local`
  also takes a folder with a fine-tuned model, and then speaks with that.
  The attributes
  `t3`,
  `s3gen`,
  `ve`,
  `tokenizer`
  and
  `watermarker`,
  the method
  `norm_loudness`
  and loading a LoRA into
  `t3`
  do not exist.

## Environment

Options override these variables.

- `WITNESS_MODELS`<br>
  The folder of the models.

- `WITNESS_VOICES`<br>
  The folder of recordings that
  `--voice`
  finds by name.

- `WITNESS_PAGE`<br>
  The folder in which
  `serve`
  keeps speech and added voices.

- `WITNESS_KERNELS`<br>
  The folder of the GPU kernels for Macs.
  The default is
  `kernels`
  beside the program.
  If it is missing, the processor speaks and a message says so.

- `WITNESS_DEVICE`<br>
  As
  `--device`,
  but Phonon speaks on the processor all the same.
  `auto`
  is the default.

- `WITNESS_CARD`<br>
  As
  `--card`.

- `WITNESS_THREADS`<br>
  As
  `--threads`.

- `WITNESS_EXACT`<br>
  1 is
  `--exact`.
  0 is the fast way, also for other languages than English.
  With 1,
  `v3`
  speaks if no model is named.
  Phonon has neither way and ignores this variable.

- `WITNESS_WHOLE`<br>
  0 speaks sentence by sentence also with
  `--exact`.

- `WITNESS_LOCK_WAIT`<br>
  How many seconds to wait while another
  `witness`
  uses the graphics card.
  The default is 120, and 3600 under
  `serve`.

- `WITNESS_VULKAN_LIB`<br>
  The path of another Vulkan loader instead of the system's.
  The card is checked in the same way.

- `WITNESS`<br>
  The path of the program, for the Python package.

- `HF_HUB_OFFLINE`<br>
  `1`,
  `on`,
  `yes`
  or
  `true`
  forbids downloads, for the program and the Python package.

- `XDG_CACHE_HOME`<br>
  The folder for compiled Vulkan kernels on Linux, instead of
  `~/.cache`.

- `XDG_RUNTIME_DIR`<br>
  The folder of the lock that lets one
  `witness`
  at a time use a graphics card on Linux.

## Files

- `~/.local/share/witness/models`<br>
  Models, with
  `LICENSES.txt`
  beside them.
  Their files end in
  `.cbw`,
  short for Chatterbox weights.
  The voices of recordings are in
  `voices`,
  fine-tuned models in
  `own`.

- `~/.local/share/witness/voices`<br>
  Recordings for
  `--voice`.

- `~/.local/share/witness/page`<br>
  Texts, speech and added voices of the page.

- `~/.cache/witness`<br>
  Compiled Vulkan kernels on Linux.

- `$XDG_RUNTIME_DIR/witness.lock`<br>
  The lock for the graphics card.
  Without that variable it is in
  `/run/user/UID`
  or
  `/tmp`,
  and on Windows in
  `%TEMP%`.

On Windows these are
`models`,
`voices`,
`page`
and
`cache`
in
`%LOCALAPPDATA%\witness`.

## Exit status

- 0<br>
  Success.
  A command that writes a speech or a voice prints its path on standard output.
  All messages are on standard error.

- 1<br>
  An error.
  No speech or voice file was written.

- 2<br>
  Wrong arguments.

- 3<br>
  The file was written, but one or more sentences stayed silent.

- 128+n<br>
  Stopped by signal
  *n*,
  such as 130 after Ctrl-C.
  `serve`
  ends with 0 instead.

## Examples

Download the default model and speak:

```sh
witness get
witness "The ferry leaves at seven." -o ferry.wav
```

Get Chatterbox's own bytes:

```sh
witness get v3
witness --exact --seed 42 "Hello." -o hello.wav
```

With
`v3`,
the SHA-256 of this file is
`eb1a2d920f22b3f8dfba0cf52aefb676aa73a65c9088d5edff8a79d6313586d4`.

Speak German in the voice of a recording:

```sh
witness --language de --voice me.wav "Guten Morgen." -o morgen.wav
```

Laugh with Turbo.
Single quotes keep the shell from reading the exclamation mark:

```sh
witness get turbo
witness --model turbo '[laugh] We won!' -o won.wav
```

Speak with another voice of Phonon:

```sh
witness --voice Maeve "Good morning." -o maeve.wav
```

Speak a book with four threads:

```sh
witness --file book.txt --threads 4 -o book.wav
```

Speak with a fine-tuned English model:

```sh
witness --model english --weights t3_cfg.safetensors "Hello." -o tuned.wav
```

Ask for an MP3 file, while
`witness serve`
runs in another terminal:

```sh
curl --fail http://127.0.0.1:7860/v1/audio/speech \
  -H 'Content-Type: application/json' \
  -d '{"input": "Hello.", "response_format": "mp3"}' -o hello.mp3
```

## See also

<https://github.com/chris9154/witness>

<https://github.com/resemble-ai/chatterbox>

## Authors

The Witness authors.
Chatterbox's models, the method and the watermark are the work of Resemble AI.
Phonon and its voices are the work of Gradium.
Phonon builds on Pocket TTS and the Mimi codec by Kyutai.

## Caveats

All speech of Chatterbox's models carries Resemble AI's watermark, which cannot
be switched off.
Phonon's speech has no watermark.

`--exact`
does not promise Chatterbox's bytes for a voice from a recording, for
`convert`,
for Japanese, for a pace other than 1, or for a
`--sound`
other than
`original`.
With a voice file it does if Chatterbox made the file.

On Windows, the program has only been tested on the processor, under Windows
Server 2025.
No graphics card from NVIDIA or Intel has been tested, only the graphics chip
in one Intel laptop.

Use somebody's voice only with their consent.
