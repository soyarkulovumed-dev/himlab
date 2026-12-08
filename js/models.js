/* models.js — страница «3D-модели»: молекулы и кристаллические решётки. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var M = window.MODELS;
  var EL_NAMES = { H: 'водород', C: 'углерод', N: 'азот', O: 'кислород', Cl: 'хлор', S: 'сера', P: 'фосфор' };
  var PICK_NAMES = { Na: 'натрий (ион Na⁺)', Cs: 'цезий (ион Cs⁺)', Cl: 'хлор', Cu: 'медь', Fe: 'железо', Mg: 'магний', C: 'углерод', H: 'водород', O: 'кислород', N: 'азот', S: 'сера', P: 'фосфор' };
  var viewer = new HL.Viewer3D($('v3d'));
  viewer.start();

  var grp = 'mol';                                /* какая вкладка открыта: 'mol' | 'lat' */
  var cur = null;                                 /* {kind:'mol'|'lat', def} */
  var opt = { fill: false, n: 1, dense: false, labels: true, auto: true };

  var LISTS = { mol: M.molecules, lat: M.lattices, orb: M.orbitals };
  function items(kind) {
    return LISTS[kind].filter(function (d) { return HL.gradeMatch(d.grades); });
  }

  /* Что показать во вкладке. Если для выбранного класса моделей нет (например, орбитали при выбранном 8 классе),
     вкладка всё равно работает: показываем все модели раздела и объясняем, к какому классу они относятся. */
  function shown(kind) {
    var list = items(kind);
    return list.length ? { list: list, extra: false } : { list: LISTS[kind], extra: true };
  }
  function gradesNote(list) {
    var gs = [];
    list.forEach(function (d) { (d.grades || []).forEach(function (g) { if (gs.indexOf(g) < 0) gs.push(g); }); });
    gs.sort();
    return 'Для ' + HL.getGrade() + ' класса моделей нет — показаны модели ' + (gs.length === 1 ? gs[0] + ' класса' : gs.join(', ') + ' классов') + '.';
  }

  function renderList() {
    var sh = shown(grp), h = '';
    if (sh.extra) h += '<div class="m-note">' + HL.esc(gradesNote(sh.list)) + '</div>';
    sh.list.forEach(function (d) {
      var on = cur && cur.kind === grp && cur.def.id === d.id;
      h += '<button type="button" class="m-item' + (d.id === 'C60' ? ' star' : '') + '" data-id="' + d.id + '" aria-pressed="' + on + '"><span class="f">' + HL.fmt(d.formula) + '</span><span class="n">' + HL.esc(d.name) + '</span></button>';
    });
    $('m-list').innerHTML = h;
    $('m-list').classList.toggle('has-note', sh.extra);
    Array.prototype.forEach.call($('m-groups').children, function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-grp') === grp));
    });
    /* выбранная модель (например, открытая ссылкой с главной) должна быть видна, а не спрятана в прокрутке */
    var box = $('m-list'), on = box.querySelector('[aria-pressed="true"]');
    if (on) {
      var rb = box.getBoundingClientRect(), ro = on.getBoundingClientRect();
      if (ro.top < rb.top || ro.bottom > rb.bottom) box.scrollTop += ro.top - rb.top;
      if (ro.left < rb.left || ro.right > rb.right) box.scrollLeft += ro.left - rb.left - (rb.width - ro.width) / 2;
    }
  }

  function controls() {
    var h = '<button type="button" id="c-auto" aria-pressed="' + opt.auto + '" aria-label="Автовращение">⟳ Вращение</button>' +
      '<button type="button" id="c-out" aria-label="Отдалить">−</button><button type="button" id="c-in" aria-label="Приблизить">+</button><button type="button" id="c-reset" aria-label="Сбросить вид">⌂</button>' +
      '<span class="sep"></span>';
    if (cur && cur.kind === 'mol') h += '<button type="button" id="c-fill" aria-pressed="' + opt.fill + '">Объём атомов</button>';
    else if (cur && cur.kind === 'lat') h += '<button type="button" id="c-n" aria-pressed="' + (opt.n === 2) + '">Больше ячеек</button><button type="button" id="c-dense" aria-pressed="' + opt.dense + '">Плотная упаковка</button>';
    if (!cur || cur.kind !== 'orb') h += '<button type="button" id="c-lab" aria-pressed="' + opt.labels + '">Подписи</button>';
    else h = h.replace('<span class="sep"></span>', '');
    $('v-ctrl').innerHTML = h;
  }

  function legendFor(def, kind) {
    var rows = [];
    if (kind !== 'mol') rows = def.legend;
    else {
      var seen = {}, col = HL.molColors;
      HL.moleculeAtoms(def).forEach(function (a) { seen[a[0]] = 1; });
      rows = Object.keys(seen).map(function (s) { return [s + ' — ' + EL_NAMES[s], col[s]]; });
    }
    $('m-legend').innerHTML = rows.map(function (r) { return '<span><i style="background:' + r[1] + '"></i>' + HL.esc(r[0]) + '</span>'; }).join('');
  }

  function rebuild(keepView) {
    var d = cur.def;
    var scene = cur.kind === 'mol' ? HL.buildMolecule(d, opt.fill)
      : cur.kind === 'orb' ? HL.buildOrbital(d.build)
      : HL.buildCrystal(d.build, { n: opt.n, dense: opt.dense, color: d.color, symbol: d.symbol });
    viewer.setScene(scene, keepView);
    viewer.setLabels(opt.labels);
  }

  function info() {
    var d = cur.def;
    $('m-info').innerHTML = '<div class="name">' + HL.esc(d.name) + (cur.kind === 'orb' ? '' : ' · ' + HL.fmt(d.formula)) + '</div><div class="kind">' + HL.esc(cur.kind === 'mol' ? d.type : d.kind) + '</div>' +
      '<div class="badges">' + d.grades.map(function (g) { return '<span class="badge g' + g + '">' + g + ' класс</span>'; }).join('') + '</div><ul>' +
      d.info.map(function (t) { return '<li>' + HL.esc(t) + '</li>'; }).join('') + '</ul>';
    $('m-title').innerHTML = '<div class="f">' + HL.fmt(d.formula) + '</div><div class="n">' + HL.esc(d.name) + '</div><div class="pick" id="m-pick"></div>';
  }

  function select(kind, id, silent) {
    var def = LISTS[kind].filter(function (d) { return d.id === id; })[0];
    if (!def) return;
    grp = kind; cur = { kind: kind, def: def };
    opt.fill = false; opt.n = 1; opt.dense = false; opt.labels = kind === 'mol'; opt.auto = true;
    viewer.setAuto(true);
    renderList(); controls(); info(); legendFor(def, kind);
    rebuild(false); viewer.reset();
    $('v-hint').classList.remove('off');
    clearTimeout(select.t); select.t = setTimeout(function () { $('v-hint').classList.add('off'); }, 5000);
    if (!silent) { try { history.replaceState(null, '', '#' + id); } catch (e) { /* file:// */ } }
  }

  function firstIn(kind) { var l = items(kind); return l.length ? l[0].id : null; }

  /* ---------- события ---------- */
  $('m-list').addEventListener('click', function (e) {
    var b = e.target.closest('.m-item');
    if (b) { if (HL.sound) HL.sound.play('tap'); select(grp, b.getAttribute('data-id')); }
  });
  $('m-groups').addEventListener('click', function (e) {
    var b = e.target.closest('[data-grp]');
    if (!b) return;
    var k = b.getAttribute('data-grp'), id = shown(k).list[0].id;
    select(k, id);
  });
  $('v-ctrl').addEventListener('click', function (e) {
    var id = e.target.id;
    if (id === 'c-auto') { opt.auto = !opt.auto; viewer.setAuto(opt.auto); }
    else if (id === 'c-out') viewer.zoomBy(0.8);
    else if (id === 'c-in') viewer.zoomBy(1.25);
    else if (id === 'c-reset') viewer.reset();
    else if (id === 'c-fill') { opt.fill = !opt.fill; rebuild(true); }
    else if (id === 'c-n') { opt.n = opt.n === 1 ? 2 : 1; rebuild(false); }
    else if (id === 'c-dense') { opt.dense = !opt.dense; rebuild(true); }
    else if (id === 'c-lab') { opt.labels = !opt.labels; rebuild(true); }
    else return;
    controls();
  });
  viewer.onInteract = function () { $('v-hint').classList.add('off'); };
  viewer.onPick = function (p) {
    var el = $('m-pick');
    if (!el) return;
    if (!p || !p.atom.label) { el.textContent = ''; return; }
    el.textContent = p.atom.label + ' — ' + (PICK_NAMES[p.atom.label] || EL_NAMES[p.atom.label] || p.atom.label);
  };
  document.addEventListener('hl:grade', function () {
    if (!items(grp).length) { ['mol', 'lat', 'orb'].some(function (k) { if (items(k).length) { grp = k; return true; } return false; }); }
    var inList = items(grp).some(function (d) { return cur && cur.kind === grp && d.id === cur.def.id; });
    if (!inList && items(grp).length) select(grp, items(grp)[0].id, true); else renderList();
  });

  /* стартовая модель: из адреса (#H2O, #nacl) или первая подходящая */
  var hash = decodeURIComponent((location.hash || '').slice(1)), start = null;
  M.molecules.forEach(function (d) { if (d.id === hash) start = ['mol', d.id]; });
  M.lattices.forEach(function (d) { if (d.id === hash) start = ['lat', d.id]; });
  M.orbitals.forEach(function (d) { if (d.id === hash) start = ['orb', d.id]; });
  /* без адреса показываем сначала самую эффектную молекулу из подходящих классу */
  if (!start) ['C60', 'C6H6', 'C2H5OH', 'CH4', 'H2O'].some(function (id) { if (items('mol').some(function (d) { return d.id === id; })) { start = ['mol', id]; return true; } return false; });
  if (!start) { ['mol', 'lat', 'orb'].some(function (k) { var f = firstIn(k); if (f) { start = [k, f]; return true; } return false; }); }
  if (start) select(start[0], start[1], true); else renderList();
})();
