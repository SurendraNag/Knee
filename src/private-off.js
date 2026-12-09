// No private parts (Suri, Dec 9 2026: "we don't need private parts at all for any gender; that blur is messy"). Instead of
// blurring the genitals, the skin there is smoothed into a plain, mannequin-like shape, and the genital organs and pubic hair
// are left out. Works in the whole-body model's frame (metres, +Y up, +Z front, midline x = 0); other models give their own
// private-region box (modesty.js REGIONS) and units, and are mapped onto it.
const BODY_C = [0, 0.825, 0.06];
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const GENITAL = /penis|glans|testis|testicular|epididym|scrot|spermatic|pubic hair|vulva|clitoris|labium|labia/i;

// P: Float32Array of positions (x, y, z), changed in place. region: that model's private box { c }, unit: its units per metre
// N (optional): the normals, set to face forward where the skin was moved (nScale: 127 for Int8 normals, 1 for floats)
export function flattenPrivate(P, { region = { c: BODY_C }, unit = 1, start = 0, count = P.length / 3, N = null, nScale = 1, floorZ = 0.012, liftTo = 0.772 } = {}) {
  const c = region.c, toB = (v, a) => (v - c[a]) / unit + BODY_C[a], fromB = (v, a) => (v - BODY_C[a]) * unit + c[a];
  // the front of the lower belly just above the region, on the midline: the smooth shape continues from it
  let zTop = -Infinity;
  for (let i = start; i < start + count; i++) {
    const x = toB(P[i * 3], 0), y = toB(P[i * 3 + 1], 1), z = toB(P[i * 3 + 2], 2);
    if (Math.abs(x) < 0.025 && Math.abs(y - 0.875) < 0.006) zTop = Math.max(zTop, z);
  }
  if (!isFinite(zTop)) return 0;
  let moved = 0;
  for (let i = start; i < start + count; i++) {
    let x = toB(P[i * 3], 0), y = toB(P[i * 3 + 1], 1), z = toB(P[i * 3 + 2], 2);
    const ax = Math.abs(x);
    if (ax > 0.07 || y > 0.885 || y < 0.66 || z < -0.035) continue;
    const wx = 1 - smooth(ax, 0.04, 0.068);
    // front profile: from the belly (zTop) curving back between the thighs
    const zp = floorZ + (zTop - 0.006 - floorZ) * smooth(y, 0.762, 0.885); // floorZ: higher for models cut above the crotch
    let nz = z - wx * Math.max(0, z - zp);
    // anything hanging below the crotch is lifted up to it
    let ny = y;
    const wl = 1 - smooth(ax, 0.03, 0.05);
    if (y < liftTo && nz > -0.03 && wl > 0) ny = y + wl * (liftTo - y); // liftTo: higher for models cut above the crotch
    if (nz !== z || ny !== y) {
      P[i * 3 + 1] = fromB(ny, 1); P[i * 3 + 2] = fromB(nz, 2); moved++;
      if (N) { // a smooth surface facing forward and a little down, like the skin around it
        const k = Math.min(1, Math.max(Math.abs(nz - z), Math.abs(ny - y)) * 120) * Math.max(wx, wl);
        let nx = N[i * 3] / nScale, nyy = N[i * 3 + 1] / nScale, nzz = N[i * 3 + 2] / nScale;
        nx += (x * 2 - nx) * k; nyy += (-0.25 - nyy) * k; nzz += (0.95 - nzz) * k;
        const l = Math.hypot(nx, nyy, nzz) || 1;
        N[i * 3] = (nx / l) * nScale; N[i * 3 + 1] = (nyy / l) * nScale; N[i * 3 + 2] = (nzz / l) * nScale;
      }
    }
  }
  return moved;
}
