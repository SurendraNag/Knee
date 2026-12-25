// Meshy's stance of the athlete figure (Suri's model, Dec 19 2026) as whole-body rig pose values, found by matching the posed
// whole-body skin to the figure's surface: degrees, sa from straight down, fp 0 = palms forward, on top of the rig's rest
// (BODY_REST with sa = the rig's own arm angle, fp/fc/ft 0). scripts/build-figure.mjs unposes the figure from it, and
// scripts/check-figure.cjs poses the figure back into it to know the skin's natural size.
export const FIGURE_FIT = { sfR: -3, saR: 40.2, efR: 3, fpR: 95, wfR: -9, hfR: -0.5, haR: 4.5, hrR: -15, kfR: -0.2, afR: -1.2,
  sfL: -3.8, saL: 40.2, efL: 4.5, fpL: 95, wfL: -9.8, haL: 4.5, hrL: -15, kfL: 0.8, afL: -0.8 };
// the rig's rest in the same terms
export const figureIdent = (rig, BODY_REST) => { const o = { ...BODY_REST }; for (const s of ['R', 'L']) Object.assign(o, { [`sa${s}`]: rig.alpha[s] * 180 / Math.PI, [`fp${s}`]: 0, [`fc${s}`]: 0, [`ft${s}`]: 0 }); return o; };
