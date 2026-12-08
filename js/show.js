/* show.js — «Шоу опытов»: движок анимаций (частицы, свечение, вспышки, тряска), витрина из карточек и большой экран опыта.
   Тексты — в data/show.js, рисунки — в js/showscenes.js. */
(function () {
  'use strict';
  var HL = window.HL = window.HL || {};
  var SC = HL.showScenes, DATA = window.SHOW || [];
  var grid = document.getElementById('x-grid');
  if (!grid || !SC) return;
  var TAU = Math.PI * 2;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = function () { return document.documentElement.dataset.device === 'phone'; };

  /* ================= картинки-заготовки: свечение и шарики пены ================= */
  var cache = {};
  function sprite(kind, col) {
    var key = kind + col, sp = cache[key];
    if (sp) return sp;
    sp = cache[key] = document.createElement('canvas');
    sp.width = sp.height = 96;
    var c = sp.getContext('2d'), g;
    if (kind === 'ball') {
      var p = col.split(',').map(Number);
      g = c.createRadialGradient(34, 30, 3, 48, 48, 48);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, 'rgb(' + col + ')');
      g.addColorStop(1, 'rgb(' + p.map(function (v) { return Math.round(v * 0.62); }).join(',') + ')');
      c.fillStyle = g; c.beginPath(); c.arc(48, 48, 47, 0, TAU); c.fill();
    } else {
      g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
      if (kind === 'glow') {
        g.addColorStop(0, 'rgba(' + col + ',1)'); g.addColorStop(0.2, 'rgba(' + col + ',.72)');
        g.addColorStop(0.5, 'rgba(' + col + ',.24)'); g.addColorStop(1, 'rgba(' + col + ',0)');
      } else {
        g.addColorStop(0, 'rgba(' + col + ',1)'); g.addColorStop(0.45, 'rgba(' + col + ',.7)'); g.addColorStop(1, 'rgba(' + col + ',0)');
      }
      c.fillStyle = g; c.fillRect(0, 0, 96, 96);
    }
    return sp;
  }

  /* ================= движок одной сцены ================= */
  function Engine(canvas, id, opts) {
    opts = opts || {};
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.id = id; this.scene = SC[id];
    this.q = opts.q || 1; this.mute = !!opts.mute; this.thumb = !!opts.thumb; this.onSel = null;
    this.reset();
  }
  var E = Engine.prototype;
  E.reset = function () {
    this.t = 0; this.list = []; this.flags = {}; this.fa = 0; this.fc = '255,255,255'; this.shk = 0; this.S = {};
    this.scene.init(this, this.S);
  };
  E.emit = function (p) {
    if (this.list.length > 1800) return;
    p.age = 0; p.vx = p.vx || 0; p.vy = p.vy || 0;
    this.list.push(p);
  };
  E.n = function (rate, dt) {
    var x = rate * dt * this.q, k = Math.floor(x);
    return Math.random() < x - k ? k + 1 : k;
  };
  E.at = function (key, time) {
    if (this.flags[key] || this.t < time) return false;
    this.flags[key] = true;
    return true;
  };
  E.snd = function (name, o) { if (!this.mute && HL.sound) HL.sound.play(name, o); };
  E.flash = function (a, col) { if (a >= this.fa) { this.fa = a; this.fc = col || '255,255,255'; } };
  E.shake = function (a) { if (!calm && a > this.shk) this.shk = a; };

  E.glow = function (c, x, y, r, col, a, squash) {
    if (!(a > 0.004) || !(r > 0.5)) return;
    var k = squash || 1, was = c.globalAlpha;
    c.globalAlpha = was * Math.min(1, a);
    c.drawImage(sprite('glow', col), x - r, y - r * k, r * 2, r * 2 * k);
    c.globalAlpha = was;
  };
  E.soft = function (c, x, y, r, col, a, squash) {
    if (!(a > 0.004) || !(r > 0.5)) return;
    var k = squash || 1, was = c.globalAlpha;
    c.globalAlpha = was * Math.min(1, a);
    c.drawImage(sprite('soft', col), x - r, y - r * k, r * 2, r * 2 * k);
    c.globalAlpha = was;
  };
  E.ball = function (c, x, y, r, col) { c.drawImage(sprite('ball', col), x - r, y - r, r * 2, r * 2); };

  /* пена и зола копятся горкой: высота запоминается по «корзинам» шириной 14 */
  function heapTop(p) {
    var h = p.stick && p.stick.heap;
    return p.floor - (h ? h[Math.round(p.x / 14)] || 0 : 0);
  }
  function settle(p) {
    var arr = p.stick, bin = Math.round(p.x / 14);
    if (arr.length >= 900) return;
    var heap = arr.heap || (arr.heap = {});
    var y = p.floor - (heap[bin] || 0);
    arr.push({ x: p.x, y: y, s: p.s, c: p.c });
    heap[bin] = Math.min(p.k === 'foam' ? 130 : 40, (heap[bin] || 0) + p.s * (p.k === 'foam' ? 0.34 : 0.14));
  }

  E.move = function (p, dt) {
    var drag = p.d ? Math.max(0, 1 - p.d * dt) : 1;
    switch (p.k) {
      case 'smoke':
        p.vx *= drag; p.vy = p.vy * drag - 9 * dt;
        if (p.swirl) { p.vx += Math.cos(p.age * 2.4) * p.swirl * dt; p.vy += Math.sin(p.age * 2.4) * p.swirl * dt * 0.6; }
        break;
      case 'spark':
        p.vx *= drag; p.vy = p.vy * drag + (p.g || 0) * dt;
        if (p.fork && p.age > p.L * 0.62) {
          for (var j = 0; j < 4; j++) {
            var a = Math.random() * TAU, v = 50 + Math.random() * 130;
            this.emit({ k: 'spark', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 220, d: 1.5, L: 0.14 + Math.random() * 0.2, s: p.s * 0.65, c: p.c, floor: p.floor, z: p.z });
          }
          return false;
        }
        break;
      case 'glow': case 'flake': case 'foam': case 'drop':
        p.vx *= drag; p.vy = p.vy * drag + (p.g || 0) * dt;
        if (p.vr) p.rot += p.vr * dt;
        break;
      case 'bubble':
        p.x += Math.sin(p.age * 9 + p.s * 7) * 14 * dt;
        break;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.floor === undefined) return true;
    if (p.k === 'spark') {
      if (p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.34; p.vx *= 0.6; }
    } else if (p.k === 'drop') {
      if (p.y >= p.floor) return false;
    } else if (p.k === 'flake' || p.k === 'foam') {
      var top = heapTop(p);
      if (p.vy > 0 && p.y >= top) {
        if (p.stick && p.stick !== true) { settle(p); return false; }
        p.y = top; p.vx = 0; p.vy = 0; p.vr = 0;
      }
    } else if (p.y > p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.6; }
    return true;
  };

  E.update = function (dt) {
    this.t += dt;
    this.fa = Math.max(0, this.fa - dt * 1.9);
    this.shk *= Math.exp(-dt * 7);
    this.scene.step(this, this.S, this.t, dt);
    var L = this.list, j = 0;
    for (var i = 0; i < L.length; i++) {
      var p = L[i];
      p.age += dt;
      if (p.age < p.L && this.move(p, dt)) L[j++] = p;
    }
    L.length = j;
  };

  /* прокрутить время вперёд без звука — для обложек */
  E.skip = function (time) {
    var was = this.mute; this.mute = true;
    while (this.t < time) this.update(1 / 24);
    this.mute = was; this.fa = 0; this.shk = 0;
  };

  E.parts = function (c, layer) {
    var L = this.list;
    for (var i = 0; i < L.length; i++) {
      var p = L[i];
      if ((p.z || 0) !== layer) continue;
      var k = p.age / p.L, r;
      switch (p.k) {
        case 'smoke':
          r = p.s + (p.s1 - p.s) * k;
          this.soft(c, p.x, p.y, r, p.c, p.al * (k < 0.14 ? k / 0.14 : 1 - (k - 0.14) / 0.86));
          break;
        case 'spark':
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = 'rgba(' + p.c + ',' + (1 - k * k).toFixed(2) + ')';
          c.lineWidth = p.s; c.lineCap = 'round';
          c.beginPath(); c.moveTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032); c.lineTo(p.x, p.y); c.stroke();
          c.globalCompositeOperation = 'source-over';
          break;
        case 'glow':
          r = p.s + ((p.s1 === undefined ? p.s : p.s1) - p.s) * k;
          c.globalCompositeOperation = 'lighter';
          this.glow(c, p.x, p.y, r * 1.7, p.c, p.al * (1 - k * k));
          c.globalCompositeOperation = 'source-over';
          break;
        case 'flake':
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot || 0);
          c.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1;
          c.fillStyle = 'rgb(' + p.c + ')'; c.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66);
          c.restore();
          break;
        case 'foam':
          this.ball(c, p.x, p.y, p.s, p.c);
          break;
        case 'drop':
          c.fillStyle = 'rgba(' + p.c + ',.92)';
          c.beginPath(); c.ellipse(p.x, p.y, p.s * 0.55, p.s * 0.85, 0, 0, TAU); c.fill();
          break;
        case 'bubble':
          c.strokeStyle = 'rgba(' + p.c + ',' + (0.85 * (1 - k * k)).toFixed(2) + ')'; c.lineWidth = 1.6;
          c.beginPath(); c.arc(p.x, p.y, p.s, 0, TAU); c.stroke();
          break;
        case 'ring':
          r = p.s + (p.s1 - p.s) * (1 - (1 - k) * (1 - k));
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = 'rgba(' + p.c + ',' + (0.42 * (1 - k)).toFixed(2) + ')'; c.lineWidth = 34 * (1 - k) + 2;
          c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.stroke();
          c.globalCompositeOperation = 'source-over';
          break;
      }
    }
  };

  /* подогнать размер холста под место на экране */
  E.fit = function () {
    var cv = this.canvas, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return false;
    var dpr = Math.min(window.devicePixelRatio || 1, this.thumb ? 1.5 : 2);
    if (!this.thumb) dpr = Math.min(dpr, Math.sqrt(2600000 / (w * h)));
    var W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    return true;
  };

  E.render = function () {
    var c = this.ctx, W = this.canvas.width, H = this.canvas.height;
    var v = this.thumb ? this.scene.thumb : this.scene.view;
    /* низ занят: на карточке — названием, на большом экране — кнопками */
    var room = this.thumb ? H * 0.82 : H - (this.pad || 0) * (W / (this.canvas.clientWidth || W));
    var k = Math.min(W / v[2], room / v[3]);
    var ox = (W - v[2] * k) / 2 - v[0] * k;
    var oy = (room - v[3] * k) * 0.5 - v[1] * k;
    if (this.shk > 0.3) { ox += (Math.random() - 0.5) * this.shk * k * 1.6; oy += (Math.random() - 0.5) * this.shk * k * 1.6; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    c.setTransform(k, 0, 0, k, ox, oy);
    this.scene.draw(this, c, this.S, this.t);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (this.fa > 0.01) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = 'rgba(' + this.fc + ',' + Math.min(0.92, this.fa * 0.85).toFixed(2) + ')';
      c.fillRect(0, 0, W, H);
    }
  };

  /* ================= витрина ================= */
  var cards = DATA.filter(function (x) { return SC[x.id]; }).map(function (x, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'x-card'; b.setAttribute('data-id', x.id);
    b.style.setProperty('--c', x.color); b.style.setProperty('--i', i);
    b.innerHTML = '<canvas aria-hidden="true"></canvas>' +
      '<span class="x-grades">' + x.grades.map(function (g) { return '<i class="badge g' + g + '">' + g + '</i>'; }).join('') + '</span>' +
      '<span class="x-play" aria-hidden="true"></span>' +
      '<span class="x-info"><b>' + x.title + '</b><small>' + x.tag + '</small></span>';
    grid.appendChild(b);
    return { data: x, el: b, canvas: b.querySelector('canvas'), eng: null, visible: true, last: 0, index: i };
  });
  var byId = {};
  cards.forEach(function (card) { byId[card.data.id] = card; });

  var hover = null;
  grid.addEventListener('pointerover', function (e) { var b = e.target.closest('.x-card'); hover = b ? byId[b.getAttribute('data-id')] : null; });
  grid.addEventListener('pointerleave', function () { hover = null; });
  grid.addEventListener('click', function (e) {
    var b = e.target.closest('.x-card');
    if (b) { playAll = false; open(b.getAttribute('data-id'), true); }
  });

  function startThumb(card) {
    var eng = new Engine(card.canvas, card.data.id, { q: 0.42, mute: true, thumb: true });
    card.eng = eng;
    eng.skip(eng.scene.poster);
    if (eng.fit()) eng.render();
    card.el.classList.add('ready');
  }
  /* обложки готовятся по одной, чтобы страница не «замирала» при открытии */
  var queue = cards.slice();
  function prepare() {
    var card = queue.shift();
    if (!card) return;
    startThumb(card);
    setTimeout(prepare, 16);
  }

  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (list) {
      list.forEach(function (en) { var card = byId[en.target.getAttribute('data-id')]; if (card) card.visible = en.isIntersecting; });
    });
    cards.forEach(function (card) { io.observe(card.el); });
  }
  function refit() {
    cards.forEach(function (card) { if (card.eng && card.eng.fit()) card.eng.render(); });
    if (big && big.fit()) big.render();
  }
  window.addEventListener('resize', refit);
  document.addEventListener('hl:device', function () { setTimeout(refit, 60); });

  /* выбранный класс: его опыты — первыми и подсвечены */
  function byGrade() {
    var g = HL.getGrade ? HL.getGrade() : 0;
    cards.forEach(function (card) {
      var mine = g && card.data.grades.indexOf(g) >= 0;
      card.el.style.order = g ? (mine ? card.index : 100 + card.index) : card.index;
      card.el.classList.toggle('dim', !!g && !mine);
    });
  }
  document.addEventListener('hl:grade', byGrade);

  /* ================= большой экран опыта ================= */
  var stage = document.getElementById('x-stage');
  var canvas = document.getElementById('x-canvas');
  var info = document.getElementById('x-info');
  var chips = document.getElementById('x-chips');
  var startBtn = document.getElementById('x-start');
  var pauseBtn = document.getElementById('x-pause');
  var replayBtn = document.getElementById('x-replay');
  var bar = document.getElementById('x-bar');
  var big = null, current = null, running = false, playAll = false, pushed = false;

  function order() {
    return cards.slice().sort(function (a, b) { return (+a.el.style.order || 0) - (+b.el.style.order || 0); });
  }

  function eqHTML(str) {
    try { return '<div class="eq">' + HL.eqHTML(HL.parseEquation(str)) + '</div>'; } catch (e) { return '<div class="eq">' + str + '</div>'; }
  }

  function fillInfo(x) {
    var n = order().indexOf(byId[x.id]) + 1;
    info.innerHTML =
      '<div class="x-num">Опыт ' + n + ' из ' + cards.length + ' · ' + x.grades.join(', ') + ' класс</div>' +
      '<h2>' + x.title + '</h2>' +
      (x.eq.length ? '<div class="x-eqs">' + x.eq.map(eqHTML).join('') + '</div>' : '') +
      '<section><h3>👀 Что видим</h3><p>' + x.see + '</p></section>' +
      '<section><h3>💡 Почему так</h3><p>' + x.why + '</p></section>' +
      '<section><h3>🌍 Где в жизни</h3><p>' + x.life + '</p></section>' +
      '<p class="x-safety">⚠️ ' + x.safety + '</p>';
    info.scrollTop = 0;
  }

  function buildChips(id) {
    chips.innerHTML = '';
    chips.hidden = id !== 'flame';
    if (chips.hidden) return;
    SC.metals.forEach(function (m, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'x-metal'; b.setAttribute('aria-pressed', 'false');
      b.style.setProperty('--m', 'rgb(' + m.c.join(',') + ')');
      b.innerHTML = '<i></i>' + m.ion;
      b.title = m.name + ' — ' + m.word;
      b.addEventListener('click', function () {
        if (!big || big.id !== 'flame') return;
        if (!running) start();
        big.S.auto = false;
        big.scene.pick(big, big.S, i);
      });
      chips.appendChild(b);
    });
  }
  function markChip(i) {
    var list = chips.children;
    for (var k = 0; k < list.length; k++) list[k].setAttribute('aria-pressed', String(k === i));
  }

  function setPause(paused) {
    running = !paused;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.textContent = paused ? '▶' : '❚❚';
    pauseBtn.setAttribute('aria-label', paused ? 'Продолжить' : 'Пауза');
    if (paused && HL.sound) HL.sound.stopAll();
  }
  function start() {
    startBtn.hidden = true;
    if (HL.sound) HL.sound.unlock();
    if (big.started !== true) { big.reset(); big.started = true; }
    setPause(false);
    replayBtn.classList.remove('done');
  }
  function replay() {
    if (!big) return;
    if (HL.sound) HL.sound.stopAll();
    big.started = false;
    start();
    markChip(-1);
  }

  /* загрузить опыт на большой экран; now — запускать сразу (был клик) */
  function load(id, now) {
    var x = byId[id].data;
    if (HL.sound) HL.sound.stopAll();
    current = id;
    stage.style.setProperty('--c', x.color);
    big = new Engine(canvas, id, { q: phone() ? 0.65 : 1 });
    big.onSel = markChip;
    big.pad = id === 'flame' && phone() ? 108 : 62;
    fillInfo(x);
    buildChips(id);
    replayBtn.classList.remove('done');
    var activated = navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
    if (now || activated || !HL.sound || !HL.sound.on || /[?&]play=1/.test(location.search)) {
      startBtn.hidden = true;
      big.started = true;
      setPause(false);
    } else {
      /* пришли по ссылке: браузер не разрешит звук без нажатия, поэтому показываем кнопку запуска */
      big.skip(big.scene.poster);
      big.started = false;
      startBtn.hidden = false;
      setPause(true);
    }
    if (big.fit()) big.render();
  }

  function open(id, now) {
    if (!byId[id]) return;
    var wasClosed = stage.hidden;
    stage.hidden = false;
    document.body.classList.add('staged');
    load(id, now);
    var url = location.pathname + location.search + '#' + id;
    try {
      if (wasClosed && location.hash !== '#' + id) { history.pushState({ x: id }, '', url); pushed = true; }
      else history.replaceState({ x: id }, '', url);
    } catch (e) { /* адрес не обязателен */ }
    document.getElementById('x-close').focus({ preventScroll: true });
  }

  function hide() {
    stage.hidden = true;
    document.body.classList.remove('staged');
    if (HL.sound) HL.sound.stopAll();
    big = null; current = null; running = false; playAll = false;
  }
  function close() {
    if (stage.hidden) return;
    var back = pushed;
    pushed = false;
    hide();
    try {
      if (back) history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    } catch (e) { /* ok */ }
    setTimeout(refit, 30);
  }

  function step(d, now) {
    var list = order(), i = list.indexOf(byId[current]);
    open(list[(i + d + list.length) % list.length].data.id, now);
  }

  window.addEventListener('popstate', function () {
    var id = location.hash.slice(1);
    if (byId[id]) { if (id !== current) { stage.hidden = false; document.body.classList.add('staged'); load(id, true); } }
    else if (!stage.hidden) { pushed = false; hide(); setTimeout(refit, 30); }
  });
  window.addEventListener('hashchange', function () {
    var id = location.hash.slice(1);
    if (byId[id] && id !== current) open(id, true);
  });

  document.getElementById('x-close').addEventListener('click', close);
  document.getElementById('x-prev').addEventListener('click', function () { step(-1, true); });
  document.getElementById('x-next').addEventListener('click', function () { step(1, true); });
  replayBtn.addEventListener('click', replay);
  startBtn.addEventListener('click', start);
  pauseBtn.addEventListener('click', function () {
    if (!big) return;
    if (!startBtn.hidden || big.started !== true) start();
    else setPause(running);
  });
  document.getElementById('x-full').addEventListener('click', function () {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    } catch (e) { HL.toast('Нажмите F11, чтобы развернуть на весь экран'); }
  });
  canvas.addEventListener('click', function () { if (big && !startBtn.hidden) start(); });
  document.getElementById('x-all').addEventListener('click', function () {
    open(order()[0].data.id, true);
    playAll = true;
    HL.toast('Все опыты подряд. ✕ — остановить');
  });

  document.addEventListener('keydown', function (e) {
    if (stage.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); step(1, true); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); step(-1, true); }
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); pauseBtn.click(); }
    else if (e.key === 'r' || e.key === 'к') replay();
  });

  /* ================= общий цикл ================= */
  var prev = 0, turn = 0;
  function advance(eng, dt) {
    var steps = Math.min(3, Math.ceil(dt / 0.034)), h = Math.min(dt, 0.1) / (steps || 1);
    for (var i = 0; i < steps; i++) eng.update(h);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = prev ? (now - prev) / 1000 : 0.016;
    prev = now;
    if (!stage.hidden) {
      if (!big) return;
      if (running) {
        advance(big, Math.min(dt, 0.1));
        big.render();
        var len = big.scene.len;
        bar.style.transform = 'scaleX(' + Math.min(1, big.t / len).toFixed(3) + ')';
        if (big.t > len) {
          replayBtn.classList.add('done');
          if (playAll) step(1, true);
        }
      }
      return;
    }
    /* витрина: за кадр обновляется несколько карточек по очереди, чтобы не грузить слабый компьютер */
    var live = cards.filter(function (c) { return c.eng && c.visible && (!calm || c === hover); });
    if (!live.length) return;
    var batch = [], count = Math.min(5, live.length);
    for (var i = 0; i < count; i++) batch.push(live[(turn + i) % live.length]);
    turn = (turn + count) % live.length;
    if (hover && hover.eng && batch.indexOf(hover) < 0) batch.push(hover);
    batch.forEach(function (card) {
      var eng = card.eng, el = card.last ? Math.min(0.1, (now - card.last) / 1000) : 0.033;
      card.last = now;
      advance(eng, el);
      if (eng.t > eng.scene.len) { eng.reset(); eng.skip(0.8); }
      eng.render();
    });
  }

  HL.show = {
    open: function (id) { open(id, true); },
    close: close,
    engine: function () { return big; },
    /* для проверки: показать опыт в заданную секунду */
    seek: function (time) {
      if (!big) return;
      big.reset(); big.skip(time); big.started = true; startBtn.hidden = true;
      setPause(true); big.render();
    }
  };

  document.addEventListener('DOMContentLoaded', function () {
    byGrade();
    var id = location.hash.slice(1);
    if (byId[id]) open(id, false);
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { setTimeout(prepare, 30); });
    requestAnimationFrame(frame);
  });
})();
