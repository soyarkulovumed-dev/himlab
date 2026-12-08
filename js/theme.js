/* theme.js — подключается в <head>: тема и тип устройства применяются до отрисовки страницы.
   html[data-device] принимает одно из значений:
     phone   — узкий экран (телефон, планшет вертикально): страницы идут друг под другом, листаются пальцем;
     desktop — компьютер или ноутбук: всё помещается на экран, обычный размер элементов;
     board   — интерактивная доска: всё крупнее, управление касаниями, без прокрутки.
   Доска определяется автоматически (большой экран с сенсорным вводом) или вручную кнопкой в шапке,
   либо адресом вида  index.html?device=board  (можно добавить в закладки на доске). */
(function () {
  var d = document.documentElement, theme = 'dark', forced = 'auto';
  try { theme = localStorage.getItem('hl-theme') || 'dark'; forced = localStorage.getItem('hl-device') || 'auto'; } catch (e) { /* хранилище недоступно */ }
  var m = /[?&]device=(board|desktop|phone)/.exec(location.search);
  if (m) forced = m[1];
  d.dataset.theme = theme;
  function barColor() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', d.dataset.theme === 'light' ? '#e6dcc8' : '#06071a');
  }
  barColor();
  document.addEventListener('hl:theme', barColor);

  function calc() {
    var w = window.innerWidth;
    if (forced === 'phone') return 'phone';
    if (w <= 900) return 'phone';
    if (forced === 'board') return 'board';
    if (forced === 'desktop') return 'desktop';
    var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    return (w >= 1300 && coarse) ? 'board' : 'desktop';
  }
  function apply() {
    var v = calc();
    if (d.dataset.device !== v) { d.dataset.device = v; document.dispatchEvent(new CustomEvent('hl:device', { detail: v })); }
  }
  d.dataset.device = calc();
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', apply);

  window.HL_deviceMode = function () { return forced; };
  window.HL_setDeviceMode = function (mode) {
    forced = mode;
    try { localStorage.setItem('hl-device', mode); } catch (e) { /* ok */ }
    d.dataset.device = calc();
    document.dispatchEvent(new CustomEvent('hl:device', { detail: d.dataset.device }));
  };
})();
