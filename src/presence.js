// presence.js — the Eminence. An annulus of pale light, an iris that opens,
// motes in slow orbit, and a constellation made of everything you witnessed.
import * as THREE from 'three';
import { TAU } from './util.js';

const DIST = 1050;

const RING_VERT = /* glsl */`
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalMatrix * normal;
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const RING_FRAG = /* glsl */`
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
uniform float uTime;
uniform float uGlow;

float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ v += a * vnoise(p); p *= 2.11; a *= 0.5; } return v; }

void main() {
  // slow auroral bands flowing around the circumference, two directions
  float n1 = fbm(vec2(vUv.x * 26.0 - uTime * 0.012, vUv.y * 2.2));
  float n2 = fbm(vec2(vUv.x * 11.0 + uTime * 0.007, vUv.y * 1.4 + 7.7));
  float band = 0.45 + 0.85 * (n1 * 0.65 + n2 * 0.35);
  band *= 1.0 + 0.05 * sin(uTime * 0.4 + vUv.x * 18.85);

  vec3 cream = vec3(1.0, 0.94, 0.78);
  vec3 violet = vec3(0.72, 0.62, 0.95);
  vec3 col = mix(cream, violet, smoothstep(0.62, 0.95, n1)) * band;

  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
  col *= (0.7 + 1.7 * fres);
  col *= (0.55 + 2.0 * uGlow);

  float alpha = mix(0.30, 0.98, smoothstep(0.1, 0.8, uGlow));
  gl_FragColor = vec4(col, alpha);
}`;

const IRIS_FRAG = /* glsl */`
varying vec2 vUv;
uniform float uTime;
uniform float uOpen;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float glow = exp(-r * 3.0);
  float rings = (0.5 + 0.5 * sin(r * 30.0 - uTime * 1.1)) * exp(-r * 1.8) * 0.30;
  float breathe = 0.92 + 0.08 * sin(uTime * 0.23);
  vec3 col = mix(vec3(1.0, 0.95, 0.80), vec3(1.0, 1.0, 0.96), glow);
  float a = uOpen * breathe * (glow * 0.9 + rings * uOpen);
  gl_FragColor = vec4(col * (0.6 + 1.8 * uOpen), a);
}`;

const IRIS_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const MOTE_VERT = /* glsl */`
attribute float aAng;
attribute float aRad;
attribute float aZ;
attribute float aSpd;
attribute float aSz;
uniform float uTime;
uniform float uPx;
varying float vTw;
void main() {
  float a = aAng + uTime * aSpd;
  vec3 p = vec3(cos(a) * aRad, sin(a) * aRad, aZ);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSz * uPx;
  vTw = sin(uTime * 1.3 + aAng * 17.0) * 0.5 + 0.5;
}`;

const MOTE_FRAG = /* glsl */`
uniform float uGlow;
varying float vTw;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.05, d) * (0.25 + 0.75 * vTw) * uGlow * 0.8;
  gl_FragColor = vec4(1.0, 0.95, 0.8, a);
}`;

const STAR_VERT = /* glsl */`
attribute float aBorn;
uniform float uTime;
uniform float uPx;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float age = max(uTime - aBorn, 0.0);
  float pop = 1.0 + 3.5 * exp(-age * 1.4);
  gl_PointSize = uPx * pop;
  vA = (0.75 + 0.25 * sin(uTime * 2.0 + aBorn * 13.0)) * min(age * 2.0, 1.0);
}`;

const STAR_FRAG = /* glsl */`
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.02, d) * vA;
  gl_FragColor = vec4(1.0, 0.97, 0.88, a);
}`;

// annular glow — bright at the ring's radius, nearly empty in the middle,
// so the Eminence holds a circle of plain sky inside itself
function annularTexture(size) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255,240,205,0.02)');
  grad.addColorStop(0.30, 'rgba(255,240,205,0.05)');
  grad.addColorStop(0.435, 'rgba(255,240,205,0.55)');
  grad.addColorStop(0.56, 'rgba(255,238,210,0.16)');
  grad.addColorStop(1.0, 'rgba(255,240,205,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(cv);
}

export function buildPresence(scene, rng) {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.x = 0.13;
  group.add(inner);
  scene.add(group);

  const timeU = { value: 0 };
  const glowU = { value: 0.15 };

  // halo behind everything
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 4.6),
    new THREE.MeshBasicMaterial({
      map: annularTexture(512),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    })
  );
  halo.position.z = -0.06;
  halo.renderOrder = 1;
  inner.add(halo);

  // the annulus
  const ringMat = new THREE.ShaderMaterial({
    uniforms: { uTime: timeU, uGlow: glowU },
    vertexShader: RING_VERT, fragmentShader: RING_FRAG,
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.052, 26, 220), ringMat);
  ring.renderOrder = 3;
  inner.add(ring);

  // iris — opens at the end
  const irisMat = new THREE.ShaderMaterial({
    uniforms: { uTime: timeU, uOpen: { value: 0 } },
    vertexShader: IRIS_VERT, fragmentShader: IRIS_FRAG,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
  });
  const iris = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), irisMat);
  iris.position.z = 0.015;
  iris.renderOrder = 2;
  inner.add(iris);

  // orbiting motes
  const NM = 650;
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NM * 3), 3)); // unused, required
  const ang = new Float32Array(NM), rad = new Float32Array(NM), zz = new Float32Array(NM), spd = new Float32Array(NM), sz = new Float32Array(NM);
  for (let i = 0; i < NM; i++) {
    ang[i] = rng() * TAU;
    const g = (rng() + rng()) * 0.5; // cluster near ring
    rad[i] = 0.86 + (g - 0.5) * 0.62;
    zz[i] = (rng() - 0.5) * 0.16;
    spd[i] = (rng() < 0.5 ? -1 : 1) * (0.01 + rng() * 0.05);
    sz[i] = 0.6 + rng() * 1.7;
  }
  mg.setAttribute('aAng', new THREE.BufferAttribute(ang, 1));
  mg.setAttribute('aRad', new THREE.BufferAttribute(rad, 1));
  mg.setAttribute('aZ', new THREE.BufferAttribute(zz, 1));
  mg.setAttribute('aSpd', new THREE.BufferAttribute(spd, 1));
  mg.setAttribute('aSz', new THREE.BufferAttribute(sz, 1));
  const motes = new THREE.Points(mg, new THREE.ShaderMaterial({
    uniforms: { uTime: timeU, uGlow: glowU, uPx: { value: 2.4 } },
    vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
  }));
  motes.frustumCulled = false;
  motes.renderOrder = 4;
  inner.add(motes);

  // constellation of witnessed things
  const MAXSTARS = 720;
  const sg = new THREE.BufferGeometry();
  const spos = new Float32Array(MAXSTARS * 3);
  const sborn = new Float32Array(MAXSTARS);
  sg.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  sg.setAttribute('aBorn', new THREE.BufferAttribute(sborn, 1));
  sg.setDrawRange(0, 0);
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uTime: timeU, uPx: { value: 3.2 } },
    vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
  });
  const stars = new THREE.Points(sg, starMat);
  stars.frustumCulled = false;
  stars.position.z = 0.03;
  stars.renderOrder = 5;
  inner.add(stars);

  let nStars = 0;
  let pulseV = 0;
  const GOLD = 2.39996322972865332;

  // in the second printing, It is a spot ink: the presence renders on its own
  // plate (layer 1) and never touches the world's three
  group.traverse(o => o.layers.set(1));

  const api = {
    group,
    starCount: () => nStars,
    center: () => group.position,
    pulse(s = 1) { pulseV = Math.min(1.4, pulseV + s); },
    addStar() {
      if (nStars >= MAXSTARS) return;
      const n = nStars++;
      const r = 0.06 + 0.46 * Math.sqrt((n + 0.5) / 90);
      const th = n * GOLD;
      spos[n * 3] = Math.cos(th) * Math.min(r, 0.62);
      spos[n * 3 + 1] = Math.sin(th) * Math.min(r, 0.62);
      spos[n * 3 + 2] = 0;
      sborn[n] = timeU.value;
      sg.attributes.position.needsUpdate = true;
      sg.attributes.aBorn.needsUpdate = true;
      sg.setDrawRange(0, nStars);
    },
    applyDirector(d) {
      group.position.copy(d.ringDir).multiplyScalar(DIST);
      group.position.y = Math.max(group.position.y, 30);
      group.lookAt(0, 40, 0);
      group.scale.setScalar(d.scale);
      glowU.value = d.glow + pulseV * 0.5;
      irisMat.uniforms.uOpen.value = d.iris + pulseV * 0.06;
      halo.material.opacity = 0.25 + d.glow * 0.55 + pulseV * 0.35;
      motes.material.uniforms.uPx.value = 1.4 + d.scale / 160 + pulseV * 2.0;
      starMat.uniforms.uPx.value = 2.4 + d.scale / 140;
    },
    update(dt) {
      timeU.value += dt;
      pulseV *= Math.exp(-dt / 2.0);
      inner.rotation.z += dt * (0.004 + pulseV * 0.01);
    }
  };
  return api;
}
