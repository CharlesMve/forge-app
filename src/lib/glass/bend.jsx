// ============================================================================
// Bending the page behind a piece of glass. Only Chrome-type browsers can do it
// (Safari leaves the page straight, so there the rim is simply clear: see glass.css).
// A small picture says, for every point near the rim, how far in to look instead.
// ============================================================================
import { useLayoutEffect, useRef } from 'react';

export const BENDS = typeof navigator !== 'undefined' && /Chrom(e|ium)\//.test(navigator.userAgent) && !/iP(hone|ad|od)/.test(navigator.userAgent) && typeof CSS !== 'undefined' && CSS.supports('backdrop-filter', 'url(#a)');

const NS = 'http://www.w3.org/2000/svg';
const maps = new Map();
let defs = null;
let next = 0;

// one map per size: red is sideways, green is up and down, grey is "straight through"
function mapOf(w, h, r, deep) {
  const key = `${w}x${h}x${r}x${deep}`;
  if (maps.has(key)) return maps.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const im = g.createImageData(w, h);
  const D = im.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      const qx = Math.max(Math.abs(px) - (w / 2 - r), 0) * Math.sign(px);
      const qy = Math.max(Math.abs(py) - (h / 2 - r), 0) * Math.sign(py);
      const l = Math.hypot(qx, qy);
      let nx = 0;
      let ny = 0;
      let d = Math.max(Math.abs(px) - w / 2, Math.abs(py) - h / 2);
      if (l > 0.001) {
        nx = qx / l;
        ny = qy / l;
        d = l - r;
      }
      const s = 1 - Math.min(1, Math.max(0, -d / deep));
      const k = s * s * (0.35 + 0.65 * s);
      const i = (y * w + x) * 4;
      D[i] = Math.round(127.5 - nx * k * 127);
      D[i + 1] = Math.round(127.5 - ny * k * 127);
      D[i + 2] = 128;
      D[i + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  const url = c.toDataURL();
  maps.set(key, url);
  return url;
}

function make(tag, at, into) {
  const e = document.createElementNS(NS, tag);
  for (const k in at) e.setAttribute(k, at[k]);
  into.appendChild(e);
  return e;
}

function filterFor(w, h, r, deep, far) {
  if (!defs) {
    const svg = make('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute;pointer-events:none' }, document.body);
    defs = make('defs', {}, svg);
  }
  const id = `bend-${++next}`;
  const f = make('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, defs);
  make('feImage', { href: mapOf(w, h, r, deep), x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }, f);
  // red, green and blue go through on their own: they bend by slightly different amounts
  const only = { r: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', g: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', b: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' };
  for (const [k, z] of [['r', 0.965], ['g', 1], ['b', 1.035]]) {
    make('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: (2 * far * z).toFixed(1), xChannelSelector: 'R', yChannelSelector: 'G', result: `d${k}` }, f);
    make('feColorMatrix', { in: `d${k}`, type: 'matrix', values: only[k], result: k }, f);
  }
  make('feBlend', { in: 'r', in2: 'g', mode: 'screen', result: 'rg' }, f);
  make('feBlend', { in: 'rg', in2: 'b', mode: 'screen', result: 'all' }, f);
  // (the bend picks whole pixels: the softest blur takes the teeth off)
  make('feGaussianBlur', { in: 'all', stdDeviation: 0.5 }, f);
  return { id, node: f };
}

// goes inside a piece of glass, as its first child
export function Bend({ deep = 0.36, far = 0.42 }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let mine = null;
    const fit = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (w < 8 || h < 8 || (mine && mine.w === w && mine.h === h)) return;
      const r = Math.min(h / 2, w / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || h / 2);
      const old = mine;
      mine = { w, h, ...filterFor(w, h, r, Math.max(8, h * deep), h * far) };
      el.style.backdropFilter = `url(#${mine.id})`;
      old?.node.remove();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => {
      ro.disconnect();
      mine?.node.remove();
    };
  }, [deep, far]);
  return BENDS ? <i ref={ref} className="g-bend" aria-hidden="true" /> : null;
}
