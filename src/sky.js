// sky.js — the sky dome shader, the sun, and the director that drives the whole evening.
import * as THREE from 'three';
import { DEG, clamp, lerp } from './util.js';

// ---- the evening, as keyframes -------------------------------------------
const K = [
  { f: 0.00, sunEl: 17.0, sunAz: 205, sunI: 3.30, sun: '#ffd097', hemiI: 0.42, hsky: '#b8cfe8', hgnd: '#7d7355', fog: '#f0cf9e', den: 0.00140, exp: 1.06, bloom: 0.34, glow: 0.16, scale: 118, rEl: 7.0, iris: 0.00, rli: 0.00, dusk: 0.00, lamp: 0.00, grace: 0.00, kInk: '#25406b', wInk: '#ff6a2c', cInk: '#1f8a8a' },
  { f: 0.10, sunEl: 11.0, sunAz: 203, sunI: 3.00, sun: '#ffbe80', hemiI: 0.38, hsky: '#afc2e0', hgnd: '#746b52', fog: '#eec392', den: 0.00150, exp: 1.06, bloom: 0.38, glow: 0.20, scale: 145, rEl: 8.5, iris: 0.00, rli: 0.02, dusk: 0.02, lamp: 0.00, grace: 0.00, kInk: '#25406b', wInk: '#ff5f28', cInk: '#26858c' },
  { f: 0.20, sunEl: 5.5, sunAz: 201, sunI: 2.40, sun: '#ffa165', hemiI: 0.34, hsky: '#a0b0d4', hgnd: '#6a5f4c', fog: '#e8b184', den: 0.00165, exp: 1.06, bloom: 0.44, glow: 0.27, scale: 175, rEl: 10.5, iris: 0.00, rli: 0.05, dusk: 0.12, lamp: 0.05, grace: 0.00, kInk: '#293e6d', wInk: '#ff5426', cInk: '#2f8095' },
  { f: 0.32, sunEl: -1.2, sunAz: 198, sunI: 0.50, sun: '#ff8f5e', hemiI: 0.32, hsky: '#7d88b8', hgnd: '#4e4a48', fog: '#cf9493', den: 0.00200, exp: 1.05, bloom: 0.52, glow: 0.42, scale: 215, rEl: 14.0, iris: 0.00, rli: 0.15, dusk: 0.50, lamp: 0.80, grace: 0.00, kInk: '#333668', wInk: '#ff4f63', cInk: '#3f76aa' },
  { f: 0.46, sunEl: -7.0, sunAz: 195, sunI: 0.00, sun: '#ff8f5e', hemiI: 0.22, hsky: '#4c5c94', hgnd: '#2e2c36', fog: '#77689b', den: 0.00220, exp: 1.06, bloom: 0.62, glow: 0.62, scale: 270, rEl: 19.0, iris: 0.02, rli: 0.50, dusk: 0.85, lamp: 1.00, grace: 0.00, kInk: '#392f66', wInk: '#ff48b0', cInk: '#4763ae' },
  { f: 0.62, sunEl: -12.0, sunAz: 192, sunI: 0.00, sun: '#ff8f5e', hemiI: 0.17, hsky: '#39406e', hgnd: '#26242f', fog: '#544e7c', den: 0.00230, exp: 1.07, bloom: 0.74, glow: 0.78, scale: 335, rEl: 25.0, iris: 0.07, rli: 0.78, dusk: 1.00, lamp: 1.00, grace: 0.02, kInk: '#2f2a58', wInk: '#e04aa6', cInk: '#5560b4' },
  { f: 0.80, sunEl: -16.0, sunAz: 189, sunI: 0.00, sun: '#ff8f5e', hemiI: 0.15, hsky: '#3c3f6a', hgnd: '#2a2733', fog: '#5d5680', den: 0.00245, exp: 1.09, bloom: 0.88, glow: 0.92, scale: 405, rEl: 30.5, iris: 0.20, rli: 1.00, dusk: 1.00, lamp: 1.00, grace: 0.10, kInk: '#2a2652', wInk: '#c14bb4', cInk: '#5f58b2' },
  { f: 0.92, sunEl: -18.0, sunAz: 188, sunI: 0.00, sun: '#ff8f5e', hemiI: 0.17, hsky: '#4a4574', hgnd: '#332e3e', fog: '#75688e', den: 0.00260, exp: 1.12, bloom: 1.02, glow: 1.00, scale: 455, rEl: 34.0, iris: 0.60, rli: 1.20, dusk: 1.00, lamp: 1.00, grace: 0.45, kInk: '#2c2a58', wInk: '#a967c2', cInk: '#6a63bc' },
  { f: 1.00, sunEl: -18.0, sunAz: 188, sunI: 0.00, sun: '#ff8f5e', hemiI: 0.22, hsky: '#6a5f85', hgnd: '#43394a', fog: '#93819f', den: 0.00265, exp: 1.16, bloom: 1.15, glow: 1.06, scale: 485, rEl: 36.5, iris: 1.00, rli: 1.35, dusk: 1.00, lamp: 1.00, grace: 1.00, kInk: '#2e2c5c', wInk: '#a06cc6', cInk: '#7068c0' }
];
const RING_AZ = 22; // degrees, east-northeast — the sun sets opposite

const NUMS = ['sunEl', 'sunAz', 'sunI', 'hemiI', 'den', 'exp', 'bloom', 'glow', 'scale', 'rEl', 'iris', 'rli', 'dusk', 'lamp', 'grace'];
const COLS = ['sun', 'hsky', 'hgnd', 'fog', 'kInk', 'wInk', 'cInk'];

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w; // pin to far plane
}`;

const SKY_FRAG = /* glsl */`
varying vec3 vDir;
uniform vec3 uSunDir;
uniform vec3 uRingDir;
uniform float uT;      // evening 0..1
uniform float uTime;
uniform float uGlow;   // ring brightness
uniform float uGrace;
uniform float uPulseR; // pulse ripple: angular radius from its direction
uniform float uPulseA; // pulse ripple: amplitude

float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * vnoise(p); p *= 2.03; a *= 0.5; } return v; }

vec3 ramp4(vec3 a, vec3 b, vec3 c, vec3 d, float t){
  if (t < 0.3333) return mix(a, b, t / 0.3333);
  if (t < 0.6666) return mix(b, c, (t - 0.3333) / 0.3333);
  return mix(c, d, (t - 0.6666) / 0.3334);
}

void main() {
  vec3 dir = normalize(vDir);
  float e = clamp(dir.y, 0.0, 1.0);
  float t = clamp(uT, 0.0, 1.0);

  // base gradient over the evening
  vec3 zen = ramp4(vec3(0.415, 0.545, 0.740), vec3(0.250, 0.345, 0.560), vec3(0.105, 0.135, 0.290), vec3(0.048, 0.052, 0.135), t);
  vec3 hor = ramp4(vec3(1.000, 0.850, 0.630), vec3(1.000, 0.640, 0.430), vec3(0.400, 0.340, 0.540), vec3(0.095, 0.105, 0.230), t);
  vec3 col = mix(hor, zen, pow(e, 0.42));

  // sun-facing warmth + disc
  float sd = dot(dir, uSunDir);
  float sunUp = smoothstep(-0.06, 0.02, uSunDir.y);
  float lowSun = smoothstep(0.35, 0.02, uSunDir.y);
  col += vec3(1.0, 0.58, 0.32) * pow(max(sd, 0.0), 5.0) * 0.35 * lowSun * sunUp * (1.0 - e * 0.7);
  col += vec3(1.0, 0.72, 0.45) * pow(max(sd, 0.0), 90.0) * 0.9 * sunUp;
  col += vec3(1.4, 1.15, 0.85) * smoothstep(0.99988, 0.99996, sd) * 3.0 * sunUp;

  // afterglow band where the sun went down
  float after = smoothstep(-0.30, -0.02, uSunDir.y) * (1.0 - sunUp);
  vec2 flatSun = normalize(uSunDir.xz);
  vec2 flatDir = normalize(dir.xz + vec2(1e-5));
  float faceSet = pow(max(dot(flatSun, flatDir), 0.0), 3.0);
  col += vec3(0.85, 0.42, 0.28) * exp(-abs(dir.y - 0.02) * 16.0) * faceSet * after * (1.0 - t * 0.55);

  // clouds — long streaks, lit from the sun side
  float az = atan(dir.z, dir.x);
  vec2 cuv = vec2(az * 2.6, dir.y * 9.0) + vec2(uTime * 0.004, 0.0);
  float cn = fbm(cuv * vec2(1.3, 2.6));
  float band = smoothstep(0.015, 0.07, dir.y) * smoothstep(0.55, 0.16, dir.y);
  // no clouds in the second printing: poster skies are plain, and drifting
  // noise posterizes into crawling shapes. The bands carry the sky alone.

  // stars
  float night = smoothstep(0.50, 0.78, t) * (1.0 - uGrace * 0.7);
  vec3 sp = floor(dir * 260.0);
  float h = fract(sin(dot(sp, vec3(12.989, 78.233, 37.719))) * 43758.5453);
  float tw = 0.55 + 0.45 * sin(uTime * 1.7 + h * 41.0);
  float star = step(0.9974, h) * tw * night * smoothstep(0.06, 0.3, dir.y);
  float rd = max(dot(dir, uRingDir), 0.0);
  star *= 1.0 - smoothstep(0.86, 0.995, rd) * 0.85; // dim near the ring's glow
  col += vec3(0.9, 0.92, 1.0) * star * 0.8;

  // the sky answering the ring — broad and even, so the void inside it stays sky
  vec3 haloCol = vec3(0.96, 0.90, 0.74);
  col += haloCol * pow(rd, 7.0) * 0.16 * uGlow;

  // when it pulses, a slow ripple of light crosses the whole sky from its direction
  float pang = acos(clamp(rd, -1.0, 1.0));
  col += haloCol * exp(-pow((pang - uPulseR) * 4.0, 2.0)) * 0.38 * uPulseA;

  // grace — everything washes pale gold
  col = mix(col, vec3(1.0, 0.95, 0.82), uGrace * 0.82);

  gl_FragColor = vec4(col, 1.0);
}`;

export function buildAtmosphere(scene, renderer) {
  // sky dome
  const uniforms = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uRingDir: { value: new THREE.Vector3(1, 0.2, 0.4).normalize() },
    uT: { value: 0 },
    uTime: { value: 0 },
    uGlow: { value: 0.15 },
    uGrace: { value: 0 },
    uPulseR: { value: 9 },
    uPulseA: { value: 0 }
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1900, 40, 24),
    new THREE.ShaderMaterial({ uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);

  // lights
  const sun = new THREE.DirectionalLight(0xffd9a8, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 3072);
  const sc = sun.shadow.camera;
  sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 5; sc.far = 320;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.6;
  scene.add(sun); scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xbcd2ea, 0x77705c, 0.5);
  scene.add(hemi);

  const ringLight = new THREE.DirectionalLight(0xf1e6c6, 0);
  // the third light of the evening casts too: pale shadows, pointing away from it
  ringLight.shadow.mapSize.set(3072, 3072);
  const rc = ringLight.shadow.camera;
  rc.left = -45; rc.right = 45; rc.top = 45; rc.bottom = -45; rc.near = 5; rc.far = 320;
  ringLight.shadow.bias = -0.0006;
  ringLight.shadow.normalBias = 0.6;
  ringLight.castShadow = false;
  scene.add(ringLight); scene.add(ringLight.target);

  // the shadow cameras move in whole-texel steps, so their grids stay put in
  // the world instead of swimming under it as you walk
  const TEXEL = 90 / 3072;
  const UPV = new THREE.Vector3(0, 1, 0);
  const _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _sa = new THREE.Vector3(), _ra = new THREE.Vector3();
  function snapAnchor(dir, p, out) {
    _sr.crossVectors(dir, UPV);
    if (_sr.lengthSq() < 1e-6) _sr.set(1, 0, 0);
    _sr.normalize();
    _su.crossVectors(_sr, dir).normalize();
    const rx = Math.round(p.dot(_sr) / TEXEL) * TEXEL;
    const uy = Math.round(p.dot(_su) / TEXEL) * TEXEL;
    const dz = p.dot(dir);
    return out.copy(_sr).multiplyScalar(rx).addScaledVector(_su, uy).addScaledVector(dir, dz);
  }

  scene.fog = new THREE.FogExp2(0xeecfa4, 0.0016);

  // reusable director output
  const d = {
    sunDir: new THREE.Vector3(), ringDir: new THREE.Vector3(),
    sunCol: new THREE.Color(), hskyCol: new THREE.Color(), hgndCol: new THREE.Color(), fogCol: new THREE.Color()
  };
  const cA = new THREE.Color(), cB = new THREE.Color();

  function director(frac) {
    const f = clamp(frac, 0, 1);
    let i = 0;
    while (i < K.length - 2 && K[i + 1].f < f) i++;
    const a = K[i], b = K[i + 1];
    const t = clamp((f - a.f) / (b.f - a.f), 0, 1);
    for (const k of NUMS) d[k] = lerp(a[k], b[k], t);
    for (const k of COLS) {
      cA.set(a[k]); cB.set(b[k]);
      d[k + 'Col'] = (d[k + 'Col'] || new THREE.Color()).copy(cA).lerp(cB, t);
    }
    d.frac = f;
    const se = d.sunEl * DEG, sa = d.sunAz * DEG;
    d.sunDir.set(Math.cos(se) * Math.cos(sa), Math.sin(se), Math.cos(se) * Math.sin(sa));
    const re = d.rEl * DEG, ra = RING_AZ * DEG;
    d.ringDir.set(Math.cos(re) * Math.cos(ra), Math.sin(re), Math.cos(re) * Math.sin(ra));
    return d;
  }

  function update(frac, time, dt, playerPos) {
    director(frac);
    uniforms.uSunDir.value.copy(d.sunDir);
    uniforms.uRingDir.value.copy(d.ringDir);
    uniforms.uT.value = frac;
    uniforms.uTime.value = time;
    uniforms.uGlow.value = d.glow;
    uniforms.uGrace.value = d.grace;

    sun.color.copy(d.sunCol);
    sun.intensity = d.sunI;
    snapAnchor(d.sunDir, playerPos, _sa);
    sun.position.copy(_sa).addScaledVector(d.sunDir, 130);
    sun.target.position.copy(_sa);
    sun.castShadow = d.sunEl > 0.8;

    hemi.color.copy(d.hskyCol);
    hemi.groundColor.copy(d.hgndCol);
    hemi.intensity = d.hemiI;

    ringLight.intensity = d.rli;
    snapAnchor(d.ringDir, playerPos, _ra);
    ringLight.position.copy(_ra).addScaledVector(d.ringDir, 110);
    ringLight.target.position.copy(_ra);
    ringLight.castShadow = d.rli > 0.25; // the sun is long down before this begins

    scene.fog.color.copy(d.fogCol);
    scene.fog.density = d.den;
    renderer.toneMappingExposure = d.exp;

    sky.position.copy(playerPos);
    return d;
  }

  function setPulse(r, a) {
    uniforms.uPulseR.value = r;
    uniforms.uPulseA.value = a;
  }

  return { sky, sun, hemi, ringLight, director, update, setPulse, d };
}
