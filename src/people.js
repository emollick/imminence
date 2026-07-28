// people.js — the neighbors of Fairhill, the dog Biscuit, the cat, and the birds.
// Witnessed people look back at you. At the end, everyone goes up together.
import * as THREE from 'three';
import { TAU, rand, randi, pick, chance, clamp, lerp, smooth, shuffle } from './util.js';
import { PERSON_SPECIALS, PERSON_EXTRAS, propEntry, dogFollowsCaption } from './corpus.js';

const SKIN = ['#c68863', '#8d5a3b', '#e8bd91', '#6b4226', '#d9a06b', '#b07a52'];
const CLOTH = ['#8a7f74', '#6e7b8a', '#7d6a5e', '#5e6e62', '#9a8a9c', '#b0a189', '#4f5d70', '#845b52', '#7a8577', '#a4938a'];

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

export function buildPeople(scene, rng, reg, world, hooks) {
  const figures = []; // records: {group, head, phase, baseYaw, baseY, ackT, stag}
  const matCache = new Map();
  function mat(hex) {
    if (!matCache.has(hex)) matCache.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95 }));
    return matCache.get(hex);
  }

  function figure({ h = rand(rng, 1.55, 1.85), seated = false, kid = false, cloth, skin } = {}) {
    if (kid) h = rand(rng, 1.0, 1.15);
    const g = new THREE.Group();
    const cm = mat(cloth || pick(rng, CLOTH));
    const sm = mat(skin || pick(rng, SKIN));
    const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.55, 3, 6), mat(pick(rng, ['#4a4a52', '#5a5044', '#3e4650'])));
    const legR = legL.clone();
    if (!seated) {
      legL.position.set(-0.1, 0.42, 0);
      legR.position.set(0.1, 0.42, 0);
    } else {
      legL.rotation.x = Math.PI / 2 - 0.25;
      legR.rotation.x = Math.PI / 2 - 0.25;
      legL.position.set(-0.1, 0.18, 0.26);
      legR.position.set(0.1, 0.18, 0.26);
    }
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.5, 3, 8), cm);
    torso.position.y = seated ? 0.62 : 1.03;
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.5, 3, 6), cm);
    const armR = armL.clone();
    armL.position.set(-0.25, seated ? 0.6 : 1.0, 0);
    armR.position.set(0.25, seated ? 0.6 : 1.0, 0);
    armL.rotation.z = 0.14; armR.rotation.z = -0.14;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), sm);
    head.position.y = seated ? 1.06 : 1.5;
    if (chance(rng, 0.3)) {
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.07, 8), mat(pick(rng, ['#7a6a4f', '#4f5a6a', '#6a4f56'])));
      hat.position.y = 0.11;
      head.add(hat);
    }
    for (const m of [legL, legR, torso, armL, armR, head]) m.castShadow = true;
    g.add(legL, legR, torso, armL, armR, head);
    g.scale.setScalar(h / 1.7);
    return { group: g, head };
  }

  function place(fig, x, y, z, yaw) {
    fig.group.position.set(x, y, z);
    fig.group.rotation.y = yaw;
    scene.add(fig.group);
    const rec = {
      ...fig, phase: rng() * TAU, baseYaw: yaw, baseY: y, ackT: 0, stag: 1 + rng() * 10,
      walkAt: 0, arrived: false, dest: null, walkSpd: rand(rng, 1.0, 1.35)
    };
    figures.push(rec);
    return rec;
  }

  function regPerson(x, z, name, line, obj, yOff = 1.35, r = 2.9, recs = null) {
    const entry = reg.add({ x, z, y: yOff, r, kind: 'person', label: name, line, obj });
    if (recs) entry.ack = () => { for (const rc of [].concat(recs)) rc.ackT = 2.7; };
    return entry;
  }

  // ---------------- specials ----------------
  const spots = world.peopleSpots;
  const bySpot = t => spots.filter(s => s.type === t);
  const used = new Set();
  function takeSpot(t) {
    const s = bySpot(t).find(s => !used.has(s));
    if (s) used.add(s);
    return s;
  }

  let theo = null, sam = null, dancePair = null;
  for (const P of PERSON_SPECIALS) {
    if (P.spot === 'walker') {
      const f = figure({ cloth: '#4a5a74' });
      const path = world.streets[0].pts; // Halcyon
      const rec = place(f, path[10][0], 0, path[10][1], 0);
      sam = { fig: rec, path, s: 30, dir: 1 };
      regPerson(path[10][0], path[10][1], P.name, P.line, f.group, 1.35, 2.9, rec);
      continue;
    }
    if (P.spot === 'roof') {
      const s = takeSpot('roof');
      const s2 = takeSpot('roofB');
      if (!s) continue;
      const f1 = figure({ seated: true, cloth: '#845b52' });
      const r1 = place(f1, s.x, s.y, s.z, s.yaw);
      const recs = [r1];
      if (s2) {
        const f2 = figure({ seated: true, cloth: '#6e7b8a' });
        recs.push(place(f2, s2.x, s2.y, s2.z, s2.yaw));
      }
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.09, 8), mat('#d8d5cc'));
      mug.position.set(s.x + 0.45, s.y + 0.35, s.z + 0.1);
      scene.add(mug);
      regPerson(s.x, s.z, P.name, P.line, null, s.y + 1, 3.4, recs);
      continue;
    }
    if (P.spot === 'dance') {
      const s = takeSpot('dance');
      if (!s) continue;
      const f1 = figure({ cloth: '#9a8a9c' });
      const f2 = figure({ cloth: '#7d6a5e', h: 1.6 });
      const ra = place(f1, s.x - 0.5, 0, s.z, 0);
      const rb = place(f2, s.x + 0.5, 0, s.z, Math.PI);
      dancePair = { a: ra, b: rb, cx: s.x, cz: s.z, ang: 0 };
      regPerson(s.x, s.z, P.name, P.line, null, 1.35, 3.2, [ra, rb]);
      continue;
    }
    if (P.spot === 'park') {
      const s = takeSpot('park');
      if (!s) continue;
      const f = figure({ kid: true, cloth: '#c9a53b' });
      const rec = place(f, s.x, 0, s.z, s.yaw);
      // the jar sits in the grass beside him, lid propped on the rim
      const jar = new THREE.Group();
      const glow = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.7 });
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.15, 8), glow);
      glass.position.y = 0.075;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.024, 8),
        new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.6, metalness: 0.2 }));
      lid.position.set(0.05, 0.158, 0);
      lid.rotation.z = 0.5;
      jar.add(glass, lid);
      jar.position.set(s.x + 0.35, 0, s.z + 0.28);
      scene.add(jar);
      theo = { jar, glow, next: 20, left: 6 };
      regPerson(s.x, s.z, P.name, P.line, f.group, 0.9, 2.9, rec);
      continue;
    }
    const s = takeSpot(P.spot);
    if (!s) continue;
    const seated = P.spot === 'seated';
    const f = figure({ seated, cloth: P.spot === 'chairs' ? '#3e4650' : undefined });
    const rec = place(f, s.x, s.y || 0, s.z, s.yaw + rand(rng, -0.3, 0.3));
    regPerson(s.x, s.z, P.name, P.line, f.group, 1.35, 2.9, rec);
  }

  // congregation in the chairs
  for (let i = 0; i < 3; i++) {
    const s = takeSpot('seated');
    if (!s) break;
    const f = figure({ seated: true });
    place(f, s.x, s.y || 0.45, s.z, s.yaw + rand(rng, -0.2, 0.2));
  }

  // ---------------- extras on porches and lawns ----------------
  const extras = shuffle(rng, PERSON_EXTRAS);
  let ei = 0;
  const openSpots = shuffle(rng, spots.filter(s => !used.has(s) && (s.type === 'porch' || s.type === 'lawn')));
  for (const s of openSpots) {
    if (ei >= extras.length || figures.length > 32) break;
    if (Math.hypot(s.x, s.z) > 120) continue;
    used.add(s);
    const kid = extras[ei].name.includes('AGE 6');
    const f = figure({ kid });
    const rec = place(f, s.x, s.y || 0, s.z, s.yaw + rand(rng, -0.5, 0.5));
    // most of them drift out to stand in the street as the evening deepens
    if (chance(rng, 0.75)) rec.walkAt = rand(rng, 0.48, 0.8);
    regPerson(s.x, s.z, extras[ei].name, extras[ei].line, f.group, kid ? 0.8 : 1.35, 2.9, rec);
    if (extras[ei].name.includes('TWINS')) {
      const f2 = figure({ kid: true });
      const rec2 = place(f2, s.x + 0.7, s.y || 0, s.z + 0.3, s.yaw);
      if (rec.walkAt) rec2.walkAt = rec.walkAt + 0.015;
    }
    ei++;
  }

  // ---------------- Biscuit ----------------
  const dog = { follow: false, hop: 0, alert: 0, home: new THREE.Vector3(-11, 0, 3.4), target: new THREE.Vector3(-11, 0, 3.4), retarget: 0, speed: 0 };
  {
    const g = new THREE.Group();
    const fur = mat('#c8a068');
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.34, 3, 8), fur);
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.32;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 7), fur);
    head.position.set(0.3, 0.48, 0);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.08), mat('#a8845a'));
    snout.position.set(0.41, 0.44, 0);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 5), fur);
    earL.position.set(0.27, 0.59, 0.06);
    const earR = earL.clone(); earR.position.z = -0.06;
    // tail pivots at the body, where tails do
    const tailPivot = new THREE.Group();
    tailPivot.position.set(-0.29, 0.4, 0);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.18, 3, 5), fur);
    tail.rotation.z = 0.85;
    tail.position.set(-0.098, 0.086, 0);
    tail.castShadow = true;
    tailPivot.add(tail);
    for (const [ox, oz] of [[-0.16, -0.08], [0.16, -0.08], [-0.16, 0.08], [0.16, 0.08]]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.2, 2, 5), fur);
      leg.position.set(ox, 0.13, oz);
      g.add(leg);
    }
    for (const m of [body, head, snout, earL, earR]) { m.castShadow = true; g.add(m); }
    g.add(tailPivot);
    g.position.copy(dog.home);
    scene.add(g);
    dog.group = g; dog.tail = tailPivot; dog.head = head;
    const e = propEntry(rng, 'dog', {});
    const entry = reg.add({ x: dog.home.x, z: dog.home.z, y: 0.45, r: 2.4, kind: 'dog', label: e.label, line: e.line, lineLate: e.lineLate, obj: g });
    entry.onSeen = () => { dog.follow = true; dog.hop = 0.7; hooks.caption(dogFollowsCaption(), 5); };
  }

  // ---------------- the roof cat ----------------
  {
    const lot = world.lots.find(l => l.floors === 1 && Math.hypot(l.x + 44, l.z - 16) < 30) || world.lots[1];
    const cx = lot.x + 1, cz = lot.z + 0.5, cy = lot.roofY + 0.55;
    const g = new THREE.Group();
    const fur = mat('#3a3438');
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.22, 3, 7), fur);
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), fur);
    head.position.set(0.18, 0.16, 0);
    const e1 = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 4), fur);
    e1.position.set(0.16, 0.24, 0.035);
    const e2 = e1.clone(); e2.position.z = -0.035;
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 5, 10, 3.6), fur);
    tail.position.set(-0.16, 0.1, 0);
    g.add(body, head, e1, e2, tail);
    g.position.set(cx, cy, cz);
    g.rotation.y = rng() * TAU;
    scene.add(g);
    const e = propEntry(rng, 'cat', {});
    reg.add({ x: cx, z: cz, y: cy, r: 3.6, kind: 'cat', label: e.label, line: e.line, lineLate: e.lineLate });
  }

  // ---------------- birds ----------------
  const birdGeo = new THREE.ConeGeometry(0.05, 0.2, 4);
  birdGeo.rotateX(Math.PI / 2);
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x23262e });
  const birds = [];
  for (const wc of world.wireCurves) {
    const n = randi(rng, 3, 6);
    for (let i = 0; i < n; i++) {
      const t = rand(rng, 0.1, 0.9);
      const x = lerp(wc.a.x, wc.b.x, t);
      const y = lerp(wc.a.y, wc.b.y, t) + Math.sin(t * Math.PI) * -0.85 + 0.09;
      const z = lerp(wc.a.z, wc.b.z, t);
      // most of the wires empty in one great departure, announced
      const dep = chance(rng, 0.55) ? rand(rng, 0.238, 0.258) : rand(rng, 0.30, 0.62);
      birds.push({ x, y, z, dep, state: 0, fx: 0, fy: 0, fz: 0, ft: 0, ph: rng() * TAU });
    }
  }
  for (let k = 0; k < 18; k++) {
    const tp = pick(rng, world.treePts.length ? world.treePts : [[0, 0, 3]]);
    birds.push({ x: tp[0] + rand(rng, -1, 1), y: tp[2] + rand(rng, 0.5, 1.5), z: tp[1] + rand(rng, -1, 1), dep: rand(rng, 0.3, 0.62), state: 0, fx: 0, fy: 0, fz: 0, ft: 0, ph: rng() * TAU });
  }
  const birdMesh = new THREE.InstancedMesh(birdGeo, birdMat, birds.length);
  birdMesh.frustumCulled = false;
  scene.add(birdMesh);
  const dummy = new THREE.Object3D();

  // soft ground contact under every neighbor, and one that follows Biscuit
  const shadTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(10,10,12,0.4)');
    gr.addColorStop(1, 'rgba(10,10,12,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();
  const shadGeo = new THREE.PlaneGeometry(1, 1);
  shadGeo.rotateX(-Math.PI / 2);
  const pShad = new THREE.InstancedMesh(shadGeo, new THREE.MeshBasicMaterial({ map: shadTex, transparent: true, depthWrite: false }), figures.length + 1);
  figures.forEach((f, i) => {
    dummy.position.set(f.group.position.x, Math.max(0.044, f.baseY + 0.03), f.group.position.z);
    dummy.rotation.set(0, 0, 0);
    const s = f.baseY > 1.5 ? 0.0001 : 0.85; // no shadows through roofs
    dummy.scale.set(s, 1, s);
    dummy.updateMatrix();
    pShad.setMatrixAt(i, dummy.matrix);
  });
  const dogShadIdx = figures.length;
  pShad.renderOrder = 1;
  scene.add(pShad);

  function figurePositions() {
    const out = figures.map(f => ({ x: f.group.position.x, y: f.baseY + 0.06, z: f.group.position.z }));
    return out;
  }

  // ---------------- update ----------------
  const _v = new THREE.Vector3();
  let heldT = null;
  let snapT = 0;
  function snap() { snapT = 1.8; } // once, everyone looks at the same moment
  function update(dt, time, frac, ringDir, playerPos, playerSitting, hold = false) {
    // during the Regard, the world holds still. Dogs and light are exempt.
    if (hold && heldT === null) heldT = time;
    if (!hold) heldT = null;
    const wt = hold ? heldT : time;
    if (snapT > 0) snapT -= dt;
    const snapping = snapT > 0;
    const lookW = smooth(0.16, 0.4, frac);
    for (let i = 0; i < figures.length; i++) {
      const f = figures[i];
      f.group.rotation.z = Math.sin(wt * 0.6 + f.phase) * 0.013;
      const gp = f.group.position;
      // as the end gets closer, they leave the porches and gather in the street
      if (f.walkAt && !f.arrived && frac > f.walkAt && !hold) {
        if (!f.dest) {
          const sp = world.nearestStreetPoint(gp.x, gp.z);
          let ndx = gp.x - sp.x, ndz = gp.z - sp.z;
          const nl = Math.hypot(ndx, ndz) || 1;
          ndx /= nl; ndz /= nl;
          f.dest = { x: sp.x + ndx * rand(rng, 1.8, 3.2), z: sp.z + ndz * rand(rng, 1.8, 3.2) };
        }
        const ddx = f.dest.x - gp.x, ddz = f.dest.z - gp.z;
        const dd = Math.hypot(ddx, ddz);
        if (dd > 0.45) {
          gp.x += (ddx / dd) * f.walkSpd * dt;
          gp.z += (ddz / dd) * f.walkSpd * dt;
          f.baseY = Math.max(0, f.baseY - dt * 0.5); // steps down off the porch
          // footfall, not float: a step-synced bob and rock
          f.stepP = (f.stepP || 0) + dt * f.walkSpd * 5.4;
          gp.y = f.baseY + Math.abs(Math.sin(f.stepP)) * 0.05;
          f.group.rotation.z = Math.sin(f.stepP) * 0.05;
          f.group.rotation.y = lerp(f.group.rotation.y, f.group.rotation.y + wrapAngle(Math.atan2(ddx, ddz) - f.group.rotation.y), 0.1);
        } else {
          f.arrived = true;
          gp.y = f.baseY;
        }
      } else if (f.arrived && !hold) {
        f.group.rotation.y = lerp(f.group.rotation.y, f.group.rotation.y + wrapAngle(Math.atan2(ringDir.x, ringDir.z) - f.group.rotation.y), 0.008);
      }
      let dxT = ringDir.x, dzT = ringDir.z;
      let elev = Math.atan2(ringDir.y, Math.hypot(ringDir.x, ringDir.z));
      let w = lookW, spd = 0.03;
      if (f.ackT > 0) {
        // being seen: they look back at you
        f.ackT -= dt;
        dxT = playerPos.x - gp.x; dzT = playerPos.z - gp.z;
        const dd = Math.hypot(dxT, dzT) || 1;
        elev = Math.atan2(1.5 - (gp.y + 1.4), dd) * 0.6 - 0.04 * Math.sin(f.ackT * 5);
        w = 1; spd = 0.11;
      } else if (snapping) {
        w = 1; spd = 0.3; // all at once
      } else if (hold) {
        w = 1; spd = 0.05;
      }
      const desired = Math.atan2(dxT, dzT);
      const local = wrapAngle(desired - f.group.rotation.y);
      f.head.rotation.y = lerp(f.head.rotation.y, local * w, spd);
      f.head.rotation.x = lerp(f.head.rotation.x, -elev * 0.85 * w, spd);
      // their shadow keeps their feet
      dummy.position.set(gp.x, Math.max(0.044, f.baseY + 0.03), gp.z);
      dummy.rotation.set(0, 0, 0);
      const ss = f.baseY > 1.5 ? 0.0001 : 0.85;
      dummy.scale.set(ss, 1, ss);
      dummy.updateMatrix();
      pShad.setMatrixAt(i, dummy.matrix);
    }
    // sam walks his route (until the walking is done)
    if (sam && !hold) {
      if (!sam.cum) {
        sam.cum = [0];
        for (let i = 0; i < sam.path.length - 1; i++)
          sam.cum.push(sam.cum[i] + Math.hypot(sam.path[i + 1][0] - sam.path[i][0], sam.path[i + 1][1] - sam.path[i][1]));
        sam.total = sam.cum[sam.cum.length - 1];
        sam.entry = reg.list.find(e => e.obj === sam.fig.group);
      }
      sam.s += dt * 1.05 * sam.dir;
      if (sam.s > sam.total - 5) { sam.s = sam.total - 5; sam.dir = -1; }
      if (sam.s < 5) { sam.s = 5; sam.dir = 1; }
      let idx = 0;
      while (idx < sam.cum.length - 2 && sam.cum[idx + 1] < sam.s) idx++;
      const seg = sam.cum[idx + 1] - sam.cum[idx] || 1;
      const t = (sam.s - sam.cum[idx]) / seg;
      const px = sam.path[idx][0] + (sam.path[idx + 1][0] - sam.path[idx][0]) * t;
      const pz = sam.path[idx][1] + (sam.path[idx + 1][1] - sam.path[idx][1]) * t;
      const dx = sam.path[idx + 1][0] - sam.path[idx][0], dz = sam.path[idx + 1][1] - sam.path[idx][1];
      sam.fig.group.position.set(px, Math.abs(Math.sin(sam.s * 3.2)) * 0.045, pz + 5.3);
      sam.fig.group.rotation.y = Math.atan2(dx * sam.dir, dz * sam.dir);
      sam.fig.group.rotation.z = Math.sin(sam.s * 3.2) * 0.045;
      if (sam.entry) { sam.entry.x = px; sam.entry.z = pz + 5.3; }
    }
    // the slow dance
    if (dancePair && !hold) {
      dancePair.ang += dt * 0.22;
      const r = 0.52;
      dancePair.a.group.position.set(dancePair.cx + Math.cos(dancePair.ang) * r, 0, dancePair.cz + Math.sin(dancePair.ang) * r);
      dancePair.b.group.position.set(dancePair.cx - Math.cos(dancePair.ang) * r, 0, dancePair.cz - Math.sin(dancePair.ang) * r);
      dancePair.a.group.rotation.y = Math.atan2(-Math.cos(dancePair.ang), -Math.sin(dancePair.ang));
      dancePair.b.group.rotation.y = Math.atan2(Math.cos(dancePair.ang), Math.sin(dancePair.ang));
    }
    // theo lets one go
    if (theo && !hold && theo.left > 0 && frac > 0.06 && frac < 0.86) {
      theo.next -= dt;
      theo.glow.opacity = 0.45 + 0.3 * Math.sin(time * 2.2);
      if (theo.next <= 0) {
        theo.next = rand(rng, 16, 26);
        theo.left--;
        hooks.traveler(new THREE.Vector3(theo.jar.position.x, theo.jar.position.y + 0.16, theo.jar.position.z), 16);
      }
    }
    // Biscuit
    {
      const g = dog.group;
      if (dog.alert > 0 && !hold) {
        // he felt that: stops whatever he was doing and stares at it, tail dead still
        dog.alert -= dt;
        dog.speed = 0;
        const want = Math.atan2(ringDir.x, ringDir.z) - Math.PI / 2;
        g.rotation.y = lerp(g.rotation.y, g.rotation.y + wrapAngle(want - g.rotation.y), 0.14);
        g.position.y = 0;
        dog.tail.rotation.y = lerp(dog.tail.rotation.y, 0.12, 0.2);
      } else if (hold) {
        // the dog is exempt from the stillness; he comes and sits with you
        if (dog.follow) {
          _v.set(playerPos.x + 1.15, 0, playerPos.z + 0.95);
          const d = Math.hypot(_v.x - g.position.x, _v.z - g.position.z);
          if (d > 0.5) {
            const yaw = Math.atan2(_v.x - g.position.x, _v.z - g.position.z);
            g.rotation.y = lerp(g.rotation.y, g.rotation.y + wrapAngle(yaw - Math.PI / 2 - g.rotation.y), 0.1);
            g.position.x += Math.sin(yaw) * Math.min(d, 2.2) * dt;
            g.position.z += Math.cos(yaw) * Math.min(d, 2.2) * dt;
            g.position.y = Math.abs(Math.sin(time * 8)) * 0.04;
          } else {
            g.position.y = 0;
            g.rotation.x = lerp(g.rotation.x, -0.18, 0.04); // sits back a little
          }
        }
        dog.tail.rotation.y = Math.sin(time * 3.2) * 0.3; // slow, content
      } else if (dog.follow) {
        _v.copy(playerPos); _v.y = 0;
        const d = _v.distanceTo(g.position);
        if (playerSitting || d < 2.1) dog.speed = lerp(dog.speed, 0, 0.1);
        else dog.speed = lerp(dog.speed, clamp(d - 1.8, 0, 3.6), 0.06);
        if (dog.hop > 0) {
          dog.hop -= dt;
          g.position.y = Math.abs(Math.sin(dog.hop * 9)) * 0.22;
        } else if (dog.speed > 0.02) {
          const yaw = Math.atan2(_v.x - g.position.x, _v.z - g.position.z);
          g.rotation.y = lerp(g.rotation.y, g.rotation.y + wrapAngle(yaw - Math.PI / 2 - g.rotation.y), 0.12);
          g.position.x += Math.sin(yaw) * dog.speed * dt;
          g.position.z += Math.cos(yaw) * dog.speed * dt;
          g.position.y = Math.abs(Math.sin(time * 9)) * 0.05 * clamp(dog.speed, 0, 1);
        } else g.position.y = 0;
        dog.tail.rotation.y = Math.sin(time * 10) * 0.55;
      } else {
        dog.retarget -= dt;
        if (dog.retarget <= 0) {
          dog.retarget = rand(rng, 5, 10);
          dog.target.set(dog.home.x + rand(rng, -5, 5), 0, dog.home.z + rand(rng, -5, 5));
        }
        const d = dog.target.distanceTo(g.position);
        if (d > 0.4) {
          const yaw = Math.atan2(dog.target.x - g.position.x, dog.target.z - g.position.z);
          g.rotation.y = lerp(g.rotation.y, g.rotation.y + wrapAngle(yaw - Math.PI / 2 - g.rotation.y), 0.05);
          g.position.x += Math.sin(yaw) * 1.1 * dt;
          g.position.z += Math.cos(yaw) * 1.1 * dt;
        }
        dog.tail.rotation.y = Math.sin(time * 5) * 0.38;
      }
    }
    // dog's shadow follows him
    dummy.position.set(dog.group.position.x, 0.046, dog.group.position.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.75, 1, 0.75);
    dummy.updateMatrix();
    pShad.setMatrixAt(dogShadIdx, dummy.matrix);
    pShad.instanceMatrix.needsUpdate = true;

    // birds
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      if (b.state === 0 && frac > b.dep) {
        b.state = 1; b.ft = 0;
        b.fx = b.x; b.fy = b.y; b.fz = b.z;
      }
      if (b.state === 1) {
        if (!hold) b.ft += dt / 9;
        if (b.ft >= 1) { b.state = 2; }
        const t = b.ft;
        const tx = b.fx + ringDir.x * 700 * t;
        const ty = b.fy + (ringDir.y * 700 + 60) * t * t + Math.sin(wt * 7 + b.ph) * 0.6 * (1 - t);
        const tz = b.fz + ringDir.z * 700 * t;
        dummy.position.set(tx, ty, tz);
        dummy.lookAt(tx + ringDir.x, ty + ringDir.y + 0.2, tz + ringDir.z);
        const s = 1 - t * 0.85;
        dummy.scale.set(s, s * (0.6 + 0.6 * Math.abs(Math.sin(wt * 11 + b.ph))), s);
        dummy.updateMatrix();
        birdMesh.setMatrixAt(i, dummy.matrix);
      } else if (b.state === 0) {
        dummy.position.set(b.x, b.y + Math.sin(wt * 2 + b.ph) * 0.015, b.z);
        dummy.rotation.set(0, b.ph, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        birdMesh.setMatrixAt(i, dummy.matrix);
      } else {
        dummy.scale.setScalar(0.0001);
        dummy.position.set(0, -50, 0);
        dummy.updateMatrix();
        birdMesh.setMatrixAt(i, dummy.matrix);
      }
    }
    birdMesh.instanceMatrix.needsUpdate = true;
  }

  return { update, dog, figurePositions, snap, alert: () => { dog.alert = 2.4; } };
}
