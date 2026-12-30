// ============================================================================
// WHERE THIS IS RUNNING. Vexel is for an iPhone's Home Screen: anywhere else you
// get the title screen and how to get it there (components/GetApp.jsx).
// ============================================================================

// Android and iPad are kept out for now. To let one in, take it off this list
const SHUT = ['android', 'ipad', 'computer'];

export function deviceOf({ ua = '', touch = 0, small = 9999 } = {}) {
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  if (/Android/i.test(ua)) return 'android';
  // (Safari on an iPad says it's a Mac, and so does an iPhone that's been asked for the desktop site)
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return small < 500 ? 'iphone' : 'ipad';
  return 'computer';
}
// How this iPhone browser gets a page onto the Home Screen (each one checked against Apple's guide for it).
//   '27' '26' '18' '17'   Safari on that iOS: the button's somewhere else in nearly every one
//   'chrome'              Chrome has its own Share button, by the address
//   'safari'              somewhere that can't do it (inside another app, or another browser): Safari can
// (Safari says which one it is; the iOS version next to it has said 18 ever since 18, so that one's no use)
export const IOS = ['27', '26', '18', '17'];
export function wayOf(ua = '') {
  if (/CriOS/.test(ua)) return 'chrome';
  if (/FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|Ddg\/|Brave|GSA\/|YaBrowser/.test(ua) || !/Safari\//.test(ua) || !/Version\//.test(ua)) return 'safari';
  if (/FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|Bytedance|Line\/|Twitter|LinkedIn|Pinterest|Reddit|Discord/i.test(ua)) return 'safari';
  const v = Number((ua.match(/Version\/(\d+)/) || [])[1]) || 27;
  return IOS.find((x) => v >= Number(x)) || '17';
}

export const installed = () => window.navigator.standalone === true || Boolean(window.matchMedia?.('(display-mode: standalone)').matches);

// null: come in. Otherwise { device, way }
export function gateNow() {
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) return null; // (building it on your own computer)
  const ua = window.navigator.userAgent;
  const device = deviceOf({ ua, touch: window.navigator.maxTouchPoints || 0, small: Math.min(window.screen.width, window.screen.height) });
  if (SHUT.includes(device)) return { device, way: null };
  return installed() ? null : { device, way: wayOf(ua) };
}
