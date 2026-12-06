// Text for the Jaw Joint (TMJ) page (jaw.html): one entry per condition, in plain words for patients, with a
// clinician-only tag (the DC/TMD diagnosis it matches and an ICD-10-CM code). Sources checked Dec 2026:
// - Schiffman E et al. Diagnostic Criteria for Temporomandibular Disorders (DC/TMD), J Oral Facial Pain Headache 2014,
//   and the DC/TMD criteria sheet (2014-01-21): myalgia / myofascial pain with referral, arthralgia, disc displacement
//   with reduction (+/- intermittent locking), without reduction with / without limited opening (assisted opening
//   < 40 mm including the vertical overlap of the front teeth), degenerative joint disease (crepitus), subluxation.
// - Busse JW et al. Management of chronic pain associated with temporomandibular disorders: a clinical practice
//   guideline. BMJ 2023;383:e076227 (strong for: CBT, therapist-assisted mobilisation, manual trigger point therapy,
//   supervised postural / jaw exercise and stretching, usual care; conditional against reversible splints,
//   arthrocentesis, botulinum toxin, injections; strong against irreversible splints, discectomy, NSAIDs + opioids).
// - ICD-10-CM M26.62- arthralgia, M26.63- articular disc disorder, M26.64- arthritis, M79.11 myalgia of mastication
//   muscle, S03.0- dislocation of jaw (S03.01 right, S03.02 left, S03.03 both). '?' = not checked by a coder.
// Flagged for review by a dentist / oral surgeon / orofacial pain specialist before clinical use.

export const NORMAL_MM = [40, 55]; // typical comfortable widest opening between the front teeth, adults

export const CONDITIONS = [
  {
    id: 'healthy', label: 'Healthy jaw joint', short: 'Healthy',
    lead: 'How a healthy jaw joint opens: first the jaw ball turns in its socket, then it slides forward onto the bump in front, carrying its cushion (disc) with it.',
    what: 'Each jaw joint (temporomandibular joint, TMJ) sits just in front of the ear. The rounded top of the lower jaw (the condyle) fits in a hollow in the skull (the fossa). In front of the hollow is a smooth bump (the articular eminence). Between the two bones is a small, tough cushion called the disc, shaped like a red blood cell: thick at the back and front, thin in the middle. Elastic tissue behind the disc (the retrodiscal tissue) pulls it back, and a small muscle in front (the lateral pterygoid) pulls the jaw and disc forward. When you open your mouth a little, the jaw ball only turns. When you open wide, it also slides forward and down onto the bump, with the thin middle of the disc always between the two bones.',
    feel: 'Nothing: smooth, quiet opening to about 40 to 55 mm between the front teeth (about three of your own fingers stacked).',
    why: '',
    help: '',
    soon: '',
    doctor: null,
  },
  {
    id: 'muscle', label: 'Muscle pain (myofascial pain)', short: 'Muscle pain',
    lead: 'The most common jaw pain. The chewing muscles are sore and tight; the joint itself is healthy.',
    what: 'The chewing muscles on the side of the face (masseter) and at the temple (temporalis) are overworked and sore, often with tender knots (trigger points). Pain can spread from a knot to the ear, the temple, the teeth or behind the eye, so it can feel like earache, toothache or headache.',
    feel: 'A dull ache in the cheek, the temple or in front of the ear, worse when chewing, talking a lot or on waking. The jaw can feel tired or stiff. Opening may be a little limited by pain, but it opens further if gently helped.',
    why: 'Clenching or grinding (day or night), chewing gum, holding the jaw tense, stress, poor sleep, long hours with the head forward at a screen, and sometimes widespread pain conditions.',
    help: 'Most people get better with simple care: reassurance and learning how the jaw works; soft food for a while; warmth and gentle massage; noticing and stopping clenching ("lips together, teeth apart, tongue resting on the roof of the mouth"); guided jaw exercises and stretches; posture exercises; and help with stress and sleep (cognitive behavioural therapy works well for long-lasting pain). A physiotherapist can loosen the trigger points. Short courses of anti-inflammatory tablets may help. Your clinician will say what applies to you.',
    soon: 'See a doctor soon if the pain is new and you are over 50 with headache, scalp tenderness or jaw pain that comes on while chewing and eases with rest (this can be inflamed arteries, giant cell arteritis), or if there is swelling, fever, numbness or a lump.',
    doctor: { dc: 'Myalgia (local myalgia / myofascial pain / myofascial pain with referral)', icd: 'M79.11 (myalgia of mastication muscle)' },
  },
  {
    id: 'arthralgia', label: 'Sore joint (arthralgia)', short: 'Sore joint',
    lead: 'The joint lining is irritated and inflamed, so the joint itself hurts when it moves.',
    what: 'The lining and capsule around the jaw joint are irritated (capsulitis, synovitis) after a strain, a blow, a long dental appointment with the mouth held wide, or with a disc problem or wear. The pain is in the joint just in front of the ear, not in the muscles.',
    feel: 'Pain just in front of the ear, made worse by opening wide, chewing hard food or pressing on the joint. Sometimes a feeling that the back teeth on that side do not meet properly when the joint is swollen.',
    why: 'Overstretching (yawning, dental work), a knock to the chin, clenching, disc displacement, wear (osteoarthritis), and rarely inflammatory arthritis such as rheumatoid arthritis.',
    help: 'Rest the joint: soft food, small bites, no gum, avoid opening very wide; cold then warmth; anti-inflammatory tablets for a short time if suitable; gentle exercises once the pain settles. Your clinician will say what applies to you.',
    soon: 'See a doctor soon if the joint is red, hot and swollen with fever (infection), after a hard blow to the chin (a broken jaw can hide here), or if the bite suddenly changes.',
    doctor: { dc: 'Arthralgia', icd: 'M26.62- (arthralgia of TMJ: 1 right, 2 left, 3 both)' },
  },
  {
    id: 'click', label: 'Clicking jaw (disc slipped, pops back)', short: 'Clicking',
    lead: 'The disc has slipped forward. On opening, the jaw ball jumps back under it with a click; on closing, the disc slips forward again with a softer click.',
    what: 'The disc sits in front of the jaw ball when the mouth is closed, because the elastic tissue behind it has stretched. As the mouth opens, the jaw ball slides forward, catches up with the back of the disc and jumps under it: the click. From then on the joint works normally. Just before the teeth meet again, the disc slips forward off the ball once more: a second, softer click (a reciprocal click). The jaw often swings toward the clicking side and then back to the middle as it opens.',
    feel: 'A click or pop in front of the ear, often painless. Some people have short spells when the jaw catches and will not open fully until it is wiggled (intermittent locking).',
    why: 'Very common: many people have a jaw click at some time. Clenching or grinding, a wide yawn, a blow to the chin, loose (hypermobile) joints. A painless click that is not getting worse usually needs no treatment.',
    help: 'If it does not hurt or catch, usually nothing; avoid opening very wide and chewing gum. If it hurts or catches: the same simple care as for muscle pain, and guided jaw exercises. Your clinician will say what applies to you. Surgery for a click alone is not advised.',
    soon: 'See a doctor or dentist if the jaw catches or locks, or the click becomes painful.',
    doctor: { dc: 'Disc displacement with reduction (+/- intermittent locking)', icd: 'M26.63- (articular disc disorder of TMJ)' },
  },
  {
    id: 'lock', label: 'Locked jaw, cannot open fully (disc stuck)', short: 'Locked',
    lead: 'The disc has slipped forward and stays there. The jaw ball cannot slide past it, so the mouth only opens part way (a closed lock).',
    what: 'The disc sits in front of the jaw ball and no longer pops back. When the mouth opens, the jaw ball pushes into the bunched-up disc and cannot slide forward onto the bump. On that side the joint can only turn, not slide, so the mouth opens to about 25 to 35 mm, and the chin swings toward the locked side. The clicking often stops when the lock starts.',
    feel: 'A sudden or gradual inability to open the mouth fully, often after months of clicking; the click stops. Pain in front of the ear on that side, especially when trying to open wide. Biting into a sandwich or apple becomes hard.',
    why: 'Usually follows a clicking jaw (disc displacement with reduction). Over weeks to months many locked jaws loosen by themselves as the tissue behind the disc stretches and the opening slowly improves (it then becomes a disc displacement without limited opening).',
    help: 'Most improve without surgery: pain relief, a guided exercise programme to stretch the opening, and physiotherapy (joint mobilisation). If a recent lock does not ease, a specialist may try a manoeuvre to free the disc or wash out the joint with a needle (arthrocentesis); a large guideline for long-lasting TMD pain suggests most people try exercises first. Open surgery is rarely needed. Your clinician will say what applies to you.',
    soon: 'See a dentist, doctor or oral surgeon soon (within days) if your jaw suddenly locks part-open; earlier treatment is easier.',
    doctor: { dc: 'Disc displacement without reduction, with limited opening (assisted opening < 40 mm incl. vertical incisal overlap)', icd: 'M26.63- (articular disc disorder of TMJ)' },
  },
  {
    id: 'worn', label: 'Worn jaw joint (osteoarthritis)', short: 'Worn',
    lead: 'The joint surfaces and disc are worn: the top of the jaw ball flattens, a bony spur grows at its front, and the thin disc can tear through.',
    what: 'Over years, or after a long-standing disc problem, the smooth covering of the jaw ball and the bump wears. The top of the ball flattens and a lip of new bone (an osteophyte, spur) grows at its front edge. The disc thins and can develop a hole (perforation), so bone grinds on bone. On a scan (CT or cone-beam CT) this is called degenerative joint disease.',
    feel: 'Grating or crunching when the jaw moves (crepitus), stiffness, and an ache in front of the ear that comes and goes over months. Many people with wear on a scan have little or no pain. In the young, a similar picture can come from inflammatory arthritis.',
    why: 'Age, long-standing disc displacement, heavy clenching or grinding, an old injury, and inflammatory arthritis (rheumatoid arthritis, psoriatic arthritis, juvenile arthritis in children).',
    help: 'Usually settles over months to a few years ("burns out"). Simple care: soft food during flares, warmth, guided exercises, short courses of anti-inflammatory tablets if suitable. Injections or a joint wash-out are sometimes used for flares; joint replacement is kept for rare, severe cases. Your clinician will say what applies to you.',
    soon: 'See a doctor if the bite changes (the front teeth stop meeting: an open bite), if several joints are swollen, or for a child with jaw pain or a jaw that grows unevenly.',
    doctor: { dc: 'Degenerative joint disease (crepitus; imaging to confirm)', icd: 'M26.64- (arthritis of TMJ) ?' },
  },
  {
    id: 'stuck', label: 'Jaw stuck open (dislocation)', short: 'Stuck open',
    lead: 'The jaw ball slides too far, over the bump and in front of it, and the muscles hold it there: the mouth is stuck wide open (an open lock).',
    what: 'In a very wide yawn, a big bite, a dental visit or a blow, the jaw ball slides past the top of the bump onto its front slope. The chewing muscles tighten and hold it there, so it cannot slide back: the mouth is stuck open and the chin sticks forward. If the person can wiggle it back themselves it is called subluxation; if a clinician has to put it back it is a dislocation. Usually both sides go together.',
    feel: 'The mouth suddenly will not close; difficulty speaking and swallowing, drooling, pain and muscle spasm in front of the ears.',
    why: 'Very wide yawning or laughing, long dental procedures, a seizure, loose (hypermobile) joints, a shallow or steep bump, some medicines that cause muscle spasm.',
    help: 'Do not force it. A clinician puts it back by pressing down on the back teeth (thumbs protected) to free the jaw ball below the bump, then guiding it back; sometimes after a muscle relaxant or sedation. Afterwards: soft food, and support the chin when yawning for a few weeks. Repeated dislocations can be treated with exercises, injections or an operation. Your clinician will say what applies to you.',
    soon: 'Go to an emergency department or urgent care now if your jaw is stuck open; it is easier to put back early.',
    doctor: { dc: 'Subluxation (self-reducing) / luxation (needs reduction)', icd: 'S03.0- (dislocation of jaw: 1 right, 2 left, 3 both); recurrent: M26.69 ?' },
  },
  {
    id: 'grind', label: 'Teeth grinding and clenching (bruxism)', short: 'Grinding',
    lead: 'Clenching or grinding the teeth, often at night, overloads the chewing muscles, wears the teeth and can strain the jaw joints.',
    what: 'In sleep (sleep bruxism) or during the day while concentrating or stressed (awake bruxism), the teeth are pressed together hard or rubbed side to side. The chewing muscles do far more work than in chewing food and can become sore and enlarged. The biting edges of the teeth wear flat, and fillings or teeth can crack. Bruxism itself is a behaviour, not a disease, and it does not always cause pain.',
    feel: 'Jaw muscle ache or tiredness and headache at the temples on waking, sensitive or worn teeth, a bed partner hearing grinding at night, sometimes bulky cheek muscles.',
    why: 'Stress and anxiety, poor sleep and sleep apnoea, caffeine, alcohol, smoking, some medicines (for example some antidepressants), and inherited tendency.',
    help: 'Become aware of daytime clenching ("lips together, teeth apart"); reduce caffeine and alcohol late in the day; manage stress and sleep; a dentist may make a night guard (a hard plastic splint over the teeth) to protect the teeth from wear. The guard protects the teeth; on its own it is not a strong treatment for long-lasting jaw pain. Check for sleep apnoea if you snore loudly or feel sleepy by day. Your clinician will say what applies to you.',
    soon: 'See a dentist if teeth chip, crack or become sensitive; see a doctor if you snore loudly, stop breathing in sleep or feel very sleepy by day.',
    doctor: { dc: 'Bruxism (sleep / awake; DC/TMD Axis II behaviour, not an Axis I diagnosis)', icd: 'G47.63 (sleep bruxism); F45.8 (awake bruxism) ?' },
  },
];
export const BY_ID = Object.fromEntries(CONDITIONS.map((c) => [c.id, c]));
