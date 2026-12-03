// Healing week by week (v0.44, for doctor review). A timeline from the day of the injury through remodelling, with the
// typical stages, plain-language milestones (weight-bearing, cast off, back to work, back to sport) and complications that
// can be shown on purpose (slow healing, non-union, malunion, infection, DVT, stiffness, implant problems and others).
// Every time here is a TYPICAL RANGE for an adult, from teaching sources and consensus; '?' marks a figure not yet checked
// against its source by a clinician. Healing varies with age, smoking, diabetes, how bad the injury is and the treatment.
// Illustrative only: it is not a prediction for any one person.
import { STRUCTURES, LIMB } from './limbs.js';
import { T, injuryKind, isTreatment, sevOf } from './injuries.js';

// ---------- sources (shown to clinicians only) ----------
export const SOURCES = {
  rch: { cite: 'Royal Children\'s Hospital Melbourne, Fracture education: fracture healing', url: 'https://www.rch.org.au/fracture-education/fracture_healing/', note: 'Stages: inflammatory (hours to days), reparative (days to weeks), remodelling (months to years); new bone on X-ray from 7 to 10 days in children; children heal faster.' },
  statpearls: { cite: 'Sheen JR, Mabrouk A, Garla VV. Fracture Healing Overview. StatPearls, 2023', url: 'https://www.ncbi.nlm.nih.gov/books/NBK551678/', note: 'Granulation tissue within 2 weeks; remodelling continues for months to years after union; failed or delayed healing in up to 10% of fractures.' },
  zura: { cite: 'Zura R et al. Epidemiology of fracture nonunion in 18 human bones. JAMA Surg 2016;151(11):e162775', url: 'https://doi.org/10.1001/jamasurg.2016.2775', note: 'Non-union about 5% of fractures overall, higher in the tibia, femur and scaphoid (?: figures not re-read, source page was blocked).' },
  grindem: { cite: 'Grindem H et al. Simple decision rules can reduce reinjury risk by 84% after ACL reconstruction. Br J Sports Med 2016;50:804-8', url: 'https://doi.org/10.1136/bjsports-2016-096031', note: 'Returning to level I sport before 9 months was linked with more knee reinjuries; each month of delay up to 9 months lowered the rate (?: figures not re-read, source page was blocked).' },
  teaching: { cite: 'Typical union and recovery times taught in orthopaedic training (e.g. McRae, Orthopaedics and Fractures; AO principles)', url: '', note: 'Bone-by-bone union ranges and milestone timings are typical teaching values (?), to be checked and adjusted by a treating surgeon.' },
};

// ---------- how long a break takes to join (adult, weeks, typical range) ----------
// By the common injury it came from (quick pick key), then by bone. Long bones heal faster near their ends (spongy bone)
// than in the middle of the shaft.
const UNION_BY_KEY = {
  'hip-fracture': [12, 16], 'femoral-shaft-fracture': [16, 24], 'distal-femur-fracture': [12, 16], 'shin-fracture': [16, 24],
  'tibial-plateau-fracture': [10, 14], 'pilon-fracture': [12, 16], 'ankle-fracture': [6, 8], 'kneecap-fracture': [6, 8],
  'calcaneus-fracture': [10, 14], 'talus-fracture': [8, 12], 'lisfranc-fracture': [8, 12], 'jones-fracture': [8, 12],
  'metatarsal-stress-fracture': [6, 8], 'acetabulum-fracture': [8, 12], 'collarbone-fracture': [6, 12],
  'humerus-neck-fracture': [6, 8], 'humerus-shaft-fracture': [10, 14], 'radial-head-fracture': [4, 6], 'olecranon-fracture': [6, 8],
  'scapula-fracture': [6, 8], 'scaphoid-fracture': [8, 12], 'distal-radius-fracture': [6, 8], 'boxers-fracture': [4, 6],
  'thumb-base-fracture': [6, 8], 'thumb-fracture': [4, 6], 'compression-fracture': [8, 12], 'rib-fracture': [6, 8],
  'pelvic-fracture': [8, 12], 'cheekbone-fracture': [4, 6], 'jaw-fracture': [4, 6], 'skull-fracture': [8, 12],
};
const UNION_BY_BONE = [
  [/^femur$/, [16, 24], [10, 14]], [/^tibia$/, [16, 24], [8, 12]], [/^fibula$/, [6, 8]], [/^patella$/, [6, 8]],
  [/hip_bone|sacrum/, [8, 12]], [/^talus$/, [8, 12]], [/^calcaneus$/, [10, 14]], [/navicular/, [8, 12]],
  [/cuboid|cuneiform/, [6, 8]], [/^metatarsal/, [6, 8]], [/^toe/, [4, 6]],
  [/^humerus$/, [10, 14], [6, 8]], [/^(radius|ulna)$/, [10, 14], [6, 8]], [/^clavicle$/, [6, 12]], [/^scapula$/, [6, 8]],
  [/^scaphoid$/, [8, 12]], [/lunate|triquetrum|pisiform|trapez|capitate|hamate/, [6, 8]], [/^metacarpal/, [4, 6]],
  [/_(proximal|middle|distal)$/, [3, 5]], [/rib|stern/, [6, 8]], [/^(c\d|t\d+|l\d)$|vert/, [8, 12]],
  [/zygom|mandib|maxill|nasal/, [4, 6]], [/front|pariet|tempor|occip|sphen|ethm/, [8, 12]],
];
const LONG = /^(femur|tibia|humerus|radius|ulna)$/;
const FRACTURES = new Set([T.HAIRLINE, T.STRESS, T.DISPLACED, T.SHATTERED, T.DRAWN]);
const NO_HEAL = /tooth|teeth/;

// where on the bone (0..1 along its height) is filled in by the page, so a long bone's shaft and ends can differ
export function unionRange(inj, along = 0.5) {
  if (inj.k && UNION_BY_KEY[inj.k]) return UNION_BY_KEY[inj.k];
  for (const [re, shaft, end] of UNION_BY_BONE) if (re.test(inj.id)) return end && LONG.test(inj.id) && (along < 0.2 || along > 0.8) ? end : shaft;
  return [6, 12];
}

// ---------- the timeline's scale ----------
// stops in weeks: day 0, day 3, then weekly to 4 weeks, then wider steps to 2 years
export const STOPS = [0, 3 / 7, 1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 26, 39, 52, 78, 104];
export function weekLabel(w) {
  if (w <= 0) return 'Day of the injury';
  if (w < 1) return `Day ${Math.round(w * 7)}`;
  if (w < 13) return `Week ${Math.round(w)}`;
  if (w < 52) return `${Math.round(w / 4.345)} months`;
  return w < 78 ? '1 year' : w < 104 ? '18 months' : '2 years';
}
const wk = (a, b = a) => (a === b ? fmtW(a) : `${fmtW(a)} to ${fmtW(b)}`.replace(/ weeks to (\d+) weeks/, ' to $1 weeks').replace(/ months to (\d+) months/, ' to $1 months'));
function fmtW(w) { w = Math.round(w * 10) / 10; if (w < 1) return `${Math.max(1, Math.round(w * 7))} days`; if (w <= 16) return `${Math.round(w)} weeks`; return w < 100 ? `${Math.round(w / 4.345)} months` : `${Math.round(w / 52)} years`; }
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1))); return t * t * (3 - 2 * t); };

// ---------- complications ----------
// visual: what changes on the model. sayPt: for everyone; signs: what to watch for; dr: clinician-only rate and source.
export const COMPLICATIONS = {
  delayed: { label: 'Slow healing (delayed union)', short: 'Slow healing', visual: 'Healing on the model slows down.',
    sayPt: 'The bone is taking longer than usual to join. Most still heal with more time and protection; sometimes extra treatment helps. Smoking, diabetes and some medicines slow healing.',
    signs: 'Pain at the break that is not easing when expected.', dr: 'Failed or delayed healing in up to 10% of fractures.', src: 'statpearls' },
  nonunion: { label: 'Bone not joining (non-union)', short: 'Non-union', visual: 'The break line stays open and only a little new bone forms.',
    sayPt: 'The bone has not joined after many months (usually 6 to 9). A gap stays, and it often hurts or moves when used. It can usually be treated, for example with an operation that adds bone graft or firmer fixing.',
    signs: 'Pain, movement or a click at the break many months on.', dr: 'About 5% of fractures overall; higher in the tibia, femur and scaphoid (?).', src: 'zura' },
  malunion: { label: 'Healed out of line (malunion)', short: 'Malunion', visual: 'The bone joins with the pieces still out of line.',
    sayPt: 'The bone has joined, but bent, turned or a little shorter than before. Small differences often cause no trouble; larger ones can change how the limb works and can be corrected with an operation.',
    signs: 'A visible bend or turn, a limp, or a joint that moves differently.', dr: 'Depends on bone, displacement and treatment (?).', src: 'teaching' },
  infection: { label: 'Infection', short: 'Infection', visual: 'An inflamed red area shows around the break.',
    sayPt: 'Germs have got into the wound or around the bone or metal. It needs treatment straight away with antibiotics, and sometimes another operation to clean it.',
    signs: 'Increasing redness, heat or swelling, fluid or pus from the wound, fever, or pain that gets worse instead of better: contact your team the same day.', dr: 'About 1 to 2% after fixing a closed fracture; much higher in severe open fractures (?).', src: 'teaching' },
  dvt: { label: 'Blood clot in a leg vein (DVT)', short: 'Blood clot (DVT)', visual: 'Shown in words only.', leg: true,
    sayPt: 'A clot can form in a deep vein of the leg when the leg is still and swollen. Moving the feet and ankles, walking when allowed and blood-thinning medicine when advised lower the risk.',
    signs: 'A swollen, painful, warm calf. Chest pain or sudden breathlessness is an emergency: call emergency services.', dr: 'Risk highest after hip fracture, pelvic and lower limb surgery and joint replacement; prophylaxis per local protocol (?).', src: 'teaching' },
  stiffness: { label: 'Stiff joint', short: 'Stiffness', visual: 'Shown in words only.',
    sayPt: 'The joint near the injury stays stiff after the cast or after surgery. Exercises guided by a physiotherapist usually help a lot; a few people need a small operation to free it.',
    signs: 'Movement not improving week to week with exercises.', dr: 'Common after immobilisation and intra-articular injury (?).', src: 'teaching' },
  implant: { label: 'Metal loosening or breaking', short: 'Implant problem', visual: 'The metal is shown loosened (tinted orange).', metal: true,
    sayPt: 'A screw can back out or a plate or rod can bend or break, usually when the bone has not joined and takes too much load. It may need another operation.',
    signs: 'New pain, a clunk, or a lump where a screw is.', dr: 'Usually secondary to non-union or overload (?).', src: 'teaching' },
  avn: { label: 'Loss of blood supply (avascular necrosis)', short: 'Avascular necrosis', visual: 'Shown in words only.', avn: true,
    sayPt: 'Part of the bone loses its blood supply and slowly weakens or collapses, months or even a year or two later. It is a known risk with breaks of the hip, the scaphoid in the wrist and the talus in the ankle.',
    signs: 'Pain returning in the joint after it had settled.', dr: 'Risk depends on the fracture pattern and displacement (femoral neck, scaphoid proximal pole, talar neck) (?).', src: 'teaching' },
  arthritis: { label: 'Arthritis later', short: 'Later arthritis', visual: 'Shown in words only.', joint: true,
    sayPt: 'When a break goes into a joint, the joint surface can wear faster over the years (post-traumatic arthritis), even after a good repair.',
    signs: 'Aching and stiffness in the joint years later.', dr: 'Higher with joint step-off and cartilage damage (?).', src: 'teaching' },
  crps: { label: 'Long-lasting pain (CRPS)', short: 'CRPS', visual: 'Shown in words only.',
    sayPt: 'Rarely, pain becomes much stronger and longer than expected, with burning, swelling, and colour or temperature changes in the hand or foot (complex regional pain syndrome). Early treatment and keeping the limb moving help.',
    signs: 'Burning pain, skin colour or temperature change, or touch that hurts far more than it should.', dr: 'Most often after wrist fractures (?).', src: 'teaching' },
  retear: { label: 'Re-injury or re-tear', short: 'Re-tear', visual: 'Shown in words only.', soft: true,
    sayPt: 'A healing ligament, tendon, muscle or graft can tear again, most often when sport or heavy work starts before strength and control are back.',
    signs: 'A new pop, giving way or sudden swelling.', dr: 'For ACL reconstruction: reinjury risk falls with each month of delay to 9 months and with passing return-to-sport tests (?).', src: 'grindem' },
};

// ---------- plans: the stages and milestones for one injury ----------
const P = (from, to, name, say, xray) => ({ from, to, name, say, xray });
const M = (at, label, range, say) => ({ at, label, range, say });

function boneRegion(id) {
  if (LIMB === 'leg') return 'leg';
  if (LIMB === 'spine' && /hip_bone|sacrum/.test(id)) return 'leg';
  if (LIMB === 'hand' || LIMB === 'shoulder') return 'arm';
  return 'other';
}
const ARTICULAR = new Set(['tibial-plateau-fracture', 'pilon-fracture', 'acetabulum-fracture', 'calcaneus-fracture', 'distal-radius-fracture', 'thumb-base-fracture', 'radial-head-fracture', 'olecranon-fracture', 'kneecap-fracture', 'ankle-fracture', 'talus-fracture', 'lisfranc-fracture']);
const AVN = /^(hip-fracture|talus-fracture|scaphoid-fracture)$/;

// list: all injuries (to find the treatment on the same structure); along: 0..1 height of the spot on its bone
export function planFor(inj, list = [], along = 0.5) {
  if (!inj || isTreatment(inj.type)) return null;
  const kind = injuryKind(inj.id), tx = list.filter((x) => x.id === inj.id && isTreatment(x.type)).map((x) => x.type);
  const sv = sevOf(inj), s = sv / 100;
  if (kind === 'bone') {
    if (NO_HEAL.test(inj.id)) return null;
    if (tx.includes(T.REPLACE) && (FRACTURES.has(inj.type) || [T.ARTHRITIS, T.OA1, T.OA3, T.INFLAM].includes(inj.type))) return replacePlan(inj);
    if (FRACTURES.has(inj.type)) return fracturePlan(inj, tx, along, s);
    if (inj.type === T.BRUISE) return simplePlan(inj, 'Bone bruise', [6, 12], 'bone bruise', s, { visual: 'soft' });
    if (inj.type === T.DISLOC) return dislocPlan(inj);
    return null;
  }
  const short = STRUCTURES[inj.id]?.short || 'tissue';
  if (kind === 'ligament') {
    if (tx.includes(T.GRAFT)) return graftPlan(inj);
    if (inj.type === T.G1) return simplePlan(inj, 'Mild sprain', [1, 3], short, s, { visual: 'soft' });
    if (inj.type === T.G2) return simplePlan(inj, 'Partial tear', [3, 6], short, s, { visual: 'soft' });
    if (inj.type === T.G3) return /^(acl|pcl)$/.test(inj.id) ? cruciatePlan(inj) : simplePlan(inj, 'Complete tear', [6, 12], short, s, { visual: 'soft', brace: true });
  }
  if (kind === 'tendon') {
    if (inj.type === T.TENDINO) return tendinoPlan(inj);
    if (inj.type === T.G2) return simplePlan(inj, 'Partial tendon tear', [6, 12], short, s, { visual: 'soft' });
    if (inj.type === T.G3) return tendonTearPlan(inj, short);
  }
  if (kind === 'muscle') {
    if (inj.type === T.STRAIN) return simplePlan(inj, 'Muscle strain', [1 + 3 * s, 3 + 5 * s], short, 0.5, { visual: 'soft' });
    if (inj.type === T.MTEAR) return simplePlan(inj, 'Complete muscle tear', [8, 16], short, s, { visual: 'soft' });
    if (inj.type === T.CONTUSION) return simplePlan(inj, 'Bruised muscle', [1, 6], short, s, { visual: 'soft' });
  }
  if (kind === 'meniscus' || kind === 'labrum') return simplePlan(inj, 'Tear managed without surgery', [6, 8], short, s, { visual: 'none', noHeal: true });
  if (kind === 'skin' && (inj.type === T.CUT || inj.type === T.GRAZE)) return skinPlan(inj);
  if (kind === 'nerve' && (inj.type === T.NBRUISE || inj.type === T.NCUT)) return nervePlan(inj);
  return null;
}

// a broken bone, with or without a cast, plate, screws or a rod
function fracturePlan(inj, tx, along, s) {
  const [lo, hi] = unionRange(inj, along);
  const stress = inj.type === T.STRESS || inj.type === T.HAIRLINE ? 0.85 : 1;
  const U = (lo + (hi - lo) * s) * stress; // where in the range: worse breaks toward the top
  const region = boneRegion(inj.id);
  const how = tx.includes(T.ROD) ? 'rod' : tx.includes(T.PLATE) || tx.includes(T.SCREWS) ? 'plate' : tx.includes(T.CAST) ? 'cast' : tx.includes(T.BRACE) ? 'brace' : 'none';
  const op = how === 'rod' || how === 'plate';
  const title = { rod: 'Break fixed with a rod (nail)', plate: how === 'plate' && tx.includes(T.PLATE) ? 'Break fixed with a plate and screws' : 'Break fixed with screws', cast: 'Break in a cast', brace: 'Break in a brace or splint', none: 'Break healing' }[how];
  const phases = [
    P(0, 1, 'Bleeding and swelling', 'A blood clot forms around the break and the area swells and bruises. This clot is where healing starts. Pain is usually worst in the first few days; raising the limb and cold packs help.', 'The break line is sharp and clear.'),
    P(1, Math.max(2, 0.35 * U), 'Soft bridge (soft callus)', 'Soft, gristle-like tissue (soft callus) grows across the break and holds the ends loosely. It is not strong yet, so the bone still needs protecting.', 'Little shows yet: the soft bridge is almost invisible on an X-ray.'),
    P(Math.max(2, 0.35 * U), U, 'Hard bridge (hard callus)', 'The soft bridge slowly turns into new bone (hard callus): a lumpy collar around the break that gets firmer every week.' + (how === 'plate' ? ' With a plate holding the pieces tightly together, the bone often heals with very little of this collar.' : ''), 'A fuzzy cloud of new bone appears around the break and the break line starts to fade.'),
    P(U, 2 * U, 'Joined (union)', 'The bone has joined: the break line is filled in and the bone can take normal load again, though it is not yet at full strength. Muscles and joints need time and exercise to recover.', 'New bone bridges the break and the line is mostly gone.'),
    P(2 * U, 104, 'Reshaping (remodelling)', 'Over months to a year or more, the bone reshapes itself: the lump of new bone slims down and the bone returns close to its old shape and strength. In children this happens faster and more completely.', 'The collar of new bone thins and the outline smooths.'),
  ];
  const ms = [];
  if (op) { ms.push(M(0, 'Operation', 'day 0 to a few days', 'The break is lined up and fixed with metal.')); ms.push(M(2, 'Wound check, stitches out', wk(1.5, 2), 'Stitches or clips usually come out at 10 to 14 days.')); }
  else ms.push(M(0, how === 'cast' ? 'Cast on' : how === 'brace' ? 'Brace or splint on' : 'Splint, cast or sling', 'day 0', 'The limb is supported so the pieces stay in line while they knit. A first cast is often changed once the swelling goes down.'));
  if (region === 'leg') {
    if (how === 'rod') ms.push(M(0.43, 'Walking with weight as comfortable', 'often from day 1 to 2', 'With a rod, many people can put weight through the leg straight away, with crutches or a frame. Your surgeon will confirm.'));
    else ms.push(M(Math.min(0.5 * U, 6), 'Some weight on the leg', `${op ? 'often from' : 'often after'} ${wk(Math.min(0.3 * U, 4), Math.min(0.5 * U, 6))}`, 'Partial weight, with crutches, when your team says the break can take it. Some stable breaks can take weight sooner, in a boot.'));
    ms.push(M(U, 'Full weight, crutches off', wk(lo * stress, hi * stress), 'Once the bone has joined enough, usually confirmed on an X-ray.'));
  } else if (region === 'arm') {
    ms.push(M(Math.min(2, 0.3 * U), 'Gentle movement', op ? 'within days' : wk(1, 3), 'Moving nearby joints (fingers, elbow, shoulder) early stops them stiffening.'));
    ms.push(M(U, 'Normal light use', wk(lo * stress, hi * stress), 'Everyday tasks; avoid heavy lifting until the bone is stronger.'));
  } else ms.push(M(U, 'Back to normal daily activity', wk(lo * stress, hi * stress), 'As pain allows and your team advises.'));
  if (how === 'cast' || how === 'brace' || how === 'none') ms.push(M(Math.min(U, hi), how === 'brace' ? 'Brace off' : 'Cast or splint off', wk(Math.max(3, 0.8 * lo * stress), hi * stress), 'When an X-ray shows new bone bridging the break. Skin may be dry and the joint stiff at first.'));
  ms.push(M(Math.min(2, U * 0.3), 'Desk work', region === 'leg' ? wk(1, 4) : wk(1, 2), 'Often possible early, if you can get there safely and keep the limb raised.'));
  ms.push(M(Math.min(104, 1.5 * U), 'Heavy work or sport', wk(1.5 * lo * stress, 2 * hi * stress), 'After the bone has joined and strength and movement are back. Contact sport often later.'));
  ms.sort((a, b) => a.at - b.at);
  const comps = ['delayed', 'nonunion'];
  if (inj.type === T.DISPLACED || inj.type === T.SHATTERED || inj.type === T.DRAWN) comps.push('malunion');
  if (op) comps.push('infection');
  if (region === 'leg' && LIMB === 'leg' || /hip_bone|sacrum/.test(inj.id)) comps.push('dvt');
  comps.push('stiffness');
  if (op) comps.push('implant');
  if (inj.k && AVN.test(inj.k) || /^(scaphoid|talus)$/.test(inj.id)) comps.push('avn');
  if (inj.k && ARTICULAR.has(inj.k)) comps.push('arthritis');
  if (region === 'arm' || /tibia|fibula|talus|calcaneus|metatars|ankle/.test(inj.id)) comps.push('crps');
  return {
    kind: 'fracture', title, how, U, castOff: how === 'cast' || how === 'brace' ? Math.min(U, hi) : null, range: [lo * stress, hi * stress], max: 104, phases, milestones: ms, comps,
    visual: 'bone', callus: how === 'plate' ? 0.35 : 1,
    sayRange: `Bones like this typically join in about ${wk(lo * stress, hi * stress)} in adults; children heal faster. Smoking, diabetes, poor nutrition and some medicines slow healing.`,
    dr: `Union range ${wk(lo, hi)}${stress < 1 ? ' (x0.85 for an undisplaced or stress fracture)' : ''}; marker at ${wk(U)} from severity ${Math.round(s * 100)}. Callus ${how === 'plate' ? 'reduced (absolute stability, primary healing)' : 'shown (relative stability, secondary healing)'}. Weight-bearing milestones are generic: set them per patient.`,
    src: ['rch', 'statpearls', 'teaching', 'zura'],
  };
}

function replacePlan(inj) {
  const hipKnee = /femur|tibia|hip_bone|patella/.test(inj.id);
  return {
    kind: 'replace', title: 'After a joint replacement', U: 12, range: [6, 12], max: 52, visual: 'none',
    phases: [
      P(0, 1, 'Hospital and first steps', 'Getting up and walking (or moving the arm) starts on the day of the operation or the next day, with help and pain relief.'),
      P(1, 6, 'Getting moving', 'Daily exercises bring back movement. Swelling and aching are normal and slowly ease. ' + (hipKnee ? 'Most people use crutches or a stick for some of this time.' : 'The arm is often in a sling for part of this time.')),
      P(6, 12, 'Getting strong', 'Strength and stamina build up. Most everyday activities are back by the end of this stage.'),
      P(12, 52, 'Settling in', 'Swelling and stiffness keep improving for up to a year. The new joint keeps getting more comfortable.'),
    ],
    milestones: [
      M(0.14, hipKnee ? 'Walking with a frame' : 'Gentle movement', 'day 0 to 1', 'With a physiotherapist.'),
      M(2, 'Stitches or clips out', wk(1.5, 2), ''),
      ...(hipKnee ? [M(4, 'Crutches or stick off', wk(2, 6), 'When walking is steady.')] : []),
      M(6, 'Driving', 'often about 6 weeks', 'When you can do an emergency stop (or control the wheel) safely and are off strong painkillers; check with your surgeon and insurer.'),
      M(9, 'Most daily activities', wk(6, 12), ''),
      M(12, 'Low-impact sport (swimming, cycling, golf)', wk(12), 'High-impact sport is usually discouraged.'),
      M(52, 'Full recovery', 'up to 1 year', ''),
    ],
    comps: ['infection', ...(hipKnee ? ['dvt'] : []), 'stiffness', 'implant'],
    sayRange: 'Most people are back to most daily activities by 6 to 12 weeks, and keep improving for up to a year.',
    dr: 'Generic arthroplasty recovery milestones (?). Dislocation precautions and weight-bearing per surgeon.', src: ['teaching'],
  };
}

function dislocPlan(inj) {
  return {
    kind: 'soft', title: 'After the joint is put back', U: 8, range: [6, 12], max: 26, visual: 'none',
    phases: [P(0, 0.14, 'Put back in place', 'The joint is put back (reduced), usually with pain relief or sedation, and the nerves and blood supply are checked.'),
      P(0.14, 3, 'Rest and protection', 'A sling, splint or brace for comfort while the stretched or torn tissues settle.'),
      P(3, 8, 'Movement and strength', 'Exercises bring back movement, then strength and control.'),
      P(8, 26, 'Back to full use', 'Most people get back to normal activities; sport needs good strength and control first.')],
    milestones: [M(0, 'Joint put back', 'day 0', ''), M(2, 'Sling or splint off', wk(1, 3), ''), M(8, 'Normal daily use', wk(6, 12), ''), M(16, 'Sport', wk(12, 26), 'Contact sport later.')],
    comps: ['stiffness', 'retear'], sayRange: 'Recovery after a dislocation typically takes 6 to 12 weeks; sport often longer.', dr: 'Generic; varies by joint and associated injuries (?).', src: ['teaching'],
  };
}

function simplePlan(inj, title, [lo, hi], what, s, { visual = 'soft', noHeal = false, brace = false } = {}) {
  const U = lo + (hi - lo) * s;
  return {
    kind: 'soft', title, U, range: [lo, hi], max: Math.max(26, Math.min(104, U * 4)), visual, noHeal,
    phases: [P(0, Math.min(1, U * 0.3), 'Inflammation', `The injured ${what} bleeds a little and swells. This is the first step of healing. Relative rest, ice and raising the limb ease it.`),
      P(Math.min(1, U * 0.3), U, 'Repair', noHeal ? 'Pain and swelling settle. The torn part itself heals little on its own, so exercises build up the muscles around it.' : `New tissue (scar) fills the injury. Gentle, gradually increasing movement and loading help it line up and grow strong.${brace ? ' A brace may protect it.' : ''}`),
      P(U, Math.max(U * 3, 26), 'Strengthening and remodelling', noHeal ? 'Most people get back to their activities. If it keeps catching, locking or giving way, surgery may be discussed.' : 'The new tissue keeps getting stronger for months. Strength and balance training lower the risk of it happening again.')],
    milestones: [M(Math.min(1, U * 0.3), 'Walking or using it normally', wk(Math.min(1, lo * 0.3), Math.min(2, hi * 0.4)), 'As pain allows.'), M(U, 'Back to sport or heavy work', wk(lo, hi), 'When strength and movement are near normal.')],
    comps: ['stiffness', ...(visual === 'soft' ? ['retear'] : [])], sayRange: `This typically settles in about ${wk(lo, hi)}.`,
    dr: `Generic soft-tissue course, range ${wk(lo, hi)} (?).`, src: ['teaching'],
  };
}

function graftPlan(inj) {
  return {
    kind: 'soft', title: 'After ligament reconstruction (graft)', U: 39, range: [39, 52], max: 104, visual: 'none',
    phases: [P(0, 2, 'Calm the knee', 'Swelling down, the knee fully straight and the thigh muscle switched on. Crutches for a short time.'),
      P(2, 12, 'Movement and strength', 'Bending comes back to full, walking becomes normal and strength work builds up.'),
      P(12, 26, 'Running and jumping', 'Straight-line running usually starts around 3 to 4 months, then jumping and landing practice.'),
      P(26, 52, 'Back to sport', 'Sport-specific training, then return to sport after passing strength and hop tests, usually not before 9 months.'),
      P(52, 104, 'Graft matures', 'The graft keeps turning into ligament-like tissue for 1 to 2 years.')],
    milestones: [M(0, 'Operation', 'day 0', ''), M(2, 'Crutches off', wk(1, 4), 'When walking without a limp.'), M(4, 'Driving', wk(2, 6), 'Sooner for the left knee in an automatic car.'), M(14, 'Jogging', wk(12, 16), ''), M(39, 'Back to sport', 'from about 9 months', 'After passing return-to-sport tests.'), M(78, 'Graft fully matured', '1 to 2 years', '')],
    comps: ['infection', 'dvt', 'stiffness', 'retear', 'arthritis'].filter((c) => c !== 'dvt' || LIMB === 'leg'),
    sayRange: 'Most people return to sport from about 9 months, after passing strength and hop tests.', dr: 'Return to sport >= 9 months and passing RTS criteria lowers reinjury (Grindem 2016, ?).', src: ['grindem', 'teaching'],
  };
}
function cruciatePlan(inj) {
  const p = simplePlan(inj, 'Complete tear without surgery', [12, 26], 'ligament', 0.5, { visual: 'none', noHeal: true });
  p.sayRange = 'A completely torn cruciate ligament rarely heals back on its own. Many people do well with 3 to 6 months of rehabilitation; others choose a reconstruction (tap the Graft chip to see that course).';
  p.comps = ['stiffness', 'arthritis'];
  return p;
}
function tendinoPlan(inj) {
  return {
    kind: 'soft', title: 'Tendinopathy with a loading programme', U: 12, range: [12, 26], max: 52, visual: 'soft',
    phases: [P(0, 2, 'Calm it down', 'Ease off the activities that flare it, but keep moving. Pain during exercise up to about 3 out of 10 is usually fine.'),
      P(2, 12, 'Load it', 'A graded strengthening programme, usually slow heavy exercises, done several times a week. Improvement is gradual.'),
      P(12, 52, 'Build back', 'Return to running, jumping or sport step by step. Many people keep improving for 3 to 6 months or more.')],
    milestones: [M(1, 'Start the loading exercises', wk(0.5, 2), ''), M(12, 'Clear improvement', wk(12), 'For most people.'), M(20, 'Back to full activity', wk(12, 26), '')],
    comps: ['retear'], sayRange: 'Most people improve over 3 to 6 months with a graded loading programme.', dr: 'Generic tendinopathy course (?).', src: ['teaching'],
  };
}
function tendonTearPlan(inj, short) {
  return {
    kind: 'soft', title: 'Complete tendon tear', U: 12, range: [8, 12], max: 78, visual: 'none',
    phases: [P(0, 2, 'Protect', 'The torn ends are brought together, by an operation or by holding the joint in a cast or boot, so they can knit.'),
      P(2, 10, 'Healing in a boot or splint', `The ${short} heals with scar tissue. The joint is moved gently and the support is changed step by step.`),
      P(10, 26, 'Strengthening', 'Out of the support; strength exercises build the tendon and muscle back up.'),
      P(26, 78, 'Back to sport', 'Return to running and sport, usually between 6 and 12 months.')],
    milestones: [M(0, 'Cast, boot or operation', 'day 0 to a few days', ''), M(2, 'Walking in the boot', wk(0.5, 4), 'As advised.'), M(10, 'Boot or splint off', wk(8, 12), ''), M(39, 'Back to sport', '6 to 12 months', '')],
    comps: ['retear', 'dvt', 'stiffness'].filter((c) => c !== 'dvt' || LIMB === 'leg'), sayRange: 'A torn tendon takes about 8 to 12 weeks to knit and 6 to 12 months to get back to sport.', dr: 'Generic, e.g. Achilles rupture functional rehab (?).', src: ['teaching'],
  };
}
function skinPlan(inj) {
  return {
    kind: 'soft', title: 'Wound healing', U: 2, range: [1, 2], max: 78, visual: 'soft',
    phases: [P(0, 0.43, 'Clotting and inflammation', 'The wound stops bleeding, seals and gets a little red and swollen at the edges.'), P(0.43, 3, 'New skin', 'New tissue fills the wound and skin grows across it. Stitches usually come out in 5 to 14 days, depending on where the wound is.'), P(3, 78, 'Scar matures', 'The scar starts pink and raised and slowly flattens and fades over 12 to 18 months.')],
    milestones: [M(1, 'Stitches out', '5 to 14 days', 'Sooner on the face, later over joints.'), M(52, 'Scar settled', '12 to 18 months', '')],
    comps: ['infection'], sayRange: 'A cut usually closes in 1 to 2 weeks; the scar keeps maturing for a year or more.', dr: 'Generic (?).', src: ['teaching'],
  };
}
function nervePlan(inj) {
  const cut = inj.type === T.NCUT;
  return {
    kind: 'soft', title: cut ? 'Nerve repair and regrowth' : 'Bruised nerve recovery', U: cut ? 52 : 12, range: cut ? [26, 104] : [6, 26], max: 104, visual: 'none',
    phases: cut ? [P(0, 2, 'Repair', 'The nerve ends are joined with fine stitches or a graft.'), P(2, 104, 'Regrowth', 'The nerve fibres regrow from the repair at roughly 1 mm a day (about 2.5 cm a month), so recovery far from the repair takes many months. Tingling moving down the limb is a sign of regrowth.')]
      : [P(0, 6, 'Settling', 'Numbness, tingling or weakness; many bruised nerves start to recover within weeks.'), P(6, 104, 'Recovery', 'Most recover over weeks to months; some take longer if the fibres need to regrow.')],
    milestones: cut ? [M(0, 'Nerve repaired', 'day 0', ''), M(26, 'First feeling returns nearer the repair', 'months', 'Depends on distance.')] : [M(6, 'Often improving', wk(6, 12), '')],
    comps: ['stiffness'], sayRange: cut ? 'Nerves regrow about 1 mm a day after repair, so recovery takes months and may not be complete.' : 'Most bruised or stretched nerves recover over weeks to months.', dr: 'Axonal regrowth ~1 mm/day (?).', src: ['teaching'],
  };
}

// ---------- the state at a given week (for the model) ----------
// fade: how far the break line has filled in (0..1); callus: size of the collar of new bone (0..1); mineral: how bone-like
// (and bright on X-ray) the new bone is; soft: how much a soft-tissue injury has settled (0..1); infect: red inflamed area;
// malunion: draw the break healed out of line; implant: draw the metal loosened.
export function healState(plan, w, comp) {
  if (!plan) return null;
  let U = plan.U; if (comp === 'delayed') U *= 1.7; if (comp === 'infection') U *= 1.3;
  const st = { w, castOff: plan.castOff ? plan.castOff * U / plan.U : null, fade: 0, callus: 0, mineral: 0, soft: 0, infect: 0, malunion: comp === 'malunion', implant: comp === 'implant', callusK: plan.callus ?? 1 };
  if (plan.visual === 'bone') {
    const peak = Math.max(2, 0.6 * U);
    st.callus = w < 1 ? 0 : w <= peak ? sstep(1, peak, w) : w <= U ? 1 : 1 - 0.75 * sstep(U, U + 30, w) - 0.15 * sstep(U + 30, 104, w);
    st.mineral = sstep(0.3 * U, U, w);
    st.fade = sstep(0.4 * U, 1.1 * U, w);
    if (comp === 'nonunion' || comp === 'implant') { st.callus = Math.min(st.callus, 0.35); st.fade = Math.min(st.fade, 0.12); st.mineral = Math.min(st.mineral, 0.45); }
    if (comp === 'infection') st.infect = sstep(0.4, 1.5, w) * (1 - sstep(0.8 * U, 0.8 * U + 6, w));
  } else if (plan.visual === 'soft' && !plan.noHeal) st.soft = sstep(0, U, w);
  st.phase = plan.phases.findIndex((p, i) => w < p.to || i === plan.phases.length - 1);
  return st;
}

export const compsFor = (plan) => (plan ? plan.comps.filter((c) => COMPLICATIONS[c]) : []);
