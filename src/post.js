// post.js — the second printing. The world is run off on a duplicator:
// three ink plates on cream stock. Ink is matter; light is the paper showing
// through. The plates drift as the evening deepens, jolt when it pulses, and
// snap back into register for a breath whenever something is truly seen.
import * as THREE from 'three';

const RISO_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2D tMask;
uniform vec2 uRingC;   // Its center, in device px
uniform vec3 uGold;
uniform float uInfil;  // Its ink spreading into the world's own print
uniform float uReal;   // how present It has become: printed ink -> burnished leaf
uniform vec2 uSunPx;   // the world's own sun, printed on the warm plate
uniform float uSunA;
uniform vec2 uRes;
uniform float uTime;
uniform float uGrain;
uniform float uVig;    // driven by main's witness flash — read here as plate LOCK
uniform float uWhite;  // the ink withdrawing entirely
uniform float uGraceI; // late-evening pallor: coverage eases toward paper
uniform float uJolt;   // pulse: the whole print shudders
uniform float uCell;   // halftone cell size in device px
uniform vec2 uScroll;  // pans the screens with the camera, so dots stick to the world
uniform float uExpo;   // the render target skips tone mapping; we develop the proof here
uniform float uNear, uFar;
uniform vec3 uPaper;
uniform vec3 uInkK;    // key plate
uniform vec3 uInkW;    // warm plate
uniform vec3 uInkC;    // cool plate

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 develop(vec3 c) { c = 1.0 - exp(-c * uExpo); return pow(max(c, vec3(0.0)), vec3(0.4545)); }
// a whisper of blur for the separation only — shadow-map staircases arrive as
// gradients, and the soft band edge turns them into one stable contour.
// The keylines stay crisp; they come from depth, not from this.
vec3 smp(sampler2D t, vec2 uv) {
  vec2 e = 0.85 / uRes;
  return (texture2D(t, uv).rgb
        + texture2D(t, uv + vec2(e.x, e.y)).rgb
        + texture2D(t, uv + vec2(-e.x, e.y)).rgb
        + texture2D(t, uv + vec2(e.x, -e.y)).rgb
        + texture2D(t, uv + vec2(-e.x, -e.y)).rgb) * 0.2;
}
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1, 0)), c = hash21(i + vec2(0, 1)), d = hash21(i + vec2(1, 1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// no screens at all: tone is FLAT. Each plate's coverage quantizes to a few
// solid levels — a silkscreen pull, big calm fields of ink with stepped-band
// gradients. The band transition is slightly soft, so dithered shadow edges
// settle into stable contours instead of boiling.
float quantize(float cov) {
  cov = clamp(cov, 0.0, 0.97);
  float s = cov * 3.0;
  float b = floor(s);
  float f = s - b;
  return clamp((b + smoothstep(0.7, 0.98, f)) / 3.0, 0.0, 1.0);
}

float linD(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  return (uNear * uFar) / (uFar - d * (uFar - uNear));
}

void main() {
  vec2 px = gl_FragCoord.xy;
  float lock = clamp((uVig - 0.34) / 0.15, 0.0, 1.0);

  // plate misregistration: a living print, loosening as the end nears
  float mis = (0.9 + uJolt * 7.0) * (1.0 - 0.88 * lock);
  vec2 wob = vec2(sin(uTime * 0.31), cos(uTime * 0.23));
  vec2 offW = (vec2(1.0, 0.35) + wob * 0.22) * mis / uRes;
  vec2 offC = (vec2(-0.7, -0.55) - wob * 0.22) * mis / uRes;

  vec3 cK = develop(smp(tScene, vUv));
  vec3 cW = develop(smp(tScene, vUv + offW));
  vec3 cC = develop(smp(tScene, vUv + offC));
  // floor the proof: nothing separates to a solid mass,
  // so the shadows keep their dots and their shapes
  float LK = max(luma(cK), 0.14);
  float LW = max(luma(cW), 0.14);
  float LC = max(luma(cC), 0.14);

  // key plate: true shadows only, capped so the paper breathes through.
  // The drawn line around every silhouette is solid stroke, not screened.
  float covK = smoothstep(0.4, 0.03, LK) * 0.72;
  float edgeSolid = 0.0;
  {
    vec2 e = 1.0 / uRes;
    float d0 = linD(vUv);
    float lap = abs(linD(vUv + vec2(e.x, 0.0)) + linD(vUv - vec2(e.x, 0.0))
               + linD(vUv + vec2(0.0, e.y)) + linD(vUv - vec2(0.0, e.y)) - 4.0 * d0);
    edgeSolid = smoothstep(0.26, 1.3, lap / max(d0 * 0.05, 0.3)) * 0.92;
  }

  // mid plates: warm ink or cool ink — one or the other, mostly, the way a
  // two-color pass actually separates. Knocked back where the key carries it.
  float midW = smoothstep(0.95, 0.42, LW) * 0.68;
  float midC = smoothstep(0.95, 0.42, LC) * 0.68;
  float warmW = clamp((cW.r - cW.b) * 2.4 + 0.35, 0.0, 1.0);
  float warmC = clamp((cC.r - cC.b) * 2.4 + 0.35, 0.0, 1.0);
  float selW = smoothstep(0.44, 0.6, warmW);
  float selC = smoothstep(0.44, 0.6, warmC);
  float knock = 1.0 - covK * 0.6;
  float covW = midW * selW * knock;
  float covC = midC * (1.0 - selC) * knock;
  // an airy cool line-tint across the bright sky — but never on the blank itself
  covC += smoothstep(0.72, 0.95, LC) * (1.0 - selC) * 0.1 * (1.0 - smoothstep(0.96, 0.995, LC));

  // late in the evening the ink begins to withdraw; at the end, blank stock
  float ease = clamp(uGraceI * 0.8 + uWhite, 0.0, 1.0);
  covK *= 1.0 - ease;
  covW *= 1.0 - ease;
  covC *= 1.0 - ease;

  float hK = max(quantize(covK) * 0.92, edgeSolid * (1.0 - clamp(uGraceI * 0.8 + uWhite, 0.0, 1.0)));
  float hW = quantize(covW);
  float hC = quantize(covC);

  // the sun, printed: a solid disc and cut rays on the warm plate.
  // Occluded pixel by pixel, so it visibly SETS behind the paper-cut hills
  // instead of vanishing — and the sunset light rightly outlives it.
  if (uSunA > 0.01) {
    vec2 sUV = uSunPx / uRes;
    if (sUV.x > -0.15 && sUV.x < 1.15 && sUV.y > -0.15 && sUV.y < 1.15) {
      float rSun = length(px - uSunPx);
      float R = 0.031 * uRes.y;
      if (rSun < R * 3.0) {
        float here = step(uFar * 0.55, linD(vUv));
        float disc = smoothstep(R + 1.5, R - 1.5, rSun);
        float thS = atan(px.y - uSunPx.y, px.x - uSunPx.x);
        float rays = smoothstep(0.4, 0.16, abs(fract(thS * 3.8197186) - 0.5))
                   * smoothstep(R * 2.8, R * 1.25, rSun) * step(R * 1.15, rSun);
        hW = max(hW, clamp(disc + rays * 0.9, 0.0, 1.0) * uSunA * here);
      }
    }
  }

  // the paper
  vec3 paper = uPaper;
  paper *= 0.965 + 0.06 * vnoise(px * 0.7) * uGrain / 0.045;
  paper *= 0.985 + 0.03 * vnoise(px * vec2(0.13, 2.3)); // faint fiber
  float fleck = step(0.9998, hash21(floor(px / 2.0)));
  paper *= 1.0 - fleck * 0.12;

  // ink over stock, each plate multiplied down — never fully opaque
  vec3 col = paper;
  col *= mix(vec3(1.0), uInkC / max(uPaper, vec3(0.001)), hC * 0.94);
  col *= mix(vec3(1.0), uInkW / max(uPaper, vec3(0.001)), hW * 0.94);
  col *= mix(vec3(1.0), uInkK / max(uPaper, vec3(0.001)), hK * 0.95);

  // infiltration: as It becomes real, Its ink starts printing where Its
  // light lays the warm plate down heaviest. Band by band, from the deepest
  // fields up, the town's own print is gilded. The world's inks never had
  // this color; by the end the ground is being printed in Its metal.
  float gild = uInfil * smoothstep(0.52, 0.9, hW) * (1.0 - uWhite);
  col = mix(col, uGold * (0.88 + 0.16 * hW), gild);

  // the spot plate: It, and everything that is Its attention, in a gold the
  // world's inks don't have. Printed flat at first — and then, as the evening
  // deepens, it stops being ink at all: leaf, laid in tiles, with a sheen.
  // Steady while the other plates shudder.
  float mv = luma(texture2D(tMask, vUv).rgb);
  float solid = smoothstep(0.3, 0.5, mv);
  float haloB = smoothstep(0.025, 0.1, mv) * (1.0 - solid);
  vec2 gp = px - uRingC;
  float rPx = length(gp);
  float thG = atan(gp.y, gp.x);
  float ringLine = 1.0 - smoothstep(1.0, 2.2, abs(mod(rPx, 14.0) - 7.0));

  // flat printed gold
  vec3 goldFlat = uGold * (0.94 + 0.09 * smoothstep(0.5, 1.2, mv));

  // burnished leaf: curved tiles, seams, sheen, glints
  vec2 tuv = vec2(thG * max(rPx, 60.0), rPx) / 15.0;
  vec2 tid = floor(tuv);
  vec2 tf = fract(tuv);
  float tv = hash21(tid);
  float seam = smoothstep(0.0, 0.09, tf.x) * smoothstep(0.0, 0.09, tf.y)
             * smoothstep(0.0, 0.09, 1.0 - tf.x) * smoothstep(0.0, 0.09, 1.0 - tf.y);
  float sheen = pow(0.5 + 0.5 * cos(thG * 2.0 - uTime * 0.09), 3.0);
  float glint = step(0.982, hash21(tid + floor(uTime * 0.4)));
  vec3 gDeep = vec3(0.47, 0.32, 0.10);
  vec3 gPale = vec3(0.99, 0.9, 0.64);
  vec3 leaf = mix(gDeep, uGold, smoothstep(0.2, 0.65, mv));
  leaf = mix(leaf, gPale, clamp(smoothstep(0.7, 1.1, mv + sheen * 0.4), 0.0, 1.0));
  leaf *= (0.88 + 0.2 * tv) * mix(0.8, 1.0, seam);
  leaf += gPale * glint * 0.45;
  vec3 gold = mix(goldFlat, leaf, uReal);

  // Klimt's scattered discs arrive in the halo as It becomes present
  float discs = 0.0;
  {
    vec2 did = floor(gp / 30.0);
    vec2 dc = (did + 0.5 + (vec2(hash21(did + 1.1), hash21(did + 7.7)) - 0.5) * 0.55) * 30.0;
    float dr = 3.0 + hash21(did + 3.3) * 3.5;
    discs = smoothstep(dr + 1.2, dr - 1.2, length(gp - dc)) * step(0.7, hash21(did + 11.3));
  }
  float halo = haloB * max(ringLine * 0.72, discs * uReal);
  float spot = clamp(solid + halo, 0.0, 1.0) * (1.0 - uWhite);
  col = mix(col, gold, spot);

  gl_FragColor = vec4(col, 1.0);
}`;

const RISO_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export function makePost(renderer, scene, camera) {
  const dpr = renderer.getPixelRatio();
  const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
  const depthTex = new THREE.DepthTexture(w, h);
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, depthTexture: depthTex });
  // the spot plate renders alone, against the world's own depth,
  // so It is still hidden behind rooflines like anything real
  const maskRT = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, depthTexture: depthTex });

  const uniforms = {
    tScene: { value: rt.texture },
    tDepth: { value: depthTex },
    tMask: { value: maskRT.texture },
    uRingC: { value: new THREE.Vector2(-99999, -99999) },
    uGold: { value: new THREE.Color('#c9a145') },
    uInfil: { value: 0 },
    uReal: { value: 0 },
    uSunPx: { value: new THREE.Vector2(-99999, -99999) },
    uSunA: { value: 0 },
    uRes: { value: new THREE.Vector2(w, h) },
    uTime: { value: 0 },
    uGrain: { value: 0.045 },
    uVig: { value: 0.34 },
    uWhite: { value: 0 },
    uGraceI: { value: 0 },
    uJolt: { value: 0 },
    uCell: { value: 3.4 * dpr },
    uScroll: { value: new THREE.Vector2() },
    uExpo: { value: 2.0 },
    uNear: { value: camera.near },
    uFar: { value: camera.far },
    uPaper: { value: new THREE.Color('#f2e8d2') },
    uInkK: { value: new THREE.Color('#25406b') },
    uInkW: { value: new THREE.Color('#ff6a2c') },
    uInkC: { value: new THREE.Color('#1f8a8a') }
  };

  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms, vertexShader: RISO_VERT, fragmentShader: RISO_FRAG, depthTest: false, depthWrite: false })
  );
  quadScene.add(quad);

  return {
    // kept for API compatibility with main.js
    bloom: { strength: 0, radius: 0 },
    film: { uniforms },
    _frag: RISO_FRAG,
    setSize(width, height) {
      const p = renderer.getPixelRatio();
      const ww = Math.floor(width * p), hh = Math.floor(height * p);
      rt.setSize(ww, hh);
      maskRT.setSize(ww, hh);
      uniforms.uRes.value.set(ww, hh);
      uniforms.uCell.value = 3.4 * p;
    },
    render(dt, d) {
      uniforms.uTime.value += dt;
      if (d) {
        uniforms.uGraceI.value = d.grace !== undefined ? d.grace : 0;
        uniforms.uExpo.value = (d.exp || 1.06) * 1.9;
        uniforms.uReal.value = Math.min(1, Math.max(0, ((d.frac || 0) - 0.2) / 0.6));
        // Its ink reaches the town's own print later, and only ever partway
        uniforms.uInfil.value = 0.55 * Math.min(1, Math.max(0, ((d.frac || 0) - 0.5) / 0.42));
        if (d.kInkCol) uniforms.uInkK.value.copy(d.kInkCol);
        if (d.wInkCol) uniforms.uInkW.value.copy(d.wInkCol);
        if (d.cInkCol) uniforms.uInkC.value.copy(d.cInkCol);
      }
      // world plates
      camera.layers.set(0);
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      // spot plate, against the world's depth
      camera.layers.set(1);
      const oldClearDepth = renderer.autoClearDepth;
      renderer.autoClearDepth = false;
      renderer.setRenderTarget(maskRT);
      renderer.render(scene, camera);
      renderer.autoClearDepth = oldClearDepth;
      camera.layers.set(0);
      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCam);
    }
  };
}
