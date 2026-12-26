// the Club page talks to the avatar renderer through AV
AV.render = (cfg, pose, frame, opts) => (cfg.cat ? CAT : FIG).render(cfg, pose, frame, opts); AV.FRAMES = FIG.FRAMES; AV.flexAt = FIG.flexAt; AV.eatAt = FIG.eatAt; AV.palette = FIG.palette;
// a finished picture as plain bytes: { data: rgba, tone: the light band of every pixel }. (Its colours are the same few
// dozen over and over, so each is only read once)
AV.pixels = (() => { const seen = new Map(), read = (h) => { let v = seen.get(h); if (v === undefined) { if (seen.size > 6000) seen.clear(); seen.set(h, (v = (255 << 24) | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16))); } return v; };
  return (px) => { const n = px.length, w = new Int32Array(n); for (let i = 0; i < n; i++) if (px[i]) w[i] = read(px[i]); return { data: new Uint8ClampedArray(w.buffer), tone: px.tone ? Int8Array.from(px.tone) : new Int8Array(n).fill(2) }; }; })();
if (typeof module !== 'undefined') module.exports = AV;
