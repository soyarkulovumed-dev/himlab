/* app.js — общая шапка, нижняя панель разделов (телефон), выбор класса (8–11), звук и тема для всех страниц. */
(function () {
  'use strict';
  var HL = window.HL = window.HL || {};
  var root = document.body.getAttribute('data-root') || './';
  var page = document.body.getAttribute('data-page') || '';

  function icon(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICONS = HL.icons = {
    home: icon('<path d="M3 11l9-7.500 9 7.500"/><path d="M5 10v10h14V10"/>'),
    periodic: icon('<rect x="3" y="3.500" width="4.500" height="4.500" rx="1"/><rect x="16.500" y="3.500" width="4.500" height="4.500" rx="1"/><rect x="3" y="10" width="4.500" height="4.500" rx="1"/><rect x="9.750" y="10" width="4.500" height="4.500" rx="1"/><rect x="16.500" y="10" width="4.500" height="4.500" rx="1"/><rect x="3" y="16.500" width="4.500" height="4.500" rx="1"/><rect x="9.750" y="16.500" width="4.500" height="4.500" rx="1"/><rect x="16.500" y="16.500" width="4.500" height="4.500" rx="1"/>'),
    models: icon('<circle cx="12" cy="12" r="3.400"/><circle cx="5" cy="5.500" r="2.300"/><circle cx="19" cy="7" r="2.300"/><circle cx="11" cy="20.200" r="2"/><path d="M6.800 7.200l2.700 2.500M17 8.300l-2.300 1.600M11.600 15.400l-.4 2.800"/>'),
    show: icon('<path d="M12 2.500c.8 4.200 6.500 6 6.500 11.700a6.500 6.500 0 0 1-13 0c0-2.600 1.200-4.200 2.600-5.200.2 2 1.100 3 2 3.400-.5-3.600.2-7 1.900-9.900z"/><path d="M12 20.500c-1.600 0-2.700-1-2.700-2.500 0-1.800 1.600-2.400 2.200-3.800 1.700 1 3.2 2.400 3.200 4 0 1.400-1.100 2.300-2.700 2.300z"/>'),
    micro: icon('<path d="M6 21h12M9 17.500h6M12 21v-3.500"/><path d="M12 17.500a6 6 0 0 0 4.500-10"/><path d="M8.200 3.600l4.800 2.800-3.600 6.200-4.800-2.800z"/><path d="M7 11.200l-1.200 2M6.500 15.500h7"/>'),
    lab: icon('<path d="M9 3h6M10 3v6l-5.200 9a2 2 0 0 0 1.700 3h11a2 2 0 0 0 1.7-3L14 9V3"/><path d="M7.200 15h9.600"/><circle cx="10.500" cy="18" r=".6"/><circle cx="13.800" cy="17" r=".6"/>'),
    balancer: icon('<path d="M12 3.500v17M7.500 20.500h9M4.500 6.500h15"/><path d="M4.500 6.500L1.800 13a2.900 2.900 0 0 0 5.4 0zM19.500 6.500L16.800 13a2.900 2.900 0 0 0 5.4 0z"/>'),
    soundOn: icon('<path d="M4 9.500v5h3.500L13 19V5L7.500 9.500z"/><path d="M16.500 9a4.200 4.200 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>'),
    soundOff: icon('<path d="M4 9.500v5h3.500L13 19V5L7.500 9.500z"/><path d="M16.500 9.500l5 5M21.500 9.500l-5 5"/>'),
    board: icon('<rect x="2.500" y="4" width="19" height="12.500" rx="2"/><path d="M8 20.500h8M12 16.500v4"/><path d="M9.500 10.500l2 2 3.500-4"/>'),
    full: icon('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    theme: icon('<path d="M21 12.800A9 9 0 1 1 11.200 3a7 7 0 0 0 9.800 9.800z"/>')
  };

  var NAV = [
    ['periodic', 'Таблица', 'Таблица', 'pages/periodic.html'],
    ['models', '3D-модели', '3D', 'pages/models.html'],
    ['lab', 'Лаборатория', 'Опыты', 'pages/lab.html'],
    ['balancer', 'Уравнения', 'Весы', 'pages/balancer.html'],
    ['micro', 'Микроскоп', 'Микро', 'pages/micro.html'],
    ['show', 'Шоу опытов', 'Шоу', 'pages/show.html']
  ];

  /* Логотип: колба с «живой» водой. Две волны бегут в разные стороны, вода слегка покачивается, со дна поднимаются пузырьки
     (анимация — в css/style.css, классы .w1 .w2 .slosh .lb). Вода обрезана контуром колбы (clipPath). */
  function wave(y, amp) { return 'M-20 ' + y + ' q5 ' + (-amp) + ' 10 0' + ' t10 0'.repeat(7) + ' V48 H-20z'; }
  var FLASK = 'M15 4h10v3h-1.6v9.2l9.4 15.6A3.4 3.4 0 0 1 29.9 36H10.1a3.4 3.4 0 0 1-2.9-5.2l9.4-15.6V7H15z';
  var LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><defs>' +
    '<linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="8" y1="22" x2="32" y2="38"><stop offset="0" stop-color="#2ef2c2"/><stop offset="1" stop-color="#8b6bff"/></linearGradient>' +
    '<clipPath id="lc"><path d="' + FLASK + '"/></clipPath></defs>' +
    '<g clip-path="url(#lc)"><g class="slosh">' +
    '<path class="w2" d="' + wave(24.2, 2.2).replace('q5 -2.2', 'q5 2.2') + '" fill="#ffffff" opacity=".38"/>' +
    '<path class="w1" d="' + wave(25.2, 2.4) + '" fill="url(#lg)"/>' +
    '</g>' +
    '<circle class="lb" cx="16.5" cy="33.5" r="1.4" fill="#fff"/><circle class="lb" cx="21.5" cy="34" r="1.1" fill="#fff"/><circle class="lb" cx="25.5" cy="33" r="1.5" fill="#fff"/></g>' +
    '<path d="' + FLASK + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>';

  /* ---------- класс (8–11): выбранный класс запоминается и подстраивает содержимое страниц ---------- */
  var grade = HL.store ? HL.store.get('grade', 0) : 0;
  HL.getGrade = function () { return grade; };
  HL.setGrade = function (g) {
    grade = g;
    if (HL.store) HL.store.set('grade', g);
    var btns = document.querySelectorAll('.grade-switch button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', String(+btns[i].getAttribute('data-g') === g));
    document.dispatchEvent(new CustomEvent('hl:grade', { detail: g }));
  };
  HL.gradeMatch = function (grades) { return !grade || !grades || grades.indexOf(grade) >= 0; };

  var toastEl, toastTimer;
  HL.toast = function (msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  };

  /* салют из разноцветных «атомов» — когда что-то получилось */
  HL.confetti = function (x, y, n) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var colors = ['#2ef2c2', '#8b6bff', '#ff4d9d', '#ffd23f', '#4dc9ff', '#ff8a3d'];
    var box = document.createElement('div');
    box.className = 'confetti';
    for (var i = 0; i < (n || 46); i++) {
      var p = document.createElement('i'), a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 190;
      p.style.cssText = 'left:' + x + 'px;top:' + y + 'px;background:' + colors[i % colors.length] +
        ';--dx:' + (Math.cos(a) * v).toFixed(0) + 'px;--dy:' + (Math.sin(a) * v - 70).toFixed(0) + 'px;width:' + (6 + Math.random() * 8).toFixed(0) + 'px;animation-delay:' + (Math.random() * 0.08).toFixed(2) + 's';
      p.style.height = p.style.width;
      box.appendChild(p);
    }
    document.body.appendChild(box);
    setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 1500);
  };

  function link(n, short) {
    return '<a href="' + root + n[3] + '" data-nav="' + n[0] + '"' + (n[0] === page ? ' aria-current="page"' : '') + '>' + ICONS[n[0]] +
      (short ? '<span>' + n[2] + '</span>' : '<span class="long">' + n[1] + '</span><span class="short">' + n[2] + '</span>') + '</a>';
  }

  function buildHeader() {
    var host = document.getElementById('site-header');
    if (!host) return;
    var grades = [0, 8, 9, 10, 11].map(function (g) {
      return '<button type="button" data-g="' + g + '" aria-pressed="' + (g === grade) + '" aria-label="' + (g ? g + ' класс' : 'Все классы') + '">' + (g ? g : 'Все') + '</button>';
    }).join('');
    host.className = 'site-header';
    host.innerHTML =
      '<div class="bar">' +
      '<a class="brand" href="' + root + 'index.html" aria-label="ХимЛаб — на главную">' + LOGO + '<span>Хим<b>Лаб</b></span></a>' +
      '<nav class="nav" aria-label="Разделы">' + NAV.map(function (n) { return link(n); }).join('') + '</nav>' +
      '<div class="tools"><div class="grade-switch" role="group" aria-label="Класс">' + grades + '</div>' +
      '<button type="button" class="icon-btn" id="btn-sound" aria-label="Звук" title="Звук включён или выключен"></button>' +
      '<button type="button" class="icon-btn" id="btn-board" aria-label="Режим интерактивной доски" title="Режим интерактивной доски: крупный масштаб">' + ICONS.board + '</button>' +
      '<button type="button" class="icon-btn" id="btn-full" aria-label="На весь экран" title="На весь экран">' + ICONS.full + '</button>' +
      '<button type="button" class="icon-btn" id="btn-theme" aria-label="Светлая или тёмная тема" title="Светлая / тёмная тема">' + ICONS.theme + '</button></div></div>';

    /* телефон: разделы — большие кнопки внизу экрана, как в приложении */
    var tabs = document.createElement('nav');
    tabs.className = 'tabbar';
    tabs.setAttribute('aria-label', 'Разделы');
    tabs.innerHTML = '<a href="' + root + 'index.html" data-nav="home"' + (page === 'home' ? ' aria-current="page"' : '') + '>' + ICONS.home + '<span>Главная</span></a>' +
      NAV.map(function (n) { return link(n, true); }).join('');
    document.body.appendChild(tabs);

    host.querySelector('.grade-switch').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) HL.setGrade(+b.getAttribute('data-g'));
    });

    var sb = document.getElementById('btn-sound');
    if (!HL.sound) sb.style.display = 'none';
    function syncSound() {
      if (!HL.sound) return;
      sb.innerHTML = HL.sound.on ? ICONS.soundOn : ICONS.soundOff;
      sb.classList.toggle('off', !HL.sound.on);
    }
    sb.addEventListener('click', function () {
      HL.sound.set(!HL.sound.on);
      if (HL.sound.on) HL.sound.play('chime');
      HL.toast(HL.sound.on ? 'Звук включён' : 'Звук выключен');
    });
    document.addEventListener('hl:sound', syncSound);
    syncSound();

    var bb = document.getElementById('btn-board');
    function syncBoard() { bb.setAttribute('aria-pressed', String(document.documentElement.dataset.device === 'board')); }
    bb.addEventListener('click', function () {
      var on = document.documentElement.dataset.device === 'board';
      if (window.HL_setDeviceMode) window.HL_setDeviceMode(on ? 'desktop' : 'board');
      HL.toast(on ? 'Обычный режим (компьютер)' : 'Режим доски: крупный масштаб');
    });
    document.addEventListener('hl:device', syncBoard);
    syncBoard();
    document.getElementById('btn-full').addEventListener('click', function () {
      var d = document, el = d.documentElement;
      try {
        if (d.fullscreenElement) d.exitFullscreen();
        else if (el.requestFullscreen) el.requestFullscreen();
        else HL.toast('Этот браузер не поддерживает полноэкранный режим кнопкой — нажмите F11');
      } catch (e) { HL.toast('Нажмите F11, чтобы развернуть на весь экран'); }
    });
    document.getElementById('btn-theme').addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('hl-theme', next); } catch (e) { /* ok */ }
      document.dispatchEvent(new CustomEvent('hl:theme', { detail: next }));
    });
  }

  /* красивые шрифты из интернета, если он есть; без интернета останутся системные */
  function fonts() {
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Unbounded:wght@600;700;800&display=swap';
    l.referrerPolicy = 'no-referrer';
    document.head.appendChild(l);
  }
  if (!/[?&]fonts=0/.test(location.search)) fonts();

  document.addEventListener('DOMContentLoaded', buildHeader);
})();
