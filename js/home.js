/* home.js — главная: большая 3D-модель, которая сама сменяется; карточки разделов с анимациями;
   при выборе класса вместо них — темы этого класса; на фоне плывут «молекулы». */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KIND = { '3d': '3D-модель', lab: 'Опыт', table: 'Таблица', eq: 'Уравнение', show: 'Шоу', micro: 'Микроскоп' };

  /* ---------- картинки на карточках разделов (SVG, анимация — в css/home.css) ---------- */
  function sparks() {
    var h = '';
    [[40, 0], [58, .5], [72, 1.1], [50, 1.7], [66, .9], [82, 1.4]].forEach(function (s) { h += '<circle class="spark" cx="' + s[0] + '" cy="62" r="1.8" style="animation-delay:' + s[1] + 's"/>'; });
    return h;
  }
  var ART = {
    show: '<svg viewBox="0 0 120 90" class="a-show"><g class="hue">' +
      '<path class="fl f1" d="M60 8C64 28 88 36 88 60a28 24 0 0 1-56 0c0-12 6-20 13-26 1 9 5 14 10 16-3-16 0-30 5-42z" fill="#ff8a3d"/>' +
      '<path class="fl f2" d="M60 30c2 13 17 19 17 33a17 15 0 0 1-34 0c0-8 4-13 8-16 1 6 3 8 6 9-2-9 0-18 3-26z" fill="#ffd23f"/>' +
      '<path class="fl f3" d="M60 52c1 7 8 10 8 17a8 8 0 0 1-16 0c0-7 6-9 8-17z" fill="#fff"/></g>' + sparks() + '</svg>',
    lab: '<svg viewBox="0 0 120 90" class="a-lab"><defs><clipPath id="al"><path d="M50 8h20v24l24 40a8 8 0 0 1-7 12H33a8 8 0 0 1-7-12l24-40z"/></clipPath></defs>' +
      '<g clip-path="url(#al)"><path class="wv" d="M-40 52q10-7 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0V90H-40z" fill="#2ef2c2"/>' +
      '<circle class="bb" cx="46" cy="78" r="4"/><circle class="bb b2" cx="64" cy="80" r="3"/><circle class="bb b3" cx="76" cy="76" r="5"/></g>' +
      '<path d="M50 8h20v24l24 40a8 8 0 0 1-7 12H33a8 8 0 0 1-7-12l24-40V8M44 8h32" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    models: '<svg viewBox="0 0 120 90" class="a-mol"><defs><radialGradient id="bR" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffd0d0"/><stop offset=".45" stop-color="#ff4a4a"/><stop offset="1" stop-color="#6d0f2b"/></radialGradient>' +
      '<radialGradient id="bW" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#dfe5ff"/><stop offset="1" stop-color="#6c73a8"/></radialGradient>' +
      '<radialGradient id="bB" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#d7e6ff"/><stop offset=".45" stop-color="#6a7bff"/><stop offset="1" stop-color="#1f1c6e"/></radialGradient></defs>' +
      '<g class="spin"><path d="M60 45L28 24M60 45l36-17M60 45l-20 32M60 45l30 24" stroke="#b9c2ff" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="28" cy="24" r="10" fill="url(#bW)"/><circle cx="96" cy="28" r="12" fill="url(#bB)"/><circle cx="40" cy="77" r="9" fill="url(#bW)"/><circle cx="90" cy="69" r="10" fill="url(#bW)"/><circle cx="60" cy="45" r="18" fill="url(#bR)"/></g></svg>',
    micro: '<svg viewBox="0 0 120 90" class="a-micro"><defs><clipPath id="am"><circle cx="60" cy="45" r="36"/></clipPath></defs>' +
      '<circle cx="60" cy="45" r="36" fill="#f2f6ee"/><g clip-path="url(#am)"><g class="zoom">' +
      '<g stroke="#4c6079" stroke-width="1.6" fill="#cfe2ee"><rect x="46" y="31" width="26" height="26" rx="2" transform="rotate(14 59 44)"/><rect x="24" y="20" width="14" height="14" rx="1.5" transform="rotate(-18 31 27)"/>' +
      '<rect x="80" y="55" width="16" height="16" rx="1.5" transform="rotate(30 88 63)"/><rect x="31" y="60" width="11" height="11" rx="1" transform="rotate(8 36 65)"/><rect x="77" y="21" width="9" height="9" rx="1" transform="rotate(-30 81 25)"/></g>' +
      '<path d="M52 37h13v13H52z" fill="none" stroke="#7d97ae" stroke-width="1" transform="rotate(14 59 44)"/></g></g>' +
      '<circle cx="60" cy="45" r="37.500" fill="none" stroke="currentColor" stroke-width="4"/><path d="M87 71l15 14" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg>',
    periodic: (function () {
      var h = '<svg viewBox="0 0 120 90" class="a-tab">', rows = [[0, 17], [0, 1, 12, 13, 14, 15, 16, 17], [0, 1, 12, 13, 14, 15, 16, 17]], r, c, col = ['#ff6b5e', '#ffa63d', '#5b8cff', '#2fd3a0', '#a875ff', '#ff5fae', '#2bd0ee'];
      var full = []; for (c = 0; c < 18; c++) full.push(c);
      rows.push(full, full, full, full);
      for (r = 0; r < rows.length; r++) for (var k = 0; k < rows[r].length; k++) {
        c = rows[r][k];
        var fill = c === 0 ? col[0] : c === 1 ? col[1] : c < 12 ? col[2] : c < 14 ? col[3] : c < 16 ? col[4] : c === 16 ? col[5] : col[6];
        h += '<rect x="' + (5 + c * 6.2) + '" y="' + (18 + r * 8.2) + '" width="5.2" height="7" rx="1.3" fill="' + fill + '" style="animation-delay:' + ((c + r) * 0.09).toFixed(2) + 's"/>';
      }
      return h + '</svg>';
    })(),
    balancer: '<svg viewBox="0 0 120 90" class="a-bal"><path d="M60 22v58M40 82h40" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
      '<g class="beam"><path d="M16 22h88" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' +
      '<g class="pan l"><path d="M16 22L4 52M16 22l12 30" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M2 52q14 14 28 0z" fill="#4dc9ff"/><circle cx="11" cy="48" r="4.5" fill="#ff4a4a"/><circle cx="20" cy="48" r="4.5" fill="#ff4a4a"/></g>' +
      '<g class="pan r"><path d="M104 22L92 52M104 22l12 30" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M90 52q14 14 28 0z" fill="#b57bff"/><circle cx="99" cy="48" r="4.5" fill="#f3f6ff"/><circle cx="108" cy="48" r="4.5" fill="#f3f6ff"/></g></g>' +
      '<circle cx="60" cy="22" r="5" fill="#ffd23f"/></svg>'
  };
  var WORLDS = [
    { id: 'periodic', title: 'Таблица Менделеева', desc: '118 элементов, у каждого — 3D-атом', href: 'pages/periodic.html' },
    { id: 'models', title: '3D-модели', desc: 'Молекулы, кристаллы и электронные облака', href: 'pages/models.html' },
    { id: 'lab', title: 'Лаборатория', desc: '50 опытов: наливайте, смешивайте, грейте', href: 'pages/lab.html' },
    { id: 'balancer', title: 'Уравнения', desc: 'Весы покажут, сохранилась ли масса', href: 'pages/balancer.html' },
    { id: 'micro', title: 'Микроскоп', desc: 'От крупинки соли до самых атомов', href: 'pages/micro.html' },
    { id: 'show', title: 'Шоу опытов', desc: 'Вулкан, термит, золотой дождь — со звуком', href: 'pages/show.html' }
  ];

  function tile(t, i) {
    return '<a class="tile" data-k="' + t.kind + '" href="' + t.href + '" style="animation-delay:' + (i * 0.035).toFixed(3) + 's"><span class="kind">' + KIND[t.kind] + '</span><h3>' + HL.esc(t.title) + '</h3><p>' + HL.esc(t.desc) + '</p><span class="go">→</span></a>';
  }
  function world(w, i) {
    return '<a class="world" data-w="' + w.id + '" href="' + w.href + '" style="animation-delay:' + (i * 0.07).toFixed(2) + 's"><div class="art">' + ART[w.id] + '</div><div class="txt"><h3>' + w.title + '</h3><p>' + w.desc + '</p></div></a>';
  }

  function render() {
    var g = HL.getGrade();
    var btns = $('hero-grades').querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', String(+btns[i].getAttribute('data-g') === g));
    var has = !!(g && window.CURRICULUM[g]);
    $('home').classList.toggle('has-grade', has);
    $('topics').innerHTML = has
      ? '<h2>Темы <span class="badge g' + g + '">' + g + ' класс</span><button type="button" class="btn ghost sm" id="all-grades">Все разделы</button></h2><div class="grid">' + window.CURRICULUM[g].map(tile).join('') + '</div>'
      : '<div class="worlds">' + WORLDS.map(world).join('') + '</div>';
  }

  $('hero-grades').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var g = +b.getAttribute('data-g');
    HL.setGrade(HL.getGrade() === g ? 0 : g);
    if (HL.sound) HL.sound.play('tap');
  });
  $('topics').addEventListener('click', function (e) { if (e.target.id === 'all-grades') HL.setGrade(0); });
  document.addEventListener('hl:grade', render);
  document.addEventListener('DOMContentLoaded', render);
  render();

  /* подпись внизу — из data/config.js */
  var c = window.HL_CONFIG || {};
  var foot = [c.author, c.teacher ? 'Руководитель: ' + c.teacher : '', c.school, c.author || c.teacher ? 'Индивидуальный итоговый проект, ' + (c.year || '') : ''].filter(Boolean).join(' · ');
  $('home-foot').textContent = foot;

  /* ---------- большая 3D-модель: сменяется сама, её можно крутить ---------- */
  var M = window.MODELS;
  function byId(list, id) { return list.filter(function (d) { return d.id === id; })[0]; }
  var SHOW = [
    { f: 'C<sub>60</sub>', n: 'фуллерен: «футбольный мяч» из углерода', href: 'pages/models.html#C60', zoom: 1.04, make: function () { return HL.buildMolecule(byId(M.molecules, 'C60')); } },
    { f: 'C', n: 'атом углерода: ядро и электроны', href: 'pages/periodic.html#C', zoom: 1.05, make: function () { return HL.buildAtom(window.ELEMENTS[5], {}); } },
    { f: 'C<sub>2</sub>H<sub>5</sub>OH', n: 'этиловый спирт', href: 'pages/models.html#C2H5OH', zoom: 1.12, make: function () { return HL.buildMolecule(byId(M.molecules, 'C2H5OH')); } },
    { f: 'NaCl', n: 'кристалл поваренной соли', href: 'pages/models.html#nacl', zoom: 1.0, make: function () { return HL.buildCrystal('nacl', { n: 1 }); } },
    { f: '2p', n: 'электронные облака: три p-орбитали', href: 'pages/models.html#orb-p3', zoom: 1.12, make: function () { return HL.buildOrbital('p3'); } },
    { f: 'C<sub>6</sub>H<sub>6</sub>', n: 'бензол: плоское кольцо', href: 'pages/models.html#C6H6', zoom: 1.1, make: function () { return HL.buildMolecule(byId(M.molecules, 'C6H6')); } },
    { f: 'C', n: 'алмаз: самая твёрдая решётка', href: 'pages/models.html#diamond', zoom: 1.05, make: function () { return HL.buildCrystal('diamond', { n: 1 }); } }
  ];
  var cv = $('hero-3d'), viewer = null, idx = 0, last = Date.now();
  function showModel(i) {
    idx = (i + SHOW.length) % SHOW.length;
    var m = SHOW[idx];
    viewer.setScene(m.make());
    viewer.zoom = m.zoom;
    var a = $('hero-name');
    a.href = m.href;
    a.innerHTML = '<b>' + m.f + '</b><span>' + m.n + '</span>';
    a.classList.remove('in'); void a.offsetWidth; a.classList.add('in');
    last = Date.now();
  }
  if (cv && HL.Viewer3D) {
    viewer = new HL.Viewer3D(cv);
    viewer.onInteract = function () { last = Date.now() + 9000; };
    showModel(0);
    viewer.start();
    setInterval(function () { if (!document.hidden && !viewer.dragging && Date.now() - last > 6500) showModel(idx + 1); }, 500);
    $('hero-next').addEventListener('click', function () { showModel(idx + 1); if (HL.sound) HL.sound.play('tap'); });
  }

  /* ---------- живой фон: частицы, соединяющиеся «связями»; пальцем или мышью их можно расталкивать ---------- */
  var sky = $('sky');
  if (sky && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    var x = sky.getContext('2d'), W = 0, H = 0, P = [], mx = -999, my = -999, prev = 0;
    var COL = ['46,242,194', '139,107,255', '255,77,157', '77,201,255', '255,210,63'];
    var COL_LIGHT = ['14,115,104', '92,67,168', '173,51,95', '27,102,140', '166,112,10'];
    var resize = function () {
      W = sky.width = window.innerWidth; H = sky.height = window.innerHeight;
      var n = Math.min(70, Math.round(W * H / 22000));
      while (P.length < n) P.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, r: 1.4 + Math.random() * 2.4, c: COL[P.length % COL.length], k: P.length % COL.length });
      P.length = n;
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
    window.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') { mx = my = -999; } }, { passive: true });
    var frame = function (t) {
      requestAnimationFrame(frame);
      if (document.hidden || t - prev < 32) return;
      var k = Math.min(3, (t - prev) / 16.7);
      prev = t;
      x.clearRect(0, 0, W, H);
      var light = document.documentElement.dataset.theme === 'light', i, j, p, q, dx, dy, d;
      for (i = 0; i < P.length; i++) {
        p = P[i];
        dx = p.x - mx; dy = p.y - my; d = Math.hypot(dx, dy);
        if (d < 140 && d > 1) { p.vx += dx / d * 0.05; p.vy += dy / d * 0.05; }
        p.vx *= 0.995; p.vy *= 0.995;
        if (Math.abs(p.vx) + Math.abs(p.vy) < 0.18) { p.vx += (Math.random() - .5) * .08; p.vy += (Math.random() - .5) * .08; }
        p.x += p.vx * k; p.y += p.vy * k;
        if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10;
        if (p.y < -10) p.y = H + 10; if (p.y > H + 10) p.y = -10;
      }
      x.lineWidth = 1;
      for (i = 0; i < P.length; i++) for (j = i + 1; j < P.length; j++) {
        p = P[i]; q = P[j]; dx = p.x - q.x; dy = p.y - q.y; d = dx * dx + dy * dy;
        if (d < 15000) {
          x.strokeStyle = 'rgba(' + (light ? '128,92,40' : '150,160,255') + ',' + (0.22 * (1 - d / 15000)).toFixed(3) + ')';
          x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke();
        }
      }
      for (i = 0; i < P.length; i++) {
        p = P[i];
        x.fillStyle = 'rgba(' + (light ? COL_LIGHT[p.k] : p.c) + ',' + (light ? .42 : .6) + ')';
        x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.29); x.fill();
      }
    };
    requestAnimationFrame(frame);
  }
})();
