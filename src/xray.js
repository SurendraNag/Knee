// X-ray view (v0.35): every structure is drawn like a plain radiograph. Each surface adds light in proportion to how dense
// the tissue is (metal > bone > soft tissue) and how steeply the view grazes it, so the outer shell of a bone (cortex) shows
// as a bright edge and overlapping bones add up, as on a film. Fractures, dislocations, arthritis spurs and wedge vertebrae
// keep their shape because the same materials (and their vertex changes) are used. Thin bone (bone health meter) turns
// darker inside and its edge thinner. Illustrative only: it is not a real X-ray and not a substitute for one.
import * as THREE from 'three';

export const XRAY = { value: 0 };

// how much each tissue shows on a plain X-ray (relative, tuned by eye)
export const XRAY_DENSITY = {
  bone: 0.13, cartilage: 0.012, meniscus: 0.012, labrum: 0.012, ligament: 0.01, tendon: 0.012, capsule: 0.008, fascia: 0.008,
  muscle: 0.009, skin: 0.03, spinaldisc: 0.016, jawdisc: 0.01, brain: 0.02, eye: 0.01, artery: 0, vein: 0, nerve: 0,
};

const XR_FRAG = /* glsl */ `
  if (uXray > 0.5) {
    vec3 xn = normalize(normal); vec3 xv = normalize(vViewPosition);
    float rim = 1.0 - abs(dot(xn, xv));
    float L = uXLoss;
    // inside of the bone darkens with bone loss; the bright edge (cortex) gets thinner
    float core = (0.3 + 0.2 * (1.0 - L)) * (1.0 - 0.55 * L);
    float edge = pow(rim, 1.4 + 2.2 * L);
    // soft tissue shows as an even faint shadow; only dense tissue (bone, metal) gets the bright edge
    float I = uXDens * (core + (uXDens > 0.05 ? 0.9 : 0.2) * edge);
    #ifdef XR_MARK
    I *= 1.0 - xrMark; // fracture lines (hairline, stress) show dark
    #endif
    gl_FragColor = vec4(vec3(I) * vec3(0.96, 0.99, 1.0), 1.0);
  }`;

// Patch one material (once). `density`: from XRAY_DENSITY or a fixed number; `loss`: the bone health uniform for bones.
export function patchXray(mat, density, loss = null) {
  if (!mat || mat.userData.xray) return;
  const uni = { uXray: XRAY, uXDens: { value: density }, uXLoss: loss || { value: 0 } };
  mat.userData.xray = uni;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, uni);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uXray; uniform float uXDens; uniform float uXLoss;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + XR_FRAG);
  };
  const prevKey = mat.customProgramCacheKey?.() || '';
  mat.customProgramCacheKey = () => `${prevKey}-xr`;
  mat.needsUpdate = true;
}

// Switch one material between its normal state and the X-ray state (added light, no depth, both sides)
export function setXrayState(mat, on) {
  const u = mat.userData;
  if (on && !u.xr0) {
    u.xr0 = { blending: mat.blending, transparent: mat.transparent, depthWrite: mat.depthWrite, depthTest: mat.depthTest, side: mat.side, alphaHash: mat.alphaHash };
    Object.assign(mat, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, alphaHash: false });
    mat.needsUpdate = true;
  } else if (!on && u.xr0) {
    Object.assign(mat, u.xr0); u.xr0 = null; mat.needsUpdate = true;
  }
}

// density for the extra pieces the injury layer draws (implants, casts, bone fragments, swelling)
export function extraDensity(mat, inj) {
  if (mat.userData.xdens != null) return mat.userData.xdens; // healing callus (v0.44): brighter as it turns into bone
  if (mat === inj.metalMat) return 0.75;
  if (mat === inj.fragMat) return XRAY_DENSITY.bone;
  if (mat === inj.castMat) return 0.05;
  if (mat === inj.tophusMat) return 0.05;
  if (mat === inj.braceMat) return 0.02;
  if (mat.metalness > 0.5) return 0.75;
  return 0.01;
}
