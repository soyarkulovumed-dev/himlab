/* lab.js — интерфейс виртуальной лаборатории: полка, пробирка (SVG-анимации), панель результата,
   готовые опыты по шагам и режим «Предскажи результат». Логика реакций — в labengine.js. */
(function () {
  'use strict';
  var LAB = window.LAB, E = window.LabEngine;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';

  var tube = E.newTube();
  var added = [];
  var run = null;
  var timers = [];
  var gasTimer = null, hotTimer = null, flameTimer = null;
  var lastPpt = null;
  var deferred = null;

  function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
  function snd(name, o) { if (HL.sound) HL.sound.play(name, o); }
  /* перезапустить CSS-анимацию: тряска пробирки, вспышка реакции, «волнение» жидкости */
  var fxTimers = {};
  function fx(el, cls, ms) {
    el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls);
    clearTimeout(fxTimers[cls]);
    fxTimers[cls] = setTimeout(function () { el.classList.remove(cls); }, ms);
  }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  function svg(name, attrs, parent) {
    var el = document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(el);
    return el;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  /* геометрия стакана в координатах SVG (viewBox 240×360): стенки x 40…200, дно y = 310, высота жидкости 280 */
  var G = { cx: 120, x0: 40, x1: 200, bot: 310, h: 280 };
  /* формы твёрдых веществ нарисованы в «старых» координатах (центр дна 110, 340): переводим их в новые с увеличением ×1,5 */
  var SOLID_T = 'translate(120 310) scale(1.5) translate(-110 -340)';
  function surfaceY() { return G.bot - tube.level * G.h; }

  /* ---------- полка ---------- */
  var shelfGroup = LAB.shelves[0].id;
  /* полка разбита на вкладки (кислоты и щёлочи, соли, металлы…), чтобы всё помещалось на экране доски;
     nextId — вещество, которое по плану опыта нужно добавить следующим (подсвечивается) */
  function renderShelf(nextId) {
    var h = '<div class="shelf-tabs">' + LAB.shelves.map(function (s) {
      return '<button type="button" class="chip" data-grp="' + s.id + '" aria-pressed="' + (s.id === shelfGroup) + '">' + s.title + '</button>';
    }).join('') + '</div><div class="shelf-row">';
    Object.keys(LAB.reagents).filter(function (id) { return LAB.reagents[id].group === shelfGroup; }).forEach(function (id) {
      var R = LAB.reagents[id];
      var sw = R.kind === 'gas' ? '#d9e2f0' : R.kind === 'solid' ? R.solid.color : R.color;
      /* у вещества с формулой крупно формула, мелко название; у индикаторов и других без формулы — крупно название, мелко «индикатор» */
      var label = R.f ? HL.fmt(R.f) : HL.esc(R.name);
      var sub = R.f ? R.name : (R.kind === 'drops' ? 'индикатор' : '');
      h += '<button type="button" class="rg' + (R.hazard ? ' haz' : '') + (id === nextId ? ' next' : '') + '" data-id="' + HL.esc(id) + '">' +
        '<i class="' + (R.kind === 'solid' ? 'sq' : '') + '" style="background:' + sw + '"></i>' +
        '<span class="t' + (R.f ? '' : ' nm') + '">' + label + (sub ? '<small>' + HL.esc(sub) + '</small>' : '') + '</span></button>';
    });
    $('shelf').innerHTML = h + '</div>';
  }

  /* ---------- пробирка ---------- */
  function renderContents() {
    var el = $('contents');
    if (!added.length) { el.textContent = 'Пробирка пуста: нажмите на вещество или «Удиви меня»'; return; }
    el.innerHTML = 'В пробирке: ' + added.map(function (id) {
      var R = LAB.reagents[id];
      return '<b>' + (R.f ? HL.fmt(R.f) : HL.esc(R.name)) + '</b>';
    }).join(' → ');
  }

  function solidShape(s) {
    var g = svg('g', { 'class': 'solid', 'data-id': s.id });
    var pos = svg('g', { 'class': 'pos' }, g);
    var bob = svg('g', { 'class': 'bob' }, pos);
    var c = s.color;
    function poly(points) { svg('polygon', { 'class': 'c', points: points, fill: c, stroke: 'rgba(0,0,0,.25)', 'stroke-width': 1 }, bob); }
    switch (s.shape) {
      case 'granule':
        poly('92,338 97,328 106,326 111,333 108,339'); poly('108,339 114,326 124,325 128,334 124,339'); poly('118,339 123,331 132,331 135,339'); break;
      case 'ribbon':
        svg('path', { 'class': 'c', d: 'M84 338 C92 300 102 332 110 296 S128 322 138 284', fill: 'none', stroke: c, 'stroke-width': 5, 'stroke-linecap': 'round' }, bob); break;
      case 'nail':
        svg('rect', { 'class': 'c', x: 106, y: 246, width: 5, height: 92, rx: 2, fill: c, stroke: 'rgba(0,0,0,.3)', 'stroke-width': 1, transform: 'rotate(-14 108 338)' }, bob);
        svg('rect', { 'class': 'c', x: 97, y: 242, width: 18, height: 5, rx: 2, fill: c, stroke: 'rgba(0,0,0,.3)', 'stroke-width': 1, transform: 'rotate(-14 108 338)' }, bob); break;
      case 'wire':
        svg('path', { 'class': 'c', d: 'M96 338 C96 322 124 322 124 306 C124 290 96 290 96 274 C96 258 124 258 124 242', fill: 'none', stroke: c, 'stroke-width': 4, 'stroke-linecap': 'round' }, bob); break;
      case 'piece':
        svg('rect', { 'class': 'c', x: 100, y: 324, width: 20, height: 14, rx: 4, fill: c, stroke: 'rgba(0,0,0,.25)', 'stroke-width': 1 }, bob); break;
      case 'lumps':
        poly('86,339 92,324 104,322 108,337'); poly('104,339 110,320 124,318 130,337'); poly('122,339 128,328 140,330 142,339'); break;
      case 'powder':
        /* порошок лежит на круглом дне: считаем высоту дна под каждой точкой и переводим в «старые» координаты */
        for (var i = 0; i < 60; i++) {
          var nx = rnd(G.x0 + 22, G.x1 - 22), ny = 230 + Math.sqrt(6400 - (nx - G.cx) * (nx - G.cx)) - 6 - rnd(0, 16);
          svg('circle', { 'class': 'c', cx: (110 + (nx - 120) / 1.5).toFixed(1), cy: (340 + (ny - 310) / 1.5).toFixed(1), r: rnd(1.6, 3).toFixed(1), fill: c }, bob);
        }
        break;
    }
    return g;
  }

  function renderSolids() {
    var host = $('solids');
    var existing = {};
    Array.prototype.forEach.call(host.querySelectorAll('.solid'), function (n) { existing[n.getAttribute('data-id')] = n; });
    var keep = {};
    tube.solids.forEach(function (s, i) {
      keep[s.id] = true;
      var n = existing[s.id];
      if (!n) { n = solidShape(s); host.appendChild(n); }
      var floats = s.shape === 'piece' && tube.level > 0;
      var dx = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 22;
      var dy = floats ? surfaceY() - 296 : 0; /* кусочек натрия плавает на поверхности */
      n.querySelector('.pos').setAttribute('transform', 'translate(' + dx + ' ' + dy + ') ' + SOLID_T);
      n.classList.toggle('float', floats);
      n.style.transform = 'scale(' + s.scale + ')';
      Array.prototype.forEach.call(n.querySelectorAll('.c'), function (c) {
        if (c.getAttribute('fill') !== 'none') c.style.fill = s.color; else c.style.stroke = s.color;
      });
    });
    Object.keys(existing).forEach(function (id) {
      if (!keep[id]) {
        var n = existing[id];
        n.classList.add('gone');
        setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 3200);
      }
    });
  }

  function spawnFalling(color) {
    var host = $('falling');
    var y0 = surfaceY();
    snd('sparkle', { dur: 1.4 });
    for (var i = 0; i < 30; i++) {
      var c = svg('circle', { cx: rnd(G.x0 + 16, G.x1 - 16).toFixed(1), cy: (y0 + rnd(2, 14)).toFixed(1), r: rnd(2.2, 4.6).toFixed(1), fill: color, 'class': 'fall' }, host);
      c.style.setProperty('--dy', (G.bot - 16 - y0 - rnd(0, 22)) + 'px');
      c.style.setProperty('--dur', rnd(1.2, 2.4).toFixed(2) + 's');
      c.style.setProperty('--delay', rnd(0, 1.1).toFixed(2) + 's');
    }
    setTimeout(function () { host.innerHTML = ''; }, 4200);
  }

  function startGas(intensity) {
    clearInterval(gasTimer);
    if (!intensity || tube.level <= 0) return;
    snd('fizz', { dur: intensity >= 3 ? 5 : intensity === 2 ? 3.5 : 2, gain: intensity >= 3 ? 1.3 : intensity === 2 ? 0.85 : 0.5 });
    if (intensity >= 3) fx($('tube'), 'shake', 1800);
    var every = intensity >= 3 ? 70 : intensity === 2 ? 150 : 360;
    var dur = intensity >= 3 ? 7000 : 4800;
    var host = $('bubbles');
    var stopAt = Date.now() + dur;
    gasTimer = setInterval(function () {
      if (Date.now() > stopAt) { clearInterval(gasTimer); E.calm(tube); return; }
      var bx = rnd(G.x0 + 24, G.x1 - 24);
      var by = Math.min(G.bot - 8, 230 + Math.sqrt(Math.max(0, 6400 - (bx - G.cx) * (bx - G.cx))) - 8); /* пузырьки рождаются на дне */
      var b = svg('circle', { cx: bx.toFixed(1), cy: by.toFixed(1), r: rnd(3.2, 7).toFixed(1), 'class': 'bub' }, host);
      b.style.setProperty('--rise', Math.max(30, by - surfaceY() - 4) + 'px');
      b.style.setProperty('--dur', rnd(1.5, 2.6).toFixed(2) + 's');
      b.addEventListener('animationend', function () { if (b.parentNode) b.parentNode.removeChild(b); });
    }, every);
  }

  function setHot(level) {
    clearTimeout(hotTimer);
    var t = $('tube');
    if (!level) { t.classList.remove('hot'); $('steam').classList.remove('on'); return; }
    t.classList.add('hot');
    if (level >= 2) $('steam').classList.add('on');
    hotTimer = setTimeout(function () { t.classList.remove('hot'); $('steam').classList.remove('on'); }, level >= 2 ? 6000 : 3500);
  }

  function showFlame(ms) {
    snd('whoosh', { dur: 0.6, gain: 0.8 });
    snd('roar', { dur: ms / 1000, gain: 0.55 });
    var f = $('flame'), s = $('steam');
    f.classList.add('on'); s.classList.add('on');
    clearTimeout(flameTimer);
    flameTimer = setTimeout(function () { f.classList.remove('on'); s.classList.remove('on'); }, ms);
  }

  function render() {
    $('liquidG').style.transform = 'translateY(' + ((1 - tube.level) * G.h) + 'px)';
    $('liquid').style.fill = tube.color || LAB.C0;
    $('liquid2').style.fill = tube.color || LAB.C0;
    $('liquid').style.opacity = tube.mirror ? 0.22 : 0.85;
    $('liquid2').style.opacity = tube.mirror ? 0.1 : 0.45;
    /* пробирка подсвечивает стол цветом того, что внутри */
    $('glow').style.fill = tube.mirror ? '#dfe6f5' : tube.ppt || tube.color || LAB.C0;
    $('glow').style.opacity = tube.level > 0 ? 0.55 : 0;
    $('tube').classList.toggle('empty', !added.length);
    $('cloud').style.opacity = tube.cloudy || 0;
    $('mirror').style.opacity = tube.mirror ? 1 : 0;
    var pg = $('pptG');
    if (tube.ppt) {
      $('ppt').style.fill = tube.ppt;
      if (lastPpt !== tube.ppt || !pg.classList.contains('on')) { if (!pg.classList.contains('on')) spawnFalling(tube.ppt); }
      pg.classList.add('on');
    } else { pg.classList.remove('on'); }
    lastPpt = tube.ppt;
    renderSolids();
    renderContents();
    if (tube.gas) startGas(tube.gas);
    if (tube.heat) setHot(tube.heat);
  }

  /* ---------- «наливание» ---------- */
  function animatePour(R) {
    var yEnd = Math.max(50, tube.level > 0 ? surfaceY() : G.bot - 12);
    fx($('liquidG'), 'slosh', 2000);
    if (R.kind === 'liquid') snd('pour', { dur: 0.85 });
    else if (R.kind === 'drops') { snd('bubble', { delay: 0.7 }); snd('bubble', { delay: 0.92 }); snd('bubble', { delay: 1.14 }); }
    else if (R.kind === 'solid') snd('pop', { gain: 0.25, delay: 0.7 });
    else if (R.kind === 'gas') { snd('hiss', { dur: 1.4, gain: 0.9 }); startGas(1); }
    if (R.kind === 'liquid') {
      var r = svg('rect', { x: G.cx - 4, y: 0, width: 8, height: yEnd, rx: 4, fill: R.color, 'class': 'stream' }, $('tube'));
      r.style.opacity = .95;
      setTimeout(function () { if (r.parentNode) r.parentNode.removeChild(r); }, 1000);
    } else if (R.kind === 'drops') {
      for (var i = 0; i < 3; i++) {
        var d = svg('circle', { cx: G.cx, cy: 8, r: 5.5, fill: '#9bb7d6', 'class': 'dropper' }, $('tube'));
        d.style.setProperty('--dy', (yEnd - 14) + 'px');
        d.style.animationDelay = (i * 0.22) + 's';
        (function (n) { setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 1500); })(d);
      }
    } else if (R.kind === 'solid') {
      var s = svg('circle', { cx: G.cx, cy: 8, r: 11, fill: R.solid.color, stroke: 'rgba(0,0,0,.3)', 'class': 'dropper' }, $('tube'));
      s.style.setProperty('--dy', (yEnd - 14) + 'px');
      setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 1000);
    }
  }

  /* ---------- панель результата ---------- */
  function eqLine(str) { return '<div class="eq">' + HL.eqHTML(HL.parseEquation(str)) + '</div>'; }

  function placeholder() {
    $('result').innerHTML = '<div class="empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6l-5.500 9.500A2 2 0 0 0 6.200 21.500h11.600a2 2 0 0 0 1.700-3L14 9V3"/><path d="M7.500 15h9"/></svg>' +
      '<p><b>Здесь появится результат опыта.</b><br>Выберите готовый опыт сверху или нажмите на вещество на полке.</p></div>';
  }

  function reagentCard(id) {
    var R = LAB.reagents[id];
    var kind = { liquid: 'раствор / жидкость', drops: 'индикатор (капли)', solid: 'твёрдое вещество', gas: 'газ' }[R.kind];
    return '<div class="res-head"><span class="pill info">В пробирку добавлено</span><h3>' + HL.esc(R.name) + (R.f ? ' (' + HL.fmt(R.f) + ')' : '') + '</h3></div>' +
      '<div class="rtype">' + kind + '</div>' +
      '<div class="blk"><h4>Что дальше?</h4><p>Добавьте второе вещество и посмотрите, что произойдёт. Подумайте заранее: будет ли реакция? Что мы увидим?</p></div>' +
      (R.hazard ? '<div class="blk safety"><h4>Техника безопасности</h4><p>⚠ ' + HL.esc(R.hazard) + '</p></div>' : '');
  }

  function reactionCard(rule) {
    var h = '<div class="res-head"><span class="pill ok">Реакция идёт</span><h3>' + HL.esc(rule.name) + '</h3></div>' +
      '<div class="rtype">' + HL.esc(rule.type) + '</div>' +
      '<div class="blk obs"><h4>Что мы наблюдаем</h4><p>' + HL.esc(rule.obs) + '</p></div>';
    if (rule.eq && rule.eq.length) {
      h += '<div class="blk"><h4>Уравнение реакции</h4>' + rule.eq.map(eqLine).join('');
      if (rule.ion) h += '<h5>Сокращённое ионное уравнение</h5>' + eqLine(rule.ion);
      h += '</div>';
    }
    h += '<div class="blk"><h4>Почему так происходит</h4><p>' + HL.esc(rule.why) + '</p></div>';
    if (rule.safety) h += '<div class="blk safety"><h4>Техника безопасности</h4><p>⚠ ' + HL.esc(rule.safety) + '</p></div>';
    if (rule.topic) h += '<div class="rtopic">Тема: ' + HL.esc(rule.topic) + '</div>';
    return h;
  }

  function pendingCard() {
    return '<div class="res-head"><span class="pill wait">Нужно нагревание</span><h3>Реакция пока не идёт</h3></div>' +
      '<div class="blk"><h4>Что делать</h4><p>Эти вещества реагируют только при нагревании. Нажмите «🔥 Нагреть» под пробиркой.</p></div>';
  }

  function noRxCard(info) {
    return '<div class="res-head"><span class="pill no">' + HL.esc(info.title || 'Реакция не идёт') + '</span></div>' +
      '<div class="blk"><h4>Почему</h4><p>' + HL.esc(info.why) + '</p></div>';
  }

  /* Пара не описана: честно говорим об этом и предлагаем опыты, которые в базе есть (кнопка запускает опыт сама) */
  function noDataCard(id) {
    var R = LAB.reagents[id], list = id ? E.partners(id).slice(0, 8) : [];
    var h = '<div class="res-head"><span class="pill info">Нет готового ответа</span></div>' +
      '<div class="blk"><h4>Что это значит</h4><p>Для этой комбинации в базе ХимЛаба нет готового опыта: возможно, реакция идёт, но выходит за рамки школьной программы.</p></div>';
    if (list.length) {
      h += '<div class="blk"><h4>С веществом «' + HL.esc(R.name) + '» в базе есть опыты с</h4><div class="sugg">' + list.map(function (p) {
        return '<button type="button" class="chip" data-pair="' + HL.esc(id) + '|' + HL.esc(p.id) + '">' + HL.esc(LAB.reagents[p.id].name) + (p.reacts ? '' : ' <span class="g">без реакции</span>') + '</button>';
      }).join('') + '</div><p class="muted small">Нажмите на вещество — пробирка очистится и опыт запустится.</p></div>';
    }
    return h;
  }

  /* реакция: вспышка вокруг пробирки, звук и (на телефоне) плашка с названием прямо под ней */
  function celebrate(res) {
    var b = $('banner');
    if (res.status !== 'reaction') {
      b.hidden = true;
      if (res.status === 'noRx') snd('tap');
      return;
    }
    var v = res.rule.v || {};
    var bench = $('tube').closest('.bench');
    bench.style.setProperty('--rx', v.ppt || v.liquid || '#2ef2c2');
    fx(bench, 'react', 1500);
    snd('chime', { delay: 0.1 });
    if (v.heat >= 2) fx($('tube'), 'shake', 1600);
    b.innerHTML = '<span>✔</span><b>' + HL.esc(res.rule.name) + '</b><em>подробнее ↓</em>';
    b.hidden = false;
  }

  function showResult(res, id) {
    var h = '';
    celebrate(res);
    if (res.status === 'added') h = reagentCard(id);
    else if (res.status === 'reaction') h = reactionCard(res.rule);
    else if (res.status === 'pending') h = pendingCard();
    else if (res.status === 'noRx') h = noRxCard(res.info);
    else if (res.status === 'noData') h = noDataCard(id);
    $('result').innerHTML = h;
  }

  /* запуск опыта «из подсказки»: два вещества, газ и капли индикатора — вторыми */
  function startPair(a, b) {
    var k = function (x) { return LAB.reagents[x].kind; };
    if (k(a) === 'gas' || k(a) === 'drops') { var t = a; a = b; b = t; }
    startExperiment({ id: 'pair:' + a + '+' + b, title: LAB.reagents[a].name + ' + ' + LAB.reagents[b].name, grades: [], steps: [a, b], idea: 'Опыт из базы лаборатории.' });
    autoRun();
  }

  /* ---------- добавление вещества ---------- */
  function pourUI(id, opts) {
    opts = opts || {};
    var res = E.pour(tube, id);
    if (res.status === 'full') { HL.toast('Пробирка полная — нажмите «Очистить»'); return res; }
    if (res.status === 'needLiquid') { HL.toast('Сначала налейте раствор в пробирку'); return res; }
    added.push(id);
    var R = LAB.reagents[id];
    var predict = $('predict').checked && !opts.skipPredict && res.status !== 'added';
    if (predict) {
      /* сначала льём, а результат покажем по кнопке */
      animatePour(R);
      $('contents').innerHTML = 'Добавлено: <b>' + (R.f ? HL.fmt(R.f) : HL.esc(R.name)) + '</b>';
      $('result').innerHTML = '<div class="predict-box"><span class="pill wait">Подумайте</span><h3>Что произойдёт?</h3>' +
        '<p>Обсудите в классе: будет ли реакция? Изменится ли цвет, выпадет ли осадок, выделится ли газ или тепло? Запишите предсказание.</p>' +
        '<button type="button" class="btn" id="btn-reveal">Показать результат</button></div>';
      deferred = function () { render(); showResult(res, id); deferred = null; };
      return res;
    }
    animatePour(R);
    later(function () { render(); showResult(res, id); }, 750);
    return res;
  }

  function heatUI() {
    if (deferred) { deferred(); }
    showFlame(2800);
    var res = E.heat(tube);
    if (res.status === 'reaction') {
      later(function () { render(); showResult(res); }, 1600);
    } else {
      HL.toast('Нагревание ничего не меняет в этой пробирке');
    }
    return res;
  }

  function clearAll() {
    clearTimers();
    clearInterval(gasTimer); clearTimeout(hotTimer); clearTimeout(flameTimer);
    tube = E.newTube();
    added = []; deferred = null; lastPpt = null;
    $('bubbles').innerHTML = ''; $('falling').innerHTML = '';
    $('flame').classList.remove('on'); $('steam').classList.remove('on'); $('tube').classList.remove('hot');
    var old = $('tube').querySelectorAll('.stream, .dropper');
    Array.prototype.forEach.call(old, function (n) { n.parentNode.removeChild(n); });
    $('solids').innerHTML = '';
    $('banner').hidden = true;
    if (HL.sound) HL.sound.stopAll();
    render();
    placeholder();
  }

  /* ---------- готовые опыты ---------- */
  function stepLabel(s) {
    if (s === 'HEAT') return '🔥 нагреть';
    var R = LAB.reagents[s];
    return R.f ? R.name + ' (' + R.f + ')' : R.name;
  }
  function gradesLabel(g) { return g.length === 1 ? g[0] : g[0] + '–' + g[g.length - 1]; }

  function renderExpList() {
    var all = LAB.experiments;
    var list = all.filter(function (ex) { return HL.gradeMatch(ex.grades); });
    $('exp-list').innerHTML = list.map(function (ex) {
      var on = run && run.ex.id === ex.id;
      return '<button type="button" class="chip" data-ex="' + ex.id + '" aria-pressed="' + !!on + '">' + HL.esc(ex.title) + '<span class="g">' + gradesLabel(ex.grades) + ' кл.</span></button>';
    }).join('');
  }

  function renderRun() {
    var box = $('exp-run');
    if (!run) { box.hidden = true; box.innerHTML = ''; renderShelf(null); return; }
    var r = run, ex = r.ex, done = r.i >= ex.steps.length;
    var nxt = !done && r.ex.steps[r.i] !== 'HEAT' ? r.ex.steps[r.i] : null;
    if (nxt) shelfGroup = LAB.reagents[nxt].group;
    renderShelf(nxt);
    var h = '<h3>' + HL.esc(ex.title) + '</h3><div class="idea">' + HL.esc(ex.idea) + '</div><div class="run-steps">';
    ex.steps.forEach(function (s, i) {
      h += '<span class="' + (i < r.i ? 'done' : i === r.i ? 'now' : '') + '">' + (i + 1) + '. ' + HL.esc(stepLabel(s)) + '</span>';
    });
    h += '</div><div class="run-btns">';
    if (!done) h += '<button type="button" class="btn sm" id="run-next">▶ Шаг ' + (r.i + 1) + '</button><button type="button" class="btn ghost sm" id="run-auto">▶▶ Весь опыт</button>';
    else h += '<span class="pill ok">Опыт завершён</span>';
    h += '<button type="button" class="btn ghost sm" id="run-reset">↺ Заново</button><button type="button" class="btn ghost sm" id="run-close">✕ Закрыть</button></div>';
    box.innerHTML = h; box.hidden = false;
  }

  /* можно передать id готового опыта или сам объект опыта (так запускаются опыты из подсказок) */
  function startExperiment(idOrObj) {
    var ex = typeof idOrObj === 'string' ? LAB.experiments.filter(function (e) { return e.id === idOrObj; })[0] : idOrObj;
    if (!ex) return;
    clearAll();
    run = { ex: ex, i: 0, auto: false };
    renderRun(); renderExpList();
  }

  function doStep(skipPredict) {
    if (!run || run.i >= run.ex.steps.length) return 0;
    var s = run.ex.steps[run.i];
    run.i++;
    var delay;
    if (s === 'HEAT') { heatUI(); delay = 4200; }
    else { var r = pourUI(s, { skipPredict: skipPredict }); delay = r && r.status === 'pending' ? 1600 : 3600; }
    renderRun();
    return delay;
  }

  function autoRun() {
    if (!run) return;
    run.auto = true;
    (function loop() {
      if (!run || !run.auto) return;
      var d = doStep(true);
      if (run && run.i < run.ex.steps.length) later(loop, d); else if (run) { run.auto = false; renderRun(); }
    })();
  }

  function resetRun() {
    if (!run) return;
    startExperiment(run.ex);
  }

  function closeRun() {
    run = null; renderRun(); renderExpList();
  }

  /* ---------- события ---------- */
  $('shelf').addEventListener('click', function (ev) {
    var tab = ev.target.closest('[data-grp]');
    if (tab) { shelfGroup = tab.getAttribute('data-grp'); renderShelf(run && run.i < run.ex.steps.length ? run.ex.steps[run.i] : null); return; }
    var b = ev.target.closest('.rg');
    if (!b) return;
    if (run) { run.auto = false; clearTimers(); }
    pourUI(b.getAttribute('data-id'));
    if (run) { run = null; renderRun(); renderExpList(); }
  });
  $('btn-clear').addEventListener('click', function () {
    if (run) { resetRun(); } else { clearAll(); }
  });
  $('btn-heat').addEventListener('click', heatUI);
  /* случайный опыт из тех, где есть на что посмотреть; сразу выполняется целиком */
  var lastRandom = '';
  $('btn-random').addEventListener('click', function () {
    var list = LAB.experiments.filter(function (ex) { return !ex.expect && ex.id !== lastRandom && HL.gradeMatch(ex.grades); });
    if (!list.length) return;
    var ex = list[Math.floor(Math.random() * list.length)];
    lastRandom = ex.id;
    startExperiment(ex.id);
    autoRun();
    var chip = $('exp-list').querySelector('[data-ex="' + ex.id + '"]');
    if (chip) $('exp-list').scrollTo({ left: chip.offsetLeft - $('exp-list').offsetLeft - 20, behavior: 'smooth' });
    HL.toast('Опыт: ' + ex.title);
  });
  $('banner').addEventListener('click', function () { $('result').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('exp-list').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ex]');
    if (b) startExperiment(b.getAttribute('data-ex'));
  });
  $('exp-run').addEventListener('click', function (ev) {
    var id = ev.target.id;
    if (id === 'run-next') doStep(false);
    else if (id === 'run-auto') autoRun();
    else if (id === 'run-reset') resetRun();
    else if (id === 'run-close') closeRun();
  });
  $('result').addEventListener('click', function (ev) {
    if (ev.target.id === 'btn-reveal' && deferred) deferred();
    var pr = ev.target.closest('[data-pair]');
    if (pr) { var ab = pr.getAttribute('data-pair').split('|'); startPair(ab[0], ab[1]); }
  });
  document.addEventListener('hl:grade', renderExpList);

  renderShelf();
  renderExpList();
  render();
  placeholder();

  var hash = (location.hash || '').slice(1);
  if (hash) startExperiment(decodeURIComponent(hash));
})();
