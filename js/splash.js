/* splash.js — заставка при входе на сайт: колба наполняется, потом открывается сайт.
   Показывается один раз за сеанс (пока открыто окно браузера), чтобы не мешать при переходах между страницами.
   Показать заставку снова: добавьте к адресу ?splash=1   Отключить совсем: ?splash=0
   Подключается в <head> каждой страницы сразу после theme.js, поэтому закрывает страницу с самого первого кадра. */
(function () {
  'use strict';
  if (window.top !== window.self) return; /* внутри рамки (например, при автоматической проверке вёрстки) заставки нет */
  var qs = location.search, force = /[?&]splash=1/.test(qs), off = /[?&]splash=0/.test(qs);
  var seen = false;
  try { seen = !!sessionStorage.getItem('hl-splash'); } catch (e) { /* ok */ }
  if (off || (seen && !force)) return;
  try { sessionStorage.setItem('hl-splash', '1'); } catch (e) { /* ok */ }

  var doc = document, root = doc.documentElement;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DUR = calm ? 450 : 2100;          /* сколько наполняется колба, мс */
  var MAXWAIT = 4500;                    /* дольше этого заставку не держим, даже если страница ещё грузится */

  var FLASK = 'M15 4h10v3h-1.6v9.2l9.4 15.6A3.4 3.4 0 0 1 29.9 36H10.1a3.4 3.4 0 0 1-2.9-5.2l9.4-15.6V7H15z';
  function wave(y, amp, flip) { return 'M-20 ' + y + ' q5 ' + (flip ? amp : -amp) + ' 10 0' + ' t10 0'.repeat(7) + ' V48 H-20z'; }

  var css =
    '#hl-splash{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;' +
    'background:radial-gradient(ellipse at 50% 38%,#1b1e52 0%,#101230 45%,#090a1c 100%);color:#f5f6ff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;' +
    'transition:opacity .6s ease,transform .6s cubic-bezier(.5,0,.2,1),visibility 0s .6s}' +
    'html[data-theme="light"] #hl-splash{background:radial-gradient(ellipse at 50% 38%,#ffffff 0%,#ece9ff 50%,#ddd8ff 100%);color:#17133a}' +
    '#hl-splash.out{opacity:0;transform:scale(1.12);visibility:hidden;pointer-events:none}' +
    '#hl-splash .sp-glow{position:absolute;left:50%;top:44%;width:80vmin;height:80vmin;margin:-40vmin 0 0 -40vmin;border-radius:50%;' +
    'background:radial-gradient(circle,rgba(46,242,194,.28),rgba(139,107,255,.18) 45%,transparent 70%);animation:spGlow 2.6s ease-in-out infinite}' +
    '#hl-splash .sp-box{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 1rem}' +
    '#hl-splash .sp-flask{width:min(46vh,70vw,26rem);height:auto;overflow:visible;filter:drop-shadow(0 0 1.6rem rgba(46,242,194,.35));transform-origin:50% 90%;animation:spIn .7s cubic-bezier(.2,.9,.3,1.2) both}' +
    '#hl-splash.done .sp-flask{animation:spPop .55s cubic-bezier(.3,1.6,.5,1) both}' +
    '#hl-splash .sp-liq{transform:translateY(27px)}' +
    '#hl-splash .sp-sl{transform-origin:20px 30px;animation:spSlosh 2.4s ease-in-out infinite}' +
    '#hl-splash .sp-w1{animation:spWave 1.1s linear infinite}#hl-splash .sp-w2{animation:spWave 1.7s linear infinite reverse}' +
    '#hl-splash .sp-b{opacity:0;animation:spBub 1.5s ease-in infinite}' +
    '#hl-splash .sp-title{margin-top:.2em;font-size:clamp(2.2rem,8vmin,5rem);font-weight:900;letter-spacing:-.02em;line-height:1;' +
    'background:linear-gradient(100deg,#2ef2c2,#8b6bff 60%,#ff6b9d);-webkit-background-clip:text;background-clip:text;color:transparent;animation:spUp .7s .15s cubic-bezier(.2,.9,.3,1) both}' +
    '#hl-splash .sp-sub{margin-top:.55em;font-size:clamp(.95rem,2.6vmin,1.5rem);font-weight:600;opacity:.75;animation:spUp .7s .3s cubic-bezier(.2,.9,.3,1) both}' +
    '#hl-splash .sp-bar{margin-top:1.6em;width:min(60vw,22rem);height:.5rem;border-radius:999px;background:rgba(150,160,230,.22);overflow:hidden;animation:spUp .7s .4s both}' +
    '#hl-splash .sp-bar i{display:block;height:100%;width:0;border-radius:inherit;background:linear-gradient(90deg,#2ef2c2,#8b6bff);box-shadow:0 0 1rem rgba(46,242,194,.7)}' +
    '#hl-splash .sp-pct{margin-top:.5em;font-size:clamp(.85rem,2.2vmin,1.2rem);font-weight:800;font-variant-numeric:tabular-nums;opacity:.7;animation:spUp .7s .45s both}' +
    '#hl-splash .sp-ring{position:absolute;left:50%;top:44%;width:30vmin;height:30vmin;margin:-15vmin 0 0 -15vmin;border-radius:50%;border:.35rem solid #2ef2c2;opacity:0;pointer-events:none}' +
    '#hl-splash.done .sp-ring{animation:spRing .9s ease-out both}#hl-splash.done .sp-ring.r2{animation-delay:.14s;border-color:#8b6bff}' +
    '#hl-splash.done .sp-title{animation:spFlash .6s ease both}' +
    '@keyframes spWave{to{transform:translateX(-20px)}}' +
    '@keyframes spSlosh{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}' +
    '@keyframes spBub{0%{transform:translateY(0);opacity:0}20%{opacity:.9}100%{transform:translateY(-14px);opacity:0}}' +
    '@keyframes spGlow{0%,100%{opacity:.7;transform:scale(.94)}50%{opacity:1;transform:scale(1.06)}}' +
    '@keyframes spIn{from{opacity:0;transform:translateY(24px) scale(.8)}to{opacity:1;transform:none}}' +
    '@keyframes spUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}' +
    '@keyframes spPop{0%{transform:scale(1)}45%{transform:scale(1.12)}100%{transform:scale(1)}}' +
    '@keyframes spRing{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(3.2)}}' +
    '@keyframes spFlash{0%{filter:brightness(1)}40%{filter:brightness(1.8)}100%{filter:brightness(1)}}' +
    'html.hl-splashing{overflow:hidden}' +
    /* после заставки шапка и содержимое плавно «въезжают» */
    '@keyframes hlDown{from{opacity:0;transform:translateY(-1rem)}to{opacity:1;transform:none}}' +
    '@keyframes hlRise{from{opacity:0;transform:translateY(1.4rem) scale(.985)}to{opacity:1;transform:none}}' +
    'html.hl-reveal #site-header{animation:hlDown .6s cubic-bezier(.2,.8,.2,1) backwards}' +
    'html.hl-reveal main{animation:hlRise .75s cubic-bezier(.2,.8,.2,1) .1s backwards}' +
    '@media (prefers-reduced-motion:reduce){#hl-splash *,#hl-splash{animation-duration:.01s!important;animation-iteration-count:1!important}html.hl-reveal #site-header,html.hl-reveal main{animation:none}}';

  var style = doc.createElement('style');
  style.textContent = css;
  (doc.head || root).appendChild(style);

  var bubbles = '';
  [[15.5, 33, 1.2, 0], [19.5, 34, 1, .5], [24, 33.2, 1.4, .9], [21, 30, .9, 1.2], [17, 28, .8, .3]].forEach(function (b) {
    bubbles += '<circle class="sp-b" cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="#fff" style="animation-delay:' + b[3] + 's"/>';
  });
  var el = doc.createElement('div');
  el.id = 'hl-splash';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    '<div class="sp-glow"></div><div class="sp-ring"></div><div class="sp-ring r2"></div>' +
    '<div class="sp-box">' +
    '<svg class="sp-flask" viewBox="0 0 40 40"><defs>' +
    '<linearGradient id="sp-g" gradientUnits="userSpaceOnUse" x1="8" y1="10" x2="32" y2="38"><stop offset="0" stop-color="#2ef2c2"/><stop offset="1" stop-color="#8b6bff"/></linearGradient>' +
    '<clipPath id="sp-c"><path d="' + FLASK + '"/></clipPath></defs>' +
    '<path d="' + FLASK + '" fill="rgba(160,175,255,.10)"/>' +
    '<g clip-path="url(#sp-c)"><g class="sp-liq" id="sp-liq"><g class="sp-sl">' +
    '<path class="sp-w2" d="' + wave(9.6, 1.1, true) + '" fill="#fff" opacity=".4"/>' +
    '<path class="sp-w1" d="' + wave(10.4, 1.2, false) + '" fill="url(#sp-g)"/></g>' + bubbles + '</g></g>' +
    '<path d="' + FLASK + '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' +
    '</svg>' +
    '<div class="sp-title">ХимЛаб</div><div class="sp-sub">химия, которую можно потрогать</div>' +
    '<div class="sp-bar"><i id="sp-bar"></i></div><div class="sp-pct" id="sp-pct">0%</div></div>';
  root.appendChild(el);
  root.classList.add('hl-splashing');

  var liq = el.querySelector('#sp-liq'), bar = el.querySelector('#sp-bar'), pct = el.querySelector('#sp-pct');
  var t0 = null, pageReady = doc.readyState === 'complete', finished = false, skip = false, started = Date.now();
  window.addEventListener('load', function () { pageReady = true; });

  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function setP(p) {
    liq.style.transform = 'translateY(' + ((1 - p) * 27).toFixed(2) + 'px)';
    bar.style.width = (p * 100).toFixed(1) + '%';
    pct.textContent = Math.round(p * 100) + '%';
  }
  /* когда колба полна и страница загружена: вспышка, затем заставка уезжает и сайт появляется */
  function finish() {
    if (finished) return;
    finished = true;
    setP(1);
    el.classList.add('done');
    setTimeout(function () {
      el.classList.add('out');
      root.classList.remove('hl-splashing');
      root.classList.add('hl-reveal');
      setTimeout(function () { root.classList.remove('hl-reveal'); }, 1100);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); if (style.parentNode) style.parentNode.removeChild(style); }, 900);
    }, calm ? 80 : 520);
  }
  function frame(now) {
    if (finished) return;
    if (t0 === null) t0 = now;
    var t = Math.min(1, (now - t0) / DUR);
    if (skip) t = 1;
    setP(ease(t) * (t >= 1 ? 1 : 0.99));
    if (t >= 1 && (pageReady || skip || Date.now() - started > MAXWAIT)) finish();
    else requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  /* страховка: если анимация почему-то не идёт (вкладка в фоне), заставка всё равно закроется и не заблокирует сайт */
  setTimeout(function () { skip = true; finish(); }, MAXWAIT + 2000);
  /* нажатие или касание — пропустить */
  el.addEventListener('click', function () { skip = true; });
  doc.addEventListener('keydown', function () { skip = true; });
})();
