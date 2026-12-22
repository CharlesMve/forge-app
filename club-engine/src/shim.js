// the Club page talks to the avatar renderer through AV
AV.render = (cfg, pose, frame, opts) => (cfg.cat ? CAT : FIG).render(cfg, pose, frame, opts); AV.FRAMES = FIG.FRAMES; AV.palette = FIG.palette;
if (typeof module !== 'undefined') module.exports = AV;
