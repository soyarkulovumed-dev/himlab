/* builders.js — построение 3D-сцен: атом (модель Бора), молекулы, кристаллические решётки.
   Все координаты — в ангстремах (молекулы, графит, CO2) или в условных единицах (кубические решётки). */
(function (G) {
  'use strict';
  var HL = G.HL = G.HL || {};
  var PI = Math.PI;

  /* ---------- векторы ---------- */
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mulv(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  var DEG = PI / 180;

  /* ---------- Z-матрица → декартовы координаты (метод NeRF) ----------
     строка: [символ, атом-связь, длина, атом-угол, угол°, атом-двугранный, двугранный°] */
  function zmat(rows) {
    var P = [];
    rows.forEach(function (r, i) {
      if (i === 0) { P.push([0, 0, 0]); return; }
      var R = r[2];
      if (i === 1) { P.push([0, 0, R]); return; }
      var C = P[r[1]], B = P[r[3]], th = r[4] * DEG;
      if (i === 2) {
        var cb = norm(sub(B, C)), p2 = norm(sub([1, 0, 0], mulv(cb, dot([1, 0, 0], cb))));
        P.push(add(C, add(mulv(cb, R * Math.cos(th)), mulv(p2, R * Math.sin(th)))));
        return;
      }
      var A = P[r[5]], ph = r[6] * DEG;
      var bc = norm(sub(C, B)), n = norm(cross(sub(B, A), bc)), m = cross(n, bc);
      var d = [-R * Math.cos(th), R * Math.sin(th) * Math.cos(ph), R * Math.sin(th) * Math.sin(ph)];
      P.push([C[0] + d[0] * bc[0] + d[1] * m[0] + d[2] * n[0], C[1] + d[0] * bc[1] + d[1] * m[1] + d[2] * n[1], C[2] + d[0] * bc[2] + d[1] * m[2] + d[2] * n[2]]);
    });
    return P;
  }

  /* ---------- общее: центрирование и радиус сцены ---------- */
  function finish(atoms, bonds, lines) {
    var min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    atoms.forEach(function (a) { ['x', 'y', 'z'].forEach(function (k, i) { if (a[k] < min[i]) min[i] = a[k]; if (a[k] > max[i]) max[i] = a[k]; }); });
    (lines || []).forEach(function (L) { L.pts.forEach(function (p) { for (var i = 0; i < 3; i++) { if (p[i] < min[i]) min[i] = p[i]; if (p[i] > max[i]) max[i] = p[i]; } }); });
    var c = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    atoms.forEach(function (a) { a.x -= c[0]; a.y -= c[1]; a.z -= c[2]; });
    (lines || []).forEach(function (L) { L.pts = L.pts.map(function (p) { return [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; }); });
    var rad = 1;
    atoms.forEach(function (a) { rad = Math.max(rad, Math.hypot(a.x, a.y, a.z) + a.r); });
    (lines || []).forEach(function (L) { L.pts.forEach(function (p) { rad = Math.max(rad, Math.hypot(p[0], p[1], p[2])); }); });
    return { atoms: atoms, bonds: bonds || [], lines: lines || [], radius: rad + 0.15 };
  }

  function autoBonds(atoms, maxD, minD) {
    var bonds = [];
    for (var i = 0; i < atoms.length; i++) for (var j = i + 1; j < atoms.length; j++) {
      var d = Math.hypot(atoms[i].x - atoms[j].x, atoms[i].y - atoms[j].y, atoms[i].z - atoms[j].z);
      if (d <= maxD && d >= (minD || 0)) bonds.push({ a: i, b: j, order: 1, r: 0.09 });
    }
    return bonds;
  }

  function box(x0, y0, z0, x1, y1, z1) {
    var P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    var E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    return E.map(function (e) { return { pts: [P[e[0]], P[e[1]]], color: 'rgba(255,210,63,.75)', width: 1.6 }; });
  }

  /* ---------- молекулы ---------- */
  var CPK = { H: '#f3f6ff', C: '#8d97bd', N: '#4d7cff', O: '#ff4a4a', Cl: '#2bd96b', S: '#ffd23f', P: '#ff9d4d' };
  var R_BS = { H: 0.30, C: 0.42, N: 0.40, O: 0.40, Cl: 0.52, S: 0.52, P: 0.50 };
  var R_VDW = { H: 0.9, C: 1.4, N: 1.25, O: 1.2, Cl: 1.45, S: 1.45, P: 1.4 };
  var R_COV = { H: 0.31, C: 0.76, N: 0.71, O: 0.66, Cl: 1.02, S: 1.05, P: 1.07 };
  HL.molColors = CPK;

  HL.moleculeAtoms = function (def) {
    var raw = typeof def.atoms === 'function' ? def.atoms() : def.zmat ? zmat(def.zmat).map(function (p, i) { return [def.zmat[i][0], p[0], p[1], p[2]]; }) : def.atoms;
    return raw;
  };

  HL.moleculeBonds = function (raw, def) {
    var bonds = [];
    for (var i = 0; i < raw.length; i++) for (var j = i + 1; j < raw.length; j++) {
      var d = dist(raw[i].slice(1), raw[j].slice(1));
      if (d <= (R_COV[raw[i][0]] + R_COV[raw[j][0]]) * 1.25) {
        bonds.push({ a: i, b: j, order: (def.orders && def.orders[i + '-' + j]) || 1, d: d });
      }
    }
    return bonds;
  };

  HL.buildMolecule = function (def, fill) {
    var raw = HL.moleculeAtoms(def);
    var atoms = raw.map(function (a) {
      return { x: a[1], y: a[2], z: a[3], r: (fill ? R_VDW : R_BS)[a[0]], color: CPK[a[0]], label: a[0], el: a[0] };
    });
    var bonds = fill ? [] : HL.moleculeBonds(raw, def).map(function (b) { return { a: b.a, b: b.b, order: b.order, r: 0.085 }; });
    return finish(atoms, bonds, []);
  };

  /* ---------- кристаллы ---------- */
  function cubicPoints(n, basis) {
    var seen = {}, out = [], i, j, k;
    for (i = 0; i <= n; i++) for (j = 0; j <= n; j++) for (k = 0; k <= n; k++) {
      basis.forEach(function (b) {
        var x = i + b[0], y = j + b[1], z = k + b[2];
        if (x > n + 1e-9 || y > n + 1e-9 || z > n + 1e-9) return;
        var key = Math.round(x * 8) + ',' + Math.round(y * 8) + ',' + Math.round(z * 8);
        if (!seen[key]) { seen[key] = 1; out.push([x, y, z, b[3]]); }
      });
    }
    return out;
  }

  var FCC = [[0, 0, 0], [.5, .5, 0], [.5, 0, .5], [0, .5, .5]];
  var BCC = [[0, 0, 0], [.5, .5, .5]];
  var A = 3; /* условная длина ребра кубической ячейки */

  var CRYSTALS = {
    nacl: function (o) {
      var n = o.n, atoms = [], i, j, k, s = o.dense ? 1 : 0.58;
      for (i = 0; i <= 2 * n; i++) for (j = 0; j <= 2 * n; j++) for (k = 0; k <= 2 * n; k++) {
        var cl = (i + j + k) % 2 === 0;
        atoms.push({ x: i, y: j, z: k, r: (cl ? 0.64 : 0.36) * s, color: cl ? '#2bd96b' : '#a56bff', label: cl ? 'Cl' : 'Na' });
      }
      var bonds = o.dense ? [] : autoBonds(atoms, 1.01).map(function (b) { b.r = 0.06; return b; });
      return finish(atoms, bonds, box(0, 0, 0, 2 * n, 2 * n, 2 * n));
    },
    /* хлорид цезия: Cs⁺ в вершинах куба, Cl⁻ в центре (две вложенные простые кубические решётки, КЧ = 8) */
    cscl: function (o) {
      var n = o.n, atoms = [], i, j, k, s = o.dense ? 1 : 0.34;
      for (i = 0; i <= n; i++) for (j = 0; j <= n; j++) for (k = 0; k <= n; k++) atoms.push({ x: i * A, y: j * A, z: k * A, r: 1.25 * s, color: '#ffb05a', label: 'Cs' });
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) for (k = 0; k < n; k++) atoms.push({ x: (i + 0.5) * A, y: (j + 0.5) * A, z: (k + 0.5) * A, r: 1.35 * s, color: '#2bd96b', label: 'Cl' });
      var bonds = o.dense ? [] : autoBonds(atoms, A * 0.8660 * 1.02).filter(function (b) { return atoms[b.a].label !== atoms[b.b].label; }).map(function (b) { b.r = 0.05; return b; });
      return finish(atoms, bonds, box(0, 0, 0, n * A, n * A, n * A));
    },
    diamond: function (o) {
      var n = o.n, basis = [];
      FCC.forEach(function (b) { basis.push([b[0], b[1], b[2], 'a'], [b[0] + .25, b[1] + .25, b[2] + .25, 'b']); });
      var pts = cubicPoints(n, basis);
      var atoms = pts.map(function (p) { return { x: p[0] * A, y: p[1] * A, z: p[2] * A, r: o.dense ? 0.65 : 0.34, color: o.color || '#8a93b8', label: o.symbol || 'C' }; });
      var bonds = o.dense ? [] : autoBonds(atoms, A * 0.4331 * 1.04).map(function (b) { b.r = 0.1; return b; });
      return finish(atoms, bonds, box(0, 0, 0, n * A, n * A, n * A));
    },
    fcc: function (o) {
      var n = o.n, pts = cubicPoints(n, FCC);
      var atoms = pts.map(function (p) { return { x: p[0] * A, y: p[1] * A, z: p[2] * A, r: o.dense ? A * 0.3535 : 0.45, color: o.color || '#e8935c', label: o.symbol }; });
      return finish(atoms, [], box(0, 0, 0, n * A, n * A, n * A));
    },
    bcc: function (o) {
      var n = o.n, pts = cubicPoints(n, BCC);
      var atoms = pts.map(function (p) { return { x: p[0] * A, y: p[1] * A, z: p[2] * A, r: o.dense ? A * 0.433 : 0.5, color: o.color || '#a9b3cc', label: o.symbol }; });
      return finish(atoms, [], box(0, 0, 0, n * A, n * A, n * A));
    },
    hcp: function (o) {
      var a = A, c = 1.633 * a, n = o.n, R = n * a + 0.01, atoms = [], i, j;
      var a1 = [a, 0], a2 = [a / 2, a * Math.sqrt(3) / 2], r = o.dense ? a / 2 : 0.5;
      function put(x, y, z) { atoms.push({ x: x, y: y, z: z, r: r, color: o.color || '#b6f2bd', label: o.symbol }); }
      for (i = -4; i <= 4; i++) for (j = -4; j <= 4; j++) {
        var x = i * a1[0] + j * a2[0], y = i * a1[1] + j * a2[1];
        if (Math.hypot(x, y) <= R) { put(x, y, 0); put(x, y, c); }
        var bx = x + (a1[0] + a2[0]) / 3, by = y + (a1[1] + a2[1]) / 3;
        if (Math.hypot(bx, by) <= R) put(bx, by, c / 2);
      }
      var lines = [], z, k;
      for (k = 0; k < 6; k++) {
        var p0 = [R * Math.cos(k * PI / 3), R * Math.sin(k * PI / 3)], p1 = [R * Math.cos((k + 1) * PI / 3), R * Math.sin((k + 1) * PI / 3)];
        [0, c].forEach(function (zz) { lines.push({ pts: [[p0[0], p0[1], zz], [p1[0], p1[1], zz]], color: 'rgba(255,210,63,.75)', width: 1.6 }); });
        lines.push({ pts: [[p0[0], p0[1], 0], [p0[0], p0[1], c]], color: 'rgba(255,210,63,.75)', width: 1.6 });
      }
      void z;
      return finish(atoms, [], lines);
    },
    graphite: function (o) {
      var atoms = [], N = o.n === 2 ? 4 : 3, i, j, l;
      var a1 = [2.46, 0], a2 = [1.23, 2.13], B = [1.23, 0.7101], shift = [0, 1.42], dz = 3.35;
      for (l = 0; l < 3; l++) {
        var off = l % 2 ? shift : [0, 0];
        for (i = 0; i < N; i++) for (j = 0; j < N; j++) {
          var x = i * a1[0] + j * a2[0] + off[0], y = i * a1[1] + j * a2[1] + off[1];
          atoms.push({ x: x, y: y, z: l * dz, r: o.dense ? 0.7 : 0.36, color: '#8a93b8', label: 'C', layer: l });
          atoms.push({ x: x + B[0], y: y + B[1], z: l * dz, r: o.dense ? 0.7 : 0.36, color: '#8a93b8', label: 'C', layer: l });
        }
      }
      var bonds = autoBonds(atoms, 1.5).filter(function (b) { return atoms[b.a].layer === atoms[b.b].layer; }).map(function (b) { b.r = 0.1; return b; });
      /* слабые межслоевые связи — тонкие пунктирные линии между атомами, лежащими точно друг над другом */
      var lines = [];
      for (i = 0; i < atoms.length; i++) for (j = i + 1; j < atoms.length; j++) {
        if (Math.abs(atoms[i].x - atoms[j].x) < 0.05 && Math.abs(atoms[i].y - atoms[j].y) < 0.05 && Math.abs(Math.abs(atoms[i].z - atoms[j].z) - dz) < 0.05) {
          lines.push({ pts: [[atoms[i].x, atoms[i].y, atoms[i].z], [atoms[j].x, atoms[j].y, atoms[j].z]], color: 'rgba(255,210,63,.55)', width: 1.2 });
        }
      }
      return finish(atoms, bonds, lines);
    },
    co2: function (o) {
      var n = o.n, a = 5.6, pts = cubicPoints(n, FCC), atoms = [], bonds = [];
      var DIR = { '0,0,0': [1, 1, 1], '1,1,0': [1, -1, -1], '1,0,1': [-1, 1, -1], '0,1,1': [-1, -1, 1] };
      pts.forEach(function (p) {
        var key = [Math.round(p[0] * 2) % 2, Math.round(p[1] * 2) % 2, Math.round(p[2] * 2) % 2].join(',');
        var d = norm(DIR[key] || [1, 1, 1]), cx = p[0] * a, cy = p[1] * a, cz = p[2] * a, s = o.dense ? 1 : 1;
        var i0 = atoms.length;
        atoms.push({ x: cx, y: cy, z: cz, r: o.dense ? 0.85 : 0.42, color: '#8d97bd', label: 'C' });
        atoms.push({ x: cx + d[0] * 1.16 * s, y: cy + d[1] * 1.16 * s, z: cz + d[2] * 1.16 * s, r: o.dense ? 0.8 : 0.4, color: '#ff4a4a', label: 'O' });
        atoms.push({ x: cx - d[0] * 1.16 * s, y: cy - d[1] * 1.16 * s, z: cz - d[2] * 1.16 * s, r: o.dense ? 0.8 : 0.4, color: '#ff4a4a', label: 'O' });
        bonds.push({ a: i0, b: i0 + 1, order: 2, r: 0.085 }, { a: i0, b: i0 + 2, order: 2, r: 0.085 });
      });
      if (o.dense) bonds = [];
      return finish(atoms, bonds, box(0, 0, 0, n * a, n * a, n * a));
    }
  };

  HL.buildCrystal = function (type, opts) {
    opts = opts || {};
    var o = { n: opts.n || 1, dense: !!opts.dense, color: opts.color, symbol: opts.symbol };
    return CRYSTALS[type](o);
  };

  /* ---------- атом (модель Бора в 3D) ---------- */
  function rng(seed) { /* детерминированный генератор, чтобы ядро всегда выглядело одинаково */
    return function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* Электронные слои иона: катион отдаёт электроны с внешнего слоя (а потом с предыдущего — так ведут себя ионы Fe³⁺, Cu²⁺),
     анион достраивает внешний слой. q — заряд иона (+2, −1 …). */
  HL.ionShells = function (shells, q) {
    var s = shells.slice();
    if (q > 0) {
      while (q > 0 && s.length) { var last = s.length - 1, take = Math.min(q, s[last]); s[last] -= take; q -= take; if (s[last] === 0) s.pop(); }
    } else if (q < 0) s[s.length - 1] += -q;
    return s;
  };

  /* opts.mass — массовое число изотопа (по умолчанию — округлённая атомная масса); opts.charge — заряд иона */
  HL.buildAtom = function (el, opts) {
    opts = opts || {};
    var charge = opts.charge || 0;
    var Z = el.z, A = opts.mass || Math.round(el.mass), Nn = Math.max(0, A - Z), total = Z + Nn;
    var rn = 0.22, atoms = [], lines = [];
    var Rc = total === 1 ? 0 : rn * Math.cbrt(total) * 1.0;
    /* нуклоны: протоны (красные) и нейтроны (серо-синие) вперемешку */
    var rnd = rng(Z * 7919 + 13), types = [], i;
    for (i = 0; i < total; i++) types.push(i < Z ? 'p' : 'n');
    for (i = types.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = types[i]; types[i] = types[j]; types[j] = t; }
    var golden = PI * (3 - Math.sqrt(5));
    for (i = 0; i < total; i++) {
      var rho = Rc * Math.cbrt((i + 0.5) / total), th = Math.acos(1 - 2 * (i + 0.5) / total), ph = i * golden;
      atoms.push({
        x: total === 1 ? 0 : rho * Math.sin(th) * Math.cos(ph), y: total === 1 ? 0 : rho * Math.sin(th) * Math.sin(ph), z: total === 1 ? 0 : rho * Math.cos(th),
        r: rn, color: types[i] === 'p' ? '#ff4d6d' : '#9aa6d0', label: types[i] === 'p' ? '+' : '', kind: types[i]
      });
    }
    if (opts.nucleusOnly) {
      return { atoms: atoms, bonds: [], lines: [], radius: Math.max(0.5, Rc + rn + 0.1) };
    }
    var r0 = Math.max(1.7, Rc + 0.75), step = 0.95, shells = HL.ionShells(el.shells, charge), electrons = [];
    if (!shells.length) { /* H⁺: голый протон, электронов нет */
      return { atoms: atoms, bonds: [], lines: [], radius: Math.max(1.2, Rc + rn + 0.9) };
    }
    shells.forEach(function (cnt, k) {
      var rk = r0 + k * step;
      var rings = cnt <= 2 ? 1 : cnt <= 8 ? 2 : cnt <= 18 ? 3 : 4;
      rings = Math.min(rings, cnt);
      var normals = [];
      for (var g = 0; g < rings; g++) {
        var theta = PI * (0.18 + 0.64 * (g + 0.5) / rings) + (k % 2) * 0.25, phi = k * 1.15 + g * 2.1;
        var nv = [Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta)];
        var u = norm(cross(nv, Math.abs(nv[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), v = cross(nv, u);
        normals.push({ u: u, v: v });
        if (!opts.hideOrbits) {
          var pts = [];
          for (var s = 0; s < 48; s++) { var a = s / 48 * 2 * PI; pts.push([rk * (Math.cos(a) * u[0] + Math.sin(a) * v[0]), rk * (Math.cos(a) * u[1] + Math.sin(a) * v[1]), rk * (Math.cos(a) * u[2] + Math.sin(a) * v[2])]); }
          lines.push({ pts: pts, closed: true, color: k === shells.length - 1 ? 'rgba(255,210,63,.55)' : null, width: 1 });
        }
      }
      var outer = k === shells.length - 1;
      for (var e = 0; e < cnt; e++) {
        var ring = e % rings, inRing = Math.ceil((cnt - ring) / rings), idx = Math.floor(e / rings);
        electrons.push({ shell: k, rk: rk, ring: normals[ring], a0: 2 * PI * idx / inRing + k * 0.5 + ring * 1.3, w: (1.7 / (1 + 0.5 * k)) * (k % 2 ? -1 : 1), index: atoms.length });
        /* у аниона электроны, которые атом принял, выделяем розовым */
        var added = charge < 0 && outer && e >= cnt + charge;
        atoms.push({ x: rk, y: 0, z: 0, r: outer ? 0.21 : 0.17, color: added ? '#ff6b9d' : outer ? '#ffd23f' : '#4dc9ff', label: '', kind: 'e' });
      }
    });
    var scene = { atoms: atoms, bonds: [], lines: lines, radius: r0 + (shells.length - 1) * step + 0.35 };
    scene.dynamic = function (t) {
      electrons.forEach(function (e) {
        var a = e.a0 + e.w * t, c = Math.cos(a), s = Math.sin(a), at = atoms[e.index];
        at.x = e.rk * (c * e.ring.u[0] + s * e.ring.v[0]);
        at.y = e.rk * (c * e.ring.u[1] + s * e.ring.v[1]);
        at.z = e.rk * (c * e.ring.u[2] + s * e.ring.v[2]);
      });
    };
    scene.dynamic(0);
    return scene;
  };

  /* ---------- электронные облака (орбитали) ----------
     Точки разыгрываются методом отбора по настоящим плотностям вероятности (водородоподобные
     функции): радиальная часть × угловая часть. Цвет точки — знак волновой функции (фаза). */
  var ORBITALS = {
    s:  { rad: function (r) { return r * r * Math.exp(-2 * r); }, rmax: 8, ang: function () { return 1; }, sign: function () { return 1; } },
    '2s': { rad: function (r) { return r * r * (2 - r) * (2 - r) * Math.exp(-r); }, rmax: 20, ang: function () { return 1; }, sign: function (r) { return 2 - r; } },
    p:  { rad: function (r) { return Math.pow(r, 4) * Math.exp(-r); }, rmax: 22, ang: function (d) { return d[2] * d[2]; }, sign: function (r, d) { return d[2]; } },
    d:  { rad: function (r) { return Math.pow(r, 6) * Math.exp(-2 * r / 3); }, rmax: 34,
          ang: function (d) { var s2 = 2 * d[0] * d[1]; return s2 * s2; }, sign: function (r, d) { return d[0] * d[1]; } }
  };
  /* kind: 's' | '2s' | 'p' | 'd' | 'p3' (все три p-орбитали сразу: px, py, pz разными цветами) */
  HL.buildOrbital = function (kind) {
    var seed = kind.length * 977 + 3, i, pts = [];
    function sample(k, N, axis) {
      var O = ORBITALS[k], rnd = rng(seed + (axis || 0) * 131), out = [], fmax = 0, guard = 0;
      for (i = 1; i <= 400; i++) fmax = Math.max(fmax, O.rad(O.rmax * i / 400));
      while (out.length < N && guard++ < 4000000) {
        var r = O.rmax * rnd();
        if (rnd() * fmax > O.rad(r)) continue;
        var z = 2 * rnd() - 1, ph = 2 * PI * rnd(), s = Math.sqrt(1 - z * z), d = [s * Math.cos(ph), s * Math.sin(ph), z];
        if (rnd() > O.ang(d)) continue;
        out.push({ r: r, d: d, sign: O.sign(r, d), axis: axis });
      }
      return out;
    }
    if (kind === 'p3') {
      [0, 1, 2].forEach(function (ax) {
        sample('p', 520, ax).forEach(function (p) {
          var d = p.d.slice(), t = d[ax]; d[ax] = d[2]; d[2] = t; /* поворачиваем гантель вдоль нужной оси */
          p.d = d; pts.push(p);
        });
      });
    } else pts = sample(kind, 1500, 0);
    var rs = pts.map(function (p) { return p.r; }).sort(function (a, b) { return a - b; });
    var scale = 3.2 / rs[Math.floor(rs.length * 0.92)];
    var AXC = ['#ff6b9d', '#7dffb0', '#4dc9ff'];
    var atoms = pts.map(function (p) {
      return { x: p.d[0] * p.r * scale, y: p.d[1] * p.r * scale, z: p.d[2] * p.r * scale, r: 0.075, color: kind === 'p3' ? AXC[p.axis] : (p.sign >= 0 ? '#4dc9ff' : '#ff6b9d'), label: '', glow: true };
    });
    atoms.push({ x: 0, y: 0, z: 0, r: 0.14, color: '#ffd23f', label: '' });
    var L = 4, lines = [[[-L, 0, 0], [L, 0, 0]], [[0, -L, 0], [0, L, 0]], [[0, 0, -L], [0, 0, L]]].map(function (pp) { return { pts: pp, color: 'rgba(200,205,240,.35)', width: 1 }; });
    return { atoms: atoms, bonds: [], lines: lines, radius: 4.1 };
  };

  /* электронная конфигурация по подуровням (для Z ≤ 36, школьный объём); иначе null */
  HL.electronConfig = function (z) {
    if (z > 36) return null;
    var order = [['1s', 2], ['2s', 2], ['2p', 6], ['3s', 2], ['3p', 6], ['4s', 2], ['3d', 10], ['4p', 6]];
    var left = z, parts = [];
    order.forEach(function (o) { if (left > 0) { var n = Math.min(o[1], left); parts.push([o[0], n]); left -= n; } });
    var map = {}; parts.forEach(function (p) { map[p[0]] = p[1]; });
    if (z === 24) { map['4s'] = 1; map['3d'] = 5; }
    if (z === 29) { map['4s'] = 1; map['3d'] = 10; }
    var seq = ['1s', '2s', '2p', '3s', '3p', '3d', '4s', '4p'];
    return seq.filter(function (k) { return map[k]; }).map(function (k) { return k + '<sup>' + map[k] + '</sup>'; }).join(' ');
  };

  HL.zmat = zmat; /* для проверок */
})(typeof window !== 'undefined' ? window : globalThis);
