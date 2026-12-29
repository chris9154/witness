
"use strict";

const byId = (id) => document.getElementById(id);

function element(tag, properties = {}, ...children) {
  const made = Object.assign(document.createElement(tag), properties);
  made.append(...children);
  return made;
}

function setText(target, text) {
  if (target.textContent !== text) {
    target.textContent = text;
  }
}

const SVG = "http://www.w3.org/2000/svg";
const PLAY_ICON = "M5 2.5v15L17.5 10z";
const PAUSE_ICON = "M4 2.5h4.2v15H4zM11.8 2.5H16v15h-4.2z";
const DROP_ICON = "M10 1.500C10 1.500 4 8.600 4 12.500a6 6 0 0 0 12 0C16 8.600 10 1.500 10 1.500z";

function icon(shape) {
  const svg = document.createElementNS(SVG, "svg");
  const path = document.createElementNS(SVG, "path");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", shape);
  svg.append(path);
  return svg;
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const twoDigits = (n) => String(n).padStart(2, "0");

function clock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const rest = twoDigits(whole % 60);
  return hours ? `${hours}:${twoDigits(minutes)}:${rest}` : `${minutes}:${rest}`;
}

const SHORT_SECONDS = 10;

function placeText(position, length, expected) {
  return expected < SHORT_SECONDS
    ? `${position.toFixed(1)} of ${length.toFixed(1)} s`
    : `${clock(position)} of ${clock(length)}`;
}

const lengthText = (seconds, whole = seconds) =>
  whole < SHORT_SECONDS ? `${seconds.toFixed(1)} s` : clock(seconds);

let catalog = null;
let takes = [];
let tab = "speak";
let recording = null;
let showsAllTakes = false;
let chosenWay = "";

const takeOf = (id) => takes.find((take) => take.id === id);
const isActive = (take) => take.state === "waiting" || take.state === "running";

class LostConnection extends Error {}

async function call(method, path, body) {
  const isJson = body && !(body instanceof Blob);
  const headers = isJson ? { "Content-Type": "application/json" } : {};
  let response;
  let answer;
  try {
    response = await fetch(path, { method, body, headers });
    answer = await response.text();
  } catch {
    byId("ended").hidden = false;
    throw new LostConnection("");
  }
  byId("ended").hidden = true;
  if (!response.ok) {
    throw new Error(answer);
  }
  return JSON.parse(answer);
}

function showError(text) {
  byId("error").hidden = !text;
  setText(byId("error"), text);
}

function showingErrors(action) {
  return async (...values) => {
    try {
      showError("");
      await action(...values);
    } catch (error) {
      showError(error.message);
    }
  };
}

const CONFIRMATION_MS = 4000;

function isConfirmed(button, subject, question) {
  button.dataset.label ||= button.textContent;
  const reset = () => {
    button.dataset.subject = "";
    setText(button, button.dataset.label);
  };
  if (button.dataset.subject === subject) {
    reset();
    return true;
  }
  button.dataset.subject = subject;
  setText(button, question);
  setTimeout(reset, CONFIRMATION_MS);
  return false;
}

function remembered(name) {
  try {
    return localStorage.getItem(`witness.${name}`) || "";
  } catch {
    return "";
  }
}

function remember(name, value) {
  try {
    localStorage.setItem(`witness.${name}`, value);
  } catch {
    return;
  }
}

const TEMPERATURE = {
  name: "temperature",
  title: "Temperature",
  low: 0.05,
  high: 5,
  step: 0.05,
  about: "How much varies from seed to seed.",
};
const REPETITION_PENALTY = {
  name: "repetition-penalty",
  title: "Repetition penalty",
  low: 1,
  high: 2,
  step: 0.1,
  isRare: true,
};
const TOP_P = { name: "top-p", title: "Top p", low: 0, high: 1, step: 0.01, isRare: true };
const DIALS = {
  how: [
    {
      name: "exaggeration",
      title: "Exaggeration",
      low: 0.25,
      high: 2,
      step: 0.05,
      about: "0.5 is neutral. More is more dramatic, and faster.",
    },
    {
      name: "cfg-weight",
      title: "Guidance",
      isRare: true,
      low: 0,
      high: 1,
      step: 0.05,
      about:
        "How closely to follow the text. 0 keeps the accent of the voice out of another language.",
    },
    { ...TEMPERATURE, isRare: true },
    REPETITION_PENALTY,
    {
      name: "min-p",
      title: "Min p",
      low: 0,
      high: 1,
      step: 0.01,
      about: "Leaves out sounds less likely than this share of the likeliest. 0 is off.",
      isRare: true,
    },
    { ...TOP_P, about: "1 is off." },
  ],
  small: [
    { ...TEMPERATURE, high: 2 },
    TOP_P,
    { name: "top-k", title: "Top k", low: 0, high: 1000, step: 10, isRare: true },
    { ...REPETITION_PENALTY, step: 0.05 },
  ],
  phonon: [{ ...TEMPERATURE, low: 0, high: 2 }],
};
const changedSettings = { how: {}, small: {}, phonon: {} };

function paceDial() {
  const { slowest, fastest } = catalog.pace;
  return {
    name: "pace",
    title: "Pace",
    low: slowest,
    high: fastest,
    step: 0.05,
    about: "1 is Chatterbox's own pace, lower is slower. Far from 1 it sounds less natural.",
  };
}

const model = () => catalog.models.find((m) => m.id === byId("model").value);
const hasOwnVoices = () => tab === "speak" && Boolean(model()?.voices.length);

function settingsKind() {
  if (model().voices.length) {
    return "phonon";
  }
  return model().small ? "small" : "how";
}

const hasLanguageChoice = () => model().languages.length > 1;
const language = () => (hasLanguageChoice() ? byId("language").value : model().languages[0]);

function usualWay() {
  const spoken = catalog.languages.find((l) => l.code === language());
  return catalog.way || (spoken?.fast ? "fast" : "exact");
}

function usualSetting(kind, name) {
  return String(catalog[kind][name.replace(/-/g, "_")]);
}

function dialElement(kind, dial) {
  const changed = changedSettings[kind];
  const value = changed[dial.name] ?? usualSetting(kind, dial.name);
  const id = `dial-${dial.name}`;
  const number = element("input", { type: "text", inputMode: "decimal", id, value });
  const range = element("input", {
    type: "range",
    min: dial.low,
    max: dial.high,
    step: dial.step,
    value,
  });
  range.setAttribute("aria-label", dial.title);
  const apply = (typed) => {
    const text = typed.trim();
    if (text === "" || text === usualSetting(kind, dial.name)) {
      delete changed[dial.name];
    } else {
      changed[dial.name] = text;
    }
    describeSettings();
  };
  range.addEventListener("input", () => {
    number.value = range.value;
    apply(range.value);
  });
  number.addEventListener("input", () => {
    range.value = number.value;
    apply(number.value);
  });
  number.addEventListener("change", () => {
    if (!number.value.trim()) {
      number.value = usualSetting(kind, dial.name);
      range.value = number.value;
    }
  });
  const label = element("label", { htmlFor: id, textContent: dial.title });
  const box = element("div", { className: "dial" }, label, number, range);
  if (dial.about) {
    box.append(element("p", { textContent: dial.about }));
  }
  return box;
}

function checkElement(kind, name, title) {
  const changed = changedSettings[kind];
  const id = `check-${name}`;
  const box = element("input", { type: "checkbox", id, checked: Boolean(changed[name]) });
  box.addEventListener("change", () => {
    if (box.checked) {
      changed[name] = "on";
    } else {
      delete changed[name];
    }
    describeSettings();
  });
  const label = element("label", { htmlFor: id, textContent: title });
  return element("div", { className: "check" }, box, label);
}

function showSettings() {
  const kind = settingsKind();
  const isPhonon = kind === "phonon";
  const dials = isPhonon ? DIALS[kind] : [paceDial(), ...DIALS[kind]];
  const rows = (some) => some.map((dial) => dialElement(kind, dial));
  const checks = isPhonon
    ? []
    : [checkElement(kind, "whole", "Speak the text in one piece, not sentence by sentence")];
  if (kind === "small") {
    const title = "Leave the loudness of a new voice as it is";
    checks.unshift(checkElement(kind, "no-norm-loudness", title));
  }
  byId("main-dials").replaceChildren(...rows(dials.filter((dial) => !dial.isRare)));
  byId("more-dials").replaceChildren(...rows(dials.filter((dial) => dial.isRare)), ...checks);
  describeSettings();
}

const CONVERT = "convert";
const DOWNLOAD_MS = 500;
const RATE_OVER_MS = 30000;
const LEAST_MS_FOR_A_RATE = 5000;
let download = { model: "", state: "idle", loaded: 0, bytes: 0, note: "" };
let downloadTimer = null;
let arrivals = [];

const isDownloading = () => download.state === "running";
const shareLoaded = () => (download.bytes ? download.loaded / download.bytes : 1);
const gigabytes = (bytes, digits) => (bytes / 1e9).toFixed(digits);
const showFull = (share) => byId("filling").style.setProperty("--full", share.toFixed(4));

function sizeText(bytes) {
  return bytes < 1e9 ? `${Math.ceil(bytes / 1e6)}\u00a0MB` : `${gigabytes(bytes, 1)}\u00a0GB`;
}

function missingFiles() {
  if (tab === "speak") {
    const { id, name, there, loads } = model();
    return there ? null : { id, name: `${name} isn’t`, loads };
  }
  const name = "The files for changing a voice aren’t";
  return catalog.converts ? null : { id: CONVERT, name, loads: catalog.converting };
}

function textAboutMissing({ name, loads }) {
  if (loads.left < loads.bytes) {
    return `${name} all here yet. ${sizeText(loads.left)} to go.`;
  }
  const only = loads.fast
    ? ` For the fast way alone it is ${sizeText(loads.fast)}: witness get v3 --device cpu --fast`
    : "";
  return `${name} on this computer yet. The download is ${sizeText(loads.bytes)}.${only}`;
}

function minutesLeft() {
  const first = arrivals[0];
  const last = arrivals.at(-1);
  if (!last || last.at - first.at < LEAST_MS_FOR_A_RATE || last.loaded === first.loaded) {
    return "";
  }
  const rate = (last.loaded - first.loaded) / (last.at - first.at);
  const minutes = Math.ceil((download.bytes - last.loaded) / rate / 60000);
  return minutes === 1 ? " About a minute left." : ` About ${minutes} minutes left.`;
}

function textAboutDownload() {
  const name =
    catalog.models.find((m) => m.id === download.model)?.name ?? "What changing a voice needs";
  return shareLoaded() < 1 ? `${name} is coming in.${minutesLeft()}` : `${name} is being checked.`;
}

function showFilling() {
  const { loaded, bytes } = download;
  const filling = byId("filling");
  const isLoaded = shareLoaded() === 1;
  const amount =
    bytes < 1e9
      ? `${Math.floor(loaded / 1e6)} of ${sizeText(bytes)}`
      : `${gigabytes(loaded, 2)} of ${gigabytes(bytes, 2)} GB`;
  setText(filling.firstElementChild, isLoaded ? "Checking" : amount);
  filling.setAttribute("aria-valuenow", Math.floor(100 * shareLoaded()));
  filling.setAttribute("aria-valuetext", isLoaded ? "Checking" : amount);
  if (liquid) {
    liquid.wake();
  } else {
    showFull(shareLoaded());
  }
}

function showWhatIsMissing() {
  const speaks = tab === "speak";
  const missing = missingFiles();
  const isComing = Boolean(missing) && isDownloading();
  const other = catalog.models.find((m) => m.there);
  const shown = primaryButton();
  byId("speak-button").hidden = !speaks || Boolean(missing);
  byId("convert-button").hidden = speaks || Boolean(missing);
  byId("download-button").hidden = !missing || isComing;
  byId("filling").hidden = !isComing;
  byId("missing").hidden = !missing;
  byId("stop-download").hidden = !isComing;
  if (isComing) {
    setText(byId("missing-text"), textAboutDownload());
    showFilling();
  } else if (missing) {
    setText(byId("missing-text"), textAboutMissing(missing));
  }
  if (primaryButton() !== shown) {
    placeLiquid();
  }
  byId("use-other").hidden = !speaks || !missing || !other;
  setText(byId("use-other"), other ? `Use ${other.name} instead` : "");
  byId("speak-hint").hidden = !speaks || Boolean(missing);
  byId("pick-sounds").hidden = !speaks || !model().small || !byId("spoken-text").hidden;
}

function describeSettings() {
  const kind = settingsKind();
  const changed = changedSettings[kind];
  const pace = changed.pace ?? usualSetting(kind, "pace");
  byId(chosenWay || usualWay()).checked = true;
  setText(
    byId("exact-note"),
    Number(pace) === 1
      ? "Chatterbox’s own output, bit for bit, with the built-in voice. Takes longer to start."
      : `Chatterbox’s own way at the pace ${pace}. At 1 it is its own output, bit for bit, ` +
          "with the built-in voice.",
  );
  byId("reset").hidden = !Object.keys(changed).length && !byId("seed").value;
  describePhrase();
}

function optionRow(select, choice) {
  const input = element("input", {
    type: "radio",
    name: `pick-${select.id}`,
    value: choice.id,
    checked: select.value === choice.id,
    disabled: Boolean(choice.isMissing),
  });
  input.addEventListener("change", () => {
    select.value = choice.id;
    select.dispatchEvent(new Event("change"));
  });
  input.addEventListener("click", (event) => {
    if (event.detail) {
      byId(`panel-${select.id}`).hidePopover();
    }
  });
  const row = element("label", { className: "option" }, input, element("span", { textContent: choice.name }));
  if (choice.about) {
    row.append(element("small", { textContent: choice.about }));
  }
  return row;
}

function markOption(select) {
  for (const input of document.querySelectorAll(`[name="pick-${select.id}"]`)) {
    input.checked = input.value === select.value;
  }
}

function fillSelect(select, choices, value) {
  select.replaceChildren(
    ...choices.map(({ id, name, isMissing = false }) =>
      element("option", { value: id, textContent: name, disabled: isMissing }),
    ),
  );
  if (choices.some((choice) => choice.id === value && !choice.isMissing)) {
    select.value = value;
  }
  document
    .querySelector(`[data-of="${select.id}"]`)
    .replaceChildren(...choices.map((choice) => optionRow(select, choice)));
}

const chosenName = (id) => byId(id).selectedOptions[0]?.textContent ?? "";

function describePhrase() {
  const speaks = tab === "speak";
  const voice = byId("voice").value ? chosenName("voice") : "the built-in voice";
  const changes = Object.keys(changedSettings[settingsKind()]).length + (byId("seed").value ? 1 : 0);
  setText(byId("phrase-lead"), speaks ? "Read" : "Said again");
  setText(byId("pick-voice"), voice);
  setText(byId("pick-language"), chosenName("language"));
  setText(byId("pick-way"), (chosenWay || usualWay()) === "fast" ? "Fast" : "Exact");
  setText(byId("pick-model"), model().name);
  setText(byId("pick-device"), (byId("device").value ? shortDevice() : catalog.takes_itself).replace("'", "’"));
  setText(byId("pick-tune"), changes ? `Fine-tune (${changes} changed)` : "Fine-tune");
  byId("way-group").hidden = !speaks || !model().both;
  byId("language-group").hidden = !speaks || !hasLanguageChoice();
  byId("model-group").hidden = !speaks;
  byId("device-group").hidden = catalog.devices.length < 2 || hasOwnVoices();
  setText(byId("device-lead"), speaks ? "on" : "On");
  for (const id of ["voice", "language", "model", "device"]) {
    markOption(byId(id));
  }
}

function shortDevice() {
  const name = chosenName("device");
  return name === "Processor" ? "the processor" : name.replace(/^This /, "this ");
}

const chosenVoices = { recordings: "", phonon: "" };
const voiceKind = (id) => (id.startsWith("phonon/") ? "phonon" : "recordings");
const allVoices = () => [...catalog.voices, ...catalog.models.flatMap((m) => m.voices)];

function showVoices(value) {
  const isPhonon = hasOwnVoices();
  if (value !== undefined) {
    chosenVoices[voiceKind(value)] = value;
  }
  const choices = isPhonon ? model().voices : [{ id: "", name: "Built-in" }, ...catalog.voices];
  fillSelect(byId("voice"), choices, chosenVoices[isPhonon ? "phonon" : "recordings"]);
  byId("remove-voice").hidden = !byId("voice").value.startsWith("own/");
  byId("add-voice").hidden = isPhonon;
  byId("record-voice").hidden = isPhonon;
  byId("panel-voice").classList.toggle("wide", isPhonon);
  document.querySelector('[data-of="voice"]').classList.toggle("columns", isPhonon);
  byId("own-voices").hidden = !isPhonon;
  if (byId("model").value) {
    describePhrase();
  }
}

function showModels(value) {
  const choices = catalog.models
    .filter((m) => m.there || m.loads)
    .map((m) => ({
      id: m.id,
      name: m.name,
      about: m.there ? m.about : `${m.about}. Not on this computer yet.`,
    }));
  const first = catalog.models.find((m) => m.there) || catalog.models[0];
  fillSelect(byId("model"), choices, value || first.id);
  showModel();
}

function showModel() {
  const m = model();
  const lastLanguage = byId("language").value || remembered("language") || "en";
  const languages = catalog.languages
    .filter((l) => m.languages.includes(l.code))
    .map((l) => ({ id: l.code, name: l.name, isMissing: m.lacks.includes(l.code) }));
  fillSelect(byId("language"), languages, lastLanguage);
  showWhatIsMissing();
  byId("ways").hidden = !m.both;
  byId("long-note").hidden = !m.both;
  byId("only-way").hidden = m.both;
  byId("speak-button").disabled = !m.there;
  showVoices();
  showSettings();
}

const BLOCK_SECONDS = 10;
const BLOCKS_KEPT_ON_EACH_SIDE = 2;
const SECONDS_AHEAD = 3;
const PIECE_SECONDS = 0.25;
const START_DELAY_SECONDS = 0.03;
const MOST_TRIES = 5;
const RETRY_MS = 300;

const waitAfterFailure = (failures) => wait(RETRY_MS * 2 ** (failures - 1));

const player = {
  context: null,
  id: null,
  samples: 0,
  isComplete: false,
  position: 0,
  isPlaying: false,
  wantsToPlay: false,
  blocks: new Map(),
  sources: [],
  scheduledTo: 0,
  startedAt: 0,
  startedFrom: 0,
  peaks: new Uint16Array(8192),
  loading: null,
  peaksReader: null,

  allowSound() {
    this.context ||= new AudioContext({ sampleRate: catalog.sample_rate });
    if (this.context.state !== "running") {
      this.context.resume();
    }
  },

  open(id, plays) {
    this.close();
    this.id = id;
    this.samples = 0;
    this.isComplete = false;
    this.position = 0;
    this.wantsToPlay = plays;
    this.peaks = new Uint16Array(8192);
    this.loading = new AbortController();
    this.loadPeaks();
  },

  close() {
    this.pause();
    this.loading?.abort();
    this.blocks.clear();
    this.id = null;
  },

  async readNumbers(path, signal, take) {
    const response = await fetch(`/api/takes/${path}`, { signal });
    if (!response.ok) {
      throw new Error(await response.text());
    }
    const reader = response.body.getReader();
    let left = new Uint8Array(0);
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        return;
      }
      const bytes = new Uint8Array(left.length + value.length);
      bytes.set(left);
      bytes.set(value, left.length);
      const even = bytes.length - (bytes.length % 2);
      left = bytes.slice(even);
      take(bytes.slice(0, even).buffer);
    }
  },

  async loadPeaks() {
    const { id, loading } = this;
    if (this.isComplete || !loading || this.peaksReader === loading) {
      return;
    }
    this.peaksReader = loading;
    const { signal } = loading;
    let failures = 0;
    const add = (buffer) => {
      failures = 0;
      this.addPeaks(new Uint16Array(buffer));
    };
    while (!signal.aborted && !this.isComplete && failures < MOST_TRIES) {
      const from = this.samples / catalog.samples_per_peak;
      await this.readNumbers(`${id}/shape?from=${from}`, signal, add).catch(() => {});
      if (!signal.aborted && !this.isComplete) {
        failures += 1;
        await waitAfterFailure(failures);
      }
    }
    if (signal.aborted) {
      return;
    }
    this.peaksReader = null;
    if (!this.isComplete) {
      this.giveUp();
    }
    requestPaint();
  },

  giveUp() {
    this.pause();
    showError("The sound could not be loaded. Press Play to try again.");
  },

  addPeaks(values) {
    const samplesPerPeak = catalog.samples_per_peak;
    let count = this.samples / samplesPerPeak;
    if (count + values.length > this.peaks.length) {
      const larger = new Uint16Array(Math.max(2 * this.peaks.length, count + values.length));
      larger.set(this.peaks);
      this.peaks = larger;
    }
    for (const value of values) {
      if (value >= catalog.last_peak_length) {
        const samplesInLast = value - catalog.last_peak_length;
        this.samples = count * samplesPerPeak;
        if (samplesInLast) {
          this.samples -= samplesPerPeak - samplesInLast;
        }
        this.isComplete = true;
        break;
      }
      this.peaks[count] = value;
      count += 1;
      this.samples = count * samplesPerPeak;
    }
    const isOver = this.isComplete && this.position >= this.samples;
    if (isOver && !this.isPlaying) {
      this.pause();
    } else if (this.wantsToPlay) {
      this.play();
    }
    requestPaint();
  },

  blockSamples: () => BLOCK_SECONDS * catalog.sample_rate,

  blockWith(position) {
    const size = this.blockSamples();
    const index = Math.floor(position / size);
    const available = Math.min(size, this.samples - index * size);
    let block = this.blocks.get(index);
    if (!block) {
      block = { values: new Int16Array(size), length: 0, isLoading: false, failures: 0 };
      this.blocks.set(index, block);
    }
    if (block.length < available && !block.isLoading && block.failures < MOST_TRIES) {
      this.loadBlock(index, block, available);
    }
    return position < index * size + block.length ? block : null;
  },

  async loadBlock(index, block, available) {
    const { id } = this;
    const { signal } = this.loading;
    const from = index * this.blockSamples() + block.length;
    const before = block.length;
    const add = (buffer) => {
      const values = new Int16Array(buffer);
      block.values.set(values, block.length);
      block.length += values.length;
    };
    block.isLoading = true;
    const path = `${id}/sound?from=${from}&n=${available - before}`;
    await this.readNumbers(path, signal, add).catch(() => {});
    if (block.length > before) {
      block.failures = 0;
    } else if (!signal.aborted) {
      block.failures += 1;
      await waitAfterFailure(block.failures);
    }
    block.isLoading = false;
    if (signal.aborted || !this.wantsToPlay || this.isPlaying) {
      return;
    }
    if (block.failures < MOST_TRIES) {
      this.play();
    } else {
      this.giveUp();
    }
  },

  now() {
    if (!this.isPlaying) {
      return this.position;
    }
    const seconds = this.context.currentTime - this.startedAt;
    const heard = this.startedFrom + Math.round(seconds * catalog.sample_rate);
    return Math.min(this.scheduledTo, Math.max(this.startedFrom, heard));
  },

  play() {
    if (this.isPlaying) {
      return;
    }
    this.allowSound();
    this.wantsToPlay = true;
    this.loadPeaks();
    if (this.isComplete && this.position >= this.samples) {
      this.position = 0;
    }
    if (this.position < this.samples && this.blockWith(this.position)) {
      const rate = catalog.sample_rate;
      const soon = this.context.currentTime + START_DELAY_SECONDS;
      this.isPlaying = true;
      this.scheduledTo = this.position;
      this.startedFrom = this.position;
      this.startedAt = Math.ceil(soon * rate) / rate;
      this.scheduleAhead();
    }
    requestPaint();
  },

  scheduleAhead() {
    if (!this.isPlaying) {
      return;
    }
    const now = this.now();
    if (this.scheduledTo > this.startedFrom && now >= this.scheduledTo) {
      this.continueAfterGap();
      return;
    }
    const goal = Math.min(this.samples, now + SECONDS_AHEAD * catalog.sample_rate);
    while (this.scheduledTo < goal) {
      const block = this.blockWith(this.scheduledTo);
      if (!block) {
        break;
      }
      this.schedulePiece(block);
    }
    const size = this.blockSamples();
    if (now + size < this.samples) {
      this.blockWith(now + size);
    }
    this.forgetFarBlocks(Math.floor(now / size));
  },

  continueAfterGap() {
    const hasMore = !this.isComplete || this.scheduledTo < this.samples;
    const position = this.scheduledTo;
    this.pause();
    this.position = position;
    if (hasMore) {
      this.play();
    }
  },

  schedulePiece(block) {
    const rate = catalog.sample_rate;
    const offset = this.scheduledTo % this.blockSamples();
    const length = Math.min(PIECE_SECONDS * rate, block.length - offset);
    const buffer = this.context.createBuffer(1, length, rate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      channel[i] = block.values[offset + i] / 32768;
    }
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);
    source.start(this.startedAt + (this.scheduledTo - this.startedFrom) / rate);
    source.onended = () => {
      this.sources = this.sources.filter((other) => other !== source);
    };
    this.sources.push(source);
    this.scheduledTo += length;
  },

  forgetFarBlocks(here) {
    for (const index of this.blocks.keys()) {
      if (Math.abs(index - here) > BLOCKS_KEPT_ON_EACH_SIDE) {
        this.blocks.delete(index);
      }
    }
  },

  pause() {
    this.position = this.now();
    this.isPlaying = false;
    this.wantsToPlay = false;
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
    }
    this.sources = [];
    for (const block of this.blocks.values()) {
      block.failures = 0;
    }
    requestPaint();
  },

  seek(position) {
    const plays = this.isPlaying || this.wantsToPlay;
    this.pause();
    this.position = Math.max(0, Math.min(this.samples, Math.round(position)));
    if (plays) {
      this.play();
    }
  },

  toggle() {
    if (this.isPlaying || this.wantsToPlay) {
      this.pause();
    } else {
      showError("");
      this.play();
    }
  },
};

const playedTake = () => takeOf(player.id);

function sentenceStarts() {
  const starts = (playedTake()?.starts ?? []).slice(0, Math.max(1, playedTake()?.lines.length));
  const ready = starts.filter((start) => start < player.samples);
  return ready.length ? ready : [0];
}

function sentenceAt(position) {
  const next = sentenceStarts().findIndex((start) => start > position);
  return next < 0 ? sentenceStarts().length - 1 : Math.max(0, next - 1);
}

let shownTakeId = null;
let shownSentenceCount = 0;
let sentenceSpans = [];
let lastColors = "";
let lastPlayedSentence = 0;

const isSpace = (character) => /\s/.test(character);
const isAddedFullStop = (character) => ".。".includes(character);

function placesInText(text, sentences) {
  const places = [];
  let at = 0;
  const skipSpace = () => {
    while (at < text.length && isSpace(text[at])) {
      at += 1;
    }
  };
  for (const sentence of sentences) {
    let start = -1;
    for (const character of sentence) {
      if (isSpace(character)) {
        continue;
      }
      skipSpace();
      if (!text.startsWith(character, at)) {
        if (isAddedFullStop(character)) {
          continue;
        }
        return null;
      }
      if (start < 0) {
        start = at;
      }
      at += character.length;
    }
    if (start < 0) {
      return null;
    }
    places.push([start, at]);
  }
  skipSpace();
  return at < text.length ? null : places;
}

function sentenceSpan(text, index) {
  const span = element("span", { textContent: text });
  span.addEventListener("click", () => {
    const starts = sentenceStarts();
    if (index < starts.length && player.samples) {
      player.seek(starts[index]);
      player.play();
    }
  });
  return span;
}

function hasOtherDraft(take) {
  const draft = byId("text-input").value.trim();
  return draft !== "" && draft !== take.wish.text.trim();
}

function showSpokenText(take) {
  if (take.wish.kind !== "speak") {
    showTextInput();
    return;
  }
  if (shownTakeId === take.id && shownSentenceCount === take.lines.length) {
    return;
  }
  const { text } = take.wish;
  const places = placesInText(text, take.lines);
  const content = document.createDocumentFragment();
  let end = 0;
  sentenceSpans = take.lines.map((line, index) => {
    const [from, to] = places ? places[index] : [0, 0];
    const span = sentenceSpan(places ? text.slice(from, to) : line, index);
    const space = index ? " " : "";
    content.append(places ? text.slice(end, from) : space, span);
    end = to;
    return span;
  });
  byId("spoken-text").replaceChildren(content);
  shownTakeId = take.id;
  shownSentenceCount = take.lines.length;
  lastColors = "";
  lastPlayedSentence = -1;
  byId("spoken-text").scrollTop = 0;
  byId("spoken-text").hidden = false;
  byId("text-input").hidden = true;
  byId("edit-button").hidden = false;
  setText(byId("edit-button"), hasOtherDraft(take) ? "Back to my text" : "Edit the text");
  showWhatIsMissing();
  fitText();
  colorSentences();
}

function showTextInput() {
  shownTakeId = null;
  sentenceSpans = [];
  byId("spoken-text").hidden = true;
  byId("text-input").hidden = false;
  byId("edit-button").hidden = true;
  showWhatIsMissing();
  fitText();
}

const TEXT_SIZES = [5, 4.5, 4, 3.5, 3, 2.6, 2.25, 2, 1.75, 1.55, 1.375];
const READING_SIZE = 1.375;
let fittedText = "";

function fitText() {
  const input = byId("text-input");
  const spoken = byId("spoken-text");
  const box = spoken.hidden ? input : spoken;
  const sheet = byId("sheet");
  const text = spoken.hidden ? input.value : spoken.textContent;
  const key = [box.id, text, sheet.clientWidth, sheet.clientHeight].join();
  if (!sheet.clientHeight || key === fittedText) {
    return;
  }
  fittedText = key;
  const largest = Math.max(2.25, Math.min(sheet.clientWidth / 256, sheet.clientHeight / 80));
  const sizes = TEXT_SIZES.filter((size) => size <= largest);
  const isTooLong = text.length > 4000;
  for (const size of isTooLong ? sizes.slice(-1) : sizes) {
    sheet.style.setProperty("--text-size", `${size}rem`);
    sheet.classList.toggle("long", size <= READING_SIZE);
    if (box.scrollHeight <= box.clientHeight + 1) {
      break;
    }
  }
}

function colorSentences() {
  const position = player.now();
  const playing = sentenceAt(position);
  const isAllMade = playedTake()?.state === "done" && player.isComplete;
  const startedCount = player.samples ? sentenceStarts().length : 0;
  const madeCount = isAllMade ? sentenceSpans.length : startedCount;
  const isInside = position > 0 && position < player.samples;
  const isHeard = player.samples > 0 && (player.isPlaying || isInside);
  const isOver = player.isComplete && position >= player.samples;
  const colors = [shownTakeId, playing, madeCount, isHeard, isOver].join();
  if (colors === lastColors) {
    return;
  }
  lastColors = colors;
  sentenceSpans.forEach((span, index) => {
    const isPlaying = isHeard && index === playing;
    span.classList.toggle("made", index < madeCount);
    span.classList.toggle("playing", isPlaying);
    span.classList.toggle("heard", !isPlaying && (index < playing || isOver));
  });
  lastPlayedSentence = playing;
}

const ink = { key: "", lines: [], width: 0 };
let readerScrolledAt = -Infinity;
const FOLLOW_AGAIN_MS = 4000;

function linesOf(span) {
  const box = byId("spoken-text");
  const frame = box.getBoundingClientRect();
  const lines = [];
  for (const rect of span.getClientRects()) {
    const last = lines[lines.length - 1];
    const top = rect.top - frame.top + box.scrollTop;
    const left = rect.left - frame.left;
    if (last && Math.abs(last.top - top) < rect.height / 2) {
      const right = Math.max(last.left + last.width, left + rect.width);
      last.left = Math.min(last.left, left);
      last.width = right - last.left;
    } else {
      lines.push({ top, left, width: rect.width, height: rect.height });
    }
  }
  return lines;
}

function pourInk(span) {
  const box = byId("spoken-text");
  const key = span ? [shownTakeId, sentenceSpans.indexOf(span), box.clientWidth, fittedText].join() : "";
  if (key === ink.key) {
    return;
  }
  ink.key = key;
  for (const { bar } of ink.lines) {
    bar.remove();
  }
  ink.lines = span ? linesOf(span) : [];
  ink.width = ink.lines.reduce((sum, line) => sum + line.width, 0);
  const isRightToLeft = span && getComputedStyle(span).direction === "rtl";
  for (const line of ink.lines) {
    line.fill = element("i");
    line.bar = element("i", { className: isRightToLeft ? "ink backwards" : "ink" }, line.fill);
    for (const side of ["top", "left", "width", "height"]) {
      line.bar.style[side] = `${line[side]}px`;
    }
    box.append(line.bar);
  }
}

function soakSentence() {
  const current = sentenceSpans[lastPlayedSentence];
  const span = current?.classList.contains("playing") ? current : null;
  pourInk(span);
  if (!span) {
    return;
  }
  const starts = sentenceStarts();
  const from = starts[lastPlayedSentence];
  const to = starts[lastPlayedSentence + 1] ?? Math.max(player.samples, from + 1);
  const share = Math.min(1, Math.max(0, (player.now() - from) / (to - from)));
  const shown = calmly.matches ? 1 : share;
  span.style.setProperty("--soaked", shown.toFixed(4));
  let before = 0;
  let readLine = ink.lines[0];
  for (const line of ink.lines) {
    line.fill.style.setProperty("--soaked", `${(shown * ink.width - before).toFixed(1)}px`);
    readLine = share * ink.width >= before ? line : readLine;
    before += line.width;
  }
  followLine(readLine);
}

function followLine(line) {
  const box = byId("spoken-text");
  const isFollowed = performance.now() - readerScrolledAt > FOLLOW_AGAIN_MS;
  if (!line || !isFollowed || box.scrollHeight <= box.clientHeight + 1) {
    return;
  }
  const height = parseFloat(getComputedStyle(box).lineHeight);
  const lineOf = (top) => Math.round((top - sentenceSpans[0].offsetTop) / height);
  const first = Math.round(box.scrollTop / height);
  const shown = Math.floor(box.clientHeight / height);
  const current = lineOf(line.top);
  if (current >= first && current < first + Math.max(1, shown - 1)) {
    return;
  }
  readerScrolledAt = performance.now() - FOLLOW_AGAIN_MS + 400;
  box.scrollTo({
    top: Math.max(0, current - Math.floor(shown / 3)) * height,
    behavior: calmly.matches ? "auto" : "smooth",
  });
}

const PHASES = {
  starting: "Preparing",
  checking: "Checking the graphics card, once",
  voice: "Getting to know the voice",
  speaking: "Making the speech",
  card: "Waiting for the graphics card",
  memory: "Waiting for memory on the graphics card",
};
const SENTENCES_PREPARED_AT_ONCE = 48;

const lettersIn = (lines) => lines.reduce((sum, line) => sum + line.length, 0);

function shareSpoken(take) {
  if (take.state !== "running" || !take.line || !take.lines.length) {
    return 0;
  }
  const before = take.lines.slice(0, Math.min(take.line, take.lines.length) - 1);
  return lettersIn(before) / Math.max(1, lettersIn(take.lines));
}

function timeLeft(take) {
  const share = shareSpoken(take);
  const isTooEarly = take.line <= SENTENCES_PREPARED_AT_ONCE && share < 0.5;
  if (take.phase !== "speaking" || isTooEarly) {
    return "";
  }
  const seconds = ((take.since / 1000) * (1 - share)) / share;
  if (seconds < 20) {
    return "";
  }
  if (seconds < 50) {
    return ", less than a minute left";
  }
  if (seconds < 90) {
    return ", about a minute left";
  }
  if (seconds < 5400) {
    return `, about ${Math.round(seconds / 60)} minutes left`;
  }
  return `, about ${Math.round(seconds / 3600)} hours left`;
}

function speakingText(take, seconds) {
  if (take.wish.kind === "convert") {
    return "Changing the voice";
  }
  const count = take.lines.length;
  if (count < 2 || !take.line) {
    return PHASES.speaking;
  }
  const isPreparingMany = take.line === 1 && count > 8 && seconds >= 5;
  const reason = isPreparingMany
    ? ". Many are prepared at once, so the first one takes a moment"
    : "";
  return `Making sentence ${Math.min(take.line, count)} of ${count}${timeLeft(take)}${reason}`;
}

function runningText(take) {
  const seconds = Math.round(take.since / 1000);
  switch (take.phase) {
    case "card":
      return `Waiting for the graphics card for ${seconds} s. ${take.note} is using it`;
    case "memory":
      return (
        `Waiting for memory on the graphics card for ${seconds} s. ` +
        "Another program is using it"
      );
    case "speaking":
      return speakingText(take, seconds);
    default:
      return PHASES[take.phase] || PHASES.starting;
  }
}

function stateText(take) {
  switch (take.state) {
    case "waiting":
      return take.ahead === 1
        ? "Comes after the one in the making"
        : `${take.ahead} others come first`;
    case "running":
      return runningText(take);
    case "failed":
      return "It did not work";
    case "stopped":
      return "Stopped";
    default:
      return "";
  }
}

function voiceName(id) {
  return id ? id.replace(/^[^/]*\//, "").replace(/\.[^.]*$/, "") : "the built-in voice";
}

function facts(take) {
  const { wish } = take;
  const m = catalog.models.find((other) => other.id === wish.model);
  const parts = [
    wish.kind === "convert"
      ? `In the voice of ${voiceName(wish.voice)}`
      : `${m ? m.name : wish.model} with ${voiceName(wish.voice)}`,
  ];
  if (wish.language && wish.language !== "en") {
    const spoken = catalog.languages.find((l) => l.code === wish.language);
    parts.push(`in ${spoken ? spoken.name : wish.language}`);
  }
  if ((take.way || wish.way) && m?.both) {
    parts.push(take.way || wish.way);
  }
  return parts.join(", ");
}

function resultText(take) {
  const isShort = take.speech < 100;
  const length = isShort ? `${take.speech} s` : clock(take.speech);
  const time = isShort ? `${take.took} s` : clock(take.took);
  const speed = take.took ? `${length} of speech in ${time}` : "";
  const seed = take.seed ? `seed ${take.seed}` : "";
  return [[speed, seed].filter(Boolean).join(", "), take.hint].filter(Boolean).join(". ");
}

const withNote = (text, take) => [text, take.note].filter(Boolean).join(". ");

const SOON_SECONDS = 3;

function playerNote(take) {
  if (isActive(take)) {
    const isLong = take.state === "waiting" || take.since > SOON_SECONDS * 1000;
    const afterwards = take.temporary
      ? "It goes once it has been sent to the program that asked for it."
      : "You can close this page, the speech will be saved here.";
    return isLong ? `${stateText(take)}. ${afterwards}` : stateText(take);
  }
  return take.state === "done" ? withNote(resultText(take), take) : stateText(take);
}

function playerStatus(take) {
  switch (take.state) {
    case "waiting":
      return "Waiting";
    case "running":
      return PHASES[take.phase] || PHASES.starting;
    case "done":
      return withNote("The speech is ready", take);
    default:
      return "";
  }
}

function expectedSamples(take) {
  if (!take || player.isComplete || take.lines.length < 2 || !player.samples) {
    return player.samples;
  }
  const made = lettersIn(take.lines.slice(0, sentenceStarts().length));
  const all = lettersIn(take.lines);
  return Math.max(player.samples, (player.samples * all) / Math.max(1, made));
}

@liquid.js@

@voice.js@

let paintRequest = null;

function requestPaint() {
  paintRequest ||= requestAnimationFrame(() => {
    paintRequest = null;
    paint();
  });
}

const PLAYER_ICONS = { Pause: PAUSE_ICON, Play: PLAY_ICON, Preparing: DROP_ICON };

function paintPlayButton() {
  const button = byId("play-button");
  const isPreparing = !player.samples && player.wantsToPlay;
  const label = isPreparing ? "Preparing" : player.isPlaying || player.wantsToPlay ? "Pause" : "Play";
  if (button.dataset.label !== label) {
    button.dataset.label = label;
    button.replaceChildren(icon(PLAYER_ICONS[label]));
    button.setAttribute("aria-label", label);
  }
}

let markedRow = "";

function markPlayedRow() {
  const wanted = `${listedTakes.length} ${player.id} ${player.isPlaying}`;
  if (wanted === markedRow) {
    return;
  }
  markedRow = wanted;
  for (const row of byId("take-list").children) {
    const button = row.querySelector(".play-button");
    const isPlaying = row.dataset.id === player.id && player.isPlaying;
    const label = isPlaying ? "Pause" : "Play";
    if (button.dataset.label !== label) {
      button.dataset.label = label;
      button.title = label;
      button.replaceChildren(icon(PLAYER_ICONS[label]));
      button.setAttribute("aria-label", `${label}: ${row.dataset.title}`);
    }
    row.classList.toggle("played", row.dataset.id === player.id);
  }
}

function paintTime(position) {
  const rate = catalog.sample_rate;
  const expected = expectedSamples(playedTake());
  const place = placeText(position / rate, player.samples / rate, expected / rate);
  const isGrowing = player.isComplete ? "" : " so far";
  const slider = byId("waveform");
  setText(byId("time"), player.samples ? `${place}${isGrowing}` : "");
  slider.setAttribute("aria-valuemax", (player.samples / rate).toFixed(1));
  slider.setAttribute("aria-valuenow", (position / rate).toFixed(1));
  slider.setAttribute("aria-valuetext", place);
  const share = position / Math.max(1, expected);
  byId("place").hidden = !player.samples;
  byId("place").style.transform = `translateX(${(share * slider.clientWidth).toFixed(1)}px)`;
}

function paintNotes(take) {
  const isDone = take.state === "done";
  const isNewest = take.id === takes[takes.length - 1]?.id;
  const canKeepSeed = isDone && isNewest && take.seed && byId("seed").value !== take.seed;
  setText(byId("player-note"), playerNote(take));
  setText(byId("player-status"), playerStatus(take));
  byId("stop-button").hidden = !isActive(take);
  byId("download").hidden = !isDone;
  byId("download").href = `/api/takes/${take.id}.wav`;
  byId("keep-seed").hidden = !canKeepSeed;
}

function paint() {
  const isShown = Boolean(player.id);
  if (byId("player").hidden === isShown) {
    byId("player").hidden = !isShown;
    placeLiquid();
  }
  byId("verse").hidden = isShown || takes.length > 0;
  if (!isShown) {
    showVoice(0, 0);
  } else {
    player.scheduleAhead();
    const take = playedTake();
    const position = player.now();
    showVoice(expectedSamples(take), position);
    paintPlayButton();
    paintTime(position);
    if (take) {
      paintNotes(take);
    }
  }
  colorSentences();
  soakSentence();
  markPlayedRow();
  if (player.isPlaying) {
    requestPaint();
  }
}

const TAKES_SHOWN_AT_FIRST = 8;
const MOST_TITLE_LETTERS = 300;
let listedTakes = "";

function textButton(label, action) {
  const button = element("button", { className: "text-button", textContent: label });
  button.addEventListener("click", action);
  return button;
}

async function removeTake(take) {
  await call("DELETE", `/api/takes/${take.id}`);
  await refresh();
}

function takeActions(take) {
  if (isActive(take)) {
    return [textButton("Stop", showingErrors((event) => stopTake(take, event.target)))];
  }
  const actions = [];
  if (take.wish.kind === "speak") {
    actions.push(textButton("Use again", () => useAgain(take)));
  }
  if (take.state === "done") {
    const href = `/api/takes/${take.id}.wav`;
    actions.push(element("a", { className: "text-button", textContent: "Download", href }));
  }
  actions.push(textButton("Remove", showingErrors(() => removeTake(take))));
  return actions;
}

const DAY_AND_TIME = { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" };
const ONLY_TIME = { hour: "numeric", minute: "2-digit" };

function madeAt(take) {
  const date = new Date(parseInt(take.id, 10));
  const isToday = date.toDateString() === new Date().toDateString();
  return isToday
    ? date.toLocaleTimeString([], ONLY_TIME)
    : date.toLocaleString([], DAY_AND_TIME);
}

function takeDetails(take) {
  if (take.state !== "done") {
    const separator = take.state === "failed" ? ": " : ". ";
    return take.note && !isActive(take)
      ? `${stateText(take)}${separator}${take.note}`
      : stateText(take);
  }
  const length = take.speech < 100 ? `${Number(take.speech).toFixed(1)} s` : clock(take.speech);
  const seed = take.seed ? `, seed ${take.seed}` : "";
  return withNote(`${madeAt(take)}, ${length}${seed}`, take);
}

const SIGNATURE = { width: 120, height: 26, step: 3, longest: 1800 };
const signatures = new Map();

async function signatureOf(take) {
  const values = [];
  await player.readNumbers(`${take.id}/shape?from=0`, undefined, (buffer) => {
    for (const value of new Uint16Array(buffer)) {
      if (value < catalog.last_peak_length) {
        values.push(value);
      }
    }
  });
  return shapeOf(values, 32768, SIGNATURE);
}

function shapeOf(values, loudest, { width, height, step }) {
  const count = Math.floor(width / step);
  const middle = height / 2;
  const size = values.length / count;
  const tops = Array.from({ length: count }, (_, i) => {
    const some = values.slice(Math.floor(i * size), Math.max(Math.floor(i * size) + 1, (i + 1) * size));
    const most = some.reduce((largest, value) => Math.max(largest, value), 0);
    return Math.max(0.7, Math.min(1, (most / loudest) * 1.25) ** 0.8 * middle);
  });
  const bars = tops.map((top, i) => {
    const x = i * step;
    return `M${x} ${(middle - top).toFixed(1)}h${step - 1}v${(2 * top).toFixed(1)}h${1 - step}z`;
  });
  const shape = icon(bars.join(""));
  shape.setAttribute("viewBox", `0 0 ${width} ${height}`);
  shape.setAttribute("preserveAspectRatio", "none");
  shape.classList.add("signature");
  return shape;
}

async function sign(take, box) {
  if (take.state !== "done" || take.speech > SIGNATURE.longest) {
    return;
  }
  if (!signatures.has(take.id)) {
    signatures.set(take.id, signatureOf(take).catch(() => null));
  }
  const shape = await signatures.get(take.id);
  if (shape) {
    box.replaceChildren(shape);
  }
}

function takeRow(take) {
  const { kind, source, text } = take.wish;
  const title = kind === "convert" ? source : text.trim().replace(/\s+/g, " ");
  const play = element("button", {
    className: "play-button",
    disabled: take.state !== "done",
  });
  play.addEventListener("click", () => {
    player.allowSound();
    if (player.id === take.id && player.isPlaying) {
      player.pause();
      requestPaint();
    } else {
      const before = play.getBoundingClientRect().top;
      selectTake(take, true);
      paint();
      scrollBy({ top: play.getBoundingClientRect().top - before, behavior: "instant" });
    }
  });
  const shortTitle = title.slice(0, MOST_TITLE_LETTERS);
  const words = element(
    "div",
    { className: "words" },
    element("div", { className: "title", textContent: shortTitle, dir: "auto" }),
    element(
      "div",
      { className: "details" },
      takeDetails(take),
      element("span", { className: "more-facts", textContent: take.state === "done" ? facts(take) : "" }),
    ),
  );
  const shape = element("div", { className: "shape" });
  sign(take, shape);
  const actions = element("div", { className: "actions" }, ...takeActions(take));
  const row = element("li", {}, play, words, shape, actions);
  row.dataset.id = take.id;
  row.dataset.title = title.slice(0, 60);
  return row;
}

function listTakes() {
  const others = takes.filter((take) => !isActive(take) || take.id !== player.id).reverse();
  const shown = showsAllTakes ? others : others.slice(0, TAKES_SHOWN_AT_FIRST);
  const listed = JSON.stringify([
    others.length,
    shown.map((take) => [take.id, take.state, takeDetails(take)]),
  ]);
  if (listed === listedTakes) {
    return;
  }
  listedTakes = listed;
  byId("earlier-heading").hidden = !others.length;
  byId("show-all").hidden = others.length === shown.length;
  byId("take-list").replaceChildren(...shown.map(takeRow));
  markedRow = "";
  markPlayedRow();
}

function selectTake(take, plays) {
  if (player.id !== take.id) {
    player.open(take.id, plays);
  } else if (plays) {
    player.play();
  }
  if (take.wish.kind === "speak") {
    showTab("speak");
    showSpokenText(take);
  }
  requestPaint();
}

function restoreSettings(wish) {
  const kind = settingsKind();
  const said = {};
  for (const { name, value } of wish.settings) {
    said[name] = value;
  }
  changedSettings[kind] = {};
  for (const [name, value] of Object.entries(said)) {
    if (value !== usualSetting(kind, name)) {
      changedSettings[kind][name] = value;
    }
  }
}

function writeText(text) {
  const input = byId("text-input");
  input.focus();
  input.select();
  if (input.value !== text && !document.execCommand("insertText", false, text)) {
    input.value = text;
  }
}

function useAgain(take) {
  const { wish } = take;
  const missing = [];
  showTextInput();
  showTab("speak");
  writeText(wish.text);
  byId("seed").value = take.seed;
  if (catalog.models.some((m) => m.id === wish.model && m.there)) {
    showModels(wish.model);
  } else {
    missing.push(`the model ${wish.model}`);
  }
  const languages = [...byId("language").options].filter((option) => !option.disabled);
  if (languages.some((option) => option.value === wish.language)) {
    byId("language").value = wish.language;
  } else if (wish.language) {
    missing.push(`the language ${wish.language}`);
  }
  chosenWay = wish.way;
  if (!wish.device || catalog.devices.some((device) => device.id === wish.device)) {
    byId("device").value = wish.device;
  } else {
    byId("device").value = "";
    missing.push("the device it was calculated by");
  }
  if (wish.voice && !allVoices().some((voice) => voice.id === wish.voice)) {
    missing.push(`the voice ${voiceName(wish.voice)}`);
    showVoices("");
  } else {
    showVoices(wish.voice);
  }
  restoreSettings(wish);
  showSettings();
  if (missing.length) {
    showError(`Not here any more: ${missing.join(", ")}. The usual is chosen instead.`);
  }
  byId("text-input").focus();
  scrollTo({ top: 0 });
}

function showTab(name) {
  tab = name;
  const speaks = name === "speak";
  for (const other of ["speak", "convert"]) {
    const isShown = other === name;
    byId(other).hidden = !isShown;
    byId(`tab-${other}`).setAttribute("aria-selected", isShown);
    byId(`tab-${other}`).tabIndex = isShown ? 0 : -1;
  }
  byId("main-dials").hidden = !speaks;
  (speaks ? byId("more-settings") : byId("reset").parentElement).insertBefore(
    byId("seed-box"),
    byId(speaks ? "more-dials" : "reset"),
  );
  byId("more-settings").hidden = !speaks;
  byId("edit-button").hidden = !speaks || byId("spoken-text").hidden;
  setText(byId("voice-label"), speaks ? "Voice" : "New voice");
  showWhatIsMissing();
  showVoices();
  describePhrase();
  placeLiquid();
  showError("");
}

const REFRESH_MS = 200;
const REFRESH_AFTER_FAILURE_MS = 2000;
const MS_WITHOUT_QUESTION = 60000;
let refreshTimer = null;
let isListStale = false;
let requestedTakeId = null;
let lastRead = 0;

async function readLatest(path) {
  lastRead += 1;
  const read = lastRead;
  const answer = await call("GET", path);
  return read === lastRead ? answer : null;
}

function refreshLater(ms) {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    try {
      await refreshProgress();
    } catch {
      refreshLater(REFRESH_AFTER_FAILURE_MS);
    }
  }, ms);
}

async function refreshProgress() {
  if (isListStale) {
    await refresh();
    return;
  }
  const now = await readLatest("/api/now");
  if (!now) {
    return;
  }
  const known = takes.filter(isActive);
  const isSame =
    now.length === known.length &&
    now.every(({ id, sentences }, i) => {
      return id === known[i].id && sentences === known[i].lines.length;
    });
  if (!isSame) {
    await refresh();
    return;
  }
  now.forEach((news, i) => Object.assign(known[i], news));
  player.loadPeaks();
  showTakes();
}

async function refresh() {
  const isPlayedKnown = Boolean(playedTake());
  isListStale = true;
  let latest;
  try {
    latest = await readLatest("/api/takes");
  } catch (error) {
    refreshLater(REFRESH_AFTER_FAILURE_MS);
    throw error;
  }
  if (!latest) {
    return;
  }
  takes = latest;
  isListStale = false;
  if (isPlayedKnown && !playedTake()) {
    leaveTake();
  }
  const requested = takeOf(requestedTakeId);
  if (requested) {
    requestedTakeId = null;
    selectTake(requested, true);
  }
  player.loadPeaks();
  showTakes();
}

function showTitle() {
  const running = takes.find((take) => take.state === "running");
  const share = running ? shareSpoken(running) : shareLoaded();
  const percent = running || isDownloading() ? `${Math.floor(100 * share)} % \u2013 ` : "";
  document.title = `${percent}Witness`;
}

function leaveTake() {
  player.close();
  showTextInput();
}

function showTakes() {
  clearTimeout(refreshTimer);
  const take = playedTake();
  if (take && ["failed", "stopped"].includes(take.state)) {
    if (shownTakeId === take.id && !hasOtherDraft(take)) {
      byId("text-input").value = take.wish.text;
    }
    leaveTake();
    if (take.state === "failed") {
      showError(take.note);
    }
  } else if (take && shownTakeId === take.id) {
    showSpokenText(take);
  }
  listTakes();
  requestPaint();
  showTitle();
  if (takes.some(isActive)) {
    refreshLater(REFRESH_MS);
  }
}

async function stopTake(take, button) {
  const isLong = take.state === "running" && take.since > MS_WITHOUT_QUESTION;
  if (isLong && !isConfirmed(button, take.id, "Really cancel? What is ready is lost")) {
    return;
  }
  await call("POST", `/api/takes/${take.id}/stop`);
  await refresh();
}

const ROOM_BELOW_PLAYER = 24;

function bringPlayerIntoView() {
  paint();
  const button = byId("play-button").getBoundingClientRect();
  const hidden = button.bottom + ROOM_BELOW_PLAYER - innerHeight;
  if (button.height && hidden > 0) {
    scrollBy({ top: hidden, behavior: calmly.matches ? "instant" : "smooth" });
  }
}

async function requestTake(path, body) {
  try {
    requestedTakeId = await call("POST", path, body);
    await refresh();
    bringPlayerIntoView();
  } catch (error) {
    if (!(error instanceof LostConnection)) {
      throw error;
    }
    lastRead += 1;
    isListStale = true;
    refreshLater(REFRESH_AFTER_FAILURE_MS);
    throw new LostConnection(
      "The connection was lost. If the request has arrived, it appears here by itself.",
    );
  }
}

function requestedSpeech(text) {
  const settings = changedSettings[settingsKind()];
  return {
    kind: "speak",
    text,
    model: model().id,
    language: hasLanguageChoice() ? byId("language").value : "",
    voice: byId("voice").value,
    seed: byId("seed").value.trim(),
    source: "",
    way: model().both ? chosenWay : "",
    device: hasOwnVoices() ? "" : byId("device").value,
    settings: Object.entries(settings).map(([name, value]) => ({ name, value })),
  };
}

async function speak() {
  const text = takeOf(shownTakeId)?.wish.text ?? byId("text-input").value;
  if (!text.trim()) {
    byId("text-input").focus();
    throw new Error("Type something first.");
  }
  player.allowSound();
  letDropFall();
  for (const name of ["model", "voice", "language"]) {
    remember(name, byId(name).value);
  }
  await requestTake("/api/takes", JSON.stringify(requestedSpeech(text)));
}

async function convert() {
  player.allowSound();
  letDropFall();
  const query = new URLSearchParams({
    name: recording.name,
    voice: byId("voice").value,
    seed: byId("seed").value.trim(),
    device: byId("device").value,
  });
  const path = `/api/conversions?${query.toString().replace(/\+/g, "%20")}`;
  await requestTake(path, recording);
}

function editText() {
  const take = takeOf(shownTakeId);
  if (take && !hasOtherDraft(take)) {
    byId("text-input").value = take.wish.text;
  }
  showTextInput();
  byId("text-input").focus();
}

function checkSize(file) {
  if (file.size > catalog.most_upload_bytes) {
    const mebibytes = catalog.most_upload_bytes / 1048576;
    throw new Error(`This recording is too large. Up to ${mebibytes} MiB are fine.`);
  }
}

async function addVoice(file) {
  if (hasOwnVoices()) {
    throw new Error(`${model().name} has only its own voices. Another model can use a recording.`);
  }
  checkSize(file);
  setText(byId("voice-note"), `Looking at ${file.name}`);
  try {
    const name = encodeURIComponent(file.name);
    const id = encodeURIComponent(model().id);
    const voice = await call("POST", `/api/voices?name=${name}&model=${id}`, file);
    catalog.voices = (await call("GET", "/api/state")).voices;
    showVoices(voice.id);
    setText(
      byId("voice-note"),
      `${voice.name} is added. The first speech with it takes a moment longer.`,
    );
  } catch (error) {
    setText(byId("voice-note"), "");
    throw error;
  }
}

async function removeVoice() {
  const button = byId("remove-voice");
  const voice = catalog.voices.find((other) => other.id === byId("voice").value);
  if (!isConfirmed(button, voice.id, `Really remove ${voice.name}?`)) {
    return;
  }
  await call("DELETE", `/api/voices?id=${encodeURIComponent(voice.id)}`);
  catalog.voices = catalog.voices.filter((other) => other !== voice);
  showVoices("");
  setText(byId("voice-note"), `${voice.name} is removed.`);
}

async function useRecording(file) {
  checkSize(file);
  recording = file;
  setText(byId("recording-name"), file.name);
  byId("drop-zone").classList.add("filled");
  setText(byId("choose-recording"), "Choose another");
  byId("convert-button").disabled = !catalog.converts;
  byId("recording-shape").hidden = true;
  placeLiquid();
  const sound = await decodeRecording([file]).catch(() => null);
  if (sound && recording === file) {
    const samples = sound.getChannelData(0).map(Math.abs);
    const loudest = samples.reduce((most, value) => Math.max(most, value), 0.05);
    const shape = shapeOf(samples, loudest, { width: 1200, height: 100, step: 5 });
    byId("recording-shape").replaceChildren(
      shape,
      element("span", { className: "time", textContent: lengthText(sound.duration) }),
    );
    byId("recording-shape").hidden = false;
  }
}

const takeDroppedFile = showingErrors((file) =>
  tab === "convert" ? useRecording(file) : addVoice(file),
);

let useChosenFile = null;

function chooseFileFor(action) {
  useChosenFile = showingErrors(action);
  byId("file-input").value = "";
  byId("file-input").click();
}

function acceptDroppedFiles() {
  let depth = 0;
  const hasFiles = (event) => [...(event.dataTransfer?.types || [])].includes("Files");
  const setDepth = (value) => {
    depth = Math.max(0, value);
    document.body.classList.toggle("dragging", depth > 0);
  };
  const onFiles = (type, action) => {
    addEventListener(type, (event) => {
      if (hasFiles(event)) {
        action(event);
      }
    });
  };
  onFiles("dragenter", () => setDepth(depth + 1));
  onFiles("dragleave", () => setDepth(depth - 1));
  onFiles("dragover", (event) => event.preventDefault());
  onFiles("drop", (event) => {
    event.preventDefault();
    setDepth(0);
    const [file] = event.dataTransfer.files;
    if (file) {
      takeDroppedFile(file);
    }
  });
}

const WAV_HEADER_BYTES = 44;

function wavOf(samples, rate) {
  const dataBytes = 2 * samples.length;
  const wav = new DataView(new ArrayBuffer(WAV_HEADER_BYTES + dataBytes));
  let at = 0;
  const putText = (text) => {
    for (const letter of text) {
      wav.setUint8(at, letter.charCodeAt(0));
      at += 1;
    }
  };
  const put16 = (value) => {
    wav.setUint16(at, value, true);
    at += 2;
  };
  const put32 = (value) => {
    wav.setUint32(at, value, true);
    at += 4;
  };
  const formatBytes = 16;
  const pcm = 1;
  const channels = 1;
  const bytesPerSample = 2;
  putText("RIFF");
  put32(WAV_HEADER_BYTES - 8 + dataBytes);
  putText("WAVEfmt ");
  put32(formatBytes);
  put16(pcm);
  put16(channels);
  put32(rate);
  put32(bytesPerSample * rate);
  put16(bytesPerSample);
  put16(8 * bytesPerSample);
  putText("data");
  put32(dataBytes);
  for (const sample of samples) {
    const value = Math.max(-32768, Math.min(32767, Math.round(sample * 32768)));
    wav.setInt16(at, value, true);
    at += bytesPerSample;
  }
  return wav;
}

function recordingName(date) {
  const day = [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())];
  const time = [twoDigits(date.getHours()), twoDigits(date.getMinutes())];
  return `Recording ${day.join("-")} ${time.join(".")}.wav`;
}

async function decodeRecording(parts) {
  const context = new AudioContext();
  try {
    return await context.decodeAudioData(await new Blob(parts).arrayBuffer());
  } finally {
    await context.close();
  }
}

async function openMicrophone() {
  const asItIs = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: asItIs });
  } catch {
    throw new Error(
      "The browser gives no microphone to this page. It asks for it once, " +
        "and its settings can change the answer.",
    );
  }
}

const microphone = { isTaken: false, finish: null };

function recordUntilFinished(stream, button) {
  return new Promise((resolve, reject) => {
    const recorder = new MediaRecorder(stream);
    const parts = [];
    const startedAt = Date.now();
    const showSeconds = () => {
      const seconds = Math.round((Date.now() - startedAt) / 1000);
      setText(button, `Finish the recording, ${seconds} s`);
    };
    let timer = null;
    recorder.ondataavailable = (event) => parts.push(event.data);
    recorder.onerror = () => {
      clearInterval(timer);
      reject(new Error("The browser has stopped the recording."));
    };
    recorder.onstop = () => {
      clearInterval(timer);
      resolve(parts);
    };
    recorder.start();
    microphone.finish = () => recorder.stop();
    timer = setInterval(showSeconds, 250);
    showSeconds();
  });
}

async function record(button, useFile) {
  if (microphone.isTaken) {
    microphone.finish?.();
    return;
  }
  const label = button.textContent;
  let stream = null;
  let parts;
  microphone.isTaken = true;
  try {
    stream = await openMicrophone();
    parts = await recordUntilFinished(stream, button);
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    microphone.isTaken = false;
    microphone.finish = null;
    setText(button, label);
  }
  const sound = await decodeRecording(parts);
  const wav = wavOf(sound.getChannelData(0), sound.sampleRate);
  await useFile(new File([wav], recordingName(new Date())));
}

function seekToPointer(event) {
  const box = byId("waveform").getBoundingClientRect();
  const share = (event.clientX - box.left) / box.width;
  player.seek(share * expectedSamples(playedTake()));
  touchLiquid(event.clientX);
}

const isPlayKey = (event) => event.key === " " || event.key === "Enter";

function onWaveformKey(event) {
  const step = 2 * catalog.sample_rate;
  const targets = {
    ArrowLeft: player.now() - step,
    ArrowRight: player.now() + step,
    Home: 0,
    End: player.samples,
  };
  if (event.key in targets) {
    event.preventDefault();
    player.seek(targets[event.key]);
  } else if (isPlayKey(event)) {
    event.preventDefault();
    player.toggle();
  }
}

function onSpokenTextKey(event) {
  const starts = sentenceStarts();
  const position = player.now();
  const current = sentenceAt(position);
  const isPastItsBeginning = position - starts[current] > catalog.sample_rate;
  if (event.key === "ArrowDown") {
    event.preventDefault();
    if (current + 1 < starts.length) {
      player.seek(starts[current + 1]);
    }
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    player.seek(starts[Math.max(0, isPastItsBeginning ? current : current - 1)]);
  } else if (isPlayKey(event)) {
    event.preventDefault();
    player.toggle();
  }
}

function keepSeed() {
  byId("seed").value = playedTake().seed;
  describeSettings();
  requestPaint();
}

function chooseWay(way) {
  if (chosenWay !== way) {
    chosenWay = way;
    remember("way", way);
    describeSettings();
  }
}

function resetSettings() {
  changedSettings[settingsKind()] = {};
  byId("seed").value = "";
  showSettings();
}

const SOUNDS = [
  "clear throat",
  "sigh",
  "shush",
  "cough",
  "groan",
  "sniff",
  "gasp",
  "chuckle",
  "laugh",
];

function soundButton(sound) {
  const button = element("button", { type: "button", textContent: sound });
  button.addEventListener("click", () => {
    byId("panel-sounds").hidePopover();
    const input = byId("text-input");
    input.focus();
    input.setRangeText(`[${sound}]`, input.selectionStart, input.selectionEnd, "end");
  });
  return button;
}

function listenToTabs() {
  for (const [name, other] of [
    ["speak", "convert"],
    ["convert", "speak"],
  ]) {
    byId(`tab-${name}`).addEventListener("click", () => showTab(name));
    byId(`tab-${name}`).addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        showTab(other);
        byId(`tab-${other}`).focus();
      }
    });
  }
}

function listenToSettings() {
  byId("voice").addEventListener("change", () => {
    showVoices(byId("voice").value);
    setText(byId("voice-note"), "");
  });
  byId("model").addEventListener("change", showModel);
  byId("device").addEventListener("change", () => remember("device", byId("device").value));
  byId("language").addEventListener("change", describeSettings);
  for (const way of ["exact", "fast"]) {
    byId(way).addEventListener("click", () => chooseWay(way));
    byId(way).addEventListener("change", () => chooseWay(way));
  }
  byId("seed").addEventListener("input", describeSettings);
  byId("settings").addEventListener("submit", (event) => event.preventDefault());
  byId("reset").addEventListener("click", resetSettings);
  byId("download-button").addEventListener("click", showingErrors(startDownload));
  byId("stop-download").addEventListener(
    "click",
    showingErrors(() => call("POST", "/api/download/stop")),
  );
  byId("use-other").addEventListener("click", () => {
    showModels(catalog.models.find((m) => m.there).id);
  });
  byId("use-v3").addEventListener("click", () => showModels("multilingual-v3"));
  document.querySelectorAll(".panel").forEach(listenToPanel);
}

async function startDownload() {
  const { id, loads } = missingFiles();
  await call("POST", `/api/download?model=${encodeURIComponent(id)}`);
  const bytes = loads?.bytes ?? 0;
  download = { model: id, state: "running", loaded: bytes - (loads?.left ?? 0), bytes, note: "" };
  showWhatIsMissing();
  await followDownload();
}

function followDownloadLater(ms) {
  clearTimeout(downloadTimer);
  downloadTimer = setTimeout(followDownload, ms);
}

async function followDownload() {
  const wasMissing = Boolean(missingFiles());
  let isOver = false;
  try {
    const news = await call("GET", "/api/download");
    isOver = isDownloading() && news.state !== "running";
    if (isOver) {
      await lookForNewModels();
    }
    download = news;
  } catch {
    followDownloadLater(REFRESH_AFTER_FAILURE_MS);
    return;
  }
  if (isDownloading()) {
    arrivals.push({ at: performance.now(), loaded: download.loaded });
    arrivals = arrivals.filter(({ at }) => at > performance.now() - RATE_OVER_MS);
    showWhatIsMissing();
    followDownloadLater(DOWNLOAD_MS);
  } else if (isOver) {
    arrivals = [];
    showWhatIsMissing();
    showError(download.note);
    if (tab === "speak" && wasMissing && !missingFiles()) {
      setText(byId("player-status"), "Ready to speak");
      letDropFall();
    }
  }
  showTitle();
}

const PANEL_GAP = 14;
const PANEL_EDGE = 32;

function placePanel(panel) {
  const opener = document.querySelector(`[popovertarget="${panel.id}"]`);
  const edge = innerWidth < 600 ? PANEL_GAP : PANEL_EDGE;
  const settings = byId("settings").getBoundingClientRect();
  const at = opener.getClientRects()[0] ?? settings;
  panel.style.maxHeight = `${innerHeight - 2 * edge}px`;
  const { width, height } = panel.getBoundingClientRect();
  const room = document.documentElement.clientWidth;
  const above = settings.top - height - PANEL_GAP;
  const fitsAbove = above >= edge;
  const left = fitsAbove ? Math.min(at.left - 28, room - width - edge) : (room - width) / 2;
  panel.style.left = `${Math.max(edge, left)}px`;
  panel.style.top = `${fitsAbove ? above : (innerHeight - height) / 2}px`;
}

function placeOpenPanel() {
  const panel = document.querySelector(".panel:popover-open");
  if (panel) {
    placePanel(panel);
  }
}

const panelSizes = new ResizeObserver(placeOpenPanel);

function listenToPanel(panel) {
  const opener = document.querySelector(`[popovertarget="${panel.id}"]`);
  opener.setAttribute("aria-haspopup", "dialog");
  panelSizes.observe(panel);
  panel.addEventListener("toggle", (event) => {
    const isOpen = event.newState === "open";
    opener.setAttribute("aria-expanded", isOpen);
    if (isOpen) {
      placePanel(panel);
      const body = panel.querySelector(".panel-body");
      const first = body.querySelector("input:checked, input[type=range]") ?? body.querySelector("button, input");
      first?.focus({ preventScroll: true });
    }
  });
}

const AIM_REACH = 4;

function showAim(event) {
  const box = byId("waveform").getBoundingClientRect();
  const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
  const expected = expectedSamples(playedTake());
  const place = Math.min(player.samples, share * expected);
  const x = share * box.width;
  const middle = Math.floor(share * bars.heights.length);
  const near = bars.heights.slice(Math.max(0, middle - AIM_REACH), middle + AIM_REACH + 1);
  const rise = byId("pool").getBoundingClientRect().top - primaryButton().getBoundingClientRect().bottom;
  const aim = byId("aim");
  aim.hidden = !player.samples;
  setText(
    aim.firstElementChild,
    lengthText(place / catalog.sample_rate, expected / catalog.sample_rate),
  );
  aim.style.transform = `translateX(${x.toFixed(1)}px)`;
  aim.style.height = `${Math.round(Math.min(rise - 16, Math.max(24, rise * Math.max(0, ...near)) + 10))}px`;
}

function listenToPlayer() {
  const waveform = byId("waveform");
  byId("play-button").addEventListener("click", () => player.toggle());
  waveform.addEventListener("pointerdown", (event) => {
    waveform.setPointerCapture(event.pointerId);
    seekToPointer(event);
  });
  waveform.addEventListener("pointerleave", () => {
    byId("aim").hidden = true;
  });
  waveform.addEventListener("pointermove", (event) => {
    showAim(event);
    if (event.buttons) {
      seekToPointer(event);
    }
  });
  waveform.addEventListener("keydown", onWaveformKey);
  for (const type of ["wheel", "touchmove", "pointerdown"]) {
    byId("spoken-text").addEventListener(
      type,
      () => {
        readerScrolledAt = performance.now();
      },
      { passive: true },
    );
  }
  byId("spoken-text").addEventListener("keydown", onSpokenTextKey);
  byId("keep-seed").addEventListener("click", keepSeed);
  byId("stop-button").addEventListener(
    "click",
    showingErrors(() => stopTake(playedTake(), byId("stop-button"))),
  );
}

function listenToRecordings() {
  byId("add-voice").addEventListener("click", () => chooseFileFor(addVoice));
  byId("choose-recording").addEventListener("click", () => chooseFileFor(useRecording));
  byId("remove-voice").addEventListener("click", showingErrors(removeVoice));
  byId("file-input").addEventListener("change", () => {
    const [file] = byId("file-input").files;
    if (file) {
      useChosenFile(file);
    }
  });
  for (const [id, useFile] of [
    ["record-voice", addVoice],
    ["record-recording", useRecording],
  ]) {
    byId(id).addEventListener(
      "click",
      showingErrors(() => record(byId(id), useFile)),
    );
  }
  acceptDroppedFiles();
}

function listenToTextAndList() {
  byId("speak-button").addEventListener("click", showingErrors(speak));
  byId("convert-button").addEventListener("click", showingErrors(convert));
  byId("edit-button").addEventListener("click", editText);
  byId("text-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      byId("speak-button").click();
    }
  });
  byId("text-input").addEventListener("input", fitText);
  byId("sounds").append(...SOUNDS.map(soundButton));
  byId("show-all").addEventListener("click", () => {
    showsAllTakes = true;
    listTakes();
  });
}

const SCHEDULE_IN_BACKGROUND_MS = 500;

const MOON = "M8 1.6A8.5 8.5 0 1 0 18.4 12 7 7 0 0 1 8 1.6z";
const SUN =
  "M10 5.6a4.4 4.4 0 1 0 0 8.800 4.400 4.400 0 0 0 0-8.800zM9 .8h2v3H9zM9 16.200h2v3H9z" +
  "M.8 9h3v2h-3zM16.200 9h3v2h-3zM2.800 4.200l1.400-1.400 2.100 2.100-1.400 1.400z" +
  "M13.700 15.100l1.400-1.400 2.100 2.100-1.400 1.400zM4.200 17.200l-1.400-1.400 2.100-2.100 1.400 1.400z" +
  "M15.100 6.300l-1.400-1.400 2.100-2.100 1.400 1.400z";

const isDark = () => (remembered("light") || (nightOutside.matches ? "dark" : "light")) === "dark";

function showLight() {
  document.documentElement.style.colorScheme = isDark() ? "dark" : "light";
  byId("lamp").replaceChildren(icon(isDark() ? SUN : MOON));
  const label = isDark() ? "Switch to light mode" : "Switch to dark mode";
  byId("lamp").setAttribute("aria-label", label);
  byId("lamp").title = label;
  placeLiquid();
}

const TIDE = { ms: 700, points: 32, steps: 12, crest: 0.022, height: 0.016 };

function tideKeyframes(rises, keepsBelow, ahead) {
  const shore = Math.min(1, Math.max(0.3, byId("pool").getBoundingClientRect().top / innerHeight));
  const percent = (share) => `${(100 * share).toFixed(2)}%`;
  return Array.from({ length: TIDE.steps + 1 }, (_, step) => {
    const passed = step / TIDE.steps;
    const eased = passed * passed * (3 - 2 * passed);
    const height = shore - (rises ? eased : 1 - eased) * (shore + 0.06);
    const swing = Math.sin(Math.PI * passed);
    const edge = Array.from({ length: TIDE.points + 1 }, (_unused, point) => {
      const x = point / TIDE.points;
      const wave = Math.sin(7 * x + 5 * passed) + 0.6 * Math.sin(15 * x - 8 * passed + ahead * 40);
      return `${percent(x)} ${percent(height + swing * (TIDE.height * wave - ahead))}`;
    });
    const far = keepsBelow ? "105%" : "-15%";
    return { clipPath: `polygon(${edge.join(",")},100% ${far},0% ${far})` };
  });
}

async function switchLight() {
  const wanted = isDark() ? "light" : "dark";
  const rises = wanted === "dark";
  remember("light", wanted === (nightOutside.matches ? "dark" : "light") ? "" : wanted);
  if (!document.startViewTransition || calmly.matches) {
    showLight();
    return;
  }
  const transition = document.startViewTransition(showLight);
  await transition.ready;
  const move = (name, frames) =>
    document.documentElement.animate(frames, {
      duration: TIDE.ms,
      fill: "both",
      pseudoElement: `::view-transition-${name}(root)`,
    });
  move("new", tideKeyframes(rises, rises, rises ? 0 : TIDE.crest));
  move("old", tideKeyframes(rises, !rises, rises ? TIDE.crest : 0));
}

function listenToWindow() {
  byId("lamp").addEventListener("click", switchLight);
  nightOutside.addEventListener("change", showLight);
  addEventListener("resize", () => {
    placeOpenPanel();
    fitText();
    placeLiquid();
    requestPaint();
  });
  addEventListener("focus", () => {
    isListStale = true;
    refreshLater(0);
    if (!isDownloading() && (!model().there || !catalog.converts)) {
      lookForNewModels().catch(() => {});
      followDownload();
    }
  });
  setInterval(() => player.scheduleAhead(), SCHEDULE_IN_BACKGROUND_MS);
}

function showDevices() {
  const automatic = { id: "", name: `The program chooses: ${catalog.takes_itself}` };
  fillSelect(byId("device"), [automatic, ...catalog.devices], remembered("device"));
}

async function lookForNewModels() {
  const hadModels = catalog.models.some((m) => m.there);
  const latest = await call("GET", "/api/state");
  const isFirst = !hadModels && latest.models.some((m) => m.there);
  if (JSON.stringify(latest) === JSON.stringify(catalog)) {
    return;
  }
  catalog = latest;
  showModels(isFirst ? "" : byId("model").value);
  showHints();
  byId("convert-button").disabled = !recording || !catalog.converts;
  placeLiquid();
}

function showHints() {
  const key = /Mac/.test(navigator.platform) ? "⌘" : "Ctrl";
  setText(byId("speak-hint"), `${key} Enter to speak`);
  byId("footnote").replaceChildren(
    element("p", { textContent: "Recordings stay on this computer." }),
    element(
      "details",
      {},
      element("summary", { textContent: "Where, and for how long" }),
      element("p", {}, "They are in ", element("code", { textContent: catalog.folder }), "."),
      element("p", { textContent: "Above 1 GB, the oldest are removed." }),
      element("p", {
        textContent:
          "Each one carries the inaudible watermark of Resemble AI, " +
          "which marks sound as made by a machine. Speech of Phonon has none.",
      }),
    ),
  );
}

async function start() {
  catalog = await call("GET", "/api/state");
  const way = remembered("way");
  chosenWay = ["exact", "fast"].includes(way) ? way : "";
  const lastModel = catalog.models.find((m) => m.id === remembered("model") && m.there);
  showDevices();
  showVoices(remembered("voice"));
  showModels(lastModel?.id);
  showHints();
  listenToTabs();
  listenToSettings();
  listenToPlayer();
  listenToRecordings();
  listenToTextAndList();
  listenToWindow();
  startLiquid();
  showLight();
  fitText();
  await refresh();
  await followDownload();
  const active = takes.find(isActive);
  if (active) {
    selectTake(active, false);
  } else {
    byId("text-input").focus();
  }
}

showingErrors(start)();
