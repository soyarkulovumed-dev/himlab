/* viewer3d.js — 3D-просмотрщик без внешних библиотек, работает офлайн.
   Рисует на WebGL2: настоящее освещение, блики, контурный свет, свечение электронов и электронных облаков.
   Если WebGL недоступен — та же сцена рисуется на Canvas 2D.
   Управление пальцем/мышью: одно касание — вращать, два пальца (щипок) или колесо — масштаб,
   двойной тап — сброс вида. Есть инерция и автовращение.

   Сцена (scene):
     atoms: [{x,y,z, r, color, label}]            — шарики (kind:'e' — электрон, glow:true — точка электронного облака)
     bonds: [{a, b, order, r, color}]             — связи-«трубки» между atoms[a] и atoms[b]
     lines: [{pts:[[x,y,z],...], closed, color, width}]  — тонкие линии (орбиты, рёбра ячейки)
     radius: радиус сцены (для подбора масштаба)
     dynamic: function(t) — вызывается каждый кадр (t — секунды), может двигать atoms (электроны)

   Атрибуты canvas: data-pan="y" — вертикальный свайп листает страницу (а не крутит модель), data-zoom="off" — колесо не масштабирует. */
(function (G) {
  'use strict';
  var HL = G.HL = G.HL || {};

  /* ---------- 3×3 матрицы ---------- */
  function mul(a, b) {
    var r = new Array(9), i, j;
    for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
    return r;
  }
  function rx(t) { var c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function ry(t) { var c = Math.cos(t), s = Math.sin(t); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function orthonormalize(m) {
    var a = [m[0], m[1], m[2]], b = [m[3], m[4], m[5]];
    var la = Math.hypot(a[0], a[1], a[2]); a = [a[0] / la, a[1] / la, a[2] / la];
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    b = [b[0] - d * a[0], b[1] - d * a[1], b[2] - d * a[2]];
    var lb = Math.hypot(b[0], b[1], b[2]); b = [b[0] / lb, b[1] / lb, b[2] / lb];
    var c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    return [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]];
  }

  /* ---------- цвета ---------- */
  var colorCache = {};
  function parseColor(s) {
    var c = colorCache[s];
    if (c) return c;
    var m;
    if (s && s.charAt(0) === '#') {
      var h = s.length === 4 ? '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3] : s;
      var n = parseInt(h.slice(1), 16);
      c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
    } else if (s && (m = /rgba?\(([^)]+)\)/.exec(s))) {
      var p = m[1].split(',').map(parseFloat);
      c = [p[0] / 255, p[1] / 255, p[2] / 255, p.length > 3 ? p[3] : 1];
    } else c = [0.63, 0.67, 0.86, 1];
    colorCache[s] = c;
    return c;
  }
  function easeBack(k) { if (k <= 0) return 0; if (k >= 1) return 1; var c1 = 1.9, c3 = c1 + 1, t = k - 1; return 1 + c3 * t * t * t + c1 * t * t; }

  /* ====================================================================================
     WebGL2
     ==================================================================================== */
  var HEAD = '#version 300 es\nprecision highp float;\n';
  var PROJ = 'uniform mat3 uR; uniform vec3 uProj; uniform float uRad;\n' +
    'vec4 project(vec3 p){ float w = uProj.z - p.z; return vec4(p.x * uProj.x, p.y * uProj.y, -p.z / (uRad * 3.0) * w, w); }\n' +
    'float depthOf(vec3 p){ return clamp(p.z / uRad * 0.5 + 0.5, 0.0, 1.0); }\n';
  var VS_SPHERE = HEAD + PROJ +
    'layout(location=0) in vec3 aPos; layout(location=1) in vec4 iA; layout(location=2) in vec4 iC;\n' +
    'out vec3 vN; out vec4 vC; out float vDepth;\n' +
    'void main(){ vec3 p = uR * (iA.xyz + aPos * iA.w); vN = uR * aPos; vC = iC; vDepth = depthOf(p); gl_Position = project(p); }';
  var VS_CYL = HEAD + PROJ +
    'layout(location=0) in vec3 aPos; layout(location=1) in vec4 iA; layout(location=2) in vec4 iC; layout(location=3) in vec3 iB;\n' +
    'out vec3 vN; out vec4 vC; out float vDepth;\n' +
    'void main(){ vec3 axis = iB - iA.xyz; vec3 d = normalize(axis);\n' +
    '  vec3 u = normalize(abs(d.y) < 0.99 ? cross(d, vec3(0.0,1.0,0.0)) : cross(d, vec3(1.0,0.0,0.0))); vec3 v = cross(d, u);\n' +
    '  vec3 n = u * aPos.x + v * aPos.y; vec3 p = uR * (iA.xyz + axis * aPos.z + n * iA.w);\n' +
    '  vN = uR * n; vC = iC; vDepth = depthOf(p); gl_Position = project(p); }';
  var FS_LIT = HEAD +
    'in vec3 vN; in vec4 vC; in float vDepth; uniform vec3 uRim; uniform float uLight; uniform float uFlat; out vec4 o;\n' +
    'void main(){\n' +
    '  vec3 base = vC.rgb;\n' +
    '  if (uFlat > 0.5) { float a = vC.a * (0.4 + 0.6 * vDepth); o = vec4(base * a, a); return; }\n' +
    '  vec3 N = normalize(vN);\n' +
    '  vec3 L1 = normalize(vec3(-0.50, 0.64, 0.60)); vec3 L2 = normalize(vec3(0.82, -0.42, 0.26));\n' +
    '  float wrap = clamp((dot(N, L1) + 0.45) / 1.45, 0.0, 1.0);\n' +
    '  float fill = max(dot(N, L2), 0.0);\n' +
    '  float nh = max(dot(N, normalize(L1 + vec3(0.0, 0.0, 1.0))), 0.0);\n' +
    '  float spec = pow(nh, 110.0) * 0.9 + pow(nh, 18.0) * 0.16;\n' +
    '  float fres = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.6);\n' +
    '  vec3 col = base * (0.2 + 0.9 * wrap * wrap + 0.08 * wrap + 0.07 * (N.y * 0.5 + 0.5));\n' +
    '  col += (base * 0.6 + 0.4) * fill * 0.2 * vec3(0.65, 0.75, 1.25);\n' +
    '  col += vec3(spec);\n' +
    '  col += uRim * fres * 0.62;\n' +
    '  col = mix(col, base * 0.75 + vec3(0.42) + vec3(spec), vC.a);\n' +
    '  col = uLight > 0.5 ? mix(col, vec3(0.9, 0.89, 1.0), (1.0 - vDepth) * 0.3) : col * (0.6 + 0.4 * vDepth);\n' +
    '  o = vec4(col, 1.0); }';
  var VS_GLOW = HEAD + PROJ +
    'layout(location=0) in vec3 aPos; layout(location=1) in vec4 iA; layout(location=2) in vec4 iC;\n' +
    'out vec2 vQ; out vec4 vC; out float vDepth;\n' +
    'void main(){ vec3 p = uR * iA.xyz; vDepth = depthOf(p); p.xy += aPos.xy * iA.w; vQ = aPos.xy; vC = iC; gl_Position = project(p); }';
  var FS_GLOW = HEAD +
    'in vec2 vQ; in vec4 vC; in float vDepth; uniform float uK; uniform float uCore; out vec4 o;\n' +
    'void main(){ float d = length(vQ); if (d > 1.0) discard;\n' +
    '  float g = exp(-d * d * 4.6) - 0.01; float core = smoothstep(0.34, 0.16, d) * uCore;\n' +
    '  float a = clamp((g * 0.8 + core) * vC.a * (0.45 + 0.55 * vDepth), 0.0, 1.0);\n' +
    '  vec3 c = vC.rgb + vec3(core * 0.35);\n' +
    '  o = vec4(c * a, a * uK); }';

  function sphereMesh(lat, lon) {
    var v = [], idx = [], i, j;
    for (i = 0; i <= lat; i++) {
      var th = Math.PI * i / lat;
      for (j = 0; j <= lon; j++) { var ph = 2 * Math.PI * j / lon; v.push(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)); }
    }
    for (i = 0; i < lat; i++) for (j = 0; j < lon; j++) {
      var a = i * (lon + 1) + j, b = a + lon + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  }
  function cylMesh(n) {
    var v = [], idx = [], i;
    for (i = 0; i <= n; i++) { var a = 2 * Math.PI * i / n; v.push(Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1); }
    for (i = 0; i < n; i++) { var k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  }
  var QUAD = { v: new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), i: new Uint16Array([0, 1, 2, 2, 1, 3]) };

  /* растущий массив чисел для данных «экземпляров» */
  function Buf(stride) { this.stride = stride; this.a = new Float32Array(stride * 64); this.n = 0; }
  Buf.prototype.add = function () {
    var need = (this.n + 1) * this.stride;
    if (need > this.a.length) { var na = new Float32Array(this.a.length * 2); na.set(this.a); this.a = na; }
    return this.n++ * this.stride;
  };
  Buf.prototype.sphere = function (x, y, z, r, c, e) { var o = this.add(), a = this.a; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = r; a[o + 4] = c[0]; a[o + 5] = c[1]; a[o + 6] = c[2]; a[o + 7] = e; };
  Buf.prototype.cyl = function (x, y, z, x2, y2, z2, r, c, e) { var o = this.add(), a = this.a; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = r; a[o + 4] = c[0]; a[o + 5] = c[1]; a[o + 6] = c[2]; a[o + 7] = e; a[o + 8] = x2; a[o + 9] = y2; a[o + 10] = z2; };

  function makeGL(canvas) {
    var gl = null;
    try { gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); } catch (e) { gl = null; }
    if (!gl) return null;
    function shader(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    function program(vs, fs, uniforms) {
      var p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var u = {}; uniforms.forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
      return { p: p, u: u };
    }
    function geometry(mesh, stride, extra) {
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, mesh.v, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.i, gl.STATIC_DRAW);
      var inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      [[1, 4, 0], [2, 4, 16]].concat(extra || []).forEach(function (at) {
        gl.enableVertexAttribArray(at[0]); gl.vertexAttribPointer(at[0], at[1], gl.FLOAT, false, stride * 4, at[2]); gl.vertexAttribDivisor(at[0], 1);
      });
      gl.bindVertexArray(null);
      return { vao: vao, inst: inst, count: mesh.i.length };
    }
    var U = ['uR', 'uProj', 'uRad'];
    var R;
    try {
      R = {
        gl: gl,
        sphere: program(VS_SPHERE, FS_LIT, U.concat('uRim', 'uLight', 'uFlat')),
        cyl: program(VS_CYL, FS_LIT, U.concat('uRim', 'uLight', 'uFlat')),
        glow: program(VS_GLOW, FS_GLOW, U.concat('uK', 'uCore')),
        gSphereHi: geometry(sphereMesh(36, 48), 8),
        gSphereLo: geometry(sphereMesh(16, 22), 8),
        gCyl: geometry(cylMesh(20), 11, [[3, 3, 32]]),
        gLine: geometry(cylMesh(6), 11, [[3, 3, 32]]),
        gQuad: geometry(QUAD, 8)
      };
    } catch (e) {
      if (G.console) G.console.log('WebGL недоступен, рисуем на 2D: ' + e.message);
      return null;
    }
    R.spheres = new Buf(8); R.cyls = new Buf(11); R.lines = new Buf(11); R.glows = new Buf(8);
    return R;
  }

  function drawInstances(gl, geo, buf) {
    if (!buf.n) return;
    gl.bindVertexArray(geo.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, geo.inst);
    gl.bufferData(gl.ARRAY_BUFFER, buf.a.subarray(0, buf.n * buf.stride), gl.DYNAMIC_DRAW);
    gl.drawElementsInstanced(gl.TRIANGLES, geo.count, gl.UNSIGNED_SHORT, 0, buf.n);
  }

  /* ---------- спрайты сфер для запасного рисования на 2D ---------- */
  var sprites = {};
  function sprite(color) {
    if (sprites[color]) return sprites[color];
    var S = 128, cv = document.createElement('canvas');
    cv.width = cv.height = S;
    var x = cv.getContext('2d'), base = parseColor(color);
    function css(to, k) { return 'rgb(' + Math.round((base[0] + (to[0] - base[0]) * k) * 255) + ',' + Math.round((base[1] + (to[1] - base[1]) * k) * 255) + ',' + Math.round((base[2] + (to[2] - base[2]) * k) * 255) + ')'; }
    var g = x.createRadialGradient(S * .36, S * .32, S * .04, S * .5, S * .5, S * .5);
    g.addColorStop(0, css([1, 1, 1], .62));
    g.addColorStop(.38, css(base, 0));
    g.addColorStop(.82, css([0, 0, .08], .45));
    g.addColorStop(1, css([0, 0, .08], .7));
    x.fillStyle = g;
    x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); x.fill();
    sprites[color] = cv;
    return cv;
  }

  /* ====================================================================================
     просмотрщик
     ==================================================================================== */
  function Viewer(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.glc = document.createElement('canvas');
    this.gl = /[?&]gl=0/.test(location.search) ? null : makeGL(this.glc);
    this.R = mul(rx(-0.45), ry(0.65));
    this.zoom = 1;
    this.auto = true;
    this.vel = [0, 0];
    this.labels = false;
    this.scene = { atoms: [], bonds: [], lines: [], radius: 5 };
    this.dirty = true;
    this.running = false;
    this.visible = true;
    this.ptr = {};
    this.dragging = false;
    this.onPick = null;
    this._t0 = performance.now();
    this._born = 0;
    this._mark = null;
    var self = this;
    this.glc.addEventListener('webglcontextlost', function () { self.gl = null; self.dirty = true; });
    this._bind();
    this.resize();
    HL.lastViewer = this; /* для отладки и автоматических проверок жестов */
  }

  Viewer.prototype._bind = function () {
    var self = this, c = this.c;
    c.style.touchAction = c.getAttribute('data-pan') === 'y' ? 'pan-y' : 'none';
    c.addEventListener('pointerdown', function (e) {
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      self.ptr[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
      var ids = Object.keys(self.ptr);
      self.dragging = true; self.vel = [0, 0];
      if (ids.length === 2) self.pinch0 = self._dist();
      self.moved = 0;
      if (self.onInteract) self.onInteract();
    });
    c.addEventListener('pointermove', function (e) {
      var p = self.ptr[e.pointerId];
      if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      self.moved += Math.abs(dx) + Math.abs(dy);
      var ids = Object.keys(self.ptr);
      if (ids.length === 1) {
        var k = 0.0085, ay = dx * k, ax = dy * k;
        self.R = orthonormalize(mul(rx(ax), mul(ry(ay), self.R)));
        self.vel = [ax * 0.6 + self.vel[0] * 0.4, ay * 0.6 + self.vel[1] * 0.4];
        self.dirty = true;
      } else if (ids.length >= 2) {
        var d = self._dist();
        if (self.pinch0 > 0) { self.zoom = Math.max(0.35, Math.min(14, self.zoom * d / self.pinch0)); }
        self.pinch0 = d; self.dirty = true;
      }
    });
    function up(e) {
      var p = self.ptr[e.pointerId];
      if (!p) return;
      var wasTap = e.type === 'pointerup' && self.moved < 7 && Object.keys(self.ptr).length === 1;
      delete self.ptr[e.pointerId];
      if (!Object.keys(self.ptr).length) self.dragging = false;
      if (wasTap) {
        var hit = self._pick(e.clientX, e.clientY);
        if (hit && !hit.atom.glow) { self._mark = { index: hit.index, t: performance.now() }; self.dirty = true; }
        if (self.onPick) self.onPick(hit);
      }
    }
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    if (c.getAttribute('data-zoom') !== 'off') c.addEventListener('wheel', function (e) {
      e.preventDefault();
      self.zoom = Math.max(0.35, Math.min(14, self.zoom * Math.exp(-e.deltaY * 0.0016)));
      self.dirty = true;
    }, { passive: false });
    c.addEventListener('dblclick', function () { self.reset(); });
    window.addEventListener('resize', function () { self.resize(); });
    if (window.ResizeObserver) new ResizeObserver(function () { self.resize(); }).observe(c);
    if (window.IntersectionObserver) new IntersectionObserver(function (es) { self.visible = es[es.length - 1].isIntersecting; self.dirty = true; }).observe(c);
    document.addEventListener('hl:theme', function () { self.dirty = true; });
  };

  Viewer.prototype._dist = function () {
    var ids = Object.keys(this.ptr);
    var a = this.ptr[ids[0]], b = this.ptr[ids[1]];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };

  Viewer.prototype.resize = function () {
    var r = this.c.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(10, Math.round(r.width * dpr)), h = Math.max(10, Math.round(r.height * dpr));
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; }
    this.dpr = dpr; this.dirty = true;
    if (this.running) this.render();
  };

  /* keepView — не сбрасывать масштаб и не проигрывать «сборку» модели */
  Viewer.prototype.setScene = function (scene, keepView) {
    this.scene = scene;
    this._mark = null;
    if (!keepView) {
      this.zoom = 1;
      this._born = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : performance.now();
    }
    this.dirty = true;
  };
  Viewer.prototype.setAuto = function (on) { this.auto = !!on; };
  Viewer.prototype.zoomBy = function (k) { this.zoom = Math.max(0.35, Math.min(14, this.zoom * k)); this.dirty = true; };
  Viewer.prototype.reset = function () { this.R = mul(rx(-0.45), ry(0.65)); this.zoom = 1; this.vel = [0, 0]; this.dirty = true; };
  Viewer.prototype.setLabels = function (on) { this.labels = !!on; this.dirty = true; };

  Viewer.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    var self = this;
    (function loop() {
      if (!self.running) return;
      self._tick();
      requestAnimationFrame(loop);
    })();
  };
  Viewer.prototype.stop = function () { this.running = false; };

  Viewer.prototype._tick = function () {
    if (document.hidden || !this.visible) return;
    var moving = false, now = performance.now();
    var k = Math.min(3, (now - (this._last || now)) / 16.7) || 1;
    this._last = now;
    if (!this.dragging) {
      if (Math.abs(this.vel[0]) + Math.abs(this.vel[1]) > 0.0004) {
        this.R = orthonormalize(mul(rx(this.vel[0] * k), mul(ry(this.vel[1] * k), this.R)));
        var f = Math.pow(0.94, k);
        this.vel = [this.vel[0] * f, this.vel[1] * f];
        moving = true;
      } else if (this.auto) {
        this.R = orthonormalize(mul(ry(0.0045 * k), this.R));
        moving = true;
      }
    }
    var dyn = !!this.scene.dynamic;
    if (dyn) this.scene.dynamic((now - this._t0) / 1000);
    if (this._born && now - this._born < 1100) moving = true;
    if (this._mark && now - this._mark.t < 1500) moving = true;
    if (moving || dyn || this.dirty) { this.render(); this.dirty = false; }
  };

  /* пикселей на единицу сцены и расстояние до камеры */
  Viewer.prototype._cam = function () {
    var s = this.scene;
    return { S: 0.5 * Math.min(this.c.width, this.c.height) / (s.radius * 1.15) * this.zoom, D: s.radius * 4.2 };
  };

  /* проекция точки сцены в экранные координаты */
  Viewer.prototype._project = function () {
    var cam = this._cam(), S = cam.S, camD = cam.D, R = this.R, cx = this.c.width / 2, cy = this.c.height / 2;
    return function (x, y, z) {
      var X = R[0] * x + R[1] * y + R[2] * z, Y = R[3] * x + R[4] * y + R[5] * z, Z = R[6] * x + R[7] * y + R[8] * z;
      var f = camD / Math.max(camD * 0.15, camD - Z);
      return { x: cx + X * S * f, y: cy - Y * S * f, z: Z, f: f, S: S };
    };
  };

  /* «сборка» модели: атомы по очереди вырастают из нуля */
  Viewer.prototype._grow = function () {
    var n = this.scene.atoms.length, born = this._born;
    if (!born) return function () { return 1; };
    var t = (performance.now() - born) / 1000;
    if (t > 1.1) { this._born = 0; return function () { return 1; }; }
    return function (i) { return easeBack((t - (i / Math.max(1, n)) * 0.45) / 0.55); };
  };

  Viewer.prototype.render = function () {
    var ctx = this.ctx, w = this.c.width, h = this.c.height, s = this.scene;
    ctx.clearRect(0, 0, w, h);
    if (!s.atoms) return;
    var grow = this._grow();
    if (this.gl) this._renderGL(grow); else this._render2D(grow);
    this._overlay(grow);
  };

  Viewer.prototype._renderGL = function (grow) {
    var Rn = this.gl, gl = Rn.gl, s = this.scene, w = this.c.width, h = this.c.height, R = this.R;
    if (this.glc.width !== w || this.glc.height !== h) { this.glc.width = w; this.glc.height = h; }
    var light = document.documentElement.dataset.theme === 'light';
    var cam = this._cam(), i, a, c;
    var sp = Rn.spheres, cy = Rn.cyls, ln = Rn.lines, glw = Rn.glows;
    sp.n = cy.n = ln.n = glw.n = 0;

    for (i = 0; i < s.atoms.length; i++) {
      a = s.atoms[i];
      var g = grow(i), r = a.r * g;
      if (r <= 0.001) continue;
      c = parseColor(a.color);
      if (a.glow) { glw.sphere(a.x * g, a.y * g, a.z * g, a.r * 3.3, c, light ? 0.75 : 0.62); continue; }
      var e = a.kind === 'e';
      sp.sphere(a.x, a.y, a.z, r, c, e ? 0.6 : 0);
      if (e) glw.sphere(a.x, a.y, a.z, r * 3.6, c, 0.75 * g);
    }

    /* связи: половина цвета одного атома, половина другого */
    var vx = R[6], vy = R[7], vz = R[8];
    var bonds = s.bonds || [];
    for (i = 0; i < bonds.length; i++) {
      var bd = bonds[i], p = s.atoms[bd.a], q = s.atoms[bd.b];
      var gb = Math.max(0, Math.min(1, Math.min(grow(bd.a), grow(bd.b)) * 1.4 - 0.4));
      if (gb <= 0) continue;
      var order = bd.order || 1, br = (bd.r || 0.1) * gb;
      var dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
      var ox = dy * vz - dz * vy, oy = dz * vx - dx * vz, oz = dx * vy - dy * vx, ol = Math.hypot(ox, oy, oz) || 1;
      ox /= ol; oy /= ol; oz /= ol;
      var offs = order === 1 ? [0] : order === 2 ? [-1.3, 1.3] : [-2.1, 0, 2.1];
      var rr = order === 1 ? br * 1.15 : order === 2 ? br * 0.78 : br * 0.64;
      var ca = bd.color ? parseColor(bd.color) : parseColor(p.color), cb = bd.color ? parseColor(bd.color) : parseColor(q.color);
      var mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, mz = (p.z + q.z) / 2;
      for (var o = 0; o < offs.length; o++) {
        var sx = ox * offs[o] * br, sy = oy * offs[o] * br, sz = oz * offs[o] * br;
        cy.cyl(p.x + sx, p.y + sy, p.z + sz, mx + sx, my + sy, mz + sz, rr, ca, 0);
        cy.cyl(mx + sx, my + sy, mz + sz, q.x + sx, q.y + sy, q.z + sz, rr, cb, 0);
      }
    }

    var dpr = this.dpr || 1;
    var born = this._born ? Math.min(1, (performance.now() - this._born) / 700) : 1;
    (s.lines || []).forEach(function (L) {
      var col = L.color ? parseColor(L.color) : light ? [0.4, 0.32, 0.24, 0.58] : [0.74, 0.78, 1, 0.38];
      var px = Math.max(1.1 * dpr, (L.width || 1) * (cam.S * 0.012 + 0.7) * dpr * 0.8);
      var rad = px / 2 / cam.S, alpha = Math.min(1, col[3] * 1.25) * born;
      var P = L.pts, n = P.length, m = L.closed ? n : n - 1;
      for (var k = 0; k < m; k++) { var A = P[k], B = P[(k + 1) % n]; ln.cyl(A[0], A[1], A[2], B[0], B[1], B[2], rad, col, alpha); }
    });

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    var proj = [2 * cam.S * cam.D / w, 2 * cam.S * cam.D / h, cam.D];
    function use(P) {
      gl.useProgram(P.p);
      gl.uniformMatrix3fv(P.u.uR, true, R);
      gl.uniform3fv(P.u.uProj, proj);
      gl.uniform1f(P.u.uRad, s.radius);
    }
    var rim = light ? [0.5, 0.33, 0.2] : [0.42, 0.62, 1.0];
    function lit(P, flat) { use(P); gl.uniform3fv(P.u.uRim, rim); gl.uniform1f(P.u.uLight, light ? 1 : 0); gl.uniform1f(P.u.uFlat, flat); }

    lit(Rn.sphere, 0);
    drawInstances(gl, sp.n > 140 ? Rn.gSphereLo : Rn.gSphereHi, sp);
    lit(Rn.cyl, 0);
    drawInstances(gl, Rn.gCyl, cy);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    lit(Rn.cyl, 1);
    drawInstances(gl, Rn.gLine, ln);
    if (glw.n) {
      use(Rn.glow);
      gl.uniform1f(Rn.glow.u.uK, light ? 1 : 0.35);
      gl.uniform1f(Rn.glow.u.uCore, s.atoms[0] && s.atoms[0].glow ? 0.7 : 0);
      drawInstances(gl, Rn.gQuad, glw);
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
    this.ctx.drawImage(this.glc, 0, 0);
  };

  /* запасной вариант без WebGL */
  Viewer.prototype._render2D = function (grow) {
    var ctx = this.ctx, s = this.scene, P = this._project(), i, j, a, prims = [], q = new Array(s.atoms.length);
    var rad = s.radius, dark = document.documentElement.dataset.theme !== 'light', dpr = this.dpr || 1;
    (s.lines || []).forEach(function (L) {
      var pts = L.pts.map(function (p) { return P(p[0], p[1], p[2]); });
      ctx.beginPath();
      pts.forEach(function (p, k) { if (k) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      if (L.closed) ctx.closePath();
      ctx.strokeStyle = L.color || (dark ? 'rgba(190,200,255,.35)' : 'rgba(80,90,170,.5)');
      ctx.lineWidth = (L.width || 1) * (P(0, 0, 0).S * 0.02 + 0.6) * dpr * 0.6;
      ctx.stroke();
    });
    for (i = 0; i < s.atoms.length; i++) { a = s.atoms[i]; q[i] = P(a.x, a.y, a.z); prims.push({ z: q[i].z, k: 0, i: i }); }
    (s.bonds || []).forEach(function (bd, n) { prims.push({ z: (q[bd.a].z + q[bd.b].z) / 2 - 0.0001, k: 1, i: n }); });
    prims.sort(function (m, n) { return m.z - n.z; });
    for (j = 0; j < prims.length; j++) {
      var pr = prims[j];
      ctx.globalAlpha = 0.62 + 0.38 * Math.max(0, Math.min(1, (pr.z / rad + 1) / 2));
      if (pr.k === 0) {
        a = s.atoms[pr.i];
        var p = q[pr.i], r = a.r * p.S * p.f * Math.max(0, grow(pr.i));
        if (r < 0.6) continue;
        ctx.drawImage(sprite(a.color), p.x - r, p.y - r, r * 2, r * 2);
      } else {
        var bd = s.bonds[pr.i], pa = q[bd.a], pb = q[bd.b];
        var br = (bd.r || 0.1) * pa.S * ((pa.f + pb.f) / 2);
        var dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1;
        var nx = -dy / len, ny = dx / len, order = bd.order || 1;
        var offs = order === 1 ? [0] : order === 2 ? [-1.25, 1.25] : [-2.1, 0, 2.1];
        var wBond = order === 1 ? br * 2 : br * 1.35;
        ctx.lineCap = 'round';
        for (var o = 0; o < offs.length; o++) {
          var ox = nx * offs[o] * br, oy = ny * offs[o] * br;
          ctx.beginPath(); ctx.moveTo(pa.x + ox, pa.y + oy); ctx.lineTo(pb.x + ox, pb.y + oy);
          ctx.strokeStyle = bd.color || (dark ? '#c9d0f2' : '#8d96c8'); ctx.lineWidth = wBond; ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  };

  /* подписи атомов и отметка нажатого атома — поверх 3D */
  Viewer.prototype._overlay = function (grow) {
    var ctx = this.ctx, s = this.scene, dpr = this.dpr || 1, i, j, a;
    var mark = this._mark && performance.now() - this._mark.t < 1500 ? this._mark : null;
    if (!this.labels && !mark) return;
    var P = this._project(), q = s.atoms.map(function (at) { return P(at.x, at.y, at.z); });
    /* подпись скрыта, только если центр атома закрыт другим атомом, который ближе к зрителю */
    if (this.labels) {
      for (i = 0; i < s.atoms.length; i++) {
        a = s.atoms[i];
        if (!a.label || grow(i) < 0.9) continue;
        var pi = q[i], ri = a.r * pi.S * pi.f;
        if (ri <= 9 * dpr) continue;
        var covered = false;
        for (j = 0; j < s.atoms.length; j++) {
          if (j === i || q[j].z <= pi.z) continue;
          if (Math.hypot(q[j].x - pi.x, q[j].y - pi.y) < s.atoms[j].r * q[j].S * q[j].f * 0.9) { covered = true; break; }
        }
        if (covered) continue;
        var rgb = parseColor(a.color), lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        ctx.fillStyle = lum < 0.62 ? 'rgba(255,255,255,.96)' : 'rgba(10,12,35,.9)';
        ctx.font = '800 ' + Math.round(ri * 0.9) + 'px Manrope, "Segoe UI", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(a.label, pi.x, pi.y + ri * 0.04);
      }
    }
    if (mark && s.atoms[mark.index]) {
      var t = (performance.now() - mark.t) / 1500, m = q[mark.index], mr = s.atoms[mark.index].r * m.S * m.f;
      ctx.strokeStyle = 'rgba(46,242,194,' + (1 - t).toFixed(2) + ')';
      ctx.lineWidth = 3 * dpr;
      ctx.beginPath(); ctx.arc(m.x, m.y, mr * (1.15 + t * 0.9), 0, Math.PI * 2); ctx.stroke();
    }
  };

  /* найти атом под точкой экрана (для нажатия на атом) */
  Viewer.prototype._pick = function (clientX, clientY) {
    var r = this.c.getBoundingClientRect(), dpr = this.dpr || 1;
    var x = (clientX - r.left) * dpr, y = (clientY - r.top) * dpr;
    var P = this._project(), best = null, bz = -1e9;
    this.scene.atoms.forEach(function (a, i) {
      var p = P(a.x, a.y, a.z), rr = a.r * p.S * p.f;
      if (Math.hypot(p.x - x, p.y - y) <= rr && p.z > bz) { bz = p.z; best = { atom: a, index: i }; }
    });
    return best;
  };

  HL.Viewer3D = Viewer;
})(typeof window !== 'undefined' ? window : globalThis);
