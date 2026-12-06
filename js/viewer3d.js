/* viewer3d.js — лёгкий 3D-просмотрщик на Canvas 2D (без внешних библиотек, работает офлайн).
   Управление пальцем/мышью: одно касание — вращать, два пальца (щипок) или колесо — масштаб,
   двойной тап — сброс вида. Есть инерция и автовращение.

   Сцена (scene):
     atoms: [{x,y,z, r, color, label}]            — шарики (рисуются с объёмной подсветкой)
     bonds: [{a, b, order, r, color}]             — связи-«трубки» между atoms[a] и atoms[b]
     lines: [{pts:[[x,y,z],...], closed, color, width}]  — тонкие линии (орбиты, рёбра ячейки)
     radius: радиус сцены (для подбора масштаба)
     dynamic: function(t) — вызывается каждый кадр (t — секунды), может двигать atoms (электроны) */
(function (G) {
  'use strict';
  var HL = G.HL = G.HL || {};

  /* ---------- 3×3 матрицы ---------- */
  function ident() { return [1, 0, 0, 0, 1, 0, 0, 0, 1]; }
  function mul(a, b) {
    var r = new Array(9), i, j;
    for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
    return r;
  }
  function rx(t) { var c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function ry(t) { var c = Math.cos(t), s = Math.sin(t); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function orthonormalize(m) {
    var a = [m[0], m[1], m[2]], b = [m[3], m[4], m[5]];
    var la = Math.hypot(a[0], a[1], a[2]); a = [a[0] / la, a[1] / la, a[2] / la];
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    b = [b[0] - d * a[0], b[1] - d * a[1], b[2] - d * a[2]];
    var lb = Math.hypot(b[0], b[1], b[2]); b = [b[0] / lb, b[1] / lb, b[2] / lb];
    var c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    return [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]];
  }

  /* ---------- цвет и спрайты сфер ---------- */
  function hexToRgb(h) {
    if (h.charAt(0) !== '#') return [160, 170, 220];
    if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(c, t, k) { return [c[0] + (t[0] - c[0]) * k, c[1] + (t[1] - c[1]) * k, c[2] + (t[2] - c[2]) * k]; }
  function css(c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; }
  var sprites = {};
  function sprite(color) {
    if (sprites[color]) return sprites[color];
    var S = 128, cv = document.createElement('canvas');
    cv.width = cv.height = S;
    var x = cv.getContext('2d'), base = hexToRgb(color);
    var g = x.createRadialGradient(S * .36, S * .32, S * .04, S * .5, S * .5, S * .5);
    g.addColorStop(0, css(mix(base, [255, 255, 255], .62)));
    g.addColorStop(.38, css(base));
    g.addColorStop(.82, css(mix(base, [0, 0, 20], .45)));
    g.addColorStop(1, css(mix(base, [0, 0, 20], .7)));
    x.fillStyle = g;
    x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); x.fill();
    var h = x.createRadialGradient(S * .33, S * .28, 0, S * .33, S * .28, S * .2);
    h.addColorStop(0, 'rgba(255,255,255,.75)'); h.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = h; x.beginPath(); x.arc(S * .33, S * .28, S * .2, 0, Math.PI * 2); x.fill();
    sprites[color] = cv;
    return cv;
  }

  /* ---------- просмотрщик ---------- */
  function Viewer(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.R = mul(rx(-0.45), ry(0.65));
    this.zoom = 1;
    this.auto = true;
    this.vel = [0, 0];
    this.labels = false;
    this.scene = { atoms: [], bonds: [], lines: [], radius: 5 };
    this.dirty = true;
    this.running = false;
    this.ptr = {};
    this.dragging = false;
    this.onPick = null;
    this._t0 = performance.now();
    this._bind();
    this.resize();
    HL.lastViewer = this; /* для отладки и автоматических проверок жестов */
  }

  Viewer.prototype._bind = function () {
    var self = this, c = this.c;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', function (e) {
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      self.ptr[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
      var ids = Object.keys(self.ptr);
      self.dragging = true; self.vel = [0, 0];
      if (ids.length === 2) self.pinch0 = self._dist();
      self.moved = 0;
      if (self.onInteract) self.onInteract();
    });
    c.addEventListener('pointermove', function (e) {
      var p = self.ptr[e.pointerId];
      if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      self.moved += Math.abs(dx) + Math.abs(dy);
      var ids = Object.keys(self.ptr);
      if (ids.length === 1) {
        var k = 0.0085, ay = dx * k, ax = dy * k;
        self.R = orthonormalize(mul(rx(ax), mul(ry(ay), self.R)));
        self.vel = [ax * 0.6 + self.vel[0] * 0.4, ay * 0.6 + self.vel[1] * 0.4];
        self.dirty = true;
      } else if (ids.length >= 2) {
        var d = self._dist();
        if (self.pinch0 > 0) { self.zoom = Math.max(0.35, Math.min(14, self.zoom * d / self.pinch0)); }
        self.pinch0 = d; self.dirty = true;
      }
    });
    function up(e) {
      var p = self.ptr[e.pointerId];
      if (!p) return;
      var wasTap = self.moved < 7 && Object.keys(self.ptr).length === 1;
      delete self.ptr[e.pointerId];
      if (!Object.keys(self.ptr).length) self.dragging = false;
      if (wasTap && self.onPick) self.onPick(self._pick(e.clientX, e.clientY));
    }
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', function (e) {
      e.preventDefault();
      self.zoom = Math.max(0.35, Math.min(14, self.zoom * Math.exp(-e.deltaY * 0.0016)));
      self.dirty = true;
    }, { passive: false });
    c.addEventListener('dblclick', function () { self.reset(); });
    window.addEventListener('resize', function () { self.resize(); });
    if (window.ResizeObserver) new ResizeObserver(function () { self.resize(); }).observe(c);
    document.addEventListener('hl:theme', function () { self.dirty = true; });
  };

  Viewer.prototype._dist = function () {
    var ids = Object.keys(this.ptr);
    var a = this.ptr[ids[0]], b = this.ptr[ids[1]];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };

  Viewer.prototype.resize = function () {
    var r = this.c.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(10, Math.round(r.width * dpr)), h = Math.max(10, Math.round(r.height * dpr));
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; }
    this.dpr = dpr; this.dirty = true;
  };

  Viewer.prototype.setScene = function (scene, keepView) {
    this.scene = scene;
    if (!keepView) { this.zoom = 1; }
    this.dirty = true;
  };
  Viewer.prototype.setAuto = function (on) { this.auto = !!on; };
  Viewer.prototype.zoomBy = function (k) { this.zoom = Math.max(0.35, Math.min(14, this.zoom * k)); this.dirty = true; };
  Viewer.prototype.reset = function () { this.R = mul(rx(-0.45), ry(0.65)); this.zoom = 1; this.vel = [0, 0]; this.dirty = true; };
  Viewer.prototype.setLabels = function (on) { this.labels = !!on; this.dirty = true; };

  Viewer.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    var self = this;
    (function loop() {
      if (!self.running) return;
      self._tick();
      requestAnimationFrame(loop);
    })();
  };
  Viewer.prototype.stop = function () { this.running = false; };

  Viewer.prototype._tick = function () {
    if (document.hidden) return;
    var moving = false;
    if (!this.dragging) {
      if (Math.abs(this.vel[0]) + Math.abs(this.vel[1]) > 0.0004) {
        this.R = orthonormalize(mul(rx(this.vel[0]), mul(ry(this.vel[1]), this.R)));
        this.vel = [this.vel[0] * 0.94, this.vel[1] * 0.94];
        moving = true;
      } else if (this.auto) {
        this.R = orthonormalize(mul(ry(0.0045), this.R));
        moving = true;
      }
    }
    var dyn = !!this.scene.dynamic;
    if (dyn) this.scene.dynamic((performance.now() - this._t0) / 1000);
    if (moving || dyn || this.dirty) { this.render(); this.dirty = false; }
  };

  /* проекция всех точек сцены; возвращает {q: [...]} в экранных координатах */
  Viewer.prototype._project = function () {
    var s = this.scene, w = this.c.width, h = this.c.height, R = this.R;
    var S = 0.5 * Math.min(w, h) / (s.radius * 1.15) * this.zoom;
    var camD = s.radius * 4.2;
    var cx = w / 2, cy = h / 2;
    function P(x, y, z) {
      var X = R[0] * x + R[1] * y + R[2] * z, Y = R[3] * x + R[4] * y + R[5] * z, Z = R[6] * x + R[7] * y + R[8] * z;
      var f = camD / (camD - Z);
      return { x: cx + X * S * f, y: cy - Y * S * f, z: Z, f: f, S: S };
    }
    return P;
  };

  Viewer.prototype.render = function () {
    var ctx = this.ctx, w = this.c.width, h = this.c.height, s = this.scene;
    ctx.clearRect(0, 0, w, h);
    if (!s.atoms) return;
    var P = this._project(), i, j, a, b, prims = [], q = new Array(s.atoms.length);
    var rad = s.radius;
    var dark = document.documentElement.dataset.theme !== 'light';

    /* линии (орбиты, рёбра ячейки) — фоном */
    (s.lines || []).forEach(function (L) {
      var pts = L.pts.map(function (p) { return P(p[0], p[1], p[2]); });
      ctx.beginPath();
      pts.forEach(function (p, k) { if (k) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      if (L.closed) ctx.closePath();
      ctx.strokeStyle = L.color || (dark ? 'rgba(190,200,255,.35)' : 'rgba(80,90,170,.5)');
      ctx.lineWidth = (L.width || 1) * (P(0, 0, 0).S * 0.02 + 0.6) * (this.dpr || 1) * 0.6;
      ctx.stroke();
    }, this);

    for (i = 0; i < s.atoms.length; i++) {
      a = s.atoms[i];
      q[i] = P(a.x, a.y, a.z);
      prims.push({ z: q[i].z, k: 0, i: i });
    }
    (s.bonds || []).forEach(function (bd, n) {
      prims.push({ z: (q[bd.a].z + q[bd.b].z) / 2 - 0.0001, k: 1, i: n });
    });
    prims.sort(function (m, n) { return m.z - n.z; });

    var dpr = this.dpr || 1;
    for (j = 0; j < prims.length; j++) {
      var pr = prims[j];
      var depth = Math.max(0, Math.min(1, (pr.z / rad + 1) / 2));
      ctx.globalAlpha = 0.62 + 0.38 * depth;
      if (pr.k === 0) {
        a = s.atoms[pr.i];
        var p = q[pr.i], r = a.r * p.S * p.f;
        if (r < 0.6) continue;
        ctx.drawImage(sprite(a.color), p.x - r, p.y - r, r * 2, r * 2);
      } else {
        var bd = s.bonds[pr.i], pa = q[bd.a], pb = q[bd.b];
        var br = (bd.r || 0.1) * pa.S * ((pa.f + pb.f) / 2);
        var dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1;
        var nx = -dy / len, ny = dx / len, order = bd.order || 1;
        var offs = order === 1 ? [0] : order === 2 ? [-1.25, 1.25] : [-2.1, 0, 2.1];
        var wBond = order === 1 ? br * 2 : br * 1.35;
        for (var o = 0; o < offs.length; o++) {
          var ox = nx * offs[o] * br, oy = ny * offs[o] * br;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(pa.x + ox, pa.y + oy); ctx.lineTo(pb.x + ox, pb.y + oy);
          ctx.strokeStyle = 'rgba(8,10,30,.55)'; ctx.lineWidth = wBond + 2 * dpr; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(pa.x + ox, pa.y + oy); ctx.lineTo(pb.x + ox, pb.y + oy);
          ctx.strokeStyle = bd.color || (dark ? '#c9d0f2' : '#8d96c8'); ctx.lineWidth = wBond; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(pa.x + ox - nx * wBond * 0.18, pa.y + oy - ny * wBond * 0.18); ctx.lineTo(pb.x + ox - nx * wBond * 0.18, pb.y + oy - ny * wBond * 0.18);
          ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(1, wBond * 0.28); ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    /* подписи атомов рисуем последним слоем, чтобы связь, идущая к зрителю, не закрывала букву;
       подпись скрыта, только если центр атома закрыт другим атомом, который ближе к зрителю */
    if (this.labels) {
      for (i = 0; i < s.atoms.length; i++) {
        a = s.atoms[i];
        if (!a.label) continue;
        var pi = q[i], ri = a.r * pi.S * pi.f;
        if (ri <= 9 * dpr) continue;
        var covered = false;
        for (j = 0; j < s.atoms.length; j++) {
          if (j === i || q[j].z <= pi.z) continue;
          if (Math.hypot(q[j].x - pi.x, q[j].y - pi.y) < s.atoms[j].r * q[j].S * q[j].f * 0.9) { covered = true; break; }
        }
        if (covered) continue;
        if (a._lum === undefined) { var rgb = hexToRgb(a.color); a._lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]; }
        ctx.fillStyle = a._lum < 135 ? 'rgba(255,255,255,.96)' : 'rgba(10,12,35,.88)';
        ctx.font = '800 ' + Math.round(ri * 0.95) + 'px "Segoe UI", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(a.label, pi.x, pi.y + ri * 0.04);
      }
    }
  };

  /* найти атом под точкой экрана (для нажатия на атом) */
  Viewer.prototype._pick = function (clientX, clientY) {
    var r = this.c.getBoundingClientRect(), dpr = this.dpr || 1;
    var x = (clientX - r.left) * dpr, y = (clientY - r.top) * dpr;
    var P = this._project(), best = null, bz = -1e9;
    this.scene.atoms.forEach(function (a, i) {
      var p = P(a.x, a.y, a.z), rr = a.r * p.S * p.f;
      if (Math.hypot(p.x - x, p.y - y) <= rr && p.z > bz) { bz = p.z; best = { atom: a, index: i }; }
    });
    return best;
  };

  HL.Viewer3D = Viewer;
})(typeof window !== 'undefined' ? window : globalThis);
