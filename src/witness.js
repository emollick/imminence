// witness.js — the one verb. Hold E to see a thing before it is gathered.
// Seeing is a dialogue now: the thing acknowledges you, and late in the
// evening the same things have stranger facts to report.
import * as THREE from 'three';
import { clamp } from './util.js';

export class Registry {
  constructor() { this.list = []; }
  add(e) {
    e.id = this.list.length;
    e.seen = false;
    if (e.y === undefined) e.y = 1.1;
    this.list.push(e);
    return e;
  }
}

const HOLD_TIME = 0.7;
const LATE = 0.52; // evening fraction where the late lines take over

export class WitnessSystem {
  // hooks: { bell(i)->freq, traveler(vec3), line(label,line), tally(n), progress(t,label,seen), ack(entry) }
  constructor(registry, hooks) {
    this.reg = registry;
    this.hooks = hooks;
    this.litany = [];
    this.hold = 0;
    this.frac = 0;
    this.target = null;
    this._p = new THREE.Vector3();
    this._to = new THREE.Vector3();
    this._dir = new THREE.Vector3();
  }

  entryPos(e, out) {
    if (e.obj) out.set(e.obj.position.x, e.obj.position.y + e.y, e.obj.position.z);
    else out.set(e.x, e.y, e.z !== undefined ? e.z : 0);
    return out;
  }

  update(dt, camera, holding, frac) {
    this.frac = frac;
    camera.getWorldDirection(this._dir);
    const camPos = camera.getWorldPosition(this._p.set(0, 0, 0));
    let best = null, bestScore = 0;
    for (const e of this.reg.list) {
      const px = e.obj ? e.obj.position.x : e.x;
      const pz = e.obj ? e.obj.position.z : e.z;
      const py = (e.obj ? e.obj.position.y : 0) + e.y;
      const dx = px - camPos.x, dy = py - camPos.y, dz = pz - camPos.z;
      const dist = Math.hypot(dx, dy, dz);
      const reach = Math.max(e.r, 2.2) + 1.6;
      if (dist > reach) continue;
      const inv = 1 / (dist || 1);
      const dot = (dx * this._dir.x + dy * this._dir.y + dz * this._dir.z) * inv;
      const need = dist < 1.6 ? 0.35 : 0.78;
      if (dot < need) continue;
      const score = dot * 1.4 - dist * 0.08 + (e.seen ? -0.35 : 0);
      if (score > bestScore) { bestScore = score; best = e; }
    }
    if (best !== this.target) { this.target = best; this.hold = 0; }

    if (this.target && !this.target.seen && holding) {
      this.hold += dt / HOLD_TIME;
      if (this.hold >= 1) this.complete(this.target);
    } else {
      this.hold = Math.max(0, this.hold - dt * 2.6);
    }
    this.hooks.progress(this.target ? clamp(this.hold, 0, 1) : null, this.target ? this.target.label : '', this.target ? this.target.seen : false);
  }

  complete(e) {
    if (e.seen) return;
    e.seen = true;
    this.hold = 0;
    this.litany.push(e);
    const i = this.litany.length - 1;
    e.note = this.hooks.bell(i);
    this.entryPos(e, this._to);
    this.hooks.traveler(this._to.clone());
    const text = (this.frac >= LATE && e.lineLate) ? e.lineLate : e.line;
    e.saidLine = text;
    this.hooks.line(e.label, text);
    this.hooks.tally(this.litany.length);
    if (e.onSeen) e.onSeen();
    if (this.hooks.ack) this.hooks.ack(e);
  }

  // for the debug harness: witness the n nearest unseen things
  witnessNearest(n, camPos) {
    const sorted = this.reg.list.filter(e => !e.seen)
      .map(e => ({ e, d: Math.hypot((e.obj ? e.obj.position.x : e.x) - camPos.x, (e.obj ? e.obj.position.z : e.z) - camPos.z) }))
      .sort((a, b) => a.d - b.d);
    for (let i = 0; i < Math.min(n, sorted.length); i++) this.complete(sorted[i].e);
    return this.litany.length;
  }
}
