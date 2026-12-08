/* microscenes.js — рисунки препаратов для раздела «Микроскоп».
   Всё рисуется кодом на canvas: это наглядные модели, а не фотографии.
   Координаты: центр окуляра — (0, 0), видимый круг имеет радиус 500, рисовать нужно до ±750 (препарат можно двигать).
   Функция уровня получает (c, k): k.t — время в секундах, k.a — ход опыта 0…1, k.seed — номер препарата,
   k.layer(имя, функция) — нарисовать один раз и дальше показывать готовую картинку, k.mem — память уровня. */
(function (G) {
  'use strict';
  var HL = G.HL = G.HL || {};
  var TAU = Math.PI * 2, R = 750;

  /* ---------- общие помощники ---------- */
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rgb(c1, c2, t, al) {
    return 'rgba(' + Math.round(lerp(c1[0], c2[0], t)) + ',' + Math.round(lerp(c1[1], c2[1], t)) + ',' + Math.round(lerp(c1[2], c2[2], t)) + ',' + (al === undefined ? 1 : al) + ')';
  }
  function bg(c, inner, outer) {
    var g = c.createRadialGradient(0, 0, 40, 0, 0, 760);
    g.addColorStop(0, inner); g.addColorStop(1, outer);
    c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R);
  }
  function disc(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
  function ring(c, x, y, r, w, col) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
  function oval(c, x, y, rx, ry, rot, fill, stroke, w) {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = w || 3; c.strokeStyle = stroke; c.stroke(); }
  }
  function path(c, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); }
  function poly(c, pts, fill, stroke, w) {
    path(c, pts);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = w || 3; c.lineJoin = 'round'; c.strokeStyle = stroke; c.stroke(); }
  }
  function line(c, x1, y1, x2, y2, w, col) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); }
  /* неровный многоугольник — крупинка, чешуйка, камень */
  function blob(rnd, x, y, r, n, jit, sq) {
    var pts = [], i, a, rr, a0 = rnd() * TAU;
    for (i = 0; i < n; i++) { a = a0 + i / n * TAU; rr = r * (1 - jit + rnd() * jit * 2); pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * (sq || 1)]); }
    return pts;
  }
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), v = [n >> 16, (n >> 8) & 255, n & 255], to = k < 0 ? 0 : 255, p = Math.abs(k);
    return 'rgb(' + v.map(function (x) { return Math.round(x + (to - x) * p); }).join(',') + ')';
  }
  /* шарик-атом: картинка рисуется один раз на каждый цвет */
  var sprites = {};
  function sprite(col) {
    if (sprites[col]) return sprites[col];
    var s = document.createElement('canvas');
    s.width = s.height = 128;
    var x = s.getContext('2d'), g = x.createRadialGradient(46, 40, 3, 64, 64, 64);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, col); g.addColorStop(1, shade(col, -0.62));
    x.fillStyle = g; x.beginPath(); x.arc(64, 64, 63, 0, TAU); x.fill();
    return (sprites[col] = s);
  }
  function ball(c, x, y, r, col) { c.drawImage(sprite(col), x - r, y - r, 2 * r, 2 * r); }
  function text(c, s, x, y, size, col) {
    c.font = '800 ' + size + 'px "Manrope","Segoe UI",system-ui,sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col || '#fff'; c.fillText(s, x, y);
  }
  function note(c, s, x, y, size) {
    c.font = '800 ' + size + 'px "Manrope","Segoe UI",system-ui,sans-serif';
    var w = c.measureText(s).width + size * 1.4, h = size * 1.8, r = h / 2;
    c.beginPath();
    c.moveTo(x - w / 2 + r, y - h / 2);
    c.arcTo(x + w / 2, y - h / 2, x + w / 2, y + h / 2, r);
    c.arcTo(x + w / 2, y + h / 2, x - w / 2, y + h / 2, r);
    c.arcTo(x - w / 2, y + h / 2, x - w / 2, y - h / 2, r);
    c.arcTo(x - w / 2, y - h / 2, x + w / 2, y - h / 2, r);
    c.fillStyle = 'rgba(8,10,30,.72)'; c.fill();
    text(c, s, x, y + 1, size, '#eef0ff');
  }
  var AT = { Na: '#9b72ff', Cl: '#4cc96a', Cu: '#2f86e8', S: '#f0c83a', O: '#f0524a', H: '#e8ecff', C: '#7d8296', Ca: '#4fb89a', Ag: '#c8cedd', CuM: '#d8854c', I: '#9046d8', white: '#c9d0da', e: '#ffe14d' };
  /* молекула воды: ang — куда «смотрят» атомы водорода */
  function water(c, x, y, ang, s) {
    var d = 34 * s, h = 0.912;
    ball(c, x + Math.cos(ang - h) * d, y + Math.sin(ang - h) * d, 16 * s, AT.H);
    ball(c, x + Math.cos(ang + h) * d, y + Math.sin(ang + h) * d, 16 * s, AT.H);
    ball(c, x, y, 29 * s, AT.O);
  }
  function co2(c, x, y, ang, s) {
    var dx = Math.cos(ang) * 50 * s, dy = Math.sin(ang) * 50 * s;
    ball(c, x - dx, y - dy, 28 * s, AT.O); ball(c, x + dx, y + dy, 28 * s, AT.O); ball(c, x, y, 28 * s, AT.C);
  }
  function darkBg(c) { bg(c, '#252c63', '#080a1e'); }
  /* пузырёк, как он виден в световой микроскоп: тёмный край и яркая середина */
  function bubble(c, x, y, r) {
    if (r < 1.5) return;
    disc(c, x, y, r, 'rgba(255,255,255,.55)');
    ring(c, x, y, r * 0.9, r * 0.2, 'rgba(38,46,60,.72)');
    disc(c, x - r * 0.28, y - r * 0.3, r * 0.2, 'rgba(255,255,255,.95)');
  }
  /* стол и часовое стекло для вида «простым глазом» */
  function table(c) {
    bg(c, '#454e7a', '#12152e');
    oval(c, 0, 190, 470, 150, 0, 'rgba(0,0,0,.32)');
  }
  function dish(c, x, y, rx, ry) {
    oval(c, x, y, rx, ry, 0, 'rgba(170,205,255,.13)', 'rgba(225,238,255,.65)', 6);
    oval(c, x, y + 8, rx * 0.86, ry * 0.8, 0, null, 'rgba(225,238,255,.22)', 4);
    c.beginPath(); c.ellipse(x, y, rx * 0.94, ry * 0.9, 0, Math.PI * 1.05, Math.PI * 1.4);
    c.lineWidth = 11; c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineCap = 'round'; c.stroke();
  }
  /* неподвижная картинка: пока опыт не идёт, рисуется один раз */
  function still(c, k, name, fn) {
    if (k.a === 0) k.layer(name, fn); else if (k.a === 1) k.layer(name + '!', fn); else fn(c);
  }

  var S = HL.microScenes = {};

  /* =================================== СОЛЬ =================================== */
  function saltCube(c, x, y, s, rot, q) {
    var side = s * (1 - q);
    if (side < 6) return;
    c.save();
    c.translate(x, y); c.rotate(rot); c.globalAlpha = 1 - q * q * q;
    var h = side / 2, d = side * 0.26, r = q * h * 0.9;
    function face() {
      c.beginPath(); c.moveTo(-h + r, -h);
      c.arcTo(h, -h, h, h, r); c.arcTo(h, h, -h, h, r); c.arcTo(-h, h, -h, -h, r); c.arcTo(-h, -h, h, -h, r); c.closePath();
    }
    oval(c, d, d + 4, h * 1.12, h * 1.12, 0, 'rgba(60,75,90,.12)');
    if (q < 0.4) {
      poly(c, [[h, -h], [h + d, -h + d], [h + d, h + d], [h, h]], 'rgba(105,130,155,.46)', 'rgba(52,66,86,.85)', 4);
      poly(c, [[-h, h], [h, h], [h + d, h + d], [-h + d, h + d]], 'rgba(140,166,190,.4)', 'rgba(52,66,86,.85)', 4);
    }
    var g = c.createLinearGradient(-h, -h, h, h);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.55, 'rgba(214,230,240,.62)'); g.addColorStop(1, 'rgba(170,196,214,.6)');
    face(); c.fillStyle = g; c.fill(); c.lineWidth = 5; c.strokeStyle = 'rgba(48,62,82,.9)'; c.stroke();
    c.lineWidth = 3; c.strokeStyle = 'rgba(80,100,124,.42)';
    c.strokeRect(-h * 0.62, -h * 0.62, h * 1.24, h * 1.24);
    c.strokeRect(-h * 0.3, -h * 0.3, h * 0.6, h * 0.6);
    line(c, -h * 0.82, -h * 0.82, -h * 0.2, -h * 0.82, 6, 'rgba(255,255,255,.95)');
    c.restore();
  }
  S.salt = [
    function (c, k) {
      still(c, k, 'eye', function (c) {
        var rnd = rng(7), i, x, y, hgt, s, a = k.a;
        table(c);
        dish(c, 0, 120, 420, 175);
        if (a > 0) oval(c, 0, 130, 90 + 250 * a, 40 + 100 * a, 0, 'rgba(120,180,255,' + 0.28 * a + ')');
        c.globalAlpha = 1 - ease(0.1, 0.95, a);
        for (i = 0; i < 1500; i++) {
          x = (rnd() + rnd() + rnd() - 1.5) * 190;
          hgt = Math.max(0, 1 - Math.abs(x) / 255) * 170 * (1 - a * 0.6);
          y = 165 - rnd() * hgt + (rnd() - 0.5) * 34;
          s = 5 + rnd() * 8;
          var w = Math.round(rnd() * 40);
          c.fillStyle = 'rgb(' + (212 + w) + ',' + (217 + w) + ',' + Math.min(255, 228 + w) + ')';
          c.save(); c.translate(x, y); c.rotate(rnd() * 1.6); c.fillRect(-s / 2, -s / 2, s, s); c.restore();
        }
        for (i = 0; i < 40; i++) { x = (rnd() - 0.5) * 640; y = 140 + (rnd() - 0.5) * 150; s = 5 + rnd() * 7; c.fillStyle = '#e9edf6'; c.fillRect(x, y, s, s); }
        c.globalAlpha = 1;
      });
    },
    function (c, k) {
      still(c, k, 'x40', function (c) {
        var rnd = rng(11), a = k.a, i, x, y, s, rot, d;
        bg(c, '#faf9f2', '#c6cdd1');
        if (a > 0) { disc(c, -620, -420, a * 1900, 'rgba(70,150,235,.13)'); ring(c, -620, -420, a * 1900, 14, 'rgba(70,140,220,' + 0.35 * (1 - a) + ')'); }
        var list = [[0, 0, 215, 0.16]];
        for (i = 0; i < 70 && list.length < 22; i++) {
          x = (rnd() - 0.5) * 1300; y = (rnd() - 0.5) * 1300; s = 70 + rnd() * 105; rot = rnd() * 1.6;
          if (list.every(function (p) { return Math.hypot(p[0] - x, p[1] - y) > (p[2] + s) * 0.68; })) list.push([x, y, s, rot]);
        }
        for (i = 0; i < 90; i++) { x = (rnd() - 0.5) * 1400; y = (rnd() - 0.5) * 1400; s = 8 + rnd() * 22; saltCube(c, x, y, s, rnd() * 1.6, ease(0.05, 0.3, a)); }
        list.forEach(function (p, n) {
          d = clamp(Math.hypot(p[0] + 620, p[1] + 420) / 1800, 0, 0.55);
          saltCube(c, p[0], p[1], p[2], p[3], ease(d, d + (n ? 0.35 : 0.5), a));
        });
      });
    },
    function (c, k) {
      still(c, k, 'x400', function (c) {
        var rnd = rng(23), a = k.a, i, s, r, x, y;
        bg(c, '#eef1ec', '#b9c2c9');
        if (a > 0) { c.fillStyle = 'rgba(70,150,235,' + 0.16 * ease(0, 0.3, a) + ')'; c.fillRect(-R, -R, 2 * R, 2 * R); }
        c.save();
        c.rotate(0.13);
        var shrink = 1 - 0.82 * ease(0.15, 1, a);
        c.scale(shrink, shrink);
        function sq(side, ox, oy, rad) {
          var h = side / 2; rad = Math.min(rad, h);
          c.beginPath(); c.moveTo(ox - h + rad, oy - h);
          c.arcTo(ox + h, oy - h, ox + h, oy + h, rad); c.arcTo(ox + h, oy + h, ox - h, oy + h, rad);
          c.arcTo(ox - h, oy + h, ox - h, oy - h, rad); c.arcTo(ox - h, oy - h, ox + h, oy - h, rad); c.closePath();
        }
        var round = 6 + 320 * ease(0, 0.8, a);
        var g = c.createLinearGradient(-500, -500, 500, 500);
        g.addColorStop(0, '#fbfdfd'); g.addColorStop(1, '#c6d6df');
        sq(980, 0, 0, round); c.fillStyle = g; c.fill(); c.lineWidth = 12; c.strokeStyle = 'rgba(52,70,92,.85)'; c.stroke();
        for (i = 1; i < 9; i++) {
          s = 980 - i * 108; var ox = (rnd() - 0.5) * 22 + i * 4, oy = (rnd() - 0.5) * 22 - i * 2;
          sq(s, ox + 5, oy + 5, round); c.lineWidth = 7; c.strokeStyle = 'rgba(255,255,255,.95)'; c.stroke();
          sq(s, ox, oy, round); c.fillStyle = 'rgba(150,185,205,.07)'; c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(60,82,106,.55)'; c.stroke();
        }
        for (i = 0; i < 70; i++) {
          x = (rnd() - 0.5) * 900; y = (rnd() - 0.5) * 900; r = 3 + rnd() * 10 + a * 22 * rnd();
          disc(c, x, y, r, 'rgba(110,135,160,.28)'); ring(c, x, y, r, 2.5, 'rgba(50,70,95,.55)');
        }
        c.restore();
      });
    },
    function (c, k) {
      var d = 94, t = k.t, a = k.a, rnd = rng(31), i, j, free = [];
      darkBg(c);
      var ions = [];
      for (j = -7; j <= 7; j++) for (i = -7; i <= 7; i++) {
        var cl = ((i + j) & 1) === 0, hx = i * d, hy = j * d;
        var delay = clamp((560 - hx + hy * 0.45) / 1500, 0, 1) * 0.62 + rnd() * 0.07;
        var p = ease(delay, delay + 0.3, a), ph = rnd() * TAU;
        var x = hx * (1 + 1.25 * p) + Math.sin(t * 1.3 + ph) * 26 * p + Math.sin(t * 9 + ph * 3) * 2.2;
        var y = hy * (1 + 1.25 * p) + Math.cos(t * 1.1 + ph * 2) * 26 * p + Math.cos(t * 8 + ph * 5) * 2.2;
        if (Math.abs(x) < 800 && Math.abs(y) < 800) ions.push({ x: x, y: y, p: p, cl: cl, i: i, j: j, ph: ph });
      }
      c.globalAlpha = 1;
      for (i = 0; i < ions.length; i++) {
        var n = ions[i];
        if (n.p < 0.05) {
          if (n.i < 7) line(c, n.x, n.y, n.x + d, n.y, 5, 'rgba(190,200,255,.16)');
          if (n.j < 7) line(c, n.x, n.y, n.x, n.y + d, 5, 'rgba(190,200,255,.16)');
        }
      }
      ions.forEach(function (n) {
        var r = n.cl ? 56 : 34;
        if (n.p > 0.02) {
          c.globalAlpha = n.p;
          for (var w = 0; w < 3; w++) {
            var ang = n.ph + w * TAU / 3 + t * 0.25, dist = r + (n.cl ? 34 : 21);
            /* к катиону вода поворачивается кислородом, к аниону — водородом */
            water(c, n.x + Math.cos(ang) * dist, n.y + Math.sin(ang) * dist, n.cl ? ang + Math.PI : ang, 0.56);
          }
          c.globalAlpha = 1;
        }
        ball(c, n.x, n.y, r, n.cl ? AT.Cl : AT.Na);
        if (Math.abs(n.i) <= 1 && Math.abs(n.j) <= 1) text(c, n.cl ? 'Cl⁻' : 'Na⁺', n.x, n.y + 2, n.cl ? 32 : 26, n.cl ? '#06230f' : '#150a33');
      });
      if (a > 0) {
        var fr = rng(77);
        c.globalAlpha = ease(0, 0.35, a) * 0.85;
        for (i = 0; i < 18; i++) {
          var fx = (fr() - 0.5) * 1400 + Math.sin(t * (0.5 + fr()) + i) * 45, fy = (fr() - 0.5) * 1400 + Math.cos(t * (0.4 + fr()) + i * 2) * 45;
          if (fx > 560 - 1500 * a) water(c, fx, fy, t * (fr() - 0.5) * 2 + i, 0.52);
        }
        c.globalAlpha = 1;
      }
    }
  ];

  /* =================================== МЕДНЫЙ КУПОРОС =================================== */
  var BLUE = [40, 128, 220], PALE = [228, 231, 233];
  function vitriol(c, x, y, s, rot, q, alpha) {
    var base = [[-0.95, -0.35], [-0.38, -0.72], [0.72, -0.56], [0.98, 0.3], [0.38, 0.74], [-0.74, 0.56]];
    var co = Math.cos(rot), si = Math.sin(rot);
    var out = base.map(function (p) { return [x + (p[0] * co - p[1] * si) * s, y + (p[0] * si + p[1] * co) * s]; });
    var inn = base.map(function (p) { var px = p[0] * 0.56 + 0.07, py = p[1] * 0.56 - 0.09; return [x + (px * co - py * si) * s, y + (px * si + py * co) * s]; });
    oval(c, x + s * 0.14, y + s * 0.18, s, s * 0.7, rot, 'rgba(30,50,90,.13)');
    poly(c, out, rgb(BLUE, PALE, q, alpha), rgb([16, 60, 130], [150, 155, 162], q), Math.max(2, s * 0.022));
    for (var i = 0; i < 6; i++) {
      var j = (i + 1) % 6;
      poly(c, [out[i], out[j], inn[j], inn[i]], 'rgba(' + (i < 2 || i === 5 ? '255,255,255,' + 0.2 : '0,30,90,' + 0.14 * (1 - q)) + ')', rgb([20, 70, 145], [165, 170, 178], q, 0.55), Math.max(1, s * 0.01));
    }
    poly(c, inn, rgb([130, 196, 250], [246, 247, 248], q, alpha * 0.75), null);
    if (q > 0.55) {
      var rnd = rng(Math.round(s * 7 + x));
      c.globalAlpha = (q - 0.55) / 0.45;
      for (i = 0; i < 7; i++) line(c, x + (rnd() - 0.5) * s, y + (rnd() - 0.5) * s * 0.7, x + (rnd() - 0.5) * s, y + (rnd() - 0.5) * s * 0.7, Math.max(1.5, s * 0.012), 'rgba(120,125,135,.75)');
      c.globalAlpha = 1;
    }
  }
  function steam(c, t, a, n, y0) {
    if (a <= 0 || a >= 1) return;
    var rnd = rng(5), i, k = Math.sin(a * Math.PI);
    for (i = 0; i < n; i++) {
      var ph = (t * (0.18 + rnd() * 0.2) + rnd()) % 1, x = (rnd() - 0.5) * 760 + Math.sin(t * 2 + i) * 30, y = y0 - ph * 640;
      disc(c, x, y, 18 + ph * 60, 'rgba(255,255,255,' + (0.35 * k * (1 - ph)).toFixed(3) + ')');
    }
  }
  S.cuso4 = [
    function (c, k) {
      table(c);
      var a = k.a, rnd = rng(13), i;
      if (a > 0 && a < 1) {
        for (i = 0; i < 5; i++) {
          var fx = -160 + i * 80, h = 90 + Math.sin(k.t * 13 + i * 2) * 22;
          oval(c, fx, 330 - h / 2, 26, h / 2, 0, 'rgba(255,150,40,.7)');
          oval(c, fx, 340 - h / 3, 12, h / 3, 0, 'rgba(255,235,150,.9)');
        }
      }
      dish(c, 0, 120, 420, 175);
      for (i = 0; i < 420; i++) disc(c, (rnd() + rnd() - 1) * 280, 130 + (rnd() - 0.5) * 150, 4 + rnd() * 6, rgb(BLUE, PALE, ease(0.1, 0.8, a), 0.95));
      for (i = 0; i < 15; i++) vitriol(c, (rnd() - 0.5) * 440, 100 + (rnd() - 0.5) * 150, 34 + rnd() * 48, rnd() * TAU, ease(rnd() * 0.35, 0.65 + rnd() * 0.35, a), 0.96);
      steam(c, k.t, a, 22, 80);
    },
    function (c, k) {
      still(c, k, 'x40', function (c) {
        var rnd = rng(17), i, x, y, s, placed = [[0, 0, 270]];
        bg(c, '#f6f8fc', '#c4d0e2');
        for (i = 0; i < 60; i++) { x = (rnd() - 0.5) * 1400; y = (rnd() - 0.5) * 1400; vitriol(c, x, y, 14 + rnd() * 30, rnd() * TAU, ease(0, 0.5, k.a), 0.85); }
        for (i = 0; i < 80 && placed.length < 11; i++) {
          x = (rnd() - 0.5) * 1200; y = (rnd() - 0.5) * 1200; s = 80 + rnd() * 120;
          if (placed.every(function (p) { return Math.hypot(p[0] - x, p[1] - y) > (p[2] + s) * 0.78; })) placed.push([x, y, s]);
        }
        placed.forEach(function (p, n) { var d = rnd() * 0.3; vitriol(c, p[0], p[1], p[2], n ? rnd() * TAU : -0.35, ease(d, d + 0.65, k.a), 0.82); });
      });
      steam(c, k.t, k.a, 16, 300);
    },
    function (c, k) {
      still(c, k, 'x400', function (c) {
        var q = ease(0.05, 0.9, k.a), rnd = rng(19), i, o;
        bg(c, '#f3f6fb', '#c3cfe2');
        var face = [[-760, -200], [60, -520], [520, -230], [760, 360], [200, 760], [-760, 760]];
        poly(c, face, rgb([58, 142, 226], [232, 234, 236], q, 0.92), rgb([14, 56, 124], [150, 155, 162], q), 10);
        var sheen = c.createLinearGradient(-400, -500, 500, 600);
        sheen.addColorStop(0, 'rgba(255,255,255,.38)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(6,26,80,' + 0.4 * (1 - q) + ')');
        poly(c, face, sheen);
        for (i = 1; i < 12; i++) {
          o = i * 62;
          c.beginPath(); c.moveTo(-760, -200 + o); c.lineTo(60 - o * 0.25, -520 + o * 1.05); c.lineTo(520 - o * 0.9, -230 + o * 0.8); c.lineTo(760 - o, 360 + o * 0.35);
          c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,' + 0.42 * (1 - q * 0.4) + ')'; c.stroke();
          c.translate(0, 8); c.lineWidth = 4; c.strokeStyle = rgb([16, 66, 140], [160, 164, 170], q, 0.55); c.stroke(); c.translate(0, -8);
        }
        for (i = 0; i < 900 * q; i++) disc(c, (rnd() - 0.5) * 1100, (rnd() - 0.2) * 950, 4 + rnd() * 11, rnd() < 0.5 ? 'rgba(255,255,255,.85)' : 'rgba(165,170,178,.6)');
      });
      steam(c, k.t, k.a, 14, 300);
    },
    function (c, k) {
      darkBg(c);
      var t = k.t, a = k.a, rnd = rng(41), i, j, s, w;
      var P = 372, list = [];
      for (j = -2; j <= 2; j++) for (i = -3; i <= 3; i++) {
        var x = i * P + (j & 1 ? P / 2 : 0), y = j * 318;
        if (Math.abs(x) < 900) list.push([x, y, rnd()]);
      }
      function sulfate(x, y, withText) {
        for (s = 0; s < 3; s++) { var an = -Math.PI / 2 + s * TAU / 3 + 0.5; line(c, x, y, x + Math.cos(an) * 60, y + Math.sin(an) * 60, 10, 'rgba(255,220,120,.5)'); ball(c, x + Math.cos(an) * 64, y + Math.sin(an) * 64, 31, AT.O); }
        ball(c, x, y, 33, AT.S); ball(c, x + 14, y + 22, 24, AT.O);
        if (withText) note(c, 'SO₄²⁻', x, y + 98, 26);
      }
      list.forEach(function (u, n) {
        var x = u[0] + Math.sin(t * 7 + n) * 2, y = u[1] + Math.cos(t * 6 + n * 2) * 2;
        var p = ease(u[2] * 0.4, u[2] * 0.4 + 0.5, a);
        var centre = Math.hypot(u[0], u[1]) < 100;
        /* пятая молекула воды: держится водородными связями между ионами */
        var fx = x + 186, fy = y + 150;
        if (p < 0.1) {
          c.setLineDash([9, 12]);
          line(c, fx, fy, x + 70, y + 66, 4, 'rgba(200,220,255,.55)'); line(c, fx, fy, x + 186, y + 66, 4, 'rgba(200,220,255,.55)');
          c.setLineDash([]);
        }
        sulfate(x + 186, y, centre);
        for (w = 0; w < 4; w++) {
          var an = Math.PI / 4 + w * TAU / 4, wx = x + Math.cos(an) * 90, wy = y + Math.sin(an) * 90;
          var q = ease(u[2] * 0.4 + w * 0.04, u[2] * 0.4 + 0.45 + w * 0.04, a);
          if (q < 0.04) line(c, x, y, wx, wy, 6, 'rgba(140,190,255,.45)');
          c.globalAlpha = 1 - ease(0.6, 1, q);
          water(c, wx + Math.cos(an) * q * 120 + Math.sin(t * 3 + w + n) * 16 * q, wy - q * q * 760, an, 0.82);
          c.globalAlpha = 1;
        }
        c.globalAlpha = 1 - ease(0.6, 1, p);
        water(c, fx + Math.sin(t * 2.6 + n) * 20 * p, fy - p * p * 760, -Math.PI / 2, 0.82);
        c.globalAlpha = 1;
        ball(c, x, y, 44, AT.Cu);
        if (p > 0) { c.globalAlpha = p; ball(c, x, y, 44, AT.white); c.globalAlpha = 1; }
        if (centre) text(c, 'Cu²⁺', x, y + 2, 29, p > 0.5 ? '#20242c' : '#fff');
      });
    }
  ];

  /* =================================== СНЕЖИНКА =================================== */
  function flakeSpec(seed) {
    var rnd = rng(seed * 977 + 3), n = 3 + Math.floor(rnd() * 4), br = [], i, s = 0.2 + rnd() * 0.1;
    for (i = 0; i < n && s < 0.9; i++) {
      br.push({ s: s, l: Math.min(0.46, (1 - s) * (0.35 + rnd() * 0.7)), w: 0.6 + rnd() * 0.7, sub: rnd() < 0.55 });
      s += 0.09 + rnd() * 0.15;
    }
    return { br: br, plate: 0.12 + rnd() * 0.18, w: 0.04 + rnd() * 0.025, tip: 0.04 + rnd() * 0.09, star: rnd() < 0.5 };
  }
  function ice(c, x1, y1, x2, y2, w1, w2) {
    var a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a), L = Math.hypot(x2 - x1, y2 - y1);
    var tx = x2 + Math.cos(a) * w2 * 1.4, ty = y2 + Math.sin(a) * w2 * 1.4;
    poly(c, [[x1 + nx * w1, y1 + ny * w1], [x2 + nx * w2, y2 + ny * w2], [tx, ty], [x2 - nx * w2, y2 - ny * w2], [x1 - nx * w1, y1 - ny * w1]], 'rgba(206,234,255,.9)', 'rgba(255,255,255,.95)', Math.max(1, w1 * 0.13));
    if (L > 24) line(c, x1, y1, x2 - Math.cos(a) * L * 0.06, y2 - Math.sin(a) * L * 0.06, Math.max(1, w1 * 0.16), 'rgba(90,150,225,.55)');
  }
  function flake(c, x, y, r, f, rot) {
    var i, w = r * f.w;
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    for (i = 0; i < 6; i++) {
      c.rotate(TAU / 6);
      ice(c, 0, 0, r * 0.94, 0, w, w * 0.45);
      f.br.forEach(function (b) {
        [-1, 1].forEach(function (side) {
          var bx = r * b.s, ex = bx + Math.cos(side * TAU / 6) * r * b.l, ey = Math.sin(side * TAU / 6) * r * b.l;
          ice(c, bx, 0, ex, ey, w * 0.52 * b.w, w * 0.2 * b.w);
          if (b.sub && b.l > 0.17) {
            var mx = (bx + ex) / 2, my = ey / 2;
            ice(c, mx, my, mx + r * b.l * 0.42, my, w * 0.24, w * 0.1);
          }
        });
      });
      var h = [], j;
      for (j = 0; j < 6; j++) h.push([r * 0.93 + Math.cos(j * TAU / 6) * r * f.tip, Math.sin(j * TAU / 6) * r * f.tip]);
      poly(c, h, 'rgba(220,242,255,.85)', 'rgba(255,255,255,.95)', Math.max(1, r * 0.006));
    }
    [1, 0.66, 0.36].forEach(function (m, n) {
      var pts = [], j;
      for (j = 0; j < 12; j++) {
        var rr = r * f.plate * m * (f.star && (j & 1) ? 0.72 : 1);
        if (!f.star && (j & 1)) continue;
        pts.push([Math.cos(j * TAU / 12) * rr, Math.sin(j * TAU / 12) * rr]);
      }
      poly(c, pts, n ? 'rgba(150,200,250,.25)' : 'rgba(214,240,255,.92)', 'rgba(255,255,255,.9)', Math.max(1, r * 0.007));
    });
    c.restore();
  }
  function drop(c, r, alpha) {
    var g = c.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.08, 0, 0, r);
    g.addColorStop(0, 'rgba(215,245,255,.85)'); g.addColorStop(0.6, 'rgba(110,180,235,.55)'); g.addColorStop(1, 'rgba(190,230,255,.85)');
    c.globalAlpha = alpha; disc(c, 0, 0, r, g); ring(c, 0, 0, r, r * 0.03, 'rgba(235,250,255,.8)');
    oval(c, -r * 0.34, -r * 0.4, r * 0.22, r * 0.12, -0.7, 'rgba(255,255,255,.85)');
    c.globalAlpha = 1;
  }
  S.snow = [
    function (c, k) {
      k.layer('cloth', function (c) {
        var rnd = rng(29), i, x, y;
        bg(c, '#7a2f4e', '#2c1024');
        for (i = 0; i < 2600; i++) {
          x = (rnd() - 0.5) * 1500; y = Math.floor((rnd() - 0.5) * 34) * 44 + (rnd() - 0.5) * 12;
          c.beginPath(); c.arc(x, y, 16 + rnd() * 10, 0.2, Math.PI - 0.2);
          c.lineWidth = 7 + rnd() * 5; c.lineCap = 'round';
          c.strokeStyle = rnd() < 0.5 ? 'rgba(170,70,105,.6)' : 'rgba(70,20,48,.65)'; c.stroke();
        }
      });
      var rnd = rng(37), i, a = k.a;
      for (i = 0; i < 14; i++) {
        var x = i ? (rnd() - 0.5) * 760 : 0, y = i ? (rnd() - 0.5) * 760 : 0, r = i ? 16 + rnd() * 26 : 62;
        var q = ease(rnd() * 0.3, 0.6 + rnd() * 0.4, a);
        if (q < 0.98) { c.globalAlpha = 1 - q; flake(c, x, y, r * (1 - 0.3 * q), flakeSpec(k.seed + i), rnd()); c.globalAlpha = 1; }
        if (q > 0.05) { c.save(); c.translate(x, y); drop(c, r * 0.55 * q, q); c.restore(); }
      }
    },
    function (c, k) {
      bg(c, '#2f5a93', '#071026');
      var a = k.a, q = ease(0.05, 0.85, a);
      var f = flakeSpec(k.seed);
      if (q < 1) {
        c.globalAlpha = 1 - ease(0.35, 1, q);
        c.save(); c.scale(1 - 0.28 * q, 1 - 0.28 * q);
        if (a === 0) k.layer('flake', function (c) { flake(c, 0, 0, 440, f, 0); });
        else flake(c, 0, 0, 440, f, 0);
        c.restore(); c.globalAlpha = 1;
      }
      if (q > 0.1) drop(c, 90 + 190 * q + Math.sin(k.t * 2) * 4 * q, ease(0.1, 0.8, q));
      var rnd = rng(43), i;
      for (i = 0; i < 26; i++) {
        var tw = 0.5 + 0.5 * Math.sin(k.t * (1 + rnd() * 2) + i);
        disc(c, (rnd() - 0.5) * 1100, (rnd() - 0.5) * 1100, 2 + rnd() * 3, 'rgba(220,240,255,' + (tw * 0.55 * (1 - q)).toFixed(3) + ')');
      }
    },
    function (c, k) {
      bg(c, '#26487c', '#060d20');
      var a = ease(0.05, 0.9, k.a);
      still(c, k, 'tip', function (c) {
        var f = flakeSpec(k.seed), rnd = rng(k.seed + 51), i;
        c.globalAlpha = 1 - 0.75 * a;
        ice(c, 0, 900, 0, -330, 150 - 40 * a, 74);
        f.br.slice(0, 4).forEach(function (b, n) {
          var y = 520 - n * 250;
          [-1, 1].forEach(function (side) {
            var ex = side * Math.sin(TAU / 6) * (230 + b.l * 500), ey = y - Math.cos(TAU / 6) * (230 + b.l * 500);
            ice(c, 0, y, ex * (1 - 0.3 * a), y + (ey - y) * (1 - 0.3 * a), 62 * b.w, 26 * b.w);
            ice(c, ex * 0.52, y + (ey - y) * 0.52, ex * 0.52, y + (ey - y) * 0.52 - 150 * b.w, 22, 9);
          });
        });
        for (i = 0; i < 9; i++) line(c, (i - 4) * 22, 760, (i - 4) * 9, -250, 4, 'rgba(70,130,215,.35)');
        for (i = 0; i < 34; i++) bubble(c, (rnd() - 0.5) * 170, -260 + rnd() * 960, 4 + rnd() * 13);
        c.globalAlpha = 1;
      });
      if (a > 0.05) { c.save(); c.translate(0, 120); drop(c, 120 + 300 * a, a * 0.9); c.restore(); }
    },
    function (c, k) {
      darkBg(c);
      var b = 112, t = k.t, a = k.a, rnd = rng(47), i, j, mols = [];
      var w3 = b * Math.sqrt(3) / 2;
      /* гексагональная сетка: у «верхних» молекул две водородные связи вниз и вбок, у «нижних» — одна */
      var DIR = { A: [[0, 1], [-0.866, -0.5]], B: [[-0.866, 0.5]] };
      for (j = -5; j <= 5; j++) for (i = -6; i <= 6; i++) {
        var ax = i * 2 * w3 + j * w3, ay = j * 1.5 * b;
        [['A', ax, ay], ['B', ax, ay + b]].forEach(function (m) {
          if (Math.abs(m[1]) > 760 || Math.abs(m[2]) > 760) return;
          var r1 = rnd(), r2 = rnd(), r3 = rnd();
          var p = ease(r1 * 0.5, r1 * 0.5 + 0.45, a);
          mols.push({
            type: m[0], p: p,
            x: m[1] + (r2 - 0.5) * 70 * p + Math.sin(t * (2 + r3 * 2) + r1 * 9) * (2 + 22 * p),
            y: m[2] + (r3 - 0.5) * 70 * p + Math.cos(t * (2 + r2 * 2) + r2 * 9) * (2 + 22 * p),
            rot: p * ((r2 - 0.5) * 4 + Math.sin(t * 1.6 + r3 * 9))
          });
        });
      }
      mols.forEach(function (m) {
        if (m.p > 0.6) return;
        c.setLineDash([8, 11]);
        c.globalAlpha = 1 - m.p / 0.6;
        DIR[m.type].forEach(function (d) { line(c, m.x + d[0] * b * 0.4, m.y + d[1] * b * 0.4, m.x + d[0] * b * 0.82, m.y + d[1] * b * 0.82, 5, 'rgba(180,215,255,.8)'); });
        c.setLineDash([]);
        c.globalAlpha = 1;
      });
      mols.forEach(function (m) {
        var co = Math.cos(m.rot), si = Math.sin(m.rot);
        DIR[m.type].forEach(function (d) { ball(c, m.x + (d[0] * co - d[1] * si) * b * 0.32, m.y + (d[0] * si + d[1] * co) * b * 0.32, 16, AT.H); });
        ball(c, m.x, m.y, 30, AT.O);
        if (m.type === 'B') ball(c, m.x + 13 * co, m.y + 13 * si - 13, 15, AT.H);
      });
    }
  ];

  /* =================================== ГРАФИТ =================================== */
  S.graphite = [
    function (c, k) {
      table(c);
      c.save();
      c.rotate(-0.12);
      c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-362, -272, 750, 580);
      c.fillStyle = '#f4efe2'; c.fillRect(-380, -290, 750, 580);
      var rnd = rng(53), i;
      for (i = 0; i < 6; i++) line(c, -380, -200 + i * 80, 370, -200 + i * 80, 2, 'rgba(110,150,210,.35)');
      for (i = 0; i < 90; i++) {
        var u = i / 90, x = -250 + u * 430 + Math.sin(u * 44) * 52, y = 60 - u * 80 + Math.cos(u * 44) * 62;
        var u2 = (i + 1) / 90, x2 = -250 + u2 * 430 + Math.sin(u2 * 44) * 52, y2 = 60 - u2 * 80 + Math.cos(u2 * 44) * 62;
        line(c, x, y, x2, y2, 8 + rnd() * 8, 'rgba(62,65,76,' + (0.55 + rnd() * 0.35) + ')');
      }
      c.restore();
      c.save();
      c.translate(214, -78); c.rotate(-0.72);
      c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(40, 8, 400, 66);
      poly(c, [[0, 0], [70, -34], [70, 34]], '#e7c491');
      poly(c, [[0, 0], [24, -12], [24, 12]], '#45474f');
      c.fillStyle = '#f2b52f'; c.fillRect(70, -34, 330, 68);
      c.fillStyle = '#ffd267'; c.fillRect(70, -34, 330, 20);
      c.fillStyle = '#c98c17'; c.fillRect(70, 14, 330, 20);
      c.fillStyle = '#b9c0cc'; c.fillRect(400, -34, 40, 68);
      c.fillStyle = '#e5737f'; c.fillRect(440, -34, 46, 68);
      c.restore();
    },
    function (c, k) {
      k.layer('paper', function (c) {
        var rnd = rng(59), i, x, y, a, L;
        bg(c, '#f4f1e8', '#cdc6b4');
        for (i = 0; i < 520; i++) {
          x = (rnd() - 0.5) * 1500; y = (rnd() - 0.5) * 1500; a = rnd() * Math.PI; L = 80 + rnd() * 260;
          c.beginPath(); c.moveTo(x, y);
          c.quadraticCurveTo(x + Math.cos(a + 0.7) * L * 0.55, y + Math.sin(a + 0.7) * L * 0.55, x + Math.cos(a) * L, y + Math.sin(a) * L);
          c.lineWidth = 6 + rnd() * 15; c.lineCap = 'round';
          c.strokeStyle = rnd() < 0.5 ? 'rgba(178,164,134,.34)' : 'rgba(255,253,246,.75)'; c.stroke();
        }
      });
      still(c, k, 'marks', function (c) {
        var rnd = rng(61), i, x, y, r;
        for (i = 0; i < 900; i++) {
          x = (rnd() - 0.5) * 1500;
          y = -x * 0.34 + (rnd() + rnd() + rnd() - 1.5) * 190;
          r = 5 + rnd() * 19;
          var moved = i % 3 === 0 ? k.a * (80 + rnd() * 190) : 0;
          var g = 62 + Math.floor(rnd() * 62);
          var pts = blob(rnd, x + moved, y - moved * 0.34, r, 6, 0.35, 0.62);
          poly(c, pts, 'rgba(' + g + ',' + (g + 3) + ',' + (g + 14) + ',.86)', 'rgba(30,32,42,.4)', 1.5);
          if (rnd() < 0.16) line(c, pts[0][0], pts[0][1], pts[2][0], pts[2][1], 3.5, 'rgba(228,234,248,.85)');
        }
      });
    },
    function (c, k) {
      still(c, k, 'sem', function (c) {
        var rnd = rng(67), i, x, y, r, n = 80;
        bg(c, '#333336', '#0b0b0c');
        for (i = 0; i < n; i++) {
          var top = i > n - 20;
          x = i === n - 1 ? 0 : (rnd() - 0.5) * 1300; y = i === n - 1 ? 0 : (rnd() - 0.5) * 1300;
          r = i === n - 1 ? 270 : 80 + rnd() * 170;
          var dx = top ? ease(0, 1, k.a) * (90 + rnd() * 140) : (rnd(), 0);
          var pts = blob(rnd, x + dx, y - dx * 0.25, r, 7, 0.28, 0.72);
          var lum = 52 + Math.floor(i / n * 96 + rnd() * 24);
          poly(c, pts.map(function (p) { return [p[0] + 18, p[1] + 26]; }), 'rgba(0,0,0,.5)');
          poly(c, pts.map(function (p) { return [p[0] + 5, p[1] + 15]; }), 'rgb(' + (lum - 34) + ',' + (lum - 34) + ',' + (lum - 32) + ')');
          var g = c.createLinearGradient(x - r, y - r, x + r, y + r);
          g.addColorStop(0, 'rgb(' + (lum + 48) + ',' + (lum + 48) + ',' + (lum + 50) + ')'); g.addColorStop(1, 'rgb(' + (lum - 18) + ',' + (lum - 18) + ',' + (lum - 16) + ')');
          poly(c, pts, g, 'rgba(236,236,240,.55)', 2.5);
          line(c, pts[0][0] * 0.6 + pts[3][0] * 0.4, pts[0][1] * 0.6 + pts[3][1] * 0.4, pts[1][0] * 0.7 + pts[4][0] * 0.3, pts[1][1] * 0.7 + pts[4][1] * 0.3, 2.5, 'rgba(255,255,255,.2)');
        }
        for (i = 0; i < 2600; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.2)'; c.fillRect((rnd() - 0.5) * 1500, (rnd() - 0.5) * 1500, 4, 4); }
      });
    },
    function (c, k) {
      darkBg(c);
      var b = 79, t = k.t, a = ease(0, 1, k.a), h = b * Math.sqrt(3);
      var LAYERS = [{ y: 255, dim: 0.62, off: 0, dx: 0 }, { y: 0, dim: 0.82, off: b, dx: 0 }, { y: -255, dim: 1, off: 0, dx: a * 340 }];
      function atoms(L) {
        var list = [], i, j;
        for (j = -1; j <= 1; j++) for (i = -8; i <= 8; i++) {
          var u = i * h + (j & 1 ? h / 2 : 0) + L.off * 0.5, v = j * 1.5 * b - 40;
          list.push([u, v, true], [u, v + b, false]);
        }
        return list.filter(function (p) { return Math.abs(p[1]) <= 200; });
      }
      function pr(L, p) { return [p[0] + p[1] * 0.42 + L.dx, L.y + p[1] * 0.46 + Math.sin(t * 5 + p[0] * 0.05 + p[1] * 0.07) * 1.4]; }
      LAYERS.forEach(function (L, n) {
        var list = atoms(L);
        c.globalAlpha = L.dim;
        list.forEach(function (p) {
          /* у каждого «первого» атома сетки три соседа — из этих связей и складываются шестиугольники */
          if (!p[2]) return;
          var q = pr(L, p);
          [[0, b], [h / 2, -b / 2], [-h / 2, -b / 2]].forEach(function (d) {
            var nb = [p[0] + d[0], p[1] + d[1]];
            if (Math.abs(nb[1]) > 200) return;
            var q2 = pr(L, nb);
            line(c, q[0], q[1], q2[0], q2[1], 10, '#7f89b4');
          });
        });
        list.forEach(function (p) { var q = pr(L, p); ball(c, q[0], q[1], 21 + p[1] * 0.02, '#9aa2bc'); });
        c.globalAlpha = 1;
        if (n < 2) {
          var up = LAYERS[n + 1], alpha = n === 1 ? Math.max(0, 1 - a * 2.4) : 1;
          if (alpha > 0) {
            c.setLineDash([7, 13]);
            for (var i = -4; i <= 4; i++) line(c, i * 2 * h, L.y - 34, i * 2 * h, up.y + 36, 4, 'rgba(255,215,110,' + 0.7 * alpha + ')');
            c.setLineDash([]);
          }
        }
      });
      note(c, 'внутри слоя связи крепкие', 0, -128, 28);
      note(c, 'между слоями — слабые', 0, 128, 28);
    }
  ];

  /* =================================== МЕЛ =================================== */
  function bubbles(c, t, a, n, seed, rmax, spread) {
    if (a <= 0) return;
    var rnd = rng(seed), i;
    var power = 1 - ease(0.82, 1, a) * 0.75;
    for (i = 0; i < n; i++) {
      var x = (rnd() - 0.5) * spread, y = (rnd() - 0.5) * spread, born = rnd(), sp = 0.25 + rnd() * 0.45;
      var ph = (t * sp + born) % 1;
      if (born * 0.35 > a) continue;
      bubble(c, x + Math.sin(t * 2 + i) * 6, y - ph * 170, (0.25 + ph * 0.75) * rmax * (0.4 + rnd() * 0.8) * power);
    }
  }
  function coccolith(c, x, y, r, tilt, rot, q, seed) {
    if (r < 8) return;
    var rnd = rng(seed), i, n = 26;
    c.save();
    c.translate(x, y); c.rotate(rot); c.scale(1, tilt);
    c.globalAlpha = 1 - q * q;
    disc(c, r * 0.1, r * 0.2, r * 1.04, 'rgba(0,0,0,.55)');
    disc(c, 0, r * 0.07, r, '#6d6d72');
    for (i = 0; i < n; i++) {
      var a0 = i / n * TAU, a1 = a0 + TAU / n * 0.84;
      var light = 0.5 + 0.5 * Math.cos(a0 - rot - 3.9);
      var v = Math.round(118 + light * 112);
      var rr = r * (0.96 + rnd() * 0.07);
      poly(c, [[Math.cos(a0) * r * 0.55, Math.sin(a0) * r * 0.55], [Math.cos(a0 + 0.05) * rr, Math.sin(a0 + 0.05) * rr], [Math.cos(a1 + 0.05) * rr, Math.sin(a1 + 0.05) * rr], [Math.cos(a1) * r * 0.55, Math.sin(a1) * r * 0.55]],
        'rgb(' + v + ',' + v + ',' + (v + 4) + ')', 'rgba(35,35,40,.7)', Math.max(1, r * 0.012));
    }
    disc(c, 0, 0, r * 0.57, '#c3c3c8');
    ring(c, 0, 0, r * 0.52, r * 0.06, '#e9e9ee');
    disc(c, 0, 0, r * 0.4, '#55555b');
    for (i = 0; i < 12; i++) line(c, Math.cos(i / 12 * TAU) * r * 0.16, Math.sin(i / 12 * TAU) * r * 0.16, Math.cos(i / 12 * TAU) * r * 0.39, Math.sin(i / 12 * TAU) * r * 0.39, r * 0.045, '#b9b9bf');
    disc(c, 0, 0, r * 0.17, '#2b2b30');
    line(c, -r * 0.16, 0, r * 0.16, 0, r * 0.045, '#d6d6db'); line(c, 0, -r * 0.16, 0, r * 0.16, r * 0.045, '#d6d6db');
    for (i = 0; i < 40 * q; i++) disc(c, (rnd() - 0.5) * r * 1.7, (rnd() - 0.5) * r * 1.7, r * (0.03 + rnd() * 0.09) * q, '#111114');
    c.restore();
  }
  S.chalk = [
    function (c, k) {
      table(c);
      k.layer('lump', function (c) {
        var rnd = rng(71), i;
        var pts = blob(rnd, -10, 30, 255, 13, 0.16, 0.78);
        poly(c, pts.map(function (p) { return [p[0] + 16, p[1] + 40]; }), 'rgba(0,0,0,.28)');
        var g = c.createLinearGradient(-230, -190, 220, 230);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#e6e4dc'); g.addColorStop(1, '#aeaca6');
        poly(c, pts, g);
        for (i = 0; i < pts.length; i += 2) poly(c, [pts[i], pts[(i + 1) % pts.length], [(rnd() - 0.5) * 150, (rnd() - 0.3) * 130]], i % 4 ? 'rgba(255,255,255,.42)' : 'rgba(110,108,100,.17)');
        for (i = 0; i < 300; i++) disc(c, (rnd() - 0.5) * 430, 30 + (rnd() - 0.5) * 320, 1.5 + rnd() * 4, 'rgba(130,126,115,.22)');
        for (i = 0; i < 130; i++) disc(c, (rnd() + rnd() - 1) * 390, 250 + rnd() * 60, 2 + rnd() * 6, '#e9e7df');
      });
      if (k.a > 0) { oval(c, 20, -80, 130 * ease(0, 0.2, k.a), 52 * ease(0, 0.2, k.a), 0, 'rgba(190,230,255,.35)'); c.save(); c.translate(20, -80); c.scale(1, 0.55); bubbles(c, k.t, k.a, 46, 73, 20, 240); c.restore(); }
    },
    function (c, k) {
      still(c, k, 'x400', function (c) {
        var rnd = rng(79), i, x, y, r;
        bg(c, '#f6f4ed', '#c9c5b8');
        for (i = 0; i < 1300; i++) {
          x = (rnd() - 0.5) * 1400; y = (rnd() - 0.5) * 1400; r = 4 + rnd() * rnd() * 30;
          var q = ease(rnd() * 0.5, rnd() * 0.5 + 0.5, k.a);
          var round = rnd() < 0.09 || i === 0;
          if (i === 0) { x = 0; y = 0; r = 14; }
          c.globalAlpha = 1 - q;
          if (round) { oval(c, x, y, 14, 12, rnd() * 3, 'rgba(205,202,190,.85)', 'rgba(70,68,60,.8)', 3); oval(c, x, y, 5, 4, 0, null, 'rgba(70,68,60,.7)', 2); }
          else poly(c, blob(rnd, x, y, r * (1 - q * 0.5), 5, 0.4), 'rgba(168,163,148,' + (0.35 + rnd() * 0.3) + ')', 'rgba(78,74,64,.55)', 1.6);
          c.globalAlpha = 1;
        }
      });
      bubbles(c, k.t, k.a, 56, 83, 56, 1100);
    },
    function (c, k) {
      still(c, k, 'sem', function (c) {
        var rnd = rng(89), i, a = k.a;
        bg(c, '#2a2a2e', '#0a0a0c');
        for (i = 0; i < 520; i++) {
          var v = 55 + Math.floor(rnd() * 105), pts = blob(rnd, (rnd() - 0.5) * 1450, (rnd() - 0.5) * 1450, 10 + rnd() * rnd() * 70, 5, 0.45);
          c.globalAlpha = 1 - ease(rnd() * 0.5, 1, a);
          poly(c, pts, 'rgb(' + v + ',' + v + ',' + (v + 4) + ')', 'rgba(215,215,220,.3)', 2);
        }
        c.globalAlpha = 1;
        [[-420, -300, 165, 0.7, 0.5], [390, -330, 190, 0.62, -0.7], [-380, 360, 205, 0.55, -0.2], [430, 280, 150, 0.85, 1.2], [60, -520, 130, 0.6, 0.3], [90, 520, 160, 0.72, -1], [-640, 30, 140, 0.5, 0.9], [640, -20, 150, 0.66, 0.1]].forEach(function (p, n) {
          var q = ease(n * 0.05, 0.55 + n * 0.05, a);
          coccolith(c, p[0], p[1], p[2] * (1 - 0.45 * q), p[3], p[4], q, 91 + n);
        });
        coccolith(c, 0, 0, 285 * (1 - 0.5 * ease(0.2, 1, a)), 0.8, -0.35, ease(0.35, 1, a), 99);
      });
    },
    function (c, k) {
      darkBg(c);
      var t = k.t, a = k.a, rnd = rng(97), i, j, s, P = 232;
      for (j = -3; j <= 3; j++) for (i = -4; i <= 4; i++) {
        var x = i * P + (j & 1 ? P / 2 : 0), y = j * 208;
        var r = rnd(), p = ease(r * 0.55, r * 0.55 + 0.42, a);
        var wob = Math.sin(t * 8 + i * 3 + j) * 2;
        /* чередуются ион кальция и карбонат-ион */
        var isCa = (((i + 2 * j) % 2) + 2) % 2 === 0;
        if (isCa) {
          var cx = x * (1 + 0.18 * p) + Math.sin(t * 1.4 + r * 9) * 24 * p, cy = y * (1 + 0.1 * p) + wob + Math.cos(t * 1.2 + r * 7) * 24 * p;
          ball(c, cx, cy, 50, AT.Ca);
          if (Math.hypot(x, y) < 300) text(c, 'Ca²⁺', cx, cy + 2, 30, '#05291d');
        } else {
          var rot = (j & 1 ? Math.PI / 3 : 0) - Math.PI / 2;
          if (p < 0.5) {
            c.globalAlpha = 1 - p * 2;
            for (s = 0; s < 3; s++) { var an = rot + s * TAU / 3; line(c, x, y + wob, x + Math.cos(an) * 58, y + wob + Math.sin(an) * 58, 12, 'rgba(190,200,235,.55)'); ball(c, x + Math.cos(an) * 66, y + wob + Math.sin(an) * 66, 33, AT.O); }
            ball(c, x, y + wob, 29, AT.C);
            c.globalAlpha = 1;
            if (Math.hypot(x, y) < 300 && p === 0) note(c, 'CO₃²⁻', x, y + 98, 24);
          }
          if (p > 0.15) {
            c.globalAlpha = ease(0.15, 0.45, p) * (1 - ease(0.75, 1, p));
            co2(c, x + Math.sin(t * 2 + r * 9) * 30, y - ease(0.25, 1, p) * 620, rot + t * 0.8, 0.9);
            c.globalAlpha = ease(0.15, 0.5, p);
            water(c, x + Math.sin(t * 1.7 + r * 5) * 28, y + Math.cos(t * 1.5 + r * 3) * 28, t * 0.6 + r * 9, 0.85);
            c.globalAlpha = 1;
          }
        }
      }
    }
  ];

  /* =================================== МОЛОКО =================================== */
  S.milk = [
    function (c, k) {
      table(c);
      var a = ease(0.05, 0.9, k.a), rnd = rng(101), i;
      oval(c, 0, 292, 180, 42, 0, 'rgba(0,0,0,.35)');
      path(c, [[-200, -190], [200, -190], [158, 280], [-158, 280]]);
      c.save(); c.clip();
      var g = c.createLinearGradient(-200, 0, 200, 0);
      g.addColorStop(0, '#d9dbe0'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(1, '#cfd1d9');
      c.fillStyle = g; c.fillRect(-220, -170, 440, 470);
      if (a > 0) {
        c.fillStyle = 'rgba(214,220,150,' + 0.55 * a + ')'; c.fillRect(-220, -170, 440, 470);
        for (i = 0; i < 150; i++) {
          var x = (rnd() - 0.5) * 360, y = -150 + rnd() * 420 * (0.35 + 0.65 * (1 - a)) + a * 140;
          disc(c, x, y, (10 + rnd() * 26) * a, rnd() < 0.5 ? '#fbfaf2' : '#ebe9dd');
        }
      }
      c.restore();
      oval(c, 0, -170, 197, 36, 0, a > 0.5 ? '#e9e7c4' : '#fbfbfd', 'rgba(255,255,255,.75)', 5);
      poly(c, [[-222, -285], [222, -285], [166, 290], [-166, 290]], 'rgba(190,215,255,.08)', 'rgba(225,238,255,.6)', 7);
      oval(c, 0, -285, 222, 38, 0, null, 'rgba(235,245,255,.75)', 6);
      line(c, -170, -240, -128, 240, 20, 'rgba(255,255,255,.3)');
    },
    function (c, k) {
      bg(c, '#f4f1e6', '#c6c2b4');
      var t = k.t, a = ease(0, 1, k.a), rnd = rng(103), i, cl = [];
      for (i = 0; i < 20; i++) cl.push([(rnd() - 0.5) * 1150, (rnd() - 0.5) * 1150]);
      for (i = 0; i < 1100; i++) {
        var x = (rnd() - 0.5) * 1400, y = (rnd() - 0.5) * 1400, r = 4 + rnd() * rnd() * 10, ph = rnd() * 40;
        if (a > 0) {
          var best = 0, bd = 1e9, j;
          for (j = 0; j < cl.length; j++) { var d = (cl[j][0] - x) * (cl[j][0] - x) + (cl[j][1] - y) * (cl[j][1] - y); if (d < bd) { bd = d; best = j; } }
          var pull = a * (0.62 + (i % 9) * 0.035);
          x = lerp(x, cl[best][0] + Math.cos(ph) * (ph % 37), pull); y = lerp(y, cl[best][1] + Math.sin(ph) * (ph % 37), pull);
        }
        var j2 = (1 - a * 0.85) * 26 / r;
        x += (Math.sin(t * 5.3 + ph) + Math.sin(t * 8.9 + ph * 3)) * j2;
        y += (Math.cos(t * 4.7 + ph * 2) + Math.cos(t * 9.7 + ph)) * j2;
        c.beginPath(); c.arc(x, y, r, 0, TAU);
        c.fillStyle = 'rgba(255,253,240,.9)'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = 'rgba(96,88,60,.72)'; c.stroke();
      }
    },
    function (c, k) {
      bg(c, '#f4f1e6', '#c2beb0');
      var t = k.t, a = ease(0, 1, k.a), rnd = rng(107), i, mem = k.mem, cl = [];
      for (i = 0; i < 7; i++) cl.push([(rnd() - 0.5) * 900, (rnd() - 0.5) * 900]);
      function globule(x, y, r) {
        var g = c.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r);
        g.addColorStop(0, 'rgba(255,255,246,1)'); g.addColorStop(0.65, 'rgba(238,230,190,.95)'); g.addColorStop(1, 'rgba(120,106,62,.95)');
        disc(c, x, y, r, g);
        ring(c, x, y, r, 2.5, 'rgba(70,62,34,.75)');
      }
      for (i = 0; i < 100; i++) {
        var x = (rnd() - 0.5) * 1350, y = (rnd() - 0.5) * 1350, r = 12 + rnd() * rnd() * 44, ph = rnd() * 40;
        if (Math.hypot(x, y) < 90) x += 170;
        if (a > 0) {
          var best = 0, bd = 1e9, j;
          for (j = 0; j < cl.length; j++) { var d = Math.hypot(cl[j][0] - x, cl[j][1] - y); if (d < bd) { bd = d; best = j; } }
          x = lerp(x, cl[best][0] + Math.cos(ph) * (20 + ph * 2.4), a * 0.9); y = lerp(y, cl[best][1] + Math.sin(ph) * (20 + ph * 2.4), a * 0.9);
        }
        var amp = (1 - a * 0.9) * 150 / (r + 10);
        x += (Math.sin(t * 2.3 + ph) + Math.sin(t * 5.1 + ph * 3) * 0.6) * amp;
        y += (Math.cos(t * 2.9 + ph * 2) + Math.cos(t * 4.3 + ph) * 0.6) * amp;
        globule(x, y, r);
      }
      /* капля со следом: случайное блуждание */
      if (!mem.pts) { mem.pts = [[0, 0]]; mem.last = t; }
      while (t - mem.last > 0.16) {
        mem.last += 0.16;
        if (t - mem.last > 3) mem.last = t;
        var p = mem.pts[mem.pts.length - 1], step = 44 * (1 - a * 0.92);
        var nx = p[0] + (Math.random() - 0.5) * 2 * step - p[0] * 0.06, ny = p[1] + (Math.random() - 0.5) * 2 * step - p[1] * 0.06;
        mem.pts.push([nx, ny]);
        if (mem.pts.length > 60) mem.pts.shift();
      }
      c.lineCap = 'round';
      for (i = 1; i < mem.pts.length; i++) line(c, mem.pts[i - 1][0], mem.pts[i - 1][1], mem.pts[i][0], mem.pts[i][1], 5, 'rgba(214,48,92,' + (i / mem.pts.length * 0.85).toFixed(3) + ')');
      var last = mem.pts[mem.pts.length - 1];
      globule(last[0], last[1], 22);
      ring(c, last[0], last[1], 34, 5, 'rgba(214,48,92,.9)');
    },
    function (c, k) {
      darkBg(c);
      var t = k.t, a = ease(0, 1, k.a), rnd = rng(109), i;
      var jx = Math.sin(t * 5.2) * 9 + Math.sin(t * 11.7) * 6, jy = Math.cos(t * 4.4) * 9 + Math.cos(t * 9.3) * 6;
      function surface(cx, cy, dir, seed) {
        var R0 = 1100, r2 = rng(seed), i;
        var g = c.createRadialGradient(cx, cy, R0 - 420, cx, cy, R0);
        g.addColorStop(0, '#8a6420'); g.addColorStop(1, '#e0b44a');
        disc(c, cx, cy, R0, g);
        c.save(); c.beginPath(); c.arc(cx, cy, R0 - 36, 0, TAU); c.clip();
        for (i = 0; i < 110; i++) {
          var x = cx + dir * (R0 - 40 - r2() * 520), y = (r2() - 0.5) * 1500, n;
          c.beginPath(); c.moveTo(x, y);
          for (n = 1; n < 8; n++) c.lineTo(x - dir * n * 30, y + (n & 1 ? 17 : -3) + Math.sin(t * 3 + i + n) * 3);
          c.lineWidth = 8; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,232,170,.55)'; c.stroke();
        }
        c.restore();
        for (i = -22; i <= 22; i++) {
          var an = (dir > 0 ? 0 : Math.PI) + i * 0.036;
          ball(c, cx + Math.cos(an) * R0, cy + Math.sin(an) * R0, 21, i % 5 === 0 ? '#5fd0c0' : '#ffd678');
        }
      }
      surface(-1210 + jx, jy, 1, 111);
      if (a > 0) surface(1750 - a * 640 - jx * 0.6, -jy * 0.6, -1, 113);
      for (i = 0; i < 70; i++) {
        var bx = rnd() * 800 - 40, sp = 0.5 + rnd() * 1.1, ph = rnd() * 20, hit = i < 18;
        var by = (rnd() - 0.5) * 1300 + Math.sin(t * sp * 1.7 + ph) * 60;
        var edge = -110 + jx + (by * by) / 2400 * -1;
        var x = hit ? edge + 50 + Math.abs(Math.sin(t * sp * 2.2 + ph)) * 260 : bx + Math.sin(t * sp * 2 + ph) * 70;
        var rightEdge = a > 0 ? 650 - a * 640 + (by * by) / 2400 : 900;
        if (x > rightEdge - 40) { if (a > 0.6) continue; x = rightEdge - 40 - (x % 90); }
        if (x < edge + 40) x = edge + 40 + (i % 60);
        water(c, x, by, t * sp * 2 + ph, 0.72);
        if (hit && Math.abs(Math.sin(t * sp * 2.2 + ph)) < 0.16) ring(c, x - 40, by, 34, 6, 'rgba(255,255,255,.65)');
      }
    }
  ];

  /* =================================== КРАХМАЛ =================================== */
  var CREAM = [250, 247, 234], VIOLET = [44, 38, 126];
  S.starch = [
    function (c, k) {
      table(c);
      oval(c, 0, 80, 330, 235, -0.12, '#8d6335');
      oval(c, -6, 62, 312, 218, -0.12, '#a97b44');
      var g = c.createRadialGradient(-60, -10, 20, 0, 50, 300);
      g.addColorStop(0, '#fbeeb6'); g.addColorStop(1, '#e8cd7c');
      oval(c, -6, 56, 286, 194, -0.12, g);
      c.beginPath(); c.ellipse(-10, 60, 195, 118, -0.12, 0, TAU); c.setLineDash([26, 16]); c.lineWidth = 8; c.strokeStyle = 'rgba(196,160,74,.55)'; c.stroke(); c.setLineDash([]);
      var rnd = rng(127), i;
      for (i = 0; i < 90; i++) disc(c, (rnd() - 0.5) * 460, 56 + (rnd() - 0.5) * 300, 2 + rnd() * 4, 'rgba(255,255,255,.55)');
      if (k.a > 0) {
        var r = 40 + 190 * ease(0, 0.8, k.a);
        var ig = c.createRadialGradient(0, 50, 4, 0, 50, r);
        ig.addColorStop(0, 'rgba(30,18,96,.96)'); ig.addColorStop(0.65, 'rgba(48,34,134,.88)'); ig.addColorStop(1, 'rgba(120,80,160,0)');
        oval(c, 0, 50, r, r * 0.68, -0.12, ig);
      }
    },
    function (c, k) {
      still(c, k, 'x100', function (c) {
        var rnd = rng(131), i, j, n, a = k.a, sx = 190, sy = 164;
        bg(c, '#f7f3de', '#cdc6a4');
        var V = {};
        function jit(x, y) { var key = Math.round(x) + ':' + Math.round(y); if (!V[key]) V[key] = [x + (rnd() - 0.5) * 34, y + (rnd() - 0.5) * 34]; return V[key]; }
        for (j = -5; j <= 5; j++) for (i = -5; i <= 5; i++) {
          var x = i * sx + (j & 1 ? sx / 2 : 0), y = j * sy;
          var h = [jit(x, y - 109), jit(x + 95, y - 55), jit(x + 95, y + 55), jit(x, y + 109), jit(x - 95, y + 55), jit(x - 95, y - 55)];
          poly(c, h, 'rgba(255,252,232,.55)', 'rgba(130,112,62,.62)', 7);
          var count = 5 + Math.floor(rnd() * 8);
          for (n = 0; n < count; n++) {
            var gx = x + (rnd() - 0.5) * 128, gy = y + (rnd() - 0.5) * 128, r = 9 + rnd() * 15;
            var delay = clamp(Math.hypot(gx + 520, gy + 420) / 1700, 0, 0.7), q = ease(delay, delay + 0.28, a);
            oval(c, gx, gy, r * 1.25, r, rnd() * 3, rgb(CREAM, VIOLET, q, 0.97), rgb([110, 100, 70], [18, 12, 70], q, 0.9), 2.6);
          }
        }
        if (a > 0) disc(c, -520, -420, a * 1700, 'rgba(176,126,40,' + 0.13 * (1 - a * 0.5) + ')');
      });
    },
    function (c, k) {
      still(c, k, 'x400', function (c) {
        var rnd = rng(137), i, n, a = k.a, placed = [[0, 0, 190, -0.5]];
        bg(c, '#f6f4e8', '#c8c4ae');
        if (a > 0) { c.fillStyle = 'rgba(188,140,44,' + 0.15 * ease(0, 0.3, a) + ')'; c.fillRect(-R, -R, 2 * R, 2 * R); }
        for (i = 0; i < 160 && placed.length < 24; i++) {
          var x = (rnd() - 0.5) * 1300, y = (rnd() - 0.5) * 1300, r = 44 + rnd() * 96;
          if (placed.every(function (p) { return Math.hypot(p[0] - x, p[1] - y) > (p[2] + r) * 0.98; })) placed.push([x, y, r, rnd() * TAU]);
        }
        placed.forEach(function (p, idx) {
          var r = p[2], delay = clamp(Math.hypot(p[0] + 560, p[1] + 460) / 1800, 0, 0.65), q = ease(delay, delay + 0.3, a);
          c.save(); c.translate(p[0], p[1]); c.rotate(p[3]);
          function egg(s, ox) {
            c.beginPath();
            c.moveTo(ox + r * s * 1.18, 0);
            c.bezierCurveTo(ox + r * s * 1.18, r * s * 0.64, ox + r * s * 0.3, r * s * 0.9, ox - r * s * 0.32, r * s * 0.84);
            c.bezierCurveTo(ox - r * s * 1.24, r * s * 0.76, ox - r * s * 1.24, -r * s * 0.76, ox - r * s * 0.32, -r * s * 0.84);
            c.bezierCurveTo(ox + r * s * 0.3, -r * s * 0.9, ox + r * s * 1.18, -r * s * 0.64, ox + r * s * 1.18, 0);
            c.closePath();
          }
          egg(1, 0);
          var g = c.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r * 1.2);
          g.addColorStop(0, rgb([255, 255, 250], [78, 68, 176], q)); g.addColorStop(1, rgb([224, 220, 196], [30, 22, 98], q));
          c.fillStyle = g; c.fill(); c.lineWidth = Math.max(3, r * 0.045); c.strokeStyle = rgb([100, 94, 66], [12, 8, 54], q); c.stroke();
          /* кольца роста вокруг «глазка», сдвинутого к узкому концу */
          for (n = 1; n <= 8; n++) {
            var s = 1 - n * 0.108;
            egg(s, r * 0.78 * (1 - s));
            c.lineWidth = 2 + (n % 3 === 0 ? 1.6 : 0); c.strokeStyle = rgb([128, 120, 86], [150, 140, 230], q, 0.5); c.stroke();
          }
          disc(c, r * 0.76, 0, r * 0.05, rgb([90, 82, 54], [16, 10, 60], q));
          c.restore();
        });
      });
    },
    function (c, k) {
      darkBg(c);
      var t = k.t, a = ease(0, 1, k.a), i, units = [], STEP = 36, per = 6, RY = 175;
      for (i = -22; i <= 22; i++) {
        var ph = i * TAU / per + t * 0.35;
        units.push({ x: i * STEP + Math.cos(ph) * 78, y: Math.sin(ph) * RY, z: Math.cos(ph) });
      }
      var tint = ease(0.35, 1, k.a);
      function unit(u) {
        var s = 1 + 0.22 * u.z, pts = [], j, back = u.z < 0;
        for (j = 0; j < 6; j++) { var an = j * TAU / 6 + 0.35; pts.push([u.x + Math.cos(an) * 34 * s, u.y + Math.sin(an) * 40 * s]); }
        c.globalAlpha = back ? 0.62 : 1;
        poly(c, pts, rgb([40, 120, 112], [52, 60, 170], tint, 0.55), rgb([126, 224, 205], [140, 150, 255], tint), 6 * s);
        for (j = 0; j < 6; j++) ball(c, pts[j][0], pts[j][1], (j === 0 ? 12 : 10) * s, j === 0 ? AT.O : AT.C);
        c.globalAlpha = 1;
      }
      function links(front) {
        for (var j = 1; j < units.length; j++) {
          var p = units[j - 1], q = units[j];
          if ((p.z + q.z > 0) !== front) continue;
          c.globalAlpha = front ? 1 : 0.55;
          line(c, p.x, p.y, q.x, q.y, front ? 9 : 7, rgb([150, 232, 214], [150, 160, 255], tint));
          ball(c, (p.x + q.x) / 2, (p.y + q.y) / 2, 11, AT.O);
          c.globalAlpha = 1;
        }
      }
      if (tint > 0) {
        var g = c.createLinearGradient(0, -280, 0, 280);
        g.addColorStop(0, 'rgba(50,60,220,0)'); g.addColorStop(0.5, 'rgba(60,70,235,' + 0.4 * tint + ')'); g.addColorStop(1, 'rgba(50,60,220,0)');
        c.fillStyle = g; c.fillRect(-R, -280, 2 * R, 560);
      }
      links(false);
      units.filter(function (u) { return u.z <= 0; }).forEach(unit);
      /* йод заходит внутрь спирали */
      if (k.a > 0) {
        for (i = 0; i < 18; i++) {
          var tx = -520 + i * 62 + (i % 2 ? -8 : 8);
          var x = lerp(-900 - (17 - i) * 62, tx, ease(0, 0.75, k.a));
          if (x > -800) ball(c, x, Math.sin(t * 3 + i) * 7, 33, AT.I);
        }
      } else {
        for (i = 0; i < 5; i++) {
          var fx = -330 + i * 165 + Math.sin(t + i) * 30, fy = (i % 2 ? 340 : -340) + Math.cos(t * 1.3 + i) * 30;
          ball(c, fx - 28, fy, 31, AT.I); ball(c, fx + 28, fy, 31, AT.I);
        }
      }
      units.filter(function (u) { return u.z > 0; }).sort(function (p, q) { return p.z - q.z; }).forEach(unit);
      links(true);
      note(c, k.a > 0 ? 'йод внутри спирали → синий цвет' : 'I₂ — молекулы йода рядом', 0, -262, 28);
    }
  ];

  /* =================================== ДРОЖЖИ =================================== */
  S.yeast = [
    function (c, k) {
      table(c);
      var a = k.a, rnd = rng(139), i;
      poly(c, [[-330, 40], [-130, -20], [-10, 40], [-210, 100]], '#e9d6ae');
      poly(c, [[-330, 40], [-210, 100], [-210, 230], [-330, 160]], '#c9b184');
      poly(c, [[-210, 100], [-10, 40], [-10, 170], [-210, 230]], '#dcc498');
      for (i = 0; i < 80; i++) disc(c, -310 + rnd() * 285, 30 + rnd() * 170, 2 + rnd() * 5, 'rgba(120,96,56,.28)');
      var level = 20 - 80 * a;
      path(c, [[70, -150], [330, -150], [310, 250], [90, 250]]);
      c.save(); c.clip();
      c.fillStyle = 'rgba(226,200,142,.82)'; c.fillRect(60, level, 290, 300);
      for (i = 0; i < 240 * a; i++) {
        var ph = (k.t * (0.1 + rnd() * 0.3) + rnd()) % 1;
        bubble(c, 85 + rnd() * 235, 245 - ph * (245 - level), 3 + rnd() * 7);
      }
      for (i = 0; i < 90 * a; i++) bubble(c, 75 + rnd() * 255, level - rnd() * 70 * a, 8 + rnd() * 16);
      c.restore();
      poly(c, [[66, -160], [334, -160], [312, 255], [88, 255]], 'rgba(190,215,255,.08)', 'rgba(225,238,255,.6)', 7);
      line(c, 108, -120, 122, 210, 14, 'rgba(255,255,255,.28)');
    },
    function (c, k) {
      bg(c, '#f5f3e6', '#c7c4ac');
      k.layer('x100', function (c) {
        var rnd = rng(149), i, j;
        for (i = 0; i < 150; i++) {
          var cx = (rnd() - 0.5) * 1400, cy = (rnd() - 0.5) * 1400, n = 2 + Math.floor(rnd() * 14);
          if (i === 0) { cx = 0; cy = 0; n = 14; }
          for (j = 0; j < n; j++) oval(c, cx + (rnd() - 0.5) * 70, cy + (rnd() - 0.5) * 70, 5.5, 4.5, rnd() * 3, 'rgba(176,170,128,.9)', 'rgba(74,70,46,.85)', 1.8);
        }
      });
      bubbles(c, k.t, k.a, 70, 151, 24, 1150);
    },
    function (c, k) {
      bg(c, '#f4f2e4', '#c3c0a8');
      var t = k.t, a = ease(0, 1, k.a), rnd = rng(157), i, n, cells = [[0, 0, 74, -0.45, true]];
      for (i = 0; i < 200 && cells.length < 26; i++) {
        var x = (rnd() - 0.5) * 1250, y = (rnd() - 0.5) * 1250, r = 42 + rnd() * 20;
        if (cells.every(function (p) { return Math.hypot(p[0] - x, p[1] - y) > (p[2] + r) * 1.75; })) cells.push([x, y, r, rnd() * TAU, rnd() < 0.45]);
      }
      function cell(x, y, r, rot, seed) {
        var r2 = rng(seed);
        c.save(); c.translate(x, y); c.rotate(rot);
        oval(c, 0, 0, r * 1.2, r, 0, 'rgba(206,208,160,.88)', 'rgba(82,80,48,.95)', Math.max(3, r * 0.09));
        oval(c, 0, 0, r * 1.07, r * 0.88, 0, null, 'rgba(255,255,235,.75)', Math.max(2, r * 0.05));
        oval(c, -r * 0.3, r * 0.08, r * 0.42, r * 0.38, 0, 'rgba(244,250,236,.95)', 'rgba(110,112,78,.7)', 2.4);
        for (var j = 0; j < r / 4; j++) disc(c, (r2() - 0.25) * r * 1.4, (r2() - 0.5) * r * 1.2, 2 + r2() * r * 0.07, 'rgba(96,92,54,.65)');
        c.restore();
      }
      cells.forEach(function (p, idx) {
        var x = p[0] + Math.sin(t * 0.7 + idx) * 6, y = p[1] + Math.cos(t * 0.6 + idx * 2) * 6, r = p[2];
        var budding = p[4] || a > 0.3 + (idx % 5) * 0.1;
        if (budding) {
          var br = r * (p[4] ? 0.4 + 0.34 * a : 0.55 * ease(0.3 + (idx % 5) * 0.1, 1, a));
          if (br > 6) cell(x + Math.cos(p[3]) * (r * 1.12 + br * 0.75), y + Math.sin(p[3]) * (r * 1.12 + br * 0.75), br, p[3], 160 + idx);
        }
        cell(x, y, r, p[3], 200 + idx);
      });
      bubbles(c, t, k.a, 34, 163, 36, 1150);
    },
    function (c, k) {
      darkBg(c);
      var t = k.t, a = k.a, i, j, MY = -40;
      c.fillStyle = 'rgba(120,160,90,.13)'; c.fillRect(-R, MY, 2 * R, R - MY);
      var gates = [-330, 0, 330];
      var er = rng(181);
      for (i = 0; i < 16; i++) {
        var ex = -640 + (i % 8) * 183 + er() * 60, ey = (i < 8 ? 190 : 470) + er() * 90 + Math.sin(t * 0.9 + i) * 12;
        poly(c, blob(er, ex, ey, 46 + er() * 26, 9, 0.28), 'rgba(150,120,225,.34)', 'rgba(188,165,255,.55)', 4);
      }
      note(c, 'ферменты', -240, 310, 24);
      for (i = -17; i <= 17; i++) {
        var x = i * 44;
        if (gates.some(function (g) { return Math.abs(g - x) < 70; })) continue;
        var w = Math.sin(t * 2 + i) * 5;
        line(c, x - 8, MY - 40 + w, x - 8, MY - 4, 6, 'rgba(255,210,140,.6)'); line(c, x + 8, MY - 40 + w, x + 8, MY - 4, 6, 'rgba(255,210,140,.6)');
        line(c, x - 8, MY + 40 + w, x - 8, MY + 4, 6, 'rgba(255,210,140,.6)'); line(c, x + 8, MY + 40 + w, x + 8, MY + 4, 6, 'rgba(255,210,140,.6)');
        ball(c, x, MY - 52 + w, 21, '#e8955c'); ball(c, x, MY + 52 + w, 21, '#e8955c');
      }
      gates.forEach(function (g) {
        oval(c, g - 38, MY, 28, 76, 0, '#5a78c8', '#a9c0ff', 4);
        oval(c, g + 38, MY, 28, 76, 0, '#5a78c8', '#a9c0ff', 4);
      });
      function glucose(x, y, rot, s) {
        var pts = [], j;
        for (j = 0; j < 6; j++) pts.push([x + Math.cos(rot + j * TAU / 6) * 40 * s, y + Math.sin(rot + j * TAU / 6) * 40 * s]);
        poly(c, pts, null, '#c9d0ee', 9 * s);
        for (j = 0; j < 6; j++) {
          if (j) ball(c, x + Math.cos(rot + j * TAU / 6) * 68 * s, y + Math.sin(rot + j * TAU / 6) * 68 * s, 12 * s, AT.O);
          ball(c, pts[j][0], pts[j][1], 17 * s, j ? AT.C : AT.O);
        }
      }
      function ethanol(x, y, rot, s) {
        var co = Math.cos(rot), si = Math.sin(rot);
        function at(px, py) { return [x + (px * co - py * si) * s, y + (px * si + py * co) * s]; }
        [[-66, 10], [-44, -28], [-34, 34], [2, -42], [10, 32], [62, -4]].forEach(function (h) { var p = at(h[0], h[1]); ball(c, p[0], p[1], 11 * s, AT.H); });
        var p1 = at(-38, 4), p2 = at(2, -12), p3 = at(38, 8);
        ball(c, p1[0], p1[1], 24 * s, AT.C); ball(c, p2[0], p2[1], 24 * s, AT.C); ball(c, p3[0], p3[1], 23 * s, AT.O);
      }
      if (a === 0) {
        for (i = 0; i < 3; i++) glucose(-290 + i * 290 + Math.sin(t * 0.8 + i) * 40, -300 + Math.cos(t + i * 2) * 36, t * 0.3 + i, 0.95);
      } else {
        var flow = ease(0, 0.2, a);
        for (i = 0; i < 6; i++) {
          var ph = (t * 0.11 + i / 6) % 1, g = gates[i % 3], side = (i % 2 ? 1 : -1);
          c.globalAlpha = flow;
          if (ph < 0.46) {
            var u = ph / 0.46;
            glucose(g + Math.sin(u * 6 + i) * 70 * Math.max(0, 1 - u * 2), lerp(-560, 250, u), u * 4 + i, 0.85);
          } else {
            var v = (ph - 0.46) / 0.54;
            if (v < 0.1) ring(c, g, 250, 40 + v * 900, 8, 'rgba(255,240,150,' + (1 - v * 10).toFixed(2) + ')');
            for (j = -1; j <= 1; j += 2) {
              ethanol(g + j * (60 + v * 190), lerp(260, -520, ease(0.2, 1, v)) + 70 * (1 - v), v * 3 * j + i, 0.78);
              co2(c, g + j * (30 + v * 90) + side * 20, lerp(330, -620, ease(0.05, 0.92, v)), v * 5 + j, 0.62);
            }
          }
          c.globalAlpha = 1;
        }
      }
      note(c, 'снаружи клетки', -300, -185, 26);
      note(c, 'внутри клетки', 240, 310, 26);
    }
  ];

  /* =================================== СЕРЕБРО =================================== */
  var forests = {};
  /* ветви растут от медной проволоки: у каждого отрезка есть момент появления 0…1 */
  function forest(seed) {
    if (forests[seed]) return forests[seed];
    var rnd = rng(seed * 31 + 5), segs = [];
    function branch(x, y, ang, steps, depth, born) {
      var i;
      for (i = 0; i < steps && segs.length < 2600; i++) {
        var L = 22 + rnd() * 14, a = ang + (rnd() - 0.5) * 0.34;
        var nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L;
        segs.push([x, y, nx, ny, born, depth]);
        born += 0.034 + rnd() * 0.018;
        if (born > 0.99) return;
        x = nx; y = ny;
        if (depth < 2 && rnd() < (depth ? 0.34 : 0.5)) branch(x, y, ang + (rnd() < 0.5 ? -1 : 1) * Math.PI / 3, Math.floor((steps - i) * (0.35 + rnd() * 0.35)), depth + 1, born);
      }
    }
    var i;
    for (i = 0; i < 24; i++) {
      var x = -720 + i * 62 + rnd() * 30, up = i % 2 === 0;
      var y = wireY(x) + (up ? -30 : 30);
      branch(x, y, (up ? -1 : 1) * Math.PI / 2 + (rnd() - 0.5) * 0.9, 6 + Math.floor(rnd() * 12), 0, rnd() * 0.3);
    }
    segs.sort(function (p, q) { return p[5] - q[5]; });
    return (forests[seed] = segs);
  }
  function wireY(x) { return 60 - x * 0.16; }
  function growth(c, segs, p, wBase) {
    var pass, i;
    for (pass = 0; pass < 3; pass++) {
      var col = pass === 0 ? 'rgba(52,62,80,.72)' : pass === 1 ? '#aab6c9' : '#f6faff';
      for (i = 0; i < segs.length; i++) {
        var s = segs[i];
        if (s[4] >= p) continue;
        var u = Math.min(1, (p - s[4]) / 0.05), w = wBase * (s[5] === 0 ? 1 : s[5] === 1 ? 0.7 : 0.5);
        var x2 = lerp(s[0], s[2], u), y2 = lerp(s[1], s[3], u), o = pass === 0 ? 3 : pass === 2 ? -w * 0.14 : 0;
        line(c, s[0] + o, s[1] + o, x2 + o, y2 + o, pass === 0 ? w + 5 : pass === 1 ? w : w * 0.34, col);
      }
    }
  }
  function hexagon(c, x, y, r, rot) {
    var pts = [], j;
    for (j = 0; j < 6; j++) pts.push([x + Math.cos(rot + j * TAU / 6) * r, y + Math.sin(rot + j * TAU / 6) * r]);
    var g = c.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, '#fbfdff'); g.addColorStop(0.5, '#b7c1d3'); g.addColorStop(1, '#727d93');
    poly(c, pts, g, 'rgba(60,70,90,.8)', 2);
    poly(c, [pts[3], pts[4], pts[5], [x, y]], 'rgba(255,255,255,.4)');
  }
  S.silver = [
    function (c, k) {
      table(c);
      var p = k.a, rnd = rng(167), i;
      path(c, [[-210, -230], [210, -230], [195, 280], [-195, 280]]);
      c.save(); c.clip();
      c.fillStyle = rgb([200, 215, 235], [70, 160, 235], p, 0.24 + 0.2 * p); c.fillRect(-220, -170, 440, 460);
      c.restore();
      oval(c, 0, -170, 207, 28, 0, null, 'rgba(220,240,255,.4)', 4);
      line(c, 0, -330, 0, -90, 15, '#d8854c');
      line(c, -150, -320, 150, -320, 20, '#8d6a48');
      for (i = 0; i < 7; i++) {
        c.beginPath(); c.ellipse(0, -90 + i * 46, 62, 24, 0.12, 0, TAU);
        c.lineWidth = 15; c.strokeStyle = '#c8763c'; c.stroke();
        c.lineWidth = 5; c.strokeStyle = '#eeae78'; c.stroke();
      }
      for (i = 0; i < 900 * p; i++) {
        var row = Math.floor(rnd() * 7), an = rnd() * TAU, x = Math.cos(an) * 62, y = -90 + row * 46 + Math.sin(an) * 24;
        var L = (6 + rnd() * 42) * Math.min(1, p * 1.5), d = an + (rnd() - 0.5) * 1.4;
        line(c, x, y, x + Math.cos(d) * L, y + Math.sin(d) * L * 0.7, 2.5 + rnd() * 3, rnd() < 0.5 ? '#eef3fb' : '#98a4ba');
      }
      poly(c, [[-222, -245], [222, -245], [204, 290], [-204, 290]], 'rgba(190,215,255,.06)', 'rgba(225,238,255,.55)', 7);
      line(c, -176, -200, -166, 240, 14, 'rgba(255,255,255,.26)');
    },
    function (c, k) {
      var p = k.a;
      bg(c, rgb([242, 244, 244], [196, 228, 246], p), rgb([186, 196, 200], [104, 164, 208], p));
      var segs = forest(k.seed);
      still(c, k, 'x40', function (c) {
        line(c, -800, wireY(-800), 800, wireY(800), 84, '#8f4f24');
        line(c, -800, wireY(-800) - 6, 800, wireY(800) - 6, 66, '#c97a40');
        line(c, -800, wireY(-800) - 20, 800, wireY(800) - 20, 20, '#f0b27c');
        growth(c, segs, p === 0 ? 0 : p, 13);
      });
    },
    function (c, k) {
      var p = k.a;
      bg(c, rgb([240, 242, 243], [190, 222, 244], p), rgb([178, 188, 196], [96, 152, 198], p));
      still(c, k, 'x400', function (c) {
        var rnd = rng(k.seed * 13 + 3), list = [];
        function arm(x, y, ang, n, size, born) {
          var i;
          for (i = 0; i < n; i++) {
            list.push([x, y, size * (0.75 + rnd() * 0.45), born, rnd()]);
            born += 0.045;
            if (i > 1 && i % 2 === 0 && size > 30) {
              arm(x + Math.cos(ang - Math.PI / 3) * size, y + Math.sin(ang - Math.PI / 3) * size, ang - Math.PI / 3, Math.floor((n - i) * 0.62), size * 0.62, born);
              arm(x + Math.cos(ang + Math.PI / 3) * size, y + Math.sin(ang + Math.PI / 3) * size, ang + Math.PI / 3, Math.floor((n - i) * 0.62), size * 0.62, born);
            }
            x += Math.cos(ang) * size * 1.22; y += Math.sin(ang) * size * 1.22;
          }
        }
        arm(-520, 520, -Math.PI / 4, 17, 62, 0);
        arm(560, 420, -Math.PI * 0.82, 6, 38, 0.25);
        list.sort(function (a, b) { return a[3] - b[3]; });
        var max = list[list.length - 1][3] || 1;
        list.forEach(function (h) {
          var u = clamp((p * 1.04 - h[3] / max * 0.96) / 0.08, 0, 1);
          if (u > 0) hexagon(c, h[0], h[1], h[2] * u, h[4] * 0.5);
        });
      });
    },
    function (c, k) {
      darkBg(c);
      var t = k.t, p = k.a, d = 76, h = d * 0.866, i, j, rnd = rng(173);
      /* медь внизу слева, на ней слоями растёт серебро */
      for (j = 0; j < 7; j++) for (i = -11; i <= 11; i++) {
        var x = i * d + (j & 1 ? d / 2 : 0), y = 230 + j * h;
        if (x < 40 && Math.abs(x) < 780) {
          var eaten = j === 0 && x < -230 && ((i * 7 + 300) % 3) / 3 < p;
          if (!eaten) ball(c, x + Math.sin(t * 7 + i + j) * 1.6, y, 38, AT.CuM);
        } else if (Math.abs(x) < 780) ball(c, x + Math.sin(t * 7 + i + j) * 1.6, y, 38, AT.Ag);
      }
      var slots = [];
      for (j = 1; j <= 6; j++) for (i = -9; i <= 9; i++) {
        var sx = i * d + (j & 1 ? d / 2 : 0), sy = 230 - j * h;
        var key = j * 0.15 + Math.abs(sx - 120) / 1500 + rnd() * 0.13;
        slots.push([sx, sy, key]);
      }
      slots.sort(function (a, b) { return a[2] - b[2]; });
      var done = Math.floor(slots.length * 0.62 * p);
      for (i = 0; i < done; i++) ball(c, slots[i][0] + Math.sin(t * 7 + i) * 1.6, slots[i][1], 38, AT.Ag);
      /* ионы серебра приближаются к кристаллу */
      for (i = 0; i < 9; i++) {
        var ph = (t * 0.2 + i / 9) % 1, tgt = slots[(done + i * 3) % slots.length];
        var fx = lerp((i - 4) * 150 + Math.sin(t + i) * 40, tgt[0], ease(0.45, 1, ph)), fy = lerp(-560, tgt[1], ph);
        ball(c, fx, fy, 34, '#dfe8ff');
        text(c, 'Ag⁺', fx, fy + 2, 24, '#18213f');
      }
      /* медь уходит в раствор ионами, электроны бегут по металлу */
      if (p > 0) {
        for (i = 0; i < 4; i++) {
          var q = (t * 0.13 + i / 4) % 1;
          var cx = -620 + i * 110 + Math.sin(t * 1.4 + i * 2) * 40, cy = 230 - q * 760;
          c.globalAlpha = ease(0, 0.1, q) * (1 - ease(0.82, 1, q));
          ball(c, cx, cy, 40, AT.Cu);
          text(c, 'Cu²⁺', cx, cy + 2, 25, '#fff');
          c.globalAlpha = 1;
        }
        for (i = 0; i < 10; i++) {
          var e = (t * 0.28 + i / 10) % 1;
          var ex = lerp(-520, 330, e), ey = 300 + (i % 3) * h - Math.sin(e * Math.PI) * 30;
          disc(c, ex, ey, 22, 'rgba(255,225,77,.28)');
          ball(c, ex, ey, 11, AT.e);
        }
      }
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
