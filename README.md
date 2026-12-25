# Leg Explainer (formerly Knee Injury Explainer)

An interactive 3D model of the **right or left leg, from the hip to the toes**, that doctors and physical therapists can use to show
patients what is injured. The knee has the most detail; the hip and the ankle and foot now have their joints modelled too.
**Educational demo, not for diagnosis.** It stores no patient names or health details.

## Home page and getting around

The site opens on a **home page** (`index.html`) with one tile per body part (Knee and leg, Shoulder and elbow, Hand and wrist,
Spine and pelvis, Skull and face, Whole body) and the common injuries of each part one tap away.
- **Search** (on the home page and in the toolbar of every page) finds structures, injuries and body parts across the whole
  app, including lay words and abbreviations: "rotator cuff", "ACL", "kneecap", "slipped disc", "tennis elbow".
  A result on another page opens that page (an injury opens already placed; a structure opens selected and zoomed in).
- Every page has **Home** and a **body-part menu** at the top left. Old links to the site root (share links, patient links,
  website code from earlier versions) still open the leg page.
- The leg page is now `leg.html`.

## How to use it

**Right leg / Left leg** (next to the title) switches sides. The left leg is the mirror image of the scanned right leg:
views, labels, injuries, share links, saved images and cases all follow the side shown. A link or case made on the
left leg opens on the left leg.

**Explore mode**
- Drag to rotate, pinch or scroll to zoom, two-finger drag (or right-drag) to pan.
- The toolbar keeps the main controls up front: **Front / Back / Inside / Outside** and **Reset**, **Go to…**, **Find** (search),
  **Display**, **Share** (blue) and **⋯** (Save image and Cases).
- **Front / Back / Inside / Outside** jump to standard views (Inside = toward the other leg). **Reset** returns to the whole leg.
- **Go to…** flies to the hip, thigh, knee, calf and shin, or ankle and foot.
- **Display** opens one panel with X-ray view, See through bone, Labels, One joint…, the **Show** filter and Spread apart.
- **Show** (v0.53.0-preview) is a row of on/off buttons, one per tissue: Skin, Muscles, Fascia, Tendons, Ligaments, Cartilage, Discs,
  Bones, Nerves, Blood vessels (and Brain and eyes on the skull page). A tick means it is drawn; tap to turn it on or off. Only the tissues
  a page has are listed. **Quick** picks under it: Everything, Start view (no skin or muscle), Bones only, Bones and ligaments,
  Bones and muscles, Bones, nerves and vessels. Picking a part from the list or a label turns its tissue back on.
- **See through bone** fades the bones so the ACL and PCL inside the joint are visible.
- Tap any structure (or use **Find a structure**) to see its name, what it does and common injuries, with Zoom in / Zoom out / Reset view.

**Injury mode**
- **Common injuries** (top of the Injury panel, and on the home page): one tap picks the structure and the injury, places
  the tag at a typical spot and turns the model to a view that shows it (with see-through bone, or the joint cut out, for
  structures hidden inside a joint). Then pick another type, **Move the tag** (tap the right spot), or add more.
  Each page has its own list, for example ACL tear, meniscus tear, ankle sprain, rotator cuff tear, tennis elbow,
  scaphoid fracture, herniated disc L4-L5, broken nose.
- Or do it step by step. The structure list is grouped by part of the body and tissue (for example "Knee · ligaments").
1. Tap a ligament, tendon, meniscus, the hip labrum or a bone (or pick it from the list).
2. Choose the injury type:
   - Ligaments: knee (ACL, PCL, MCL, LCL), hip (iliofemoral, pubofemoral, ischiofemoral, ligamentum teres; the hip has no collateral ligaments), ankle: Grade I (stretched), Grade II (partial tear, frayed fibres), Grade III (complete tear, separated curled ends)
   - Tendons (quadriceps, patellar, Achilles): partial or complete tear
   - Menisci: split, bucket-handle, flap tear
   - Hip labrum: labral tear, flap tear
   - Bones (every leg bone, from the hip bone to the toes): hairline crack, displaced break, shattered break, bone bruise, stress fracture
   - Kneecap: also **chondromalacia patella**, grade I to IV, drawn on the cartilage behind the kneecap (tap the kneecap or that cartilage).
     Grade I softened and slightly swollen, surface still smooth; II small surface cracks less than halfway deep; III deep cracks
     more than halfway, frayed surface; IV worn through, bone showing. A tag placed on the front of the kneecap moves to the
     same height and side on the cartilage behind it.
   - **Cartilage and arthritis (v0.33, every page with joints)**: any bone can show **arthritis** in three stages (early:
     cartilage thinning and small spurs; moderate: worn joint edge and bone spurs; severe, bone on bone: cartilage gone,
     polished bone with grooves and small cysts, a ring of large spurs), **inflammatory arthritis** (for example rheumatoid:
     swollen joint lining drawn see-through red, small erosions at the joint edge, cartilage thinned evenly) and **gout**
     (chalky white crystal lumps beside the joint, a punched-out erosion, inflamed lining). Bones with modelled joint cartilage
     also get **cartilage damage grade I to IV** (drawn like chondromalacia patella, on any joint) and a **loose cartilage piece
     (OCD)**: an island of cartilage ringed by a crack, lifted and tilted a little. Tapping a joint's cartilage now picks the
     bone under it. Patches are drawn smaller on small joints (hand, jaw).
   - Clinicians (never the patient view) see an **ICD-10-CM code and a grade** beside these conditions, for the joint and side
     shown: for example `ICD-10 M17.11 · K-L 3` for moderate right knee arthritis, `ICRS 3` for grade III cartilage damage.
     Codes marked `?` still need a doctor to check them. Grades are the closest match to the picture (Kellgren-Lawrence for
     arthritis, ICRS for cartilage), not a measurement.
3. Tap the exact spot. The injury snaps to the nearest surface and gets a numbered red tag with a one-sentence explanation.
   Use the **Undo** and **Redo** arrows at the top left, the **×** next to an injury, or the red **Clear all** button.

**Show… (one joint, chosen tissues)**
- **One joint…** (in the **Display** panel) picks what is drawn:
  - **Joint**: the whole leg, or the hip, knee or ankle joint only. Everything outside a box around that joint is cut away,
    and the cut faces of bones show as flat cross-sections. Other pages offer their own joints (wrist, thumb, fingers;
    shoulder, AC joint, elbow; neck, low back, sacroiliac joints; right or left jaw joint, shown as a side slice through the joint).
  - **Tissues** are chosen with the **Show** on/off buttons in the Display panel (see above).
- A bar at the top says what is shown, with **Change** and **Show all**. The choice is kept in share links and saved cases.

**Double-tap zoom** (double-click with a mouse)
- Double-tap a body part to fly in to it (its name and description show, everything around it stays solid).
- Double-tap again on a spot to go closer to that spot, as many times as you like.
- Zoom out (scroll, pinch or Zoom out) to step back one level at a time, back to the normal view. Double-tap empty space to go straight back.

**Share, Save image and Cases** (Save image and Cases are in the **⋯** menu)
- **Share** copies a **view-only link for the patient** first (Send to patient… on phones and iPads), and also gives an
  editable link for you and, under "Put it on a website", the website code. Every link reopens the same view and injuries. The whole view is packed into the part of the link after
  `#`, which browsers never send to the server, so nothing is stored anywhere. Copy it or use the phone's share sheet.
- **Save image** downloads a PNG of the current view with the labels, numbered injury tags, the list of injuries,
  the disclaimer and the BodyParts3D credit.
- **Cases** saves the current view under a name you choose (for example "ACL tear, side view"), in this browser only.
  Open, share, rename or delete saved cases from the same list. Use names that describe the injury, not the patient.

## Hand Explainer (`hand.html`)

Pick **Hand** from the body-part menu (or `/hand.html`). It shows the forearm and hand, from just below the elbow to the fingertips,
as a **Right hand / Left hand** switch (the left hand is the mirror image of the scanned right hand).
It works like the leg app: Explore and Injury modes, the Show tissue filter, labels, see-through bone, spread apart, Share, Save image and Cases
(cases are kept separately from the leg's).

- Views: **Palm**, **Back**, **Thumb side**, **Little side**. **Go to…**: forearm and hand, hand, wrist, fingers, thumb, back of the hand.
- Scanned (BodyParts3D): radius, ulna, all eight wrist bones, the five metacarpals, the finger and thumb bones, 22 forearm and hand muscle
  groups with their tendons, the flexor retinaculum, the interosseous membrane, the radial and ulnar arteries, the palmar arches and
  finger arteries, the forearm and hand veins, and the skin.
- Modelled: wrist and finger cartilage, the TFCC, the scapholunate ligament, the thumb's ulnar collateral ligament, the collateral
  ligaments of the finger middle joints, the extensor tendons over the finger ends, and the median, ulnar and superficial radial nerves.
- Injuries (**preview, waiting for doctor review**): fractures of every bone (for example distal radius, scaphoid, boxer's fracture of the
  fifth metacarpal), ligament sprains grade I to III (scapholunate, skier's thumb, finger collaterals), TFCC central and peripheral tears,
  and extensor tendon tears at the finger end (mallet finger).

The hand data is built by `scripts/build-hand.mjs` into `public/hand/` from `data/bodyparts3d/arm-extra.*`
(extracted by `scripts/extract-arm-extra.mjs` from `@dagno/anatomy-model` 0.1.2, BodyParts3D 4.0, CC BY 4.0).
Shared build helpers are in `scripts/build-lib.mjs`; page differences (regions, views, spread, cases) are in `src/limbs.js`.

## Shoulder and Elbow Explainer (`shoulder.html`)

Pick **Shoulder** from the body-part menu next to Explore and Injury (or open `/shoulder.html`). It shows the shoulder
girdle, upper arm, elbow and the top of the forearm, with the upper ribs and breastbone for context, as a **Right arm / Left arm**
switch (the left arm is the mirror image of the scanned right arm). Everything else works as in the leg and hand apps; its cases
are kept separately.

- Views: **Front**, **Back**, **Outside**, **Body side**. **Go to…**: shoulder and arm, shoulder, rotator cuff (from behind),
  collarbone and AC joint, upper arm, elbow, back of the elbow.
- Scanned (BodyParts3D): collarbone, shoulder blade, humerus, top of the radius and ulna, breastbone, ribs 1 to 7 with their cartilage,
  22 muscle groups (deltoid, the four rotator cuff muscles, biceps, triceps, chest, back and forearm muscles), the axillary and
  brachial arteries and their branches, the deep and superficial veins (including the median cubital vein), and the skin.
- Modelled: shoulder and elbow cartilage, the glenoid labrum, the AC, coracoclavicular and coracoacromial ligaments, the rotator cuff
  (supraspinatus) tendon, the long head and distal biceps tendons, the common extensor and flexor tendons (tennis and golfer's elbow
  sites), the elbow's ulnar and radial collateral ligaments and annular ligament, and the axillary, radial, ulnar, median and
  musculocutaneous nerves.
- Injuries (**preview, waiting for doctor review**): rotator cuff partial and complete tears, labral tears (Bankart and flap),
  AC separation, biceps ruptures at the shoulder and elbow, tennis and golfer's elbow, elbow ligament sprains including the UCL,
  pulled elbow, and fractures of every bone (collarbone, neck and shaft of the humerus, radial head, olecranon and others).

The data is built by `scripts/build-shoulder.mjs` into `public/shoulder/` from `data/bodyparts3d/shoulder-extra.*`
(extracted by `scripts/extract-region.mjs <model> shoulder`). The region's fade at its cut edges is `fade()` in `src/shoulder-structures.js`.

## Spine and Pelvis Explainer (`spine.html`)

Pick **Spine and pelvis** from the body-part menu (or open `/spine.html`). It shows the whole spine from the atlas (C1) to the sacrum
with the ribs, breastbone and both hip bones. Both sides are scanned, so there is no left/right switch; the side views are
**Left side** and **Right side**. **Spread apart** pulls the vertebrae and discs apart level by level.

- **Go to…**: spine, ribs and pelvis, neck, upper back (from behind), chest and ribs, low back (side and behind), pelvis.
- Scanned (BodyParts3D): all 24 vertebrae (C1 to L5, each its own structure), the sacrum, both hip bones, all ribs, the breastbone and
  rib cartilage, the back, neck, belly-wall, rib, hip-flexor and pelvic-floor muscles (16 groups), the aorta and iliac arteries,
  vertebral, intercostal and lumbar arteries, the vena cava and trunk veins, and the skin of the trunk.
- The 23 intervertebral discs (C2-C3 to L5-S1) follow the scanned discs' outlines but are rebuilt as rings so they can show tears.
- Modelled: the spinal cord and cauda equina, a pair of nerve roots at every disc level, the anterior and posterior longitudinal
  ligaments and the posterior sacroiliac ligaments. Not in this version: a separate coccyx (it is part of the scanned sacrum; Spine Movement splits it off), facet joint cartilage and the smaller spinal ligaments.
- Injuries (**preview, waiting for doctor review**): herniated ("slipped") discs and annular tears at any level, fractures of every
  vertebra (compression fractures, spondylolysis, dens fractures), rib, breastbone, sacral and pelvic fractures, and sprains of the
  spinal and sacroiliac ligaments.

Built by `scripts/build-spine.mjs` into `public/spine/` from `data/bodyparts3d/trunk-extra.*` (`scripts/extract-region.mjs <model> trunk`).

## Spine Movement (`spine-move.html`, v0.17.0-preview)

Asked for by an orthopaedic surgeon: the spine from the neck (C1) to the tailbone with the discs and nerves, where the spine and
the discs can be moved. Open it from the home page, the spine page's **⋯** menu, or `/spine-move.html`.

- **Bend**: sliders for bending forward and back, leaning left and right, and turning; **Moves** limits the movement to the
  neck, mid back or low back; **Play bending** loops forward and back. Each vertebra is a solid bone turning about a point in the back
  half of the disc below it, by a share of a typical adult range of motion per level (table `ROM` in `src/spine-move.js`). The discs,
  spinal cord, nerve roots and ligaments follow by blending the two nearest vertebrae, so a disc squeezes on the side that closes.
- **Disc**: tap a disc (or pick one), then drag it with a finger or the mouse, or use **Push toward** and **How far**. Up to 30 % it is a
  bulge, then a protrusion (the outer ring holds), and from 65 % an extrusion (the soft centre breaks through, the ring shows red).
  Nerves in the way are pushed aside; the one usually affected for that level and direction is marked red and named, with where its
  symptoms are usually felt: central (spinal cord or cauda equina), paracentral (neck: the exiting root, e.g. C5-C6 to C6; low back:
  the traversing root, e.g. L4-L5 to L5, L5-S1 to S1), foraminal and far lateral (the exiting root, e.g. L4-L5 to L4), front (no nerve).
  **Look from above** shows a slice at the disc, like a scan. Bending moves the soft centre away from the side that closes.
  Several discs can be pushed out at once.
- **Show**: spinal cord and nerves, spinal ligaments, pelvis, labels, see through bone, **Copy link** (the pose and the discs are kept
  in the address after `#`) and **Save image**.
- Simplified and for doctor review: the ranges of motion, the turning points, how far the disc reaches (it is scaled to the room
  between each disc and the nerve it meets, so it touches at about half way), which root is named, and the bending effect.
- Data: `public/spine-move/`, a byte-for-byte subset of `public/spine/` (`node scripts/build-spine-move.mjs`, 3 MB instead of 9 MB).
  The tailbone is split off the scanned sacrum at its narrowest point (BodyParts3D's "Sacrum" includes the coccyx). The soft centre of
  each disc and the traversing roots of the low back are made in the page.

## Kneecap Movement (`knee-move.html`, v0.28.0-preview)

Shows how a weak thigh muscle can lead to chondromalacia patella. Opened from the leg page's **⋯** menu, from the home
page, and from the "See how a weak thigh muscle makes the kneecap rub" link under a chondromalacia injury.

- **Bend** the right knee from straight to 120 degrees, or **Play** a squat or stair step. The thigh bone stays still; the
  shin bone turns about the centre of the back of the thigh bone's knuckles; the kneecap turns by about two thirds of the
  knee's bend and is pushed onto the cartilage of its groove, so it slides down the groove. Tendons, the collateral
  ligaments and the lower ends of the thigh muscles stretch between the bones.
- **Weak muscle: None / Inner (VMO) / Outer, and Weak / Very weak.** The weak muscle is paler and thinner and its pull
  arrow (green for the VMO, blue for the outer muscles) gets shorter, so the overall pull (yellow) leans the other way.
  - Weak inner (VMO): the kneecap drifts up to 0.55 cm toward the outside and tilts up to 11 degrees, most near straight,
    about half as much once the groove holds it (25 to 75 degrees), and presses on the outer edge of the groove.
  - Weak outer (vastus lateralis): the kneecap drifts and tilts toward the inside, by 0.7 of those amounts, and presses on
    the inner side. The text says this is much less common and is seen mostly after a lateral release.
- **Rubbing, seen through the kneecap**: the pressing patch glows red through the front of the kneecap in the main view
  (Show tab toggle), so you can watch it move and shift to one side while bending.
- **Pressure**: red on the cartilage behind the kneecap (and where it meets the groove) shows where it presses at this
  bend; the **Back of the kneecap** view shows the same surface from behind. A bar gives the share on the outer and inner
  sides, and the text says how much smaller the area is than with balanced muscles at the same bend.
- **Wear builds up**: while playing, and with **Skip ahead 250 bends**, each bend adds wear wherever the pressure is above
  the balanced-muscle level, shown yellow to brown ("worn so far"). A count of bends and a stage is shown: healthy, like
  grade I (softening), like grade II (small cracks), like grade III (deeper cracks). Balanced muscles never wear; a weak
  muscle reaches grade I by about 250 bends and a very weak one grade III by about 500. **Start again** clears it, and
  changing the weak muscle starts again.
- Views: Front, Outer side, Inner side and **Kneecap in its groove** (looking down the groove from above, with the shin,
  thigh muscles and the thigh bone above the kneecap hidden). Show tab: thigh muscles, pull arrows, see-through kneecap,
  labels, Copy link (`#a=` bend, `w=` weakness, minus for the outer muscle: -1 / -0.6 / 0 / 0.6 / 1, `v=` view, `play=1`), Save image. Ask AI knows the bend and setting.
- **For doctor review** (illustrative, not measured): the kneecap turning by 0.68 of the knee's bend and the single
  turning point for the shin; how far a weak VMO lets the kneecap drift and tilt and how that changes with bending; the
  pressure pattern, which is drawn from the textbook description rather than read from the models (no contact when
  straight, a band across both facets that moves from the lower to the upper part of the kneecap between about 20 and 90
  degrees, the outer facet taking a little more; a weak VMO moves it onto the outer facet and makes it smaller, and the
  same load on a smaller area is shown as higher pressure); how a weak outer muscle moves the kneecap inward and how rare that is; the wear model and its speed (only pressure above the balanced level wears, 700 bends of a weak VMO = fully worn, the stage thresholds), which is a teaching device and not a prediction of how fast real cartilage wears; the patient wording, which also says strengthening the thigh
  and hip muscles is often part of treatment. Other causes (weak hip muscles letting the knee turn in, a tight outer
  thigh, kneecap shape, flat feet) are not shown yet. Right knee only.

## Back Pain and Sciatica (`back-move.html`, v0.31.0-preview)

Cause and effect for low back pain and sciatica, built on Spine Movement: the same spine (rigid vertebrae, blended discs,
cord and roots) now stands on a pelvis that tips at the hips, with both legs, the hamstrings, the buttock muscles, the hip
flexors (psoas, iliacus) and the low back muscles. Opened from the home page and from Spine Movement's Show tab.

- **Cause**: pick **Weak** core muscles and/or buttock muscles, **Tight** hamstrings and/or hip flexors, **Bending** with a
  rounded back or from the hips, **Lifting a heavy box**, and **Start with** a disc bulge or a narrow nerve opening. The
  chosen muscles show on the model, orange when weak and deep red when tight (tight hamstrings glow brighter as they are
  stretched); each choice has a one-line explanation, and the view moves to where it acts.
- **Bend** from leaning back to touching the toes, **Lean** right or left, or **Play** a forward bend or a lean back.
  - Bending forward: the pelvis tips at the hips (60 degrees with a rounded back, 85 from the hips), at most 32 degrees with
    tight hamstrings; the low back makes up 60% of what the hips cannot do. A weak core lets L4-L5 and L5-S1 take 1.4 times
    their share and L1 to L4 0.8. The back half of each low back disc turns red with strain (1 = the end of that level's
    normal forward range), and its soft centre is squeezed backward (seen through the disc). A heavy box multiplies the
    strain by 1.8. A bar compares the most strained disc with the same bend and healthy muscles.
  - Leaning back (and standing with tight hip flexors or weak buttock muscles, which tip the pelvis forward 6 degrees each
    and arch the low back by the same amount): the facet joints at the back of each level press together (red). The
    touching surfaces are found on the models (where the back of each low back vertebra comes within 5 mm of the next; 8 mm
    at L5-S1). Leaning to one side presses that side more.
- **Wear builds up** with every bend or lean past a healthy back's range (wear per bend = 0.0015 x ((strain - 1) / 0.2)^1.5, counted up to strain 1.6),
  shown yellow to brown with small dark tears on the back of the disc ring, and yellow on the facet joints. **Skip ahead
  250 bends** adds 250 of the last movement; **Start again** clears it. Stages: disc strained, small tears in the outer ring,
  starting to bulge, bulging toward the nerve root; facet cartilage starting to wear, early arthritis, arthritis with bone
  spurs. Healthy muscles bending with a rounded back do not wear; a weak core reaches small tears in about 250 bends;
  lifting a heavy box with a rounded back bulges a disc in about 100 to 120 bends; tight hip flexors with weak buttock
  muscles start growing bone spurs after about 80 leans back.
- **From wear to sciatica**: a worn disc bulges back and to the right (paracentral, as on Spine Movement) and presses the
  right traversing root: L5 from L4-L5, S1 from L5-S1. Bending forward pushes it further. Worn L5-S1 facet joints grow
  modelled bone spurs that narrow the L5 opening; leaning back and to that side pinches the L5 root. A pressed or pinched
  root turns red, and the modelled bundle to the sciatic nerve, the sciatic nerve and the branch it feeds (common fibular
  for L5, tibial for S1) glow down the leg with a moving pulse, with "Felt here" labels and the usual pain area in the text. The exact spot where the
  root is pressed or pinched is marked with a pulsing red glow and ring that shows through bone ("L5 nerve pressed here"),
  and the leg nerves are drawn a little thicker than the scan (sciatic +3 mm, branches +2 mm) so they stand out.
- Views: Side, Behind angled, Back; Low back (follows the low back while it moves, hip bones see-through), Hips and thighs,
  Whole leg. Show: chosen muscles, all muscles, spinal cord and nerves, legs, see through bone, labels, Copy link (`#b=`
  bend, `l=` lean, `c=` causes joined by dots, `st=hips`, `nf=`/`nb=` forward bends and leans so far, replayed on open),
  Save image. Ask AI knows the causes, pose and wear.
- **For doctor review** (illustrative, not measured): all the numbers above (hip and low back shares of a toe touch, the
  hamstring limit, how much a weak core shifts the bend to L4-S1, the pelvic tilt from tight hip flexors or weak buttock
  muscles, the load factor, the strain and facet pressure measures, the wear formula and how fast it goes); that the bulge
  goes back and to the right and which root it meets; the bone spur size and place and the pinch model (narrowing 0.6, plus
  leaning back and to the side, minus bending forward); the pain areas named for L5 and S1; and the patient wording,
  including "strengthening the core and buttock muscles, stretching tight muscles and bending from the hips is often part
  of treatment". Not shown yet: the transversus abdominis and the belly wall, piriformis syndrome, spondylolisthesis,
  central stenosis. The left leg is the right leg mirrored. Data: `public/back-move/` (`node scripts/build-back-move.mjs`,
  6 MB), spine parts from `public/spine/` and leg parts from `public/anatomy/`, lined up by the hip bone they share.

## Heart (`heart.html`, v0.55.0-preview)

The first heart and blood vessel page. One 3D heart (BodyParts3D ventricles, atria, all four valves, papillary muscles,
coronary arteries and cardiac veins, aorta, pulmonary arteries and veins, venae cavae) and two conditions:

- **Blocked heart artery** (coronary artery disease to heart attack). One slider, five stages, each with an early, middle
  and late part: healthy artery, early plaque (the wall bulges outward, no narrowing), narrowing (stable angina),
  severe narrowing, and clot (heart attack). Pick the artery (LAD, circumflex, right coronary, left main) and where along
  it (near its start, middle, far end). The heart muscle that artery feeds beyond the blockage turns dusky late in severe
  narrowing (short of blood with effort), then through the heart-attack stage dies (pale, mottled) and finally scars;
  the heart-attack stage shows the time course (first 20 to 30 minutes, 1 to 3 hours, 3 to 6 hours, weeks later).
  Blood-flow pulses run along the arteries and slow or stop past the blockage. Plaque and clot are drawn on the artery.
  A close-up shows the inside of the artery lengthwise and across (wall, plaque with fatty core and cap, calcium, clot,
  flowing red cells, % narrowed).
- **Treatment** tab: medicines, stent (metal mesh drawn at the blockage) or bypass (graft drawn from the chest-wall artery
  for the LAD and left main, a leg-vein graft from the aorta for the others). Opening the artery in time takes the muscle
  back to normal; opened later, the dead part stays as scar, as in life.
- **Narrow aortic valve** (aortic stenosis): healthy, thickened (sclerosis), mild, moderate and severe; the cusps turn
  white and stiff in 3D (great vessels see-through, "Aortic valve" close-up view), and a close-up from above shows the
  opening shrink and calcium build up with every beat. Valve opening (cm²) for everyone; peak speed (m/s), mean pressure
  drop (mmHg) and ACC/AHA stage for clinicians (hidden with `?patient=1`). Treatments: TAVI (frame drawn in 3D) and
  surgical valve replacement.
- **Details** tab: who gets it, warning signs (when to call an ambulance), tests and treatment, for each condition.
- **Organs** tab: how blood pressure, diabetes, kidneys, lungs, liver, thyroid, brain (stroke), legs, cholesterol and
  weight, inflammation and infection, cancer treatment and pregnancy affect the heart, and how the heart affects each of
  them, both ways (links to the Liver page). Opening some lights up the related part of the heart.
- Show tab: see inside (see-through walls), heartbeat, blood flow, heart veins, labels, close-up, patient link, image.
- Links: `heart.html?c=cad|as&s=0..99&a=lad|lcx|rca|lm&w=prox|mid|dist&t=none|meds|stent|bypass|tavi|savr`; Copy patient
  link adds `patient=1`.
- **For cardiologist review**: the stages and their wording; the heart-attack timings; the areas fed by each artery (the
  build gives each piece of heart muscle to its nearest coronary artery: a typical right-dominant heart, not a patient's);
  the aortic stenosis numbers per stage (2020 ACC/AHA: severe = 4 m/s or more, 40 mmHg or more, 1.0 cm² or less; the
  healthy, sclerosis and in-between example values are illustrative); the organ texts; the drawings; the graft routes.
  Data built by `npm run build:heart` (scripts/build-heart.mjs, `public/heart/`, about 1 MB).

## Vessel and valve check (`npm run check:vessels`, v0.55.0-preview)

`scripts/check-vessels.mjs` checks the whole-body model (male and female; `--dir` for another copy) for arteries and
veins that are broken, floating loose or cut off from the rest of the circulation, and that the heart valves and coronary
arteries sit where they should. It measures gaps between parts (vertex to vertex, after welding BodyParts3D's repeated
vertices); over 0.8 cm fails, over 0.3 cm warns.
- every vessel must touch another vessel (or the heart wall, for the pulmonary and cardiac veins);
- both ends of each main named vessel (aorta, carotids, vertebrals, basilar, subclavians, axillary, brachial, iliacs,
  femorals, popliteals, renal arteries, venae cavae, jugular, brachiocephalic, subclavian, iliac, femoral and popliteal
  veins, portal vein, pulmonary trunk) must meet another vessel;
- vessels that touch form groups; a group not joined to the heart's main tree fails if it has 5 or more vessels or holds
  a main named vessel;
- the left main and right coronary arteries must start at the ascending aorta; every aortic and pulmonary cusp must sit
  in its own root (ascending aorta, pulmonary trunk) and touch its neighbours; the mitral and tricuspid leaflets must
  touch the ventricle wall or atrium and each other; the papillary muscles must touch the ventricle wall.

It checks that parts are whole and joined, not that they follow the right course or look right: a person still needs to
look. Run on the body as it was, it fails 7 times: BodyParts3D leaves out the upper common carotid arteries, the carotid
fork and the external carotids (a 6 cm gap below the internal carotids) and the first part of both vertebral arteries (a
5 cm gap above the subclavians), so the 151 arteries of the brain were cut off from the heart. `npm run bridges:vessels`
(scripts/add-vessel-bridges.mjs) now draws these in on both sides, in `public/body` and `public/body-female`, named
"(drawn in)": the upper common carotid, the carotid fork at about the upper edge of the thyroid cartilage with the
carotid bulb, the first part of the external carotid, and the first part of the vertebral artery from the first part of
the subclavian. After that: 0 fail. Warnings left, for a person to judge: the internal jugular veins end below the skull
(BodyParts3D has no dural venous sinuses); the left main coronary artery stops 3 mm short of the aorta; a renal artery
branch (0.58 cm), the left inferior epigastric artery (0.39 cm) and the right suprarenal vein (0.33 cm) do not quite
touch; the dorsal arteries of the penis join nothing because the internal pudendal arteries are not in BodyParts3D.
All 11 valve cusps and leaflets and 5 papillary muscles pass (gaps 0.04 cm or less). An independent review (AI
cardiologist and code reviewer) checked the method, the drawn-in vessels and the heart texts; its fixes are in. The
region pages (leg, hand, shoulder, spine, head) have their own vessel models and are not part of this check yet.

## Liver Fibrosis (`liver.html`, v0.43.0-preview)

The first organ condition in the app. One slider moves the liver from healthy (**F0**) through mild (**F1**), significant (**F2**) and advanced fibrosis (**F3**) to cirrhosis (**F4**); each stage has its own range (early, middle, late), and F0 to F4 buttons jump to the middle of a stage. Play moves slowly towards cirrhosis.

- **3D liver** (BodyParts3D liver segments, caudate lobe, gallbladder, spleen; portal vein, hepatic veins and IVC under Show > See the blood vessels inside). It stays smooth through F2, as a real liver does; from late F3 the surface turns uneven and firm, and in F4 it becomes nodular with scar bands, the right lobe shrinks, the caudate lobe grows and, late in F4, the spleen enlarges (portal hypertension). Nodules are drawn larger than life; smaller (micronodular) for fatty liver or alcohol, larger for hepatitis.
- **Microscope view**: a few lobules with central veins and portal areas. Fatty liver or alcohol: fat droplets and zone 3 ("chicken-wire") scar from F1, portal scar from F2. Hepatitis B or C: portal scar from F1. Then spikes (F2), bridges (F3) and nodules ringed by scar (F4).
- **Ranges** for the stage on screen: liver stiffness by FibroScan in kPa (fatty liver: Eddowes 2019, F2 8.2, F3 9.7, F4 13.6; hepatitis C: Castéra 2005, F2 7.1, F3 9.5, F4 12.5), the MASLD risk zones (below 8, 8 to 12, above 12 kPa; FIB-4 1.3 and 2.67, 2.0 at 65 or older; ELF 7.7 and 9.8; EASL-EASD-EASO 2024, AASLD 2023) and, at F3 and F4, Baveno VII (10, 15, 25 kPa). The Ranges tab (clinicians only, hidden with `?patient=1`) adds METAVIR, NASH CRN (F1a/F1b, or F1c), approximate Ishak and Laennec (4A/4B/4C across the F4 range).
- Links: `liver.html?s=0..99&cause=masld|viral`; Copy patient link adds `patient=1`.
- **For hepatologist review**: all cut-offs; Ishak and Laennec equivalents and the Baveno 10 and 15 kPa wording (marked '?'); the drawings; the size of the lobe and spleen changes. Data built by `npm run build:liver` (scripts/build-liver.mjs).

## Moving the hand, fingers and head (Move panel, v0.38.0-preview)

The **Hand** and **Skull and face** pages have a **Move** button next to Display. It bends the model in place: bones turn at
their joints, and the skin, muscles, tendons, vessels, nerves, cartilage and ligaments bend with them. Everything else keeps
working on a moved model: tapping parts, labels, Injury mode (injuries can be placed on a bent finger and stay on it), share
links, patient links, cases and saved images (the position is saved with them).

**Hand** (`hand.html`)
- Quick positions: **Straight**, **Fist**, **Point**, **Pinch**, **Spread**, and **Open and close** (plays a fist opening
  and closing).
- **Wrist bend**: 70° back (extension) to 80° toward the palm (flexion). **Wrist tilt**: 30° toward the little finger (ulnar
  deviation) to 20° toward the thumb (radial deviation). The motion is shared about half and half between the joint of the
  radius with the first row of wrist bones and the joint between the two rows (centre in the head of the capitate).
- **Fingers**: **All** or one finger (Index, Middle, Ring, Little); **Curl** 0 to 100% (at 100%: knuckle 90°, middle joint
  100°, end joint 80°; the end joint starts a little after the others). **Spread** up to about 20° at the little finger.
- **Thumb**: **Across palm** (opposition: the thumb metacarpal swings across the palm toward the ring and little fingers and
  turns its pad toward them, up to about 50° of turn) and **Bend** (thumb knuckle up to 55°, end joint up to 80°).
- Forearm turning (palm up, palm down) is not in this version.

**Head** (`head.html`)
- Quick positions: **Straight**, **Chin down**, **Look up**, **Turn left**, **Turn right**, **Open mouth**, and **Turn side to
  side** (plays a slow head turn).
- **Nod**: 50° chin down (flexion) to 60° looking up (extension). **Turn**: 80° each way. **Tilt**: 45° ear toward each
  shoulder. Only the skull, C1 and C2 are in this model, so each movement is split: the joint between the skull and C1 takes
  about 22% of flexion and 25% of extension (nodding), 4% of turning and 10% of tilting; C1-C2 (around the dens) takes about
  12% of flexion and extension, 50% of turning and 6% of tilting; the rest happens lower in the neck (C3 to C7, not in the
  model) and is drawn as a smooth bend of the neck below C2. The panel says how many degrees each top joint takes.
- **Jaw open** 0 to 100% (about 48 mm between the front teeth): the lower jaw turns about 28° at its joints, and from about a
  quarter open the condyles glide forward and down onto the eminence (about 1.5 cm at full opening). The jaw joint discs
  glide forward with them, as a normal disc does. The hyoid follows the jaw by
  about a third.

**For doctor review**
- All ranges above (typical adult active ranges, rounded) and the split of each head movement between C0-C1, C1-C2 and
  the lower neck.
- Joint centres are worked out from the bone shapes (inside the head of the bone before each joint); the wrist uses a fixed
  half-and-half split between its two rows in every direction.
- The finger curl ratios (knuckle, middle joint, end joint) and the opposition path of the thumb.
- Jaw opening: how much the jaw turns before it glides, the glide length and direction, and the disc moving with the condyle.
- Soft tissue is bent by blending between the nearest bones (illustrative): it does not slide, wrinkle or show tendons
  gliding; at the extremes the skin can look stretched (for example the thumb web at full opposition) and a vessel can
  show through the skin there.

## Skull and Face Explainer (`head.html`)

Pick **Skull and face** from the body-part menu (or open `/head.html`). It shows the skull, face and jaw with the top of the neck.
Both sides are scanned, so there is no left/right switch. **Spread apart** pulls the skull bones apart.

- **Go to…**: head, face, eye socket, jaw and teeth, jaw joint (TMJ), top and back of the skull, base of the skull (from below).
- Scanned (BodyParts3D): the frontal, parietal, temporal, occipital, sphenoid and ethmoid bones, nasal bones, upper jaw, cheekbones,
  palatine bones, vomer, lacrimal bones, lower jaw, upper and lower teeth, hyoid, atlas and axis; the brain (cerebrum, cerebellum,
  brainstem), the eyes, optic and eye nerves, the arteries of the brain; eye, upper neck, floor of the mouth, tongue and soft palate
  muscles; the skin of the head with the ears. Turn on **See through bone** to see the brain inside the skull.
- Modelled: the two jaw joint (TMJ) discs. Not in this version: the chewing muscles (masseter, temporalis) and the face muscles.
- Injuries (**preview, waiting for doctor review**): fractures of every skull and face bone (broken nose, cheekbone and orbital floor
  fractures, jaw fractures, skull fractures, depressed fractures), broken teeth, dens fractures, and a displaced or torn jaw joint disc.

Built by `scripts/build-head.mjs` into `public/head/` from `data/bodyparts3d/head-extra.*` (`scripts/extract-region.mjs <model> head`).

## Whole-body explorer (`body.html`)

Open **Whole body** from the leg app (or `/body.html`). It shows the full BodyParts3D adult male model, about 2,200 parts.

- **Systems** panel: switch skin, muscles, skeleton, ligaments and tendons, brain and nerves, arteries, veins, organs, and eyes and ears
  on or off. Each system downloads the first time it is switched on (the skeleton is about 3 MB, muscles about 7 MB).
- **Tap a part** to see its name and system. Then use *Zoom to it*, *Show only this* or *Hide it*. *Glass focus* turns everything
  else see-through. *Show all parts* brings back hidden parts.
- **Find a part**: type a name such as `left femur`, `stomach` or `vagus`.
- **Go to…** flies to a region (head, chest, abdomen, pelvis, right shoulder, elbow, hand, knee, foot).
- Injury mode is on the right leg only for now; right knee parts link to it.

The body data is built by `scripts/build-body.mjs` from the npm package `@dagno/anatomy-model` 0.1.2
(BodyParts3D 4.0 simplified for the web, CC BY 4.0) into `public/body/`.


**Male / Female** (next to the title) switches the whole-body explorer between the male BodyParts3D body and a female body
(**preview, waiting for doctor review**). The female body is made from the same detailed parts by `scripts/build-body-female.mjs`:
- the pelvis is reshaped toward typical female proportions (wider lower pelvis and pubic arch, rounder inlet, broader sacrum),
  with the hips, soft tissue and skin around it;
- the male reproductive organs and male urethra are removed; the uterus, ovaries, fallopian tubes, vagina and breast
  (mammary gland) tissue come from the Human Reference Atlas 3D reference organs (HuBMAP, CC BY 4.0, via open-anatomy-3d);
  a short female urethra is modelled;
- the pelvis (hip bones, sacrum, coccyx), the hip, knee, ankle and rear-foot bones, their joint cartilage, the four knee
  ligaments (ACL, PCL, MCL, LCL) and 38 hip and leg muscles a side are a real woman's: the Visible Human Female lower-limb
  models (Center for Orthopaedic Biomechanics, University of Denver; Andreassen et al., Sci Data 2023; CC BY 4.0), fitted
  to this body by `scripts/vhf-place.mjs`. The pelvis is fitted as one piece; the thigh and shin bones are placed by their
  joint centres and stretched along their length to the body's leg length, so the hip and knee joints stay closed; the
  foot hinges on the ankle axis. Muscles follow the bones around them. The dataset's muscles are the fleshy bellies, so the
  reference body's tendons are kept at their ends; its forefoot is one fused model, so the separate metatarsals and toe
  bones stay the reference body's;
- the skin is smoothed over the groin and raised over the breast tissue. Height, build and face stay those of the
  reference body. (The ready-made female body in open-anatomy-3d was tried first, but its pelvis and hands are distorted.)

## Bone health meter (v0.34.0-preview)

A **Bone health** slider shows bone thinning (osteopenia and osteoporosis) on every 3D page: the leg, hand, shoulder,
spine and skull pages (**Display → Bone health…**) and the whole body (**Bone health** in the toolbar).
Glide it from **Healthy** through **Osteopenia** and **Osteoporosis** to **Severe**:
- Every bone turns paler and chalkier, with only a faint fine grain on the outside: a thin bone looks almost normal from
  outside (v0.35: the earlier dark surface spots were removed because they looked like a tumour or infection). The bone
  loss itself is shown in the magnified picture.
- A magnified **Inside the bone** picture shows the outer shell (cortex) thinning and getting holes, and the inner mesh
  of struts (trabeculae) getting thinner and then breaking, with fat replacing marrow.
- The card names the stage, explains it in plain words, gives an illustrative DXA **T-score** (healthy about +0.5,
  osteopenia −1 to −2.5, osteoporosis −2.5 and lower, down to about −4) and lists where fragility fractures happen
  (wrist, hip, spine, upper arm).
- At the severe end (from about 80 % of the slider), **T7, T12 and L2 collapse at the front into wedges** (compression
  fractures), tinted orange, on the spine page and the whole body. The discs next to them follow so no gap opens.
- Share links and cases keep the level (patients get a **Bone** button to reopen the card); `?bone=0..100` opens the
  page at that level (for screenshots).

**For doctor review:** it is an illustration, not a model of real bone. Points to check: the stage cut-offs and T-score
scale on the slider (0, 20, 50, 80 % = +0.5, −1, −2.5, about −3.4), the stage wording, the outside of the bone being
shown as porous (in reality the outer surface changes little; the loss is mostly inside), the choice of collapsed
levels (T7, T12, L2, picked apart so each disc follows only one) and how much they collapse (30 to 45 % of the front
height), the discs next to a collapsed vertebra getting taller at the front instead of the spine bending forward
(real wedge fractures tip the spine into a rounded back), and the "4 cm or more" height loss sentence.

## Healing week by week, with complications (v0.45.0-preview, for doctor review)

On the injury card, **Healing week by week** opens a timeline for the injury being explained (fractures, ligament, tendon and
muscle injuries, wounds, nerve injuries, dislocations, joint replacements and ligament reconstruction).

- **Slider and play button** from the day of the injury to 1 to 2 years (day 0, day 3, weekly to week 4, then wider steps).
  The stage is named (for a break: bleeding and swelling, soft bridge, hard bridge, joined, reshaping) with a plain-language
  sentence and, for bones, what an X-ray would show.
- **On the model**: the break line fills in, and a collar of new bone (callus) grows around the break and slims down again
  during remodelling. Soft callus is grey-blue and see-through; it turns bone-coloured as it hardens. In **X-ray** view it is
  faint at first and bright once mineralised. A displaced break is shown lined up while it heals. With a plate and screws the
  collar is smaller (rigid fixation heals with little callus). A soft-tissue injury looks smaller and milder as it heals;
  injuries that do not heal on their own (complete cruciate tear, meniscus) stay as they are.
- **Milestones** follow the treatment chip: cast, brace, plate, screws, rod or replacement (for example cast off, some weight
  on the leg, full weight, desk work, heavy work or sport; for a replacement: walking with a frame, stitches out, driving).
  Leg, arm and other regions get different wording. Each shows its typical range; tap one to jump to it.
- **How long**: each bone has a typical adult union range (by the common injury it came from, else by bone; long bones heal
  faster near their ends); the severity meter places the injury inside that range.
- **Complications** (the clinician picks one to show): slow healing, non-union, malunion, infection, DVT (leg), stiffness,
  metal loosening or breaking, avascular necrosis (hip, scaphoid, talus), later arthritis (breaks into a joint), CRPS and
  re-tear. Shown calmly: what it is, what to watch for, and what changes on the model (non-union keeps the line open with a
  thin collar; malunion heals out of line; infection adds a red inflamed area; implant problems tint the metal orange).
- **Patient links** keep the week and the complication; the patient can move the slider but does not see the complication
  picker or the clinician box.
- **Clinician box** (hidden on patient links): the range used, why the marker sits where it does, the complication rate and
  sources. Times are typical teaching values; '?' marks figures not yet re-checked against their source (the PubMed Central
  pages for Zura 2016 and Grindem 2016 were blocked from here). Sources: Royal Children's Hospital Melbourne fracture
  education; StatPearls Fracture Healing Overview; Zura et al. JAMA Surg 2016 (non-union); Grindem et al. BJSM 2016 (ACL
  return to sport).

**For doctor review**: every union range and milestone timing in `src/healing.js`, the complication wording and rates, and
the look of the callus at each stage. Not modelled: children's faster healing, bone-specific weight-bearing rules, a DVT
clot drawn in the vein, avascular necrosis on the model.

## The injury card, Before / After and the patient story (v0.40.0-preview)

From the product and experience audit of v0.39 (the "two-minute exam room" test).

**Injury card at the top of the panel.** The injury being explained (the last one picked, placed or drawn) is pinned above
the steps, with everything a consult needs in a few taps:
- **How bad**: Mild, Moderate and Severe buttons (the meter at 15, 50 and 85), with the fine slider under them.
- **Treatment**: chips for the treatments that fit this structure (Plate, Rod (nail), Screws, Cast, Brace, Graft,
  Replacement). A chip puts the part straight onto the injury, with no "tap the spot" step; tap another chip to swap,
  or the same one to take it off. One treatment per structure from the chips (the list still allows more). Metal parts turn on
  see-through bone, as before.
- **Before / After treatment**: appears once a treatment is on. Before hides the treatment parts, so a fixed break shows out
  of line again; After shows them. Changing anything else goes back to After first. Links and cases always keep the treatment.
- After a quick pick or a new injury, the long list of injury types folds behind **Other injury types for the …**.
  The list below the card ("Injuries shown") leaves out what the card already shows.

**Patient links.** A patient link now opens with a short replay: the whole leg (or arm, spine, head) with the numbers on it,
then a flight into the clinician's view; with a treatment on, it starts at Before and turns to After. **Play the
explanation** replays it, and the Before / After switch is there for the patient too. **Keep this explanation**: Send to my
family (the phone's share menu), Copy link and Save picture, with "This link is your copy. Nothing about you is stored on our
server".

**Smaller fixes.** Ask AI sits low on the right on iPad and desktop (it used to sit in the middle of the view) and hides
while the Display panel, ⋯ menu or a dialog is open (on iPhones it covered the panel's Close button). The panel's Back
(leave the spot or drawing step) is now **Cancel**, so it cannot be confused with the Back view button. **Clear all** is a
quiet text link. Close, Undo/Redo and remove buttons are at least 44 px on touch screens. The gesture hint sits bottom left
above the toolbar (it ran under the toolbar on desktop). On phones the data credit folds behind **Credits**.

For doctor review: the wording "Before" / "After treatment" and of the patient replay.

## Frozen shoulder, trigger finger and De Quervain's (v0.48.0-preview)

Three common clinic conditions that needed new (modelled, simplified) anatomy:

- **Shoulder joint capsule** (`shoulder.html`): a loose sleeve from just outside the labrum to the neck of the humerus, with its
  slack lower fold (axillary pouch). New type **Frozen shoulder (adhesive capsulitis)**: the whole capsule tightens round the head
  (the pouch shrinks) and turns inflamed red; quick pick **Frozen shoulder** (hides the cuff and biceps tendons to show it).
- **A1 pulleys** (`hand.html`): a short band over the flexor tendons on the palm side of each knuckle, thumb and four fingers.
  New type **Trigger finger**: the pulley at the tapped knuckle thickens and reddens; quick pick **Trigger finger** (ring finger).
- **First dorsal compartment** (`hand.html`): the tunnel over the radial styloid for abductor pollicis longus and extensor pollicis
  brevis. New type **De Quervain's tenosynovitis**: the tunnel swells; quick pick **De Quervain's tenosynovitis**.

Each has its own recovery plan (freezing, frozen and thawing phases; splint, injection or release). Built in
scripts/build-shoulder.mjs and scripts/build-hand.mjs (the shoulder and hand data are rebuilt). The tendons themselves are the
BodyParts3D muscles, which are hidden in Injury mode, so the pulley and tunnel are drawn on their own.

For doctor review: the shapes and positions (pulley size, tunnel length, capsule extent), the wording and the phases and times.

## Recovery plan, home exercises and printed handout (v0.47.0-preview)

The injury card has **Recovery plan and exercises ›** (patients see **Your recovery plan and exercises ›** in their link). It
opens the journey for that condition, step by step with typical times: injury, treatment (an operation or not), early rehab,
strength, and return to work or sport with the usual criteria. Where both routes are common (ACL, meniscus, rotator cuff,
arthritis, fractures, carpal tunnel, sciatica, ...) a switch shows **Without an operation / With an operation**; it starts on the
operation when the structure carries a plate, nail, screws, graft or replacement, and the clinician's choice is kept in share
links. Each stage lists its **home exercises** (62 in all, each with plain steps and a dose). **When to get help** gives the red
flags for that body part.

**Print handout** prints (or saves as PDF) one to three pages: the 3D picture, what it is, the journey, the exercises with their
steps, when to get help, a box for the clinician's notes and a QR code that opens the patient link of the same view.

30 plans cover the quick picks (ACL, meniscus, knee sprains, tendon ruptures, ankle sprain, Achilles and patellar tendinopathy,
plantar fasciitis, knee and hip arthritis and replacement, hip fracture, leg and arm fractures, rotator cuff, cuff tendinopathy,
shoulder instability, tennis/golfer's elbow, carpal tunnel, hand arthritis, arm sprains, low back pain, sciatica, stenosis, neck
pain, spine/rib/pelvis fractures, muscle strains, dislocations, children's fractures, face and skull); other injuries use the plan
for their kind of tissue and body part (src/recovery.js).

For doctor and physiotherapist review: all of it, in particular the times, return-to-sport criteria, which exercises go with
which stage, the doses, and the red flags.

## Home exercises on the whole body (v0.62.0-preview, for therapist review)

Suri asked (Dec 9) for the exercises to play on the full body, sitting, standing or lying, not one body part, and for the body
to look muscular with the muscles clearly visible.

- **Body Explorer moves**: `src/body-rig.js` measures 20 joint centres from the model's own bones (hips, knees, ankles,
  shoulders, elbows, wrists, knuckles, finger middle joints, L5/S1, T12/L1, C5/C6) and skins every pack on the GPU (each vertex
  follows one segment, or a blend of two across a joint; bones follow their own segment whole). Pose values: trunk bend/side
  bend/turn, neck, lying on the back or side, and per side shoulder, elbow, forearm turn, wrist, fingers, hip, knee, ankle.
  The body is set on the floor, the seat or the mat from its own resting points (heels, balls of the feet, sitting bones, back).
- **Props**: floor, chair, table (set at elbow height), wall (behind or in front), step (15 cm) and mat (`src/body-ex-mode.js`).
- **All 25 exercises** (`src/body-exercises.js`): carpal tunnel ones sitting at a table or standing, kneecap ones lying,
  side-lying or standing. The hand or leg movement of each exercise is carried over to the right arm or leg; the rest of the
  body is placed by hand per exercise (left arm resting, other leg bent, trunk lean in squats).
- **Muscular look**: while an exercise plays, the muscles are the main layer, each muscle a slightly different shade and
  darker toward its edges, with the skin only as a faint outline. The worked muscles glow red or yellow as before; the median
  nerve and the roof of the carpal tunnel are drawn on the arm (the whole-body model has neither) and show through.
- **Real face, no private parts (Suri, Dec 9)**: during exercises the head and neck are solid skin with hair, eyes and lips (no bare skull). The blur of private parts is gone everywhere: instead the genitals are left out of every model (`src/private-off.js` smooths the skin there into a plain, mannequin-like shape; genital organs and pubic hair are hidden), on the Body Explorer, the pain map and the leg and spine pages.
- **Own page (Suri, Dec 9)**: `exercises.html` ("Home exercises" on the home page) lists every exercise on the left, grouped
  carpal tunnel / kneecap pain, with where it is done and how many times. Tap one and the standing body plays it; the list
  stays open on a computer and steps aside on a phone (the player's X brings it back). `exercises.html?ex=<id>` opens one.
- **Where**: "Show me on the 3D body" in every recovery plan opens the Exercises page (the close-up on the hand or leg page
  stays as a second button); the Exercises menu on the Body Explorer also goes there.
- **Limits**: the fingers bend as one (no single-finger or thumb movement on the whole body: use the close-up), the forearm
  turns as a whole, muscles do not bulge, the bridge and quad-stretch hand positions are approximate, the moved body cannot be
  tapped to pick a part. Tested in Chromium only.

## Animated home exercises on the 3D hand and leg (v0.62.0-preview, for therapist review)

Home exercises now play on the app's own 3D hand, position by position. Open a recovery plan (for example **Carpal tunnel
syndrome** → **Recovery plan and exercises**), open a stage's exercises and press **▶ Show me on the 3D hand**; on the hand
page the **Move** panel lists the same exercises, and `hand.html?ex=<id>` opens one straight away (a recovery plan on another
page opens the hand page this way).

- **Player** (right side; under the model on a phone): the cue for each position ("2 of 6"), a hold countdown, the
  repetition count, ◀ / Play / ▶, **Quick look** (holds shortened, for explaining in clinic) or **Follow along** (real hold
  times, for doing it with the model), and **See inside** (bones, tendons and nerves instead of see-through skin).
- **Worked area in colour** (Suri, Dec 7): yellow = the nerve or tendons that glide; red = the muscle that is stretched or
  working, and the tight spot (the roof of the carpal tunnel). They glow more as the stretch increases and pulse while held.
- **Carpal tunnel programme**: median nerve gliding (6 positions), tendon gliding (5 fists), front and back of the forearm
  stretches, fist and spread, shake-out, thumb to each fingertip, grip, wrist bend, forearm turning. The carpal tunnel plan
  now has: take the pressure off (night splint, habits, cycling/climbing tips), stretches and gliding, injection, release,
  the first two weeks, getting strength back (scar massage, grip), back to sport and work.
- **New hand movements** in the rig (pose-rigs.js): each finger joint on its own (hook, tabletop and straight fists, fingers
  bent back), thumb pulled out, and forearm turning (`fr`). In this model the whole forearm turns about its axis; the radius
  does not roll over the ulna.
- **Kneecap pain (chondromalacia patella, runner's knee)** on the 3D leg: new recovery plan (calm it down, strengthen hip
  and knee, back to running, outlook) and 15 animated leg exercises: thigh tightening (the kneecap slides up), straight leg
  raise, heel slides, side-lying leg raise, clams, bridge, mini squats, wall sit, step-downs, step-ups, front thigh,
  hamstring and calf stretches, standing leg out to the side, standing hamstring curl. The kneecap glows yellow with the
  pressure behind it (brighter as the knee bends, so shallow squats show less); working or stretched muscles glow red.
  These also play from the ACL, meniscus, knee arthritis and other leg plans that use the same exercises.
- **Leg rig** (`pose-rigs.js` legRig, Move panel on the leg page): hip bend / out / turn, knee bend, ankle, thigh squeeze
  (kneecap up about 8 mm), and the body lying on the back or side for floor exercises. The kneecap rides round the end of
  the thigh bone at two thirds of the knee bend. The pelvis stays still, so in standing exercises the foot moves instead
  of the body, and in the bridge the thigh moves instead of the hips lifting. The private-parts blur follows the pelvis.
- Files: `src/exercise-anims.js` (positions, holds, worked structures), `src/exercise-player.js`, recovery.js (exercises,
  plans), main.js (wiring, see-through skin, camera, private region).
- **For review**: every position and cue, hold times and repetitions, the colour meaning, and whether stretches that bend
  the wrist far back belong in a carpal tunnel programme. Thumb to each fingertip is approximate (the thumb comes close but
  does not always touch), and the side-lying clam is approximate. Tested in Chromium only.

## Children's fractures (v0.46.0-preview)

Children's bones are softer and bend, and they grow from **growth plates** (layers of cartilage near the ends of the bones), so
they break in their own ways. Injury mode has seven new bone types on the long bones, the collarbone and the hand and foot bones:

- **Buckle fracture (child)** (torus): the thin wall is squashed into a ring-shaped bulge, no crack through.
- **Greenstick fracture (child)**: the bone bends, cracked open on the tapped side only; the far side holds like a hinge.
- **Growth plate: Salter-Harris I to V**: a pale band shows where the growth plate is (the model is an adult skeleton) and the
  break follows the classic pattern: I along the plate; II along the plate and out through a corner of the shaft side
  (Thurston-Holland piece); III along part of the plate and down into the joint; IV straight through shaft side, plate and
  joint end; V the plate crushed (darker band, no line). In I to IV the end piece slips a little, more when severe. Each line
  shows dark in the X-ray view, and the growth plate shows as a dark band there too.

A cast, nail, plate or screws on the same bone shows a greenstick or growth-plate break back in line. Eleven new quick picks:
leg (ankle growth plate SH II of the tibia, outer ankle SH I of the fibula, knee SH II of the femur, **slipped upper femoral
epiphysis** (SCFE), **toddler's fracture**), shoulder (**supracondylar elbow fracture**, drawn as Gartland II with the back of
the bone hinged; collarbone greenstick) and hand (**wrist buckle**, **forearm greenstick** of both bones, wrist SH II, little
finger SH II). Search finds them as "torus", "greenstick", "salter harris", "SCFE", "paediatric" and so on.

For doctor review: everything in this section, in particular the drawings on an adult skeleton, the direction each piece slips
(SH II toward its corner piece, SCFE backward and down), the healing times in the card texts, and the supracondylar wording.

## How bad is it? Severity meter and drawn fracture lines (v0.39.0-preview)

**Severity meter.** In Injury mode every injury card has a **Mild ↔ Severe** slider (not the after-treatment parts: plates,
nails, screws, casts, braces, grafts and replacements). The middle (Moderate) is the look each injury had before. Moving it
changes how big the injury is drawn and how far things move: a displaced break shifts and tilts from barely (mild) to well out
of line (severe); a dislocation goes from partly out (a subluxation) to fully out; a break in several pieces gets more and
larger pieces; bruises, strains, swelling, arthritis spurs, tendon and ligament damage, disc wear and bulges grow or shrink.
One drag is one Undo step. The setting is kept in share links, saved cases and the saved image (e.g. "(severe)"); patients
see "How bad: Severe" instead of the slider.

**Draw the fracture line.** Pick a bone, then **Draw the fracture line**, and drag along the bone where the crack runs, as on
the X-ray. Dragging beside the bone still turns the view. Each line is tidied when you let go (evenly spaced, smoothed, laid
back on the bone) and shown at once as a clean, slightly jagged crack; draw again to add a branch, **Undo last line** to take
one back, **Done** to finish (**Back** cancels the drawing). The severity slider then sets the kind of break: **mild** = a
hairline crack, **moderate** = the crack opens a little, **severe** = an open, displaced break (the bone on one side of the line
steps up and away). The crack shows in the X-ray view as a dark line. A plate, nail, screws, cast or replacement on the same
bone shows it as a healing hairline again.

For doctor review: the severity ranges (how far a severe break or dislocation moves, how large a severe bruise is), the step-off
direction of a severe drawn break (always the side to the right of the drawing direction, outward and away), and the wording of
the three drawn-fracture stages.

## More operations in After treatment (v0.51.0-preview, for doctor review)

22 new quick picks show common operations and injections. Open one, then use **Before / After** to compare. Each one is also a chip on the injury card (Repair, Trim, Injection, Fusion, Cement, Wiring, Pins, Frame, Release, Discectomy). The models are simplified, for patient education only.

- **Leg:** meniscus repair (stitches and all-inside anchors), partial meniscectomy (trimmed edge), knee joint injection, Achilles tendon repair, hip labral repair (anchors), kneecap tension-band wiring, shin external fixator, plantar fascia injection.
- **Shoulder and elbow:** rotator cuff repair (double-row anchors), Bankart (labrum) repair, shoulder injection under the acromion, olecranon tension-band wiring.
- **Hand and wrist:** wrist pins (K-wires), carpal tunnel release (cut ligament), trigger finger release (opened A1 pulley), skier's thumb (UCL) repair with an anchor.
- **Spine:** lumbar fusion (pedicle screws, rods, cage and bone graft), kyphoplasty (cement in the collapsed vertebra), microdiscectomy (lamina window, disc fragment removed), epidural and facet injections, ACDF neck fusion (cage and front plate).

For doctor review: needle angles and entry points, anchor numbers and positions in the cuff and Bankart repairs, screw trajectories in the fusion, wire placement in the tension-band wiring, cement volume in kyphoplasty, and the patient wording on each card.

## Patient X-ray overlay: trace a real break (v0.50.0-preview, clinicians only)

Lay your patient's X-ray over the 3D model, line the two up, and trace the break you see. The same break is built on the 3D bone, so you can turn it, change how bad it looks, add the treatment and send the patient a link.

1. **Display → Patient X-ray…** (or **Trace on the patient's X-ray…** while drawing a fracture line). Choose a JPG or PNG: an exported image, a screenshot from the viewer, or a photo of the film or screen. On a phone or iPad there is also **Take a photo of the film**.
2. The picture appears see-through over the model, and the model switches to the X-ray look so bones are easy to match. Turn the model with Front / Inside / Outside or by dragging, then **Move picture** (drag to move, pinch or scroll to size, twist with two fingers to turn). **Line up the picture** has Size, Turn, Contrast, Mirror (left/right), Invert (for a negative or a photo of a light box) and Fit.
3. **Trace the break**: tap the broken bone, then drag along the line you see on the X-ray. The line shows in yellow above the picture, and the crack is built on the 3D bone when you let go. Draw again for a branch, **Hide** to check the 3D bone, **Done** to finish. Then use the injury card as usual (How bad, treatments, Before/After, Share).

**Privacy.** The picture stays in this browser tab. It is opened with a local file link, never uploaded, never written to storage, and never put in share links, QR codes, saved cases or downloaded images (only the 3D model and the injuries you made go into those, and the app says so if a picture is open). It is cleared when you close the X-ray box or leave the page. The app does not read or judge the X-ray: the clinician traces what they see, and the 3D break is an illustration, not a reading of the film. Patients never see this tool.

**For doctor review**: the wording in the X-ray box (privacy line and "Show it only with your patient's permission"; should this be a tick box?), whether the model should switch to the X-ray look by default, and how closely a traced break should follow the film. Not built: DICOM files, automatic fracture finding from the picture (that would be diagnostic software, with medical-device rules), side (lateral) and front views at the same time.

## Tendons and ligaments in yellow, also in the X-ray view (v0.56.0-preview)

**In every view** tendons and ligaments are now a clear yellow so everyone can find them: ligaments (and the joint capsule, paler) lemon yellow, tendons (and fascia such as the IT band, paler) golden yellow. Injuries still draw on top in their usual colours. Nerves stay their paler cream-yellow. The whole-body page uses the same two yellows.

A real X-ray shows bone and metal, not tendons or ligaments, so a patient often cannot see on the film what was torn. In the **X-ray view** (Display → X-ray view, or `?radio=1`) the tendons and ligaments are now drawn as coloured outlines over the bones, in the same yellows: **ligaments lemon yellow** (ACL, PCL, MCL, LCL, ankle ligaments, finger and wrist ligaments, spinal ligaments; the joint capsule fainter), **tendons golden yellow** (patellar, quadriceps, Achilles, rotator cuff, biceps, finger tendons; broad sheets like the IT band fainter), and **the injured part red** (a torn ligament or tendon with its frayed fibres, and also a torn meniscus or labrum, a herniated disc or a torn muscle). Bones keep the X-ray look, so breaks and implants still read as on a film.

- It is on whenever the X-ray view is on. **Display → Tendons & ligaments** (shown only in the X-ray view), or **Hide** on the key, turns it off; `?soft=0` in a link opens with it off, and share links and cases keep the choice.
- A key on the picture says what the colours mean and that a real X-ray does not show them (on phones: "Not on a real X-ray"), so patients are not misled.
- Works on every page with the X-ray view: leg, hand, shoulder and elbow, spine and pelvis, skull and face (which has no modelled tendons or ligaments, so only an injured disc shows).
- Muscles that BodyParts3D models with their tendon ends (for example the hamstrings) are not outlined, only the separately modelled tendons.
- **For doctor review**: the colours, whether it should be on by default, and whether menisci, labrum and discs should get their own outline colour when not injured.

## Where does it hurt? (`pain.html`, for patients)

A page for patients to show their doctor where they feel pain, on a plain 3D body (male or female).
- **Spot**: tap the body where it hurts. **Area**: drag over the body to paint a patch (small, medium or large brush);
  drag the background to turn the body. **Turn only** never marks.
- For each mark: how bad (0 to 10, coloured from yellow to deep red), what it feels like (sharp, dull ache, burning,
  shooting, tingling, numb, …), when it is worse, and a short note. The page names the place automatically
  (for example "Front of the right knee (kneecap)"); names use the patient's own right and left and are approximate.
- Also: when it started, and a message for the doctor.
- **Send to my doctor**: the phone's share menu (picture plus link), email, copy the text and link, or save a picture
  (front and back views with numbered marks and the list).
- **Undo** and **Redo** (arrows over the body, or Ctrl+Z and Ctrl+Shift+Z): each spot, each painted stroke, each removal and
  Clear all is one step, so one wrong stroke can be taken back and brought back again.
- The doctor opens the link and sees the same marks in 3D, read-only, with the list and message, and can tap a mark to fly to it.
- Everything is inside the link (`#p=...`) and the picture. Nothing is stored on a server, and the page asks patients not
  to type their name or other ID.

### From the pain map to the injury view (v0.44.0-preview)
- When the doctor opens a patient's pain link, **See it in 3D anatomy** lists one button per part of the body that has
  marks (for example "Right leg, marks 1 and 5", "Spine, chest and pelvis, mark 3"). Each opens that part's page
  (leg, shoulder and elbow, hand and wrist, spine, skull) in Injury mode, on the correct side.
- The marks appear on the page's skin in the same colours and numbers, and the camera flies to the first one.
  The **Patient's pain map** card at the top of the Injury panel lists the marks (place, level, what it feels like,
  when it is worse, the note), when it started and the patient's message. Tap a mark to fly to it.
- **Conditions to explain**: for the chosen mark, up to six common injuries on that page whose spot is nearest to it.
  A dot marks the ones that also fit how the patient describes the pain: tingling, numbness, burning or shooting
  pain move nerve, disc and stenosis conditions up; pain that started months ago or is stiff and aching moves
  arthritis and tendinopathy up; pain that started in the last few days moves tears, sprains and breaks up.
  Tap one to show it (as the Common injuries chips do); then use the injury card as usual. **Hide marks** and
  **Back to the pain map** are on the card.
- This is a shortlist to explain from, not a diagnosis: the clinician chooses. **For doctor review**: the ordering
  rules and which conditions show up for common pain places.
- How the parts line up: the pain map's whole body and each page share BodyParts3D bones, so a transform per page is
  fitted on matching bones (`node scripts/fit-pain-maps.mjs`; mean bone error 0.3 cm leg, 0.4 cm spine, 0.3 cm skull,
  0.5 cm hand, 1.5 cm shoulder) and each mark is then placed on the page's own skin. The female body's legs and pelvis
  are reshaped, so marks there can sit up to a few cm off. The marks travel in the link (`#pm=...`), never a server.

## Private parts (blurred unless a clinician shows them)

The genitals (male and female) are blurred everywhere they can be seen: the whole-body explorer (skin, and the male
organs and vessels), the skin layer of the Leg and Spine and Pelvis pages, and the patient's Where does it hurt? body.
The blur is drawn into the 3D picture itself, so saved images are blurred too.

- **Show them (clinicians):** Whole body: *Private parts: blurred* under the list of systems. Leg and Spine pages: the
  same switch in **Display**. Tap it twice (the first tap asks "Show private parts? Tap again"). It is off again every
  time a page is opened.
- **Patient links and website codes** stay blurred. Only when the private parts are shown at the time of sharing does
  the Share box offer a tick box, *Show the private parts in these links too*; it starts unticked.
- **Patient view:** has no switch, so a patient cannot turn the blur off. Where does it hurt? is always blurred; a pain
  mark there still shows as colour under the blur, and its number tag stays sharp.
- There is no sign-in yet, so the switch is a clinician setting, not a lock.

## On a clinic website (embedding) and patient links

The **Share** dialog also gives:
- a **patient link** (`?patient=1`): the same view and injuries, view-only, in a simpler patient layout. Patients get
  Front, Back, **My clinician's view** (back to exactly what was sent) and Labels, plus a card "1 injury marked by your
  clinician" that folds down to one line. Tapping a numbered tag or a structure explains it. There is no body-part menu,
  Home link, side switch, Display panel, search, Share or Cases, so a patient cannot leave the page or change the view
  by accident;
- **website code**: an `<iframe>` snippet to paste into a page of the clinic website, one for doctors and one for patients.
  Inside a website the page hides the Whole body link and shows **Open full screen** (opens the same view in a new tab).

Example: `<iframe src="https://knee.surendranag.workers.dev/hand.html?embed=1&patient=1" title="Hand Explainer" width="100%" height="640" style="border:0" allow="fullscreen; clipboard-write"></iframe>`.
Adding `#c=...` from a share link opens that exact view and injuries. Nothing about the patient is stored or sent anywhere.

**Embed kit (v0.49.0-preview).** `embed.html` is a builder for hospital and clinic web teams: pick the body part, injury,
severity, treatment, before or after, side and audience, add the clinic's name, logo and colour, see a live preview, and copy
a two-line snippet (`<script src=".../embed.js">` + `<knee-explainer injury="acl-tear" …>`), a plain iframe or a link.
Links take `injury=` (same as `pick=`), `severity=`, `treatment=`, `show=before|after`, `style=xray|see-through`, `side=`,
`view=`, `brand=`, `logo=`, `accent=` and `lang=`; branding shows only inside a frame. The page sends `ready`, `change`,
`select` and `state` messages to the host page and accepts `show`, `reset` and `getState`. All options: [EMBED.md](EMBED.md).
`privacy.html` is the privacy and security brief (data flow, HIPAA and GDPR, third parties, education-only stance,
accessibility, licensing; not legal advice). `public/_headers` sets the security headers.

## Running it locally

```bash
npm install
npm run dev            # local dev server
npm run build          # production build into dist/
npm run build:anatomy  # regenerate public/anatomy/* from scripts/build-anatomy.mjs
npm run build:hand     # regenerate public/hand/* (forearm and hand)
```

## How the anatomy is made

`scripts/build-anatomy.mjs` builds everything into a gzip-compressed, quantised binary in `public/anatomy/`
(centimetres, Y up, +Z front, +X inner/medial side of the right leg, knee joint line near y = 0, sole near y = -44,
top of the hip bone near y = 59). About 100 structures, 500,000 vertices, about 8 MB download
(positions, texture coordinates and triangle indices are delta-coded and byte-split before gzip).

- **Bones, muscles, blood vessels, skin and the IT band** are scan-derived meshes from BodyParts3D 4.0
  (`data/bodyparts3d/`), converted to centimetres and smoothed (Loop subdivision). The tibia and everything below it
  are lowered 3 mm to make room for knee cartilage and menisci; soft tissue follows that smoothly across the knee.
  Small parts missing from the region files (some foot and hip muscles, the vessels and the skin) come from the
  whole-body package and are extracted by `scripts/extract-leg-extra.mjs` into `leg-extra.{json,bin}`.
- **Cartilage** is generated as shells on the scanned joint surfaces: knee (condyles, trochlea, plateaus, kneecap),
  hip (femoral head, fitted as a 4.6 cm sphere, and the horseshoe of the socket), ankle (talar dome, tibial plafond,
  malleoli) and the foot joints (wherever two foot bones meet).
- **Ligaments, menisci, the hip labrum and capsule, the quadriceps, patellar and Achilles tendons, the plantar fascia and
  the nerves** are not in BodyParts3D as usable shapes, so they are swept along centre-lines placed on the scanned bones,
  muscles and vessels. The three hip ligaments are
  thickened bands lying on the capsule that thin out where they blend in. The hip capsule and the nerves are marked "simplified" in the app.

The earlier fully hand-built knee is kept in `scripts/build-anatomy-procedural.mjs`. Every shape is pending
review by a doctor.

### Attachment check (v0.42.0-preview)

`node scripts/check-attachments.mjs` (or `npm run check:attachments`) checks that every tendon, ligament and muscle
in the leg, shoulder, hand, spine and head models reaches the bone (or muscle) it should. The expected origin and
insertion of each one are listed in `scripts/attachment-spec.mjs`. For each end it measures the smallest gap between
the end of the structure and the expected part, and the share of that end that lies within 3 mm of it. Up to 2.5 mm
counts as touching, 2.5 to 6 mm as near, more as a gap, and the script fails if there is a gap. Ends that lie outside
a model (for example the spine end of the psoas in the leg model) are skipped.

`node scripts/shoot-attachments.cjs att.json out/` (with `npx vite preview --port 4173` running) takes a close-up
picture of every attachment: the structure and the bones only, a yellow dot on the structure and a cyan dot on the
nearest point of the part it should reach.

What it can and cannot catch: it finds a tendon or ligament that stops short of its bone. It does **not** judge how
an attachment looks. The v0.40 quadriceps problem passes it, because the scanned thigh muscles have thin tendon ends
that do reach the kneecap, hidden behind it; only the pictures (and a doctor) show that kind of problem. A real
surgeon pass is still needed before calling the anatomy doctor-ready.

## Credits

Bones, muscles, vessels and skin: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0
International (https://creativecommons.org/licenses/by/4.0/). Changes: cropped to the right leg, coordinates converted,
smoothed; see `data/bodyparts3d/README.md`. Source files via the npm package
`@somakine/bodyparts3d-musculoskeletal` (CC BY 4.0, geometry unchanged).

Fracture codes: AO/OTA Fracture and Dislocation Classification Compendium 2018 (Meinberg E, Agel J, Roberts C, et al.
J Orthop Trauma 2018;32 Suppl 1; https://ota.org/research/publications/fracture-and-dislocation-compendium). The
compendium allows use for educational and medical purposes without permission; commercial or for-profit use needs the
publisher's permission. Only the codes are used here: no figures or text are copied.

## Ask AI setup

Ask AI uses an AI model on your own computer, so answers are only as good as that model and can be wrong: education only.

- **Ollama on a Mac**: in Terminal run `launchctl setenv OLLAMA_ORIGINS "https://knee.surendranag.workers.dev"`, then quit
  and reopen Ollama (this lets this website, and only it, call Ollama; repeat after a restart of the Mac). Open the site in
  Chrome or Edge, allow access to apps on this device if asked, open Ask AI and press Connect. The panel picks a general
  model (it skips embedding and coding models); change it with the gear button. "Thinking" is turned off so answers start
  quickly.
- **LM Studio**: start the server in the Developer tab with *Enable CORS* on, and choose "LM Studio on this computer".
- **iPhone or iPad**: the page is https, so it can only reach an AI at an https address (for example a Tailscale address
  for the Mac). Plain `http://` addresses of other computers are blocked by the browser.
- Add `?chat=0` to a link to hide Ask AI, or `?chat=open` to open it at start.

## Versions

Each release is tagged (`v0.1.0`, `v0.2.0-preview`, …) and deployed to its own link so earlier versions stay available.

- v0.66.0-preview: **Exercises on a realistic athlete** (Suri, Dec 19): the male exercise body is now the athletic figure Suri made in Meshy (image to 3D: real face, hair, skin texture, black shorts), in place of the anatomy studio body; "See inside" still shows the anatomy, and `?figure=0` brings back the old studio body (the female page keeps it). The figure is built by `scripts/build-figure.mjs` (needs `npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer` and Python Pillow): 1M triangles simplified to 252k (Dec 19, Suri: keep the quality high), scaled to the 1.73 m body, then "unposed" from Meshy's stance (arms out 40 degrees, palms toward the body, legs turned in 15 degrees; fitted as rig pose values by matching the posed anatomy skin to the figure) into the rig's rest stance, with the seams where segments meet smoothed out; 45 MB becomes 3.2 MB (`public/figure/athlete.glb`, meshopt-compressed, 2048 px colour and normal maps). It moves with the same rig as the anatomy (`src/body-figure.js`, binding stored in the file as `_SEG`, made in Meshy's stance so the hands are never glued to the thighs: each point first follows its nearest segment, then the weights are smoothed over the skin so every joint blends as widely as the skin around it; dual-quaternion skinning keeps the shoulders and elbows full instead of pulling loose sheets out of the armpit; rebuild the figure when `src/body-rig.js` changes). Turning the palm up or down is spread along the forearm (none at the elbow, all at the wrist) so the elbow skin no longer twists into a knot. The worked muscles glow on the skin: each skin point takes the colour of the outer muscle under it (deep muscles by distance), with a softened edge, never on the shorts or hair; the drawn median nerve and carpal-tunnel roof still show through. Resting on the mat, table and pillow use the figure's own skin. The white soles Meshy left are tinted to skin. Dec 24 (Suri: "his face and body is not getting aligned", "across all the exercises", fix it for good): the binding was redone. The jaw and lower face had been bound to the chest (so the face bent apart from the head when the neck moved) and the top of the calf to the thigh (flaps behind a bent knee); now everything above the C5/C6 joint within the neck's width follows the head, knees, ankles, elbows, wrists and hips are split by a plane across the limb (so the shorts' legs follow the thighs), the blend round each joint is measured in metres (it was measured over the mesh, so the dense face got almost none), up to four segments per point are kept (`_SEG` + `_SEGW`; two made ragged edges where the largest pair changed), the inner side of a bent knee or elbow blends linearly so it folds in instead of bulging out in flaps, and the unposing is the exact inverse of the run-time skinning with the forearm turn spread the same way. Simplifying now keeps colour edges and folds (it had smeared the shorts' hem into a ragged pale edge), and the turned-in strip under the hems is painted the shorts' colour. Lying on the back, a low pillow goes under the head and the neck bends forward a little more so the face looks up (the thick hair tipped the head back). The floor and table checks use the skin exactly as drawn (`skinPoint`). New check, `npm run check:figure` (`scripts/check-figure.cjs`, with the dev server running): plays every exercise at every position and half-way between, measures the skin as drawn (head binding, torn or squashed skin, skin folding over, neck angle, sinking into or floating above the mat) and takes a phone-sized picture of each position with a contact sheet; it fails on the figure Suri saw (every exercise) and passes now. It cannot see limbs passing through each other or props, wrong poses, colour or camera framing on a real phone: look at the pictures. **For review**: the glow areas are where the muscle lies under the skin, not exact outlines.
- v0.65.0-preview: **Exercises: studio look and lying on the mat** (Suri, Dec 12, from fitness-app pictures): the exercise body is one solid light-grey figure with every muscle shape showing, dark shorts (and a sports top on the female body), only the worked muscles coloured, a light room, a dark mat and a soft shadow; the real face stays. The skin is drawn solid, its outer surface pulled in and its depth pushed back a few centimetres so the muscles show in front of it (`STUDIO` in `src/body.js`, `aOuter` in body-ex-mode.js); "See inside" keeps the anatomy view. Lying exercises now rest on the mat: after posing, the body is settled onto the mat from its real skin (`settle()`), lying flat (ox -90, hips slightly extended) with the arms on the mat; bridge re-posed (shoulders, head and feet down); side lying re-posed (hip and shoulder on the mat, lower arm forward, head on a pillow sized to the gap, neck side-bend `nl`). Muscles no longer tear into spikes: shoulder-blade muscles, trapezius and rhomboids blend trunk -> arm, the diaphragm and pelvic floor stay on the trunk, and muscles and skin round the hip and shoulder blend smoothly by distance along the thigh / upper arm (`bindPack`). Dec 13, after an artist review (Suri: "make the background like this"): a dark grey studio (gradient background, floor fading out, near-black mat, grey chair/table/wall), a lighter one-piece body (skin and muscles one colour, skin pulled in less, solid hands and feet, softer edge shading, a cool rim light round the outline), matte shorts, and new colours: red = working, blue = stretching, yellow = gliding, pink = problem area. Later on Dec 13 (Suri): the figure is a faceless mannequin (head moved onto a smooth egg fitted to the head, no eyes, hair, eyebrows or lips; `uHeadC`/`uHeadR`) and specimen brown, matte (no clearcoat or sheen), so the muscle shapes read clearly; the rim light stays on the skin only. Dec 14 (Suri): the real face is back (faceless kept behind `FACELESS`, off), toned to the brown body, with the eye irises showing (cornea and front chamber left out) and no white outer-ear or wrist-retinaculum blobs; each muscle gets its own shade, stronger edge shading and a darker skin between muscles so the shapes read clearly; muscles are 5-7 mm thicker on the trunk, arms and legs (about 15% more muscular). Later Dec 14 (Suri: "thighs and biceps are very thin"; anatomy-agent review): the source body is a lean scan (mid-thigh about 42 cm round, a fit adult about 54 cm), so in the studio look each limb is widened round its bone (`LIMB` in body.js, `setLimbs`/`girth` in body-ex-mode.js): thigh x1.26, calf x1.10, upper arm x1.26, forearm x1.15 (female 1.20/1.05/1.13/1.08), fullest at the muscle belly and back to normal near the knee, elbow, wrist, ankle, groin and armpit; settling on the mat uses the same widening. Then (Suri: thigh "too full", fix the review issues): thigh widening cut to x1.13 (female x1.07, 20% less girth area); upper arms 2.5 cm longer in exercise mode (`lengthenArms`/`armShift`, binding keeps the source joints `J0`); hands and feet no longer show tendons through the skin (no depth push there); female figure: hips 7% wider and short dark hair drawn on the scalp (the female head data has no hair); eyelid, tear-duct bits no longer show as white specks. Then (Suri: muscle fibres "protruded or broken" in movement; floor exercises should touch the mat with the right parts): in exercise views only the outer muscle layer is drawn (deep muscles such as the small back, neck, rotator and hip-rotator muscles sit a few millimetres under the outer ones and poked through when the body bent; they still show when an exercise works them, and in "See inside"), and the skin is fully matte with no rim light so no shiny specks show. Floor contact: lying flat the head now rests on the mat (neck bent back slightly), bridge keeps head, shoulders and both arms on the mat with only the hips lifted, side lying keeps the lower arm resting on the mat instead of sinking into it, and the hamstring stretch has both hands holding the raised thigh.
- v0.64.0-preview: **Smoother chest and arms on the table** (Suri, Dec 11): with the arm raised, the chest muscle (pectoralis major), latissimus dorsi and teres major now bend smoothly between trunk and upper arm instead of breaking into spikes (`SPAN` blend in `src/body-rig.js`); in table exercises the table top is set from the lowest point of the posed forearm, so the elbow and forearm rest on it instead of sinking in (`armLow()` in `src/body-ex-mode.js`); the table's near edge stays in front of the belly (`trunkFront()`); chest-wall, belly and back muscles (intercostals, obliques, back extensors) stay bound to the trunk so they no longer spike out beside the raised arm (`TRUNK_ONLY`); the white iliotibial tract is left out of exercise views unless the exercise works it, so the sitting thigh no longer shows a broken white strip.
- v0.63.0-preview: **Exercises page filters and conditions** (Suri, Dec 10): pick a condition (taken from the recovery plans, e.g. ACL tear, carpal tunnel, knee arthritis) and filter by body part, position, what you need and level; the list says how many of that condition's exercises are not in 3D yet. Each exercise shows a "Stop if" line and easier / harder versions (`src/exercise-info.js`, for physiotherapist review). "Show me on the 3D body" in a recovery plan opens the page filtered to that condition (`exercises.html?cond=<plan>&ex=<id>`). Physio review fixes in the same release: "Stop if" / pain-guide line chosen by condition (`COND_STOP`, `safety()` in exercise-info.js) plus a general chest pain / breathlessness line; surgeon's-limits, hip-precaution and brace reminders after breaks and operations; harder loaded versions say "once any break has healed"; own plans for mallet finger, cubital tunnel, torn biceps at the elbow, shoulder arthritis or replacement and elbow arthritis; De Quervain's thumb-to-fingertip moved to the strength stage; wall sit with the back on the wall and shins upright; new glow colours (orange working, teal stretching, yellow gliding, red only for the problem area) with the other muscles faded; side-lying leg raise no longer lights tensor fasciae latae, heel slides show the front thigh stretching, thumb muscles are the median-nerve ones; one-line wording fixes on 13 exercises.
- v0.62.0-preview: **animated home exercises on the 3D hand and leg** (carpal tunnel and kneecap pain programmes; moving leg with Move panel): a player with cues, hold timer, repetitions, Quick look / Follow along and See inside; the worked nerve, tendons or muscles glow yellow or red; full carpal tunnel programme (nerve and tendon gliding, stretches, after-release stages); new finger, thumb and forearm movements in the hand rig. Also on the **whole body** (Body Explorer sits, stands and lies down, with chair, table, wall, step and mat; muscular look). (v0.57 to v0.61 are other open pull requests.)
- v0.56.0-preview: **tendons and ligaments in yellow everywhere** (ligaments lemon, tendons golden), and **in the X-ray view** as yellow outlines with the injured part red, drawn as outlines over the X-ray-style bones, with a key that says a real X-ray does not show them; switch under Display, `?soft=0` to open with it off. (v0.54 was skipped; v0.55 is the heart page.)

- v0.55.0-preview: **heart** (`heart.html`): blocked heart artery to heart attack (pick the artery and where; the muscle it feeds turns short of blood, dies and scars), stent and bypass, narrow aortic valve with TAVI and valve surgery, details for each, and how other organs and the heart affect each other both ways; plus the **vessel and valve check** (`npm run check:vessels`) and the neck arteries drawn in where BodyParts3D leaves a gap (see "Heart" and "Vessel and valve check" above). **For cardiologist review**. (v0.51.0 is "more operations", PR #37; v0.56.0 is PR #39.)

- v0.53.0-preview: **tissue filter instead of the Layers slider**: the Display panel's Layers slider and Vessels and nerves button are replaced by on/off buttons for each tissue (skin, muscles, tendons, ligaments, cartilage, bones, nerves, blood vessels and so on) plus quick picks, on the leg, hand, shoulder, spine and skull pages. Old links and saved cases with a Layers setting still open the same view.

- v0.51.0-preview: **more operations in After treatment**: meniscus repair and trim, rotator cuff and Bankart anchors, Achilles and thumb UCL repair, hip labral repair, tension-band wiring (kneecap, elbow), wrist pins, shin external fixator, carpal tunnel and trigger finger release, lumbar fusion, ACDF, kyphoplasty, microdiscectomy, and knee, shoulder, plantar, epidural and facet injections (22 quick picks; see "More operations" above).

- v0.50.0-preview: **patient X-ray overlay**: open a patient's X-ray (file or camera) see-through over the model, line it up (move, size, turn, mirror, invert, contrast), then trace the break on it; the break is built on the 3D bone with the fracture-line tool. The picture never leaves the browser tab and is never in links, QR codes, cases or saved images (see "Patient X-ray overlay" above). (v0.43.0 is the liver page.)

- v0.49.0-preview: **embed kit and privacy brief** for hospital and clinic websites: the `embed.html` builder with live preview
  and copyable snippets, the `<knee-explainer>` web component (`embed.js`), deep links that open straight to an injury at a
  chosen severity with a treatment and before/after (`injury=`, `severity=`, `treatment=`, `show=`, `style=`), clinic
  name, logo and colour inside frames, messages to and from the host page, sandboxed snippets, security headers
  (`public/_headers`), and `privacy.html`. Quick-pick links now also work in the patient view. See [EMBED.md](EMBED.md).
- v0.48.0-preview: **frozen shoulder, trigger finger and De Quervain's** (from the two-surgeon review): modelled shoulder joint capsule, A1 pulleys and first dorsal compartment, three new injury types, quick picks and recovery plans. For doctor review.
- v0.47.0-preview: **recovery plan, home exercises and printed handout** (from the two-surgeon review): the journey from injury to return to sport for 30 conditions, 62 home exercises, a printable patient handout with a QR code. See "Recovery plan" above. For doctor and physiotherapist review.
- v0.46.0-preview: **children's fractures** (from the two-surgeon review): buckle, greenstick and growth-plate (Salter-Harris I to V) types and 11 quick picks, see "Children's fractures" above. For doctor review.
- v0.45.0-preview: **healing week by week** with complications on the injury card (see "Healing week by week" above). For doctor review.
- v0.44.0-preview: **pain map to injury view**: a doctor opening a patient's pain link can open the marks on the
  leg, shoulder, hand, spine or skull page, see them on the anatomy, and pick from the conditions nearest each mark
  (see "From the pain map to the injury view" above). Education only; for doctor review.
- v0.43.0-preview: **liver fibrosis F0 to F4** (`liver.html`): stage slider with a range inside each stage, 3D liver that turns nodular in cirrhosis, microscope view by cause, liver stiffness, FIB-4 and ELF ranges per stage, METAVIR / NASH CRN / Ishak / Laennec for clinicians (see "Liver Fibrosis" above). **For hepatologist review**.
- v0.42.0-preview: **attachment check**: an automatic check that every tendon, ligament and muscle reaches its bone (305 attachments in the leg, shoulder, hand, spine and head models), with a close-up picture of each (see "Attachment check" above). Found and fixed: the three bands of the inner ankle ligament (deltoid ligament) started under the tip of the inner ankle bone instead of on it; they now fan out from the inner face of the medial malleolus to the navicular, the heel bone and the back of the talus. Two left as they are, both expected: the serratus anterior's lower slips end 3 mm from the ribs (the shoulder model only has the upper ribs), and palmaris longus ends 5 mm short of the flexor retinaculum (it really ends in the palm's fascia, which is not modelled). **For doctor review**: all close-ups; the check cannot judge appearance.
- v0.41.0-preview: **quadriceps tendon joined up**. The tendon above the kneecap was a narrow 5 cm strip, and the four thigh muscles stopped in red, rounded ends beside it (their own thin tendon ends in the scan run hidden behind the kneecap), so the muscles looked cut off from the kneecap. The tendon is now one broad band from the top of the kneecap, curved around the thigh bone and fanning out to sit under the ends of all four quadriceps muscles, and each muscle turns tendon-coloured where it runs into it (musculotendinous junction). Same model on the Kneecap Movement page; the left leg is the mirror, so it is fixed too. Patellar tendon (kneecap to shin bump) checked: already joined at both ends. **For doctor review**: tendon width and length; the side sheets of the kneecap (medial and lateral retinaculum) and the joint capsule are still not modelled, so the sides of the thigh-bone ends show as bare bone.
- v0.40.0-preview: **injury card** pinned at the top of the panel (Mild / Moderate / Severe, treatment chips that place the implant on the break, **Before / After treatment**); patient links open with a short replay (whole part, then the injury, then before and after) and **Keep this explanation** (send, copy, save picture); Ask AI no longer covers the view or the Display panel; Cancel instead of a second Back; quiet Clear all; 44 px touch targets.
- v0.39.2-preview: hip replacement stem reshaped like a real tapered-wedge stem (wide at the top with a curved inner edge, flat front to back, rough coated top third, polished below), and the hip view opens wider so the whole stem shows. Knee replacement now keeps the kneecap and shows a white plastic button (dome with three pegs) on its back, the usual kneecap resurfacing; the knee view opens see-through. **For doctor review**: stem size and shape, whether to show kneecap resurfacing by default (some surgeons leave the kneecap unresurfaced).
- v0.39.1-preview: **X-ray view fixes**: zooming in close no longer turns the picture grey and blank (the private-parts blur mistook a region behind the camera for one right in front of it and blurred the whole screen). Hairline cracks, stress fractures and drawn fracture lines now show as a dark line through the bone on the X-ray view. Cracks in foot and hand bones (and other bones that lie flat) now run across the bone, not along it.
- v0.39.0-preview: **severity meter** (Mild to Severe) on every injury card, and **Draw the fracture line**: trace the crack seen on the X-ray, tidied into a clean crack, from hairline to displaced. Both saved in share links, cases and Undo.
- v0.38.0-preview: **Move** panel on the Hand and Skull and face pages: bend the wrist, curl, spread and point the
  fingers, move the thumb across the palm, nod, turn and tilt the head and open the mouth, with quick positions and a play
  button. Injuries, labels, links and cases work on the moved model. See *Moving the hand, fingers and head*, including what
  is for doctor review.
- v0.20.0-preview: genitals blurred by default on every page that shows them (body, leg and spine skin, pain map,
  saved images, patient and share links), with a clinician-only *Private parts* switch.
- v0.23.0-preview: panel fixes round 3, soft tissue. Muscles, skin, nerves and blood vessels can now be injured:
  muscle strain (partial tear), complete tear, bruised muscle, crush damage and compartment syndrome; skin cut, wound over a
  break (open fracture), graze and skin torn away (degloving); bruised or stretched nerve and nerve cut through; torn blood
  vessel and blood clot (DVT). Picking one brings back its layer (muscle, skin) or the vessels and nerves. New quick picks:
  hamstring strain, calf strain, bruised thigh (dead leg), compartment syndrome of the shin, crushed lower leg (crushed
  muscle, shin bone in several pieces, broken fibula), open fracture of the shin, DVT, fibular nerve injury (foot drop),
  low back muscle strain and crushed fingertip. All soft tissue injuries and their wording are for doctor review.
- v0.37.1-preview: casts get a thin, clean white edge instead of a wide ragged band at the top and the toe or hand end.
- v0.37.0-preview: common clinic conditions (from the two-surgeon review). Two new injury types: **tendinopathy** on
  tendons and the plantar fascia (a spindle-shaped, dull yellowish thickening with small new vessels, no tear) and a
  **pinched nerve** (flattened where squeezed, swollen beside it). 9 new quick picks: jumper's knee, Achilles
  tendinopathy, plantar fasciitis, Jones fracture, high ankle sprain (AITFL); rotator cuff tendinopathy (impingement),
  cubital tunnel syndrome; carpal tunnel syndrome, mallet finger. **For doctor review**: every card's wording, the look
  of tendinopathy and of the pinched nerve, the spot of each pick (Achilles mid-portion about 4 cm above the heel,
  plantar fascia at the heel, Jones about 1.5 to 2 cm from the base, ulnar nerve behind the inner elbow bump). Not yet:
  frozen shoulder (no shoulder capsule in the model), trigger finger and De Quervain's (no separate tendons), hip
  impingement (FAI), hip avascular necrosis, bunion.
- v0.36.0-preview: **X-ray view** (Display → X-ray view, on the leg, hand, shoulder and elbow, spine and skull pages):
  every structure is drawn like a plain X-ray: bone white with a brighter outer shell where the view grazes it, soft
  tissue a faint shadow, metal implants bright white, vessels and nerves left out. Fractures, dislocations, arthritis,
  wedge vertebrae and implants keep their shape; with the bone health meter the bone turns darker inside and its shell
  thinner. Kept in share links (`xr`) and opens with `?radio=1`. Illustrative, not a real X-ray. **For doctor review**:
  overall brightness and contrast, how osteoporosis looks, the look of the arthritis spurs (they can look like folded
  sheets), whether soft tissue should show more.
- v0.34.3-preview: two-line injury cards: each card shows its first sentence and opens the rest (treatment, outlook) with
  **More**; AO/OTA and ICD-10 codes that no doctor has checked yet (the ones marked `?`) are no longer shown, only checked
  codes and grades.
- v0.35.0-preview: after-treatment views rebuilt as real implants (src/treatments.js), after two AI-simulated orthopaedic
  reviews found the old ones unrealistic (bone recoloured as metal, screws outside the bone, breaks still displaced).
  Implants are sized from the bone: plates follow the bone surface with screws through their holes, ending just past the
  far cortex (T-shaped head near a joint, locking pegs under the joint surface, the hole over the break left empty);
  nails run from an anatomical entry (femur: piriformis/trochanter; tibia: in front of the plateau with a bend; humerus:
  head apex, countersunk) with locking screws at both ends; femoral neck screws are three parallel screws up the neck;
  hip replacement = neck cut, stem, ball, porous cup with plastic liner; knee replacement = chrome femoral component,
  tibial cut with metal tray, plastic insert and keel; shoulder replacement = anatomic neck cut, metal head on a stem,
  plastic glenoid part; casts are opaque fibreglass with stockinette cuffs (toes and thumb free; see-through with the
  see-through bone setting); hinged knee brace with shells, straps, side bars and hinges; ACL graft through bone tunnels
  with a femoral button and a tibial interference screw. A break on a bone that also has a plate, nail, screws, cast or
  replacement is drawn lined up with a faint healing line, and its card says it is held in line. Adding a plate, nail,
  screws or replacement turns on see-through bone. Limb treatments are no longer offered on the spine, ribs, skull,
  face or teeth. New quick picks: rod in the shin bone, screws in the top of the shin bone, lower leg in a cast, plate
  on the collarbone, rod in the upper arm bone, shoulder replacement. All for doctor review (simplified: hip stem shape,
  no kneecap button).
- v0.34.2-preview: fixes from the two-surgeon review (AI-simulated): bone health no longer puts dark spots on the outside
  of the bones (they looked like a tumour or infection; a thin bone looks almost normal from outside); severe "bone on
  bone" arthritis now closes the joint gap where the cartilage is gone, with bigger spurs; the Ask AI button moves left of
  the card so it no longer covers the text; a condition shown on several bones (rheumatoid hand) is explained once and
  the other cards say "Same condition as 1".
- v0.34.1-preview: gout swelling smaller and the chalky crystal lumps sit outside it so they show; big toe arthritis spur
  placed on top of the joint and seen side-on (quick picks can now look from another direction than the spot's).
- v0.34.0-preview: Bone health meter: a slider from healthy bone to severe osteoporosis on every 3D page and the whole
  body; bones turn porous and paler, a magnified picture shows the inner mesh thinning and breaking, and at the severe
  end T7, T12 and L2 collapse into wedges. See *Bone health meter* above, including what is for doctor review.
- v0.33.0-preview: Cartilage and arthritis across joints. New injury types on bones: arthritis early / moderate / severe (bone
  on bone), inflammatory arthritis (rheumatoid pattern), gout, cartilage damage grade I to IV on any joint's cartilage and a
  loose cartilage piece (OCD). 20 new quick picks: knee arthritis early and severe, knee cartilage damage, knee OCD, ankle
  arthritis, talus OCD, big toe arthritis (hallux rigidus), gout in the big toe; shoulder, AC joint and elbow arthritis,
  elbow OCD (capitellum); thumb-base arthritis, Heberden's and Bouchard's nodes, rheumatoid arthritis of the hand, wrist
  arthritis; neck arthritis C5-C6, sacroiliitis; jaw joint (TMJ) arthritis. Doctor-only ICD-10-CM codes and grades beside
  them (`src/joint-codes.js`). Screenshots: `screenshots-v0.33.0-preview` in the project files.
  **For doctor review**: (1) the look of each stage, especially the severe stage's cysts and polished bone and the size of the
    spurs; (2) whether the inflammatory picture (red lining plus pits) reads as rheumatoid to a patient; (3) gout tophus size
    and place (beside the big toe joint, inner side); (4) the OCD spots (knee: inner condyle, notch side; talus: inner dome;
    elbow: capitellum); (5) every card's wording; (6) the ICD-10-CM codes, especially the ones marked `?` (TMJ M26.64-,
    sacral spondylosis M47.818, gout of the spine, spine inflammatory M45.9) and the grade mapping (early = K-L 1-2, moderate =
    K-L 3, severe = K-L 4; OCD = ICRS OCD III). Not built yet: avascular necrosis (hip, knee), pseudogout (CPPD), psoriatic
    arthritis pattern, a slider that ages a joint from healthy to severe.
- v0.32.0-preview: Realistic fractures and dislocations. An AI-simulated orthopaedic surgeon reviewed all 90 quick picks and
  found most broken-bone pictures used one flat cut across the whole bone. Now: bones stored together (all 24 ribs, teeth,
  toes, nose bones) break only the one bone that was hit (a broken rib no longer cuts the whole chest); flat and irregular bones
  get a local break near the spot; 19 common fractures have their typical pattern and shift (hip neck, kneecap, tibial
  plateau, talus, Lisfranc, acetabulum, Weber B ankle, collarbone, olecranon, shoulder blade, wrist, boxer's, Bennett, pubic
  ramus, L1 wedge compression, jaw, cheekbone, front tooth); hip, shoulder, elbow and kneecap dislocations and the AC
  separation (grade III: collarbone end raised, CC ligaments torn) move the right way; small bones break into smaller pieces;
  30 cards reworded (lumbar discs no longer mention the spinal cord). Review: `fracture-review-v0.31/review.md` in the
  project files. All for doctor review.
- v0.31.0-preview: Back Pain and Sciatica (`back-move.html`): pick weak core or buttock muscles, tight hamstrings or hip
  flexors, a rounded back or bending from the hips, a heavy box, a disc bulge or a narrow nerve opening; bend or lean and
  see the back of the discs stretched and the facet joints pressed, wear build up over many bends into disc tears and a
  bulge or facet arthritis with bone spurs, and the nerve root pressed or pinched with the sciatic nerve lighting up down
  the leg. See *Back Pain and Sciatica* above, including what is for doctor review.
- v0.30.0-preview: AO/OTA fracture codes, more fractures and dislocations (all for doctor review).
  - Every break (stress fracture, hairline crack, displaced, several pieces) shows its AO/OTA code beside it in the
    injury list, for clinicians only: never in the patient view or patient links. The code comes from the bone and where
    the break is (proximal end, shaft, distal end; shaft breaks also A simple or C several pieces); common injuries carry a
    finer code (for example hip fracture 31B, Colles 2R3A2). Codes read in the compendium text show plainly; codes that
    follow its numbering but still need a doctor's check show with a dashed border and "?". Hover a code for its meaning.
    Search finds common injuries by code (for example "31B" or "2R3").
  - New quick picks (fractures): tibial plateau (41B), just above the knee (33A), pilon (43C), heel bone (82), talus (81),
    Lisfranc (87.2.1?), hip socket (62), humerus shaft (12A), radial head (2R1B?), olecranon (2U1B1), shoulder blade (14),
    both forearm bones (2R2A + 2U2A).
  - New injury type *Dislocated* for the thigh bone (hip), shin bone and fibula (knee), kneecap, upper arm bone
    (shoulder), and ulna and radius (elbow), with quick picks: posterior hip, anterior knee, lateral kneecap, anterior
    shoulder and posterior elbow dislocation. The whole bone is turned and shifted out of the joint (simplified; the
    ligaments and menisci are not moved). No codes for dislocations yet.
  - For doctor review: each code and segment boundary, the dislocation directions and wording.
- v0.28.0-preview: Kneecap Movement (`knee-move.html`): bend the knee, pick which thigh muscle is weak (inner VMO or
  outer) and how weak, and see the kneecap drift the other way, the rubbing patch glow red through the kneecap, and wear
  build up bend by bend (skip ahead 250 bends) from healthy to like grade III, the way chondromalacia patella can develop. Linked from chondromalacia injuries, the leg page's ⋯ menu and the home page. See *Kneecap Movement* above,
  including what is for doctor review.
- v0.27.0-preview: chondromalacia patella. Kneecap injuries now include chondromalacia grade I to IV (softened; small
  cracks; deep cracks and fraying; worn through to bone) on the cartilage behind the kneecap, on both legs. Quick pick
  "Chondromalacia patella" (grade II, seen from behind with the thigh bone and the middle of the joint hidden), and search
  finds it as chondromalacia, runner's knee, patellofemoral pain or anterior knee pain. Tapping the cartilage behind the
  kneecap in Injury mode picks the kneecap. **For doctor review:** the grading follows the modified Outerbridge scale (II
  and III split at half the cartilage depth; the original scale splits by patch size, 1.5 cm); patch sizes and look of
  each grade; the default spot (middle of the cartilage; often the inner facet or central ridge in real life); and the
  patient wording, including "early changes often settle with the right exercises" for grade I and "the same as arthritis
  of the joint between the kneecap and the thigh bone" for grade IV.
- v0.26.0-preview: Ask AI. A chat panel (the *Ask AI* button, and *Ask AI* on a part's card) on the home, body, leg, hand,
  shoulder, spine, head and Spine Movement pages talks to an AI model running on the clinician's own computer (Ollama or
  LM Studio, or any OpenAI-compatible server). It tells the model what is on screen (page, side, selected part and its
  description, injuries marked, layers, spine posture and disc) so questions like "how is this treated?" or "explain this
  to a patient" work. The browser talks to the AI directly: nothing goes to our server, settings stay on the device and the
  chat stays in that browser tab. Not shown in patient links or embeds. See *Ask AI setup* below.
- v0.25.0-preview: easier on iPhone. Tapping the 3D model is finger-sized on every page: a tap may wobble a little
  (14 px) before it counts as turning the model, and when the exact point misses a thin part (ligament, nerve, vessel,
  disc) the nearest part within about 20 px is chosen. iPhone Safari no longer zooms the whole page on a pinch over a
  panel or a quick double tap on a button. On phones, while a part's card or the injury steps are open, the toolbar drops
  its Go to and Find row so the model has room; the Body page's folded Systems box no longer covers the chest and head;
  all Spine Movement view buttons fit on screen (two rows); the top row fits on an iPhone SE.
- v0.24.0-preview: panel fixes round 4, after treatment. Bones now have an "After treatment" group: plate and screws, rod
  inside the bone (nail, long bones only), screws, cast, brace or splint, and joint replacement; ligaments can be shown
  reconstructed with a graft (with fixation screws). New quick picks: rod in the thigh bone, screws in a broken hip, hip
  replacement, knee replacement, ACL reconstruction, knee brace, plate on the ankle, plate on a broken wrist and wrist
  fracture in a cast. These are simplified illustrations, not a specific implant or technique, and are for doctor review
  (implant sizes and positions, hip screw angle, how a cast or brace looks).
- v0.22.0-preview: panel fixes round 2. Each finger and thumb bone is its own structure (base, middle and tip bone; the
  thumb has a base and a tip bone), so a break goes on the right one; old links that marked a whole finger move the injury to the
  nearest finger bone. Degenerative conditions: a worn (degenerated) disc, a disc bulge narrowing the canal (spinal stenosis),
  a vertebra slipped forward (spondylolisthesis, vertebrae only) and arthritis with bone spurs on any bone (the joint cartilage is
  worn through at the spot). New quick picks: worn disc L4-L5, spinal stenosis L4-L5 (disc bulge plus bone spurs on L4), slipped
  vertebra L4 on L5, facet joint arthritis L4-L5, knee arthritis (inner side, thigh and shin bone) and hip arthritis.
  A quick pick can now add more than one part (`also` in `src/catalog.js`). All new conditions and their wording are for doctor review.
- v0.21.0-preview: fixes from the simulated doctor and patient panel (26 Nov 2026). Calmer patient wording
  ("Complete tear (grade III)" instead of "Grade III sprain", "Break in several pieces" instead of "Shattered break", no promise
  that a sprain heals); new quick picks: thigh bone (femoral shaft) fracture, ankle fracture (outer ankle bone), thumb fracture at the
  base (Bennett) and thumb bone fracture; hip fracture quick pick now takes the socket and hip ligaments away so the femoral neck
  shows, ACL tear hides the kneecap and menisci; share links and patient links keep the parts a quick pick hid (they were lost before);
  a herniated disc on the spine page links to Spine Movement with that disc pressing on its nerve root; Share shows a QR code of the
  patient link and the pain page's Send shows one of the pain map link; **Larger text** button (AA) in the patient view, the
  Display panel and the pain page (remembered in this browser). New quick picks and views are for doctor review.
- v0.18.0-preview: Where does it hurt? gets Undo and Redo arrows (one step per spot, stroke, removal or Clear all).
- v0.19.0-preview: Undo and Redo arrows at the top left on every screen. On the pain page they moved to the top left on phones too; the leg, hand, shoulder, spine and head pages get them in Injury mode (one step per injury added, moved, removed or cleared; Ctrl+Z and Ctrl+Shift+Z work). They replace the old "Undo last" button in the injury panel.
- v0.16.0-preview: **Where does it hurt?** (`pain.html`): patients mark pain spots and areas on a 3D body, with level, kind
  and notes, and send them to their doctor as a link or picture. Linked from the body-part menu and the home page.
- v0.15.0-preview: easier to get around (from the v0.14 UX review): home page with body-part tiles and common injuries;
  one search box across all pages with lay words; "Common injuries" quick-pick in Injury mode that places the injury in a
  view that shows it; injury list grouped by body part and tissue; slimmer toolbar (Display panel, ⋯ menu, Share in blue);
  simpler patient view (My clinician's view, foldable injury card, tap a tag or a part to read, no way to leave the page);
  Share copies the patient link first; whole-body page uses the same Home and body-part menu (fits on phones) and opens the
  matching detailed page for injuries; the leg page moved to `leg.html` (old links still work); readable header over the model.

- v0.12.2-preview: anatomy accuracy audit across all pages (Gray's / Netter): corrected the ACL's attachment, the pterion,
  the anatomical snuffbox, the branching of the lower-leg arteries, the sciatic and median nerve areas, the costal cartilages,
  and several smaller descriptions; the knee and ankle "Show… joint only" views now keep the whole collateral ligaments and
  the PTFL; skull and face bones no longer offer stress fractures or bone bruises, teeth and the hyoid only a crack or a break;
  the IT band and plantar fascia are listed as fascia.
