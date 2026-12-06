// Names and lay words of the diseases on the Bone and Joint Diseases page (diseases.html). Kept apart from the full
// text (diseases-data.js) so the search box on every page stays small.
export const DISEASE_NAMES = [
  { id: 'ra', name: 'Rheumatoid arthritis', group: 'Joint inflammation', aka: ['ra', 'rheumatoid', 'inflammatory arthritis', 'swollen knuckles', 'morning stiffness', 'synovitis'] },
  { id: 'psa', name: 'Psoriatic arthritis', group: 'Joint inflammation', aka: ['psa', 'psoriasis arthritis', 'sausage finger', 'dactylitis', 'enthesitis', 'nail pitting'] },
  { id: 'as', name: 'Ankylosing spondylitis (axial spondyloarthritis)', group: 'Joint inflammation', aka: ['ankylosing spondylitis', 'axial spondyloarthritis', 'axspa', 'bamboo spine', 'hla b27', 'inflammatory back pain', 'spondylitis'] },
  { id: 'gout', name: 'Gout', group: 'Crystal arthritis', aka: ['gout', 'uric acid', 'tophus', 'tophi', 'podagra', 'gouty arthritis'] },
  { id: 'cppd', name: 'Pseudogout (CPPD)', group: 'Crystal arthritis', aka: ['pseudogout', 'cppd', 'chondrocalcinosis', 'calcium pyrophosphate', 'crystal arthritis'] },
  { id: 'sle', name: 'Lupus (SLE): joints and bones', group: 'Joint inflammation', aka: ['lupus', 'sle', 'systemic lupus', 'jaccoud'] },
  { id: 'oa', name: 'Osteoarthritis: where it happens', group: 'Wear of joints', aka: ['osteoarthritis', 'oa', 'wear and tear', 'degenerative arthritis', 'arthritis pattern'] },
  { id: 'op', name: 'Osteoporosis: fractures it causes', group: 'Bone disease', aka: ['osteoporosis', 'thin bones', 'brittle bones', 'fragility fracture', 'osteopenia'] },
  { id: 'paget', name: "Paget's disease of bone", group: 'Bone disease', aka: ['pagets disease', "paget's disease", 'paget disease of bone', 'osteitis deformans', 'bowed shin'] },
  { id: 'avn', name: 'Avascular necrosis (bone death)', group: 'Bone disease', aka: ['avascular necrosis', 'avn', 'osteonecrosis', 'bone death', 'aseptic necrosis', 'kienbock', 'perthes'] },
  { id: 'osteomyelitis', name: 'Bone infection (osteomyelitis)', group: 'Infection', aka: ['osteomyelitis', 'bone infection', 'infected bone', 'discitis', 'sequestrum'] },
  { id: 'septic', name: 'Joint infection (septic arthritis)', group: 'Infection', aka: ['septic arthritis', 'infected joint', 'joint infection', 'pus in joint', 'septic knee'] },
  { id: 'mets', name: 'Cancer that has spread to bone', group: 'Tumours', aka: ['bone metastases', 'metastatic bone disease', 'bone mets', 'secondary bone cancer', 'cancer in bones', 'pathological fracture'] },
  { id: 'myeloma', name: 'Multiple myeloma', group: 'Tumours', aka: ['myeloma', 'multiple myeloma', 'plasma cell', 'punched out lesions', 'crab'] },
  { id: 'diabetes', name: 'Diabetes: bones, joints and feet', group: 'Whole-body conditions', aka: ['diabetes', 'diabetic foot', 'charcot foot', 'charcot', 'neuropathy', 'frozen shoulder diabetes', 'dupuytren', 'dish'] },
  { id: 'haemophilia', name: 'Haemophilia: bleeding into joints', group: 'Whole-body conditions', aka: ['haemophilia', 'hemophilia', 'haemarthrosis', 'hemarthrosis', 'bleeding joint', 'target joint'] },
];
export const diseaseUrl = (id) => `./diseases.html?d=${id}`;
