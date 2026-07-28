// ascension.js — everything that rises: dust, fireflies, witness-motes, leaves,
// and at the end, the loose things of the world.
import * as THREE from 'three';
import { TAU, rand, clamp, lerp, smooth } from './util.js';

const FIREFLY_VERT = /* glsl */`
attribute float aPh;
uniform float uTime;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(160.0 / -mv.z, 2.0, 9.0);
  float b = 0.5 + 0.5 * sin(uTime * 2.1 + aPh * 23.0);
  vA = pow(b, 3.0);
}`;
const FIREFLY_FRAG = /* glsl */`
uniform float uA;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.05, length(c)) * vA * uA;
  gl_FragColor = vec4(1.0, 0.87, 0.54, a);
}`;

const TRAV_VERT = /* glsl */`
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(700.0 / -mv.z, 2.5, 16.0);
}`;
const TRAV_FRAG = /* glsl */`
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.03, d);
  gl_FragColor = vec4(1.0, 0.95, 0.8, a * 0.95);
}`;

export function buildAscension(scene, rng, world, presence) {
  // ---- ambient updrift — round printed sparks, big enough to read on flat fields ----
  const dotTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 3, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.7, 'rgba(255,255,255,0.9)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();
  const NA = 320;
  const aPos = new Float32Array(NA * 3);
  const aDat = []; // {vy, ph}
  for (let i = 0; i < NA; i++) {
    aPos[i * 3] = rand(rng, -60, 60);
    aPos[i * 3 + 1] = rand(rng, 0, 18);
    aPos[i * 3 + 2] = rand(rng, -60, 60);
    aDat.push({ vy: rand(rng, 0.5, 1.4), ph: rng() * TAU });
  }
  const aGeo = new THREE.BufferGeometry();
  aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
  const aMat = new THREE.PointsMaterial({
    map: dotTex, color: 0xffe8c0, size: 0.24, transparent: true, opacity: 0.06,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
  });
  const aPts = new THREE.Points(aGeo, aMat);
  aPts.frustumCulled = false;
  scene.add(aPts);
  const aCream = new THREE.Color(0xffe8c0), aGold = new THREE.Color(0xdcb45e);

  // ---- fireflies ----
  const zones = world.fireflyZones.length ? world.fireflyZones : [[0, 0]];
  const NF = 64;
  const fPos = new Float32Array(NF * 3);
  const fPh = new Float32Array(NF);
  const fDat = [];
  for (let i = 0; i < NF; i++) {
    const z = zones[i % zones.length];
    fDat.push({ cx: z[0] + rand(rng, -3, 3), cz: z[1] + rand(rng, -3, 3), r: rand(rng, 0.5, 2.6), h: rand(rng, 0.4, 1.8), sp: rand(rng, 0.2, 0.7), ph: rng() * TAU });
    fPh[i] = rng();
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fGeo.setAttribute('aPh', new THREE.BufferAttribute(fPh, 1));
  const fMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uA: { value: 0 } },
    vertexShader: FIREFLY_VERT, fragmentShader: FIREFLY_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const fPts = new THREE.Points(fGeo, fMat);
  fPts.frustumCulled = false;
  scene.add(fPts);

  // ---- travelers (witness-motes and released fireflies) ----
  const NT = 90;
  const tPos = new Float32Array(NT * 3);
  for (let i = 0; i < NT; i++) tPos[i * 3 + 1] = -100;
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  const tMat = new THREE.ShaderMaterial({
    vertexShader: TRAV_VERT, fragmentShader: TRAV_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const tPts = new THREE.Points(tGeo, tMat);
  tPts.frustumCulled = false;
  tPts.layers.set(1); // witness-motes travel in Its ink
  scene.add(tPts);
  const travelers = [];
  for (let i = 0; i < NT; i++) travelers.push({ active: false, t: 0, dur: 7, p0: new THREE.Vector3(), ctrl: new THREE.Vector3() });

  function traveler(pos, dur = 7.5) {
    const tr = travelers.find(t => !t.active) || travelers[0];
    tr.active = true;
    tr.t = 0;
    tr.dur = dur;
    tr.p0.copy(pos);
    const target = presence.center();
    tr.ctrl.copy(pos).lerp(target, 0.35);
    tr.ctrl.y += 30 + pos.distanceTo(target) * 0.06;
    tr.ctrl.x += rand(rng, -20, 20);
    tr.ctrl.z += rand(rng, -20, 20);
    return tr;
  }

  // ---- leaves at the very end ----
  const NL = 240;
  const lPos = new Float32Array(NL * 3);
  const lCol = new Float32Array(NL * 3);
  const lDat = [];
  const greens = [new THREE.Color('#7d8a5a'), new THREE.Color('#93995e'), new THREE.Color('#b9974e')];
  for (let i = 0; i < NL; i++) {
    const p = world.canopySample();
    lPos[i * 3] = p.x; lPos[i * 3 + 1] = p.y; lPos[i * 3 + 2] = p.z;
    const c = greens[i % 3];
    lCol[i * 3] = c.r; lCol[i * 3 + 1] = c.g; lCol[i * 3 + 2] = c.b;
    lDat.push({ x: p.x, y: p.y, z: p.z, start: 0.885 + (i / NL) * 0.1, vy: rand(rng, 0.3, 0.75), ph: rng() * TAU, rise: 0 });
  }
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
  lGeo.setAttribute('color', new THREE.BufferAttribute(lCol, 3));
  const lMat = new THREE.PointsMaterial({ map: dotTex, vertexColors: true, size: 0.2, transparent: true, opacity: 0, depthWrite: false });
  const lPts = new THREE.Points(lGeo, lMat);
  lPts.frustumCulled = false;
  scene.add(lPts);

  const _target = new THREE.Vector3();
  function update(dt, time, frac, playerPos, hold = false) {
    // ambient — during the Regard the dust hangs where it is.
    // The sparks climb, and take on Its ink as they go.
    const drift = hold ? 0 : 0.35 + 2.2 * smooth(0.5, 0.98, frac);
    aMat.opacity = 0.06 + 0.18 * smooth(0.3, 0.55, frac) + 0.55 * smooth(0.6, 0.95, frac);
    aMat.color.copy(aCream).lerp(aGold, smooth(0.55, 0.9, frac));
    for (let i = 0; i < NA; i++) {
      if (hold) break;
      let x = aPos[i * 3], y = aPos[i * 3 + 1], z = aPos[i * 3 + 2];
      y += aDat[i].vy * drift * dt * 0.4;
      x += Math.sin(time * 0.5 + aDat[i].ph) * dt * 0.3;
      z += Math.cos(time * 0.4 + aDat[i].ph * 1.7) * dt * 0.3;
      const dx = x - playerPos.x, dz = z - playerPos.z;
      if (y > playerPos.y + 26 || y < playerPos.y - 42 || dx * dx + dz * dz > 2600) {
        const th = rng() * TAU, r = 6 + rng() * 42;
        x = playerPos.x + Math.cos(th) * r;
        z = playerPos.z + Math.sin(th) * r;
        y = playerPos.y * 0.9 + rand(rng, 0, 2.5);
      }
      aPos[i * 3] = x; aPos[i * 3 + 1] = y; aPos[i * 3 + 2] = z;
    }
    aGeo.attributes.position.needsUpdate = true;

    // fireflies
    if (!hold) fMat.uniforms.uTime.value = time;
    fMat.uniforms.uA.value = smooth(0.3, 0.42, frac) * (1 - smooth(0.8, 0.92, frac));
    if (fMat.uniforms.uA.value > 0.01 && !hold) {
      for (let i = 0; i < NF; i++) {
        const d = fDat[i];
        fPos[i * 3] = d.cx + Math.cos(time * d.sp + d.ph) * d.r;
        fPos[i * 3 + 1] = 0.5 + d.h + Math.sin(time * d.sp * 1.7 + d.ph * 2) * 0.3;
        fPos[i * 3 + 2] = d.cz + Math.sin(time * d.sp * 0.8 + d.ph) * d.r;
      }
      fGeo.attributes.position.needsUpdate = true;
    }

    // travelers
    _target.copy(presence.center());
    for (let i = 0; i < NT; i++) {
      const tr = travelers[i];
      if (!tr.active) { tPos[i * 3 + 1] = -100; continue; }
      tr.t += dt / tr.dur;
      if (tr.t >= 1) {
        tr.active = false;
        tPos[i * 3 + 1] = -100;
        presence.addStar();
        continue;
      }
      const t = tr.t, u = 1 - t;
      const tt = t * t * (3 - 2 * t);
      const uu = 1 - tt;
      tPos[i * 3] = uu * uu * tr.p0.x + 2 * uu * tt * tr.ctrl.x + tt * tt * _target.x;
      tPos[i * 3 + 1] = uu * uu * tr.p0.y + 2 * uu * tt * tr.ctrl.y + tt * tt * _target.y;
      tPos[i * 3 + 2] = uu * uu * tr.p0.z + 2 * uu * tt * tr.ctrl.z + tt * tt * _target.z;
    }
    tGeo.attributes.position.needsUpdate = true;

    // leaves
    const leafOn = smooth(0.88, 0.92, frac);
    lMat.opacity = leafOn * 0.85;
    if (leafOn > 0 && !hold) {
      for (let i = 0; i < NL; i++) {
        const d = lDat[i];
        if (frac > d.start) {
          d.rise += d.vy * dt;
          lPos[i * 3] = d.x + Math.sin(time * 1.1 + d.ph) * 0.5;
          lPos[i * 3 + 1] = d.y + d.rise;
          lPos[i * 3 + 2] = d.z + Math.cos(time * 0.9 + d.ph) * 0.5;
        }
      }
      lGeo.attributes.position.needsUpdate = true;
    }

    // loose things of the world — they go light before they go up.
    // From the floating-things hour each one lifts a handspan off the grass
    // and waits there, barely turning; at the end they rise for real.
    if (frac > 0.74 && !hold) {
      for (const o of world.loose) {
        const start = 0.76 + o.delay * 0.1;
        if (frac < start) continue;
        o.hovT = (o.hovT || 0) + dt;
        const hover = smooth(0, 12, o.hovT) * 0.16
          + Math.sin(time * 0.6 + o.delay * 9.0) * 0.02 * Math.min(1, o.hovT / 12);
        let rise = 0;
        if (frac > 0.9) {
          o.riseT = (o.riseT || 0) + dt;
          rise = o.riseT * (0.25 + o.spin * 0.4);
        }
        o.mesh.position.y = o.baseY + hover + rise;
        o.mesh.rotation.y += dt * o.spin * (rise > 0 ? 0.5 : 0.06);
        if (rise > 0) o.mesh.rotation.z += dt * o.spin * 0.13;
      }
    }
  }

  return { update, traveler };
}
