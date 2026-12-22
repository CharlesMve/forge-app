// ============================================================================
// THE WHOLE SCREEN, on an iPhone home-screen app.
// iOS hands an installed app a window that's short by the height of the status
// bar (62pt on a Pro Max) for as long as the page itself isn't as tall as the
// screen, and nothing can be drawn in what's missing: a black strip at the bottom.
// Our pages are fixed layers, so the document has no height of its own; the CSS
// gives it the height of the screen (index.html and pager.css). This watches that
// it worked, and puts it right after the keyboard, a rotation or a trip to another app.
// ============================================================================
const root = document.documentElement;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const statusBar = () => parseFloat(getComputedStyle(root).getPropertyValue('--sat')) || 0;
const typing = () => {
  const el = document.activeElement;
  return Boolean(el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable));
};
// Only that one fault: upright, no keyboard, and missing exactly a status bar's worth
export const isShort = () => {
  const bar = statusBar();
  if (bar < 10 || window.innerWidth > window.innerHeight || typing()) return false;
  return Math.abs(window.screen.height - window.innerHeight - bar) <= 6;
};

// The page itself never scrolls (every tab scrolls inside its own pane)
const settle = () => {
  if (!typing() && (window.scrollX || window.scrollY)) window.scrollTo(0, 0);
};

let busy = false;
let misses = 0; // a phone that won't budge isn't asked forever
async function heal() {
  settle();
  if (busy || misses >= 4 || !isShort()) return;
  busy = true;
  try {
    // a hair taller than the screen, then a change of height that makes iOS measure again
    root.dataset.tall = '';
    await wait(260);
    for (let i = 0; i < 3 && isShort(); i++) {
      root.dataset.flat = '';
      void root.offsetHeight;
      if (i) await wait(40);
      delete root.dataset.flat;
      void root.offsetHeight;
      await wait(320);
    }
  } finally {
    misses = isShort() ? misses + 1 : 0;
    busy = false;
    settle();
  }
}

export function fillTheScreen() {
  if (window.navigator.standalone !== true) return;
  root.dataset.installed = '';
  // iOS takes a moment after launch to hand over the rest; the tab bar waits for it instead of jumping
  if (isShort()) {
    root.dataset.settling = '';
    const t0 = Date.now();
    const look = () => {
      if (isShort() && Date.now() - t0 < 900) return setTimeout(look, 50);
      delete root.dataset.settling;
      return heal();
    };
    look();
  }
  const later = (ms) => () => setTimeout(heal, ms);
  window.addEventListener('load', later(1200));
  window.addEventListener('pageshow', later(700));
  window.addEventListener('orientationchange', later(700));
  window.addEventListener('resize', later(500));
  window.addEventListener('focusout', later(450));
  window.addEventListener('scroll', settle, { passive: true });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && setTimeout(heal, 700));
}
