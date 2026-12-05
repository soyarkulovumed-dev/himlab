/* chem.js — «химический движок» сайта: разбор формул и уравнений, молярные массы,
   автоматическое уравнивание, красивый вывод формул. Используется всеми модулями. */
(function (G) {
  'use strict';
  var HL = G.HL = G.HL || {};

  /* ---------- вспомогательное ---------- */
  var BY_SYM = {};
  (G.ELEMENTS || []).forEach(function (e) { BY_SYM[e.sym] = e; });
  HL.bySym = BY_SYM;

  HL.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  HL.shuffle = function (arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };

  HL.store = {
    get: function (k, d) {
      try { var v = localStorage.getItem('hl-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem('hl-' + k, JSON.stringify(v)); } catch (e) { /* хранилище недоступно — не страшно */ }
    }
  };

  /* ---------- массы ---------- */
  /* Школьная масса: округлённая до целого, у хлора 35,5 (как в учебниках). */
  HL.schoolMass = function (sym) {
    var e = BY_SYM[sym];
    if (!e) throw new Error('Неизвестный элемент: ' + sym);
    return sym === 'Cl' ? 35.5 : Math.round(e.mass);
  };
  HL.exactMass = function (sym) {
    var e = BY_SYM[sym];
    if (!e) throw new Error('Неизвестный элемент: ' + sym);
    return e.mass;
  };
  HL.molarMass = function (atoms, exact) {
    var m = 0;
    Object.keys(atoms).forEach(function (s) {
      m += atoms[s] * (exact ? HL.exactMass(s) : HL.schoolMass(s));
    });
    return Math.round(m * 1000) / 1000;
  };

  /* ---------- разбор формулы ---------- */
  function parseAtoms(s) {
    var i = 0;
    function readNum() {
      var j = i;
      while (j < s.length && /\d/.test(s.charAt(j))) j++;
      var n = j > i ? parseInt(s.slice(i, j), 10) : 1;
      i = j;
      return n;
    }
    function group(close) {
      var counts = {};
      while (i < s.length) {
        var ch = s.charAt(i);
        if (ch === '(' || ch === '[') {
          i++;
          var inner = group(ch === '(' ? ')' : ']');
          var n = readNum();
          Object.keys(inner).forEach(function (k) { counts[k] = (counts[k] || 0) + inner[k] * n; });
        } else if (ch === ')' || ch === ']') {
          if (close !== ch) throw new Error('Лишняя скобка в «' + s + '»');
          i++;
          return counts;
        } else if (/[A-Z]/.test(ch)) {
          var sym = ch; i++;
          if (i < s.length && /[a-z]/.test(s.charAt(i))) { sym += s.charAt(i); i++; }
          if (!BY_SYM[sym]) throw new Error('Нет элемента «' + sym + '» (в формуле «' + s + '»)');
          counts[sym] = (counts[sym] || 0) + readNum();
        } else {
          throw new Error('Недопустимый символ «' + ch + '» в «' + s + '»');
        }
      }
      if (close) throw new Error('Не закрыта скобка в «' + s + '»');
      return counts;
    }
    return group(null);
  }

  /* Формула записывается обычными символами: H2SO4, Ca(OH)2, Fe2(SO4)3, [Ag(NH3)2]OH,
     CuSO4·5H2O. Заряд ионов: Cu^2+, SO4^2-, OH^-. Знаки ↑ ↓ игнорируются. */
  HL.parseFormula = function (str) {
    var s = String(str).trim().replace(/[↑↓]/g, '');
    if (!s) throw new Error('Пустая формула');
    var charge = 0;
    var caret = s.indexOf('^');
    if (caret >= 0) {
      var m = /^(\d*)([+\-−])$/.exec(s.slice(caret + 1));
      if (!m) throw new Error('Неверный заряд в «' + str + '»');
      charge = (m[1] === '' ? 1 : parseInt(m[1], 10)) * (m[2] === '+' ? 1 : -1);
      s = s.slice(0, caret);
    }
    var atoms = {};
    s.split(/[·•]/).forEach(function (part, idx) {
      var mult = 1;
      if (idx > 0) {
        var mm = /^(\d+)(.*)$/.exec(part);
        if (mm) { mult = parseInt(mm[1], 10); part = mm[2]; }
      }
      var c = parseAtoms(part);
      Object.keys(c).forEach(function (k) { atoms[k] = (atoms[k] || 0) + c[k] * mult; });
    });
    return { formula: s, atoms: atoms, charge: charge };
  };

  /* ---------- красивый вывод ---------- */
  HL.fmt = function (f) {
    var out = '', i = 0, prev = '';
    f = String(f);
    while (i < f.length) {
      var ch = f.charAt(i);
      if (ch === '^') {
        var m = /^\^(\d*)([+\-−])/.exec(f.slice(i));
        if (m) {
          out += '<sup>' + m[1] + (m[2] === '+' ? '+' : '−') + '</sup>';
          i += m[0].length; prev = '';
          continue;
        }
      }
      if (/\d/.test(ch) && prev && /[A-Za-z)\]]/.test(prev)) {
        var j = i;
        while (j < f.length && /\d/.test(f.charAt(j))) j++;
        out += '<sub>' + f.slice(i, j) + '</sub>';
        i = j; prev = '0';
        continue;
      }
      out += HL.esc(ch); prev = ch; i++;
    }
    return out;
  };

  /* ---------- уравнения реакций ---------- */
  /* Стрелки: «->», «=», «→» или с условием: «-t->», «-MnO2->», «-t,кат->» (пробелы — «_»). */
  var ARROW = /\s+(?:-([^\s>]+)->|->|=|→)\s+/;

  HL.parseEquation = function (str) {
    var m = ARROW.exec(str);
    if (!m) throw new Error('В уравнении нет стрелки: ' + str);
    var cond = m[1] ? m[1].replace(/_/g, ' ') : '';
    function terms(side) {
      return side.split(/\s+\+\s+/).map(function (t) {
        t = t.trim();
        var mm = /^(\d+)\s*(\S.*)$/.exec(t);
        var f = mm ? mm[2] : t;
        var p = HL.parseFormula(f);
        return { coef: mm ? parseInt(mm[1], 10) : null, formula: f, atoms: p.atoms, charge: p.charge, gas: f.indexOf('↑') >= 0, ppt: f.indexOf('↓') >= 0 };
      });
    }
    return { src: str, cond: cond, left: terms(str.slice(0, m.index)), right: terms(str.slice(m.index + m[0].length)) };
  };

  /* --- рациональные числа для уравнивания --- */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  function fr(n, d) { if (d === undefined) d = 1; if (d < 0) { n = -n; d = -d; } var g = gcd(n, d); return { n: n / g, d: d / g }; }
  function fadd(a, b) { return fr(a.n * b.d + b.n * a.d, a.d * b.d); }
  function fmul(a, b) { return fr(a.n * b.n, a.d * b.d); }
  function fdiv(a, b) { return fr(a.n * b.d, a.d * b.n); }
  function fneg(a) { return fr(-a.n, a.d); }
  function fzero(a) { return a.n === 0; }

  /* Подбирает наименьшие целые коэффициенты. Возвращает {coefs:[...]} или {error:'...'} */
  HL.balance = function (eq) {
    var terms = eq.left.concat(eq.right);
    var nl = eq.left.length;
    var cols = terms.length;
    var elems = [];
    terms.forEach(function (t) { Object.keys(t.atoms).forEach(function (e) { if (elems.indexOf(e) < 0) elems.push(e); }); });
    var rows = elems.map(function (e) {
      return terms.map(function (t, j) { return fr((t.atoms[e] || 0) * (j < nl ? 1 : -1)); });
    });
    if (terms.some(function (t) { return t.charge; })) {
      rows.push(terms.map(function (t, j) { return fr(t.charge * (j < nl ? 1 : -1)); }));
    }
    var r = 0, pivots = [];
    for (var c = 0; c < cols && r < rows.length; c++) {
      var p = -1;
      for (var i = r; i < rows.length; i++) { if (!fzero(rows[i][c])) { p = i; break; } }
      if (p < 0) continue;
      var tmp = rows[r]; rows[r] = rows[p]; rows[p] = tmp;
      var pv = rows[r][c];
      for (var j = 0; j < cols; j++) rows[r][j] = fdiv(rows[r][j], pv);
      for (var i2 = 0; i2 < rows.length; i2++) {
        if (i2 !== r && !fzero(rows[i2][c])) {
          var f = rows[i2][c];
          for (var j2 = 0; j2 < cols; j2++) rows[i2][j2] = fadd(rows[i2][j2], fneg(fmul(f, rows[r][j2])));
        }
      }
      pivots.push(c); r++;
    }
    var free = [];
    for (var c2 = 0; c2 < cols; c2++) if (pivots.indexOf(c2) < 0) free.push(c2);
    if (free.length === 0) return { error: 'Уравнение нельзя уравнять: проверьте формулы.' };
    if (free.length > 1) return { error: 'Уравнение неоднозначно (в нём несколько независимых реакций).' };
    var x = []; for (var k = 0; k < cols; k++) x.push(fr(0));
    x[free[0]] = fr(1);
    pivots.forEach(function (pc, idx) { x[pc] = fneg(rows[idx][free[0]]); });
    var lcm = 1;
    x.forEach(function (v) { lcm = lcm / gcd(lcm, v.d) * v.d; });
    var ints = x.map(function (v) { return v.n * (lcm / v.d); });
    var g = 0; ints.forEach(function (v) { g = gcd(g, v); });
    ints = ints.map(function (v) { return v / g; });
    var allPos = ints.every(function (v) { return v > 0; });
    var allNeg = ints.every(function (v) { return v < 0; });
    if (allNeg) { ints = ints.map(function (v) { return -v; }); allPos = true; }
    if (!allPos) return { error: 'Уравнение нельзя уравнять: проверьте формулы и стороны.' };
    return { coefs: ints };
  };

  /* Подсчёт атомов слева и справа при заданных коэффициентах. */
  HL.checkBalance = function (eq, coefs) {
    var terms = eq.left.concat(eq.right);
    var nl = eq.left.length;
    var L = {}, R = {}, cl = 0, cr = 0;
    terms.forEach(function (t, j) {
      var c = coefs[j] || 0;
      var side = j < nl ? L : R;
      Object.keys(t.atoms).forEach(function (e) { side[e] = (side[e] || 0) + t.atoms[e] * c; });
      if (j < nl) cl += t.charge * c; else cr += t.charge * c;
    });
    var elems = Object.keys(L);
    Object.keys(R).forEach(function (e) { if (elems.indexOf(e) < 0) elems.push(e); });
    var rows = elems.map(function (e) { return { el: e, left: L[e] || 0, right: R[e] || 0 }; });
    var ok = rows.every(function (r) { return r.left === r.right; }) && cl === cr && coefs.every(function (c) { return c > 0; });
    return { balanced: ok, rows: rows, chargeLeft: cl, chargeRight: cr };
  };

  /* Масса слева и справа (школьные массы) — для «весов» в тренажёре. */
  HL.sideMasses = function (eq, coefs) {
    var terms = eq.left.concat(eq.right);
    var nl = eq.left.length, ml = 0, mr = 0;
    terms.forEach(function (t, j) {
      var m = HL.molarMass(t.atoms) * (coefs[j] || 0);
      if (j < nl) ml += m; else mr += m;
    });
    return { left: ml, right: mr };
  };

  /* HTML уравнения: при coefs — с указанными коэффициентами, иначе как записано. */
  HL.eqHTML = function (eq, coefs) {
    function side(terms, off) {
      return terms.map(function (t, i) {
        var c = coefs ? coefs[off + i] : t.coef;
        return (c && c > 1 ? '<span class="coef">' + c + '</span>' : '') + '<span class="f">' + HL.fmt(t.formula) + '</span>';
      }).join('<span class="plus"> + </span>');
    }
    var arrow = '<span class="arrow">' + (eq.cond ? '<i>' + HL.fmt(eq.cond) + '</i>' : '') + '<b>→</b></span>';
    return side(eq.left, 0) + arrow + side(eq.right, eq.left.length);
  };

  /* Разобранная формула → строка вида «Zn + 2HCl → ZnCl₂ + H₂↑» не нужна: используем eqHTML. */

  /* Приводит то, что набрал человек, к виду, понятному parseEquation: стрелки, пробелы вокруг «+» и «=»,
     подстрочные цифры (H₂O → H2O). Заряды (Ag^+) не портятся. */
  HL.normEq = function (s) {
    s = String(s).replace(/[₀-₉]/g, function (c) { return '₀₁₂₃₄₅₆₇₈₉'.indexOf(c); });
    return s.replace(/→|⟶|⟹/g, ' -> ').replace(/\s*-+>\s*/g, ' -> ').replace(/\s*=\s*/g, ' = ')
      .replace(/(\^?)\s*\+\s*/g, function (m, caret) { return caret ? m : ' + '; })
      .replace(/\s+/g, ' ').trim();
  };

  HL.round = function (x, n) { var p = Math.pow(10, n === undefined ? 2 : n); return Math.round(x * p) / p; };
  HL.num = function (x, n) {
    var v = HL.round(x, n === undefined ? 2 : n);
    return String(v).replace('.', ',');
  };
})(typeof window !== 'undefined' ? window : globalThis);
