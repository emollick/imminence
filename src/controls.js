// controls.js — walking, looking, sitting. Nothing else is asked of you.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';

export class WalkControls {
  constructor(canvas, rig, camera, world, hooks = {}) {
    this.canvas = canvas;
    this.rig = rig;         // yaw + position
    this.camera = camera;   // pitch
    this.world = world;
    this.hooks = hooks;     // { onStep(surface), onPause(bool), onMute() }
    this.yaw = 0;
    this.pitch = 0;
    this.keys = new Set();
    this.holdE = false;
    this.seated = false;
    this.sitTime = 0;
    this.dist = 0;
    this.enabled = true;
    this.lookOnly = false;
    this.locked = false;
    this.started = false;
    this._suspend = false;
    this.vel = new THREE.Vector2();
    this.eye = 1.62;
    this._bobT = 0;
    this._stepAcc = 0;
    this._speed = 0;
    // touch UI only when the PRIMARY pointer is coarse (phones, tablets) —
    // capability checks (maxTouchPoints) misclassify touchscreen laptops and
    // strand PC players in drag-look. Hybrids that do touch the screen get the
    // touch UI the moment a real touch arrives (below).
    this.touch = (window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches)
      || /[?&]touch\b/.test(location.search);
    this.stick = { on: false, x: 0, y: 0 };

    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE') this.holdE = true;
      if (e.code === 'KeyQ' && this.enabled && !this.lookOnly) this.toggleSit();
      if (e.code === 'KeyM' && hooks.onMute) hooks.onMute();
    });
    window.addEventListener('keyup', e => {
      this.keys.delete(e.code);
      if (e.code === 'KeyE') this.holdE = false;
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.holdE = false; });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked && this.started && !this._suspend && !this.touch) {
        if (hooks.onPause) hooks.onPause(true);
      }
    });
    document.addEventListener('mousemove', e => {
      if (!this.locked || !this.enabled) return;
      this.yaw -= e.movementX * 0.0021;
      this.pitch = clamp(this.pitch - e.movementY * 0.0021, -1.35, 1.35);
    });

    // drag-look fallback (also used on touch right half)
    let drag = null;
    canvas.addEventListener('pointerdown', e => {
      if (this.locked) return;
      if (this.touch && e.clientX < window.innerWidth * 0.4) return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id || !this.enabled) return;
      this.yaw -= (e.clientX - drag.x) * 0.0035;
      this.pitch = clamp(this.pitch - (e.clientY - drag.y) * 0.0035, -1.35, 1.35);
      drag.x = e.clientX; drag.y = e.clientY;
    });
    canvas.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) drag = null; });

    if (this.touch) this._touchUI();
    else window.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' && !this.touch) { this.touch = true; this._touchUI(); }
    }, true);
  }

  _touchUI() {
    if (this._touchInit) return;
    this._touchInit = true;
    document.body.classList.add('touch');
    const zone = document.getElementById('stickZone');
    const stickEl = document.getElementById('stick');
    const knob = document.getElementById('stickKnob');
    const see = document.getElementById('btnSee');
    const sit = document.getElementById('btnSit');
    let sid = null, ox = 0, oy = 0;
    const setKnob = (dx, dy) => {
      knob.style.transform = `translate(calc(-50% + ${dx * 34}px), calc(-50% + ${dy * 34}px))`;
    };
    // the stick floats: touch anywhere on the left and it appears under the thumb
    zone.addEventListener('pointerdown', e => {
      e.preventDefault();
      sid = e.pointerId;
      try { zone.setPointerCapture(sid); } catch (err) { /* fine */ }
      ox = e.clientX; oy = e.clientY;
      stickEl.style.left = (ox - 54) + 'px';
      stickEl.style.top = (oy - 54) + 'px';
      stickEl.style.bottom = 'auto';
      this.stick.on = true;
      this.stick.x = 0; this.stick.y = 0;
      setKnob(0, 0);
    });
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== sid) return;
      let dx = (e.clientX - ox) / 44;
      let dy = (e.clientY - oy) / 44;
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      this.stick.x = dx; this.stick.y = dy;
      setKnob(dx, dy);
    });
    const end = e => {
      if (e.pointerId !== sid) return;
      sid = null;
      this.stick.on = false; this.stick.x = 0; this.stick.y = 0;
      setKnob(0, 0);
      stickEl.style.left = ''; stickEl.style.top = ''; stickEl.style.bottom = '';
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    // SEE captures its pointer, so sliding a thumb off never leaves it stuck held
    const seeOff = e => { this.holdE = false; see.classList.remove('hot'); };
    see.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { see.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      this.holdE = true; see.classList.add('hot');
    });
    see.addEventListener('pointerup', seeOff);
    see.addEventListener('pointercancel', seeOff);
    sit.addEventListener('pointerdown', e => { e.preventDefault(); this.toggleSit(); });
  }

  lock() {
    this.started = true;
    if (this.touch) return;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { /* drag-look fallback */ });
    } catch (e) { /* drag-look fallback */ }
  }
  unlock(suspend) {
    this._suspend = !!suspend;
    if (document.pointerLockElement) document.exitPointerLock();
    setTimeout(() => { this._suspend = false; }, 300);
  }

  toggleSit() {
    this.seated = !this.seated;
  }

  surface() {
    return this.world.distToStreet(this.rig.position.x, this.rig.position.z) < 4.8 ? 'pave' : 'grass';
  }

  update(dt) {
    const p = this.rig.position;
    // movement intent
    let fx = 0, fz = 0;
    if (this.enabled && !this.seated && !this.lookOnly) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fz += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fz -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) fx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) fx += 1;
      if (this.stick.on) { fx += this.stick.x; fz -= this.stick.y; }
      const l = Math.hypot(fx, fz);
      if (l > 1) { fx /= l; fz /= l; }
    }
    const SPEED = 3.15;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const tx = (fz * -sy + fx * cy) * SPEED;
    const tz = (fz * -cy + fx * -sy) * SPEED;
    const k = 1 - Math.exp(-9 * dt);
    this.vel.x += (tx - this.vel.x) * k;
    this.vel.y += (tz - this.vel.y) * k;
    p.x += this.vel.x * dt;
    p.z += this.vel.y * dt;
    this._speed = Math.hypot(this.vel.x, this.vel.y);
    this.dist += this._speed * dt;
    if (this.seated) this.sitTime += dt;

    // collide
    const PR = 0.38;
    for (const c of this.world.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z;
      if (c.type === 'c') {
        const d2 = dx * dx + dz * dz, r = c.r + PR;
        if (d2 < r * r && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          p.x = c.x + dx / d * r;
          p.z = c.z + dz / d * r;
        }
      } else {
        if (Math.abs(dx) > c.hw + 3 || Math.abs(dz) > c.hd + 3) continue;
        const cyw = Math.cos(c.yaw), syw = Math.sin(c.yaw);
        let lx = dx * cyw - dz * syw;
        let lz = dx * syw + dz * cyw;
        const hw = c.hw + PR, hd = c.hd + PR;
        if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
          const px = hw - Math.abs(lx), pz = hd - Math.abs(lz);
          if (px < pz) lx = Math.sign(lx || 1) * hw;
          else lz = Math.sign(lz || 1) * hd;
          p.x = c.x + lx * cyw + lz * syw;
          p.z = c.z - lx * syw + lz * cyw;
        }
      }
    }
    // soft bounds
    const R = this.world.bounds;
    const rr = Math.hypot(p.x, p.z);
    if (rr > R) {
      p.x *= R / rr;
      p.z *= R / rr;
    }

    // footsteps
    this._stepAcc += this._speed * dt;
    if (this._stepAcc > 2.15 && this._speed > 0.6) {
      this._stepAcc = 0;
      if (this.hooks.onStep) this.hooks.onStep(this.surface());
    }

    // eye height + bob
    const targetEye = this.seated ? 0.92 : 1.62;
    this.eye = lerp(this.eye, targetEye, 1 - Math.exp(-6 * dt));
    if (this._speed > 0.4) this._bobT += dt * (5.4 + this._speed);
    const bob = Math.sin(this._bobT) * 0.032 * clamp(this._speed / 3, 0, 1);
    this.rig.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.position.y = this.eye + bob;
    this.camera.rotation.z = Math.sin(this._bobT * 0.5) * 0.004 * clamp(this._speed / 3, 0, 1);
  }
}
