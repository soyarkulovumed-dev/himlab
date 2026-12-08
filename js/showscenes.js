/* showscenes.js — анимации «Шоу опытов». Каждая сцена рисуется в «мире» 1000 × 700, стол — на высоте y = 600.
   Сцена: view/thumb — какая часть мира видна [x, y, ширина, высота]; len — длительность, с; poster — кадр для обложки;
   init(s, S) — начальное состояние S; step(s, S, t, dt) — рождение частиц и звуки; draw(s, c, S, t) — рисование.
   s — движок из js/show.js: s.emit(частица), s.n(в_секунду, dt), s.at(ключ, время), s.snd(звук), s.parts(c, слой), s.glow(c, x, y, r, 'r,g,b', a). */
(function () {
  'use strict';
  var HL = window.HL = window.HL || {};
  var TAU = Math.PI * 2, FLOOR = 600;
  function R(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ramp(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function smooth(k) { return k * k * (3 - 2 * k); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function mix(a, b, k) { return [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))]; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  /* ---------- общие рисунки ---------- */
  function bench(c) {
    var g = c.createLinearGradient(0, FLOOR, 0, FLOOR + 160);
    g.addColorStop(0, '#2a2e68'); g.addColorStop(0.07, '#181b45'); g.addColorStop(1, '#07081a');
    c.fillStyle = g; c.fillRect(-1500, FLOOR, 4000, 700);
    c.fillStyle = 'rgba(160,180,255,.35)'; c.fillRect(-1500, FLOOR, 4000, 2);
  }
  function text(c, str, x, y, size, color, weight) {
    c.font = (weight || 800) + ' ' + size + 'px Manrope, "Segoe UI", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color || '#f5f6ff';
    c.fillText(str, x, y);
  }
  /* стакан: стенки от x0 до x1, дно bottom, высота h */
  function beakerPath(c, cx, bottom, w, h, r) {
    var x0 = cx - w / 2, x1 = cx + w / 2, top = bottom - h;
    r = r || 22;
    c.beginPath(); c.moveTo(x0, top); c.lineTo(x0, bottom - r); c.quadraticCurveTo(x0, bottom, x0 + r, bottom);
    c.lineTo(x1 - r, bottom); c.quadraticCurveTo(x1, bottom, x1, bottom - r); c.lineTo(x1, top);
  }
  /* колба (коническая) */
  function flaskPath(c, cx, bottom, w, h, nw) {
    var top = bottom - h, sh = bottom - h * 0.66;
    c.beginPath(); c.moveTo(cx - nw / 2, top); c.lineTo(cx - nw / 2, sh); c.lineTo(cx - w / 2, bottom - 20);
    c.quadraticCurveTo(cx - w / 2 - 4, bottom, cx - w / 2 + 24, bottom); c.lineTo(cx + w / 2 - 24, bottom);
    c.quadraticCurveTo(cx + w / 2 + 4, bottom, cx + w / 2, bottom - 20); c.lineTo(cx + nw / 2, sh); c.lineTo(cx + nw / 2, top);
  }
  function glassBack(c, path) { path(); c.fillStyle = 'rgba(160,190,255,.07)'; c.fill(); }
  function glassFront(c, path, x0, top, h, w) {
    path(); c.strokeStyle = 'rgba(205,220,255,.8)'; c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
    var g = c.createLinearGradient(x0, 0, x0 + w, 0);
    g.addColorStop(0.05, 'rgba(255,255,255,0)'); g.addColorStop(0.12, 'rgba(255,255,255,.22)'); g.addColorStop(0.2, 'rgba(255,255,255,0)');
    g.addColorStop(0.86, 'rgba(255,255,255,0)'); g.addColorStop(0.92, 'rgba(255,255,255,.1)'); g.addColorStop(0.96, 'rgba(255,255,255,0)');
    c.save(); path(); c.clip(); c.fillStyle = g; c.fillRect(x0, top, w, h); c.restore();
  }
  /* жидкость внутри сосуда: уровень surf (y), волны */
  function liquid(c, path, surf, color, t, amp) {
    c.save(); path(); c.clip();
    c.beginPath(); c.moveTo(0, 900);
    for (var x = 0; x <= 1000; x += 20) c.lineTo(x, surf + Math.sin(x * 0.045 + t * 3) * (amp || 3) + Math.sin(x * 0.021 - t * 2.1) * (amp || 3) * 0.6);
    c.lineTo(1000, 900); c.closePath();
    c.fillStyle = color; c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, surf - 1, 1000, 2);
    c.restore();
  }
  function flame(c, cx, base, h, w, col, alpha, t, seed) {
    var n = Math.sin(t * 9 + seed) * 0.5 + Math.sin(t * 15.7 + seed * 2.3) * 0.3;
    var tx = cx + n * w * 0.24, ty = base - h * (1 + 0.08 * Math.sin(t * 11 + seed));
    var g = c.createLinearGradient(0, base, 0, ty);
    g.addColorStop(0, rgba(col, alpha * 0.55)); g.addColorStop(0.3, rgba(col, alpha)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g;
    c.beginPath(); c.moveTo(cx - w * 0.4, base);
    c.bezierCurveTo(cx - w * 0.82, base - h * 0.3, cx - w * 0.1 + n * 10, base - h * 0.55, tx, ty);
    c.bezierCurveTo(cx + w * 0.12 + n * 10, base - h * 0.55, cx + w * 0.82, base - h * 0.3, cx + w * 0.4, base);
    c.quadraticCurveTo(cx, base + w * 0.16, cx - w * 0.4, base); c.fill();
  }
  function burner(c, cx, top) {
    var g = c.createLinearGradient(cx - 30, 0, cx + 30, 0);
    g.addColorStop(0, '#454b78'); g.addColorStop(0.35, '#c7cef5'); g.addColorStop(1, '#353a63');
    c.fillStyle = g;
    c.fillRect(cx - 17, top, 34, FLOOR - top - 20);
    c.fillRect(cx - 24, top - 4, 48, 9);
    c.beginPath(); c.moveTo(cx - 62, FLOOR); c.quadraticCurveTo(cx - 50, FLOOR - 30, cx - 18, FLOOR - 28); c.lineTo(cx + 18, FLOOR - 28); c.quadraticCurveTo(cx + 50, FLOOR - 30, cx + 62, FLOOR); c.closePath(); c.fill();
    c.fillStyle = '#12142e'; c.beginPath(); c.arc(cx, FLOOR - 52, 6, 0, TAU); c.fill();
  }
  /* лучина или спичка с огоньком на конце (x, y) */
  function match(c, s, x, y, t, dx, dy) {
    c.strokeStyle = '#d9a86a'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x, y); c.stroke();
    c.globalCompositeOperation = 'lighter';
    s.glow(c, x, y - 14, 46, '255,150,40', 0.55);
    flame(c, x, y + 2, 46, 24, [255, 150, 30], 0.95, t, 3);
    flame(c, x, y + 2, 24, 12, [255, 240, 190], 0.95, t, 7);
    c.globalCompositeOperation = 'source-over';
  }
  function smoke(s, x, y, col, o) {
    o = o || {};
    s.emit({ k: 'smoke', x: x, y: y, vx: R(-14, 14) + (o.vx || 0), vy: o.vy !== undefined ? o.vy : R(-70, -30), L: R(1.6, 3.2) * (o.life || 1), s: o.s || R(10, 18), s1: o.s1 || R(55, 95), c: col, al: o.al || 0.34, d: 0.6, z: o.z === undefined ? 1 : o.z });
  }
  function spark(s, x, y, ang, speed, col, o) {
    o = o || {};
    s.emit({ k: 'spark', x: x, y: y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, g: o.g === undefined ? 520 : o.g, d: o.d || 0.5, L: o.L || R(0.5, 1.4), s: o.s || R(1.6, 3.4), c: col, floor: o.floor === undefined ? FLOOR : o.floor, fork: o.fork, z: 1 });
  }
  function ember(s, x, y, col, o) {
    o = o || {};
    s.emit({ k: 'glow', x: x, y: y, vx: R(-20, 20), vy: o.vy !== undefined ? o.vy : R(-130, -60), g: o.g || -30, L: R(0.5, 1.2), s: o.s || R(4, 9), s1: 1, c: col, al: 0.85, z: 1 });
  }

  var SC = HL.showScenes = {};

  /* =============== разноцветное пламя =============== */
  var METALS = SC.metals = [
    { ion: 'Li⁺', name: 'литий', word: 'малиновый', c: [255, 40, 100] },
    { ion: 'Na⁺', name: 'натрий', word: 'жёлтый', c: [255, 190, 0] },
    { ion: 'K⁺', name: 'калий', word: 'фиолетовый', c: [170, 105, 255] },
    { ion: 'Ca²⁺', name: 'кальций', word: 'кирпично-красный', c: [255, 100, 35] },
    { ion: 'Sr²⁺', name: 'стронций', word: 'карминово-красный', c: [255, 20, 40] },
    { ion: 'Ba²⁺', name: 'барий', word: 'жёлто-зелёный', c: [165, 255, 40] },
    { ion: 'Cu²⁺', name: 'медь', word: 'зелёный', c: [0, 235, 130] }
  ];
  SC.flame = {
    view: [250, 40, 500, 600], thumb: [330, 150, 340, 470], len: 24, poster: 2.6,
    init: function (s, S) { S.col = [60, 120, 255]; S.sel = -1; S.auto = true; S.since = 0; S.next = 0.9; },
    pick: function (s, S, i) { S.sel = i; S.since = 0; s.snd('whoosh', { dur: 0.7, gain: 0.8 }); if (s.onSel) s.onSel(i); },
    step: function (s, S, t, dt) {
      if (S.auto && t >= S.next) { SC.flame.pick(s, S, (S.sel + 1) % METALS.length); S.next = t + 3; }
      S.since += dt;
      var target = S.sel < 0 ? [60, 120, 255] : METALS[S.sel].c;
      if (S.since > 0.35 || S.sel < 0) S.col = mix(S.col, target, Math.min(1, dt * 6));
      if (s.at('r' + Math.floor(t / 2.8), t)) s.snd('roar', { dur: 3.1, gain: 0.35 });
      for (var i = s.n(S.sel < 0 ? 6 : 26, dt); i > 0; i--) ember(s, 500 + R(-34, 34), 400 + R(-40, 40), S.col[0] + ',' + S.col[1] + ',' + S.col[2], { vy: R(-190, -80) });
    },
    draw: function (s, c, S, t) {
      var col = S.col, str = col[0] + ',' + col[1] + ',' + col[2];
      bench(c);
      c.globalCompositeOperation = 'lighter';
      s.glow(c, 500, 340, 330, str, 0.34);
      s.glow(c, 500, FLOOR + 6, 260, str, 0.3, 0.2);
      c.globalCompositeOperation = 'source-over';
      burner(c, 500, 462);
      c.globalCompositeOperation = 'lighter';
      var tall = S.sel < 0 ? 190 : 300;
      flame(c, 500, 462, tall, 118, col, 0.75, t, 1);
      flame(c, 500, 462, tall * 0.86, 100, col, 0.6, t * 1.2, 5);
      flame(c, 500, 462, tall * 0.6, 70, mix(col, [255, 255, 255], 0.35), 0.7, t * 1.4, 9);
      flame(c, 500, 462, 80, 42, [90, 160, 255], 0.9, t * 1.7, 13);
      c.globalCompositeOperation = 'source-over';
      /* проволочная петля с солью подъезжает к пламени */
      if (S.sel >= 0) {
        var k = smooth(clamp(S.since / 0.45, 0, 1)), x = lerp(800, 506, k), y = 372;
        c.strokeStyle = '#c9d0f2'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(x + 230, y - 90); c.lineTo(x + 12, y - 4); c.stroke();
        c.beginPath(); c.arc(x, y, 12, 0, TAU); c.stroke();
        c.globalCompositeOperation = 'lighter';
        s.glow(c, x, y, 40, str, 0.9); s.glow(c, x, y, 14, '255,255,255', 0.8);
        c.globalCompositeOperation = 'source-over';
      }
      s.parts(c, 1);
      var m = S.sel >= 0 ? METALS[S.sel] : null;
      if (m) { text(c, m.ion, 500, 92, 56, rgba(mix(col, [255, 255, 255], 0.35), 1)); text(c, m.name + ' — ' + m.word, 500, 138, 24, 'rgba(230,234,255,.85)', 700); }
    }
  };

  /* =============== вулкан =============== */
  function mound(c, cx, base, w, h, pts, fill) {
    c.beginPath(); c.moveTo(cx - w / 2, base);
    for (var i = 0; i <= 16; i++) {
      var u = i / 16, x = cx - w / 2 + w * u, y = base - h * Math.pow(Math.sin(Math.PI * u), 1.25) * (1 + (pts ? pts[i] : 0));
      c.lineTo(x, y);
    }
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  SC.volcano = {
    view: [220, 80, 560, 570], thumb: [300, 200, 400, 440], len: 15, poster: 4.5,
    init: function (s, S) {
      S.g = 0; S.noise = []; for (var i = 0; i <= 16; i++) S.noise.push(R(-0.1, 0.1));
      S.dots = []; for (i = 0; i < 260; i++) S.dots.push([R(-1, 1), R(0, 1), R(2, 5), pick(['#2f6b34', '#4f9a45', '#6fb350', '#285a30'])]);
    },
    step: function (s, S, t, dt) {
      if (s.at('ign', 1.2)) { s.snd('whoosh'); s.snd('crackle', { dur: 10, rate: 26, gain: 0.7 }); s.snd('hiss', { dur: 10, gain: 0.7 }); s.flash(0.25, '255,160,60'); }
      var power = ramp(t, 1.2, 2.2) * (1 - ramp(t, 10.5, 12.5));
      S.g = clamp(S.g + power * dt / 8.4, 0, 1);
      var top = FLOOR - 14 - lerp(128, 168, S.g), i;
      for (i = s.n(150 * power, dt); i > 0; i--) spark(s, 500 + R(-16, 16), top + R(-6, 8), -Math.PI / 2 + R(-0.62, 0.62), R(150, 470), pick(['255,190,60', '255,120,30', '255,230,140']), { floor: FLOOR - 16, s: R(1.4, 3) });
      for (i = s.n(70 * power, dt); i > 0; i--) s.emit({ k: 'flake', x: 500 + R(-18, 18), y: top, vx: R(-150, 150), vy: R(-420, -150), g: 430, d: 1.1, L: R(1.4, 2.6), s: R(4, 10), c: pick(['79,154,69', '111,179,80', '47,107,52']), rot: R(0, 6), vr: R(-7, 7), floor: FLOOR - 20, stick: true, z: 1 });
      for (i = s.n(26 * power, dt); i > 0; i--) ember(s, 500 + R(-20, 20), top, pick(['255,140,30', '255,200,80']), { s: R(8, 20), vy: R(-180, -60) });
      for (i = s.n(7 * power, dt); i > 0; i--) smoke(s, 500 + R(-20, 20), top - 40, '150,150,175', { al: 0.18, vy: R(-90, -50) });
    },
    draw: function (s, c, S, t) {
      var power = ramp(t, 1.2, 2.2) * (1 - ramp(t, 10.5, 12.5)), top = FLOOR - 14 - lerp(128, 168, S.g);
      bench(c);
      c.globalCompositeOperation = 'lighter';
      s.glow(c, 500, top, 290, '255,120,30', 0.4 * power);
      c.globalCompositeOperation = 'source-over';
      /* керамическая тарелка */
      c.fillStyle = '#8c93c4'; c.beginPath(); c.ellipse(500, FLOOR - 8, 235, 22, 0, 0, TAU); c.fill();
      c.fillStyle = '#c9cfee'; c.beginPath(); c.ellipse(500, FLOOR - 13, 225, 17, 0, 0, TAU); c.fill();
      var gw = 200 + 200 * S.g, gh = 20 + 140 * S.g;
      if (S.g > 0.01) {
        mound(c, 500, FLOOR - 13, gw, gh, S.noise, '#3d7f3a');
        for (var i = 0; i < S.dots.length; i++) {
          var d = S.dots[i], u = (d[0] + 1) / 2, mh = gh * Math.pow(Math.sin(Math.PI * u), 1.25);
          c.fillStyle = d[3]; c.beginPath(); c.arc(500 + d[0] * gw / 2, FLOOR - 13 - mh * d[1], d[2] * Math.min(1, S.g * 3), 0, TAU); c.fill();
        }
      }
      /* оранжевая горка дихромата убывает */
      var k = 1 - S.g;
      if (k > 0.04) {
        var og = c.createLinearGradient(0, FLOOR - 150, 0, FLOOR);
        og.addColorStop(0, '#ffa52f'); og.addColorStop(1, '#d9480f');
        mound(c, 500, FLOOR - 13, 70 + 130 * k, 128 * Math.sqrt(k), S.noise, og);
      }
      if (power > 0.05) {
        c.globalCompositeOperation = 'lighter';
        s.glow(c, 500, top + 6, 70 + Math.sin(t * 23) * 8, '255,190,90', 0.9 * power);
        flame(c, 500, top + 20, 70 * power, 60, [255, 130, 20], 0.8, t, 2);
        c.globalCompositeOperation = 'source-over';
      }
      s.parts(c, 1);
      if (t > 0.2 && t < 1.7) { var m = smooth(ramp(t, 0.2, 1.1)); match(c, s, lerp(780, 505, m), lerp(300, FLOOR - 152, m), t, 130, -80); }
    }
  };

  /* =============== зубная паста для слона =============== */
  var FOAM = ['255,255,255', '255,194,226', '190,232,255', '255,240,165'];
  SC.toothpaste = {
    view: [190, 0, 620, 650], thumb: [300, 90, 400, 540], len: 14, poster: 3.4,
    init: function (s, S) { S.pile = []; S.fill = 0; },
    step: function (s, S, t, dt) {
      if (s.at('drop', 0.5)) { s.emit({ k: 'drop', x: 500, y: 150, vx: 0, vy: 80, g: 900, L: 0.5, s: 11, c: '255,220,120', z: 1 }); }
      if (s.at('splash', 1.05)) s.snd('bubble');
      if (s.at('go', 1.25)) { s.snd('whoosh', { dur: 1.4 }); s.snd('fizz', { dur: 7, gain: 1.1 }); }
      S.fill = smooth(ramp(t, 1.1, 1.7));
      var power = ramp(t, 1.55, 2) * (1 - 0.72 * ramp(t, 3.6, 6)) * (1 - ramp(t, 8, 10.5)), i;
      for (i = s.n(300 * power, dt); i > 0; i--) {
        var a = R(-1, 1);
        s.emit({ k: 'foam', x: 500 + a * 34, y: 292 + R(-8, 10), vx: a * R(40, 190), vy: -R(220, 640) * (0.45 + 0.55 * power), g: 720, d: 0.9, L: 6, s: R(10, 24), c: FOAM[(Math.floor(t * 2.6 + (a + 1) * 1.6)) % 4], floor: FLOOR - R(0, 8), stick: S.pile, z: 1 });
      }
      for (i = s.n(9 * power, dt); i > 0; i--) smoke(s, 500 + R(-40, 40), 230, '235,240,255', { al: 0.2 });
    },
    draw: function (s, c, S, t) {
      bench(c);
      var path = function () { beakerPath(c, 500, FLOOR, 118, 310, 14); };
      glassBack(c, path);
      liquid(c, path, FLOOR - 78, 'rgba(190,215,255,.45)', t, 2);
      if (S.fill > 0) {
        c.save(); path(); c.clip();
        for (var y = FLOOR - 6; y > FLOOR - 78 - S.fill * 240; y -= 13) for (var x = 446; x <= 554; x += 17) {
          s.ball(c, x + Math.sin(y * 7.1 + x) * 6, y + Math.cos(x * 3.3 + y) * 5, 13, FOAM[Math.floor((FLOOR - y) / 52) % 4]);
        }
        c.restore();
      }
      glassFront(c, path, 441, FLOOR - 310, 310, 118);
      for (var i = 0; i < S.pile.length; i++) s.ball(c, S.pile[i].x, S.pile[i].y, S.pile[i].s, S.pile[i].c);
      s.parts(c, 1);
      c.strokeStyle = 'rgba(205,220,255,.55)'; c.lineWidth = 2;
      for (var m = 1; m < 8; m++) { c.beginPath(); c.moveTo(441, FLOOR - m * 36); c.lineTo(m % 2 ? 458 : 470, FLOOR - m * 36); c.stroke(); }
    }
  };

  /* =============== натрий на воде =============== */
  SC.sodium = {
    view: [190, 100, 620, 550], thumb: [220, 260, 560, 370], len: 14, poster: 4.5,
    init: function (s, S) { S.u = 0; S.v = 0; S.du = 0.9; S.dv = 0.35; S.trail = []; S.pink = 0; S.r = 24; S.gone = false; S.last = 0; },
    step: function (s, S, t, dt) {
      if (s.at('in', 0.95)) { s.snd('pop', { gain: 0.35 }); s.snd('fizz', { dur: 8.4, gain: 1.1 }); for (var j = 0; j < 22; j++) s.emit({ k: 'drop', x: 500, y: 450, vx: R(-150, 150), vy: R(-260, -80), g: 900, L: 0.6, s: R(3, 6), c: '170,215,255', z: 1 }); }
      if (t < 0.95 || S.gone) return;
      S.du += R(-9, 9) * dt; S.dv += R(-9, 9) * dt;
      var sp = Math.hypot(S.du, S.dv) || 1, want = 1.25;
      S.du *= 1 + (want / sp - 1) * 0.1; S.dv *= 1 + (want / sp - 1) * 0.1;
      S.u += S.du * dt; S.v += S.dv * dt;
      var d = Math.hypot(S.u, S.v);
      if (d > 0.82) { var nx = S.u / d, ny = S.v / d, dot = S.du * nx + S.dv * ny; S.du -= 2 * dot * nx; S.dv -= 2 * dot * ny; S.u = nx * 0.82; S.v = ny * 0.82; }
      S.r = lerp(24, 5, ramp(t, 1, 9.5));
      var x = 500 + S.u * 262, y = 455 + S.v * 84;
      if (t - S.last > 0.09) { S.last = t; S.trail.push({ x: x, y: y, t: t }); if (S.trail.length > 90) S.trail.shift(); }
      S.pink = ramp(t, 3, 11);
      var i;
      for (i = s.n(60, dt); i > 0; i--) s.emit({ k: 'bubble', x: x + R(-18, 18), y: y + R(-4, 8), vx: R(-30, 30), vy: R(-50, -5), L: R(0.3, 0.8), s: R(2, 6), c: '255,255,255', z: 1 });
      for (i = s.n(12, dt); i > 0; i--) smoke(s, x, y - 14, '225,235,255', { al: 0.2, s: 6, s1: 40, life: 0.6 });
      for (i = s.n(t > 3 ? 20 : 5, dt); i > 0; i--) spark(s, x, y - 8, -Math.PI / 2 + R(-1.1, 1.1), R(60, 230), '255,200,60', { L: R(0.2, 0.55), floor: 9999 });
      if (s.at('p1', 3.4) || s.at('p2', 5.6) || s.at('p3', 7.4)) { s.snd('pop', { gain: 0.5 }); s.flash(0.12, '255,200,80'); }
      if (t >= 9.5 && !S.gone) {
        S.gone = true; s.snd('pop'); s.flash(0.3, '255,200,80'); s.shake(6);
        for (i = 0; i < 70; i++) spark(s, x, y, -Math.PI / 2 + R(-1.4, 1.4), R(90, 380), pick(['255,200,60', '255,240,170']), { floor: 9999 });
      }
    },
    draw: function (s, c, S, t) {
      bench(c);
      /* широкая чаша с водой, вид чуть сверху */
      c.fillStyle = 'rgba(150,185,255,.09)';
      c.beginPath(); c.ellipse(500, 455, 285, 104, 0, 0, Math.PI, false); c.lineTo(215, 455); c.fill();
      c.beginPath(); c.moveTo(215, 455); c.lineTo(235, 530); c.ellipse(500, 530, 265, 68, 0, Math.PI, 0, true); c.lineTo(785, 455); c.ellipse(500, 455, 285, 104, 0, 0, Math.PI, false); c.fill();
      var w = c.createRadialGradient(500, 455, 30, 500, 455, 300);
      w.addColorStop(0, rgba(mix([80, 160, 255], [255, 40, 140], S.pink), 0.38)); w.addColorStop(1, rgba(mix([60, 110, 230], [230, 20, 130], S.pink), 0.55));
      c.fillStyle = w; c.beginPath(); c.ellipse(500, 455, 280, 99, 0, 0, TAU); c.fill();
      c.save(); c.beginPath(); c.ellipse(500, 455, 280, 99, 0, 0, TAU); c.clip();
      for (var i = 0; i < S.trail.length; i++) {
        var p = S.trail[i], age = t - p.t;
        s.soft(c, p.x, p.y, 22 + age * 14, '255,35,145', clamp(0.75 - age * 0.075, 0.1, 0.75), 0.42);
      }
      c.restore();
      c.strokeStyle = 'rgba(210,225,255,.8)'; c.lineWidth = 4;
      c.beginPath(); c.ellipse(500, 455, 285, 104, 0, 0, TAU); c.stroke();
      c.beginPath(); c.moveTo(215, 455); c.lineTo(235, 530); c.ellipse(500, 530, 265, 68, 0, Math.PI, 0, true); c.lineTo(785, 455); c.stroke();
      if (!S.gone) {
        var bx, by;
        if (t < 0.95) { bx = 500; by = lerp(140, 455, Math.pow(ramp(t, 0.3, 0.95), 2)); } else { bx = 500 + S.u * 262; by = 455 + S.v * 84; }
        if (t >= 0.95) {
          c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(bx, by + 2, S.r * 2, S.r * 0.8, 0, 0, TAU); c.fill();
          c.globalCompositeOperation = 'lighter';
          flame(c, bx, by - S.r * 0.8, 40 + 40 * ramp(t, 3, 5), S.r * 1.5, [255, 190, 30], 0.8 * ramp(t, 2.6, 3.6), t, 4);
          s.glow(c, bx, by - S.r, 90, '255,180,50', 0.5 * ramp(t, 2.6, 3.6));
          c.globalCompositeOperation = 'source-over';
        }
        var g = c.createRadialGradient(bx - S.r * 0.35, by - S.r * 0.9, 1, bx, by - S.r * 0.5, S.r * 1.1);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#c3cbe2'); g.addColorStop(1, '#6c7394');
        c.fillStyle = g; c.beginPath(); c.arc(bx, by - S.r * 0.55, S.r, 0, TAU); c.fill();
      }
      s.parts(c, 1);
    }
  };

  /* =============== термит =============== */
  SC.thermite = {
    view: [190, 0, 620, 650], thumb: [300, 110, 400, 510], len: 14, poster: 3.2,
    init: function (s, S) { S.pool = 0; S.cool = 0; },
    step: function (s, S, t, dt) {
      if (s.at('ign', 1)) { s.snd('boom', { gain: 0.6 }); s.snd('roar', { dur: 6.5, gain: 1.1 }); s.snd('crackle', { dur: 6.5, rate: 40 }); s.flash(0.8, '255,220,150'); s.shake(14); }
      var power = ramp(t, 1, 1.25) * (1 - ramp(t, 6, 7.8)), i;
      for (i = s.n(300 * power, dt); i > 0; i--) spark(s, 500 + R(-60, 60), 262 + R(-12, 12), -Math.PI / 2 + R(-1.15, 1.15), R(120, 760), pick(['255,255,220', '255,215,90', '255,150,40', '255,245,180']), { s: R(1.6, 4), L: R(0.5, 1.6), g: 640 });
      for (i = s.n(60 * power, dt); i > 0; i--) ember(s, 500 + R(-55, 55), 260, pick(['255,190,60', '255,255,220']), { s: R(12, 34), vy: R(-260, -90) });
      for (i = s.n(11 * power, dt); i > 0; i--) smoke(s, 500 + R(-50, 50), 180, '170,150,160', { al: 0.22, vy: R(-130, -70) });
      if (power > 0.2) s.shake(2.4 * power);
      var pour = ramp(t, 2, 2.2) * (1 - ramp(t, 6.6, 7.2));
      for (i = s.n(26 * pour, dt); i > 0; i--) s.emit({ k: 'glow', x: 500 + R(-4, 4), y: 388, vx: R(-8, 8), vy: R(60, 140), g: 900, L: 0.62, s: R(11, 17), s1: 10, c: pick(['255,240,190', '255,190,60']), al: 1, floor: 566, z: 1 });
      for (i = s.n(30 * pour, dt); i > 0; i--) spark(s, 500 + R(-18, 18), 562, -Math.PI / 2 + R(-1.3, 1.3), R(80, 260), '255,200,80', { floor: 570, L: R(0.2, 0.6) });
      S.pool = clamp(S.pool + pour * dt / 4, 0, 1);
      S.cool = ramp(t, 7.5, 13);
    },
    draw: function (s, c, S, t) {
      var power = ramp(t, 1, 1.25) * (1 - ramp(t, 6, 7.8));
      bench(c);
      c.globalCompositeOperation = 'lighter';
      s.glow(c, 500, 260, 420, '255,160,60', 0.55 * power);
      c.globalCompositeOperation = 'source-over';
      /* лоток с песком */
      c.fillStyle = '#4a4f7e'; c.fillRect(330, 560, 340, 40);
      c.fillStyle = '#c9a86f'; c.beginPath(); c.ellipse(500, 566, 165, 13, 0, 0, TAU); c.fill();
      if (S.pool > 0) {
        var col = S.cool < 0.5 ? mix([255, 235, 160], [255, 90, 20], S.cool * 2) : mix([255, 90, 20], [95, 98, 120], (S.cool - 0.5) * 2);
        c.fillStyle = rgba(col, 1); c.beginPath(); c.ellipse(500, 565, 20 + 90 * S.pool, 4 + 8 * S.pool, 0, 0, TAU); c.fill();
        c.globalCompositeOperation = 'lighter'; s.glow(c, 500, 562, 70 + 90 * S.pool, '255,130,30', 0.7 * (1 - S.cool), 0.45); c.globalCompositeOperation = 'source-over';
      }
      /* штатив и тигель */
      c.strokeStyle = '#8a91c0'; c.lineWidth = 9; c.lineCap = 'round';
      c.beginPath(); c.moveTo(325, 598); c.lineTo(325, 300); c.lineTo(408, 300); c.stroke();
      c.beginPath(); c.moveTo(675, 598); c.lineTo(675, 300); c.lineTo(592, 300); c.stroke();
      var g = c.createLinearGradient(410, 0, 590, 0);
      g.addColorStop(0, '#6b3a2a'); g.addColorStop(0.35, '#c2704a'); g.addColorStop(1, '#52281c');
      c.fillStyle = g; c.beginPath(); c.moveTo(400, 262); c.lineTo(600, 262); c.lineTo(545, 380); c.lineTo(455, 380); c.closePath(); c.fill();
      c.fillStyle = power > 0.1 ? '#fff1c2' : '#7b4634'; c.beginPath(); c.ellipse(500, 263, 98, 11, 0, 0, TAU); c.fill();
      if (power > 0.05) {
        c.globalCompositeOperation = 'lighter';
        flame(c, 500, 268, 190 * power, 170, [255, 150, 30], 0.75, t, 1);
        flame(c, 500, 268, 120 * power, 110, [255, 240, 190], 0.9, t * 1.3, 6);
        s.glow(c, 500, 250, 130 + Math.sin(t * 31) * 14, '255,250,225', power);
        c.globalCompositeOperation = 'source-over';
      }
      s.parts(c, 1);
      if (t < 1.4) { var m = smooth(ramp(t, 0.1, 0.9)); match(c, s, lerp(800, 515, m), lerp(120, 252, m), t, 130, -70); }
    }
  };

  /* =============== магний =============== */
  var RIB = [[470, 430], [496, 404], [478, 376], [512, 352], [496, 322], [532, 300], [522, 272], [556, 252]];
  function ribPoint(k) { var n = RIB.length - 1, i = Math.min(n - 1, Math.floor(k * n)), f = k * n - i; return [lerp(RIB[i][0], RIB[i + 1][0], f), lerp(RIB[i][1], RIB[i + 1][1], f)]; }
  SC.magnesium = {
    view: [220, 50, 560, 600], thumb: [320, 180, 360, 450], len: 13, poster: 3.4,
    init: function (s, S) { S.k = 0; S.ash = []; },
    step: function (s, S, t, dt) {
      if (s.at('ign', 1.2)) { s.snd('whoosh'); s.snd('hiss', { dur: 7.4, gain: 1.4 }); s.snd('crackle', { dur: 7.4, rate: 12, gain: 0.6 }); s.flash(0.9, '255,255,255'); }
      S.k = ramp(t, 1.2, 8.6);
      var on = t > 1.2 && t < 8.7, p = ribPoint(S.k), i;
      if (!on) return;
      for (i = s.n(90, dt); i > 0; i--) spark(s, p[0], p[1], R(0, TAU), R(60, 330), pick(['255,255,255', '200,220,255']), { L: R(0.25, 0.8), s: R(1.2, 2.8), floor: FLOOR - 10 });
      for (i = s.n(15, dt); i > 0; i--) smoke(s, p[0], p[1] - 16, '240,243,255', { al: 0.35 });
      for (i = s.n(8, dt); i > 0; i--) s.emit({ k: 'flake', x: p[0] + R(-8, 8), y: p[1] + R(0, 14), vx: R(-40, 40), vy: R(0, 40), g: 380, d: 1.4, L: 3, s: R(4, 9), c: '240,242,255', rot: R(0, 6), vr: R(-5, 5), floor: FLOOR - 14, stick: S.ash, z: 1 });
    },
    draw: function (s, c, S, t) {
      var on = ramp(t, 1.2, 1.35) * (1 - ramp(t, 8.5, 8.9)), p = ribPoint(S.k);
      bench(c);
      c.globalCompositeOperation = 'lighter';
      s.glow(c, p[0], p[1], 520, '190,210,255', 0.55 * on);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#8c93c4'; c.beginPath(); c.ellipse(500, FLOOR - 8, 150, 18, 0, 0, TAU); c.fill();
      c.fillStyle = '#3d4270'; c.beginPath(); c.ellipse(500, FLOOR - 13, 135, 12, 0, 0, TAU); c.fill();
      for (var i = 0; i < S.ash.length; i++) { var a = S.ash[i]; c.fillStyle = '#eef0fb'; c.fillRect(a.x - a.s / 2, a.y - a.s / 3, a.s, a.s * 0.66); }
      /* лента: несгоревшая часть серебристая, сгоревшая — белая зола */
      c.lineCap = 'round'; c.lineJoin = 'round';
      function seg(from, to, color, w) {
        if (to - from < 0.002) return;
        c.strokeStyle = color; c.lineWidth = w; c.beginPath();
        for (var k = 0; k <= 24; k++) { var q = ribPoint(from + (to - from) * k / 24); if (k) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }
        c.stroke();
      }
      seg(S.k, 1, '#b9c1dd', 11); seg(S.k, 1, '#f1f4ff', 3);
      seg(Math.max(0, S.k - 0.22), S.k, '#fdfdff', 9);
      /* щипцы */
      c.strokeStyle = '#7f86b6'; c.lineWidth = 10;
      c.beginPath(); c.moveTo(552, 248); c.lineTo(720, 120); c.moveTo(560, 262); c.lineTo(742, 150); c.stroke();
      if (on > 0.02) {
        c.globalCompositeOperation = 'lighter';
        s.glow(c, p[0], p[1], 150 + Math.sin(t * 37) * 12, '255,255,255', on);
        s.glow(c, p[0], p[1], 52, '255,255,255', on);
        c.strokeStyle = 'rgba(220,235,255,' + 0.5 * on + ')'; c.lineWidth = 2.5;
        for (var r = 0; r < 8; r++) {
          var an = r * TAU / 8 + t * 0.4, len = 130 + 90 * Math.abs(Math.sin(t * 13 + r * 2.4));
          c.beginPath(); c.moveTo(p[0] + Math.cos(an) * 30, p[1] + Math.sin(an) * 30); c.lineTo(p[0] + Math.cos(an) * len, p[1] + Math.sin(an) * len); c.stroke();
        }
        c.globalCompositeOperation = 'source-over';
      }
      s.parts(c, 1);
      if (t < 1.7) { var m = smooth(ramp(t, 0.1, 1.1)); match(c, s, lerp(250, 470, m), lerp(560, 448, m), t, -120, 70); }
    }
  };

  /* =============== гремучий газ =============== */
  SC.hydrogen = {
    view: [190, 20, 620, 630], thumb: [300, 140, 440, 470], len: 8, poster: 1.3,
    init: function (s, S) { S.boom = false; },
    step: function (s, S, t, dt) {
      if (t >= 2.05 && !S.boom) {
        S.boom = true; s.snd('boom', { gain: 1.1 }); s.flash(1, '255,235,190'); s.shake(34);
        var i, a;
        for (i = 0; i < 110; i++) { a = R(0, TAU); s.emit({ k: 'glow', x: 540 + R(-40, 40), y: 290 + R(-40, 40), vx: Math.cos(a) * R(60, 520), vy: Math.sin(a) * R(60, 520), d: 3.4, g: -60, L: R(0.35, 1.15), s: R(30, 80), s1: 6, c: pick(['255,200,90', '255,130,40', '140,180,255', '255,245,210']), al: 0.9, z: 1 }); }
        for (i = 0; i < 46; i++) { a = R(0, TAU); s.emit({ k: 'flake', x: 540 + Math.cos(a) * 90, y: 290 + Math.sin(a) * 100, vx: Math.cos(a) * R(180, 620), vy: Math.sin(a) * R(180, 620) - 80, g: 520, d: 1.5, L: R(1.2, 2.6), s: R(8, 24), c: pick(['255,77,157', '255,120,180', '220,40,120']), rot: R(0, 6), vr: R(-12, 12), floor: FLOOR - 6, z: 1 }); }
        for (i = 0; i < 80; i++) spark(s, 540, 290, R(0, TAU), R(200, 800), '255,230,160', { L: R(0.3, 1) });
        s.emit({ k: 'ring', x: 540, y: 290, L: 0.7, s: 60, s1: 520, c: '200,220,255', z: 1 });
      }
      if (t > 2.35 && t < 3.4) for (var j = s.n(70, dt); j > 0; j--) s.emit({ k: 'drop', x: 540 + R(-170, 170), y: R(140, 330), vx: R(-30, 30), vy: R(0, 90), g: 700, L: 1.2, s: R(4, 8), c: '150,205,255', floor: FLOOR - 4, z: 1 });
      if (t > 2.2 && t < 3.6) for (j = s.n(18, dt); j > 0; j--) smoke(s, 540 + R(-100, 100), 290 + R(-70, 70), '215,225,255', { al: 0.22 });
    },
    draw: function (s, c, S, t) {
      bench(c);
      if (!S.boom) {
        var bob = Math.sin(t * 2.2) * 7, y = 290 + bob;
        c.strokeStyle = 'rgba(210,220,255,.7)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(540, y + 116); c.quadraticCurveTo(556 - bob, 470, 540, FLOOR - 18); c.stroke();
        c.fillStyle = '#7f86b6'; c.fillRect(515, FLOOR - 18, 50, 18);
        var g = c.createRadialGradient(505, y - 45, 8, 540, y, 130);
        g.addColorStop(0, '#ffc7e0'); g.addColorStop(0.4, '#ff4d9d'); g.addColorStop(1, '#8e1452');
        c.fillStyle = g; c.beginPath(); c.ellipse(540, y, 94, 112, 0, 0, TAU); c.fill();
        c.beginPath(); c.moveTo(530, y + 108); c.lineTo(550, y + 108); c.lineTo(545, y + 122); c.lineTo(535, y + 122); c.fill();
        text(c, '2H₂ + O₂', 540, y + 8, 28, 'rgba(255,255,255,.92)');
        var m = smooth(ramp(t, 0.2, 2.05));
        match(c, s, lerp(140, 442, m), lerp(420, y + 30, m), t, -230, 56);
      } else {
        c.globalCompositeOperation = 'lighter';
        s.glow(c, 540, 290, 330, '255,170,80', 0.8 * (1 - ramp(t, 2.05, 3)));
        c.globalCompositeOperation = 'source-over';
        var k = ramp(t, 2.3, 3);
        if (k > 0) { c.globalAlpha = k * (1 - ramp(t, 6, 7)); text(c, 'БАХ!', 540, 170, 70 + 30 * (1 - ramp(t, 2.3, 2.7)), '#ffe9a8'); text(c, 'получилась вода: H₂O', 540, 232, 28, '#cfe6ff', 700); c.globalAlpha = 1; }
      }
      s.parts(c, 1);
    }
  };

  /* =============== железо в кислороде =============== */
  SC.iron = {
    view: [220, 60, 560, 590], thumb: [320, 170, 360, 450], len: 13, poster: 3.6,
    init: function (s, S) { S.y = 150; },
    step: function (s, S, t, dt) {
      S.y = lerp(160, 345, smooth(ramp(t, 0.2, 1.4))) - 36 * ramp(t, 2, 9);
      if (s.at('ign', 1.2)) { s.snd('whoosh', { dur: 0.7 }); s.snd('crackle', { dur: 8, rate: 34, gain: 1.1 }); s.flash(0.3, '255,210,120'); }
      var on = ramp(t, 1.2, 1.6) * (1 - ramp(t, 8.8, 9.6)), tip = S.y + 52, i;
      for (i = s.n(170 * on, dt); i > 0; i--) spark(s, 500, tip, R(0, TAU), R(80, 470), pick(['255,225,130', '255,170,60', '255,250,210']), { g: 300, d: 1.3, L: R(0.3, 0.75), s: R(1.4, 2.8), fork: true, floor: FLOOR - 34 });
      for (i = s.n(1.4 * on, dt); i > 0; i--) s.emit({ k: 'glow', x: 500, y: tip, vx: R(-20, 20), vy: 20, g: 800, L: 0.8, s: 15, s1: 11, c: '255,170,50', al: 1, floor: FLOOR - 36, z: 1 });
      for (i = s.n(5 * on, dt); i > 0; i--) smoke(s, 500, tip - 24, '170,130,120', { al: 0.14 });
    },
    draw: function (s, c, S, t) {
      var on = ramp(t, 1.2, 1.6) * (1 - ramp(t, 8.8, 9.6)), tip = S.y + 52;
      bench(c);
      var path = function () { beakerPath(c, 500, FLOOR, 270, 400, 40); };
      glassBack(c, path);
      c.fillStyle = 'rgba(80,170,255,.08)'; path(); c.fill();
      c.fillStyle = '#c9a86f'; c.save(); path(); c.clip(); c.fillRect(360, FLOOR - 34, 280, 34); c.restore();
      c.globalCompositeOperation = 'lighter';
      s.glow(c, 500, tip, 330, '255,170,60', 0.45 * on * (0.85 + 0.15 * Math.sin(t * 29)));
      c.globalCompositeOperation = 'source-over';
      /* крышка и проволока-пружинка */
      c.fillStyle = '#7f86b6'; c.fillRect(430, S.y - 150, 140, 16);
      c.strokeStyle = '#aab2d8'; c.lineWidth = 4; c.beginPath(); c.moveTo(500, S.y - 134);
      for (var i = 0; i <= 70; i++) c.lineTo(500 + Math.sin(i * 0.72) * 17 * Math.min(1, i / 8), S.y - 134 + i * 2.65);
      c.stroke();
      if (on > 0.02) {
        c.globalCompositeOperation = 'lighter';
        s.glow(c, 500, tip, 70 + Math.sin(t * 41) * 8, '255,190,70', on);
        s.glow(c, 500, tip, 28, '255,255,235', on);
        c.globalCompositeOperation = 'source-over';
      }
      s.parts(c, 1);
      glassFront(c, path, 365, FLOOR - 400, 400, 270);
      text(c, 'O₂', 578, 232, 34, 'rgba(190,220,255,.75)');
    }
  };

  /* =============== золотой дождь =============== */
  SC.golden = {
    view: [220, 40, 560, 610], thumb: [350, 200, 300, 330], len: 22, poster: 13,
    init: function (s, S) { S.cloud = 0; S.heat = 0; S.crystals = []; S.floor = 0; S.dust = []; for (var i = 0; i < 240; i++) S.dust.push([R(-1, 1), R(0, 1), R(2, 5), R(0, 6)]); },
    step: function (s, S, t, dt) {
      if (s.at('pour', 0.7)) s.snd('pour', { dur: 1.6 });
      var i;
      if (t > 0.8 && t < 2.2) for (i = s.n(40, dt); i > 0; i--) s.emit({ k: 'drop', x: 538 + R(-3, 3), y: 196, vx: -20, vy: 220, g: 700, L: 0.36, s: 6, c: '200,225,255', z: 1 });
      S.cloud = ramp(t, 1.1, 3) * (1 - ramp(t, 5.2, 8));
      S.heat = ramp(t, 4.4, 5) * (1 - ramp(t, 8, 8.4));
      if (s.at('burn', 4.4)) { s.snd('whoosh', { dur: 0.6 }); s.snd('roar', { dur: 3.8, gain: 0.5 }); }
      for (i = s.n(30 * S.heat * ramp(t, 5, 6), dt); i > 0; i--) s.emit({ k: 'bubble', x: 500 + R(-90, 90), y: 490, vx: R(-8, 8), vy: R(-130, -60), L: R(0.5, 1.2), s: R(2, 6), c: '255,255,255', z: 0 });
      var grow = ramp(t, 8.6, 10) * (1 - ramp(t, 17, 20));
      if (S.crystals.length < 150) for (i = s.n(26 * grow, dt); i > 0; i--) S.crystals.push({ x: 500 + R(-98, 98), y: R(300, 470), s: 0, max: R(4, 11), a: R(0, 6), va: R(-1.6, 1.6), vy: R(6, 26), p: R(0, 6) });
      if (t > 9 && s.at('sp' + Math.floor((t - 9) / 0.9), t) && t < 19) s.snd('sparkle', { dur: 0.8 });
      for (i = 0; i < S.crystals.length; i++) {
        var q = S.crystals[i];
        q.s = Math.min(q.max, q.s + dt * 7); q.a += q.va * dt;
        if (q.y < 500) { q.y += q.vy * dt; q.x += Math.sin(t * 1.3 + q.p) * 9 * dt; } else q.va = 0;
      }
      S.floor = ramp(t, 11, 20);
    },
    draw: function (s, c, S, t) {
      bench(c);
      /* штатив с кольцом и горелка */
      c.strokeStyle = '#8a91c0'; c.lineWidth = 9; c.lineCap = 'round';
      c.beginPath(); c.moveTo(320, FLOOR); c.lineTo(320, 508); c.lineTo(636, 508); c.stroke();
      burner(c, 500, 556);
      if (S.heat > 0.02) {
        c.globalCompositeOperation = 'lighter';
        flame(c, 500, 556, 56 * S.heat, 54, [80, 140, 255], 0.95, t, 2);
        flame(c, 500, 556, 30 * S.heat, 28, [200, 225, 255], 0.9, t * 1.4, 5);
        c.globalCompositeOperation = 'source-over';
      }
      var path = function () { beakerPath(c, 500, 502, 230, 270, 30); };
      glassBack(c, path);
      var warm = ramp(t, 5.2, 8) * (1 - ramp(t, 8.4, 10));
      liquid(c, path, 280, rgba(mix([160, 205, 255], [255, 215, 90], S.cloud * 0.6 + warm * 0.12), 0.22 + 0.1 * S.cloud), t, 2.5);
      c.save(); path(); c.clip();
      var i;
      if (S.cloud > 0.01) {
        var set = ramp(t, 2.2, 4.6);
        for (i = 0; i < S.dust.length; i++) {
          var d = S.dust[i], x = 500 + d[0] * 108 + Math.sin(t * 1.6 + d[3]) * 5, y = lerp(292 + d[1] * 200, 440 + d[1] * 62, set);
          c.fillStyle = 'rgba(255,' + (200 + (i % 4) * 10) + ',30,' + (S.cloud * 0.8).toFixed(2) + ')';
          c.beginPath(); c.arc(x, y, d[2] * Math.min(1, S.cloud * 2), 0, TAU); c.fill();
        }
      }
      if (S.floor > 0) { c.fillStyle = 'rgba(255,196,20,.9)'; c.beginPath(); c.ellipse(500, 503, 112, 6 + 24 * S.floor, 0, 0, TAU); c.fill(); }
      for (i = 0; i < S.crystals.length; i++) {
        var q = S.crystals[i], flash = Math.pow(Math.max(0, Math.sin(t * 3.1 + q.p * 5)), 12);
        c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(q.a * 1.4 + q.p)));
        c.fillStyle = flash > 0.4 ? '#fff6c8' : i % 3 ? '#ffc81e' : '#ffdf5c';
        c.beginPath(); for (var h = 0; h < 6; h++) c[h ? 'lineTo' : 'moveTo'](Math.cos(h * TAU / 6) * q.s, Math.sin(h * TAU / 6) * q.s); c.fill();
        c.restore();
        if (flash > 0.4) {
          c.globalCompositeOperation = 'lighter'; s.glow(c, q.x, q.y, q.s * 3, '255,220,100', flash * 0.9);
          c.strokeStyle = 'rgba(255,250,220,' + flash.toFixed(2) + ')'; c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(q.x - q.s * 2.4, q.y); c.lineTo(q.x + q.s * 2.4, q.y); c.moveTo(q.x, q.y - q.s * 2.4); c.lineTo(q.x, q.y + q.s * 2.4); c.stroke();
          c.globalCompositeOperation = 'source-over';
        }
      }
      s.parts(c, 0);
      c.restore();
      glassFront(c, path, 385, 232, 270, 230);
      s.parts(c, 1);
      if (t < 2.6) {
        var tilt = smooth(ramp(t, 0.2, 0.8)) * (1 - smooth(ramp(t, 2.1, 2.6)));
        c.save(); c.translate(590, 170); c.rotate(-1.9 * tilt + 0.1);
        c.fillStyle = 'rgba(190,215,255,.25)'; c.fillRect(-17, -10, 34, 76);
        c.strokeStyle = 'rgba(210,225,255,.85)'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-17, -55); c.lineTo(-17, 62); c.arc(0, 62, 17, Math.PI, 0, true); c.lineTo(17, -55); c.stroke();
        c.restore();
        text(c, 'KI', 668, 130, 26, 'rgba(210,225,255,.8)');
      }
      var label = t < 1.1 ? 'раствор Pb(NO₃)₂' : t < 4.4 ? 'жёлтый осадок PbI₂' : t < 8.4 ? 'нагреваем: осадок растворяется' : 'охлаждаем: золотой дождь';
      text(c, label, 500, 82, 28, 'rgba(255,240,200,.92)');
    }
  };

  /* =============== сахарная змея =============== */
  SC.sugar = {
    view: [220, 20, 560, 630], thumb: [350, 130, 300, 490], len: 16, poster: 10,
    init: function (s, S) {
      S.h = 0; S.dark = 0; S.lumps = [];
      for (var i = 0; i < 190; i++) S.lumps.push({ u: R(-1, 1), v: i / 190, r: R(13, 30), tone: pick(['#0d0c14', '#1a1824', '#262232', '#14121c']), p: R(0, 6) });
      S.grain = []; for (i = 0; i < 220; i++) S.grain.push([R(-90, 90), R(0, 78), R(2, 4.5)]);
    },
    step: function (s, S, t, dt) {
      if (s.at('pour', 0.6)) s.snd('pour', { dur: 1.6 });
      var i;
      if (t > 0.8 && t < 2.3) for (i = s.n(50, dt); i > 0; i--) s.emit({ k: 'drop', x: 520 + R(-3, 3), y: 214, vx: -6, vy: 330, g: 700, L: 0.55, s: 7, c: '235,225,170', floor: 508, z: 0 });
      S.dark = ramp(t, 1.8, 5);
      S.h = smooth(ramp(t, 4, 11.5));
      if (s.at('hiss', 3)) { s.snd('hiss', { dur: 8.5, gain: 0.9 }); s.snd('crackle', { dur: 8, rate: 14, gain: 0.5 }); }
      var steam = ramp(t, 3, 4.5) * (1 - ramp(t, 11, 13.5));
      for (i = s.n(20 * steam, dt); i > 0; i--) smoke(s, 500 + R(-70, 70), 510 - S.h * 380, '205,208,230', { al: 0.26, vy: R(-110, -50) });
    },
    draw: function (s, c, S, t) {
      bench(c);
      var path = function () { beakerPath(c, 500, FLOOR, 200, 230, 20); };
      glassBack(c, path);
      var col = S.dark < 0.35 ? mix([245, 247, 255], [235, 195, 80], S.dark / 0.35) : S.dark < 0.7 ? mix([235, 195, 80], [120, 66, 30], (S.dark - 0.35) / 0.35) : mix([120, 66, 30], [20, 18, 28], (S.dark - 0.7) / 0.3);
      c.save(); path(); c.clip();
      c.fillStyle = rgba(col, 1); c.fillRect(380, FLOOR - 92 - S.dark * 12, 240, 120);
      for (var i = 0; i < S.grain.length; i++) { var g = S.grain[i]; c.fillStyle = rgba(mix(col, i % 2 ? [255, 255, 255] : [0, 0, 0], 0.22), 1); c.fillRect(500 + g[0], FLOOR - 6 - g[1], g[2], g[2]); }
      c.restore();
      /* растущий чёрный столб */
      var H = S.h * 400, base = FLOOR - 96;
      if (H > 2) {
        for (i = 0; i < S.lumps.length; i++) {
          var l = S.lumps[i];
          if (l.v * 400 > H) continue;
          var up = H - l.v * 400, y = base - up * 0.98;
          var lean = Math.sin(up * 0.012 + 1) * up * 0.07 + Math.sin(t * 1.3) * up * 0.012;
          var x = 500 + lean + l.u * (66 - Math.min(18, up * 0.04) + Math.sin(l.p) * 6);
          var r = l.r * Math.min(1, 0.4 + (H - l.v * 400) / 60);
          c.fillStyle = l.tone; c.beginPath(); c.arc(x, y + 18, r, 0, TAU); c.fill();
          c.fillStyle = 'rgba(160,150,200,.16)'; c.beginPath(); c.arc(x - r * 0.3, y + 18 - r * 0.35, r * 0.28, 0, TAU); c.fill();
          c.fillStyle = 'rgba(0,0,0,.7)'; c.beginPath(); c.arc(x + r * 0.25, y + 18 + r * 0.2, r * 0.17, 0, TAU); c.fill();
        }
      }
      glassFront(c, path, 400, FLOOR - 230, 230, 200);
      s.parts(c, 0);
      s.parts(c, 1);
      if (t < 2.7) {
        var tilt = smooth(ramp(t, 0.2, 0.8)) * (1 - smooth(ramp(t, 2.2, 2.7)));
        c.save(); c.translate(578, 190); c.rotate(-1.9 * tilt + 0.1);
        c.fillStyle = 'rgba(235,225,170,.35)'; c.fillRect(-17, -6, 34, 70);
        c.strokeStyle = 'rgba(210,225,255,.85)'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-17, -55); c.lineTo(-17, 62); c.arc(0, 62, 17, Math.PI, 0, true); c.lineTo(17, -55); c.stroke();
        c.restore();
        text(c, 'H₂SO₄', 672, 148, 26, 'rgba(210,225,255,.8)');
      }
    }
  };

  /* =============== дым без огня =============== */
  SC.smoke = {
    view: [190, 50, 620, 600], thumb: [270, 130, 460, 400], len: 12, poster: 5,
    init: function () {},
    step: function (s, S, t, dt) {
      var near = smooth(ramp(t, 0.3, 2.4)) * (1 - ramp(t, 8.5, 9.8));
      if (s.at('h', 1.4)) s.snd('hiss', { dur: 7, gain: 0.35 });
      var k = ramp(near, 0.45, 1), i;
      for (i = s.n(70 * k, dt); i > 0; i--) s.emit({ k: 'smoke', x: 500 + R(-22, 22), y: 300 + R(-24, 24), vx: R(-46, 46), vy: R(-62, 6), d: 0.55, L: R(2.4, 4.6), s: R(8, 18), s1: R(60, 120), c: '244,247,255', al: R(0.2, 0.4), z: 1, swirl: R(-70, 70) });
    },
    draw: function (s, c, S, t) {
      var near = smooth(ramp(t, 0.3, 2.4)) * (1 - smooth(ramp(t, 8.5, 9.8)));
      bench(c);
      function bottle(x, label, col) {
        c.fillStyle = col; c.fillRect(x - 46, 500, 92, 100);
        c.fillRect(x - 18, 470, 36, 32); c.fillStyle = '#c9cfee'; c.fillRect(x - 22, 458, 44, 14);
        c.fillStyle = '#f4f6ff'; c.fillRect(x - 36, 525, 72, 44); text(c, label, x, 547, 24, '#151736');
      }
      bottle(300, 'NH₃', 'rgba(90,140,255,.55)'); bottle(700, 'HCl', 'rgba(255,170,80,.55)');
      function rod(tipX, dir) {
        c.strokeStyle = 'rgba(215,228,255,.85)'; c.lineWidth = 11; c.lineCap = 'round';
        c.beginPath(); c.moveTo(tipX + dir * 230, 210); c.lineTo(tipX, 306); c.stroke();
        var g = c.createRadialGradient(tipX - 6, 298, 2, tipX, 306, 24);
        g.addColorStop(0, '#fff'); g.addColorStop(1, '#aab3d8');
        c.fillStyle = g; c.beginPath(); c.arc(tipX, 308, 22, 0, TAU); c.fill();
      }
      rod(lerp(240, 438, near), -1); rod(lerp(760, 562, near), 1);
      s.parts(c, 1);
      text(c, near > 0.8 && t > 2 ? 'NH₄Cl — белый «дым»' : 'подносим палочки друг к другу', 500, 100, 28, 'rgba(230,236,255,.9)');
    }
  };

  /* =============== химический сад =============== */
  var SALTS = [
    { x: 370, c: '#22d3ee', f: 'CuSO₄', h: 300 }, { x: 435, c: '#ff8a3d', f: 'FeCl₃', h: 355 }, { x: 500, c: '#5ef27a', f: 'NiSO₄', h: 250 },
    { x: 565, c: '#b36bff', f: 'CoCl₂', h: 330 }, { x: 630, c: '#ff9fc4', f: 'MnCl₂', h: 220 }
  ];
  SC.garden = {
    view: [220, 40, 560, 610], thumb: [300, 170, 400, 460], len: 18, poster: 9,
    init: function (s, S) {
      S.tips = []; S.segs = [];
      S.sand = []; for (var i = 0; i < 90; i++) S.sand.push([R(325, 675), R(578, 598), R(4, 9), pick(['#b99a66', '#a98a58', '#d0b47c'])]);
    },
    step: function (s, S, t, dt) {
      SALTS.forEach(function (salt, i) {
        if (s.at('d' + i, 0.4 + i * 0.35)) {
          s.snd('bubble');
          for (var j = 0; j < 2; j++) S.tips.push({ x: salt.x + j * 12 - 6, y: 580, a: -Math.PI / 2 + R(-0.3, 0.3), w: R(7, 11), top: 580 - salt.h * R(0.7, 1), c: salt.c, delay: R(0.5, 1.2), acc: 0, v: R(30, 52) });
        }
      });
      for (var k = 0; k < S.tips.length; k++) {
        var p = S.tips[k];
        if (p.dead) continue;
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.acc += dt * p.v;
        while (p.acc >= 6 && !p.dead) {
          p.acc -= 6;
          p.a = p.a * 0.78 + (-Math.PI / 2) * 0.22 + R(-0.5, 0.5);
          var nx = clamp(p.x + Math.cos(p.a) * 6, 335, 665), ny = p.y + Math.sin(p.a) * 6;
          S.segs.push([p.x, p.y, nx, ny, p.w, p.c]);
          p.x = nx; p.y = ny; p.w = Math.max(2.4, p.w - 0.09);
          if (p.y < p.top) p.dead = true;
          if (Math.random() < 0.035 && S.tips.length < 60) S.tips.push({ x: p.x, y: p.y, a: p.a + pick([-1.1, 1.1]), w: p.w * 0.75, top: Math.max(p.top, p.y - R(30, 110)), c: p.c, delay: 0, acc: 0, v: p.v * 0.8 });
        }
        if (Math.random() < dt * 0.5) s.emit({ k: 'bubble', x: p.x, y: p.y, vx: R(-6, 6), vy: R(-70, -35), L: R(0.8, 2), s: R(2, 5), c: '255,255,255', z: 1 });
      }
      if (t < 12 && s.at('b' + Math.floor(t / 0.7), t)) s.snd('bubble', { gain: 0.4 });
    },
    draw: function (s, c, S, t) {
      bench(c);
      var path = function () { beakerPath(c, 500, FLOOR, 370, 440, 36); };
      glassBack(c, path);
      liquid(c, path, 180, 'rgba(140,200,255,.14)', t, 2.5);
      c.save(); path(); c.clip();
      var i;
      for (i = 0; i < S.sand.length; i++) { var d = S.sand[i]; c.fillStyle = d[3]; c.beginPath(); c.arc(d[0], d[1], d[2], 0, TAU); c.fill(); }
      c.lineCap = 'round';
      for (i = 0; i < S.segs.length; i++) { var g = S.segs[i]; c.strokeStyle = g[5]; c.lineWidth = g[4]; c.beginPath(); c.moveTo(g[0], g[1]); c.lineTo(g[2], g[3]); c.stroke(); }
      c.strokeStyle = 'rgba(255,255,255,.35)';
      for (i = 0; i < S.segs.length; i++) { var h = S.segs[i]; c.lineWidth = h[4] * 0.28; c.beginPath(); c.moveTo(h[0] - h[4] * 0.2, h[1]); c.lineTo(h[2] - h[4] * 0.2, h[3]); c.stroke(); }
      c.globalCompositeOperation = 'lighter';
      for (i = 0; i < S.tips.length; i++) { var p = S.tips[i]; if (!p.dead && p.delay <= 0) s.glow(c, p.x, p.y, 16, '255,255,255', 0.5); }
      c.globalCompositeOperation = 'source-over';
      c.restore();
      s.parts(c, 1);
      glassFront(c, path, 315, FLOOR - 440, 440, 370);
      SALTS.forEach(function (salt) { text(c, salt.f, salt.x, 636, 17, salt.c); });
      text(c, 'раствор Na₂SiO₃', 500, 116, 24, 'rgba(220,232,255,.85)', 700);
    }
  };

  /* =============== серебряное зеркало =============== */
  SC.mirror = {
    view: [220, 60, 560, 590], thumb: [340, 190, 320, 420], len: 16, poster: 9.5,
    init: function () {},
    step: function (s, S, t, dt) {
      if (s.at('h', 0.3)) s.snd('pour', { dur: 1 });
      for (var i = s.n(10 * (1 - ramp(t, 11, 14)), dt); i > 0; i--) smoke(s, 500 + R(-130, 130), 440, '220,230,255', { al: 0.14, z: 0 });
      if (t > 5 && t < 12 && s.at('sp' + Math.floor((t - 5) / 1.1), t)) s.snd('sparkle', { dur: 0.9 });
      if (s.at('done', 9.5)) s.snd('chime');
    },
    draw: function (s, c, S, t) {
      bench(c);
      var dark = ramp(t, 1.8, 4.5), m = smooth(ramp(t, 4, 9.5));
      var bath = function () { beakerPath(c, 500, FLOOR, 330, 170, 26); };
      glassBack(c, bath);
      var cx = 500, cy = 430, r = 130;
      var flaskP = function () {
        c.beginPath(); c.moveTo(cx - 34, 170); c.lineTo(cx - 34, cy - 125);
        c.arc(cx, cy, r, -Math.PI / 2 - 0.265, -Math.PI / 2 + 0.265, true);
        c.lineTo(cx + 34, 170);
      };
      glassBack(c, flaskP);
      c.save(); flaskP(); c.clip();
      c.fillStyle = rgba(mix([170, 205, 255], [105, 90, 85], dark), 0.3 + 0.35 * dark);
      c.fillRect(cx - 140, cy - 60, 280, 200);
      if (m > 0) {
        /* зеркальный слой поднимается снизу неровным краем */
        c.beginPath(); c.moveTo(cx - 150, cy + 160);
        for (var x = -150; x <= 150; x += 10) c.lineTo(cx + x, cy + r + 6 - m * (r + 76) + Math.sin(x * 0.09 + t) * 9 * (1 - m * 0.7) + Math.sin(x * 0.023) * 14 * (1 - m));
        c.lineTo(cx + 150, cy + 160); c.closePath();
        var g = c.createLinearGradient(cx - r, cy - 60, cx + r, cy + r);
        g.addColorStop(0, '#5d6678'); g.addColorStop(0.18, '#f6f8fc'); g.addColorStop(0.34, '#8f99ab'); g.addColorStop(0.52, '#e8ecf4'); g.addColorStop(0.68, '#737d92'); g.addColorStop(0.84, '#d7dce8'); g.addColorStop(1, '#4c5466');
        c.globalAlpha = Math.min(1, m * 1.6); c.fillStyle = g; c.fill(); c.globalAlpha = 1;
        var sweep = ((t * 0.35) % 1.6) * 2 * r - r * 1.6 + cx;
        c.save(); c.clip();
        var sg = c.createLinearGradient(sweep, 0, sweep + 80, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,' + (0.75 * m).toFixed(2) + ')'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = sg; c.fillRect(cx - 160, cy - 100, 320, 260);
        c.restore();
      }
      c.restore();
      glassFront(c, flaskP, cx - r, 170, cy + r - 170, 2 * r);
      s.parts(c, 0);
      liquid(c, bath, FLOOR - 120, 'rgba(90,160,255,.22)', t, 3);
      glassFront(c, bath, 335, FLOOR - 170, 170, 330);
      if (m > 0.6) {
        c.globalCompositeOperation = 'lighter';
        [[440, 470, 0], [560, 500, 2], [520, 400, 4], [455, 530, 1]].forEach(function (p) {
          var k = Math.pow(Math.max(0, Math.sin(t * 2.2 + p[2] * 1.7)), 8) * m;
          if (k < 0.05) return;
          s.glow(c, p[0], p[1], 34, '255,255,255', k);
          c.strokeStyle = 'rgba(255,255,255,' + k.toFixed(2) + ')'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(p[0] - 30, p[1]); c.lineTo(p[0] + 30, p[1]); c.moveTo(p[0], p[1] - 30); c.lineTo(p[0], p[1] + 30); c.stroke();
        });
        c.globalCompositeOperation = 'source-over';
      }
      text(c, 'тёплая водяная баня', 500, 640, 20, 'rgba(210,222,255,.75)', 700);
    }
  };

  /* =============== серебряное дерево =============== */
  SC.tree = {
    view: [220, 60, 560, 590], thumb: [350, 220, 300, 400], len: 18, poster: 10,
    init: function (s, S) {
      S.wire = []; S.segs = []; S.tips = [];
      for (var i = 0; i <= 90; i++) S.wire.push([500 + Math.sin(i * 0.33) * 34 * Math.min(1, i / 16), 130 + i * 4.6]);
      for (i = 22; i <= 90; i += 3) for (var d = -1; d <= 1; d += 2) S.tips.push({ x: S.wire[i][0], y: S.wire[i][1], a: (d < 0 ? Math.PI : 0) + R(-0.7, 0.7), left: R(26, 88), delay: R(0.4, 5), acc: 0, w: 2.8 });
    },
    step: function (s, S, t, dt) {
      for (var i = 0; i < S.tips.length; i++) {
        var p = S.tips[i];
        if (p.left <= 0) continue;
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.acc += dt * 15;
        while (p.acc >= 4 && p.left > 0) {
          p.acc -= 4; p.left -= 4;
          var a = p.a + R(-0.55, 0.55), nx = clamp(p.x + Math.cos(a) * 5, 392, 608), ny = clamp(p.y + Math.sin(a) * 5, 280, 575);
          S.segs.push([p.x, p.y, nx, ny, p.w]);
          p.x = nx; p.y = ny;
          if (Math.random() < 0.2 && S.tips.length < 260 && p.w > 1.1) S.tips.push({ x: nx, y: ny, a: p.a + pick([-1.05, 1.05]), left: p.left * 0.7, delay: 0, acc: 0, w: p.w * 0.72 });
        }
      }
      if (t > 1.5 && t < 12 && s.at('sp' + Math.floor(t / 1.6), t)) s.snd('sparkle', { dur: 1.1 });
    },
    draw: function (s, c, S, t) {
      bench(c);
      var path = function () { beakerPath(c, 500, FLOOR, 250, 380, 34); };
      glassBack(c, path);
      var blue = ramp(t, 2, 14);
      liquid(c, path, 262, rgba(mix([180, 215, 255], [30, 140, 255], blue), 0.13 + 0.3 * blue), t, 2.5);
      c.strokeStyle = '#d97b45'; c.lineWidth = 8; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); S.wire.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke();
      c.strokeStyle = 'rgba(255,215,180,.7)'; c.lineWidth = 2; c.stroke();
      var i, g;
      for (i = 0; i < S.segs.length; i++) {
        g = S.segs[i];
        c.strokeStyle = i % 5 ? '#cdd6ea' : '#ffffff'; c.lineWidth = g[4];
        c.beginPath(); c.moveTo(g[0], g[1]); c.lineTo(g[2], g[3]); c.stroke();
        if (!(i % 3)) { c.fillStyle = '#eef3ff'; c.beginPath(); c.arc(g[2], g[3], g[4] * 0.9, 0, TAU); c.fill(); }
      }
      if (S.segs.length > 40) {
        c.globalCompositeOperation = 'lighter';
        for (i = 0; i < 9; i++) {
          g = S.segs[(i * 7919 + Math.floor(t * 1.4 + i * 0.37) * 131) % S.segs.length];
          var k = Math.sin(Math.PI * ((t * 1.4 + i * 0.37) % 1));
          s.glow(c, g[2], g[3], 14, '255,255,255', k);
        }
        c.globalCompositeOperation = 'source-over';
      }
      s.parts(c, 1);
      glassFront(c, path, 375, FLOOR - 380, 380, 250);
      c.fillStyle = '#7f86b6'; c.fillRect(420, 118, 160, 14);
      text(c, 'медь в растворе AgNO₃', 500, 82, 26, 'rgba(220,232,255,.9)', 700);
    }
  };

  /* =============== сера в кислороде =============== */
  SC.sulfur = {
    view: [220, 60, 560, 590], thumb: [330, 190, 340, 430], len: 13, poster: 4,
    init: function (s, S) { S.y = 200; },
    step: function (s, S, t, dt) {
      S.y = lerp(180, 405, smooth(ramp(t, 0.8, 2.2)));
      if (s.at('ign', 0.7)) s.snd('whoosh', { dur: 0.6 });
      if (s.at('jar', 2)) { s.snd('roar', { dur: 6.5, gain: 0.7 }); s.flash(0.2, '90,120,255'); }
      var on = ramp(t, 0.7, 1) * (1 - ramp(t, 9, 10)), big = ramp(t, 1.9, 2.5), i;
      for (i = s.n((6 + 24 * big) * on, dt); i > 0; i--) ember(s, 500 + R(-28, 28), S.y - 16, pick(['70,110,255', '130,90,255', '90,190,255']), { s: R(6, 16), vy: R(-170, -60) });
      for (i = s.n(7 * on * big, dt); i > 0; i--) smoke(s, 500 + R(-30, 30), S.y - 130, '160,170,230', { al: 0.16, vy: R(-40, -10), life: 1.4 });
    },
    draw: function (s, c, S, t) {
      var on = ramp(t, 0.7, 1) * (1 - ramp(t, 9, 10)), big = ramp(t, 1.9, 2.5);
      bench(c);
      var path = function () { beakerPath(c, 500, FLOOR, 270, 380, 40); };
      glassBack(c, path);
      c.globalCompositeOperation = 'lighter';
      s.glow(c, 500, S.y - 40, 330, '60,90,255', (0.2 + 0.4 * big) * on);
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = '#aab2d8'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(500 + 52, S.y - 270); c.lineTo(500 + 52, S.y - 6); c.lineTo(500 + 36, S.y + 6); c.stroke();
      c.fillStyle = '#8f96c0'; c.beginPath(); c.arc(500, S.y, 38, 0, Math.PI); c.fill();
      c.fillStyle = on > 0.1 ? '#c98a1e' : '#ffd23f'; c.beginPath(); c.ellipse(500, S.y, 33, 9, 0, 0, TAU); c.fill();
      if (on > 0.02) {
        c.globalCompositeOperation = 'lighter';
        var h = 54 + 120 * big;
        flame(c, 500, S.y, h * on, 70 + 20 * big, [50, 90, 255], 0.9, t, 1);
        flame(c, 482, S.y, h * 0.72 * on, 46, [120, 70, 255], 0.75, t * 1.3, 4);
        flame(c, 518, S.y, h * 0.66 * on, 46, [40, 160, 255], 0.75, t * 1.2, 8);
        flame(c, 500, S.y, h * 0.42 * on, 34, [190, 225, 255], 0.85, t * 1.6, 12);
        c.globalCompositeOperation = 'source-over';
      }
      s.parts(c, 1);
      glassFront(c, path, 365, FLOOR - 380, 380, 270);
      text(c, 'O₂', 578, 270, 34, 'rgba(190,220,255,.75)');
      if (t < 1.3) { var m = smooth(ramp(t, 0.05, 0.7)); match(c, s, lerp(260, 496, m), lerp(300, S.y + 2, m), t, -130, 60); }
    }
  };
})();
