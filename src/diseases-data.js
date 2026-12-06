// Bone and Joint Diseases page (diseases.html): the text and the pattern of each disease on the whole skeleton.
// Simplified illustrations for doctor review (v0.58.0-preview). Nothing here is patient data.
//
// A disease has stages (the slider). Each "item" lights up from a stage on:
//   at     joint or site keys (see SITES in diseases.js), space separated: a glow on the bone ends at that joint
//   parts  whole bones by name ({S} = Right/Left, {s} = right/left), tinted
//   fuse   [from, to]: the spine stiffens from the bottom up between these stages (discs turn to bone)
//   side   'both' (default), 'R', 'L' or 'mid' (midline parts)
//   from   the stage it starts in (0 = first); k = how strong (0..1); col 'A' (main colour) or 'B' (second colour)
//   swell  1 = swollen (+), negative = flattened (bone collapse); holes 0..1 = erosions / punched-out holes
//   label  what the "Where" list calls it; say = what tapping it tells
// boneLoss: the paler, thinner bone of the bone health meter, per stage (0..1).
// links: close-up views elsewhere in the app. doc: shown to clinicians only (hidden in patient links).
import { DISEASE_NAMES } from './disease-names.js';

const CRYSTAL = 0xbfe0ff, RED = 0xff4a2e, WHITE = 0xf4f1e4, AMBER = 0xffa526, PURPLE = 0x9b6cff, GREY = 0x8d8a7c, YELLOW = 0xffe066, BONE = 0xf2e6c2, BLUE = 0x5aa8ff;

const FINGERS = 'mcp2 mcp3 mcp4 mcp5', PIPS = 'pip2 pip3 pip4 pip5', DIPS = 'dip2 dip3 dip4 dip5', TOES = 'mtp2 mtp3 mtp4 mtp5';

const D = {
  ra: {
    colA: RED, colB: WHITE,
    short: 'The immune system attacks the lining of the joints. It starts in the small joints of both hands and feet, the same joints on both sides.',
    stages: [
      { name: 'Early', say: 'The linings of the knuckles, the middle finger joints, the wrists and the balls of the feet become inflamed and swollen, on both sides alike. Joints are stiff for more than an hour in the morning. This is the best time to start treatment: medicines started in the first months can stop damage before it begins.' },
      { name: 'Spreading', say: 'More joints join in, again on both sides: elbows, shoulders, knees and ankles. Without treatment, small holes (erosions) start to be eaten into the bone at the joint edges, first in the hands and feet.' },
      { name: 'Joint damage', say: 'Years of uncontrolled inflammation wear away cartilage and bone. Fingers can drift toward the little finger side, toes claw, and the ligaments holding the top two neck bones (C1 and C2) can loosen. With modern treatment most people never reach this stage.' },
    ],
    items: [
      { at: `${FINGERS} ${PIPS}`, from: 0, label: 'Knuckles and middle finger joints (MCP and PIP)', say: 'The knuckles and middle finger joints are the classic first joints in rheumatoid arthritis, on both hands. The joints nearest the fingertips are usually spared (unlike osteoarthritis).' },
      { at: 'wrist', from: 0, label: 'Wrists', say: 'Both wrists are swollen and stiff, often with a soft swelling on the back of the wrist.' },
      { at: TOES, from: 0, k: 0.85, label: 'Balls of the feet (MTP joints)', say: 'The joints at the balls of the feet are inflamed: it feels like walking on pebbles. Squeezing across the foot hurts.' },
      { at: 'mtp1', from: 0.5, k: 0.6, label: 'Big toe joints' },
      { at: 'elbow shoulder knee ankle', from: 1, k: 0.85, label: 'Elbows, shoulders, knees and ankles', say: 'Larger joints are affected later, still on both sides.' },
      { at: 'mcp2 mcp3 wrist', from: 1.4, k: 0, holes: 0.8, label: 'Erosions in the hand bones', say: 'Small holes (erosions) at the joint edges: the first damage seen on X-rays, usually in the hands and feet.' },
      { at: 'mtp5', from: 1.4, k: 0, holes: 0.8 },
      { parts: ['Atlas', 'Axis'], side: 'mid', from: 2, k: 0.8, label: 'Top of the neck (C1 and C2)', say: 'The ligaments that hold the first two neck bones together can be loosened by inflammation, so C1 can slip on C2. Doctors check the neck before a general anaesthetic in long-standing rheumatoid arthritis.' },
      { at: 'tmj', from: 2, k: 0.5, label: 'Jaw joints' },
      { at: 'hip', from: 2, k: 0.45, label: 'Hips (later)' },
    ],
    details: {
      who: 'About 1 in 100 to 200 adults; women two to three times more often than men; most often starting between 30 and 60. Smoking raises the risk.',
      feel: 'Warm, puffy, tender joints, the same ones on both sides; stiffness for more than an hour after waking; tiredness, sometimes a mild fever or weight loss.',
      tests: 'Blood tests for rheumatoid factor and anti-CCP antibodies, and for inflammation (CRP, ESR). Ultrasound or X-rays of the hands and feet look for swollen linings and erosions.',
      treat: 'Disease-modifying medicines as early as possible (methotrexate first for most people), short courses of steroids to settle a flare, and biologic or JAK-inhibitor medicines if needed. Physiotherapy, hand therapy and splints. Surgery is for joints that are already damaged.',
      urgent: 'New neck pain with tingling, weakness or clumsiness in the arms or legs (the top of the neck may be unstable). One joint suddenly much hotter and more painful than the rest, with fever: it may be infected, especially on immune-lowering medicines.',
    },
    links: [{ label: 'Rheumatoid hand close up', url: './hand.html?pick=rheumatoid-hand' }],
    doc: {
      codes: 'ICD-10-CM M05.- (with rheumatoid factor), M06.0- (without), M06.9 (unspecified).',
      criteria: '2010 ACR/EULAR classification: at least 1 swollen joint not better explained; score ≥6/10 from joints involved (0-5), serology RF/ACPA (0-3), CRP/ESR (0-1), duration ≥6 weeks (0-1).',
      staging: 'Activity DAS28: remission <2.6, low ≤3.2, high >5.1. X-ray: periarticular osteopenia, marginal erosions, uniform joint-space narrowing. Atlanto-axial subluxation: anterior atlanto-dens interval >3 mm in adults.',
      notes: 'DIP joints and the thoracolumbar spine are typically spared. Pattern drawn symmetrical on purpose.',
      sources: 'Aletaha D, et al. 2010 RA classification criteria. Arthritis Rheum 2010;62:2569-81.',
    },
  },

  psa: {
    colA: RED, colB: WHITE,
    short: 'An arthritis that comes with the skin condition psoriasis. Unlike rheumatoid arthritis it is often uneven: a few joints, a whole sausage-like finger or toe, the fingertip joints and where tendons join bone.',
    stages: [
      { name: 'Early', say: 'A few joints, often not the same on both sides: the joints nearest the fingertips (often with pitted or lifting nails), a whole swollen "sausage" toe or finger (dactylitis), and sore heels where the Achilles tendon and the sole band join the bone (enthesitis).' },
      { name: 'Spreading', say: 'More joints, still unevenly: a knee, an ankle, a wrist. In some people the low back and one sacroiliac joint become inflamed, like a milder ankylosing spondylitis.' },
      { name: 'Severe', say: 'Without treatment the joint ends can be worn away, and in a rare severe form (arthritis mutilans) fingers shorten and become floppy. New bone can also grow beside the joints.' },
    ],
    items: [
      { at: 'dip2 dip3', side: 'R', from: 0, label: 'Fingertip joints (DIP), right hand', say: 'The joints nearest the fingertips are inflamed. The nail of the same finger is often pitted, thickened or lifting: a strong clue to psoriatic arthritis.' },
      { parts: ['Proximal phalanx of {s} second toe', 'Middle phalanx of {s} second toe', 'Distal phalanx of {s} second toe'], side: 'L', from: 0, swell: 1.4, label: 'Sausage toe (dactylitis), left second toe', say: 'The whole toe is swollen like a sausage (dactylitis): joints, tendon sheaths and soft tissue together.' },
      { at: 'heel', side: 'both', from: 0, k: 0.7, label: 'Heels (enthesitis)', say: 'Where the Achilles tendon and the plantar fascia join the heel bone is inflamed (enthesitis): heel pain worst in the morning.' },
      { at: 'knee', side: 'L', from: 1, label: 'Left knee' },
      { at: 'ankle wrist', side: 'R', from: 1, k: 0.85, label: 'Right ankle and wrist' },
      { at: 'dip4', side: 'L', from: 1, k: 0.8, label: 'Fingertip joint, left ring finger' },
      { at: 'si', side: 'R', from: 1.3, k: 0.8, label: 'One sacroiliac joint (low back)', say: 'One sacroiliac joint, where the spine meets the pelvis, is inflamed: low back and buttock pain worse at night and in the morning.' },
      { at: 'dip2 dip3', side: 'R', from: 2, k: 0.4, holes: 1, label: 'Worn-away joint ends', say: 'The ends of the finger bones are worn away ("pencil-in-cup" on X-ray).' },
    ],
    details: {
      who: 'About 1 in 4 to 5 people with psoriasis; men and women equally; usually starting between 30 and 50. The skin rash usually comes first, but in some people the joints come first.',
      feel: 'Painful, stiff, swollen joints, often uneven; a whole swollen finger or toe; heel or elbow pain where tendons attach; nail pitting; tiredness.',
      tests: 'No single blood test: rheumatoid factor is usually negative. X-rays, ultrasound or MRI; the doctor looks for psoriasis on the scalp, navel, between the buttocks and in the nails.',
      treat: 'Anti-inflammatory tablets and injections into a joint for a few joints; disease-modifying medicines (methotrexate and others); biologic medicines (TNF, IL-17 or IL-23 blockers) that often help the skin too. Exercise and physiotherapy.',
      urgent: 'A single hot, very painful joint with fever. A painful red eye with blurred vision or light sensitivity (uveitis): same-day eye check.',
    },
    links: [],
    doc: {
      codes: 'ICD-10-CM L40.50 (unspecified), L40.51 (distal interphalangeal), L40.52 (arthritis mutilans), L40.53 (spondylitis), L40.59 (other).',
      criteria: 'CASPAR: inflammatory articular disease (joint, spine or entheseal) plus ≥3 points: current psoriasis (2), history or family history of psoriasis (1), nail dystrophy (1), negative RF (1), dactylitis (1), juxta-articular new bone formation on X-ray (1).',
      staging: 'Activity: MDA (minimal disease activity), DAPSA. Domains: peripheral arthritis, axial, enthesitis, dactylitis, skin, nails (GRAPPA).',
      notes: 'Asymmetric pattern drawn on purpose. Axial disease usually asymmetric and less severe than in AS.',
      sources: 'Taylor W, et al. CASPAR criteria. Arthritis Rheum 2006;54:2665-73.',
    },
  },

  as: {
    colA: RED, colB: BONE,
    short: 'An inflammatory arthritis of the spine and the sacroiliac joints. It starts low in the back in young adults and, without treatment, the spine can slowly stiffen from the bottom up as new bone bridges the vertebrae.',
    stages: [
      { name: 'Sacroiliac joints', say: 'Both sacroiliac joints, where the spine meets the pelvis, are inflamed: low back and buttock pain that started before 45, came on slowly, wakes the person in the second half of the night, and gets better with exercise but not with rest.' },
      { name: 'Lower spine', say: 'Inflammation at the corners of the lumbar vertebrae. New bone (syndesmophytes) starts to bridge the vertebrae from the bottom up, so the low back loses its bend. The heels and hips can be inflamed too.' },
      { name: 'Whole back', say: 'The bridging reaches the chest part of the spine and the rib joints, so the chest expands less on a deep breath. Bending and turning get harder.' },
      { name: 'Bamboo spine', say: 'In long untreated disease the whole spine can fuse into one stiff column ("bamboo spine"), often bent forward. A fused spine is brittle: even a small fall can break it. Today\'s treatment and daily exercise make this stage much less common.' },
    ],
    items: [
      { at: 'si', from: 0, label: 'Both sacroiliac joints', say: 'Inflamed sacroiliac joints (sacroiliitis): the earliest sign, seen first on MRI as bone swelling, later on X-ray as erosions and then fusion.' },
      { fuse: [0.8, 3.6], label: 'Spine stiffening from the bottom up', say: 'New bone bridges the vertebrae (syndesmophytes); here the discs turn bone-coloured as the spine fuses, from the low back upward.' },
      { at: 'heel', from: 1, k: 0.7, label: 'Heels (enthesitis)', say: 'Where the Achilles tendon and the sole band join the heel bone is inflamed.' },
      { at: 'hip', from: 1.5, k: 0.75, label: 'Hips', say: 'The hips are affected in about a quarter to a third of people, and are a common reason for hip replacement at a young age.' },
      { at: 'pubis', side: 'mid', from: 1.5, k: 0.6, label: 'Front of the pelvis (pubic joint)' },
      { at: 'sc shoulder', from: 2.4, k: 0.45, label: 'Shoulders and collarbone joints' },
      { at: 'knee', side: 'L', from: 2.4, k: 0.4, label: 'One knee' },
    ],
    details: {
      who: 'Roughly 1 in 200 to 1 in 100 adults have axial spondyloarthritis; symptoms start in the late teens to 30s, almost never after 45. Men are more often affected by the X-ray form. Most carry the gene marker HLA-B27, which also runs in families.',
      feel: 'Low back and buttock pain for more than three months, worse at night and in the morning, better with movement; morning stiffness; heel pain; tiredness. About a quarter have at least one attack of a painful red eye (uveitis).',
      tests: 'MRI of the sacroiliac joints (shows early inflammation years before X-rays change), X-ray of the pelvis and spine, HLA-B27 and CRP blood tests.',
      treat: 'Daily stretching and exercise, physiotherapy and posture work; anti-inflammatory tablets; TNF or IL-17 blocker injections if these are not enough. Stopping smoking slows the stiffening.',
      urgent: 'Neck or back pain after even a minor fall or jolt in someone with a fused spine: it may be broken (go to the emergency department). A painful red eye with light sensitivity: same-day eye check.',
    },
    links: [{ label: 'Sacroiliac joint close up', url: './spine.html?pick=sacroiliitis' }],
    doc: {
      codes: 'ICD-10-CM M45.- by region (M45.0 multiple sites, M45.9 unspecified); M45.A- non-radiographic axial spondyloarthritis.',
      criteria: 'ASAS 2009 axial SpA (back pain ≥3 months, onset <45 years): sacroiliitis on imaging plus ≥1 SpA feature, or HLA-B27 plus ≥2 SpA features. Modified New York 1984 for radiographic AS: bilateral sacroiliitis grade ≥2 or unilateral grade 3-4 plus a clinical criterion.',
      staging: 'Activity: ASDAS-CRP (inactive <1.3, high >2.1, very high >3.5), BASDAI ≥4 = active. Structure: mSASSS.',
      notes: 'Fusion drawn as discs turning bone-coloured, bottom up; real syndesmophytes are thin bridges at the disc margins. Kyphosis not modelled.',
      sources: 'Rudwaleit M, et al. ASAS axial SpA criteria. Ann Rheum Dis 2009;68:777-83.',
    },
  },

  gout: {
    colA: RED, colB: CRYSTAL,
    short: 'Crystals of uric acid build up in a joint and set off sudden, very painful attacks. It usually starts in the big toe. Over years, chalky crystal lumps (tophi) can form.',
    stages: [
      { name: 'First attack', say: 'The joint at the base of the big toe on one foot becomes suddenly red, hot, swollen and so painful that the bedsheet hurts, often overnight. It settles in one to two weeks, and the joint is normal again between attacks.' },
      { name: 'Repeated attacks', say: 'Attacks come back more often and last longer, and other joints join in: the middle of the foot, the ankle, the knee, sometimes the other big toe.' },
      { name: 'Chronic gout with tophi', say: 'After years of high uric acid, chalky white lumps of crystals (tophi) form in and around joints (fingers, elbows, knees, feet) and on the ears. They wear punched-out holes in the bone, and the joints ache between attacks. Lowering uric acid slowly dissolves tophi.' },
    ],
    items: [
      { at: 'mtp1', side: 'R', from: 0, swell: 1.4, label: 'Base of the big toe (podagra)', say: 'The base of the big toe is the first joint in about half of people with gout, and is affected at some time in most.' },
      { at: 'chopart lisfranc ankle', side: 'R', from: 1, k: 0.85, label: 'Middle of the foot and ankle' },
      { at: 'knee', side: 'R', from: 1, k: 0.8, label: 'Knee' },
      { at: 'mtp1', side: 'L', from: 1.3, k: 0.7, label: 'The other big toe' },
      { at: 'olecranon', from: 2, col: 'B', swell: 1.6, label: 'Elbows (tophus over the elbow)', say: 'A chalky lump of crystals (tophus) over the point of the elbow, in the bursa.' },
      { at: 'dip2 pip3 dip4', from: 2, col: 'B', swell: 1.3, label: 'Fingers (tophi)', say: 'Chalky crystal lumps (tophi) on the finger joints.' },
      { at: 'wrist knee', from: 2, col: 'B', k: 0.6, swell: 1, label: 'Wrists and knees' },
      { at: 'mtp1', side: 'R', from: 2, k: 0.2, col: 'B', holes: 1, label: 'Punched-out erosions', say: 'Tophi wear punched-out holes with overhanging edges into the bone.' },
    ],
    details: {
      who: 'About 1 to 4 in 100 adults; men three to four times more than women, and women mainly after the menopause. Risks: overweight, beer and spirits, sugary drinks, a lot of red meat or seafood, kidney disease, water tablets (diuretics), family history.',
      feel: 'A sudden attack: one joint red, hot, swollen and extremely tender within hours. Between attacks, nothing at first.',
      tests: 'Needle-shaped uric acid crystals seen in fluid drawn from the joint (the sure test); blood uric acid (best checked two weeks after an attack, as it can be normal during one); ultrasound or dual-energy CT can show the crystals.',
      treat: 'An attack: anti-inflammatory tablets, colchicine or a steroid, started early; rest and ice. Prevention: a daily medicine that lowers uric acid (allopurinol or febuxostat), raised slowly to keep uric acid below 360 µmol/L (6 mg/dL), or below 300 µmol/L (5 mg/dL) if there are tophi. Less alcohol and sugary drinks, weight loss.',
      urgent: 'A hot joint with fever or feeling unwell: it may be infected rather than gout.',
    },
    links: [{ label: 'Gout in the big toe close up', url: './leg.html?pick=gout-big-toe' }],
    doc: {
      codes: 'ICD-10-CM M10.- (gout; M10.07- idiopathic, ankle and foot), M1A.- (chronic gout, with or without tophus).',
      criteria: '2015 ACR/EULAR: entry ≥1 episode of swelling, pain or tenderness of a peripheral joint or bursa; sufficient: MSU crystals in a symptomatic joint, bursa or tophus; otherwise score ≥8 (pattern, attack features, tophus, serum urate, imaging).',
      staging: 'Treat to target: serum urate <6 mg/dL (360 µmol/L), <5 mg/dL (300 µmol/L) with tophi or severe disease. Start low, go slow, with flare prophylaxis.',
      notes: 'Ear tophi not drawn (no ear cartilage in the skeleton view).',
      sources: 'Neogi T, et al. 2015 gout classification criteria. Arthritis Rheumatol 2015;67:2557-68. FitzGerald JD, et al. 2020 ACR gout guideline. Arthritis Care Res 2020;72:744-60.',
    },
  },

  cppd: {
    colA: RED, colB: CRYSTAL,
    short: 'Crystals of calcium pyrophosphate settle in the cartilage, mostly in older people. Often they cause nothing; sometimes they set off a gout-like attack (pseudogout), most often in the knee or wrist.',
    stages: [
      { name: 'Crystals only', say: 'Calcium crystals lie in the cartilage of the knees (in the menisci), the wrists and the front of the pelvis. They show as thin white lines on X-ray (chondrocalcinosis) and often cause no symptoms at all.' },
      { name: 'Attack (pseudogout)', say: 'Crystals shed into the joint set off a sudden hot, swollen, painful joint, most often a knee, then a wrist. It can come with fever and confusion in very old people, and can follow surgery or illness.' },
      { name: 'Chronic CPPD arthritis', say: 'Long-term arthritis that looks like osteoarthritis but in unusual joints: wrists, knuckles of the index and middle fingers, shoulders and elbows, as well as the knees.' },
    ],
    items: [
      { at: 'knee', from: 0, col: 'B', k: 0.9, swell: 0, label: 'Knees (crystals in the menisci)', say: 'Crystals in the menisci and cartilage of the knee: the commonest place.' },
      { at: 'wrist', from: 0, col: 'B', k: 0.8, swell: 0, label: 'Wrists (crystals in the triangular cartilage)' },
      { at: 'pubis', side: 'mid', from: 0, col: 'B', k: 0.7, swell: 0, label: 'Front of the pelvis (pubic joint)' },
      { at: 'knee', side: 'R', from: 1, swell: 1.5, label: 'Acute attack in the right knee', say: 'A sudden hot, swollen knee: pseudogout. Fluid drawn from the knee shows the crystals and rules out infection.' },
      { at: 'wrist', side: 'L', from: 1.4, k: 0.7, label: 'Attack in a wrist' },
      { at: 'mcp2 mcp3 shoulder elbow', from: 2, k: 0.7, label: 'Index and middle knuckles, shoulders, elbows', say: 'Arthritis of the index and middle knuckles, shoulders or elbows in an older person is a clue to CPPD (or haemochromatosis) rather than ordinary osteoarthritis.' },
    ],
    details: {
      who: 'Common after 60 and more so with age; rare before 55. In a younger person doctors look for a cause: haemochromatosis (iron overload), an overactive parathyroid gland, low magnesium or low phosphate.',
      feel: 'Often nothing. An attack: a sudden hot, swollen, painful joint over hours. Chronic: ache, stiffness and swelling in several joints.',
      tests: 'Fluid drawn from the joint shows rhomboid-shaped calcium pyrophosphate crystals and rules out infection; X-ray or ultrasound shows calcium in the cartilage. Blood tests for calcium, magnesium, phosphate, iron and thyroid where needed.',
      treat: 'An attack: draining the joint and a steroid injection, ice, anti-inflammatory tablets, colchicine or a short course of steroids. There is no medicine yet that dissolves the crystals; frequent attacks may be prevented with low-dose colchicine.',
      urgent: 'A hot joint with fever: infection must be ruled out the same day.',
    },
    links: [],
    doc: {
      codes: 'ICD-10-CM M11.2- (other chondrocalcinosis; M11.26- knee), M11.1- (familial chondrocalcinosis).',
      criteria: '2023 ACR/EULAR CPPD disease classification: entry ≥1 episode of joint swelling, pain or tenderness; sufficient: typical inflammatory arthritis with CPP crystals in synovial fluid, or CPP crystals with chondrocalcinosis? Otherwise weighted score (cut-off >56 points ?).',
      staging: 'EULAR terms: asymptomatic CPPD, acute CPP crystal arthritis, chronic CPP crystal inflammatory arthritis, OA with CPPD.',
      notes: "'?' = wording of the 2023 criteria not checked against the paper.",
      sources: 'Abhishek A, et al. 2023 ACR/EULAR CPPD classification criteria. Arthritis Rheumatol / Ann Rheum Dis 2023 (?). Zhang W, et al. EULAR CPPD recommendations. Ann Rheum Dis 2011;70:563-70.',
    },
  },

  sle: {
    colA: RED, colB: PURPLE,
    short: 'Lupus is an immune disease that can affect skin, kidneys, blood and many other organs. Joint pain is one of its most common signs; unlike rheumatoid arthritis it rarely damages the bone, but lupus and its steroid treatment can cut off the blood supply to bone.',
    stages: [
      { name: 'Joint pain', say: 'Aching and mild swelling in the small joints of both hands, the wrists and the knees, often coming and going with flares, along with tiredness, rashes or mouth ulcers. X-rays usually stay normal.' },
      { name: 'Loose, drifting fingers', say: 'In some people loose ligaments and tendons let the fingers drift and bend (Jaccoud\'s arthropathy). The fingers can be pushed back straight because the bone is not destroyed.' },
      { name: 'Bone damage', say: 'Lupus itself and long courses of steroids can stop blood reaching the ball of the hip, so that bone dies and can collapse (avascular necrosis): groin pain on walking. The knees and shoulders can be affected too, and steroids thin the bones.' },
    ],
    items: [
      { at: `${FINGERS} ${PIPS} wrist`, from: 0, k: 0.7, swell: 0.6, label: 'Hands and wrists', say: 'Painful, sometimes swollen joints in both hands, usually without erosions.' },
      { at: 'knee', from: 0, k: 0.6, swell: 0.5, label: 'Knees' },
      { at: 'mcp4 mcp5', from: 1, k: 0.9, swell: 1, label: 'Drifting fingers (Jaccoud\'s)', say: 'Loose ligaments let the fingers drift toward the little-finger side; they can be pushed back straight.' },
      { at: 'femhead', from: 2, col: 'B', swell: -1, label: 'Ball of the hip (bone death)', say: 'Avascular necrosis: part of the ball of the hip has lost its blood supply and died; later the dome can flatten. Often both hips.' },
      { at: 'humhead medcondyle', from: 2.3, col: 'B', k: 0.7, label: 'Shoulders and knees (bone death)' },
    ],
    boneLoss: [0, 0.1, 0.45],
    details: {
      who: 'About 9 in 10 people with lupus are women, mostly between 15 and 45. More common and often more severe in people of Black, Asian and Hispanic background.',
      feel: 'Joint pain and stiffness, extreme tiredness, rashes (especially on the face after sun), mouth ulcers, hair loss, chest pain on breathing, fevers.',
      tests: 'ANA blood test (positive in nearly everyone with lupus, but also in many healthy people), anti-dsDNA and anti-Sm antibodies, complement levels, blood counts, and urine tests for the kidneys. MRI for suspected avascular necrosis.',
      treat: 'Hydroxychloroquine for almost everyone, sun protection, the lowest dose of steroids for the shortest time, and other immune medicines if needed. Bone protection while on steroids. Avascular necrosis: early core decompression or, after collapse, hip replacement.',
      urgent: 'Groin or deep hip pain on walking in someone who has taken steroids (possible bone death). Chest pain or breathlessness, swollen legs or frothy urine, a fit or sudden confusion: same day.',
    },
    links: [{ label: 'Hip replacement close up', url: './leg.html?pick=hip-replacement' }],
    doc: {
      codes: 'ICD-10-CM M32.9 (SLE unspecified), M32.19 (other organ involvement), M87.1- (osteonecrosis due to drugs).',
      criteria: '2019 EULAR/ACR: entry ANA ≥1:80 (ever); additive weighted criteria in 7 clinical and 3 immunological domains; classify as SLE with ≥10 points and ≥1 clinical criterion. Joint involvement (synovitis or tenderness in ≥2 joints with ≥30 min morning stiffness) = 6 points.',
      staging: 'Activity: SLEDAI-2K. Damage: SLICC/ACR damage index (AVN scores).',
      notes: 'Jaccoud deformity drawn only as glow on the ulnar MCPs; finger posture not modelled.',
      sources: 'Aringer M, et al. 2019 EULAR/ACR SLE classification criteria. Arthritis Rheumatol 2019;71:1400-12.',
    },
  },

  oa: {
    colA: AMBER, colB: RED,
    short: 'The commonest arthritis: the cartilage wears and the bone underneath reacts with bony lumps (spurs). It picks particular joints; arthritis in other joints points to an old injury or another disease.',
    stages: [
      { name: 'Early', say: 'The inner side of the knees, the joints nearest the fingertips (Heberden\'s nodes) and the base of the thumb: ache with use, stiffness for less than half an hour in the morning, and firm bony lumps on the fingers.' },
      { name: 'Moderate', say: 'The hips, the big toe joints, the middle finger joints (Bouchard\'s nodes), and the lower neck and low back join in. The joint space narrows on X-ray and spurs grow.' },
      { name: 'Severe', say: 'In the worst joints the cartilage is gone (bone on bone): pain at night, a bent or bowed knee, a limp. A joint replacement helps when other treatment no longer does.' },
    ],
    items: [
      { at: 'knee', from: 0, label: 'Knees', say: 'Knee osteoarthritis usually starts on the inner side.' },
      { at: DIPS, from: 0, k: 0.9, swell: 1, label: "Fingertip joints (Heberden's nodes)" },
      { at: 'cmc1', from: 0, label: 'Base of the thumb' },
      { at: 'hip', from: 1, label: 'Hips' },
      { at: 'mtp1', from: 1, k: 0.9, label: 'Big toe joints (hallux rigidus)' },
      { at: PIPS, from: 1, k: 0.75, swell: 1, label: "Middle finger joints (Bouchard's nodes)" },
      { parts: ['Fifth cervical vertebra', 'Sixth cervical vertebra', 'Fourth lumbar vertebra', 'Fifth lumbar vertebra'], side: 'mid', from: 1, k: 0.6, label: 'Lower neck and low back', say: 'Wear of the discs and the small joints at the back of the spine (spondylosis), most often at C5-C6 and L4-L5.' },
      { at: 'knee hip', side: 'R', from: 2, col: 'B', k: 0.9, label: 'Severe: right knee and hip (bone on bone)' },
    ],
    details: {
      who: 'Most people over 60 have some on X-ray; many have no pain. Risks: age, overweight, an old joint injury or operation, heavy physical work, family history. Hand and knee osteoarthritis are more common in women.',
      feel: 'Pain with use that eases with rest, short morning stiffness (under 30 minutes), creaking, bony enlargement, less movement.',
      tests: 'Usually diagnosed from the story and examination in people over 45; X-rays show how severe it is. Blood tests are normal (they are used to rule out other arthritis).',
      treat: 'Exercise and muscle strengthening, weight loss if needed, anti-inflammatory gels or tablets, walking aids and good shoes, injections; joint replacement or other surgery for severe disease.',
      urgent: 'A joint that becomes suddenly hot and swollen with fever (infection, gout or pseudogout rather than wear).',
    },
    links: [
      { label: 'Knee arthritis close up', url: './leg.html?pick=knee-arthritis' },
      { label: 'Hip arthritis', url: './leg.html?pick=hip-arthritis' },
      { label: "Heberden's nodes", url: './hand.html?pick=heberden-nodes' },
      { label: 'Thumb-base arthritis', url: './hand.html?pick=thumb-base-arthritis' },
    ],
    doc: {
      codes: 'ICD-10-CM M15.- (polyosteoarthritis), M16.- hip, M17.- knee, M18.- first CMC, M19.- other joints.',
      criteria: 'NICE NG226 (2022): clinical diagnosis without imaging if ≥45 years, activity-related joint pain, and no morning stiffness or stiffness ≤30 minutes.',
      staging: 'Kellgren-Lawrence grades 0-4 on X-ray.',
      notes: 'Wrist, MCP, elbow, shoulder and ankle OA without injury: think CPPD, haemochromatosis or post-traumatic.',
      sources: 'NICE guideline NG226, Osteoarthritis in over 16s (2022).',
    },
  },

  op: {
    colA: RED, colB: AMBER,
    short: 'The bones lose strength and break with a fall from standing height or less. The thin bone itself has no symptoms: the first sign is often a broken wrist, spine bone or hip.',
    stages: [
      { name: 'Thin bones', say: 'The inside of the bones has thinned (lower bone density) but nothing hurts. A bone density scan (DXA) finds it. Places that break most easily are the wrist, the spine, the hip and the top of the arm.' },
      { name: 'First fracture', say: 'A fall onto an outstretched hand breaks the end of the forearm bone (wrist). This "warning fracture" in someone over 50 should lead to a bone check: one fragility fracture doubles the chance of another.' },
      { name: 'Spine fractures', say: 'Spine bones in the mid and lower back collapse at the front (wedge fractures), sometimes with sudden pain, often with none. Height is lost and the upper back rounds.' },
      { name: 'Hip fracture', say: 'A fall breaks the neck of the thigh bone (hip fracture): the most serious osteoporotic fracture, nearly always needing an operation.' },
    ],
    items: [
      { at: 'distrad femneck proxhum', from: 0, k: 0.35, swell: 0, label: 'Where bones break most easily', say: 'Wrist, hip and upper arm: with the spine, the classic osteoporosis fracture sites.' },
      { at: 'distrad', side: 'R', from: 1, col: 'B', label: 'Broken wrist (distal radius)', say: 'The end of the forearm bone breaks in a fall on the hand.' },
      { parts: ['Twelfth thoracic vertebra', 'First lumbar vertebra', 'Seventh thoracic vertebra'], side: 'mid', from: 2, col: 'B', swell: -1.2, label: 'Collapsed spine bones', say: 'Wedge (compression) fractures, most often around the junction of the chest and low back (T12, L1) and in the mid back.' },
      { at: 'femneck', side: 'R', from: 3, col: 'B', label: 'Hip fracture', say: 'The neck of the thigh bone breaks, usually in a sideways fall.' },
      { at: 'proxhum', side: 'L', from: 3, col: 'B', k: 0.6, label: 'Upper arm fracture' },
    ],
    boneLoss: [0.6, 0.7, 0.8, 0.9],
    details: {
      who: 'About 1 in 3 women and 1 in 5 men over 50 will break a bone because of osteoporosis. Risks: age, menopause, steroid tablets, smoking, more than 3 alcoholic drinks a day, low body weight, a parent with a hip fracture, rheumatoid arthritis, some hormone conditions.',
      feel: 'Nothing until a bone breaks. Height loss of more than 4 cm or a rounding back can mean silent spine fractures.',
      tests: 'DXA bone density scan (T-score of -2.5 or lower = osteoporosis), a fracture-risk calculator (FRAX), blood tests for vitamin D, calcium, kidney and thyroid, and spine X-rays if height is lost.',
      treat: 'Weight-bearing and balance exercise, enough calcium and vitamin D, stopping smoking, preventing falls; medicines that slow bone loss (bisphosphonates such as alendronate or zoledronic acid, denosumab) or build bone (teriparatide, romosozumab).',
      urgent: 'Sudden severe back pain after a minor strain or fall; not being able to stand or walk after a fall (hip fracture).',
    },
    links: [
      { label: 'Bone health meter on the whole body', url: './body.html?bone=85' },
      { label: 'Spine compression fracture', url: './spine.html?pick=compression-fracture' },
      { label: 'Hip fracture', url: './leg.html?pick=hip-fracture' },
      { label: 'Broken wrist', url: './hand.html?pick=distal-radius-fracture' },
    ],
    doc: {
      codes: 'ICD-10-CM M81.0 (age-related osteoporosis without current pathological fracture), M80.0- (with current pathological fracture), M85.8- (osteopenia).',
      criteria: 'WHO: T-score ≤-2.5 at the femoral neck, total hip or lumbar spine; or a fragility fracture of hip or spine regardless of T-score.',
      staging: 'FRAX 10-year probability of major osteoporotic and hip fracture; vertebral fractures graded by Genant (mild 20-25%, moderate 25-40%, severe >40% height loss).',
      notes: 'Bone drawn paler with the bone health shader; the wedge here is a tint and flattening, not a true wedge.',
      sources: 'Kanis JA, et al. European guidance for osteoporosis. Osteoporos Int 2019;30:3-44. IOF fact sheets.',
    },
  },

  paget: {
    colA: AMBER, colB: RED,
    short: 'A few bones are broken down and rebuilt far too fast and in a muddled way, so they become thick, soft and misshapen. Often found by chance on a blood test or X-ray.',
    stages: [
      { name: 'Early (bone breakdown)', say: 'In one or a few bones (most often the pelvis, the spine, the skull, the thigh bone or the shin) bone is being broken down fast. There may be a deep ache or warmth over the bone, or no symptoms at all.' },
      { name: 'Mixed (thick, soft bone)', say: 'New bone is laid down quickly but badly: the bone grows thicker and wider but is weaker than normal.' },
      { name: 'Late (enlarged, bowed bone)', say: 'The affected bones are enlarged and can bow: a bowed shin or thigh, a larger skull (hats no longer fit). Problems follow: arthritis in the next joint, hearing loss, nerves squeezed in the spine, fractures. Very rarely (well under 1 in 100) a bone cancer develops.' },
    ],
    items: [
      { parts: ['{S} hip bone'], side: 'R', from: 0, swell: 0.8, holes: 0.3, label: 'Right side of the pelvis', say: 'The pelvis is the bone most often affected.' },
      { parts: ['Fourth lumbar vertebra', 'Sacrum'], side: 'mid', from: 0, swell: 0.8, holes: 0.3, label: 'Low spine and sacrum' },
      { parts: ['{S} femur'], side: 'R', from: 1, swell: 1, label: 'Right thigh bone' },
      { parts: ['Frontal bone', 'Left parietal bone', 'Right parietal bone', 'Occipital bone'], side: 'mid', from: 1, swell: 1.2, label: 'Skull', say: 'The skull thickens; hearing can be lost as the bone around the ear thickens.' },
      { parts: ['{S} tibia'], side: 'L', from: 2, swell: 1.5, label: 'Left shin (bowed)', say: 'The shin bone thickens and bows forward.' },
      { at: 'hip', side: 'R', from: 2, col: 'B', k: 0.7, swell: 0, label: 'Arthritis in the hip next to it' },
    ],
    details: {
      who: 'Mostly people over 55, a little more often men; most common in people of British and Western European descent, and less common than it used to be. It runs in some families.',
      feel: 'Often nothing. A deep, constant bone ache, warmth over the bone, a bowed leg, a larger head, hearing loss, or pain from arthritis in the joint next to an affected bone.',
      tests: 'A raised alkaline phosphatase (ALP) on a routine blood test with normal liver tests; X-rays (thick, coarse bone); a bone scan to map every affected bone.',
      treat: 'A single drip of zoledronic acid (or other bisphosphonates) calms bone pain from active disease. Painkillers, walking aids, hearing aids; surgery for fractures, badly bowed bones or worn joints.',
      urgent: 'New pain in an affected bone that is getting steadily worse, or a new lump (rarely, a bone cancer); weakness or numbness in the legs.',
    },
    links: [],
    doc: {
      codes: 'ICD-10-CM M88.- (osteitis deformans: M88.0 skull, M88.1 vertebrae, M88.8- other bones, M88.9 unspecified).',
      criteria: 'Diagnosis by typical radiographs (cortical thickening, coarse trabeculae, expansion, "blade of grass" lytic front) and raised ALP; bone scintigraphy for extent.',
      staging: 'Lytic, mixed, sclerotic phases. Treat symptoms (bone pain); evidence does not support treating to prevent complications (PRISM-EZ).',
      notes: 'Bones are thickened outward uniformly; bowing is not modelled. Sarcoma risk <1%.',
      sources: 'Ralston SH, et al. Diagnosis and management of Paget\'s disease of bone in adults: a clinical guideline. J Bone Miner Res 2019;34:579-604.',
    },
  },

  avn: {
    colA: PURPLE, colB: RED,
    short: 'Part of a bone loses its blood supply and dies. The ball of the hip is affected most often. The dead bone can collapse and the joint wears out.',
    stages: [
      { name: 'Early', say: 'A wedge of bone in the ball of the hip has died, but the shape is normal and X-rays look normal; MRI shows it. There may be a dull ache in the groin, or nothing. Often both hips are affected.' },
      { name: 'Dead area outlined', say: 'The body walls off the dead bone with harder bone around it, now visible on X-ray. Groin pain on walking.' },
      { name: 'Collapse', say: 'The dead bone cracks under the joint surface and the dome of the ball flattens. Pain is worse, at rest and at night.' },
      { name: 'Arthritis', say: 'The flattened ball wears the socket: the joint has become arthritic, usually needing a hip replacement.' },
    ],
    items: [
      { at: 'femhead', side: 'R', from: 0, swell: 0, label: 'Ball of the right hip', say: 'The ball of the hip (femoral head) is the commonest place for avascular necrosis.' },
      { at: 'femhead', side: 'L', from: 0.5, k: 0.7, swell: 0, label: 'Ball of the left hip', say: 'The other hip is affected in many people, especially when the cause is steroids, alcohol or sickle cell disease.' },
      { at: 'femhead', side: 'R', from: 2, k: 0.3, swell: -1.6, label: 'Flattened dome (collapse)' },
      { at: 'hip', side: 'R', from: 3, col: 'B', k: 0.85, swell: 0, label: 'Worn hip socket (arthritis)' },
      { at: 'humhead', from: 0.5, k: 0.45, swell: 0, label: 'Other places: ball of the shoulder' },
      { at: 'medcondyle taldome', from: 0.5, k: 0.45, swell: 0, label: 'Other places: knee and ankle (talus)' },
      { parts: ['{S} lunate', '{S} scaphoid'], side: 'R', from: 0.5, k: 0.55, label: 'Other places: wrist bones (lunate: Kienböck\'s; scaphoid after a fracture)' },
    ],
    details: {
      who: 'Mostly adults aged 30 to 60. Causes: high-dose or long-term steroids, heavy alcohol use, a hip fracture or dislocation, sickle cell disease, lupus, radiotherapy, diving (decompression), some blood-clotting and fat disorders; sometimes no cause. In children, a similar problem of the hip is Perthes disease.',
      feel: 'A deep groin ache, first on walking and later at rest and at night; a limp; less hip movement, especially turning in.',
      tests: 'MRI (finds it early, before X-rays change, and checks the other hip); X-rays to see the stage and any collapse.',
      treat: 'Early, before collapse: protected weight-bearing, treating the cause, and an operation to relieve pressure inside the bone (core decompression), sometimes with a bone graft. After collapse: hip replacement.',
      urgent: 'Sudden worse hip pain or being unable to bear weight (collapse or fracture).',
    },
    links: [{ label: 'Hip replacement close up', url: './leg.html?pick=hip-replacement' }],
    doc: {
      codes: 'ICD-10-CM M87.0- (idiopathic aseptic necrosis), M87.1- (due to drugs), M87.2- (due to previous trauma), M87.3- (other secondary); M87.05- femur.',
      criteria: 'MRI: double-line sign on T2, band-like low-signal line on T1.',
      staging: 'ARCO 2019: I (X-ray normal, MRI positive), II (sclerosis, no collapse), IIIA (collapse ≤2 mm), IIIB (>2 mm), IV (arthritis). Ficat-Arlet I-IV similar.',
      notes: 'Necrotic wedge drawn as a purple glow; collapse as inward flattening.',
      sources: 'Yoon BH, et al. The 2019 revised ARCO staging system of osteonecrosis of the femoral head. J Arthroplasty 2020;35:933-40.',
    },
  },

  osteomyelitis: {
    colA: AMBER, colB: RED,
    short: 'Germs (usually bacteria) infect a bone. In children they come through the blood to the ends of the long bones near the knee; in adults they reach the spine through the blood, or the bone from a wound, an open fracture, an operation or a diabetic foot ulcer.',
    stages: [
      { name: 'Acute infection', say: 'The bone is infected and inflamed: in a child, the end of the thigh bone or shin bone near the knee; in an adult, a disc and the spine bones either side; or a foot bone under an ulcer. Fever, severe bone pain, a child who limps or will not walk.' },
      { name: 'Abscess', say: 'Pus builds up inside the bone and pushes out under its covering (the periosteum), lifting it. The area swells; on X-ray the bone starts to look moth-eaten after about 10 to 14 days.' },
      { name: 'Chronic infection', say: 'If not fully cleared, part of the bone dies (sequestrum) and new bone forms a shell around it (involucrum). Pus may drain through the skin. Antibiotics alone rarely cure this stage: dead bone has to be removed.' },
    ],
    items: [
      { at: 'distfem proxtib', side: 'R', from: 0, swell: 0.8, label: 'Child: bone ends near the knee', say: 'In children, infection from the blood settles where the bone grows fastest: the end of the thigh bone and the top of the shin bone near the knee.' },
      { parts: ['Third lumbar vertebra', 'Fourth lumbar vertebra', 'Intervertebral disk of third lumbar vertebra'], side: 'mid', from: 0, label: 'Adult: spine bones and disc (discitis)', say: 'In adults, blood-borne infection usually settles in the spine: a disc and the two bones either side. Severe back pain, worse at night, with fever.' },
      { at: 'mtp1', side: 'L', from: 0, k: 0.8, label: 'Diabetic foot: under an ulcer', say: 'An ulcer under the big toe joint has let infection reach the bone. If a probe touches bone through the ulcer, the bone is likely infected.' },
      { at: 'distfem proxtib', side: 'R', from: 1, col: 'B', k: 0.5, swell: 1.6, holes: 0.5, label: 'Abscess under the bone covering' },
      { at: 'mtp1', side: 'L', from: 1.5, k: 0.3, holes: 0.9, label: 'Bone eaten away' },
      { at: 'distfem', side: 'R', from: 2, col: 'B', k: 0.7, holes: 1, swell: 1.2, label: 'Dead bone and new bone shell (chronic)' },
    ],
    details: {
      who: 'Children (often under 5), people with diabetes and foot ulcers, after open fractures, joint replacements or bone operations, people who inject drugs, people with sickle cell disease or a weak immune system.',
      feel: 'Bone pain that gets steadily worse, fever and feeling unwell, swelling, warmth and redness, a limp; in chronic infection a wound that keeps draining.',
      tests: 'Blood tests (CRP, white cells) and blood cultures; MRI (best early test; X-rays change only after 10 to 14 days); a sample of the bone (needle or operation) to find the germ and choose the antibiotic.',
      treat: 'Antibiotics for several weeks (often 4 to 6 or more), first through a drip; surgery to drain pus and remove dead bone; for an infected implant, often removing or changing it. For a diabetic foot: off-loading, wound care and sometimes removing a toe or part of a bone.',
      urgent: 'A child with fever who will not walk or use a limb: same day. Fever with back pain and weakness or numbness in the legs (an abscess pressing on the spinal cord): emergency.',
    },
    links: [],
    doc: {
      codes: 'ICD-10-CM M86.0- (acute haematogenous), M86.1- (other acute), M86.6- (other chronic), M46.2- (vertebral osteomyelitis), M46.4- (discitis), E11.69 + M86.- for diabetic foot (coding rules ?).',
      criteria: 'Diabetic foot: probe-to-bone test plus X-ray; MRI; bone biopsy for culture (IWGDF/IDSA 2023).',
      staging: 'Cierny-Mader: anatomical type 1-4 (medullary, superficial, localised, diffuse) × host A/B/C. Child: Staph aureus most common; Kingella kingae under 4.',
      notes: 'Sequestrum/involucrum drawn as a glow with holes and swelling; not a true shell.',
      sources: 'Senneville É, et al. IWGDF/IDSA guidelines on diabetes-related foot infections 2023. Clin Infect Dis 2023. Lew DP, Waldvogel FA. Osteomyelitis. Lancet 2004;364:369-79.',
    },
  },

  septic: {
    colA: RED, colB: YELLOW,
    short: 'Germs (usually bacteria) get into a joint, most often the knee. It is an emergency: pus can destroy the cartilage within days.',
    stages: [
      { name: 'First hours', say: 'One joint becomes very painful, hot, red and swollen over hours, and it hurts to move it even slightly. There is often fever. In adults it is usually the knee; in young children, the hip.' },
      { name: 'Pus in the joint', say: 'The joint fills with pus. Enzymes from the germs and white cells start to dissolve the cartilage within one to two days.' },
      { name: 'Joint destroyed', say: 'Without urgent drainage and antibiotics, cartilage and then bone are eaten away, and infection can spread to the blood. The joint can be left stiff and arthritic for life.' },
    ],
    items: [
      { at: 'knee', side: 'R', from: 0, swell: 1.5, label: 'Knee (about half of cases)', say: 'The knee is the commonest joint in adults.' },
      { at: 'hip', side: 'L', from: 0, k: 0.6, label: 'Hip (the commonest in young children)', say: 'In a young child, a hip infection shows as a limp or refusing to walk, with the leg held bent and turned out.' },
      { at: 'shoulder ankle wrist', side: 'R', from: 0, k: 0.35, swell: 0, label: 'Other joints: shoulder, ankle, wrist' },
      { at: 'knee', side: 'R', from: 1, col: 'B', k: 0.7, swell: 2, label: 'Pus in the joint' },
      { at: 'knee', side: 'R', from: 2, k: 0.4, holes: 1, swell: 1, label: 'Cartilage and bone destroyed' },
    ],
    details: {
      who: 'Anyone; more often older people, people with rheumatoid arthritis, diabetes, gout, kidney disease, a joint replacement, recent joint injections or surgery, people who inject drugs, and young children.',
      feel: 'A single hot, swollen, very painful joint that cannot be moved, usually with fever and feeling unwell. Older people and people on steroids may have no fever.',
      tests: 'Drawing fluid from the joint with a needle before antibiotics: cloudy fluid, a high white-cell count, germs on the Gram stain and culture; blood cultures; CRP and white-cell count. Ultrasound or MRI for the hip.',
      treat: 'Washing out the joint (needle, keyhole surgery or open operation), often more than once, plus antibiotics through a drip and then by mouth, usually for several weeks. Then physiotherapy to get the movement back.',
      urgent: 'Always urgent: a single hot, swollen, painful joint, especially with fever, needs to be seen the same day (emergency department).',
    },
    links: [{ label: 'Knee injection and drainage', url: './leg.html?pick=knee-injection' }],
    doc: {
      codes: 'ICD-10-CM M00.- (pyogenic arthritis; M00.06- staphylococcal, knee), M00.9 (unspecified).',
      criteria: 'Synovial WBC often >50,000/µL (lower in prosthetic joints and with immunosuppression); crystals do not exclude infection. Child hip, Kocher criteria: non-weight-bearing, fever >38.5 °C, ESR >40 mm/h, WBC >12,000/µL (+ CRP >2 mg/dL, Caird).',
      staging: 'Gächter arthroscopic stages I-IV.',
      notes: 'Pus drawn as a yellow glow; destruction as holes.',
      sources: 'Kocher MS, et al. J Bone Joint Surg Am 1999;81:1662-70. Mathews CJ, et al. Bacterial septic arthritis in adults. Lancet 2010;375:846-55.',
    },
  },

  mets: {
    colA: RED, colB: AMBER,
    short: 'Cancer cells from another organ (most often breast, prostate, lung, kidney or thyroid) spread through the blood and grow in bone, mainly in the bones that hold red marrow: the spine, pelvis, ribs, skull and the tops of the thigh and upper arm bones.',
    stages: [
      { name: 'First spread', say: 'Deposits grow in the spine and pelvis, eating holes in the bone (or, with prostate cancer, making it hard and dense). Pain that is constant, worse at night and not eased by rest.' },
      { name: 'More bones', say: 'More deposits in the ribs, skull and the tops of the thigh and upper arm bones. Blood calcium can rise, causing thirst, constipation and confusion.' },
      { name: 'Weak bone', say: 'Weakened bones can break with little force (pathological fracture), most dangerously a spine bone collapsing onto the spinal cord, or the top of the thigh bone breaking. Radiotherapy, bone medicines and surgery prevent many of these.' },
    ],
    items: [
      { parts: ['Tenth thoracic vertebra', 'Twelfth thoracic vertebra', 'Second lumbar vertebra', 'Fourth lumbar vertebra'], side: 'mid', from: 0, k: 0.6, holes: 0.9, label: 'Spine', say: 'The spine is the commonest place for cancer to spread to bone.' },
      { parts: ['{S} hip bone', 'Sacrum'], side: 'both', from: 0, k: 0.45, holes: 0.8, label: 'Pelvis' },
      { parts: ['{S} fifth rib', '{S} seventh rib', '{S} eighth rib'], side: 'both', from: 1, k: 0.5, holes: 0.9, label: 'Ribs' },
      { parts: ['Frontal bone', 'Right parietal bone'], side: 'mid', from: 1, k: 0.4, holes: 0.7, label: 'Skull' },
      { at: 'femneck proxhum', side: 'both', from: 1, k: 0.6, holes: 0.9, label: 'Tops of the thigh and upper arm bones' },
      { parts: ['Eighth thoracic vertebra'], side: 'mid', from: 2, col: 'B', k: 0.9, swell: -1.2, holes: 0.6, label: 'Collapsed spine bone (risk to the spinal cord)', say: 'A collapsed vertebra can push on the spinal cord: back pain with leg weakness, numbness or bladder problems is an emergency.' },
      { at: 'femneck', side: 'L', from: 2, col: 'B', label: 'Thigh bone at risk of breaking', say: 'Pain on walking at the top of the thigh bone can mean it is close to breaking; it can be fixed with a rod before it does.' },
    ],
    details: {
      who: 'People with cancer, most often breast, prostate, lung, kidney, thyroid cancer and myeloma. Sometimes a bone deposit is the first sign of the cancer.',
      feel: 'Bone pain that is constant, worse at night and gradually getting worse; a bone breaking with little force; thirst, constipation and confusion from high calcium; back pain with weak or numb legs.',
      tests: 'Bone scan, PET-CT or whole-body MRI to map deposits; X-rays and CT of painful bones; blood calcium; a biopsy if the source is not known.',
      treat: 'Treating the cancer itself (hormone treatment, chemotherapy, targeted drugs); radiotherapy for painful deposits; bone medicines (zoledronic acid or denosumab) that cut fractures; surgery to fix or replace weakened bones; cement into collapsed spine bones.',
      urgent: 'Back or neck pain with weakness, numbness, unsteadiness or bladder or bowel problems: emergency (spinal cord compression). Sudden severe pain and not being able to bear weight (fracture). Thirst, confusion and vomiting (high calcium).',
    },
    links: [{ label: 'Spine compression fracture', url: './spine.html?pick=compression-fracture' }, { label: 'Kyphoplasty (cement)', url: './spine.html?pick=kyphoplasty' }, { label: 'Thigh bone rod', url: './leg.html?pick=femur-rod' }],
    doc: {
      codes: 'ICD-10-CM C79.51 (secondary malignant neoplasm of bone), C79.52 (of bone marrow); code the primary as well.',
      criteria: 'Lytic (renal, thyroid, lung, myeloma), blastic (prostate, some breast), mixed (breast).',
      staging: 'Mirels score (site, pain, lesion type, size) ≥9: consider prophylactic fixation. Spine: SINS 0-18 (0-6 stable, 7-12 indeterminate, 13-18 unstable); ESCC grading for cord compression.',
      notes: 'Holes are drawn on the surface for visibility; real deposits sit in the marrow.',
      sources: 'Mirels H. Clin Orthop Relat Res 1989;249:256-64. Fisher CG, et al. SINS. Spine 2010;35:E1221-9.',
    },
  },

  myeloma: {
    colA: RED, colB: AMBER,
    short: 'A cancer of plasma cells, a kind of white blood cell in the bone marrow. The myeloma cells switch on the cells that dissolve bone, so round holes appear in the bones that hold marrow.',
    stages: [
      { name: 'Early', say: 'Abnormal plasma cells and the protein they make (paraprotein) are found in the blood or marrow, but there is no damage yet ("smouldering" myeloma, or the harmless-looking MGUS that can come before it). Bones look normal.' },
      { name: 'Bone holes', say: 'Round "punched-out" holes appear in the skull, spine, ribs, pelvis and the tops of the arm and thigh bones; the bones also thin overall. Bone pain, mostly in the back and ribs.' },
      { name: 'Fractures', say: 'Spine bones collapse and ribs break easily. With high calcium, kidney damage and anaemia (the "CRAB" features) this is active myeloma needing treatment.' },
    ],
    items: [
      { parts: ['Frontal bone', 'Left parietal bone', 'Right parietal bone', 'Occipital bone'], side: 'mid', from: 1, k: 0.25, holes: 1, label: 'Skull ("pepper-pot" skull)', say: 'Many small round holes in the skull: a classic X-ray picture of myeloma.' },
      { parts: ['Eleventh thoracic vertebra', 'First lumbar vertebra', 'Third lumbar vertebra', 'Sixth thoracic vertebra'], side: 'mid', from: 1, k: 0.35, holes: 1, label: 'Spine' },
      { parts: ['{S} sixth rib', '{S} eighth rib', '{S} ninth rib'], side: 'both', from: 1, k: 0.3, holes: 1, label: 'Ribs' },
      { parts: ['{S} hip bone'], side: 'both', from: 1, k: 0.3, holes: 0.9, label: 'Pelvis' },
      { at: 'femneck proxhum', side: 'both', from: 1.3, k: 0.4, holes: 1, label: 'Tops of the thigh and upper arm bones' },
      { parts: ['Twelfth thoracic vertebra', 'Second lumbar vertebra'], side: 'mid', from: 2, col: 'B', k: 0.9, swell: -1.2, label: 'Collapsed spine bones' },
      { parts: ['{S} seventh rib'], side: 'R', from: 2, col: 'B', k: 0.9, label: 'Broken rib' },
    ],
    boneLoss: [0.1, 0.4, 0.55],
    details: {
      who: 'Mostly people over 60, slightly more men than women, and about twice as often in Black people.',
      feel: 'Bone pain (back, ribs, hips), tiredness from anaemia, repeated infections, thirst and confusion from high calcium, foamy urine or kidney problems.',
      tests: 'Blood and urine tests for the paraprotein (electrophoresis, free light chains), blood count, calcium and kidney tests, a bone marrow biopsy, and low-dose whole-body CT, PET-CT or MRI to find bone holes.',
      treat: 'Combinations of medicines (for example a proteasome inhibitor, lenalidomide, steroids and antibody drugs), a stem cell transplant for fitter people, bone-strengthening medicines (zoledronic acid or denosumab), radiotherapy for painful bones, cement for collapsed spine bones.',
      urgent: 'Back pain with weak or numb legs or bladder problems; thirst, vomiting and confusion; fever on treatment.',
    },
    links: [{ label: 'Kyphoplasty (cement)', url: './spine.html?pick=kyphoplasty' }],
    doc: {
      codes: 'ICD-10-CM C90.00 (multiple myeloma not having achieved remission), C90.01 (in remission), D47.2 (MGUS).',
      criteria: 'IMWG 2014: clonal marrow plasma cells ≥10% or plasmacytoma plus a myeloma-defining event: CRAB (hypercalcaemia, renal insufficiency, anaemia, ≥1 lytic lesion ≥5 mm on CT/PET-CT) or SLiM (≥60% clonal plasma cells, involved/uninvolved FLC ratio ≥100, >1 focal MRI lesion).',
      staging: 'R-ISS / R2-ISS (β2-microglobulin, albumin, LDH, high-risk cytogenetics).',
      notes: 'Holes drawn on the bone surface; real lesions start in the marrow.',
      sources: 'Rajkumar SV, et al. IMWG updated criteria. Lancet Oncol 2014;15:e538-48.',
    },
  },

  diabetes: {
    colA: AMBER, colB: RED,
    short: 'Years of high blood sugar stiffen the soft tissues of the hands and shoulders and damage the nerves of the feet. Numb feet can be injured without pain, leading to ulcers, bone infection and Charcot foot.',
    stages: [
      { name: 'Stiff hands and shoulders', say: 'Sugar stiffens the tendons, ligaments and joint capsules: frozen shoulder, trigger finger, carpal tunnel syndrome, thickened cords in the palm (Dupuytren\'s) and stiff fingers that cannot be pressed flat together (the "prayer sign"). All are several times more common with diabetes. In the spine, thick bony bridges can form down the right side of the chest spine (DISH).' },
      { name: 'Numb feet', say: 'Nerve damage (neuropathy) takes away feeling in the feet. Pressure on the balls of the feet and the heels is no longer felt, so calluses and ulcers form without pain.' },
      { name: 'Charcot foot and foot infection', say: 'In a numb foot, small breaks and dislocations in the middle of the foot go unnoticed, and walking on them collapses the arch (Charcot foot): a red, hot, swollen foot that hurts surprisingly little. An ulcer can let infection into the bone.' },
    ],
    items: [
      { at: 'shoulder', from: 0, k: 0.8, swell: 0.6, label: 'Frozen shoulders', say: 'Frozen shoulder (adhesive capsulitis): the joint lining thickens and shrinks, so the shoulder becomes painful and stiff in every direction.' },
      { at: 'mcp3 mcp4', side: 'R', from: 0, k: 0.8, swell: 0.8, label: 'Trigger fingers (middle and ring)', say: 'The tendon catches in its tunnel at the base of the finger, which clicks or locks bent.' },
      { at: 'carpal', side: 'both', from: 0, k: 0.7, swell: 0, label: 'Carpal tunnel (wrist)', say: 'The median nerve is squeezed in the wrist: numb, tingling thumb, index and middle fingers, worse at night.' },
      { at: 'palm', side: 'L', from: 0, k: 0.6, swell: 0, label: "Palm cords (Dupuytren's)" },
      { fuse: [0.3, 1.2], region: 'thoracic', label: 'Bony bridges down the chest spine (DISH)', say: 'Diffuse idiopathic skeletal hyperostosis: flowing bone along the front and right side of the chest spine, more common in type 2 diabetes. It stiffens the back but, unlike ankylosing spondylitis, leaves the sacroiliac joints alone.' },
      { at: 'sole1 sole5 heel', side: 'both', from: 1, col: 'B', k: 0.55, swell: 0, label: 'Pressure points under numb feet', say: 'Balls of the feet and heels: where ulcers form when feeling is lost.' },
      { at: 'lisfranc chopart', side: 'R', from: 2, col: 'B', swell: 1.8, holes: 0.4, label: 'Charcot foot (middle of the foot)', say: 'The middle of the foot (Lisfranc and Chopart joints) breaks down and the arch collapses. Weeks to months in a cast without weight-bearing let it set solid in a good shape.' },
      { at: 'mtp1', side: 'L', from: 2.3, k: 0.6, holes: 0.9, label: 'Bone infection under an ulcer' },
    ],
    details: {
      who: 'People with type 1 or type 2 diabetes, more so after many years and with higher blood sugar. Frozen shoulder affects up to about 1 in 5 people with diabetes; Charcot foot is rare (well under 1 in 100) but serious.',
      feel: 'Stiff, painful shoulders and hands; clicking fingers; numb, tingling or burning feet; a foot that changes shape; a red, warm, swollen foot after little or no injury.',
      tests: 'HbA1c (sugar control), a yearly foot check (feeling with a monofilament or tuning fork, pulses, skin), X-rays and MRI of a hot swollen foot, nerve tests for carpal tunnel.',
      treat: 'Good sugar control. Hands and shoulders: exercises, physiotherapy, steroid injections, splints and small operations (releases). Feet: daily self-checks, good shoes and insoles, podiatry, fast care of any wound. Charcot foot: a total-contact cast and no weight on the foot until it cools and sets, then special footwear.',
      urgent: 'A red, hot, swollen foot in someone with diabetes and numb feet (Charcot foot or infection) or any foot wound that is not healing or smells: same day.',
    },
    links: [
      { label: 'Frozen shoulder', url: './shoulder.html?pick=frozen-shoulder' },
      { label: 'Carpal tunnel', url: './hand.html?pick=carpal-tunnel' },
      { label: 'Trigger finger', url: './hand.html?pick=trigger-finger' },
    ],
    doc: {
      codes: 'ICD-10-CM E11.610 / E10.610 (diabetic neuropathic arthropathy), E11.621 (foot ulcer, with L97.-), E11.40 (neuropathy), M75.0- (adhesive capsulitis), M65.3- (trigger finger), M72.0 (Dupuytren), M48.1- (DISH).',
      criteria: 'Charcot: suspect with a warm (>2 °C side-to-side difference) swollen foot in neuropathy; MRI for stage 0 (marrow oedema, no fracture).',
      staging: 'Eichenholtz: 0 prodromal, I fragmentation, II coalescence, III reconstruction. Brodsky patterns: 1 tarsometatarsal (most common), 2 Chopart/naviculocuneiform, 3A ankle/subtalar, 3B calcaneal tuberosity. DISH (Resnick): flowing ossification across ≥4 contiguous vertebrae, preserved disc height, no SI ankylosis.',
      notes: 'Soft-tissue problems (capsule, pulley, nerve, palmar fascia) are shown as glows on the nearby bone.',
      sources: 'Rogers LC, et al. The Charcot foot in diabetes. Diabetes Care 2011;34:2123-9. IWGDF guidelines 2023.',
    },
  },

  haemophilia: {
    colA: PURPLE, colB: RED,
    short: 'An inherited lack of a clotting protein (factor VIII or IX). Without treatment, bleeding happens into the joints, mostly the knees, elbows and ankles, and repeated bleeds wear the joint out at a young age.',
    stages: [
      { name: 'Joint bleeds', say: 'Blood leaks into a joint, often with no injury: first a tingling or warm feeling, then a tense, hot, painful, swollen joint that the person holds bent. Knees, elbows and ankles are the usual joints.' },
      { name: 'Target joints', say: 'After repeated bleeds the joint lining thickens and becomes full of blood vessels, so it bleeds even more easily. A joint with three or more bleeds in six months is called a target joint.' },
      { name: 'Haemophilic arthropathy', say: 'Iron from the blood and the thickened lining destroy cartilage and bone. The joint becomes stiff, bent and painful in young adults. Regular preventive treatment from early childhood prevents most of this.' },
    ],
    items: [
      { at: 'knee ankle elbow', side: 'both', from: 0, k: 0.75, swell: 1.4, label: 'Knees, ankles and elbows', say: 'These hinge joints take about 4 in 5 of all joint bleeds.' },
      { at: 'knee', side: 'R', from: 1, swell: 1.8, label: 'Target joint: right knee' },
      { at: 'elbow', side: 'L', from: 1, swell: 1.6, label: 'Target joint: left elbow' },
      { at: 'ankle', side: 'R', from: 1.3, k: 0.9, swell: 1.4, label: 'Target joint: right ankle' },
      { at: 'knee ankle', side: 'R', from: 2, col: 'B', k: 0.5, holes: 1, label: 'Worn joints (haemophilic arthropathy)' },
      { at: 'elbow', side: 'L', from: 2, col: 'B', k: 0.5, holes: 1 },
      { at: 'hip shoulder', from: 2, k: 0.3, swell: 0, label: 'Less often: hips and shoulders' },
    ],
    boneLoss: [0, 0.1, 0.3],
    details: {
      who: 'Almost always boys and men (the gene is on the X chromosome); women who carry it can have mild bleeding. About 1 in 5,000 male births for haemophilia A and 1 in 25,000 to 30,000 for haemophilia B.',
      feel: 'A tingling or warm "aura" in the joint, then pain, swelling, heat and a joint held bent; later, stiff, bent, painful joints and wasted muscles.',
      tests: 'Clotting tests (factor VIII or IX level), genetic tests; ultrasound or MRI of joints; joint health scores by the physiotherapist.',
      treat: 'Regular preventive treatment (factor replacement or emicizumab, and now gene therapy for some), treating each bleed fast with factor, rest, ice and gentle movement, then physiotherapy. Removing the inflamed lining (synovectomy) for target joints; joint replacement for worn joints, under factor cover.',
      urgent: 'Any joint bleed: treat with factor straight away, and contact the haemophilia centre. A head injury or bleeding into the hip, groin or neck: emergency.',
    },
    links: [{ label: 'Knee replacement', url: './leg.html?pick=knee-replacement' }],
    doc: {
      codes: 'ICD-10-CM D66 (haemophilia A), D67 (haemophilia B), M36.2 (haemophilic arthropathy), M25.06- (haemarthrosis, knee).',
      criteria: 'Severity: severe <1% factor activity, moderate 1-5%, mild >5-40%. Target joint (ISTH): ≥3 spontaneous bleeds in a single joint within 6 consecutive months; resolved when ≤2 bleeds in 12 months.',
      staging: 'Arnold-Hilgartner (X-ray stages 0-V), Pettersson score; HJHS for clinical joint health; HEAD-US ultrasound.',
      notes: 'Bleeds drawn as a purple glow with swelling.',
      sources: 'Srivastava A, et al. WFH Guidelines for the Management of Hemophilia, 3rd edition. Haemophilia 2020;26 Suppl 6:1-158. Blanchette VS, et al. J Thromb Haemost 2014;12:1935-9.',
    },
  },
};

export const DISEASES = DISEASE_NAMES.map((n) => ({ ...n, ...D[n.id] }));
export const GROUPS = [...new Set(DISEASES.map((d) => d.group))];
export const COLORS = { RED, WHITE, AMBER, PURPLE, GREY, YELLOW, BONE, BLUE };
