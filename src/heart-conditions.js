// Text for the Heart page (heart.html): the stages of each condition, what to say to a patient, the numbers for
// clinicians, and how other organs and conditions affect the heart. Plain language first; everything here waits for
// review by a cardiologist (see README, "Heart").

// ---------- blocked heart artery: coronary artery disease to heart attack ----------
// slider 0..99.9, 20 per stage
export const CAD = [
  {
    name: 'Healthy artery',
    say: 'The heart muscle gets its own blood through the coronary arteries, which run over the outside of the heart. A healthy artery has a smooth inner lining and blood flows freely.',
    inside: 'Smooth, thin lining; wide open.',
    narrow: [0, 0],
    feel: 'No symptoms.',
  },
  {
    name: 'Early plaque',
    say: 'Fat (LDL cholesterol) slips under the lining and white cells gather to clear it: a fatty streak, then a small plaque. At first the artery wall grows outward, so the channel stays open. This can start in the teens or twenties.',
    inside: 'Fatty streak, then a small plaque in the wall; the opening stays wide (the wall bulges outward).',
    narrow: [0, 30],
    feel: 'No symptoms. Found only on scans (for example a calcium score or CT coronary angiogram).',
  },
  {
    name: 'Narrowing',
    say: 'The plaque grows into the channel, but blood still flows well, even with effort, until the narrowing is about two thirds or more. Many people have no symptoms at this stage. Plaques like this, not only the tightest ones, are the ones that most often crack and cause heart attacks, which is why medicines that calm plaque matter.',
    inside: 'A plaque with a soft fatty core under a fibrous cap, narrowing the channel by about 40 to 70 percent of its width.',
    narrow: [40, 70],
    feel: 'Often none. Towards the end of this range, chest tightness or breathlessness with effort that eases with rest within minutes (stable angina). Some people (often women, older people and people with diabetes) feel tiredness, breathlessness or discomfort in the jaw, arm, back or stomach instead.',
  },
  {
    name: 'Severe narrowing',
    say: 'Most of the channel is blocked (70 percent of its width or more). Chest tightness with effort (stable angina) is now usual, and comes with less effort as it tightens, or the heart muscle beyond may be short of blood even at rest. Small side vessels (collaterals) can grow round it but rarely make up for it fully.',
    inside: 'A large plaque, often with calcium, narrowing the channel by 70 to 95 percent of its width.',
    narrow: [70, 95],
    feel: 'Angina with less effort. Chest pain that is new, worse or comes at rest needs urgent help (unstable angina).',
  },
  {
    name: 'Clot: heart attack',
    say: 'The cap over a plaque cracks and a blood clot forms on it within minutes, blocking the artery. The heart muscle it feeds starts to die, from the inside layer outward, over a few hours. Opening the artery quickly saves muscle: time is muscle.',
    inside: 'The fibrous cap has torn; a red clot fills the channel.',
    narrow: [100, 100],
    feel: 'Crushing, heavy or tight chest pain lasting more than a few minutes, often with sweating, sickness, breathlessness or pain in the arm, jaw or back. Call an ambulance (emergency number) straight away.',
  },
];
// across the heart-attack stage: how the muscle changes with time after the artery closes
export const MI_TIME = [
  { upTo: 0.25, when: 'First 20 to 30 minutes', what: 'The muscle is starved of oxygen and stops squeezing, but it can still fully recover if blood flow returns now.' },
  { upTo: 0.6, when: 'About 1 to 3 hours', what: 'Muscle is dying from the inner layer outward. Opening the artery now still saves the outer layers.' },
  { upTo: 0.85, when: 'About 3 to 6 hours', what: 'Most of the wall thickness in this area has died. Opening the artery still helps, but saves less.' },
  { upTo: 1.01, when: 'Weeks later', what: 'The dead muscle is replaced by a firm scar that does not squeeze. A large scar can weaken the pump (heart failure) or cause rhythm problems.' },
];
export const ARTERIES = {
  lad: { label: 'LAD', long: 'Left anterior descending artery (LAD)', feeds: 'the front of the left ventricle and the front two thirds of the wall between the ventricles (septum). It feeds the largest area, so a blockage near its start is very serious.' },
  lcx: { label: 'Circumflex', long: 'Circumflex artery', feeds: 'the side and back of the left ventricle and the left atrium.' },
  rca: { label: 'Right coronary', long: 'Right coronary artery (RCA)', feeds: 'the right ventricle, the bottom of the left ventricle and, in most people, the heart\'s own pacemaker cells, so blockages here can slow the heartbeat.' },
  lm: { label: 'Left main', long: 'Left main coronary artery', feeds: 'both the LAD and the circumflex: about three quarters of the left ventricle. A blockage here is life-threatening.' },
};
export const SITES = { prox: 'Near its start', mid: 'Middle', dist: 'Far end' };
export const CAD_TREAT = {
  none: { label: 'No treatment', say: '' },
  meds: { label: 'Medicines', say: 'Medicines do not remove the plaque but make it calmer and less likely to crack, and ease the heart\'s work: a statin (lowers LDL cholesterol), aspirin or another blood thinner, and medicines for angina (beta-blocker, nitrate spray). Stopping smoking, exercise and blood pressure and diabetes control matter as much.' },
  stent: { label: 'Stent', say: 'Through a thin tube from the wrist or groin, a balloon is blown up inside the narrowed part and a small metal mesh tube (stent) is left to hold it open (angioplasty, PCI). The stent is coated with a medicine that stops scar tissue growing back. Afterwards two blood thinners are taken, usually for 6 to 12 months, then one for life, to stop a clot forming on the stent: never stop them without asking your heart team.' },
  bypass: { label: 'Bypass', say: 'In a planned operation, a blood vessel taken from the chest wall (internal mammary artery), the arm (radial artery) or the leg (saphenous vein) is joined on beyond the blockage, so blood goes round it (coronary artery bypass graft, CABG). Often chosen when several arteries or the left main are narrowed, especially with diabetes.' },
};

// ---------- narrow aortic valve: aortic stenosis ----------
export const AS = [
  { name: 'Healthy valve', say: 'The aortic valve has three thin flaps (cusps) that open wide with every beat to let blood out of the left ventricle into the aorta, then close so it cannot flow back.', area: [3, 4], vmax: [1, 1.7], grad: [0, 5], stage: 'Normal' },
  { name: 'Thickened (sclerosis)', say: 'With age, wear and calcium make the cusps stiffer and thicker, but they still open well. A doctor may hear a soft murmur. Some valves are born with two cusps (bicuspid) and wear out earlier.', area: [2, 3], vmax: [1.5, 2], grad: [5, 10], stage: 'Stage A, at risk' },
  { name: 'Mild narrowing', say: 'Calcium builds up and the cusps open less. The heart pushes a little harder; usually no symptoms. Checked with a heart ultrasound (echo) every few years.', area: [1.5, 2], vmax: [2, 2.9], grad: [10, 19], stage: 'Stage B, mild' },
  { name: 'Moderate narrowing', say: 'The opening is about a third of the normal size. The left ventricle wall thickens to push harder. Usually still no symptoms; echo every 1 to 2 years.', area: [1.0, 1.5], vmax: [3, 3.9], grad: [20, 39], stage: 'Stage B, moderate' },
  { name: 'Severe narrowing', say: 'The opening is a narrow slit. The thick heart muscle struggles: breathlessness, chest pain or dizziness or fainting with effort. Once symptoms start, the valve should be replaced: survival without it is poor.', area: [0.6, 1.0], vmax: [4, 5.5], grad: [40, 80], stage: 'Stage C (no symptoms) or D (symptoms), severe' },
];
export const AS_TREAT = {
  none: { label: 'No treatment', say: '' },
  tavi: { label: 'TAVI', say: 'A new valve, folded inside a metal frame, is passed up from the groin artery and opened inside the old valve, pushing the old cusps aside (transcatheter aortic valve implantation, TAVI or TAVR). No open-heart surgery; most people go home in a few days.' },
  savr: { label: 'Valve surgery', say: 'In open-heart surgery the old valve is cut out and a new one sewn in: a tissue valve (from a pig or cow, lasts about 10 to 20 years) or a mechanical valve (lasts for life but needs a blood thinner, warfarin, for life).' },
};

// ---------- details for each condition (patients first) ----------
export const DETAILS = {
  cad: {
    title: 'Coronary artery disease and heart attack',
    sections: [
      ['Who gets it', 'The commonest cause of death worldwide. Risk rises with age, smoking, high LDL cholesterol, high blood pressure, diabetes, kidney disease, being overweight, little exercise, family history of early heart disease (a parent or sibling before 55 for men, 65 for women), and South Asian background.'],
      ['Warning signs', 'Chest pain, pressure or tightness, especially with effort; pain spreading to the arm, jaw, neck or back; breathlessness; sweating; sickness. Chest pain that lasts more than a few minutes, or comes at rest: call an ambulance (emergency number) straight away; do not drive yourself.'],
      ['Tests', 'ECG (heart tracing), blood test for troponin (released by damaged heart muscle), exercise test, CT coronary angiogram, and an angiogram (dye injected into the arteries through a thin tube, which can lead straight on to a stent).'],
      ['Treatment', 'Lifestyle and medicines for everyone; a stent or bypass to open or get round a blockage that causes symptoms or threatens a large area. In the most serious kind of heart attack (STEMI), the artery is opened with a stent as fast as possible: ideally within 90 minutes of reaching help, or 120 minutes if moved to another hospital. Most heart attacks come from plaques that were not severely narrowed before.'],
      ['After a heart attack', 'Cardiac rehabilitation (a supervised exercise and education programme), lifelong statin and aspirin, blood pressure and diabetes control, stopping smoking. Most people return to normal activities in weeks.'],
    ],
  },
  as: {
    title: 'Aortic stenosis (narrow aortic valve)',
    sections: [
      ['Who gets it', 'The commonest valve disease needing treatment, mostly over 65 (wear and calcium). Younger people with a two-cusp (bicuspid) valve, or after rheumatic fever, can get it earlier.'],
      ['Warning signs', 'Breathlessness, chest tightness, dizziness or fainting with effort, tiring easily. A loud murmur may be heard long before symptoms.'],
      ['Tests', 'Heart ultrasound (echo) measures how fast blood squeezes through the valve and how big the opening is. A CT calcium score or a stress echo helps when the echo is unclear.'],
      ['Treatment', 'No medicine opens the valve. Severe narrowing with symptoms, or with a weakening heart, is treated by TAVI or surgical valve replacement.'],
    ],
  },
};

// ---------- how other organs and conditions affect the heart (and the other way round) ----------
export const LINKS = [
  { id: 'bp', organ: 'Blood pressure', icon: '🩺', to: 'High blood pressure makes the heart push against more resistance: the left ventricle wall thickens and stiffens, which can lead to heart failure and atrial fibrillation. It also damages artery linings, speeding up plaque (heart attack, stroke).', from: 'A weak or stiff heart sets off hormones (renin, angiotensin, aldosterone) that hold salt and water and tighten arteries, so blood pressure can rise further; a failing heart late on can make it fall too low.', show: ['lv'] },
  { id: 'diabetes', organ: 'Diabetes (blood sugar)', icon: '🩸', to: 'High sugar damages artery linings: heart disease is the main cause of death in diabetes, often with several narrowed arteries. Heart attacks can be "silent" (little pain) because nerves are affected. Some diabetes medicines (SGLT2 inhibitors, GLP-1 medicines) also protect the heart.', from: 'Heart failure makes the body more resistant to insulin, so sugar is harder to control; some heart medicines (for example high-dose diuretics or beta-blockers) can raise sugar a little, which is usually worth it.', show: ['arteries'] },
  { id: 'kidney', organ: 'Kidneys', icon: '🫘', to: 'Kidney disease raises blood pressure, holds on to salt and water (fluid on the lungs and legs) and changes calcium and phosphate, which stiffens and calcifies arteries and valves. People with kidney disease are more likely to die of heart disease than to need dialysis.', from: 'A weak heart pumps less blood to the kidneys, so they work less well (cardiorenal syndrome); some heart medicines need kidney blood tests.' },
  { id: 'lungs', organ: 'Lungs and breathing', icon: '🫁', to: 'Long-term lung disease (COPD, lung scarring), blood clots in the lungs and untreated sleep apnoea raise the pressure in the lung arteries (pulmonary hypertension). The right ventricle has to push harder and can fail (cor pulmonale): swollen legs and breathlessness.', from: 'A failing left ventricle backs up blood into the lungs: fluid on the lungs (breathlessness lying flat, waking breathless at night).', show: ['pulm', 'rv'] },
  { id: 'liver', organ: 'Liver', icon: '🟤', to: 'Fatty liver disease (MASLD) shares its causes with heart disease, and heart disease is the main cause of death in people with fatty liver. In cirrhosis the circulation changes (low blood pressure, a stiff heart muscle: cirrhotic cardiomyopathy).', from: 'Right-sided heart failure backs blood up into the liver (congested liver), which over years can scar it (cardiac cirrhosis).', link: { href: './liver.html', text: 'Open Liver Fibrosis' } },
  { id: 'thyroid', organ: 'Thyroid', icon: '🦋', to: 'An overactive thyroid speeds the heart up and can start atrial fibrillation or heart failure. An underactive thyroid slows the heart, raises cholesterol and can cause fluid round the heart.', from: 'The heart rarely harms the thyroid, but amiodarone, a common rhythm medicine, contains iodine and can make the thyroid over- or underactive, so thyroid blood tests are checked while taking it.' },
  { id: 'brain', organ: 'Brain (stroke)', icon: '🧠', to: 'A stroke or bleed in the brain can itself upset the heart: irregular rhythms, ECG changes and, rarely, a stunned heart muscle (stress cardiomyopathy). Severe stress or grief can do the same ("broken heart syndrome").', from: 'An irregular heartbeat (atrial fibrillation) lets clots form in the left atrium that can travel to the brain and cause a stroke; blood thinners lower this risk a lot. The same plaque that narrows heart arteries narrows the neck (carotid) arteries.', show: ['la'] },
  { id: 'legs', organ: 'Legs (circulation)', icon: '🦵', to: 'Leg pain when walking that eases with rest (peripheral artery disease) is the same plaque disease in the leg arteries: it is a warning that heart arteries may be narrowed too.', from: 'A failing right heart causes swollen ankles. A clot in a deep leg vein (DVT) can break off, pass through the right heart and block the lung arteries (pulmonary embolism).' },
  { id: 'cholesterol', organ: 'Cholesterol and weight', icon: '🍳', to: 'LDL cholesterol is the main building block of plaque: the lower it is, the slower plaque grows, and statins can stabilise it. Extra weight, especially around the middle, raises blood pressure, sugar and cholesterol together.', from: 'Heart failure can cause fluid weight gain (a quick rise of 2 kg in a few days is a warning sign) and, late on, muscle and weight loss (cardiac cachexia).' },
  { id: 'immune', organ: 'Inflammation and infection', icon: '🦠', to: 'Long-term inflammatory diseases (rheumatoid arthritis, lupus, psoriasis) speed up plaque. Infections can inflame the heart muscle (myocarditis) or its lining (pericarditis); bacteria in the blood, for example from teeth or drug injection, can infect the valves (endocarditis). Rheumatic fever after a strep throat can scar valves years later.', from: 'Infected heart valves (endocarditis) shed clumps that can travel to the brain, kidneys, spleen and fingers, causing strokes, kidney damage and small bleeds.' },
  { id: 'cancer', organ: 'Cancer treatment', icon: '💊', to: 'Some chemotherapy (for example anthracyclines, trastuzumab) and radiotherapy to the chest can weaken the heart muscle or speed up artery and valve disease years later; heart checks are often part of the plan.', from: 'Heart failure and cancer share risk factors and are found together more often than chance; heart medicines rarely affect cancer treatment, but the two teams plan together.' },
  { id: 'pregnancy', organ: 'Pregnancy', icon: '🤰', to: 'High blood pressure or diabetes in pregnancy (pre-eclampsia, gestational diabetes) roughly double the later risk of heart disease, so they are worth telling every doctor about. Rarely, the heart weakens around birth (peripartum cardiomyopathy).', from: 'Pregnancy raises the heart\'s workload by about half, so women with known heart or valve disease need planning before pregnancy; some heart medicines (for example warfarin, ACE inhibitors) must be changed.' },
];

export const SOURCES = [
  'Otto CM, et al. 2020 ACC/AHA Guideline for the Management of Patients With Valvular Heart Disease. Circulation 2021;143:e72-e227 (aortic stenosis stages A to D; severe: Vmax 4 m/s or more, mean gradient 40 mmHg or more, valve area 1.0 cm² or less).',
  'Rao SV, et al. 2025 ACC/AHA/ACEP/NAEMSP/SCAI Guideline for the Management of Patients With Acute Coronary Syndromes. Circulation 2025 (reperfusion as fast as possible; first medical contact to device 90 minutes or less).',
  'Reimer KA, Jennings RB, et al. The wavefront phenomenon of ischemic cell death. Circulation 1977;56:786-794 (infarct spreads from the inner wall outward over about 3 to 6 hours).',
  'Virani SS, et al. 2023 AHA/ACC Guideline for the Management of Patients With Chronic Coronary Disease. Circulation 2023;148:e9-e119.',
  'Libby P, et al. Atherosclerosis. Nat Rev Dis Primers 2019;5:56 (fatty streak, outward remodelling, fibrous cap, rupture and clot).',
];
