// Prevention page content (prevent.html, v0.60.0-preview). ALL CONTENT IS A PREVIEW FOR DOCTOR AND PHYSIOTHERAPIST REVIEW.
// No three.js here. Each topic: who is at risk, what happens in the body (the physiology), what lowers the risk, a headline
// number from a trial or review (rounded, with its source), common myths, home exercises (ids from EXERCISES in recovery.js),
// 3D views (quick-pick keys from COMMON in catalog.js, or a page link) and, where it helps, a preset for the load simulator.

// ---------- load simulator: tissues and plans (illustrative, not measured) ----------
// r: how fast capacity rises toward the load it is given (per week), d: how fast it falls when under-loaded,
// lag: weeks of "remodelling dip" after a sharp rise (bone is taken away before new bone is laid down),
// over: how much an overload week knocks capacity down (micro-damage).
export const TISSUES = {
  muscle: { name: 'Muscle', r: 0.35, d: 0.12, lag: 0, over: 0.15, speed: 'weeks',
    say: 'Muscle adapts fastest: it gets stronger within a few weeks of regular loading, and also loses strength within weeks of rest (faster in older people and in bed rest).' },
  tendon: { name: 'Tendon', r: 0.15, d: 0.05, lag: 0, over: 0.2, speed: 'months',
    say: 'Tendon adapts slowly: its collagen is renewed over months, so it gets stiffer and stronger far more slowly than the muscle that pulls on it. A muscle that has got strong quickly can overload a tendon that has not caught up (tendinopathy).' },
  bone: { name: 'Bone', r: 0.13, d: 0.05, lag: 3, over: 0.2, speed: 'months',
    say: 'Bone is rebuilt in cycles of about 3 to 4 months. After a sudden jump in impact (running, marching, jumping), bone is first taken away to be renewed, so for a few weeks it is weaker before it is stronger. Too much in that window gives a stress fracture.' },
  cartilage: { name: 'Joint cartilage', r: 0.1, d: 0.03, lag: 0, over: 0.2, speed: 'many months',
    say: 'Joint cartilage has no blood supply and renews very slowly. It is fed by movement and needs regular, moderate loading; it copes badly with sudden heavy loads, twisting injuries and extra body weight.' },
};
export const PLANS = {
  steady: { name: 'Steady build', say: 'Load goes up a little each week, with an easier week every fourth week. Capacity keeps up, so the load stays in the safe zone.' },
  jump: { name: 'Sudden jump', say: 'Weeks of the usual load, then a big jump (a new training plan, pre-season, a new job on your feet). The load is suddenly above what the tissue can take, most of all for slow tissues.' },
  comeback: { name: 'Back too fast after a break', say: 'A break of several weeks (illness, holiday, injury) lowers capacity. Going straight back to the old load puts it well above what the tissue can now take.' },
  inactive: { name: 'Little activity, then one big day', say: 'Very little loading lets capacity fall slowly. Then one big effort (moving house, a charity run) is far above what the tissue is used to.' },
};
const W = 16;
export const WEEKS = W;
export function planLoads(plan) {
  const L = [];
  for (let w = 0; w < W; w++) {
    if (plan === 'steady') L.push(+(0.85 * Math.pow(1.04, w - Math.floor(w / 4)) * (w % 4 === 3 ? 0.85 : 1)).toFixed(3));
    else if (plan === 'jump') L.push(w < 5 ? 0.85 : 1.4);
    else if (plan === 'comeback') L.push(w < 4 ? 0.9 : w < 10 ? 0.15 : 0.95);
    else L.push(w === 12 ? 1.0 : 0.3);
  }
  return L;
}
// one tissue's capacity week by week for a load list. sleep: false = poor sleep and recovery (slower gains, lower capacity)
export function simulate(tissue, loads, { sleep = true } = {}) {
  const t = TISSUES[tissue]; const cap = []; let C = 1, dip = 0, dmg = 0;
  for (let w = 0; w < loads.length; w++) {
    const L = loads[w];
    // the tissue as it is this week: remodelling dip, recent micro-damage and the cost of poor recovery
    const eff = C * (1 - dip) * (1 - dmg) * (sleep ? 1 : 0.92);
    cap.push(+eff.toFixed(3));
    const ratio = L / Math.max(eff, 0.05);
    // a sharp rise in load starts a remodelling dip in bone; it fades over the next weeks
    const prev = w ? loads[w - 1] : L;
    if (t.lag && L > prev * 1.25) dip = Math.min(0.2, dip + 0.1 * Math.min(1, (L / prev - 1) / 0.5));
    else dip = t.lag ? Math.max(0, dip - 0.2 / t.lag) : 0;
    // micro-damage from an overload week, repaired over the following weeks
    dmg = Math.max(0, dmg * 0.6 + (ratio > 1.3 ? t.over * Math.min(1, (ratio - 1.3) / 0.4) : 0));
    // capacity moves toward a little above the load it is given: up at the tissue's build rate (slower with poor sleep),
    // down at its detraining rate
    const target = Math.max(0.35, L * 1.18);
    C += (target > C ? t.r * (sleep ? 1 : 0.55) : t.d) * (target - C);
  }
  return cap;
}
export const zoneOf = (ratio) => (ratio < 0.7 ? 'low' : ratio <= 1.1 ? 'ok' : ratio <= 1.3 ? 'warn' : 'high');
export const ZONES = {
  low: { name: 'Too little', say: 'Less load than the tissue is used to: it slowly gets weaker.' },
  ok: { name: 'Safe zone', say: 'About as much as the tissue can take, or a little more: it adapts and gets stronger.' },
  warn: { name: 'Caution', say: 'More than the tissue is ready for: it can adapt if the next weeks are easier, but soreness is a warning.' },
  high: { name: 'High risk', say: 'Far more than the tissue can take: micro-damage builds faster than repair. This is when overuse injuries start.' },
};

// ---------- rules for every tissue ----------
export const RULES = [
  { t: 'Build up gradually', s: 'Add load a little at a time and avoid sudden jumps. After a break, start lower than before and build back up over weeks.' },
  { t: 'Get strong, not just fit', s: 'Strength work for the main muscle groups at least twice a week protects muscles, tendons, joints and bones.' },
  { t: 'Warm up with movement', s: 'A 10 to 20 minute warm-up with running, balance, strength and landing drills prevents more injuries than standing stretches alone.' },
  { t: 'Recover', s: 'Tissues get stronger in the rest between sessions. Sleep, enough food (including protein, calcium and vitamin D) and easier days matter.' },
  { t: 'Listen to warning signs', s: 'Pain that lasts into the next morning, or gets worse week by week, means the load is ahead of the tissue. Ease off early, before it becomes an injury.' },
];

// ---------- topics ----------
// groups: sport, work, older, bone, kids
export const GROUPS = { sport: 'Sport', work: 'Work and desk', older: 'Older age', bone: 'Bones', kids: 'Children and teens' };
export const TOPICS = [
  { key: 'acl', groups: ['sport', 'kids'], title: 'ACL tear', short: 'Knee ligament',
    who: 'Football, basketball, netball, handball, skiing; girls and women have a 2 to 8 times higher risk than boys and men in the same sport.',
    body: 'Most ACL tears happen without contact, when landing from a jump, stopping suddenly or cutting to change direction. The knee is almost straight and it falls inward (valgus) while the foot is planted, which twists and stretches the ACL beyond what it can hold. Weak hip and hamstring muscles and a stiff, upright landing let this happen.',
    do: ['A neuromuscular warm-up (such as FIFA 11+) for 15 to 20 minutes, 2 to 3 times a week, all season: running drills, balance, strength (hamstrings, hips, core) and landing practice.',
      'Learn to land softly with bent hips and knees, knees over the toes, not falling inward.',
      'Start in the early teens, before the age when the risk rises, and keep it going.'],
    num: { v: 'About 50%', t: 'fewer ACL injuries with prevention programmes (more in female athletes)', src: 'Webster and Hewett 2018, meta-analysis of meta-analyses (J Orthop Res)' },
    myth: ['A knee brace does not prevent a first ACL tear in a healthy knee.'],
    ex: ['landing', 'single-leg-squat', 'nordic', 'balance', 'clam', 'lunge'], see: ['acl-tear', 'acl-reconstruction'], align: true },
  { key: 'hamstring', groups: ['sport'], title: 'Hamstring strain', short: 'Back of the thigh',
    who: 'Sprinting sports: football, rugby, athletics. A previous hamstring strain is the biggest risk.',
    body: 'In the last part of each running stride the hamstrings work hard while they are being stretched, to slow the lower leg before the foot lands. If they are weak in this lengthening (eccentric) work, or tired late in a game, fibres near the junction of muscle and tendon tear.',
    do: ['Nordic hamstring lowers once or twice a week, all season, after a few weeks of build-up.', 'Regular top-speed sprinting in training, so the muscle is used to it.', 'A full return to sprinting before going back to matches after a strain.'],
    num: { v: 'About 50%', t: 'fewer hamstring injuries when Nordic lowers are part of training', src: 'van Dyk et al. 2019, meta-analysis (Br J Sports Med)' },
    myth: ['Static stretching before sport has not been shown to prevent hamstring strains.'],
    ex: ['nordic', 'bridge', 'ham-curl'], see: ['hamstring-strain'] },
  { key: 'groin', groups: ['sport'], title: 'Groin strain', short: 'Inner thigh',
    who: 'Football, ice hockey, any sport with kicking, cutting and side-to-side moves.',
    body: 'The adductor muscles on the inner thigh pull the leg in and brake it when it swings out. When they are weak compared with the outer hip muscles, kicking and quick changes of direction strain them where the tendon meets the pubic bone.',
    do: ['Copenhagen side planks 2 to 3 times a week (built up over 6 to 8 weeks), then once a week to keep the gain.', 'Build kicking and change-of-direction work up gradually in pre-season.'],
    num: { v: '41%', t: 'fewer groin problems in male footballers doing the Copenhagen exercise', src: 'Harøy et al. 2019, randomised trial (Br J Sports Med)' },
    ex: ['copenhagen', 'side-step', 'bridge'], see: [{ label: 'Inner thigh muscles in 3D', url: 'leg.html', q: { find: 'adductor_longus' } }] },
  { key: 'ankle', groups: ['sport'], title: 'Ankle sprain', short: 'Rolled ankle',
    who: 'Court and field sports, running on uneven ground. A previous sprain is the biggest risk: the ankle often stays wobbly.',
    body: 'The foot rolls inward and the outer ligaments (ATFL first) are stretched or torn. A sprain also damages the nerve sensors in the ligaments that tell the brain where the foot is, so balance and reaction time drop. Without retraining, the ankle rolls again easily.',
    do: ['Balance training (on one leg, then on a cushion, then with catching or hopping) 3 times a week, for at least 3 months after a sprain.', 'A lace-up brace or tape for sport in the first year after a sprain.', 'Strengthen the muscles that turn the foot out (peroneals) and the calf.'],
    num: { v: 'About 1/3', t: 'fewer ankle sprains with balance training; bracing or taping lowers repeat sprains further', src: 'Hübscher et al. 2010, review (Med Sci Sports Exerc); Doherty et al. 2017 (Br J Sports Med)' },
    ex: ['balance', 'band-ankle', 'calf-raise', 'landing'], see: ['ankle-sprain', 'high-ankle-sprain'] },
  { key: 'tendon', groups: ['sport', 'work'], title: 'Achilles and kneecap tendon pain', short: 'Tendinopathy',
    who: 'Runners, jumping sports, people who start a new sport or a job on their feet, and people over 35.',
    body: 'Tendons adapt to load much more slowly than muscles. When training jumps quickly (more distance, more jumping, hills, faster pace), the tendon cells react, the tendon thickens and hurts, and its collagen becomes disorganised. Complete rest does not fix it: the tendon needs slow, heavy loading to remodel.',
    do: ['Increase running distance, speed or jumping slowly, one thing at a time.', 'Calf and thigh strength work (slow heavy calf raises, slow squats) all year round.', 'Treat early pain that lasts into the next morning as a sign to cut back, not to stop completely.'],
    num: { v: 'Months', t: 'is how long a tendon takes to adapt to a new load, compared with weeks for muscle', src: 'Magnusson and Kjaer 2019, review (J Physiol)' },
    ex: ['calf-raise', 'heel-drop', 'decline-squat', 'iso-quad', 'wall-sit'], see: ['achilles-tendinopathy', 'jumpers-knee', 'plantar-fasciitis'], sim: { tissue: 'tendon', plan: 'jump' } },
  { key: 'stress', groups: ['sport', 'bone'], title: 'Stress fractures', short: 'Overuse bone break',
    who: 'Runners, military recruits, dancers; women and girls who do not eat enough for their training (periods that stop are a warning sign).',
    body: 'Every step bends bone very slightly. Bone renews itself by first taking old bone away and then laying new bone down, which takes 3 to 4 months. A sudden rise in impact starts this renewal, so for a few weeks the bone is weaker. If the load keeps rising, tiny cracks join up into a stress fracture. Low energy intake lowers hormones that keep bone strong.',
    do: ['Increase running or marching slowly, with easier weeks.', 'Eat enough for the training, with calcium and vitamin D.', 'See a doctor about periods that stop or become irregular with training (relative energy deficiency in sport, RED-S).', 'Bone pain that is in one spot and gets worse with impact should be checked early.'],
    num: { v: 'About 20%', t: 'fewer stress fractures in female recruits given calcium and vitamin D', src: 'Lappe et al. 2008, randomised trial (J Bone Miner Res)' },
    ex: ['calf-raise', 'walk', 'jumps-bone'], see: ['metatarsal-stress-fracture', 'jones-fracture'], sim: { tissue: 'bone', plan: 'jump' } },
  { key: 'osteoporosis', groups: ['bone', 'older'], title: 'Thin bones (osteoporosis)', short: 'Bone health',
    who: 'Women after menopause, men and women over 65, people on long-term steroids, smokers, heavy drinkers, people with low body weight or a parent who broke a hip.',
    body: 'Bone mass peaks around age 30, then slowly falls; after menopause the fall speeds up for some years. Bone senses strain: impact and heavy muscle pulls signal bone cells to build, while bed rest and inactivity signal them to remove bone. Thin, porous bone breaks from a simple fall (wrist, hip, spine).',
    do: ['Weight-bearing exercise most days and progressive strength training 2 to 3 times a week, supervised at first if bones are already thin.', 'Enough calcium (mostly from food), vitamin D and protein.', 'Stop smoking and keep alcohol low.', 'Ask about a bone density scan and medicines if you have had a fracture from a simple fall.'],
    num: { v: '8 months', t: 'of supervised heavy strength and impact training raised spine and hip bone density in women with low bone mass, without injuries', src: 'Watson et al. 2018, LIFTMOR trial (J Bone Miner Res)' },
    ex: ['sit-to-stand', 'calf-raise', 'jumps-bone', 'bridge', 'walk'], see: ['compression-fracture', 'hip-fracture', 'distal-radius-fracture'], bone: true, sim: { tissue: 'bone', plan: 'inactive' } },
  { key: 'falls', groups: ['older'], title: 'Falls and hip fractures', short: 'Balance in older age',
    who: 'People over 65, most of all with weak legs, poor balance, several medicines, poor eyesight or a fall in the past year.',
    body: 'With age, leg muscle power, reaction time and balance fall, so a trip turns into a fall. When bones are also thin, a fall onto the side breaks the hip, and a fall onto the hand breaks the wrist. Balance and leg strength can be trained at any age.',
    do: ['Balance and leg strength exercises 3 times a week (programmes such as Otago or tai chi), kept up long term.', 'Review medicines that cause dizziness or sleepiness; check eyes and feet.', 'Make the home safer: lights, rails, no loose rugs.'],
    num: { v: '23%', t: 'fewer falls in older people who exercise (34% with balance plus strength)', src: 'Sherrington et al. 2019, Cochrane review' },
    ex: ['sit-to-stand', 'balance', 'tandem-walk', 'side-step', 'calf-raise', 'walk'], see: ['hip-fracture', 'distal-radius-fracture'] },
  { key: 'knee-oa', groups: ['older', 'sport'], title: 'Knee arthritis', short: 'Wear of the joint',
    who: 'People over 50, people with extra body weight, and anyone who has had a knee injury (ACL or meniscus tear) or knee surgery.',
    body: 'Cartilage is fed by movement and needs moderate load. Extra body weight multiplies the force on the knee with every step, and a past injury changes how the joint moves. Strong thigh muscles absorb shock and spread the load.',
    do: ['Thigh and hip strength exercises 2 to 3 times a week.', 'Stay active with low-impact exercise: walking, cycling, swimming.', 'Losing even a little extra weight takes a lot of force off the knee.', 'Prevent the knee injuries that lead to arthritis (see ACL tear).'],
    num: { v: '1 kg = 4 kg', t: 'each kilogram of weight lost takes about 4 kg of force off the knee with every step', src: 'Messier et al. 2005 (Arthritis Rheum)' },
    ex: ['sit-to-stand', 'mini-squat', 'step-up', 'bike', 'walk'], see: ['knee-arthritis-early', 'knee-arthritis'], sim: { tissue: 'cartilage', plan: 'steady' } },
  { key: 'back', groups: ['work', 'sport'], title: 'Low back pain', short: 'Back',
    who: 'Almost everyone at some point; more often with heavy or repeated lifting, long sitting, low fitness and a past episode.',
    body: 'Discs and joints of the spine are fed and kept strong by movement. Sudden heavy loads in a bent and twisted position strain the disc wall and muscles, and long hours in one position stiffen the back. Strong, enduring back and hip muscles share the load.',
    do: ['Regular exercise: strength and endurance for the back, core and hips, plus general fitness.', 'Lift close to the body, bend hips and knees, do not twist under load; move between positions.', 'Stay active during an episode as far as pain allows.'],
    num: { v: 'About 35%', t: 'lower risk of a new episode of back pain within a year with exercise (more with exercise plus education)', src: 'Steffens et al. 2016, meta-analysis (JAMA Intern Med)' },
    myth: ['Back belts, shoe insoles and education alone did not prevent back pain in trials.'],
    ex: ['bird-dog', 'side-plank', 'bridge', 'cat-camel', 'walk'], see: ['herniated-disc-l4-l5', 'low-back-strain'], link: { label: 'Back pain and sciatica: cause and effect', url: 'back-move.html' } },
  { key: 'shoulder', groups: ['sport'], title: 'Thrower’s shoulder and elbow', short: 'Overhead sport',
    who: 'Throwing, racket, swimming and volleyball players; young baseball pitchers.',
    body: 'Throwing whips the arm round at very high speed. The rotator cuff and the muscles round the shoulder blade must brake the arm after release. When they are weak or tired, or the throwing load jumps, the cuff tendons, labrum and the inner elbow ligament (UCL) are overloaded.',
    do: ['A shoulder warm-up with rotation strength, shoulder-blade control and stretching 3 times a week.', 'Count and limit throws or pitches, with rest days; no throwing through pain.', 'In young pitchers: follow age-based pitch counts and avoid pitching for more than one team at a time.'],
    num: { v: '28%', t: 'fewer shoulder problems in elite handball players doing a 10-minute shoulder warm-up', src: 'Andersson et al. 2017, randomised trial (Br J Sports Med)' },
    ex: ['band-er-90', 'band-row', 'scap-squeeze', 'cross-stretch', 'wall-pushup'], see: ['cuff-tendinopathy', 'labral-tear', 'elbow-ucl-tear'] },
  { key: 'kneecap', groups: ['sport'], title: 'Kneecap pain (runner’s knee)', short: 'Front of the knee',
    who: 'Runners, teenagers, people who squat, kneel or climb stairs a lot.',
    body: 'When the hip and thigh muscles are weak, the thigh turns in and the kneecap can be pulled toward the outside of its groove, pressing on a smaller patch of cartilage. Sudden increases in running or stairs overload the joint behind the kneecap.',
    do: ['Hip and thigh strengthening 2 to 3 times a week.', 'Build running distance and hills up slowly.'],
    num: { v: 'Hip + thigh', t: 'strengthening together works better than thigh exercises alone for kneecap pain', src: 'Crossley et al. 2016, consensus statement (Br J Sports Med)' },
    ex: ['clam', 'hip-abd-stand', 'wall-sit', 'mini-squat', 'single-leg-squat'], see: ['chondromalacia-patella'], link: { label: 'Bend the knee: how the kneecap rubs', url: 'knee-move.html' } },
  { key: 'desk', groups: ['work'], title: 'Neck, shoulder and wrist at a desk', short: 'Desk work',
    who: 'People who sit at a computer or look down at a phone for hours.',
    body: 'Holding one position for a long time lets muscles tire and joints stiffen; no single posture is perfect. Bending the wrist back while typing and pressing it on a hard edge raises the pressure in the carpal tunnel. Looking down for long periods loads the back of the neck.',
    do: ['Change position often: the best posture is the next one.', 'Screen top at eye level, about an arm’s length away; elbows by the side, wrists straight.', 'A movement break every 30 to 45 minutes, and regular neck and shoulder strength exercises.'],
    num: { v: 'Small', t: 'but real benefit from workplace neck and shoulder strength training; desk set-up alone has weak evidence', src: 'Chen et al. 2018, review (J Occup Rehabil); Cochrane reviews of workstation changes' },
    ex: ['desk-break', 'chin-tuck', 'scap-squeeze', 'band-row', 'tendon-glide'], see: ['carpal-tunnel', 'neck-arthritis', 'tennis-elbow'] },
  { key: 'kids', groups: ['kids', 'sport'], title: 'Young athletes and growing bones', short: 'Children and teens',
    who: 'Children and teens who play one sport most of the year, train many hours a week, or are in a growth spurt.',
    body: 'During a growth spurt the bones lengthen first and the muscles and tendons catch up later, so they pull hard on the growth plates where they attach (Osgood-Schlatter at the knee, Sever at the heel). Growth plates are weaker than the ligaments next to them, so a child breaks through a growth plate where an adult would sprain.',
    do: ['Play more than one sport; at least 1 to 2 days off a week and some months off a year from the main sport.', 'Keep weekly hours of organised sport no more than the child’s age in years.', 'Neuromuscular warm-ups (as for ACL) from early teens.', 'Pain at a growth plate or that makes the child limp should be checked.'],
    num: { v: 'Hours ≤ age', t: 'children training more hours a week than their age in years had more serious overuse injuries', src: 'Jayanthi et al. 2015 (Am J Sports Med)' },
    ex: ['landing', 'balance', 'bridge', 'calf-stretch'], see: ['child-knee-growth-plate', 'scfe', 'child-supracondylar'] },
];
// the prevention topic for a common-injury quick pick (recovery dialog and search link here)
export const preventFor = (key) => (key ? TOPICS.find((t) => t.see.includes(key)) : null) || null;
export const SOURCES_NOTE = 'Numbers are rounded from the trials and reviews named, for explanation. Preview content waiting for review by a sports physician and a physiotherapist.';
