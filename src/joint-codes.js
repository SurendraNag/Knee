// Doctor-only codes and grades beside cartilage and arthritis conditions (v0.33, for doctor review), like the AO/OTA codes
// beside breaks: an ICD-10-CM code for the joint and side, and the matching grade of the picture. The patient view never shows them.
// ok: the code was checked against the ICD-10-CM index; '?' marks codes a doctor still needs to check.
// The arthritis codes assume primary (not after-injury) osteoarthritis on one side; the clinician chooses the final code.

const OA_TYPES = new Set([81, 26, 82]), CD = (t) => (t >= 71 && t <= 78), OCD = 79, INFLAM = 83, GOUT = 84;
const SITE = { shoulder: 1, elbow: 2, wrist: 3, hand: 4, cmc: 4, hip: 5, knee: 6, ankle: 7 };
const JOINT_NAME = { shoulder: 'shoulder', elbow: 'elbow', wrist: 'wrist', hand: 'hand', cmc: 'thumb base (first CMC joint)', hip: 'hip', knee: 'knee', ankle: 'ankle and foot', cervical: 'neck (cervical)', thoracic: 'thoracic spine', lumbar: 'low back (lumbar)', sacral: 'sacroiliac / sacral region', tmj: 'jaw joint (TMJ)' };
// primary osteoarthritis, one side: [code stem, ok]; the side digit is added (1 right, 2 left)
const OA = { hip: ['M16.1', true], knee: ['M17.1', true], cmc: ['M18.1', true], shoulder: ['M19.01', true], elbow: ['M19.02', true], wrist: ['M19.03', true], hand: ['M19.04', true], ankle: ['M19.07', true], tmj: ['M26.64', false] };
const SPINE_OA = { cervical: 'M47.812', thoracic: 'M47.814', lumbar: 'M47.816', sacral: 'M47.818' };

// which joint a spot on a bone belongs to: by page, bone and (for long bones) which end
function jointOf(limb, id, p, box) {
  const fy = box ? (p[1] - box.min.y) / Math.max(box.max.y - box.min.y, 1e-6) : 0.5;
  if (limb === 'leg') {
    if (id === 'femur') return fy > 0.5 ? 'hip' : 'knee';
    if (id === 'tibia' || id === 'fibula') return fy > 0.5 ? 'knee' : 'ankle';
    if (id === 'patella') return 'knee';
    if (id === 'hip_bone') return 'hip';
    if (/^(talus|calcaneus|navicular|cuboid|cuneiforms|metatarsal_\d|toe_bones)$/.test(id)) return 'ankle';
  }
  if (limb === 'shoulder') {
    if (id === 'humerus') return fy > 0.5 ? 'shoulder' : 'elbow';
    if (id === 'scapula' || id === 'clavicle') return 'shoulder';
    if (id === 'radius' || id === 'ulna') return 'elbow';
  }
  if (limb === 'hand') {
    if (id === 'trapezium' || (id === 'metacarpal_1' && fy < 0.35)) return 'cmc';
    if (/^(radius|ulna|scaphoid|lunate|triquetrum|pisiform|trapezoid|capitate|hamate)$/.test(id)) return 'wrist';
    if (/^(metacarpal_\d|(thumb|index|middle|ring|little)_(proximal|middle|distal))$/.test(id)) return 'hand';
  }
  if (limb === 'spine') {
    if (/^c\d$/.test(id)) return 'cervical';
    if (/^t\d+$/.test(id)) return 'thoracic';
    if (/^l\d$/.test(id)) return 'lumbar';
    if (/^(sacrum|right_hip_bone|left_hip_bone)$/.test(id)) return 'sacral';
  }
  if (limb === 'head' && id === 'mandible') return 'tmj';
  return null;
}

// a few quick picks have their own code
const PICK_CODES = {
  'heberden-nodes': { code: 'M15.1', name: "Heberden's nodes (with arthropathy)", ok: true },
  'bouchard-nodes': { code: 'M15.2', name: "Bouchard's nodes (with arthropathy)", ok: true },
  'big-toe-arthritis': { code: 'M20.2', side: true, name: 'hallux rigidus', ok: true },
  'sacroiliitis': { code: 'M46.1', name: 'sacroiliitis, not elsewhere classified (axial spondyloarthritis: M45.-)', ok: true },
};

// limb: page; side: 'right' | 'left' (pages without a side switch: from the spot for the jaw, else none).
// Returns { code, name, grade, ok } or null.
export function jointCode(limb, id, type, p, box, key, side) {
  const fam = OA_TYPES.has(type) ? 'oa' : CD(type) ? 'cd' : type === OCD ? 'ocd' : type === INFLAM ? 'inflam' : type === GOUT ? 'gout' : null;
  if (!fam) return null;
  const j = jointOf(limb, id, p, box);
  // the jaw page has no side switch: +X is the body's left
  const sd = limb === 'head' ? (p[0] > 0 ? 2 : 1) : side === 'left' ? 2 : 1, sideName = sd === 2 ? 'left' : 'right';
  const grade = fam === 'oa' && !/^(cervical|thoracic|lumbar|sacral|tmj)$/.test(j || '') ? { 81: 'K-L 1–2', 26: 'K-L 3', 82: 'K-L 4' }[type]
    : fam === 'cd' ? `ICRS ${'1234'[(type - 71) % 4]}` : fam === 'ocd' ? 'ICRS OCD III' : '';
  const pick = key && PICK_CODES[key];
  if (pick && (fam === 'oa' || (key === 'sacroiliitis' && fam === 'inflam'))) return { code: pick.side ? `${pick.code}${sd}` : pick.code, name: pick.side ? `${pick.name}, ${sideName}` : pick.name, grade, ok: pick.ok };
  if (!j) return grade ? { code: '', name: '', grade, ok: true } : null;
  const where = `${JOINT_NAME[j]}${SITE[j] || j === 'tmj' ? `, ${sideName}` : ''}`;
  if (fam === 'oa') {
    if (SPINE_OA[j]) return { code: SPINE_OA[j], name: `spondylosis without myelopathy or radiculopathy, ${JOINT_NAME[j]}`, grade, ok: j !== 'sacral' };
    const [stem, ok] = OA[j]; return { code: `${stem}${sd}`, name: `${j === 'tmj' ? 'arthritis' : 'primary osteoarthritis'}, ${where}`, grade, ok };
  }
  if (fam === 'inflam') {
    if (j === 'sacral') return { code: 'M46.1', name: 'sacroiliitis, not elsewhere classified', grade, ok: true };
    if (/^(cervical|thoracic|lumbar)$/.test(j)) return { code: 'M45.9', name: 'ankylosing spondylitis, site unspecified (if that is the cause)', grade, ok: false };
    return { code: 'M06.9', name: 'rheumatoid arthritis, unspecified (other inflammatory arthritis has other codes)', grade, ok: true };
  }
  const site = SITE[j];
  if (fam === 'gout') return site ? { code: `M10.0${site}${sd}`, name: `idiopathic gout, ${where}`, grade, ok: true } : { code: /^(cervical|thoracic|lumbar|sacral)$/.test(j) ? 'M10.08' : 'M10.09', name: 'idiopathic gout, other site', grade, ok: false };
  if (!site) return grade ? { code: '', name: '', grade, ok: true } : null;
  if (fam === 'cd') {
    if (id === 'patella') return { code: `M22.4${sd}`, name: `chondromalacia patellae, ${sideName} knee`, grade, ok: true };
    return { code: `M94.2${site}${sd}`, name: `chondromalacia, ${where}`, grade, ok: true };
  }
  return { code: `M93.2${site}${sd}`, name: `osteochondritis dissecans, ${where}`, grade, ok: true };
}

export const GRADE_NOTE = 'Grades: K-L = Kellgren-Lawrence (osteoarthritis on X-ray), ICRS = International Cartilage Regeneration & Joint Preservation Society cartilage grade (like Outerbridge I to IV). The grade is the closest match to the picture, not a measurement.';
