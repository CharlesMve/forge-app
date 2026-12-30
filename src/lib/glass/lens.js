// ============================================================================
// THE LENS: the drop on the tab bar while it's lifted, drawn by the graphics chip.
// A thick capsule of clear glass. Flat in the middle, curved at the rim: there the
// tabs under it bend inward, and red and blue bend by different amounts, the way
// they do in real glass. Light comes from the top left and leaves bottom right.
//
// It draws from a picture of the bar (its tabs in their "on" colour, and its edge),
// so it works the same in Safari, where a page can't bend what's behind it.
// ============================================================================
const VERT = 'attribute vec2 a; varying vec2 p; uniform vec2 box; void main(){ p = a * box * 0.5; gl_Position = vec4(a.x, -a.y, 0.0, 1.0); }';
const FRAG = `
precision highp float;
varying vec2 p;                 // css px from the middle of the lens
uniform sampler2D pic;
uniform vec2 at;                // the middle of the lens, on the picture
uniform vec2 picSize;
uniform vec2 half_;             // half its width and height
uniform float lift, px, day, lean;

float cap(vec2 q, vec2 b){ float r = min(b.x, b.y); vec2 d = abs(q) - b + r; return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - r; }
vec4 see(vec2 q){ vec2 u = q / picSize; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return vec4(0.0); return texture2D(pic, u); }

void main(){
  float d = cap(p, half_);
  float in_ = clamp(0.5 - d / px, 0.0, 1.0);
  // which way the rim faces
  vec2 e = vec2(0.35, 0.0);
  vec2 n = vec2(cap(p + e.xy, half_) - cap(p - e.xy, half_), cap(p + e.yx, half_) - cap(p - e.yx, half_));
  n /= max(length(n), 0.0001);

  // the curve: flat in the middle, steeper and steeper toward the rim
  float deep = min(half_.x, half_.y) * 0.66;
  float t = clamp(-d / deep, 0.0, 1.0);
  float s = 1.0 - t;
  float bend = s * s * (0.3 + 0.7 * s) * 10.5 * lift;
  float zoom = 1.0 + 0.13 * lift;
  vec2 q = at + p / zoom;
  float split = 0.1 * s;
  vec4 r = see(q - n * bend * (1.0 - split));
  vec4 g = see(q - n * bend);
  vec4 b = see(q - n * bend * (1.0 + split));
  // (what only one colour reaches stays faint, so the edges of things shimmer instead of turning into a rainbow)
  vec4 c = vec4(r.r, g.g, b.b, (r.a + g.a + b.a) / 3.0);
  c.rgb = mix(c.rgb, (r.rgb + g.rgb + b.rgb) / 3.0, 0.4);

  // the glass itself: clear in the middle, a little body toward the rim
  float body = mix(0.02, 0.14, day) + s * s * mix(0.075, 0.14, day);
  vec4 o = vec4(vec3(body), body) * lift;
  float shade = pow(s, 7.0) * mix(0.2, 0.12, day) * lift;
  o = vec4(0.0, 0.0, 0.0, shade) + o * (1.0 - shade);
  o = c + o * (1.0 - c.a);

  // light on the rim: a hard thin line, a fainter one where the curve begins, and a soft glow between
  vec2 L = normalize(vec2(-0.5 + lean * 0.5, -0.86));
  float k = dot(n, L);
  float lit = pow(max(k, 0.0), 1.5) + 0.8 * pow(max(-k, 0.0), 2.0) + 0.2;
  float line = exp(-pow((d + 0.95) / 0.8, 2.0));
  float glow = exp(d / 3.0) * step(d, 0.0) * 0.34;
  float inner = exp(-pow((d + deep * 0.5) / 2.2, 2.0)) * 0.16 * max(-k, 0.0) + exp(-pow((d + deep * 0.36) / 1.6, 2.0)) * 0.12 * max(k, 0.0);
  vec3 tone = mix(vec3(1.0), 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + 0.5 * k + s * 0.4)), 0.2);
  float w = clamp(lit * (line + glow) + inner, 0.0, 1.0) * lift;
  o = vec4(tone * w, w) + o * (1.0 - w);
  o *= in_;

  // and the shadow it drops on the bar
  float sh = cap(p - vec2(0.0, 5.0 * lift), half_);
  float drop = exp(-max(sh, 0.0) / 7.0) * mix(0.34, 0.2, day) * lift * (1.0 - in_);
  drop *= smoothstep(26.0, 8.0, sh);
  gl_FragColor = o + vec4(mix(vec3(0.0), vec3(0.2, 0.14, 0.06), day) * drop, drop) * (1.0 - o.a);
}`;

export function makeLens(canvas, { width, height }) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl || !(gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision > 0)) return null;
  const build = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  let u = null;
  let tex = null;
  let pic = null;
  let ready = false;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const start = () => {
    const prog = gl.createProgram();
    gl.attachShader(prog, build(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, build(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries(['box', 'at', 'picSize', 'half_', 'lift', 'px', 'day', 'lean'].map((k) => [k, gl.getUniformLocation(prog, k)]));
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.box, width, height);
    gl.uniform1f(u.px, 1 / dpr);
    if (pic) load(pic);
    return true;
  };
  const load = (p) => {
    pic = p;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.canvas);
    gl.uniform2f(u.picSize, p.width, p.height);
    ready = true;
  };
  if (!start()) return null;
  // (a phone may take the graphics chip away while the app is in the background)
  const lost = (e) => {
    e.preventDefault();
    ready = false;
  };
  const back = () => start();
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);
  let shown = false;
  return {
    dpr,
    get ready() {
      return ready;
    },
    load,
    draw({ x, y, a, b, lift, day, lean }) {
      if (!ready) return;
      gl.uniform2f(u.at, x, y);
      gl.uniform2f(u.half_, a, b);
      gl.uniform1f(u.lift, lift);
      gl.uniform1f(u.day, day);
      gl.uniform1f(u.lean, lean);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      shown = true;
    },
    clear() {
      if (!shown || gl.isContextLost()) return;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      shown = false;
    },
    destroy() {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', back);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

// ---- the picture it looks at: the row of tabs as laid out, plus the edge of the bar
const image = (src) =>
  new Promise((done) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => done(null);
    i.src = src;
  });

export async function pictureOf(row, { barW, barH, padX, padY, dpr, day }) {
  await document.fonts?.ready;
  const width = barW + padX * 2;
  const height = barH + padY * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  const base = row.getBoundingClientRect();
  if (!base.width) return null;
  // (measured against its own row, so a bar that's mid-zoom comes out right)
  const z = base.width / row.offsetWidth;
  const ox = padX + (barW - row.offsetWidth) / 2;
  const oy = padY + (barH - row.offsetHeight) / 2;
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { x: (r.left - base.left) / z + ox, y: (r.top - base.top) / z + oy, w: r.width / z, h: r.height / z };
  };
  // the bar's edge, so it bends too where the lens hangs over it
  const edge = c.createLinearGradient(0, padY, 0, padY + barH);
  const k = day ? [0.95, 0.35, 0.8] : [0.62, 0.12, 0.4];
  k.forEach((v, i) => edge.addColorStop(i / 2, `rgba(255,255,255,${v})`));
  c.strokeStyle = edge;
  c.lineWidth = 1.1;
  c.beginPath();
  c.roundRect(padX + 0.6, padY + 0.6, barW - 1.2, barH - 1.2, barH / 2);
  c.stroke();
  const icons = [...row.querySelectorAll('.tb-icon > svg')];
  const pics = await Promise.all(
    icons.map((svg) => {
      const s = svg.cloneNode(true);
      const cs = getComputedStyle(svg);
      const b = box(svg);
      s.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      s.setAttribute('width', b.w * dpr);
      s.setAttribute('height', b.h * dpr);
      s.setAttribute('stroke', cs.color);
      s.setAttribute('stroke-width', cs.strokeWidth);
      s.removeAttribute('class');
      return image(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(s))}`);
    })
  );
  // (the same soft edge the tabs have, so they read over anything)
  const halo = (el) => {
    c.shadowColor = getComputedStyle(el).getPropertyValue('--g-halo') || 'transparent';
    c.shadowBlur = 3 * dpr;
  };
  icons.forEach((svg, i) => {
    const b = box(svg);
    halo(svg);
    if (pics[i]) c.drawImage(pics[i], b.x, b.y, b.w, b.h);
  });
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const el of row.querySelectorAll('.tb-label, .vexel-tab-badge')) {
    const cs = getComputedStyle(el);
    const b = box(el);
    c.shadowColor = 'transparent';
    if (el.classList.contains('vexel-tab-badge')) {
      c.fillStyle = cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? '#F59E0B' : cs.backgroundColor;
      c.beginPath();
      c.roundRect(b.x, b.y, b.w, b.h, b.h / 2);
      c.fill();
    } else halo(el);
    c.fillStyle = cs.color;
    c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ('letterSpacing' in c) c.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    c.fillText(el.textContent, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
  }
  return { canvas, width, height };
}
