/* balancer.js — уравнивание реакций, которые вводит сам учитель.
   1) учитель набирает уравнение (с обычной или экранной клавиатуры), коэффициенты можно не писать;
   2) дальше либо жмёт «Показать ответ», либо уравнивает вместе с классом кнопками + и −: весы и атомы
      сразу показывают результат. Правильный ответ вычисляет chem.js (HL.balance). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var ALL = window.EQUATIONS;
  var COLORS = { H: '#f3f6ff', O: '#ff4a4a', C: '#8c95b8', N: '#4d7cff', Cl: '#2bd96b', S: '#ffd23f', Na: '#a56bff', K: '#c58cff', Mg: '#b6f2bd', Ca: '#f5c07a', Fe: '#e08a4d', Cu: '#e8935c', Al: '#c3cce2', Zn: '#a5b9d6', Ag: '#e3e8f5', Mn: '#e66fb0', Hg: '#9aa6d0', P: '#ff9d4d', Li: '#e5b4ff', Ba: '#7fe0b0', Cr: '#7fb0ff', Br: '#c0562f', I: '#8b5cf6', Si: '#c9a98a', Pb: '#8d8f9c' };
  function color(el) { return COLORS[el] || '#9fb4ff'; }

  var input = $('eq-in');
  var state = { eq: null, answer: null, start: null };

  /* ---------- экранная клавиатура ---------- */
  var ELEMS = ['H', 'O', 'C', 'N', 'S', 'Cl', 'Na', 'K', 'Ca', 'Mg', 'Al', 'Fe', 'Cu', 'Zn', 'Ag', 'Br', 'I', 'P', 'Si', 'Mn', 'Ba', 'Li', 'Pb', 'Hg'];
  function buildKeys() {
    var h = '<div class="k-row">' + ELEMS.map(function (s) { return '<button type="button" class="k el" data-ins="' + s + '">' + s + '</button>'; }).join('') + '</div>' +
      '<div class="k-row">' + '1234567890'.split('').map(function (d) { return '<button type="button" class="k dg" data-ins="' + d + '">' + d + '</button>'; }).join('') +
      '<button type="button" class="k op" data-ins="(">(</button><button type="button" class="k op" data-ins=")">)</button>' +
      '<button type="button" class="k op" data-ins=" + ">+</button><button type="button" class="k op" data-ins=" → ">→</button>' +
      '<button type="button" class="k op wide" data-act="back" aria-label="Стереть символ">⌫</button></div>';
    $('kbd').innerHTML = h;
  }
  function insertText(t) {
    var a = input.selectionStart, b = input.selectionEnd, v = input.value;
    if (a == null) { a = b = v.length; }
    input.value = v.slice(0, a) + t + v.slice(b);
    var pos = a + t.length;
    try { input.setSelectionRange(pos, pos); } catch (e) { /* ok */ }
    schedule(0);
  }
  function backspace() {
    var a = input.selectionStart, b = input.selectionEnd, v = input.value;
    if (a == null) { a = b = v.length; }
    if (a === b && a > 0) { /* стираем символ, а вместе с ним и пробелы, добавленные кнопками « + » и « → » */
      var m = /( [+→] ?| ?[+→] )$/.exec(v.slice(0, a)); var n = m ? m[0].length : 1;
      input.value = v.slice(0, a - n) + v.slice(b); a -= n;
    } else { input.value = v.slice(0, a) + v.slice(b); }
    try { input.setSelectionRange(a, a); } catch (e) { /* ok */ }
    schedule(0);
  }
  function setKeypad(open) {
    $('kbd').hidden = !open;
    $('b-kb').setAttribute('aria-pressed', String(open));
    input.setAttribute('inputmode', open ? 'none' : 'text'); /* когда открыта наша клавиатура, системную не показываем */
  }

  /* ---------- разбор введённого уравнения ---------- */
  var timer = 0;
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(parseInput, ms === undefined ? 250 : ms); }

  function friendly(msg) {
    if (/нет стрелки/.test(msg)) return 'Поставьте между левой и правой частью знак «=» или «→».';
    if (/Пустая формула|символ « »/.test(msg)) return 'Рядом со знаком «+» или «=» не хватает формулы вещества.';
    if (/Нет элемента|Недопустимый символ/.test(msg)) return msg + ' Символы пишутся латиницей: заглавная буква, затем строчная (Cl, Na, Fe).';
    return msg;
  }
  function showHint() {
    state.eq = null;
    /* пока ничего не введено: подсказка и крупные плитки с примерами выбранного класса, чтобы начать одним касанием */
    var tiles = examples().slice(0, 6).map(function (q, i) {
      return '<button type="button" class="start-ex" data-start="' + i + '">' + HL.eqHTML(HL.parseEquation(q.eq)) + '</button>';
    }).join('');
    $('bal-eq').innerHTML = '<div class="empty"><div class="hint"><b>Введите уравнение реакции</b> без коэффициентов, например <span class="ex">Zn + HCl = ZnCl2 + H2</span>.<br>' +
      'Можно записать и с коэффициентами, если хотите, чтобы класс проверил. Потом уравняйте вместе с классом кнопками + и − или нажмите «Показать ответ».</div>' +
      (tiles ? '<div class="start-title">Или начните с готового примера</div><div class="start-grid">' + tiles + '</div>' : '') + '</div>';
    $('bal-msg').innerHTML = '';
    $('b-show').disabled = true; $('b-reset').disabled = true;
    sideEmpty();
  }
  function showError(msg) {
    state.eq = null;
    $('bal-eq').innerHTML = '';
    $('bal-msg').innerHTML = '<div class="box bad">' + HL.esc(friendly(msg)) + '</div>';
    $('b-show').disabled = true; $('b-reset').disabled = true;
    sideEmpty();
  }
  function sideEmpty() {
    $('m-left').textContent = '—'; $('m-right').textContent = '—'; $('t-l').textContent = ''; $('t-r').textContent = '';
    $('beam').style.setProperty('--a', '0deg'); $('atoms').innerHTML = '';
    pile('a-l', []); pile('a-r', []);
    solved = false;
  }

  /* атомы горкой на чаше весов: по одному шарику на каждый атом */
  function pile(id, rows) {
    var host = $(id), had = host.childNodes.length / 2, list = [], k = 0, more = true;
    while (more && list.length < 40) { /* элементы по очереди, чтобы горка получалась разноцветной */
      more = false;
      for (var i = 0; i < rows.length && list.length < 40; i++) if (k < rows[i].n) { list.push(rows[i].el); more = true; }
      k++;
    }
    var h = '', row = 0, col = 0;
    list.forEach(function (el, n) {
      var width = row % 2 ? 6 : 7, x = (col - (width - 1) / 2) * 11.4, y = 56 - row * 9.8;
      var cls = n >= had ? ' class="new" style="animation-delay:' + Math.min(0.4, (n - had) * 0.03).toFixed(2) + 's"' : '';
      h += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6" fill="' + color(el) + '"' + cls + '><title>' + el + '</title></circle>' +
        '<circle cx="' + (x - 1.9).toFixed(1) + '" cy="' + (y - 2).toFixed(1) + '" r="1.7" fill="#fff" opacity=".7"' + cls + '/>';
      if (++col >= width) { col = 0; row++; }
    });
    host.innerHTML = h;
  }

  function parseInput() {
    var raw = input.value;
    if (!raw.trim()) { showHint(); markExamples(null); return; }
    var eq, b;
    try { eq = HL.parseEquation(HL.normEq(raw)); } catch (e) { showError(e.message); return; }
    b = HL.balance(eq);
    if (b.error) { showError(b.error); return; }
    state.eq = eq; state.answer = b.coefs;
    state.start = eq.left.concat(eq.right).map(function (t) { return t.coef || 1; });
    $('b-show').disabled = false; $('b-reset').disabled = false;
    renderSteppers();
    setCoefs(state.start);
    update();
  }

  function termHTML(t, i) {
    return '<span class="term"><span class="stepper" data-i="' + i + '"><button type="button" data-d="-1" aria-label="Уменьшить коэффициент">−</button><span class="v" aria-live="polite">1</span><button type="button" data-d="1" aria-label="Увеличить коэффициент">+</button></span>' +
      '<span class="f">' + HL.fmt(t.formula) + '</span></span>';
  }
  function renderSteppers() {
    var eq = state.eq, h = '', n = 0;
    eq.left.forEach(function (t, k) { h += (k ? '<span class="plus">+</span>' : '') + termHTML(t, n++); });
    h += '<span class="arrow">' + (eq.cond ? '<i>' + HL.fmt(eq.cond) + '</i>' : '') + '<b>→</b></span>';
    eq.right.forEach(function (t, k) { h += (k ? '<span class="plus">+</span>' : '') + termHTML(t, n++); });
    $('bal-eq').innerHTML = h;
  }

  function coefs() {
    return Array.prototype.map.call(document.querySelectorAll('#bal-eq .stepper .v'), function (v) { return parseInt(v.textContent, 10) || 1; });
  }
  function setCoefs(arr) {
    Array.prototype.forEach.call(document.querySelectorAll('#bal-eq .stepper'), function (s, i) { s.querySelector('.v').textContent = arr[i]; });
  }

  function dots(n, c) {
    if (n > 16) return '<i style="background:' + c + '"></i><em>× ' + n + '</em>';
    var s = ''; for (var i = 0; i < n; i++) s += '<i style="background:' + c + '"></i>';
    return s || '<em>0</em>';
  }

  var solved = false;
  function celebrate() {
    var r = $('bal-eq').getBoundingClientRect();
    HL.confetti(r.left + r.width / 2, Math.min(window.innerHeight * 0.75, r.top + r.height / 2), 60);
    if (HL.sound) HL.sound.play('chime');
  }

  function update() {
    if (!state.eq) return;
    var cs = coefs(), eq = state.eq;
    var m = HL.sideMasses(eq, cs), bc = HL.checkBalance(eq, cs);
    $('m-left').textContent = HL.num(m.left, 1); $('m-right').textContent = HL.num(m.right, 1);
    $('t-l').textContent = HL.num(m.left, 0); $('t-r').textContent = HL.num(m.right, 0);
    var mx = Math.max(m.left, m.right) || 1;
    $('beam').style.setProperty('--a', Math.max(-24, Math.min(24, (m.right - m.left) / mx * 60)) + 'deg');
    var rows = '<tr><th></th><th>Слева</th><th></th><th>Справа</th></tr>';
    bc.rows.forEach(function (r) {
      rows += '<tr class="' + (r.left === r.right ? 'good' : 'bad') + '"><td>' + r.el + '</td><td class="dots">' + dots(r.left, color(r.el)) + '</td><td class="cmp">' + (r.left === r.right ? '=' : '≠') + '</td><td class="dots">' + dots(r.right, color(r.el)) + '</td></tr>';
    });
    if (bc.chargeLeft || bc.chargeRight) rows += '<tr class="' + (bc.chargeLeft === bc.chargeRight ? 'good' : 'bad') + '"><td>заряд</td><td class="dots"><em>' + bc.chargeLeft + '</em></td><td class="cmp">' + (bc.chargeLeft === bc.chargeRight ? '=' : '≠') + '</td><td class="dots"><em>' + bc.chargeRight + '</em></td></tr>';
    $('atoms').innerHTML = rows;
    var okAtoms = bc.rows.every(function (r) { return r.left === r.right; }) && bc.chargeLeft === bc.chargeRight;
    var minimal = cs.join() === state.answer.join();
    pile('a-l', bc.rows.map(function (r) { return { el: r.el, n: r.left }; }));
    pile('a-r', bc.rows.map(function (r) { return { el: r.el, n: r.right }; }));
    /* получилось — салют и мелодия (один раз, а не на каждое нажатие) */
    if (okAtoms && minimal) { if (!solved) { solved = true; celebrate(); } }
    else solved = false;
    Array.prototype.forEach.call(document.querySelectorAll('#bal-eq .stepper'), function (s) { s.classList.toggle('ok', okAtoms && minimal); });
    var msg = $('bal-msg');
    if (okAtoms && minimal) msg.innerHTML = '<div class="box ok">✔ Уравнено! Атомов каждого элемента поровну, весы в равновесии: масса веществ сохраняется.</div>';
    else if (okAtoms) msg.innerHTML = '<div class="box info">Атомы уравнены, но коэффициенты можно сократить: нужны наименьшие целые числа.</div>';
    else {
      var bad = bc.rows.filter(function (r) { return r.left !== r.right; });
      msg.innerHTML = '<div class="box bad">Пока не уравнено: ' + bad.map(function (r) { return r.el + ' — слева ' + r.left + ', справа ' + r.right; }).join('; ') + '.</div>';
    }
  }

  /* ---------- примеры ---------- */
  function examples() { return ALL.filter(function (q) { return HL.gradeMatch(q.grades); }); }
  function pretty(q) { return q.eq.replace(' -> ', ' → '); }
  function renderExamples() {
    $('pick').innerHTML = examples().map(function (q, i) {
      return '<button type="button" class="chip" data-i="' + i + '" aria-pressed="false"><span class="f">' + HL.eqHTML(HL.parseEquation(q.eq)) + '</span></button>';
    }).join('');
  }
  function markExamples(i) {
    Array.prototype.forEach.call($('pick').children, function (c) { c.setAttribute('aria-pressed', String(i != null && +c.getAttribute('data-i') === i)); });
  }

  /* ---------- события ---------- */
  input.addEventListener('input', function () { schedule(250); markExamples(null); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { schedule(0); } });
  $('kbd').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.getAttribute('data-act') === 'back') backspace(); else insertText(b.getAttribute('data-ins'));
  });
  $('kbd').addEventListener('pointerdown', function (e) { e.preventDefault(); }); /* кнопки не отбирают фокус у поля */
  $('b-kb').addEventListener('click', function () { setKeypad($('kbd').hidden); });
  $('b-clear').addEventListener('click', function () { input.value = ''; markExamples(null); parseInput(); });
  function pickExample(i) {
    input.value = pretty(examples()[i]);
    parseInput(); markExamples(i);
  }
  $('pick').addEventListener('click', function (e) {
    var b = e.target.closest('[data-i]');
    if (!b) return;
    pickExample(+b.getAttribute('data-i'));
  });
  $('bal-eq').addEventListener('click', function (e) {
    var s = e.target.closest('[data-start]');
    if (s) { pickExample(+s.getAttribute('data-start')); return; }
    var b = e.target.closest('button[data-d]');
    if (!b) return;
    var v = b.parentNode.querySelector('.v');
    v.textContent = Math.max(1, Math.min(40, (parseInt(v.textContent, 10) || 1) + parseInt(b.getAttribute('data-d'), 10)));
    v.classList.remove('bump'); void v.offsetWidth; v.classList.add('bump');
    if (HL.sound) HL.sound.play('tap');
    update();
  });
  $('b-reset').addEventListener('click', function () { if (state.eq) { setCoefs(state.start); update(); } });
  $('b-show').addEventListener('click', function () { if (state.eq) { setCoefs(state.answer); update(); } });
  document.addEventListener('hl:grade', function () { renderExamples(); markExamples(null); if (!state.eq && !input.value.trim()) showHint(); });

  buildKeys();
  renderExamples();
  if (document.documentElement.dataset.device === 'phone') input.placeholder = 'Ваше уравнение реакции';
  /* на доске экранная клавиатура открыта сразу (там нет обычной), на компьютере и телефоне — по кнопке */
  setKeypad(document.documentElement.dataset.device === 'board');
  showHint();
})();
