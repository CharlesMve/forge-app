// ============================================================================
// THE FLASHLIGHT. It's a flat wall and flat paper, but light has to land on them
// like they're really there: so this draws the wall, the posters and the sign, and
// works out for every dot how much of the beam (or the neon) gets to it, what's in
// the way, and which way that bit of brick or paper is facing.
// Everything's in the wall's own units: a brick is 96 by 33, a poster about 360 by 650.
// ============================================================================
import SLOTS from './slots.json';

export const WALL = { w: SLOTS.W, h: SLOTS.H };
export const SPOT = SLOTS.slots;
export const SIGN = { x: 1056, y: 452, w: 1060, h: 236 };
const { P: PAD } = SLOTS;
const [RAT_W, RAT_H, RAT_K] = [32, 12, 2];

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D tNx, tNy, tH, tG, tF, tOver, tGrit, tNeon;
uniform vec3 uL; uniform vec3 uAim; uniform float uHalf, uPow, uAmb, uT;
uniform vec3 uNeonC; uniform vec2 uNeon; uniform vec2 uSee;
const vec2 WH = vec2(${WALL.w}., ${WALL.h}.);
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hAt(vec2 p) { return texture(tH, p / WH).r * 200. - 60.; }
vec3 lin(vec3 c) { return c * c * (c * .305306011 + .682171111) + c * .012522878; }
vec3 show(vec3 c) { c = max(c, 0.); c = c * (1. + c * .10) / (1. + c * .62); return pow(c, vec3(1. / 2.2)) + (hash(gl_FragCoord.xy + fract(uT) * 91.) - .5) * vec3(.016); }
// how much of the beam lands at a place, and its color
vec3 beam(vec3 at) {
  vec3 d = at - uL; float D = length(uAim - uL); vec3 ax = (uAim - uL) / D; float r = length(d); float c = dot(d / r, ax);
  if (c < .05) return vec3(0.);
  float q = acos(min(c, 1.)) / uHalf;
  float p = .62 * exp(-q * q * 5.5) + .50 * (1. - smoothstep(.30, 1.02, q)) + .045 * (1. - smoothstep(.95, 2.3, q)) + .05 * smoothstep(.70, .80, q) * (1. - smoothstep(.84, .97, q));
  // a cheap one, with a scratched lens
  vec3 sx = normalize(vec3(ax.z, 0., -ax.x)); vec3 sy = cross(ax, sx); vec2 lens = vec2(dot(d, sx), dot(d, sy)) / (r * uHalf) * .17;
  p *= .84 + .32 * texture(tGrit, lens + .37).a;
  return mix(vec3(1., .955, .87), vec3(1., .80, .56), smoothstep(.35, 1.15, q)) * p * uPow * (D * D) / (r * r);
}
// what's between here and the light
float clear_(vec2 p, float h, vec3 to, float reach) {
  float s = 1.; float j = hash(gl_FragCoord.xy + fract(uT * .37) * 57.); vec2 k = to.xy / max(to.z, .22);
  for (int i = 0; i < 12; i++) { float t = (float(i) + j * .8) / 12.; t = t * sqrt(t) * reach; s = min(s, 1. - smoothstep(1., 8. + t * .22, hAt(p + k * t) - h - t)); }
  return s;
}
vec3 lit(vec3 alb, vec3 n, vec2 p, float h, float wet) {
  vec3 L = uL - vec3(p, h); vec3 l = normalize(L); vec3 b = beam(vec3(p, h)); vec3 c = alb * uAmb * vec3(.55, .68, .85) * (.6 + .4 * n.z);
  if (b.r > .002) {
    float s = mix(.09, 1., clear_(p, h, l, 74.)); float d = max(dot(n, l), 0.); vec3 hv = normalize(l + vec3((uSee - p) / 900., 1.)); float g = pow(max(dot(n, hv), 0.), mix(8., 46., wet)) * wet;
    c += b * s * (alb * d + g * .16 * d);
  }
  if (uNeon.x > .002) {
    vec4 e = texture(tNeon, p / WH) ; vec3 E = e.xyz; float m = length(E); 
    if (m > .0004) { vec3 q = E / m; float s = mix(.25, 1., clear_(p, h, normalize(vec3(q.xy, max(q.z, .18))), 60.)); float d = max(dot(n, q) * .82 + .18, 0.); vec3 hv = normalize(q + vec3(0., 0., 1.)); float g = pow(max(dot(n, hv), 0.), 14.) * wet; c += uNeonC * m * uNeon.x * s * (alb * d + (alb * .5 + .03) * g + .012 * d); }
  }
  return c;
}
vec3 wallN(vec2 p, float soft) { vec2 u = p / WH; return vec3(texture(tNx, u, soft).r * 2. - 1., texture(tNy, u, soft).r * 2. - 1., 0.); }
vec3 up(vec2 n) { return vec3(n, sqrt(max(1. - dot(n, n), .03))); }
void dirty(inout vec3 c, vec2 p, float k) { vec4 o = texture(tOver, p / WH); c = mix(c, lin(o.rgb), o.a * k); }
`;
const FLAT = `#version 300 es
in vec2 a; uniform vec4 uBox; uniform vec4 uCam; uniform vec2 uRes; uniform vec3 uAt; out vec2 vP; out vec2 vU;
void main() { vec2 q = mix(uBox.xy, uBox.zw, a); vU = q; float c = cos(uAt.z), s = sin(uAt.z); vec2 p = uAt.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c); vP = p;
  vec2 v = (p - uCam.xy) * uCam.z; c = cos(uCam.w); s = sin(uCam.w); v = vec2(v.x * c - v.y * s, v.x * s + v.y * c); gl_Position = vec4(v.x / uRes.x * 2., -v.y / uRes.y * 2., 0., 1.); }`;
const BRICK = `${HEAD}
in vec2 vP; in vec2 vU; uniform sampler2D tWall; uniform vec2 uHalfOf; out vec4 o;
void main() {
  vec2 p = vP; vec4 g = texture(tGrit, p / 61.); vec4 g2 = texture(tGrit, p.yx / 23.7);
  vec3 a = lin(texture(tWall, vec2(p.x / WH.x, (p.y / WH.y - uHalfOf.x) / uHalfOf.y)).rgb);
  a *= (.80 + .26 * g.b + .16 * g2.b) * vec3(1.47, 1.51, 1.39); dirty(a, p, 1.);
  float wet = texture(tG, p / WH).r; vec2 n = wallN(p, 0.).xy + ((g.rg - .5) * .62 + (g2.rg - .5) * .40) * (1. - .55 * wet);
  float h = hAt(p); vec3 c = lit(a, up(n * .98), p, h, wet);
  // the wall goes on. You just can't see it
  vec2 e = smoothstep(vec2(0.), vec2(130.), p) * smoothstep(vec2(0.), vec2(130.), WH - p); o = vec4(show(c * e.x * e.y), 1.);
}`;
const SHEET = `${HEAD}
in vec2 vP; in vec2 vU; uniform sampler2D tPrint, tPlate; uniform vec2 uSize; uniform float uTurn; uniform vec4 uCurl; uniform float uFold; uniform vec3 uCore; uniform float uSeen; out vec4 o;
vec2 cell(vec2 m, float i) { vec2 g = uSize + ${PAD * 2}.; vec2 k = clamp((m + g * .5) / g, vec2(.004), vec2(.996)); return vec2((k.x + mod(i, 3.)) / 3., (k.y + floor(i / 3.)) / 2.); }
float edge(vec2 m) { vec2 b = uSize * .5 + ${PAD - 2}. - abs(m); if (min(b.x, b.y) < 0.) return 0.; return texture(tPlate, cell(m, 0.)).r; }
float there(vec2 m) { return smoothstep(.475, .525, edge(m)); }
// a corner that's come away and rolled up. For a place on the wall: which bit of paper is over it, and how it's leaning
// uCurl: corner x, y, how far in it's come away, how tight. gives sheet place, then: 0 nothing, 1 the front, 2 the back
vec4 curl(vec2 q, out float lean, out vec2 dir) {
  vec2 cn = uCurl.xy * uSize * .5; float a = atan(uCurl.y, uCurl.x) + uFold; dir = vec2(cos(a), sin(a)); float R = uCurl.w; float t = dot(q - cn, dir) + uCurl.z; lean = 0.;
  if (t < -R * 1.2) return vec4(q, 1., 0.);
  float len = uCurl.z; float half_ = 3.14159 * R; vec2 along = q - dir * t;
  // the roll: over the top first
  if (t < R) {
    float s = clamp(t / R, -1., 1.); float th = 3.14159 - asin(s); float m = R * th; vec2 at = along + dir * m;
    if (t > -R * .55 && there(at) > .5 && m < len + 40.) { lean = th; return vec4(at, 2., R * (1. - cos(th))); }
    if (t > 0.) { th = asin(s); m = R * th; at = along + dir * m; if (there(at) > .5) { lean = th; return vec4(at, 1., R * (1. - cos(th))); } }
  }
  if (t > 0.) return vec4(q, 0., 0.);
  return vec4(q, 1., 0.);
}
void main() {
  vec2 q = vU; vec2 p = vP; float cs = cos(uTurn), sn = sin(uTurn);
  float lean; vec2 dir; vec4 m = curl(q, lean, dir);
  float in_ = m.w > 0. ? 1. : m.z > .5 ? there(m.xy) : 0.;
  float open = 1. - texture(tF, p / WH).r;
  // the shadow it throws: the roll's, and the thin one all round the edge
  vec3 L = normalize(uL - vec3(p, 0.)); vec2 to = L.xy / max(L.z, .25); vec2 tq = vec2(to.x * cs + to.y * sn, -to.x * sn + to.y * cs); float sh = 0.;
  if (m.z < .5 || m.w < 1.) {
    float l2; vec2 d2; float sum = 0.; float j = hash(gl_FragCoord.xy + 3.); for (int i = 0; i < 7; i++) { float z = uCurl.w * .32 * (float(i) + j); vec4 k = curl(q + tq * z, l2, d2); if (k.w > z * .55) sum += 1.; } sh = min(.72, sum * .16);
  }
  if (in_ < .02) { if (m.z > .5) sh = max(sh, .55 * there(q + tq * 2.6) + .30 * there(q + tq * 6.)); o = vec4(0., 0., 0., sh * open * uSeen); return; }
  vec2 s = m.xy; vec4 g = texture(tGrit, s / 47.); float ink = texture(tPlate, cell(s, 1.)).r, dirt = texture(tPlate, cell(s, 2.)).r; vec2 wr = vec2(texture(tPlate, cell(s, 3.)).r, texture(tPlate, cell(s, 4.)).r) * 2. - 1.;
  vec3 core = lin(uCore) * (.70 + .26 * g.b); vec3 pr = lin(texture(tPrint, (s + uSize * .5) / uSize).rgb) * (.91 + .18 * g.b); pr = max(mix(vec3(dot(pr, vec3(.3, .59, .11))), pr, 1.10), 0.);
  vec2 wn = wallN(p, 1.2).xy; vec2 n2; vec3 a; float hh = m.w;
  if (m.z > 1.5) { a = lin(vec3(.60, .545, .45)) * (.72 + .4 * g.b) * (1. - .45 * dirt); a *= 1. - .35 * smoothstep(.5, 1.2, texture(tGrit, s / 190.).a * 1.6); n2 = wr * .6; }
  else { a = mix(core, pr, ink); a *= vec3(.86, .81, .725) * mix(vec3(1.), vec3(.40, .315, .22), dirt); dirty(a, p, .78); n2 = wr * 1.02 + wn * .56; }
  n2 += (g.rg - .5) * .16; n2 = vec2(n2.x * cs - n2.y * sn, n2.x * sn + n2.y * cs) * .5 + n2 * .5;
  vec3 N = up(n2);
  if (lean > 0.) { vec2 wd = vec2(dir.x * cs - dir.y * sn, dir.x * sn + dir.y * cs); N = normalize(vec3(N.xy * .5 + wd * sin(lean) * (m.z > 1.5 ? 1. : -1.), max(abs(cos(lean)), .05))); }
  vec3 c = lit(a, N, p, max(hAt(p), -3.) + .6 + hh, .05 + .10 * smoothstep(.55, .9, dirt)); c *= 1. - sh * .8;
  float al = in_ * open * uSeen; o = vec4(show(c) * al, al);
}`;
const TUBE = `${HEAD}
in vec2 vP; in vec2 vU; uniform sampler2D tSign; uniform vec2 uSize; out vec4 o;
void main() {
  vec4 t = texture(tSign, vU / uSize + .5); float flaky = t.a; float on = mix(uNeon.x, uNeon.y, flaky);
  vec3 b = beam(vec3(vP, 26.)); float glass = t.g; vec3 cold = vec3(.10, .10, .11) + b * (.10 * t.g + .85 * t.r * t.r);
  vec3 hot = mix(uNeonC * 1.5, vec3(1.) * 1.5 + uNeonC * .7, smoothstep(.25, .95, t.r)); vec3 c = mix(cold, hot * 2.2, clamp(on, 0., 1.));
  vec3 halo = uNeonC * t.b * t.b * on * .80; float al = glass * mix(.75, 1., on); vec3 k = show(c) * al; vec3 h = pow(max(halo, 0.), vec3(1. / 2.2)) * (1. - al) * .62; o = vec4(k + h, al);
}`;
const RAT = `${HEAD}
in vec2 vP; in vec2 vU; uniform sampler2D tPic; uniform vec4 uCel; out vec4 o;
void main() {
  vec2 k = vU / vec2(${RAT_W * RAT_K}., ${RAT_H * RAT_K}.); vec2 u = vec2(uCel.y > .5 ? 1. - k.x : k.x, k.y); vec4 c = texture(tPic, vec2((u.x + uCel.x) / 4., u.y)); if (c.a < .5) discard;
  if (uCel.z > .5) { o = vec4(0., 0., 0., .6); return; }
  o = vec4(show(lit(lin(c.rgb) * .5, normalize(vec3((u.x - .5) * .5, -.35 + u.y * .9, .8)), vP, 62., .15)), 1.);
}`;
const AIR = `${HEAD}
in vec2 vP; in vec2 vU; uniform vec2 uRes; uniform vec4 uCam; uniform float uFog; out vec4 o;
void main() {
  vec2 p = vP; vec3 mid = mix(vec3(p, 0.), uL, .35); vec3 b = beam(vec3(p, 0.));
  float f = texture(tGrit, p / 1500. + vec2(uT * .006, -uT * .004)).a; f = f * .6 + .55 * texture(tGrit, p / 640. + vec2(-uT * .011, uT * .007) + f * .12).a; f = smoothstep(.34, .92, f);
  vec3 c = b / (1. + length(b)) * (.012 + .060 * f) * uFog;
  if (uNeon.x > .002) { vec3 e = texture(tNeon, p / WH).xyz; c += uNeonC * length(e) * uNeon.x * (.010 + .030 * f) * uFog; }
  vec2 v = gl_FragCoord.xy / uRes - .5; float vg = smoothstep(.46, .80, length(v * vec2(.92, .86))); o = vec4(pow(max(c, 0.), vec3(1. / 1.7)) * (1. - vg), vg * .55);
}`;
const DUST_V = `#version 300 es
in vec4 a; uniform vec2 uRes; uniform vec4 uCam; uniform float uT, uDpr; uniform vec3 uL; uniform vec3 uAim; uniform float uHalf, uPow; out float vA;
void main() {
  float z = .25 + a.z * .75; vec2 s = fract(a.xy + vec2(sin(uT * .21 + a.w * 40.) * .02 + uT * .004 * (a.w - .5), uT * (.004 + .008 * a.z)) - uCam.xy * uCam.z / uRes * (1. + z * .7)); vec2 q = s * 1.1 - .05; gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0., 1.);
  vec2 w = uCam.xy + (q - .5) * uRes / uCam.z; vec3 at = vec3(w, 60.); vec3 d = at - uL; vec3 ax = normalize(uAim - uL); float k = acos(clamp(dot(normalize(d), ax), -1., 1.)) / uHalf; float b = exp(-k * k * 2.2) * min(uPow, 3.);
  float size = (.8 + 2.3 * a.z * a.z + (a.w > .93 ? 7. : 0.)) * uDpr; gl_PointSize = size; vA = b * (.10 + .30 * fract(a.w * 7.)) * (a.w > .93 ? .16 : 1.) * (.55 + .45 * sin(uT * (.6 + a.w) + a.w * 90.));
}`;
const DUST_F = `#version 300 es
precision mediump float; in float vA; out vec4 o; void main() { float d = length(gl_PointCoord - .5) * 2.; float k = 1. - smoothstep(.35, 1., d); o = vec4(vec3(1., .93, .80) * k * vA, 0.); }`;

// grain, one tile of it: two ways it leans, how light it is, and something slow for the haze
function grit() {
  const N = 256;
  const r = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const layer = (cells) => {
    const v = Float32Array.from({ length: cells * cells }, r);
    const out = new Float32Array(N * N);
    for (let y = 0; y < N; y++) {
      const fy = (y / N) * cells; const y0 = Math.floor(fy); const ty = fy - y0; const wy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < N; x++) {
        const fx = (x / N) * cells; const x0 = Math.floor(fx); const tx = fx - x0; const wx = tx * tx * (3 - 2 * tx);
        const a = v[(y0 % cells) * cells + (x0 % cells)]; const b = v[(y0 % cells) * cells + ((x0 + 1) % cells)]; const c = v[((y0 + 1) % cells) * cells + (x0 % cells)]; const d = v[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
        out[y * N + x] = (a + (b - a) * wx) * (1 - wy) + (c + (d - c) * wx) * wy;
      }
    }
    return out;
  };
  const [a, b, c, d] = [layer(128), layer(64), layer(32), layer(16)];
  const [s1, s2, s3, s4] = [layer(3), layer(7), layer(15), layer(31)];
  const h = a.map((v, i) => v * 0.42 + b[i] * 0.34 + c[i] * 0.16 + d[i] * 0.08);
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)];
      const dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      px[i * 4] = 127.5 - dx * 330;
      px[i * 4 + 1] = 127.5 - dy * 330;
      px[i * 4 + 2] = Math.max(0, Math.min(255, (h[i] - 0.5) * 420 + 128));
      px[i * 4 + 3] = Math.max(0, Math.min(255, ((s1[i] * 0.4 + s2[i] * 0.3 + s3[i] * 0.18 + s4[i] * 0.12 - 0.5) * 1.9 + 0.5) * 255));
    }
  return { N, px };
}

// he lives here
function ratPic() {
  const body = [
    '......................dd........', '..........dddddd.....dppd.......', '.......dddmmmmmmddd.ddppmdd.....', '.....ddmmmmmmmmmmmmddmmmmmmdd...', '....dmmmmmmmmmmmmmmmmmmmmemmmd..',
    't..dmmmmmmmmmmmmmmmmmmmmmmmmmmdp', 'tt.dmmmmmmmmmmmmmmmmmmmmmmmddd..', '.tttdmmmmmmllllllllmmmmdddd.....', '...ttddmmdllllllllddmmd.........',
  ];
  const legs = [
    ['......dd.dd........dd.dd........', '.....pp...pp......pp...pp.......'], ['.......ddd..........ddd.........', '.......p.pp.........pp.p........'],
    ['......dd..dd.......dd..dd.......', '......pp...pp.....pp....pp......'], ['.......dd.d.........d.dd........', '........ppp.........ppp.........'],
  ];
  const ink = { d: [24, 19, 17], m: [50, 42, 37], l: [70, 59, 50], p: [104, 70, 62], e: [190, 176, 150], t: [92, 64, 56] };
  const [w, h] = [RAT_W * 4, RAT_H];
  const px = new Uint8Array(w * h * 4);
  legs.forEach((l, f) => {
    const up = f % 2;
    [...body, ...l].forEach((row, y) => [...row].forEach((c, x) => {
      if (!ink[c]) return;
      const yy = y < 9 ? y + 1 - up : y + 1;
      const i = (yy * w + f * RAT_W + x) * 4;
      px.set([...ink[c], 255], i);
      if (up && y === 8) px.set([...ink[c], 255], i + w * 4);
    }));
  });
  return { px, w, h };
}

// What the sign gives off, everywhere on the wall: which way it comes from and how strong (a tube's a line of tiny lamps)
function glow(tubes) {
  const C = 11;
  const w = Math.ceil(WALL.w / C);
  const h = Math.ceil(WALL.h / C);
  const out = new Float32Array(w * h * 4);
  const Z = 30;
  const k = 1500 / tubes.length;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const px = (x + 0.5) * C; const py = (y + 0.5) * C;
      let ex = 0; let ey = 0; let ez = 0;
      const far = Math.abs(py - SIGN.y) > 420 ? 4 : 1;
      for (let i = 0; i < tubes.length; i += 2 * far) {
        const dx = tubes[i] - px; const dy = tubes[i + 1] - py; const d2 = dx * dx + dy * dy + Z * Z; const q = far / (d2 * Math.sqrt(d2));
        ex += dx * q; ey += dy * q; ez += Z * q;
      }
      // (it's a long way down an alley, and the air's thick)
      const i = (y * w + x) * 4; const g = k * 92 * (1 + Math.min(2.2, Math.max(0, py - SIGN.y - 120) / 260));
      out[i] = ex * g; out[i + 1] = ey * g; out[i + 2] = ez * g * 1.25 + Math.hypot(ex, ey) * g * 0.30; out[i + 3] = 1;
    }
  return { w, h, out };
}

export function makeTorch(canvas, art) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('no webgl2');
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const made = [];
  const program = (v, f) => {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, v));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f));
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    made.push(p);
    return p;
  };
  const progs = { brick: program(FLAT, BRICK), sheet: program(FLAT, SHEET), tube: program(FLAT, TUBE), rat: program(FLAT, RAT), air: program(FLAT, AIR), dust: program(DUST_V, DUST_F) };
  Object.values(progs).forEach((p) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`shader: ${gl.getProgramInfoLog(p)} ${gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(' ')}`);
    p.u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(p, i);
      p.u[name] = gl.getUniformLocation(p, name);
    }
  });
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const motes = gl.createBuffer();
  const NM = 90;
  gl.bindBuffer(gl.ARRAY_BUFFER, motes);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: NM * 4 }, () => Math.random()), gl.STATIC_DRAW);

  const texs = [];
  const tex = (src, { one = false, mips = true, repeat = false, w = 0, h = 0, float = false } = {}) => {
    const t = gl.createTexture();
    texs.push(t);
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, src);
    else if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else if (one) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (sharp && mips) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 2);
    return t;
  };
  const g = grit();
  const T = {
    a: tex(art.wallA), b: tex(art.wallB), nx: tex(art.wallX, { one: true }), ny: tex(art.wallY, { one: true }), h: tex(art.wallH, { one: true }), g: tex(art.wallG, { one: true }), f: tex(art.wallF, { one: true }), over: tex(art.over),
    grit: tex(g.px, { w: g.N, h: g.N, repeat: true }), neon: tex(new Float32Array(4), { w: 1, h: 1, float: true, mips: false }), sign: null, rat: null,
  };
  const sheets = [];
  let neonC = [0.2, 0.5, 1];
  let W = 1;
  let H = 1;
  let dpr = 1;

  const bind = (p, unit, name, t) => {
    if (!p.u[name] || !t) return;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(p.u[name], unit);
  };
  const use = (p, s) => {
    gl.useProgram(p);
    [['tNx', T.nx], ['tNy', T.ny], ['tH', T.h], ['tG', T.g], ['tF', T.f], ['tOver', T.over], ['tGrit', T.grit], ['tNeon', T.neon]].forEach(([n, t], i) => bind(p, i, n, t));
    const { u } = p;
    gl.uniform4f(u.uCam, s.x, s.y, s.z * dpr, s.roll);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform3f(u.uL, s.lx, s.ly, s.lz);
    gl.uniform3f(u.uAim, s.ax, s.ay, 0);
    gl.uniform1f(u.uHalf, s.half);
    gl.uniform1f(u.uPow, s.pow);
    gl.uniform1f(u.uAmb, s.amb);
    gl.uniform1f(u.uT, s.t % 1000);
    gl.uniform3f(u.uNeonC, ...neonC);
    gl.uniform2f(u.uNeon, s.neon, s.flaky);
    gl.uniform2f(u.uSee, s.x, s.y);
    if (u.uAt) gl.uniform3f(u.uAt, 0, 0, 0);
  };
  const box = (p, a, b, c, d) => {
    gl.uniform4f(p.u.uBox, a, b, c, d);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const corners = (buf, n) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, n, gl.FLOAT, false, 0, 0);
  };

  const draw = (s) => {
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    corners(quad, 2);
    let p = progs.brick;
    use(p, s);
    const cut = art.wallA.naturalHeight / (art.wallA.naturalHeight + art.wallB.naturalHeight);
    bind(p, 8, 'tWall', T.a);
    gl.uniform2f(p.u.uHalfOf, 0, cut);
    box(p, 0, 0, WALL.w, WALL.h * cut);
    bind(p, 8, 'tWall', T.b);
    gl.uniform2f(p.u.uHalfOf, cut, 1 - cut);
    box(p, 0, WALL.h * cut, WALL.w, WALL.h);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    p = progs.sheet;
    use(p, s);
    const reach = Math.hypot(W, H) / 2 / (s.z * dpr);
    sheets.forEach((q) => {
      if (Math.hypot(q.x - s.x, q.y - s.y) > reach + 400) return;
      bind(p, 8, 'tPrint', q.print);
      bind(p, 9, 'tPlate', q.plate);
      const a = (q.r * Math.PI) / 180;
      gl.uniform3f(p.u.uAt, q.x, q.y, a);
      gl.uniform1f(p.u.uTurn, a);
      gl.uniform2f(p.u.uSize, q.w, q.h);
      const [cx, cy, far, turn, tight] = q.curl;
      // there's a draft: it never quite lies still
      const air = Math.sin(s.t * 1.3 + q.x) * 0.5 + Math.sin(s.t * 2.9 + q.y) * 0.3 + Math.sin(s.t * 0.37 + q.x * 0.1) * 0.7;
      gl.uniform4f(p.u.uCurl, cx, cy, far + air * 2.2 + (s.gust || 0) * 16, tight + air * 0.5);
      gl.uniform1f(p.u.uFold, (turn * Math.PI) / 180);
      gl.uniform3f(p.u.uCore, ...q.core);
      gl.uniform1f(p.u.uSeen, 1);
      box(p, -q.w / 2 - PAD, -q.h / 2 - PAD, q.w / 2 + PAD, q.h / 2 + PAD);
    });
    if (s.rat) {
      if (!T.rat) {
        const r = ratPic();
        T.rat = tex(r.px, { w: r.w, h: r.h, mips: false });
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      }
      p = progs.rat;
      use(p, s);
      bind(p, 8, 'tPic', T.rat);
      const q = RAT_K;
      const [dx, dy] = [(s.rat.x - s.lx) * 0.12, (s.rat.y - s.ly) * 0.12];
      [[dx, dy, 1], [0, 0, 0]].forEach(([x, y, shade]) => {
        gl.uniform4f(p.u.uCel, s.rat.f, s.rat.flip ? 1 : 0, shade, 0);
        gl.uniform3f(p.u.uAt, s.rat.x - (RAT_W * q) / 2 + x, s.rat.y - RAT_H * q + y, 0);
        box(p, 0, 0, RAT_W * q, RAT_H * q);
      });
    }
    if (T.sign && s.y - reach < SIGN.y + SIGN.h) {
      p = progs.tube;
      use(p, s);
      bind(p, 8, 'tSign', T.sign);
      gl.uniform2f(p.u.uSize, SIGN.w, SIGN.h);
      gl.uniform3f(p.u.uAt, SIGN.x, SIGN.y, 0);
      box(p, -SIGN.w / 2, -SIGN.h / 2, SIGN.w / 2, SIGN.h / 2);
    }
    p = progs.air;
    use(p, s);
    gl.uniform1f(p.u.uFog, s.fog ?? 1);
    box(p, s.x - reach * 1.1, s.y - reach * 1.1, s.x + reach * 1.1, s.y + reach * 1.1);
    p = progs.dust;
    use(p, s);
    gl.uniform1f(p.u.uDpr, dpr);
    gl.blendFunc(gl.ONE, gl.ONE);
    corners(motes, 4);
    gl.drawArrays(gl.POINTS, 0, NM);
  };

  return {
    draw,
    size(w, h, k) {
      dpr = k;
      W = Math.max(1, Math.round(w * k));
      H = Math.max(1, Math.round(h * k));
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
    },
    // print: the poster's own canvas, fresh. plate: what's happened to it since
    hang(slot, print, plate, core = [0.86, 0.81, 0.70]) {
      const s = SPOT[slot];
      sheets.push({ ...s, curl: s.curl[0], print: tex(print), plate: tex(plate, { one: true }), core, slot });
    },
    // the sign: its picture (red the hot middle, green the glass, blue the glow, alpha the bad letter) and where the tubes run
    sign({ px, w, h, tubes }, color) {
      if (T.sign) gl.deleteTexture(T.sign);
      T.sign = tex(px, { w, h });
      const e = glow(tubes);
      gl.deleteTexture(T.neon);
      T.neon = tex(e.out, { w: e.w, h: e.h, float: true, mips: false });
      neonC = color;
    },
    // what's on it right now, kept (it has to be asked for straight after a draw)
    copy() {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      c.getContext('2d').drawImage(canvas, 0, 0);
      return c;
    },
    lost: () => gl.isContextLost(),
    end() {
      texs.forEach((t) => gl.deleteTexture(t));
      made.forEach((p) => gl.deleteProgram(p));
      gl.deleteBuffer(quad);
      gl.deleteBuffer(motes);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.width = 1;
      canvas.height = 1;
    },
  };
}
