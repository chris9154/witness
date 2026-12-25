const FULL = `#version 300 es
in vec2 p; out vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const WAVES = `#version 300 es
precision highp float;
uniform sampler2D field; uniform vec2 cell; uniform vec4 hits[8]; uniform float speed, fade;
in vec2 uv; out vec4 next;
float at(vec2 d) { return texture(field, uv + d * cell).r; }
void main() {
  vec2 now = texture(field, uv).rg;
  float around = at(vec2(1, 0)) + at(vec2(-1, 0)) + at(vec2(0, 1)) + at(vec2(0, -1));
  float corners = at(vec2(1, 1)) + at(vec2(-1, 1)) + at(vec2(1, -1)) + at(vec2(-1, -1));
  float pull = (around * 4. + corners - 20. * now.r) / 6.;
  float v = (now.g + speed * pull) * fade;
  vec2 place = uv / cell;
  for (int i = 0; i < 8; i++) {
    vec2 d = (place - hits[i].xy) / hits[i].z;
    v += hits[i].w * (1. - dot(d, d)) * exp(-dot(d, d));
  }
  float sides = smoothstep(0., .04, uv.x) * smoothstep(1., .96, uv.x) * smoothstep(1., .86, uv.y);
  v *= mix(.90, 1., sides);
  next = vec4(clamp((now.r + v) * mix(.97, 1., sides), -60., 60.), v, 0., 1.);
}`;

const HEIGHT = `#version 300 es
precision highp float;
uniform sampler2D field, voice; uniform vec2 world; uniform float ridge, spacing, count, left, width, rise;
in vec2 uv; out vec4 height;
float loud(float i) { return i < 0. || i >= count ? 0. : texelFetch(voice, ivec2(int(i), 0), 0).r; }
float chance(float i) { return fract(sin(i * 12.9898 + 4.1414) * 43758.5453); }
void main() {
  vec2 q = uv * world;
  float x = (q.x - left) / spacing - .5, i = floor(x + .5), sum = 0.;
  for (float k = -4.; k <= 4.; k++) {
    float j = i + k, a = loud(j);
    vec2 d = vec2((x - j - (chance(j) - .5) * .5) * spacing, q.y - ridge - (chance(j + 91.) - .5) * 30.);
    float s = spacing * (.25 + .15 * chance(j + 37.)) + 2.2 * a, far = dot(d, d * vec2(1., .55)) / (s * s);
    float one = a * (.75 * exp(-.5 * far) + .25 * exp(-.075 * far));
    sum += one * one * one * one;
  }
  float h = sqrt(sqrt(sum));
  float rest = 2.1 + sin(q.x * .0061 + 1.3) + .6 * sin(q.x * .0147 + 4.) + .35 * sin(q.x * .033 + 2.);
  float swell = sin(q.x * .0052 + q.y * .021 + 1.) + .7 * sin(q.x * -.0083 + q.y * .034);
  float wave = texture(field, uv).r;
  wave = mix(max(wave, 0.), wave, smoothstep(8., 40., q.y));
  height = vec4(wave + rise * h + rest * 1.15 * exp(-q.y / 34.) + swell * .9 * smoothstep(20., 160., q.y), h, 0., 1.);
}`;

const LIGHT = `
uniform vec3 paper; uniform float night;
float soft(float a, float b, float x) { return smoothstep(a, b, x); }
vec3 studio(vec3 r, float near) {
  float behind = soft(.10, -.35, r.z);
  float wall = behind * soft(-.04, .04, r.y) * soft(1.0, .30, r.y) * 1.25;
  float box = soft(.10, .16, r.y) * soft(.985, .90, r.y) * soft(-.92, -.72, r.x) * soft(-.12, -.26, r.x) * soft(-.35, .10, r.z);
  float strip = soft(.38, .44, r.x) * soft(.62, .56, r.x) * soft(.15, .30, r.y) * soft(-.3, .1, r.z);
  vec3 day = paper * vec3(1., .62, .62) * wall * near + vec3(1., .96, .95) * (box * 1.5 + strip * .8);
  vec3 dark = vec3(.75, .07, .10) * wall * near * .5 + vec3(1., .78, .74) * (box * 1.2 + strip * .7);
  return mix(day, dark, night);
}
float mirror(float c) { return .045 + .955 * pow(1. - clamp(c, 0., 1.), 5.); }
vec3 body(vec3 n, float thin, float fresh) {
  vec3 deep = vec3(.300, .0030, .0110), lit = vec3(.47, .005, .018), live = vec3(.95, .016, .036);
  vec3 c = mix(deep, lit, thin);
  c = mix(c, live, fresh);
  float lamp = max(dot(n, normalize(vec3(-.50, .62, .60))), 0.), back = max(dot(n, normalize(vec3(.55, .35, -.75))), 0.);
  return c * (.42 + .80 * lamp + .35 * back);
}
vec3 shown(vec3 c) { c = c * (1. + c * .10) / (1. + c * .24); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }`;

const SURFACE_AT = `#version 300 es
precision highp float;
in vec2 p; uniform sampler2D height; uniform vec2 size, world; uniform float shore; out vec2 uv;
const float LOW = .42, UP = .9075;
void main() {
  uv = vec2(p.x, p.y);
  float h = texture(height, uv).r;
  vec2 at = vec2(uv.x * world.x, shore + uv.y * world.y * LOW - h * UP);
  gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 0., 1.);
}`;

const SURFACE = `#version 300 es
precision highp float;
in vec2 uv; uniform sampler2D height; uniform vec2 world; uniform vec3 bottom; uniform float shown_depth, rise, heard, front, making, clock, ridge; uniform vec4 button; out vec4 color;
${LIGHT}
void main() {
  vec2 cell = 1. / vec2(textureSize(height, 0)), step_ = world * cell;
  float l = texture(height, uv - vec2(cell.x, 0)).r, r = texture(height, uv + vec2(cell.x, 0)).r;
  float b = texture(height, uv - vec2(0, cell.y)).r, f = texture(height, uv + vec2(0, cell.y)).r;
  vec2 here = texture(height, uv).rg;
  vec3 n = normalize(vec3((l - r) / (2. * step_.x), 1., (b - f) / (2. * step_.y)));
  vec3 v = vec3(0., .42, .9075);
  float x = uv.x * world.x, z = uv.y * world.y, near = 1.25 * exp(-z / 15.) + .10 * exp(-z / 150.);
  float peak = soft(.015, .22, here.g);
  float fresh = peak * soft(heard + 2., heard - 2., x);
  float glow = making * exp(-pow((x - front) / 30., 2.)) * (.6 + .4 * sin(clock * 5.)) * exp(-pow((z - ridge) / 46., 2.));
  vec3 way = reflect(-v, n), back = studio(way, near);
  float far = z - ridge;
  if (far > 0. && way.z < -.05) {
    float to = far / -way.z, hx = x + way.x * to, hy = way.y * to;
    vec2 there = texture(height, vec2(hx / world.x, ridge / world.y)).rg;
    float inside = soft(-3., 5., there.r - hy) * soft(.01, .05, there.g) * soft(150., 40., far);
    float lit = soft(heard + 4., heard - 4., hx);
    back = mix(back, body(vec3(0., .3, .95), .35, lit) * 1.5, inside);
  }
  if (button.z > 0. && way.z < -.05) {
    float to = z / -way.z;
    vec2 at = abs(vec2(x + way.x * to, way.y * to) - button.xy) - button.zw + button.w;
    float away = length(max(at, 0.)) - button.w, blur = 5. + z * .10;
    back += vec3(.9, .03, .06) * soft(blur, -blur, away) * soft(520., 120., z);
  }
  vec3 c = body(n, here.g * .75 + glow * .8, fresh) * mix(.62, 1., soft(420., 40., z)) + mirror(dot(n, v)) * back * (1. + .5 * peak);
  c += vec3(1., .9, .88) * pow(max(dot(way, normalize(vec3(-.42, .55, .72))), 0.), 90.) * (.25 + .8 * peak * here.g);
  c += vec3(1., .72, .70) * pow(max(dot(n, normalize(vec3(-.62, .22, .72))), 0.), 34.) * soft(.12, .9, here.g) * mix(.24, .60, fresh);
  float still = 1. - peak, broken = soft(-.2, .9, sin(x * .011 + 2.) + .6 * sin(x * .029) + .3 * sin(x * .071 + 1.));
  c += vec3(1., .55, .53) * still * broken * exp(-pow((z - 9. - 3. * sin(x * .009)) / 2.4, 2.)) * .34;
  c *= 1. - .34 * still * exp(-pow((z - 30.) / 15., 2.));
  c *= mix(1., mix(.62, 1.18, soft(.0, .85, here.r / max(rise, 1.))), peak * .8);
  color = vec4(mix(shown(c), bottom, soft(.35, .98, uv.y * world.y / shown_depth)), 1.);
}`;

const GLOW = `#version 300 es
precision highp float;
in vec2 uv; uniform vec2 size; uniform float shore, heard, live, night, left, width, count; out vec4 color;
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y) * size;
  float up = shore - p.y;
  if (up < 0.) discard;
  float fade = smoothstep(shore, shore * .45, up);
  float near = exp(-pow((p.x - heard) / 170., 2.)) * exp(-up / 74.) * live;
  float along = smoothstep(left - 160., left + 60., p.x) * smoothstep(left + width + 160., left + width - 60., p.x);
  float line = exp(-up / 30.) * mix(.35, 1., min(count, 1.) * along);
  float a = fade * mix(near * .20 + line * .10, near * .95 + line * .34, night);
  color = vec4(mix(vec3(.90, .10, .18), vec3(1., .09, .15), night) * a, a * mix(1., .55, night));
}`;

const DROP = `#version 300 es
precision highp float;
in vec2 uv; uniform vec2 size; uniform vec4 button; uniform vec4 ball; uniform float swell, shore, heard, live, full, clock; uniform vec2 lean; out vec4 color;
${LIGHT}
float pill(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_ + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float join(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * h * k / 6.; }
float shape(vec2 p) {
  vec2 half_ = button.zw * swell, q = p - button.xy;
  q.y -= (button.w - half_.y) * -1.;
  float d = pill(q, half_, half_.y);
  if (full < 1.) {
    float level = button.y + button.w * (1. - 2. * full) + .9 * sin(p.x * .052 + clock * 1.7) + .5 * sin(p.x * .097 - clock * 2.3);
    return -join(-d - 4., p.y - level, 7.);
  }
  if (ball.z > 0.) {
    float out_ = ball.y - button.y - button.w, long_ = max(ball.w - 1., 0.);
    float bead = (length((p - ball.xy) * vec2(sqrt(ball.w), 1. / sqrt(ball.w))) - ball.z);
    float tail = length(p - ball.xy + vec2(0., ball.z * (.9 + 1.2 * long_))) - ball.z * .34 * smoothstep(0., .1, long_);
    bead = join(bead, tail, ball.z * 1.5 * smoothstep(0., .25, long_) + .01);
    d = join(d, bead, max(34. * smoothstep(34., -6., out_), .01));
  }
  return d;
}
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y) * size;
  float d = shape(p), edge = fwidth(d);
  if (d > edge) discard;
  vec2 e = vec2(.75, 0.);
  vec2 g = vec2(shape(p + e.xy) - shape(p - e.xy), shape(p + e.yx) - shape(p - e.yx)) / 1.5;
  float deep = mix(17., 15., step(.5, ball.z)), t = clamp(-d / deep, 0., 1.);
  float slope = sqrt(max(1. - (2. * t - t * t), 0.)) ;
  vec3 n = normalize(vec3(g.x * slope, -g.y * slope, .22 + .9 * (1. - slope)) + vec3(lean * .10, 0.));
  float round_ = step(.5, ball.z) * soft(button.y + button.w * .7, button.y + button.w * 1.1, p.y);
  vec3 c = body(normalize(n + vec3(0., 0., .5)), .5, .30) * mix(1.12, .92, soft(-.9, .9, (p.y - button.y) / button.w));
  float window = soft(.30, .62, n.y) * soft(.95, .70, n.y) * soft(.25, -.35, n.x + .25 * n.y) * soft(-.98, -.80, n.x);
  c += vec3(1., .84, .82) * window * mix(.16, .5, round_);
  c += vec3(.50, .012, .03) * pow(max(-n.y, 0.), 2.) * .35;
  float lit = live * exp(-pow((p.x - heard) / 150., 2.));
  c += vec3(1.3, .07, .10) * lit * pow(max(-n.y, 0.), 1.5) * soft(-.2, .9, (p.y - button.y) / button.w);
  float a = smoothstep(edge, -edge, d);
  color = vec4(shown(c) * a, a);
}`;

const LAST_WAVE_SECONDS = 5;
const CELL = 3;
const STEP = 1 / 120;
const MOST_HITS = 8;
const RIDGE = 40;
const DEEPEST = 420;
const SIMMER_MS = 80;
const FILLING_MS = 30;

function makeLiquid(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: "low-power",
  });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) {
    return null;
  }

  function program(vertex, fragment) {
    const made = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      gl.attachShader(made, shader);
    }
    gl.bindAttribLocation(made, 0, "p");
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(made));
    }
    const places = {};
    return (values) => {
      gl.useProgram(made);
      let unit = 0;
      for (const [name, value] of Object.entries(values)) {
        const at = (places[name] ??= gl.getUniformLocation(made, name));
        if (value instanceof WebGLTexture) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, value);
          gl.uniform1i(at, unit);
          unit += 1;
        } else if (value instanceof Float32Array) {
          gl.uniform4fv(at, value);
        } else if (Array.isArray(value)) {
          gl[`uniform${value.length}f`](at, ...value);
        } else {
          gl.uniform1f(at, value);
        }
      }
    };
  }

  const useWaves = program(FULL, WAVES);
  const useHeight = program(FULL, HEIGHT);
  const useSurface = program(SURFACE_AT, SURFACE);
  const useDrop = program(FULL, DROP);
  const useGlow = program(FULL, GLOW);

  const square = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, square);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const grid = gl.createBuffer();
  const order = gl.createBuffer();
  let triangles = 0;

  function texture(width, height, filter) {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [name, value] of [["MIN_FILTER", filter], ["MAG_FILTER", filter], ["WRAP_S", gl.CLAMP_TO_EDGE], ["WRAP_T", gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], value);
    }
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { made, target, width, height };
  }

  const voice = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, voice);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  const view = { width: 0, height: 0, shore: 0, depth: 0 };
  let fields = [];
  let heights = null;
  const look = { left: 0, width: 0, rise: 90, live: 0, heard: 0, front: 0, making: 0, count: 0, paper: [.95, .93, .94], bottom: [.235, .0196, .0588], night: 0 };
  const button = { rect: [0, 0, 0, 0], swell: 1, ball: [0, 0, 0, 1], lean: [0, 0], full: 1, isShown: false };
  const waiting = [];
  let calmAt = 0;
  let last = 0;
  let owed = 0;
  let request = null;
  const liquid = { look, button, view, resize, wake, hit, show, beforeFrame: null };

  function resize(width, height, shore) {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    if (view.width === width && view.height === height && view.shore === shore && canvas.width === Math.round(width * ratio)) {
      return;
    }
    const isAsWide = view.width === width;
    Object.assign(view, { width, height, shore, depth: DEEPEST / .42 });
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    if (isAsWide) {
      return;
    }
    const columns = Math.max(32, Math.round(width / CELL));
    const rows = Math.max(32, Math.round(view.depth / CELL));
    for (const old of [...fields, heights].filter(Boolean)) {
      gl.deleteTexture(old.made);
      gl.deleteFramebuffer(old.target);
    }
    fields = [texture(columns, rows, gl.LINEAR), texture(columns, rows, gl.LINEAR)];
    heights = texture(Math.round(width * 1.25), Math.round(view.depth / 1.6), gl.LINEAR);
    const across = Math.round(width / 1.6);
    const lines = [];
    for (let z = 0; z <= view.depth; z += z < 84 ? 2 : 8) {
      lines.push(z / view.depth);
    }
    lines.push(1);
    const points = new Float32Array((across + 1) * lines.length * 2);
    const indices = new Uint32Array(across * (lines.length - 1) * 6);
    let at = 0;
    for (const line of lines) {
      for (let i = 0; i <= across; i += 1) {
        points[at++] = i / across;
        points[at++] = line;
      }
    }
    at = 0;
    for (let row = 0; row + 1 < lines.length; row += 1) {
      for (let i = 0; i < across; i += 1) {
        const a = row * (across + 1) + i;
        const c = a + across + 1;
        indices.set([a, a + 1, c, a + 1, c + 1, c], at);
        at += 6;
      }
    }
    triangles = at;
    gl.bindBuffer(gl.ARRAY_BUFFER, grid);
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  }

  function onto(target, buffer) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.target : null);
    gl.viewport(0, 0, target ? target.width : canvas.width, target ? target.height : canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  function advance() {
    const [from, to] = fields;
    const hits = new Float32Array(4 * MOST_HITS).fill(0);
    for (let i = 0; i < MOST_HITS; i += 1) {
      const hit = waiting.shift();
      hits.set(hit ? [hit.x / CELL, hit.z / CELL, Math.max(1.2, hit.radius / CELL), hit.force] : [-99, -99, 1, 0], 4 * i);
    }
    onto(to, square);
    gl.disable(gl.BLEND);
    useWaves({ field: from.made, cell: [1 / from.width, 1 / from.height], hits, speed: .30, fade: .9935 });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    fields.reverse();
  }

  function reflected() {
    const [x, middle, across, half] = button.rect;
    return button.isShown ? [x, view.shore - middle - half * (1 - button.full), across, half * button.full] : [0, 0, 0, 0];
  }

  function draw(seconds) {
    if (!view.width) {
      return;
    }
    const world = [view.width, view.depth];
    onto(heights, square);
    gl.disable(gl.BLEND);
    useHeight({ field: fields[0].made, voice, world, ridge: RIDGE, spacing: look.count ? look.width / look.count : 9, count: look.count, left: look.left, width: look.width, rise: look.rise });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    onto(null, grid);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    onto(null, square);
    useGlow({ size: [view.width, view.height], shore: view.shore, heard: look.heard, live: look.live, night: look.night, left: look.left, width: look.width, count: look.count });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    onto(null, grid);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    useSurface({ height: heights.made, size: [view.width, view.height], world, shore: view.shore, heard: look.heard, front: look.front, making: look.making, clock: seconds % 1000, shown_depth: (view.height - view.shore) / .42, paper: look.paper, night: look.night, ridge: RIDGE, rise: look.rise, bottom: look.bottom, button: reflected() });
    gl.drawElements(gl.TRIANGLES, triangles, gl.UNSIGNED_INT, 0);
    if (button.isShown) {
      onto(null, square);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      useDrop({ size: [view.width, view.height], button: button.rect, ball: button.ball, swell: button.swell, shore: view.shore, heard: look.heard, live: look.live, full: button.full, clock: seconds % 1000, lean: button.lean, paper: look.paper, night: look.night });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  function frame(ms) {
    request = null;
    const seconds = ms / 1000;
    const passed = Math.min(.05, last ? seconds - last : STEP);
    last = seconds;
    const isBusy = liquid.beforeFrame?.(seconds, passed);
    if (isBusy || waiting.length) {
      calmAt = seconds + LAST_WAVE_SECONDS;
    }
    if (view.width && seconds < calmAt) {
      owed += passed;
      while (owed >= STEP) {
        advance();
        owed -= STEP;
      }
    }
    draw(seconds);
    if (isBusy || seconds < calmAt) {
      wake();
    } else if (look.making || button.full < 1) {
      last = 0;
      setTimeout(wake, button.full < 1 ? FILLING_MS : SIMMER_MS);
    } else {
      last = 0;
    }
  }

  function wake() {
    request ||= requestAnimationFrame(frame);
  }

  function hit(x, z, radius, force) {
    waiting.push({ x, z, radius, force });
    wake();
  }

  function show(loudness) {
    const some = loudness.length ? loudness : new Float32Array(1);
    look.count = loudness.length;
    gl.bindTexture(gl.TEXTURE_2D, voice);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, some.length, 1, 0, gl.RED, gl.FLOAT, some);
  }

  liquid.drawNow = () => draw(performance.now() / 1000);
  return liquid;
}
