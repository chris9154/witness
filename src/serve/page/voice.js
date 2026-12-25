const PEAK_SPACING = 17;
const ROOM_ABOVE_BUTTON = 28;
const LEAST_ROOM_ABOVE = 130;
const GRAVITY = 6500;
const DROP_RADIUS = 17;
const GATHER_SECONDS = 0.13;
const FLATTEN_SECONDS = 0.06;
const RIPPLE_SPEED = 2400;
const LANDING = [
  { after: 0, z: 40, radius: 26, force: -5 },
  { after: 0.1, z: 40, radius: 20, force: 5.5 },
  { after: 0.27, z: 40, radius: 26, force: -2.2 },
  { after: 0.42, z: 40, radius: 24, force: 1.4 },
];
const calmly = matchMedia("(prefers-reduced-motion: reduce)");
const nightOutside = matchMedia("(prefers-color-scheme: dark)");
const bars = { key: "", heights: [] };
const voice = { heights: [], speeds: [], waits: [], isMoving: false };
const drop = { y: 0, speed: 0, age: 0, landed: 0, isFalling: false };
let waves = [];
const press = { size: 1, speed: 0, wanted: 1 };
let liquid = null;

const PRIMARY = ["speak-button", "convert-button", "download-button", "filling"];
const FILLS_PER_SECOND = 3;
const MOST_FULL = 0.999;
const primaryButton = () => PRIMARY.map(byId).find((button) => !button.hidden);

function startLiquid() {
  try {
    liquid = makeLiquid(byId("liquid"));
  } catch (error) {
    console.warn(error);
  }
  if (!liquid) {
    dryUp();
    return;
  }
  byId("liquid").addEventListener("webglcontextlost", dryUp);
  liquid.beforeFrame = moveLiquid;
  const layout = new ResizeObserver(placeLiquid);
  for (const box of ["pool", "settings", ...PRIMARY].map(byId)) {
    layout.observe(box);
  }
  listenToTouches();
  placeLiquid();
  if (!calmly.matches) {
    liquid.hit(liquid.view.width * 0.3, 150, 22, -5);
  }
}

function dryUp() {
  if (liquid) {
    liquid.beforeFrame = null;
    liquid.button.full = 1;
  }
  liquid = null;
  document.documentElement.classList.add("dry");
  bars.key = "";
  requestPaint();
}

function placeLiquid() {
  if (!liquid) {
    return;
  }
  const pool = byId("pool").getBoundingClientRect();
  const button = primaryButton().getBoundingClientRect();
  const above = Math.round(Math.max(LEAST_ROOM_ABOVE, pool.top - button.top + ROOM_ABOVE_BUTTON));
  const height = above + Math.round(Math.min(DEEPEST, pool.height));
  const canvas = byId("liquid");
  const slider = byId("player").hidden ? button : byId("waveform").getBoundingClientRect();
  canvas.style.top = `${-above}px`;
  canvas.style.height = `${height}px`;
  const isResized = canvas.dataset.size !== `${pool.width} ${height} ${above}`;
  canvas.dataset.size = `${pool.width} ${height} ${above}`;
  liquid.resize(Math.round(pool.width), height, above);
  liquid.look.left = slider.left;
  liquid.look.night = isDark() ? 1 : 0;
  liquid.look.rise = pool.top - button.bottom + 2;
  liquid.button.isShown = !primaryButton().disabled;
  if (byId("filling").hidden) {
    liquid.button.full = 1;
  } else if (liquid.button.full === 1) {
    liquid.button.full = 0;
  }
  liquid.button.rect = [
    button.left + button.width / 2,
    button.top + button.height / 2 - pool.top + above,
    button.width / 2,
    button.height / 2,
  ];
  if (isResized) {
    liquid.drawNow();
  }
  liquid.wake();
}

const PEAKS_JUDGED_BY_THE_LOUDEST = 4;

function loudnessBetween(from, to) {
  const size = catalog.samples_per_peak;
  const first = Math.floor(from / size);
  const last = Math.max(first, Math.floor((to - 1) / size));
  let loudest = 0;
  let sum = 0;
  for (let peak = first; peak <= last; peak += 1) {
    loudest = Math.max(loudest, player.peaks[peak]);
    sum += player.peaks[peak];
  }
  const count = last - first + 1;
  const evenness = Math.max(0, 1 - PEAKS_JUDGED_BY_THE_LOUDEST / count);
  return loudest * (1 - evenness) + 1.5 * (sum / count) * evenness;
}

function barHeights(count, length) {
  const key = [player.id, player.samples, count, length].join();
  if (key !== bars.key) {
    bars.key = key;
    bars.heights = Array.from({ length: count }, (_, i) => {
      const from = (i / count) * length;
      const to = Math.min(((i + 1) / count) * length, player.samples);
      const loudness = from < player.samples ? loudnessBetween(from, to) / 32768 : 0;
      return Math.min(1, loudness * 1.25) ** 0.8;
    });
  }
  return bars.heights;
}

function showVoice(length, position) {
  const width = byId("waveform").clientWidth;
  const count = player.id && length ? Math.floor(width / PEAK_SPACING) : 0;
  if (!liquid) {
    drawBars(count, length, position);
    return;
  }
  const take = playedTake();
  const share = (samples) => (length ? (samples / length) * width : 0);
  if (count) {
    barHeights(count, length);
    liquid.look.width = width;
    liquid.look.heard = liquid.look.left + share(position);
    liquid.look.front = liquid.look.left + share(player.samples);
  } else if (bars.key) {
    bars.key = "";
    bars.heights = bars.heights.map(() => 0);
  }
  liquid.look.making = Number(Boolean(take && isActive(take) && !player.isComplete));
  liquid.wake();
}

function drawBars(count, length, position) {
  const canvas = byId("waveform");
  const ratio = devicePixelRatio || 1;
  const { clientWidth: width, clientHeight: height } = canvas;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  if (!count) {
    return;
  }
  const style = getComputedStyle(document.documentElement);
  const drawing = canvas.getContext("2d");
  const shore = byId("pool").getBoundingClientRect().top - canvas.getBoundingClientRect().top;
  drawing.scale(ratio, ratio);
  barHeights(count, length).forEach((loudness, i) => {
    const isHeard = (i / count) * length < position;
    drawing.fillStyle = style.getPropertyValue(isHeard ? "--fresh" : "--dried");
    drawing.beginPath();
    drawing.roundRect(i * PEAK_SPACING + 2, shore - loudness * shore, PEAK_SPACING - 4, loudness * shore + 8, 4);
    drawing.fill();
  });
}

function moveVoice(seconds, passed) {
  const wanted = bars.heights;
  const count = wanted.length;
  while (voice.heights.length < count) {
    voice.heights.push(0);
    voice.speeds.push(0);
    voice.waits.push(-1);
  }
  voice.waits.length = count;
  voice.heights.length = count;
  voice.speeds.length = count;
  const { left, width, heard } = liquid.look;
  let isMoving = false;
  for (let i = 0; i < count; i += 1) {
    if (calmly.matches) {
      voice.heights[i] = wanted[i];
      continue;
    }
    if (wanted[i] && !voice.heights[i] && voice.waits[i] < 0) {
      const from = drop.age ? liquid.button.rect[0] : liquid.look.heard;
      voice.waits[i] = Math.abs(left + ((i + 0.5) / count) * width - from) / RIPPLE_SPEED;
    }
    if (voice.waits[i] > 0) {
      voice.waits[i] = Math.max(0, voice.waits[i] - passed);
      isMoving = true;
      continue;
    }
    voice.waits[i] = wanted[i] ? 0 : -1;
    voice.speeds[i] += ((wanted[i] - voice.heights[i]) * 170 - voice.speeds[i] * 15) * passed;
    voice.heights[i] = Math.max(0, voice.heights[i] + voice.speeds[i] * passed);
    isMoving ||= Math.abs(voice.speeds[i]) > 0.002 || Math.abs(wanted[i] - voice.heights[i]) > 0.002;
  }
  const isLive = player.isPlaying && !calmly.matches && count > 0;
  const place = ((heard - left) / Math.max(1, width)) * count;
  const shown = Float32Array.from(voice.heights);
  if (isLive) {
    for (let i = Math.max(0, Math.floor(place) - 4); i < Math.min(count, place + 4); i += 1) {
      const nearness = Math.exp(-(((i + 0.5 - place) / 1.6) ** 2));
      shown[i] *= 1 + nearness * (0.16 + 0.1 * Math.sin(seconds * 44 + i * 2));
    }
    const loudness = voice.heights[Math.min(count - 1, Math.floor(place))] ?? 0;
    liquid.hit(heard, 74, 14, 55 * passed * loudness * Math.sin(seconds * 29));
  }
  const spoken = isLive ? voice.heights[Math.min(count - 1, Math.floor(place))] ?? 0 : 0;
  liquid.look.live += (spoken - liquid.look.live) * Math.min(1, passed * (spoken > liquid.look.live ? 16 : 5));
  isMoving ||= liquid.look.live > 0.01;
  liquid.show(shown);
  if (!count && !isMoving) {
    bars.heights = [];
  }
  return isMoving || isLive;
}

function dropBall(passed) {
  const { button, view } = liquid;
  const [x, middle, , half] = button.rect;
  const edge = middle + half;
  const surface = view.shore + 15;
  drop.age += passed;
  if (drop.age < GATHER_SECONDS) {
    const share = drop.age / GATHER_SECONDS;
    drop.y = edge - 13 + 20 * share * share;
    return [x, drop.y, DROP_RADIUS * (0.45 + 0.55 * share), 1 + 0.12 * share];
  }
  if (drop.y < surface) {
    drop.speed += GRAVITY * passed;
    drop.y += drop.speed * passed;
    if (drop.y < surface) {
      return [x, drop.y, DROP_RADIUS, 1.12 + Math.min(0.42, drop.speed / 3400)];
    }
    drop.landed = 0;
    waves.push(...LANDING.map((wave) => ({ ...wave, x })));
  }
  drop.landed += passed;
  drop.isFalling = drop.landed < FLATTEN_SECONDS;
  const flat = Math.min(1, drop.landed / FLATTEN_SECONDS);
  return drop.isFalling
    ? [x, surface + 5 * flat, DROP_RADIUS * (1 - 0.45 * flat), 1 - 0.62 * flat]
    : [0, 0, 0, 1];
}

function moveDrop(passed) {
  const { button } = liquid;
  press.speed += ((press.wanted - press.size) * 420 - press.speed * 21) * passed;
  press.size += press.speed * passed;
  button.swell = press.size;
  button.ball = drop.isFalling ? dropBall(passed) : [0, 0, 0, 1];
  for (const wave of waves) {
    wave.after -= passed;
    if (wave.after <= 0) {
      liquid.hit(wave.x, wave.z, wave.radius, wave.force);
    }
  }
  waves = waves.filter((wave) => wave.after > 0);
  const isResting = Math.abs(press.speed) < 0.002 && Math.abs(press.wanted - press.size) < 0.002;
  return drop.isFalling || waves.length > 0 || !isResting;
}

function moveFilling(passed) {
  const { button } = liquid;
  if (byId("filling").hidden) {
    return false;
  }
  const missing = shareLoaded() - button.full;
  button.full += missing * (calmly.matches ? 1 : Math.min(1, passed * FILLS_PER_SECOND));
  button.full = Math.min(button.full, MOST_FULL);
  showFull(button.full);
  return Math.abs(missing) > 0.002 && button.full < MOST_FULL;
}

function moveLiquid(seconds, passed) {
  const isDropMoving = moveDrop(passed);
  const isFilling = moveFilling(passed);
  return moveVoice(seconds, passed) || isDropMoving || isFilling;
}

function letDropFall() {
  if (!liquid || calmly.matches) {
    return;
  }
  placeLiquid();
  Object.assign(drop, { age: 0, speed: 90, landed: 0, isFalling: true });
  liquid.wake();
}

function touchLiquid(x) {
  if (liquid && !calmly.matches) {
    liquid.hit(x, 80, 12, -5);
  }
}

function listenToTouches() {
  for (const id of ["speak-button", "convert-button"]) {
    const sizes = { pointerenter: 1.035, pointerleave: 1, pointerdown: 0.95, pointerup: 1.035 };
    for (const [type, size] of Object.entries(sizes)) {
      byId(id).addEventListener(type, () => {
        press.wanted = calmly.matches ? 1 : size;
        liquid?.wake();
      });
    }
  }
  byId("pool").addEventListener("pointermove", (event) => {
    const down = event.clientY - byId("pool").getBoundingClientRect().top;
    const moved = Math.hypot(event.movementX, event.movementY);
    if (liquid && !calmly.matches && down > 0 && down < DEEPEST * 0.8 && moved > 1) {
      liquid.hit(event.clientX, down / 0.42, 9, -Math.min(1.6, moved * 0.09));
    }
  });
}
