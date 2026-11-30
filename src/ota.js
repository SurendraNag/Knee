// AO/OTA fracture codes, shown only to clinicians (never in the patient view), as a short tag beside a fracture.
// Source: Meinberg E, Agel J, Roberts C, et al. Fracture and Dislocation Classification Compendium 2018.
// J Orthop Trauma 2018;32(Suppl 1). The compendium may be used for educational and medical purposes without
// permission; only the codes are used here (no figures or text are copied). Not for commercial use without the
// publisher's permission.
//
// A code is worked out from where the break was tapped: the bone, then the segment along the bone (proximal 1,
// shaft 2, distal 3, by the compendium's "square" rule, approximated as a distance from each end of the scanned
// bone), and for a shaft break the type (A simple, C several pieces). Common injuries can name a finer code.
// `ok` marks codes read in the compendium text; the rest follow its numbering and wait for a doctor's check.

const BREAKS = new Set([22, 23, 24, 25]); // stress fracture, hairline crack, displaced break, several pieces
const SHATTERED = 25;
export const isFracture = (type) => BREAKS.has(type);

// Long bones, per page. axis: the bone's long axis in model space; top: which end of that axis is proximal
// ('max' or 'min'); prox, dist: segment lengths in cm (the end segment is about as long as the bone end is wide);
// partial: the page shows only the upper part of the bone, so there is no distal segment.
const LONG = {
  leg: {
    femur: { code: '3', axis: 1, top: 'max', prox: 7.5, dist: 8, ok: true },
    tibia: { code: '4', axis: 1, top: 'max', prox: 7, dist: 5.5, malleolus: 1.4, ok: true },
    fibula: { code: '4F', axis: 1, top: 'max', prox: 3.5, dist: 6, distCode: '44', ok: true },
    metatarsal_1: { code: '87.1.', axis: 2, top: 'min', prox: 1.4, dist: 1.4 },
    metatarsal_2: { code: '87.2.', axis: 2, top: 'min', prox: 1.2, dist: 1.2 },
    metatarsal_3: { code: '87.3.', axis: 2, top: 'min', prox: 1.2, dist: 1.2 },
    metatarsal_4: { code: '87.4.', axis: 2, top: 'min', prox: 1.2, dist: 1.2 },
    metatarsal_5: { code: '87.5.', axis: 2, top: 'min', prox: 1.4, dist: 1.2 },
  },
  shoulder: {
    humerus: { code: '1', axis: 1, top: 'max', prox: 5.2, dist: 5.5, ok: true },
    radius: { code: '2R', axis: 1, top: 'max', prox: 2.5, partial: true, ok: true },
    ulna: { code: '2U', axis: 1, top: 'max', prox: 3, partial: true, ok: true },
    clavicle: { code: '15.', axis: 0, top: 'max', prox: 2.7, dist: 2.7, clavicle: true },
  },
  hand: {
    radius: { code: '2R', axis: 1, top: 'min', prox: 2.5, dist: 3.2, ok: true },
    ulna: { code: '2U', axis: 1, top: 'min', prox: 3, dist: 2.5, ok: true },
    metacarpal_1: { code: '77.1.', axis: 1, top: 'min', prox: 1, dist: 1 },
    metacarpal_2: { code: '77.2.', axis: 1, top: 'min', prox: 1.2, dist: 1.2 },
    metacarpal_3: { code: '77.3.', axis: 1, top: 'min', prox: 1.2, dist: 1.2 },
    metacarpal_4: { code: '77.4.', axis: 1, top: 'min', prox: 1.1, dist: 1.1 },
    metacarpal_5: { code: '77.5.', axis: 1, top: 'min', prox: 1.1, dist: 1.1 },
  },
};
// Bones coded by bone (and finger) only
const WHOLE = {
  leg: { patella: '34', talus: '81', calcaneus: '82', navicular: '83', cuboid: '84', cuneiforms: '85', toe_bones: '88', hip_bone: '61/62' },
  shoulder: { scapula: '14', sternum: '16', upper_ribs: '16' },
  hand: { lunate: '71', scaphoid: '72', capitate: '73', hamate: '74', trapezium: '75', triquetrum: '76', pisiform: '76', trapezoid: '76' },
  spine: { right_hip_bone: '61', left_hip_bone: '61', sacrum: '61', ribs: '16', sternum: '16' },
};
const OK_WHOLE = new Set(['34', '81', '82', '72', '14', '16', '61', '61/62']); // bone numbers listed in the compendium's figure 1
const FINGERS = { thumb: 1, index: 2, middle: 3, ring: 4, little: 5 };
const PHALANX = { proximal: 1, middle: 2, distal: 3 };

// Finer codes for common injuries (catalog keys), checked first when the break sits in the same segment.
// ok: read in the compendium text.
export const COMMON_CODES = {
  'hip-fracture': { code: '31B', name: 'femoral neck', ok: true },
  'femoral-shaft-fracture': { code: '32A', name: 'femoral shaft, simple', ok: true },
  'kneecap-fracture': { code: '34', name: 'patella', ok: true },
  'shin-fracture': { code: '42A', name: 'tibial shaft, simple', ok: true },
  'open-fracture-shin': { code: '42A', name: 'tibial shaft, simple; open (grade with OTA-OFC)', ok: true },
  'ankle-fracture': { code: '44B', name: 'malleolar, lateral malleolus at the syndesmosis' },
  'tibial-plateau-fracture': { code: '41B', name: 'proximal tibia, partial articular (plateau)', ok: true },
  'distal-femur-fracture': { code: '33A', name: 'distal femur, extra-articular', ok: true },
  'pilon-fracture': { code: '43C', name: 'distal tibia, complete articular (pilon)', ok: true },
  'calcaneus-fracture': { code: '82', name: 'calcaneus', ok: true },
  'talus-fracture': { code: '81', name: 'talus', ok: true },
  'lisfranc-fracture': { code: '87.2.1', name: '2nd metatarsal base (tarsometatarsal joint)' },
  'acetabulum-fracture': { code: '62', name: 'acetabulum', ok: true },
  'humerus-shaft-fracture': { code: '12A', name: 'humeral shaft, simple', ok: true },
  'radial-head-fracture': { code: '2R1B', name: 'proximal radius, partial articular (radial head)' },
  'olecranon-fracture': { code: '2U1B1', name: 'proximal ulna, olecranon, partial articular', ok: true },
  'scapula-fracture': { code: '14', name: 'scapula', ok: true },
  'metatarsal-stress-fracture': { code: '87.2.2', name: '2nd metatarsal shaft' },
  'collarbone-fracture': { code: '15.2', name: 'clavicle shaft' },
  'humerus-neck-fracture': { code: '11A2', name: 'proximal humerus, surgical neck', ok: true },
  'distal-radius-fracture': { code: '2R3A2', name: 'distal radius, extra-articular simple (Colles: 2R3A2.2)', ok: true },
  'scaphoid-fracture': { code: '72', name: 'scaphoid', ok: true },
  'boxers-fracture': { code: '77.5.3', name: '5th metacarpal, distal (neck)' },
  'thumb-base-fracture': { code: '77.1.1B', name: 'thumb metacarpal base, partial articular (Bennett)' },
  'thumb-fracture': { code: '78.1.1', name: 'thumb proximal phalanx' },
  'pelvic-fracture': { code: '61A2', name: 'pelvic ring, stable, anterior arch' },
  'rib-fracture': { code: '16', name: 'thorax (ribs)', ok: true },
  'compression-fracture': { code: 'AO Spine L1 A1', name: 'L1 wedge compression' },
};

const segName = { 1: 'proximal', 2: 'shaft', 3: 'distal' };

// limb: page; id: structure id; type: injury type; p: tap point in the structure's own coordinates;
// box: the structure's bounding box ({ min, max } with .getComponent). Returns { code, name, ok } or null.
export function otaCode(limb, id, type, p, box, commonKey) {
  if (!isFracture(type)) return null;
  const auto = autoCode(limb, id, type, p, box);
  const c = commonKey && COMMON_CODES[commonKey];
  // a shaft break's own code already says simple or several pieces, which follows the doctor's choice of type
  if (c && auto && auto.code.split('/').some((a) => c.code.startsWith(a.replace(/[A-C]$/, ''))) && !(/[AC]$/.test(auto.code) && auto.code !== c.code)) return { ...c };
  return auto;
}

function autoCode(limb, id, type, p, box) {
  const L = LONG[limb]?.[id];
  if (L) {
    const lo = box.min.getComponent(L.axis), hi = box.max.getComponent(L.axis), v = p[L.axis];
    const fromTop = L.top === 'max' ? hi - v : v - lo, fromBottom = (hi - lo) - fromTop;
    let seg = 2;
    if (fromTop <= L.prox) seg = 1; else if (!L.partial && fromBottom <= L.dist) seg = 3;
    if (L.malleolus && fromBottom <= L.malleolus) return { code: '44', name: 'malleolar segment (inner ankle bone)', ok: true };
    if (seg === 3 && L.distCode) return { code: L.distCode, name: 'malleolar segment (outer ankle bone)', ok: true };
    if (L.clavicle) return { code: `${L.code}${seg}`, name: `clavicle, ${{ 1: 'inner end', 2: 'shaft', 3: 'outer end' }[seg]}` };
    const name = `${id.replace(/_(\d)$/, ' $1').replace(/_/g, ' ')}, ${segName[seg]}`;
    if (L.code.endsWith('.')) return { code: `${L.code}${seg}`, name };
    const t = seg === 2 ? (type === SHATTERED ? 'C' : 'A') : '';
    return { code: `${L.code}${seg}${t}`, name: `${name}${seg === 2 ? (t === 'C' ? ', several pieces' : ', simple') : ''}`, ok: !!L.ok };
  }
  const w = WHOLE[limb]?.[id];
  if (w) return { code: w, name: id.replace(/_/g, ' '), ok: OK_WHOLE.has(w) };
  const ph = limb === 'hand' && /^(thumb|index|middle|ring|little)_(proximal|middle|distal)$/.exec(id);
  if (ph) { const n = ph[2] === 'distal' && ph[1] === 'thumb' ? 2 : PHALANX[ph[2]]; return { code: `78.${FINGERS[ph[1]]}.${n}`, name: `${ph[1]} ${ph[2]} phalanx` }; }
  if (limb === 'spine' && /^[ctl]\d+$/.test(id) && type !== 22) return { code: `AO Spine ${id.toUpperCase()}`, name: `vertebra ${id.toUpperCase()}; type (A, B, C) by the doctor` };
  return null;
}

export const OTA_CREDIT = 'AO/OTA Fracture and Dislocation Classification Compendium 2018 (J Orthop Trauma 2018;32 Suppl 1). Codes only, for education.';
