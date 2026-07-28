// hud.js — thin serif interface: captions, witness lines, reticle,
// and at the very end, the constellation of what you saw.
const GOLD = 2.39996322972865332;

export class Hud {
  constructor() {
    this.el = id => document.getElementById(id);
    this.cap = this.el('cap');
    this.ann = this.el('announce');
    this.line = this.el('line');
    this.lineLabel = this.el('lineLabel');
    this.lineText = this.el('lineText');
    this.tlabel = this.el('tlabel');
    this.retProg = this.el('retProg');
    this.retRing = this.el('retRing');
    this.tallyN = this.el('tallyN');
    this.pauseEl = this.el('pause');
    this._capT = null;
    this._annT = null;
    this._lineT = null;
    this.C = 2 * Math.PI * 14;
  }

  caption(text, dur = 6, cls = '') {
    clearTimeout(this._capT);
    this.cap.className = cls;
    this.cap.textContent = text;
    requestAnimationFrame(() => this.cap.classList.add('on'));
    this._capT = setTimeout(() => this.cap.classList.remove('on'), dur * 1000);
  }

  announce(text, dur = 7.5) {
    clearTimeout(this._annT);
    this.ann.textContent = text;
    this.ann.classList.add('on');
    this._annT = setTimeout(() => this.ann.classList.remove('on'), dur * 1000);
  }

  showLine(label, line, dur = 6.8) {
    clearTimeout(this._lineT);
    this.lineLabel.textContent = label.toUpperCase();
    this.lineText.textContent = line;
    this.line.classList.add('on');
    this._lineT = setTimeout(() => this.line.classList.remove('on'), dur * 1000);
  }

  gatherName(label) { this.showLine(label, '', 1.05); }

  progress(t, label, seen) {
    if (t === null || t === undefined) {
      this.tlabel.classList.remove('on');
      this.retProg.style.strokeDashoffset = this.C;
      this.retRing.style.stroke = 'rgba(44,42,82,0)';
      return;
    }
    this.tlabel.innerHTML = seen ? `${esc(label)} <span class="seen">· seen</span>` : esc(label);
    this.tlabel.classList.add('on');
    this.retRing.style.stroke = 'rgba(44,42,82,0.45)';
    this.retProg.style.strokeDashoffset = this.C * (1 - (seen ? 0 : t));
  }

  tally(n) { this.tallyN.textContent = n; }

  pause(on) { this.pauseEl.classList.toggle('on', on); }

  hideHud(on) { document.getElementById('hud').style.opacity = on ? '0' : '1'; }

  // ---- the constellation coda ----
  codaStart(items, statsText, finalHTML, cbs) {
    const wrap = this.el('coda');
    const svg = this.el('codaSvg');
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const W = innerWidth, H = innerHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const cx = W / 2, cy = H * 0.44;
    const S = Math.min(W, H) * 0.40 / 0.62;
    const NS = 'http://www.w3.org/2000/svg';

    const poly = document.createElementNS(NS, 'polyline');
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', 'rgba(150,118,52,0.28)');
    poly.setAttribute('stroke-width', '1');
    svg.appendChild(poly);

    const stars = items.map((it, n) => {
      const r = Math.min(0.06 + 0.46 * Math.sqrt((n + 0.5) / 90), 0.62);
      const th = n * GOLD;
      const x = cx + Math.cos(th) * r * S;
      const y = cy - Math.sin(th) * r * S;
      const halo = document.createElementNS(NS, 'circle');
      halo.setAttribute('cx', x); halo.setAttribute('cy', y);
      halo.setAttribute('r', it.you ? 14 : 8);
      halo.setAttribute('fill', 'rgba(201,165,77,0)');
      const core = document.createElementNS(NS, 'circle');
      core.setAttribute('cx', x); core.setAttribute('cy', y);
      core.setAttribute('r', it.you ? 4.6 : 2.7);
      core.setAttribute('fill', 'rgba(138,107,40,0)');
      svg.appendChild(halo);
      svg.appendChild(core);
      return { it, x, y, halo, core };
    });

    this.el('codaStats').textContent = statsText;
    this.el('codaFinal').innerHTML = finalHTML;
    this.el('codaEnd').classList.remove('on');
    this.el('keepList').onclick = cbs.onKeep;
    this.el('again').onclick = cbs.onAgain;
    wrap.classList.add('on');

    this._coda = {
      stars, poly, cbs,
      label: this.el('codaLabel'),
      pts: '',
      t: 0, idx: 0, step: items.length > 26 ? 0.45 : 0.6, delay: 1.6,
      done: items.length === 0, endShown: false, labelT: 0
    };
    return this._coda;
  }

  codaUpdate(dt) {
    const c = this._coda;
    if (!c) return false;
    c.t += dt;
    if (c.labelT > 0) {
      c.labelT -= dt;
      if (c.labelT <= 0) c.label.classList.remove('on');
    }
    if (!c.done && c.t > c.delay + c.idx * c.step) {
      const s = c.stars[c.idx];
      if (s) {
        s.halo.setAttribute('fill', 'rgba(201,165,77,0.22)');
        s.core.setAttribute('fill', 'rgba(120,92,34,0.95)');
        c.pts += `${s.x},${s.y} `;
        c.poly.setAttribute('points', c.pts.trim());
        c.label.textContent = s.it.label;
        c.label.style.left = s.x + 'px';
        c.label.style.top = s.y + 'px';
        c.label.classList.add('on');
        c.labelT = Math.min(c.step * 0.92, 0.7);
        if (c.cbs.onNote) c.cbs.onNote(c.idx);
      }
      c.idx++;
      if (c.idx >= c.stars.length) c.done = true;
    }
    if (c.done && !c.endShown && c.t > c.delay + c.stars.length * c.step + 1.6) {
      c.endShown = true;
      this.el('codaEnd').classList.add('on');
    }
    return true;
  }
}

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}
