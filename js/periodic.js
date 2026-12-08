/* periodic.js — таблица Менделеева для интерактивной доски + 3D-сцена элемента (атом и кристалл). */
(function () {
  'use strict';
  var EL = window.ELEMENTS, CATN = window.ELEMENT_CATEGORIES, M = window.MODELS;
  var $ = function (id) { return document.getElementById(id); };
  var grid = $('pt-grid'), stage = $('stage');
  var cells = {}, tiles = {}, mode = 'cat', catFilter = null, school = false, query = '';
  var view = HL.store.get('ptview', 'table'); /* на телефоне можно переключиться на список крупных плиток */
  var MODES = [['cat', 'Категории'], ['metal', 'Металлы'], ['state', 'Состояние'], ['en', 'Электроотрицательность']];

  var GROUP_LABELS = ['IА', 'IIА', 'IIIБ', 'IVБ', 'VБ', 'VIБ', 'VIIБ', 'VIIIБ', 'VIIIБ', 'VIIIБ', 'IБ', 'IIБ', 'IIIА', 'IVА', 'VА', 'VIА', 'VIIА', 'VIIIА'];
  var STATE_NAMES = { solid: 'твёрдое', liquid: 'жидкое', gas: 'газ', unknown: 'неизвестно' };
  var STATE_COLORS = { solid: '#8da2c0', liquid: '#38bdf8', gas: '#fb923c', unknown: '#6f7aa3' };
  var METAL_COLORS = { metal: '#5b8cff', nonmetal: '#ffa63d', metalloid: '#2fd3a0' };
  var SCHOOL = {};
  [].concat(range(1, 36), [38, 47, 50, 53, 54, 56, 78, 79, 80, 82, 86, 88, 92]).forEach(function (z) { SCHOOL[z] = true; });

  function range(a, b) { var r = []; for (var i = a; i <= b; i++) r.push(i); return r; }
  function schoolMass(e) { return e.sym === 'Cl' ? 35.5 : Math.round(e.mass); }
  function typeLabel(e) { return e.metalloid ? 'полуметалл' : e.metal ? 'металл' : 'неметалл'; }
  function groupLabel(e) {
    if (e.z >= 58 && e.z <= 71) return 'IIIБ (лантаноид)';
    if (e.z >= 90 && e.z <= 103) return 'IIIБ (актиноид)';
    return GROUP_LABELS[e.group - 1];
  }
  function colorOf(e, m) {
    if (m === 'state') return STATE_COLORS[e.state];
    if (m === 'metal') return METAL_COLORS[e.metalloid ? 'metalloid' : e.metal ? 'metal' : 'nonmetal'];
    if (m === 'en') {
      if (e.en == null) return '#6f7aa3';
      var t = Math.max(0, Math.min(1, (e.en - 0.7) / 3.3));
      return 'hsl(' + Math.round(210 - 190 * t) + ' 72% 58%)';
    }
    return 'var(--c-' + e.cat + ')';
  }

  /* ---------- таблица ---------- */
  function build() {
    var h = '<div class="gh" style="grid-row:1;grid-column:1"></div>';
    GROUP_LABELS.forEach(function (g, i) { h += '<div class="gh" style="grid-row:1;grid-column:' + (i + 2) + '">' + g + '</div>'; });
    for (var p = 1; p <= 7; p++) h += '<div class="ph" style="grid-row:' + (p + 1) + ';grid-column:1">' + p + '</div>';
    EL.forEach(function (e) {
      h += '<button type="button" class="cell" data-z="' + e.z + '" style="grid-row:' + (e.row + 1) + ';grid-column:' + (e.col + 1) + ';--d:' + (e.row + e.col) * 22 + 'ms" aria-label="' + e.z + ', ' + HL.esc(e.name) + ', ' + e.sym + '">' +
        '<span class="n">' + e.z + '</span><span class="s">' + e.sym + '</span><span class="nm">' + HL.esc(e.name) + '</span></button>';
    });
    h += '<div class="fl" style="grid-row:10;grid-column:2" title="Лантаноиды">58–71</div><div class="fl" style="grid-row:11;grid-column:2" title="Актиноиды">90–103</div>';
    /* панель управления лежит в пустом месте таблицы (периоды 1–3, группы IIIБ–IIБ): так клетки получаются крупнее */
    h += '<div class="pt-ctl" id="pt-ctl"></div>';
    grid.innerHTML = h;
    Array.prototype.forEach.call(grid.querySelectorAll('.cell'), function (c) { cells[c.getAttribute('data-z')] = c; });
    /* список крупных плиток (телефон) */
    $('pt-list').innerHTML = EL.map(function (e) {
      return '<button type="button" class="cell" data-z="' + e.z + '"><span class="n">' + e.z + '</span><span class="s">' + e.sym + '</span><span class="nm">' + HL.esc(e.name) + '</span><span class="am">' + (e.unstable ? '[' + Math.round(e.mass) + ']' : HL.num(e.mass, 2)) + '</span></button>';
    }).join('');
    Array.prototype.forEach.call($('pt-list').children, function (c) { tiles[c.getAttribute('data-z')] = c; });
  }

  function legendHTML() {
    var h = '';
    if (mode === 'cat') {
      Object.keys(CATN).forEach(function (k) {
        h += '<button type="button" class="lg" data-cat="' + k + '" aria-pressed="' + (catFilter === k) + '" style="--c:var(--c-' + k + ')"><i></i>' + CATN[k] + '</button>';
      });
    } else if (mode === 'state') {
      Object.keys(STATE_NAMES).forEach(function (k) { h += '<span class="lg static" style="--c:' + STATE_COLORS[k] + '"><i></i>' + STATE_NAMES[k] + '</span>'; });
    } else if (mode === 'metal') {
      h += '<span class="lg static" style="--c:' + METAL_COLORS.metal + '"><i></i>металлы</span><span class="lg static" style="--c:' + METAL_COLORS.nonmetal + '"><i></i>неметаллы</span><span class="lg static" style="--c:' + METAL_COLORS.metalloid + '"><i></i>полуметаллы</span>';
    } else {
      h += '<span class="muted">низкая</span><span class="lg-grad"></span><span class="muted">высокая электроотрицательность</span>';
    }
    return h;
  }
  function segHTML() {
    return '<div class="seg" role="group" aria-label="Раскраска таблицы">' + MODES.map(function (m) {
      return '<button type="button" data-m="' + m[0] + '" aria-pressed="' + (mode === m[0]) + '">' + m[1] + '</button>';
    }).join('') + '</div>';
  }
  function searchHTML() {
    return '<input type="search" class="pt-search" placeholder="Найти: Fe, железо, 26" aria-label="Найти элемент" autocomplete="off" spellcheck="false" value="' + HL.esc(query) + '">';
  }
  function schoolHTML() { return '<label class="check"><input type="checkbox" data-school ' + (school ? 'checked' : '') + '> Основные для школы</label>'; }
  /* панель внутри таблицы (компьютер и доска) */
  function ctlHTML() {
    return '<div class="ctl-in"><div class="row">' + segHTML() + '</div><div class="row">' + searchHTML() + schoolHTML() + '</div>' +
      '<div class="pt-legend">' + legendHTML() + '</div></div>';
  }
  /* панель над таблицей (телефон): всё в ленты, чтобы таблица была видна сразу */
  function barHTML() {
    return '<div class="pt-top">' + searchHTML() + '<button type="button" class="chip" data-view>' + (view === 'list' ? '▦ Таблица' : '☰ Список') + '</button></div>' +
      '<div class="pt-line">' + segHTML() + '</div>' +
      '<div class="pt-line pt-legend">' + legendHTML() + schoolHTML() + '</div>';
  }

  function paint() {
    EL.forEach(function (e) { var col = colorOf(e, mode); cells[e.z].style.setProperty('--c', col); tiles[e.z].style.setProperty('--c', col); });
    $('pt-ctl').innerHTML = ctlHTML();
    $('pt-bar').innerHTML = barHTML();
    applyView();
    applyFilter();
  }
  function applyView() {
    var list = view === 'list' && document.documentElement.dataset.device === 'phone';
    $('pt-list').hidden = !list;
    $('pt-board').hidden = list;
  }
  function found(e) {
    var q = query.trim().toLowerCase().replace(/ё/g, 'е');
    if (!q) return true;
    if (/^[0-9]+$/.test(q)) return String(e.z) === q;
    if (/^[a-z]+$/.test(q)) return e.sym.toLowerCase().indexOf(q) === 0;
    return e.name.toLowerCase().replace(/ё/g, 'е').indexOf(q) === 0;
  }
  function applyFilter() {
    EL.forEach(function (e) {
      var ok = found(e);
      if (ok && school) ok = !!SCHOOL[e.z];
      if (ok && catFilter && mode === 'cat') ok = e.cat === catFilter;
      cells[e.z].classList.toggle('dim', !ok);
      cells[e.z].classList.toggle('hit', ok && !!query.trim());
      tiles[e.z].hidden = !ok;
    });
  }

  /* ---------- 3D-сцена элемента ---------- */
  var viewer = null;
  var st = { z: 0, tab: 'atom', variant: 'diamond', nucleus: false, orbits: true, n: 1, dense: false, labels: false, auto: true, charge: 0, iso: 0 };
  var NOBLE = { 2: 'гелия (He)', 10: 'неона (Ne)', 18: 'аргона (Ar)', 36: 'криптона (Kr)', 54: 'ксенона (Xe)' };
  function elWord(n) { return n % 10 === 1 && n % 100 !== 11 ? 'электрон' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'электрона' : 'электронов'; }
  function ionLabel(sym, q) { return sym + '<sup>' + (Math.abs(q) > 1 ? Math.abs(q) : '') + (q > 0 ? '+' : '−') + '</sup>'; }
  function isoLabel(sym, a) { return '<sup>' + a + '</sup>' + sym; }

  function latticeType(e) { return M.elementLattice[e.sym] || null; }
  function variants(e) { return e.sym === 'C' ? ['diamond', 'graphite'] : null; }

  function sceneFor(e) {
    if (st.tab === 'atom') return HL.buildAtom(e, { nucleusOnly: st.nucleus, hideOrbits: !st.orbits, mass: st.iso || 0, charge: st.charge });
    var t = e.sym === 'C' ? st.variant : latticeType(e);
    return HL.buildCrystal(t, { n: st.n, dense: st.dense, color: M.elementColors[e.sym], symbol: e.sym });
  }

  function infoHTML(e) {
    var atomTab = st.tab === 'atom', q = atomTab ? st.charge : 0, A = atomTab && st.iso ? st.iso : Math.round(e.mass);
    var neutrons = A - e.z, ne = e.z - q, shells = HL.ionShells(e.shells, q), outer = shells.length ? shells[shells.length - 1] : 0;
    var cfg = q ? null : HL.electronConfig(e.z);
    var ar = e.unstable ? 'радиоактивен, [' + Math.round(e.mass) + ']' : HL.num(e.mass, 3) + ' ≈ ' + HL.num(schoolMass(e), 1);
    var symHTML = q ? ionLabel(e.sym, q) : (atomTab && st.iso ? isoLabel(e.sym, st.iso) : e.sym);
    var title = HL.esc(e.name) + (q ? ' — ' + (q > 0 ? 'катион ' : 'анион ') + ionLabel(e.sym, q) : st.iso && atomTab ? ' — изотоп ' + isoLabel(e.sym, st.iso) : '');
    var h = '<div class="si-hero"><div class="si-tile" style="--c:var(--c-' + e.cat + ')"><span class="z">' + e.z + '</span><span class="sym">' + symHTML + '</span><span class="am">' + (e.unstable ? '[' + Math.round(e.mass) + ']' : HL.num(e.mass, 2)) + '</span></div>' +
      '<div><h2>' + title + '</h2><div class="read">в формулах читается: «' + HL.esc(e.read) + '»</div></div></div>' +
      '<div class="si-badges"><span class="badge">' + CATN[e.cat] + '</span><span class="badge">' + typeLabel(e) + '</span><span class="badge">' + STATE_NAMES[e.state] + '</span></div>';
    if (atomTab) {
      h += '<div class="si-comp"><div class="p"><b>' + e.z + '</b><span>протонов p⁺</span></div><div class="n"><b>' + neutrons + '</b><span>нейтронов n⁰</span></div><div class="e"><b>' + ne + '</b><span>электронов e⁻</span></div></div>' +
        '<dl class="si-list"><dt>Период · группа</dt><dd>' + e.period + ' · ' + groupLabel(e) + '</dd>' +
        (q ? '<dt>Заряд иона</dt><dd>' + (q > 0 ? '+' : '−') + Math.abs(q) + '</dd>' : '') +
        '<dt>Электронные слои</dt><dd>' + (shells.length ? shells.join(' · ') : 'нет') + '</dd>' +
        '<dt>Внешний слой</dt><dd>' + (outer ? outer + ' ' + elWord(outer) : '—') + '</dd>' +
        (cfg ? '<dt>Электронная формула</dt><dd>' + cfg + '</dd>' : '') +
        '<dt>' + (st.iso ? 'Массовое число A' : 'Атомная масса Ar') + '</dt><dd>' + (st.iso ? st.iso : ar) + '</dd>' +
        (e.en != null ? '<dt>Электроотрицательность</dt><dd>' + HL.num(e.en, 2) + '</dd>' : '') +
        (e.ox ? '<dt>Степени окисления</dt><dd>' + HL.esc(e.ox) + '</dd>' : '') + '</dl>';
      if (q) {
        var k = Math.abs(q), same = '';
        if (ne === 0) same = ' Ион H⁺ — это просто протон: электронов не осталось.';
        else if (NOBLE[ne]) same = ' Теперь на внешнем слое ' + (ne === 2 ? '2 электрона' : '8 электронов') + ', как у ' + NOBLE[ne] + ' — такая оболочка очень устойчива.';
        h += '<div class="si-note ion"><h4>Образование иона</h4><p>Атом ' + e.sym + ' ' + (q > 0 ? 'отдал ' + k + ' ' + elWord(k) + ' и стал катионом' : 'принял ' + k + ' ' + elWord(k) + ' (на модели они розовые) и стал анионом') + ' ' + ionLabel(e.sym, q) + '. Протонов по-прежнему ' + e.z + ', электронов — ' + ne + ', поэтому заряд ' + (q > 0 ? '+' : '−') + k + '.' + same +
          (q > 0 && e.cat === 'transition' ? ' У металлов побочных подгрупп электроны уходят сначала с внешнего слоя, а затем с предыдущего.' : '') + '</p></div>';
      }
      if (st.iso) {
        var key = e.sym + st.iso, nm = M.isotopeNames[key] || (e.name.toLowerCase() + '-' + st.iso);
        h += '<div class="si-note iso"><h4>Изотоп ' + isoLabel(e.sym, st.iso) + ' — ' + HL.esc(nm) + '</h4><p>Изотопы — атомы одного элемента с одинаковым числом протонов (' + e.z + '), но разным числом нейтронов. У этого изотопа нейтронов ' + neutrons + '.' + (M.isotopeNotes[key] ? ' ' + HL.esc(M.isotopeNotes[key]) : '') + '</p></div>';
      }
      h += '<div class="si-note"><h4>Как читать модель</h4><p>В центре — ядро (красные протоны и серые нейтроны). Вокруг по орбитам летят электроны; жёлтые — на внешнем слое. Это модель Бора: размеры условные, а число нейтронов считается по округлённой атомной массе (для смеси изотопов — приблизительно).</p></div>';
    } else {
      var t = e.sym === 'C' ? st.variant : latticeType(e);
      var name = t === 'graphite' ? 'Слоистая решётка графита' : M.latticeTypeNames[t];
      h += '<div class="si-note lat"><h4>Кристаллическая решётка</h4><p><b>' + HL.esc(name) + '</b>' + (t !== 'graphite' ? '. Координационное число — ' + M.coordination[t] + '.' : '. В слоях — шестиугольники, слои связаны слабо.') + '</p></div>' +
        '<div class="si-note"><h4>Как читать модель</h4><p>Шарики — атомы в узлах решётки, жёлтые линии — рёбра элементарной ячейки. «Больше ячеек» показывает повторение ячейки, «Плотная упаковка» — реальные размеры атомов.</p></div>';
    }
    if (e.use) h += '<div class="si-note"><h4>Где применяется</h4><p>' + HL.esc(e.use) + '</p></div>';
    if (e.fact) h += '<div class="si-note fact"><h4>Интересный факт</h4><p>' + HL.esc(e.fact) + '</p></div>';
    if (e.z > 103) h += '<div class="si-note"><h4>Заметка</h4><p>Элемент получен искусственно и существует доли секунды; строение оболочки расчётное.</p></div>';
    return h;
  }

  function tabsHTML(e) {
    var h = '', hasCr = !!latticeType(e);
    h += '<div class="seg"><button type="button" data-t="atom" aria-pressed="' + (st.tab === 'atom') + '">Атом</button>' +
      (hasCr ? '<button type="button" data-t="crystal" aria-pressed="' + (st.tab === 'crystal') + '">Кристалл</button>' : '') + '</div>';
    if (st.tab === 'crystal' && variants(e)) {
      h += '<div class="seg"><button type="button" data-v="diamond" aria-pressed="' + (st.variant === 'diamond') + '">Алмаз</button><button type="button" data-v="graphite" aria-pressed="' + (st.variant === 'graphite') + '">Графит</button></div>';
    }
    /* ионы (электроны скрыты в режиме «Только ядро», поэтому там ионов нет) */
    var ions = M.ions[e.sym];
    if (st.tab === 'atom' && !st.nucleus && ions) {
      h += '<div class="seg" role="group" aria-label="Атом или ион"><button type="button" data-q="0" aria-pressed="' + (st.charge === 0) + '">Нейтральный</button>' +
        ions.map(function (q) { return '<button type="button" data-q="' + q + '" aria-pressed="' + (st.charge === q) + '">' + ionLabel(e.sym, q) + '</button>'; }).join('') + '</div>';
    }
    /* изотопы */
    var isos = M.isotopes[e.sym];
    if (st.tab === 'atom' && isos) {
      h += '<div class="seg" role="group" aria-label="Изотопы"><span class="seg-label">Изотопы</span>' +
        isos.map(function (a) { return '<button type="button" data-a="' + a + '" aria-pressed="' + (st.iso === a) + '">' + isoLabel(e.sym, a) + '</button>'; }).join('') + '</div>';
    }
    return h;
  }
  function ctrlHTML() {
    var h = '<button type="button" id="c-auto" aria-pressed="' + st.auto + '">⟳ Вращение</button><button type="button" id="c-out" aria-label="Отдалить">−</button><button type="button" id="c-in" aria-label="Приблизить">+</button><button type="button" id="c-reset" aria-label="Сбросить вид">⌂</button><span class="sep"></span>';
    if (st.tab === 'atom') h += '<button type="button" id="c-orb" aria-pressed="' + st.orbits + '"' + (st.nucleus ? ' disabled' : '') + '>Орбиты</button><button type="button" id="c-nuc" aria-pressed="' + st.nucleus + '">Только ядро</button>';
    else h += '<button type="button" id="c-n" aria-pressed="' + (st.n === 2) + '">Больше ячеек</button><button type="button" id="c-dense" aria-pressed="' + st.dense + '">Плотная упаковка</button><button type="button" id="c-lab" aria-pressed="' + st.labels + '">Подписи</button>';
    return h;
  }

  function openStage(z, keep) {
    var e = EL[z - 1];
    if (!e) return;
    var changed = st.z !== z;
    st.z = z;
    if (!latticeType(e)) st.tab = 'atom';
    if (changed && !keep) { st.nucleus = false; st.n = 1; st.dense = false; st.labels = false; st.charge = 0; st.iso = 0; }
    stage.hidden = false;
    if (!viewer) { viewer = new HL.Viewer3D($('v3d')); viewer.onInteract = function () { $('v-hint').classList.add('off'); }; }
    viewer.start();
    viewer.resize();
    $('s-info').innerHTML = infoHTML(e);
    $('s-tabs').innerHTML = tabsHTML(e);
    $('v-ctrl').innerHTML = ctrlHTML();
    viewer.setAuto(st.auto);
    viewer.setScene(sceneFor(e), keep);
    viewer.setLabels(st.tab === 'crystal' && st.labels);
    if (!keep) viewer.reset();
    if (cells[z]) { Array.prototype.forEach.call(grid.querySelectorAll('.sel'), function (n) { n.classList.remove('sel'); }); }
    $('v-hint').classList.remove('off');
    clearTimeout(openStage.t); openStage.t = setTimeout(function () { $('v-hint').classList.add('off'); }, 5000);
    try { history.replaceState(null, '', '#' + e.sym); } catch (err) { /* file:// */ }
  }
  function closeStage() {
    stage.hidden = true;
    if (viewer) viewer.stop();
    var z = st.z; st.z = 0;
    if (cells[z]) cells[z].focus();
    try { history.replaceState(null, '', location.pathname); } catch (err) { /* ok */ }
  }
  function step(d) { var z = st.z + d; if (z < 1) z = 118; if (z > 118) z = 1; openStage(z, false); }

  /* ---------- события ---------- */
  function onCell(ev) {
    var b = ev.target.closest('.cell');
    if (!b) return;
    if (HL.sound) HL.sound.play('tap');
    openStage(+b.getAttribute('data-z'), false);
  }
  grid.addEventListener('click', onCell);
  $('pt-list').addEventListener('click', onCell);
  /* поиск: пока набирают — подсвечиваем, по Enter открываем первый найденный */
  function onSearch(ev) {
    if (!ev.target.classList.contains('pt-search')) return;
    if (ev.type === 'input') { query = ev.target.value; applyFilter(); }
    else if (ev.key === 'Enter') {
      var first = EL.filter(function (e) { return found(e) && query.trim(); }).sort(function (a, b) { return (a.sym.toLowerCase() === query.trim().toLowerCase() ? -1 : 0) - (b.sym.toLowerCase() === query.trim().toLowerCase() ? -1 : 0); })[0];
      if (first) { ev.target.blur(); openStage(first.z, false); }
    }
  }
  document.addEventListener('input', onSearch);
  document.addEventListener('keydown', onSearch);
  document.addEventListener('hl:device', applyView);
  /* управление таблицей (и в сетке, и над ней на телефоне) */
  function onCtl(ev) {
    var cat = ev.target.closest('[data-cat]'), m = ev.target.closest('[data-m]'), sc = ev.target.closest('[data-school]');
    var vw = ev.target.closest('[data-view]');
    if (vw && ev.type === 'click') { view = view === 'list' ? 'table' : 'list'; HL.store.set('ptview', view); paint(); }
    else if (cat) { var k = cat.getAttribute('data-cat'); catFilter = catFilter === k ? null : k; paint(); }
    else if (m) { mode = m.getAttribute('data-m'); catFilter = null; paint(); }
    else if (sc && ev.type === 'change') { school = sc.checked; paint(); }
  }
  /* панель в сетке создаётся в build(), поэтому слушаем саму сетку (события всплывают) */
  grid.addEventListener('click', onCtl); grid.addEventListener('change', onCtl);
  $('pt-bar').addEventListener('click', onCtl); $('pt-bar').addEventListener('change', onCtl);
  $('s-close').addEventListener('click', closeStage);
  $('s-prev').addEventListener('click', function () { step(-1); });
  $('s-next').addEventListener('click', function () { step(1); });
  stage.addEventListener('click', function (ev) { if (ev.target === stage) closeStage(); });
  $('s-tabs').addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-t]'), v = ev.target.closest('[data-v]'), q = ev.target.closest('[data-q]'), a = ev.target.closest('[data-a]');
    if (t) { st.tab = t.getAttribute('data-t'); openStage(st.z, false); }
    else if (v) { st.variant = v.getAttribute('data-v'); openStage(st.z, false); }
    else if (q) { st.charge = +q.getAttribute('data-q'); openStage(st.z, true); }
    else if (a) { var n = +a.getAttribute('data-a'); st.iso = st.iso === n ? 0 : n; openStage(st.z, true); }
  });
  $('v-ctrl').addEventListener('click', function (ev) {
    var id = ev.target.id;
    if (id === 'c-auto') { st.auto = !st.auto; viewer.setAuto(st.auto); }
    else if (id === 'c-out') viewer.zoomBy(0.8);
    else if (id === 'c-in') viewer.zoomBy(1.25);
    else if (id === 'c-reset') viewer.reset();
    else if (id === 'c-orb') { st.orbits = !st.orbits; openStage(st.z, true); }
    else if (id === 'c-nuc') { st.nucleus = !st.nucleus; openStage(st.z, false); }
    else if (id === 'c-n') { st.n = st.n === 1 ? 2 : 1; openStage(st.z, false); }
    else if (id === 'c-dense') { st.dense = !st.dense; openStage(st.z, true); }
    else if (id === 'c-lab') { st.labels = !st.labels; openStage(st.z, true); }
    else return;
    $('v-ctrl').innerHTML = ctrlHTML();
  });
  document.addEventListener('keydown', function (ev) {
    if (stage.hidden) return;
    if (ev.key === 'Escape') closeStage();
    else if (ev.key === 'ArrowRight') step(1);
    else if (ev.key === 'ArrowLeft') step(-1);
  });

  build();
  paint();
  var hash = decodeURIComponent((location.hash || '').slice(1));
  if (hash) {
    var found = EL.filter(function (e) { return String(e.z) === hash || e.sym === hash; })[0];
    if (found) openStage(found.z, false);
  }
})();
