/* micro.js — «Микроскоп»: выбор препарата, плавное приближение, резкость и свет, опыты под стеклом.
   Тексты — в data/micro.js, рисунки — в js/microscenes.js.
   Колесо мыши, щипок двумя пальцами, двойное касание или стрелки меняют увеличение; препарат можно двигать пальцем. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var DATA = window.MICRO, SCENES = HL.microScenes;
  var TOOL = { eye: 'Простым глазом', light: 'Световой микроскоп', sem: 'Электронный микроскоп', atom: 'Модель частиц' };
  var TAU = Math.PI * 2;
  var calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  var canvas = $('mc-canvas'), ctx = canvas.getContext('2d'), lens = $('mc-lens');
  var buf = document.createElement('canvas'), bctx = buf.getContext('2d');

  var cur = 0, z = 0, zt = 0, shown = -1, pan = { x: 0, y: 0 };
  var act = null, a = 0, seed = 1, mems = {}, layers = {}, order = [];
  var focus = 50, auto = true, light = 70, filter = '';
  var T = 0, prev = 0, introTimer = 0, tourTimer = 0, hud = '';

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function ease(lo, hi, x) { x = clamp((x - lo) / (hi - lo), 0, 1); return x * x * (3 - 2 * x); }
  function spec() { return DATA[cur]; }
  function top() { return spec().levels.length - 1; }
  function action(id) { return (spec().actions || []).filter(function (x) { return x.id === id; })[0]; }
  function play(name, opts) { if (HL.sound && name) HL.sound.play(name, opts); }

  /* ---------- рисование ---------- */
  function clearLayers() { layers = {}; order = []; }
  function kit(target, level) {
    var id = spec().id;
    return {
      t: T, a: a, seed: seed,
      mem: mems[level] || (mems[level] = {}),
      /* неподвижные части рисуются один раз в запасную картинку — так микроскоп не тормозит на слабых компьютерах */
      layer: function (name, fn) {
        var size = Math.min(1700, Math.round(canvas.width * 1.5));
        var key = [id, seed, level, name, size].join('|');
        var cv = layers[key];
        if (!cv) {
          cv = layers[key] = document.createElement('canvas');
          cv.width = cv.height = size;
          var x = cv.getContext('2d');
          x.setTransform(size / 1500, 0, 0, size / 1500, size / 2, size / 2);
          fn(x);
          order.push(key);
          if (order.length > 9) delete layers[order.shift()];
        }
        target.drawImage(cv, -750, -750, 1500, 1500);
      }
    };
  }
  function drawLevel(target, level, scale) {
    var W = canvas.width, u = W / 1000 * scale;
    target.save();
    target.setTransform(u, 0, 0, u, W / 2 + pan.x * u, W / 2 + pan.y * u);
    SCENES[spec().id][level](target, kit(target, level));
    target.restore();
  }
  function render() {
    var W = canvas.width;
    if (!W) return;
    var k = Math.min(top(), Math.floor(z + 0.0005)), f = z - k;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (f < 0.004 || k >= top()) { drawLevel(ctx, k, 1); return; }
    /* переход: старая картинка растёт, а в середине проступает следующая */
    var sa = Math.pow(5, f), sb = Math.pow(5, f - 1), alpha = ease(0.12, 0.66, f);
    drawLevel(ctx, k, sa);
    if (alpha <= 0.01) return;
    if (buf.width !== W) buf.width = buf.height = W;
    drawLevel(bctx, k + 1, sb);
    var r = 735 * sb * W / 1000, cx = W / 2 + pan.x * sb * W / 1000, cy = W / 2 + pan.y * sb * W / 1000;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
    ctx.globalAlpha = alpha;
    ctx.drawImage(buf, 0, 0);
    ctx.restore();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    ctx.lineWidth = Math.max(2, W / 260);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - f)).toFixed(3) + ')';
    ctx.stroke();
  }

  /* ---------- увеличение и масштабная линейка ---------- */
  function magAt(v) {
    var L = spec().levels, k = Math.min(top(), Math.floor(v + 0.0005)), f = v - k;
    if (f < 0.004 || k >= top()) return L[k].mag;
    return Math.exp(Math.log(L[k].mag) + (Math.log(L[k + 1].mag) - Math.log(L[k].mag)) * f);
  }
  function two(v) { if (v < 10) return Math.round(v * 10) / 10; var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10) - 1); return Math.round(v / p) * p; }
  function ru(v) { return String(Number(v.toPrecision(3))).replace('.', ','); }
  function shortMag(m) { return m >= 1e6 ? ru(m / 1e6) + ' млн' : String(m).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function longMag(m) { return String(Math.round(m)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function updateHud() {
    var m = magAt(z), fov = 0.18 / m, want = fov * 0.26;
    var p = Math.pow(10, Math.floor(Math.log(want) / Math.LN10)), n = want / p;
    var step = (n >= 5 ? 5 : n >= 2 ? 2 : 1) * p;
    var label = step >= 0.00999 ? ru(step * 100) + ' см' : step >= 0.000999 ? ru(step * 1000) + ' мм' : step >= 9.99e-7 ? ru(step * 1e6) + ' мкм' : ru(step * 1e9) + ' нм';
    var mag = '×' + longMag(two(m)), tool = TOOL[spec().levels[Math.round(z)].tool], width = (step / fov * 100).toFixed(1) + '%';
    var key = mag + tool + label + width;
    if (key === hud) return;
    hud = key;
    $('mc-mag').textContent = mag;
    $('mc-tool').textContent = tool;
    $('mc-bar').style.width = width;
    $('mc-len').textContent = label;
  }

  /* ---------- панель с пояснениями ---------- */
  function formulaHTML(f) {
    if (!f) return '';
    return /\)n$/.test(f) ? HL.fmt(f.slice(0, -1)) + '<sub>n</sub>' : HL.fmt(f);
  }
  function showLevel() {
    var lv = Math.round(zt), d = spec(), L = d.levels[lv];
    $('mc-step').textContent = (lv + 1) + ' из ' + d.levels.length + ' · ' + TOOL[L.tool];
    $('mc-title').textContent = L.title;
    $('mc-text').textContent = L.text;
    $('mc-legend').innerHTML = (L.legend || []).map(function (x) { return '<span><i style="background:' + x[1] + '"></i>' + x[0] + '</span>'; }).join('');
    var bs = $('mc-obj').querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', String(i === lv));
    var lvl = $('mc-level');
    lvl.classList.remove('in'); void lvl.offsetWidth; lvl.classList.add('in');
    showResult();
  }
  function showResult() {
    var box = $('mc-result'), ac = act && action(act);
    if (!ac) { box.hidden = true; return; }
    var L = spec().levels[Math.round(zt)];
    box.hidden = false;
    box.innerHTML = '<p>' + HL.esc(ac.done) + '</p>' +
      (ac.eq ? '<div class="eq">' + HL.eqHTML(HL.parseEquation(ac.eq)) + '</div>' : '') +
      (ac.semNote && L.tool === 'sem' ? '<p class="mc-sem">' + HL.esc(ac.semNote) + '</p>' : '');
  }
  function showActions() {
    $('mc-actions').innerHTML = (spec().actions || []).map(function (x) {
      var on = act === x.id && !x.auto;
      return '<button type="button" class="btn' + (on || x.instant ? ' ghost' : '') + '" data-act="' + x.id + '">' + (on ? '↻ Новый препарат' : x.label) + '</button>';
    }).join('');
  }
  function showSpecimen() {
    var d = spec();
    $('mc-name').textContent = d.name;
    $('mc-meta').innerHTML = (d.formula ? '<span class="mc-formula">' + formulaHTML(d.formula) + '</span>' : '') +
      d.grades.map(function (g) { return '<span class="badge g' + g + '">' + g + ' класс</span>'; }).join('');
    $('mc-fact').innerHTML = '<b>Интересно.</b> ' + HL.esc(d.fact);
    $('mc-obj').innerHTML = d.levels.map(function (L, i) {
      return '<button type="button" class="chip" data-level="' + i + '" aria-label="Увеличение ' + L.mag + '">×' + shortMag(L.mag) + '</button>';
    }).join('');
    $('mc-zoom').max = String((d.levels.length - 1) * 100);
    var bs = $('mc-slides').querySelectorAll('.mc-slide');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', String(i === cur));
    /* прокручиваем только ленту препаратов (на телефоне), а не всю страницу */
    var strip = $('mc-slides'), b = bs[cur];
    if (b && strip.scrollWidth > strip.clientWidth + 4) strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
    showActions();
  }

  /* ---------- управление ---------- */
  function go(level, quiet) {
    level = clamp(Math.round(level), 0, top());
    zt = level;
    if (calm) z = zt;
    if (level !== shown) {
      shown = level;
      showLevel();
      /* после смены объектива микроскоп сам наводится на резкость */
      if (!calm) { focus = 28; auto = true; }
      pan.x = pan.y = 0;
      if (!quiet) play('tap');
    }
  }
  function stopTour() {
    if (!tourTimer) return;
    clearTimeout(tourTimer); tourTimer = 0;
    $('mc-tour').textContent = '▶ Погружение';
    $('mc-tour').setAttribute('aria-pressed', 'false');
  }
  function userTouch() { clearTimeout(introTimer); stopTour(); }
  function tour() {
    if (tourTimer) { stopTour(); return; }
    clearTimeout(introTimer);
    $('mc-tour').textContent = '❚❚ Стоп';
    $('mc-tour').setAttribute('aria-pressed', 'true');
    go(0);
    (function next() {
      tourTimer = setTimeout(function () {
        if (Math.round(zt) >= top()) { stopTour(); return; }
        go(zt + 1, true);
        play('whoosh', { gain: 0.45 });
        next();
      }, 3400);
    })();
  }
  function select(i, level) {
    userTouch();
    cur = (i + DATA.length) % DATA.length;
    var d = spec();
    a = 0; mems = {}; clearLayers(); hud = '';
    act = (d.actions || []).filter(function (x) { return x.auto; }).map(function (x) { return x.id; })[0] || null;
    seed = d.id === 'snow' ? 1 + Math.floor(Math.random() * 90) : 1;
    var start = level === undefined ? 0 : clamp(level, 0, d.levels.length - 1);
    z = zt = start; shown = -1; pan.x = pan.y = 0;
    showSpecimen();
    go(start, true);
    try { history.replaceState(null, '', '#' + d.id); } catch (e) { /* ok */ }
    /* сначала показываем предмет как есть, потом приближаем */
    if (level === undefined) introTimer = setTimeout(function () { go(1, true); }, calm ? 0 : 1100);
  }
  function run(id) {
    var ac = action(id);
    if (!ac) return;
    userTouch();
    if (ac.instant) {
      seed = seed % 97 + 1; a = 0; act = null; clearLayers();
      if (!calm) { focus = 30; auto = true; }
    } else if (act === id && !ac.auto) { act = null; a = 0; clearLayers(); }
    else {
      act = id; a = calm ? 1 : 0.001; clearLayers();
      /* опыт виден только под стеклом: из вида «глазом» приближаем */
      if (Math.round(zt) === 0 && !ac.auto) go(1, true);
    }
    mems = {};
    showActions(); showResult();
    play(ac.sound, { dur: Math.min(4, ac.dur || 1) });
  }

  $('mc-actions').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) run(b.getAttribute('data-act'));
  });
  $('mc-obj').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) { userTouch(); go(+b.getAttribute('data-level')); }
  });
  $('mc-tour').addEventListener('click', tour);
  $('mc-zoom').addEventListener('input', function () {
    userTouch();
    z = this.value / 100;
    go(z, true);
    zt = z;
  });
  $('mc-zoom').addEventListener('change', function () { go(this.value / 100, true); });
  $('mc-focus').addEventListener('input', function () { auto = false; focus = +this.value; });
  $('mc-light').addEventListener('input', function () { light = +this.value; });

  var wheelSum = 0, wheelLock = 0;
  lens.addEventListener('wheel', function (e) {
    e.preventDefault();
    userTouch();
    var now = Date.now();
    if (now < wheelLock) return;
    wheelSum += e.deltaY;
    if (Math.abs(wheelSum) < 40) return;
    go(Math.round(zt) + (wheelSum < 0 ? 1 : -1));
    wheelSum = 0; wheelLock = now + 450;
  }, { passive: false });

  var touches = {}, pinch = null, moved = 0, lastTap = 0;
  function pts() { return Object.keys(touches).map(function (k) { return touches[k]; }); }
  function gap(p) { return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1; }
  lens.addEventListener('pointerdown', function (e) {
    userTouch();
    try { lens.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
    if (!pts().length) moved = 0;
    touches[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (pts().length === 2) pinch = { d: gap(pts()), z: z };
  });
  lens.addEventListener('pointermove', function (e) {
    var p = touches[e.pointerId];
    if (!p) return;
    var dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (pinch && pts().length === 2) {
      var v = clamp(pinch.z + Math.log(gap(pts()) / pinch.d) / Math.LN2 * 0.9, 0, top());
      go(v, true); z = zt = v;
    } else if (pts().length === 1) {
      var k = 1000 / (lens.clientWidth || 1000);
      pan.x = clamp(pan.x + dx * k, -170, 170);
      pan.y = clamp(pan.y + dy * k, -170, 170);
    }
  });
  function release(e) {
    if (!touches[e.pointerId]) return;
    delete touches[e.pointerId];
    if (pinch) { if (pts().length < 2) { pinch = null; moved = 99; go(zt, true); } return; }
    if (moved < 10 && e.type === 'pointerup') {
      var now = Date.now();
      if (now - lastTap < 380) { go(Math.round(zt) >= top() ? 0 : Math.round(zt) + 1); lastTap = 0; }
      else lastTap = now;
    }
  }
  lens.addEventListener('pointerup', release);
  lens.addEventListener('pointercancel', release);

  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
    var dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    userTouch();
    go(Math.round(zt) + dir);
  });

  /* ---------- коробка с препаратами ---------- */
  function buildSlides() {
    $('mc-slides').innerHTML = DATA.map(function (d, i) {
      return '<button type="button" class="mc-slide" data-i="' + i + '" aria-pressed="false" title="' + HL.esc(d.name) + '"><span class="mc-thumb"><canvas width="150" height="150"></canvas></span><span class="mc-label">' + HL.esc(d.short) + '</span></button>';
    }).join('');
    $('mc-slides').addEventListener('click', function (e) {
      var b = e.target.closest('.mc-slide');
      if (!b) return;
      play('tap');
      select(+b.getAttribute('data-i'));
    });
    var list = $('mc-slides').querySelectorAll('canvas'), n = 0;
    /* картинки на коробке — по одной за раз, чтобы страница открывалась сразу */
    (function next() {
      if (n >= DATA.length) return;
      var d = DATA[n], x = list[n].getContext('2d');
      x.beginPath(); x.arc(75, 75, 73, 0, TAU); x.clip();
      x.setTransform(0.16, 0, 0, 0.16, 75, 75);
      SCENES[d.id][1](x, { t: 2.2, a: d.id === 'silver' ? 1 : 0, seed: 1, mem: {}, layer: function (name, fn) { fn(x); } });
      n++;
      setTimeout(next, 40);
    })();
  }
  function markGrade() {
    var bs = $('mc-slides').querySelectorAll('.mc-slide');
    for (var i = 0; i < bs.length; i++) {
      var ok = HL.gradeMatch(DATA[i].grades);
      bs[i].classList.toggle('dim', !ok);
      bs[i].style.order = ok ? '0' : '1';
    }
  }
  document.addEventListener('hl:grade', function () {
    markGrade();
    if (!HL.gradeMatch(spec().grades)) {
      for (var i = 0; i < DATA.length; i++) if (HL.gradeMatch(DATA[i].grades)) { select(i); break; }
    }
  });

  /* ---------- размер и главный цикл ---------- */
  function resize() {
    var w = lens.clientWidth;
    if (!w) return;
    var px = Math.min(1100, Math.round(w * Math.min(window.devicePixelRatio || 1, 1.6)));
    if (Math.abs(canvas.width - px) < 3) return;
    canvas.width = canvas.height = px;
    clearLayers();
    render();
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(lens);
  window.addEventListener('resize', resize);

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = (now - prev) / 1000;
    if (dt < 0.024) return;
    prev = now;
    if (document.hidden) return;
    dt = Math.min(dt, 0.1);
    T += dt;
    if (z !== zt) {
      z += (zt - z) * (1 - Math.exp(-dt * 3.8));
      if (Math.abs(zt - z) < 0.006) z = zt;
    }
    if (act && a < 1) {
      a = Math.min(1, a + dt / (action(act).dur || 6));
      if (a === 1) clearLayers();
    }
    if (auto && focus !== 50) {
      focus += (50 - focus) * (1 - Math.exp(-dt * 4));
      if (Math.abs(50 - focus) < 0.6) focus = 50;
      $('mc-focus').value = String(Math.round(focus));
    }
    var blur = Math.abs(focus - 50) / 50 * 11, bright = 0.35 + light / 100 * 0.93;
    var f = (blur > 0.2 ? 'blur(' + blur.toFixed(1) + 'px) ' : '') + (Math.abs(bright - 1) > 0.02 ? 'brightness(' + bright.toFixed(2) + ')' : '');
    if (f !== filter) { filter = f; canvas.style.filter = f; }
    var slider = $('mc-zoom');
    if (document.activeElement !== slider) slider.value = String(Math.round(z * 100));
    render();
    updateHud();
  }

  function fromHash() {
    var m = /^#([a-z0-9]+?)(?:-([1-4]))?$/.exec(location.hash || '');
    if (!m) return null;
    for (var i = 0; i < DATA.length; i++) if (DATA[i].id === m[1]) return [i, m[2] ? +m[2] - 1 : undefined];
    return null;
  }
  window.addEventListener('hashchange', function () { var h = fromHash(); if (h) select(h[0], h[1]); });

  document.addEventListener('DOMContentLoaded', function () {
    buildSlides();
    markGrade();
    var h = fromHash();
    if (!h) {
      var first = 0;
      for (var i = 0; i < DATA.length; i++) if (HL.gradeMatch(DATA[i].grades)) { first = i; break; }
      h = [first, undefined];
    }
    select(h[0], h[1]);
    resize();
    requestAnimationFrame(frame);
  });

  /* для автоматической проверки */
  HL.micro = { select: select, go: go, run: run, seek: function (v) { a = v; clearLayers(); }, state: function () { return { id: spec().id, level: Math.round(zt), z: z, a: a, act: act }; } };
})();
