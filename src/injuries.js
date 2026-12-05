// Injury rendering: shader-driven tears/breaks on the anatomy meshes plus small extra geometry
// (frayed fibres, bone fragments). Every injury is anchored to a structure-local coordinate so
// it can be serialised (structure id + type + anchor) and restored exactly.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { STRUCTURES, CARTILAGE_OF, CFG, LIMB } from './limbs.js';
import { TreatmentBuilder } from './treatments.js';

const MAX = 6;
export const T = {
  G1: 1, G2: 2, G3: 3, // ligament / tendon
  TENDINO: 4, // tendon (v0.37)
  FROZEN: 6, TRIGGER: 7, TENOSYN: 8, // (v0.48) frozen shoulder on the joint capsule, trigger finger on an A1 pulley, De Quervain's in the thumb tendon tunnel
  // TENDINO: tendinopathy, worn and thickened from overuse, no clean tear
  SPLIT: 11, BUCKET: 12, FLAP: 13, // meniscus
  BRUISE: 21, STRESS: 22, HAIRLINE: 23, DISPLACED: 24, SHATTERED: 25, // bone
  ARTHRITIS: 26, SLIP: 27, DISLOC: 28, // DISLOC (v0.30): a bone moved out of its joint
  DRAWN: 29, // (v0.39) a fracture line the clinician draws on the bone (for example the line seen on an X-ray)
  // bone: worn joint edge with bone spurs; a vertebra slipped forward (spondylolisthesis)
  WORN: 14, STENOSIS: 15, // spinal disc: worn and flattened; broad bulge narrowing the canal
  // soft tissue (v0.23): muscle, skin, nerve, blood vessel
  STRAIN: 31, MTEAR: 32, CONTUSION: 33, CRUSH: 34, COMPART: 35,
  CUT: 41, OPENFX: 42, GRAZE: 43, DEGLOVE: 44,
  NBRUISE: 51, NCUT: 52, VTEAR: 53, CLOT: 54, NCOMP: 55, // NCOMP (v0.37): a nerve squeezed in a tunnel
  // after treatment (v0.24): drawn as extra parts (metal, cast, brace) on top of the anatomy
  PLATE: 61, ROD: 62, SCREWS: 63, CAST: 64, BRACE: 65, GRAFT: 66, REPLACE: 67,
  // more operations (v0.51, simplified illustrations for doctor review): stitched repair (meniscus, tendon, ligament, labrum;
  // anchors where it is fixed to bone), trimmed meniscus, injection, spinal fusion (screws, rods, cage), kyphoplasty (cement),
  // tension-band wiring, pins (K-wires), external fixator, release (carpal tunnel, trigger finger), discectomy
  REPAIR: 101, TRIM: 102, INJECT: 103, FUSION: 104, CEMENT: 105, TBW: 106, KWIRE: 107, EXFIX: 108, RELEASE: 109, DECOMP: 110,
  // cartilage behind the kneecap (v0.26): chondromalacia patella, grades I to IV (modified Outerbridge), drawn on the
  // patellar cartilage, which shares the kneecap's injury slots
  CM1: 71, CM2: 72, CM3: 73, CM4: 74,
  // cartilage and arthritis across joints (v0.33, for doctor review): cartilage damage grades I to IV on any joint's cartilage
  // (drawn like chondromalacia), a loose osteochondral piece (OCD), arthritis in three stages (early, moderate = ARTHRITIS,
  // severe), inflammatory arthritis (swollen lining, erosions) and gout (chalky crystal lumps, punched-out erosion)
  CD1: 75, CD2: 76, CD3: 77, CD4: 78, OCD: 79, OA1: 81, OA3: 82, INFLAM: 83, GOUT: 84,
  // children's fractures (v0.44, for doctor review): a buckle (torus) fracture, a greenstick fracture (bent, cracked on one
  // side) and growth-plate fractures, Salter-Harris types I to V (SH1 + 0..4). The model is an adult skeleton: these types
  // draw the growth plate as a pale band across the bone where it is in a child.
  BUCKLE: 85, GREEN: 86, SH1: 91, SH2: 92, SH3: 93, SH4: 94, SH5: 95,
};
export const isKidType = (type) => type === 85 || type === 86 || (type >= 91 && type <= 95);
// children's breaks that a cast, pins or screws put back in line (shown straight once fixed)
const KID_MOVES = new Set([86, 91, 92, 93, 94]);
// injury types drawn on a joint's cartilage (a cartilage mesh shared by several bones shows these from all of them)
export const CART_TYPES = new Set([26, 71, 72, 73, 74, 75, 76, 77, 78, 79, 81, 82, 83, 84]);
// ---------- severity (v0.39) ----------
// Every injury (not the after-treatment parts) carries a severity from 0 (mild) to 100 (severe); 50, the default, is the
// look each injury had before the meter existed. It scales how big the injury is and how far broken or dislocated parts move.
export const SEV_DEFAULT = 50;
export const sevOf = (inj) => (inj && Number.isFinite(inj.sv) ? Math.max(0, Math.min(100, inj.sv)) : SEV_DEFAULT);
export const sevWord = (v) => (v < 20 ? 'Mild' : v < 40 ? 'Mild to moderate' : v <= 60 ? 'Moderate' : v <= 80 ? 'Moderate to severe' : 'Severe');
// after-treatment parts (plate, nail, screws, cast, brace, graft, replacement, and the operations added in v0.51)
export const isTreatment = (type) => (type >= 61 && type <= 67) || (type >= 101 && type <= 110);
export const hasSeverity = (type) => !isTreatment(type);
// treatments that hold a broken bone in line (the break is then drawn lined up, with a faint healing line)
export const FIXING = [61, 62, 63, 64, 67, 105, 106, 107, 108];
// treatments made of metal or cement inside the body: the bone is shown see-through when one is added
export const INSIDE_TX = [61, 62, 63, 67, 101, 104, 105, 106, 107, 108];
// tears that a stitched repair closes or a trim removes
const TEARS = [2, 3, 11, 12, 13];
// 0..100 -> a factor that is `lo` at 0, 1 at 50 and `hi` at 100
const sevK = (v, lo, hi) => (v <= 50 ? lo + (1 - lo) * (v / 50) : 1 + (hi - 1) * ((v - 50) / 50));
export const sevFactors = (v) => ({ size: sevK(v, 0.6, 1.5), amount: sevK(v, 0.35, 1.7), move: sevK(v, 0.2, 1.8) });
// a drawn fracture line: how wide the crack opens and whether the pieces step out of line
export const drawnStage = (v) => (v < 34 ? 0 : v <= 66 ? 1 : 2);
const DRAW_PTS = 64; // points per drawn fracture (after smoothing)
// ---------- more operations (v0.51): one entry per kind of tissue, with the structures each one fits ----------
const SPINE_BONE = (id) => /^[ctl]\d+$/.test(id);
const FUSABLE = (id) => /^(c[3-6]|t\d+|l[1-5])$/.test(id); // a vertebra with a vertebra (or the sacrum) below it in the model
const INJ_SAY = 'The medicine is usually a steroid with a local anaesthetic; for some joints a lubricant (hyaluronic acid) or a preparation from your own blood (PRP) is used. The needle is often guided by ultrasound or X-ray. Relief can take a few days and lasts weeks to months; your clinician will say what applies to you.';
const REPAIR_TX = { type: 101, treatment: true, label: 'Stitched repair', sub: 'Torn edges stitched, anchors in the bone', ok: (id) => LIMB !== 'spine' && LIMB !== 'head' && id !== 'plantar_fascia',
  say: (s, i = {}) => i.repairSay || `The torn ${s} has been stitched back together with strong surgical thread. Where it tears away from the bone, small anchors are put into the bone and the thread ties the ${s} back down onto it. A brace and a slow, guided rehab programme protect the repair for the first weeks while it heals.` };
const INJECT_TX = { type: 103, treatment: true, label: 'Injection', sub: 'Needle to this spot', ok: (id) => LIMB !== 'head' && !/rib|stern|tooth|teeth|skull/.test(id),
  say: (s, i = {}) => i.injectSay || `A thin needle delivers medicine to the ${s} (shown in blue where it spreads). ${INJ_SAY}` };
const RELEASE_TX = { type: 109, treatment: true, label: 'Release (cut to free it)', sub: 'Tight band divided', ok: (id) => ['flexor_retinaculum', 'a1_pulleys', 'first_dorsal_compartment'].includes(id),
  say: (s, i = {}) => i.releaseSay || `The tight ${s} has been cut through along its length (a release), so the tendon or nerve under it has room again. The band heals in a looser position over the following weeks. It is a short operation, often under local anaesthetic.` };
const SH_NOTE = 'Growth-plate injuries are checked with X-rays for some months to make sure the bone keeps growing straight and evenly. The model is an adult skeleton; the pale band shows where the growth plate is in a child.';
const CD_SAY = 'Cartilage heals poorly on its own. Many people do well with exercises, weight control and pain relief; larger defects in active people can sometimes be repaired with surgery. Your clinician will say what applies to you.';
// Dislocations (v0.30, simplified illustrations for doctor review): the whole bone turns about a pivot and shifts, so
// its joint end comes out of the socket. pivot: a point as fractions of the bone's box (of `of`, when another bone's);
// turn: rotation [x, y, z] in radians (axis times angle); shift: cm. A dislocation that moves two bones adds both.
// Displaced breaks of the quick picks with a typical shape (reviewed by an AI-simulated orthopaedic surgeon, Nov 30 2026; for doctor review).
// In the page's model coordinates (cm, radians). plane: break plane normal, or 'axis' = across the bone at the spot;
// toward: the moving piece is on this side of the plane; move: shift; turn: rotation (axis * angle) about the break, or about pivot
// (fractions of the bone's box, or 'centre'); local: radius of the part that moves (0 = the whole side); whole: the whole bone moves
// (a bone pushed in as one piece); gone: the piece breaks off; wedge: the front of the bone is squashed by this fraction.
// leg: +X inside of the leg, +Y up, +Z front. shoulder: +X toward the body. hand: +X thumb side, +Y toward the fingers, +Z palm.
// spine and head: +X the body's left, +Z front.
export const BREAKS = {
  // femoral neck: across the neck; the head stays in the socket, the shaft rides up and rolls outward
  'hip-fracture': { plane: [0.75, 0.62, 0.15], toward: [-1, -1, 0], move: [-0.15, 0.6, 0], turn: [0, -0.2, 0], local: 9 },
  // kneecap: the thigh muscle pulls the top piece up
  'kneecap-fracture': { plane: [0, 1, 0], toward: [0, 1, 0], move: [0, 1.0, 0.1], turn: [0.08, 0, 0] },
  // tibial plateau (41B): the outer condyle splits off and sinks
  'tibial-plateau-fracture': { plane: [1, 0, 0.1], toward: [-1, 0, 0], move: [-0.15, -0.4, 0], local: 4.5 },
  // talar neck: across the neck, the head piece shifts 2-3 mm
  'talus-fracture': { plane: [0, 0.15, 1], toward: [0, 0, 1], move: [0.1, -0.1, 0.2], turn: [0, 0.05, 0] },
  // Lisfranc: the base of the 2nd metatarsal moves to the outer side, away from the inner wedge bone
  'lisfranc-fracture': { plane: [0, 0, 1], whole: true, move: [-0.3, 0, 0] },
  // acetabulum (transverse): small step in the socket
  'acetabulum-fracture': { plane: [0, 1, 0.2], toward: [0, -1, 0], move: [0.12, -0.2, 0], turn: [0.04, 0, 0], local: 6 },
  // ankle (Weber B): oblique, low at the front and high at the back; the lower piece moves back and turns out a little
  'ankle-fracture': { plane: [0, 0.71, 0.71], toward: [0, -1, 0], move: [-0.12, 0.08, -0.2], turn: [0, 0.06, 0] },
  // collarbone (middle third): across the bone; the inner piece is pulled up, the pieces overlap
  'collarbone-fracture': { plane: [1, 0, 0.25], toward: [1, 0, 0], move: [-0.7, 1.2, 0.1], local: 6 },
  // olecranon: the triceps pulls the tip of the elbow up; the gap opens at the back
  'olecranon-fracture': { plane: [0, 1, 0.2], toward: [0, 1, 0], move: [0, 0.75, -0.1], turn: [0.1, 0, 0] },
  // shoulder blade body: oblique, small shift
  'scapula-fracture': { plane: [0.3, 1, 0], toward: [0, -1, 0], move: [0, -0.25, 0], local: 7 },
  // wrist (Colles): the end piece is pushed back toward the back of the hand, tilted back about 20 degrees and a little short
  'distal-radius-fracture': { plane: [0, 1, 0], toward: [0, 1, 0], move: [0.15, -0.25, -0.35], turn: [-0.35, 0, 0] },
  // boxer's: the head of the 5th metacarpal bends toward the palm
  'boxers-fracture': { plane: [0, 1, 0], toward: [0, 1, 0], move: [0, -0.08, 0], turn: [0.35, 0, 0] },
  // Bennett: oblique split into the joint; a small corner stays, the shaft is pulled toward the wrist and the thumb side
  'thumb-base-fracture': { plane: [0.6, 0.8, 0], toward: [0, 1, 0], move: [0.15, -0.25, -0.12], turn: [0, 0, 0.12] },
  // pubic ramus: across the thin front part of the pelvis; the rest of the hip bone stays
  'pelvic-fracture': { plane: 'axis', axisR: 1.5, toward: [0, -1, 0], move: [0.12, -0.25, 0.1], local: 3 },
  // L1 compression (wedge, A1): the front of the bone is squashed by about a quarter; the back wall stays
  'compression-fracture': { wedge: 0.38 },
  // jaw (angle): across the body of the jaw at the angle; the back piece is pulled up, a step in the bite
  'jaw-fracture': { plane: 'axis', axisR: 1.5, toward: [0, 0, -1], move: [0, 0.25, 0], local: 3.5 },
  // cheekbone (zygoma): the whole bone is pushed back and in, slightly turned
  'cheekbone-fracture': { whole: true, plane: [0, 0, 1], move: [0.3, -0.2, -0.45], turn: [0.06, 0.14, 0], pivot: 'centre' },
  // front tooth: a corner of the crown breaks off
  'broken-tooth': { gone: true },
};

// Children's fracture quick picks whose growth plate is not across the bone's main axis: the axis toward the bone's end (page coordinates)
export const KID_AXIS = {
  // the hip's growth plate lies across the femoral neck; the ball slips backward and down off the neck
  scfe: { axis: [0.72, 0.62, 0.3], shift: [0, -0.6, -0.8] },
};
export const DISLOCATIONS = {
  leg: {
    femur: { pivot: [0.5, 0, 0.5], turn: [-0.06, 0.3, 0.035], shift: [0, 1.2, 0], say: 'The ball at the top of the thigh bone has come out of the hip socket, here backward and up (a posterior hip dislocation, the most common kind, usually from a knee hitting the dashboard). The leg looks shorter and turned in. The hip is put back quickly to protect the blood supply to the ball, and the sciatic nerve is checked.' },
    tibia: { pivot: [0.5, 0, 0.5], turn: [0.11, 0, 0], shift: [0, -0.4, 0], say: 'The shin bone has come out of line with the thigh bone at the knee, here forward (a knee dislocation). Several knee ligaments are torn, and the artery and nerve behind the knee are always checked.' },
    fibula: { of: 'tibia', pivot: [0.5, 0, 0.5], turn: [0.11, 0, 0], shift: [0, -0.4, 0], say: 'The fibula has moved out of line with the shin bone, together with it.' },
    patella: { pivot: [0.5, 0.5, 0.5], turn: [0, 0.55, 0], shift: [-2.8, 1.1, -0.6], say: 'The kneecap has slipped out of its groove on the thigh bone to the outer side (a kneecap dislocation). It often goes back by itself when the knee is straightened; the ligament on its inner side (MPFL) is usually torn.' },
  },
  shoulder: {
    humerus: { pivot: [0.5, 0, 0.5], turn: [0.04, 0, -0.07], shift: [0, -1.2, 0], say: 'The ball at the top of the upper arm bone has come out of the shoulder socket, here forward and down (an anterior shoulder dislocation, the most common kind). The labrum and the nerve around the shoulder (axillary nerve) can be injured.' },
    clavicle: { pivot: [1, 0.5, 0.5], turn: [0, 0, -0.09], shift: [0, 0, 0], say: 'The outer end of the collarbone has come up out of line with the shoulder blade at the AC joint, so it shows as a bump on top of the shoulder.' },
    ulna: { pivot: [0.5, 0, 0.5], turn: [-0.03, 0, 0], shift: [0, 1.0, -1.2], say: 'The forearm bones have come out of the elbow joint, here backward (a posterior elbow dislocation, the most common kind). The ligaments on both sides of the elbow are usually torn or stretched.' },
    radius: { of: 'ulna', pivot: [0.5, 0, 0.5], turn: [-0.03, 0, 0], shift: [0, 1.0, -1.2], say: 'The radius has moved out of the elbow joint together with the ulna.' },
  },
};
for (const [id, d] of Object.entries(DISLOCATIONS[LIMB] || {})) if (STRUCTURES[id]) { STRUCTURES[id].disloc = true; STRUCTURES[id].dislocSay = d.say; }
const CM_SAY = 'It is a common cause of an ache at the front of the knee, especially on stairs, squatting, kneeling or after sitting for a long time with the knee bent.';

export const INJURY_TYPES = {
  muscle: [
    { type: T.STRAIN, label: 'Strain (partial tear)', sub: 'Some muscle fibres torn', say: (s) => `Some fibres of the ${s} are torn (a muscle strain or "pulled muscle"), with bleeding into the muscle.` },
    { type: T.MTEAR, label: 'Complete tear', sub: 'Torn across, ends pulled back', say: (s) => `The ${s} is torn across, and its two ends have pulled back from each other.` },
    { type: T.CONTUSION, label: 'Bruised muscle (contusion)', sub: 'Bleeding and swelling', say: (s) => `The ${s} is bruised from a direct blow: bleeding and swelling inside the muscle, without a tear.` },
    { type: T.CRUSH, label: 'Crush damage', sub: 'Bruised, swollen, damaged', say: (s) => `The ${s} has been crushed: the muscle is badly bruised and swollen, and some of it may be damaged.` },
    { type: T.COMPART, label: 'Compartment syndrome', sub: 'Pressure building up', say: (s) => `Swelling of the ${s} is trapped inside its tight wrapping (fascia), so pressure builds up and can squeeze the blood supply and nerves. This is an emergency that is often treated by opening the wrapping (fasciotomy).` },
  ],
  skin: [
    { type: T.CUT, label: 'Cut (laceration)', sub: 'Slit through the skin', say: (s) => `The ${s} is cut through here.` },
    { type: T.OPENFX, label: 'Wound over a break (open fracture)', sub: 'Bone broke through the skin', say: (s) => `There is a wound in the ${s} over a broken bone (an open fracture): the break is open to the outside, so it needs cleaning to prevent infection.` },
    { type: T.GRAZE, label: 'Graze (abrasion)', sub: 'Top layer scraped off', say: (s) => `The top layer of the ${s} is scraped off here (a graze).` },
    { type: T.DEGLOVE, label: 'Skin torn away (degloving)', sub: 'Large area lifted off', say: (s) => `A large area of ${s} has been torn away from the tissue underneath (degloving), as happens in crush and run-over injuries.` },
  ],
  nerve: [
    { type: T.NBRUISE, label: 'Bruised or stretched nerve', sub: 'Swollen, not cut', say: (s) => `The ${s} is bruised or stretched but not cut. This can cause numbness, tingling or weakness, which often recovers slowly.` },
    { type: T.NCOMP, label: 'Pinched nerve (compression)', sub: 'Squeezed in a tight space', say: (s) => `The ${s} is squeezed here, where it runs through a tight space. The pinched part is flattened and the nerve just before it swells. This causes tingling, numbness and, if it goes on, weakness in the area the nerve supplies. Splints, avoiding the position that presses on it, an injection or a small operation to free the nerve can help.` },
    { type: T.NCUT, label: 'Nerve cut through', sub: 'Ends separated', say: (s) => `The ${s} is cut through, so feeling and movement it controls are lost below this point until it is repaired and regrows.` },
    { ...INJECT_TX, say: (s, i = {}) => i.injectSay || `A thin needle delivers medicine next to the ${s} (shown in blue where it spreads), to calm the swelling around it or to numb it (a nerve block). ${INJ_SAY}` },
  ],
  vessel: [
    { type: T.VTEAR, label: 'Torn blood vessel', sub: 'Bleeding', say: (s) => `The ${s} is torn here, which causes bleeding.` },
    { type: T.CLOT, label: 'Blood clot', sub: 'Vessel blocked', say: (s) => `A blood clot is blocking the ${s} here. In a deep leg vein this is a deep vein thrombosis (DVT), a risk after leg injuries, operations and long rest in bed.` },
  ],
  jointcapsule: [
    { ...INJECT_TX, say: (s) => `A needle delivers medicine into the joint inside the ${s} (shown in blue where it spreads). For a frozen shoulder this is often a steroid, sometimes with a larger volume of fluid to stretch the tight capsule (hydrodilatation). It eases the pain so the stretching exercises can work. ${INJ_SAY}` },
    { type: T.FROZEN, label: 'Frozen shoulder (adhesive capsulitis)', sub: 'Capsule inflamed, thick and tight', say: (s) => `The ${s} has become inflamed, thickened and tight (frozen shoulder, or adhesive capsulitis), and its loose lower fold has shrunk. The shoulder becomes painful and then stiff in every direction, especially turning the arm out. It goes through a painful "freezing" phase, a stiff "frozen" phase and a slow "thawing" phase, and most people recover over one to three years. It is more common between 40 and 60 and with diabetes or thyroid disease.` },
  ],
  pulley: [
    { ...RELEASE_TX, say: (s) => `The tight ${s} at this knuckle has been cut through along its length (a trigger finger release), so the tendon glides freely again and the finger no longer catches or locks. It is a short operation under local anaesthetic, through a small cut in the palm (or with a needle); the finger can be moved straight away.` },
    { ...INJECT_TX, say: (s) => `A thin needle puts a steroid into the tendon sheath at the ${s} (shown in blue where it spreads). It shrinks the swollen tendon and pulley, and often stops the catching for months or for good. ${INJ_SAY}` },
    { type: T.TRIGGER, label: 'Trigger finger', sub: 'Thick pulley, tendon catches', say: (s) => `The ${s} at this knuckle has thickened, and the finger-bending tendon under it has swollen into a small lump (nodule), so the tendon catches as it slides through. The finger clicks or locks bent and may need pushing straight (trigger finger, or stenosing tenosynovitis). A splint or a steroid injection often helps; if not, a small operation releases the pulley.` },
  ],
  sheath: [
    { ...RELEASE_TX, say: () => "The roof of the tunnel over the thumb tendons has been cut along its length (a De Quervain's release), so the swollen tendons have room to glide. Care is taken to protect a small skin nerve nearby. It is done under local anaesthetic; the thumb is moved early." },
    { ...INJECT_TX, say: () => `A thin needle puts a steroid into the sheath of the two thumb tendons (shown in blue where it spreads). It calms the swelling in most people, often together with a thumb splint. ${INJ_SAY}` },
    { type: T.TENOSYN, label: "De Quervain's tenosynovitis", sub: 'Tunnel and tendon sheath swollen', say: () => "The tunnel over the thumb-side tip of the radius and the slippery sheath of the two thumb tendons inside it have become swollen and thickened, so the tendons rub as they glide (De Quervain's tenosynovitis). The thumb side of the wrist hurts when gripping, lifting or moving the thumb, often in new parents and with repeated thumb use. Rest in a thumb splint, changing how you lift, and a steroid injection help most people; if not, a small operation opens the tunnel." },
  ],
  ligament: [
    { type: T.G1, label: 'Mild sprain (grade I)', sub: 'Stretched, not torn', say: (s) => `The ${s} is stretched but not torn. This kind of injury often heals with rest and exercises; your clinician will say what applies to you.` },
    { type: T.G2, label: 'Partial tear (grade II)', sub: 'Some fibres torn', say: (s) => `The ${s} is partly torn: some of its fibres are frayed and broken, so it is looser and weaker.` },
    { type: T.G3, label: 'Complete tear (grade III)', sub: 'Torn all the way through', say: (s, i = {}) => `The ${s} is torn all the way through, so its two ends have pulled apart and it no longer holds the ${i.joint || CFG.defaultJoint} steady.` },
    { type: T.GRAFT, treatment: true, label: 'Reconstructed (graft)', sub: 'New ligament from a tendon', say: (s) => `The torn ${s} has been replaced by a graft (usually a piece of tendon) held in tunnels in the bone with screws: a reconstruction.` },
    { ...REPAIR_TX, ok: (id) => REPAIR_TX.ok(id) && id !== 'flexor_retinaculum' && !/pulley|interosseous/.test(id), say: (s, i = {}) => i.repairSay || `The torn ${s} has been stitched back together, and where it came off the bone it is tied back down with small anchors put into the bone. Sometimes a strong tape is added alongside to protect it (an internal brace). A brace protects the repair while it heals.` },
  ],
  // the roof of the carpal tunnel (v0.51): drawn by position on its surface, like bone
  retinaculum: [
    { ...RELEASE_TX, say: () => 'The tight band across the front of the wrist (the roof of the carpal tunnel) has been cut through along its length (a carpal tunnel release). This gives the squeezed median nerve room again; tingling at night often improves within days, numbness and weakness more slowly. The band heals in a looser position. It is a short operation, usually under local anaesthetic.' },
  ],
  tendon: [
    { type: T.TENDINO, label: 'Tendinopathy (overuse)', sub: 'Thickened, worn, no clean tear', say: (s) => `The ${s} is worn from overuse (tendinopathy): this part is thickened and swollen, its fibres are disorganised and small new blood vessels grow into it, but it is not torn through. It hurts with use and is often stiff in the morning. Most people get better over weeks to months with a graded loading exercise programme; rest alone rarely fixes it.` },
    { type: T.G2, label: 'Partial tear', sub: 'Frayed fibres', say: (s) => `The ${s} is partly torn: some fibres are frayed and broken.` },
    { type: T.G3, label: 'Complete tear', sub: 'Torn through', say: (s, i = {}) => `The ${s} is torn all the way through, so ${i.tearEffect || CFG.defaultTearEffect}.` },
    REPAIR_TX,
    INJECT_TX,
  ],
  meniscus: [
    { type: T.SPLIT, label: 'Split tear', sub: 'Radial split from the inner edge', say: (s) => `The ${s} has a split running in from its inner edge, like a cut across a rubber ring.` },
    { type: T.BUCKET, label: 'Bucket-handle tear', sub: 'Strip flipped into the joint', say: (s) => `A long strip of the ${s} has torn loose and flipped toward the middle of the knee like a bucket handle, which can lock the knee.` },
    { type: T.FLAP, label: 'Flap tear', sub: 'Loose flap lifted up', say: (s) => `A loose flap of the ${s} has peeled up and can catch in the joint.` },
    { ...REPAIR_TX, label: 'Repaired (stitched)', sub: 'Tear held with stitches', ok: () => LIMB === 'leg', say: (s) => `The tear in the ${s} has been stitched together through a keyhole (arthroscopic) operation. Small stitches cross the tear, held by tiny anchors that sit just outside the edge of the meniscus. Repairs heal best in the outer part, which has a blood supply. Crutches and a brace that limits bending protect it for about 4 to 6 weeks.` },
    { type: 102, treatment: true, label: 'Trimmed (partial meniscectomy)', sub: 'Torn part removed', ok: () => LIMB === 'leg', say: (s) => `The torn part of the ${s} has been trimmed away through a keyhole (arthroscopic) operation, leaving a smooth edge and as much healthy meniscus as possible (a partial meniscectomy). Recovery is quick, usually walking straight away. Less meniscus means a little more load on the cartilage over the years, so torn menisci that can be repaired are often stitched instead.` },
  ],
  labrum: [
    { type: T.SPLIT, label: 'Labral tear', sub: 'Split at the rim', say: (s, i = {}) => `The ${s} is split where it joins the rim of the socket, so it no longer seals the joint and ${i.labrumEffect || 'can catch, click or cause groin pain'}.` },
    { type: T.FLAP, label: 'Flap tear', sub: 'Loose flap lifted up', say: (s) => `A flap of the ${s} has torn loose and can catch between the ball and the socket.` },
    { ...REPAIR_TX, label: 'Repaired (anchors)', sub: 'Stitched back onto the rim', say: (s) => `The torn ${s} has been tied back onto the rim of the socket through a keyhole (arthroscopic) operation. Small anchors are put into the edge of the bone, and the thread from each one loops round the ${s} and pulls it back into place, so it seals and deepens the socket again (in the shoulder this is a Bankart repair). A sling or a period of protected movement follows while it heals.` },
  ],
  disc: [
    { type: T.SPLIT, label: 'Central tear', sub: 'Split through the pad', say: (s) => `The ${s} has a tear through its thin centre, which can cause clicking and pain on the little-finger side of the wrist.` },
    { type: T.FLAP, label: 'Peripheral tear', sub: 'Torn loose at its edge', say: (s) => `The ${s} has torn loose at its edge, so it no longer holds the ends of the forearm bones firmly together.` },
  ],
  spinaldisc: [
    { type: T.FLAP, label: 'Herniated disc', sub: 'Soft centre pushed out backward', say: (s) => `The ${s} is herniated ("slipped"): its soft centre has pushed out through a tear in the tough outer ring, backward toward the spinal canal, where it can press on ${/^(T12-|L\d)/.test(s) ? 'a nerve root (the spinal cord ends higher up, at about L1)' : 'a nerve root or the spinal cord'}.` },
    { type: T.SPLIT, label: 'Annular tear', sub: 'Crack in the outer ring', say: (s) => `The outer ring of the ${s} has a crack. It can be painful on its own and is often the first step before a herniation.` },
    { type: T.WORN, label: 'Worn disc (degeneration)', sub: 'Dried out, flatter', say: (s) => `The ${s} has worn with time: it has dried out and lost height, so it cushions less and the joints behind it take more load. This is very common with age and does not always cause pain.` },
    { ...INJECT_TX, ok: () => LIMB === 'spine', say: (s) => `A needle, guided by X-ray, delivers a steroid with a local anaesthetic into the space around the nerve roots next to the ${s} (an epidural or nerve-root injection; the medicine is shown in blue). It calms an inflamed, squashed nerve root and can ease leg or arm pain for weeks to months, while the body and exercises do the rest. It does not shrink the disc.` },
    { type: 110, treatment: true, label: 'Disc operation (discectomy)', sub: 'Bulging part removed, nerve freed', ok: (id) => /^disc_(l|t12)/.test(id), say: (s) => `The part of the ${s} that was pressing on the nerve has been removed through a small opening in the back of the spine (a microdiscectomy). A little bone and ligament are removed to make a window (shown as a gap in the bone), and the rest of the disc is left in place. Leg pain usually eases quickly; most people walk the same day. About 1 in 10 herniate again at the same level.` },
    { type: T.STENOSIS, label: 'Bulge narrowing the canal (stenosis)', sub: 'Broad bulge backward', say: (s) => `The ${s} bulges broadly backward into the spinal canal. Together with thickened ligaments and bone spurs this narrows the space for the nerves (spinal stenosis), which can cause leg pain or heaviness when walking that eases on sitting or bending forward.` },
  ],
  jawdisc: [
    { type: T.FLAP, label: 'Displaced disc', sub: 'Slipped forward', say: (s) => `The ${s} has slipped forward off the top of the jaw bone. The jaw clicks when the disc pops back in on opening, or locks when it cannot.` },
    { type: T.SPLIT, label: 'Disc tear', sub: 'Torn or worn through', say: (s) => `The ${s} is torn or worn through, so the bones of the jaw joint can grind, which is painful when chewing.` },
  ],
  bone: [
    { type: T.HAIRLINE, label: 'Hairline crack', sub: 'Thin crack, no shift', say: (s) => `A thin crack runs through the ${s}; the pieces have not moved apart.` },
    { type: T.DRAWN, draw: true, label: 'Draw the fracture line', card: 'Fracture along the drawn line', sub: 'Trace the line you see, e.g. on the X-ray', say: (s, i = {}, v = SEV_DEFAULT) => [
      `A thin crack (a hairline fracture) runs through the ${s} along the line your clinician drew. The pieces have not moved apart.`,
      `The ${s} is broken along the line your clinician drew. The crack has opened a little, but the pieces are still roughly in line.`,
      `The ${s} is broken along the line your clinician drew. The break has opened and the pieces have moved out of line (a displaced fracture).`][drawnStage(v)] },
    { type: T.DISPLACED, label: 'Displaced break', sub: 'Broken ends moved out of line', say: (s, info) => `The ${s} is broken all the way through, and the broken ends have moved out of line.${info?.displacedNote ? ` ${info.displacedNote}` : ''}` },
    { type: T.SHATTERED, label: 'Break in several pieces', sub: 'Comminuted fracture', say: (s) => `The ${s} is broken into several pieces at this spot (a comminuted fracture).` },
    { type: T.BRUISE, label: 'Bone bruise', sub: 'Soft discoloured patch', say: (s) => `The ${s} is bruised inside: bleeding and swelling in the bone, without a break.` },
    { type: T.STRESS, label: 'Stress fracture', sub: 'Faint line, slight swelling', say: (s) => `A small crack in the ${s} from repeated strain, with slight swelling around it.` },
    { type: T.BUCKLE, only: 'child', label: 'Buckle fracture (child)', sub: 'Squashed and bulged, no crack through', say: (s) => `The ${s} is squashed and bulges out in a ring here (a buckle or torus fracture), without a crack right through. It happens in children, whose bones are softer and bend more than adult bones. It is stable and usually heals in about 3 to 4 weeks in a splint or soft cast.` },
    { type: T.GREEN, only: 'child', label: 'Greenstick fracture (child)', sub: 'Bent, cracked on one side only', say: (s) => `The ${s} is bent and cracked on one side only, like a green twig that bends instead of snapping (a greenstick fracture). It happens in children, whose bones are softer. If the bend is large, the doctor may straighten it (often under sedation) before putting on a cast.` },
    { type: T.SH1, only: 'child', label: 'Growth plate: Salter-Harris I', card: 'growth-plate fracture (Salter-Harris I)', sub: 'Straight along the growth plate', say: (s) => `The break runs straight along the growth plate of the ${s} (Salter-Harris type I). The growth plate is the layer of soft cartilage near the end of a child's bone, where the bone grows longer (shown as a pale band). The X-ray can look normal, so this is often found from tenderness over the growth plate. It usually heals well. ${SH_NOTE}` },
    { type: T.SH2, only: 'child', label: 'Growth plate: Salter-Harris II', card: 'growth-plate fracture (Salter-Harris II)', sub: 'Along the plate, then through the shaft side', say: (s) => `The break runs along the growth plate of the ${s} and then up into the shaft side, taking a small corner of bone with the end piece (Salter-Harris type II). The growth plate is the layer of soft cartilage near the end of a child's bone, where the bone grows longer (shown as a pale band). This is the most common growth-plate fracture and usually heals well. ${SH_NOTE}` },
    { type: T.SH3, only: 'child', label: 'Growth plate: Salter-Harris III', card: 'growth-plate fracture (Salter-Harris III)', sub: 'Along the plate, then into the joint', say: (s) => `The break runs along part of the growth plate of the ${s} and then through the end of the bone into the joint (Salter-Harris type III). The growth plate is the layer of soft cartilage near the end of a child's bone, where the bone grows longer (shown as a pale band). Because the break reaches the joint surface, the pieces often need to be put back exactly, sometimes with an operation. ${SH_NOTE}` },
    { type: T.SH4, only: 'child', label: 'Growth plate: Salter-Harris IV', card: 'growth-plate fracture (Salter-Harris IV)', sub: 'Straight through the plate and the joint end', say: (s) => `The break runs through the end of the ${s} from the shaft side, across the growth plate and into the joint (Salter-Harris type IV). The growth plate is the layer of soft cartilage near the end of a child's bone, where the bone grows longer (shown as a pale band). The pieces usually need to be put back exactly, often with an operation, to protect growth and the joint surface. ${SH_NOTE}` },
    { type: T.SH5, only: 'child', label: 'Growth plate: Salter-Harris V', card: 'growth-plate crush (Salter-Harris V)', sub: 'Growth plate crushed', say: (s) => `The growth plate of the ${s} has been crushed (Salter-Harris type V). The growth plate is the layer of soft cartilage near the end of a child's bone, where the bone grows longer (shown as a pale band, darker where it is crushed). It is rare and may not show on the first X-ray, but it is the type most likely to slow or stop growth, so the child is followed up for some months. ${SH_NOTE}` },
    { type: T.CM1, only: 'chondro', label: 'Chondromalacia grade I', sub: 'Cartilage softened, still smooth', say: () => `The cartilage behind the kneecap has become soft and slightly swollen in this area (chondromalacia patella, grade I). Its surface is still smooth. ${CM_SAY} Early changes like this often settle with the right exercises; your clinician will say what applies to you.` },
    { type: T.CM2, only: 'chondro', label: 'Chondromalacia grade II', sub: 'Small surface cracks, less than half deep', say: () => `The cartilage behind the kneecap is softened, and its surface has started to roughen, with small cracks that go less than halfway into it (chondromalacia patella, grade II). ${CM_SAY}` },
    { type: T.CM3, only: 'chondro', label: 'Chondromalacia grade III', sub: 'Deep cracks, frayed surface', say: () => `The cartilage behind the kneecap has deeper cracks that reach more than halfway through it, and its surface is frayed (chondromalacia patella, grade III). The rough surface can grind or click as the kneecap moves. ${CM_SAY}` },
    { type: T.CM4, only: 'chondro', label: 'Chondromalacia grade IV', sub: 'Worn through to the bone', say: () => `In this area the cartilage behind the kneecap has worn away completely, so the bone underneath is showing (chondromalacia patella, grade IV). This is the same as arthritis of the joint between the kneecap and the thigh bone.` },
    { type: T.CD1, only: 'cart', label: 'Cartilage damage grade I', sub: 'Softened, still smooth', say: (s) => `The smooth cartilage that covers the joint end of the ${s} has become soft and slightly swollen in this area (grade I). Its surface is still smooth. Changes like this often cause few symptoms.` },
    { type: T.CD2, only: 'cart', label: 'Cartilage damage grade II', sub: 'Small surface cracks, less than half deep', say: (s) => `The cartilage on the joint end of the ${s} is softened here, and its surface has started to roughen, with small cracks that go less than halfway into it (grade II). ${CD_SAY}` },
    { type: T.CD3, only: 'cart', label: 'Cartilage damage grade III', sub: 'Deep cracks, frayed surface', say: (s) => `The cartilage on the joint end of the ${s} has deep cracks here that reach more than halfway through it, and its surface is frayed (grade III). The rough patch can catch, click or ache when the joint moves. ${CD_SAY}` },
    { type: T.CD4, only: 'cart', label: 'Cartilage damage grade IV', sub: 'Worn through to the bone', say: (s) => `In this area the cartilage on the joint end of the ${s} has gone completely, so the bone underneath is showing (grade IV). A small patch like this is a cartilage defect; when it spreads over the joint it is arthritis. ${CD_SAY}` },
    { type: T.OCD, only: 'cartAny', label: 'Loose cartilage piece (OCD)', sub: 'Cartilage and bone coming loose', say: (s) => `A small patch of cartilage, with a thin layer of the bone under it, is coming loose from the joint end of the ${s}: a crack runs all the way around it (an osteochondral lesion; in children and young adults this is often osteochondritis dissecans, OCD). If the piece comes free it can float in the joint and make it catch or lock. Small, stable pieces in young people often heal with rest; loose pieces may need surgery to fix or remove them.` },
    { type: T.OA1, label: 'Arthritis: early', sub: 'Cartilage thinning, small spurs', say: (s) => `The cartilage on the joint surface of the ${s} has started to thin and roughen here, and the bone has grown small lumps (bone spurs) at the joint edge: early osteoarthritis. Many people with changes like this have only mild symptoms; regular exercise and a healthy weight help protect the joint.` },
    { type: T.ARTHRITIS, label: 'Arthritis: moderate (bone spurs)', sub: 'Worn joint edge, bony lumps', say: (s) => `The joint surface of the ${s} is worn here, and the bone has grown small lumps (bone spurs) at the edge. This is osteoarthritis; it can cause stiffness and aching.` },
    { type: T.OA3, label: 'Arthritis: severe (bone on bone)', sub: 'Cartilage gone, large spurs', say: (s) => `The cartilage on the joint surface of the ${s} has worn away here, so bone rubs on bone. The bone underneath has become hard and polished, small fluid-filled holes (cysts) can form in it, and large bony lumps (bone spurs) have grown around the edge. This is severe osteoarthritis; it often causes pain, stiffness and a change in the shape of the joint. When exercise, pain relief and injections no longer help, a joint replacement or other operation may be offered.` },
    { type: T.INFLAM, label: 'Inflammatory arthritis (e.g. rheumatoid)', sub: 'Swollen joint lining, bone erosions', say: (s) => `The lining of the joint next to the ${s} is inflamed and swollen (shown in red). In inflammatory arthritis, such as rheumatoid arthritis, the body's own immune system attacks this lining. Over time it can thin the cartilage across the whole joint and eat small holes (erosions) into the bone at the joint edge. Medicines started early can control it and protect the joints.` },
    { type: T.GOUT, label: 'Gout (crystal deposits)', sub: 'Chalky crystal lumps, inflamed joint', say: (s) => `Crystals of uric acid have built up in the joint next to the ${s}. They set off sudden attacks of a hot, red, very painful, swollen joint (gout). Over years they can form chalky lumps (tophi, shown in white) that wear holes in the bone. Medicines that lower uric acid prevent attacks and slowly dissolve the crystals.` },
    { type: T.PLATE, treatment: true, label: 'Plate and screws', sub: 'Metal plate on the bone', say: (s) => `A metal plate is screwed onto the ${s} to hold the broken pieces in line while the bone heals.` },
    { type: T.ROD, treatment: true, only: 'long', label: 'Rod inside the bone (nail)', sub: 'Metal rod down the middle', say: (s) => `A metal rod (an intramedullary nail) runs down the inside of the ${s}, locked with a screw at each end, to hold the break in line while it heals. It usually stays in.` },
    { type: T.SCREWS, treatment: true, label: 'Screws', sub: 'Screws across the break', say: (s) => `Metal screws hold the pieces of the ${s} together.` },
    { type: T.CAST, treatment: true, label: 'Cast', sub: 'Hard cast around the limb', say: (s) => `A cast around the limb holds the ${s} still while it heals.` },
    { type: T.BRACE, treatment: true, label: 'Brace or splint', sub: 'Straps and side supports', say: (s) => `A brace around the joint near the ${s} supports it and limits movement while it heals.` },
    { type: T.REPLACE, treatment: true, label: 'Joint replacement', sub: 'Worn joint end replaced with metal', say: (s) => `The worn joint end of the ${s} has been replaced with a metal part (a joint replacement). The other side of the joint usually gets a metal or plastic part too.` },
    { type: 106, treatment: true, label: 'Tension-band wiring', sub: 'Two pins and a figure-of-eight wire', ok: (id) => id === 'patella' || id === 'ulna', say: (s) => `The broken ${s} is held with two parallel pins (K-wires) and a wire looped round their ends in a figure of eight over the back of the bone (tension-band wiring). When the muscle pulls, the wire turns that pull into pressure that squeezes the break together. The wires often rub under the skin and are sometimes removed after the bone has healed.` },
    { type: 107, treatment: true, label: 'Pins (K-wires)', sub: 'Thin wires across the break', ok: (id) => LIMB === 'hand' || /humerus|radius|ulna|metatarsal|toe|phalan|clavicle|_proximal$|_middle$|_distal$/.test(id), say: (s) => `Two or three thin, smooth metal pins (K-wires) have been passed through the skin and across the break in the ${s} to hold the pieces in line, usually with a cast or splint as well. The ends are often left bent outside the skin and covered, and the pins are pulled out in clinic after about 4 to 6 weeks, without another operation.` },
    { type: 108, treatment: true, label: 'External fixator (frame)', sub: 'Pins to a bar outside the limb', ok: (id) => ['tibia', 'femur', 'radius', 'humerus'].includes(id), say: (s) => `Metal pins pass through the skin into the ${s} above and below the break and are clamped to a strong bar outside the limb (an external fixator). It holds the break steady when the skin and soft tissue are too badly injured for a plate or rod, often as a first step after an open fracture, until a final operation. The pin sites are cleaned regularly to prevent infection.` },
    { type: 104, treatment: true, only: 'vertebra', label: 'Spinal fusion', sub: 'Screws, rods and a cage', ok: (id) => LIMB === 'spine' && FUSABLE(id), say: (s) => /^C\d/.test(s) ? `The disc below the ${s} has been removed from the front of the neck and replaced with a spacer (cage) filled with bone graft, and a small metal plate with screws holds the two vertebrae together while they grow into one solid bone (an anterior cervical discectomy and fusion, ACDF). It takes the pressure off the nerve or spinal cord. Turning and bending at this one level is lost; most people do not notice it.` : `The ${s} and the vertebra below it are held together with screws through the pedicles (the short pillars at the back of each vertebra) joined by two rods, and the disc between them is replaced by a spacer (cage) filled with bone graft. Over 6 to 12 months the two vertebrae grow into one solid bone (a spinal fusion). It is used for a slipped or unstable vertebra and some fractures. Movement at this one level is lost; the levels above and below carry a little more.` },
    { type: 105, treatment: true, only: 'vertebra', label: 'Cement (kyphoplasty)', sub: 'Collapsed bone filled with cement', ok: (id) => LIMB === 'spine' && /^(t\d+|l[1-5])$/.test(id), say: (s) => `Through two needles in the back, a small balloon has lifted the squashed ${s} partly back up, and the space has been filled with bone cement (shown in white), which sets hard in minutes (a kyphoplasty; without the balloon it is a vertebroplasty). It is used for painful compression fractures from osteoporosis or cancer and often eases the pain within days. Treating the osteoporosis itself helps prevent the next fracture.` },
    INJECT_TX,
    { type: T.DISLOC, only: 'disloc', label: 'Dislocated', sub: 'Out of its joint', say: (s, i = {}) => i.dislocSay || `The ${s} has come out of its joint (a dislocation).` },
    { type: T.SLIP, only: 'vertebra', label: 'Slipped forward (spondylolisthesis)', sub: 'Vertebra shifted over the one below', say: (s) => `The ${s} has slipped forward over the vertebra below it (spondylolisthesis), which can narrow the space for the nerves.` },
  ],
};
export const injuryKind = (id) => {
  let k = STRUCTURES[id]?.injury || STRUCTURES[id]?.kind;
  if (k === 'artery' || k === 'vein') k = 'vessel';
  return k === 'muscle' || k === 'skin' || k === 'nerve' || k === 'vessel' || k === 'bone' || k === 'ligament' || k === 'tendon' || k === 'meniscus' || k === 'labrum' || k === 'disc' || k === 'spinaldisc' || k === 'jawdisc' || k === 'jointcapsule' || k === 'pulley' || k === 'sheath' || k === 'retinaculum' ? k : null;
};
export const typeInfo = (kind, type) => INJURY_TYPES[kind].find((t) => t.type === type);
// The injury types offered for one structure: a structure can narrow its kind's list with `injuryTypes` (for example, no
// stress fractures or bone bruises on skull bones or teeth). Saved injuries of other types still render through typeInfo.
// `only`: a type for some structures only (`vertebra`: vertebrae; `long`: the long bones, which can take a rod)
const LONG = new Set(['femur', 'tibia', 'humerus', 'radius', 'ulna', 'fibula']);
// `child`: bones that grow from growth plates and take the children's breaks in the model (long bones, collarbone, hand and foot bones)
const CHILD = (id) => LONG.has(id) || /^clavicle$|metacarpal|metatarsal|_proximal$|_middle$|_distal$|phalan/.test(id);
// `cart`: bones with joint cartilage in the model (except the kneecap, whose cartilage types are chondromalacia); `cartAny`: with the kneecap
const hasCart = (id) => (CARTILAGE_OF[id] || []).some((c) => c !== 'costal_cartilage');
// limb treatments (plate, nail, screws, cast, brace, replacement) only on limb bones, not on the spine, ribs, skull, face or teeth
const NOT_LIMB = /rib|stern|vert|cervical|thoracic|lumbar|sacr|cocc|atlas|axis|dens|skull|cran|front|pariet|tempor|occip|sphen|ethm|nasal|maxill|mandib|zygom|lacrim|palat|vomer|tooth|teeth|incisor|canine|molar|hyoid|disc/;
const limbOk = (t, id) => !t.treatment || t.type === T.GRAFT || (t.ok ? t.ok(id) : (LIMB === 'leg' || LIMB === 'hand' || LIMB === 'shoulder') && !NOT_LIMB.test(id));
const onlyOk = (t, id) => limbOk(t, id) && (!t.only || (t.only === 'long' ? LONG.has(id) : t.only === 'child' ? CHILD(id) : t.only === 'cart' ? hasCart(id) && !STRUCTURES[id]?.chondro : t.only === 'cartAny' ? hasCart(id) : STRUCTURES[id]?.[t.only]));
export const injuryTypesFor = (id) => { const k = injuryKind(id), only = STRUCTURES[id]?.injuryTypes; return k ? INJURY_TYPES[k].filter((t) => (!only || only.includes(t.type) || t.draw || (t.treatment && t.type !== T.ROD && t.type !== T.REPLACE)) && onlyOk(t, id)) : []; };

// ---------------- GLSL ----------------
const NOISE = /* glsl */ `
float ih(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float inz(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ih(i), ih(i + vec3(1,0,0)), f.x), mix(ih(i + vec3(0,1,0)), ih(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(ih(i + vec3(0,0,1)), ih(i + vec3(1,0,1)), f.x), mix(ih(i + vec3(0,1,1)), ih(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 irot(vec3 v, vec3 axis, float a){ return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - cos(a)); }
`;
const UNI = /* glsl */ `
uniform int uInjN;
uniform vec4 uInjA[${MAX}];
uniform vec4 uInjB[${MAX}];
uniform vec4 uInjC[${MAX}];
uniform vec4 uInjD[${MAX}];
uniform vec4 uInjE[${MAX}];
uniform float uInjH[${MAX}]; // healing (v0.45): how far a break line has filled in, 0..1
uniform vec4 uInjF[${MAX}]; // severity (v0.39): x = size, y = amount; drawn fracture: z = point count, w = stage
uniform sampler2D uDraw; // drawn fracture lines: row i = points of injury i (w: 1 = joined to the last point, 2 = a new stroke), row i + ${MAX} = normals
uniform vec4 uFlap;
varying vec3 vIP; varying vec3 vOut; varying float vIU; varying float vIV; varying float vIR; varying float vSide; varying float vPiece; varying float vNear;
const float INJ_SC = ${(CFG.injuryScale ?? 1).toFixed(3)}; // cartilage and arthritis patches are drawn smaller on small joints (hand, jaw)
// distance from q to drawn fracture i; c = the nearest point on it, nn = the surface normal there, sd = the side of the line q is on
// tip: how far q lies beyond the end of the line (0 beside it), so nothing moves past the tip of a crack
float injPath(int i, vec3 q, out vec3 c, out vec3 nn, out float sd, out float tip) {
  float best = 1e4; c = q; nn = vec3(0.0, 0.0, 1.0); sd = 1.0; tip = 0.0; int cnt = int(uInjF[i].z + 0.5);
  vec4 a = texelFetch(uDraw, ivec2(0, i), 0); vec3 na = texelFetch(uDraw, ivec2(0, i + ${MAX}), 0).xyz;
  for (int j = 1; j < ${DRAW_PTS}; j++) { if (j >= cnt) break;
    vec4 b = texelFetch(uDraw, ivec2(j, i), 0); vec3 nb = texelFetch(uDraw, ivec2(j, i + ${MAX}), 0).xyz;
    if (b.w < 1.5) {
      vec3 ab = b.xyz - a.xyz; float L2 = max(dot(ab, ab), 1e-6); float t0 = dot(q - a.xyz, ab) / L2; float t = clamp(t0, 0.0, 1.0);
      vec3 cc = a.xyz + ab * t; float d = length(q - cc);
      if (d < best) { best = d; c = cc; nn = normalize(mix(na, nb, t)); vec3 sdir = cross(ab, nn); sd = dot(q - cc, sdir) >= 0.0 ? 1.0 : -1.0;
        bool first = a.w > 1.5, last = j + 1 >= cnt || texelFetch(uDraw, ivec2(j + 1, i), 0).w > 1.5;
        tip = (first && t0 < 0.0 ? -t0 : last && t0 > 1.0 ? t0 - 1.0 : 0.0) * sqrt(L2); }
    }
    a = b; na = nb;
  }
  return best;
}
// children's fractures (v0.44): coordinates around the spot. y runs along the bone toward its nearer end (E.xyz), x across the
// bone as seen from the tapped side, z out of the tapped surface (0 there, about -2H at the far side); H = half the bone's width.
void kidFrame(int i, vec3 q, out float x, out float y, out float z, out float H) {
  vec3 ax = uInjE[i].xyz; vec3 n0 = uInjC[i].xyz; vec3 ac = normalize(cross(ax, n0)); vec3 r = q - uInjA[i].xyz;
  x = dot(r, ac); y = dot(r, ax); z = dot(r, n0); H = max(uInjE[i].w, 0.15);
}
// Salter-Harris type g (1 to 5): the distance from (x, y) to the fracture lines, and m = how far the point belongs to the piece
// that moves (the end of the bone beyond the growth plate, with a corner of the shaft in type II, half of it in III and IV)
float shCrack(int g, float x, float y, float H, out float m) {
  float k = 0.05 * H, ph = abs(y), big = 1e4; float d = big; m = 0.0;
  if (g == 1) { d = ph; m = smoothstep(-k, k, y); }
  if (g == 2) { float x0 = -0.3 * H;
    float dp = x > x0 ? ph : length(vec2(x - x0, y));
    float dm = x < x0 && y < 0.0 ? abs(y - (x - x0)) * 0.7071 : big;
    d = min(dp, dm); m = max(smoothstep(-k, k, y), smoothstep(-k, k, x0 - x) * smoothstep(-k, k, y - (x - x0))); }
  if (g == 3) { float dp = x > 0.0 ? ph : length(vec2(x, y)); float dv = y > 0.0 && y < 3.0 * H ? abs(x) : big;
    d = min(dp, dv); m = smoothstep(-k, k, y) * smoothstep(-k, k, x); }
  if (g == 4) { float dv = y > 0.0 && y < 3.0 * H ? abs(x) : big; float dm = y <= 0.0 && y > -1.4 * H ? abs(x + 0.8 * y) * 0.781 : big;
    d = min(dv, dm); m = y > 0.0 ? smoothstep(-k, k, x) : smoothstep(-k, k, x + 0.8 * y); }
  return d;
}
`;

// bone: A = point.xyz, type   B = dir.xyz, seed   C = surface normal.xyz, sideSign
const BONE_VERT_NORMAL = /* glsl */ `
vec3 injPos = position; vSide = 0.0; vNear = 1.0; vPiece = aPiece;
for (int i = 0; i < ${MAX}; i++) { if (i >= uInjN) break;
  int ty = int(uInjA[i].w + 0.5); vec3 p = uInjA[i].xyz;
  float K = max(uInjF[i].x, 0.05), AM = uInjF[i].y; // severity: size and amount (1 = the usual look)
  // a mesh that holds several separate bones (all the ribs, the teeth, the toes): only the bone that was hit is changed
  if (uInjD[i].w > 0.5 && abs(aPiece - (uInjD[i].w - 1.0)) > 0.5) continue;
  if (ty == 24) {
    // displaced break: B = break plane normal, C.xyz = shift, C.w = which side moves (+-1; 2 = the whole bone moves; 3 = the piece breaks off),
    // D.xyz = pivot of the turn, E.xyz = turn (axis * angle), E.w = radius of the moving part (0 = the whole side moves)
    vec3 pn = uInjB[i].xyz; float sd = abs(uInjC[i].w);
    if (sd > 3.5) { // wedge (compression fracture): the front of the bone body is squashed toward its middle; the back wall stays
      float f = clamp((position.z - uInjC[i].x) / max(uInjC[i].y - uInjC[i].x, 0.01), 0.0, 1.0);
      injPos.y = uInjD[i].y + (injPos.y - uInjD[i].y) * (1.0 - uInjC[i].z * f);
      continue;
    }
    float s = dot(position - p, pn) + (inz(position * 4.0 + uInjB[i].w) - 0.5) * (uInjE[i].w > 0.0 || uInjD[i].w > 0.5 ? 0.18 : 0.5);
    if (uInjE[i].w > 0.0) vNear = min(vNear, 1.0 - smoothstep(uInjE[i].w * 0.55, uInjE[i].w, (length(position - p) / K)));
    if (sd > 1.5 && sd < 2.5 || s * sign(uInjC[i].w) > 0.0) {
      float w = uInjE[i].w > 0.0 ? 1.0 - smoothstep(uInjE[i].w * 0.55, uInjE[i].w, (length(position - p) / K)) : 1.0;
      float ang = length(uInjE[i].xyz) * w; vec3 ax = ang > 1e-5 ? normalize(uInjE[i].xyz) : vec3(1.0, 0.0, 0.0);
      vec3 pv = uInjD[i].xyz;
      injPos = pv + irot(position - pv, ax, ang) + uInjC[i].xyz * w;
      objectNormal = irot(objectNormal, ax, ang);
      vSide = sd > 1.5 && sd < 2.5 ? 0.0 : sd > 2.5 ? 2.0 : 1.0; vNear = w;
    }
  }
  if (ty == 22) { float d = (length(position - p) / K); injPos += objectNormal * 0.14 * AM * exp(-d * d / 0.35); }
  if (ty == 26) { float d = (length(position - p) / K) / INJ_SC; float f = 1.0 - smoothstep(0.4, 1.4, d);
    float bump = smoothstep(0.45, 0.8, inz(position / INJ_SC * 3.2 + uInjB[i].w)); injPos += objectNormal * (0.1 + 0.5 * bump) * AM * f * INJ_SC; }
  // early arthritis: small spurs on the bone, slightly thinned cartilage
  if (ty == 81) { float d = (length(position - p) / K) / INJ_SC; float f = 1.0 - smoothstep(0.3, 1.1, d);
    #ifdef INJ_CART
    injPos -= objectNormal * 0.04 * f * INJ_SC;
    #else
    float bump = smoothstep(0.55, 0.85, inz(position / INJ_SC * 3.6 + uInjB[i].w)); injPos += objectNormal * (0.03 + 0.2 * bump) * AM * f * INJ_SC;
    #endif
  }
  // severe arthritis: the worn middle fills the cartilage gap (bone on bone), large spurs grow in a ring around it
  if (ty == 82) { float d = (length(position - p) / K) / INJ_SC + (inz(position / INJ_SC * 1.3 + uInjB[i].w) - 0.5) * 0.5;
    #ifndef INJ_CART
    float ring = smoothstep(1.0, 1.6, d) * (1.0 - smoothstep(2.0, 2.9, d));
    float bump = smoothstep(0.35, 0.8, inz(position / INJ_SC * 2.4 + uInjB[i].w));
    // the worn middle rises by about the lost cartilage's thickness (about 2 mm), so with both bones marked the joint gap
    // closes as on an X-ray (narrowed joint space, bone on bone) instead of widening where the cartilage is gone
    injPos += objectNormal * ((0.35 + 1.1 * bump) * AM * ring + 0.22 * (1.0 - smoothstep(0.9, 1.6, d))) * INJ_SC;
    #endif
  }
  // inflammatory arthritis: small erosions (pits) at the joint edge; cartilage thinned evenly
  if (ty == 83) { float d = (length(position - p) / K) / INJ_SC;
    #ifdef INJ_CART
    injPos -= objectNormal * 0.05 * (1.0 - smoothstep(1.6, 3.0, d)) * INJ_SC;
    #else
    float pit = smoothstep(0.66, 0.78, inz(position / INJ_SC * 3.0 + uInjB[i].w)) * (1.0 - smoothstep(0.8, 1.9, d));
    injPos -= objectNormal * 0.16 * AM * pit * INJ_SC;
    #endif
  }
  // gout: one punched-out erosion with an overhanging edge
  if (ty == 84) { float d = (length(position - p) / K) / INJ_SC;
    #ifndef INJ_CART
    injPos += objectNormal * (0.1 * smoothstep(0.35, 0.55, d) * (1.0 - smoothstep(0.55, 0.85, d)) - 0.3 * (1.0 - smoothstep(0.3, 0.5, d))) * INJ_SC;
    #endif
  }
  // children's fractures (v0.44)
  if (ty == 85 || ty == 86 || ty >= 91 && ty <= 95) { float x, y, z, H; kidFrame(i, position, x, y, z, H); vec3 ax = uInjE[i].xyz, n0 = uInjC[i].xyz;
    if (length(vec3(x, y, z)) < 6.0 * H) {
      // buckle: the thin shaft wall is squashed into a ring-shaped bulge
      if (ty == 85) injPos += objectNormal * 0.45 * H * AM * exp(-(y * y) / (0.07 * H * H));
      // greenstick: the end beyond the spot bends away from the tapped side (that side cracks open, the far side holds like a hinge)
      if (ty == 86) { float ang = 0.17 * AM * smoothstep(-0.2 * H, 0.9 * H, y); vec3 bx = normalize(cross(ax, -n0)); vec3 pv = uInjA[i].xyz - n0 * 2.0 * H;
        injPos = pv + irot(injPos - pv, bx, ang); objectNormal = irot(objectNormal, bx, ang); }
      // growth plate: the piece beyond the break shifts a little (the end of the bone slips sideways off the shaft)
      if (ty >= 91 && ty <= 94) { float m; shCrack(ty - 90, x, y, H, m); vec3 ac = normalize(cross(ax, n0));
        vec3 dv = uInjC[i].w > 1.5 ? uInjD[i].xyz : ty == 92 ? -ac : ty == 94 ? normalize(ac + ax * 0.5) : ac;
        injPos += dv * 0.22 * H * AM * m; }
    } }
  if (ty == 27) { injPos += vec3(0.0, 0.0, 0.75 * AM); }
  // drawn fracture (v0.39): when severe, the bone on one side of the line steps up and away from the other side
  if (ty == 29 && uInjF[i].w > 1.5) { vec3 c, nn; float sd, tip; float d = injPath(i, position, c, nn, sd, tip);
    // the moving side ramps up just beside the crack (no torn triangles), fades away from it and stops at the crack's tips
    float R = 2.4 * INJ_SC; float w = (1.0 - smoothstep(R * 0.45, R, d)) * smoothstep(0.06 * INJ_SC, 0.3 * INJ_SC, d) * (1.0 - smoothstep(0.0, 0.6 * INJ_SC, tip));
    if (sd > 0.0 && w > 0.0) { vec3 away = position - c; away -= nn * dot(away, nn); away = length(away) > 1e-4 ? normalize(away) : vec3(0.0);
      injPos += (nn * 0.1 + away * 0.14) * AM * INJ_SC * w; } }
  if (ty == 28) { float ang = length(uInjB[i].xyz); vec3 ax = ang > 0.0001 ? uInjB[i].xyz / ang : vec3(1.0, 0.0, 0.0);
    injPos = p + irot(injPos - p, ax, ang) + uInjC[i].xyz; objectNormal = irot(objectNormal, ax, ang); }
  #ifdef INJ_CART
  int cg = ty >= 75 && ty <= 78 ? ty - 4 : ty; // cartilage damage grades I to IV are drawn like chondromalacia
  if (cg >= 71 && cg <= 73) { float d = (length(position - p) / K) / INJ_SC; float R = cg == 71 ? 1.5 : cg == 72 ? 1.4 : 1.7;
    injPos += objectNormal * (cg == 71 ? 0.11 : 0.06) * INJ_SC * (1.0 - smoothstep(R * 0.35, R, d + (inz(position / INJ_SC * 2.0 + uInjB[i].w) - 0.5) * 0.4)); }
  // OCD: an island of cartilage, ringed by a crack, lifted and tilted a little (loose in its bed)
  if (ty == 79) { vec3 r = (position - p) / K; float d = length(r) / INJ_SC + (inz(position / INJ_SC * 2.2 + uInjB[i].w) - 0.5) * 0.25;
    if (d < 0.8) injPos += objectNormal * (0.1 * INJ_SC + 0.09 * dot(r, uInjB[i].xyz)); }
  #endif
  // soft tissue
  if (ty == 32) { vec3 r0 = (position - p) / K; float dy = r0.y; float rad = length(r0 - vec3(0.0, dy, 0.0));
    injPos += vec3(0.0, sign(dy) * 0.6 * AM * exp(-abs(dy) / 2.5), 0.0) * (1.0 - smoothstep(2.5, 5.0, rad)); }
  // pinched nerve: flattened where it is squeezed, swollen just before it
  if (ty == 55) { float d = (length(position - p) / K);
    injPos -= objectNormal * 0.11 * AM * (1.0 - smoothstep(0.35, 0.9, d));
    injPos += objectNormal * 0.12 * exp(-pow((d - 1.6) / 0.7, 2.0)); }
  if (ty == 33 || ty == 34 || ty == 35 || ty == 51 || ty == 54) { float d = (length(position - p) / K);
    float R = ty == 35 ? 7.0 : ty == 34 ? 4.5 : ty == 33 ? 2.5 : ty == 54 ? 3.0 : 1.6; float a = ty == 35 ? 0.65 : ty == 34 ? 0.5 : ty == 33 ? 0.25 : ty == 54 ? 0.25 : 0.12;
    injPos += objectNormal * a * AM * (1.0 - smoothstep(R * 0.3, R, d)); }
}
`;
const BONE_FRAG = /* glsl */ `
#define XR_MARK
float xrMark = 0.0; // how dark this spot is on the X-ray view: a crack is a thin dark line right through the bone
{
  vec3 col = diffuseColor.rgb; bool drawnIn = false;
  if (vSide > 0.001 && vSide < 0.999 && vNear > 0.05 || vSide > 1.5) discard; // open the break (only near a local break)
  for (int i = 0; i < ${MAX}; i++) { if (i >= uInjN) break;
    if (uInjD[i].w > 0.5 && abs(vPiece - (uInjD[i].w - 1.0)) > 0.5) continue;
    int ty = int(uInjA[i].w + 0.5); vec3 p = uInjA[i].xyz; vec3 rel = (vIP - p) / max(uInjF[i].x, 0.05); // severity scales the size
    if (ty == 29) { // drawn fracture line: a clean, slightly jagged crack along the drawn path; it opens wider the more severe it is
      vec3 c, nn; float sd, tip; float d = injPath(i, vIP, c, nn, sd, tip); float st = uInjF[i].w;
      float dj = d + (inz(vIP * 16.0 / INJ_SC + uInjB[i].w) - 0.5) * 0.035 * INJ_SC + (inz(vIP * 5.0 / INJ_SC + uInjB[i].w) - 0.5) * 0.03 * INJ_SC;
      float HL = 1.0 - uInjH[i]; // healing fills the line in
      float gap = (st < 0.5 ? 0.016 : st < 1.5 ? 0.05 : 0.09) * INJ_SC * uInjF[i].x * HL;
      if (dj < gap && gl_FrontFacing && HL > 0.6) discard; // opens the crack; the inside of the bone shows dark through it
      drawnIn = true;
      col = mix(col, vec3(0.12, 0.06, 0.04), (1.0 - smoothstep(gap, gap + (st < 0.5 ? 0.04 : 0.07) * INJ_SC, dj)) * 0.95 * HL);
      xrMark = max(xrMark, (1.0 - smoothstep(gap, gap + 0.09 * INJ_SC, dj)) * 0.9 * HL); // X-ray: the drawn line shows dark
      col = mix(col, vec3(0.78, 0.45, 0.42), 0.32 * HL * (1.0 - smoothstep(0.05, 0.55 * INJ_SC, d)));
      continue;
    }
    vec3 dir = uInjB[i].xyz; vec3 n0 = uInjC[i].xyz; float seed = uInjB[i].w;
    if (ty == 85 || ty == 86 || ty >= 91 && ty <= 95) { // children's fractures (v0.44)
      float x, y, z, H; kidFrame(i, vIP, x, y, z, H); float AMf = uInjF[i].y;
      if (length(vec3(x, y, z)) < 6.0 * H) {
        float jag = (inz(vIP * 14.0 / INJ_SC + seed) - 0.5) * 0.06 * H + (inz(vIP * 4.0 / INJ_SC + seed) - 0.5) * 0.05 * H;
        if (ty >= 91) { // the growth plate: a pale band of cartilage across the bone
          float band = 1.0 - smoothstep(0.05 * H, 0.09 * H, abs(y + jag * 0.5));
          col = mix(col, ty == 95 ? vec3(0.50, 0.46, 0.50) : vec3(0.74, 0.82, 0.90), band * 0.85);
          if (ty == 95) col = mix(col, vec3(0.30, 0.22, 0.24), band * step(0.55, inz(vIP * 22.0 / INJ_SC + seed)) * 0.7); // crushed
          xrMark = max(xrMark, band * 0.55); // on an X-ray the growth plate shows as a dark line
          if (ty <= 94) { float m; float d = shCrack(ty - 90, x, y, H, m) + jag; float gap = (0.01 + 0.03 * min(AMf, 2.0)) * H;
            if (d < gap && gl_FrontFacing) discard;
            drawnIn = true;
            col = mix(col, vec3(0.14, 0.07, 0.05), (1.0 - smoothstep(gap, gap + 0.06 * H, d)) * 0.95);
            xrMark = max(xrMark, (1.0 - smoothstep(gap, gap + 0.1 * H, d)) * 0.9);
            col = mix(col, vec3(0.78, 0.45, 0.42), 0.3 * (1.0 - smoothstep(0.05 * H, 0.5 * H, d))); }
        }
        if (ty == 86) { // greenstick: a crack across the tension side that stops partway, a crease on the far side
          float reach = smoothstep(-1.3 * H, -0.9 * H, z);
          float d = abs(y + jag); float gap = (0.02 + 0.04 * min(AMf, 2.0)) * H;
          if (d < gap * reach && gl_FrontFacing && reach > 0.5) discard;
          drawnIn = true;
          col = mix(col, vec3(0.15, 0.08, 0.06), (1.0 - smoothstep(gap, gap + 0.07 * H, d)) * reach * 0.95);
          col = mix(col, vec3(0.45, 0.30, 0.24), (1.0 - smoothstep(0.02 * H, 0.08 * H, d)) * (1.0 - reach) * 0.5);
          xrMark = max(xrMark, (1.0 - smoothstep(gap, gap + 0.1 * H, d)) * reach * 0.85);
        }
        if (ty == 85) { // buckle: a faint crease on the bulge
          float d = abs(y + jag * 0.5); col = mix(col, vec3(0.55, 0.40, 0.32), (1.0 - smoothstep(0.03 * H, 0.12 * H, d)) * 0.85);
          col = mix(col, vec3(0.78, 0.45, 0.42), 0.3 * exp(-(y * y) / (0.1 * H * H)));
          xrMark = max(xrMark, (1.0 - smoothstep(0.02 * H, 0.1 * H, d)) * 0.35);
        }
      }
      continue;
    }
    vec3 perp = normalize(cross(n0, dir));
    float s = dot(rel, dir), q = dot(rel, perp), depth = abs(dot(rel, n0));
    if (ty == 21) {
      float d = length(rel) + (inz(vIP * 3.0 + seed) - 0.5) * 0.5;
      float f = 1.0 - smoothstep(0.3, 1.5, d);
      vec3 bruise = mix(vec3(0.72, 0.62, 0.30), vec3(0.42, 0.16, 0.30), smoothstep(0.2, 0.75, f));
      col = mix(col, bruise, f * 0.85 * (1.0 - uInjH[i]) * (0.75 + 0.25 * inz(vIP * 9.0)));
    }
    if (ty == 22 || ty == 23) {
      float L = ty == 22 ? 0.7 : 1.8; float w = ty == 22 ? 0.03 : 0.04;
      float jit = (inz(vec3(s * 5.0, seed, 1.0)) - 0.5) * 0.16 + (inz(vec3(s * 17.0, seed, 3.0)) - 0.5) * 0.04;
      float line = (1.0 - smoothstep(w * 0.4, w, abs(q - jit))) * (1.0 - smoothstep(L * 0.75, L, abs(s))) * step(depth, 0.9);
      if (ty == 23) { // a short branch
        vec3 bd = normalize(dir + perp * 0.8); float bs = dot(rel - dir * 0.5, bd); float bq = dot(rel - dir * 0.5, normalize(cross(n0, bd)));
        float bj = (inz(vec3(bs * 6.0, seed, 7.0)) - 0.5) * 0.1;
        line = max(line, (1.0 - smoothstep(w * 0.3, w * 0.8, abs(bq - bj))) * step(0.0, bs) * (1.0 - smoothstep(0.35, 0.6, bs)) * step(depth, 0.9));
      }
      line *= 1.0 - uInjH[i]; // healing: the line fills in with new bone
      col = mix(col, vec3(0.16, 0.08, 0.06), line * (ty == 22 ? 0.55 : 0.92));
      // X-ray: the crack is a plane through the whole bone, so it also darkens the far side (and is a bit wider to read)
      float xw = w * 1.6;
      float xl = (1.0 - smoothstep(xw * 0.4, xw, abs(q - jit))) * (1.0 - smoothstep(L * 0.75, L, abs(s))) * step(depth, 3.0);
      xrMark = max(xrMark, xl * (ty == 22 ? 0.55 : 0.9) * (1.0 - uInjH[i]));
      if (ty == 22) col = mix(col, vec3(0.78, 0.45, 0.42), 0.35 * (1.0 - uInjH[i]) * exp(-dot(rel, rel) / 0.3));
    }
    if (ty == 31) { float d = length(rel) + (inz(vIP * 1.2 + seed) - 0.5) * 1.2; float f = 1.0 - smoothstep(1.2, 3.4, d);
      float fib = inz(vec3(vIP.x * 6.0, vIP.y * 0.9, vIP.z * 6.0) + seed);
      if (f > 0.4 && fib > 0.74) discard;
      col = mix(col, mix(vec3(0.38, 0.04, 0.12), vec3(0.2, 0.02, 0.06), smoothstep(0.5, 0.74, fib)), f * 0.85); }
    if (ty == 32) { float d = length(rel - vec3(0.0, rel.y, 0.0)); float band = abs(rel.y) - (inz(vIP * 2.0 + seed) - 0.5) * 0.5;
      if (band < 0.45 && d < 4.0) discard;
      col = mix(col, vec3(0.6, 0.1, 0.1), (1.0 - smoothstep(0.45, 1.6, band)) * (1.0 - smoothstep(3.0, 4.0, d)) * 0.8); }
    if (ty == 33 || ty == 34) { float R = ty == 34 ? 4.5 : 2.5; float d = length(rel) + (inz(vIP * 1.5 + seed) - 0.5) * R * 0.4;
      float f = 1.0 - smoothstep(R * 0.2, R, d);
      vec3 b = ty == 34 ? mix(vec3(0.45, 0.12, 0.2), vec3(0.25, 0.05, 0.12), inz(vIP * 4.0)) : vec3(0.45, 0.16, 0.32);
      col = mix(col, b, f * 0.8); }
    if (ty == 35) { float d = length(rel); float f = 1.0 - smoothstep(2.0, 7.0, d);
      col = mix(col, vec3(0.55, 0.16, 0.36), f * 0.6); }
    if (ty == 41) { vec3 dd = normalize(cross(n0, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.35, 0.0)); float sl = dot(rel, dd); float w = length(rel - dd * sl - n0 * dot(rel, n0));
      float L = 2.2; float wid = 0.1 * (1.0 - smoothstep(L * 0.6, L, abs(sl)));
      if (w < wid && abs(sl) < L && depth < 1.0) discard;
      col = mix(col, vec3(0.65, 0.12, 0.12), (1.0 - smoothstep(wid, wid + 0.25, w)) * step(abs(sl), L) * step(depth, 1.0) * 0.8); }
    if (ty == 42 || ty == 44) { float R = ty == 44 ? 3.6 : 1.2; float d = length(rel - n0 * dot(rel, n0)) + (inz(vIP * (ty == 44 ? 0.9 : 2.5) + seed) - 0.5) * R * 0.5;
      if (d < R && depth < 1.5) discard;
      col = mix(col, vec3(0.6, 0.1, 0.1), (1.0 - smoothstep(R, R + 0.6, d)) * step(depth, 1.5) * 0.85); }
    if (ty == 43) { float d = length(rel) + (inz(vIP * 2.0 + seed) - 0.5) * 0.9; float f = 1.0 - smoothstep(0.6, 2.0, d);
      col = mix(col, mix(vec3(0.85, 0.42, 0.4), vec3(0.62, 0.15, 0.15), inz(vIP * 14.0)), f * 0.85); }
    if (ty == 51) { float f = 1.0 - smoothstep(0.3, 1.6, length(rel)); col = mix(col, vec3(0.8, 0.35, 0.35), f * 0.7); }
    if (ty == 55) { float d = length(rel); col = mix(col, vec3(0.93, 0.90, 0.82), (1.0 - smoothstep(0.3, 0.8, d)) * 0.6);
      col = mix(col, vec3(0.85, 0.40, 0.38), (1.0 - smoothstep(0.9, 3.0, d)) * smoothstep(0.5, 1.0, d) * 0.6); }
    if (ty == 52 || ty == 53) { float band = abs(rel.y) - (inz(vIP * 4.0 + seed) - 0.5) * 0.15;
      if (band < 0.3 && length(rel) < 2.5) discard;
      col = mix(col, ty == 53 ? vec3(0.45, 0.02, 0.04) : vec3(0.8, 0.3, 0.3), (1.0 - smoothstep(0.3, 1.2, band)) * (1.0 - smoothstep(1.5, 2.5, length(rel))) * 0.8); }
    if (ty == 54) { float f = 1.0 - smoothstep(1.0, 3.6, length(rel)); col = mix(col, vec3(0.3, 0.03, 0.08), f * 0.9); }
    if (ty == 26) {
      float d = length(rel) / INJ_SC; float f = 1.0 - smoothstep(0.4, 1.5, d);
      #ifdef INJ_CART
      if (d + (inz(vIP / INJ_SC * 2.5 + seed) - 0.5) * 0.6 < 1.15) discard; // the cartilage is worn through here
      #endif
      col = mix(col, vec3(0.80, 0.72, 0.52), f * 0.55 * (0.6 + 0.4 * inz(vIP / INJ_SC * 6.0)));
    }
    if (ty == 81) { // early arthritis
      float d = length(rel) / INJ_SC + (inz(vIP / INJ_SC * 1.6 + seed) - 0.5) * 0.4; float f = 1.0 - smoothstep(0.5, 1.4, d);
      #ifdef INJ_CART
      col = mix(col, mix(vec3(0.84, 0.77, 0.58), vec3(0.74, 0.65, 0.48), inz(vIP / INJ_SC * 5.0 + seed)), f * 0.75);
      float c1 = abs(inz(vIP / INJ_SC * 5.5 + seed) - 0.5);
      col = mix(col, vec3(0.42, 0.32, 0.24), (1.0 - smoothstep(0.02, 0.05, c1)) * f * 0.6);
      #else
      col = mix(col, vec3(0.82, 0.74, 0.55), f * 0.35);
      #endif
    }
    if (ty == 82) { // severe arthritis
      float d = length(rel) / INJ_SC + (inz(vIP / INJ_SC * 1.3 + seed) - 0.5) * 0.5;
      #ifdef INJ_CART
      if (d < 2.0) discard; // cartilage gone: bone on bone
      col = mix(col, vec3(0.55, 0.45, 0.33), (1.0 - smoothstep(2.0, 2.7, d)) * 0.8 * (0.6 + 0.4 * inz(vIP / INJ_SC * 12.0 + seed)));
      #else
      float core = 1.0 - smoothstep(1.2, 1.9, d);
      // hard, polished bone (eburnation) with grooves, small cysts under it; yellowed spurs around
      float groove = 1.0 - smoothstep(0.03, 0.09, abs(fract(dot(rel, dir) / INJ_SC * 2.2 + inz(vIP / INJ_SC * 2.0) * 0.6) - 0.5));
      col = mix(col, mix(vec3(0.95, 0.91, 0.82), vec3(0.70, 0.60, 0.48), groove * 0.7), core * 0.9);
      float cyst = (1.0 - smoothstep(0.05, 0.12, length(fract(vIP / INJ_SC * 1.7 + seed) - 0.5) - 0.16)) * (1.0 - smoothstep(0.6, 1.3, d));
      col = mix(col, vec3(0.38, 0.27, 0.22), cyst * 0.85);
      col = mix(col, vec3(0.80, 0.70, 0.50), smoothstep(1.4, 1.9, d) * (1.0 - smoothstep(2.4, 3.0, d)) * 0.55);
      #endif
    }
    if (ty == 83) { // inflammatory arthritis
      float d = length(rel) / INJ_SC;
      #ifdef INJ_CART
      col = mix(col, vec3(0.80, 0.70, 0.56), (1.0 - smoothstep(1.8, 3.2, d)) * 0.55); // thinned evenly, dull
      #else
      float pit = smoothstep(0.66, 0.78, inz(vIP / INJ_SC * 3.0 + seed)) * (1.0 - smoothstep(0.8, 1.9, d));
      col = mix(col, vec3(0.86, 0.52, 0.48), (1.0 - smoothstep(1.0, 2.6, d)) * 0.4); // inflamed, more blood flow
      col = mix(col, vec3(0.42, 0.18, 0.16), pit * 0.9);
      #endif
    }
    if (ty == 84) { // gout
      float d = length(rel) / INJ_SC;
      #ifdef INJ_CART
      col = mix(col, vec3(0.98, 0.97, 0.93), step(0.7, inz(vIP / INJ_SC * 9.0 + seed)) * (1.0 - smoothstep(1.0, 2.2, d)) * 0.9); // crystals on the cartilage
      #else
      col = mix(col, vec3(0.86, 0.52, 0.48), (1.0 - smoothstep(0.8, 2.2, d)) * 0.4);
      col = mix(col, vec3(0.36, 0.2, 0.16), (1.0 - smoothstep(0.38, 0.5, d)) * 0.85);
      #endif
    }
    if (ty == 79) { // OCD: crack around the island; bone under it darker (oedema, a thin layer coming away)
      float d = length(rel) / INJ_SC + (inz(vIP / INJ_SC * 2.2 + seed) - 0.5) * 0.25;
      #ifdef INJ_CART
      if (abs(d - 0.8) < 0.09) discard;
      col = mix(col, vec3(0.86, 0.78, 0.56), (1.0 - smoothstep(0.62, 0.8, d)) * 0.55);
      col = mix(col, vec3(0.55, 0.45, 0.36), smoothstep(0.62, 0.71, d) * (1.0 - smoothstep(0.71, 0.8, d)) * 0.6); // the island's edge
      #else
      col = mix(col, vec3(0.30, 0.18, 0.14), (1.0 - smoothstep(0.06, 0.14, abs(d - 0.8))) * 0.9);
      col = mix(col, vec3(0.62, 0.42, 0.36), (1.0 - smoothstep(0.6, 0.8, d)) * 0.5);
      #endif
    }
    int cgf = ty >= 75 && ty <= 78 ? ty - 4 : ty; // cartilage damage grades I to IV are drawn like chondromalacia
    if (cgf >= 71 && cgf <= 74) { int ty = cgf; vec3 rel = rel / INJ_SC; vec3 vIP = vIP / INJ_SC;
      // chondromalacia: patch on the cartilage behind the kneecap; size and depth grow with the grade
      float R = ty == 71 ? 1.7 : ty == 72 ? 1.7 : ty == 73 ? 1.9 : 2.0;
      float d = length(rel) + (inz(vIP * 1.6 + seed) - 0.5) * 0.45;
      float f = 1.0 - smoothstep(R * 0.45, R, d);
      #ifdef INJ_CART
      // softened: duller, slightly yellow-grey, blotchy
      col = mix(col, mix(vec3(0.84, 0.76, 0.56), vec3(0.72, 0.62, 0.46), inz(vIP * 5.0 + seed)), f * (ty == 71 ? 0.7 : 0.82));
      if (ty >= 72) {
        // cracks: a network of thin lines (fibrillation), finer and shallower in grade II
        float sc = ty == 72 ? 5.5 : 4.0;
        float c1 = abs(inz(vIP * sc + seed) - 0.5), c2 = abs(inz(vIP * sc * 1.9 + seed + 3.1) - 0.5);
        float w = ty == 72 ? 0.05 : 0.075;
        float crack = max(1.0 - smoothstep(w * 0.4, w, c1), (1.0 - smoothstep(w * 0.3, w * 0.8, c2)) * 0.7) * f;
        if (ty == 73 && crack > 0.85 && f > 0.35) discard; // deep fissures, through to the bone below in places
        col = mix(col, vec3(0.36, 0.26, 0.20), crack * (ty == 72 ? 0.75 : 0.9));
        if (ty == 73) col = mix(col, vec3(0.86, 0.80, 0.68), 0.35 * f * step(0.62, inz(vIP * 14.0 + seed))); // frayed tufts
      }
      if (ty == 74) {
        if (d < R * 0.62) discard; // worn through: the bone shows
        float rim = 1.0 - smoothstep(R * 0.62, R * 0.95, d);
        col = mix(col, vec3(0.62, 0.52, 0.40), rim * 0.7 * (0.6 + 0.4 * inz(vIP * 12.0 + seed)));
      }
      #else
      // the bone under worn-through cartilage (grade IV): bare, polished, a little reddish
      if (ty == 74) col = mix(col, mix(vec3(0.78, 0.58, 0.46), vec3(0.66, 0.42, 0.34), inz(vIP * 6.0 + seed)), (1.0 - smoothstep(R * 0.5, R * 0.8, d)) * 0.8);
      #endif
    }
    if (ty == 67 && dot(rel, uInjB[i].xyz) > 0.0) discard; // joint replacement: the native joint end is cut away
    if (ty == 110 && length(rel) < uInjB[i].x) discard; // discectomy (v0.51): a small window cut in the bony arch
    if (ty == 109 && length(rel) < 4.0) { float cd = abs(dot(rel, uInjB[i].xyz)); if (cd < 0.1) discard; col = mix(col, vec3(0.78, 0.46, 0.42), (1.0 - smoothstep(0.1, 0.3, cd)) * 0.6); } // released band (v0.51)
    if (ty == 24 && abs(uInjC[i].w) < 1.5) {
      float sd = dot(rel, uInjB[i].xyz) + (inz(vIP * 4.0 + seed) - 0.5) * (uInjE[i].w > 0.0 || uInjD[i].w > 0.5 ? 0.18 : 0.5);
      float near = uInjE[i].w > 0.0 ? 1.0 - smoothstep(min(uInjE[i].w * 0.6, 2.0), min(uInjE[i].w, 3.0), length(rel)) : 1.0;
      col = mix(col, vec3(0.35, 0.2, 0.15), (1.0 - smoothstep(0.0, 0.16, abs(sd))) * 0.7 * near * (1.0 - uInjH[i]));
    }
    if (ty == 25) {
      vec3 flat_ = rel - n0 * dot(rel, n0); float d = length(flat_);
      float ang = atan(q, s);
      float R = 0.85 * uInjC[i].w * (0.75 + 0.5 * inz(vec3(ang * 2.0, seed, 0.0)));
      if (d < R && depth < 1.1) discard;
      float rays = 0.0;
      for (int k = 0; k < 5; k++) {
        float a = float(k) * 1.2566 + seed;
        vec3 rd = dir * cos(a) + perp * sin(a);
        float rs = dot(flat_, rd); float rq = dot(flat_, normalize(cross(n0, rd)));
        float jit = (inz(vec3(rs * 6.0, seed + float(k), 2.0)) - 0.5) * 0.12;
        rays = max(rays, (1.0 - smoothstep(0.006, 0.022, abs(rq - jit))) * step(R * 0.9, rs) * (1.0 - smoothstep(1.4 * uInjC[i].w, 2.2 * uInjC[i].w, rs)));
      }
      col = mix(col, vec3(0.15, 0.08, 0.06), rays * step(depth, 1.1));
      col = mix(col, vec3(0.45, 0.2, 0.15), (1.0 - smoothstep(R, R + 0.12, d)) * 0.6 * step(depth, 1.1));
    }
  }
  if (!gl_FrontFacing) col = drawnIn ? vec3(0.07, 0.04, 0.035) : vec3(0.5, 0.17, 0.13) * (0.6 + 0.5 * inz(vIP * 9.0));
  diffuseColor.rgb = col;
}
`;

// sweeps: A = u0, type   B.x = seed
const SWEEP_VERT = /* glsl */ `
vec3 injPos = position; vSide = 0.0;
vec3 cen = aCen; vec3 tg = normalize(aTan);
for (int i = 0; i < ${MAX}; i++) { if (i >= uInjN) break;
  int ty = int(uInjA[i].w + 0.5); float du = uv.x - uInjA[i].x; float ad = abs(du) / max(uInjF[i].x, 0.05); float sg = du < 0.0 ? -1.0 : 1.0; float AM = uInjF[i].y;
  if (ty == 1) { float w = 1.0 - smoothstep(0.0, 0.9, ad); injPos = mix(injPos, cen + (injPos - cen) * 0.8, w); }
  if (ty == 4) { float w = 1.0 - smoothstep(0.2, 1.3, ad); // tendinopathy: a spindle-shaped swelling, slightly lumpy
    injPos = cen + (injPos - cen) * (1.0 + 0.55 * AM * w) + normal * w * (inz(vec3(uv.y * 18.0, uv.x * 6.0, 3.0)) - 0.5) * 0.08; }
  if (ty == 2) { float w = 1.0 - smoothstep(0.0, 0.7, ad); injPos = mix(injPos, cen + (injPos - cen) * (1.0 - 0.38 * min(AM, 2.0)), w);
    injPos += normal * w * (inz(vec3(uv.y * 40.0, uv.x * 4.0, 1.0)) - 0.5) * 0.12; }
  if (ty == 3) { float gap = 0.32, L = 1.0;
    if (ad < gap + L) {
      float k = 1.0 - clamp((ad - gap) / L, 0.0, 1.0); float kk = k * k;
      injPos = cen + (injPos - cen) * mix(1.0, 0.45, k) + tg * sg * k * 0.35;
      vec3 perp = normalize(cross(tg, vec3(0.3, 1.0, 0.2)));
      vec3 perp2 = cross(tg, perp);
      float a = kk * 2.6 * sg;
      injPos += (perp * (1.0 - cos(a)) + perp2 * sin(a) * 0.6) * 0.55 * k;
    }
  }
  if (ty == 6) { injPos = cen + (injPos - cen) * (1.0 - 0.09 * min(AM, 1.8)); } // frozen shoulder: the whole capsule tightens round the head
  if (ty == 7 || ty == 8) { float w = 1.0 - smoothstep(0.3, 1.6, ad); injPos = cen + (injPos - cen) * (1.0 + (ty == 7 ? 0.3 : 0.38) * AM * w); } // thickened pulley or tunnel
  if (ty == 11) { float w = 1.0 - smoothstep(0.0, 0.7, ad);
    injPos += tg * sg * 0.22 * w * smoothstep(0.2, 0.7, aRad); }
  if (ty == 12) { float env = 1.0 - smoothstep(0.9, 1.7, ad);
    float inner = step(0.5, aRad);
    injPos += (-aSide * 0.85 + vec3(0.0, 0.22, 0.0)) * env * inner; }
  if (ty == 14) { injPos.y = cen.y + (injPos.y - cen.y) * (1.0 - 0.45 * min(AM, 1.6)); injPos += aSide * 0.12 * (1.0 - aRad); }
  if (ty == 15) { float back = smoothstep(0.1, 0.8, -aSide.z); injPos += aSide * 0.85 * AM * back * (1.0 - aRad * 0.7); }
  if (ty == 13) { bool toward = uFlap.w > 0.5;
    if (du > 0.0 && du < 1.1 && (toward || aRad > 0.42)) {
      float lift = (1.0 - du / 1.1); float r = toward ? 1.0 : smoothstep(0.42, 1.0, aRad);
      if (toward) injPos += normalize(uFlap.xyz - cen) * 0.6 * lift + normal * 0.08 * lift;
      else injPos += vec3(0.0, 0.85, 0.0) * lift * r + (-aSide) * 0.35 * lift * r; } }
}
vIU = uv.x; vIV = uv.y; vIR = aRad; vOut = position - aCen;
`;
const SWEEP_FRAG = /* glsl */ `
{
  vec3 col = diffuseColor.rgb;
  for (int i = 0; i < ${MAX}; i++) { if (i >= uInjN) break;
    int ty = int(uInjA[i].w + 0.5); float du = vIU - uInjA[i].x; float ad = abs(du) / max(uInjF[i].x, 0.05);
    if (ty == 1) col = mix(col, col * vec3(1.0, 0.82, 0.8), (1.0 - smoothstep(0.0, 0.9, ad)) * 0.7);
    if (ty == 4) { float w = 1.0 - smoothstep(0.2, 1.3, ad); // dull, yellowish, with small new vessels
      float vess = 1.0 - smoothstep(0.0, 0.05, abs(inz(vec3(vIV * 9.0, vIU * 7.0, uInjB[i].x)) - 0.5));
      col = mix(col, vec3(0.80, 0.68, 0.50), w * 0.65); col = mix(col, vec3(0.70, 0.22, 0.22), vess * w * 0.55); }
    if (ty == 6) { float vess = 1.0 - smoothstep(0.0, 0.06, abs(inz(vec3(vIV * 11.0, vIU * 5.0, uInjB[i].x)) - 0.5));
      col = mix(col, vec3(0.86, 0.50, 0.46), 0.6); col = mix(col, vec3(0.68, 0.18, 0.2), vess * 0.6); }
    if (ty == 7 || ty == 8) { float w = 1.0 - smoothstep(0.3, 1.6, ad); col = mix(col, vec3(0.84, 0.50, 0.44), w * 0.7);
      col = mix(col, vec3(0.66, 0.2, 0.2), w * 0.5 * (1.0 - smoothstep(0.0, 0.06, abs(inz(vec3(vIV * 9.0, vIU * 7.0, uInjB[i].x)) - 0.5)))); }
    if (ty == 2) { float w = 1.0 - smoothstep(0.0, 0.55, ad);
      if (w > 0.05 && inz(vec3(vIV * 46.0, 0.0, uInjB[i].x)) > 0.74 - 0.16 * w) discard;
      col = mix(col, vec3(0.72, 0.35, 0.33), w * 0.6); }
    if (ty == 3) { if (ad < 0.32) discard; col = mix(col, vec3(0.7, 0.3, 0.28), (1.0 - smoothstep(0.32, 1.0, ad)) * 0.75); }
    if (ty == 11) { if (ad < 0.09 && vIR > 0.22) discard; col = mix(col, vec3(0.7, 0.45, 0.4), (1.0 - smoothstep(0.0, 0.25, ad)) * 0.35 * step(0.2, vIR)); }
    if (ty == 12) { if (ad < 1.55 && abs(vIR - 0.5) < 0.05) discard; }
    if (ty == 14) col = mix(col, vec3(0.55, 0.48, 0.36), 0.75);
    if (ty == 66) discard; // reconstructed: the graft is drawn as its own part
    if (ty == 104) discard; // (v0.51) the disc taken out in a fusion: the cage is drawn in its place
    if (ty == 101) { int o = int(uInjB[i].y + 0.5); // stitched repair: the tear closed, a fine pinkish seam where it was
      float seam = o == 12 ? (1.0 - smoothstep(0.015, 0.05, abs(vIR - 0.5))) * step(ad, 1.55) : o == 13 ? (1.0 - smoothstep(0.015, 0.05, abs(vIR - 0.42))) * step(0.0, du) * step(du, 1.1) : (1.0 - smoothstep(0.02, 0.07, ad)) * (o == 11 ? step(0.2, vIR) : 1.0);
      col = mix(col, vec3(0.74, 0.46, 0.42), seam * 0.8); }
    if (ty == 102) { int o = int(uInjB[i].y + 0.5); // trimmed: the inner part cut back to a smooth, slightly scooped edge
      float w0 = o == 12 ? 1.55 : o == 13 ? 1.2 : 0.7; float edge = mix(0.52, 1.01, smoothstep(w0 * 0.75, w0 + 0.35, ad));
      if (vIR > edge) discard; col = mix(col, vec3(0.86, 0.80, 0.74), (1.0 - smoothstep(0.0, 0.12, edge - vIR)) * step(edge, 1.0) * 0.5); }
    if (ty == 109) { float c = dot(normalize(vOut), normalize(uInjB[i].yzw)); float on = step(abs(du), 1.2); // released: slit along its length on the side it was opened from
      if (on > 0.5 && c > 0.93) discard; col = mix(col, vec3(0.78, 0.46, 0.42), on * smoothstep(0.75, 0.93, c) * 0.65); }
    if (ty == 15) col = mix(col, vec3(0.78, 0.5, 0.45), 0.3);
    if (ty == 13) { if ((du > 0.0 && du < 1.1 && abs(vIR - 0.42) < 0.04) || (abs(du) < 0.035 && vIR > 0.42)) discard; }
  }
  if (!gl_FrontFacing) col *= vec3(0.75, 0.55, 0.5);
  diffuseColor.rgb = col;
}
`;

function patchMaterial(mat, uniforms, family, cartilage = false) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${cartilage ? '#define INJ_CART 1' : ''}\n${NOISE}\n${UNI}\n${family === 'sweep' ? 'attribute vec3 aCen; attribute vec3 aTan; attribute vec3 aSide; attribute float aRad;' : 'attribute float aPiece;'}`);
    if (family === 'bone') {
      sh.vertexShader = sh.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${BONE_VERT_NORMAL}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = injPos; vIP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${cartilage ? '#define INJ_CART 1' : ''}\n${NOISE}\n${UNI}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${BONE_FRAG}`);
    } else {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWEEP_VERT}\ntransformed = injPos; vIP = position;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${UNI}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${SWEEP_FRAG}`);
    }
  };
  const prevKey = mat.customProgramCacheKey?.() || '';
  mat.customProgramCacheKey = () => `${prevKey}-inj-${family}${cartilage ? "-cart" : ""}`;
  mat.needsUpdate = true;
}

// Ring data for swept meshes (ligaments, tendons, menisci): per-vertex ring centre, tangent,
// outward side direction and normalised radial depth (0 = outer rim, 1 = inner edge).
function addSweepAttributes(geom) {
  const P = geom.attributes.position.array, UV = geom.attributes.uv.array, n = P.length / 3;
  const rings = new Map();
  for (let i = 0; i < n; i++) {
    const u = UV[i * 2];
    if (!rings.has(u)) rings.set(u, []);
    rings.get(u).push(i);
  }
  const keys = [...rings.keys()].sort((a, b) => a - b);
  const centers = keys.map((k) => { const c = new THREE.Vector3(); for (const i of rings.get(k)) c.add(new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); return c.divideScalar(rings.get(k).length); });
  const all = centers.reduce((a, c) => a.add(c), new THREE.Vector3()).divideScalar(centers.length);
  const cen = new Float32Array(n * 3), tan = new Float32Array(n * 3), side = new Float32Array(n * 3), rad = new Float32Array(n);
  const ringInfo = [];
  keys.forEach((k, r) => {
    const t = centers[Math.min(r + 1, keys.length - 1)].clone().sub(centers[Math.max(r - 1, 0)]).normalize();
    const s = new THREE.Vector3(-t.z, 0, t.x).normalize();
    if (s.dot(centers[r].clone().sub(all)) < 0) s.negate();
    const idx = rings.get(k);
    let mn = Infinity, mx = -Infinity, rmax = 0;
    const proj = idx.map((i) => { const v = new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(centers[r]); rmax = Math.max(rmax, v.length()); const p = v.dot(s); mn = Math.min(mn, p); mx = Math.max(mx, p); return p; });
    idx.forEach((i, j) => {
      cen.set([centers[r].x, centers[r].y, centers[r].z], i * 3); tan.set([t.x, t.y, t.z], i * 3); side.set([s.x, s.y, s.z], i * 3);
      rad[i] = (mx - proj[j]) / ((mx - mn) || 1);
    });
    ringInfo.push({ u: k, center: centers[r], tangent: t, side: s, radius: rmax });
  });
  geom.setAttribute('aCen', new THREE.BufferAttribute(cen, 3));
  geom.setAttribute('aTan', new THREE.BufferAttribute(tan, 3));
  geom.setAttribute('aSide', new THREE.BufferAttribute(side, 3));
  geom.setAttribute('aRad', new THREE.BufferAttribute(rad, 1));
  geom.userData.rings = ringInfo;
}
// Some bone meshes hold several separate bones (all 24 ribs, the teeth, the toes, both nasal bones). Each vertex gets the number
// of the separate piece it belongs to (aPiece), so that an injury changes only the bone that was hit.
function addPieceAttribute(geom, split, fill = 0) {
  if (geom.attributes.aPiece) return;
  const P = geom.attributes.position.array, n = P.length / 3, piece = new Float32Array(n).fill(fill);
  if (split) {
    const I = geom.index.array, key = new Map(), rep = new Int32Array(n), par = Int32Array.from({ length: n }, (_, i) => i);
    for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2000)},${Math.round(P[i * 3 + 1] * 2000)},${Math.round(P[i * 3 + 2] * 2000)}`; if (!key.has(k)) key.set(k, i); rep[i] = key.get(k); }
    const f = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
    for (let t = 0; t < I.length; t += 3) { const a = f(rep[I[t]]); par[f(rep[I[t + 1]])] = a; par[f(rep[I[t + 2]])] = a; }
    const size = new Map(); for (let i = 0; i < n; i++) { const r = f(rep[i]); size.set(r, (size.get(r) || 0) + 1); }
    const big = [...size.entries()].filter(([, c]) => c > n * 0.01);
    if (big.length > 1) {
      const num = new Map(big.map(([r], k) => [r, k]));
      // tiny loose bits join the nearest big piece
      for (let i = 0; i < n; i++) piece[i] = num.get(f(rep[i])) ?? -1;
      for (let i = 0; i < n; i++) if (piece[i] < 0) { let best = 0, bd = Infinity; for (let j = 0; j < n; j += 7) if (piece[j] >= 0) { const d = (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2; if (d < bd) { bd = d; best = piece[j]; } } piece[i] = best; }
      geom.userData.pieces = big.length;
    }
  }
  geom.setAttribute('aPiece', new THREE.BufferAttribute(piece, 1));
}

// principal direction of a bone's points within a few cm of p (widened for short bones): the bone's long axis there
function localAxis(geom, p, idx = null, R0 = 2.5) {
  const P = geom.attributes.position.array, N = P.length / 3;
  const v = (i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  const all = idx || Array.from({ length: N }, (_, i) => i);
  let near = [], R = R0; while (near.length < 30 && R < 40) { near = all.filter((i) => v(i).distanceToSquared(p) < R * R); R *= 1.6; }
  const c = near.reduce((a, i) => a.add(v(i)), new THREE.Vector3()).divideScalar(near.length);
  const M = [0, 0, 0, 0, 0, 0]; for (const i of near) { const d = v(i).sub(c); M[0] += d.x * d.x; M[1] += d.x * d.y; M[2] += d.x * d.z; M[3] += d.y * d.y; M[4] += d.y * d.z; M[5] += d.z * d.z; }
  const ax = new THREE.Vector3(1, 1, 1).normalize(); for (let it = 0; it < 40; it++) ax.set(M[0] * ax.x + M[1] * ax.y + M[2] * ax.z, M[1] * ax.x + M[3] * ax.y + M[4] * ax.z, M[2] * ax.x + M[4] * ax.y + M[5] * ax.z).normalize();
  return ax;
}
// the long axis of a whole bone (principal direction of all its points)
function mainAxis(geom) {
  const P = geom.attributes.position.array, N = P.length / 3, c = new THREE.Vector3();
  for (let i = 0; i < N; i++) { c.x += P[i * 3]; c.y += P[i * 3 + 1]; c.z += P[i * 3 + 2]; } c.divideScalar(N);
  const M = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < N; i++) { const x = P[i * 3] - c.x, y = P[i * 3 + 1] - c.y, z = P[i * 3 + 2] - c.z; M[0] += x * x; M[1] += x * y; M[2] += x * z; M[3] += y * y; M[4] += y * z; M[5] += z * z; }
  const ax = new THREE.Vector3(0.3, 1, 0.2).normalize(); for (let it = 0; it < 50; it++) ax.set(M[0] * ax.x + M[1] * ax.y + M[2] * ax.z, M[1] * ax.x + M[3] * ax.y + M[4] * ax.z, M[2] * ax.x + M[4] * ax.y + M[5] * ax.z).normalize();
  return ax;
}
// a long bone (thigh, shin, arm, collarbone, metatarsal): much longer than it is wide
function isLong(geom) {
  if (geom.userData.long === undefined) { if (!geom.boundingBox) geom.computeBoundingBox(); const d = geom.boundingBox.getSize(new THREE.Vector3()).toArray().sort((a, b) => b - a); geom.userData.long = d[0] > 2.8 * d[1]; }
  return geom.userData.long;
}

// For a break in one bone of a group: the bone's direction at the break (its long axis there), which side of the break moves,
// and the far end of the moving piece (it stays where it is attached and the piece swings about it).
function pieceBreak(geom, p, n, fronts) {
  const P = geom.attributes.position.array, A = geom.attributes.aPiece.array, N = A.length;
  let k = 0, bd = Infinity; for (let i = 0; i < N; i++) { const d = (P[i * 3] - p.x) ** 2 + (P[i * 3 + 1] - p.y) ** 2 + (P[i * 3 + 2] - p.z) ** 2; if (d < bd) { bd = d; k = A[i]; } }
  const idx = []; for (let i = 0; i < N; i++) if (A[i] === k) idx.push(i);
  const v = (i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  const ax = localAxis(geom, p, idx);
  // which side moves: for ribs the front piece (toward the breastbone); otherwise the smaller piece
  let side;
  if (fronts) side = ax.z >= 0 ? 1 : -1;
  else { let pos = 0; for (const i of idx) if (v(i).sub(p).dot(ax) > 0) pos++; side = pos <= idx.length - pos ? 1 : -1; }
  let pv = p.clone(), far = -1; for (const i of idx) { const q = v(i), s = q.clone().sub(p).dot(ax) * side; if (s > far) { far = s; pv = q; } }
  return { piece: k, axis: ax, side, pivot: pv };
}

function ringAt(geom, u) {
  const rings = geom.userData.rings; let best = rings[0];
  for (const r of rings) if (Math.abs(r.u - u) < Math.abs(best.u - u)) best = r;
  return best;
}

// deterministic random
function rng(seed) { let s = Math.floor(seed * 1e6) || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }


export class InjuryManager {
  constructor(scene, meshes) {
    this.scene = scene; this.meshes = meshes; this.list = []; this.targets = {}; this.hideTx = false;
    this.extraGroup = new THREE.Group(); scene.add(this.extraGroup);
    this.fiberMat = new THREE.MeshStandardMaterial({ color: 0xd9b9ae, roughness: 0.6 });
    this.fragMat = new THREE.MeshStandardMaterial({ color: 0xd8ccb2, roughness: 0.85, flatShading: true });
    this.metalMat = new THREE.MeshStandardMaterial({ color: 0xb9c2cc, metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide });
    this.castMat = new THREE.MeshStandardMaterial({ color: 0xdfe8f2, roughness: 0.95, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
    this.braceMat = new THREE.MeshStandardMaterial({ color: 0x2c3e66, roughness: 0.7, side: THREE.DoubleSide });
    this.tx = new TreatmentBuilder(this); this.tx.ringAt = ringAt;
    this.swellMat = new THREE.MeshStandardMaterial({ color: 0xd2484a, roughness: 0.55, transparent: true, opacity: 0.45, depthWrite: false });
    this.tophusMat = new THREE.MeshStandardMaterial({ color: 0xf3efe2, roughness: 1, flatShading: true });
    // drawn fracture lines live in a small float texture per bone (made when the first line is drawn on it)
    this.noDraw = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType); this.noDraw.needsUpdate = true;
    const newUniforms = (id) => ({
      uInjN: { value: 0 },
      uInjA: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
      uInjB: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
      uInjC: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
      uInjD: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
      uInjE: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
      uInjF: { value: Array.from({ length: MAX }, () => new THREE.Vector4(1, 1, 0, 0)) },
      uInjH: { value: new Array(MAX).fill(0) },
      uDraw: { value: this.noDraw },
      uFlap: { value: STRUCTURES[id]?.flapToward ? new THREE.Vector4(...STRUCTURES[id].flapToward, 1) : new THREE.Vector4() },
    });
    // cartilage meshes have their own injury slots, filled from the bones they cover (see rebuild); a cartilage shared by several
    // bones (the foot, the finger joints) shows the cartilage and arthritis injuries of all of them
    this.carts = {};
    for (const id of Object.keys(meshes)) if (injuryKind(id)) for (const c of CARTILAGE_OF[id] || []) if (meshes[c]) (this.carts[c] ||= { owners: [] }).owners.push(id);
    for (const [c, k] of Object.entries(this.carts)) { k.uniforms = newUniforms(c); addPieceAttribute(meshes[c].geometry, false, -1); patchMaterial(meshes[c].material, k.uniforms, 'bone', true); }
    this.cartOwner = {}; // for a tap on a cartilage: the bones under it
    for (const [c, k] of Object.entries(this.carts)) this.cartOwner[c] = k.owners;
    for (const [id, mesh] of Object.entries(meshes)) {
      const kind = injuryKind(id);
      if (!kind) continue;
      const uniforms = newUniforms(id);
      // soft tissue is drawn like bone (by position on the surface), whatever the mesh's shape
      const family = ['bone', 'muscle', 'skin', 'nerve', 'vessel', 'retinaculum'].includes(kind) ? 'bone' : 'sweep';
      if (family === 'sweep') addSweepAttributes(mesh.geometry);
      else addPieceAttribute(mesh.geometry, kind === 'bone');
      patchMaterial(mesh.material, uniforms, family);
      // a cartilage that belongs to this bone only turns its back faces on with it (a break opens both)
      const linked = [mesh, ...(CARTILAGE_OF[id] || []).filter((c) => this.carts[c]?.owners.length === 1).map((c) => meshes[c])];
      this.targets[id] = { kind, family, uniforms, linked };
    }
  }

  // Snap a world-space hit to the structure and build the anchor for an injury.
  anchorFor(id, point) {
    const mesh = this.meshes[id];
    const res = mesh.geometry.boundsTree.closestPointToPoint(mesh.worldToLocal(point.clone()));
    const p = res.point;
    const g = mesh.geometry, ia = g.index.array[res.faceIndex * 3];
    const nrm = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, ia).normalize();
    if (g.attributes.uv && this.targets[id].family === 'sweep') return { u: g.attributes.uv.array[ia * 2], p: p.toArray(), n: nrm.toArray() };
    return { p: p.toArray(), n: nrm.toArray() };
  }

  // Chondromalacia sits on the cartilage behind the kneecap. A tap on the bone (often its front) moves to the
  // matching spot on that cartilage: same height, same inner/outer side. Cartilage damage and OCD on other bones move to the
  // nearest point of the bone's nearest cartilage.
  snapToCartilage(id, type, anchor) {
    if (!(type >= T.CM1 && type <= T.OCD)) return anchor;
    const p = new THREE.Vector3().fromArray(anchor.p), bm = this.meshes[id];
    let cm = null, r = null;
    for (const c of (CARTILAGE_OF[id] || []).filter((c) => c !== 'costal_cartilage')) {
      const m = this.meshes[c]; if (!m) continue;
      const rr = m.geometry.boundsTree.closestPointToPoint(p); if (!r || rr.distance < r.distance) { r = rr; cm = m; }
    }
    if (!cm) return anchor;
    const cg = cm.geometry;
    if (r.distance > 0.6 && STRUCTURES[id].chondro) {
      if (!cg.boundingBox) cg.computeBoundingBox(); if (!bm.geometry.boundingBox) bm.geometry.computeBoundingBox();
      const cc = cg.boundingBox.getCenter(new THREE.Vector3()), bc = bm.geometry.boundingBox.getCenter(new THREE.Vector3());
      const off = p.clone().sub(bc); off.z = 0;
      r = cg.boundsTree.closestPointToPoint(cc.add(off.multiplyScalar(0.7)));
    }
    const ia = cg.index.array[r.faceIndex * 3];
    return { p: r.point.toArray(), n: new THREE.Vector3().fromBufferAttribute(cg.attributes.normal, ia).normalize().toArray() };
  }

  add(id, type, anchor, seed = Math.random(), k, extra = {}) {
    if (this.list.filter((x) => x.id === id).length >= MAX) return null;
    anchor = this.snapToCartilage(id, type, anchor);
    const inj = { id, type, anchor, seed: Math.round(seed * 1000) / 1000, ...(k ? { k } : {}), ...extra };
    this.list.push(inj);
    this.rebuild();
    return inj;
  }
  undo() { this.list.pop(); this.rebuild(); }
  remove(i) { this.list.splice(i, 1); this.rebuild(); }
  clear() { this.list = []; this.rebuild(); }
  set(list) { this.list = list.slice(); this.rebuild(); }
  // change one injury's severity (0..100); the injury object is replaced, so undo snapshots keep the old value
  setSeverity(i, v) { const inj = this.list[i]; if (!inj) return; this.list[i] = { ...inj, sv: Math.round(v) }; this.rebuild(); }

  // ---------- drawn fracture lines (v0.39) ----------
  // The clinician's freehand strokes (points on the bone, in the bone's own coordinates) are cleaned up: spaced evenly,
  // smoothed so the hand's wobble goes, and laid back onto the bone's surface. Returns { path, anchor } or null.
  // path: one flat [x, y, z, ...] list per stroke, rounded to 0.1 mm, at most DRAW_PTS points in all.
  buildPath(id, strokes) {
    const g = this.meshes[id].geometry, sc = CFG.injuryScale ?? 1;
    const len = (s) => s.reduce((a, p, k) => a + (k ? p.distanceTo(s[k - 1]) : 0), 0);
    strokes = strokes.filter((s) => s.length > 1 && len(s) > 0.12 * sc);
    if (!strokes.length) return null;
    const total = strokes.reduce((a, s) => a + len(s), 0);
    const h = Math.max(total / (DRAW_PTS - 2 * strokes.length - 2), 0.05 * sc);
    const onBone = (p) => g.boundsTree.closestPointToPoint(p).point;
    const out = strokes.map((s) => {
      // even spacing along the stroke
      const L = len(s), n = Math.max(2, Math.round(L / h) + 1), pts = []; let k = 0, acc = 0;
      for (let j = 0; j < n; j++) {
        const want = (L * j) / (n - 1);
        while (k < s.length - 2 && acc + s[k].distanceTo(s[k + 1]) < want) { acc += s[k].distanceTo(s[k + 1]); k++; }
        const seg = s[k].distanceTo(s[k + 1]) || 1; pts.push(s[k].clone().lerp(s[k + 1], Math.min(1, (want - acc) / seg)));
      }
      // smooth (ends stay where they were drawn), then back onto the surface
      for (let pass = 0; pass < 8; pass++) for (let j = 1; j < pts.length - 1; j++) pts[j] = pts[j - 1].clone().add(pts[j]).add(pts[j]).add(pts[j + 1]).multiplyScalar(0.25);
      return pts.map(onBone);
    });
    const longest = out.reduce((a, s) => (s.length > a.length ? s : a), out[0]), mid = longest[Math.floor(longest.length / 2)];
    const r = g.boundsTree.closestPointToPoint(mid), ia = g.index.array[r.faceIndex * 3];
    const n = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, ia).normalize();
    const r2 = (x) => Math.round(x * 100) / 100;
    return { path: out.map((s) => s.flatMap((p) => [r2(p.x), r2(p.y), r2(p.z)])), anchor: { p: r.point.toArray().map(r2), n: n.toArray().map((x) => Math.round(x * 1000) / 1000) } };
  }
  // write injury slot i's drawn line (points and surface normals) into the bone's line texture; returns the point count
  fillPath(id, t, i, inj) {
    if (!t.drawTex) { const tex = new THREE.DataTexture(new Float32Array(DRAW_PTS * MAX * 2 * 4), DRAW_PTS, MAX * 2, THREE.RGBAFormat, THREE.FloatType); t.drawTex = tex; t.uniforms.uDraw.value = tex; }
    const D = t.drawTex.image.data, g = this.meshes[id].geometry;
    if (!inj._pn || inj._pnOf !== inj.path) { // surface normals along the line (cached per path)
      inj._pnOf = inj.path; inj._pn = [];
      for (const s of inj.path) for (let k = 0; k < s.length; k += 3) {
        const r = g.boundsTree.closestPointToPoint(new THREE.Vector3(s[k], s[k + 1], s[k + 2])), ia = g.index.array[r.faceIndex * 3];
        inj._pn.push(new THREE.Vector3().fromBufferAttribute(g.attributes.normal, ia).normalize());
      }
    }
    let c = 0;
    for (const s of inj.path || []) for (let k = 0; k < s.length && c < DRAW_PTS; k += 3, c++) {
      const o = (i * DRAW_PTS + c) * 4, no = ((i + MAX) * DRAW_PTS + c) * 4, nn = inj._pn[c];
      D.set([s[k], s[k + 1], s[k + 2], k === 0 ? 2 : 1], o); D.set([nn.x, nn.y, nn.z, 0], no);
    }
    t.drawTex.needsUpdate = true;
    return c;
  }

  // world position for the numbered tag
  tagPoint(inj) { return this.meshes[inj.id].localToWorld(this._tagLocal(inj)); }
  _tagLocal(inj) {
    const t = this.targets[inj.id];
    const p = new THREE.Vector3().fromArray(inj.anchor.p);
    if (t.family === 'sweep' && inj.type === T.BUCKET) {
      const r = ringAt(this.meshes[inj.id].geometry, inj.anchor.u);
      return r.center.clone().addScaledVector(r.side, -0.9).add(new THREE.Vector3(0, 0.35, 0));
    }
    if (t.family === 'sweep' && inj.type === T.FLAP) {
      const to = STRUCTURES[inj.id].flapToward;
      return to ? p.lerp(new THREE.Vector3(...to), 0.18) : p.add(new THREE.Vector3(0, 0.45, 0));
    }
    if (inj.type === T.DRAWN && inj.path?.[0]?.length >= 3) { const s = inj.path[0]; return new THREE.Vector3(s[0], s[1], s[2]); }
    if (inj.type === T.DISLOC) { const x = this.dislocXf(inj.id, sevFactors(sevOf(inj)).move); return p.sub(x.pivot).applyAxisAngle(x.axis, x.angle).add(x.pivot).add(new THREE.Vector3(...x.shift)); }
    return p;
  }
  // a dislocated bone's move, in its own coordinates (the same as the page's model coordinates)
  // `m` scales the move with the injury's severity (a mild dislocation is shown partly out: a subluxation)
  dislocXf(id, m = 1) {
    const d0 = DISLOCATIONS[LIMB]?.[id] || { pivot: [0.5, 0.5, 0.5], turn: [0, 0, 0], shift: [0, 0, 0] };
    const d = { ...d0, turn: d0.turn.map((x) => x * m), shift: d0.shift.map((x) => x * m) };
    const g = this.meshes[d.of && this.meshes[d.of] ? d.of : id].geometry; if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox, pivot = new THREE.Vector3(...[0, 1, 2].map((k) => THREE.MathUtils.lerp(b.min.getComponent(k), b.max.getComponent(k), d.pivot[k])));
    const tv = new THREE.Vector3(...d.turn), angle = tv.length();
    return { pivot, turn: d.turn, shift: d.shift, angle, axis: angle > 1e-4 ? tv.clone().divideScalar(angle) : new THREE.Vector3(1, 0, 0) };
  }

  // Children's fractures: the bone's long axis (pointing to the end nearer the spot) and its half width at the spot.
  // A quick pick can give its own axis (KID_AXIS: for the femoral neck, whose growth plate lies across the neck, not the shaft).
  kidFrame(id, inj, p) {
    const key = `${id}:${inj.anchor.p.join()}:${inj.k || ''}`;
    if (inj._kfKey === key) return inj._kf;
    const g = this.meshes[id].geometry, P = g.attributes.position.array, N = P.length / 3;
    if (!g.boundingBox) g.computeBoundingBox();
    const pre = KID_AXIS[inj.k];
    if (!g.userData.mainAxis) g.userData.mainAxis = mainAxis(g);
    const axis = pre ? new THREE.Vector3(...pre.axis).normalize() : g.userData.mainAxis.clone();
    // the nearer end: the mean of the bone's points on each side, weighted by how far out they reach
    let lo = 0, hi = 0; for (let i = 0; i < N; i++) { const s = (P[i * 3] - p.x) * axis.x + (P[i * 3 + 1] - p.y) * axis.y + (P[i * 3 + 2] - p.z) * axis.z; if (s > hi) hi = s; if (s < lo) lo = s; }
    if (!pre && hi > -lo) axis.negate();
    // half width: from the spot to the middle of the slice of bone through it
    const c = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < N; i++) { const dx = P[i * 3] - p.x, dy = P[i * 3 + 1] - p.y, dz = P[i * 3 + 2] - p.z, s = dx * axis.x + dy * axis.y + dz * axis.z;
      if (Math.abs(s) < 0.25 && dx * dx + dy * dy + dz * dz < 64) { c.x += P[i * 3]; c.y += P[i * 3 + 1]; c.z += P[i * 3 + 2]; n++; } }
    let H = 1;
    if (n) { c.divideScalar(n); const r = p.clone().sub(c); r.addScaledVector(axis, -r.dot(axis)); H = Math.max(0.15, r.length()); }
    inj._kf = { axis, H, shift: pre?.shift ? new THREE.Vector3(...pre.shift).normalize() : null }; inj._kfKey = key; return inj._kf;
  }

  // How a displaced break looks: the break plane, which side moves, and how (see the type 24 shader).
  // A quick pick can give its own (BREAKS, by pick key); otherwise long bones get a transverse break with a small shift and tilt,
  // other bones a local break near the spot, and one bone of a group (a rib) a small swing of its broken end.
  breakFor(id, inj, p, n, pb) {
    const g = this.meshes[id].geometry, V = (a) => new THREE.Vector3(...(a || [0, 0, 0])), pre = BREAKS[inj.k], sc = CFG.injuryScale ?? 1;
    if (pb) {
      const across = new THREE.Vector3().crossVectors(pb.axis, n).normalize(); if (across.y > 0) across.negate();
      const m = n.clone().multiplyScalar(-0.55).addScaledVector(across, 0.85).normalize(); // inward and down past the other end
      const r = p.clone().sub(pb.pivot), L = Math.max(r.length(), 0.01), ax = new THREE.Vector3().crossVectors(r, m);
      const ang = Math.min(0.65 / L, L < 3 ? 0.12 : 0.25);
      return { pn: pb.axis, side: pre?.gone ? pb.side * 3 : pb.side, t: V(), pivot: pb.pivot, rv: ax.lengthSq() > 1e-8 ? ax.normalize().multiplyScalar(ang) : V(), R: 0 };
    }
    if (pre?.wedge) {
      // wedge: C.xyz = back and front of the bone body (z) and the amount; D = centre of the bone
      if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, D = b.max.z - b.min.z;
      return { pn: V([0, 1, 0]), side: 4, t: V([b.max.z - 0.42 * D, b.max.z, pre.wedge]), pivot: b.getCenter(new THREE.Vector3()), rv: V(), R: 0 };
    }
    if (pre) {
      const pn = pre.plane === 'axis' ? localAxis(g, p, null, pre.axisR || 2.5) : V(pre.plane).normalize();
      let side = pn.dot(V(pre.toward)) >= 0 ? 1 : -1; if (pre.whole) side = 2; if (pre.gone) side *= 3;
      if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox;
      const pivot = Array.isArray(pre.pivot) ? new THREE.Vector3(...[0, 1, 2].map((k) => THREE.MathUtils.lerp(b.min.getComponent(k), b.max.getComponent(k), pre.pivot[k]))) : pre.pivot === 'centre' ? b.getCenter(new THREE.Vector3()) : p.clone();
      return { pn, side, t: V(pre.move), pivot, rv: V(pre.turn), R: pre.local || 0 };
    }
    if (isLong(g)) {
      // mostly transverse, slightly oblique; the joint-side piece shifts by about a third of the shaft width and tilts about 9 degrees
      const pn = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0.3).normalize(), (inj.seed - 0.5) * 0.7).normalize();
      const side = id === 'femur' ? -1 : 1;
      const sh = new THREE.Vector3().crossVectors(pn, new THREE.Vector3(0.31, 0, 0.95)).normalize(), ax = new THREE.Vector3().crossVectors(pn, sh).normalize();
      return { pn, side, t: sh.clone().multiplyScalar(0.55).addScaledVector(pn, side * 0.25), pivot: p.clone(), rv: ax.multiplyScalar(0.16 * side), R: 0 };
    }
    // flat or irregular bone: a break across the bone at the spot; only the part near it moves (about 3 mm inward), the rest stays
    const pn = localAxis(g, p), ax = new THREE.Vector3().crossVectors(pn, n); if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0);
    return { pn, side: 1, t: n.clone().multiplyScalar(-0.3 * sc), pivot: p.clone(), rv: ax.normalize().multiplyScalar(0.05), R: 3.2 * sc };
  }

  rebuild() {
    for (const c of [...this.extraGroup.children]) { this.extraGroup.remove(c); c.geometry.dispose(); if (c.material?.userData.xdens != null) c.material.dispose(); }
    // v0.51: some operations change a neighbouring structure too: a fusion removes the disc below the vertebra, a discectomy
    // cuts a small window in the bony arch above the disc. These extra entries are drawn but are not in the injury list.
    const shown = this.list.filter((x) => !(this.hideTx && isTreatment(x.type)));
    const virt = this.tx.linkedParts ? this.tx.linkedParts(shown) : [];
    for (const [id, t] of Object.entries(this.targets)) {
      // Before / After (v0.40): "before" hides the treatment parts, so a fixed break shows out of line again
      const mine = [...shown.filter((x) => x.id === id), ...virt.filter((x) => x.id === id)].slice(0, MAX);
      t.uniforms.uInjN.value = mine.length;
      // after fixation (plate, nail, screws, cast, replacement, wires, frame, cement) a broken bone is shown lined up again, with a faint healing line
      const fixed = mine.some((x) => FIXING.includes(x.type));
      const txOn = new Set(mine.filter((x) => isTreatment(x.type)).map((x) => x.type));
      const mended = txOn.has(T.REPAIR) ? T.REPAIR : txOn.has(T.TRIM) ? T.TRIM : 0; // a stitched or trimmed tear
      const tear = mended ? mine.find((x) => TEARS.includes(x.type)) : null;
      const needsBack = mine.some((x) => isKidType(x.type) || [T.REPLACE, T.G2, T.G3, T.SPLIT, T.BUCKET, T.FLAP, T.DISPLACED, T.SHATTERED, T.DRAWN, T.STRAIN, T.MTEAR, T.CUT, T.OPENFX, T.DEGLOVE, T.NCUT, T.VTEAR, T.TRIM, T.RELEASE, T.DECOMP, T.FUSION].includes(x.type));
      for (const m of t.linked) { if (m.material.side !== (needsBack ? THREE.DoubleSide : THREE.FrontSide)) { m.material.side = needsBack ? THREE.DoubleSide : THREE.FrontSide; m.material.needsUpdate = true; } }
      this._owner = id;
      // healing week by week (v0.45): the page sets healOf(inj) -> the state at the chosen week, or null when not shown
      const hsOf = (x) => (this.healOf && !isTreatment(x.type) ? this.healOf(x) : null);
      const boneHs = mine.map(hsOf).find(Boolean) || null;
      const healAligned = !!boneHs && !boneHs.malunion;
      mine.forEach((inj, i) => {
        const A = t.uniforms.uInjA.value[i], B = t.uniforms.uInjB.value[i], C = t.uniforms.uInjC.value[i], D = t.uniforms.uInjD.value[i], F = t.uniforms.uInjF.value[i];
        const hs = hsOf(inj);
        t.uniforms.uInjH.value[i] = hs ? hs.fade : 0;
        // a healing soft-tissue injury looks smaller and milder week by week
        const sv0 = hs && hs.soft ? sevOf(inj) * (1 - 0.85 * hs.soft) : sevOf(inj);
        const sf = hasSeverity(inj.type) ? sevFactors(sv0) : { size: 1, amount: 1, move: 1 };
        F.set(sf.size, sf.amount, 0, 0);
        const p = new THREE.Vector3().fromArray(inj.anchor.p), n = new THREE.Vector3().fromArray(inj.anchor.n);
        const group = this.meshes[id].geometry.userData.pieces > 1 && inj.type !== T.DISLOC;
        const key = `${id}:${inj.anchor.p.join()}`;
        if (group && inj._pbKey !== key) { inj._pb = pieceBreak(this.meshes[id].geometry, p, n, !!STRUCTURES[id].breakFrontMoves); inj._pbKey = key; }
        const pb = group ? inj._pb : null;
        D.set(pb ? pb.pivot.x : 0, pb ? pb.pivot.y : 0, pb ? pb.pivot.z : 0, pb ? pb.piece + 1 : 0);
        if (t.family === 'bone' && inj.type === T.DISLOC) {
          const x = this.dislocXf(id, sf.move); A.set(x.pivot.x, x.pivot.y, x.pivot.z, T.DISLOC); B.set(...x.turn, 0); C.set(...x.shift, 0); F.x = 1;
        } else if (t.family === 'bone') {
          const mal = hs && hs.malunion && (inj.type === T.DISPLACED || inj.type === T.SHATTERED);
          let ty = mal ? T.DISPLACED : (fixed || healAligned) && (inj.type === T.DISPLACED || inj.type === T.SHATTERED) ? T.HAIRLINE : inj.type;
          if (ty === T.SLIP && txOn.has(T.FUSION)) ty = 0; // a fusion puts the slipped vertebra back in line
          if (mal) sf.move *= 0.6; // healed out of line: often partly lined up, then set in that position
          A.set(p.x, p.y, p.z, ty);
          if (inj.virt) { B.set(inj.r || 1, 0, 0, 0); return; } // the window of a discectomy: bone cut away round the spot
          if (ty === T.DISPLACED || ty === T.SHATTERED) F.x = 1; // these scale on this side (move, piece size)
          if (ty === T.DRAWN) { F.z = inj.path ? this.fillPath(id, t, i, inj) : 0; F.w = hs && hs.malunion ? 2 : fixed || healAligned ? 0 : drawnStage(sevOf(inj)); }
          // crack direction: roughly around the bone (perpendicular to its long axis), randomised by seed.
          // Long bones that do not stand upright (foot and hand bones, collarbone, ribs) use their own axis there.
          const g = this.meshes[id].geometry;
          if (inj._axKey !== key) { inj._ax = isLong(g) && !pb ? localAxis(g, p, null, 2.5) : null; inj._axKey = key; }
          const axis = inj._ax && Math.abs(inj._ax.y) < 0.8 ? inj._ax.clone() : new THREE.Vector3(0, 1, 0);
          let dir = new THREE.Vector3().crossVectors(n, axis), crackN = null;
          if (dir.lengthSq() < 0.05) dir.set(1, 0, 0);
          dir.normalize().applyAxisAngle(n, (inj.seed - 0.5) * 0.9);
          if (isKidType(ty)) { // children's fractures: no random turn; E = direction to the bone's nearer end, half width there
            const E = t.uniforms.uInjE.value[i], k = this.kidFrame(id, inj, p);
            dir.crossVectors(n, k.axis).normalize();
            B.set(dir.x, dir.y, dir.z, inj.seed * 10); C.set(n.x, n.y, n.z, k.shift ? 2 : 1); E.set(k.axis.x, k.axis.y, k.axis.z, k.H);
            if (k.shift) D.set(k.shift.x, k.shift.y, k.shift.z, D.w); // the way the end slips (a pick's own, for example the hip's growth plate)
            if (fixed && KID_MOVES.has(ty)) F.y = 0.04; // put back in line by the cast, pins or screws
          } else if (ty === T.DISPLACED) {
            const k = this.breakFor(id, inj, p, n, pb), E = t.uniforms.uInjE.value[i]; crackN = k.pn.clone();
            if (k.side === 4) k.t.z = Math.min(0.7, k.t.z * sf.move); else { k.t.multiplyScalar(sf.move); k.rv.multiplyScalar(sf.move); }
            B.set(k.pn.x, k.pn.y, k.pn.z, inj.seed * 10); C.set(k.t.x, k.t.y, k.t.z, k.side);
            D.set(k.pivot.x, k.pivot.y, k.pivot.z, pb ? pb.piece + 1 : 0); E.set(k.rv.x, k.rv.y, k.rv.z, k.R);
          } else {
            B.set(dir.x, dir.y, dir.z, inj.seed * 10);
            // a break in several pieces is drawn smaller on small bones (fingertip, toe)
            C.set(n.x, n.y, n.z, ty === T.SHATTERED ? (isLong(this.meshes[id].geometry) || this.meshes[id].geometry.boundingSphere.radius > 2.5 ? 1 : 0.55) * sf.size : 1);
          }
          if (ty === T.SHATTERED) this.addFragments(p, n, dir, inj.seed, C.w);
          if (ty === T.RELEASE) { const cut = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0)); if (cut.lengthSq() < 1e-4) cut.set(1, 0, 0); cut.normalize(); B.set(cut.x, cut.y, cut.z, 0); }
          // healing: a collar of new bone (callus) around the break; an inflamed area when infection is shown
          if (hs && hs.callus * hs.callusK > 0.02) this.addCallus(id, p, crackN || new THREE.Vector3().crossVectors(dir, n).normalize(), hs.callus * hs.callusK * Math.min(1.3, sf.size), hs.mineral, inj.seed);
          if (hs && hs.infect > 0.05) this.addCallus(id, p, crackN || new THREE.Vector3().crossVectors(dir, n).normalize(), 0.6 + 1.6 * hs.infect, 0, inj.seed + 1, this.swellMat);
          if (inj.type === T.INFLAM || inj.type === T.GOUT) this.addSwelling(id, p, (inj.type === T.GOUT ? 0.9 : 2.4) * sf.size, (inj.type === T.GOUT ? 0.45 : 1) * sf.amount);
          if (inj.type === T.GOUT) this.addTophus(p, n, dir, inj.seed);
          // healing: the cast or brace comes off at its milestone
          if ((inj.type === T.CAST || inj.type === T.BRACE) && boneHs && boneHs.castOff && boneHs.w >= boneHs.castOff) { /* off */ } else if (isTreatment(inj.type)) {
            const before = this.extraGroup.children.length;
            const res = this.addTreatment(id, inj, p, n);
            // implant problem (healing complication): the metal shown loosened, tinted orange and backed out a little
            if (boneHs && boneHs.implant) for (const c of this.extraGroup.children.slice(before)) if (c.material && c.material.metalness > 0.5) { c.material = this.warnMetal(); c.geometry.translate(n.x * 0.12, n.y * 0.12, n.z * 0.12); }
            if (inj.type === T.REPLACE) { const c = res?.cut; if (c) { A.set(c.p.x, c.p.y, c.p.z, T.REPLACE); B.set(c.n.x, c.n.y, c.n.z, 0); } else B.set(0, 0, 0, 0); }
          }
        } else {
          let ty = inj.type, orig = 0;
          // a stitched or trimmed tear: the tear is drawn closed (a fine seam) or cut back to a smooth edge; the treatment entry
          // itself draws nothing more when there is a tear to work on
          if (mended && TEARS.includes(ty)) { orig = ty; ty = mended; } else if ((ty === T.REPAIR || ty === T.TRIM) && tear) ty = 0;
          // a fusion removes the whole disc (the cage takes its place); a fusion or discectomy takes the bulge away
          if ((txOn.has(T.FUSION) || txOn.has(T.DECOMP)) && (ty === T.FLAP || ty === T.STENOSIS || ty === T.SPLIT)) ty = 0;
          A.set(inj.anchor.u, 0, 0, ty); if (ty === T.RELEASE) B.set(inj.seed * 10, n.x, n.y, n.z); else B.set(inj.seed * 10, orig, 0, 0);
          if (ty === T.G2 || ty === T.G3) this.addFibres(id, inj);
          if (inj.type === T.GRAFT) this.tx.graft(id, ringAt);
          else if (isTreatment(inj.type) && !inj.virt) {
            const before = this.extraGroup.children.length;
            this.addTreatment(id, inj, p, n, { tear });
            if (boneHs && boneHs.implant) for (const c of this.extraGroup.children.slice(before)) if (c.material && c.material.metalness > 0.5) c.material = this.warnMetal();
          }
        }
      });
    }
    // cartilage: the injuries of the bone it covers (all of them: it moves with a break or dislocation), or for a cartilage
    // shared by several bones, their cartilage and arthritis injuries
    for (const k of Object.values(this.carts)) {
      const U = k.uniforms, shared = k.owners.length > 1; let n = 0;
      for (const o of k.owners) {
        const t = this.targets[o]; if (!t) continue;
        for (let i = 0; i < t.uniforms.uInjN.value && n < MAX; i++) {
          if (shared && !CART_TYPES.has(Math.round(t.uniforms.uInjA.value[i].w))) continue;
          for (const u of ['uInjA', 'uInjB', 'uInjC', 'uInjD', 'uInjE', 'uInjF']) U[u].value[n].copy(t.uniforms[u].value[i]);
          U.uInjH.value[n] = t.uniforms.uInjH.value[i];
          n++;
        }
      }
      U.uInjN.value = n;
      // a cartilage that belongs to one bone uses that bone's drawn lines (same slots); a shared one never gets them
      U.uDraw.value = !shared && this.targets[k.owners[0]]?.drawTex || this.noDraw;
    }
  }

  // ---------- inflammatory arthritis and gout: swollen joint lining, chalky crystal lumps (simplified, for doctor review) ----------
  // the swollen lining: the bone's surface near the spot, pushed out and drawn see-through red (thickest in the middle)
  addSwelling(id, p, R0, thick = 1) {
    const sc = CFG.injuryScale ?? 1, R = R0 * sc, g = this.meshes[id].geometry, P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array;
    const pos = [], map = new Map(), idx = [];
    const d2 = (i) => (P[i * 3] - p.x) ** 2 + (P[i * 3 + 1] - p.y) ** 2 + (P[i * 3 + 2] - p.z) ** 2;
    const vert = (i) => { if (map.has(i)) return map.get(i); const k = pos.length / 3, f = 1 - d2(i) / (R * R), push = (0.12 + 0.5 * f * f) * sc * thick;
      pos.push(P[i * 3] + N[i * 3] * push, P[i * 3 + 1] + N[i * 3 + 1] * push, P[i * 3 + 2] + N[i * 3 + 2] * push); map.set(i, k); return k; };
    for (let t = 0; t < I.length; t += 3) if (d2(I[t]) < R * R && d2(I[t + 1]) < R * R && d2(I[t + 2]) < R * R) idx.push(vert(I[t]), vert(I[t + 1]), vert(I[t + 2]));
    if (!idx.length) return;
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(idx); out.computeVertexNormals();
    this._put(out, this.swellMat).renderOrder = 2;
  }
  // tophus: a cluster of chalky lumps beside the joint, next to the punched-out erosion
  addTophus(p, n, dir, seed) {
    const sc = CFG.injuryScale ?? 1, r = rng(seed + 0.53), perp = new THREE.Vector3().crossVectors(n, dir).normalize();
    const c0 = p.clone().addScaledVector(dir, 0.55 * sc).addScaledVector(n, 0.5 * sc);
    for (let k = 0; k < 7; k++) {
      const a = r() * Math.PI * 2, d = r() * 0.4 * sc, size = (0.22 + r() * 0.2) * sc;
      const c = c0.clone().addScaledVector(dir, Math.cos(a) * d).addScaledVector(perp, Math.sin(a) * d).addScaledVector(n, r() * 0.2 * sc);
      const pts = []; for (let j = 0; j < 12; j++) { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(size * (0.75 + r() * 0.35)); pts.push(v); }
      const g = new ConvexGeometry(pts); g.translate(c.x, c.y, c.z); this._put(g, this.tophusMat);
    }
  }

  // ---------- healing (v0.45): callus, a collar of new bone around a break (simplified, for doctor review) ----------
  // A smooth spindle around the bone at the break: the bone's own cross-section there (measured from its surface, angle by
  // angle), swollen outward most at the break and tapering onto the bone either side. Early it is soft (grey-blue, see-through,
  // faint on X-ray); as it turns into bone it becomes bone-coloured and bright on X-ray.
  addCallus(id, p, pn, amount, mineral, seed = 0, redMat = null) {
    const sc = CFG.injuryScale ?? 1, g = this.meshes[id].geometry, P = g.attributes.position.array;
    const hb = (redMat ? 2.0 : 1.45) * sc, Rlim = 3.4 * sc, thick = 0.24 * sc * amount, NB = 48, NA = 16;
    const ax = pn.clone().normalize(), u = new THREE.Vector3().crossVectors(ax, Math.abs(ax.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize(), v = new THREE.Vector3().crossVectors(ax, u);
    const pts = [], d = new THREE.Vector3();
    for (let k = 0; k < P.length; k += 3) { d.set(P[k] - p.x, P[k + 1] - p.y, P[k + 2] - p.z); if (Math.abs(d.dot(ax)) < 0.35 * sc && d.length() < Rlim) pts.push([d.dot(u), d.dot(v)]); }
    if (pts.length < 12) return;
    let mx = 0, my = 0; for (const [x, y] of pts) { mx += x; my += y; } mx /= pts.length; my /= pts.length;
    const rad = new Array(NB).fill(-1);
    for (const [x, y] of pts) { const b = Math.floor(((Math.atan2(y - my, x - mx) / (2 * Math.PI)) + 1) % 1 * NB) % NB; rad[b] = Math.max(rad[b], Math.hypot(x - mx, y - my)); }
    for (let pass = 0; pass < NB && rad.some((r) => r < 0); pass++) for (let b = 0; b < NB; b++) if (rad[b] < 0) { const a = rad[(b + NB - 1) % NB], c = rad[(b + 1) % NB]; if (a >= 0 || c >= 0) rad[b] = Math.max(a, c); }
    let sm = rad; for (let pass = 0; pass < 3; pass++) sm = sm.map((r, b) => Math.max(r, (sm[(b + NB - 1) % NB] + r + sm[(b + 1) % NB]) / 3));
    const c = p.clone().addScaledVector(u, mx).addScaledVector(v, my), pos = [], idx = [];
    for (let ia = 0; ia <= NA; ia++) {
      const a = -hb + (2 * hb * ia) / NA, f = Math.max(0, 1 - (a / hb) ** 2) ** 1.5;
      for (let b = 0; b < NB; b++) {
        const ang = (b + 0.5) / NB * 2 * Math.PI, lump = 0.8 + 0.2 * Math.sin(3 * ang + seed * 5) * Math.cos(Math.PI * a / hb + seed * 2);
        const r = sm[b] * (1 - 0.05 * (1 - f)) + 0.015 * sc + thick * f * lump;
        pos.push(c.x + ax.x * a + (u.x * Math.cos(ang) + v.x * Math.sin(ang)) * r, c.y + ax.y * a + (u.y * Math.cos(ang) + v.y * Math.sin(ang)) * r, c.z + ax.z * a + (u.z * Math.cos(ang) + v.z * Math.sin(ang)) * r);
      }
    }
    for (let ia = 0; ia < NA; ia++) for (let b = 0; b < NB; b++) { const q = ia * NB + b, w = ia * NB + (b + 1) % NB; idx.push(q, w, q + NB, w, w + NB, q + NB); }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(idx); out.computeVertexNormals();
    if (redMat) { this._put(out, redMat).renderOrder = 3; return; } // infection: a red inflamed swelling around the break
    const col = new THREE.Color(0x9fb3c9).lerp(new THREE.Color(0xe9dfc6), mineral);
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.92, transparent: mineral < 0.6, opacity: 0.5 + 0.5 * mineral, depthWrite: mineral >= 0.6, side: THREE.DoubleSide });
    mat.userData.xdens = 0.012 + 0.11 * mineral; // X-ray: soft callus barely shows, mineralised callus shows like bone
    this._put(out, mat).renderOrder = 2;
  }
  warnMetal() { return (this._warn ||= new THREE.MeshStandardMaterial({ color: 0xd9822b, emissive: 0x7a2e00, emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.35 })); }

  // ---------- after treatment: implants, casts and braces (simplified illustrations, for doctor review) ----------
  _put(geom, mat) { const m = new THREE.Mesh(geom, mat); m.userData.owner = this._owner; this.extraGroup.add(m); return m; }
  addTreatment(id, inj, p, n, ctx = {}) { try { return this.tx.build(id, inj, p, n, ctx); } catch (e) { console.warn('treatment', e); return null; } }
  // casts and braces turn see-through with the "see-through bone" setting
  setSeeThrough(on) { for (const m of [this.tx.mats.cast, this.tx.mats.shell, this.tx.mats.strap]) { m.transparent = on; m.opacity = on ? 0.32 : 1; m.depthWrite = !on; m.needsUpdate = true; } }

  syncExtras() {
    for (const c of this.extraGroup.children) { const o = this.meshes[c.userData.owner]; if (o) { c.position.copy(o.position); c.visible = o.visible; } }
  }

  addFragments(p, n, dir, seed, small = 1) {
    const r = rng(seed + 0.17);
    const perp = new THREE.Vector3().crossVectors(n, dir).normalize();
    const count = Math.max(3, Math.min(13, Math.round(small >= 0.95 ? 9 * small : 7 * small))); // more pieces the worse the break
    for (let k = 0; k < count; k++) {
      const sc = (CFG.injuryScale ?? 1) * small;
      const a = (k / count) * Math.PI * 2 + r() * 0.5, d = (0.15 + r() * 0.6) * sc;
      const c = p.clone().addScaledVector(dir, Math.cos(a) * d).addScaledVector(perp, Math.sin(a) * d).addScaledVector(n, -0.05 + r() * 0.25);
      const size = (0.18 + r() * 0.26) * sc;
      const pts = [];
      for (let j = 0; j < 7; j++) pts.push(new THREE.Vector3((r() - 0.5) * size * 2.2, (r() - 0.5) * size * 1.2, (r() - 0.5) * size * 1.6));
      const g = new ConvexGeometry(pts);
      g.translate(c.x, c.y, c.z);
      const m = new THREE.Mesh(g, this.fragMat);
      m.userData.owner = this._owner;
      this.extraGroup.add(m);
    }
  }

  addFibres(id, inj) {
    const geom = this.meshes[id].geometry; const r = rng(inj.seed + 0.31);
    const sides = inj.type === T.G3 ? [-1, 1] : [0];
    for (const sg of sides) {
      const u = inj.anchor.u + sg * (inj.type === T.G3 ? 0.34 : 0);
      const ring = ringAt(geom, u);
      // follow the same end deformation used in the shader (k = 1 at the torn end)
      const t = ring.tangent;
      let c = ring.center.clone();
      if (inj.type === T.G3) {
        c.addScaledVector(t, sg * 0.35);
        const perp = new THREE.Vector3().crossVectors(t, new THREE.Vector3(0.3, 1, 0.2)).normalize();
        const perp2 = new THREE.Vector3().crossVectors(t, perp);
        const a = 2.6 * sg;
        c.addScaledVector(perp, (1 - Math.cos(a)) * 0.55).addScaledVector(perp2, Math.sin(a) * 0.6 * 0.55);
      }
      const rad = ring.radius * (inj.type === T.G3 ? 0.45 : 0.9);
      const nF = inj.type === T.G3 ? 14 : 10;
      for (let k = 0; k < nF; k++) {
        const ang = r() * Math.PI * 2;
        const off = new THREE.Vector3(Math.cos(ang), Math.sin(ang), (r() - 0.5)).cross(t).normalize().multiplyScalar(rad * (0.3 + r() * 0.7));
        const start = c.clone().add(off);
        const outDir = inj.type === T.G3 ? t.clone().multiplyScalar(-sg) : off.clone().normalize();
        const len = (0.25 + r() * 0.45) * (CFG.injuryScale ?? 1);
        const mid = start.clone().addScaledVector(outDir, len * 0.5).add(new THREE.Vector3((r() - 0.5) * 0.15, (r() - 0.5) * 0.15, (r() - 0.5) * 0.15));
        const end = start.clone().addScaledVector(outDir, len).add(new THREE.Vector3((r() - 0.5) * 0.3, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3));
        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        const g = new THREE.TubeGeometry(curve, 6, 0.022 + r() * 0.018, 4, false);
        const fm = new THREE.Mesh(g, this.fiberMat); fm.userData.owner = this._owner; this.extraGroup.add(fm);
      }
    }
  }
}
