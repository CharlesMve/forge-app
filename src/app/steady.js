// ============================================================================
// STEADY PROPS. The app keeps everything in one place, so any change at all runs
// the top of it again. This is what stops that from redrawing a whole tab each
// time: what a tab is given only counts as new when something in it is new.
//   · handlers (onStart, showToast…) keep one identity for good, and always call
//     the latest version
//   · an object made afresh with the same things in it is the same object
//   · functions a tab asks questions of while it draws (getExerciseMeta,
//     targetsFor) stay as they are: a new one means the answers changed
// ============================================================================
import { createElement, useRef } from 'react';

const ANSWERS = /^(get|targets)/;
// (a ref is one thing that both sides write to: it goes through as it is)
const plain = (v) => v !== null && typeof v === 'object' && !v.$$typeof && !('current' in v) && Object.getPrototypeOf(v) === Object.prototype;
const alike = (a, b) => {
  const k = Object.keys(a);
  return k.length === Object.keys(b).length && k.every((x) => Object.is(a[x], b[x]));
};

function handler(box, path, fn) {
  let q = box.fns[path];
  if (!q) {
    q = { now: fn };
    q.call = (...args) => q.now(...args);
    box.fns[path] = q;
  }
  q.now = fn;
  return q.call;
}
function hold(box, key, v) {
  if (typeof v === 'function') return ANSWERS.test(key) ? v : handler(box, key, v);
  if (!plain(v)) return v;
  const was = box.objs[key];
  if (was && was.raw === v) return was.out;
  let out = v;
  for (const k in v) {
    if (typeof v[k] !== 'function' || ANSWERS.test(k)) continue;
    if (out === v) out = { ...v };
    out[k] = handler(box, `${key}.${k}`, v[k]);
  }
  if (was && alike(was.out, out)) out = was.out;
  box.objs[key] = { raw: v, out };
  return out;
}

// the same element back for as long as nothing in it has changed
export function useSteady(node) {
  const ref = useRef(null);
  if (!ref.current) ref.current = { fns: {}, objs: {}, el: null };
  const box = ref.current;
  if (!node) return node;
  const props = {};
  for (const k in node.props) props[k] = hold(box, k, node.props[k]);
  if (box.el && box.el.type === node.type && alike(box.el.props, props)) return box.el;
  box.el = createElement(node.type, props);
  return box.el;
}
