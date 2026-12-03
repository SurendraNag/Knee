// Liver fibrosis stages F0-F4 (METAVIR) for the Liver Fibrosis page: plain words for patients, histology systems and
// typical test ranges for clinicians. Education only. Cut-offs differ by cause of liver disease, by device and by
// study; one reading cannot place a person in a stage. Everything here is flagged for review by a hepatologist.
// A '?' in `check` marks an item not yet confirmed against the primary source by a doctor.

export const STAGES = [
  { f: 0, name: 'No fibrosis', short: 'Healthy',
    say: 'The liver is soft and smooth. Inside, its tiny working units (lobules) have no scar tissue.',
    gross: 'Smooth, soft liver with a sharp lower edge.' },
  { f: 1, name: 'Mild fibrosis', short: 'Mild',
    say: 'A little scar tissue has formed inside the liver. From the outside the liver still looks and works normally. Treating the cause can stop it and often lets it heal.',
    gross: 'Looks normal from the outside; the scarring is only seen under the microscope.' },
  { f: 2, name: 'Significant fibrosis', short: 'Moderate',
    say: 'Scar tissue is spreading out in thin strands. The liver still works normally and still looks smooth. Treating the cause can stop it and often reverse it.',
    gross: 'Usually still smooth from the outside; the liver is getting stiffer.' },
  { f: 3, name: 'Advanced fibrosis', short: 'Severe',
    say: 'Scar strands now join up across the liver like bridges. The liver is stiff but still works. This is the last stage before cirrhosis; treating the cause can still bring it back.',
    gross: 'Firm liver; the surface may start to look slightly uneven.' },
  { f: 4, name: 'Cirrhosis', short: 'Cirrhosis',
    say: 'Thick scar bands surround lumps of regrowing liver (nodules), so the liver becomes hard and lumpy. Blood finds it harder to flow through, which raises the pressure in the vein that brings blood from the gut (portal hypertension) and can enlarge the spleen. Many people stay well for years, and removing the cause can still help.',
    gross: 'Hard, lumpy (nodular) surface, blunt edge; the right lobe often shrinks while the caudate lobe grows; the spleen may enlarge.' },
];

// Where in the stage the slider sits (0..1 within the stage), in words
export const within = (t) => (t < 0.34 ? 'early' : t < 0.67 ? 'middle' : 'late');

// Causes: where the scar starts differs, and so do the stiffness cut-offs
export const CAUSES = {
  masld: { label: 'Fatty liver (MASLD) or alcohol', short: 'Fatty liver', pattern: 'zone3' },
  viral: { label: 'Hepatitis B or C', short: 'Hepatitis', pattern: 'portal' },
};

// Histology, for clinicians. METAVIR (Bedossa & Poynard 1996); NASH CRN / Kleiner (Hepatology 2005);
// Ishak (J Hepatol 1995) and Laennec (Kim et al. 2012) shown as approximate equivalents.
export const HISTO = [
  { metavir: 'F0: no fibrosis', crn: 'F0: none', ishak: '0', check: '' },
  { metavir: 'F1: portal fibrosis without septa', crn: ['F1a: mild (delicate) zone 3 perisinusoidal', 'F1b: moderate (dense) zone 3 perisinusoidal'], crnAlt: 'F1c: portal or periportal only', ishak: '1 to 2', check: '?' },
  { metavir: 'F2: portal fibrosis with few septa', crn: 'F2: zone 3 perisinusoidal plus portal or periportal', ishak: '2 to 3', check: '?' },
  { metavir: 'F3: numerous septa without cirrhosis (bridging)', crn: 'F3: bridging fibrosis', ishak: '3 to 4', check: '?' },
  { metavir: 'F4: cirrhosis', crn: 'F4: cirrhosis', ishak: '5 to 6', laennec: ['4A: mild, thin septa, larger nodules', '4B: moderate, at least two broad septa', '4C: severe, a very broad septum or many minute nodules'], check: '?' },
];

// Liver stiffness by transient elastography (FibroScan, kPa): per-stage cut-offs from biopsy studies.
// Each stage's band is [low, high); F0 and F1 cannot be told apart by stiffness. F4 band is open-ended (device max 75 kPa).
export const LSM = {
  masld: { cut: [8.2, 9.7, 13.6], src: 'Eddowes et al., Gastroenterology 2019 (NAFLD, Youden cut-offs for F2, F3, F4)', check: '' },
  viral: { cut: [7.1, 9.5, 12.5], src: 'Castéra et al., Gastroenterology 2005 (hepatitis C, cut-offs for F2, F3, F4)', check: '' },
};
export const LSM_NORMAL = [3, 6]; // illustrative low end for a healthy liver (check '?')
export function lsmBand(cause, f) {
  const [c2, c3, c4] = LSM[cause].cut;
  return [[LSM_NORMAL[0], c2], [LSM_NORMAL[0] + 1, c2], [c2, c3], [c3, c4], [c4, 75]][f];
}
// Guideline risk zones for MASLD (EASL-EASD-EASO 2024; AASLD 2023): rule-out / rule-in of advanced fibrosis (F3-F4),
// plus Baveno VII thresholds for compensated advanced chronic liver disease (cACLD) and portal hypertension (CSPH).
export const LSM_ZONES = [
  { from: 0, to: 8, label: 'Below 8 kPa: advanced fibrosis unlikely', tone: 'ok' },
  { from: 8, to: 12, label: '8 to 12 kPa: unclear, often more tests', tone: 'mid' },
  { from: 12, to: 75, label: 'Above 12 kPa: advanced fibrosis likely', tone: 'hi' },
];
export const BAVENO = [
  { at: 10, label: 'Below 10 kPa (without other signs) rules out cACLD', check: '?' },
  { at: 15, label: 'Above 15 kPa highly suggests cACLD', check: '?' },
  { at: 25, label: '25 kPa or more: clinically significant portal hypertension (CSPH) in most causes', check: '' },
];
// FIB-4 (age, AST, ALT, platelets) and ELF: risk zones for advanced fibrosis, not stages
export const FIB4 = [
  { to: 1.3, label: 'Below 1.3: low risk (below 2.0 if 65 or older)' },
  { to: 2.67, label: '1.3 to 2.67: indeterminate, needs a second test' },
  { to: Infinity, label: 'Above 2.67: advanced fibrosis likely' },
];
export const ELF = [
  { to: 7.7, label: 'Below 7.7: low risk' },
  { to: 9.8, label: '7.7 to 9.8: intermediate' },
  { to: Infinity, label: '9.8 or more: advanced fibrosis likely' },
];
// Which FIB-4 / ELF zone a stage usually lands in (overlap is large; a guide, not a rule)
export const TYPICAL_ZONE = [0, 0, 1, 2, 2];

export const SOURCES = [
  'Bedossa P, Poynard T. An algorithm for the grading of activity in chronic hepatitis C (METAVIR). Hepatology 1996.',
  'Kleiner DE et al. Design and validation of a histological scoring system for NAFLD (NASH CRN). Hepatology 2005.',
  'Eddowes PJ et al. Accuracy of FibroScan CAP and liver stiffness measurement in NAFLD. Gastroenterology 2019.',
  'Castéra L et al. Transient elastography, FibroTest, APRI and liver biopsy in chronic hepatitis C. Gastroenterology 2005.',
  'EASL-EASD-EASO Clinical Practice Guidelines on MASLD. J Hepatol 2024;81:492-542.',
  'Rinella ME et al. AASLD Practice Guidance on NAFLD. Hepatology 2023.',
  'de Franchis R et al. Baveno VII: renewing consensus in portal hypertension. J Hepatol 2022.',
];
