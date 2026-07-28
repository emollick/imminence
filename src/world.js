// world.js — Fairhill itself. Streets, houses, lawns, and all the small things.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, rand, randi, pick, chance, clamp, lerp, smooth, shuffle, fbm2 } from './util.js';
import { FAMILIES, HOUSE_LINES, houseLabel, makeLinePool, vistaEntry } from './corpus.js';

const BODY = ['#efe6d0', '#c8d3b9', '#b8c7d6', '#e6cfc4', '#f0e2b6', '#ccc9c1', '#d9c6a8', '#c9b6ab'];
const ROOF = ['#4a4a52', '#5a4a42', '#3f4650', '#6b5648', '#54565e'];
const DOOR = ['#3e6f6b', '#7a3b34', '#b8863b', '#41507a', '#754f7d'];
const TRIM = '#f4efe4';
const CANOPY = ['#6d7f57', '#7a8a5d', '#5d7050', '#87905c', '#b98a4e'];
const CARCOL = ['#b9b2a4', '#8f9aa6', '#a45f4e', '#6b7f72', '#cfc8b8', '#7d7469'];

export function buildWorld(scene, rng, reg) {
  const OP = [];        // merged opaque town
  const EMG = [];       // merged lamp-glow geometry (one animated material)
  const colliders = [];
  const loose = [];
  const sprinklers = [];
  const smokes = [];
  const laundries = [];
  const swingSeats = [];
  const glowRings = [];
  const canopyInst = [];
  const winInst = [];
  const poolInst = [];
  const wireCurves = [];
  const peopleSpots = [];
  const fireflyZones = [];
  const streetSegs = [];
  const flowerInst = [];
  const wirePts = [];
  const bushInst = [];
  const shadowInst = [];
  const rectShadows = [];
  const conePos = [];
  const sunHeads = [];
  let kiteGroup = null;
  let chalkMesh = null;
  let towerMesh = null;
  let radioPos = null;
  let grillPosOut = null;
  const lineOf = makeLinePool(rng);
  const _c = new THREE.Color();
  const BUSH = ['#3f5238', '#465c3c', '#37472f', '#516040'];
  const SHUT = ['#2f4636', '#3a3f46', '#5a2f2a', '#2c3a55'];
  function dropShadow(x, z, sx, sz = null, ry = 0) {
    shadowInst.push({ x, z, sx, sz: sz || sx, ry });
  }

  // ---------------- geometry helpers ----------------
  function paint(g, hex, jitter = 0.05) {
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    _c.set(hex);
    const f = 1 + (rng() - 0.5) * jitter;
    for (let i = 0; i < n; i++) { arr[i * 3] = _c.r * f; arr[i * 3 + 1] = _c.g * f; arr[i * 3 + 2] = _c.b * f; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }
  function push(list, g) { list.push(g.index ? g.toNonIndexed() : g); }
  function box(list, w, h, d, x, y, z, hex, ry = 0, jit = 0.05) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.deleteAttribute('uv');
    paint(g, hex, jit);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    push(list, g);
    return g;
  }
  // wall with a vertical light gradient — darker at the ground, like real walls are
  function wallBox(list, w, h, d, x, y, z, hex, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.deleteAttribute('uv');
    const pos = g.attributes.position;
    const arr = new Float32Array(pos.count * 3);
    _c.set(hex);
    const f = 1 + (rng() - 0.5) * 0.05;
    for (let i = 0; i < pos.count; i++) {
      const t = clamp(pos.getY(i) / h + 0.5, 0, 1);
      const m = f * (0.78 + 0.3 * t);
      arr[i * 3] = _c.r * m; arr[i * 3 + 1] = _c.g * m; arr[i * 3 + 2] = _c.b * m;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    push(list, g);
    return g;
  }
  function cyl(list, rt, rb, h, seg, x, y, z, hex, rx = 0, rz = 0, ry = 0) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    g.deleteAttribute('uv');
    paint(g, hex);
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    push(list, g);
    return g;
  }
  function sph(list, r, seg, x, y, z, hex, sx = 1, sy = 1, sz = 1) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2));
    g.deleteAttribute('uv');
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    paint(g, hex);
    g.translate(x, y, z);
    push(list, g);
    return g;
  }
  function prism(list, w, h, d, x, y, z, hex, ry = 0) {
    const hw = w / 2, hd = d / 2;
    const P = [
      [-hw, 0, hd], [hw, 0, hd], [hw, h, 0], [-hw, 0, hd], [hw, h, 0], [-hw, h, 0],
      [hw, 0, -hd], [-hw, 0, -hd], [-hw, h, 0], [hw, 0, -hd], [-hw, h, 0], [hw, h, 0],
      [hw, 0, hd], [hw, 0, -hd], [hw, h, 0],
      [-hw, 0, -hd], [-hw, 0, hd], [-hw, h, 0]
    ];
    const pos = new Float32Array(P.length * 3);
    P.forEach((p, i) => { pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals();
    paint(g, hex);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    push(list, g);
    return g;
  }
  function pyramid(list, w, h, d, x, y, z, hex, ry = 0) {
    // a true hip over the rectangle — the cone version left the wall corners open to the sky
    const hw = w / 2, hd = d / 2;
    const A = [-hw, 0, hd], B = [hw, 0, hd], C = [hw, 0, -hd], D = [-hw, 0, -hd], T = [0, h, 0];
    const P = [A, B, T, B, C, T, C, D, T, D, A, T];
    const pos = new Float32Array(P.length * 3);
    P.forEach((p, i) => { pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals();
    paint(g, hex);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    push(list, g);
    return g;
  }
  function ribbon(list, pts, width, y, hex, jit = 0.03) {
    const hw = width / 2;
    const n = pts.length;
    const nx = [], nz = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      nx.push(-dz); nz.push(dx);
    }
    const pos = [];
    for (let i = 0; i < n - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const pl = [p[0] + nx[i] * hw, p[1] + nz[i] * hw], pr = [p[0] - nx[i] * hw, p[1] - nz[i] * hw];
      const ql = [q[0] + nx[i + 1] * hw, q[1] + nz[i + 1] * hw], qr = [q[0] - nx[i + 1] * hw, q[1] - nz[i + 1] * hw];
      pos.push(pl[0], y, pl[1], pr[0], y, pr[1], qr[0], y, qr[1]);
      pos.push(pl[0], y, pl[1], qr[0], y, qr[1], ql[0], y, ql[1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    const nn = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) { nn[i] = 0; nn[i + 1] = 1; nn[i + 2] = 0; }
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
    paint(g, hex, jit);
    push(list, g);
    return g;
  }
  // a cylinder between two points — for anything that has to actually meet
  function strut(x0, y0, z0, x1, y1, z1, r, hex) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return;
    const g = new THREE.CylinderGeometry(r, r, len, 6);
    g.deleteAttribute('uv');
    paint(g, hex);
    g.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
    g.applyQuaternion(q);
    g.translate(x0, y0, z0);
    push(OP, g);
  }
  function disc(list, r, x, z, y, hex, seg = 26) {
    const g = new THREE.CircleGeometry(r, seg);
    g.deleteAttribute('uv');
    g.rotateX(-Math.PI / 2);
    paint(g, hex);
    g.translate(x, y, z);
    push(list, g);
    return g;
  }

  // ---------------- streets ----------------
  function curvePts(x0, x1, step) {
    const pts = [];
    for (let x = x0; x <= x1 + 0.01; x += step) pts.push([x, 20 * Math.sin(x / 62)]);
    return pts;
  }
  const halcyon = { name: 'Halcyon Drive', pts: curvePts(-185, 185, 7) };
  const sycamore = { name: 'Sycamore Street', pts: [] };
  for (let z = -150; z <= 150.01; z += 7) sycamore.pts.push([-40, z]);
  const alderJoin = [52, 20 * Math.sin(52 / 62)];
  const alder = { name: 'Alder Court', pts: [] };
  for (let z = alderJoin[1]; z <= 86.01; z += 6) alder.pts.push([52, z]);
  const bulb = [52, 86];
  const fossJoin = [-96, 20 * Math.sin(-96 / 62)];
  const foss = { name: 'Foss Lane', pts: [] };
  for (let z = fossJoin[1]; z >= -76.01; z -= 6) foss.pts.push([-96, z]);
  const crossing = [-40, 20 * Math.sin(-40 / 62)];
  const streets = [halcyon, sycamore, alder, foss];

  for (const st of streets) {
    for (let i = 0; i < st.pts.length - 1; i++) streetSegs.push([st.pts[i][0], st.pts[i][1], st.pts[i + 1][0], st.pts[i + 1][1]]);
  }
  function distToStreet(x, z) {
    let m = 1e9;
    for (const s of streetSegs) {
      const dx = s[2] - s[0], dz = s[3] - s[1];
      const t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz), 0, 1);
      const px = s[0] + dx * t - x, pz = s[1] + dz * t - z;
      const d = px * px + pz * pz;
      if (d < m) m = d;
    }
    return Math.sqrt(m);
  }
  function nearestStreetPoint(x, z) {
    let m = 1e9, bx = 0, bz = 0;
    for (const s of streetSegs) {
      const dx = s[2] - s[0], dz = s[3] - s[1];
      const t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz), 0, 1);
      const px = s[0] + dx * t, pz = s[1] + dz * t;
      const d = (px - x) * (px - x) + (pz - z) * (pz - z);
      if (d < m) { m = d; bx = px; bz = pz; }
    }
    return { x: bx, z: bz };
  }

  const ROADCOL = '#33363c', WALKCOL = '#8f8b81', DRIVECOL = '#9a958b';
  const nodes = [crossing, alderJoin, fossJoin];
  function offsetPts(st, off) {
    return st.pts.map((p, i) => {
      const a = st.pts[Math.max(0, i - 1)], b = st.pts[Math.min(st.pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      return [p[0] + (-dz / l) * off, p[1] + (dx / l) * off];
    });
  }
  function splitRuns(pts, gapR) {
    const runs = [];
    let run = [];
    for (const p of pts) {
      if (nodes.some(c => Math.hypot(p[0] - c[0], p[1] - c[1]) < gapR)) {
        if (run.length > 1) runs.push(run);
        run = [];
      } else run.push(p);
    }
    if (run.length > 1) runs.push(run);
    return runs;
  }
  for (const st of streets) {
    ribbon(OP, st.pts, 7.0, 0.02, ROADCOL, 0.02);
    for (const side of [1, -1]) {
      for (const run of splitRuns(offsetPts(st, 5.55 * side), 8.6)) {
        ribbon(OP, run, 1.3, 0.045, WALKCOL, 0.02);
        // expansion joints, every meter and a half, like anywhere
        let acc = 0.9;
        for (let i = 0; i < run.length - 1; i++) {
          const dx = run[i + 1][0] - run[i][0], dz = run[i + 1][1] - run[i][1];
          const l = Math.hypot(dx, dz);
          acc += l;
          while (acc >= 1.52) {
            acc -= 1.52;
            const t = 1 - acc / l;
            const jx = run[i][0] + dx * t, jz = run[i][1] + dz * t;
            box(OP, 1.26, 0.012, 0.05, jx, 0.056, jz, '#75716a', Math.atan2(dx, dz), 0.03);
          }
        }
      }
      // curbs
      for (const run of splitRuns(offsetPts(st, 3.82 * side), 7.8)) {
        ribbon(OP, run, 0.3, 0.06, '#85827b', 0.02);
      }
    }
  }
  // crosswalk bars at the four corners + tar snakes on the asphalt
  {
    const tH = [1, 20 * Math.cos(crossing[0] / 62) / 62];
    const lH = Math.hypot(tH[0], tH[1]);
    tH[0] /= lH; tH[1] /= lH;
    const arms = [[tH[0], tH[1]], [-tH[0], -tH[1]], [0, 1], [0, -1]];
    for (const D of arms) {
      const cx = crossing[0] + D[0] * 6.3, cz = crossing[1] + D[1] * 6.3;
      const px = -D[1], pz = D[0];
      for (let k = -2; k <= 2; k++) {
        box(OP, 0.42, 0.013, 2.7, cx + px * k * 0.92, 0.058, cz + pz * k * 0.92, '#c9c3b4', Math.atan2(D[0], D[1]), 0.04);
      }
    }
    for (let i = 0; i < 24; i++) {
      const s = streetSegs[Math.floor(rng() * streetSegs.length)];
      const t = rng();
      const sx = s[0] + (s[2] - s[0]) * t + (rng() - 0.5) * 4;
      const sz = s[1] + (s[3] - s[1]) * t + (rng() - 0.5) * 4;
      box(OP, 0.08, 0.011, rand(rng, 0.8, 2.2), sx, 0.052, sz, '#1e2126', rng() * TAU, 0.02);
    }
  }
  disc(OP, 7.6, crossing[0], crossing[1], 0.028, ROADCOL);
  disc(OP, 6.4, alderJoin[0], alderJoin[1], 0.028, ROADCOL);
  disc(OP, 6.4, fossJoin[0], fossJoin[1], 0.028, ROADCOL);
  disc(OP, 13.5, bulb[0], bulb[1], 0.028, ROADCOL, 36);
  disc(OP, 8, foss.pts[foss.pts.length - 1][0], foss.pts[foss.pts.length - 1][1], 0.028, ROADCOL);
  {
    const g = new THREE.RingGeometry(13.6, 15.0, 36);
    g.deleteAttribute('uv'); g.rotateX(-Math.PI / 2);
    paint(g, WALKCOL); g.translate(bulb[0], 0.045, bulb[1]);
    push(OP, g);
  }
  // center dashes
  for (const st of streets) {
    let acc = 0;
    for (let i = 0; i < st.pts.length - 1; i++) {
      const p = st.pts[i], q = st.pts[i + 1];
      const dx = q[0] - p[0], dz = q[1] - p[1];
      const l = Math.hypot(dx, dz);
      acc += l;
      if (acc > 5) {
        acc = 0;
        const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
        const nearNode = [crossing, alderJoin, fossJoin, bulb].some(c => Math.hypot(mx - c[0], mz - c[1]) < 14);
        if (nearNode) continue;
        box(OP, 1.5, 0.012, 0.15, mx, 0.055, mz, '#b7ac89', Math.atan2(dx, dz) + Math.PI / 2, 0.02);
      }
    }
  }

  // ---------------- lots ----------------
  const lots = [];
  function lotsAlong(st, every, zmin = -1e9, zmax = 1e9) {
    let acc = every * 0.6;
    for (let i = 0; i < st.pts.length - 1; i++) {
      const p = st.pts[i], q = st.pts[i + 1];
      const dx = q[0] - p[0], dz = q[1] - p[1];
      const l = Math.hypot(dx, dz);
      acc += l;
      if (acc < every) continue;
      acc = 0;
      const tx = dx / l, tz = dz / l, nx0 = -tz, nz0 = tx;
      for (const side of [1, -1]) {
        const hx = p[0] + nx0 * side * 14.4, hz = p[1] + nz0 * side * 14.4;
        if (hz < zmin || hz > zmax) continue;
        if (Math.hypot(hx, hz) > 162) continue;
        if ([crossing, alderJoin, fossJoin].some(c => Math.hypot(hx - c[0], hz - c[1]) < 25)) continue;
        if (Math.hypot(hx - bulb[0], hz - bulb[1]) < 26) continue;
        if (hx > -42 && hx < -10 && hz > -14 && hz < 18) continue; // park
        if (lots.some(o => Math.hypot(o.x - hx, o.z - hz) < 17)) continue;
        const yaw = Math.atan2(-nx0 * side, -nz0 * side);
        lots.push({ x: hx, z: hz, yaw, street: st.name, station: [p[0], p[1]], nx: nx0 * side, nz: nz0 * side, tx, tz });
      }
    }
  }
  lotsAlong(halcyon, 24);
  lotsAlong(sycamore, 24, -80, 80);
  lotsAlong(foss, 22);
  lotsAlong(alder, 20);
  // cul-de-sac bulb lots
  for (let a = -60; a <= 60; a += 30) {
    const th = a * Math.PI / 180;
    const dx = Math.sin(th), dz = Math.cos(th);
    const hx = bulb[0] + dx * 25, hz = bulb[1] + dz * 25;
    if (lots.some(o => Math.hypot(o.x - hx, o.z - hz) < 16)) continue;
    lots.push({ x: hx, z: hz, yaw: Math.atan2(-dx, -dz), street: 'Alder Court', station: [bulb[0] + dx * 13.5, bulb[1] + dz * 13.5], nx: dx, nz: dz, tx: dz, tz: -dx });
  }

  const fams = shuffle(rng, FAMILIES);
  lots.forEach((lot, i) => { lot.fam = fams[i % fams.length]; });
  // assign the storied houses to well-spread lots
  const houseLotIdx = [];
  {
    const step = Math.max(1, Math.floor(lots.length / HOUSE_LINES.length));
    for (let i = 0; i < HOUSE_LINES.length && i * step < lots.length; i++) {
      lots[i * step].fam = HOUSE_LINES[i].fam;
      lots[i * step].storied = HOUSE_LINES[i];
      houseLotIdx.push(i * step);
    }
  }
  function nearestLot(x, z, pred) {
    let best = null, bd = 1e9;
    for (const lot of lots) {
      if (pred && !pred(lot)) continue;
      const d = Math.hypot(lot.x - x, lot.z - z);
      if (d < bd) { bd = d; best = lot; }
    }
    return best;
  }

  // ---------------- houses ----------------
  const kettleLots = [];
  for (const lot of lots) {
    const L = (lx, lz) => {
      const c = Math.cos(lot.yaw), s = Math.sin(lot.yaw);
      return [lot.x + lx * c + lz * s, lot.z - lx * s + lz * c];
    };
    const bw = rand(rng, 8, 10.5), bd = rand(rng, 7.2, 8.8);
    const floors = chance(rng, 0.4) ? 2 : 1;
    const fh = 3.0, H = floors * fh;
    const body = pick(rng, BODY), roofC = pick(rng, ROOF);
    const roofDark = '#' + new THREE.Color(roofC).multiplyScalar(0.72).getHexString();
    lot.bw = bw; lot.bd = bd; lot.floors = floors;
    wallBox(OP, bw, H, bd, lot.x, H / 2, lot.z, body, lot.yaw);
    // fascia under the eave, corner boards on some
    box(OP, bw + 0.28, 0.15, bd + 0.28, lot.x, H - 0.06, lot.z, TRIM, lot.yaw, 0.02);
    if (chance(rng, 0.5)) {
      for (const [cxs, czs] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const [qx, qz] = L(cxs * (bw / 2), czs * (bd / 2));
        box(OP, 0.17, H - 0.12, 0.17, qx, (H - 0.12) / 2, qz, TRIM, lot.yaw, 0.02);
      }
    }
    // roof, ridge cap, and the odd dormer
    const gable = chance(rng, 0.62);
    const rh = gable ? rand(rng, 2.1, 2.9) : rand(rng, 1.9, 2.5);
    if (gable) {
      // ridge runs along the long axis of the house; eaves overhang front and back
      prism(OP, bw + 0.7, rh, bd + 0.8, lot.x, H, lot.z, roofC, lot.yaw);
      box(OP, bw + 0.8, 0.09, 0.2, lot.x, H + rh + 0.01, lot.z, roofDark, lot.yaw, 0.02);
      if (floors === 1 && chance(rng, 0.35)) {
        const dxo = pick(rng, [-bw / 4, bw / 4]);
        const [dmx, dmz] = L(dxo, bd / 2 - 1.1);
        box(OP, 1.4, 1.0, 1.7, dmx, H + 0.5, dmz, body, lot.yaw, 0.02);
        prism(OP, 2.0, 0.62, 1.75, dmx, H + 1.0, dmz, roofC, lot.yaw + Math.PI / 2);
        const [dwx, dwz] = L(dxo, bd / 2 - 0.22);
        winInst.push({ x: dwx, y: H + 0.52, z: dwz, ry: lot.yaw, on: rand(rng, 0.3, 0.8), tone: rng(), s: 0.6 });
      }
    } else {
      pyramid(OP, bw + 0.7, rh, bd + 0.8, lot.x, H, lot.z, roofC, lot.yaw);
    }
    lot.roofY = H;
    lot.rh = rh;
    rectShadows.push({ x: lot.x, z: lot.z, w: bw + 2.6, d: bd + 2.8, ry: lot.yaw });
    // door + trim
    const doorOff = pick(rng, [-bw / 4, 0, bw / 4]);
    const [dx0, dz0] = L(doorOff, bd / 2 + 0.08);
    box(OP, 1.1, 2.15, 0.16, dx0, 1.08, dz0, pick(rng, DOOR), lot.yaw, 0.02);
    lot.door = [dx0, dz0];
    // lintel + a concrete step
    {
      const [lx0, lz0] = L(doorOff, bd / 2 + 0.11);
      box(OP, 1.34, 0.14, 0.2, lx0, 2.3, lz0, TRIM, lot.yaw, 0.02);
      const [sx0, sz0] = L(doorOff, bd / 2 + 0.5);
      box(OP, 1.5, 0.13, 0.75, sx0, 0.065, sz0, '#a8a294', lot.yaw, 0.03);
    }
    // porch
    if (chance(rng, 0.5)) {
      const [px, pz] = L(doorOff, bd / 2 + 1.15);
      box(OP, 3.6, 0.24, 2.0, px, 0.12, pz, '#b0a894', lot.yaw);
      const [rx0, rz0] = L(doorOff, bd / 2 + 1.15);
      box(OP, 3.8, 0.14, 2.2, rx0, 2.62, rz0, roofC, lot.yaw);
      for (const sx of [-1.6, 1.6]) {
        const [qx, qz] = L(doorOff + sx, bd / 2 + 2.0);
        box(OP, 0.14, 2.5, 0.14, qx, 1.3, qz, TRIM, lot.yaw);
      }
      const [sx1, sz1] = L(doorOff, bd / 2 + 2.5);
      box(OP, 1.6, 0.16, 0.7, sx1, 0.08, sz1, '#a29a88', lot.yaw);
      lot.porch = [px, 0.26, pz];
      // porch light
      const [plx, plz] = L(doorOff + 0.95, bd / 2 + 0.12);
      const g = new THREE.SphereGeometry(0.09, 8, 6);
      g.deleteAttribute('uv'); g.translate(plx, 2.35, plz);
      push(EMG, g);
    }
    // chimney + occasionally lit
    if (chance(rng, 0.45)) {
      const [cx0, cz0] = L(bw / 2 - 1, 0);
      box(OP, 0.62, H + 3.4, 0.62, cx0, (H + 3.4) / 2, cz0, '#8a6a56', lot.yaw);
      box(OP, 0.8, 0.1, 0.8, cx0, H + 3.44, cz0, '#6f6a62', lot.yaw, 0.03);
      lot.chimney = [cx0, H + 3.4, cz0];
    }
    // garage + driveway side
    const gside = doorOff > 0 ? -1 : 1;
    lot.driveOff = gside * (bw / 2 + 2.1);
    if (chance(rng, 0.3)) {
      const [gx, gz] = L(gside * (bw / 2 + 1.9), -0.4);
      box(OP, 3.9, 2.6, 5.4, gx, 1.3, gz, body, lot.yaw, 0.02);
      const [gdx, gdz] = L(gside * (bw / 2 + 1.9), 2.35);
      box(OP, 3.2, 2.1, 0.12, gdx, 1.05, gdz, '#b5ad9c', lot.yaw);
      lot.garage = true;
    }
    // driveway
    {
      const dLen = 8.6;
      const [ddx, ddz] = L(lot.driveOff, bd / 2 + dLen / 2 - 1);
      box(OP, 2.9, 0.05, dLen, ddx, 0.05, ddz, DRIVECOL, lot.yaw, 0.02);
    }
    // windows
    const winY = 1.62;
    const shutter = chance(rng, 0.55) ? pick(rng, SHUT) : null;
    const nF = randi(rng, 2, 3);
    for (let i = 0; i < nF; i++) {
      const wx = -bw / 2 + (i + 0.5) * (bw / nF);
      if (Math.abs(wx - doorOff) < 1.2) continue;
      const [px, pz] = L(wx, bd / 2 + 0.06);
      winInst.push({ x: px, y: winY, z: pz, ry: lot.yaw, on: rand(rng, 0.3, 0.8), tone: rng() });
      if (shutter) {
        for (const so of [-0.65, 0.65]) {
          const [shx, shz] = L(wx + so, bd / 2 + 0.05);
          box(OP, 0.18, 1.34, 0.045, shx, winY, shz, shutter, lot.yaw, 0.03);
        }
      }
    }
    if (floors === 2) for (let i = 0; i < 3; i++) {
      const wx = -bw / 2 + (i + 0.5) * (bw / 3);
      const [px, pz] = L(wx, bd / 2 + 0.06);
      winInst.push({ x: px, y: winY + fh, z: pz, ry: lot.yaw, on: rand(rng, 0.3, 0.8), tone: rng() });
    }
    for (const s of [1, -1]) {
      const nS = randi(rng, 1, 2);
      for (let i = 0; i < nS; i++) {
        const wz = -bd / 2 + (i + 0.5) * (bd / nS);
        const [px, pz] = L(s * (bw / 2 + 0.06), wz);
        winInst.push({ x: px, y: winY, z: pz, ry: lot.yaw + s * Math.PI / 2, on: rand(rng, 0.3, 0.8), tone: rng() });
      }
    }
    colliders.push({ type: 'b', x: lot.x, z: lot.z, hw: bw / 2 + (lot.garage ? 4.2 : 0.4), hd: bd / 2 + 0.4, yaw: lot.yaw });
    if (lot.storied) {
      reg.add({ x: dx0, z: dz0, r: 4.2, kind: 'house', label: houseLabel(lot.fam), line: lot.storied.line });
    }
    // foundation shrubs along the front
    {
      const nB = randi(rng, 2, 4);
      for (let i = 0; i < nB; i++) {
        const lx = rand(rng, -bw / 2 + 0.7, bw / 2 - 0.7);
        if (Math.abs(lx - doorOff) < 1.15) continue;
        const [bxp, bzp] = L(lx, bd / 2 + 0.62);
        bushInst.push({ x: bxp, z: bzp, s: rand(rng, 0.3, 0.55), col: pick(rng, BUSH) });
      }
    }
    // fences and hedges between some lots
    {
      const roll = rng();
      const fz = bd / 2 + 6.7;
      const halfLen = bw / 2 + 4.2;
      if (roll < 0.15) {
        const spans = [[-halfLen, lot.driveOff - 2.0], [lot.driveOff + 2.0, halfLen]].filter(s => s[1] - s[0] > 1.4);
        for (const [a, b] of spans) {
          for (let lx = a; lx <= b; lx += 0.3) {
            const [px, pz] = L(lx, fz);
            box(OP, 0.085, 0.66, 0.024, px, 0.35, pz, '#e6e0d0', lot.yaw, 0.07);
          }
          for (const ryy of [0.26, 0.55]) {
            const [mx, mz] = L((a + b) / 2, fz);
            box(OP, b - a, 0.055, 0.05, mx, ryy, mz, '#ddd7c6', lot.yaw, 0.04);
          }
        }
      } else if (roll < 0.25) {
        const posts = [];
        for (let lx = -halfLen; lx <= halfLen + 0.01; lx += 2.6) {
          if (Math.abs(lx - lot.driveOff) < 1.8) continue;
          const [px, pz] = L(lx, fz);
          box(OP, 0.12, 0.85, 0.12, px, 0.42, pz, '#6b5a44', lot.yaw, 0.08);
          posts.push(lx);
        }
        for (let i = 0; i < posts.length - 1; i++) {
          if (posts[i + 1] - posts[i] > 3) continue;
          const mid = (posts[i] + posts[i + 1]) / 2;
          const len = posts[i + 1] - posts[i];
          const [mx, mz] = L(mid, fz);
          cyl(OP, 0.045, 0.045, len, 5, mx, 0.34, mz, '#6b5a44', 0, Math.PI / 2, lot.yaw);
          cyl(OP, 0.04, 0.04, len, 5, mx, 0.64, mz, '#75634b', 0, Math.PI / 2, lot.yaw);
        }
      } else if (roll < 0.45) {
        const side = chance(rng, 0.5) ? 1 : -1;
        const [hx, hz] = L(side * (bw / 2 + 5.6), 0.5);
        wallBox(OP, 0.9, 0.78, bd + 7.5, hx, 0.39, hz, pick(rng, BUSH), lot.yaw);
        dropShadow(hx, hz, 1.8, bd + 8.2, lot.yaw);
      }
    }
  }
  // kettles: three houses get a singing kettle + steam at a window
  {
    const ks = shuffle(rng, lots.filter(l => !l.storied)).slice(0, 3);
    for (const lot of ks) {
      kettleLots.push(lot);
      const c = Math.cos(lot.yaw), s = Math.sin(lot.yaw);
      const wx = lot.x + (lot.bw / 2 - 1) * c + (lot.bd / 2 + 0.2) * s;
      const wz = lot.z - (lot.bw / 2 - 1) * s + (lot.bd / 2 + 0.2) * c;
      smokes.push({ x: wx, y: 1.9, z: wz, h: 2.2, rate: 0.5, size: 0.13, col: '#cfd4da' });
      const e = lineOf('kettle', { fam: lot.fam });
      reg.add({ x: wx, z: wz, y: 1.7, r: 3.4, kind: 'kettle', label: e.label, line: e.line, lineLate: e.lineLate });
    }
    // two lit chimneys
    const cs = lots.filter(l => l.chimney && !kettleLots.includes(l)).slice(0, 2);
    for (const lot of cs) {
      smokes.push({ x: lot.chimney[0], y: lot.chimney[1] + 0.2, z: lot.chimney[2], h: 8, rate: 1, size: 0.3, col: '#9aa0a6' });
      const e = lineOf('chimney', { fam: lot.fam });
      reg.add({ x: lot.chimney[0], z: lot.chimney[2], y: lot.chimney[1] * 0.8, r: 5, kind: 'chimney', label: e.label, line: e.line, lineLate: e.lineLate });
    }
  }

  return finishWorld();

  // =====================================================================
  function finishWorld() {
    // ---------------- yard props ----------------
    const spotTaken = [];
    function yardSpot(lot, minR = 1.4) {
      for (let t = 0; t < 12; t++) {
        const lx = rand(rng, -lot.bw / 2 - 4.5, lot.bw / 2 + 4.5);
        const lz = chance(rng, 0.7) ? rand(rng, lot.bd / 2 + 1.4, lot.bd / 2 + 6.4) : rand(rng, -lot.bd / 2 - 5.5, -lot.bd / 2 - 1.5);
        if (Math.abs(lx - lot.driveOff) < 2.4 && lz > 0) continue;
        const c = Math.cos(lot.yaw), s = Math.sin(lot.yaw);
        const x = lot.x + lx * c + lz * s, z = lot.z - lx * s + lz * c;
        if (distToStreet(x, z) < 6.6) continue;
        if (spotTaken.some(p => Math.hypot(p[0] - x, p[1] - z) < minR)) continue;
        spotTaken.push([x, z]);
        return [x, z];
      }
      return null;
    }
    const treePts = [];
    function tree(x, z, big = 1) {
      const th = rand(rng, 2.4, 3.8) * big;
      const tr = rand(rng, 0.13, 0.2) * big;
      cyl(OP, tr * 0.8, tr, th, 7, x, th / 2, z, '#5d4a38');
      // a branch or two reaching into the crown
      for (let b = 0; b < randi(rng, 1, 2); b++) {
        cyl(OP, 0.04 * big, 0.06 * big, rand(rng, 1.0, 1.6) * big, 5,
          x + rand(rng, -0.4, 0.4), th * 0.92, z + rand(rng, -0.4, 0.4), '#5d4a38',
          rand(rng, -0.7, 0.7), rand(rng, -0.7, 0.7));
      }
      const nBlob = randi(rng, 3, 4);
      const colI = chance(rng, 0.9) ? randi(rng, 0, 3) : 4;
      for (let i = 0; i < nBlob; i++) {
        const s = rand(rng, 1.4, 2.2) * big;
        const y = Math.max(th - 0.3 + rand(rng, 0, 1.1) * big, s * 0.8 + 0.75);
        canopyInst.push({
          x: x + rand(rng, -0.8, 0.8) * big, y, z: z + rand(rng, -0.8, 0.8) * big,
          s, col: CANOPY[i === nBlob - 1 ? Math.min(colI + 1, 3) : colI]
        });
      }
      colliders.push({ type: 'c', x, z, r: tr + 0.25 });
      dropShadow(x, z, 3.4 * big, 3.4 * big, 0);
      treePts.push([x, z, th * 0.8]);
    }

    let regTreeCount = 0, regMailCount = 0, regCarCount = 0;
    for (const lot of lots) {
      const ctx = { street: lot.street, fam: lot.fam };
      // mailbox at curb
      {
        const mx = lot.station[0] + lot.nx * 6.6 + lot.tx * rand(rng, -2, 2);
        const mz = lot.station[1] + lot.nz * 6.6 + lot.tz * rand(rng, -2, 2);
        box(OP, 0.09, 1.06, 0.09, mx, 0.53, mz, '#5a4632', lot.yaw);
        box(OP, 0.34, 0.26, 0.52, mx, 1.18, mz, pick(rng, ['#37507a', '#7a3a34', '#5f6468', '#9a4a6b']), lot.yaw, 0.02);
        if (chance(rng, 0.25)) box(OP, 0.03, 0.2, 0.14, mx + 0.18, 1.36, mz, '#c03a30', lot.yaw);
        if (regMailCount < 6 && chance(rng, 0.35)) {
          regMailCount++;
          const e = lineOf('mailbox', ctx);
          reg.add({ x: mx, z: mz, r: 2.2, kind: 'mailbox', label: e.label, line: e.line, lineLate: e.lineLate });
        }
      }
      // trees
      const nT = chance(rng, 0.75) ? randi(rng, 1, 2) : 0;
      for (let i = 0; i < nT; i++) {
        const sp = yardSpot(lot, 3);
        if (sp) {
          tree(sp[0], sp[1]);
          if (regTreeCount < 8 && chance(rng, 0.3)) {
            regTreeCount++;
            const e = lineOf('tree', ctx);
            reg.add({ x: sp[0], z: sp[1], r: 2.8, kind: 'tree', label: e.label, line: e.line, lineLate: e.lineLate });
          }
        }
      }
      // simple prop rolls
      if (chance(rng, 0.22)) { // sprinkler
        const sp = yardSpot(lot);
        if (sp) {
          box(OP, 0.14, 0.16, 0.14, sp[0], 0.08, sp[1], '#3a5a3a');
          const spr = { x: sp[0], z: sp[1], boost: 0 };
          sprinklers.push(spr);
          const e = lineOf('sprinkler', ctx);
          const entry = reg.add({ x: sp[0], z: sp[1], r: 2.6, kind: 'sprinkler', label: e.label, line: e.line, lineLate: e.lineLate });
          entry.ack = () => { spr.boost = 3.2; };
        }
      }
      if (chance(rng, 0.3)) { // garden
        const sp = yardSpot(lot, 2.2);
        if (sp) {
          box(OP, 2.7, 0.2, 1.3, sp[0], 0.1, sp[1], '#4a3a2c', 0.04);
          const cols = ['#b8563a', '#d9a53b', '#c96a8a', '#8a5fb0'];
          for (let i = 0; i < 16; i++) {
            const fx = sp[0] + rand(rng, -1.15, 1.15), fz = sp[1] + rand(rng, -0.45, 0.45);
            flowerInst.push({ x: fx, y: rand(rng, 0.25, 0.44), z: fz, col: pick(rng, cols) });
          }
          fireflyZones.push([sp[0], sp[1]]);
          const e = lineOf('garden', ctx);
          reg.add({ x: sp[0], z: sp[1], r: 2.6, kind: 'garden', label: e.label, line: e.line, lineLate: e.lineLate, spotFor: 'garden', lot });
        }
      }
      if (chance(rng, 0.16)) { // hose
        const sp = yardSpot(lot);
        if (sp) {
          const g = new THREE.TorusGeometry(0.42, 0.08, 8, 22);
          g.deleteAttribute('uv'); g.rotateX(-Math.PI / 2); paint(g, '#3a6b4f'); g.translate(sp[0], 0.09, sp[1]);
          push(OP, g);
          if (chance(rng, 0.4)) {
            const e = lineOf('hose', ctx);
            reg.add({ x: sp[0], z: sp[1], r: 2.2, kind: 'hose', label: e.label, line: e.line, lineLate: e.lineLate });
          }
        }
      }
      if (chance(rng, 0.1)) { // gnome
        const sp = yardSpot(lot);
        if (sp) {
          cyl(OP, 0.06, 0.17, 0.4, 7, sp[0], 0.2, sp[1], '#4a6ea8');
          sph(OP, 0.09, 7, sp[0], 0.46, sp[1], '#d9b08c');
          cyl(OP, 0.01, 0.1, 0.22, 6, sp[0], 0.62, sp[1], '#b03a30');
          const e = lineOf('gnome', ctx);
          reg.add({ x: sp[0], z: sp[1], r: 2, kind: 'gnome', label: e.label, line: e.line, lineLate: e.lineLate });
        }
      }
      if (chance(rng, 0.12)) { // birdbath
        const sp = yardSpot(lot);
        if (sp) {
          cyl(OP, 0.1, 0.15, 0.75, 8, sp[0], 0.38, sp[1], '#9a9a94');
          cyl(OP, 0.44, 0.34, 0.14, 12, sp[0], 0.8, sp[1], '#9a9a94');
          disc(OP, 0.37, sp[0], sp[1], 0.88, '#5b708a', 14);
          glowRings.push(ringGlow(sp[0], 0.9, sp[1], 0.2));
          const e = lineOf('birdbath', ctx);
          reg.add({ x: sp[0], z: sp[1], r: 2.2, kind: 'birdbath', label: e.label, line: e.line, lineLate: e.lineLate });
        }
      }
      if (chance(rng, 0.09)) { // kiddie pool
        const sp = yardSpot(lot, 2.4);
        if (sp) {
          const g = new THREE.TorusGeometry(0.95, 0.14, 8, 22);
          g.deleteAttribute('uv'); g.rotateX(-Math.PI / 2); paint(g, '#4a7ab5'); g.translate(sp[0], 0.14, sp[1]);
          push(OP, g);
          disc(OP, 0.88, sp[0], sp[1], 0.12, '#66809c', 18);
          glowRings.push(ringGlow(sp[0], 0.16, sp[1], 0.5));
          dropShadow(sp[0], sp[1], 2.7);
          const e = lineOf('kiddiepool', ctx);
          reg.add({ x: sp[0], z: sp[1], r: 2.6, kind: 'kiddiepool', label: e.label, line: e.line, lineLate: e.lineLate });
        }
      }
      if (chance(rng, 0.14)) { // dropped bike (loose)
        const sp = yardSpot(lot, 2);
        if (sp) loose.push(makeBike(sp[0], sp[1], lot.yaw + rand(rng, -1, 1), ctx));
      }
      if (chance(rng, 0.12)) { // ball (loose)
        const sp = yardSpot(lot);
        if (sp) loose.push(makeBall(sp[0], sp[1], ctx));
      }
      if (lot.garage && chance(rng, 0.4)) { // hoop by driveway
        const c = Math.cos(lot.yaw), s = Math.sin(lot.yaw);
        const hx = lot.x + (lot.driveOff + 2) * c + (lot.bd / 2 + 5.5) * s;
        const hz = lot.z - (lot.driveOff + 2) * s + (lot.bd / 2 + 5.5) * c;
        cyl(OP, 0.05, 0.07, 3.05, 7, hx, 1.52, hz, '#44484e');
        box(OP, 1.15, 0.8, 0.06, hx, 3.2, hz, '#d8d5cc', lot.yaw);
        const g = new THREE.TorusGeometry(0.24, 0.025, 6, 16);
        g.deleteAttribute('uv'); g.rotateX(-Math.PI / 2); paint(g, '#c96a2f');
        const [ox, oz] = [hx + Math.sin(lot.yaw) * 0.3, hz + Math.cos(lot.yaw) * 0.3];
        g.translate(ox, 2.95, oz);
        push(OP, g);
        colliders.push({ type: 'c', x: hx, z: hz, r: 0.2 });
        if (chance(rng, 0.5)) {
          const e = lineOf('hoop', ctx);
          reg.add({ x: hx, z: hz, y: 2.4, r: 2.8, kind: 'hoop', label: e.label, line: e.line, lineLate: e.lineLate });
        }
      }
      if (chance(rng, 0.32)) { // trash cans at curb
        const tx0 = lot.station[0] + lot.nx * 6.4 + lot.tx * rand(rng, 2.5, 4);
        const tz0 = lot.station[1] + lot.nz * 6.4 + lot.tz * rand(rng, 2.5, 4);
        cyl(OP, 0.3, 0.26, 0.95, 9, tx0, 0.48, tz0, '#5a6068');
        cyl(OP, 0.28, 0.25, 0.8, 9, tx0 + 0.7, 0.4, tz0 + 0.15, '#3f4a44');
        dropShadow(tx0 + 0.35, tz0, 2.0, 1.3);
        if (chance(rng, 0.25)) {
          const e = lineOf('trash', ctx);
          reg.add({ x: tx0, z: tz0, r: 2.2, kind: 'trash', label: e.label, line: e.line, lineLate: e.lineLate });
        }
      }
      if (lot.porch && chance(rng, 0.3)) { // welcome mat
        const c = Math.cos(lot.yaw), s = Math.sin(lot.yaw);
        const mx = lot.door[0] + s * 0.9, mz = lot.door[1] + c * 0.9;
        box(OP, 0.82, 0.03, 0.52, mx, 0.27, mz, '#7a5f47', lot.yaw, 0.02);
        if (chance(rng, 0.5)) {
          const e = lineOf('mat', ctx);
          reg.add({ x: mx, z: mz, r: 2, kind: 'mat', label: e.label, line: e.line, lineLate: e.lineLate });
        }
      }
      if (lot.porch) peopleSpots.push({ type: 'porch', x: lot.porch[0], y: lot.porch[1], z: lot.porch[2], yaw: lot.yaw + Math.PI, fam: lot.fam, street: lot.street });
      else peopleSpots.push({ type: 'lawn', x: lot.door[0] + Math.sin(lot.yaw) * 4, y: 0, z: lot.door[1] + Math.cos(lot.yaw) * 4, yaw: lot.yaw + Math.PI, fam: lot.fam, street: lot.street });
    }

    // ---------------- fixed set pieces ----------------
    // (built after lots so they can query them)
    buildSetPieces();

    // ---------------- streetlamps & poles ----------------
    buildLampsAndPoles();

    // ---------------- park ----------------
    buildPark();

    // ---------------- terrain ----------------
    buildTerrain();

    // ---------------- big merged meshes ----------------
    const townGeo = mergeGeometries(OP, false);
    const matOpaque = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.0 });
    const town = new THREE.Mesh(townGeo, matOpaque);
    town.castShadow = true;
    town.receiveShadow = true;
    scene.add(town);

    const matLamp = new THREE.MeshBasicMaterial({ color: 0x23262c });
    let lampsMesh = null;
    if (EMG.length) {
      lampsMesh = new THREE.Mesh(mergeGeometries(EMG.map(g => g.index ? g.toNonIndexed() : g), false), matLamp);
      scene.add(lampsMesh);
    }

    // windows
    const winGeo = new THREE.PlaneGeometry(0.95, 1.3);
    const winMat = new THREE.ShaderMaterial({
      uniforms: { uDusk: { value: 0 }, uAll: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `
        attribute float aOn; attribute float aTone;
        varying vec2 vUv; varying float vOn; varying float vTone;
        void main(){ vUv = uv; vOn = aOn; vTone = aTone;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uDusk; uniform float uAll; uniform float uTime;
        varying vec2 vUv; varying float vOn; varying float vTone;
        void main(){
          float frame = step(vUv.x, 0.08) + step(0.92, vUv.x) + step(vUv.y, 0.07) + step(0.93, vUv.y);
          float mull = step(abs(vUv.x - 0.5), 0.02) + step(abs(vUv.y - 0.52), 0.017);
          // flat glass with two diagonal glints — the drawn kind of reflection
          vec3 glass = vec3(0.10, 0.14, 0.19);
          float dg = vUv.x + vUv.y;
          float glint = smoothstep(0.52, 0.58, dg) * smoothstep(0.8, 0.74, dg)
                      + 0.7 * smoothstep(0.94, 0.98, dg) * smoothstep(1.1, 1.04, dg);
          glass = mix(glass, vec3(0.34, 0.42, 0.5), clamp(glint, 0.0, 1.0));
          float on = max(step(vOn, uDusk), uAll);
          vec3 warm = vec3(1.0, 0.80, 0.50) * (0.8 + 0.5 * vTone) * 1.5;
          warm *= 0.85 + 0.3 * smoothstep(1.0, 0.0, vUv.y);
          vec3 col = mix(glass, warm, on);
          // two or three rooms watch television, until everyone stops at once
          float tv = step(0.97, vTone) * (1.0 - uAll);
          vec3 tvCol = vec3(0.6, 0.7, 1.0) * (0.7 + 0.4 * sin(uTime * 8.5 + vOn * 43.0) * sin(uTime * 3.1)) * 1.25;
          col = mix(col, tvCol, on * tv * 0.8);
          col = mix(col, vec3(0.15, 0.14, 0.13), clamp(frame + mull, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const winMesh = new THREE.InstancedMesh(winGeo, winMat, winInst.length);
    {
      const dummy = new THREE.Object3D();
      const aOn = new Float32Array(winInst.length), aTone = new Float32Array(winInst.length);
      winInst.forEach((w, i) => {
        dummy.position.set(w.x, w.y, w.z);
        dummy.rotation.set(0, w.ry, 0);
        dummy.updateMatrix();
        winMesh.setMatrixAt(i, dummy.matrix);
        aOn[i] = w.on; aTone[i] = w.tone;
      });
      winGeo.setAttribute('aOn', new THREE.InstancedBufferAttribute(aOn, 1));
      winGeo.setAttribute('aTone', new THREE.InstancedBufferAttribute(aTone, 1));
    }
    scene.add(winMesh);

    // lamp light pools — one flat shape of warm ink, not a gradient,
    // so standing inside one doesn't band strangely underfoot
    const poolTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const g = cv.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,214,150,0.3)');
      gr.addColorStop(0.72, 'rgba(255,214,150,0.28)');
      gr.addColorStop(0.9, 'rgba(255,214,150,0.05)');
      gr.addColorStop(1, 'rgba(255,214,150,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(cv);
    })();
    const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const poolGeo = new THREE.PlaneGeometry(9.5, 9.5);
    poolGeo.rotateX(-Math.PI / 2);
    const poolMesh = new THREE.InstancedMesh(poolGeo, poolMat, poolInst.length);
    {
      const dummy = new THREE.Object3D();
      poolInst.forEach((p, i) => {
        dummy.position.set(p.x, 0.07, p.z);
        dummy.scale.setScalar(p.s || 1);
        dummy.updateMatrix();
        poolMesh.setMatrixAt(i, dummy.matrix);
      });
    }
    scene.add(poolMesh);

    // warm light spilling from lit ground-floor windows onto the lawns —
    // a window throws a WINDOW: four panes in a long trapezoid, not a circle
    const spillTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const g = cv.getContext('2d');
      g.fillStyle = 'rgba(255,214,150,0.32)';
      const quad = (a, b, c, d) => {
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
        g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill();
      };
      quad([40, 6], [61.5, 6], [60.4, 58], [25.6, 58]);
      quad([66.5, 6], [88, 6], [102.4, 58], [67.6, 58]);
      quad([21.4, 73], [60, 73], [59, 122], [8, 122]);
      quad([68, 73], [106.6, 73], [120, 122], [69, 122]);
      return new THREE.CanvasTexture(cv);
    })();
    const spillMat = new THREE.MeshBasicMaterial({ map: spillTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    {
      const lowWins = winInst.filter(w => w.y < 3 && !w.s);
      const spillGeo = new THREE.PlaneGeometry(1, 1);
      spillGeo.rotateX(-Math.PI / 2);
      const spillMesh = new THREE.InstancedMesh(spillGeo, spillMat, lowWins.length);
      const dummy = new THREE.Object3D();
      lowWins.forEach((w, i) => {
        dummy.position.set(w.x + Math.sin(w.ry) * 1.0, 0.052, w.z + Math.cos(w.ry) * 1.0);
        dummy.rotation.set(0, w.ry, 0);
        dummy.scale.set(1.7, 1, 2.3);
        dummy.updateMatrix();
        spillMesh.setMatrixAt(i, dummy.matrix);
      });
      spillMesh.renderOrder = 2;
      scene.add(spillMesh);
    }

    // canopies
    const canGeo = new THREE.IcosahedronGeometry(1, 1);
    canGeo.deleteAttribute('uv');
    const canMat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
    const windU = { value: 1 };
    const timeU = { value: 0 };
    canMat.onBeforeCompile = sh => {
      sh.uniforms.uTime = timeU; sh.uniforms.uWind = windU;
      sh.vertexShader = 'uniform float uTime; uniform float uWind;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec3 ipos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
         transformed += normal * sin(uTime * 0.8 + ipos.x * 0.5 + ipos.z * 0.4) * 0.06 * uWind;`
      );
    };
    const canMesh = new THREE.InstancedMesh(canGeo, canMat, canopyInst.length);
    canMesh.castShadow = true;
    {
      const dummy = new THREE.Object3D();
      canopyInst.forEach((c, i) => {
        dummy.position.set(c.x, c.y, c.z);
        dummy.scale.set(c.s * rand(rng, 0.85, 1.15), c.s * rand(rng, 0.7, 0.95), c.s * rand(rng, 0.85, 1.15));
        dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
        dummy.updateMatrix();
        canMesh.setMatrixAt(i, dummy.matrix);
        _c.set(c.col).multiplyScalar(rand(rng, 0.85, 1.1));
        canMesh.setColorAt(i, _c);
      });
    }
    scene.add(canMesh);

    // flowers
    const flGeo = new THREE.PlaneGeometry(0.14, 0.2);
    const flMat = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
    const flMesh = new THREE.InstancedMesh(flGeo, flMat, flowerInst.length);
    {
      const dummy = new THREE.Object3D();
      flowerInst.forEach((f, i) => {
        dummy.position.set(f.x, f.y, f.z);
        dummy.rotation.set(rand(rng, -0.3, 0.3), rng() * TAU, 0);
        dummy.updateMatrix();
        flMesh.setMatrixAt(i, dummy.matrix);
        _c.set(f.col).multiplyScalar(rand(rng, 0.9, 1.1));
        flMesh.setColorAt(i, _c);
      });
    }
    scene.add(flMesh);

    // no tufts in the second printing — silkscreen lawns are plain fields.
    // The meadow around town is paper-cut grass instead: see buildTerrain.

    // wires
    let wiresMesh = null;
    if (wirePts.length) {
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wirePts), 3));
      wiresMesh = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x14161c, transparent: true, opacity: 0.9 }));
      scene.add(wiresMesh);
    }

    // foundation shrubs
    let bushMesh = null;
    if (bushInst.length) {
      const bg = new THREE.IcosahedronGeometry(1, 1);
      bg.deleteAttribute('uv');
      bg.scale(1, 0.75, 1);
      bushMesh = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), bushInst.length);
      bushMesh.castShadow = true;
      const dummy = new THREE.Object3D();
      bushInst.forEach((b, i) => {
        dummy.position.set(b.x, b.s * 0.55, b.z);
        dummy.scale.set(b.s * rand(rng, 0.9, 1.2), b.s, b.s * rand(rng, 0.9, 1.2));
        dummy.rotation.y = rng() * TAU;
        dummy.updateMatrix();
        bushMesh.setMatrixAt(i, dummy.matrix);
        _c.set(b.col).multiplyScalar(rand(rng, 0.85, 1.1));
        bushMesh.setColorAt(i, _c);
      });
      scene.add(bushMesh);
    }

    // (no clover speckle either — it reads as pepper noise through flat ink)

    // contact shadows — cheap ambient occlusion, the great grounder
    {
      const mkTex = draw => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 128;
        draw(cv.getContext('2d'));
        return new THREE.CanvasTexture(cv);
      };
      const radTex = mkTex(g => {
        const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
        gr.addColorStop(0, 'rgba(10,10,12,0.42)');
        gr.addColorStop(0.6, 'rgba(10,10,12,0.22)');
        gr.addColorStop(1, 'rgba(10,10,12,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 128, 128);
      });
      const rectTex = mkTex(g => {
        g.filter = 'blur(11px)';
        g.fillStyle = 'rgba(10,10,12,0.4)';
        g.fillRect(18, 18, 92, 92);
      });
      const sg = new THREE.PlaneGeometry(1, 1);
      sg.rotateX(-Math.PI / 2);
      const dummy = new THREE.Object3D();
      if (shadowInst.length) {
        const m = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: radTex, transparent: true, depthWrite: false }), shadowInst.length);
        shadowInst.forEach((s, i) => {
          dummy.position.set(s.x, 0.042, s.z);
          dummy.rotation.set(0, s.ry, 0);
          dummy.scale.set(s.sx, 1, s.sz);
          dummy.updateMatrix();
          m.setMatrixAt(i, dummy.matrix);
        });
        m.renderOrder = 1;
        scene.add(m);
      }
      if (rectShadows.length) {
        const m = new THREE.InstancedMesh(sg.clone(), new THREE.MeshBasicMaterial({ map: rectTex, transparent: true, depthWrite: false }), rectShadows.length);
        rectShadows.forEach((s, i) => {
          dummy.position.set(s.x, 0.038, s.z);
          dummy.rotation.set(0, s.ry, 0);
          dummy.scale.set(s.w, 1, s.d);
          dummy.updateMatrix();
          m.setMatrixAt(i, dummy.matrix);
        });
        m.renderOrder = 1;
        scene.add(m);
      }
    }

    // dusk light shafts under the streetlamps
    let coneMat = null;
    if (conePos.length) {
      const cpos = [], ccol = [];
      for (const [lx, lz] of conePos) {
        for (const [ax, az] of [[1, 0], [0, 1]]) {
          const topY = 4.5, botY = 1.1, tw = 0.22, bwd = 0.95;
          const t1 = [lx - ax * tw, topY, lz - az * tw], t2 = [lx + ax * tw, topY, lz + az * tw];
          const b1 = [lx - ax * bwd, botY, lz - az * bwd], b2 = [lx + ax * bwd, botY, lz + az * bwd];
          cpos.push(...t1, ...t2, ...b2, ...t1, ...b2, ...b1);
          const cw = [1.0, 0.8, 0.48], cb = [0, 0, 0];
          ccol.push(...cw, ...cw, ...cb, ...cw, ...cb, ...cb);
        }
      }
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cpos), 3));
      cg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ccol), 3));
      coneMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const cm = new THREE.Mesh(cg, coneMat);
      cm.frustumCulled = false;
      scene.add(cm);
    }

    // acknowledgment flashes — a soft bloom where something was seen
    const flashTex = radialTex('rgba(255,232,180,0.7)', 'rgba(255,232,180,0)');
    const flashes = [];
    for (let i = 0; i < 10; i++) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      spr.visible = false;
      scene.add(spr);
      flashes.push({ m: spr, life: 0 });
    }
    let flashIdx = 0;

    // ---------------- dynamic bits ----------------
    let heldT = null;
    let dipV = 0;
    let surgeV = 0;
    const _sfDir = new THREE.Vector3();
    const _sfTarget = new THREE.Vector3();
    const sprSystems = sprinklers.map(s => makeSprinkler(s));
    const smkSystems = smokes.map(s => makeSmoke(s));
    for (const m of loose) scene.add(m.mesh);
    for (const l of laundries) scene.add(l.mesh);
    for (const sw of swingSeats) scene.add(sw.mesh);
    for (const gr of glowRings) scene.add(gr);
    for (const s of sprSystems) scene.add(s.pts);
    for (const s of smkSystems) scene.add(s.pts);
    if (chalkMesh) scene.add(chalkMesh);
    if (towerMesh) scene.add(towerMesh);

    const api = {
      colliders, loose, peopleSpots, fireflyZones, wireCurves, distToStreet, nearestStreetPoint, treePts,
      lots, radioPos, grillPos: grillPosOut, bounds: 168, sprinklers,
      streets: streets.map(s => ({ name: s.name, pts: s.pts })),
      spawn: { x: -18, z: -0.8 },
      canopySample: () => {
        const c = canopyInst[Math.floor(rng() * canopyInst.length)];
        return c ? new THREE.Vector3(c.x + (rng() - 0.5) * 2, c.y, c.z + (rng() - 0.5) * 2) : new THREE.Vector3();
      },
      flash(x, y, z) {
        const f = flashes[flashIdx++ % flashes.length];
        f.life = 1.1;
        f.m.visible = true;
        f.m.position.set(x, y, z);
      },
      dip() { dipV = 1; }, // the grid feels it for a moment; the houses don't
      surge() {
        // when it pulses, the water in town rises for a breath
        surgeV = 1;
        for (const s of sprinklers) s.boost = Math.max(s.boost || 0, 1.8);
        for (const l of laundries) l.boost = Math.max(l.boost, 1.2);
      },

      tick(dt, time, d, hold = false) {
        // when the Regard begins, the world holds: time stops for everything but light
        if (hold && heldT === null) heldT = time;
        if (!hold) heldT = null;
        const wt = hold ? heldT : time;
        timeU.value = wt;
        // the wind holds its breath around two-thirds in, then grace stills everything
        const wf = 1 - 0.85 * smooth(0.62, 0.75, d.frac);
        windU.value = wf * (1 - d.grace * 0.95);
        dipV *= Math.exp(-dt * 2.0);
        const lampV = d.lamp * (1 - dipV * 0.6);
        matLamp.color.set('#ffdca4').multiplyScalar(0.055 + 2.2 * lampV);
        winMat.uniforms.uDusk.value = d.dusk;
        winMat.uniforms.uAll.value = smooth(0.872, 0.905, d.frac);
        winMat.uniforms.uTime.value = wt;
        poolMat.opacity = lampV * 0.26;
        spillMat.opacity = d.dusk * 0.145;
        if (coneMat) coneMat.opacity = lampV * 0.3;
        surgeV *= Math.exp(-dt / 1.2);
        for (const gr of glowRings) gr.material.opacity = 0.08 + d.glow * 0.45 + surgeV * 0.5;
        if (chalkMesh) chalkMesh.material.opacity = 0.55 + smooth(0.65, 0.85, d.frac) * 0.22 * (0.5 + 0.5 * Math.sin(wt * 1.1));
        for (const s of sprSystems) s.update(dt, wt, d);
        for (const s of smkSystems) s.update(dt, wt, d);
        // sunflowers keep the sun's hours, then change allegiance
        if (!hold && sunHeads.length) {
          _sfDir.copy(d.sunDir).lerp(d.ringDir, smooth(0.36, 0.54, d.frac)).normalize();
          for (const hd of sunHeads) {
            _sfTarget.copy(hd.position).add(_sfDir);
            hd.lookAt(_sfTarget);
          }
        }
        // late on, the kite strains at its branch, evenly
        if (kiteGroup) kiteGroup.rotation.z = 0.12 + Math.sin(wt * 1.7) * 0.07 * smooth(0.55, 0.75, d.frac);
        for (const f of flashes) {
          if (f.life > 0) {
            f.life -= dt;
            const p = 1 - f.life / 1.1;
            f.m.material.opacity = Math.max(0, f.life / 1.1) * 0.55;
            f.m.scale.setScalar(1.1 + p * 2.6);
            if (f.life <= 0) f.m.visible = false;
          }
        }
        // laundry sway, then lift
        for (const l of laundries) {
          l.boost = Math.max(0, l.boost - dt);
          const lift = smooth(0.9, 0.99, d.frac);
          const amp = 0.1 * (1 - lift) * (0.25 + 0.75 * windU.value) * (1 + l.boost * 1.5);
          l.mesh.rotation.x = l.baseRX + Math.sin(wt * 1.2 + l.phase) * amp - lift * 1.35;
          l.mesh.position.y = l.baseY + lift * 3.4;
        }
        for (const sw of swingSeats) {
          sw.boost = Math.max(0, sw.boost - dt);
          // late on, the seats fall into step with each other — the line is true
          if (d.frac > 0.55) sw.phase = lerp(sw.phase, 0, 1 - Math.exp(-dt * 0.05));
          const lift = smooth(0.9, 0.995, d.frac);
          const amp = 0.09 * (1 - lift) * (0.25 + 0.75 * windU.value) * (1 + sw.boost * 1.4);
          sw.mesh.rotation.z = Math.sin(wt * 1.05 + sw.phase) * amp + lift * 1.4;
          sw.mesh.position.y = sw.baseY + lift * 2.4;
        }
      }
    };
    return api;
  }

  // ================= set pieces & shared closures =================

  function ringGlow(x, y, z, r) {
    const g = new THREE.TorusGeometry(r, 0.02, 6, 24);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf6e7bd, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(x, y, z);
    return m;
  }
  function radialTex(inner, outer) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    gr.addColorStop(0, inner); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  }
  function makeBike(x, z, ry, ctx) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: pick(rng, ['#a34a3a', '#3a6ba3', '#3aa36b']), roughness: 0.6 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.9 });
    const w1 = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.03, 6, 18), dark);
    const w2 = w1.clone();
    w1.position.set(-0.42, 0.31, 0); w2.position.set(0.42, 0.31, 0);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.05, 0.05), mat);
    bar.position.y = 0.5; bar.rotation.z = 0.25;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), mat);
    post.position.set(0.4, 0.62, 0);
    grp.add(w1, w2, bar, post);
    grp.position.set(x, 0.12, z);
    grp.rotation.set(1.42, ry, 0); // toppled over its long axis, wheels resting flat
    dropShadow(x, z, 1.6, 1.1, ry);
    const e = lineOf('bike', ctx);
    reg.add({ x, z, r: 2.2, kind: 'bike', label: e.label, line: e.line, lineLate: e.lineLate });
    return { mesh: grp, baseY: 0.12, spin: rand(rng, 0.1, 0.4), delay: rng() };
  }
  function makeBall(x, z, ctx) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8),
      new THREE.MeshStandardMaterial({ color: pick(rng, ['#b83a2f', '#c9c25a', '#3a7ab8']), roughness: 0.7 }));
    m.position.set(x, 0.17, z);
    m.castShadow = true;
    if (chance(rng, 0.6)) {
      const e = lineOf('ball', ctx);
      reg.add({ x, z, r: 2, kind: 'ball', label: e.label, line: e.line, lineLate: e.lineLate });
    }
    return { mesh: m, baseY: 0.17, spin: rand(rng, 0.2, 0.7), delay: rng() };
  }

  function buildSetPieces() {
    // --- laundry lines (two) ---
    const laundryLots = shuffle(rng, lots.filter(l => !l.storied)).slice(0, 2);
    for (const lot of laundryLots) {
      const c = Math.cos(lot.yaw), s = Math.sin(lot.yaw);
      const bx = lot.x - (lot.bd / 2 + 4) * s * -1, bz = lot.z - (lot.bd / 2 + 4) * c; // behind house
      const ax = lot.x + 3 * c - (lot.bd / 2 + 4) * s, az = lot.z - 3 * s - (lot.bd / 2 + 4) * c;
      cyl(OP, 0.05, 0.06, 2.1, 6, ax - 2.4 * c, 1.05, az + 2.4 * s, '#46403a');
      cyl(OP, 0.05, 0.06, 2.1, 6, ax + 2.4 * c, 1.05, az - 2.4 * s, '#46403a');
      wirePts.push(ax - 2.4 * c, 2.05, az + 2.4 * s, ax + 2.4 * c, 2.05, az - 2.4 * s);
      const cols = ['#d9d4c8', '#b8c7d6', '#e6cfc4', '#c8d3b9'];
      const cloths = [];
      for (let i = 0; i < 4; i++) {
        const px = ax + (i - 1.5) * 1.1 * c, pz = az - (i - 1.5) * 1.1 * s;
        const ch = rand(rng, 0.8, 1.3);
        const cg = new THREE.PlaneGeometry(0.8, ch);
        cg.translate(0, -ch / 2 - 0.02, 0);
        const cloth = new THREE.Mesh(cg,
          new THREE.MeshStandardMaterial({ color: cols[i % 4], roughness: 1, side: THREE.DoubleSide }));
        cloth.position.set(px, 2.03, pz);
        cloth.rotation.y = lot.yaw;
        cloth.castShadow = true;
        const rec = { mesh: cloth, baseY: 2.03, baseRX: 0, phase: rng() * TAU, boost: 0 };
        laundries.push(rec);
        cloths.push(rec);
      }
      const e = lineOf('laundry', { fam: lot.fam });
      const entry = reg.add({ x: ax, z: az, y: 1.7, r: 3, kind: 'laundry', label: e.label, line: e.line, lineLate: e.lineLate });
      entry.ack = () => { for (const cl of cloths) cl.boost = 3; };
    }

    // --- flamingos ---
    for (let k = 0; k < 2; k++) {
      const lot = pick(rng, lots);
      const sp = yardSpotFor(lot);
      if (!sp) continue;
      const grp = new THREE.Group();
      const pink = new THREE.MeshStandardMaterial({ color: 0xe88aa0, roughness: 0.8 });
      const bodyM = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), pink);
      bodyM.scale.set(1.1, 0.8, 1.5); bodyM.position.y = 0.55;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.4, 6), pink);
      neck.position.set(0, 0.85, 0.22); neck.rotation.x = 0.3;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), pink);
      head.position.set(0, 1.03, 0.3);
      const legM = new THREE.MeshStandardMaterial({ color: 0x333333 });
      const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 5), legM);
      l1.position.set(0.05, 0.27, 0);
      const l2 = l1.clone(); l2.position.x = -0.05;
      grp.add(bodyM, neck, head, l1, l2);
      grp.position.set(sp[0], 0, sp[1]);
      grp.rotation.y = rng() * TAU;
      const e = lineOf('flamingo', {});
      reg.add({ x: sp[0], z: sp[1], r: 2.2, kind: 'flamingo', label: e.label, line: e.line, lineLate: e.lineLate });
      loose.push({ mesh: grp, baseY: 0, spin: 0.15, delay: rng() });
    }

    // --- swing set on a lot ---
    {
      const lot = nearestLot(20, -30, l => !l.storied) || lots[3];
      const sp = yardSpotFor(lot, 3);
      if (sp) buildSwing(sp[0], sp[1], rng() * TAU, { street: lot.street });
    }

    // --- trampoline ---
    {
      const lot = nearestLot(-70, 40, () => true) || lots[5];
      const sp = yardSpotFor(lot, 3.2);
      if (sp) {
        for (let i = 0; i < 5; i++) {
          const th = i / 5 * TAU;
          cyl(OP, 0.04, 0.04, 0.8, 5, sp[0] + Math.cos(th) * 1.3, 0.4, sp[1] + Math.sin(th) * 1.3, '#3a4048');
        }
        const g = new THREE.TorusGeometry(1.5, 0.09, 8, 24);
        g.deleteAttribute('uv'); g.rotateX(-Math.PI / 2); paint(g, '#3a4a5a'); g.translate(sp[0], 0.82, sp[1]);
        push(OP, g);
        disc(OP, 1.42, sp[0], sp[1], 0.8, '#1d2430', 22);
        colliders.push({ type: 'c', x: sp[0], z: sp[1], r: 1.7 });
        dropShadow(sp[0], sp[1], 4.0);
        const e = lineOf('trampoline', {});
        reg.add({ x: sp[0], z: sp[1], r: 3, kind: 'trampoline', label: e.label, line: e.line, lineLate: e.lineLate });
      }
    }

    // --- casserole on a porch ---
    {
      const lot = lots.find(l => l.porch && !l.storied);
      if (lot) {
        box(OP, 0.42, 0.1, 0.3, lot.porch[0] + 0.9, lot.porch[1] + 0.08, lot.porch[2], '#c9cdd2', lot.yaw);
        box(OP, 0.38, 0.03, 0.26, lot.porch[0] + 0.9, lot.porch[1] + 0.15, lot.porch[2], '#e8ecf0', lot.yaw);
        const e = lineOf('casserole', {});
        reg.add({ x: lot.porch[0], z: lot.porch[2], r: 2.4, kind: 'casserole', label: e.label, line: e.line, lineLate: e.lineLate });
      }
    }

    // --- radio car + dance spot (near spawn) ---
    {
      const x = 2, z = 20 * Math.sin(2 / 62) - 4.4;
      buildCar(x, z, Math.PI / 2 - Math.atan2(20 * Math.cos(2 / 62) / 62, 1), '#8f9aa6', 'radio');
      radioPos = new THREE.Vector3(x, 1, z);
      peopleSpots.push({ type: 'dance', x: x + 2.2, y: 0, z: z + 2.6, yaw: 0.5, fam: 'Solano', street: 'Halcyon Drive' });
    }
    // --- wagon car + a few parked cars ---
    buildCar(-58, 20 * Math.sin(-58 / 62) + 4.4, -Math.PI / 2 - Math.atan2(20 * Math.cos(-58 / 62) / 62, 1), '#7a5a43', 'wagon');
    let carCount = 0;
    for (const st of [halcyon, sycamore]) {
      for (let i = 4; i < st.pts.length - 4; i += 7) {
        if (!chance(rng, 0.32) || carCount >= 9) continue;
        const p = st.pts[i], q = st.pts[i + 1];
        const dx = q[0] - p[0], dz = q[1] - p[1];
        const l = Math.hypot(dx, dz);
        const side = chance(rng, 0.5) ? 1 : -1;
        const cx = p[0] + (-dz / l) * 4.4 * side, cz = p[1] + (dx / l) * 4.4 * side;
        if (Math.hypot(cx - 2, cz - (20 * Math.sin(2 / 62) - 4.4)) < 9) continue;
        if ([crossing, alderJoin, fossJoin].some(c => Math.hypot(cx - c[0], cz - c[1]) < 12)) continue;
        buildCar(cx, cz, Math.atan2(dx, dz) + (side < 0 ? Math.PI : 0), pick(rng, CARCOL), carCount < 2 ? 'reg' : '');
        carCount++;
      }
    }

    // --- stop sign at the crossing ---
    {
      const sx = crossing[0] + 6.8, sz = crossing[1] + 6.8;
      cyl(OP, 0.05, 0.05, 2.6, 6, sx, 1.3, sz, '#5f6266');
      const g = new THREE.CylinderGeometry(0.44, 0.44, 0.05, 8);
      g.deleteAttribute('uv'); paint(g, '#a03028');
      g.rotateX(Math.PI / 2); g.rotateY(Math.PI / 4);
      g.translate(sx, 2.75, sz);
      push(OP, g);
      colliders.push({ type: 'c', x: sx, z: sz, r: 0.18 });
      const e = lineOf('stopsign', {});
      reg.add({ x: sx, z: sz, r: 2.6, kind: 'stopsign', label: e.label, line: e.line, lineLate: e.lineLate });
      const v = vistaEntry('fourcorners');
      reg.add({ x: crossing[0], z: crossing[1], r: 5, kind: 'vista', label: v.label, line: v.line });
    }

    // --- hydrant ---
    {
      const hx = -32, hz = 20 * Math.sin(-32 / 62) + 6.4;
      cyl(OP, 0.17, 0.2, 0.6, 8, hx, 0.3, hz, '#b5483a');
      sph(OP, 0.14, 8, hx, 0.66, hz, '#b5483a');
      colliders.push({ type: 'c', x: hx, z: hz, r: 0.3 });
      dropShadow(hx, hz, 0.95);
      const e = lineOf('hydrant', { street: 'Halcyon Drive' });
      reg.add({ x: hx, z: hz, r: 2.2, kind: 'hydrant', label: e.label, line: e.line, lineLate: e.lineLate });
    }

    // --- chalk circle in the cul-de-sac ---
    {
      const g = new THREE.RingGeometry(1.05, 1.2, 40);
      g.rotateX(-Math.PI / 2);
      chalkMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xe8e4d8, transparent: true, opacity: 0.55 }));
      chalkMesh.position.set(bulb[0], 0.07, bulb[1]);
      const v = vistaEntry('chalk');
      reg.add({ x: bulb[0], z: bulb[1], r: 2.6, kind: 'vista', label: v.label, line: v.line });
    }

    // --- specials staged on suitable lots ---
    const gardenReg = reg.list.find(e => e.kind === 'garden');
    if (gardenReg && gardenReg.lot) {
      gardenReg.lot.fam = 'Okafor';
      gardenReg.label = 'the Okafors’ garden';
      peopleSpots.push({ type: 'garden', x: gardenReg.x + 1.6, y: 0, z: gardenReg.z + 0.5, yaw: rng() * TAU, fam: 'Okafor', street: 'Halcyon Drive' });
    }
    // mower — half-mowed lawn stripes
    {
      const lot = nearestLot(-70, -25, l => !l.storied) || lots[8];
      lot.fam = 'Delgado';
      const c = Math.cos(lot.yaw), s = Math.sin(lot.yaw);
      for (let i = 0; i < 4; i++) {
        const lx = -lot.bw / 2 - 4 + i * 1.6;
        const x = lot.x + lx * c - (lot.bd / 2 + 4) * s, z = lot.z - lx * s - (lot.bd / 2 + 4) * c;
        box(OP, 1.5, 0.02, 7, x, 0.028, z, i % 2 ? '#75885c' : '#697c50', lot.yaw, 0.02);
      }
      const mx = lot.x + (-lot.bw / 2 - 1) * c - (lot.bd / 2 + 4) * s, mz = lot.z - (-lot.bw / 2 - 1) * s - (lot.bd / 2 + 4) * c;
      box(OP, 0.5, 0.3, 0.7, mx, 0.2, mz, '#a03028');
      cyl(OP, 0.02, 0.02, 0.9, 5, mx - 0.3 * c, 0.6, mz + 0.3 * s, '#333333', 0, 0.6);
      peopleSpots.push({ type: 'mower', x: mx + 1, y: 0, z: mz + 1, yaw: lot.yaw + 2, fam: 'Delgado', street: lot.street });
    }
    // watering bea
    {
      const lot = nearestLot(30, 30, l => !l.storied && l.fam !== 'Delgado') || lots[10];
      lot.fam = 'Marsh';
      const sp = yardSpotFor(lot) || [lot.x + 6, lot.z + 6];
      peopleSpots.push({ type: 'water', x: sp[0], y: 0, z: sp[1], yaw: rng() * TAU, fam: 'Marsh', street: lot.street });
    }
    // grill + coach
    {
      const lot = nearestLot(-10, -40, l => !l.storied) || lots[12];
      lot.fam = 'Andrews';
      const sp = yardSpotFor(lot, 2.5) || [lot.x + 5, lot.z - 6];
      box(OP, 0.9, 0.1, 0.5, sp[0], 0.78, sp[1], '#222528');
      cyl(OP, 0.04, 0.04, 0.75, 5, sp[0] - 0.3, 0.38, sp[1] + 0.15, '#3a3d42');
      cyl(OP, 0.04, 0.04, 0.75, 5, sp[0] + 0.3, 0.38, sp[1] - 0.15, '#3a3d42');
      sph(OP, 0.42, 10, sp[0], 0.95, sp[1], '#28425c', 1, 0.55, 1);
      smokes.push({ x: sp[0], y: 1.15, z: sp[1], h: 7, rate: 1.2, size: 0.26, col: '#a8adb2' });
      dropShadow(sp[0], sp[1], 1.8);
      grillPosOut = new THREE.Vector3(sp[0], 1, sp[1]);
      const e = lineOf('grill', {});
      reg.add({ x: sp[0], z: sp[1], r: 2.8, kind: 'grill', label: e.label, line: e.line, lineLate: e.lineLate });
      peopleSpots.push({ type: 'grill', x: sp[0] + 0.9, y: 0, z: sp[1] + 0.4, yaw: Math.atan2(-0.9, -0.4), fam: 'Andrews', street: lot.street });
    }
    // telescope + ito — a tripod whose legs actually meet, and a capped tube
    {
      const lot = nearestLot(80, 20, l => !l.storied) || lots[14];
      lot.fam = 'Ito';
      const sp = yardSpotFor(lot) || [lot.x + 5, lot.z + 5];
      const ax = sp[0], az = sp[1], ay = 1.1;
      for (let i = 0; i < 3; i++) {
        const th = i / 3 * TAU + 0.5;
        strut(ax + Math.cos(th) * 0.52, 0, az + Math.sin(th) * 0.52, ax, ay, az, 0.022, '#3a3d42');
      }
      box(OP, 0.16, 0.1, 0.16, ax, ay + 0.04, az, '#2e3136');
      const dirAz = 22 * Math.PI / 180, elT = 0.62;
      const tx = Math.cos(dirAz) * Math.cos(elT), ty = Math.sin(elT), tz = Math.sin(dirAz) * Math.cos(elT);
      const cy = ay + 0.13;
      strut(ax - tx * 0.34, cy - ty * 0.34, az - tz * 0.34, ax + tx * 0.5, cy + ty * 0.5, az + tz * 0.5, 0.075, '#d8d5cc');
      // the cap stays on
      strut(ax + tx * 0.5, cy + ty * 0.5, az + tz * 0.5, ax + tx * 0.545, cy + ty * 0.545, az + tz * 0.545, 0.088, '#26292e');
      // eyepiece
      strut(ax - tx * 0.34, cy - ty * 0.34, az - tz * 0.34, ax - tx * 0.42, cy - ty * 0.42 - 0.05, az - tz * 0.42, 0.032, '#26292e');
      dropShadow(ax, az, 1.3);
      peopleSpots.push({ type: 'telescope', x: sp[0] + 1, y: 0, z: sp[1] - 0.5, yaw: 2.6, fam: 'Ito', street: lot.street });
    }
    // pastor kim's chairs
    {
      const cx0 = -52, cz0 = 22;
      for (let i = 0; i < 8; i++) {
        const row = Math.floor(i / 4), col = i % 4;
        const x = cx0 + col * 1.1 - 1.6 + row * 0.3, z = cz0 + row * 1.2 + (col % 2) * 0.15;
        box(OP, 0.48, 0.05, 0.45, x, 0.45, z, '#4a4f5a', 0.4);
        box(OP, 0.48, 0.5, 0.05, x - 0.16, 0.72, z - 0.16, '#4a4f5a', 0.4);
        for (const [ox, oz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]])
          cyl(OP, 0.015, 0.015, 0.45, 4, x + ox, 0.22, z + oz, '#3a3d42');
      }
      dropShadow(cx0 - 0.3, cz0 + 0.6, 6.6, 4.4, 0.4);
      const e = lineOf('chairs', {});
      reg.add({ x: cx0, z: cz0, r: 3.6, kind: 'chairs', label: e.label, line: e.line, lineLate: e.lineLate });
      peopleSpots.push({ type: 'chairs', x: cx0 - 2.2, y: 0, z: cz0 - 1.4, yaw: 0.4, fam: 'Kim', street: 'Sycamore Street' });
      for (let i = 0; i < 3; i++) peopleSpots.push({ type: 'seated', x: cx0 + (i - 1) * 1.15, y: 0.5, z: cz0 + (i % 2) * 1.2, yaw: 0.4, fam: 'Kim', street: 'Sycamore Street' });
    }
    // roof couple — pick a one-floor house near center with gable
    {
      const lot = nearestLot(10, 20, l => l.floors === 1) || lots[0];
      lot.fam = 'Harmon';
      peopleSpots.push({ type: 'roof', x: lot.x, y: lot.roofY + 0.7, z: lot.z, yaw: 0.35, fam: 'Harmon', street: lot.street });
      peopleSpots.push({ type: 'roofB', x: lot.x + 0.9, y: lot.roofY + 0.7, z: lot.z + 0.2, yaw: 0.3, fam: 'Harmon', street: lot.street });
    }
    // sunflowers, keeping the sun's hours
    {
      const lot = nearestLot(34, -28, l => !l.storied);
      if (lot) {
        const c = Math.cos(lot.yaw), sn = Math.sin(lot.yaw);
        const petalM = new THREE.MeshStandardMaterial({ color: 0xe8c23a, roughness: 0.9, side: THREE.DoubleSide });
        const faceM = new THREE.MeshStandardMaterial({ color: 0x5f4020, roughness: 1, side: THREE.DoubleSide });
        let fx = 0, fz = 0;
        for (let i = 0; i < 6; i++) {
          const lx = (i - 2.5) * 0.8 + rand(rng, -0.1, 0.1);
          const x = lot.x + lx * c + (lot.bd / 2 + 5.6) * sn;
          const z = lot.z - lx * sn + (lot.bd / 2 + 5.6) * c;
          const hh = rand(rng, 1.25, 1.65);
          cyl(OP, 0.022, 0.03, hh, 5, x, hh / 2, z, '#4f6a3a');
          box(OP, 0.16, 0.02, 0.07, x + 0.08, hh * 0.55, z, '#557242', rng() * TAU);
          const head = new THREE.Group();
          const face = new THREE.Mesh(new THREE.CircleGeometry(0.095, 10), faceM);
          head.add(face);
          for (let p = 0; p < 12; p++) {
            const petal = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.17), petalM);
            const a = (p / 12) * TAU;
            petal.position.set(Math.cos(a) * 0.15, Math.sin(a) * 0.15, -0.004);
            petal.rotation.z = a + Math.PI / 2;
            head.add(petal);
          }
          head.position.set(x, hh + 0.04, z);
          scene.add(head);
          sunHeads.push(head);
          if (i === 2) { fx = x; fz = z; }
        }
        dropShadow(fx, fz, 4.6, 1.4, lot.yaw);
        const e = lineOf('sunflowers', { fam: lot.fam });
        reg.add({ x: fx, z: fz, y: 1.4, r: 3.2, kind: 'sunflowers', label: e.label, line: e.line, lineLate: e.lineLate });
      }
    }

    // wagon (loose toy)
    {
      const lot = nearestLot(-20, 14, () => true);
      const sp = lot ? yardSpotFor(lot) : null;
      if (sp) {
        const grp = new THREE.Group();
        const bodyM = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.4), new THREE.MeshStandardMaterial({ color: 0xa03028, roughness: 0.6 }));
        bodyM.position.y = 0.24;
        grp.add(bodyM);
        const wl = new THREE.MeshStandardMaterial({ color: 0x1c1e22 });
        for (const [ox, oz] of [[-0.25, -0.16], [0.25, -0.16], [-0.25, 0.16], [0.25, 0.16]]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 8), wl);
          w.rotation.x = Math.PI / 2;
          w.position.set(ox, 0.09, oz);
          grp.add(w);
        }
        grp.position.set(sp[0], 0, sp[1]);
        grp.rotation.y = rng() * TAU;
        loose.push({ mesh: grp, baseY: 0, spin: 0.2, delay: rng() });
      }
    }
  }

  function yardSpotFor(lot, minR = 1.6) {
    for (let t = 0; t < 10; t++) {
      const lx = rand(rng, -lot.bw / 2 - 4, lot.bw / 2 + 4);
      const lz = chance(rng, 0.65) ? rand(rng, lot.bd / 2 + 1.6, lot.bd / 2 + 6) : rand(rng, -lot.bd / 2 - 5, -lot.bd / 2 - 1.6);
      const c = Math.cos(lot.yaw), s = Math.sin(lot.yaw);
      const x = lot.x + lx * c + lz * s, z = lot.z - lx * s + lz * c;
      if (distToStreet(x, z) < 6.6) continue;
      return [x, z];
    }
    return null;
  }

  function buildSwing(x, z, ry, ctx) {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const side of [-1.4, 1.4]) {
      cyl(OP, 0.05, 0.06, 2.3, 6, x + side * c - 0.5 * s, 1.12, z - side * s - 0.5 * c, '#7a4f38', 0.28);
      cyl(OP, 0.05, 0.06, 2.3, 6, x + side * c + 0.5 * s, 1.12, z - side * s + 0.5 * c, '#7a4f38', -0.28);
    }
    cyl(OP, 0.04, 0.04, 3.1, 6, x, 2.16, z, '#7a4f38', 0, Math.PI / 2, ry);
    dropShadow(x, z, 4.0, 2.2, ry);
    const localSeats = [];
    for (const off of [-0.6, 0.6]) {
      const grp = new THREE.Group();
      const rope1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.55, 4), new THREE.MeshStandardMaterial({ color: 0x8a8478 }));
      rope1.position.set(-0.22, -0.78, 0);
      const rope2 = rope1.clone(); rope2.position.x = 0.22;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.24), new THREE.MeshStandardMaterial({ color: 0x6b4a32 }));
      seat.position.y = -1.55;
      grp.add(rope1, rope2, seat);
      grp.position.set(x + off * c, 2.14, z - off * s);
      grp.rotation.y = ry;
      const rec = { mesh: grp, baseY: 2.14, phase: rng() * TAU, boost: 0 };
      swingSeats.push(rec);
      localSeats.push(rec);
    }
    colliders.push({ type: 'c', x, z, r: 1.6 });
    const e = lineOf('swing', ctx);
    const entry = reg.add({ x, z, r: 3, kind: 'swing', label: e.label, line: e.line, lineLate: e.lineLate });
    entry.ack = () => { for (const s2 of localSeats) s2.boost = 3; };
  }

  function buildCar(x, z, yaw, col, special) {
    dropShadow(x, z, 2.6, 5.0, yaw);
    box(OP, 1.78, 0.52, 4.15, x, 0.56, z, col, yaw, 0.03);
    box(OP, 1.62, 0.5, 2.1, x, 1.06, z, '#252b34', yaw, 0.02);
    if (special === 'wagon') box(OP, 1.82, 0.2, 3.2, x, 0.62, z, '#caa27a', yaw, 0.02);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [ox, oz] of [[-0.8, -1.35], [0.8, -1.35], [-0.8, 1.35], [0.8, 1.35]]) {
      const wx = x + ox * c + oz * s, wz = z - ox * s + oz * c;
      cyl(OP, 0.3, 0.3, 0.22, 9, wx, 0.3, wz, '#16181c', 0, Math.PI / 2, yaw);
    }
    if (special === 'radio') {
      box(OP, 0.06, 0.5, 1.0, x + 1.0 * c + 0.4 * s, 0.78, z - 1.0 * s + 0.4 * c, col, yaw + 0.9);
      const g = new THREE.BoxGeometry(0.5, 0.2, 0.9);
      g.deleteAttribute('uv');
      g.rotateY(yaw);
      g.translate(x, 0.95, z);
      push(EMG, g);
    }
    colliders.push({ type: 'b', x, z, hw: 1.1, hd: 2.2, yaw });
    if (special === 'radio' || special === 'wagon' || special === 'reg') {
      const e = lineOf(special === 'radio' ? 'radiocar' : special === 'wagon' ? 'wagoncar' : 'car', { street: 'Halcyon Drive' });
      reg.add({ x, z, r: 3, kind: 'car', label: e.label, line: e.line, lineLate: e.lineLate });
    }
  }

  function buildLampsAndPoles() {
    let lampIdx = 0, lampReg = 0;
    for (const st of [halcyon, sycamore, alder, foss]) {
      let acc = 12;
      for (let i = 0; i < st.pts.length - 1; i++) {
        const p = st.pts[i], q = st.pts[i + 1];
        const dx = q[0] - p[0], dz = q[1] - p[1];
        const l = Math.hypot(dx, dz);
        acc += l;
        if (acc < 27) continue;
        acc = 0;
        const side = (lampIdx++ % 2) ? 1 : -1;
        const nx0 = -dz / l * side, nz0 = dx / l * side;
        const x = p[0] + nx0 * 6.1, z = p[1] + nz0 * 6.1;
        if ([crossing, alderJoin, fossJoin, bulb].some(cc => Math.hypot(x - cc[0], z - cc[1]) < 10)) continue;
        cyl(OP, 0.07, 0.09, 4.7, 7, x, 2.35, z, '#2c2f34');
        const armX = x - nx0 * 1.1, armZ = z - nz0 * 1.1;
        box(OP, Math.abs(nx0) > 0.5 ? 1.3 : 0.1, 0.08, Math.abs(nz0) > 0.5 ? 1.3 : 0.1, (x + armX) / 2, 4.66, (z + armZ) / 2, '#2c2f34');
        const g = new THREE.SphereGeometry(0.17, 8, 6);
        g.deleteAttribute('uv');
        g.translate(armX, 4.58, armZ);
        push(EMG, g);
        poolInst.push({ x: armX, z: armZ, s: 1 });
        conePos.push([armX, armZ]);
        colliders.push({ type: 'c', x, z, r: 0.2 });
        if (Math.hypot(x - (-26), z - 4) < 9 && lampReg === 0) {
          lampReg++;
          const e = lineOf('lamp212', {});
          reg.add({ x: armX, z: armZ, y: 4.2, r: 3, kind: 'lamp', label: e.label, line: e.line, lineLate: e.lineLate });
        } else if (lampReg === 1 && chance(rng, 0.12)) {
          lampReg++;
          const e = lineOf('lamp', { street: st.name });
          reg.add({ x: armX, z: armZ, y: 4.2, r: 3, kind: 'lamp', label: e.label, line: e.line, lineLate: e.lineLate });
        }
      }
    }
    // telephone poles along halcyon south side
    let prevTop = null, poleReg = 0;
    for (let x = -160; x <= 160; x += 34) {
      const z = 20 * Math.sin(x / 62) - 7.4;
      // dark, or the dusk mid-tones stripe the shaft into a barcode of plates
      cyl(OP, 0.09, 0.11, 7.4, 6, x, 3.7, z, '#312a21');
      box(OP, 1.6, 0.09, 0.09, x, 6.9, z, '#312a21');
      colliders.push({ type: 'c', x, z, r: 0.22 });
      const tops = [
        new THREE.Vector3(x - 0.7, 6.92, z), new THREE.Vector3(x + 0.7, 6.92, z),
        new THREE.Vector3(x - 0.35, 7.25, z), new THREE.Vector3(x + 0.35, 7.25, z)
      ];
      if (prevTop) {
        for (let w = 0; w < 4; w++) {
          const a = prevTop[w], b = tops[w];
          const segs = 9;
          for (let sgi = 0; sgi < segs; sgi++) {
            const t0 = sgi / segs, t1 = (sgi + 1) / segs;
            const sag = t => Math.sin(t * Math.PI) * -0.85;
            wirePts.push(
              a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0 + sag(t0), a.z + (b.z - a.z) * t0,
              a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1 + sag(t1), a.z + (b.z - a.z) * t1
            );
          }
          if (w === 3) wireCurves.push({ a: a.clone(), b: b.clone() });
        }
        if (poleReg === 0 && x > -30 && x < 30) {
          poleReg++;
          const e = lineOf('pole', {});
          reg.add({ x, z, y: 6.2, r: 3.6, kind: 'pole', label: e.label, line: e.line, lineLate: e.lineLate });
        }
      }
      prevTop = tops;
    }
  }

  function buildPark() {
    // big oak
    const ox = -26, oz = 3;
    dropShadow(ox, oz, 9.5, 9.5, 0);
    cyl(OP, 0.42, 0.58, 5.4, 9, ox, 2.7, oz, '#54432f');
    for (let i = 0; i < 5; i++) {
      canopyInst.push({ x: ox + rand(rng, -2.6, 2.6), y: 5.4 + rand(rng, 0.4, 2.6), z: oz + rand(rng, -2.6, 2.6), s: rand(rng, 2.6, 4.2), col: pick(rng, ['#6d7f57', '#7a8a5d']) });
    }
    colliders.push({ type: 'c', x: ox, z: oz, r: 0.75 });
    {
      const e = lineOf('oak', {});
      reg.add({ x: ox, z: oz, y: 3.2, r: 4.2, kind: 'oak', label: e.label, line: e.line, lineLate: e.lineLate });
    }
    // benches
    for (const [bx, bz, by] of [[-19, 8, 0.6], [-33, 9, -0.6]]) {
      box(OP, 1.7, 0.07, 0.5, bx, 0.48, bz, '#6b4f38', by);
      box(OP, 1.7, 0.5, 0.07, bx - Math.sin(by) * 0.25, 0.75, bz - Math.cos(by) * 0.25, '#6b4f38', by);
      for (const o of [-0.7, 0.7]) box(OP, 0.06, 0.48, 0.4, bx + Math.cos(by) * o, 0.24, bz - Math.sin(by) * o, '#3a3d42', by);
      colliders.push({ type: 'c', x: bx, z: bz, r: 0.8 });
    }
    {
      const e = lineOf('bench', {});
      reg.add({ x: -19, z: 8, r: 2.6, kind: 'bench', label: e.label, line: e.line, lineLate: e.lineLate });
      const v = vistaEntry('parkview');
      reg.add({ x: -25, z: 10, r: 4, kind: 'vista', label: v.label, line: v.line });
    }
    // sandbox
    {
      const sx = -16, sz = -2;
      for (const [w, d, oxx, ozz] of [[2.2, 0.16, 0, -1.05], [2.2, 0.16, 0, 1.05], [0.16, 2.1, -1.05, 0], [0.16, 2.1, 1.05, 0]])
        box(OP, w, 0.24, d, sx + oxx, 0.12, sz + ozz, '#8a6f52');
      disc(OP, 1.0, sx, sz, 0.1, '#cfc0a0', 14);
      box(OP, 0.3, 0.16, 0.2, sx + 0.3, 0.2, sz - 0.2, '#b8863b');
      const e = lineOf('sandbox', {});
      reg.add({ x: sx, z: sz, r: 2.4, kind: 'sandbox', label: e.label, line: e.line, lineLate: e.lineLate });
    }
    buildSwing(-21, -5, 0.5, { street: 'the park' });
    peopleSpots.push({ type: 'park', x: -17, y: 0, z: 5, yaw: 0.8, fam: 'Park', street: 'the park' });
    fireflyZones.push([-24, 5]);
    // the kite that has been in the oak since March
    {
      kiteGroup = new THREE.Group();
      const kiteM = new THREE.MeshStandardMaterial({ color: 0xb5382e, roughness: 0.85, side: THREE.DoubleSide });
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.72), kiteM);
      sail.rotation.z = Math.PI / 4;
      kiteGroup.add(sail);
      const sparM = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 1 });
      const spar1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.015, 0.015), sparM);
      const spar2 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.75, 0.015), sparM);
      kiteGroup.add(spar1, spar2);
      for (let b = 0; b < 3; b++) {
        const bow = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), kiteM);
        bow.position.set(0.12 + b * 0.1, -0.5 - b * 0.22, 0.02);
        bow.rotation.z = rand(rng, -0.6, 0.6);
        kiteGroup.add(bow);
      }
      kiteGroup.position.set(-23.4, 7.1, 4.4);
      kiteGroup.rotation.set(0.25, 0.7, 0.12);
      scene.add(kiteGroup);
      const e = lineOf('kite', {});
      reg.add({ x: -23.4, z: 4.4, y: 7.0, r: 4.4, kind: 'kite', label: e.label, line: e.line, lineLate: e.lineLate });
    }
    // water tower on the far hill
    {
      const tx = -238, tz = 158, base = heightAt(tx, tz);
      const grp = new THREE.Group();
      const legM = new THREE.MeshStandardMaterial({ color: 0x6a6f76, roughness: 0.85 });
      for (let i = 0; i < 4; i++) {
        const th = i / 4 * TAU + 0.4;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 27, 6), legM);
        leg.position.set(tx + Math.cos(th) * 6, base + 13.5, tz + Math.sin(th) * 6);
        leg.rotation.set(Math.sin(th) * 0.12, 0, -Math.cos(th) * 0.12);
        grp.add(leg);
      }
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 8.5, 8, 18), legM);
      tank.position.set(tx, base + 30, tz);
      grp.add(tank);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(9.8, 3.4, 18), new THREE.MeshStandardMaterial({ color: 0x555a62, roughness: 0.85 }));
      roof.position.set(tx, base + 35.7, tz);
      grp.add(roof);
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 64;
      const g2 = cv.getContext('2d');
      g2.fillStyle = '#7d838c'; g2.fillRect(0, 0, 512, 64);
      g2.fillStyle = '#e8e4da'; g2.font = 'bold 44px Georgia';
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.fillText('F A I R H I L L', 256, 34);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(9.55, 9.55, 2.6, 24, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
      band.position.set(tx, base + 30.5, tz);
      band.rotation.y = 2.1;
      grp.add(band);
      towerMesh = grp;
    }
  }

  function heightAt(x, z) {
    const r = Math.hypot(x, z);
    if (r < 235) return 0;
    let h = smooth(235, 470, r) * (12 + 40 * fbm2(x * 0.004 + 9, z * 0.004 + 3));
    h += smooth(430, 820, r) * 46 * (0.4 + fbm2(x * 0.0018, z * 0.0018));
    return h;
  }

  function buildTerrain() {
    // ground disc
    {
      const g = new THREE.CircleGeometry(860, 52);
      g.deleteAttribute('uv');
      g.rotateX(-Math.PI / 2);
      const pos = g.attributes.position;
      const col = new Float32Array(pos.count * 3);
      const cA = new THREE.Color('#83905f'), cB = new THREE.Color('#98a26b'), cC = new THREE.Color('#5a684e');
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        const n = fbm2(x * 0.02, z * 0.02);
        _c.copy(cA).lerp(cB, n);
        const far = smooth(150, 260, Math.hypot(x, z));
        _c.lerp(cC, far * 0.7);
        col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
      m.receiveShadow = true;
      m.position.y = 0;
      scene.add(m);
    }
    // hills
    {
      const g = new THREE.PlaneGeometry(1700, 1700, 84, 84);
      g.deleteAttribute('uv');
      g.rotateX(-Math.PI / 2);
      const pos = g.attributes.position;
      const col = new Float32Array(pos.count * 3);
      const cLow = new THREE.Color('#5a6a50'), cHigh = new THREE.Color('#48536e');
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        const h = heightAt(x, z);
        pos.setY(i, h - 0.5);
        _c.copy(cLow).lerp(cHigh, clamp(h / 55, 0, 1));
        col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
      scene.add(m);
    }
    // the paper-cut meadow ringing the town
    {
      const rows = [[156, 0.85, '#c9b47c'], [172, 1.15, '#c2ad74'], [192, 1.5, '#b8a26a']];
      for (const [rr, hh, hex] of rows) {
        const segs = Math.floor((Math.PI * 2 * rr) / 11);
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * TAU + rand(rng, -0.01, 0.01);
          const cx = Math.cos(a0) * (rr + rand(rng, -4, 4));
          const cz = Math.sin(a0) * (rr + rand(rng, -4, 4));
          grassStrip(cx, cz, a0 + Math.PI / 2 + rand(rng, -0.15, 0.15), rand(rng, 9, 13), hh * rand(rng, 0.8, 1.25), hex);
        }
      }
      for (let i = 0; i < 26; i++) {
        const th = rng() * TAU, rr = rand(rng, 200, 236);
        grassStrip(Math.cos(th) * rr, Math.sin(th) * rr, rng() * TAU, rand(rng, 2.5, 4.5), rand(rng, 1.0, 1.6), '#c2ad74');
      }
    }
    // far farms on the hills, for the horizon to mean something
    for (const [th, r0] of [[0.9, 345], [2.6, 385], [4.6, 335]]) {
      const bx = Math.cos(th) * r0, bz = Math.sin(th) * r0;
      const h = heightAt(bx, bz);
      if (h < 1) continue;
      box(OP, 9, 5, 14, bx, h + 2.4, bz, '#6a3f38', th, 0.05);
      prism(OP, 15, 3.4, 9.6, bx, h + 4.9, bz, '#4a3a36', th + Math.PI / 2);
      cyl(OP, 2.3, 2.3, 9.5, 10, bx + Math.cos(th + 1) * 9.5, h + 4.7, bz + Math.sin(th + 1) * 9.5, '#8a8f96');
      cyl(OP, 0.15, 2.35, 2.6, 10, bx + Math.cos(th + 1) * 9.5, h + 10.7, bz + Math.sin(th + 1) * 9.5, '#555a62');
    }
    // far pines
    {
      const pg = new THREE.ConeGeometry(1.1, 3.8, 6);
      pg.deleteAttribute('uv');
      pg.translate(0, 1.9, 0);
      const pm = new THREE.MeshStandardMaterial({ color: 0x2e3b30, roughness: 1 });
      const N = 520;
      const mesh = new THREE.InstancedMesh(pg, pm, N);
      const dummy = new THREE.Object3D();
      let placed = 0, guard = 0;
      while (placed < N && guard++ < N * 10) {
        const th = rng() * TAU, r = rand(rng, 250, 640);
        const x = Math.cos(th) * r, z = Math.sin(th) * r;
        const h = heightAt(x, z);
        if (h < 3) continue;
        dummy.position.set(x, h - 0.6, z);
        dummy.scale.setScalar(rand(rng, 1.2, 2.6));
        dummy.rotation.y = rng() * TAU;
        dummy.updateMatrix();
        mesh.setMatrixAt(placed++, dummy.matrix);
      }
      mesh.count = placed;
      scene.add(mesh);
    }
  }

  // paper-cut grass: a serrated strip, like scissors took it out of card
  function grassStrip(cx, cz, ang, len, h, hex) {
    const dir = [Math.cos(ang), Math.sin(ang)];
    const teeth = Math.max(3, Math.floor(len / 0.6));
    const bh = h * 0.45;
    const pos = [];
    for (let i = 0; i < teeth; i++) {
      const t0 = (i / teeth - 0.5) * len, t1 = ((i + 1) / teeth - 0.5) * len;
      const tm = (t0 + t1) / 2;
      const x0 = cx + dir[0] * t0, z0 = cz + dir[1] * t0;
      const x1 = cx + dir[0] * t1, z1 = cz + dir[1] * t1;
      const xm = cx + dir[0] * tm, zm = cz + dir[1] * tm;
      const hp = h * rand(rng, 0.75, 1.3);
      pos.push(x0, 0, z0, x1, 0, z1, x1, bh, z1);
      pos.push(x0, 0, z0, x1, bh, z1, x0, bh, z0);
      pos.push(x0, bh, z0, x1, bh, z1, xm, hp, zm);
    }
    // both windings, so the band reads from either side
    const nTri = pos.length / 9;
    const all = pos.slice();
    for (let i = 0; i < nTri; i++) {
      const o = i * 9;
      all.push(pos[o], pos[o + 1], pos[o + 2], pos[o + 6], pos[o + 7], pos[o + 8], pos[o + 3], pos[o + 4], pos[o + 5]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(all), 3));
    g.computeVertexNormals();
    paint(g, hex, 0.08);
    push(OP, g);
  }

  function makeSprinkler(s) {
    const N = 70;
    const pos = new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xcfe4ef, size: 0.13, transparent: true, opacity: 0.6, depthWrite: false });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    const phase = new Float32Array(N), ph2 = new Float32Array(N);
    for (let i = 0; i < N; i++) { phase[i] = rng(); ph2[i] = rng() * TAU; }
    return {
      pts,
      update(dt, time, d) {
        s.boost = Math.max(0, (s.boost || 0) - dt);
        const eff = Math.min(1, d.grace + s.boost / 3.2);
        const g = 4.6 * (1 - eff * 0.9);
        for (let i = 0; i < N; i++) {
          const lt = (time * 0.9 + phase[i]) % 1;
          const az = Math.sin(time * 0.5 + ph2[i]) * 1.1 + ph2[i];
          const R = 2.6 * lt;
          pos[i * 3] = s.x + Math.cos(az) * R;
          pos[i * 3 + 1] = 0.15 + 2.1 * lt - g * lt * lt + eff * lt * 2.2;
          pos[i * 3 + 2] = s.z + Math.sin(az) * R;
        }
        geo.attributes.position.needsUpdate = true;
      }
    };
  }

  function makeSmoke(s) {
    // flat cartoon puffs: solid circles that rise and grow, the way smoke
    // is drawn, not the way it is
    const group = new THREE.Group();
    const tex = (() => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 64;
      const g = cv.getContext('2d');
      g.fillStyle = s.col;
      g.beginPath();
      g.arc(32, 32, 26, 0, Math.PI * 2);
      g.fill();
      return new THREE.CanvasTexture(cv);
    })();
    const puffs = [];
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
      group.add(sp);
      puffs.push({ sp, ph: i / 5 });
    }
    return {
      pts: group,
      update(dt, time, d) {
        const lean = 0.45 * (1 - smooth(0.6, 0.8, d.frac));
        for (const p of puffs) {
          const lt = (time * 0.07 * s.rate + p.ph) % 1;
          p.sp.position.set(
            s.x + Math.sin(lt * 6 + p.ph * 40) * 0.14 * lt + lean * lt * s.h * 0.4,
            s.y + lt * s.h,
            s.z
          );
          const sc = s.size * 2.4 * (0.7 + lt * 2.4);
          p.sp.scale.set(sc, sc, 1);
          p.sp.material.opacity = (lt < 0.07 ? lt / 0.07 : 1.0 - lt) * 0.8;
        }
      }
    };
  }
}
