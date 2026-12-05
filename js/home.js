/* home.js — главная: выбор класса меняет список тем; в шапке крутится 3D-атом. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KIND = { '3d': '3D-модель', lab: 'Опыт', table: 'Таблица', eq: 'Уравнение' };
  var MODULES = [
    { kind: 'table', title: 'Таблица Менделеева', desc: 'Все 118 элементов: 3D-атом и кристаллическая решётка каждого', href: 'pages/periodic.html' },
    { kind: '3d', title: '3D-модели', desc: 'Молекулы и кристаллические решётки: вращайте и приближайте', href: 'pages/models.html' },
    { kind: 'lab', title: 'Виртуальная лаборатория', desc: 'Смешивайте вещества: цвет, осадок, газ, нагревание, уравнение', href: 'pages/lab.html' },
    { kind: 'eq', title: 'Уравнивание реакций', desc: 'Введите любое уравнение: весы и атомы покажут закон сохранения массы', href: 'pages/balancer.html' }
  ];

  function tile(t, big) {
    return '<a class="tile' + (big ? ' big' : '') + '" data-k="' + t.kind + '" href="' + t.href + '"><span class="kind">' + KIND[t.kind] + '</span><h3>' + HL.esc(t.title) + '</h3><p>' + HL.esc(t.desc) + '</p><span class="go">Открыть →</span></a>';
  }

  function render() {
    var g = HL.getGrade();
    var btns = $('hero-grades').querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', String(+btns[i].getAttribute('data-g') === g));
    var h;
    if (g && window.CURRICULUM[g]) {
      h = '<h2>Темы <span class="badge g' + g + '">' + g + ' класс</span></h2><div class="grid">' + window.CURRICULUM[g].map(function (t) { return tile(t, false); }).join('') + '</div>';
    } else {
      h = '<h2>Всё в одном месте</h2><div class="grid four">' + MODULES.map(function (t) { return tile(t, true); }).join('') + '</div>';
    }
    $('topics').innerHTML = h;
  }

  $('hero-grades').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var g = +b.getAttribute('data-g');
    HL.setGrade(HL.getGrade() === g ? 0 : g);
  });
  document.addEventListener('hl:grade', render);
  document.addEventListener('DOMContentLoaded', render);
  render();

  /* подпись внизу — из data/config.js */
  var c = window.HL_CONFIG || {};
  var foot = [c.author, c.teacher ? 'Руководитель: ' + c.teacher : '', c.school, c.author || c.teacher ? 'Индивидуальный итоговый проект, ' + (c.year || '') : ''].filter(Boolean).join(' · ');
  $('home-foot').textContent = foot;

  /* живой 3D-атом углерода в шапке */
  var cv = $('hero-3d');
  if (cv && window.HL.Viewer3D) {
    var v = new HL.Viewer3D(cv);
    v.setScene(HL.buildAtom(window.ELEMENTS[5], {}));
    v.zoom = 1.05;
    v.start();
  }
})();
