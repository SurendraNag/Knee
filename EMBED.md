# Embed kit

Put the 3D explainer on a hospital or clinic website. The easiest way is the builder page,
**https://knee.surendranag.workers.dev/embed.html**: pick what it opens to, add your name and colour, copy the snippet.
This file is the same information for web developers. The privacy and security brief for IT and compliance teams is at
**https://knee.surendranag.workers.dev/privacy.html**.

## Two lines (recommended)

```html
<script src="https://knee.surendranag.workers.dev/embed.js" async></script>
<knee-explainer part="leg" injury="acl-tear" severity="moderate" treatment="graft" audience="patient"
  brand="Riverside Orthopaedics" accent="#0a6e5c" height="640"></knee-explainer>
```

The box fills the width of its container. It works in WordPress (Custom HTML block), Squarespace (Code block),
Wix (Embed code) and any HTML page.

## Plain iframe (no script)

```html
<iframe src="https://knee.surendranag.workers.dev/leg.html?embed=1&patient=1&injury=acl-tear&severity=moderate"
  title="Interactive 3D anatomy explainer (education only, not for diagnosis)"
  width="100%" height="640" style="border:0;border-radius:12px;display:block"
  allow="fullscreen; clipboard-write; web-share" loading="lazy"
  referrerpolicy="strict-origin-when-cross-origin"
  sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"></iframe>
```

The sandbox keeps the frame from moving, reading or scripting your page. `allow-same-origin` is needed so the frame can
load its own 3D model files; browsers warn that it weakens the sandbox, which only matters for a frame on its own site.

## Options

Attribute on `<knee-explainer>`, or the same name in the link (`?injury=acl-tear&severity=moderate`).

| Option | Values | What it does |
| --- | --- | --- |
| `part` | leg, shoulder, hand, spine, head, body, pain, knee-move, spine-move, back-move (also knee, hip, ankle, foot, elbow, arm, wrist, back, neck, pelvis, skull, jaw) | Which page opens. In a link, use the page file (`leg.html`). |
| `injury` | an injury key (list below) | Opens with that injury marked and the camera on it. `pick=` is the same. |
| `severity` | mild, moderate, severe, or 0 to 100 | How bad the injury looks. |
| `treatment` | plate, rod (nail), screws, cast, brace (splint), graft, replacement | Puts that treatment on the injury, if it fits. |
| `show` | before, after | Before or after the treatment (default after). |
| `side` | left, right | Leg, shoulder and hand pages (default right). |
| `view` | front, back, inside, outside | Camera direction, when no injury is given. |
| `style` | xray, see-through | X-ray-style picture, or see-through bone. |
| `audience` | patient, clinician | Patient = view only, no editing (in a link: `patient=1`). Default clinician. |
| `brand` | text, up to 60 characters | Your name, top left. Only shown inside a frame. |
| `logo` | an `https://` image link | Your logo, about 26 px tall, loaded with no referrer. Only inside a frame. |
| `accent` | a colour like `#0a6e5c` | Your main colour for buttons. Refused if white text on it would be under 3:1 contrast. |
| `lang` | en | Language. Only English is written today; the option is read so links made now keep working. |
| `height` | pixels or any CSS height | Height of the box (attribute only). |
| `label` | text | The frame's title for screen readers (attribute only). |

Pages without injuries (`body`, `pain`, the movement pages) take `brand`, `logo`, `accent` and `lang`; the whole-body page
also takes `find`, `region`, `sys` and `bone`, the pain map `sex`.

## Messages to your page

The frame tells your page what is on screen. Messages never contain anything about the visitor.

```js
const ex = document.querySelector('knee-explainer');
ex.addEventListener('knee-ready',  (e) => console.log(e.detail.state));        // page loaded
ex.addEventListener('knee-change', (e) => console.log(e.detail.state.injuries)); // injuries, severity, treatment changed
ex.addEventListener('knee-select', (e) => console.log(e.detail.name));           // a part was tapped
ex.addEventListener('knee-error',  (e) => console.warn(e.detail.message));       // an option could not be shown

await ex.show({ injury: 'meniscus-tear', severity: 'severe' }); // change without reloading; resolves with the new state
await ex.reset();                                                 // clear injuries, starting view
const state = await ex.getState();
```

`state` looks like:

```json
{ "part": "leg", "side": "right", "mode": "injury", "audience": "patient", "show": "after",
  "injuries": [{ "injury": "acl-tear", "structure": "acl", "title": "ACL: complete tear (grade III)",
                 "severity": "moderate", "severityValue": 50, "treatment": "graft" }],
  "treatmentsAvailable": ["graft"] }
```

With a plain iframe, listen for `message` events from `https://knee.surendranag.workers.dev` whose `data.source` is
`"knee-explainer"` (`data.type` is ready, change, select, state or error), and send commands with
`iframe.contentWindow.postMessage({ target: 'knee-explainer', type: 'show', injury: 'acl-tear', id: 'any' }, 'https://knee.surendranag.workers.dev')`.
The answer comes back as a `state` (or `error`) message with the same `id`. `show` replaces the injuries unless you pass
`keep: true`.

## Security headers

Every page is served with `Content-Security-Policy: frame-ancestors *` (any site may frame it), `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin` and a `Permissions-Policy` that turns off camera, microphone, location,
payment and USB (`public/_headers`). A hospital that wants only its own domains to frame it can host a copy of the build and
change `frame-ancestors`.

## Credit

Keep the BodyParts3D credit line visible (CC BY 4.0). The AO/OTA fracture codes appear only in the clinician view and are
for education; commercial use needs the publisher's permission.

## Injury keys

### Knee and leg (leg.html)

- `acl-tear`: ACL tear
- `meniscus-tear`: Meniscus tear (inner)
- `bucket-handle-tear`: Bucket-handle meniscus tear
- `mcl-sprain`: MCL sprain
- `lcl-sprain`: LCL sprain
- `pcl-tear`: PCL tear
- `patellar-tendon-rupture`: Patellar tendon rupture
- `chondromalacia-patella`: Chondromalacia patella
- `kneecap-fracture`: Kneecap fracture
- `ankle-sprain`: Ankle sprain (ATFL)
- `achilles-rupture`: Achilles tendon rupture
- `achilles-tendinopathy`: Achilles tendinopathy
- `plantar-fasciitis`: Plantar fasciitis (heel pain)
- `jones-fracture`: Jones fracture (base of the 5th metatarsal)
- `high-ankle-sprain`: High ankle sprain (AITFL)
- `hip-labral-tear`: Hip labral tear
- `hip-fracture`: Hip fracture (femoral neck)
- `shin-fracture`: Shin bone fracture
- `metatarsal-stress-fracture`: Stress fracture of the foot
- `knee-arthritis`: Knee arthritis (inner side)
- `hip-arthritis`: Hip arthritis
- `hamstring-strain`: Hamstring strain
- `calf-strain`: Calf muscle strain (tennis leg)
- `thigh-bruise`: Bruised thigh muscle (dead leg)
- `compartment-syndrome`: Compartment syndrome (front of the shin)
- `crushed-lower-leg`: Crushed lower leg
- `open-fracture-shin`: Open fracture of the shin
- `dvt`: Blood clot in a leg vein (DVT)
- `fibular-nerve-injury`: Fibular nerve injury (foot drop)
- `femoral-shaft-fracture`: Thigh bone fracture (femoral shaft)
- `ankle-fracture`: Ankle fracture (outer ankle bone)
- `tibial-plateau-fracture`: Tibial plateau fracture (top of the shin bone)
- `distal-femur-fracture`: Fracture just above the knee (lower thigh bone)
- `pilon-fracture`: Pilon fracture (bottom of the shin bone)
- `calcaneus-fracture`: Heel bone fracture (calcaneus)
- `talus-fracture`: Talus fracture (ankle bone under the shin)
- `lisfranc-fracture`: Lisfranc injury (midfoot, base of 2nd metatarsal)
- `acetabulum-fracture`: Hip socket fracture (acetabulum)
- `hip-dislocation`: Hip dislocation
- `knee-dislocation`: Knee dislocation
- `kneecap-dislocation`: Kneecap dislocation
- `femur-rod`: After surgery: rod in the thigh bone
- `hip-screws`: After surgery: screws in a broken hip
- `hip-replacement`: Hip replacement
- `knee-replacement`: Knee replacement
- `acl-reconstruction`: ACL reconstruction (graft)
- `knee-brace`: Knee brace
- `ankle-plate`: After surgery: plate on the ankle
- `tibia-nail`: After surgery: rod in the shin bone
- `tibial-plateau-screws`: After surgery: screws in the top of the shin bone
- `leg-cast`: Lower leg in a cast
- `knee-arthritis-early`: Knee arthritis, early
- `knee-arthritis-severe`: Knee arthritis, severe (bone on bone)
- `knee-cartilage-damage`: Cartilage damage in the knee
- `knee-ocd`: Loose cartilage piece in the knee (OCD)
- `ankle-arthritis`: Ankle arthritis
- `talus-ocd`: Cartilage lesion of the ankle bone (talus OCD)
- `big-toe-arthritis`: Big toe arthritis (hallux rigidus)
- `gout-big-toe`: Gout in the big toe

### Shoulder and elbow (shoulder.html)

- `rotator-cuff-tear`: Rotator cuff tear
- `rotator-cuff-partial`: Partial rotator cuff tear
- `labral-tear`: Shoulder labral tear (Bankart)
- `ac-separation`: AC joint separation
- `biceps-long-head-rupture`: Biceps tendon rupture (shoulder)
- `distal-biceps-rupture`: Biceps tendon rupture (elbow)
- `tennis-elbow`: Tennis elbow
- `cuff-tendinopathy`: Rotator cuff tendinopathy (impingement)
- `cubital-tunnel`: Cubital tunnel syndrome (ulnar nerve at the elbow)
- `elbow-ucl-tear`: Elbow UCL tear
- `collarbone-fracture`: Collarbone fracture
- `collarbone-plate`: After surgery: plate on the collarbone
- `humerus-nail`: After surgery: rod in the upper arm bone
- `shoulder-replacement`: Shoulder replacement
- `humerus-neck-fracture`: Upper arm fracture (humerus neck)
- `humerus-shaft-fracture`: Upper arm fracture (humerus shaft)
- `radial-head-fracture`: Radial head fracture (elbow)
- `olecranon-fracture`: Elbow tip fracture (olecranon)
- `scapula-fracture`: Shoulder blade fracture (scapula)
- `shoulder-dislocation`: Shoulder dislocation
- `elbow-dislocation`: Elbow dislocation
- `shoulder-arthritis`: Shoulder arthritis
- `ac-joint-arthritis`: AC joint arthritis (top of the shoulder)
- `elbow-arthritis`: Elbow arthritis
- `elbow-ocd`: Loose cartilage piece in the elbow (OCD)

### Hand and wrist (hand.html)

- `scaphoid-fracture`: Scaphoid fracture
- `distal-radius-fracture`: Wrist fracture (distal radius)
- `wrist-plate`: After surgery: plate on a broken wrist
- `wrist-cast`: Wrist fracture in a cast
- `forearm-both-bones`: Forearm fracture (both bones)
- `carpal-tunnel`: Carpal tunnel syndrome
- `mallet-finger`: Mallet finger
- `thumb-base-fracture`: Thumb fracture at the base (Bennett)
- `thumb-fracture`: Thumb bone fracture (base bone)
- `fingertip-crush`: Crushed fingertip
- `tfcc-tear`: TFCC tear
- `scapholunate-tear`: Scapholunate ligament tear
- `thumb-base-arthritis`: Thumb-base arthritis
- `rheumatoid-hand`: Rheumatoid arthritis of the hand
- `wrist-arthritis`: Wrist arthritis

### Spine and pelvis (spine.html)

- `herniated-disc-l4-l5`: Herniated disc L4-L5
- `herniated-disc-l5-s1`: Herniated disc L5-S1
- `neck-disc-herniation`: Neck disc herniation C5-C6
- `annular-tear`: Annular tear (low back)
- `compression-fracture`: Compression fracture L1
- `spondylolysis`: Spondylolysis L5 (stress fracture)
- `worn-disc`: Worn disc (degeneration) L4-L5
- `spinal-stenosis`: Spinal stenosis L4-L5
- `spondylolisthesis`: Slipped vertebra L4 on L5 (spondylolisthesis)
- `facet-arthritis`: Facet joint arthritis L4-L5
- `low-back-strain`: Low back muscle strain
- `rib-fracture`: Rib fracture
- `pelvic-fracture`: Pelvic fracture
- `si-joint-sprain`: Sacroiliac joint sprain
- `whiplash`: Whiplash (front neck ligament tear)
- `neck-arthritis`: Neck arthritis C5-C6 (cervical spondylosis)
- `sacroiliitis`: Sacroiliitis (inflamed SI joint)

### Skull and face (head.html)

- `broken-nose`: Broken nose
- `cheekbone-fracture`: Cheekbone fracture
- `jaw-fracture`: Jaw fracture
- `skull-fracture`: Skull fracture (temple)
- `broken-tooth`: Broken front tooth
- `tmj-disc-displaced`: Jaw joint disc slipped (TMJ)
- `tmj-arthritis`: Jaw joint arthritis (TMJ)
