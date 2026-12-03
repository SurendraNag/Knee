// Where each tendon, ligament and muscle should attach, per 3D model.
// Used by scripts/check-attachments.mjs.
//
// Each entry is one of:
//   [ends A, ends B]   a two-ended structure: one end must touch A, the other end must touch B.
//                      'a|b' means either a or b counts. null = that end lies outside this model
//                      (for example the muscle starts on the spine, which the leg model does not include).
//   'touch:a|b'        the structure must touch at least one of these somewhere (menisci, labrum, groups).
//   { lr: [A, B] }      the same, for one mesh that holds the muscle of both sides: each half is checked.
//   { parts: [A, B] }   one mesh made of separate bands (a ligament fan): each band is checked.
//   'both:a,b'         the structure must touch every listed part somewhere (membranes, discs).
//
// Anatomy follows standard references (Gray's Anatomy, 42nd ed.; Netter). Checked by an engineer, not a surgeon.
const QUAD = 'quad_tendon|patella';
const ACH = 'achilles_tendon|calcaneus';
const TOES = 'toe_bones';
const VERT = 'c1|c2|c3|c4|c5|c6|c7|t1|t2|t3|t4|t5|t6|t7|t8|t9|t10|t11|t12|l1|l2|l3|l4|l5|sacrum';

export const SPEC = {
  // ---------------- leg: hip, thigh, knee, lower leg, ankle and foot (right leg; the left is its mirror)
  anatomy: {
    rectus_femoris: ['hip_bone', QUAD],
    vastus_lateralis: ['femur', QUAD],
    vastus_medialis: ['femur', QUAD],
    vastus_intermedius: ['femur', QUAD],
    quad_tendon: ['patella', 'rectus_femoris|vastus_lateralis|vastus_medialis|vastus_intermedius'],
    patellar_tendon: ['patella', 'tibia'],
    sartorius: ['hip_bone', 'tibia|gracilis|semitendinosus'], // the most superficial of the three pes anserinus tendons: it lies on the other two
    gracilis: ['hip_bone', 'tibia'],
    semitendinosus: ['hip_bone', 'tibia'],
    semimembranosus: ['hip_bone', 'tibia'],
    biceps_femoris: ['hip_bone|femur', 'fibula'],
    adductor_magnus: ['hip_bone', 'femur'],
    adductor_longus: ['hip_bone', 'femur'],
    adductor_brevis: ['hip_bone', 'femur'],
    pectineus: ['hip_bone', 'femur'],
    gluteus_maximus: ['hip_bone', 'femur|it_band'],
    gluteus_medius: ['hip_bone', 'femur'],
    gluteus_minimus: ['hip_bone', 'femur'],
    tensor_fasciae_latae: ['hip_bone', 'it_band'],
    it_band: ['tensor_fasciae_latae|gluteus_maximus', 'tibia'],
    iliopsoas: [null, 'femur'], // psoas starts on the lumbar spine (not in the leg model); check the femur end
    piriformis: [null, 'femur'], // starts on the sacrum (not in the leg model)
    obturator_internus: ['hip_bone', 'femur'],
    obturator_externus: ['hip_bone', 'femur'],
    gemelli: ['hip_bone', 'femur'],
    quadratus_femoris: ['hip_bone', 'femur'],
    gastrocnemius_medial: ['femur', ACH],
    gastrocnemius_lateral: ['femur', ACH],
    plantaris: ['femur', ACH],
    soleus: ['tibia|fibula', ACH],
    achilles_tendon: ['gastrocnemius_medial|gastrocnemius_lateral|soleus', 'calcaneus'],
    popliteus: ['femur', 'tibia'],
    tibialis_anterior: ['tibia', 'cuneiforms|metatarsal_1'],
    tibialis_posterior: ['tibia|fibula', 'navicular|cuneiforms'],
    fibularis_longus: ['fibula', 'metatarsal_1|cuneiforms'],
    fibularis_brevis: ['fibula', 'metatarsal_5'],
    fibularis_tertius: ['fibula', 'metatarsal_5'],
    extensor_digitorum_longus: ['tibia|fibula', TOES],
    extensor_hallucis_longus: ['fibula', TOES],
    flexor_digitorum_longus: ['tibia', TOES],
    flexor_hallucis_longus: ['fibula', TOES],
    extensor_hallucis_brevis: ['calcaneus', TOES],
    flexor_digitorum_brevis: ['calcaneus', TOES],
    abductor_hallucis: ['calcaneus', TOES],
    abductor_digiti_minimi: ['calcaneus', TOES + '|metatarsal_5'],
    plantar_fascia: ['calcaneus', TOES + '|metatarsal_1|metatarsal_2|metatarsal_3|metatarsal_4|metatarsal_5'],
    acl: ['femur', 'tibia'],
    pcl: ['femur', 'tibia'],
    mcl: ['femur', 'tibia'],
    lcl: ['femur', 'fibula'],
    medial_meniscus: 'touch:tibia|tibial_cartilage',
    lateral_meniscus: 'touch:tibia|tibial_cartilage',
    hip_capsule: ['hip_bone', 'femur'],
    iliofemoral_ligament: ['hip_bone', 'femur'],
    pubofemoral_ligament: ['hip_bone', 'femur'],
    ischiofemoral_ligament: ['hip_bone', 'femur'],
    ligamentum_teres: ['hip_bone|acetabular_cartilage', 'femur|femoral_head_cartilage'],
    labrum: 'touch:hip_bone|acetabular_cartilage',
    atfl: ['fibula', 'talus'],
    cfl: ['fibula', 'calcaneus'],
    ptfl: ['fibula', 'talus'],
    aitfl: ['tibia', 'fibula'],
    deltoid_ligament: { parts: ['tibia', 'talus|navicular|calcaneus'] }, // three bands fanning out from the medial malleolus
  },
  // ---------------- shoulder and elbow
  shoulder: {
    deltoid: ['clavicle|scapula', 'humerus'],
    supraspinatus: ['scapula', 'humerus|rotator_cuff_tendon'],
    infraspinatus: ['scapula', 'humerus|rotator_cuff_tendon'],
    teres_minor: ['scapula', 'humerus|rotator_cuff_tendon'],
    subscapularis: ['scapula', 'humerus|rotator_cuff_tendon'],
    rotator_cuff_tendon: ['supraspinatus', 'humerus'], // modelled as the supraspinatus tendon only (see its description)
    teres_major: ['scapula', 'humerus'],
    biceps_brachii: ['scapula|biceps_tendon_long_head', 'radius|distal_biceps_tendon'],
    biceps_tendon_long_head: ['scapula|glenoid_labrum', 'biceps_brachii'],
    distal_biceps_tendon: ['biceps_brachii', 'radius'],
    triceps_brachii: ['scapula|humerus', 'ulna'],
    brachialis: ['humerus', 'ulna'],
    coracobrachialis: ['scapula', 'humerus'],
    pectoralis_major: ['clavicle|sternum|upper_ribs', 'humerus'],
    pectoralis_minor: ['upper_ribs', 'scapula'],
    trapezius: [null, 'clavicle|scapula'], // starts on the spine and skull (not in this model)
    rhomboids: [null, 'scapula'],
    levator_scapulae: [null, 'scapula'],
    serratus_anterior: ['upper_ribs', 'scapula'],
    brachioradialis: ['humerus', null], // inserts at the wrist end of the radius, below where this model is cut
    pronator_teres: ['humerus|ulna', 'radius'],
    forearm_flexors: ['humerus|common_flexor_tendon', null], // run on to the wrist and hand (cut here)
    forearm_extensors: ['humerus|common_extensor_tendon', null],
    common_flexor_tendon: ['humerus', 'forearm_flexors'],
    common_extensor_tendon: ['humerus', 'forearm_extensors'],
    supinator: ['humerus|ulna', 'radius'],
    anconeus: ['humerus', 'ulna'],
    interosseous_membrane: 'both:radius,ulna',
    ac_ligament: ['clavicle', 'scapula'],
    coracoclavicular_ligaments: ['scapula', 'clavicle'],
    coracoacromial_ligament: ['scapula', 'scapula'],
    elbow_ucl: ['humerus', 'ulna'],
    elbow_lcl: ['humerus', 'ulna|annular_ligament'],
    annular_ligament: 'touch:ulna',
    glenoid_labrum: 'touch:scapula|shoulder_cartilage',
  },
  // ---------------- forearm, wrist and hand
  hand: {
    flexor_digitorum_superficialis: [null, 'index_middle|middle_middle|ring_middle|little_middle'],
    flexor_digitorum_profundus: ['ulna', 'index_distal|middle_distal|ring_distal|little_distal'],
    flexor_pollicis_longus: ['radius', 'thumb_distal'],
    flexor_carpi_radialis: [null, 'metacarpal_2|metacarpal_3'],
    flexor_carpi_ulnaris: [null, 'pisiform|hamate|metacarpal_5'],
    palmaris_longus: [null, 'flexor_retinaculum'],
    pronator_teres: [null, 'radius'],
    pronator_quadratus: ['ulna', 'radius'],
    supinator: [null, 'radius'],
    brachioradialis: [null, 'radius'],
    extensor_carpi_radialis: [null, 'metacarpal_2|metacarpal_3'],
    extensor_digitorum: [null, 'extensor_tendons|index_middle|middle_middle|ring_middle|little_middle|index_distal|middle_distal|ring_distal|little_distal'],
    extensor_digiti_minimi: [null, 'extensor_tendons|little_proximal|little_middle|little_distal'],
    extensor_carpi_ulnaris: [null, 'metacarpal_5'],
    extensor_indicis: ['ulna', 'extensor_tendons|index_proximal|index_middle|index_distal'],
    thumb_extensors: ['radius|ulna', 'metacarpal_1|thumb_proximal|thumb_distal'],
    extensor_tendons: 'touch:index_middle|middle_middle|ring_middle|little_middle|index_distal|middle_distal|ring_distal|little_distal',
    anconeus: [null, 'ulna'],
    thenar_muscles: ['trapezium|scaphoid|flexor_retinaculum', 'metacarpal_1|thumb_proximal'],
    adductor_pollicis: ['capitate|metacarpal_2|metacarpal_3', 'thumb_proximal'],
    hypothenar_muscles: ['pisiform|hamate|flexor_retinaculum', 'little_proximal|metacarpal_5'],
    interossei: 'touch:metacarpal_1|metacarpal_2|metacarpal_3|metacarpal_4|metacarpal_5',
    lumbricals: 'touch:flexor_digitorum_profundus',
    flexor_retinaculum: ['scaphoid|trapezium', 'pisiform|hamate'],
    interosseous_membrane: 'both:radius,ulna',
    finger_collateral_ligaments: 'touch:index_proximal|middle_proximal|ring_proximal|little_proximal',
    thumb_ucl: ['metacarpal_1', 'thumb_proximal'],
    scapholunate_ligament: 'both:scaphoid,lunate',
    tfcc: 'both:ulna,triquetrum|lunate',
  },
  // ---------------- spine and pelvis (both sides)
  spine: {
    ...Object.fromEntries(['c2', 'c3', 'c4', 'c5', 'c6', 'c7', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10', 't11', 't12', 'l1', 'l2', 'l3', 'l4', 'l5', 's1'].slice(0, -1)
      .map((v, i, a) => { const nx = ['c3', 'c4', 'c5', 'c6', 'c7', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10', 't11', 't12', 'l1', 'l2', 'l3', 'l4', 'l5', 's1'][i]; return [`disc_${v}_${nx}`, `both:${v},${nx === 's1' ? 'sacrum' : nx}`]; })),
    anterior_longitudinal_ligament: [VERT, VERT],
    posterior_longitudinal_ligament: [VERT, VERT],
    sacroiliac_ligaments: 'both:sacrum,right_hip_bone|left_hip_bone',
    erector_spinae: 'touch:' + VERT,
    deep_back_muscles: 'touch:' + VERT,
    neck_back_muscles: 'touch:' + VERT,
    psoas: ['t12|l1|l2|l3|l4|l5', null], // runs on to the thigh bone (not in this model)
    iliacus: 'touch:right_hip_bone|left_hip_bone',
    piriformis: { lr: ['sacrum', null] }, // one mesh, both sides; runs on to the thigh bone (not in this model)
    scalenes: { lr: ['c2|c3|c4|c5|c6|c7', 'ribs'] },
    external_oblique: 'touch:ribs',
    intercostals: 'touch:ribs',
    pelvic_floor: 'touch:right_hip_bone|left_hip_bone|sacrum',
  },
  // ---------------- skull, face and jaw
  head: {
    sternocleidomastoid: ['right_temporal_bone|left_temporal_bone|occipital_bone', null],
    suboccipital_muscles: 'both:occipital_bone,c1|c2', // the mesh also holds deeper neck muscles that run on below this model
    suprahyoid_muscles: { lr: ['mandible|right_temporal_bone|left_temporal_bone', 'hyoid'] },
    right_tmj_disc: 'touch:mandible',
    left_tmj_disc: 'touch:mandible',
    eye_muscles: 'touch:eyes',
  },
};
