// Pain map -> injury view. A patient's pain marks (pain.html, whole body in metres) are carried to the region page
// that shows that part (leg, shoulder, hand, spine, head; cm, right side) inside the link (#pm=...), never a server.
// FIT: body -> page similarity transform (p_page = s * R * p_body + t), fitted on matching bones by
// scripts/fit-pain-maps.mjs (mean bone error 0.3 to 1.5 cm). The left side is mirrored first (the pages show a right
// leg, arm or hand and mirror the picture for the left).
import { encode, decode } from './cases.js';

export const FIT = {"leg":{"s":100.3915,"R":[[1,-0.0011,-0.0094],[0.0011,1,0.0013],[0.0094,-0.0013,1]],"t":[7.2821,-45.2855,2.1315]},"hand":{"s":88.4744,"R":[[-1,-0.005,-0.0001],[0.005,-1,-0.0059],[-0.0001,-0.0059,1]],"t":[-21.7973,78.5088,-1.0474]},"shoulder":{"s":97.561,"R":[[0.9988,-0.0474,0.0143],[0.0469,0.9983,0.0343],[-0.0159,-0.0335,0.9993]],"t":[23.6752,-134.22,6.3136]},"spine":{"s":99.9243,"R":[[1,-0.0005,-0.0007],[0.0005,1,0.0048],[0.0006,-0.0048,1]],"t":[0.0692,-99.7666,5.4774]},"head":{"s":99.4112,"R":[[0.9995,-0.0062,0.0296],[0.0062,1,-0.0008],[-0.0296,0.001,0.9996]],"t":[1.1043,-159.0909,1.8331]}};

export const PAGE_NAME = { leg: 'Leg', shoulder: 'Shoulder and elbow', hand: 'Hand and wrist', spine: 'Spine, chest and pelvis', head: 'Skull and face' };
export const PAGE_FILE = { leg: 'leg.html', shoulder: 'shoulder.html', hand: 'hand.html', spine: 'spine.html', head: 'head.html' };
const SIDED = new Set(['leg', 'shoulder', 'hand']);

// which page shows a point, from the body segment the pain map found for it (pain.js nearestAxis) and the point itself
export function pageFor(seg, t, p) {
  switch (seg) {
    case 'head': return 'head';
    case 'neck': return 'spine';
    case 'upperarm': return 'shoulder';
    case 'forearm': return t < 0.3 ? 'shoulder' : 'hand';
    case 'hand': return 'hand';
    case 'thigh': case 'shin': case 'foot': return 'leg';
    case 'trunk': {
      const ax = Math.abs(p.x);
      if (p.y > 1.33 && ax > 0.11) return 'shoulder'; // top and front or back of the shoulder
      if (p.y < 0.97 && ax > 0.045) return 'leg'; // groin, outer hip, buttock: the hip is on the leg page
      return 'spine';
    }
  }
  return 'spine';
}
export const sideOf = (page, p) => (SIDED.has(page) ? (p.x > 0 ? 'left' : 'right') : null);

// body point (metres) -> page point (cm); x is mirrored for the left side of a sided page
export function toPage(page, p, side) {
  const f = FIT[page], x = side === 'left' ? -p.x : p.x, v = [x, p.y, p.z];
  return [0, 1, 2].map((i) => f.s * (f.R[i][0] * v[0] + f.R[i][1] * v[1] + f.R[i][2] * v[2]) + f.t[i]);
}

// page point (cm) -> body point (metres), the inverse of toPage; with dir = true, a direction (a skin normal)
export function fromPage(page, q, side, dir = false) {
  const f = FIT[page], d = dir ? q : [0, 1, 2].map((i) => (q[i] - f.t[i]) / f.s);
  const v = [0, 1, 2].map((i) => f.R[0][i] * d[0] + f.R[1][i] * d[1] + f.R[2][i] * d[2]); // R is a rotation: R^-1 = R^T
  if (side === 'left') v[0] = -v[0];
  return v;
}

// payload carried to the page: { v, pg, sd, d, st, g, m: [[number, kind, level, types, when, where, note, flat]] }
// flat = page points in mm, delta-coded
export async function packFor(page, side, info, marks) {
  const m = marks.map((k) => { const flat = []; let a = 0, b = 0, c = 0; for (const q of k.pts) { const x = Math.round(q[0] * 10), y = Math.round(q[1] * 10), z = Math.round(q[2] * 10); flat.push(x - a, y - b, z - c); a = x; b = y; c = z; }
    return [k.n, k.kind === 'area' ? 1 : 0, k.level, k.types, k.when, k.where, k.note || '', flat, Math.round(k.r * 10)]; });
  return encode({ v: 1, pg: page, sd: side || undefined, d: info.d, st: info.st || 0, g: info.g || '', m });
}
export async function unpack(code) {
  const s = await decode(code);
  return { page: s.pg, side: s.sd || null, date: s.d, started: s.st || 0, message: String(s.g || '').slice(0, 600),
    marks: (s.m || []).slice(0, 30).map(([n, kind, level, types, when, where, note, flat, r]) => {
      const pts = []; let x = 0, y = 0, z = 0; for (let i = 0; i + 2 < (flat || []).length && pts.length < 240; i += 3) { x += flat[i]; y += flat[i + 1]; z += flat[i + 2]; pts.push([x / 10, y / 10, z / 10]); }
      return { n: n | 0, kind: kind ? 'area' : 'spot', level: Math.max(0, Math.min(10, level | 0)), types: types | 0, when: when | 0, where: String(where || '').slice(0, 120), note: String(note || '').slice(0, 160), pts, r: Math.max(0.5, Math.min(10, (r || 15) / 10)) };
    }).filter((k) => k.pts.length) };
}

// the words on the pain map (same order as in pain.js, so the bit numbers match)
export const TYPES = ['Sharp or stabbing', 'Dull ache', 'Burning', 'Throbbing', 'Shooting or spreading', 'Tingling, pins and needles', 'Numb', 'Stiff', 'Sore to touch', 'Cramping'];
export const WHEN = ['All the time', 'When moving', 'When resting', 'At night', 'In the morning', 'Sitting', 'Standing or walking', 'Lifting or bending'];
export const STARTED = ['', 'today', 'in the last few days', '1 to 4 weeks ago', '1 to 3 months ago', '3 to 12 months ago', 'more than a year ago'];
export const bitList = (n, words) => words.filter((_, i) => n & (1 << i));
