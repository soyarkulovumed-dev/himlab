/* labengine.js — логика виртуальной лаборатории (без интерфейса).
   Пробирка хранит «метки» содержимого (tags). Когда добавляют вещество, ищется реакция для пары
   (метка пробирки, добавленное вещество). Это позволяет делать цепочки опытов. */
(function (G) {
  'use strict';
  var LAB = G.LAB;
  var LEVELS = [0, 0.38, 0.56, 0.70, 0.80]; /* уровень жидкости после 0..4 жидкостей */
  var MAX_ADD = 4;

  function hexToRgb(h) {
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(c) {
    return '#' + c.map(function (v) { var s = Math.round(v).toString(16); return s.length < 2 ? '0' + s : s; }).join('');
  }
  function blend(a, b) {
    var x = hexToRgb(a), y = hexToRgb(b);
    return rgbToHex([(x[0] + y[0]) / 2, (x[1] + y[1]) / 2, (x[2] + y[2]) / 2]);
  }

  function newTube() {
    return { tags: [], liquids: 0, count: 0, level: 0, color: null, ppt: null, cloudy: 0, gas: 0, heat: 0, mirror: false, solids: [], pending: null };
  }

  function pairMatch(x, tags, id) {
    return (tags.indexOf(x.a) >= 0 && x.b === id) || (tags.indexOf(x.b) >= 0 && x.a === id);
  }
  /* needs — вещества, без которых реакция не идёт (кроме самой пары) */
  function needsMet(rule, tags, id) {
    return rule.needs.every(function (n) { return n === id || tags.indexOf(n) >= 0; });
  }
  /* сначала ищем реакции с дополнительными условиями (они точнее), потом обычные */
  function findRule(tags, id) {
    var i, r;
    for (i = 0; i < LAB.rules.length; i++) { r = LAB.rules[i]; if (r.needs && pairMatch(r, tags, id) && needsMet(r, tags, id)) return r; }
    for (i = 0; i < LAB.rules.length; i++) { r = LAB.rules[i]; if (!r.needs && pairMatch(r, tags, id)) return r; }
    return null;
  }
  function findNoRx(tags, id) {
    for (var i = 0; i < LAB.noRx.length; i++) if (pairMatch(LAB.noRx[i], tags, id)) return LAB.noRx[i];
    return null;
  }

  /* Общие случаи, для которых не нужно описывать каждую пару отдельно:
     1) два сухих твёрдых вещества при комнатной температуре не реагируют;
     2) вода просто разбавляет раствор, который с водой не реагирует (reagents[...].dilute). */
  function genericNoRx(tags, id) {
    var R = LAB.reagents[id], kinds = tags.map(function (x) { return LAB.reagents[x]; });
    if (R.kind === 'solid' && tags.length && kinds.every(function (x) { return x && x.kind === 'solid'; })) {
      return { title: 'Реакции нет', why: 'Сухие твёрдые вещества при комнатной температуре друг с другом не реагируют: нужен растворитель или нагревание.' };
    }
    var diluteTube = kinds.length && kinds.every(function (x) { return x && x.dilute; });
    if ((id === 'H2O' && diluteTube) || (R.dilute && tags.length && tags.every(function (x) { return x === 'H2O'; }))) {
      return { title: 'Раствор разбавляется', why: 'Вода лишь разбавляет раствор: новых веществ не образуется, окраска (если была) становится бледнее.' };
    }
    return null;
  }

  function addPhysical(t, R, id) {
    t.count++;
    if (R.kind === 'liquid') {
      t.liquids++;
      t.level = LEVELS[Math.min(t.liquids, 4)];
    } else if (R.kind === 'solid') {
      t.solids.push({ id: id + '#' + t.count, shape: R.solid.shape, color: R.solid.color, scale: 1 });
    }
  }
  function mixColor(t, R) {
    if (R.kind !== 'liquid') return;
    t.color = t.color ? blend(t.color, R.color) : R.color;
  }

  function applyRule(t, rule) {
    var v = rule.v || {};
    if (v.liquid) t.color = v.liquid;
    t.ppt = v.ppt || null;
    t.cloudy = v.cloudy || 0;
    t.gas = v.gas || 0;
    t.heat = v.heat || 0;
    t.mirror = !!v.mirror;
    if (v.solid === 'gone') t.solids = [];
    else if (v.solid === 'shrink') t.solids.forEach(function (s) { s.scale = 0.55; });
    else if (v.solid && v.solid.color) t.solids.forEach(function (s) { s.color = v.solid.color; });
    if (rule.out) t.tags = rule.out.slice();
    t.pending = rule.then || null; /* then — продолжение реакции при нагревании */
  }

  /* Добавить вещество. Возвращает {status: 'added' | 'reaction' | 'pending' | 'noRx' | 'noData' | 'full' | 'needLiquid', rule?, info?} */
  function pour(t, id) {
    var R = LAB.reagents[id];
    if (!R) throw new Error('Нет реактива ' + id);
    if (t.count >= MAX_ADD) return { status: 'full' };
    if ((R.kind === 'gas' || R.kind === 'drops') && t.liquids === 0) return { status: 'needLiquid' };
    t.pending = null;
    if (t.tags.length === 0) {
      addPhysical(t, R, id);
      mixColor(t, R);
      t.tags = [id]; t.gas = 0; t.heat = 0; t.mirror = false;
      return { status: 'added' };
    }
    var rule = findRule(t.tags, id);
    if (rule) {
      addPhysical(t, R, id);
      if (rule.needsHeat) {
        mixColor(t, R);
        t.tags = t.tags.concat([id]);
        t.pending = rule;
        t.gas = 0; t.heat = 0;
        return { status: 'pending', rule: rule };
      }
      applyRule(t, rule);
      return { status: 'reaction', rule: rule };
    }
    var no = findNoRx(t.tags, id) || genericNoRx(t.tags, id);
    addPhysical(t, R, id);
    mixColor(t, R);
    t.tags = t.tags.concat([id]);
    t.gas = 0; t.heat = 0;
    return no ? { status: 'noRx', info: no } : { status: 'noData' };
  }

  /* Нагреть пробирку: если реакция ждала нагревания — она идёт. */
  function heat(t) {
    if (t.pending) {
      var rule = t.pending;
      applyRule(t, rule);
      t.heat = 1;
      return { status: 'reaction', rule: rule };
    }
    return { status: 'nothing' };
  }

  function calm(t) { t.gas = 0; t.heat = 0; }

  /* Какие вещества имеют в базе опыт с данным (для подсказки, когда пара не описана). Сначала — пары с реакцией. */
  function partners(id) {
    var res = [], seen = {};
    function add(x, y, reacts) { if (x === id && LAB.reagents[y] && !seen[y]) { seen[y] = 1; res.push({ id: y, reacts: reacts }); } }
    LAB.rules.forEach(function (r) { add(r.a, r.b, true); add(r.b, r.a, true); });
    LAB.noRx.forEach(function (r) { add(r.a, r.b, false); add(r.b, r.a, false); });
    return res.sort(function (p, q) { return (q.reacts ? 1 : 0) - (p.reacts ? 1 : 0); });
  }

  G.LabEngine = { newTube: newTube, pour: pour, heat: heat, calm: calm, LEVELS: LEVELS, MAX_ADD: MAX_ADD, findRule: findRule, partners: partners };
})(typeof window !== 'undefined' ? window : globalThis);
