/* app.js — общая шапка, выбор класса (8–11) и переключатель темы для всех страниц. */
(function () {
  'use strict';
  var HL = window.HL = window.HL || {};
  var root = document.body.getAttribute('data-root') || './';
  var page = document.body.getAttribute('data-page') || '';

  var NAV = [
    ['periodic', 'Таблица', 'pages/periodic.html'],
    ['models', '3D-модели', 'pages/models.html'],
    ['lab', 'Лаборатория', 'pages/lab.html'],
    ['balancer', 'Уравнения', 'pages/balancer.html']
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

  function buildHeader() {
    var host = document.getElementById('site-header');
    if (!host) return;
    var nav = NAV.map(function (n) {
      return '<a href="' + root + n[2] + '"' + (n[0] === page ? ' aria-current="page"' : '') + '>' + n[1] + '</a>';
    }).join('');
    var grades = [0, 8, 9, 10, 11].map(function (g) {
      return '<button type="button" data-g="' + g + '" aria-pressed="' + (g === grade) + '" aria-label="' + (g ? g + ' класс' : 'Все классы') + '">' + (g ? g : 'Все') + '</button>';
    }).join('');
    host.className = 'site-header';
    host.innerHTML =
      '<div class="bar">' +
      '<a class="brand" href="' + root + 'index.html" aria-label="ХимЛаб — на главную">' + LOGO + '<span>Хим<b>Лаб</b></span></a>' +
      '<nav class="nav" aria-label="Разделы">' + nav + '</nav>' +
      '<div class="tools"><div class="grade-switch" role="group" aria-label="Класс">' + grades + '</div>' +
      '<button type="button" class="icon-btn" id="btn-board" aria-label="Режим интерактивной доски" title="Режим интерактивной доски: крупный масштаб">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8 20.5h8M12 16.5v4"/><path d="M9.5 10.5l2 2 3.5-4"/></svg></button>' +
      '<button type="button" class="icon-btn" id="btn-full" aria-label="На весь экран" title="На весь экран">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>' +
      '<button type="button" class="icon-btn" id="btn-theme" aria-label="Светлая или тёмная тема" title="Светлая / тёмная тема">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></button></div></div>';

    host.querySelector('.grade-switch').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) HL.setGrade(+b.getAttribute('data-g'));
    });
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

  document.addEventListener('DOMContentLoaded', buildHeader);
})();
