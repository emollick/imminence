// main.js — the evening itself. It cannot be paused.
// playing → gathering (what was seen goes first) → the Regard (the world holds,
// and the attention you spent all evening comes back around) → the constellation.
import * as THREE from 'three';
import { mulberry32, clamp, lerp, smooth } from './util.js';
import {
  INTRO, ANNOUNCEMENTS, endStats, endFinal, litanyFile,
  youLabel, YOU_LINE_STILL, YOU_LINE_MOVING, SEEN_WORD, regardStat
} from './corpus.js';
import { buildAtmosphere } from './sky.js';
import { buildPresence } from './presence.js';
import { buildWorld } from './world.js';
import { buildPeople } from './people.js';
import { Registry, WitnessSystem } from './witness.js';
import { buildAscension } from './ascension.js';
import { AudioEngine } from './audio.js';
import { WalkControls } from './controls.js';
import { makePost } from './post.js?v=4';
import { Hud } from './hud.js';

// ---------------- params ----------------
const Q = new URLSearchParams(location.search);
const SEED = parseInt(Q.get('seed') || '1214', 10) || 1214;
const FAST = parseFloat(Q.get('fast') || '1') || 1;
const START_T = clamp(parseFloat(Q.get('t') || '0') || 0, 0, 1);
const SHOT = Q.has('shot');
const EVENING = 600 / FAST;

// ---------------- three ----------------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 2600);
const rig = new THREE.Group();
camera.position.y = 1.62;
rig.add(camera);
scene.add(rig);

// ---------------- build ----------------
const rng = mulberry32(SEED);
const hud = new Hud();
const audio = new AudioEngine();
const reg = new Registry();
const atmo = buildAtmosphere(scene, renderer);
const presence = buildPresence(scene, mulberry32(SEED ^ 0x9e37));
const world = buildWorld(scene, rng, reg);
const ascend = buildAscension(scene, mulberry32(SEED ^ 0x51ab), world, presence);
const people = buildPeople(scene, mulberry32(SEED ^ 0x2c9f), reg, world, {
  traveler: (pos, dur) => ascend.traveler(pos, dur),
  caption: (text, dur) => hud.caption(text, dur)
});
const controls = new WalkControls(canvas, rig, camera, world, {
  onStep: s => audio.footstep(s),
  onPause: () => { if (state === 'playing' && !SHOT) hud.pause(true); },
  onMute: () => audio.setMute(!audio.muted)
});
rig.position.set(world.spawn.x, 0, world.spawn.z);
// you begin facing the sun going down — the ordinary miracle first.
// The other one is behind you, and comes as a turn.
{
  const d0 = atmo.update(START_T, 0, 0.016, rig.position);
  controls.yaw = Math.atan2(-d0.sunDir.x, -d0.sunDir.z);
  rig.rotation.y = controls.yaw; // the start backdrop faces it too
}

let vigPulse = 0;
function ackRoute(e) {
  audio.duck();
  vigPulse = 1;
  if (e.ack) e.ack();
  if (e.kind === 'car' && e.label.indexOf('radio') >= 0) audio.radioEcho(e.note);
  if (e.kind !== 'person' && e.kind !== 'dog') {
    const px = e.obj ? e.obj.position.x : e.x;
    const pz = e.obj ? e.obj.position.z : e.z;
    const py = (e.obj ? e.obj.position.y : 0) + Math.min(e.y, 2.4);
    world.flash(px, py, pz);
  }
}

const witness = new WitnessSystem(reg, {
  bell: i => audio.bell(i),
  traveler: p => ascend.traveler(p, 7),
  line: (label, line) => hud.showLine(label, line),
  tally: n => hud.tally(n),
  progress: (t, label, seen) => hud.progress(t, label, seen),
  ack: e => ackRoute(e)
});
const post = makePost(renderer, scene, camera);

// beacon: for the first minutes, a firefly-soft light over the nearest seeable thing
const beacon = new THREE.Sprite(new THREE.SpriteMaterial({
  map: (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,236,190,0.85)');
    gr.addColorStop(0.4, 'rgba(255,236,190,0.28)');
    gr.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })(),
  transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
}));
beacon.scale.setScalar(0.7);
beacon.visible = false;
beacon.layers.set(1); // the beacon is Its attention, printed in Its ink
scene.add(beacon);
let beaconTarget = null, beaconScan = 0;

// the Regard: a ring of attention on the ground — the same mark as the reticle
const REGARD_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const REGARD_FRAG = /* glsl */`
varying vec2 vUv;
uniform float uProg, uT, uA;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float ring = smoothstep(0.05, 0.012, abs(r - 0.58));
  float ang = atan(p.y, p.x) + 3.14159265;
  float arc = step(ang, uProg * 6.2831853) * smoothstep(0.045, 0.012, abs(r - 0.72));
  float glow = exp(-r * 2.3) * 0.13 * (0.72 + 0.28 * sin(uT * 1.6));
  float a = (ring * 0.42 + arc * 0.85 + glow) * uA;
  gl_FragColor = vec4(1.0, 0.93, 0.72, a);
}`;
const regardMat = new THREE.ShaderMaterial({
  uniforms: { uProg: { value: 0 }, uT: { value: 0 }, uA: { value: 0 } },
  vertexShader: REGARD_VERT, fragmentShader: REGARD_FRAG,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
});
const regardRing = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), regardMat);
regardRing.position.y = 0.075;
regardRing.visible = false;
regardRing.layers.set(1); // the Regard is printed in Its ink too
scene.add(regardRing);
// and everyone else stands in one too — attention falls on the whole town at once
const figRingMat = new THREE.ShaderMaterial({
  uniforms: { uProg: { value: 0 }, uT: { value: 0 }, uA: { value: 0 } },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
  fragmentShader: REGARD_FRAG,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
});
let figRings = null;

// ---------------- state ----------------
let state = 'start'; // start | playing | gathering | regard | coda
let simTime = START_T * EVENING;
let wallTime = 0;
let started = false;
let introT = 0;
let introQ = INTRO.slice();
if (controls.touch) introQ = introQ.map(a =>
  a.text.indexOf('Hold E') === 0 ? { ...a, text: 'Hold SEE to see. SIT to sit down. That is all there is.' } : a);
const announced = new Set();
for (const a of ANNOUNCEMENTS) if (a.f < START_T) announced.add(a.f);
if (START_T > 0.02) introQ = [];
const stats = { dist: 0, sitTime: 0, dogCame: false };

// the Eminence answers: scripted early, then in dialogue with your witnessing
const scriptedPulses = [0.03, 0.19, 0.44, 0.7];
const pulseThresholds = [3, 7, 12, 18, 25, 34, 45];
const pulsedScripted = new Set();
for (const f of scriptedPulses) if (f < START_T) pulsedScripted.add(f);
const pulsedCounts = new Set();
let lastPulseAt = -99;
let prevWitnessCount = 0;
let phonePlayed = false, snapped = false, flutterPlayed = false;
let pulseAge = 99, pulseStr = 0;
function doPulse(strength = 1) {
  presence.pulse(strength);
  audio.pulseSwell();
  world.dip();     // the streetlights feel it
  world.surge();   // the water in town rises for a breath
  people.alert();  // Biscuit stops and stares
  pulseAge = 0;
  pulseStr = strength;
  lastPulseAt = wallTime;
}

// ending machinery
let gatherList = [], gatherIdx = 0, gatherT = 0, gatherStep = 0.5;
let regardT = 0, regardProg = 0, regardMoved = 0, regardStartPos = null;
const _pv = new THREE.Vector3();
let youLineShown = false, seenShown = false, seenAt = 0, whiteT = 0;
let endSpeed = 1;
const _gp = new THREE.Vector3();

// project Its center (for the halo) and the sun (for the warm plate) into
// whatever buffer we are about to print — with fresh camera matrices, so a
// just-turned look doesn't smear them
function updateSpotProjections(wCss, hCss) {
  camera.updateMatrixWorld(true);
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  const pr2 = renderer.getPixelRatio();
  if (post.film.uniforms.uRingC) {
    _pv.copy(presence.center()).project(camera);
    if (_pv.z < 1) {
      post.film.uniforms.uRingC.value.set((_pv.x * 0.5 + 0.5) * wCss * pr2, (_pv.y * 0.5 + 0.5) * hCss * pr2);
    }
  }
  if (post.film.uniforms.uSunPx) {
    _pv.copy(atmo.d.sunDir).multiplyScalar(1400).add(rig.position).project(camera);
    if (_pv.z < 1 && _pv.z > -1) {
      post.film.uniforms.uSunPx.value.set((_pv.x * 0.5 + 0.5) * wCss * pr2, (_pv.y * 0.5 + 0.5) * hCss * pr2);
      post.film.uniforms.uSunA.value = smooth(-3.2, -0.6, atmo.d.sunEl); // the hills do the setting, per-pixel; this only ends it once truly under
    } else {
      post.film.uniforms.uSunA.value = 0;
    }
  }
}

function nearestPlace(x, z) {
  if (x > -42 && x < -10 && z > -14 && z < 18) return 'in the park';
  let best = null, bd = 1e9;
  for (const st of world.streets) {
    for (let i = 0; i < st.pts.length - 1; i += 2) {
      const d = Math.hypot(st.pts[i][0] - x, st.pts[i][1] - z);
      if (d < bd) { bd = d; best = st.name; }
    }
  }
  return bd < 26 ? 'on ' + best : 'in the open';
}

// ---------------- start / pause / end ----------------
const startEl = document.getElementById('start');
document.getElementById('begin').addEventListener('click', beginEvening);
document.getElementById('resume').addEventListener('click', () => {
  hud.pause(false);
  controls.lock();
});
function beginEvening() {
  if (started) return;
  started = true;
  audio.begin();
  if (Q.has('mute')) audio.setMute(true);
  controls.lock();
  startEl.classList.add('gone');
  state = 'playing';
}
if (SHOT) {
  startEl.style.display = 'none';
  started = true;
  state = 'playing';
  audio.muted = true;
  introQ = [];
  for (const a of ANNOUNCEMENTS) announced.add(a.f);
  if (Q.get('pos')) {
    const [x, z] = Q.get('pos').split(',').map(Number);
    if (isFinite(x) && isFinite(z)) rig.position.set(x, 0, z);
  }
  if (Q.get('look')) {
    const [az, el] = Q.get('look').split(',').map(Number);
    if (isFinite(az)) controls.yaw = az * Math.PI / 180;
    if (isFinite(el)) controls.pitch = el * Math.PI / 180;
  }
}

function enterGathering() {
  if (state !== 'playing') return;
  state = 'gathering';
  hud.progress(null);
  beacon.visible = false;
  gatherList = witness.litany.slice();
  gatherIdx = 0;
  gatherT = 0;
  gatherStep = gatherList.length ? clamp(12 / gatherList.length, 0.3, 0.8) : 0.5;
}
function gatherStreak(e) {
  if (e.obj) _gp.set(e.obj.position.x, e.obj.position.y + e.y, e.obj.position.z);
  else _gp.set(e.x, e.y, e.z);
  for (let k = 0; k < 3; k++) {
    ascend.traveler(new THREE.Vector3(_gp.x + (rng() - 0.5) * 0.6, _gp.y + k * 0.2, _gp.z + (rng() - 0.5) * 0.6), 3.4 + k * 0.3);
  }
  hud.gatherName(e.label);
  audio.bellFreq(e.note || 440, 0.08, 1.5);
}
function enterRegard() {
  if (state !== 'gathering') return;
  state = 'regard';
  regardT = 0; regardProg = 0; regardMoved = 0;
  regardStartPos = rig.position.clone();
  audio.hush();
  // your ring
  regardRing.visible = true;
  regardRing.position.set(rig.position.x, 0.075, rig.position.z);
  // everyone's rings
  const figs = people.figurePositions();
  if (figs.length) {
    const g = new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2);
    figRings = new THREE.InstancedMesh(g, figRingMat, figs.length);
    const dummy = new THREE.Object3D();
    figs.forEach((f, i) => {
      dummy.position.set(f.x, f.y + 0.05, f.z);
      dummy.updateMatrix();
      figRings.setMatrixAt(i, dummy.matrix);
    });
    figRings.frustumCulled = false;
    figRings.layers.set(1);
    scene.add(figRings);
  }
}
function enterCoda() {
  if (state === 'coda') return;
  state = 'coda';
  controls.enabled = false;
  controls.unlock(true);
  hud.pause(false);
  const items = witness.litany.slice();
  items.push({ label: 'you', you: true });
  const statsText = endStats(stats) + ' ' + regardStat(regardMoved > 4);
  hud.codaStart(items, statsText, endFinal(witness.litany.length), {
    onKeep: downloadLitany,
    onAgain: () => { location.href = location.pathname + '?seed=' + (1 + Math.floor(Math.random() * 99998)); },
    onNote: i => {
      const it = items[i];
      if (it && it.you) audio.bellFreq(164.81, 0.075, 3.6);
      else if (it && it.note) audio.bellFreq(it.note, 0.055, 1.9);
    }
  });
}
function downloadLitany() {
  const txt = litanyFile(witness.litany, stats, SEED);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' }));
  a.download = 'fairhill-litany.txt';
  a.click();
}

// looked away? the evening kept going, gently
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = performance.now();
    if (SHOT) startPump();
  } else if (hiddenAt && state === 'playing') {
    simTime += ((performance.now() - hiddenAt) / 1000) * 0.25;
    hiddenAt = 0;
  }
});
// message-channel pump so dev screenshots advance while the tab is hidden
let pumping = false;
const ch = new MessageChannel();
let pumpLast = 0;
ch.port1.onmessage = () => {
  if (document.hidden) {
    const now = performance.now();
    if (now - pumpLast > 50) { pumpLast = now; tick(now); }
    ch.port2.postMessage(0);
  } else pumping = false;
};
function startPump() {
  if (pumping) return;
  pumping = true;
  ch.port2.postMessage(0);
}
if (SHOT && document.hidden) startPump();

canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  document.getElementById('fallback').style.display = 'flex';
});

// ---------------- loop ----------------
let last = performance.now();
let fps = 60, fpsT = 0, qStep = 0;
const _spr = { d: 999 };

function tick(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  wallTime += dt;
  if (state === 'playing' && !SHOT) simTime += dt;
  const frac = clamp(simTime / EVENING, 0, 1);
  const hold = state === 'regard' || state === 'coda';

  const d = atmo.update(frac, wallTime, dt, rig.position);
  presence.applyDirector(d);
  presence.update(dt);
  world.tick(dt, wallTime, d, hold);
  people.update(dt, wallTime, frac, d.ringDir, rig.position, controls.seated, hold);
  ascend.update(dt, wallTime, frac, rig.position, hold);
  if (state !== 'start') {
    controls.update(dt);
    if (state === 'playing') witness.update(dt, camera, controls.holdE, frac);
  }

  // audio environment
  if (audio.ready) {
    _spr.d = 999;
    for (const s of world.sprinklers) {
      const dd = Math.hypot(s.x - rig.position.x, s.z - rig.position.z);
      if (dd < _spr.d) _spr.d = dd;
    }
    const radD = world.radioPos ? Math.hypot(world.radioPos.x - rig.position.x, world.radioPos.z - rig.position.z) : 999;
    audio.update(dt, { frac, sprD: _spr.d, radD });
  }

  if (state === 'playing') {
    introT += dt;
    while (introQ.length && introQ[0].at <= introT) {
      const c = introQ.shift();
      hud.caption(c.text, c.dur, c.cls);
    }
    for (const a of ANNOUNCEMENTS) {
      if (frac >= a.f && !announced.has(a.f)) {
        announced.add(a.f);
        hud.announce(a.text);
        break;
      }
    }
    for (const f of scriptedPulses) {
      if (frac >= f && !pulsedScripted.has(f)) {
        pulsedScripted.add(f);
        if (wallTime - lastPulseAt > 12) doPulse(1);
      }
    }
    // once: the birds go — heard, not announced
    if (!flutterPlayed && frac >= 0.243) { flutterPlayed = true; audio.flutter(); }
    // once: a telephone rings in one of the houses, and is let ring
    if (!phonePlayed && frac >= 0.552) { phonePlayed = true; if (!audio.muted) audio.phone(); }
    // once: every head in Fairhill turns at the same moment
    if (!snapped && frac >= 0.62) { snapped = true; people.snap(); }
    const wc = witness.litany.length;
    if (wc !== prevWitnessCount) {
      prevWitnessCount = wc;
      for (const th of pulseThresholds) {
        if (wc >= th && !pulsedCounts.has(th) && wallTime - lastPulseAt > 16) {
          pulsedCounts.add(th);
          doPulse(0.85);
          break;
        }
      }
    }
    // beacon toward the first few seeable things
    if (wc < 3 && frac < 0.6 && introT > 12) {
      beaconScan -= dt;
      if (beaconScan <= 0) {
        beaconScan = 0.7;
        let best = null, bd = 26;
        for (const e of reg.list) {
          if (e.seen) continue;
          const px = e.obj ? e.obj.position.x : e.x;
          const pz = e.obj ? e.obj.position.z : e.z;
          const dd = Math.hypot(px - rig.position.x, pz - rig.position.z);
          if (dd < bd) { bd = dd; best = e; }
        }
        beaconTarget = best;
      }
      if (beaconTarget) {
        const e = beaconTarget;
        const px = e.obj ? e.obj.position.x : e.x;
        const pz = e.obj ? e.obj.position.z : e.z;
        const py = (e.obj ? e.obj.position.y : 0) + e.y + 1.1;
        beacon.visible = true;
        beacon.position.set(px, py + Math.sin(wallTime * 1.6) * 0.14, pz);
        beacon.material.opacity = 0.2 + 0.13 * Math.sin(wallTime * 2.2);
      } else beacon.visible = false;
    } else beacon.visible = false;

    if (frac >= 0.92 && !audio.muted) audio.arrival();
    if (frac >= 1 && !SHOT) enterGathering();
  } else if (state === 'gathering') {
    gatherT += dt * endSpeed;
    while (gatherIdx < gatherList.length && gatherT >= gatherIdx * gatherStep) {
      gatherStreak(gatherList[gatherIdx++]);
    }
    if (gatherIdx >= gatherList.length && gatherT > gatherList.length * gatherStep + 2) enterRegard();
  } else if (state === 'regard') {
    regardT += dt * endSpeed;
    regardMat.uniforms.uT.value = wallTime;
    figRingMat.uniforms.uT.value = wallTime;
    // your ring keeps up with you, unhurried
    regardRing.position.x = lerp(regardRing.position.x, rig.position.x, 1 - Math.exp(-3.2 * dt));
    regardRing.position.z = lerp(regardRing.position.z, rig.position.z, 1 - Math.exp(-3.2 * dt));
    regardMat.uniforms.uA.value = Math.min(1, regardT / 2);
    figRingMat.uniforms.uA.value = clamp((regardT - 1.2) / 3, 0, 0.55);
    // it reads you at its own pace; moving only slows the reading
    const speed = Math.hypot(controls.vel.x, controls.vel.y);
    if (speed > 0.5) regardMoved += speed * dt;
    if (regardT > 2.6 && !seenShown) {
      regardProg = clamp(regardProg + (dt * endSpeed / 7.5) * (speed > 0.6 ? 0.3 : 1), 0, 1);
      if (regardT > 17) regardProg = 1;
    }
    regardMat.uniforms.uProg.value = regardProg;
    if (!youLineShown && regardT > 2.4) {
      youLineShown = true;
      hud.showLine(youLabel(nearestPlace(rig.position.x, rig.position.z)), regardMoved > 2 ? YOU_LINE_MOVING : YOU_LINE_STILL, 7);
    }
    if (regardProg >= 1 && !seenShown) {
      seenShown = true;
      seenAt = regardT;
      hud.showLine('YOU', SEEN_WORD, 5);
      audio.seen();
      vigPulse = 1.2;
      ascend.traveler(new THREE.Vector3(rig.position.x, 1.7, rig.position.z), 5.5);
      doPulse(1.2);
    }
    if (seenShown && regardT > seenAt + 1.8) {
      whiteT += (dt * endSpeed) / 2.8;
      post.film.uniforms.uWhite.value = Math.pow(clamp(whiteT, 0, 1), 1.5);
      if (whiteT >= 1) enterCoda();
    }
  } else if (state === 'coda') {
    post.film.uniforms.uWhite.value = 1;
    hud.codaUpdate(dt);
  }

  stats.dist = controls.dist;
  stats.sitTime = controls.sitTime;
  stats.dogCame = people.dog.follow;

  vigPulse *= Math.exp(-dt * 2.1);
  post.film.uniforms.uVig.value = 0.34 + vigPulse * 0.15;

  // the pulse ripple crossing the sky — and the print shuddering in its frame
  pulseAge += dt;
  atmo.setPulse(0.2 + pulseAge * 1.0, pulseAge < 6 ? Math.exp(-pulseAge / 1.4) * pulseStr : 0);
  if (post.film.uniforms.uJolt) post.film.uniforms.uJolt.value = pulseAge < 4 ? Math.exp(-pulseAge / 0.45) * pulseStr : 0;
  // pan the halftone screens with the camera so the dots stay with the world
  if (post.film.uniforms.uScroll) {
    const focal = (innerHeight * renderer.getPixelRatio() * 0.5) / Math.tan(camera.fov * 0.5 * Math.PI / 180);
    post.film.uniforms.uScroll.value.set(-controls.yaw * focal, controls.pitch * focal);
  }
  updateSpotProjections(innerWidth, innerHeight);

  post.render(dt, d);

  // fps + auto quality
  fps = lerp(fps, 1 / Math.max(dt, 1e-3), 0.05);
  fpsT += dt;
  if (fpsT > 5) {
    fpsT = 0;
    if (fps < 26 && qStep === 0) { qStep = 1; renderer.setPixelRatio(1); }
    else if (fps < 21 && qStep === 1) { qStep = 2; post.bloom.radius = 0.35; post.film.uniforms.uGrain.value = 0.02; }
  }
}
renderer.setAnimationLoop(tick);

function onResize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  post.setSize(innerWidth, innerHeight);
}
window.addEventListener('resize', onResize);

// ---------------- debug harness ----------------
function shot(w = 1280, h = 720, name = 'shot') {
  const pr = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  post.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  controls.update(0.001);
  const frac = clamp(simTime / EVENING, 0, 1);
  const hold = state === 'regard' || state === 'coda';
  const d = atmo.update(frac, wallTime, 0.016, rig.position);
  presence.applyDirector(d);
  world.tick(0.016, wallTime, d, hold);
  people.update(0.016, wallTime, frac, d.ringDir, rig.position, false, hold);
  ascend.update(0.016, wallTime, frac, rig.position, hold);
  updateSpotProjections(w, h);
  post.render(0.016, d);
  const url = renderer.domElement.toDataURL('image/png');
  renderer.setPixelRatio(pr);
  onResize();
  return fetch('http://localhost:8798/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, data: url })
  }).then(() => 'saved ' + name).catch(() => 'no receiver; dataURL length ' + url.length);
}

const EM = {
  seed: SEED,
  state: () => ({
    frac: +(clamp(simTime / EVENING, 0, 1)).toFixed(4),
    state, fps: Math.round(fps),
    witnessed: witness.litany.length,
    entries: reg.list.length,
    stars: presence.starCount(),
    regardT: +regardT.toFixed(1),
    regardProg: +regardProg.toFixed(2),
    pos: { x: +rig.position.x.toFixed(1), z: +rig.position.z.toFixed(1), yaw: +controls.yaw.toFixed(2) },
    draws: renderer.info.render.calls,
    dogFollowing: people.dog.follow
  }),
  skipTo: f => {
    simTime = clamp(f, 0, 1) * EVENING;
    if (state === 'start') { state = 'playing'; started = true; startEl.classList.add('gone'); startEl.style.display = 'none'; }
    for (const a of ANNOUNCEMENTS) if (a.f < f) announced.add(a.f);
    for (const p of scriptedPulses) if (p < f) pulsedScripted.add(p);
    if (f > 0.243) flutterPlayed = true;
    if (f > 0.552) phonePlayed = true;
    if (f > 0.62) snapped = true;
    return EM.state();
  },
  tp: (x, z) => { rig.position.set(x, rig.position.y, z); return EM.state().pos; },
  look: (azDeg, elDeg = 0) => { controls.yaw = azDeg * Math.PI / 180; controls.pitch = elDeg * Math.PI / 180; },
  witness: (n = 1) => witness.witnessNearest(n, rig.position),
  pulse: () => doPulse(1),
  end: () => {
    if (state === 'start') EM.skipTo(0.99);
    simTime = EVENING;
    if (state === 'playing') enterGathering();
  },
  endfast: () => { endSpeed = 8; EM.end(); return 'ending at 8x'; },
  mute: () => audio.setMute(!audio.muted),
  sit: () => controls.toggleSit(),
  pump: () => { startPump(); return document.hidden; },
  bench: (n = 40) => {
    const frac = clamp(simTime / EVENING, 0, 1);
    const d = atmo.update(frac, wallTime, 0.016, rig.position);
    presence.applyDirector(d);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) post.render(0.016, d);
    const ms = (performance.now() - t0) / n;
    return { msPerFrame: +ms.toFixed(2), impliedFps: Math.round(1000 / ms), draws: renderer.info.render.calls };
  },
  shot
};
window.IMMINENCE = window.EM = EM;
window.__dbgFrag = () => ({ hasBandWob: post._frag.indexOf('bandWob') >= 0, hasOldWob: post._frag.indexOf('quantize(covK, wob)') >= 0, len: post._frag.length });
window.__dbgSpot = t => (world.peopleSpots || []).filter(s => s.type === t).map(s => ({ x: +s.x.toFixed(1), z: +s.z.toFixed(1) }));
window.__dbgLoose = () => world.loose.slice(0, 10).map(o => ({ x: +o.mesh.position.x.toFixed(1), z: +o.mesh.position.z.toFixed(1), y: +o.mesh.position.y.toFixed(2), d: +o.delay.toFixed(2) }));
window.__dbgHum = () => ({
  parts: (audio._humParts || []).map(p => +p.g.gain.value.toFixed(3)),
  lp: audio._humLP ? Math.round(audio._humLP.frequency.value) : 0,
  open: +(audio._humOpen || 0).toFixed(2),
  tollT: audio._tollT === undefined ? null : +audio._tollT.toFixed(1)
});
window.__dbgSun = () => ({
  a: post.film.uniforms.uSunA.value,
  az: Math.round(Math.atan2(-atmo.d.sunDir.x, -atmo.d.sunDir.z) * 180 / Math.PI),
  x: Math.round(post.film.uniforms.uSunPx.value.x),
  y: Math.round(post.film.uniforms.uSunPx.value.y),
  el: +atmo.d.sunEl.toFixed(2)
});
